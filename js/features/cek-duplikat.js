"use strict";

/* ==================================================================
   NOMOR GANDA DI FORM JADWAL

   1. NO. INVOICE -- DITOLAK. Satu No. Invoice hanya untuk satu jadwal per
      supplier (Import) / customer (Export): nomor yang sudah dipakai
      jadwal lain dengan pihak yang sama di buku yang sama tidak bisa
      disimpan. Begitu juga nomor yang House / Master B/L-AWB-nya pun sama
      dengan jadwal itu, walau nama perusahaannya ditulis lain -- itu
      kiriman yang sama. Ditandai merah di bawah kotaknya saat diketik,
      lalu ditahan saat Simpan (tombolnya membuka jadwal yang sudah ada).
        - Nama dibandingkan tanpa bentuk usaha & tanda baca ("PT. ABC Tbk"
          = "ABC"); supplier / customer lain boleh bernomor sama.
        - Supplier / customer belum diisi: belum bisa dinilai, jadi
          ditanyakan saja.
        - Jadwal lama yang SUDAH dobel tetap bisa diubah (tidak ada nomor
          baru yang bentrok): hanya ditandai, supaya bisa dibereskan.
        - Satu invoice yang memang dikirim bertahap: beri pembeda di
          nomornya, mis. "INV-001 (Partial 2)".
      Sebelum menyimpan, jadwal terakhir & jadwal yang bentrok dibaca
      langsung dari database (dupBacaTerbaru): simpanan pengguna lain --
      atau simpanan sendiri yang jawabannya tidak sampai karena koneksi
      putus -- belum tentu sudah ada di layar ini, dan yang sudah dihapus
      tidak boleh terus menahan.

   2. HOUSE B/L-AWB -- DITANYAKAN ("Tetap Simpan"): sudah dipakai jadwal
      lain (kedua buku). Begitu juga MASTER B/L-AWB yang sama bila kedua
      jadwalnya tanpa House (B/L langsung).

   Yang lain BOLEH SAMA dan tidak diperiksa:
     - No. Aju & No. SPPB / PEB -- kiriman kurir bernilai rendah semuanya
       berisi "CONSIGNEE NOTE" (aturAjuConsigneeNote, modal-fields.js);
     - Master B/L-AWB yang punya House -- satu master dipakai beberapa
       jadwal (konsolidasi LCL / udara).

   Dicocokkan tanpa beda huruf besar/kecil, spasi & tanda baca
   ("PFSX-260480" = "pfsx 260480"), per nomor kalau satu kotak memuat
   beberapa. Isian pengisi ("-", "TBA", "N/A") diabaikan.

   Jadwal yang terlanjur dobel ditandai di papan (invoiceDobelBuku):
   lencana "Dobel" di samping No. Invoice & saringannya di atas daftar.
================================================================== */

const DUP_PENGISI = new Set(["NA", "NIL", "TBA", "TBC", "NONE", "BELUM", "KOSONG", "PENDING", "NOINVOICE", "TANPAINVOICE"]);
// Bentuk usaha tidak membedakan perusahaan
const DUP_BENTUK_USAHA = new Set(["PT", "CV", "UD", "TBK", "PERSERO", "CO", "LTD", "LIMITED", "INC", "CORP", "CORPORATION", "COMPANY", "LLC", "PTE", "PTY", "SDN", "BHD", "GMBH", "PLC", "JSC", "KFT", "SRL", "BV", "NV", "AG", "SA"]);

function dupPecah(nilai) {
  return String(nilai == null ? "" : nilai)
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

// Kunci pembanding satu nomor -- "" kalau bukan nomor sungguhan
function dupKunci(no, minimal) {
  const k = kunciAlnum(no);
  return k.length < (minimal || 3) || DUP_PENGISI.has(k) || /^0+$/.test(k) ? "" : k;
}

/* Kunci nama perusahaan: "PT. Gajah Tunggal Tbk" & "GAJAH TUNGGAL, PT" =
   "GAJAHTUNGGAL"; "P.T. X" = "X". Nama yang isinya hanya bentuk usaha
   atau bukan huruf Latin dibandingkan apa adanya. */
function dupKunciPihak(nama) {
  const teks = String(nama == null ? "" : nama).toUpperCase();
  const kata = teks
    .replace(/[^0-9A-Z]+/g, " ")
    .trim()
    .replace(/\b([A-Z]) (?=[A-Z]\b)/g, "$1")
    .split(" ")
    .filter(Boolean);
  const inti = kata.filter((k) => !DUP_BENTUK_USAHA.has(k));
  const k = (inti.length ? inti : kata).join("") || teks.replace(/\s+/g, "");
  return DUP_PENGISI.has(k) || /^-*$/.test(k) ? "" : k;
}

/* Yang dibandingkan dari satu jadwal (atau isi form), diingat per jadwal:
   papan memeriksanya tiap digambar ulang. */
const dupIngatan = new WeakMap();
function dupSidik(s) {
  const tanda = [s.invoice, s.party, s.houseBL, s.masterBL, s.mode].join("\u0001");
  const lama = dupIngatan.get(s);
  if (lama && lama.tanda === tanda) return lama;
  const kunci = (v) => dupPecah(v).map((x) => dupKunci(x)).filter(Boolean);
  const house = kunci(s.houseBL);
  const x = {
    tanda,
    mode: s.mode,
    pihak: dupKunciPihak(s.party),
    invoice: pecahNomorInvoice(s.invoice).map((nomor) => ({ nomor, k: dupKunci(nomor, 1) })).filter((n) => n.k),
    house,
    // Master hanya mengenali kiriman yang tidak punya House
    master: house.length ? [] : kunci(s.masterBL),
  };
  dupIngatan.set(s, x);
  return x;
}
const dupAwbSama = (a, b) => a.house.some((k) => b.house.includes(k)) || a.master.some((k) => b.master.includes(k));

/* Hubungan dua jadwal bernomor invoice sama:
   "tolak"  supplier / customer sama (buku yang sama), atau B/L-AWB-nya sama
   "tanya"  buku yang sama, tetapi salah satu nama perusahaannya kosong
   ""       perusahaan lain: nomornya boleh sama */
function dupHubunganInvoice(a, b) {
  if (dupAwbSama(a, b)) return "tolak";
  if (a.mode !== b.mode) return "";
  if (!a.pihak || !b.pihak) return "tanya";
  return a.pihak === b.pihak ? "tolak" : "";
}

/* No. Invoice `isi` yang sudah dipakai jadwal lain.
   isi  { mode, party, invoice ("A, B"), houseBL, masterBL }
   opsi.id     jadwal yang sedang diubah (tidak dobel dengan dirinya)
   opsi.asal   jadwalnya sebelum diubah: dobel yang sudah ada sejak itu = lama
   opsi.semua  pembanding (bawaan: semua jadwal kedua buku)
   Hasil: [{ nomor, kunciNomor, hubungan, lama, kiriman: [...] }]; yang
   baru (menahan simpanan) disebut dulu */
function cariInvoiceDobel(isi, opsi) {
  const o = opsi || {};
  const idSendiri = String(o.id || "");
  const saya = dupSidik(isi);
  const semua = (o.semua || semuaKiriman()).filter((s) => s && String(s.id) !== idSendiri);
  const asal = o.asal ? dupSidik(o.asal) : null;
  const sudahDobel = (k, x, hubungan) => !!asal && asal.invoice.some((n) => n.k === k) && dupHubunganInvoice(asal, x) === hubungan;
  const hasil = [];
  saya.invoice.forEach(({ nomor, k }) => {
    const temuan = [];
    semua.forEach((s) => {
      const x = dupSidik(s);
      if (!x.invoice.some((n) => n.k === k)) return;
      const hubungan = dupHubunganInvoice(saya, x);
      if (hubungan) temuan.push({ s, hubungan, lama: sudahDobel(k, x, hubungan) });
    });
    if (!temuan.length) return;
    const bobot = (x) => (x.hubungan === "tolak" ? 0 : 1) + (x.lama ? 2 : 0);
    temuan.sort((a, b) => bobot(a) - bobot(b));
    hasil.push({ nomor, kunciNomor: k, hubungan: temuan[0].hubungan, lama: temuan[0].lama, kiriman: temuan.map((x) => x.s) });
  });
  return hasil;
}
const invoiceDitolak = (daftar) => daftar.filter((g) => g.hubungan === "tolak" && !g.lama);

// Kotak form -> kolom jadwal lain (kedua buku) yang dibandingkan
const DUP_ISIAN = [
  { id: "fHouseBL", kunci: "houseBL", kolom: ["houseBL"] },
  // Hanya B/L langsung: kedua jadwal tanpa House
  { id: "fMasterBL", kunci: "masterBL", kolom: ["masterBL"], tanpaHouse: true },
];

/* Jadwal LAIN (kedua buku) yang memakai B/L-AWB di `isi` ({ houseBL,
   masterBL }). opsi.id: jadwal yang sedang diubah.
   Hasil: [{ isian, nomor, kiriman: [...] }], satu per nomor yang ganda. */
function cariNomorGanda(isi, opsi) {
  const o = opsi || {};
  const idSendiri = String(o.id || "");
  const semua = o.semua || semuaKiriman();
  const adaHouse = (x) => dupPecah(x && x.houseBL).some((n) => dupKunci(n));
  const hasil = [];
  DUP_ISIAN.forEach((isian) => {
    if (isian.tanpaHouse && adaHouse(isi)) return;
    dupPecah(isi && isi[isian.kunci]).forEach((nomor) => {
      const k = dupKunci(nomor);
      if (!k) return;
      // Nomor yang sama dua kali di satu kotak cukup disebut sekali
      if (hasil.some((h) => h.isian === isian && h.kunciNomor === k)) return;
      const kiriman = semua.filter(
        (s) =>
          s &&
          String(s.id) !== idSendiri &&
          !(isian.tanpaHouse && adaHouse(s)) &&
          isian.kolom.some((kol) => dupPecah(s[kol]).some((x) => dupKunci(x) === k)),
      );
      if (kiriman.length) hasil.push({ isian, nomor, kunciNomor: k, kiriman });
    });
  });
  return hasil;
}

// Label kotaknya apa adanya di layar (B/L vs AWB, SPPB vs PEB ikut moda & buku)
function dupLabel(isian) {
  const lbl = document.querySelector(`label[for="${isian.id}"]`);
  return lbl ? lbl.textContent.replace(/\s+/g, " ").trim() : isian.kunci;
}
const dupPihakBuku = (mode) => (mode === "export" ? "customer" : "supplier");

function dupRingkasKiriman(s) {
  const etd = effectiveEtd(s);
  const eta = effectiveEta(s);
  return [
    dispVal(s.party),
    s.mode === "export" ? "Export" : "Import",
    // Spasi tetap: "ETD" tidak terpisah dari tanggalnya, titik tengah tidak mengawali baris
    etd ? "ETD\u00a0" + fmtDate(etd) : eta ? "ETA\u00a0" + fmtDate(eta) : "",
  ]
    .filter(Boolean)
    .join("\u00a0· ");
}

/* ---------- di form: tanda di bawah kotak ---------- */

function dupIsiForm() {
  const v = (id) => ($("#" + id) || {}).value || "";
  return { mode: activeMode, party: v("fParty"), invoice: ringkasDokInvoice(dokInvoiceForm()).invoice, houseBL: v("fHouseBL"), masterBL: v("fMasterBL") };
}
const dupIdForm = () => ($("#fId") || {}).value || "";
const dupAsalForm = (id) => (id ? semuaKiriman().find((s) => s && String(s.id) === String(id)) : null) || null;

// Semua kotak nomor invoice di form: baris ke-1 lalu baris tambahan (invoice-form.js)
const dupKotakInvoice = () => [$("#fInvoice"), ...$$('#invoiceLainIsi [data-inv-k="nomor"]')].filter(Boolean);

function dupTandai(kotak, tolak, daftar, kalimat) {
  let wadah = document.getElementById("dup-" + kotak.id);
  kotak.classList.toggle("is-ganda", daftar.length > 0 && !tolak);
  kotak.classList.toggle("is-dobel", tolak);
  if (tolak) kotak.setAttribute("aria-invalid", "true");
  else kotak.removeAttribute("aria-invalid");
  if (!daftar.length) {
    if (wadah) {
      wadah.hidden = true;
      wadah.innerHTML = "";
    }
    return;
  }
  if (!wadah) {
    wadah = document.createElement("div");
    wadah.id = "dup-" + kotak.id;
    wadah.setAttribute("role", "status");
    kotak.insertAdjacentElement("afterend", wadah);
  }
  wadah.className = "dup-peringatan" + (tolak ? " dup-peringatan--tolak" : "");
  wadah.hidden = false;
  wadah.innerHTML = daftar
    .map((g) => {
      const s = g.kiriman[0];
      const lain = g.kiriman.length - 1;
      return `<div class="dup-baris"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i><span>${escapeHtml(kalimat(g))} <b>${escapeHtml(dupRingkasKiriman(s))}</b>${
        lain > 0 ? escapeHtml(tt(` dan ${lain} jadwal lain`, ` and ${lain} other schedule${lain === 1 ? "" : "s"}`)) : ""
      } <button type="button" class="dup-lihat" data-dup-buka="${escapeAttr(s.id)}">${escapeHtml(tt("Lihat", "View"))}</button></span></div>`;
    })
    .join("");
}

/* Tandai ulang SEMUA kotak dari isian form saat ini. Dipanggil saat
   mengetik, saat form dibuka, dan sesudah form diisi dari berkas.
   segar: jawaban dupBacaTerbaru -- menggantikan jadwal yang sama di layar.
   Hasil: { invoice, bl } -- cariInvoiceDobel & cariNomorGanda. */
function periksaNomorGandaForm(segar) {
  const id = dupIdForm();
  const isi = dupIsiForm();
  const semua = segar ? segar.baris.concat(semuaKiriman().filter((s) => s && !segar.id.has(String(s.id)))) : semuaKiriman();
  const opsi = { id, asal: dupAsalForm(id), semua };
  const invoice = cariInvoiceDobel(isi, opsi);
  const bl = cariNomorGanda(isi, opsi);
  dupKotakInvoice().forEach((kotak) => {
    const milik = pecahNomorInvoice(kotak.value).map(kunciAlnum);
    const temuan = invoice.filter((g) => milik.includes(g.kunciNomor));
    dupTandai(kotak, invoiceDitolak(temuan).length > 0, temuan, (g) =>
      g.hubungan === "tanya"
        ? tt(`${g.nomor} sudah dipakai. Isi nama ${dupPihakBuku(isi.mode)}-nya supaya bisa dipastikan:`, `${g.nomor} is already used. Fill in the ${dupPihakBuku(isi.mode)} name to be sure:`)
        : tt(`${g.nomor} sudah dipakai untuk ${dupPihakBuku(isi.mode)} ini:`, `${g.nomor} is already used for this ${dupPihakBuku(isi.mode)}:`));
  });
  DUP_ISIAN.forEach((isian) => {
    const kotak = document.getElementById(isian.id);
    if (kotak) dupTandai(kotak, false, bl.filter((g) => g.isian === isian), (g) => tt(`${g.nomor} sudah dipakai:`, `${g.nomor} is already used by:`));
  });
  return { invoice, bl };
}

/* ---------- saat Simpan ---------- */

/* 50 jadwal terakhir & jadwal ber-id `idBentrok`, langsung dari database
   (kolom pembandingnya saja): { baris: jadwal, id: Set id yang terjawab --
   termasuk yang diminta tetapi sudah tidak ada }. null = tidak terbaca:
   cukup memakai daftar di layar. */
async function dupBacaTerbaru(idBentrok) {
  const kueri = () => supabaseClient.from("shipments").select("id, mode, party, invoice, house_bl, master_bl, etd, eta, etd_update, eta_update");
  try {
    const jawaban = await Promise.all([
      kueri().order("created_at", { ascending: false }).limit(50),
      ...(idBentrok.length ? [kueri().in("id", idBentrok)] : []),
    ]);
    const galat = jawaban.find((j) => j.error);
    if (galat) throw galat.error;
    const peta = new Map(jawaban.flatMap((j) => j.data || []).map((r) => [String(r.id), r]));
    return { baris: [...peta.values()].map(rowToShipment), id: new Set([...peta.keys(), ...idBentrok.map(String)]) };
  } catch (e) {
    console.error("Jadwal terbaru tidak terbaca:", e);
    return null;
  }
}

/* Tombol Simpan. { tolak } No. Invoice dobel -- jangan disimpan;
   { tanya } nomor lain yang ganda -- ditanyakan dulu. Mengubah jadwal
   tanpa menyentuh nomor & pihaknya tidak perlu membaca database. */
async function periksaNomorSimpan() {
  const susun = ({ invoice, bl }) => ({
    tolak: invoiceDitolak(invoice),
    tanya: invoice.filter((g) => g.hubungan === "tanya" && !g.lama).map((g) => Object.assign({ isian: { id: "fInvoice", kunci: "invoice" } }, g)).concat(bl),
  });
  const awal = periksaNomorGandaForm();
  const isi = dupSidik(dupIsiForm());
  const asal = dupAsalForm(dupIdForm());
  if (asal && isi.tanda === dupSidik(asal).tanda) return susun(awal);
  if (!isi.invoice.length && !isi.house.length && !isi.master.length) return susun(awal);
  const bentrok = [...new Set(awal.invoice.concat(awal.bl).flatMap((g) => g.kiriman.map((s) => s.id)))];
  const segar = await dupBacaTerbaru(bentrok);
  return susun(segar ? periksaNomorGandaForm(segar) : awal);
}

// Daftar nomor untuk kotak konfirmasi: [jenis nomor, [nomornya, jadwal yang sudah memakainya]]
const dupBarisPesan = (daftar, label) =>
  daftar.map((g) => {
    const lain = g.kiriman.length - 1;
    return [label ? label(g) : tt("No. Invoice", "Invoice No."), [g.nomor, dupRingkasKiriman(g.kiriman[0]) + (lain > 0 ? tt(` (+${lain} jadwal lain)`, ` (+${lain} more)`) : "")]];
  });

function pesanNomorGanda(ganda) {
  return {
    teks: tt("Pastikan ini bukan jadwal yang sama sebelum disimpan.", "Make sure this is not the same schedule before saving."),
    rincian: dupBarisPesan(ganda, (g) => dupLabel(g.isian)),
  };
}
function pesanInvoiceDobel(tolak, mode) {
  const pihak = dupPihakBuku(mode);
  return {
    teks: tt(`Jadwal ini belum disimpan. Satu No. Invoice hanya boleh dipakai sekali untuk ${pihak} yang sama.`,
      `This schedule was not saved. An invoice number can only be used once for the same ${pihak}.`),
    rincian: dupBarisPesan(tolak),
  };
}

function tahanInvoiceDobel(tolak) {
  showConfirm(pesanInvoiceDobel(tolak, activeMode), () => dupBukaJadwal(tolak[0].kiriman[0].id), {
    title: tt("No. Invoice Sudah Dipakai", "Invoice No. Already Used"),
    confirmText: tt("Buka Jadwal Itu", "Open That Schedule"),
    cancelText: tt("Perbaiki Nomornya", "Correct the Number"),
    tone: "warning",
    icon: "bi-exclamation-triangle-fill",
    onCancel: () => {
      pilihTabForm("umum");
      const kotak = dupKotakInvoice().find((x) => x.classList.contains("is-dobel")) || $("#fInvoice");
      fokuskan(kotak);
    },
  });
}

// Panel detail jadwal yang sudah memakai nomornya, di atas form; yang belum ada di layar dimuat dulu
async function dupBukaJadwal(id) {
  if (!dupAsalForm(id)) await loadShipments({ diam: true });
  openDetailView(id);
}

/* ---------- jadwal yang terlanjur dobel (papan & Bulk Import) ---------- */

/* Kelompok No. Invoice dobel di sebuah daftar jadwal satu buku:
   [{ nomor, kiriman: [...] }] */
function kelompokInvoiceDobel(daftar) {
  const peta = new Map();
  (daftar || []).forEach((s) => {
    const x = dupSidik(s);
    if (!x.pihak) return;
    x.invoice.forEach(({ nomor, k }) => {
      const kunci = x.pihak + "\u0001" + k;
      const g = peta.get(kunci);
      if (g) g.kiriman.push(s);
      else peta.set(kunci, { nomor, kiriman: [s] });
    });
  });
  return [...peta.values()].filter((g) => g.kiriman.length > 1);
}

/* Buku yang sedang dibuka: Set jadwal ber-invoice dobel. Dihitung sekali
   per penggambaran papan (render membuang ingatannya), hanya untuk peran
   yang bisa membereskannya. */
let dobelBukuIngat = null;
function invoiceDobelBuku() {
  if (!dobelBukuIngat) dobelBukuIngat = new Set(canEdit() ? kelompokInvoiceDobel(currentList()).flatMap((g) => g.kiriman) : []);
  return dobelBukuIngat;
}
function lupakanInvoiceDobel() {
  dobelBukuIngat = null;
}

function renderCatatanInvoiceDobel() {
  const wadah = $("#invoiceDobelNote");
  if (!wadah) return;
  const n = invoiceDobelBuku().size;
  // Sedang disaring: catatan saringannya (#filterNote) sudah menyebutnya
  const tampil = n > 0 && !onlyInvoiceDobel;
  wadah.classList.toggle("d-none", !tampil);
  if (!tampil) return;
  const pihak = dupPihakBuku(activeMode);
  $("#invoiceDobelTeks").textContent = tt(`${n} jadwal memakai No. Invoice yang sama untuk ${pihak} yang sama`, `${n} schedules share an invoice number for the same ${pihak}`);
  $("#btnInvoiceDobel").textContent = tt("Tampilkan", "Show Them");
}

// Bulk Import: jadwal di berkas yang No. Invoice-nya dobel, disebut dengan kolom NO-nya (nomorBaris: jadwal -> NO)
function pesanInvoiceDobelBerkas(dobel, mode, nomorBaris) {
  const MAKS = 8;
  const pihak = dupPihakBuku(mode);
  return {
    teks: tt(`Satu No. Invoice hanya boleh dipakai sekali untuk ${pihak} yang sama. Perbaiki atau hapus salah satunya di Excel, lalu impor lagi.`,
      `An invoice number can only be used once for the same ${pihak}. Correct or remove one of them in Excel, then import again.`),
    rincian: dobel
      .slice(0, MAKS)
      .map((g) => [`No. ${g.kiriman.map((s) => nomorBaris.get(s) || "?").join(" & ")}`, [g.nomor, dispVal(g.kiriman[0].party)]])
      .concat(dobel.length > MAKS ? [["…", tt(`dan ${dobel.length - MAKS} nomor lain`, `and ${dobel.length - MAKS} more`)]] : []),
    catatan: tt("Berkas ini belum diimpor. Jadwal yang ada tidak berubah.", "This file was not imported. Your schedules did not change."),
  };
}

let dupTunda = null;
function dupPeriksaNanti(e) {
  if (e && e.target.closest && e.target.closest("#invoiceLainIsi") && !e.target.matches('[data-inv-k="nomor"]')) return;
  clearTimeout(dupTunda);
  dupTunda = setTimeout(() => periksaNomorGandaForm(), 250);
}
["fInvoice", "fParty", "invoiceLainIsi", "fMasterBL", "fHouseBL"].forEach((id) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("input", dupPeriksaNanti);
  el.addEventListener("change", dupPeriksaNanti);
});

document.addEventListener("click", (e) => {
  const tombol = e.target.closest("[data-dup-buka]");
  if (tombol) {
    e.preventDefault();
    dupBukaJadwal(tombol.dataset.dupBuka);
    return;
  }
  if (e.target.closest("#btnInvoiceDobel")) setOnlyInvoiceDobel(true);
});
