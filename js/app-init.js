"use strict";

let boardStampDay = "";

/* MODUL TUNDA (js/core/modul.js) dimuat SESUDAH papan jadwal tergambar
   (atau selagi layar masuk menunggu diisi), saat peramban senggang --
   bukan di awal: penguraiannya merebut utas utama dari pengolahan &
   penggambaran jadwal (terukur: kartu pertama sama lambatnya dengan
   memuat semuanya sekaligus). Halaman yang membutuhkannya lebih dulu
   (alamat #/cek, #/docnum, ... dibuka langsung) memuatnya sendiri lewat
   router(). Gagal dimuat: halaman yang memakainya memberi tahu saat dibuka. */
function muatModulTundaLatar() {
  /* Sesudah modulnya siap: riwayat Nomor Dokumen tab terakhir ikut
     dihangatkan (dnHangatkanSimpanan, docnum-view.js) -- hanya bila sudah
     masuk; di layar masuk tidak ada sesi untuk membacanya. */
  const hangatkan = () => {
    if (typeof authState === "undefined" || !authState || !authState.user) return;
    if (typeof dnHangatkanSimpanan === "function") dnHangatkanSimpanan();
    // Master Data: siap sebelum form jadwal / Nomor Dokumen dibuka
    if (typeof masterMuat === "function" && bolehBuka("docnum")) masterMuat();
  };
  const mulai = () => muatModulTunda().then(hangatkan, (e) => console.error("Modul tunda gagal dimuat:", e));
  if (typeof requestIdleCallback === "function") requestIdleCallback(mulai, { timeout: 2000 });
  else setTimeout(mulai, 300);
}

async function initApp() {
  restoreActiveMode();
  // Penanda tanggal disiapkan sebelum router() menggambar
  paintTodayStamps();

  /* Login diperiksa SEBELUM apa pun digambar atau diambil. Tanpa sesi,
     router() & loadShipments() tidak dijalankan sama sekali */
  const masuk = await initAuth();
  if (!masuk) {
    // Jadwal yang sempat diambil dengan sesi yang ternyata ditolak
    if (typeof buangAmbilAwalShipments === "function") buangAmbilAwalShipments();
    // Selagi username & sandi diketik
    muatModulTundaLatar();
    return;
  }

  /* ROUTER DUA KALI, dan itu disengaja.

     Panggilan PERTAMA menampilkan halamannya lebih dulu supaya layar
     tidak kosong selama data diambil -- kerangka muat digambar di
     dalam daftar yang sudah terlihat.

     Panggilan KEDUA, sesudah datanya sampai, yang benar-benar membuka
     #/edit/<id>: pada panggilan pertama jadwalnya belum ada di daftar
     (lihat penjelasan di router()). */
  router();

  await loadShipments();
  muatModulTundaLatar();

  routerSesudahMuat();

  // Simpanan pengguna lain tampil tanpa memuat ulang halaman (data/realtime.js)
  if (typeof realtimeMulai === "function") realtimeMulai();
  kbMuat(); // saklar Kawasan Berikat (core/kawasan-berikat.js)
  // Migrasi database yang belum dijalankan diketahui sebelum mengisi form (data/skema.js)
  if (typeof periksaSkemaDb === "function") periksaSkemaDb();

  // Tanggal papan diperbarui kalau aplikasi dibiarkan terbuka melewati tengah malam
  setInterval(() => {
    if (boardStampDay === todayISO()) return;
    boardStampDay = todayISO();
    paintTodayStamps();
    render();
  }, 60000);
}

window.addEventListener("DOMContentLoaded", initApp);

/* TOMBOL KEMBALI KE ATAS.

   Di luar initApp() dengan sengaja: tidak bergantung pada sesi login
   atau data jadwal sama sekali, cuma pada tinggi gulir halaman —
   boleh langsung aktif begitu skrip dimuat, tidak perlu menunggu
   initApp() selesai (yang berhenti lebih dulu kalau tidak ada sesi login).

   Ambang 320px: kira-kira satu kartu jadwal plus sebagian bilah
   kendali — cukup jauh supaya tombolnya tidak berkedip muncul-hilang
   waktu baru mulai menggulir sedikit, tapi tidak menunggu sampai
   benar-benar jauh. */
const AMBANG_TOMBOL_ATAS = 320;
function segarkanTombolAtas() {
  const tbl = $("#btnScrollTop");
  if (!tbl) return;
  tbl.classList.toggle("is-visible", window.scrollY > AMBANG_TOMBOL_ATAS);
  tbl.classList.remove("d-none");
}
window.addEventListener("scroll", segarkanTombolAtas, { passive: true });
const btnScrollTop = $("#btnScrollTop");
if (btnScrollTop) {
  btnScrollTop.addEventListener("click", gulirKeAtas);
}

/* TINGGI BILAH YANG MENEMPEL -> scroll-padding (lihat css/base.css).
   Diukur, bukan ditebak: bilah kendali daftar jadwal dua atau tiga
   baris tergantung lebar layar & bahasa. Bilah simpan form diukur
   sampai dasar layar (kotak putihnya + jarak di bawahnya).

   scroll-padding ditulis LANGSUNG ke <html>, bukan lewat variabel CSS di
   sana: variabel di gaya <html> yang berubah membuat gaya SELURUH halaman
   dihitung ulang (±3.500 elemen, sepertiga kerja tombol buka semua --
   kepala kolom papan disembunyikan begitu ada jadwal yang dibuka). Yang
   ditulis karena itu selalu angka px, tanpa var(). Variabel yang masih
   dipakai ditulis ke elemen yang membacanya saja. */
if (typeof ResizeObserver === "function") {
  const bilahLengket = {
    // Yang menempel di daftar jadwal kini bilah atas papan (tab status & kepala kolom)
    kendali: $(".papan-atas"),
    formAtas: $(".page-form-header"),
    // Bilah milik form jadwal; halaman Name Plate punya bilah berkelas sama yang letaknya lebih dulu
    formBawah: $("#viewForm .page-form-actions-inner"),
    // Tiket Nomor Berikutnya (ponsel & tablet): memanjang saat nomornya terbit
    tiket: $(".dn-tiket"),
  };
  const tinggiLengket = {}; // 0 = halamannya sedang tersembunyi
  const layarLebar = window.matchMedia("(min-width: 768px)");
  const tulisGaya = (el, sifat, nilai) => {
    if (el && el.style.getPropertyValue(sifat) !== nilai) el.style.setProperty(sifat, nilai);
  };
  const terapkanLengket = () => {
    const { kendali, formAtas, formBawah, tiket } = tinggiLengket;
    const html = document.documentElement;
    // Bilah papan menempel di bawah bilah atas aplikasi (--topbar-h; 0 di desktop)
    const atas = kendali && layarLebar.matches ? parseFloat(getComputedStyle(html).getPropertyValue("--topbar-h")) + kendali : formAtas;
    tulisGaya(html, "scroll-padding-top", atas ? `${atas + 12}px` : "");
    tulisGaya(html, "scroll-padding-bottom", formBawah ? `${formBawah + 12}px` : "");
    if (formBawah) tulisGaya(btnScrollTop, "--lengket-form-bawah", formBawah + "px");
    if (tiket) [btnScrollTop, $("#viewDocNum .page-docnum-body")].forEach((el) => tulisGaya(el, "--lengket-tiket", tiket + "px"));
  };
  /* Semua tinggi DIBACA dulu (dari ukuran yang sudah dibawa pengamatnya,
     bukan offsetHeight), baru DITULIS -- dan hanya yang berubah:
     menulis lalu membaca tinggi bilah berikutnya memaksa tata letak
     dihitung di tengah skrip. */
  const amatiLengket = new ResizeObserver((daftar) => {
    daftar.forEach(({ target, borderBoxSize }) => {
      const nama = Object.keys(bilahLengket).find((k) => bilahLengket[k] === target);
      let tinggi = borderBoxSize && borderBoxSize[0] ? borderBoxSize[0].blockSize : target.offsetHeight;
      if (tinggi && nama === "formBawah") tinggi += parseFloat(getComputedStyle(target.parentElement).paddingBottom) || 0;
      tinggiLengket[nama] = Math.round(tinggi);
    });
    terapkanLengket();
  });
  Object.values(bilahLengket).forEach((el) => el && amatiLengket.observe(el));
  layarLebar.addEventListener("change", terapkanLengket);
}
segarkanTombolAtas();
