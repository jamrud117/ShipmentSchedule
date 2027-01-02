"use strict";

/* HALAMAN KELOLA AKUN — hanya untuk peran exim */

let accountRows = [];

/* opsi.diam: disegarkan di latar (halaman dibuka lagi; akun diubah pengguna
   lain, realtime): daftar yang ada tetap tampil sampai yang baru tiba. */
let akunRtTunda = null;
if (typeof realtimeDaftar === "function") {
  realtimeDaftar("profiles", () => {
    if (document.documentElement.dataset.halaman !== "accounts") return;
    clearTimeout(akunRtTunda);
    akunRtTunda = setTimeout(() => {
      const box = $("#accountList");
      const muat = () => loadAccounts({ diam: true });
      if (typeof realtimeGambarUlang === "function") realtimeGambarUlang(box, muat);
      else muat();
    }, RT_JEDA.umum);
  });
}

async function loadAccounts(opsi) {
  const diam = !!(opsi && opsi.diam);
  const box = $("#accountList");
  if (!diam) box.innerHTML = `<div class="panel-empty"><i class="bi bi-hourglass"></i> ${tt("Memuat daftar akun…", "Loading accounts…")}</div>`;

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, email, full_name, username, role, created_at")
    .order("role", { ascending: true })
    .order("email", { ascending: true });

  if (error) {
    console.error(error);
    if (diam) return; // daftar yang ada tetap tampil
    box.innerHTML = `
      <div class="panel-empty">
        <i class="bi bi-exclamation-triangle"></i>
        ${tt("Daftar akun gagal dimuat. Pastikan <code>auth-roles-migration.sql</code> sudah dijalankan di Supabase.",
            "The accounts could not be loaded. Make sure <code>auth-roles-migration.sql</code> has been run in Supabase.")}
      </div>`;
    return;
  }
  accountRows = data || [];
  renderAccounts();
}

/* URUTAN DAFTAR AKUN: dikelompokkan per peran -- hak paling luas di
   atas (urutan yang sama dengan keterangan "Hak Tiap Peran": Exim,
   Engineering, Purchasing, PPIC, Marketing, Finance, Viewer, Nonaktif) --
   lalu abjad nama di dalam tiap peran. Nama kosong memakai username /
   email. Database cukup mengirim apa adanya; urutan email dari
   .order() tidak lagi dipakai karena orang mencari NAMA, bukan email. */
function urutkanAkun(rows) {
  const urutan = urutanPilihanPeran().slice().reverse();
  const peringkat = (r) => {
    const i = urutan.indexOf(peranAkun(r));
    return i < 0 ? urutan.length : i;
  };
  const nama = (r) => String(r.full_name || r.username || r.email || "").trim();
  const banding = pembandingTeks("id", { sensitivity: "base", numeric: true });
  return rows.slice().sort((a, b) => peringkat(a) - peringkat(b) || banding(nama(a), nama(b)));
}

function renderAccounts() {
  const box = $("#accountList");
  const q = ($("#accountSearch").value || "").trim().toLowerCase();
  const rows = urutkanAkun(
    accountRows.filter(
      (r) =>
        !q ||
        (r.email || "").toLowerCase().includes(q) ||
        (r.username || "").toLowerCase().includes(q) ||
        (r.full_name || "").toLowerCase().includes(q),
    ),
  );

  $("#accountCount").textContent = accountRows.length;
  /* Akun nonaktif disebut hanya bila ada: akun yang baru dibuat atau
     didaftarkan sendiri dari luar -- yang terakhir patut dicurigai. */
  const nonaktif = accountRows.filter((r) => peranAkun(r) === "nonaktif").length;
  $("#accountNonaktifWrap").hidden = !nonaktif;
  $("#accountCountNonaktif").textContent = nonaktif;
  $("#acctPeranCk").innerHTML = caraKerjaPeran();

  if (!rows.length) {
    box.innerHTML = `<div class="panel-empty"><i class="bi bi-person-x"></i> ${t("c.tidak.ada.akun.yang.cocok")}</div>`;
    return;
  }

  const sendiri = authState.user ? authState.user.id : "";
  box.innerHTML = rows
    .map((r) => {
      const isSelf = r.id === sendiri;
      const peran = peranAkun(r);
      return `
      <div class="acct-row" data-acct="${r.id}">
        <div class="acct-avatar is-${peran}">${escapeHtml(
          (r.full_name || r.email || "?").trim().charAt(0).toUpperCase(),
        )}</div>
        <div class="acct-main">
          <span class="acct-name">${escapeHtml(r.full_name || "—")}${
            isSelf ? ` <span class="acct-self">${tt("Anda", "You")}</span>` : ""
          }</span>
          <!-- Email SELALU ditampilkan. Menyembunyikannya saat
               berdomain internal membuat akun baru terlihat "tidak
               punya email" sementara akun lama (yang domainnya belum
               ikut berubah) menampilkannya -- dua baris yang bentuknya
               berbeda tanpa alasan yang bisa dilihat pengguna.
               data-tanpa-judul: <wbr> memecah surelnya jadi dua potong,
               potongan depannya terbaca kata biasa ("Yogi@...") -->
          <span class="acct-email" data-tanpa-judul>@${escapeHtml(r.username || "—")}${
            r.email ? " · " + escapeHtml(r.email).replace("@", "<wbr>@") : ""
          }</span>
        </div>
        <span class="acct-since">${r.created_at ? fmtDate(r.created_at.slice(0, 10)) : ""}</span>
        <select class="acct-role control-select" data-role-for="${r.id}" aria-label="${escapeAttr(tt(`Peran ${r.username || r.email || ""}`, `Role of ${r.username || r.email || ""}`))}" ${
          isSelf ? "disabled" : ""
        } title="${
          isSelf
            ? t("s.peran.sendiri.tidak.bisa.diubah.dari.sini")
            : t("a.ubah.peran.akun.ini")
        }">
          ${urutanPilihanPeran()
            .map(
              (p) =>
                `<option value="${p}" ${p === peran ? "selected" : ""} title="${escapeAttr(PERAN[p].ket)}">${escapeHtml(PERAN[p].label)}</option>`,
            )
            .join("")}
        </select>
        <button type="button" class="icon-btn" data-edit-acct="${r.id}" title="${escapeAttr(t("a.ubah.nama.username"))}" aria-label="${escapeAttr(t("a.ubah.nama.username"))}">
          <i class="bi bi-pencil"></i>
        </button>
        <button type="button" class="icon-btn" data-pwd-acct="${r.id}" title="${escapeAttr(t("a.setel.ulang.kata.sandi"))}" aria-label="${escapeAttr(t("a.setel.ulang.kata.sandi"))}">
          <i class="bi bi-key"></i>
        </button>
        <button type="button" class="icon-btn danger acct-del" data-del-acct="${r.id}"
          ${isSelf ? "disabled" : ""}
          title="${isSelf ? t("s.akun.sendiri.tidak.bisa.dihapus") : t("a.hapus.akun.ini")}" aria-label="${isSelf ? t("s.akun.sendiri.tidak.bisa.dihapus") : t("a.hapus.akun.ini")}">
          <i class="bi bi-trash3"></i>
        </button>
      </div>`;
    })
    .join("");
}

/* HAK TIAP PERAN di tanda tanya judul Daftar Akun, dari tabel PERAN yang
   sama dengan router & navbar. Pemilih peran cukup menyebut namanya. Urut
   dari hak paling luas. */
const caraKerjaPeran = () =>
  caraKerjaHtml([
    ckJudul(tt("Hak Tiap Peran", "What Each Role Can Do")),
    ckDaftar(urutanPilihanPeran().reverse().map((p) => `<b>${escapeHtml(PERAN[p].label)}</b>: ${escapeHtml(PERAN[p].ket)}.`)),
  ]);

/* Peran sebuah akun menurut tabel PERAN (session.js); yang tidak
   dikenal -- peran lama atau kolom kosong -- adalah viewer. */
function peranAkun(r) {
  return Object.prototype.hasOwnProperty.call(PERAN, r.role) ? r.role : "viewer";
}
/* Urutan di pemilih peran: dari hak paling sempit ke paling luas. Peran
   yang ditambahkan ke PERAN tapi belum disebut di sini tetap tampil,
   sebelum EXIM.

   Fungsi, bukan nilai tetap: session.js (pemilik PERAN) dimuat SETELAH
   berkas ini. */
function urutanPilihanPeran() {
  // Hak paling sempit dulu; PPIC (lihat saja + buat PR) di bawah Purchasing / Engineering (PR & PO)
  const dikenal = ["nonaktif", "beacukai", "viewer", "finance", "marketing", "ppic", "exim"];
  return ["nonaktif", "beacukai", "viewer", "finance", "marketing", "ppic"]
    .filter((p) => Object.prototype.hasOwnProperty.call(PERAN, p))
    .concat(Object.keys(PERAN).filter((p) => dikenal.indexOf(p) < 0))
    .concat(["exim"]);
}

/* Peran sendiri sengaja tidak bisa diubah dari halaman ini. Kalau satu-
   satunya exim menurunkan dirinya jadi viewer, tidak ada lagi yang bisa
   menaikkan siapa pun dan pemulihannya harus lewat SQL Editor. */

async function changeAccountRole(id, peranBaru) {
  if (!requireEdit()) return;
  if (authState.user && id === authState.user.id) {
    showToast(t("m.peran.sendiri.tidak.bisa.diubah.dari.halaman.i"), "danger", { judul: tt("Tidak diizinkan", "Not allowed") });
    renderAccounts();
    return;
  }

  const { error } = await supabaseClient
    .from("profiles")
    .update({ role: peranBaru })
    .eq("id", id);

  if (error) {
    console.error(error);
    // Peran Bea Cukai baru ada di database sesudah migrasinya dijalankan
    showToast(
      peranBaru === "beacukai" && /22P02|23514/.test(error.code || "")
        ? tt("Peran Bea Cukai belum ada di database. Jalankan migration-kawasan-berikat.sql di Supabase.", "The Customs role is not in the database yet. Run migration-kawasan-berikat.sql in Supabase.")
        : t("m.gagal.mengubah.peran.perubahan.dibatalkan"),
      "danger",
    );
    renderAccounts();
    return;
  }

  const baris = accountRows.find((r) => r.id === id);
  if (baris) baris.role = peranBaru;
  renderAccounts();
  showToast(
    tt(
      `Peran ${baris ? baris.email : "akun"} diubah menjadi ${aturanPeran(peranBaru).label}.`,
      `Role of ${baris ? baris.email : "the account"} changed to ${aturanPeran(peranBaru).label}.`,
    ),
    "dark",
  );
}

/* ------------------------------------------------------------------
   UBAH NAMA & USERNAME

   Akun yang dibuat lewat Dashboard Supabase tidak punya kolom nama
   lengkap maupun username — keduanya terisi seadanya dari bagian depan
   email. Di sini keduanya bisa dirapikan tanpa membuka SQL Editor.
------------------------------------------------------------------ */
async function editAccount(id) {
  if (!requireEdit()) return;
  const r = accountRows.find((x) => x.id === id);
  if (!r) return;

  showPrompt({
    title: t("a.ubah.data.akun"),
    icon: "bi-person-gear",
    okText: tt("Simpan", "Save"),
    fields: [
      { key: "nama", label: t("a.nama.lengkap"), value: r.full_name || "", placeholder: tt("Nama lengkap pengguna", "User's full name") },
      { key: "user", label: "Username", value: r.username || "", placeholder: tt("huruf kecil, tanpa spasi", "lowercase, no spaces") },
    ],
    onSubmit: (v) => {
      const u = (v.user || "").trim().toLowerCase();
      if (!(v.nama || "").trim()) return tt("Nama lengkap harus diisi.", "Full name is required.");
      if (!/^[a-z0-9._-]{3,}$/.test(u))
        return tt("Username minimal 3 karakter: huruf, angka, titik, atau garis.", "The username needs at least 3 characters: letters, digits, dots or dashes.");
      if (accountRows.some((x) => x.id !== id && (x.username || "").toLowerCase() === u))
        return t("s.username.itu.sudah.dipakai.akun.lain");

      simpanProfil(id, v.nama.trim(), u);
      return true;
    },
  });
}

async function simpanProfil(id, nama, username) {
  const { error } = await supabaseClient
    .from("profiles")
    .update({ full_name: nama, username })
    .eq("id", id);
  if (error) {
    console.error(error);
    showToast(t("m.gagal.menyimpan.perubahan"), "danger");
    return;
  }
  const r = accountRows.find((x) => x.id === id);
  if (r) {
    r.full_name = nama;
    r.username = username;
  }
  renderAccounts();
  showToast(t("m.nama.username.diperbarui"), "dark");
}

/* Setel kata sandi langsung oleh admin — tanpa email sama sekali. */
async function resetAccountPassword(id) {
  if (!requireEdit()) return;
  const r = accountRows.find((x) => x.id === id);
  if (!r) return;

  showPrompt({
    title: t("a.setel.kata.sandi"),
    ck: tt("Sampaikan kata sandi barunya langsung ke orangnya, karena tidak ada email yang dikirim.", "Tell the person the new password directly, because no email is sent."),
    rincian: [[tt("Akun", "Account"), r.username || r.email]],
    icon: "bi-key",
    okText: t("a.setel.sandi"),
    fields: [
      { key: "sandi", label: tt("Kata sandi baru", "New password"), type: "password", placeholder: tt("minimal 8 karakter", "at least 8 characters") },
      { key: "ulang", label: tt("Ulangi kata sandi", "Repeat password"), type: "password", placeholder: tt("ketik ulang", "type it again") },
    ],
    onSubmit: (v) => {
      if ((v.sandi || "").length < 8) return t("a.kata.sandi.minimal.8.karakter");
      if (v.sandi !== v.ulang) return t("s.kedua.kata.sandi.belum.sama");
      kirimSandiBaru(id, v.sandi, r);
      return true;
    },
  });
}

async function kirimSandiBaru(id, sandi, r) {
  const { error } = await supabaseClient.rpc("admin_set_password", {
    p_id: id,
    p_password: sandi,
  });
  if (error) {
    console.error(error);
    showToast(
      error.code === "PGRST202" || /could not find/i.test(error.message || "")
        ? t("a.fungsi.setel.sandi.belum.ada.jalankan.ulang.au")
        : t("z.gagal.menyetel.kata.sandi", { err: sebabGalat(error) }),
      "danger",
    );
    return;
  }
  showToast(t("x.kata.sandi.berhasil.diganti", { nama: r.username || r.email }), "dark");
}

/* ------------------------------------------------------------------
   HAPUS AKUN

   Dikerjakan lewat RPC admin_delete_user (SECURITY DEFINER), bukan dari
   peramban langsung: menghapus baris auth.users di luar jangkauan kunci
   anon, dan kunci service_role tidak boleh ada di sisi peramban.

   Seluruh pemeriksaan sebenarnya ada di dalam fungsi itu — bukan di
   sini. Yang di bawah ini hanya supaya pesannya enak dibaca.
------------------------------------------------------------------ */
async function deleteAccount(id) {
  if (!requireEdit()) return;
  const baris = accountRows.find((r) => r.id === id);
  if (!baris) return;

  showConfirm(
    {
      teks: tt("Pengguna ini langsung tidak bisa membuka aplikasi.", "This user can't open the app from now on."),
      rincian: [
        [tt("Nama", "Name"), baris.full_name],
        ["Username", baris.username],
        ["Email", baris.email],
      ],
      permanen: true,
    },
    async () => {
      const { error } = await supabaseClient.rpc("admin_delete_user", {
        p_id: id,
      });
      if (error) {
        console.error(error);
        showToast(pesanHapusAkun(error), "danger");
        return;
      }
      accountRows = accountRows.filter((r) => r.id !== id);
      renderAccounts();
      showToast(t("x.akun.dihapus", { nama: baris.username || baris.email }), "dark");
    },
    { title: tt("Hapus Akun?", "Delete Account?"), confirmText: tt("Hapus Akun", "Delete Account"), icon: "bi-person-x" },
  );
}

function pesanHapusAkun(error) {
  // Bukan `t` -- nama itu milik penerjemah t() (lihat pesanLogin di session.js)
  const asli = (error.message || "").toLowerCase();
  if (asli.includes("satu-satunya"))
    return t("s.ini.satu.satunya.akun.exim.naikkan.akun.lain.d");
  if (asli.includes("sendiri")) return t("s.akun.sendiri.tidak.bisa.dihapus");
  /* Pesan ini datang dari fungsi database (berbahasa Indonesia), jadi
     dicocokkan dengan teks Indonesianya -- bukan terjemahan bahasa yang
     sedang aktif. */
  if (asli.includes("tidak ditemukan") || asli.includes("not found")) return t("s.akun.sudah.tidak.ada");
  if (asli.includes("could not find") || asli.includes("does not exist"))
    return t("a.fungsi.hapus.akun.belum.ada.jalankan.ulang.aut");
  return t("a.gagal.menghapus.akun", { err: sebabGalat(error) });
}

/* ------------------------------------------------------------------
   PENDAFTARAN AKUN BARU

   Memakai signUp biasa, bukan Admin API — kunci service_role tidak
   boleh ada di dalam berkas yang dikirim ke peramban, karena siapa pun
   bisa membacanya dan memakainya untuk apa saja.

   Akibatnya pendaftaran Supabase terbuka untuk SIAPA PUN yang memegang
   kunci publishable (js/config.js, terbaca semua peramban). Karena itu
   akun baru berperan 'nonaktif' (pemicu handle_new_user,
   migration-keamanan.sql) dan tidak membuka data apa pun; peran Viewer
   ditetapkan di sini, oleh EXIM, sesudah akunnya dibuat.
------------------------------------------------------------------ */
async function registerAccount() {
  if (!requireEdit()) return;
  const nama = $("#regName").value.trim();
  const username = $("#regUsername").value.trim().toLowerCase();
  /* Alamatnya DIBENTUK dari username. Supabase Auth selalu menuntut
     email sebagai identitas — yang bisa dihindari cuma memintanya ke
     pengguna, bukan keberadaannya. */
  const email = emailFromUsername(username);
  const sandi = $("#regPassword").value;
  const info = $("#regInfo");

  /* Pesan galatnya disertai kursor di kotak yang perlu dibetulkan. */
  const gagal = (pesan, kotak) => {
    info.className = "reg-info is-error";
    info.textContent = pesan;
    if (kotak) fokuskan($(kotak), { pilihIsi: true });
  };
  if (!nama || !username || !sandi)
    return gagal(t("s.nama.username.dan.kata.sandi.harus.diisi"), !nama ? "#regName" : !username ? "#regUsername" : "#regPassword");
  if (!/^[a-z0-9._-]{3,}$/.test(username))
    return gagal(t("v.username.minimal.3.karakter.hanya.huruf.angka."), "#regUsername");
  if (accountRows.some((r) => (r.username || "").toLowerCase() === username))
    return gagal(t("s.username.itu.sudah.dipakai"), "#regUsername");
  if (sandi.length < 8) return gagal(t("a.kata.sandi.minimal.8.karakter"), "#regPassword");

  const btn = $("#btnRegister");
  btn.disabled = true;
  btn.textContent = t("a.mendaftarkan");

  /* Sesi yang sedang berjalan disimpan dulu. Kalau konfirmasi email
     dimatikan di Supabase, signUp() langsung memasang sesi milik akun
     BARU — admin yang sedang membuat akun akan terlempar keluar tanpa
     sadar. Sesinya dipulihkan setelah pendaftaran selesai.

     PEMULIHAN & TOMBOL DI DALAM finally. Kalau salah satu panggilan di
     bawah MELEMPAR (jaringan putus di tengah jalan), tanpa finally dua
     hal buruk terjadi sekaligus: tombolnya terkunci selamanya, dan
     admin tertinggal memakai sesi akun yang baru dibuat tanpa tahu. */
  const { data: sesiLama } = await supabaseClient.auth.getSession();

  let data, error;
  try {
    ({ data, error } = await supabaseClient.auth.signUp({
      email,
      password: sandi,
      options: { data: { full_name: nama, username } },
    }));
  } catch (err) {
    console.error(err);
    error = err;
  } finally {
    if (sesiLama && sesiLama.session) {
      try {
        await supabaseClient.auth.setSession({
          access_token: sesiLama.session.access_token,
          refresh_token: sesiLama.session.refresh_token,
        });
      } catch (err2) {
        console.error(err2);
      }
    }
    btn.disabled = false;
    btn.innerHTML = `<i class="bi bi-person-plus"></i> ${t("a.daftarkan.akun")}`;
  }

  if (error) {
    const asli = (error.message || "").toLowerCase();
    if (asli.includes("already registered") || asli.includes("already been"))
      return gagal(t("s.email.itu.sudah.terdaftar"));
    if (asli.includes("signups not allowed") || asli.includes("disabled"))
      return gagal(
        t("v.pendaftaran.dimatikan.di.supabase.nyalakan.di."),
      );
    if (asli.includes("password"))
      return gagal(t("a.kata.sandi.terlalu.lemah.gunakan.minimal.8.kar"));
    return gagal(tt(`Pendaftaran gagal: ${sebabGalat(error)}.`, `Registration failed: ${sebabGalat(error)}.`));
  }

  // Username ditulis persis seperti untuk masuk: tanpa Title Case otomatis ("tesbaru", bukan "Tesbaru")
  const akun = `<span data-tanpa-judul>${escapeHtml(username)}</span>`;
  /* Akun baru masih 'nonaktif' (lihat di atas): dibuka sebagai Viewer
     oleh sesi EXIM yang sudah dipulihkan. Gagal = tetap nonaktif, dan
     perannya bisa dipilih dari daftar. */
  const idBaru = data && data.user && data.user.id;
  if (idBaru) {
    let galatPeran;
    try {
      ({ error: galatPeran } = await supabaseClient.from("profiles").update({ role: "viewer" }).eq("id", idBaru));
    } catch (err) {
      galatPeran = err;
    }
    if (galatPeran) {
      console.error(galatPeran);
      info.className = "reg-info is-error";
      info.innerHTML = tt(`Akun "${akun}" dibuat, tetapi belum aktif. Pilih perannya di daftar akun.`,
        `Account "${akun}" was created, but is not active yet. Choose its role in the account list.`);
      ["#regName", "#regUsername", "#regPassword"].forEach((sel) => ($(sel).value = ""));
      await loadAccounts();
      return;
    }
  }

  info.className = "reg-info is-ok";
  info.innerHTML =
    data && data.user && !data.session
      ? tt(`Akun "${akun}" dibuat. Kalau belum bisa masuk, jalankan lagi auth-roles-migration.sql di Supabase.`,
          `Account "${akun}" was created. If it can't sign in, run auth-roles-migration.sql in Supabase again.`)
      : t("x.akun.dibuat.viewer", { nama: akun });

  ["#regName", "#regUsername", "#regPassword"].forEach(
    (sel) => ($(sel).value = ""),
  );
  // Siap mendaftarkan akun berikutnya
  fokuskan($("#regName"), { tanpaGulir: true });
  await loadAccounts();
}

/* ------------------------------------------------------------------
   TAMPILAN HALAMAN
------------------------------------------------------------------ */
function showAccountView() {
  showPage("accounts");
  window.scrollTo(0, 0);
  loadAccounts({ diam: accountRows.length > 0 }); // dibuka lagi: daftar yang ada tetap tampil
  // Panel Cadangan data: kapan terakhir dicadangkan (features/cadangan-data.js)
  if (typeof cadanganSegarkan === "function") cadanganSegarkan();
}

const accountRoot = $("#viewAccounts");
if (accountRoot) {
  accountRoot.addEventListener("change", (e) => {
    const sel = e.target.closest("[data-role-for]");
    if (sel) changeAccountRole(sel.dataset.roleFor, sel.value);
  });
  accountRoot.addEventListener("click", (e) => {
    const hapus = e.target.closest("[data-del-acct]");
    if (hapus) return deleteAccount(hapus.dataset.delAcct);
    const ubah = e.target.closest("[data-edit-acct]");
    if (ubah) return editAccount(ubah.dataset.editAcct);
    const sandi = e.target.closest("[data-pwd-acct]");
    if (sandi) return resetAccountPassword(sandi.dataset.pwdAcct);
  });
  $("#accountSearch").addEventListener("input", renderAccounts);
  $("#btnRegister").addEventListener("click", registerAccount);
  $("#btnAccountRefresh").addEventListener("click", loadAccounts);
  /* Enter: Nama -> Username -> Kata sandi -> Daftarkan (lihat
     data-enter-lanjut di index.html & js/ui/fokus.js). */
}
