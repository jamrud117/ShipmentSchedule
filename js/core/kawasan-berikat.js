"use strict";

/* ==================================================================
   KAWASAN BERIKAT (KB) -- SATU SAKLAR UNTUK SELURUH APLIKASI

   Selama perusahaan belum berstatus Kawasan Berikat saklarnya MATI dan
   tidak ada satu pun yang berubah. Begitu izinnya terbit, EXIM
   menyalakannya di halaman Kawasan Berikat (#/kb, views/kb-view.js)
   bersama TANGGAL BERLAKU. Sejak tanggal itu dokumen pabean jadwal
   mengikuti aturan Kawasan Berikat (PMK 131/PMK.04/2018 & PER-7/BC/2021
   beserta perubahannya):

     Import      BC 2.3, bukan PIB: Bea Masuk ditangguhkan, PPN & PPh
                 tidak dipungut, tanpa Billing; selesai saat SPPD terbit
     Export      tetap PEB, kategori "TPB dari Kawasan Berikat"
     Local Sale  BC 2.7 ke sesama Kawasan Berikat, BC 2.5 ke selainnya
                 (bea masuk & pajak dibayar), BC 4.1 untuk barang yang
                 seluruhnya asal dalam negeri

   Jadwal yang dokumen pabeannya jatuh SEBELUM tanggal itu tidak berubah
   (kbTanggalPabean), jadi riwayatnya tetap benar.

   Berkas INTI: kecil, karena papan jadwal membutuhkannya. Halaman, dokumen
   BC, IT Inventory & koneksi CEISA ada di MODUL_KB (core/modul.js), baru
   diunduh begitu halamannya dibuka.

   Setelannya di report_settings kunci KB_KUNCI (data/setelan.js). Salinan
   kecilnya ({ aktif, mulai }) di peramban supaya gambar pertama papan
   langsung benar, sebelum server menjawab.
================================================================== */
const KB_KUNCI = "kawasan-berikat";
const KB_SALINAN = "exim.kawasan-berikat";

/* DOKUMEN PABEAN: kode CEISA -> nama pendek (tahap & judul) + kepanjangannya */
const BC_DOK = {
  20: { nama: "PIB", ket: ["Pemberitahuan Impor Barang", "Import Declaration"] },
  23: { nama: "BC 2.3", ket: ["Barang impor masuk ke Kawasan Berikat", "Imported goods entering the bonded zone"] },
  25: { nama: "BC 2.5", ket: ["Dijual ke dalam negeri, bea masuk dan pajaknya dibayar", "Sold domestically, duties and taxes paid"] },
  261: { nama: "BC 2.6.1", ket: ["Keluar sementara dengan jaminan", "Temporary release under a guarantee"] },
  262: { nama: "BC 2.6.2", ket: ["Masuk kembali sesudah BC 2.6.1", "Return after BC 2.6.1"] },
  27: { nama: "BC 2.7", ket: ["Dikirim ke atau diterima dari Kawasan Berikat lain", "Moved to or from another bonded zone"] },
  30: { nama: "PEB", ket: ["Pemberitahuan Ekspor Barang", "Export Declaration"] },
  40: { nama: "BC 4.0", ket: ["Barang dari dalam negeri masuk ke Kawasan Berikat", "Domestic goods entering a bonded zone"] },
  41: { nama: "BC 4.1", ket: ["Barang asal dalam negeri keluar lagi", "Domestic-origin goods leaving again"] },
};
const namaBc = (kode) => (BC_DOK[kode] ? BC_DOK[kode].nama : String(kode || ""));
const ketBc = (kode) => (BC_DOK[kode] ? tt(BC_DOK[kode].ket[0], BC_DOK[kode].ket[1]) : "");

// Dokumen yang mungkin per buku: yang pertama = belum KB, yang kedua = bawaan sesudah KB
const BC_BUKU = { import: ["20", "23"], export: ["30"], lokal: ["40", "27", "25", "41"] };

function kbRapikan(nilai) {
  const s = nilai && typeof nilai === "object" && !Array.isArray(nilai) ? nilai : {};
  const mulai = /^\d{4}-\d{2}-\d{2}$/.test(s.mulai || "") ? s.mulai : "";
  return Object.assign({}, s, { mulai, aktif: !!s.aktif && !!mulai });
}
let kbSetelan = kbRapikan(
  (() => {
    try {
      return JSON.parse(localStorage.getItem(KB_SALINAN) || "null");
    } catch (e) {
      return null; // penyimpanan ditolak: tahu dari server sebentar lagi
    }
  })(),
);

// Aturan Kawasan Berikat berlaku pada tanggal ini (kosong = hari ini)?
const kbBerlaku = (iso) => kbSetelan.aktif && (iso || todayISO()) >= kbSetelan.mulai;

/* Kode dokumen di enam angka pertama nomor aju ("000023..." -> "23").
   Nomor yang tidak lengkap atau berkode lain -> "". */
function bcDariAju(aju) {
  const m = /^(\d{6})[A-Z0-9]{6}\d{14}$/.exec(String(aju || "").toUpperCase().replace(/[^A-Z0-9]/g, ""));
  return m && BC_DOK[Number(m[1])] ? String(Number(m[1])) : "";
}

/* Tanggal yang menentukan aturan mana yang dipakai: pendaftaran dokumennya,
   lalu tanggal di nomor aju, tanggal dokumen, dan terakhir jadwalnya
   sendiri (Import: tiba; Local Sale: berangkat). */
function kbTanggalPabean(s, buku) {
  const impor = (buku || bukuJadwal(s)) === "import";
  return milestoneDateOf(s, impor ? "pib" : "bc40") || tanggalDariAju(s.noAju) || s.docDate || (impor ? effectiveEta(s) : effectiveEtd(s)) || todayISO();
}

/* DOKUMEN PABEAN SEBUAH JADWAL -- satu-satunya tempat yang menentukannya.
   Yang dipilih di form (dataPabean.jenisBc) menang, lalu kode di nomor
   ajunya, lalu tanggal berlakunya. */
function bcJadwal(s) {
  const buku = bukuJadwal(s);
  const sah = BC_BUKU[buku];
  if (sah.length === 1) return sah[0];
  const pilihan = String((s.dataPabean || {}).jenisBc || "");
  if (sah.includes(pilihan)) return pilihan;
  if (!kbSetelan.aktif) return sah[0];
  const aju = bcDariAju(s.noAju);
  if (sah.includes(aju)) return aju;
  return kbBerlaku(kbTanggalPabean(s, buku)) ? sah[1] : sah[0];
}
// Impor dengan BC 2.3: bea masuk ditangguhkan, pajak tidak dipungut
const pakaiBc23 = (s) => !!s && s.mode !== "export" && bcJadwal(s) === "23";

/* Dokumen BC yang kita buat sendiri untuk jadwal ini (#/kb/dokumen): "23",
   "25", "27", "41"; "" = PIB, PEB, atau BC 4.0 yang dibuat customernya. */
const bcDibuat = (s) => (["20", "30", "40"].includes(bcJadwal(s)) ? "" : bcJadwal(s));

/* Jalur yang menahan barang DI PELABUHAN (perkiraan clearance). Jalur Merah
   BC 2.3 diperiksa di pabrik sesudah barangnya keluar, jadi tidak ikut. */
const jalurDiPelabuhan = (s) => (pakaiBc23(s) ? "" : jalurOf(s));

/* Kode fasilitas tarif CEISA menurut perlakuannya (KB_PERLAKUAN). Dibayar
   sudah terbukti dari draft PIB; yang lain ditimpa hasil kalibrasi dengan
   contoh dari portal (setelan ceisa.fasilitas, kb-ceisa.js). */
const KB_KODE_FASILITAS = { bayar: "1", tunda: "3", tdp: "6", jaminan: "8" };
const kbFasilitas = (cara) => ((kbSetelan.ceisa || {}).fasilitas || {})[cara] || KB_KODE_FASILITAS[cara];

/* ---------- memuat & mengganti setelan ---------- */

const kbPendengar = [];
// Dipanggil sesudah setelannya berubah (halaman Kawasan Berikat, form jadwal)
const kbSaatBerubah = (fn) => kbPendengar.push(fn);

function kbTerapkan(nilai) {
  const baru = kbRapikan(nilai);
  const ikutPapan = baru.aktif !== kbSetelan.aktif || baru.mulai !== kbSetelan.mulai;
  const sama = JSON.stringify(baru) === JSON.stringify(kbSetelan);
  kbSetelan = baru;
  try {
    if (baru.aktif) localStorage.setItem(KB_SALINAN, JSON.stringify({ aktif: true, mulai: baru.mulai }));
    else localStorage.removeItem(KB_SALINAN);
  } catch (e) {
    /* penyimpanan ditolak: dibaca lagi dari server saat dibuka */
  }
  if (sama) return;
  applyPermissions(); // menu Kawasan Berikat terbuka untuk role lain begitu berlaku
  if (ikutPapan && shipmentsLoaded) render();
  kbPendengar.forEach((fn) => fn());
}

// Sesudah masuk & papan tergambar (app-init.js, session.js), lalu tiap kali diubah pengguna lain
async function kbMuat() {
  try {
    kbTerapkan(await setelanBaca(KB_KUNCI));
  } catch (e) {
    console.error("Setelan Kawasan Berikat:", e); // salinan terakhir tetap dipakai
  }
}
