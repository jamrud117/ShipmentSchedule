"use strict";

/* LAYAR MASUK SEKETIKA -- dimuat tepat sesudah markup #viewLogin, SEBELUM
   ±130 skrip aplikasi.

   Tanpa sesi Supabase tersimpan (kunci "sb-<proyek>-auth-token" di
   localStorage), halaman ini PASTI berakhir di layar masuk. Dulu layar
   sambutan ("Menyiapkan Papan Jadwal…") tetap tampil sampai semua skrip
   (±3 MB) terunduh & terbaca -- 2–4 detik di komputer kantor, paling
   terasa sesudah Keluar, yang memuat ulang halaman untuk membuang data
   sesi sebelumnya dari memori. Kini layar masuk tampil seketika, dalam
   bahasa pilihan pengguna dan dengan username yang diingat; skripnya
   tetap dimuat di belakang sambil pengguna mengetik.

   Masuk (klik / Enter) sebelum aplikasinya siap DITAMPUNG, tidak
   hilang: tombolnya berputar, dan initAuth() menjalankannya begitu siap
   (window.__masukTertunda, js/auth/session.js). Begitu session.js
   termuat, penangan di berkas ini diam -- penangan session.js yang
   bekerja.

   Ada sesi tersimpan (mungkin kedaluwarsa)? Tidak ada yang ditampilkan:
   initAuth() yang memutuskan, seperti biasa. Yang dilakukan di sini hanya
   MEMINTA datanya lebih dulu (mintaDataAwal di bawah).

   Berkas ini tidak memakai kamus (i18n.js belum dimuat): teks layar
   masuk ditulis lewat data-en, dengan cara yang sama persis seperti
   applyI18nSebaris() -- teks Indonesia aslinya disimpan di data-id*. */
(function () {
  const login = document.getElementById("viewLogin");
  if (!login) return;
  // Tahun hak cipta di kaki layar masuk mengikuti tahun berjalan
  login.querySelectorAll(".login-tahun").forEach((el) => (el.textContent = String(new Date().getFullYear())));
  let adaSesi = true;
  let bahasa = "id";
  let ingat = true;
  let namaIngat = "";
  let pesan = "";
  try {
    adaSesi = Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k));
    bahasa = localStorage.getItem("exim.lang") === "en" ? "en" : "id";
    ingat = localStorage.getItem("exim.remember") !== "0";
    namaIngat = ingat ? localStorage.getItem("exim.remember.user") || "" : "";
    pesan = sessionStorage.getItem("exim.pesan-login") || ""; // titipPesanLogin (session.js): kenapa sesinya berakhir
  } catch (e) {
    /* Penyimpanan ditolak (mode privat ketat): biarkan initAuth() memutuskan. */
    return;
  }
  if (adaSesi) {
    if (ingat) mintaDataAwal();
    return;
  }

  if (bahasa === "en") {
    [["en", null], ["enPh", "placeholder"], ["enTitle", "title"], ["enAria", "aria-label"]].forEach(([kunci, atribut]) => {
      const simpan = "id" + kunci.charAt(0).toUpperCase() + kunci.slice(1);
      login.querySelectorAll("[data-" + kunci.replace(/[A-Z]/g, (h) => "-" + h.toLowerCase()) + "]").forEach((el) => {
        if (el.dataset[simpan] == null) el.dataset[simpan] = atribut ? el.getAttribute(atribut) || "" : el.innerHTML;
        if (atribut) el.setAttribute(atribut, el.dataset[kunci]);
        else el.innerHTML = el.dataset[kunci];
      });
    });
    document.documentElement.lang = "en";
  }
  login.querySelectorAll("[data-lang-pick]").forEach((b) => b.classList.toggle("active", b.dataset.langPick === bahasa));

  /* PROFIL & JADWAL DIMINTA SEKARANG, tidak menunggu ±130 skrip aplikasi.

     Aplikasi baru bisa memintanya sesudah semua skripnya terbaca, lalu
     papan menunggu jawabannya satu perjalanan bolak-balik ke server lagi.
     Dikirim dari sini, jawabannya sudah menunggu saat aplikasinya siap.

     Alamat & kepala permintaannya TIDAK ditulis di sini: dicatat
     ambilLewatAwal() (js/config.js) dari kunjungan sebelumnya, tanpa
     sesinya. Permintaan aplikasi yang berbeda sedikit saja (kolom baru,
     akun lain, sesi yang diperbarui) tidak memakai jawaban ini. Sesi hanya
     dikirim ke proyek Supabase yang menerbitkannya. */
  function mintaDataAwal() {
    try {
      const kunci = Object.keys(localStorage).find((k) => /^sb-.+-auth-token$/.test(k));
      const sesi = JSON.parse(localStorage.getItem(kunci));
      // Hampir habis: aplikasi memperbarui sesinya dulu
      if (!sesi || !sesi.access_token || !(sesi.expires_at * 1000 > Date.now() + 120000)) return;
      const asal = "https://" + kunci.slice(3, -"-auth-token".length) + ".supabase.co/rest/v1/";
      const awal = new Map();
      JSON.parse(localStorage.getItem("exim.permintaan-awal") || "[]").forEach((x) => {
        if (!String(x.alamat).startsWith(asal)) return;
        const kepala = Object.assign({}, x.kepala, { authorization: "Bearer " + sesi.access_token });
        const janji = fetch(x.alamat, { headers: kepala });
        janji.catch(() => {}); // aplikasi meminta sendiri
        awal.set(x.alamat, { kepala, janji });
      });
      window.__permintaanAwal = awal;
    } catch (e) {
      /* Hanya mempercepat: tanpa ini aplikasi meminta datanya sendiri. */
    }
  }

  const nama = document.getElementById("loginUsername");
  const sandi = document.getElementById("loginPassword");
  const ingatCb = document.getElementById("loginRemember");
  const tombol = document.getElementById("btnLogin");
  if (ingatCb) ingatCb.checked = ingat;
  if (nama && namaIngat) nama.value = namaIngat;

  const boot = document.getElementById("bootScreen");
  if (boot) {
    boot.classList.add("is-done");
    boot.style.display = "none";
  }
  if (pesan) {
    const kotak = document.getElementById("loginError");
    kotak.textContent = pesan;
    kotak.classList.remove("d-none");
  }
  login.classList.remove("d-none");
  document.body.classList.add("is-locked");
  // Tanda untuk session.js: isian sudah disiapkan (dan mungkin sudah diketik) -- jangan ditimpa
  login.dataset.tampilAwal = "1";
  const kosong = nama && !nama.value ? nama : sandi;
  if (kosong) {
    try {
      kosong.focus({ preventScroll: true });
    } catch (e) {
      kosong.focus();
    }
  }

  if (!nama || !sandi || !tombol) return;
  // session.js sudah termuat = penangannya sendiri yang bekerja
  const aplikasiTermuat = () => typeof handleLoginSubmit === "function";
  const tunda = () => {
    if (!nama.value.trim()) return nama.focus();
    if (!sandi.value) return sandi.focus();
    window.__masukTertunda = true;
    tombol.disabled = true;
    const ikon = tombol.querySelector(".bi");
    if (ikon) ikon.className = "spinner-border spinner-border-sm";
  };
  tombol.addEventListener("click", () => {
    if (!aplikasiTermuat()) tunda();
  });
  [nama, sandi].forEach((el) => {
    el.addEventListener("keydown", (e) => {
      if (aplikasiTermuat() || e.key !== "Enter" || e.isComposing) return;
      e.preventDefault();
      if (el === nama && !sandi.value) sandi.focus();
      else tunda();
    });
  });
})();
