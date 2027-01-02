"use strict";

/* ==================================================================
   MODUL TUNDA -- skrip halaman & fitur yang tidak dibutuhkan untuk
   menggambar papan jadwal pertama kali.

   Dulu SEMUA skrip (±3,5 MB, 135 berkas) diurai sebelum aplikasi bisa
   memulai apa pun -- termasuk mengambil jadwal dari Supabase. Sekarang
   index.html hanya memuat INTI (papan jadwal, detail, prediksi,
   Ringkasan, HS Code, sesi); modul di bawah ini (form jadwal, Bulk
   Export / Import, Cek PIB/PEB + mesin EXIM, Nomor Dokumen & Pengajuan
   Dana, cetak CIPL / surat, Masterlist, Akun, pembaca dokumen impor)
   dimuat di latar sesudah papan tergambar (muatModulTundaLatar,
   js/app-init.js).

   URUTAN DI DAFTAR = urutan aslinya di index.html (async = false:
   dijalankan berurutan). Aturan yang dijaga tes:
     - kode INTI tidak boleh merujuk nama modul tunda di tingkat atas,
       dan pemanggilan di dalam fungsi harus dijaga (typeof ... ===
       "function") atau menunggu muatModulTunda();
     - halaman yang memakainya (MODUL_TUNDA_HALAMAN) menunggu di router()
       sampai modulnya siap; tombol di halaman inti yang kerjanya milik
       modul tunda diberi data-tunda (kliknya diulang begitu modul siap).
   Berkas js BARU: masukkan ke index.html (inti) ATAU ke daftar ini.
================================================================== */
const MODUL_TUNDA = [
  // ---- Form jadwal, Bulk Export / Import & kotak cetak bersama ----
  "js/core/gabung-jadwal.js",
  /* Kurs terbaru dari Google Sheet (sheet KURS): hanya untuk Cek PIB/PEB dan
     tombol Sync kurs terbaru di form jadwal -- NDPBM yang tersimpan di
     jadwal tidak pernah berubah sendiri. */
  "js/core/kurs.js",
  "js/ui/cetak-modal.js",
  "js/ui/pilihan-tambah.js",
  "js/ui/pilih-pihak.js",
  "js/ui/jarak-pilihan.js",
  // Menu pemilih jenis berbentuk kartu: Nomor Dokumen & Cek Dokumen
  "js/ui/menu-kartu.js",
  "js/features/modal-fields.js",
  // Nama Shipper / Buyer / Customer & isian yang mengikutinya dari Master Data
  "js/features/pihak-jadwal.js",
  // Jadwal Export: jenis penjualan Export | Local Sale & isian formnya
  "js/features/jenis-jual.js",
  // Dokumen pabean jadwal (PIB | BC 2.3, BC 4.0 | 2.7 | 2.5 | 4.1) begitu perusahaannya Kawasan Berikat
  "js/features/bc-jadwal.js",
  "js/features/item-table.js",
  "js/features/barang-tampilan.js",
  "js/features/item-samakan.js",
  "js/features/dok-pelengkap.js",
  "js/features/invoice-form.js",
  "js/features/data-pabean-form.js",
  "js/features/data-pabean-barang.js",
  "js/features/route-stops.js",
  "js/features/route-auto.js",
  "js/features/bulk-excel.js",
  "js/features/bulk-template.js",
  // Pembaca Excel umum (excelStr / excelNum / tanggal Excel): dipakai Bulk Import & semua pembaca di bawah
  "js/import/excel-bc.js",
  // Nomor PO & nomor mobil tambahan (Nomor Dokumen)
  "js/features/po-list.js",
  "js/features/do-muatan.js",
  "js/features/vehicle-list.js",
  "js/features/kurs-sync.js",
  "js/features/hscode-lookup.js",
  // ---- Pembaca dokumen impor ----
  "js/import/exim-engine.js",
  "js/import/bahasa-mesin.js",
  "js/import/pdf-coords.js",
  "js/import/cipl-common.js",
  "js/import/data-pabean-baca.js",
  "js/import/pdf-cipl.js",
  "js/import/excel-cipl.js",
  "js/import/apply-to-form.js",
  "js/import/pdf.js",
  "js/import/pdf-peb.js",
  "js/import/pdf-ceisa.js",
  "js/import/dok-angkut.js",
  // Draft ISPM & Fumigasi: Word (.doc / .docx), Excel & PDF dengan susunan bebas
  "js/import/baca-word.js",
  "js/import/dok-fumigasi.js",
  "js/import/ocr.js",
  "js/import/ocr-huruf-o.js",
  // Markdown / teks hasil pengubah lain -> baris teks seperti PDF (impor invoice Pengajuan Dana)
  "js/import/markdown.js",
  "js/import/dispatch.js",
  // Manifes BC 1.1 PDF -> Master B/L, kontainer, seal & muatan di form jadwal (tombol kartu Transportasi + kotak isi otomatis)
  "js/features/manifes-form.js",
  // COO dari PDF di tab Daftar Barang (memakai pembaca dok-angkut.js di atas)
  "js/features/coo-pdf.js",
  // Form jadwal saja (halaman form menunggu modul tunda): tempel banyak baris Excel & moda otomatis
  "js/features/item-tempel.js",
  "js/features/moda-otomatis.js",
  // Goods Category barang mengikuti Database HS Code
  "js/features/jenis-hs.js",
  "js/features/surat-jalan-lokal-print.js",
  "js/features/surat-jalan-print.js",
  // Surat jalan lebih dari selembar: dibagi per lembar, sel mobil tetap digabung
  "js/features/surat-jalan-lembar.js",
  "js/features/fund-docno.js",
  "js/features/fund-vendor-aturan.js",
  "js/features/fund-lines.js",
  "js/features/fund-invoice-sama.js",
  "js/features/do-lines.js",
  "js/features/fund-request-print.js",
  "js/features/po-print.js",
  // Stempel perusahaan (vektor + PNG untuk Excel) di tanda tangan CI, PL & SI -- sakelar Pengaturan Cetak CIPL
  "js/features/cipl-stempel.js",
  "js/features/cipl-tata.js",
  "js/features/cipl-vn-print.js",
  "js/features/cipl-print.js",
  "js/features/cipl-excel.js",
  "js/features/name-plate.js",
  // Pengaturan Cetak CIPL (Mold, nama PT tanda tangan, Other references, sakelar halaman, preset)
  "js/features/cipl-atur.js",
  "js/features/format-nomor.js",
  "js/views/docnum-view.js",
  "js/features/ttd-bawaan.js",
  "js/features/docnum-detail.js",
  "js/features/po-form.js",
  // Salin Groupware PO (menu Aksi riwayat PO & PR)
  "js/features/po-groupware.js",
  "js/features/pemohon-akun.js",
  "js/views/name-plate-view.js",
  // Master Data Customer & Supplier: datanya (mengisi CIPL, Surat Jalan, PO & jadwal), lalu halamannya
  "js/features/master-data.js",
  "js/views/master-view.js",
  "js/features/master-excel.js",
  "js/features/invoice-jual.js",
  "js/features/invoice-pihak.js",
  // Tab khusus riwayat Pengajuan Dana, urut seperti tombolnya: Satu Mobil, Summary, Report
  "js/features/fund-satu-mobil.js",
  "js/features/fund-summary.js",
  "js/features/fund-report-ledger.js",
  "js/features/fund-report-blok.js",
  "js/features/fund-report.js",
  "js/features/fund-invoice-import.js",
  "js/features/fund-ocr-belajar.js",
  "js/features/fund-invoice-review.js",
  "js/features/pr-ocr.js",
  "js/features/fund-vendor.js",
  "js/features/fund-rincian.js",
  "js/features/fund-saran-awb.js",
  // Saran 5 jadwal Export terbaru di kotak Jadwal Terkait (Invoice & Surat Jalan)
  "js/features/saran-jadwal.js",
  "js/features/fund-invoice-summary.js",
  "js/features/fund-export.js",
  "js/features/fund-groupware-gambar.js",
  "js/features/fund-export-groupware.js",
  // Surat Bea Cukai: foto lampiran di Storage, isi & form, Word, unduh banyak surat sekaligus
  "js/features/zip.js",
  // Memperkecil, menampilkan & melihat foto: dipakai foto surat dan foto barang HS Code
  "js/features/foto.js",
  "js/features/hs-foto.js",
  "js/features/surat-bc-foto.js",
  "js/features/surat-bc.js",
  "js/features/surat-bc-word.js",
  "js/features/surat-bc-unduh.js",
  "js/views/accounts-view.js",
  "js/features/cadangan-data.js",
  // Lampiran Storage ke satu .zip & pulihkan (audit F-07)
  "js/features/cadangan-lampiran.js",
  "js/views/masterlist-view.js",
  // Banding Quotation: hitungan (memakai pembaca invoice, vendor & kurs Pengajuan Dana) lalu halamannya, dan tab Hitung Biaya-nya
  "js/features/banding-quotation.js",
  "js/views/banding-view.js",
  "js/features/banding-saran.js",
  "js/features/hitung-biaya.js",
  "js/views/hitung-biaya-view.js",
  // Ctrl+D salin ke baris di bawahnya, di semua daftar isian (sesudah modul pemilik daftarnya)
  "js/features/salin-baris.js",
  "js/features/masterlist-print.js",
  "js/features/hscode-print.js",
  "js/views/checker-view.js",
  // Jadwal terkait semua pemeriksaan: dicari dari nomor di berkasnya, dan kartunya
  "js/features/cek-jadwal.js",
  "js/features/cek-dokumen.js",
  "js/features/cek-fumigasi.js",
  "js/views/cek-dokumen-view.js",
  // Riwayat perubahan jadwal di panel detail (migration-riwayat-jadwal.sql)
  "js/features/riwayat-jadwal.js",
  "js/features/cek-cetak-templat.js",
  "js/features/cek-cetak.js",
];
// Halaman yang baru boleh digambar sesudah modul tunda siap (router, form-router.js)
const MODUL_TUNDA_HALAMAN = new Set(["form", "checker", "docnum", "nameplate", "master", "masterlist", "banding", "accounts"]);

/* USER MANUAL (#/panduan, views/panduan-view.js): teks dua bahasa, letak
   penanda gambarnya & gayanya (css/panduan.css) hanya dipakai di halaman
   itu, jadi tidak ikut dimuat di latar -- baru diunduh begitu halamannya
   dibuka. */
const MODUL_PANDUAN = ["js/features/panduan-gambar.js", "js/features/panduan-isi.js", "js/views/panduan-view.js"];

/* LAPORAN BERAT MOLD (Upload di halaman Berat per box): pembaca tulisan tangan,
   form tiruannya & jendela reviewnya hanya dipakai di sana, jadi baru diunduh
   begitu menunya dipilih. Pembacanya sendiri (bobot jaringan ±0,6 MB) dimuat
   pekerja js/import/laporan-pekerja.js, bukan halaman. */
const MODUL_LAPORAN = ["js/import/laporan-berat.js", "js/features/laporan-berat-nilai.js", "js/features/laporan-berat-form.js", "js/features/laporan-berat-review.js"];

/* KAWASAN BERIKAT (#/kb, views/kb-view.js): aturan & formulir dokumen BC,
   berkas & sambungan CEISA, IT Inventory. Memakai pembaca Excel, Master Data
   & kotak isian modul tunda, jadi menunggunya dulu. */
const MODUL_KB = [
  "js/features/kb-aturan.js",
  "js/features/kb-data.js",
  "js/features/kb-dokumen.js",
  "js/features/kb-ceisa.js",
  "js/features/kb-inventory.js",
  "js/views/kb-view.js",
  "js/views/kb-dokumen-view.js",
  "js/views/kb-inventory-view.js",
];

let modulTundaJanji = null;
let modulPanduanJanji = null;
let modulLaporanJanji = null;
let modulKbJanji = null;
/* Sudah termuat? Penanda: fungsi dari berkas TERAKHIR di daftar (dijalankan
   berurutan, jadi semua sebelumnya juga sudah). Juga benar bila modulnya
   dimuat cara lain (rangkaian uji memuat semuanya sekaligus). */
function modulTundaTermuat() {
  return typeof cekCetakDraft === "function";
}

/* Tombol di toast "bagian aplikasi gagal dimuat": memuat ulang halaman --
   satu-satunya cara memulihkan urutan skrip (lihat muatModulTunda). */
const aksiMuatUlangHalaman = () => ({
  label: tt("Muat Ulang Halaman", "Reload Page"),
  onClick: () => location.reload(),
});

/* Memasang skrip ke halaman, dijalankan berurutan seperti di daftarnya. */
const pasangSkrip = (daftar) =>
  new Promise((beres, gagal) => {
    let sisa = daftar.length;
    const pasang = (src) => {
      const el = document.createElement("script");
      el.src = src;
      el.async = false;
      el.onload = () => {
        if (--sisa === 0) beres(true);
      };
      /* Satu berkas gagal (koneksi putus): urutan tidak bisa dipulihkan
         dengan memuat ulang berkas itu saja -- berkas sesudahnya sudah
         jalan. Janjinya ditolak; pemanggil meminta halaman dimuat ulang. */
      el.onerror = () => gagal(new Error(src));
      document.body.appendChild(el);
    };
    /* Sepuluh per giliran: hampir seratus <script> sekaligus menahan layar
       (klik & ketikan pertama pengguna) sampai semuanya terpasang. Urutan
       jalannya tetap urutan pemasangannya (async = false). */
    const giliran = (dari) => {
      daftar.slice(dari, dari + 10).forEach(pasang);
      if (dari + 10 < daftar.length) setTimeout(giliran, 0, dari + 10);
    };
    giliran(0);
  });

function muatModulTunda() {
  if (modulTundaTermuat()) return Promise.resolve(true);
  return (modulTundaJanji = modulTundaJanji || pasangSkrip(MODUL_TUNDA));
}
// Lembar gaya milik satu halaman saja: ikut diunduh bersama modulnya, bukan sejak aplikasi dibuka
const pasangGaya = (href) =>
  new Promise((beres, gagal) => {
    const el = document.createElement("link");
    el.rel = "stylesheet";
    el.href = href;
    el.onload = () => beres(true);
    el.onerror = () => gagal(new Error(href));
    document.head.appendChild(el);
  });
const muatModulPanduan = () => (modulPanduanJanji = modulPanduanJanji || Promise.all([pasangGaya("css/panduan.css"), pasangSkrip(MODUL_PANDUAN)]));
const muatModulLaporan = () =>
  typeof lbrDariBerkas === "function" ? Promise.resolve(true) : (modulLaporanJanji = modulLaporanJanji || Promise.all([pasangGaya("css/laporan-berat.css"), pasangSkrip(MODUL_LAPORAN)]));

const muatModulKb = () => (modulKbJanji = modulKbJanji || Promise.all([pasangGaya("css/kawasan-berikat.css"), muatModulTunda().then(() => pasangSkrip(MODUL_KB))]));

/* Pemuat modul yang masih kurang untuk menggambar sebuah halaman; null =
   sudah siap (router, form-router.js & layar pembuka, session.js). */
function pemuatModulHalaman(halaman) {
  if (halaman === "panduan") return typeof showPanduanView === "function" ? null : muatModulPanduan;
  if (halaman === "kb") return typeof kbGambarInventory === "function" ? null : muatModulKb;
  return MODUL_TUNDA_HALAMAN.has(halaman) && !modulTundaTermuat() ? muatModulTunda : null;
}

/* TOMBOL [data-tunda] (Bulk Export / Import, Hapus Semua): ditekan sebelum
   modulnya siap -- satu-dua detik pertama -- kliknya ditahan lalu diulang. */
document.addEventListener(
  "click",
  (e) => {
    const el = !modulTundaTermuat() && e.target.closest && e.target.closest("[data-tunda]");
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    muatModulTunda().then(() => el.click(), modulTundaGagal);
  },
  true,
);
function modulTundaGagal() {
  showToast(
    tt("Bagian ini gagal dimuat, mungkin koneksinya terputus. Muat ulang halaman untuk mencoba lagi.",
      "This part failed to load, perhaps the connection dropped. Reload the page to try again."),
    "danger",
    { tetap: true, aksi: aksiMuatUlangHalaman() },
  );
}
