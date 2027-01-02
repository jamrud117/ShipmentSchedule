"use strict";

/* ==================================================================
   JEJAK HALAMAN: KEMBALI KE HALAMAN SEBELUMNYA (1 Jan 2027)

   Satu tombol ← yang sama di setiap halaman ([data-mundur]) -- di depan
   judulnya; di ponsel & tablet di bilah atas, yang tetap tampil saat digulir
   -- dan tombol Kembali peramban / ponsel (Alt+←) bekerja persis sama: pulang
   ke halaman yang dibuka tepat sebelumnya, di posisi gulir, buku, jenis
   dokumen & saringan yang ditinggalkan. Menutup form jadwal juga lewat sini:
   sesudah Simpan pengguna pulang ke halaman asalnya, dan Kembali berikutnya
   tidak membuka form itu lagi.

   Tiap langkah dicatat di `jejak.daftar`; nomornya disimpan di history.state
   langkah itu, jadi mundur / maju lewat apa pun ketahuan langkah yang mana.
   Daftarnya di sessionStorage: F5 tidak menghilangkannya, dan tab lain punya
   jejaknya sendiri.

     location.hash = "#/..."   langkah baru, seperti biasa
     jejakLangkah(ubah)        langkah baru di halaman yang sama (jenis dokumen
                               & jenis pemeriksaan: ui/menu-kartu.js)
     kembaliHalaman()          mundur; tanpa langkah sebelumnya: ke halaman induknya
     gantiHalaman(hash)        alamat langkah ini diganti, tanpa langkah baru

   router() (views/form-router.js) menggambar halamannya; `jejakPulih` =
   langkah yang sedang dikunjungi lagi, keadaannya dipasang lagi di sana.

   Sebelum pindah, dua hal diperiksa untuk semua cara berpindah:
     - Kembali selagi ada pop-up / panel terbuka menutup yang paling depan
       dulu, seperti Esc (jejakLapisan);
     - isian yang belum disimpan ditanyakan (jejakPenjaga).
   Peramban sudah terlanjur pindah alamat saat kabarnya sampai, jadi
   langkahnya dibatalkan dulu (jejakDitahan).
================================================================== */

const JEJAK_KUNCI = "exim.jejak";
const JEJAK_DIINGAT = 60; // langkah yang lebih lama dari ini dibuka lagi seperti halaman baru
const jejak = { sesi: "", ke: 0, daftar: [] }; // daftar[ke] = { hash, y, keadaan, penahan }
const jejakPosisi = new WeakMap(); // langkah papan jadwal -> posisi & tinggi kartunya (render/list.js)
let jejakPulih = null;
let jejakLolos = false; // langkah berikutnya tidak diperiksa: sudah dijawab, atau tombol di halaman ini sendiri
let jejakBatal = 0; // sampai kapan kabar langkah yang dibatalkan dilewati (ms)

const jejakAlamat = () => location.hash || "#/";
const jejakTanda = (ke) => ({ sesi: jejak.sesi, ke });
const jejakTampak = () => document.documentElement.dataset.halaman || "";

(function jejakBaca() {
  const ini = history.state || {};
  let simpan = null;
  try {
    simpan = JSON.parse(sessionStorage.getItem(JEJAK_KUNCI));
  } catch (e) {
    /* penyimpanan ditolak: jejaknya mulai dari sini */
  }
  if (simpan && simpan.sesi === ini.sesi && simpan.daftar[ini.ke]) {
    Object.assign(jejak, simpan, { ke: ini.ke });
    return;
  }
  Object.assign(jejak, { sesi: Math.random().toString(36).slice(2), daftar: [{ hash: jejakAlamat() }] });
  history.replaceState(jejakTanda(0), "");
})();

function jejakSimpan() {
  if (jejak.ke >= JEJAK_DIINGAT) jejak.daftar[jejak.ke - JEJAK_DIINGAT] = 0;
  try {
    if (jejak.sesi) sessionStorage.setItem(JEJAK_KUNCI, JSON.stringify(jejak));
    else sessionStorage.removeItem(JEJAK_KUNCI);
  } catch (e) {
    /* penyimpanan ditolak / penuh: jejaknya berlaku sampai halaman dimuat ulang */
  }
}
// Keluar akun (session.js): jejaknya tidak diteruskan ke pengguna berikutnya di tab ini
function jejakLupakan() {
  jejak.sesi = "";
  jejakSimpan();
}

/* ---------------- langkah ---------------- */

/* Keadaan halaman yang tidak terbaca dari alamatnya. Dipasang lagi oleh
   router() saat langkahnya dikunjungi lagi. */
const JEJAK_KEADAAN = {
  schedule: () => papanKeadaan(),
  overview: () => ({ mode: activeMode }),
  docnum: () => dnKeadaan(),
  checker: () => ({ tab: cdvKeadaan.tab }),
};
// Langkah yang akan ditinggalkan: posisi gulir & keadaannya, selagi halamannya masih tampil
function jejakCatat() {
  const ini = jejak.daftar[jejak.ke];
  const halaman = halamanDariHash(ini.hash);
  if (halaman !== jejakTampak()) return; // belum sempat tampil (modulnya masih dimuat)
  ini.y = Math.round(window.scrollY);
  if (JEJAK_KEADAAN[halaman]) ini.keadaan = JEJAK_KEADAAN[halaman]();
  if (halaman === "schedule") jejakPosisi.set(ini, catatPosisiDaftar());
}
function jejakTambah(hash) {
  jejakCatat();
  jejak.daftar.length = ++jejak.ke;
  jejak.daftar.push({ hash });
}
function jejakLangkah(ubah) {
  jejakTambah(jejakAlamat());
  history.pushState(jejakTanda(jejak.ke), "");
  jejakSimpan();
  ubah();
  jejakTombol();
}
const jejakSebelum = () => {
  const lalu = jejak.daftar[jejak.ke - 1];
  return lalu && !lalu.penahan ? lalu : null;
};

// Alamat berganti (tautan, menu, tombol peramban): popstate, lalu hashchange untuk langkah yang sama
function jejakPindah() {
  const hash = jejakAlamat();
  const ini = history.state || {};
  const ke = ini.sesi === jejak.sesi ? ini.ke : -1; // -1 = langkah baru
  if (Date.now() < jejakBatal) {
    if (ke === jejak.ke) jejakBatal = 0;
    return;
  }
  if (ke === jejak.ke) return;
  const arah = ke < 0 ? 1 : ke - jejak.ke;
  if (!jejakLolos && jejakDitahan(arah, ke < 0 && hash)) return;
  jejakLolos = false;
  jejakPulih = null;
  if (ke < 0) {
    jejakTambah(hash);
    history.replaceState(jejakTanda(jejak.ke), "");
  } else {
    jejakCatat();
    jejak.ke = ke;
    jejakPulih = jejak.daftar[ke] || (jejak.daftar[ke] = {});
    jejakPulih.hash = hash;
  }
  jejakSimpan();
  const keluar = arah < 0 && jejakPulih.penahan;
  if (keluar) jejakKeluar();
  if (!keluar || arah < -1) router(); // penahannya halaman yang sama dengan langkah di atasnya
}
window.addEventListener("popstate", jejakPindah);
window.addEventListener("hashchange", jejakPindah);

/* Dipanggil router() begitu halamannya tampil: gulirnya dipulihkan bila
   langkah ini dikunjungi lagi, dan tombol ← menyebut tujuannya. */
function jejakTampil() {
  const ini = jejakPulih;
  jejakPulih = null;
  if (ini) {
    const posisi = jejakPosisi.get(ini);
    if (posisi) pulihkanPosisiDaftar(posisi);
    else window.scrollTo({ top: ini.y || 0, left: 0, behavior: "instant" });
  }
  jejakTombol();
}

/* Gulirnya dipulihkan di sini, sesudah halamannya digambar; memuat ulang &
   pulang dari situs lain tetap cara peramban. */
window.addEventListener("pageshow", () => (history.scrollRestoration = "manual"));
window.addEventListener("pagehide", () => (history.scrollRestoration = "auto"));

/* ---------------- sebelum pindah ---------------- */

/* Yang terbuka paling depan: elemen penerima Esc-nya, atau null. Pop-up bisa
   bertumpuk (ui/feedback.js mengatur tingkatnya). */
function jejakLapisan() {
  const fokus = document.activeElement || document.body;
  const tingkat = (el) => Number(getComputedStyle(el).zIndex) || 0;
  const popup = [...document.querySelectorAll(".modal.show")].sort((a, b) => tingkat(b) - tingkat(a))[0];
  if (popup) return popup.contains(fokus) ? fokus : popup;
  return isCmdkOpen() || isDetailOpen() || panelNotifTerbuka() || sbTerbuka() ? fokus : null;
}
/* Isian halaman ini belum disimpan: { teks, opsi } pertanyaannya (showConfirm)
   & `lepas` bila ditinggalkan; null = boleh pindah. */
function jejakPenjaga() {
  const halaman = jejakTampak();
  if (halaman === "form") return penjagaForm();
  return halaman === "nameplate" ? npPenjaga() : halaman === "kb" ? kbPenjaga() : null;
}
function jejakTanya(tanya, lanjut) {
  showConfirm(tanya.teks, () => {
    if (tanya.lepas) tanya.lepas();
    jejakLolos = true;
    lanjut();
  }, tanya.opsi);
}
// `hash`: alamat langkah baru yang dibatalkan; tanpa itu langkah lama (mundur / maju)
function jejakDitahan(arah, hash) {
  const lapisan = !hash && jejakLapisan();
  const tanya = !lapisan && jejakPenjaga();
  if (!lapisan && !tanya) return false;
  jejakBatal = Date.now() + 1000;
  history.go(-arah);
  if (lapisan) lapisan.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  else jejakTanya(tanya, () => (hash ? gantiHalaman(hash) : history.go(arah)));
  return true;
}

/* ---------------- mundur ---------------- */

// Halaman yang dibuka dari halaman lain: ke sanalah Kembali bila dibuka langsung dari alamatnya
const JEJAK_INDUK = { form: "#/", nameplate: "#/docnum" };
const jejakIndukKb = () => (/^#\/kb\/dokumen\/.+/.test(jejakAlamat()) ? "#/kb/dokumen" : ""); // satu dokumen BC -> daftarnya

function kembaliHalaman() {
  const mundur = () => {
    if (jejakSebelum()) history.back();
    else gantiHalaman(JEJAK_INDUK[jejakTampak()] || jejakIndukKb() || "#/");
  };
  const tanya = jejakPenjaga();
  if (tanya) return jejakTanya(tanya, mundur);
  jejakLolos = true;
  mundur();
}
function gantiHalaman(hash) {
  jejakLolos = false;
  jejakPulih = null;
  history.replaceState(jejakTanda(jejak.ke), "", hash);
  jejak.daftar[jejak.ke] = { hash };
  jejakSimpan();
  router();
  // Langkah sebelumnya halaman yang sama: cukup satu
  const lalu = jejakSebelum();
  if (lalu && lalu.hash === hash && jejakAlamat() === hash) history.back();
}

/* LAYAR SENTUH. Di halaman pertama, Kembali ponsel langsung keluar dari
   aplikasi -- juga saat yang mau ditutup hanya pop-up. Ketukan pertama
   memasang satu langkah penahan di bawahnya: pop-up tertutup dulu, dan
   keluar sungguhan perlu sekali lagi bila tidak ada halaman sebelum aplikasi. */
document.addEventListener(
  "click",
  () => {
    if (jejak.ke || !jejak.sesi || !layarSentuh()) return;
    const hash = jejakAlamat();
    Object.assign(jejak, { ke: 1, daftar: [{ hash, penahan: true }, { hash }] });
    history.pushState(jejakTanda(1), "");
    jejakSimpan();
  },
  true,
);
function jejakKeluar() {
  history.back();
  setTimeout(() => showToast(tt("Tekan Kembali sekali lagi untuk keluar.", "Press Back again to exit."), "info"), 400);
}

/* ---------------- tombol ← ---------------- */

const JEJAK_JUDUL = {
  overview: () => t("nav.overview"),
  hscode: () => t("nav.hscode"),
  master: () => "Master Data",
  masterlist: () => t("nav.masterlist"),
  accounts: () => t("nav.accounts"),
  panduan: () => "User Manual",
  nameplate: () => "Name Plate",
  form: () => tt("Form Jadwal", "Schedule Form"),
  banding: (l) => (/biaya$/.test(l.hash) ? tt("Hitung Biaya", "Cost Calculator") : t("nav.banding")),
  kb: (l) => (/inventory/.test(l.hash) ? "IT Inventory" : /dokumen/.test(l.hash) ? tt("Dokumen BC", "BC Documents") : tt("Kawasan Berikat", "Bonded Zone")),
  schedule: (l) => judulPapan((l.keadaan || {}).mode || activeMode),
  docnum: (l) => jejakJudulJenis(tt("Nomor Dokumen", "Document Numbers"), typeof DN_MENU !== "undefined" && DN_MENU, l),
  checker: (l) => jejakJudulJenis(t("nav.checker"), typeof CDV_CEK !== "undefined" && CDV_CEK, l),
};
function jejakJudulJenis(judul, butir, l) {
  const jenis = butir && l.keadaan && butir[l.keadaan.tab];
  return jenis ? `${judul} (${tt(...jenis.nama)})` : judul;
}

function jejakTombol() {
  const induk = JEJAK_INDUK[jejakTampak()] || jejakIndukKb();
  const tujuan = jejakSebelum() || (induk && { hash: induk });
  const teks = tujuan ? tt("Kembali ke ", "Back to ") + JEJAK_JUDUL[halamanDariHash(tujuan.hash)](tujuan) : "";
  document.querySelectorAll("[data-mundur]").forEach((b) => {
    b.hidden = !tujuan;
    b.title = teks;
    b.dataset.pintasan = PINTASAN_MAC ? "Mod+[" : "Alt+←";
    b.setAttribute("aria-label", teks);
  });
}
const mundurHtml = () => `<button type="button" class="btn-back" data-mundur hidden><i class="bi bi-arrow-left" aria-hidden="true"></i></button>`;
// Tombolnya di depan setiap judul halaman; halaman yang dirakit JS memakai mundurHtml()
document.querySelectorAll("h1.board-title, h1.papan-judul").forEach((judul) => {
  const wadah = document.createElement("div");
  wadah.className = "judul-halaman";
  judul.before(wadah);
  wadah.innerHTML = mundurHtml();
  wadah.append(judul);
});
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-mundur]")) kembaliHalaman();
});
// Alt+← / Alt+→ milik peramban: tidak ikut memindahkan tab atau pop-up yang dijalankan tombol panah
window.addEventListener(
  "keydown",
  (e) => {
    if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) e.stopPropagation();
  },
  true,
);
