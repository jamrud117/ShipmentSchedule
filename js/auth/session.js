"use strict";

/* SESI & HAK AKSES */

const authState = { user: null, profile: null, siap: false };

/* PERAN

   SATU TABEL untuk semuanya: nama tampil, boleh mengubah data atau
   tidak, dan HALAMAN mana yang boleh dibuka. Menambah peran baru =
   menambah satu baris di sini (plus nilainya di database -- lihat
   migration-role-finance.sql sebagai contohnya). Router, navbar, palet
   perintah, dan halaman Akun semuanya membaca dari sini.

     exim      -- mengubah semua data, membuka semua halaman
     marketing -- hanya MELIHAT; semua halaman baca, termasuk Nomor
                  Dokumen (riwayat & Summary) yang tertutup bagi viewer.
                  Tidak ada satu pun yang bisa ia ubah di sana:
                  mengajukan, memperbaiki isian, menandai status bayar,
                  menghapus, dan mengatur nomor urut -- khusus EXIM.
     finance   -- hanya MELIHAT Jadwal, Nomor Dokumen, HS Code, Master Data
                  & Masterlist -- kecuali SATU aksi: menandai Pengajuan
                  Dana sudah / belum dibayar (Paid / Unpaid,
                  `tandaiBayar`). Selebihnya di Nomor Dokumen ia sama
                  dengan marketing.
     purchasing / engineering
               -- hanya MELIHAT Ringkasan, Jadwal, HS Code & Masterlist; di
                  Nomor Dokumen HANYA tab PR & PO yang terbuka, dan di sana
                  mereka MEMBUAT & MENGUBAH PR dan PO (`poPr`, bolehPoPr /
                  bolehPr). Menghapus nomor & Atur Nomor Urut tetap khusus
                  EXIM. Di database dijaga migration-po-pr.sql (RLS doc_type
                  'po' & fungsi next_po_number) dan migration-ppic-pr.sql
                  (doc_type 'pr' & fungsi next_pr_number).
     ppic      -- (19 Des 2026) sama dengan viewer -- hanya melihat, boleh
                  mengatur Tanggal Dibutuhkan di Pabrik -- DITAMBAH tab PR &
                  PO di Nomor Dokumen: MEMBUAT & MENGUBAH PR (`pr`, bolehPr);
                  PO hanya dilihat. Di database: migration-ppic-pr.sql.
     viewer    -- hanya melihat; Nomor Dokumen tidak terbuka sama sekali --
                  kecuali SATU isian jadwal: Tanggal Dibutuhkan di Pabrik
                  (Import, `aturTanggalPabrik`), dari panel Detail. Orang
                  produksi yang tahu timeline produksinya.

   SEMUA PERAN menambah foto barang di halaman HS Code (1 Jan 2027,
   hs-foto.js; kebijakan Storage di migration-foto-hs-semua-peran.sql) --
   karena itu "hscode" ada di daftar halaman setiap peran.

     beacukai  -- (2 Jan 2027) petugas Bea Cukai / Pajak: hanya MELIHAT IT
                  Inventory & dokumen BC di halaman Kawasan Berikat ("kb"),
                  seperti kewajiban Pasal 19 PER-19/BC/2018. Jadwal, nomor
                  dokumen, dana & harga tertutup, juga di database
                  (boleh_baca_kb, migration-kawasan-berikat.sql).

   "kb" sendiri tidak ditulis di daftar peran lain: ia terbuka untuk semuanya
   begitu mode Kawasan Berikat menyala (bolehBuka).

   `docnum` = tab Nomor Dokumen yang terbuka bagi peran itu (tanpa isian
   = semua tab): Finance hanya Invoice & Pengajuan Dana, Purchasing,
   Engineering & PPIC hanya PR & PO. Tab yang tidak boleh DIAJUKAN peran itu
   (bolehUbahDocNum, docnum-view.js) langsung tampil sebagai Riwayat --
   tanpa tombol Ajukan.

   `halaman: null` = semua halaman. Kuncinya sama dengan PAGE_VIEWS di
   form-router.js. "form" (tambah/ubah jadwal), "accounts", "checker"
   (Cek PIB/PEB -- memeriksa draft CEISA sebelum diajukan) dan "banding"
   (Banding Quotation -- harga semua vendor) adalah pekerjaan EXIM: tidak
   pernah masuk daftar peran hanya-baca. "schedule" ada di semua peran
   selain beacukai: ke sanalah router melempar balik alamat yang tertutup
   (rumahPeran). User Manual
   terbuka untuk semua peran tanpa ditulis di sini (HALAMAN_SEMUA_PERAN).

   `ket` = keterangan di pemilih peran halaman Akun.

   Peran yang tidak dikenal -- kolomnya kosong, atau peran baru yang
   belum dikenal versi aplikasi ini -- diperlakukan sebagai viewer,
   bukan exim. */
const PERAN = {
  exim: {
    label: "Exim",
    ubah: true,
    tandaiBayar: true,
    aturTanggalPabrik: true,
    halaman: null,
    get ket() { return tt("bisa mengubah semua data", "can edit all data"); },
  },
  marketing: {
    label: "Marketing",
    ubah: false,
    sj: true,
    halaman: ["overview", "schedule", "docnum", "hscode", "master", "masterlist"],
    get ket() { return tt("hanya melihat, termasuk No. Dokumen; bisa membuat Surat Jalan", "view only, including Doc. Number; can create Delivery Notes"); },
  },
  finance: {
    label: "Finance",
    ubah: false,
    tandaiBayar: true,
    halaman: ["schedule", "docnum", "hscode", "master", "masterlist"],
    sj: true,
    docnum: ["invoice", "fund", "do"],
    get ket() {
      return tt("hanya melihat Jadwal, No. Dokumen, HS Code, Master Data, dan Masterlist; bisa menandai Paid/Unpaid dan membuat Surat Jalan", "view only for Schedule, Doc. Number, HS Code, Master Data and Masterlist; can mark Paid/Unpaid and create Delivery Notes");
    },
  },
  purchasing: {
    label: "Purchasing",
    ubah: false,
    poPr: true,
    sj: true,
    halaman: ["overview", "schedule", "docnum", "hscode", "master", "masterlist"],
    docnum: ["pr", "po", "do"],
    get ket() { return tt("hanya melihat; bisa membuat dan mengubah PR/PO dan Surat Jalan", "view only; can create and edit PR/PO and Delivery Notes"); },
  },
  engineering: {
    label: "Engineering",
    ubah: false,
    poPr: true,
    sj: true,
    halaman: ["overview", "schedule", "docnum", "hscode", "master", "masterlist"],
    docnum: ["pr", "po", "do"],
    get ket() { return tt("hanya melihat; bisa membuat dan mengubah PR/PO dan Surat Jalan", "view only; can create and edit PR/PO and Delivery Notes"); },
  },
  /* PPIC (19 Des 2026): seperti Viewer (lihat saja + Tanggal Dibutuhkan di
     Pabrik), ditambah halaman PR & PO -- membuat & mengubah PR, PO dilihat. */
  ppic: {
    label: "PPIC",
    ubah: false,
    pr: true,
    sj: true,
    aturTanggalPabrik: true,
    halaman: ["overview", "schedule", "docnum", "hscode", "master", "masterlist"],
    docnum: ["pr", "po", "do"],
    get ket() { return tt("seperti Viewer, ditambah membuka PR/PO serta membuat PR dan Surat Jalan", "like Viewer, plus opening PR/PO and creating PRs and Delivery Notes"); },
  },
  viewer: {
    label: "Viewer",
    ubah: false,
    aturTanggalPabrik: true,
    halaman: ["overview", "schedule", "hscode", "masterlist"],
    get ket() { return tt("hanya melihat; bisa mengisi Dibutuhkan di Pabrik", "view only; can set Needed at Factory"); },
  },
  beacukai: {
    get label() { return tt("Bea Cukai", "Customs"); },
    ubah: false,
    halaman: ["kb"],
    get ket() { return tt("petugas Bea Cukai: hanya melihat IT Inventory dan dokumen Kawasan Berikat", "customs officer: can only view IT Inventory and bonded zone documents"); },
  },
  /* BELUM DIAKTIFKAN: setiap akun baru (pemicu handle_new_user,
     migration-keamanan.sql) -- pendaftaran Supabase terbuka untuk umum,
     jadi akun hasil daftar sendiri tidak boleh langsung membaca apa pun.
     Database tidak memberinya satu baris data; aplikasi mengeluarkannya
     dengan pesan di layar login (akunNonaktif). EXIM membukanya dengan
     memilih peran di halaman Akun -- atau menonaktifkan akun yang sudah
     tidak dipakai tanpa menghapusnya. */
  nonaktif: {
    get label() { return tt("Nonaktif", "Inactive"); },
    ubah: false,
    halaman: ["schedule"],
    get ket() { return tt("belum aktif, jadi belum bisa membuka data", "not active yet, so no data can be opened"); },
  },
};

function peranSaya() {
  return (authState.profile && authState.profile.role) || "";
}
/* Aturan sebuah peran; tanpa argumen = peran akun yang sedang masuk. */
function aturanPeran(peran) {
  const kunci = peran == null ? peranSaya() : peran;
  return (Object.prototype.hasOwnProperty.call(PERAN, kunci) && PERAN[kunci]) || PERAN.viewer;
}
/* canEdit() berarti "EXIM" -- satu-satunya peran yang mengubah data, di
   halaman mana pun. */
function canEdit() {
  return aturanPeran().ubah;
}
/* Satu-satunya hal yang boleh DIUBAH selain oleh EXIM: status bayar
   Pengajuan Dana (Paid / Unpaid) -- untuk Finance. Di database dijaga
   fungsi set_fund_paid (migration-finance-tanda-bayar.sql), bukan izin
   UPDATE ke tabelnya: isian pengajuan lainnya tetap tertutup. */
function bolehTandaiBayar() {
  const a = aturanPeran();
  return !!(a.ubah || a.tandaiBayar);
}
/* Selain EXIM, VIEWER boleh mengatur Tanggal Dibutuhkan di Pabrik jadwal
   Import (panel Detail) -- mereka yang tahu timeline produksi. Di database
   dijaga fungsi set_needed_date (migration-tanggal-pabrik-viewer.sql),
   bukan izin UPDATE ke tabel shipments: isian jadwal lainnya tetap
   tertutup. */
function bolehAturTanggalPabrik() {
  const a = aturanPeran();
  return !!(a.ubah || a.aturTanggalPabrik);
}
/* PO (tab Nomor Dokumen) boleh diajukan & diubah: EXIM, Purchasing,
   Engineering. PR: mereka DAN PPIC (bolehPr). hanyaPoPr = peran yang di
   Nomor Dokumen HANYA membuka tab PR & PO (Purchasing, Engineering,
   PPIC) -- tab lain disembunyikan. */
function bolehPoPr() {
  const a = aturanPeran();
  return !!(a.ubah || a.poPr);
}
function bolehPr() {
  const a = aturanPeran();
  return !!(a.ubah || a.poPr || a.pr);
}
/* SURAT JALAN (23 Des 2026): dibuat & diubah semua peran kecuali Viewer --
   tiap peran di deret nomornya sendiri (DOCNUM_SUBTYPES.do). */
function bolehSj() {
  const a = aturanPeran();
  return !!(a.ubah || a.sj);
}
function hanyaPoPr() {
  const a = aturanPeran();
  return !!((a.poPr || a.pr) && !a.ubah);
}
/* Tab Nomor Dokumen yang boleh DIBUKA peran ini (`docnum` di PERAN;
   tanpa daftar = semua tab). Membuka, bukan mengajukan. */
function bolehBukaTabDocNum(tab) {
  const daftar = aturanPeran().docnum;
  return !Array.isArray(daftar) || daftar.indexOf(tab) >= 0;
}
/* Terbuka untuk SEMUA peran, juga peran baru nanti -- tidak perlu ditulis di
   daftar `halaman` tiap peran (User Manual, 26 Des 2026). */
const HALAMAN_SEMUA_PERAN = ["panduan"];
/* Boleh MEMBUKA sebuah halaman? (membuka, bukan mengubah) */
function bolehBuka(halaman) {
  if (HALAMAN_SEMUA_PERAN.includes(halaman)) return true;
  if (halaman === "kb" && kbSetelan.aktif && peranSaya() !== "nonaktif") return true;
  const daftar = aturanPeran().halaman;
  // Sub-halaman ikut izin induknya (HALAMAN_INDUK, form-router.js): Name Plate = Nomor Dokumen
  const kunci = (typeof HALAMAN_INDUK !== "undefined" && HALAMAN_INDUK[halaman]) || halaman;
  return !daftar || daftar.indexOf(kunci) >= 0;
}

// Halaman utama peran ini: alamat kosong & alamat yang tertutup berakhir di sini
const rumahPeran = () => (bolehBuka("schedule") ? "#/" : "#/kb");

function currentRoleLabel() {
  if (!authState.profile) return "—";
  return aturanPeran().label;
}
/* Peran yang punya warna lencana & kelas penanda sendiri: semua selain
   exim (is-exim / is-editor) dan viewer (tanpa penanda). */
const PERAN_BERPENANDA = Object.keys(PERAN).filter((p) => p !== "exim" && p !== "viewer");

/* Ambil profil (berisi peran) milik akun yang sedang login */
async function loadProfile(userId) {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, email, full_name, username, role")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    console.error("Gagal membaca profil:", error);
    return null;
  }
  /* Belum punya baris profil: nonaktif -- database pun tidak memberinya
     data (kebijakan baca menuntut peran aktif, migration-keamanan.sql). */
  return data || { id: userId, email: "", full_name: "", username: "", role: "nonaktif" };
}

/* Akun yang belum (atau tidak lagi) diaktifkan EXIM. */
function akunNonaktif(profil) {
  return !!profil && profil.role === "nonaktif";
}
function pesanAkunNonaktif() {
  return tt("Akun ini belum aktif. Minta admin EXIM memilih perannya di halaman Akun.",
    "This account is not active yet. Ask an EXIM admin to choose its role on the Accounts page.");
}
/* Pesan untuk layar login sesudah halaman dimuat ulang (keluar paksa). */
const PESAN_LOGIN_KEY = "exim.pesan-login";
function titipPesanLogin(pesan) {
  try {
    sessionStorage.setItem(PESAN_LOGIN_KEY, pesan);
  } catch (e) {
    /* Penyimpanan sesi tidak tersedia: keluar tetap jalan, tanpa pesan. */
  }
}
function ambilPesanLogin() {
  try {
    const pesan = sessionStorage.getItem(PESAN_LOGIN_KEY);
    sessionStorage.removeItem(PESAN_LOGIN_KEY);
    return pesan || "";
  } catch (e) {
    return "";
  }
}

/* Supabase Auth hanya mengenal email. Username ditukar jadi email lebih
   dulu lewat RPC email_for_login (lihat auth-roles-migration.sql).
   Kalau yang diketik sudah berbentuk email, dipakai apa adanya — jadi
   akun lama tetap bisa masuk seperti biasa. */
async function resolveLoginEmail(masukan) {
  const isian = (masukan || "").trim();
  if (!isian) return null;
  if (isian.includes("@")) return isian;

  const { data, error } = await supabaseClient.rpc("email_for_login", {
    p_username: isian,
  });
  if (!error && data) return data;
  if (error) console.error("Gagal menukar username:", error);

  /* Cadangan: akun yang dibuat lewat halaman Akun memakai alamat bentukan
     "<username>@<domain internal>". Kalau RPC tidak menemukan apa pun —
     misalnya baris profilnya belum sempat dibuat — alamat itu masih bisa
     disusun sendiri dan login tetap jalan. */
  return emailFromUsername(isian);
}

/* ALAMAT EMAIL USERNAME YANG DIINGAT. Menukar username -> email (RPC
   email_for_login) = satu perjalanan ke server SEBELUM sandi bisa
   diperiksa. Untuk username yang diingat perangkat ini ("Ingat saya"),
   alamat hasil login terakhirnya disimpan dan dipakai langsung. Alamat
   itu bisa usang (email akun diganti admin): kalau masuk ditolak,
   server ditanya sekali lagi dan masuk diulang bila alamatnya berbeda. */
const REMEMBER_EMAIL_KEY = "exim.remember.email";
function emailDiingat(isian) {
  try {
    const o = JSON.parse(localStorage.getItem(REMEMBER_EMAIL_KEY) || "null");
    return o && o.user === isian.toLowerCase() && o.email ? o.email : null;
  } catch (e) {
    return null;
  }
}
function ingatEmailLogin(isian, email) {
  try {
    if (bacaRemember() && !isian.includes("@")) localStorage.setItem(REMEMBER_EMAIL_KEY, JSON.stringify({ user: isian.toLowerCase(), email }));
    else localStorage.removeItem(REMEMBER_EMAIL_KEY);
  } catch (e) {
    /* penyimpanan ditolak: login berikutnya bertanya ke server, seperti biasa */
  }
}

async function signIn(masukan, password) {
  const isian = (masukan || "").trim();
  const diingat = isian && !isian.includes("@") ? emailDiingat(isian) : null;
  let email = diingat || (await resolveLoginEmail(isian));
  if (!email) {
    return { ok: false, message: t("s.username.atau.email.itu.tidak.terdaftar") };
  }
  const masukDengan = (alamat) => supabaseClient.auth.signInWithPassword({ email: alamat, password: password || "" });
  let { data, error } = await masukDengan(email);
  if (error && diingat) {
    const terbaru = await resolveLoginEmail(isian);
    if (terbaru && terbaru !== diingat) {
      email = terbaru;
      ({ data, error } = await masukDengan(email));
    }
  }
  if (error) return { ok: false, message: pesanLogin(error) };
  ingatEmailLogin(isian, email);
  authState.user = data.user;
  /* Jadwal diminta BERSAMAAN dengan profil, bukan sesudahnya (api.js,
     sama seperti initApp): satu perjalanan ke server lebih sedikit
     sebelum papan terisi. Akun nonaktif: hasilnya dibuang -- RLS pun
     tidak memberinya satu baris. */
  mulaiAmbilShipments();
  authState.profile = await loadProfile(data.user.id);
  if (akunNonaktif(authState.profile)) {
    buangAmbilAwalShipments();
    await supabaseClient.auth.signOut();
    authState.user = null;
    authState.profile = null;
    return { ok: false, message: pesanAkunNonaktif() };
  }
  return { ok: true };
}

/* KELUAR = cabut sesi di server, lalu MUAT ULANG halaman: data sesi
   sebelumnya (jadwal, riwayat nomor, akun, draf) dibuang dari memori
   seluruhnya, bukan dibersihkan satu per satu.

   Layar masuk hanya tampil SEKALI, sesudah dimuat ulang (login-awal.js,
   seketika). Dulu ditampilkan juga sebelum server menjawab: begitu
   jawabannya datang halaman dimuat ulang, jadi layarnya berkedip, animasi
   petanya mulai dari awal, dan yang sudah diketik hilang. Server lambat
   tidak ditunggu: permintaannya keepalive (ambilLewatAwal, config.js),
   tetap terkirim walau halamannya berganti. Sesi di peramban ini dibuang
   sendiri -- supabase-js baru menghapusnya sesudah server menjawab. */
const TUNGGU_KELUAR_MS = 300;
async function signOut() {
  if (typeof hentikanTimerSesi === "function") hentikanTimerSesi();
  authState.siap = false; // penangan SIGNED_OUT tidak menggambar layar masuk
  await Promise.race([
    supabaseClient.auth.signOut().catch((e) => console.error(e)),
    new Promise((selesai) => setTimeout(selesai, TUNGGU_KELUAR_MS)),
  ]);
  try {
    Object.keys(localStorage)
      .filter((k) => /^sb-.+-auth-token$/.test(k))
      .forEach((k) => localStorage.removeItem(k));
    // Isian tab Hitung Biaya (nilai barang & tarif): tidak terbaca pengguna berikutnya di tab ini
    sessionStorage.removeItem("exim.hitung-biaya");
  } catch (e) {
    /* penyimpanan ditolak: tidak ada yang tersimpan untuk dibuang */
  }
  // Halaman dimuat ulang sesudah keluar: form yang terbuka tidak ditanyakan lagi, jejak halamannya dibuang
  if (typeof lepasPenjagaForm === "function") lepasPenjagaForm();
  jejakLupakan();
  location.hash = "#/";
  location.reload();
}

/* Pesan bawaan Supabase berbahasa Inggris & teknis */
function pesanLogin(error) {
  /* Bukan `t`: nama itu milik penerjemah t(). Variabel lokal bernama t
     membuat setiap t("...") di bawahnya memanggil teks, dan pesan galat
     login justru melempar galat baru. */
  const asli = (error && error.message ? error.message : "").toLowerCase();
  if (asli.includes("invalid login")) return t("s.username.email.atau.kata.sandi.salah");
  if (asli.includes("email not confirmed"))
    return t("s.akun.belum.aktif.minta.admin.menjalankan.ulang");
  if (asli.includes("rate limit") || asli.includes("too many"))
    return tt("Terlalu banyak percobaan. Coba lagi beberapa menit.", "Too many attempts. Try again in a few minutes.");
  // Chrome / Firefox / Safari menyebut koneksi yang putus dengan kalimat berbeda
  if (/failed to fetch|network|load failed/.test(asli))
    return t("s.tidak.bisa.menghubungi.server.periksa.koneksi");
  return error && error.message ? error.message : tt("Login gagal.", "Sign-in failed.");
}

/* ------------------------------------------------------------------
   PENERAPAN HAK AKSES DI TAMPILAN

   Dikerjakan lewat satu kelas di <body>, bukan menyunting tiap tombol.
   Daftar & kartu digambar ulang terus-menerus; kalau tombolnya
   dimatikan satu per satu, setiap render baru akan mengembalikannya.
------------------------------------------------------------------ */
function applyPermissions() {
  const boleh = canEdit();
  const peran = peranSaya();
  document.body.classList.toggle("is-viewer", !boleh);
  document.body.classList.toggle("is-editor", boleh);
  /* Peran hanya-baca selain viewer membawa penandanya sendiri
     (is-marketing, is-finance) di samping is-viewer. */
  PERAN_BERPENANDA.forEach((p) => document.body.classList.toggle("is-" + p, peran === p));
  /* Purchasing & Engineering: hanya tab PO & PR di Nomor Dokumen -- dan
     form + tombol Ajukan-nya tetap terbuka walau .is-viewer (auth.css). */
  document.body.classList.toggle("hanya-popr", hanyaPoPr());
  // Form Surat Jalan tetap terbuka walau .is-viewer (auth.css)
  document.body.classList.toggle("boleh-sj", !boleh && bolehSj());
  /* Menu jenis di Nomor Dokumen (modul tunda): hanya yang terbuka bagi peran
     ini (`docnum` di PERAN; dnTabBoleh, docnum-view.js) */
  if (typeof dnMenu !== "undefined") dnMenu.gambar();
  /* Halaman yang TERTUTUP untuk peran ini: body.tutup-<halaman>
     menyembunyikan tautannya (auth.css). Dari tabel PERAN, jadi peran
     baru tidak butuh aturan CSS baru. */
  Object.keys(PAGE_VIEWS).forEach((h) => document.body.classList.toggle("tutup-" + h, !bolehBuka(h)));

  const chip = $("#userChip");
  if (chip && authState.profile) {
    /* Email sengaja TIDAK ditampilkan di sini: bilah atas terlihat oleh
       siapa pun yang lewat di depan layar. Cukup nama & peran. */
    $("#userChipName").textContent =
      authState.profile.full_name ||
      authState.profile.username ||
      tt("Pengguna", "User");
    const avatar = $("#userChipAvatar");
    if (avatar) {
      avatar.textContent = (authState.profile.full_name || authState.profile.username || "?").trim().charAt(0).toUpperCase() || "?";
      /* Avatar berwarna peran -- sama dengan avatar & pil peran di
         halaman Akun (css/auth.css, "WARNA PERAN"). */
      avatar.className = "user-chip-avatar is-" + peran;
    }
    const badge = $("#userChipRole");
    badge.textContent = currentRoleLabel();
    badge.classList.toggle("is-exim", boleh);
    PERAN_BERPENANDA.forEach((p) => badge.classList.toggle("is-" + p, peran === p));
  }

  /* Isian yang sudah tergambar dimatikan juga — CSS bisa menyembunyikan
     tombol, tapi tidak bisa membuat <input> berhenti menerima ketikan */
  if (!boleh) lockInputs();
}

function lockInputs() {
  /* Yang dikunci di Nomor Dokumen hanya isian FORM-nya (panel per jenis
     dokumen & Atur Nomor Urut) -- bukan seluruh halaman. Marketing boleh
     membuka halaman itu untuk membaca, dan kotak cari riwayat serta
     penyaring tab Summary justru alat membacanya; dulu seluruh
     #viewDocNum dikunci, dan kotak cari ikut mati. */
  /* Panel PO & PR tetap terbuka bagi yang boleh mengisinya: PO -- Purchasing,
     Engineering (bolehPoPr); PR -- mereka & PPIC (bolehPr). */
  const terbuka = [bolehPoPr() && "po", bolehPr() && "pr", bolehSj() && "do"].filter(Boolean);
  const panel = "[data-docnum-panel]" + terbuka.map((k) => `:not([data-docnum-panel="${k}"])`).join("");
  document
    .querySelectorAll(
      "#cardContainer input, #cardContainer select, #cardContainer textarea," +
        ` #viewDocNum ${panel} input, #viewDocNum ${panel} select,` +
        ` #viewDocNum ${panel} textarea, #dnPengaturan input`,
    )
    .forEach((el) => {
      if (el.dataset.viewerLocked) return;
      el.dataset.viewerLocked = "1";
      el.disabled = true;
    });
}

/* Penjaga untuk aksi yang mengubah data. Dipanggil di awal tiap
   penangan; UI-nya memang sudah disembunyikan, ini lapis kedua */
function requireEdit(pesan) {
  if (canEdit()) return true;
  showToast(
    pesan || t("s.hanya.peran.exim.yang.boleh.mengubah.data"),
    "danger",
  );
  return false;
}

/* ------------------------------------------------------------------
   LAYAR LOGIN
------------------------------------------------------------------ */

/* Sesudah memudar, layar sambutan DISEMBUNYIKAN, bukan dibuang:
   membuang anak langsung <body> membuat peramban menghitung ulang gaya
   seluruh halaman (±1.200 elemen) tepat saat papan baru tergambar. */
function hideBootScreen() {
  const b = $("#bootScreen");
  if (!b || b.classList.contains("is-done")) return;
  b.classList.add("is-done");
  setTimeout(() => {
    b.style.display = "none";
  }, 350);
}

function showLoginView() {
  hideBootScreen();
  $("#viewLogin").classList.remove("d-none");
  tutupUserMenu();
  document.body.classList.add("is-locked");
  ["#viewList", "#viewForm", "#viewDocNum", "#viewOverview"].forEach((sel) => {
    const el = $(sel);
    if (el) el.classList.add("d-none");
  });
  delete document.documentElement.dataset.halaman;
  aturKerangka(false);
  const footer = $("#appFooter");
  if (footer) footer.classList.add("d-none");
  /* Kotak yang masih kosong: Username, atau Password kalau username
     diingat. Kursor yang sudah di layar masuk dibiarkan: layar ini bisa
     tampil lebih dulu (login-awal.js) dan penggunanya sedang mengetik. */
  setTimeout(() => {
    const layar = $("#viewLogin");
    if (!layar.contains(document.activeElement)) fokusIsianPertama(layar);
  }, 60);
}

/* Halaman yang dibuka (alamatnya) masih menunggu MODUL TUNDA (#/docnum,
   #/cek, ... dibuka langsung / dimuat ulang): router() baru menggambarnya
   sesudah modulnya siap (form-router.js). */
function halamanMenungguModul() {
  return typeof pemuatModulHalaman === "function" && typeof halamanDariHash === "function" && !!pemuatModulHalaman(halamanDariHash(location.hash || "#/"));
}

function hideLoginView() {
  /* Layar pembuka DIBIARKAN sampai halamannya tampil (showPage) bila
     halaman itu masih menunggu modul tunda. Dulu layar pembuka langsung
     hilang & footer langsung tampil: selama modul dimuat yang terlihat
     kerangka kosong dengan footer di tengah layar, lalu footer melompat
     ke bawah begitu halaman Nomor Dokumen muncul. Footer kini ikut
     ditampilkan showPage, bersama halamannya. */
  if (!halamanMenungguModul()) hideBootScreen();
  $("#viewLogin").classList.add("d-none");
  document.body.classList.remove("is-locked");
  aturKerangka(true);
}

function setLoginError(pesan) {
  const box = $("#loginError");
  box.textContent = pesan || "";
  box.classList.toggle("d-none", !pesan);
}

function setLoginBusy(sibuk) {
  const btn = $("#btnLogin");
  btn.disabled = sibuk;
  btn.innerHTML = sibuk
    ? `<span class="spinner-border spinner-border-sm"></span> ${t("c.masuk.2")}`
    : `<i class="bi bi-box-arrow-in-right"></i> ${t("c.masuk")}`;
}

async function handleLoginSubmit() {
  const user = $("#loginUsername").value;
  const sandi = $("#loginPassword").value;
  if (!user.trim() || !sandi) {
    setLoginError(t("s.username.email.dan.kata.sandi.harus.diisi"));
    return;
  }
  /* Layar masuk tampil sebelum initAuth() selesai (login-awal.js): masuk
     sekarang akan balapan dengan initApp() -- dua kali muat jadwal, dua
     kali sambungan realtime. Ditampung, dijalankan initAuth() begitu siap. */
  if (!authState.siap) {
    window.__masukTertunda = true;
    setLoginBusy(true);
    return;
  }
  setLoginError("");
  setLoginBusy(true);
  const ingat = !!($("#loginRemember") && $("#loginRemember").checked);
  simpanRemember(ingat, user.trim());

  /* try/finally: tanpa ini, sekali saja signIn() MELEMPAR error
     (jaringan putus, Supabase tak terjangkau) barisnya terlewat dan
     tombolnya berputar selamanya -- pengguna tidak punya cara mencoba
     lagi selain memuat ulang halaman. */
  let hasil;
  try {
    hasil = await signIn(user, sandi);
  } catch (err) {
    console.error(err);
    hasil = { ok: false, message: t("s.tidak.bisa.menghubungi.server.periksa.koneksi") };
  } finally {
    setLoginBusy(false);
  }
  if (!hasil.ok) {
    setLoginError(hasil.message);
    $("#loginPassword").select();
    return;
  }
  hideLoginView();
  applyPermissions();
  if (typeof resetIdleTimer === "function") resetIdleTimer();
  /* Dua kali, sama seperti initApp(): yang pertama menampilkan
     halamannya supaya layar tidak kosong selama data diambil, yang
     kedua membuka #/edit/<id> setelah jadwalnya ada. */
  router();
  await loadShipments();
  routerSesudahMuat();
  if (typeof realtimeMulai === "function") realtimeMulai();
  kbMuat(); // saklar Kawasan Berikat (core/kawasan-berikat.js)
  // Migrasi database yang belum dijalankan diketahui sebelum mengisi form (data/skema.js)
  if (typeof periksaSkemaDb === "function") periksaSkemaDb();
}

$("#btnLogin").addEventListener("click", handleLoginSubmit);
/* Enter di Username: ke kotak sandi kalau masih kosong -- bukan pesan
   "harus diisi" untuk kotak yang memang belum sempat diisi. Kalau
   sandinya sudah terisi (pengelola sandi peramban), langsung masuk. */
["#loginUsername", "#loginPassword"].forEach((sel) => {
  $(sel).addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    e.preventDefault();
    const sandi = $("#loginPassword");
    if (e.target.id === "loginUsername" && !sandi.value) fokuskan(sandi);
    else handleLoginSubmit();
  });
});
/* Memakai kotak konfirmasi aplikasi, bukan confirm() bawaan peramban —
   tampilannya berbeda di tiap peramban dan tidak mengikuti tema. */
/* Tombol mata pada isian sandi */
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-pwd-toggle]");
  if (!btn) return;
  const inp = $("#" + btn.dataset.pwdToggle);
  const buka = inp.type === "password";
  inp.type = buka ? "text" : "password";
  btn.querySelector("i").className = buka ? "bi bi-eye-slash" : "bi bi-eye";
  btn.title = buka ? tt("Sembunyikan kata sandi", "Hide password") : tt("Tampilkan kata sandi", "Show password");
  inp.focus();
});

/* ------------------------------------------------------------------
   MENU AKUN (di bawah nama pengguna, bilah atas)

   Menggantikan tombol keluar mengambang di sudut kanan-bawah. */
function tutupUserMenu() {
  const menu = $("#userMenu");
  const chip = $("#userChip");
  if (menu) menu.classList.add("d-none");
  if (chip) chip.classList.remove("is-open");
}

/* Isi menu diperbarui tiap kali dibuka, bukan sekali saat halaman
   dimuat: profilnya baru tersedia setelah sesi terbaca. */
function isiUserMenu() {
  if (!authState.profile) return;
  /* Email boleh tampil di sini karena menu ini baru terbuka kalau
     pemiliknya sendiri yang membukanya. Chip-nya sendiri sengaja cuma
     nama & peran: bilah atas terlihat siapa pun yang lewat di depan
     layar. */
  const nm = $("#userMenuName");
  const em = $("#userMenuEmail");
  if (nm) {
    nm.textContent =
      authState.profile.full_name || authState.profile.username || tt("Pengguna", "User");
  }
  if (em) {
    em.textContent =
      (authState.user && authState.user.email) ||
      authState.profile.username ||
      "";
  }
  if (typeof rtGambarStatus === "function") rtGambarStatus();
  if (typeof skemaGambarStatus === "function") skemaGambarStatus();
}

function bukaUserMenu() {
  const menu = $("#userMenu");
  const chip = $("#userChip");
  if (!menu || !chip) return;
  menu.classList.remove("d-none");
  chip.classList.add("is-open");
  isiUserMenu();
}

const userChipEl = $("#userChip");
if (userChipEl) {
  /* DIBUKA SAAT KURSOR MELINTAS, bukan hanya saat diklik.

     Klik TETAP dipertahankan, bukan diganti: perangkat sentuh tidak
     punya hover sama sekali, jadi menu yang hanya mengandalkan hover
     tidak akan pernah bisa dibuka di ponsel.

     Penutupannya diberi jeda pendek -- kursor yang bergerak dari chip
     ke menu sempat keluar dari keduanya di sela-sela, dan tanpa jeda
     menunya menutup tepat saat hendak diklik. Jembatan tak terlihat
     (.user-menu::before di auth.css) menutup celah itu secara visual;
     jeda ini menjaganya saat kursor bergerak cepat. */
  let tundaTutup = null;
  let dibuka = -1e9; // saat kursor membukanya
  /* Hanya TETIKUS: ketukan jari ikut memicu "kursor masuk" sesaat sebelum
     kliknya, jadi menunya terbuka lalu langsung tertutup lagi. */
  userChipEl.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(tundaTutup);
    if ($("#userMenu").classList.contains("d-none")) dibuka = performance.now();
    bukaUserMenu();
  });
  userChipEl.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(tundaTutup);
    /* Pergantian tema terang / gelap dari menu ini (core/tema.js): lapisan
       View Transitions sesaat menutupi halaman dan terbaca sebagai kursor
       yang keluar -- padahal kursornya masih di tombol tema. Menu tetap
       terbuka; ditutup lewat klik di luar / Esc / kursor yang benar-benar
       pergi sesudahnya. */
    if (document.documentElement.dataset.temaBerganti) return;
    tundaTutup = setTimeout(tutupUserMenu, 220);
  });

  userChipEl.addEventListener("click", (e) => {
    // Klik DI DALAM menunya sendiri tidak boleh ikut menutup/membuka lagi.
    if (e.target.closest("#userMenu")) return;
    clearTimeout(tundaTutup);
    const menu = $("#userMenu");
    if (!menu) return;
    // Klik yang menyusul kursornya: baru saja terbuka, jangan ditutup lagi
    const akanBuka = menu.classList.contains("d-none") || performance.now() - dibuka < 500;
    menu.classList.toggle("d-none", !akanBuka);
    userChipEl.classList.toggle("is-open", akanBuka);
    if (akanBuka) isiUserMenu();
  });
}

document.addEventListener("click", (e) => {
  if (!e.target.closest("#userChip")) tutupUserMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") tutupUserMenu();
});

const btnLogoutMenuEl = $("#btnLogoutMenu");
if (btnLogoutMenuEl) {
  btnLogoutMenuEl.addEventListener("click", () => {
    tutupUserMenu();
    showConfirm(t("s.sesi.anda.akan.ditutup.dan.halaman.kembali.ke."), () => signOut(), {
      title: t("s.keluar.dari.aplikasi"),
      confirmText: tt("Keluar", "Sign Out"),
      tone: "primary",
      icon: "bi-power",
    });
  });
}

/* ------------------------------------------------------------------
   INISIALISASI

   Mengembalikan true kalau sudah ada sesi yang sah.
------------------------------------------------------------------ */
/* ==================================================================
   "INGAT SAYA DI PERANGKAT INI"

   Supabase menyimpan sesi di localStorage, jadi bawaannya pengguna
   SELALU tetap masuk sampai menekan Keluar — termasuk di komputer
   bersama. Kotak centang ini yang menentukan apakah itu yang
   diinginkan.

   Dicentang   : nama pengguna diingat, sesi bertahan seperti biasa.
   Tidak       : nama pengguna dilupakan, dan sesi berakhir begitu
                 peramban ditutup.

   Akhir-sesi dideteksi lewat sessionStorage: penandanya hilang saat
   peramban ditutup tapi bertahan saat tab dimuat ulang. Jadi menyegarkan
   halaman tidak akan melempar pengguna keluar — hanya menutup
   peramban yang melakukannya.
================================================================== */
const REMEMBER_KEY = "exim.remember";
const REMEMBER_USER_KEY = "exim.remember.user";
const SESSION_ALIVE_KEY = "exim.session-alive";

function bacaRemember() {
  try {
    return localStorage.getItem(REMEMBER_KEY) !== "0";
  } catch (e) {
    return true;
  }
}

function simpanRemember(ingat, username) {
  try {
    localStorage.setItem(REMEMBER_KEY, ingat ? "1" : "0");
    if (ingat && username) localStorage.setItem(REMEMBER_USER_KEY, username);
    else localStorage.removeItem(REMEMBER_USER_KEY);
    // Alamat email username yang tidak diingat lagi ikut dilupakan
    if (!ingat) localStorage.removeItem(REMEMBER_EMAIL_KEY);
  } catch (e) {
    /* Mode privat memblokir penyimpanan. Login tetap jalan — yang
       hilang cuma kenyamanannya, dan itu bukan alasan untuk gagal. */
  }
}

/* true kalau peramban baru saja dibuka (bukan sekadar tab dimuat ulang). */
function perambanBaruDibuka() {
  try {
    const ada = sessionStorage.getItem(SESSION_ALIVE_KEY);
    sessionStorage.setItem(SESSION_ALIVE_KEY, "1");
    return !ada;
  } catch (e) {
    return false;
  }
}

function siapkanFormRemember() {
  /* Sudah disiapkan login-awal.js -- dan isiannya mungkin sudah diketik
     atau dicentang ulang penggunanya: jangan ditimpa. */
  if (document.getElementById("viewLogin").dataset.tampilAwal) return;
  const cb = document.getElementById("loginRemember");
  const inp = document.getElementById("loginUsername");
  if (cb) cb.checked = bacaRemember();
  if (inp && bacaRemember()) {
    try {
      inp.value = localStorage.getItem(REMEMBER_USER_KEY) || "";
    } catch (e) {}
  }
  // Fokus ke kolom yang memang masih perlu diisi
  const sandi = document.getElementById("loginPassword");
  if (inp && sandi && inp.value) sandi.focus();
}

async function initAuth() {
  /* Sesi yang tidak diminta bertahan dihapus SEBELUM dibaca — kalau
     tidak, halaman sempat terbuka dulu baru menendang penggunanya. */
  if (!bacaRemember() && perambanBaruDibuka()) {
    try {
      await supabaseClient.auth.signOut();
    } catch (e) {}
  }

  const { data } = await supabaseClient.auth.getSession();
  const sesi = data && data.session;

  if (!sesi) {
    authState.siap = true;
    siapkanFormRemember();
    showLoginView();
    setLoginError(ambilPesanLogin());
    // Masuk yang ditekan sebelum aplikasi siap (login-awal.js / handleLoginSubmit)
    if (window.__masukTertunda) {
      window.__masukTertunda = false;
      setLoginBusy(false);
      handleLoginSubmit();
    }
    return false;
  }

  authState.user = sesi.user;
  // Jadwal mulai diambil sekarang, sambil menunggu profil (lihat api.js)
  if (typeof mulaiAmbilShipments === "function") mulaiAmbilShipments();
  authState.profile = await loadProfile(sesi.user.id);
  if (akunNonaktif(authState.profile)) {
    try {
      await supabaseClient.auth.signOut();
    } catch (e) {}
    authState.user = null;
    authState.profile = null;
    authState.siap = true;
    siapkanFormRemember();
    showLoginView();
    setLoginError(pesanAkunNonaktif());
    return false;
  }
  authState.siap = true;
  hideLoginView();
  applyPermissions();
  if (typeof resetIdleTimer === "function") resetIdleTimer();
  return true;
}

/* PROFIL SENDIRI DIUBAH (pembaruan realtime, js/data/realtime.js): nama
   & peran yang diubah EXIM dari halaman Akun langsung terbaca di bilah
   atas. Peran yang berubah memakai aturan barunya seketika untuk tautan &
   tombol (applyPermissions), halaman yang kini tertutup dikembalikan ke
   Jadwal; muat ulang sekali supaya semua isian ikut peran barunya. */
if (typeof realtimeDaftar === "function") {
  realtimeDaftar("profiles", async (k) => {
    const saya = authState.user && authState.user.id;
    if (!saya || k.jenis === "DELETE" || (k.jenis !== "SAMBUNG" && String(k.id) !== String(saya))) return;
    const lama = authState.profile;
    /* Dibaca langsung, bukan lewat loadProfile: baris yang (sesaat) tidak
       terbaca TIDAK menurunkan akun jadi viewer di tengah sesi -- itu
       aturan saat masuk, bukan saat menyegarkan. */
    const { data: baru, error } = await supabaseClient
      .from("profiles")
      .select("id, email, full_name, username, role")
      .eq("id", saya)
      .maybeSingle();
    if (error || !baru || typeof baru.role !== "string" || !authState.user || authState.user.id !== saya) return;
    if (akunNonaktif(baru)) {
      titipPesanLogin(pesanAkunNonaktif());
      signOut();
      return;
    }
    authState.profile = baru;
    applyPermissions();
    if (lama && lama.role !== baru.role) {
      showToast(
        tt(`Peran akun Anda sekarang ${currentRoleLabel()}. Muat ulang halaman ini supaya perubahannya berlaku.`,
          `Your account role is now ${currentRoleLabel()}. Reload this page to apply the change.`),
        "warning",
      );
      if (!bolehBuka(halamanDariHash(location.hash || "#/"))) router();
      /* Kartu membawa hak ubahnya di markup (tanggal readonly, status
         disabled, stepper & mekanika prediksi hanya bagi yang boleh
         mengubah) -- digambar ulang supaya langsung ikut peran barunya. */
      if (typeof render === "function") render();
    }
  });
}

/* Sesi bisa berakhir sendiri (token kedaluwarsa, atau ditutup dari tab
   lain). Kalau itu terjadi, halaman dikembalikan ke layar login */
supabaseClient.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT" && authState.siap) {
    authState.user = null;
    authState.profile = null;
    // Kanal realtime milik sesi yang sudah berakhir ditutup (data/realtime.js)
    if (typeof realtimeBerhenti === "function") realtimeBerhenti();
    showLoginView();
  }
});
