"use strict";

/* ==================================================================
   JADWAL TERKAIT -- halaman Cek Dokumen, semua pemeriksaan

   Data jadwal melengkapi acuan tiap pemeriksaan. Jadwalnya TERPILIH
   SENDIRI (29 Des 2026) dari nomor yang tertulis di berkasnya dan hanya
   dimiliki satu kiriman: No. Aju, No. Daftar, invoice, B/L-AWB, COO,
   polis, LS, segel, dan kontainer (CEK_NOMOR). Kartunya menyebut lewat
   nomor apa jadwal itu cocok.

   SEMUA JADWAL DICARI, juga yang sudah selesai: nomor yang sama sudah
   cukup bukti. Saringan Dalam Proses / Semua hanya untuk pencarian
   sendiri (cekDaftarJadwal).

   TIAP PEMERIKSAAN PUNYA TEBAKANNYA SENDIRI, dari berkas di kotaknya
   sendiri. Berkas pemeriksaan lain bisa milik kiriman yang diperiksa
   sebelumnya, jadi hanya memutuskan yang seri, atau dipakai bila berkas di
   sini belum cukup dan tidak bertentangan dengannya (cekTebakJadwal).

   DUA JADWAL SAMA COCOKNYA = tidak ditebak, keduanya ditawarkan -- kecuali
   hanya satu yang masih berjalan.

   YANG DIPILIH / DILEPAS SENDIRI menang di pemeriksaan tempat memilihnya,
   dan dipakai pemeriksaan lain yang berkasnya sendiri tidak menunjuk jadwal
   lain. Pilihan itu berakhir begitu berkas kiriman lain dimuat
   (cekAkhiriPilihan) atau Mulai Ulang ditekan.
================================================================== */

/* `bobot`: seberapa yakin bila cocok. Satu nomor saja cukup untuk menautkan
   (CEK_YAKIN), kecuali kontainer: kontainernya dipakai lagi kiriman lain.
   Master B/L & polis bisa dipakai beberapa kiriman, jadi selemah kontainer
   (CEK_LEMAH) bila aju, invoice, atau house B/L-nya berbeda (cekSkor).
   `ekor` = [panjang, nilai]: nomor yang ditulis sebagian -- aju 6 digit
   terakhir, B/L tanpa kode pelayaran di depannya. */
const CEK_YAKIN = 50;
const CEK_LEMAH = 25;
const CEK_NOMOR = {
  aju: { bobot: 100, ekor: [6, 0.6], nama: () => tt("No. Aju", "Aju No.") },
  daftar: { bobot: 50, nama: () => tt("No. Daftar", "Registration No.") },
  invoice: { bobot: 60, nama: () => "Invoice" },
  bl: { bobot: 50, ekor: [8, 1], nama: () => "B/L-AWB" },
  coo: { bobot: 50, nama: () => "COO" },
  polis: { bobot: 50, nama: () => tt("Polis", "Policy") },
  ls: { bobot: 50, nama: () => "LS" },
  segel: { bobot: 50, nama: () => tt("Segel", "Seal") },
  kontainer: { bobot: CEK_LEMAH, nama: () => tt("Kontainer", "Container") },
};
const CEK_JENIS_NOMOR = Object.keys(CEK_NOMOR);
// Dokumen di draft PIB/PEB (kode CEISA) yang nomornya milik satu kiriman; B/L-AWB: EximEngine.TRANSPORT_DOCS
const CEK_KODE_NOMOR = { 380: "invoice", 217: "invoice", 860: "coo", 861: "coo", 530: "polis", 958: "ls" };
/* Isian bernomor di tiap dokumen (dkUrai, dfUrai). Kontainer & segelnya
   dibaca dari semuanya. */
const CEK_ISIAN_NOMOR = {
  angkut: { bl: ["nomor", "mawb", "hawb"], invoice: ["invoice"] },
  manifest: { bl: ["master", "masterKepala", "house"], invoice: ["invoice"] },
  coo: { coo: ["referensi"] },
  ispm: { bl: ["bl"], invoice: ["invoice"] },
  fumigasi: { bl: ["bl"], invoice: ["invoice"] },
  polis: { polis: ["polis"], bl: ["nomorAngkut"], invoice: ["invoice"] },
};
// Kotak yang nomornya dibaca; "ketik" = No. B/L-AWB yang diketik sendiri di Cek PIB/PEB
const CEK_KOTAK_PABEAN = ["cipl", "draft", "ketik"];
const CEK_KOTAK_NOMOR = CEK_KOTAK_PABEAN.concat(Object.keys(CEK_ISIAN_NOMOR));

const cekTaut = {
  tebakan: {}, // pemeriksaan -> { id, kandidat: [{ s, skor, alasan }], nomor, dariSini = lewat berkasnya sendiri }
  pilihan: null, // { id ("" = dilepas), mode, tab, ganti = tebakan yang ditolaknya }
  nomor: {}, // kotak -> nomor di berkas terakhirnya
  terbuka: false, // daftar pilihannya sedang dibuka
  // Pencarian sendiri: "proses" = Dalam Proses (cekJadwalTerbuka) | "semua". Diingat per peramban
  saring: (() => {
    try {
      return localStorage.getItem("cek.jadwalSaring") === "semua" ? "semua" : "proses";
    } catch (e) {
      return "proses";
    }
  })(),
};

/* ---------- nomor di berkas & di jadwal ---------- */

const cekNomorKosong = () => Object.fromEntries(CEK_JENIS_NOMOR.map((j) => [j, new Map()])); // jenis -> kunci -> teks aslinya
const cekAdaNomor = (n) => CEK_JENIS_NOMOR.some((j) => n[j].size);
function cekCatatNomor(n, jenis, ...nilai) {
  nilai.flat().forEach((v) => {
    const teks = String(v == null ? "" : v).trim();
    const kunci = jenis === "aju" ? cekDigit(teks) : kunciAlnum(teks);
    // Tanpa angka ("DRAFT", "TBA") bukan nomor
    if (kunci.length >= (jenis === "aju" ? 6 : 4) && /\d/.test(kunci)) n[jenis].set(kunci, teks);
  });
}
function cekGabungNomor(daftar) {
  const hasil = cekNomorKosong();
  daftar.forEach((n) => CEK_JENIS_NOMOR.forEach((j) => n[j].forEach((teks, kunci) => hasil[j].set(kunci, teks))));
  return hasil;
}
const cekNomorDaftar = (no, iso) => (cekDigit(no) && iso ? `${cekDigit(no)} (${fmtDate(iso)})` : ""); // hanya unik bersama tanggalnya

function cekNomorBerkas(kotak) {
  const n = cekNomorKosong();
  const { cipl, decl } = cekKeadaan;
  if (kotak === "cipl") {
    if (!cipl) return n;
    // CIPL gabungan: tiap nomor invoicenya
    (cipl._grup || [cipl]).forEach((c) => cekCatatNomor(n, "invoice", c.invoice_no, c.packing_no));
    cekCatatNomor(n, "bl", cipl.master_bl, cipl.house_bl, cipl.bl_no);
  } else if (kotak === "draft") {
    if (!decl) return n;
    cekCatatNomor(n, "aju", decl.aju);
    (decl.documents || []).forEach((d) => {
      const kode = String(d.code == null ? "" : d.code).trim();
      const jenis = CEK_KODE_NOMOR[kode] || (EximEngine.TRANSPORT_DOCS[kode] ? "bl" : "");
      if (jenis) cekCatatNomor(n, jenis, d.number);
    });
    cekCatatNomor(n, "kontainer", (decl.containers || []).map((c) => c.number));
  } else if (kotak === "ketik") {
    Object.values(CEK_BL).forEach(({ no }) => {
      const el = $(no);
      if (el && !el.dataset.otomatis) cekCatatNomor(n, "bl", el.value);
    });
  } else {
    const f = (cdvKeadaan.dok[kotak] || { f: {} }).f;
    const isi = (k) => (f[k] ? [].concat(f[k].v) : []);
    Object.entries(CEK_ISIAN_NOMOR[kotak]).forEach(([jenis, daftar]) => cekCatatNomor(n, jenis, daftar.flatMap(isi)));
    isi("kontainer").forEach((k) => {
      cekCatatNomor(n, "kontainer", k.no);
      cekCatatNomor(n, "segel", k.segel);
    });
    if (kotak === "coo") cekCatatNomor(n, "invoice", isi("barang").map((b) => b.invoice));
    if (kotak === "manifest" && f.dokumen) cekCatatNomor(n, "daftar", cekNomorDaftar(f.dokumen.v.no, f.dokumen.v.iso));
  }
  return n;
}

function cekNomorJadwal(s) {
  const n = cekNomorKosong();
  const dok = dokPelengkapJadwal(s);
  const nomor = (daftar) => (daftar || []).map((d) => d.nomor);
  cekCatatNomor(n, "aju", s.noAju);
  cekCatatNomor(n, "daftar", cekNomorDaftar(s.docNo, s.docDate));
  cekCatatNomor(n, "invoice", dokInvoiceJadwal(s).flatMap((d) => [d.nomor, d.pl]));
  const bl = (nilai) => cekPecahNomor(nilai).map((x) => x.teks);
  cekCatatNomor(n, "bl", bl(s.houseBL));
  n.house = new Set(n.bl.keys());
  cekCatatNomor(n, "bl", bl(s.masterBL));
  cekCatatNomor(n, "coo", (s.items || []).flatMap((it) => nomor((it.skb || []).filter((x) => x && x.jenis === "E-COO"))));
  (dok.lain || []).forEach((d) => CEK_KODE_NOMOR[d.kode] && cekCatatNomor(n, CEK_KODE_NOMOR[d.kode], d.nomor));
  cekCatatNomor(n, "polis", nomor(dok.polis));
  cekCatatNomor(n, "ls", nomor(dok.ls));
  // Jadwal lama menulis segelnya di belakang nomor kontainer
  const kontainer = String(s.container || "").toUpperCase();
  cekCatatNomor(n, "kontainer", kontainer.match(CEK_POLA_KONTAINER) || []);
  cekCatatNomor(n, "segel", `${s.seal || ""},${kontainer.replace(CEK_POLA_KONTAINER, ",")}`.toUpperCase().split(/[,;/\n]+/)
    .map((x) => x.replace(/^\s*(?:SEAL|SEGEL)\s*(?:NO\.?|NUMBER)?\s*[:.]?/, "").trim()).filter((x) => kunciAlnum(x).length >= 5));
  return n;
}

/* ---------- mencari jadwalnya ---------- */

// `nomor` = milik sebuah jadwal (cekNomorJadwal), `dicari` = di berkasnya
function cekSkor(nomor, dicari) {
  const kena = {}; // jenis -> [[kunci di jadwal, nilainya]], satu per nomor di berkas yang cocok
  CEK_JENIS_NOMOR.forEach((jenis) => {
    const { ekor } = CEK_NOMOR[jenis];
    const sama = (a, b) => (a === b ? 1 : ekor && Math.min(a.length, b.length) >= ekor[0] && (a.endsWith(b) || b.endsWith(a)) ? ekor[1] : 0);
    const daftar = [...dicari[jenis].keys()].map((a) => [...nomor[jenis].keys()].map((b) => [b, sama(a, b)]).sort((x, y) => y[1] - x[1])[0]).filter((x) => x && x[1]);
    if (daftar.length) kena[jenis] = daftar;
  });
  const bukanHouse = !!nomor.house && !(kena.bl || []).some(([b]) => nomor.house.has(b));
  const beda = ["aju", "invoice"].some((j) => nomor[j].size && dicari[j].size && !kena[j]) || (bukanHouse && nomor.house.size > 0 && dicari.bl.size > (kena.bl || []).length);
  const alasan = Object.keys(kena);
  const skor = alasan.reduce((jumlah, jenis) => {
    const bobot = beda && (jenis === "polis" || (jenis === "bl" && bukanHouse)) ? CEK_LEMAH : CEK_NOMOR[jenis].bobot;
    // Nomor kedua dst. (house & master, beberapa invoice) membedakan jadwal yang berbagi satu nomor
    return jumlah + bobot * Math.max(...kena[jenis].map((x) => x[1])) + 10 * Math.min(kena[jenis].length - 1, 3);
  }, 0);
  return { skor, alasan };
}

/* Jadwal yang PIB/PEB-nya masih mungkin diperiksa:
     Import : yang belum tiba, berstatus Process / Delay (bukan Arrived);
     Export : yang ETD-nya belum lewat (ETD hari ini masih ikut). */
function cekJadwalTerbuka(s, mode) {
  if (mode !== "export") return effectiveStatus(s) !== "arrived";
  if (jadwalLokal(s)) return false; // Local Sale tidak ber-PEB
  const etd = effectiveEtd(s);
  return !etd || etd >= todayISO();
}
const cekBukuData = (mode) => (typeof data !== "undefined" && data && data[mode]) || [];
// Cek PIB/PEB: hanya buku draftnya; pemeriksaan lain: keduanya
function cekBuku(tab) {
  const { decl } = cekKeadaan;
  return tab === "pabean" && decl ? [decl.type === "PEB" ? "export" : "import"] : ["import", "export"];
}

const cekTglBerangkat = (s) => s.etdUpdate || s.etd || s.etaUpdate || s.eta || "";
function cekTebakJadwal(tab, nomor, jadwal) {
  const T = CDV_CEK[tab];
  const kotak = T.diperiksa ? [T.diperiksa].concat(T.acuan, T.pelengkap) : CEK_KOTAK_PABEAN;
  const gabung = (punya) => cekGabungNomor(CEK_KOTAK_NOMOR.filter((k) => kotak.includes(k) === punya).map((k) => nomor[k]));
  const lain = gabung(false);
  const sendiri = gabung(true);
  const buku = cekBuku(tab);
  const cari = (dicari) => {
    // Hanya kontainer yang disebut: cukup, asal jadwalnya bukan kiriman lama yang kontainernya sudah dipakai lagi
    const hanyaKontainer = !CEK_JENIS_NOMOR.some((j) => j !== "kontainer" && dicari[j].size);
    const baru = (x) => x.terbuka || Math.abs(new Date(cekTglBerangkat(x.s)) - new Date(todayISO())) <= 60 * 864e5;
    return jadwal
      .filter((x) => buku.includes(x.mode))
      .map((x) => Object.assign({}, x, cekSkor(x.nomor, dicari)))
      .filter((x) => x.skor)
      .map((x) => {
        x.terbuka = cekJadwalTerbuka(x.s, x.mode);
        if (hanyaKontainer && baru(x)) x.skor += CEK_YAKIN - CEK_LEMAH;
        x.lain = dicari === lain ? 0 : cekSkor(x.nomor, lain).skor;
        return x;
      })
      .sort((a, b) => b.skor - a.skor || b.lain - a.lain || b.terbuka - a.terbuka || cekTglBerangkat(b.s).localeCompare(cekTglBerangkat(a.s)))
      .slice(0, 6);
  };
  let kandidat = cari(sendiri);
  const dariSini = kandidat.length > 0;
  /* Nomor di sini tidak ada, atau belum diisi di jadwalnya: dicari lewat berkas
     pemeriksaan lain. Jadwal yang mencatat nomor LAIN untuk jenis yang sama
     milik kiriman lain. */
  if (!dariSini) kandidat = cari(lain).filter((x) => !CEK_JENIS_NOMOR.some((j) => sendiri[j].size && x.nomor[j].size));
  const [a, b] = kandidat;
  const yakin = a && a.skor >= CEK_YAKIN && (!b || a.skor > b.skor || a.lain > b.lain || a.terbuka > b.terbuka);
  return { id: yakin ? String(a.s.id) : "", kandidat, nomor: cekAdaNomor(sendiri) ? sendiri : lain, dariSini };
}

/* Berkas di sebuah kotak diganti berkas kiriman lain (tidak satu pun nomornya
   sama dengan berkas sebelumnya): jadwal yang dipilih sendiri tadi milik
   kiriman yang lama. Draft yang direvisi tetap bernomor sama. */
function cekAkhiriPilihan(nomor) {
  CEK_KOTAK_NOMOR.forEach((k) => {
    const lama = cekTaut.nomor[k];
    if (k === "ketik" || !cekAdaNomor(nomor[k])) return;
    if (lama && !cekSkor(nomor[k], lama).skor) cekTaut.pilihan = null;
    cekTaut.nomor[k] = nomor[k];
  });
}

/* Dipanggil tiap berkas dibaca / dilepas dan tiap data jadwal berubah */
function cekCariJadwal() {
  const nomor = Object.fromEntries(CEK_KOTAK_NOMOR.map((k) => [k, cekNomorBerkas(k)]));
  cekAkhiriPilihan(nomor);
  // Disaring sekali: yang tidak bernomor sama dengan berkas mana pun tidak perlu dinilai per pemeriksaan
  const semua = cekGabungNomor(Object.values(nomor));
  const jadwal = cekAdaNomor(semua) ? ["import", "export"].flatMap((mode) => cekBukuData(mode).map((s) => ({ s, mode, nomor: cekNomorJadwal(s) })).filter((x) => cekSkor(x.nomor, semua).skor)) : [];
  Object.keys(CDV_CEK).forEach((tab) => (cekTaut.tebakan[tab] = cekTebakJadwal(tab, nomor, jadwal)));
}

const cekTebakan = (tab) => cekTaut.tebakan[tab] || { id: "", kandidat: [], nomor: cekNomorKosong() };
function cekJadwalId(tab) {
  const { pilihan } = cekTaut;
  const { id, dariSini } = cekTebakan(tab);
  const berlaku = pilihan && (pilihan.tab === tab || !id || !dariSini || id === pilihan.ganti) && (!pilihan.id || cekBuku(tab).includes(pilihan.mode));
  return berlaku ? pilihan.id : id;
}
function cekJadwal(tab) {
  const id = cekJadwalId(tab);
  return (id && cekBuku(tab).flatMap(cekBukuData).find((x) => String(x.id) === id)) || null;
}
// Beberapa jadwal sama cocoknya: pilihannya langsung dibuka
const cekPerluPilih = (tab) => !cekTaut.pilihan && !cekJadwalId(tab) && cekTebakan(tab).kandidat.length > 1;

/* Dipilih (id) atau dilepas ("") sendiri di pemeriksaan yang sedang dibuka */
function cekTautkan(id) {
  const { tab } = cdvKeadaan;
  const mode = cekBukuData("export").some((s) => String(s.id) === id) ? "export" : "import";
  cekTaut.pilihan = { id, mode, tab, ganti: cekTebakan(tab).id };
  cekTaut.terbuka = false;
  cekPakaiJadwal();
}

/* Jadwal berubah selagi halamannya terbuka (data/realtime.js): nomor yang baru
   diisi langsung menautkannya, dan pemeriksaannya memakai isian terbarunya */
function cekJadwalBerubah() {
  cekCariJadwal();
  cekPakaiJadwal();
}
// Yang sedang dibuka digambar dulu: pemeriksaan PIB/PEB bisa menunggu kursnya
function cekPakaiJadwal() {
  cekGambarJadwal();
  if (cdvAktif()) cdvGambar();
  cekIsiBl();
  cekJalankan();
}

/* ---------- alias kapal ---------- */

/* Kapal atau voyage yang berbeda di salah satu baris: aliasnya ditambahkan dari
   baris itu juga (x.usulAlias = tulisan yang belum dikenal jadwalnya), tersimpan
   di jadwal terkaitnya, lalu berlaku untuk semua pemeriksaan (samaLewatAlias,
   core/data-pabean.js). */
const cekAliasHtml = (x) =>
  x.usulAlias && cekJadwal(cdvKeadaan.tab) && canEdit()
    ? `<button type="button" class="cek-letak" data-cek-alias="${escapeAttr(x.kunci)}"><i class="bi bi-plus-lg" aria-hidden="true"></i><b>${escapeHtml(tt("Tambah Alias", "Add Alias"))}</b></button>`
    : "";
function cekTambahAlias(kunci) {
  const { tab, hasil } = cdvKeadaan;
  const s = cekJadwal(tab);
  const baris = ((tab === "pabean" ? (cekKeadaan.hasil || {}).checks : (hasil[tab] || {}).rows) || []).find((x) => x.kunci === kunci && x.usulAlias);
  if (!s || !baris) return;
  const kotak = (isian, nama) => {
    const kenal = [s[isian]].concat(aliasKapal(s, isian)).map(kunciAlnum);
    const baru = [...new Set(baris.usulAlias[isian] || [])].filter((v) => kunciAlnum(v) && !kenal.includes(kunciAlnum(v)));
    return { key: isian, label: nama, value: aliasKapal(s, isian).concat(baru).join(", "), placeholder: tt("Sama dengan aslinya", "Same as the original"), lebar: "setengah" };
  };
  showPrompt({
    title: tt("Tambah Alias", "Add Alias"),
    icon: "bi-tag",
    rincian: [[tt("Di Jadwal", "On the Schedule"), carrierNameFromShipment(s) || "—"]],
    fields: [kotak("vessel", labelAlias("vessel", s.transport)), kotak("voyage", labelAlias("voyage", s.transport))],
    onSubmit: async (v) => {
      const dataPabean = rapikanDataPabean(Object.assign({}, s.dataPabean, { aliasVessel: v.vessel, aliasVoyage: v.voyage }));
      if (!(await persistFields(s.id, { dataPabean }))) return;
      s.dataPabean = dataPabean;
      cekJadwalBerubah();
      showToast(tt("Alias tersimpan di jadwalnya.", "Alias saved to the schedule."), "success");
    },
  });
}
$("#viewChecker").addEventListener("click", (e) => {
  const tombol = e.target.closest("[data-cek-alias]");
  if (tombol) cekTambahAlias(tombol.dataset.cekAlias);
});

/* ---------- kartunya ---------- */

/* Satu kartu untuk semua pemeriksaan: dipindah ke panel yang dibuka. `gambar` =
   isi panel itu ditulis ulang, jadi kartunya dilepas dulu supaya tidak ikut
   terhapus. */
const cekKartuJadwal = $("#cekJadwal");
function cekTaruhJadwal(panel, gambar) {
  const fokus = cekKartuJadwal.contains(document.activeElement) ? document.activeElement : null;
  if (gambar) {
    cekKartuJadwal.remove();
    gambar();
  }
  const tempat = $("[data-cek-jadwal-tempat]", panel);
  if (cekKartuJadwal.parentElement === tempat) return;
  tempat.append(cekKartuJadwal);
  if (fokus) fokus.focus();
}

const cekAlasanHtml = (alasan) => `${escapeHtml(tt("Cocok lewat", "Matched by"))} ${alasan.map((j) => `<b>${escapeHtml(CEK_NOMOR[j].nama())}</b>`).join(", ")}`;
function cekKartuJadwalHtml(s, ket) {
  const tgl = cekBukuData("export").includes(s) ? ["ETD", s.etdUpdate || s.etd] : ["ETA", s.etaUpdate || s.eta];
  const isi = [s.invoice ? `Invoice ${s.invoice}` : "", s.noAju ? `Aju ${s.noAju}` : "", s.masterBL || s.houseBL ? `B/L-AWB ${[s.masterBL, s.houseBL].filter(Boolean).join(" / ")}` : "", carrierNameFromShipment(s), tgl[1] ? `${tgl[0]} ${fmtDate(tgl[1])}` : ""].filter(Boolean);
  return `<span class="cek-jadwal-nama"><b>${escapeHtml(dispVal(s.party))}</b><small>${escapeHtml(isi.join(" · "))}</small>${ket ? `<span class="cek-alasan">${ket}</span>` : ""}</span>`;
}

function cekGambarJadwal() {
  const { tab } = cdvKeadaan;
  const { kandidat, nomor } = cekTebakan(tab);
  const { pilihan } = cekTaut;
  const s = cekJadwal(tab);
  const perluPilih = cekPerluPilih(tab);
  const terbuka = cekTaut.terbuka || perluPilih;
  const tombol = (attr, ikon, teks) => `<button type="button" class="btn-quiet" ${attr}><i class="bi ${ikon}"></i> <span>${escapeHtml(teks)}</span></button>`;
  let isi;
  if (s) {
    const kand = kandidat.find((x) => x.s === s);
    const sendiri = pilihan && pilihan.id === String(s.id) ? escapeHtml(tt("Dipilih manual", "Picked manually")) : "";
    isi = `<div class="cek-jadwal-kartu"><i class="bi bi-link-45deg cek-jadwal-ikon" aria-hidden="true"></i>${cekKartuJadwalHtml(s, [sendiri, kand ? cekAlasanHtml(kand.alasan) : ""].filter(Boolean).join(" · "))}
        <span class="cek-jadwal-aksi">${tombol("data-cek-jadwal-lihat", "bi-eye", tt("Lihat", "View"))}${tombol("data-cek-jadwal-ganti", "bi-arrow-left-right", tt("Ganti", "Change"))}${tombol("data-cek-jadwal-lepas", "bi-x-lg", tt("Lepas", "Unlink"))}</span></div>`;
  } else {
    // Nomor yang dicari disebut: jadwalnya mungkin belum mengisinya
    const dicari = CEK_JENIS_NOMOR.filter((j) => nomor[j].size).slice(0, 3).map((j) => `${CEK_NOMOR[j].nama()} ${[...nomor[j].values()][0]}`);
    const teks = pilihan && !pilihan.id
      ? tt("Dilepas, jadi diperiksa tanpa data jadwal.", "Unlinked, so this is checked without schedule data.")
      : perluPilih
        ? tt("Ada beberapa jadwal yang cocok. Pilih satu.", "Several schedules match. Choose one.")
        : kandidat.length
          ? tt("Ada jadwal yang mungkin cocok. Periksa dulu, lalu pilih.", "One schedule may match. Check it, then pick it.")
          : dicari.length
            ? tt(`Belum ada jadwal dengan ${dicari.join(" atau ")}.`, `No schedule has ${dicari.join(" or ")} yet.`)
            : tt("Terpilih sendiri dari nomor di berkasnya: CIPL, B/L-AWB, Aju, COO, polis, atau kontainer.", "Found automatically from the numbers in your files: CIPL, B/L-AWB, Aju, COO, policy or container.");
    isi = `<div class="cek-jadwal-kartu is-kosong"><i class="bi bi-link-45deg cek-jadwal-ikon" aria-hidden="true"></i><span class="cek-jadwal-nama"><b>${escapeHtml(tt("Jadwal terkait", "Linked schedule"))}</b><small>${escapeHtml(teks)}</small></span>
        ${perluPilih ? "" : `<span class="cek-jadwal-aksi">${tombol("data-cek-jadwal-ganti", "bi-search", tt("Pilih jadwal", "Pick a schedule"))}</span>`}</div>`;
  }
  const cari = $("#cekCariJadwal");
  const q = terbuka && cari ? cari.value : "";
  // Tombol / kotak yang sedang difokus tetap difokus sesudah kartunya ditulis ulang
  const fokus = cekKartuJadwal.contains(document.activeElement) ? document.activeElement : null;
  const pemilih = fokus && (fokus.id ? `#${fokus.id}` : [...fokus.attributes].map((a) => a.name).filter((a) => /^data-cek-jadwal/.test(a)).map((a) => `[${a}]`)[0]);
  const kursor = fokus && fokus === cari ? cari.selectionStart : null;
  const opsi = (nilai, teks) => `<option value="${nilai}"${cekTaut.saring === nilai ? " selected" : ""}>${escapeHtml(teks)}</option>`;
  if (terbuka) {
    isi += `<div class="cek-pilih">
        <div class="cek-pilih-alat">
          <div class="search-box cek-pilih-cari"><i class="bi bi-search"></i><input type="text" id="cekCariJadwal" autocomplete="off" value="${escapeAttr(q)}"
            placeholder="${escapeAttr(tt("Cari invoice, aju, atau B/L-AWB", "Search invoice, aju or B/L-AWB"))}" aria-label="${escapeAttr(tt("Cari jadwal", "Search schedules"))}" /></div>
          <select class="form-select" data-cek-jadwal-saring aria-label="${escapeAttr(tt("Jadwal yang dicari", "Schedules to search"))}">${opsi("proses", tt("Dalam Proses", "In Progress"))}${opsi("semua", tt("Semua", "All"))}</select>
        </div>
        <div class="cek-pilih-daftar" id="cekPilihDaftar">${cekDaftarPilihHtml(q)}</div>
      </div>`;
  }
  cekKartuJadwal.innerHTML = isi;
  const lagi = fokus && ((pemilih && $(pemilih, cekKartuJadwal)) || $("[data-cek-jadwal-ganti]", cekKartuJadwal));
  if (!lagi) return;
  lagi.focus();
  if (kursor != null && lagi.id === "cekCariJadwal") lagi.setSelectionRange(kursor, kursor);
}

// Yang dicari sendiri: buku pemeriksaannya, menurut saringannya
function cekDaftarJadwal() {
  return cekBuku(cdvKeadaan.tab).flatMap((mode) => cekBukuData(mode).filter((s) => cekTaut.saring === "semua" || cekJadwalTerbuka(s, mode)));
}
function cekDaftarPilihHtml(q) {
  const kunci = q.trim().toLowerCase();
  const daftar = kunci
    ? cekDaftarJadwal()
        .filter((s) => [s.party, s.invoice, s.noAju, s.masterBL, s.houseBL, s.container, s.seal, s.docNo, s.vessel, s.voyage].join(" ").toLowerCase().includes(kunci))
        .slice(0, 8)
        .map((s) => ({ s }))
    : cekTebakan(cdvKeadaan.tab).kandidat;
  if (!daftar.length) {
    const cakupan = cekTaut.saring === "semua" ? tt("semua jadwal Import dan Export", "all Import and Export schedules") : tt("jadwal yang masih berjalan", "schedules still in progress");
    return `<div class="cek-pilih-kosong">${escapeHtml(kunci ? tt(`Tidak ada yang cocok di ${cakupan}.`, `No match in ${cakupan}.`) : tt(`Ketik untuk mencari di ${cakupan}.`, `Type to search ${cakupan}.`))}</div>`;
  }
  const aktif = cekJadwalId(cdvKeadaan.tab);
  return daftar
    .map((x) => `<button type="button" class="cek-pilih-baris${String(x.s.id) === aktif ? " is-aktif" : ""}" data-cek-tautkan="${escapeAttr(x.s.id)}">${cekKartuJadwalHtml(x.s, x.alasan ? cekAlasanHtml(x.alasan) : "")}</button>`)
    .join("");
}

cekKartuJadwal.addEventListener("click", (e) => {
  const el = e.target.closest("button");
  if (!el) return;
  if (el.dataset.cekTautkan) cekTautkan(el.dataset.cekTautkan);
  else if (el.hasAttribute("data-cek-jadwal-lepas")) cekTautkan("");
  else if (el.hasAttribute("data-cek-jadwal-lihat")) openDetailView(cekJadwal(cdvKeadaan.tab).id);
  else if (el.hasAttribute("data-cek-jadwal-ganti")) {
    cekTaut.terbuka = !cekTaut.terbuka;
    cekGambarJadwal();
    if (cekTaut.terbuka && !layarSentuh()) $("#cekCariJadwal").focus();
  }
});
cekKartuJadwal.addEventListener("input", (e) => {
  if (e.target.id === "cekCariJadwal") $("#cekPilihDaftar").innerHTML = cekDaftarPilihHtml(e.target.value);
});
cekKartuJadwal.addEventListener("change", (e) => {
  if (!e.target.matches("[data-cek-jadwal-saring]")) return;
  cekTaut.saring = e.target.value;
  try {
    localStorage.setItem("cek.jadwalSaring", cekTaut.saring);
  } catch (err) {
    /* penyimpanan peramban tidak tersedia: berlaku sampai halaman ditutup */
  }
  $("#cekPilihDaftar").innerHTML = cekDaftarPilihHtml($("#cekCariJadwal").value);
});
