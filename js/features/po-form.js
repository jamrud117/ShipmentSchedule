"use strict";

/* ==================================================================
   PR & PO -- FORM (tab "PR" dan "PO" di halaman Nomor Dokumen)

   Sejak 19 Des 2026 DUA pengajuan terpisah, masing-masing bernomor sendiri:
     PR  Formulir Pengajuan Pembelian (CF-702-03) -- permintaan barang dari
         departemen (DDI-PR-YYYYMMDD-SEQ). Purchasing, Engineering & PPIC
         membuatnya.
     PO  Purchase Order ke supplier -- deret nomornya per role (EXIM,
         Purchasing, Engineering; DOCNUM_SUBTYPES.po). "Linked PR" memilih
         PR yang sudah terbit: barang, spesifikasi, qty & satuan, catatan,
         harga perkiraan (bila mata uangnya sama) dan nama supplier (bila
         semua barang PR menyebut supplier yang sama) TERSALIN ke PO --
         seperti Jadwal Terkait di form invoice -- jadi PR & PO tidak
         berselisih. PO terus mengikuti PR-nya selama daftar barangnya belum
         diubah sendiri; sesudah diubah ia milik pengguna, dan "Salin ulang
         dari PR" menyalinnya lagi. Salinan isian PR ikut tersimpan di PO
         (prId, prNomor + isian pr*) untuk cetak PR & Groupware PO; PR yang
         diubah sesudahnya ikut diperbarui saat PO-nya dibuka lagi. PO LAMA
         (satu nomor PO & PR sekaligus) tetap membawa PR-nya sendiri.

   Isiannya kotak ber-data-dn biasa (readDocNumForm) ditambah daftar barang
   yang disisipkan prBacaForm() / poBacaForm():
     prItems [{ nama, spek, qty, satuan, harga, pemasok, catatan }]
       qty & harga angka (harga = perkiraan, prMataUang).
     poItems [{ produk, spek, qty, satuan, harga, catatan }]
       qty & harga angka (currency); Amount = qty x harga.
     QTY & SATUAN: dua kotak di form (PR & PO), TAMPIL BERSAMA di cetakan
     & Detail -- "1 SET" (poQtyTeks). PR lama menyimpan qty TEKS bersama
     satuannya ("1 SET"); baris begitu dipecah saat dibaca (poPrBaku),
     jadi data di database tidak perlu diubah.
     poManual  true = daftar PO diubah sendiri (tidak lagi ikut PR).

   DOC NO (Groupware): pola DST-<YYMM>-<SEQ> seperti Doc No pengajuan
   dana -- bawaan "DST-<YYMM>-0000" menurut bulan Tanggal PO, "0000"
   langsung terpilih begitu kotaknya diklik, tinggal mengetik nomor
   urutnya. Selama 0000 belum diganti isian itu TIDAK disimpan (kolom Doc
   No di riwayat PO: "belum"), dan PO mencetak bawaannya itu
   (poDocNoCetak) di kanan judul PURCHASE ORDER (tempat tulisan "OFFICIAL
   PROCUREMENT DOCUMENT" form Excel-nya). Kotaknya juga terisi bawaan saat
   PO tersimpan dibuka untuk diubah: tinggal mengetik nomornya.

   TENGGAT WAKTU PR terisi sendiri = selisih hari Tanggal Permintaan (=
   tanggal PR) s.d. Tgl. Barang Masuk ("19 Hari") selama belum diketik
   sendiri.
================================================================== */

const PO_DOCNO_RE = /^DST-\d{4}-0000$/i;
const PO_FIELD = {
  pr: ["nama", "spek", "qty", "satuan", "harga", "pemasok", "catatan"],
  po: ["produk", "spek", "qty", "satuan", "harga", "catatan"],
};
// Isian angka (disimpan sebagai angka; kosong = "")
const PO_ANGKA = { pr: new Set(["qty", "harga"]), po: new Set(["qty", "harga"]) };

const PO_LABEL = {
  pr: {
    nama: () => tt("Nama Produk", "Product Name"),
    spek: () => tt("Spesifikasi", "Specification"),
    qty: () => "QTY",
    satuan: () => tt("Satuan", "Unit"),
    harga: () => tt("Perk. Harga Satuan", "Est. Unit Price"),
    jumlah: () => tt("Perk. Jumlah Harga", "Est. Amount"),
    pemasok: () => tt("Pemasok / Supplier", "Supplier"),
    catatan: () => tt("Catatan", "Notes"),
  },
  po: {
    produk: () => "Product",
    spek: () => "Spec / Model",
    qty: () => "Qty",
    satuan: () => "Unit",
    harga: () => "Unit Price",
    jumlah: () => "Amount",
    catatan: () => tt("Catatan", "Notes"),
  },
};

function poBarisBaru(jenis) {
  const b = {};
  PO_FIELD[jenis].forEach((f) => (b[f] = ""));
  return b;
}

// Daftar barang form PR (pr) & form PO (po) yang sedang diisi
let poBaris = { pr: [poBarisBaru("pr")], po: [poBarisBaru("po")] };
let poManual = false;

const poPanel = () => (typeof docNumPanelEl === "function" ? docNumPanelEl("po") : null);
const prPanel = () => (typeof docNumPanelEl === "function" ? docNumPanelEl("pr") : null);
const poIsian = (k) => {
  const panel = poPanel();
  return panel ? panel.querySelector(`[data-dn="${k}"]`) : null;
};
const prIsian = (k) => {
  const panel = prPanel();
  return panel ? panel.querySelector(`[data-dn="${k}"]`) : null;
};

/* ---------- nilai & hitungan ---------- */

// Angka dari kotak (koma ribuan, titik desimal -- bentuk kotak aplikasi ini)
function poAngka(v) {
  if (typeof v === "number") return isFinite(v) ? v : 0;
  const teks = String(v == null ? "" : v).trim();
  return teks ? parseInputNumber(teks) : 0;
}

// "1 SET" -> 1 & "SET"; "1.000 PCS" (ribuan) -> 1000 -- QTY PR lama (satu teks bersatuan)
function poQtyAngka(teks) {
  const m = /^\s*(\d[\d.,]*)/.exec(String(teks == null ? "" : teks));
  return m ? parseLooseNumber(m[1]) : 0;
}
function poQtySatuan(teks) {
  return String(teks == null ? "" : teks).replace(/^\s*\d[\d.,]*\s*/, "").trim();
}

/* Baris PR lama -- qty TEKS bersama satuannya ("1 SET", satu kotak) --
   dipecah jadi qty angka + satuan seperti baris sekarang. Baris yang sudah
   berbentuk baru (qty angka / satuan terisi / qty angka saja) apa adanya. */
function poPrBaku(b) {
  if (!b || typeof b !== "object" || typeof b.qty === "number") return b;
  if (String(b.satuan == null ? "" : b.satuan).trim()) return b;
  const teks = String(b.qty == null ? "" : b.qty).trim();
  if (!/[^\d.,\s]/.test(teks)) return b;
  return Object.assign({}, b, { qty: poQtyAngka(teks) || "", satuan: poQtySatuan(teks) });
}

// Qty & satuan sebagai SATU teks tampilan: "1 SET" (satuan kapital) -- isiannya tetap dua kotak
function poQtyTeks(b) {
  const x = poPrBaku(b) || {};
  const n = poAngka(x.qty);
  return [n ? formatNilai(n) : "", String(x.satuan == null ? "" : x.satuan).trim().toUpperCase()].filter(Boolean).join(" ");
}

function poJumlahBaris(jenis, b) {
  if (!b) return 0;
  const qty = poAngka((jenis === "pr" ? poPrBaku(b) : b).qty);
  const harga = poAngka(b.harga);
  return qty && harga ? Math.round(qty * harga * 100) / 100 : 0;
}

function poTotal(jenis, daftar) {
  return Math.round((daftar || []).reduce((s, b) => s + poJumlahBaris(jenis, b), 0) * 100) / 100;
}

function poBarisTerisi(jenis, b) {
  return !!b && PO_FIELD[jenis].some((f) => (typeof b[f] === "number" ? b[f] !== 0 : String(b[f] == null ? "" : b[f]).trim() !== ""));
}

// Baris kosong dibuang; teks dirapikan, angka tetap angka ("" bila kosong)
function poBarisBersih(jenis, daftar) {
  return (Array.isArray(daftar) ? daftar : [])
    .map((b) => (jenis === "pr" ? poPrBaku(b) : b))
    .filter((b) => poBarisTerisi(jenis, b))
    .map((b) => {
      const o = {};
      PO_FIELD[jenis].forEach((f) => {
        if (PO_ANGKA[jenis].has(f)) {
          const n = poAngka(b[f]);
          o[f] = n ? n : "";
        } else o[f] = String(b[f] == null ? "" : b[f]).trim();
      });
      return o;
    });
}

// Teks angka di kotak / sel: koma ribuan, desimal hanya bila ada
const poTeksAngka = (n) => (n ? formatNilai(n) : "");

/* ---------- PR -> PO ---------- */

/* Daftar PO dari daftar PR. Harga perkiraan PR ikut hanya bila mata uangnya
   sama dengan mata uang PO -- perkiraan rupiah bukan harga USD. */
function poDariPr(prItems, mataPr, mataPo) {
  const hargaIkut = !mataPr || !mataPo || mataPr === mataPo;
  return poBarisBersih("pr", prItems).map((b) => ({
    produk: b.nama,
    spek: b.spek,
    qty: b.qty,
    satuan: b.satuan,
    harga: hargaIkut && b.harga ? b.harga : "",
    catatan: b.catatan,
  }));
}

// Supplier PO dari PR: hanya bila SEMUA barang ber-supplier menyebut yang sama
function poPemasokDariPr(prItems) {
  const kunci = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  const nama = poBarisBersih("pr", prItems).map((b) => b.pemasok).filter(Boolean);
  if (!nama.length) return "";
  return nama.every((n) => kunci(n) === kunci(nama[0])) ? nama[0] : "";
}

// Barang & mata uang perkiraan PR yang ditautkan di form PO
const poPrItemsTaut = () => (poPrTaut && poPrTaut.payload && Array.isArray(poPrTaut.payload.prItems) ? poPrTaut.payload.prItems : []);

/* PO mengikuti PR yang DITAUTKAN (selama belum diubah sendiri, atau
   `paksa`): daftar barang & nama supplier. Nama supplier hanya mengisi
   kotak yang kosong / masih berisi isian otomatis sebelumnya. Tanpa PR
   tertaut tidak ada yang diikuti. */
function poSelaraskanDariPr(opsi) {
  const paksa = !!(opsi && opsi.paksa);
  if ((poManual && !paksa) || !poPrTaut) return false;
  const mataPr = (poPrTaut.payload || {}).prMataUang || "";
  const mataPo = (poIsian("currency") || {}).value || "";
  const baru = poDariPr(poPrItemsTaut(), mataPr, mataPo);
  poBaris.po = baru.length ? baru : [poBarisBaru("po")];
  if (paksa) poManual = false;
  const kotak = poIsian("poPenjualNama");
  const pemasok = poPemasokDariPr(poPrItemsTaut());
  if (kotak && (!kotak.value.trim() || kotak.dataset.autoFill === "1")) {
    kotak.value = pemasok;
    if (pemasok) kotak.dataset.autoFill = "1";
    else delete kotak.dataset.autoFill;
    poIsiPenjual();
  }
  poGambar("po");
  return true;
}

/* Penjual yang sudah dikenal (Master Data Supplier, atau PO sebelumnya):
   alamat, ATTN, TEL, Payment Term, Delivery, Port of Loading & mata uangnya
   terisi -- hanya yang kosong, masih bawaan, atau masih isian mesin. */
function poIsiPenjual() {
  const penjual = masterKenal("supplier", (poIsian("poPenjualNama") || {}).value);
  if (!penjual) return;
  const x = penjual.isian;
  const isi = { poPenjualAlamat: masterAlamat(x), poPenjualAttn: x.pic, poPenjualTel: x.telepon, poPayment: x.pembayaran, poDelivery: x.incoterm, poPortLoading: x.tempat };
  Object.keys(isi).forEach((k) => isi[k] && dnIsiOtomatis(poPanel(), k, isi[k]));
  const mata = poIsian("currency");
  if (x.mata && mata && mata.selectedOptions[0].defaultSelected && mata.value !== x.mata && dnPunyaPilihan(mata, x.mata)) {
    mata.value = x.mata;
    mata.dispatchEvent(new Event("change", { bubbles: true })); // judul kolom & total ikut
  }
}

/* ---------- tabel barang ---------- */

function poBarisHtml(jenis, b, i) {
  const L = PO_LABEL[jenis];
  const kotak = (f, kelas, atribut) => {
    const v = PO_ANGKA[jenis].has(f) ? poTeksAngka(poAngka(b[f])) : String(b[f] == null ? "" : b[f]);
    return `<td class="${kelas}" data-label="${escapeAttr(L[f]())}"><input type="text" data-pl-f="${f}" value="${escapeAttr(v)}" aria-label="${escapeAttr(`${L[f]()} ${i + 1}`)}"${atribut || ""}></td>`;
  };
  const angka = ' inputmode="decimal" autocomplete="off" placeholder="0"';
  const jumlah = `<td class="pl-jumlah" data-label="${escapeAttr(L.jumlah())}" data-pl-jumlah>${escapeHtml(poTeksAngka(poJumlahBaris(jenis, b)))}</td>`;
  const sel =
    jenis === "pr"
      ? [
          kotak("nama", "pl-nama"),
          kotak("spek", "pl-spek"),
          kotak("qty", "pl-qty", angka),
          kotak("satuan", "pl-sat", ' placeholder="SET" autocomplete="off" spellcheck="false"'),
          kotak("harga", "pl-harga", angka),
          jumlah,
          kotak("pemasok", "pl-pemasok"),
          kotak("catatan", "pl-catatan"),
        ]
      : [
          kotak("produk", "pl-nama"),
          kotak("spek", "pl-spek"),
          kotak("qty", "pl-qty", angka),
          kotak("satuan", "pl-sat", ' placeholder="SET" autocomplete="off"'),
          kotak("harga", "pl-harga", angka),
          jumlah,
          kotak("catatan", "pl-catatan"),
        ];
  const hapus = tt(`Hapus baris ${i + 1}`, `Remove row ${i + 1}`);
  return `<tr data-pl="${i}">
      <td class="fl-no">${i + 1}</td>${sel.join("")}
      <td class="fl-act"><button type="button" class="rm-row" data-pl-del="${i}" title="${escapeAttr(hapus)}" aria-label="${escapeAttr(hapus)}"><i class="bi bi-x-lg" aria-hidden="true"></i></button></td>
    </tr>`;
}

// Mata uang daftar: PR = Mata Uang Perkiraan (panel PR), PO = Mata Uang PO
function poMata(jenis) {
  const el = jenis === "pr" ? prIsian("prMataUang") : poIsian("currency");
  return (el && el.value) || (jenis === "pr" ? "IDR" : "USD");
}

function poGambarKaki(jenis) {
  const kaki = document.getElementById(jenis === "pr" ? "poPrFoot" : "poPoFoot");
  if (kaki) {
    const total = poTotal(jenis, poBaris[jenis]);
    const label = jenis === "pr" ? tt("Total Harga (perkiraan)", "Total Price (estimate)") : "TOTAL";
    kaki.innerHTML = `<div class="fl-sum fl-sum--total"><span>${escapeHtml(label)}</span><b>${escapeHtml(total ? `${poMata(jenis)} ${formatNilai(total)}` : "—")}</b></div>`;
  }
  if (jenis === "po") poGambarStatus();
}

function poGambar(jenis) {
  const body = document.getElementById(jenis === "pr" ? "poPrBody" : "poPoBody");
  if (!poBaris[jenis].length) poBaris[jenis] = [poBarisBaru(jenis)];
  // Baris PR lama ("1 SET" satu teks) dari payload / draf: dipecah ke kotak Qty & Satuan
  if (jenis === "pr") {
    poBaris.pr = poBaris.pr.map((b) => {
      const x = poPrBaku(b);
      return x === b ? b : Object.assign(poBarisBaru("pr"), x);
    });
  }
  if (body) body.innerHTML = poBaris[jenis].map((b, i) => poBarisHtml(jenis, b, i)).join("");
  poGambarKaki(jenis);
}

// Keterangan "ikut PR" & tombol Salin ulang di kepala daftar PO
function poGambarStatus() {
  const ket = document.getElementById("poIkutPr");
  const tombol = document.getElementById("btnPoSalinPr");
  const adaPr = poBarisBersih("pr", poPrItemsTaut()).length > 0;
  if (ket) {
    ket.textContent = !adaPr ? "" : poManual ? tt("Diubah sendiri, jadi tidak mengikuti PR lagi", "Edited by hand, so it no longer follows the PR") : tt("Mengikuti PR otomatis", "Follows the PR automatically");
    ket.classList.toggle("is-manual", poManual && adaPr);
  }
  if (tombol) tombol.hidden = !(poManual && adaPr);
}

/* ---------- Doc No (Groupware) ---------- */

function poDocNoBawaan(iso) {
  const tgl = /^\d{4}-\d{2}/.test(String(iso || "")) ? String(iso) : todayISO();
  return `DST-${tgl.slice(2, 4)}${tgl.slice(5, 7)}-0000`;
}
const poDocNoAdalahBawaan = (v) => PO_DOCNO_RE.test(String(v == null ? "" : v).trim());

// Doc No yang dicetak di PO: isian tersimpan, atau bawaan bulan Tanggal PO
function poDocNoCetak(p, iso) {
  const v = String((p && p.docNo) || "").trim();
  return v && !poDocNoAdalahBawaan(v) ? v : poDocNoBawaan(iso);
}

// Kotak kosong / masih bawaan -> bawaan bulan Tanggal PO
function poIsiDocNoBawaan() {
  const kotak = poIsian("docNo");
  if (!kotak) return;
  const kini = kotak.value.trim();
  if (!kini || poDocNoAdalahBawaan(kini)) {
    const bawaan = poDocNoBawaan((poIsian("docDate") || {}).value);
    if (kotak.value !== bawaan) kotak.value = bawaan;
  }
}

/* ---------- Tenggat Waktu PR ---------- */

// Selisih hari Tanggal Permintaan (= tanggal PR) s.d. Tgl. Barang Masuk, selama belum diketik sendiri
function poHitungTenggat() {
  const el = prIsian("prTenggat");
  if (!el || (el.value.trim() && el.dataset.autoFill !== "1")) return;
  const a = parseLocalDate((prIsian("docDate") || {}).value);
  const b = parseLocalDate((prIsian("prTglMasuk") || {}).value);
  const hari = a && b && b >= a ? Math.round((b - a) / 86400000) : null;
  if (hari == null) {
    if (el.dataset.autoFill === "1") el.value = "";
    delete el.dataset.autoFill;
    return;
  }
  el.value = `${hari} Hari`;
  el.dataset.autoFill = "1";
}

/* ---------- SERI NOMOR PO PER ROLE ---------- */

// Seri nomor PO role ini (DOCNUM_SUBTYPES.po): Purchasing / Engineering deretnya sendiri, lainnya EXIM
function poSeriRole() {
  const peran = typeof peranSaya === "function" ? peranSaya() : "";
  return peran === "purchasing" ? "Purchasing" : peran === "engineering" ? "Engineering" : "EXIM";
}
/* Purchasing & Engineering: pilihan Seri Nomor terkunci ke deretnya sendiri
   (nomornya juga ditolak database bila bukan deretnya, next_po_pr_number).
   EXIM: bebas memilih, bawaan EXIM. Pop-up Ubah Isian mengunci seri ke
   deret nomor yang dibuka (docnum-view.js) -- tidak disentuh di sini. */
function poTerapkanSeri() {
  const sel = poIsian("poSeri");
  if (!sel || (typeof dnUbahSesi !== "undefined" && dnUbahSesi)) return;
  const bebas = typeof canEdit !== "function" || canEdit();
  const seri = poSeriRole();
  if (!bebas) {
    [...sel.options].forEach((o) => (o.defaultSelected = o.value === seri));
    sel.value = seri;
  }
  sel.disabled = !bebas;
  // Penanda kunci deret: tab riwayat (docnum-view.js) tidak memindahkan pilihan ini
  sel.toggleAttribute("data-seri-terkunci", !bebas);
  sel.title = bebas
    ? tt("Tiap role punya format dan nomor awal PO sendiri. Ubah lewat Atur Nomor Urut.", "Each role has its own PO format and starting number. Change them with Set Sequence Number.")
    : tt(`PO ${seri} memakai deret nomornya sendiri`, `${seri} POs use their own number series`);
}

/* ---------- LINKED PR (form PO) ---------- */

/* PR yang ditautkan di form PO: { id, nomor, payload } -- payload = isian
   pr* PR itu, SALINAN yang ikut tersimpan di PO (cetak PR & Groupware PO
   tidak perlu membaca PR-nya lagi). PO LAMA (nomor PO & PR sekaligus)
   membawa PR-nya sendiri: { id: "", nomor: "", payload, lama: true } --
   dipertahankan selama tidak ada PR yang dipilih (poPrLama). */
let poPrTaut = null;
let poPrLama = null;
// Pilihan Linked PR: PR yang sudah terbit (terbaru dulu) & PO yang sudah memakainya
const PO_PR_MAKS = 500;
let poPrDaftar = [];
let poPrDipakai = new Map(); // id PR -> [{ id, nomor }] PO yang menautkannya
let poPrDimuatPada = 0;
let poPrMuatJanji = null;
/* Daftar PR dibaca ulang paling cepat tiap 15 detik -- 5 menit selama
   realtime hidup: kabar document_numbers jenis PR / PO menandainya basi
   (poPrBasi, dipanggil dnRtProses di docnum-view.js), jadi tidak perlu
   membaca ratusan PR berikut daftar barangnya setiap kali pilihannya
   disentuh. */
function poPrSegarMs() {
  const k = typeof realtimeKeadaan === "function" ? realtimeKeadaan().kode : "mati";
  return k === "aktif" ? 300000 : 15000;
}
function poPrBasi() {
  poPrDimuatPada = 0;
}

// Isian pr* sebuah payload (tanpa penanda tautan) -- salinan PR
function poIsianPr(p) {
  const salinan = {};
  Object.keys(p || {}).forEach((k) => {
    if (/^pr[A-Z]/.test(k) && k !== "prId" && k !== "prNomor") salinan[k] = p[k];
  });
  return salinan;
}
const poAdaIsianPr = (salinan) =>
  Object.keys(salinan).some((k) => {
    const v = salinan[k];
    return Array.isArray(v) ? v.length > 0 : String(v == null ? "" : v).trim() !== "";
  });

// Baris PR (document_numbers) -> tautan form PO
function poTautDariBaris(r) {
  const salinan = poIsianPr(r.payload);
  if (!salinan.prTanggal && r.doc_date) salinan.prTanggal = r.doc_date;
  return { id: String(r.id), nomor: String(r.doc_number || ""), payload: salinan };
}

// Payload PO tersimpan -> tautan: PR tertaut (prId), PR bawaan PO lama, atau null
function poTautDariPayload(x) {
  const salinan = poIsianPr(x);
  if (x && x.prId) {
    // prNo salinan = nomor PR bila PR-nya tanpa No. Pembelian kertas (poSalinanPr): dikembalikan
    if (x.prNomor && salinan.prNo === x.prNomor) delete salinan.prNo;
    return { id: String(x.prId), nomor: String(x.prNomor || ""), payload: salinan };
  }
  return poAdaIsianPr(salinan) ? { id: "", nomor: "", payload: salinan, lama: true } : null;
}

/* Salinan PR yang ikut tersimpan di PO: seluruh isian pr*-nya; prNomor =
   nomor PR yang ditautkan, dan No. Pembelian (prNo -- tercetak di PR,
   "PR Number" di Groupware PO) = No. Pembelian PR kertasnya, atau nomor
   PR itu sendiri. */
function poSalinanPr(taut) {
  const salin = Object.assign({}, (taut && taut.payload) || {});
  if (taut && taut.id) {
    salin.prNomor = taut.nomor;
    if (!String(salin.prNo == null ? "" : salin.prNo).trim()) salin.prNo = taut.nomor;
  }
  return salin;
}

// PO lain (bukan yang sedang diubah) yang sudah menautkan PR ini
function poPrDipakaiLain(id) {
  const sendiri = typeof dnEditingId !== "undefined" && dnEditingId != null ? String(dnEditingId) : "";
  return (poPrDipakai.get(String(id)) || []).filter((x) => x.id !== sendiri);
}

function poLabelPr(r) {
  const p = r.payload || {};
  const barang = poBarisBersih("pr", p.prItems);
  const produk = p.prProduk || (barang[0] && barang[0].nama) || "";
  const bagian = [r.doc_number || r.id];
  if (p.prNo && p.prNo !== r.doc_number) bagian.push(p.prNo);
  if (produk) bagian.push(produk);
  const tgl = r.doc_date || p.prTanggal;
  if (tgl) bagian.push(fmtDate(tgl));
  let label = bagian.join(" · ");
  const lain = poPrDipakaiLain(r.id);
  if (lain.length) label += tt(` (dipakai PO ${lain.map((x) => x.nomor).join(", ")})`, ` (used by PO ${lain.map((x) => x.nomor).join(", ")})`);
  return label;
}

// Pilihan Linked PR (option) -- PR tertaut yang belum / tidak lagi termuat tetap jadi pilihan, berlabel salinannya
function poGambarPilihanPr() {
  const sel = poIsian("prId");
  if (!sel) return;
  const pilih = poPrTaut && poPrTaut.id ? poPrTaut.id : "";
  const daftar = poPrDaftar.slice();
  if (pilih && !daftar.some((r) => String(r.id) === pilih)) {
    daftar.unshift({ id: pilih, doc_number: poPrTaut.nomor || pilih, doc_date: (poPrTaut.payload || {}).prTanggal, payload: poPrTaut.payload });
  }
  const html =
    `<option value="">${escapeHtml(tt("Tanpa PR", "No PR"))}</option>` +
    daftar.map((r) => `<option value="${escapeAttr(String(r.id))}">${escapeHtml(poLabelPr(r))}</option>`).join("");
  if (sel.dataset.pilihanHtml !== html) {
    sel.innerHTML = html;
    sel.dataset.pilihanHtml = html;
  }
  sel.value = pilih;
}

// Ringkasan PR tertaut di bawah pilihannya
function poGambarRingkasPr() {
  const el = document.getElementById("poPrRingkas");
  if (!el) return;
  if (!poPrTaut) {
    el.innerHTML = "";
    return;
  }
  const p = poPrTaut.payload || {};
  const n = poBarisBersih("pr", p.prItems).length;
  const bagian = [];
  if (poPrTaut.lama) {
    bagian.push(`<span>${escapeHtml(tt("PR tercatat di PO ini (PO lama)", "PR recorded in this PO (older PO)"))}${p.prNo ? ` · <b>${escapeHtml(p.prNo)}</b>` : ""}</span>`);
  } else {
    const noKertas = p.prNo && p.prNo !== poPrTaut.nomor ? ` · ${escapeHtml(tt("No. Pembelian", "Purchase No."))} <b>${escapeHtml(p.prNo)}</b>` : "";
    bagian.push(`<span>PR <b>${escapeHtml(poPrTaut.nomor)}</b>${noKertas}</span>`);
  }
  if (p.prProduk) bagian.push(`<span>${escapeHtml(p.prProduk)}</span>`);
  bagian.push(`<span>${escapeHtml(tt(`${n} barang`, `${n} item${n === 1 ? "" : "s"}`))}</span>`);
  if (p.prDepartemen) bagian.push(`<span>${escapeHtml(tt("Dept.", "Dept."))} ${escapeHtml(p.prDepartemen)}</span>`);
  if (p.prTanggal) bagian.push(`<span>${escapeHtml(tt("Diminta", "Requested"))} ${escapeHtml(fmtDate(p.prTanggal))}</span>`);
  if (p.prTglMasuk) bagian.push(`<span>${escapeHtml(tt("Barang masuk", "Goods in"))} ${escapeHtml(fmtDate(p.prTglMasuk))}</span>`);
  const lain = poPrTaut.id ? poPrDipakaiLain(poPrTaut.id) : [];
  if (lain.length) {
    const nomor = lain.map((x) => x.nomor).join(", ");
    bagian.push(`<span class="po-taut-peringatan"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ${escapeHtml(tt(`Sudah dipakai PO ${nomor}`, `Already used by PO ${nomor}`))}</span>`);
  }
  el.innerHTML = bagian.join("");
}

/* Daftar PR (document_numbers doc_type 'pr', terbaru dulu) & PO yang sudah
   menautkannya -- dibaca saat tab PO dibuka / pilihan disentuh, paling
   cepat tiap poPrSegarMs() (opsi.segar: sekarang). Permintaan yang sedang
   jalan dipakai bersama. PR tertaut yang sedang dibuka diperbarui dari
   PR-nya (sumber kebenaran): PO yang mengikuti PR ikut berubah. */
function poMuatDaftarPr(opsi) {
  if (poPrMuatJanji) return poPrMuatJanji;
  if (!(opsi && opsi.segar) && poPrDimuatPada && Date.now() - poPrDimuatPada < poPrSegarMs()) return Promise.resolve(poPrDaftar);
  poPrMuatJanji = (async () => {
    try {
      const [pr, po] = await Promise.all([
        supabaseClient
          .from("document_numbers")
          .select("id, doc_number, doc_date, requester, department, payload")
          .eq("doc_type", "pr")
          .order("doc_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(PO_PR_MAKS),
        supabaseClient
          .from("document_numbers")
          .select("id, doc_number, payload")
          .in("doc_type", typeof DOCNUM_SUBTYPES !== "undefined" && DOCNUM_SUBTYPES.po ? Object.values(DOCNUM_SUBTYPES.po).map((s) => s.key) : ["po"])
          .not("payload->>prId", "is", null)
          .limit(PO_PR_MAKS * 4),
      ]);
      if (pr.error) throw pr.error;
      poPrDaftar = Array.isArray(pr.data) ? pr.data : [];
      const dipakai = new Map();
      ((po && !po.error && po.data) || []).forEach((r) => {
        const id = String((r.payload || {}).prId || "");
        if (!id) return;
        if (!dipakai.has(id)) dipakai.set(id, []);
        dipakai.get(id).push({ id: String(r.id), nomor: r.doc_number });
      });
      poPrDipakai = dipakai;
      poPrDimuatPada = Date.now();
      // PR tertaut diperbarui dari PR-nya (mis. diubah sesudah PO ini dibuat)
      if (poPrTaut && poPrTaut.id) {
        const hidup = poPrDaftar.find((r) => String(r.id) === poPrTaut.id);
        if (hidup) {
          poPrTaut = poTautDariBaris(hidup);
          if (!poManual) poSelaraskanDariPr();
        }
      }
    } catch (e) {
      console.warn("Daftar PR tidak termuat:", e);
    } finally {
      poPrMuatJanji = null;
    }
    poGambarPilihanPr();
    poGambarRingkasPr();
    poGambarStatus();
    return poPrDaftar;
  })();
  return poPrMuatJanji;
}

/* Linked PR dipilih: barang, qty, satuan, catatan, harga perkiraan (mata
   uang sama) & supplier PR itu tersalin ke PO. Daftar PO yang sudah diubah
   sendiri ditanyakan dulu sebelum diganti. "Tanpa PR": PR bawaan PO lama
   (bila ada) kembali, daftar PO dibiarkan. */
function poPilihPr(id) {
  const kunci = String(id || "");
  if (!kunci) {
    poPrTaut = poPrLama;
    poGambarRingkasPr();
    poGambarStatus();
    return;
  }
  const r = poPrDaftar.find((x) => String(x.id) === kunci);
  if (!r) return;
  poPrTaut = poTautDariBaris(r);
  const terapkan = () => {
    poSelaraskanDariPr({ paksa: true });
    poGambarRingkasPr();
  };
  const adaSendiri = poManual && poBarisBersih("po", poBaris.po).length > 0;
  if (!adaSendiri || typeof showConfirm !== "function") return terapkan();
  /* Daftar PO sudah diubah sendiri: ditanya dulu. "Pertahankan" = PR tetap
     tertaut, daftar PO dibiarkan (tombol Salin ulang dari PR tersedia). */
  poGambarRingkasPr();
  poGambarStatus();
  showConfirm(
    tt("Anda sudah mengubah daftar barang PO ini. Kalau diganti, perubahannya hilang.",
      "You already edited this PO's item list. Replacing it discards your changes."),
    terapkan,
    {
      title: tt("Ganti dengan Barang PR Ini?", "Replace with This PR's Items?"),
      tone: "primary",
      icon: "bi-cart-check",
      confirmText: tt("Pakai Barang PR", "Use PR Items"),
      cancelText: tt("Pertahankan Daftar PO", "Keep PO List"),
    },
  );
}

/* Dari riwayat PR: "Buat PO dari PR Ini" -- pindah ke form PO, PR itu
   langsung tertaut (daftar PR dibaca ulang dulu supaya PR terbaru ada). */
async function poBuatDariPr(id) {
  if (typeof bolehUbahDocNum === "function" && !bolehUbahDocNum("po")) return;
  if (typeof showDocNumTab === "function") showDocNumTab("po");
  if (typeof dnAturTampilan === "function") dnAturTampilan("ajukan");
  await poMuatDaftarPr({ segar: true });
  const sel = poIsian("prId");
  if (!sel) return;
  if (!poPrDaftar.some((r) => String(r.id) === String(id))) {
    showToast(tt("PR itu tidak ditemukan. Mungkin baru saja dihapus.", "That PR was not found. It may have just been deleted."), "danger");
    return;
  }
  sel.value = String(id);
  poPilihPr(String(id));
  if (typeof fokuskan === "function") fokuskan(sel);
}

/* ---------- jalur form Nomor Dokumen (docnum-view.js) ---------- */

// PO: daftar barang PO, salinan PR tertaut (prId = pilihan Linked PR), Doc No bawaan tidak disimpan
function poBacaForm(out) {
  const po = poBarisBersih("po", poBaris.po);
  if (po.length) out.poItems = po;
  if (poManual && po.length) out.poManual = true;
  if ("docNo" in out && poDocNoAdalahBawaan(out.docNo)) out.docNo = "";
  if (poPrTaut && (!poPrTaut.id || String(out.prId || "") === poPrTaut.id)) Object.assign(out, poSalinanPr(poPrTaut));
  // PO lama (PR bawaan, tanpa tautan) / tanpa PR: tidak menyimpan prId kosong
  if (!out.prId) delete out.prId;
  return out;
}

// PR: daftar barang PR; Tanggal Permintaan (docDate) = tanggal PR, juga prTanggal untuk cetakan & Groupware PO
function prBacaForm(out) {
  const pr = poBarisBersih("pr", poBaris.pr);
  if (pr.length) out.prItems = pr;
  if (out.docDate) out.prTanggal = out.docDate;
  return out;
}

function poValidasi() {
  if (poBarisBersih("po", poBaris.po).length || poBarisBersih("pr", poPrItemsTaut()).length) return [];
  const panel = poPanel();
  const kotak = panel && panel.querySelector('#poPoBody [data-pl-f="produk"]');
  if (kotak) kotak.classList.add("is-invalid");
  return [tt("Isi minimal satu barang di daftar PO, atau pilih PR-nya di Linked PR.", "Fill in at least one item in the PO list, or choose its PR under Linked PR.")];
}

function prValidasi() {
  if (poBarisBersih("pr", poBaris.pr).length) return [];
  const panel = prPanel();
  const kotak = panel && panel.querySelector('#poPrBody [data-pl-f="nama"]');
  if (kotak) kotak.classList.add("is-invalid");
  return [tt("Isi sedikitnya satu barang di daftar PR.", "Fill in at least one item in the PR list.")];
}

// Form PO dikosongkan (resetDocNumForm): tanpa PR tertaut, seri nomor role-nya, Doc No bawaan
function poReset() {
  poBaris.po = [poBarisBaru("po")];
  poManual = false;
  poPrTaut = null;
  poPrLama = null;
  const kotak = poIsian("poPenjualNama");
  if (kotak) delete kotak.dataset.autoFill;
  poGambar("po");
  poGambarPilihanPr();
  poGambarRingkasPr();
  poTerapkanSeri();
  poIsiDocNoBawaan();
}

// Form PR dikosongkan: daftar barang kosong, Tenggat dihitung lagi
function prReset() {
  poBaris.pr = [poBarisBaru("pr")];
  const tenggat = prIsian("prTenggat");
  if (tenggat) delete tenggat.dataset.autoFill;
  poGambar("pr");
  poHitungTenggat();
}

function poFotoDraf(tab) {
  if (tab === "pr") return { tab: "pr", baris: JSON.parse(JSON.stringify(poBaris.pr)) };
  return {
    tab: "po",
    baris: JSON.parse(JSON.stringify(poBaris.po)),
    manual: poManual,
    taut: poPrTaut ? JSON.parse(JSON.stringify(poPrTaut)) : null,
    lama: poPrLama ? JSON.parse(JSON.stringify(poPrLama)) : null,
  };
}

function poPulihkanDraf(d) {
  if (!d) return;
  if (d.tab === "pr") {
    poBaris.pr = Array.isArray(d.baris) ? d.baris : [];
    poGambar("pr");
    return;
  }
  poBaris.po = Array.isArray(d.baris) ? d.baris : (d.baris && d.baris.po) || [];
  poManual = !!d.manual;
  poPrTaut = d.taut || null;
  poPrLama = d.lama || null;
  poGambar("po");
  poGambarPilihanPr();
  poGambarRingkasPr();
}

// PO tersimpan dibuka untuk diubah (mulaiUbahDocNum)
function poMuatPayload(p) {
  const x = p || {};
  poBaris.po = (Array.isArray(x.poItems) ? x.poItems : []).map((b) => Object.assign(poBarisBaru("po"), b));
  poPrTaut = poTautDariPayload(x);
  poPrLama = poPrTaut && poPrTaut.lama ? poPrTaut : null;
  const adaPr = poBarisBersih("pr", poPrItemsTaut()).length > 0;
  poManual = !!x.poManual || (!!poBaris.po.length && !adaPr);
  // PO belum berbaris tapi PR-nya berbarang: daftar PO dibentuk dari PR
  if (!poBaris.po.length && adaPr && !poManual) poSelaraskanDariPr();
  else poGambar("po");
  poGambarPilihanPr();
  poGambarRingkasPr();
  poIsiDocNoBawaan();
  // PR terbaru dari database (pilihan & salinannya)
  if (poPrTaut && poPrTaut.id) poMuatDaftarPr({ segar: true });
}

// PR tersimpan dibuka untuk diubah (mulaiUbahDocNum)
function prMuatPayload(p) {
  const x = p || {};
  poBaris.pr = (Array.isArray(x.prItems) ? x.prItems : []).map((b) => Object.assign(poBarisBaru("pr"), b));
  poGambar("pr");
  poHitungTenggat();
}

/* Departemen bawaan = role-nya sendiri (bukan EXIM) bagi peran yang hanya
   membuka PR & PO (Purchasing, Engineering, PPIC), selama belum dipilih. */
function poDepartemenRole(panel) {
  const dept = panel && panel.querySelector('[data-dn="department"]');
  if (!dept || typeof hanyaPoPr !== "function" || !hanyaPoPr() || dept.dataset.disentuh) return;
  const label = aturanPeran().label;
  const opsi = [...dept.options].find((o) => o.value === label);
  if (opsi) {
    [...dept.options].forEach((o) => (o.defaultSelected = o === opsi));
    dept.value = label;
  }
}

/* Tab PO dibuka (showDocNumTab): seri nomor role-nya, departemen, Doc No
   bawaan bulan Tanggal PO, daftar PR untuk Linked PR. */
function poSaatDibuka() {
  poTerapkanSeri();
  poDepartemenRole(poPanel());
  poIsiDocNoBawaan();
  poMuatDaftarPr();
}

// Tab PR dibuka: departemen role-nya, Tenggat dari Tanggal Permintaan
function prSaatDibuka() {
  poDepartemenRole(prPanel());
  poHitungTenggat();
}

/* ---------- PENDENGAR ---------- */

// Baris KOSONG disisipkan: isi daftar tidak berubah, jadi PO tidak dianggap diubah sendiri
function poSisipBaris(jenis, idx) {
  poBaris[jenis].splice(idx + 1, 0, poBarisBaru(jenis));
  poGambar(jenis);
}

function poPasangTabel(jenis) {
  const body = document.getElementById(jenis === "pr" ? "poPrBody" : "poPoBody");
  if (!body) return;
  body.addEventListener("input", (e) => {
    const el = e.target;
    const f = el.dataset.plF;
    const tr = el.closest("[data-pl]");
    if (!f || !tr) return;
    const b = poBaris[jenis][Number(tr.dataset.pl)];
    if (!b) return;
    if (PO_ANGKA[jenis].has(f)) {
      formatKotakRupiah(el);
      b[f] = poAngka(el.value) || "";
    } else b[f] = el.value;
    el.classList.remove("is-invalid");
    const sel = tr.querySelector("[data-pl-jumlah]");
    if (sel) sel.textContent = poTeksAngka(poJumlahBaris(jenis, b));
    if (jenis === "po") poManual = true;
    poGambarKaki(jenis);
  });
  /* Enter = turun ke kotak yang sama di baris berikutnya (baris terakhir:
     baris baru); Ctrl/⌘+Enter = sisipkan baris kosong TEPAT di bawah baris
     aktif -- sama dengan Rincian Biaya Pengajuan Dana. */
  body.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    const f = e.target.dataset.plF;
    const tr = e.target.closest("[data-pl]");
    if (!f || !tr) return;
    e.preventDefault();
    const idx = Number(tr.dataset.pl);
    const sisip = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
    if (sisip || idx === poBaris[jenis].length - 1) poSisipBaris(jenis, idx);
    const kolom = sisip ? (jenis === "pr" ? "nama" : "produk") : f;
    const tuju = body.querySelector(`[data-pl="${idx + 1}"] [data-pl-f="${kolom}"]`);
    if (tuju) {
      tuju.focus();
      if (!sisip && typeof tuju.select === "function") tuju.select();
    }
  });
  body.addEventListener("click", (e) => {
    const del = e.target.closest("[data-pl-del]");
    if (!del) return;
    poBaris[jenis].splice(Number(del.dataset.plDel), 1);
    if (jenis === "po") poManual = true;
    poGambar(jenis);
  });
  const tambah = document.getElementById(jenis === "pr" ? "btnPoPrTambah" : "btnPoPoTambah");
  if (tambah) {
    tambah.addEventListener("click", () => {
      poSisipBaris(jenis, poBaris[jenis].length - 1);
      const kotak = body.querySelector(`tr:last-child [data-pl-f="${jenis === "pr" ? "nama" : "produk"}"]`);
      if (kotak) kotak.focus();
    });
  }
}

(function pasangFormPr() {
  const panel = prPanel();
  if (!panel) return;
  poPasangTabel("pr");
  panel.addEventListener("input", (e) => {
    const k = e.target.dataset && e.target.dataset.dn;
    if (k === "prTenggat") delete e.target.dataset.autoFill;
  });
  panel.addEventListener("change", (e) => {
    const k = e.target.dataset && e.target.dataset.dn;
    if (k === "department") e.target.dataset.disentuh = "1";
    if (k === "docDate" || k === "prTglMasuk") poHitungTenggat();
    if (k === "prMataUang") poGambarKaki("pr");
  });
  pasangPilihPihak(prIsian("prPemasok"), { daftar: () => ["Overseas", "Lokal"].concat(masterNama("supplier")), ejaan: (nama) => masterEjaanNama("supplier", nama) });
  poGambar("pr");
})();

(function pasangFormPo() {
  const panel = poPanel();
  if (!panel) return;
  poPasangTabel("po");
  pasangPilihPihak(poIsian("poPenjualNama"), { daftar: () => masterNama("supplier"), ejaan: (nama) => masterEjaanNama("supplier", nama) });
  panel.addEventListener("input", (e) => {
    const k = e.target.dataset && e.target.dataset.dn;
    if (!k) return;
    if (k === "poPenjualNama") delete e.target.dataset.autoFill;
  });
  panel.addEventListener("change", (e) => {
    const k = e.target.dataset && e.target.dataset.dn;
    if (k === "department") e.target.dataset.disentuh = "1";
    if (k === "poPenjualNama") poIsiPenjual();
    // Bulan Doc No bawaan ikut Tanggal PO
    if (k === "docDate" && poDocNoAdalahBawaan((poIsian("docNo") || {}).value)) poIsiDocNoBawaan();
    // Linked PR dipilih / dilepas
    if (k === "prId") poPilihPr(e.target.value);
    // Mata uang berganti: judul kolom, total, dan harga PR yang ikut ke PO
    if (k === "currency") {
      panel.querySelectorAll("[data-mata-po]").forEach((el) => (el.textContent = poMata("po")));
      if (!poSelaraskanDariPr()) poGambarKaki("po");
    }
  });
  // Fokus ke Doc No yang masih bawaan: "0000" langsung terpilih, tinggal diketik
  panel.addEventListener("focusin", (e) => {
    const kotak = e.target;
    if (!kotak.matches) return;
    // Pilihan Linked PR disentuh: daftar PR dibaca ulang bila sudah lewat 15 detik
    if (kotak.matches('[data-dn="prId"]')) poMuatDaftarPr();
    if (!kotak.matches('[data-dn="docNo"]') || !poDocNoAdalahBawaan(kotak.value)) return;
    const pilih = () => {
      if (document.activeElement !== kotak || !poDocNoAdalahBawaan(kotak.value)) return;
      const n = kotak.value.trim().length;
      try {
        kotak.setSelectionRange(n - 4, n);
      } catch (err) {
        /* kotak tanpa kursor */
      }
    };
    pilih();
    setTimeout(pilih, 0);
  });
  // Pilihan Linked PR disentuh dengan kursor / jari: daftar PR dibaca ulang (paling cepat tiap 15 detik)
  const pilihPr = poIsian("prId");
  if (pilihPr) pilihPr.addEventListener("pointerdown", () => poMuatDaftarPr(), { passive: true });
  const muatUlang = document.getElementById("btnPoPrMuat");
  if (muatUlang) muatUlang.addEventListener("click", () => poMuatDaftarPr({ segar: true }));

  const salin = document.getElementById("btnPoSalinPr");
  if (salin) {
    salin.addEventListener("click", () => {
      if (!poSelaraskanDariPr({ paksa: true })) return;
      showToast(tt("Daftar barang PO disalin ulang dari PR.", "The PO item list was copied again from the PR."), "success");
    });
  }

  poGambar("po");
  poGambarPilihanPr();
  poIsiDocNoBawaan();
})();
