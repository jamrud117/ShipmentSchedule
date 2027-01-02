"use strict";

/* ------------------------------------------------------------------
   TOAST -- pengganti alert() bawaan

   Toast sendiri, bukan komponen Bootstrap: yang bawaan memaksa satu
   warna latar penuh (bg-danger dsb) sehingga pesan biasa pun terlihat
   seperti peringatan, dan tidak bisa diberi lambang per jenis.

   showToast(pesan, jenis, opsi)
     jenis  "success" | "danger" | "warning" | "info". Dua nama lama
            tetap diterima: "dark" (tindakan selesai -- sama dengan
            success) dan "error" (= danger).
     opsi   { judul } judul singkat sendiri; bawaannya menurut jenis
            ("Berhasil", "Terjadi kesalahan", "Perhatian", "Info").
            { tetap: true } tidak hilang sendiri -- untuk pesan yang
            menuntut tindakan (pop-up diblokir, migrasi database).
            { aksi: { label, onClick } } satu tombol tindakan di bawah
            pesannya (mis. "Muat Ulang Halaman"); diklik = toast ditutup
            lalu onClick dijalankan.
            Pesan yang menyuruh menjalankan berkas migration-*.sql
            otomatis tetap & berjudul "Database perlu diperbarui":
            pembacanya biasanya harus meneruskannya ke admin.

   SATU toast: pesan berikutnya menggantikan yang sedang tampil (satu
   tindakan = satu pemberitahuan -- js/views/form-router.js menggabung
   kalimat-kalimatnya). Pesan yang SAMA selagi masih tampil tidak
   dimunculkan ulang; waktunya saja yang diperpanjang.

   Lamanya mengikuti panjang pesan (galat lebih lama -- biasanya memuat
   langkah yang harus dikerjakan). Hitungannya BERHENTI selama tab
   peramban tidak terlihat dan selama tombol tutupnya difokus, jadi
   pesan tidak hilang tanpa sempat dibaca.

   Posisi (tepat di bawah bilah atas) diurus CSS sepenuhnya -- lihat
   .toast-stack di css/components.css. Tidak diukur dengan JS:
   mengukur bilah atas saat halaman baru selesai dirender memaksa
   seluruh tata letak dihitung di tengah skrip.
------------------------------------------------------------------ */
const TOAST_IKON = {
  success: "bi-check-circle-fill",
  danger: "bi-exclamation-octagon-fill",
  warning: "bi-exclamation-triangle-fill",
  info: "bi-info-circle-fill",
};
const TOAST_ALIAS = { dark: "success", error: "danger" };
const toastJudulBawaan = (jenis) =>
  ({
    success: tt("Berhasil", "Success"),
    danger: tt("Terjadi kesalahan", "Something went wrong"),
    warning: tt("Perhatian", "Heads up"),
    info: tt("Info", "Info"),
  })[jenis];
const RE_TOAST_MIGRASI = /migration-[\w-]+\.sql/;

let toastTimer = null;
let toastSisa = 0;
let toastMulai = 0;
let toastTetap = false;
let toastTerakhir = "";

/* SEBAB KEGAGALAN untuk kalimat "Gagal ...: {sebab}." (tanpa titik penutup).
   Galat jaringan, sesi & izin dari peramban / Supabase ("TypeError: Failed to
   fetch", "JWT expired", "violates row-level security policy") ditulis sebagai
   kalimat; galat lain apa adanya -- petunjuk untuk yang memperbaikinya. */
function sebabGalat(e) {
  const pesan = String((e && (e.message || e.error)) || (typeof e === "string" ? e : "")).trim();
  const kode = String((e && e.code) || "");
  if (/Failed to fetch|NetworkError|Load failed|network error/i.test(pesan)) return tt("koneksi ke server terputus", "the connection to the server was lost");
  if (/^PGRST30[12]$/.test(kode) || /JWT|token is expired/i.test(pesan)) return tt("sesi Anda sudah berakhir, muat ulang halaman ini lalu masuk lagi", "your session has ended, reload this page and sign in again");
  if (kode === "42501" || /row-level security|permission denied/i.test(pesan)) return tt("akun Anda tidak punya izin untuk ini", "your account has no permission for this");
  if (kode === "57014" || /statement timeout/i.test(pesan)) return tt("server terlalu lama menjawab", "the server took too long to respond");
  return pesan.replace(/\.+$/, "") || t("s.kesalahan.tidak.diketahui");
}
/* Bertambah tiap toast "Database perlu diperbarui" (pesan yang menyebut
   migration-*.sql). Penyimpanan yang menutup dengan "berhasil" membacanya
   sebelum & sesudah menyimpan: "Jadwal tersimpan, tetapi ... Jalankan
   migration-....sql" (kolom yang belum dikenal database, api.js) sudah
   mengabarkan simpanannya, dan toast "berhasil" sesudahnya menimpanya
   sebelum sempat terbaca. */
let toastMigrasiKe = 0;
// Tindakan tombol #toastAksi milik toast yang sedang tampil (opsi.aksi)
let toastAksiFn = null;
/* Pembukaan toast ditunda satu bingkai (supaya transisinya berjalan). Bila toast
   ditutup SEBELUM bingkai itu tiba, pembukaan tertunda itu dibatalkan -- kalau
   tidak, toast yang sudah ditutup muncul lagi dan tak pernah hilang (toast
   kemajuan OCR yang "tetap" ditutup sesaat setelah pesan terakhirnya). */
let toastBukaRaf = null;

function jalankanWaktuToast(ms) {
  clearTimeout(toastTimer);
  toastTimer = null;
  if (toastTetap) return;
  toastSisa = ms;
  toastMulai = Date.now();
  toastTimer = setTimeout(hideToast, ms);
}
function jedaToast() {
  const el = $("#appToast");
  if (!el || !toastTimer) return;
  clearTimeout(toastTimer);
  toastTimer = null;
  toastSisa = Math.max(0, toastSisa - (Date.now() - toastMulai));
  el.classList.add("is-jeda");
}
function lanjutkanToast() {
  const el = $("#appToast");
  if (!el || toastTimer || toastTetap || !el.classList.contains("is-open")) return;
  el.classList.remove("is-jeda");
  // Sesudah jeda selalu tersisa waktu baca yang wajar
  jalankanWaktuToast(Math.max(2000, toastSisa));
}

function showToast(msg, type, opsi) {
  const o = opsi || {};
  type = TOAST_ALIAS[type] || type;
  type = TOAST_IKON[type] ? type : "info";
  msg = String(msg == null ? "" : msg);
  const el = $("#appToast");
  if (!el) return;

  const migrasi = RE_TOAST_MIGRASI.test(msg);
  if (migrasi) toastMigrasiKe++;
  const judul = o.judul || (migrasi ? tt("Database perlu diperbarui", "Database update needed") : toastJudulBawaan(type));
  toastTetap = !!o.tetap || migrasi;
  const kunci = type + "|" + judul + "|" + msg;
  const sama = el.classList.contains("is-open") && kunci === toastTerakhir;
  toastTerakhir = kunci;

  // Pembaca layar: galat langsung disela, lainnya menunggu jeda bicara
  const suara = $("#toastSuara");
  if (suara && !sama) {
    suara.setAttribute("aria-live", type === "danger" ? "assertive" : "polite");
    suara.textContent = "";
    setTimeout(() => (suara.textContent = judul + ". " + msg), 60);
  }

  // Lamanya: pesan panjang lebih lama dibaca; galat ditambah 2 detik
  const lama = Math.min(type === "danger" ? 12000 : 9000, Math.max(3200, msg.length * 55 + (type === "danger" ? 2000 : 0)));
  el.style.setProperty("--toast-lama", lama + "ms");
  el.classList.toggle("is-tetap", toastTetap);
  el.classList.remove("is-jeda");
  /* Garis waktu dimulai lagi dari penuh: dua nama animasi bergantian
     (lihat .app-toast-waktu), tanpa memaksa tata letak dihitung ulang. */
  el.dataset.putaran = el.dataset.putaran === "a" ? "b" : "a";

  el.classList.remove("app-toast--success", "app-toast--danger", "app-toast--warning", "app-toast--info");
  el.classList.add("app-toast--" + type);
  $("#toastIcon").className = "bi " + TOAST_IKON[type];
  const judulEl = $("#toastJudul");
  if (judulEl) judulEl.textContent = judul;
  // Tanggal di tengah kalimat tidak terpotong ganti baris ("22-" / "12-2026")
  $("#toastMsg").innerHTML = escapeHtml(msg).replace(/\b\d{2}-\d{2}-\d{4}\b/g, '<span class="text-nowrap">$&</span>');
  const aksiEl = $("#toastAksi");
  if (aksiEl) {
    toastAksiFn = o.aksi && typeof o.aksi.onClick === "function" ? o.aksi.onClick : null;
    aksiEl.hidden = !toastAksiFn;
    aksiEl.textContent = toastAksiFn ? String(o.aksi.label || "") : "";
  }

  /* Pesan yang sama selagi masih tampil: tidak dimunculkan ulang (tidak
     berkedip), waktunya saja yang dimulai lagi. Selain itu dua putaran
     gambar dipisah supaya transisinya benar-benar berjalan saat toast
     dimunculkan berturut-turut. */
  if (!sama) {
    el.classList.remove("is-open");
    cancelAnimationFrame(toastBukaRaf);
    toastBukaRaf = requestAnimationFrame(() => {
      toastBukaRaf = null;
      el.classList.add("is-open");
    });
  }
  jalankanWaktuToast(lama);
}

function hideToast() {
  clearTimeout(toastTimer);
  toastTimer = null;
  toastTetap = false;
  cancelAnimationFrame(toastBukaRaf);
  toastBukaRaf = null;
  const el = $("#appToast");
  if (!el) return;
  el.classList.remove("is-open", "is-jeda");
  /* Fokus di tombol tutup tidak boleh tertinggal di toast yang sudah
     tersembunyi: kembali ke tempat asalnya sebelum Tab masuk ke sini. */
  if (el.contains(document.activeElement)) {
    const asal = toastFokusAsal;
    if (asal && asal.isConnected && typeof asal.focus === "function") asal.focus({ preventScroll: true });
    else document.activeElement.blur();
  }
  toastFokusAsal = null;
}
let toastFokusAsal = null;

const toastAksiEl = document.getElementById("toastAksi");
if (toastAksiEl) {
  toastAksiEl.addEventListener("click", () => {
    const fn = toastAksiFn;
    toastAksiFn = null;
    hideToast();
    if (typeof fn === "function") fn();
  });
}
const toastCloseEl = document.getElementById("toastClose");
if (toastCloseEl) {
  toastCloseEl.addEventListener("click", hideToast);
  toastCloseEl.addEventListener("focus", (e) => {
    toastFokusAsal = e.relatedTarget && !$("#appToast").contains(e.relatedTarget) ? e.relatedTarget : toastFokusAsal;
    jedaToast();
  });
  toastCloseEl.addEventListener("blur", lanjutkanToast);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) jedaToast();
  else if (document.activeElement !== toastCloseEl) lanjutkanToast();
});

let confirmCallback = null;
let confirmBatalCallback = null;

/* Teks -> HTML yang tanggal, nomor & kata ulangnya ("23-12-2026",
   "DD-IM260036", "sama-sama") tidak dipenggal di tanda hubungnya (.utuh) */
const teksUtuhHtml = (x) =>
  escapeHtml(String(x == null ? "" : x)).replace(/[^\s<>]*[^\s<>-]-[^\s<>]+/g, (kata) => (kata.length > 34 ? kata : `<span class="utuh">${kata}</span>`));

// Pasangan label | nilai; nilai boleh [utama, keterangan]. Yang kosong dilewati
const pasanganHtml = (daftar) =>
  (daftar || [])
    .filter((r) => r && String(r[1] == null ? "" : r[1]).trim())
    .map(([l, n]) => `<dt>${teksUtuhHtml(l)}</dt> <dd>${Array.isArray(n) ? `${teksUtuhHtml(n[0])} <small>${teksUtuhHtml(n[1])}</small>` : teksUtuhHtml(n)}</dd>`)
    .join(" ");
const rincianHtml = (daftar) => {
  const isi = pasanganHtml(daftar);
  return isi ? `<dl class="dk-rincian">${isi}</dl>` : "";
};

/* ISI KOTAK KONFIRMASI (23 Des 2026: mudah dipindai, bukan satu paragraf
   panjang). `isi` = kalimat biasa, atau susunan:
     teks      apa yang terjadi, satu-dua kalimat pendek
     rincian   [[label, nilai], ...] data yang kena (nilai kosong dibuang;
               [nomor, keterangan] = keterangannya di bawah nomornya)
     tabel     { kepala: [...], baris: [[...], ...] }
     pilihan   [[nama tombol, uraian], ...] dua jawaban yang sama-sama sah
     catatan   yang tidak ikut berubah / perlu diketahui
     permanen  true = "Tidak bisa dikembalikan." (merah)
   Judulnya pertanyaan yang menyebut tindakannya, tombolnya kata kerja +
   bendanya ("Hapus Jadwal") -- bukan "Ya". Dibaca sebagai kalimat:
   .dialog-text tidak dijadikan Title Case (judul-kata.js), labelnya ditulis
   Title Case di sumbernya. */
function isiKonfirmasiHtml(isi) {
  const o = isi && typeof isi === "object" ? isi : { teks: isi };
  const teks = teksUtuhHtml;
  const catatan = (x, kelas, ikon) => (x ? `<p class="dk-catatan${kelas}"><i class="bi ${ikon}" aria-hidden="true"></i><span>${teks(x)}</span></p>` : "");
  return [
    o.teks ? `<p class="dk-teks">${teks(o.teks)}</p>` : "",
    rincianHtml(o.rincian),
    o.tabel
      ? `<div class="dk-tabel-wadah"><table class="dk-tabel"><thead><tr>${o.tabel.kepala.map((x) => `<th>${teks(x)}</th>`).join(" ")}</tr></thead>
        <tbody>${o.tabel.baris.map((b) => `<tr>${b.map((x, i) => (i ? `<td>${teks(x)}</td>` : `<th scope="row">${teks(x)}</th>`)).join(" ")}</tr>`).join(" ")}</tbody></table></div>`
      : "",
    o.pilihan ? `<dl class="dk-pilihan">${o.pilihan.map(([n, u]) => `<dt>${teks(n)}</dt> <dd>${teks(u)}</dd>`).join(" ")}</dl>` : "",
    catatan(o.catatan, "", "bi-info-circle"),
    catatan(o.permanen ? tt("Tidak bisa dikembalikan.", "This cannot be undone.") : "", " dk-catatan--bahaya", "bi-exclamation-circle"),
  ].filter(Boolean).join(" ");
}

/* opsi: { title, confirmText, tone: "danger" | "primary" | "warning", icon } —
   kotak ini dipakai untuk menghapus DAN untuk hal biasa seperti keluar, jadi
   tombolnya tidak boleh selalu bertuliskan "Ya, Hapus" dengan segitiga
   merah. */
function showConfirm(isi, onConfirm, opsi) {
  const o = opsi || {};
  $("#confirmMessage").innerHTML = isiKonfirmasiHtml(isi);

  const btn = $("#confirmActionBtn");
  btn.textContent = o.confirmText || t("u.ya.hapus");

  /* Tombol kiri tidak selalu berarti "batal". Pada pilihan yang
     dua-duanya sah — mis. "Pertahankan ETA Manual" vs "Hitung Ulang
     Otomatis" — menamainya Batal membuat salah satu pilihan yang benar
     terlihat seperti membatalkan sesuatu. */
  const btnBatal = $("#confirmCancelBtn");
  if (btnBatal) {
    btnBatal.textContent = o.cancelText || t("a.batal");
    /* PEMBERITAHUAN (tanpaBatal): satu tombol saja -- tidak ada yang
       bisa dibatalkan, jadi tombol Batal di sebelahnya cuma membingungkan.
       Dipulihkan lagi pada panggilan berikutnya yang tidak memintanya. */
    btnBatal.classList.toggle("d-none", !!o.tanpaBatal);
  }
  /* tone "warning": peringatan yang bukan tindakan merusak -- tombolnya
     navy (bukan merah "hapus"), ikonnya kuning. */
  const navy = o.tone === "primary" || o.tone === "warning";
  btn.className = "btn " + (navy ? "btn-primary-navy" : "btn-danger");

  $("#confirmTitle").textContent = o.title || (o.tone === "primary" ? t("a.konfirmasi") : tt("Hapus Data", "Delete Data"));

  const ikon = $("#confirmIcon");
  ikon.className = "bi " + (o.icon || "bi-exclamation-triangle-fill");
  const kotak = ikon.parentElement;
  kotak.classList.toggle("is-power", o.icon === "bi-power");
  const warna = {
    primary: ["var(--p-50)", "var(--p-600)"],
    warning: ["var(--s-warn-bg)", "var(--s-warn)"],
  }[o.tone] || ["var(--s-danger-bg)", "var(--s-danger)"];
  kotak.style.background = warna[0];
  kotak.style.color = warna[1];

  confirmCallback = onConfirm;
  /* onCancel: tombol kiri sebagai PILIHAN kedua (mis. "Ganti Isi Form"),
     bukan sekadar batal. Menutup lewat X / klik di luar tidak memanggilnya. */
  confirmBatalCallback = typeof o.onCancel === "function" ? o.onCancel : null;
  /* TOMBOL YANG MENUNGGU ENTER. Konfirmasi biasa (navy) dan pemberitahuan
     satu tombol: tombol utamanya -- Enter langsung melanjutkan. Hapus
     (merah) dan peringatan (kuning): tombol Batal -- Enter yang
     tertekan tanpa sengaja tidak boleh menghapus atau menyimpan nomor
     ganda. */
  const aman = !o.tanpaBatal && (o.tone === "warning" || !navy) && btnBatal;
  confirmFokusAwal = aman ? btnBatal : btn;
  confirmModal.show();
}
let confirmFokusAwal = null;
confirmModalEl.addEventListener("shown.bs.modal", () => {
  if (confirmFokusAwal) confirmFokusAwal.focus();
  confirmFokusAwal = null;
});
$("#confirmActionBtn").addEventListener("click", () => {
  confirmModal.hide();
  confirmBatalCallback = null;
  if (typeof confirmCallback === "function") confirmCallback();
  confirmCallback = null;
});
if ($("#confirmCancelBtn")) {
  $("#confirmCancelBtn").addEventListener("click", () => {
    const cb = confirmBatalCallback;
    confirmBatalCallback = null;
    confirmCallback = null;
    if (typeof cb === "function") cb();
  });
}


/* ------------------------------------------------------------------
   KOTAK ISIAN

   Pengganti prompt() bawaan peramban: tampilannya berbeda-beda, tidak
   bisa ditata, tidak bisa memuat lebih dari satu isian, dan di
   sebagian peramban bisa diblokir pengguna tanpa pemberitahuan.

   PENJELASAN DI TANDA TANYA, bukan paragraf di atas isian (24 Des 2026):
   o.ck di samping judul kotaknya, field.ck di samping label isiannya (isi
   caraKerjaHtml, ui/cara-kerja.js). Yang tetap tampil hanya data & hasilnya:
   o.rincian = [[label, nilai], ...] seperti kotak konfirmasi, dan
   field.hint yang pendek (satu kalimat).

   fields: [{ key, label, type, value, placeholder, hint, ck, lebar, min, max }]
   (type "select": placeholder tampil selama value belum satu pun pilihannya
   -- tidak ikut di daftar pilihannya; type "judul": judul bagian tanpa
   nilai; type "teks": kalimat keterangan (value) tanpa isian; type "sisip":
   deretan kode (options) yang menyisip ke isian `ke` saat ditekan; type
   "luaran": hasil yang dihitung dari isian di atasnya, digambar
   isiLuaranPrompt(key, [[label, nilai], ...]); aksi: { label, icon, onClick }
   -> tombol kecil di kanan label isiannya)
   onSubmit(nilai) -> kembalikan string pesan galat untuk menahan, atau
   apa pun yang bukan string untuk menutup. Boleh juga JANJI (mis.
   mengunggah lampiran dulu): selama ditunggu tombolnya terkunci &
   berputar, kotaknya tidak bisa ditutup; hasilnya dibaca dengan aturan
   yang sama.

   type: "select" (dengan options), "password", "textarea" (teks panjang
   -- Enter di dalamnya membuat baris baru, bukan menyimpan), "checks"
   (beberapa kotak centang dari options; nilainya daftar value yang
   dicentang; `pilihSemua: true` menambah kotak "Pilih Semua" di kanan
   labelnya -- tiga keadaan: tercentang bila semua, setengah bila
   sebagian, kosong bila tidak satu pun, plus hitungan "3/11"; `kolom: 2`
   menjajarkan kotaknya dua kolom di layar lebar supaya daftar panjang
   tidak membuat kotak dialog setinggi layar), "berkas" (lampiran, js/data/lampiran.js -- nilainya dari
   `pengelola`, tulisan tombolnya `tombol`), atau jenis <input> lain
   ("date", ...). Bawaannya
   "text". Angka TIDAK memakai
   jenis isian angka bawaan peramban (roda gulir mengubah nilainya
   diam-diam, tombol panahnya sempit, dan pemisah ribuan tidak bisa
   ditampilkan): pakai inputmode "numeric"/"decimal" dengan filter
   formatNumberTyping.

   lebar: "setengah" -> dua isian per baris. Dipakai kotak yang isiannya
   banyak (baris Masterlist): ditumpuk satu-satu kotaknya lebih
   tinggi dari layar laptop dan tombol Simpan baru terlihat setelah
   menggulir. Kotaknya ikut melebar sedikit supaya tiap isian tetap lega.

   aksiKiri: { label, icon, onClick } -> tombol ketiga di kiri bawah
   (mis. "Batalkan tahap" di kotak tahap dokumen). Menekannya menutup
   kotak ini lalu memanggil onClick.

   tabs: [{ id, label, kelas }] -> isiannya terbagi ke tab di bawah judul;
   field.tab = id tab-nya (tanpa itu: tab pertama), tabAwal = tab yang
   terbuka lebih dulu. Simpan membaca isian SEMUA tab, bukan hanya yang
   sedang terlihat. Kotaknya rata atas: tab-nya tidak berpindah tempat
   walau tinggi isinya berbeda. Dipakai kotak HS Code (Detail | Foto |
   Tarif COO).

   field.pengelola (type "berkas", "foto" & "isi" -- wadah kosong yang isinya
   bebas, mis. daftar barang kb-inventory-view.js): memasang isinya sendiri
   di wadahnya (pasang) dan menyerahkan nilainya saat Simpan (nilai).

   Galat boleh juga { galat, isian }: isian = key kotak yang salah -- tab-nya
   dibuka, kotaknya ditandai merah & difokus.

   field.type "kartu": pilihan sebagai kartu besar ({ value, label, icon,
   hint }) -- mengeklik satu kartu langsung menjawab, jadi kotaknya tanpa
   tombol OK. Dipakai saat membuat jadwal: Export | Local Sale.
------------------------------------------------------------------ */
/* PILIH SEMUA (showPrompt type "checks" + pilihSemua). Kotak "Pilih
   Semua" tercentang bila SEMUA dicentang, setengah (indeterminate) bila
   sebagian, kosong bila tidak satu pun; hitungannya "3/11". Mengekliknya
   saat setengah / kosong mencentang semua, saat tercentang melepas semua
   -- perilaku bawaan kotak centang tiga keadaan. */
function promptPasangPilihSemua(grup, semua, jumlah) {
  if (!grup || !semua) return;
  const kotak = () => [...grup.querySelectorAll('input[type="checkbox"]:not([data-pilih-semua])')];
  const segarkan = () => {
    const daftar = kotak();
    const n = daftar.filter((c) => c.checked).length;
    semua.checked = daftar.length > 0 && n === daftar.length;
    semua.indeterminate = n > 0 && n < daftar.length;
    semua.disabled = !daftar.length;
    if (jumlah) jumlah.textContent = `${n}/${daftar.length}`;
  };
  semua.addEventListener("change", () => {
    kotak().forEach((c) => {
      c.checked = semua.checked;
    });
    segarkan();
  });
  grup.addEventListener("change", segarkan);
  segarkan();
}

const promptModalEl = $("#promptModal");
const promptModal = promptModalEl ? new bootstrap.Modal(promptModalEl) : null;
let promptSubmit = null;

// Tab kotak isian (showPrompt `tabs`): panel yang tidak dipilih tersembunyi, isiannya tetap ikut tersimpan
function bukaTabPrompt(id, fokus) {
  $("#promptTabs").querySelectorAll('[role="tab"]').forEach((tombol) => {
    const aktif = tombol.dataset.promptTab === id;
    tombol.classList.toggle("active", aktif);
    tombol.setAttribute("aria-selected", String(aktif));
    tombol.tabIndex = aktif ? 0 : -1;
    $("#promptPane-" + tombol.dataset.promptTab).hidden = !aktif;
    if (aktif && fokus) tombol.focus();
  });
  promptModalEl.querySelector(".modal-body").scrollTop = 0;
}

// Isi isian "luaran" yang sedang tampil
const isiLuaranPrompt = (key, daftar) => ($("#prompt_" + key).innerHTML = pasanganHtml(daftar));

function showPrompt(opsi) {
  const o = opsi || {};
  $("#promptRincian").innerHTML = rincianHtml(o.rincian);
  $("#promptIcon").className = "bi " + (o.icon || "bi-pencil-square");
  $("#promptTitle").textContent = o.title || tt("Isian", "Input");
  $("#promptCk").innerHTML = o.ck ? caraKerjaHtml(o.ck) : "";
  $("#promptOk").textContent = o.okText || tt("Simpan", "Save");
  $("#promptBatal").textContent = o.cancelText || t("u.batal");
  // Ctrl+S = tombol ini (command-palette.js); tanpaPintasan: yang bukan menyimpan (memulihkan cadangan, mengunduh)
  ["data-pintasan", "aria-keyshortcuts"].forEach((a) => $("#promptOk").removeAttribute(a));
  if (!o.tanpaPintasan) $("#promptOk").dataset.pintasan = "Mod+S";
  // Isian "kartu": memilih satu kartu = menjawab, jadi tanpa tombol OK
  $("#promptOk").classList.toggle("d-none", (o.fields || []).some((f) => f.type === "kartu"));
  $("#promptError").classList.add("d-none");

  const fields = o.fields || [];
  /* Lebar dua kolom ditentukan ulang tiap kali kotak dibuka. Hanya
     showPrompt() yang mengisi kotak ini, jadi tidak ada lebar yang
     perlu dilepas saat ditutup. */
  const LEBAR_ISIAN = { setengah: " prompt-field--half", sepertiga: " prompt-field--third", duapertiga: " prompt-field--duapertiga" };
  const duaKolom = fields.some((f) => LEBAR_ISIAN[f.lebar]);
  // Tanggal di baris berkolom: selebar tanggalnya, rapat dengan isian di sampingnya (auth.css)
  const kelasLebar = (f) => (LEBAR_ISIAN[f.lebar] ? LEBAR_ISIAN[f.lebar] + (f.type === "date" ? " prompt-field--tanggal" : "") : "");
  const tabs = o.tabs || [];
  promptModalEl.querySelector(".modal-dialog").classList.toggle("prompt-dialog--lebar", duaKolom);
  promptModalEl.querySelector(".modal-dialog").classList.toggle("prompt-dialog--tab", tabs.length > 0);
  // Isian berkelompok (centang, lampiran) dilabeli lewat aria-labelledby, bukan <label for>
  const berkelompok = (f) => f.type === "checks" || f.type === "berkas" || f.type === "kartu";
  const labelHtml = (f, unsur) => (f.ck ? `<div class="prompt-label-ck">${unsur}${caraKerjaHtml(f.ck)}</div>` : unsur);
  const isianHtml = (f) => f.type === "teks" ? `
      <p class="prompt-field prompt-teks" id="prompt_${f.key}">${escapeHtml(f.value || "")}</p>` : f.type === "judul" ? `
      <div class="prompt-field" id="prompt_${f.key}">${labelHtml(f, `<span class="prompt-label">${escapeHtml(f.label)}</span>`)}</div>` : f.type === "luaran" ? `
      <div class="prompt-field"><span class="prompt-label">${escapeHtml(f.label)}</span>
        <dl class="dk-rincian" id="prompt_${f.key}" aria-live="polite"></dl></div>` : f.type === "sisip" ? `
      <div class="prompt-field" role="group" aria-labelledby="prompt_${f.key}_label"><span class="prompt-label" id="prompt_${f.key}_label">${escapeHtml(f.label)}</span>
        <div class="prompt-sisip">${f.options.map((x) => `<button type="button" data-sisip="${escapeAttr(x.value)}" data-sisip-ke="${escapeAttr(f.ke)}"><code>${escapeHtml(x.value)}</code>${escapeHtml(x.label)}</button>`).join("")}</div></div>` : f.type === "foto" || f.type === "isi" ? `
      <div class="prompt-field${f.type === "foto" ? " prompt-foto" : ""}" id="prompt_${f.key}" role="group" aria-label="${escapeAttr(f.label)}"></div>` : `
      <div class="prompt-field${kelasLebar(f)}">
      ${
        f.type === "checks" && f.pilihSemua
          ? `<div class="prompt-checks-kepala"><span class="prompt-label" id="prompt_${f.key}_label">${escapeHtml(f.label)}</span>
              <label class="prompt-semua"><input type="checkbox" data-pilih-semua="${escapeAttr(f.key)}" aria-describedby="prompt_${f.key}_jumlah">
              <span>${escapeHtml(tt("Pilih semua", "Select all"))}</span><small class="prompt-semua-jumlah" id="prompt_${f.key}_jumlah"></small></label></div>`
          : berkelompok(f)
          ? labelHtml(f, `<span class="prompt-label" id="prompt_${f.key}_label">${escapeHtml(f.label)}</span>`)
          : f.aksi
          ? `<div class="prompt-checks-kepala"><label class="prompt-label" for="prompt_${f.key}">${escapeHtml(f.label)}</label>
              <button type="button" class="prompt-aksi-isian" id="prompt_${f.key}_aksi"><i class="bi ${f.aksi.icon}" aria-hidden="true"></i> ${escapeHtml(f.aksi.label)}</button></div>`
          : labelHtml(f, `<label class="prompt-label" for="prompt_${f.key}">${escapeHtml(f.label)}</label>`)
      }
      ${
        f.type === "checks"
          ? `<div class="prompt-checks${f.kolom === 2 ? " prompt-checks--dua" : ""}" id="prompt_${f.key}" role="group" aria-labelledby="prompt_${f.key}_label">${(f.options || [])
              .map(
                (o) => `<label class="prompt-check"><input type="checkbox" value="${escapeAttr(o.value)}"${(f.value || []).indexOf(o.value) >= 0 ? " checked" : ""}>
                  <span><b>${escapeHtml(o.label)}</b>${o.hint ? `<small>${escapeHtml(o.hint)}</small>` : ""}</span></label>`,
              )
              .join("")}</div>`
          : f.type === "kartu"
          ? `<div class="prompt-kartu" id="prompt_${f.key}" role="group" aria-labelledby="prompt_${f.key}_label">${(f.options || [])
              .map(
                (o) => `<button type="button" class="prompt-kartu-butir" data-kartu="${escapeAttr(o.value)}"><i class="bi ${o.icon}" aria-hidden="true"></i>
                  <span><b>${escapeHtml(o.label)}</b><small>${escapeHtml(o.hint)}</small></span></button>`,
              )
              .join("")}</div>`
          : f.type === "berkas"
          ? isianBerkasHtml("prompt_" + f.key, f.tombol).replace('class="prompt-berkas"', `class="prompt-berkas" role="group" aria-labelledby="prompt_${f.key}_label"`)
          : f.type === "select"
          ? `<select class="login-input" id="prompt_${f.key}">${f.placeholder && !(f.options || []).some((o) => o.value === f.value) ? `<option value="" selected disabled hidden>${escapeHtml(f.placeholder)}</option>` : ""}${(f.options || [])
              .map(
                (o) =>
                  `<option value="${escapeAttr(o.value)}"${o.value === f.value ? " selected" : ""}>${escapeHtml(o.label)}</option>`,
              )
              .join("")}</select>`
          : f.type === "textarea"
          ? `<textarea class="login-input" id="prompt_${f.key}" rows="${f.rows || 3}"
               placeholder="${escapeAttr(f.placeholder || "")}">${escapeHtml(f.value || "")}</textarea>`
          : f.type === "password"
          ? `<div class="pwd-wrap">
               <input class="login-input" id="prompt_${f.key}" type="password"
                 placeholder="${escapeAttr(f.placeholder || "")}" value="${escapeAttr(f.value || "")}" />
               <button type="button" class="pwd-eye" data-pwd-toggle="prompt_${f.key}"><i class="bi bi-eye"></i></button>
             </div>`
          : `<input class="login-input" id="prompt_${f.key}" type="${f.type || "text"}"
               placeholder="${escapeAttr(f.placeholder || "")}" value="${escapeAttr(f.value || "")}"
               ${f.inputmode ? `inputmode="${escapeAttr(f.inputmode)}"` : ""} ${f.list ? `list="${escapeAttr(f.list)}" autocomplete="off"` : ""}
               ${f.min != null ? `min="${escapeAttr(f.min)}"` : ""} ${f.max != null ? `max="${escapeAttr(f.max)}"` : ""} />`
      }
      ${f.hint ? `<div class="prompt-hint">${escapeHtml(f.hint)}</div>` : ""}
      </div>`;
  $("#promptTabs").hidden = !tabs.length;
  $("#promptTabs").innerHTML = tabs
    .map((x) => `<button type="button" class="prompt-tab" role="tab" id="promptTab-${x.id}" data-prompt-tab="${x.id}" aria-controls="promptPane-${x.id}">${escapeHtml(x.label)}</button>`)
    .join("");
  $("#promptFields").innerHTML = tabs.length
    ? tabs
        .map((x, i) => `<div class="prompt-isi prompt-pane${x.kelas ? " " + x.kelas : ""}" id="promptPane-${x.id}" role="tabpanel" aria-labelledby="promptTab-${x.id}">${
          fields.filter((f) => (f.tab ? f.tab === x.id : !i)).map(isianHtml).join("")}</div>`)
        .join("")
    : fields.map(isianHtml).join("");
  if (tabs.length) bukaTabPrompt(o.tabAwal || tabs[0].id);

  // Lampiran & foto: pengelolanya memasang daftar & pemilih berkasnya sendiri
  fields.forEach((f) => {
    if (f.pengelola) f.pengelola.pasang($("#prompt_" + f.key));
  });
  fields.forEach((f) => {
    if (f.aksi) $(`#prompt_${f.key}_aksi`).addEventListener("click", f.aksi.onClick);
  });
  // "Pilih Semua" kotak centang berkelompok
  fields.forEach((f) => {
    if (f.type === "checks" && f.pilihSemua) promptPasangPilihSemua($("#prompt_" + f.key), $(`[data-pilih-semua="${f.key}"]`), $(`#prompt_${f.key}_jumlah`));
  });

  const kiri = $("#promptAksiKiri");
  if (kiri) {
    kiri.classList.toggle("d-none", !o.aksiKiri);
    kiri.innerHTML = o.aksiKiri ? `<i class="bi ${o.aksiKiri.icon || "bi-arrow-counterclockwise"}"></i> ${escapeHtml(o.aksiKiri.label)}` : "";
    promptAksiKiri = o.aksiKiri && typeof o.aksiKiri.onClick === "function" ? o.aksiKiri.onClick : null;
  }

  /* Tombol Enter papan ketik ponsel: "Berikutnya" sampai isian
     terakhir (tab itu), "Selesai" di isian terakhir (lihat Enter di bawah). */
  (tabs.length ? [...$("#promptFields").children] : [$("#promptFields")]).forEach((wadah) => {
    const isianTeks = [...wadah.querySelectorAll('input:not([type="checkbox"]):not([type="file"]), select')];
    isianTeks.forEach((el, i) => el.setAttribute("enterkeyhint", i < isianTeks.length - 1 ? "next" : "done"));
  });

  /* PENYARING KETIKAN.

     Isian yang memberi `filter` merapikan nilainya saat diketik --
     dipakai HS Code untuk menahan ketikan di 8 angka. Disaring di
     sini, bukan cuma diperiksa saat Simpan: menolak setelah selesai
     mengetik berarti pengguna baru tahu kelebihannya ketika sudah
     terlanjur mengetik semuanya. */
  fields.forEach((f) => {
    if (typeof f.filter !== "function") return;
    const el = $("#prompt_" + f.key);
    if (!el) return;
    el.addEventListener("input", () => {
      const posisi = el.selectionStart;
      const asli = el.value;
      const rapi = f.filter(asli);
      if (rapi === asli) return;
      el.value = rapi;
      // Kursor dikembalikan supaya tidak melompat ke ujung saat menyaring.
      const geser = rapi.length - asli.length;
      el.setSelectionRange(Math.max(0, posisi + geser), Math.max(0, posisi + geser));
    });
  });

  const bacaIsian = (f) => {
    if (/^(judul|teks|luaran|sisip)$/.test(f.type)) return undefined;
    if (f.pengelola) return f.pengelola.nilai();
    const el = $("#prompt_" + f.key);
    if (f.type === "checks") return el ? [...el.querySelectorAll("input:checked:not([data-pilih-semua])")].map((c) => c.value) : [];
    if (f.type === "kartu") return el ? el.dataset.nilai : undefined;
    return el ? el.value : "";
  };
  const selesai = (galat) => {
    const pesan = typeof galat === "string" ? galat : galat && galat.galat;
    if (pesan) {
      const box = $("#promptError");
      box.textContent = pesan;
      box.classList.remove("d-none");
      const salah = galat.isian ? $("#prompt_" + galat.isian) : null;
      if (salah && tabs.length) bukaTabPrompt(salah.closest(".prompt-pane").id.replace("promptPane-", ""));
      tandaiIsianKurang(salah);
      return;
    }
    promptModal.hide();
  };
  promptSubmit = () => {
    if (promptSibuk) return;
    const nilai = {};
    fields.forEach((f) => (nilai[f.key] = bacaIsian(f)));
    const hasil = o.onSubmit ? o.onSubmit(nilai) : null;
    if (hasil && typeof hasil.then === "function") {
      $("#promptError").classList.add("d-none");
      aturPromptSibuk(true, o.busyText || tt("Menyimpan…", "Saving…"));
      hasil.then(
        (galat) => {
          aturPromptSibuk(false);
          selesai(galat);
        },
        (err) => {
          console.error(err);
          aturPromptSibuk(false);
          selesai(tt("Gagal menyimpan. Coba lagi.", "Failed to save. Please try again."));
        },
      );
      return;
    }
    selesai(hasil);
  };

  /* Kursor langsung di isian pertama yang perlu diisi (yang KOSONG --
     No. urut atau satuan bawaan dilewati). Dipasang saat "shown":
     Bootstrap memindahkan fokus ke kotaknya sendiri di akhir animasi,
     jadi fokus yang dipasang lebih awal tertimpa. Kalau kotaknya sudah
     terbuka (isian diganti di tempat), tidak ada "shown" -- langsung. */
  promptFokusAwal = () => {
    promptFokusAwal = null;
    const kartu = $("#promptFields .prompt-kartu-butir");
    if (kartu) return kartu.focus();
    const aktif = document.activeElement;
    if (!aktif || !promptModalEl.contains(aktif) || !aktif.matches(ISIAN_KETIK))
      fokusIsianPertama($("#promptFields"));
  };
  const sudahTerbuka = promptModalEl.classList.contains("show");
  promptModal.show();
  if (sudahTerbuka) promptFokusAwal();
}
let promptFokusAwal = null;
let promptAksiKiri = null;

/* SELAMA JANJI onSubmit DITUNGGU: tombol Simpan berputar, seluruh
   tombol lain terkunci, dan kotaknya tidak bisa ditutup -- menutupnya
   di tengah unggahan membuat hasilnya tidak terlihat siapa pun. */
let promptSibuk = false;
function aturPromptSibuk(sibuk, teks) {
  promptSibuk = sibuk;
  const ok = $("#promptOk");
  if (sibuk) {
    ok.dataset.teks = ok.textContent;
    ok.innerHTML = `<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> ${escapeHtml(teks || "")}`;
  } else if (ok.dataset.teks != null) {
    ok.textContent = ok.dataset.teks;
    delete ok.dataset.teks;
  }
  // Yang memang sudah terkunci sebelumnya tidak ikut terbuka lagi sesudahnya
  promptModalEl.querySelectorAll("button, input, select, textarea").forEach((el) => {
    if (sibuk && !el.disabled) {
      el.disabled = true;
      el.dataset.promptSibuk = "";
    } else if (!sibuk && "promptSibuk" in el.dataset) {
      el.disabled = false;
      delete el.dataset.promptSibuk;
    }
  });
}

// Selama sibuk: tulisan di tombolnya diganti (mis. "Mengunggah foto 2/3…")
function promptSibukTeks(teks) {
  if (promptSibuk) $("#promptOk").lastChild.textContent = ` ${teks}`;
}

if (promptModalEl) {
  promptModalEl.addEventListener("shown.bs.modal", () => promptFokusAwal && promptFokusAwal());
  promptModalEl.addEventListener("hide.bs.modal", (e) => {
    if (promptSibuk) e.preventDefault();
  });
  $("#promptOk").addEventListener("click", () => promptSubmit && promptSubmit());
  // Tab: klik, atau panah kiri / kanan, Home & End (pola tablist)
  $("#promptTabs").addEventListener("click", (e) => {
    const tombol = e.target.closest("[data-prompt-tab]");
    if (tombol) bukaTabPrompt(tombol.dataset.promptTab);
  });
  $("#promptTabs").addEventListener("keydown", (e) => {
    const urut = [...$("#promptTabs").children];
    const i = urut.indexOf(e.target);
    const ke = { ArrowRight: (i + 1) % urut.length, ArrowLeft: (i - 1 + urut.length) % urut.length, Home: 0, End: urut.length - 1 }[e.key];
    if (i < 0 || ke == null) return;
    e.preventDefault();
    bukaTabPrompt(urut[ke].dataset.promptTab, true);
  });
  // Kartu pilihan: klik (atau Enter / Spasi) langsung menjawab; panah berpindah kartu
  $("#promptFields").addEventListener("click", (e) => {
    const kartu = e.target.closest("[data-kartu]");
    if (!kartu || !promptSubmit) return;
    kartu.parentElement.dataset.nilai = kartu.dataset.kartu;
    promptSubmit();
  });
  $("#promptFields").addEventListener("keydown", (e) => {
    const kartu = e.target.closest && e.target.closest("[data-kartu]");
    const arah = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!kartu || !arah) return;
    e.preventDefault();
    const semua = [...kartu.parentElement.children];
    semua[(semua.indexOf(kartu) + arah + semua.length) % semua.length].focus();
  });
  const tombolKiri = $("#promptAksiKiri");
  if (tombolKiri) {
    tombolKiri.addEventListener("click", () => {
      const fn = promptAksiKiri;
      if (!fn || promptSibuk) return;
      promptModal.hide();
      fn();
    });
  }
  // Kode yang ditekan (type "sisip") masuk di letak kursor isiannya
  promptModalEl.addEventListener("mousedown", (e) => e.target.closest("[data-sisip]") && e.preventDefault());
  promptModalEl.addEventListener("click", (e) => {
    const kode = e.target.closest("[data-sisip]");
    if (!kode) return;
    const el = $("#prompt_" + kode.dataset.sisipKe);
    el.setRangeText(kode.dataset.sisip, el.selectionStart, el.selectionEnd, "end");
    el.focus();
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  /* ENTER: ke isian berikutnya; di isian terakhir -> Simpan. Kotak
     satu isian tetap tersimpan dengan sekali Enter, kotak banyak isian
     tidak lagi tersimpan setengah jadi karena Enter di isian pertama. */
  promptModalEl.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !promptSubmit || e.isComposing) return;
    // Di kotak teks panjang, Enter adalah baris baru
    if (e.target && e.target.tagName === "TEXTAREA") return;
    /* Tombol & kotak centang menjalankan dirinya sendiri: Enter di
       tombol lepas lampiran melepas lampiran itu, bukan menyimpan --
       dan Enter di tombol Batal membatalkan. */
    if (e.target && e.target.closest && e.target.closest('button, a, input[type="checkbox"], .prompt-berkas, .prompt-foto')) return;
    e.preventDefault();
    const isian = e.target && e.target.matches && e.target.matches(ISIAN_KETIK) ? e.target : null;
    const berikut = isian && !e.ctrlKey && !e.metaKey ? isianBerikutnya(isian, $("#promptFields")) : null;
    if (berikut) fokuskan(berikut, { pilihIsi: true });
    else promptSubmit();
  });
}

/* POP-UP BERTUMPUK. Bootstrap tidak mengatur kotak yang dibuka di atas
   kotak lain -- mis. "Tambah vendor baru" atau penolakan tagihan ganda
   dari dalam pop-up Ubah Isian. Keduanya ber-z-index 1055 dan latar
   keduanya 1050: kotak di bawah tidak ikut diredupkan dan terbaca
   setara dengan kotak yang sedang menunggu jawaban. Kotak berikutnya
   dinaikkan 20 tingkat per kotak yang masih terbuka, latarnya tepat di
   bawahnya (latar ditambahkan Bootstrap sesudah event ini, jadi
   ditunggu satu microtask). Panel detail jadwal (#detailSheet, 1060) ikut
   dihitung: tanpa itu kotak yang dibuka dari dalamnya -- Dibutuhkan di
   Pabrik -- tampil di belakangnya (29 Des 2026).

   Elemen latar dipakai Bootstrap berulang kali untuk kotak yang sama:
   tingkatnya selalu ditulis ulang. Yang tertinggal dari pembukaan
   bertumpuk menutupi kotaknya sendiri saat nanti dibuka sendirian. */
document.addEventListener("show.bs.modal", (e) => {
  const kotak = e.target;
  const terbuka = [...document.querySelectorAll(".modal.show, #detailSheet.is-open")].filter((m) => m !== kotak).length;
  const z = terbuka ? 1055 + 20 * terbuka : 0;
  kotak.style.zIndex = z ? String(z) : "";
  Promise.resolve().then(() => {
    const latar = [...document.querySelectorAll(".modal-backdrop")].pop();
    if (latar) latar.style.zIndex = z ? String(z - 5) : "";
  });
});
document.addEventListener("hidden.bs.modal", (e) => {
  e.target.style.zIndex = "";
});

/* TAB BERPUTAR DI DALAM POP-UP. Perangkap fokus Bootstrap hanya
   menangkap fokus yang MASUK ke elemen halaman di luar pop-up; pop-up
   letaknya di ujung <body>, jadi Tab dari tombol terakhirnya lolos ke
   bilah alamat peramban -- dan Esc tidak lagi menutup apa pun. Di sini
   Tab di tombol terakhir kembali ke yang pertama (tombol X), Shift+Tab
   di yang pertama ke yang terakhir. Yang tersembunyi dilewati. */
const SEL_BISA_FOKUS =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
document.addEventListener("keydown", (e) => {
  if (e.key !== "Tab" || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const aktif = document.activeElement;
  const kotak = aktif && aktif.closest && aktif.closest(".modal.show");
  if (!kotak) return;
  const bisa = [...kotak.querySelectorAll(SEL_BISA_FOKUS)].filter((el) => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
  if (!bisa.length) return;
  const pertama = bisa[0];
  const terakhir = bisa[bisa.length - 1];
  if (!e.shiftKey && aktif === terakhir) {
    e.preventDefault();
    pertama.focus();
  } else if (e.shiftKey && (aktif === pertama || aktif === kotak)) {
    e.preventDefault();
    terakhir.focus();
  }
});
