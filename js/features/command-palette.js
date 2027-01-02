"use strict";

/* AKSES KEYBOARD */

const cmdkScrimEl = $("#cmdkScrim");
const cmdkInputEl = $("#cmdkInput");
const cmdkListEl = $("#cmdkList");

let cmdkCursor = 0;
let cmdkResults = [];

/* Perintah halaman ikut masuk daftar yang sama supaya tidak perlu
   diingat sebagai fitur terpisah.

   `halaman` = halaman yang dibuka perintah itu (kunci PAGE_VIEWS).
   Perintah ke halaman yang tertutup untuk peran yang sedang masuk tidak
   ditawarkan sama sekali -- lihat cmdkPerintah() dan tabel PERAN di
   session.js. Menawarkannya lalu menolak di router hanya membuang satu
   langkah pengguna. */
const CMDK_COMMANDS = [
  { type: "cmd", halaman: "form", icon: "ik:tambah", get title() { return tt("Tambah jadwal baru", "Add new schedule"); }, get hint() { return tt("Buka form kosong", "Open a blank form"); }, run: () => tambahJadwalBaru() },
  { type: "cmd", halaman: "overview", icon: "ik:dashboard", get title() { return tt("Buka Ringkasan", "Open Overview"); }, get hint() { return t("s.apa.yang.perlu.ditindak.hari.ini"); }, run: () => (location.hash = "#/ringkasan") },
  { type: "cmd", halaman: "schedule", icon: "ik:jadwal", get title() { return tt("Buka Jadwal", "Open Schedule"); }, get hint() { return tt("Daftar pengiriman", "Shipment list"); }, run: () => (location.hash = "#/") },
  /* Yang tidak mengubah data (marketing, finance) membuka halamannya
     untuk membaca riwayat -- bukan "meminta" nomor. */
  { type: "cmd", halaman: "docnum", icon: "ik:nomor", get title() { return canEdit() ? tt("Permintaan Nomor Dokumen", "Request Document Number") : tt("Buka Nomor Dokumen", "Open Document Numbers"); }, get hint() { return tt("Invoice, DO, dana, surat", "Invoice, DO, fund, letter"); }, run: () => (location.hash = "#/docnum") },
  { type: "cmd", halaman: "checker", icon: "ik:cek", get title() { return t("nav.checker"); }, get hint() { return tt("PIB/PEB, BL/AWB, manifes, COO, ISPM, fumigasi, dan asuransi", "PIB/PEB, BL/AWB, manifest, COO, ISPM, fumigation and insurance"); }, run: () => (location.hash = "#/cek") },
  { type: "cmd", halaman: "hscode", icon: "ik:hscode", get title() { return tt("Buka HS Code", "Open HS Code"); }, get hint() { return tt("Database HS Code", "HS Code database"); }, run: () => (location.hash = "#/hscode") },
  { type: "cmd", halaman: "master", icon: "ik:master", get title() { return tt("Buka Master Data", "Open Master Data"); }, get hint() { return tt("Data Customer dan Supplier", "Customer and supplier details"); }, run: () => (location.hash = "#/master") },
  { type: "cmd", halaman: "masterlist", icon: "ik:masterlist", get title() { return tt("Buka Masterlist", "Open Masterlist"); }, get hint() { return tt("Kuota fasilitas Masterlist dan pemakaiannya", "Masterlist quota and how much is used"); }, run: () => (location.hash = "#/masterlist") },
  { type: "cmd", halaman: "banding", icon: "ik:banding", get title() { return tt("Banding Quotation", "Compare Quotations"); }, get hint() { return tt("Unggah invoice, lalu bandingkan tagihannya dengan vendor lain", "Upload an invoice and compare its charges with other vendors"); }, run: () => (location.hash = "#/banding") },
  { type: "cmd", halaman: "banding", icon: "ik:hitung", get title() { return tt("Hitung Biaya Import / Export", "Import / Export Cost Calculator"); }, get hint() { return tt("Freight, biaya lokal, dan pajak sebuah kiriman", "Freight, local charges and taxes of a shipment"); }, run: () => (location.hash = "#/banding/biaya") },
  { type: "cmd", halaman: "kb", icon: "ik:kb", get title() { return tt("Buka Kawasan Berikat", "Open Bonded Zone"); }, get hint() { return tt("Dokumen BC, IT Inventory, dan koneksi CEISA", "BC documents, IT Inventory and the CEISA connection"); }, run: () => (location.hash = "#/kb") },
  { type: "cmd", halaman: "accounts", icon: "ik:akun", get title() { return tt("Kelola Akun", "Manage Accounts"); }, get hint() { return tt("Pengguna & peran", "Users & roles"); }, run: () => (location.hash = "#/akun") },
  { type: "cmd", halaman: "panduan", icon: "ik:panduan", get title() { return tt("Buka User Manual", "Open User Manual"); }, get hint() { return tt("Panduan memakai setiap halaman, langkah demi langkah", "How to use every page, step by step"); }, run: () => (location.hash = "#/panduan") },
  { type: "cmd", halaman: "schedule", icon: "ik:tukar", get title() { return tt("Ganti buku Import / Export", "Switch Import / Export book"); }, get hint() { return tt("Pindah antar mode", "Switch between modes"); }, run: () => switchMode(activeMode === "import" ? "export" : "import") },
  { type: "cmd", halaman: "schedule", icon: "ik:perhatian", get title() { return tt("Saring: perlu tindakan", "Filter: needs action"); }, get hint() { return t("s.lewat.eta.atau.delay"); }, run: () => { location.hash = "#/"; setTimeout(() => setOnlyNeedsAction(true), 60); } },
  { type: "cmd", halaman: "schedule", icon: "ik:excel", get title() { return tt("Bulk Export ke Excel", "Bulk Export to Excel"); }, get hint() { return t("s.buku.yang.sedang.aktif"); }, run: () => { location.hash = "#/"; setTimeout(() => $("#btnBulkExport").click(), 60); } },
];

/* Perintah yang boleh dijalankan peran yang sedang masuk. */
function cmdkPerintah() {
  return CMDK_COMMANDS.filter((c) => bolehBuka(c.halaman));
}

// Pencarian yang sama dengan kotak cari papan: semua data jadwal kedua buku (core/cari-jadwal.js)
const CMDK_MAKS_JADWAL = 12;
function cmdkSearchShipments(q) {
  const kata = cariKata(q);
  const out = [];
  for (const s of kata ? semuaKiriman() : []) {
    if (!cariCocok(s, kata)) continue;
    const letak = cariLetak(s, kata, [s.party, s.docNo, s.invoice]);
    out.push({
      type: "shipment",
      mode: s.mode,
      sebutan: sebutanJadwal(s),
      id: s.id,
      icon: jadwalLokal(s) ? "bi-truck" : s.transport === "udara" ? "bi-airplane" : "bi-water",
      title: dispVal(s.party),
      hint: [s.docNo, s.invoice, s.eta && fmtDate(s.eta)].filter(hasMeaningfulValue).join(" · "),
      letak: letak ? cariLetakHtml(letak) : "",
    });
    if (out.length === CMDK_MAKS_JADWAL) break;
  }
  return out;
}

function cmdkRender() {
  const q = cmdkInputEl.value.trim();
  const kapal = cmdkSearchShipments(q);
  const tersedia = cmdkPerintah();
  const perintah = q
    ? tersedia.filter((c) => (c.title + " " + c.hint).toLowerCase().includes(q.toLowerCase()))
    : tersedia;

  cmdkResults = [...kapal, ...perintah];
  if (cmdkCursor >= cmdkResults.length) cmdkCursor = 0;

  if (!cmdkResults.length) {
    cmdkListEl.innerHTML = `<div class="cmdk-empty">${tt("Tidak ada yang cocok dengan", "Nothing matches")} <span data-tanpa-judul>“${escapeHtml(q)}”</span>.</div>`;
    return;
  }

  let html = "";
  let n = 0;
  if (kapal.length) {
    html += `<div class="cmdk-group">${tt("Pengiriman", "Shipments")}</div>`;
    kapal.forEach((r) => {
      html += cmdkItemHtml(r, n++);
    });
  }
  if (perintah.length) {
    html += `<div class="cmdk-group">${tt("Perintah", "Commands")}</div>`;
    perintah.forEach((r) => {
      html += cmdkItemHtml(r, n++);
    });
  }
  cmdkListEl.innerHTML = html;

  const cur = cmdkListEl.querySelector(".is-cursor");
  if (cur) cur.scrollIntoView({ block: "nearest" });
}

function cmdkItemHtml(r, idx) {
  const tag =
    r.type === "shipment"
      ? `<span class="cmdk-item-tag cmdk-item-tag--${r.mode}">${r.sebutan}</span>`
      : "";
  return `
    <button type="button" class="cmdk-item ${idx === cmdkCursor ? "is-cursor" : ""}" data-idx="${idx}">
      <span class="cmdk-item-icon">${ikonDari(r.icon)}</span>
      <span class="cmdk-item-main">
        <span class="cmdk-item-title">${escapeHtml(r.title)}</span>
        <span class="cmdk-item-sub">${[escapeHtml(r.hint), r.letak].filter(Boolean).join(" · ")}</span>
      </span>
      ${tag}
    </button>`;
}

// `langsungEdit` dipakai Ctrl+Enter: untuk pengiriman yang sudah diketahui perlu diubah
function cmdkRun(idx, langsungEdit) {
  const r = cmdkResults[idx];
  if (!r) return;
  closeCmdk();
  if (r.type === "cmd") {
    r.run();
    return;
  }
  if (langsungEdit) {
    location.hash = "#/edit/" + encodeURIComponent(r.id); // router() berpindah buku bila perlu
    return;
  }
  // Pindah bukunya sesudah halaman yang ditinggalkan dicatat (ui/jejak.js)
  location.hash = "#/";
  setTimeout(() => {
    if (r.mode !== activeMode) switchMode(r.mode);
    openDetailView(r.id);
  }, 60);
}

/* Yang difokus sebelum palet dibuka: ke sanalah fokus kembali kalau
   palet ditutup tanpa memilih apa pun (Esc / klik di luar). */
let cmdkPemicu = null;
function openCmdk() {
  const aktif = document.activeElement;
  cmdkPemicu = aktif && aktif !== document.body ? { el: aktif, kunci: kunciFokus(aktif) } : null;
  cmdkScrimEl.hidden = false;
  requestAnimationFrame(() => cmdkScrimEl.classList.add("is-open"));
  cmdkInputEl.value = "";
  cmdkCursor = 0;
  cmdkRender();
  cmdkInputEl.focus();
}
function closeCmdk(kembalikanFokus) {
  cmdkScrimEl.classList.remove("is-open");
  setTimeout(() => (cmdkScrimEl.hidden = true), 200);
  const asal = cmdkPemicu;
  cmdkPemicu = null;
  if (!kembalikanFokus || !asal) return;
  const el = asal.el.isConnected ? asal.el : asal.kunci ? document.querySelector(asal.kunci) : null;
  if (el && tampilDiLayar(el)) fokuskan(el, { tanpaGulir: true });
}
function isCmdkOpen() {
  return cmdkScrimEl && cmdkScrimEl.classList.contains("is-open");
}

// Dua pemicu: di sidebar (desktop) dan di bilah atas ponsel
document.addEventListener("click", (e) => {
  if (e.target.closest && e.target.closest("[data-cmdk-buka]")) openCmdk();
});
cmdkScrimEl.addEventListener("click", (e) => {
  if (e.target === cmdkScrimEl) closeCmdk(true);
});
cmdkInputEl.addEventListener("input", () => {
  cmdkCursor = 0;
  cmdkRender();
});
cmdkListEl.addEventListener("click", (e) => {
  const item = e.target.closest("[data-idx]");
  if (item) cmdkRun(Number(item.dataset.idx), false);
});
cmdkInputEl.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") {
    e.preventDefault();
    cmdkCursor = Math.min(cmdkCursor + 1, cmdkResults.length - 1);
    cmdkRender();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    cmdkCursor = Math.max(cmdkCursor - 1, 0);
    cmdkRender();
  } else if (e.key === "Enter") {
    e.preventDefault();
    cmdkRun(cmdkCursor, e.ctrlKey || e.metaKey);
  } else if (e.key === "Escape") {
    e.preventDefault();
    closeCmdk(true);
  }
});

/* PINTASAN GLOBAL */
function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable
  );
}

/* KEMBALI KE ATAS -- tombol panah di pojok kanan bawah dan pintasan T.
   Yang digulir adalah yang sedang dilihat: isi panel detail kalau panel
   itu terbuka (halaman di belakangnya tertutup tirai), selain itu
   halamannya. */
function gulirKeAtas() {
  const panel = typeof isDetailOpen === "function" && isDetailOpen() ? $("#detailViewBody") : null;
  (panel || window).scrollTo({ top: 0, behavior: "smooth" });
}

document.addEventListener("keydown", (e) => {
  // Ctrl/⌘ + K berlaku di mana pun, termasuk saat sedang mengetik.
  if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
    e.preventDefault();
    isCmdkOpen() ? closeCmdk(true) : openCmdk();
    return;
  }
  if (isCmdkOpen() || isTypingTarget(e.target)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  /* Pintasan satu huruf tidak berlaku selama ada kotak dialog atau
     panel lonceng yang menunggu: fokusnya di tombol dialog, jadi N
     yang tertekan tidak boleh membuang dialog itu ke halaman lain. */
  if (document.querySelector(".modal.show")) return;
  if (typeof panelNotifTerbuka === "function" && panelNotifTerbuka()) return;

  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === "t") {
    if (e.repeat) return;
    e.preventDefault();
    gulirKeAtas();
    return;
  }
  // Selebihnya hanya untuk halaman, bukan saat panel detail menutupinya
  if (typeof isDetailOpen === "function" && isDetailOpen()) return;

  const diJadwal = !$("#viewList").classList.contains("d-none");

  if (k === "/") {
    // Kotak cari papan Jadwal, atau kotak cari User Manual selagi halamannya tampil
    const cari = diJadwal ? $("#searchInput") : $("#viewPanduan:not(.d-none) #pdCari");
    if (!cari) return;
    e.preventDefault();
    cari.focus();
    cari.select();
  } else if (k === "n") {
    /* Hanya bagi yang boleh membuka form (tabel PERAN, session.js) --
       sama dengan perintah "Tambah jadwal baru" di palet. Menawarkannya
       ke peran baca-saja cuma berujung penolakan router. */
    if (!bolehBuka("form")) return;
    e.preventDefault();
    tambahJadwalBaru();
  } else if (k === "?") {
    e.preventDefault();
    showToast(
      bolehBuka("form")
        ? t("m.pintasan.ctrl.k.cari.cepat.pencarian.n.jadwal.")
        : tt(
            "Pintasan: Ctrl+K cari cepat · / pencarian · Alt+← halaman sebelumnya · T kembali ke atas · Ctrl/Alt+PgUp/PgDn pindah tab · Ctrl+H riwayat No. Dokumen",
            "Shortcuts: Ctrl+K quick search · / search · Alt+← previous page · T back to top · Ctrl/Alt+PgUp/PgDn switch tabs · Ctrl+H Doc. Number history",
          ),
      "dark",
    );
  }
});

/* ==================================================================
   SIMPAN DENGAN PAPAN KETIK -- Ctrl / ⌘ + S

   Menekan tombol Simpan form yang sedang dibuka: form jadwal, Nomor
   Dokumen (Terbitkan Nomor / Simpan Perubahan), Name Plate, dan setiap
   kotak isian. Tombolnya ditandai data-pintasan="Mod+S", penanda yang
   sama dengan tooltipnya -- form baru cukup memberi penanda itu.

   - Kotak dialog terbuka: hanya tombol di kotak PALING ATAS. Kotak tanpa
     tombol simpan (konfirmasi, cetak) membiarkan form di baliknya.
   - Tombol milik satu bagian saja (Atur Nomor Urut, Daftarkan akun):
     data-pintasan-wadah = pembungkusnya, berlaku selama kursor di sana.
   - Sama persis dengan diklik: yang masih diketik diselesaikan dulu
     (change), pemeriksaan hak & isian wajib tetap berjalan. Tombol yang
     tersembunyi atau nonaktif dilewati, dan pintasan yang ditahan tidak
     menyimpan dua kali.
   - Tanpa tombol simpan: Ctrl+S tetap milik peramban, kecuali di halaman
     form (HALAMAN_FORM) -- di sana "simpan halaman web" hanya mengagetkan.
   ================================================================== */
const HALAMAN_FORM = new Set(["form", "docnum", "nameplate"]);

function tombolSimpanKini() {
  const tingkat = (m) => Number(m.style.zIndex) || 0;
  const kotak = [...document.querySelectorAll(".modal.show")].sort((a, b) => tingkat(a) - tingkat(b)).pop();
  if (!kotak && (isCmdkOpen() || panelNotifTerbuka() || isDetailOpen())) return null;
  const layar = kotak || $(PAGE_VIEWS[document.documentElement.dataset.halaman]);
  if (!layar) return null;
  const milikKursor = (b) => !b.dataset.pintasanWadah || b.closest(b.dataset.pintasanWadah).contains(document.activeElement);
  return [...layar.querySelectorAll('[data-pintasan^="Mod+S"]')].find((b) => !b.disabled && !b.closest("[hidden], .d-none") && tampilDiLayar(b) && milikKursor(b)) || null;
}

document.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || (e.key !== "s" && e.key !== "S")) return;
  const tombol = tombolSimpanKini();
  if (!tombol && !HALAMAN_FORM.has(document.documentElement.dataset.halaman)) return;
  e.preventDefault();
  if (!tombol || e.repeat || e.isComposing) return;
  const isian = document.activeElement;
  // Kotak bersaran membaca nomornya saat ditinggalkan (dnPasangPemilihJadwal)
  const bersaran = isian.closest(".saran-awb");
  if (bersaran) isian.dispatchEvent(new Event("change", { bubbles: true }));
  fokuskan(tombol, { tanpaGulir: true });
  tombol.click();
  // Kursor kembali ke isiannya, kecuali penyimpanannya sudah memindahkannya (isian yang kurang, dialog berikutnya)
  if (document.activeElement === tombol && !bersaran) fokuskan(isian, { tanpaGulir: true });
});

/* ==================================================================
   PINDAH TAB DENGAN PAPAN KETIK -- Ctrl + PgUp / PgDn (juga Alt)

   PgDn = tab berikutnya, PgUp = tab sebelumnya, berputar di ujungnya
   (tab terakhir -> pertama), seperti pindah tab di peramban. HANYA deret
   tab INDUK halamannya; sub-tab di dalamnya tidak ikut -- riwayat
   Pengajuan Dana (Semua / Billing / ... / Summary / Report), PR / PO,
   tab Data PIB/PEB:
     Jadwal          Semua / Berjalan / Delay / Arrived
     Nomor Dokumen   Invoice / Delivery Order / Pengajuan Dana / PO & PR /
                     Surat -- hanya yang terbuka untuk peran ini
     Form jadwal     Dokumen & Umum / Daftar Barang / Kepabeanan & Biaya /
                     Data PIB-PEB
     Cek Dokumen     PIB/PEB / BL/AWB / Manifes / COO / ISPM / ...
     Banding         Banding Quotation / Hitung Biaya
     Kawasan Berikat Kesiapan / Koneksi CEISA / Dokumen BC / IT Inventory
     Masterlist      Per baris / Per PIB
     User Manual     Bab demi bab
   Halaman tanpa deret tab tidak menahan tombolnya.

   Tabnya DIKLIK (.click()): perpindahannya persis klik tetikus, termasuk
   kursor ke isian pertama form jenis dokumen / langkah form. Fokus yang
   ikut tersembunyi bersama panel lamanya pindah ke tab yang baru menyala.
   Berlaku juga selagi mengetik; tidak saat kotak dialog, Cari Cepat,
   panel lonceng, atau panel detail menutupi halaman. Tombol yang ditahan
   tidak berputar terus (satu tekan = satu tab).

   CATATAN PERAMBAN: Chrome, Edge & Firefox mencadangkan Ctrl + PgUp / PgDn
   untuk pindah TAB PERAMBAN -- di tab peramban biasa tombol itu tidak
   pernah sampai ke halaman. Ia sampai bila aplikasi dibuka sebagai
   aplikasi terpasang (jendela sendiri) atau layar penuh (F11). Alt + PgUp
   / PgDn melakukan hal yang sama dan bekerja di mana pun.
   ================================================================== */
const TAB_PINTASAN = {
  schedule: { tombol: "#statusTab [data-status-tab]" },
  docnum: { tombol: "#docNumTabsDaftar [data-docnum-tab]" },
  form: { tombol: "#detailTabs [data-tab]" },
  checker: { tombol: "#cekMenuDaftar [data-cek-menu]" },
  banding: { tombol: "#bqTabsDaftar [data-bq-tab]" },
  kb: { tombol: "#kbTabsDaftar [data-kb-tab]" },
  master: { tombol: "#mdTabs [data-md-tab]" },
  masterlist: { tombol: "#viewMasterlist .mst-seg [data-mst-tampilan]" },
  panduan: { tombol: "#viewPanduan .pd-menu-bab" },
};

function tabPintasanTombol(halaman) {
  const atur = TAB_PINTASAN[halaman];
  if (!atur) return [];
  return [...document.querySelectorAll(atur.tombol)].filter((b) => !b.disabled && !b.closest("[hidden], .d-none"));
}

// arah: 1 = berikutnya (PgDn), -1 = sebelumnya (PgUp). Mengembalikan tab yang dipilih, atau null.
function pindahTabHalaman(arah) {
  const halaman = document.documentElement.dataset.halaman;
  const tombol = tabPintasanTombol(halaman);
  if (tombol.length < 2) return null;
  const kini = tombol.findIndex((b) => b.classList.contains("active"));
  // Belum ada yang menyala: PgDn ke tab pertama, PgUp ke tab terakhir
  const tuju = kini < 0 ? tombol[arah > 0 ? 0 : tombol.length - 1] : tombol[(kini + arah + tombol.length) % tombol.length];
  tuju.click();
  /* Fokus yang ikut tersembunyi bersama panel lamanya -- atau tidak di
     mana pun -- pindah ke tab yang baru menyala. Yang masih tampil (kotak
     cari papan, isian pertama yang baru difokus klik tab) dibiarkan. */
  const aktif = document.activeElement;
  const hilang =
    !aktif ||
    aktif === document.body ||
    !aktif.isConnected ||
    !!aktif.closest("[hidden], .d-none") ||
    (typeof tampilDiLayar === "function" && !tampilDiLayar(aktif));
  if (hilang) fokuskan(tuju, { tanpaGulir: true });
  return tuju;
}

document.addEventListener("keydown", (e) => {
  if (e.key !== "PageDown" && e.key !== "PageUp") return;
  // Ctrl + PgUp/PgDn atau Alt + PgUp/PgDn -- tanpa Shift / ⌘ (Ctrl+Shift+PgUp = pindahkan tab peramban)
  if (e.shiftKey || e.metaKey || e.ctrlKey === e.altKey) return;
  if (e.isComposing) return;
  if (isCmdkOpen() || document.querySelector(".modal.show")) return;
  if (typeof panelNotifTerbuka === "function" && panelNotifTerbuka()) return;
  if (typeof isDetailOpen === "function" && isDetailOpen()) return;
  // Tanpa deret tab yang tampil (Ringkasan, Cek sebelum diperiksa, ...): tombolnya milik peramban
  if (tabPintasanTombol(document.documentElement.dataset.halaman).length < 2) return;
  e.preventDefault();
  if (e.repeat) return;
  pindahTabHalaman(e.key === "PageDown" ? 1 : -1);
});
