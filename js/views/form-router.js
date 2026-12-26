"use strict";

/* ROUTING: form Tambah/Edit Jadwal sekarang HALAMAN PENUH (bukan modal */
// Satu-satunya tempat yang mengatur halaman mana yang tampil
const PAGE_VIEWS = {
  accounts: "#viewAccounts",
  hscode: "#viewHsCode",
  master: "#viewMaster",
  masterlist: "#viewMasterlist",
  banding: "#viewBanding",
  checker: "#viewChecker",
  overview: "#viewOverview",
  schedule: "#viewList",
  docnum: "#viewDocNum",
  nameplate: "#viewNamePlate",
  panduan: "#viewPanduan",
  form: "#viewForm",
};

/* SUB-HALAMAN: halaman yang dibuka DARI halaman lain dan berbagi izin &
   tanda menu dengan induknya -- Name Plate & Berat (#/nameplate/<id>)
   dibuka dari riwayat invoice Nomor Dokumen: siapa pun yang boleh membuka
   Nomor Dokumen boleh membukanya (bolehBuka, session.js), dan menu yang
   menyala tetap Nomor Dokumen. */
const HALAMAN_INDUK = { nameplate: "docnum" };

/* Tanda halaman aktif di menu. Di sini, bukan di modul tunda: halaman yang
   dibuka langsung dari alamatnya (atau F5) tampil sebelum modul tunda
   termuat, dan dulu yang menyala tetap "Jadwal". */
function setActivePageNav(page) {
  document.querySelectorAll("[data-page]").forEach((el) => {
    el.classList.toggle("active", el.dataset.page === page);
  });
}

function showPage(page) {
  Object.entries(PAGE_VIEWS).forEach(([key, sel]) => {
    const el = $(sel);
    if (el) el.classList.toggle("d-none", key !== page);
  });
  // Dibaca CSS (scroll-padding per halaman, base.css)
  document.documentElement.dataset.halaman = page;
  // Sidebar, bilah atas & footer disembunyikan HANYA di halaman form: saat mengisi data
  if (typeof aturKerangka === "function") aturKerangka(page !== "form");
  // Laci navigasi (ponsel) tertutup begitu halamannya berganti
  if (typeof sbTutup === "function") sbTutup(false);
  // Footer tampil BERSAMA halamannya (bukan saat layar masuk ditutup, session.js)
  const footer = $("#appFooter");
  if (footer) footer.classList.toggle("d-none", page === "form");
  // Layar pembuka yang menunggu modul tunda (hideLoginView) ditutup begitu halaman pertama tampil
  if (typeof hideBootScreen === "function") hideBootScreen();
  // Menu akun ikut ditutup saat berpindah halaman -- kalau tidak, ia
  // tetap menggantung terbuka di atas halaman yang baru.
  if (typeof tutupUserMenu === "function") tutupUserMenu();
  if (page !== "form") setActivePageNav(HALAMAN_INDUK[page] || page);
}

function showListView() {
  showPage("schedule");
}

function showOverviewView() {
  showPage("overview");
  window.scrollTo(0, 0);
  // Isi halaman disiapkan DI SINI, bukan saat aplikasi dibuka
  renderOverview();
}

function showDocNumView() {
  showPage("docnum");
  window.scrollTo(0, 0);
  // Isi halaman baru disiapkan DI SINI — bukan saat aplikasi dibuka
  if (typeof showDocNumTab === "function") {
    showDocNumTab(docNumActiveTab || DOCNUM_DEFAULT_TAB);
  }
  // Aturan Doc No (vendor yang Doc No-nya tidak dicetak) & daftar vendor dimuat ulang tiap halaman dibuka
  if (typeof fundDocNoMuat === "function") fundDocNoMuat();
  // Aturan No. Invoice (vendor yang No. Invoice-nya boleh sama) dimuat bersamanya
  if (typeof fundInvoiceMuat === "function") fundInvoiceMuat();
  // Format nomor tiap jenis dokumen (format-nomor.js)
  if (typeof formatNomorMuat === "function") formatNomorMuat();
  if (typeof fundVendorMuat === "function") fundVendorMuat();
  // Penanda tangan bawaan Pengajuan Dana & Surat Jalan (ttd-bawaan.js)
  if (typeof ttdBawaanMuat === "function") ttdBawaanMuat();
  // Daftar customer invoice & data pengisiannya (invoice-pihak.js)
  if (typeof invCustomerMuat === "function") invCustomerMuat();
  // Master Data Customer & Supplier (master-data.js; sekali saja, sesudahnya realtime)
  if (typeof masterMuat === "function") masterMuat();
  // Daftar PPJK Surat Kuasa (surat-bc.js)
  if (typeof suratPpjkMuat === "function") suratPpjkMuat();
  // Pengaturan Cetak CIPL tersimpan (cipl-atur.js)
  if (typeof ciplAturMuat === "function") ciplAturMuat();
  /* Halaman ini untuk mengisi permintaan nomor: kursor langsung di isian
     kosong pertama. Tidak di layar sentuh -- membuka halaman bukan
     berarti mau mengetik, dan papan ketiknya menutupi riwayat nomor. */
  if (!layarSentuh() && typeof docNumPanelEl === "function")
    fokusIsianPertama(docNumPanelEl(docNumActiveTab), { tanpaGulir: true });
}

function showFormView() {
  showPage("form");
  window.scrollTo(0, 0);
}

/* Form dibuka dari halaman lain untuk mengisi satu isian (Cek PIB/PEB ->
   bukaIsianJadwal, modal-fields.js): Kembali / sesudah Simpan pulang ke
   halaman itu, bukan ke daftar jadwal. */
/* TAMBAH JADWAL -- tombol, pintasan N, Cari Cepat & Ringkasan. Di buku
   Export ditanyakan dulu: Export atau Local Sale (24 Des 2026), karena
   form & daftar jadwal tertautnya (CIPL, surat jalan) berbeda. */
const ALAMAT_BARU_LOKAL = "#/new/lokal";
function tambahJadwalBaru() {
  if (activeMode !== "export" || !bolehBuka("form")) {
    location.hash = "#/new";
    return;
  }
  showPrompt({
    title: tt("Tambah Jadwal", "Add Schedule"),
    icon: "bi-calendar2-plus",
    fields: [
      {
        key: "jenis",
        type: "kartu",
        label: tt("Barangnya dijual ke mana?", "Where are the goods sold?"),
        options: [
          { value: "export", label: "Export", icon: "bi-globe2", hint: tt("Ke luar negeri, memakai PEB serta B/L atau AWB.", "Abroad, with a PEB and a B/L or AWB.") },
          { value: "lokal", label: "Local Sale", icon: "bi-truck", hint: tt("Domestik, dikirim dengan surat jalan tanpa PEB.", "Within Indonesia, sent with a delivery note and no PEB.") },
        ],
      },
    ],
    onSubmit: (v) => {
      location.hash = v.jenis === "lokal" ? ALAMAT_BARU_LOKAL : "#/new";
    },
  });
}

let kembaliSesudahForm = "";
function goBackToList() {
  const tujuan = kembaliSesudahForm || "#/";
  kembaliSesudahForm = "";
  location.hash = tujuan;
}

/* Alamat -> kunci halaman (kunci yang sama dengan PAGE_VIEWS dan dengan
   daftar `halaman` tiap peran di session.js). Alamat yang tidak dikenal
   jatuh ke Jadwal, sama seperti router(). */
const HALAMAN_HASH = {
  "#/ringkasan": "overview",
  "#/akun": "accounts",
  "#/hscode": "hscode",
  "#/master": "master",
  "#/masterlist": "masterlist",
  "#/banding": "banding",
  "#/banding/biaya": "banding",
  "#/cek": "checker",
  "#/docnum": "docnum",
  "#/new": "form",
  "#/new/lokal": "form",
};
function halamanDariHash(hash) {
  if (/^#\/edit\/.+/.test(hash)) return "form";
  if (/^#\/nameplate\/.+/.test(hash)) return "nameplate";
  if (/^#\/panduan(\/|$)/.test(hash)) return "panduan";
  return HALAMAN_HASH[hash] || "schedule";
}

function router() {
  // Form jadwal berisi perubahan yang belum disimpan: ditanyakan dulu
  if (penjagaFormMenahan()) return;
  const hash = location.hash || "#/";
  const editMatch = hash.match(/^#\/edit\/(.+)$/);

  /* SATU PENJAGA untuk semua halaman. Tautan ke halaman yang tertutup
     memang sudah disembunyikan, tapi alamatnya bisa diketik langsung.

     Siapa boleh membuka apa ada di tabel PERAN (session.js): viewer &
     marketing boleh membuka HS Code dan Ringkasan untuk
     MEMBACA (yang mengubah data di sana disembunyikan lewat
     body.is-viewer dan ditolak requireEdit() serta RLS); finance hanya
     Jadwal, Nomor Dokumen & Masterlist; form jadwal dan Akun khusus
     EXIM.

     Dilempar balik ke Jadwal -- satu-satunya halaman yang terbuka untuk
     semua peran, jadi lemparannya tidak mungkin berputar. */
  const halaman = halamanDariHash(hash);
  // Membuka form dari daftar: posisi gulirnya diingat; halaman lain melupakannya
  if (halaman === "form") catatPosisiDaftar();
  else if (halaman !== "schedule") posisiDaftarSebelumForm = null;
  if (halaman !== "form") kembaliSesudahForm = "";
  if (!bolehBuka(halaman)) {
    showToast(
      halaman === "form"
        ? t("m.hanya.peran.exim.yang.boleh.mengubah.jadwal")
        : halaman === "accounts"
          ? t("m.halaman.kelola.akun.hanya.untuk.peran.exim")
          : tt("Halaman ini tidak tersedia untuk peran Anda.", "This page is not available for your role."),
      "danger",
    );
    location.hash = "#/";
    return;
  }

  /* Halaman dari MODUL TUNDA (js/core/modul.js) menunggu modulnya --
     biasanya sudah siap: dimuat di latar sejak aplikasi dibuka (User Manual:
     begitu halamannya dibuka pertama kali). Halaman
     yang sedang tampil dibiarkan sampai siap; router dijalankan ulang
     untuk alamat yang BERLAKU saat itu (pengguna bisa sudah pindah). */
  const muatModul = pemuatModulHalaman(halaman);
  if (muatModul) {
    muatModul().then(
      () => {
        if (halamanDariHash(location.hash || "#/") === halaman) router();
      },
      () => {
        // Layar pembuka yang menunggu modulnya ditutup supaya pesannya terbaca
        if (typeof hideBootScreen === "function") hideBootScreen();
        modulTundaGagal();
      },
    );
    return;
  }

  // Ringkasan harian
  if (hash === "#/ringkasan") {
    showOverviewView();
    return;
  }

  if (hash === "#/akun") {
    showAccountView();
    return;
  }

  /* Database HS Code. Mencari HS Code adalah bagian dari membaca
     jadwal, dan RLS-nya memang mengizinkan SELECT untuk semua peran
     (lihat migration-hs-code-database.sql). Menambah/mengubah/menghapus
     dijaga di tombolnya sendiri lewat requireEdit(), dan di database
     lewat RLS. */
  if (hash === "#/hscode") {
    showHsCodeView();
    return;
  }

  // Master Data: Customer & Supplier
  if (hash === "#/master") {
    showMasterView();
    return;
  }

  // Masterlist: kuota fasilitas & realisasinya
  if (hash === "#/masterlist") {
    showMasterlistView();
    return;
  }

  // Banding Quotation: invoice vendor vs semua invoice yang sudah diinput, & tab Hitung Biaya (khusus EXIM)
  if (halaman === "banding") {
    showBandingView(hash === "#/banding/biaya" ? "biaya" : "banding");
    return;
  }

  // User Manual: terbuka untuk semua peran
  if (halaman === "panduan") {
    showPanduanView(hash);
    return;
  }

  // Cek PIB/PEB: CIPL vs draft CEISA, dibantu data jadwal (khusus EXIM)
  if (hash === "#/cek") {
    showCheckerView();
    return;
  }

  // Name Plate & Berat per box sebuah invoice Kumho (views/name-plate-view.js)
  const npMatch = hash.match(/^#\/nameplate\/(.+)$/);
  if (npMatch) {
    if (typeof bukaHalamanNamePlate === "function") bukaHalamanNamePlate(decodeURIComponent(npMatch[1]));
    return;
  }

  // Permintaan Nomor Dokumen
  if (hash === "#/docnum") {
    showDocNumView();
    // Pilihan jadwal Export (Surat Jalan, CIPL) & Import (Surat bea cukai)
    if (typeof isiPilihanJadwal === "function") isiPilihanJadwal();
    return;
  }

  // Tambah Jadwal; "/lokal" = jadwal Local Sale di buku Export (tambahJadwalBaru)
  if (hash === "#/new" || hash === ALAMAT_BARU_LOKAL) {
    const lokal = hash === ALAMAT_BARU_LOKAL;
    if (lokal && activeMode !== "export") switchMode("export");
    renderFormPage(null, lokal);
    return;
  }

  // Edit Jadwal
  if (editMatch) {
    const id = decodeURIComponent(editMatch[1]);

    // Jika data ada di mode lain, pindahkan mode terlebih dahulu
    if (!currentList().some((x) => x.id === id)) {
      const otherMode = activeMode === "import" ? "export" : "import";

      if (data[otherMode].some((x) => x.id === id)) {
        switchMode(otherMode);
      }
    }

    if (!currentList().some((x) => x.id === id)) {
      /* BELUM DIMUAT != TIDAK ADA.

         Saat halaman baru dibuka, router() jalan sebelum jadwalnya
         selesai diambil dari database. Melempar balik ke dashboard di
         sini membuat memuat ulang halaman saat mengubah jadwal selalu
         membuang halamannya.

         Daftar ditampilkan dulu (lengkap dengan kerangka muatnya) dan
         alamatnya dibiarkan apa adanya; initApp() memanggil router()
         sekali lagi begitu datanya sampai, dan saat itu formnya
         terbuka. Kalau ternyata id-nya memang tidak ada, panggilan
         kedua itulah yang melempar balik. */
      if (typeof shipmentsLoaded !== "undefined" && !shipmentsLoaded) {
        showListView();
        return;
      }
      location.hash = "#/";
      return;
    }

    renderFormPage(id);
    return;
  }

  // Dashboard -- kembali dari form: ke posisi gulir sebelum form dibuka
  showListView();
  render();
  pulihkanPosisiDaftar();
}

// Jalankan router ketika URL berubah
window.addEventListener("hashchange", router);

/* Panggilan router KEDUA, sesudah data dimuat (initApp, masuk). Daftar
   jadwal sudah digambar loadShipments() -- digambar ulang hanya membuang
   waktu, dan kalau muatnya gagal, layar "Data tidak bisa dimuat" tertimpa
   daftar kosong. Halaman lain (#/edit/<id>, Ringkasan, ...) baru bisa
   lengkap sekarang. */
function routerSesudahMuat() {
  if (halamanDariHash(location.hash || "#/") !== "schedule") router();
}

// "12 BOX" <-> kotak angka + kotak satuan.
/* Satu isian: angka & satuan ditulis apa adanya ("4 BOX"). */
/* Nilai pungutan untuk ditampilkan di form. Berbeda dari
   formatNumberValue() hanya pada satu hal: nol tetap ditulis "0".

   Jadwal BARU tetap mulai kosong — nilainya undefined/null, bukan 0. */
function nilaiPungutan(v) {
  if (v === 0) return "0";
  return formatNumberValue(v);
}

function setPackageFields(raw) {
  $("#fPackage").value = String(raw || "").trim();
  autoSizePackageFooter();
}
function autoSizePackageFooter() {
  autoSizeInput($("#fPackage"), 92, 210);
}
// Tanpa listener ini lebar kotak hanya dihitung saat form dibuka
$("#fPackage").addEventListener("input", autoSizePackageFooter);

/* Satu isian sekarang — dibiarkan sebagai fungsi supaya pemanggilnya
   tidak perlu ikut berubah. */
function joinPackageFields() {
  return $("#fPackage").value.trim();
}

/* LABEL FORM PER BUKU -- Import & Export memakai kotak yang SAMA
   dengan nama berbeda: "Tanggal In Factory" di Import adalah "Tanggal
   Stuffing" di Export, "No. SPPB" adalah "No. PEB", dan seterusnya.

   Dipisah jadi fungsi karena dipanggil DUA tempat: saat form dibuka,
   dan saat bahasa diganti (setLang). Tanpa panggilan kedua, ganti
   bahasa selagi form Export terbuka menimpa label-label ini dengan
   terjemahan tetap di HTML -- yang ditulis untuk Import -- sehingga form
   Export tiba-tiba berlabel "No. SPPB" dan "Tanggal In Factory". */
function terapkanLabelForm() {
  const lbl = ML();
  $("#lblDocNo").textContent = lbl.docNo;
  $("#fDocNo").placeholder = activeMode === "export" ? tt("Nomor PEB", "PEB number") : t("ph.nomor.sppb");
  $("#lblDocDate").textContent = lbl.docDate;
  $("#lblParty").textContent = lbl.party;
  $("#lblFactoryDate").textContent = lbl.factoryDate;
  $("#lblFactoryTime").textContent = lbl.factoryTime;
  $("#lblOrigin").textContent = lbl.origin;
  $("#lblDestination").textContent = lbl.destination;
  $("#lblActual").textContent = lbl.actual;
  $("#dutySection").classList.toggle("d-none", !lbl.showDuty);
  // Label & isian menurut Export / Local Sale (jenis-jual.js), berikut judul formnya
  terapkanJenisJualForm();
}
function tulisJudulForm() {
  const lbl = ML();
  const lokal = formLokal();
  $("#modalTitle").textContent = $("#fId").value
    ? lokal ? tt("Edit Jadwal Local Sale", "Edit Local Sale Schedule") : lbl.modalTitleEdit
    : lokal ? tt("Tambah Jadwal Local Sale", "Add Local Sale Schedule") : lbl.modalTitleNew;
}

/* JADWAL YANG SEDANG DIUBAH, DIUBAH JUGA OLEH PENGGUNA LAIN (pembaruan
   realtime, js/data/realtime.js). Isian form TIDAK ditimpa -- yang sedang
   diketik tetap di tempatnya; pemberitahuan di atas form menyebutnya,
   dengan tombol untuk memuat versi terbarunya. Jadwal yang sudah dihapus
   tidak bisa disimpan lagi -- itu yang disebut. */
function tandaiFormDiubahLain(id, dihapus) {
  const ket = $("#formRemoteKet");
  if (!ket) return;
  ket.dataset.id = id;
  $("#formRemoteTeks").innerHTML = dihapus
    ? tt("<b>Jadwal ini baru saja dihapus pengguna lain.</b> Isian di form ini tidak bisa disimpan lagi.",
        "<b>Another user just deleted this schedule.</b> This form can no longer be saved.")
    : simpanAtomikAktif()
      ? tt("<b>Jadwal ini baru saja diubah pengguna lain.</b> Saat disimpan, perubahan mereka tetap dipertahankan. Isian yang sama-sama diubah akan ditanyakan dulu.",
          "<b>Another user just changed this schedule.</b> Their changes are kept when you save. You are asked first about fields you both changed.")
      : tt("<b>Jadwal ini baru saja diubah pengguna lain.</b> Form ini belum memuat perubahannya. Kalau disimpan, isian di form ini yang dipakai.",
          "<b>Another user just changed this schedule.</b> This form does not show those changes yet. If you save, this form's entries are used.");
  $("#btnFormRemoteMuat").hidden = !!dihapus;
  ket.classList.remove("d-none");
}
function lepasTandaFormDiubahLain() {
  const ket = $("#formRemoteKet");
  if (ket) ket.classList.add("d-none");
}

// simpan_jadwal sudah terpasang di database (data/api.js, data/skema.js)?
const simpanAtomikAktif = () =>
  (typeof rpcSimpanJadwalAda !== "undefined" && rpcSimpanJadwalAda === true) ||
  (typeof skemaDb !== "undefined" && skemaDb.atomik === true && (typeof rpcSimpanJadwalAda === "undefined" || rpcSimpanJadwalAda !== false));

/* ------------------------------------------------------------------
   ISI FORM SAAT DIBUKA (audit 6 Des 2026, F-04 & UI/UX #3)

   Dicatat sekali tiap form dibuka (renderFormPage), lalu dipakai dua hal:
   1. Penjaga "perubahan belum disimpan" -- isian sekarang vs saat dibuka.
   2. Simpanan yang BENTROK (simpan_jadwal menjawab "bentrok"): isian
      form & isi database saat dibuka jadi pembanding gabungan per kolom
      (gabungSimpanBentrok, gabung-jadwal.js), dan `versi` yang dikirim.
------------------------------------------------------------------ */
let asalForm = null; // { id, versi, baris, sidik, jumlah, barisDb, sidikDb }
let formDisentuh = false; // pengguna sudah mengetik / mengklik di form ini (bukan isian otomatis)
let alamatFormTerbuka = ""; // #/new atau #/edit/<id> form yang sedang dibuka
let lewatiPenjagaForm = false;

function potretForm() {
  const routeType = $("#fRouteType").value;
  // Saringan yang sama dengan tombol Simpan (barang bernama, terminal terisi)
  const barangIsi = draftItems.filter((it) => String(it.namaBarang || "").trim() !== "");
  const transitIsi = routeType === "transit" ? draftStops.filter((st) => String(st.terminal || "").trim() !== "") : [];
  const { payload, barangSimpan } = susunPayloadForm(barangIsi, routeType);
  const id = $("#fId").value || null;
  return {
    baris: shipmentToRow(payload, activeMode),
    sidik: sidikIsiJadwal(barangSimpan, transitIsi, id),
    jumlah: { barang: barangSimpan.length, transit: transitIsi.length },
  };
}

function catatAsalForm(id) {
  formDisentuh = false;
  alamatFormTerbuka = location.hash || "";
  try {
    const s = id ? currentList().find((x) => x.id === id) : null;
    asalForm = Object.assign(potretForm(), {
      id: id || null,
      versi: s && s.versi != null ? s.versi : null,
      barisDb: s ? shipmentToRow(s, s.mode) : null,
      sidikDb: s ? sidikIsiJadwal(s.items, s.routeStops, s.id) : null,
    });
  } catch (e) {
    console.error(e);
    asalForm = null;
  }
}

/* Isian berbeda dengan saat dibuka DAN pengguna memang sudah mengisi /
   mengklik sesuatu di form -- isian yang terisi otomatis sesudah form
   terbuka (data latar) saja tidak dihitung. */
function formBelumDisimpan() {
  if (!asalForm || !formDisentuh || !alamatFormTerbuka) return false;
  if ((document.documentElement.dataset.halaman || "") !== "form") return false;
  if (typeof canEdit === "function" && !canEdit()) return false;
  try {
    const p = potretForm();
    return sidikNilaiKolom(p.baris) !== sidikNilaiKolom(asalForm.baris) || p.sidik.barang !== asalForm.sidik.barang || p.sidik.transit !== asalForm.sidik.transit;
  } catch (e) {
    console.error(e);
    return false;
  }
}
// Sesudah tersimpan / keluar akun: tidak ada lagi yang perlu dijaga
function lepasPenjagaForm() {
  alamatFormTerbuka = "";
  formDisentuh = false;
}

["input", "change", "drop"].forEach((jenis) =>
  $("#viewForm").addEventListener(jenis, (e) => {
    if (e.isTrusted) formDisentuh = true;
  }, true),
);
$("#viewForm").addEventListener("click", (e) => {
  if (e.isTrusted && e.target.closest && e.target.closest("button, [role='button'], input[type='checkbox'], input[type='radio']")) formDisentuh = true;
}, true);

/* PENJAGA MENINGGALKAN FORM. Dipanggil router() paling awal: alamat
   sudah berganti (menu, tombol Kembali peramban, Batal) padahal form
   berisi perubahan yang belum disimpan -> alamatnya dikembalikan TANPA
   menggambar ulang form (history.replaceState tidak memicu hashchange),
   lalu ditanyakan. Tinggalkan -> pindah ke alamat tujuan. */
function penjagaFormMenahan() {
  const hash = location.hash || "#/";
  if (!alamatFormTerbuka || hash === alamatFormTerbuka) return false;
  if (lewatiPenjagaForm || !formBelumDisimpan()) {
    lewatiPenjagaForm = false;
    lepasPenjagaForm();
    return false;
  }
  try {
    history.replaceState(history.state, "", alamatFormTerbuka);
  } catch (e) {
    /* tanpa riwayat (berkas lokal): halaman tetap form */
  }
  showConfirm(
    tt("Isian di form jadwal ini belum disimpan. Kalau ditinggalkan, perubahannya hilang.",
      "This schedule form has unsaved changes. If you leave, they are lost."),
    () => {
      lewatiPenjagaForm = true;
      location.hash = hash;
    },
    {
      title: tt("Tinggalkan Tanpa Menyimpan?", "Leave Without Saving?"),
      confirmText: tt("Tinggalkan", "Leave"),
      cancelText: tt("Tetap di Sini", "Stay Here"),
      tone: "warning",
      icon: "bi-exclamation-triangle-fill",
    },
  );
  return true;
}
// Menutup / memuat ulang tab peramban: pertanyaan bawaan peramban
window.addEventListener("beforeunload", (e) => {
  if (!formBelumDisimpan()) return;
  e.preventDefault();
  e.returnValue = "";
});

/* ------------------------------------------------------------------
   SIMPANAN BENTROK (updateShipmentRecord -> opsi.saatBentrok)

   Isi terbaru dari database digabung per kolom dengan isian form.
   Tidak ada isian yang sama-sama diubah: langsung disimpan, perubahan
   orang lain di isian lain tetap. Ada: ditanyakan dulu -- "Simpan Isian
   Saya" menimpa HANYA isian yang bentrok itu.
------------------------------------------------------------------ */
function pesanBentrok(bentrok, nama, pada, mode) {
  const nilai = (b, sisi) =>
    b.kolom === "items" || b.kolom === "routeStops"
      ? b.kolom === "items"
        ? tt(`${b[sisi]} barang`, `${b[sisi]} item${b[sisi] === 1 ? "" : "s"}`)
        : tt(`${b[sisi]} terminal`, `${b[sisi]} terminal${b[sisi] === 1 ? "" : "s"}`)
      : nilaiKolomTampil(b.kolom, b[sisi]);
  const waktu = pada ? ` (${fmtWaktuJadwal(pada)})` : "";
  return {
    teks: tt(`${nama} menyimpan jadwal ini${waktu} setelah Anda membuka formnya. Isian ini sama-sama diubah:`,
      `${nama} saved this schedule${waktu} after you opened the form. You both changed these fields:`),
    tabel: {
      kepala: [tt("Isian", "Field"), tt("Isian Anda", "Your Entry"), nama],
      baris: bentrok.map((b) => [labelKolomJadwal(b.kolom, mode), nilai(b, "saya"), nilai(b, "mereka")]),
    },
    catatan: tt(`Perubahan ${nama} di isian lain tetap dipertahankan.`, `${nama}'s changes to other fields are kept.`),
  };
}

function saatSimpanBentrok(hasil, ctx, laporan) {
  const sKini = rowToShipment(hasil.jadwal);
  const a = asalForm || {};
  const g = gabungSimpanBentrok({
    saya: ctx.baris,
    asalForm: a.baris || {},
    kini: shipmentToRow(sKini, sKini.mode),
    asalDb: a.barisDb || {},
    sidik: {
      saya: ctx.sidik,
      asalForm: a.sidik || {},
      kini: sidikIsiJadwal(sKini.items, sKini.routeStops, sKini.id),
      asalDb: a.sidikDb || {},
    },
    jumlah: {
      barang: { saya: ctx.jumlah.barang, kini: sKini.items.length },
      transit: { saya: ctx.jumlah.transit, kini: sKini.routeStops.length },
    },
  });
  /* Progres dokumen hasil impor di form ini DIGABUNG ke progres terbaru
     (gabungProgresImpor, doc-steps.js) -- bukan ditanyakan. */
  if ("doc_progress" in ctx.baris && typeof progresSimpanFormKe === "function") {
    const p = progresSimpanFormKe(sKini);
    if (p) {
      g.baris.doc_progress = p;
      g.bentrok = g.bentrok.filter((b) => b.kolom !== "doc_progress");
      g.ikutMereka = g.ikutMereka.filter((k) => k !== "doc_progress");
    }
  }
  /* Isi terbaru langsung dipasang di data aplikasi (tanpa menulis apa pun):
     "Muat versi terbaru" sesudah Tinjau Dulu memuat isi ini, walau kabar
     realtime-nya belum tiba. */
  const daftar = typeof data !== "undefined" && data ? data[sKini.mode] : null;
  const ke = daftar ? daftar.findIndex((x) => String(x.id) === String(sKini.id)) : -1;
  if (ke >= 0) {
    daftar[ke] = sKini;
    if (typeof selaraskanPrediksi === "function") selaraskanPrediksi();
  }
  const nama = hasil.jadwal.updated_by_nama || tt("Pengguna lain", "Another user");
  laporan.nama = nama;
  laporan.ikutMereka = g.ikutMereka;
  laporan.mode = sKini.mode;
  if (!g.bentrok.length) return Promise.resolve(g);
  return new Promise((selesai) => {
    let beres = false;
    const putus = (x) => {
      if (beres) return;
      beres = true;
      selesai(x);
    };
    // Ditutup lewat X / Esc / klik di luar = batal
    if (typeof confirmModalEl !== "undefined" && confirmModalEl) confirmModalEl.addEventListener("hidden.bs.modal", () => putus(null), { once: true });
    showConfirm(pesanBentrok(g.bentrok, nama, hasil.jadwal.updated_at, sKini.mode), () => putus(g), {
      title: tt("Jadwal Ini Baru Diubah", "This Schedule Was Just Changed"),
      confirmText: tt("Simpan Isian Saya", "Save My Entries"),
      cancelText: tt("Tinjau Dulu", "Review First"),
      onCancel: () => putus(null),
      tone: "warning",
      icon: "bi-people-fill",
    });
  });
}
$("#btnFormRemoteMuat")?.addEventListener("click", () => {
  const ket = $("#formRemoteKet");
  const id = ket && ket.dataset.id;
  if (!id || !currentList().some((x) => String(x.id) === String(id))) return lepasTandaFormDiubahLain();
  renderFormPage(currentList().find((x) => String(x.id) === String(id)).id);
  showToast(tt("Form dimuat ulang dengan versi terbaru jadwal ini.", "The form was reloaded with the latest version of this schedule."), "success");
});

function renderFormPage(id, lokal) {
  lepasTandaFormDiubahLain();
  // Riwayat "field ini diisi oleh sumber mana" direset tiap form dibuka (pembaca dokumen = modul tunda)
  if (typeof resetImportFieldOrigins === "function") resetImportFieldOrigins();
  if (typeof masterMuat === "function") masterMuat(); // nama perusahaan & datanya (master-data.js)
  // Dropdown status hanya menampilkan status yang berlaku di section ini (requirement D)
  const curStatus = id
    ? (currentList().find((x) => x.id === id) || {}).status || "process"
    : "process";
  $("#fStatus").innerHTML = statusOptionsHtml(activeMode, curStatus);
  $("#importNotesBox").classList.add("d-none");
  $("#importNotesSummary").innerHTML = "";
  $("#importNotesList").innerHTML = "";
  terapkanLabelForm();

  // Total Package (foot-package, sebelah Total Qty/Netto/Bruto/Nilai)
  const isImport = activeMode === "import";
  /* Import: terjumlah otomatis dari kolom Kemasan tiap barang, jadi
     dikunci. Export: diisi manual. */
  $("#fPackage").readOnly = isImport;
  $("#fPackage").placeholder = isImport ? tt("Terjumlah otomatis", "Summed automatically") : tt("mis. 4 BOX", "e.g. 4 BOX");
  $("#fPackage").title = isImport
    ? t("v.otomatis.dari.total.jumlah.kemasan.semua.baran")
    : "";

  // Kolom CBM (th tabel barang + Total CBM di footer) cuma relevan di Export
  $$(".cbm-col-static").forEach((el) =>
    el.classList.toggle("d-none", isImport),
  );

  $$("#detailTabs .nav-link").forEach((b, i) =>
    b.classList.toggle("active", i === 0),
  );
  $$(".tab-pane").forEach((p, i) => p.classList.toggle("d-none", i !== 0));
  syncFormStep();

  /* Invoice & Packing List: baris ke-1 di isian tetapnya, ke-2 dst. di
     invoice-form.js (bukaInvoiceForm, sesudah tabel barang digambar).
     Kolom lama invoice berisi ringkasan "A, B" -- yang ditulis ke kotak
     baris ke-1 hanya invoice pertama. */
  let dokInvoiceDibuka = [];
  if (id) {
    const s = currentList().find((x) => x.id === id);
    dokInvoiceDibuka = dokInvoiceJadwal(s);
    const invoice1 = dokInvoiceDibuka[0] || {};
    $("#fId").value = s.id;
    $("#fDocNo").value = s.docNo || "";
    $("#fDocDate").value = s.docDate || "";
    $("#fNoAju").value = s.noAju || "";
    $("#fParty").value = s.party || "";
    $("#fInvoice").value = invoice1.nomor || "";
    $("#fInvoiceDate").value = invoice1.tanggal || "";
    $("#fMasterBL").value = s.masterBL || "";
    $("#fMasterBLDate").value = s.masterBLDate || "";
    $("#fHouseBL").value = s.houseBL || "";
    $("#fHouseBLDate").value = s.houseBLDate || "";
    $("#fFactoryDate").value = s.factoryDate || "";
    $("#fFactoryTime").value = s.factoryTime || "";
    $("#fForwarder").value = s.forwarder || "";
    $("#fForwarderPic").value = s.forwarderPic || "";
    $("#fTransport").value = s.transport || "laut";
    // Moda otomatis dari Vessel / Flight (moda-otomatis.js): pilihan tangan form sebelumnya dilepas
    if (typeof modaOtomatisMulai === "function") modaOtomatisMulai();
    // Negara Asal barang ikut negara tab Dokumen (item-table.js): mulai dari jadwal ini
    if (typeof negaraDokumenMulai === "function") negaraDokumenMulai();
    $("#fVessel").value = s.vessel || "";
    $("#fVoyage").value = s.voyage || "";
    $("#fContainer").value = s.container || "";
    $("#fSeal").value = s.seal || "";
    $("#fContainerType").value = kodeTipeKontainer(s.containerType);
    $("#fVehicleNo").value = s.vehicleNo || "";
    $("#fMuatan").value = s.muatan || "";
    $("#fOrigin").value = s.origin || "";
    $("#fDestination").value = s.destination || "";
    $("#fEtd").value = s.etd || "";
    $("#fEta").value = s.eta || "";
    $("#fEtdTime").value = s.etdTime || "";
    $("#fEtaTime").value = s.etaTime || "";
    $("#fEtaUpdate").value = s.etaUpdate || "";
    $("#fEtdUpdate").value = s.etdUpdate || "";
    $("#fActual").value = s.actual || "";
    $("#fNeededDate").value = s.neededDate || "";
    $("#fStatus").value = s.status || "process";
    draftNotesLog = normalizeNotesLog(s.notesLog, s.notes);
    $("#fIncoterm").value = s.incoterm || "FOB";
    $("#fFreight").value = formatNumberValue(s.freight);
    $("#fInsurance").value = formatNumberValue(s.insurance);
    $("#fNdpbm").value = formatNumberValue(s.ndpbm);
    /* NOL DITULIS APA ADANYA, tidak dikosongkan.

       formatNumberValue(0) mengembalikan string kosong — masuk akal
       untuk kolom biasa, fatal untuk ketiga kolom ini: kotak kosong
       berarti "belum diisi", dan yang belum diisi akan diisi ulang
       otomatis. Akibatnya PPH yang sengaja disetel 0 kembali terisi
       tiap jadwal dibuka.

       Nol yang disengaja dan kotak yang belum pernah disentuh harus
       bisa dibedakan; hanya yang kedua yang boleh diisi mesin. */
    // BM tersimpan sebelum aturan pembulatan (mis. dari draft CEISA) ikut dibulatkan
    $("#fBM").value = nilaiPungutan(bulatkanBm(s.bm));
    $("#fPPN").value = nilaiPungutan(s.ppn);
    $("#fPPH").value = nilaiPungutan(s.pph);
    draftDokPelengkap = rapikanDokPelengkap(dokPelengkapJadwal(s));
    // Packing List di Data PIB/PEB tersimpan sebagai ringkasan semua invoice: kotaknya = PL invoice pertama
    draftDataPabean = rapikanDataPabean(
      Object.assign({}, s.dataPabean, { packingListNomor: invoice1.pl || "", packingListTanggal: invoice1.plTanggal || "" }),
    );
    setPackageFields(s.package || "");
    $("#fRouteType").value = s.routeType || "direct";
    draftItems = JSON.parse(
      JSON.stringify(s.items && s.items.length ? s.items : [newItem()]),
    );
    // Goods Category tersimpan tidak diganti berkas impor (jenis-hs.js)
    draftItems.forEach((it) => (it._jenisManual = "simpan"));
    /* Tarif BM per barang (tarif-hs.js): tarif jadwal lama (kolom
       `tarif`, sebelum tarifnya per barang) turun ke barang yang belum
       bertarif. Sidik tetap dari data TERSIMPAN (s.items), jadi barang
       yang baru menerima tarifnya ikut ditulis saat disimpan. */
    if (s.mode !== "export") siapkanTarifBarangForm(draftItems, s.tarif);
    draftStops = JSON.parse(JSON.stringify(s.routeStops || []));
    sidikAsalForm = sidikIsiJadwal(s.items, s.routeStops, s.id);
    isiJenisJualForm(s);
  } else {
    $("#fId").value = "";
    [
      "fDocNo",
      "fDocDate",
      "fNoAju",
      "fParty",
      "fInvoice",
      "fInvoiceDate",
      "fMasterBL",
      "fMasterBLDate",
      "fHouseBL",
      "fHouseBLDate",
      "fFactoryDate",
      "fFactoryTime",
      "fForwarder",
      "fForwarderPic",
      "fVessel",
      "fVoyage",
      "fContainer",
      "fSeal",
      "fContainerType",
      "fVehicleNo",
      "fOrigin",
      "fDestination",
      "fEtd",
      "fEta",
      "fEtaUpdate",
      "fEtdUpdate",
      "fActual",
      "fNeededDate",
      "fFreight",
      "fInsurance",
      "fNdpbm",
      "fBM",
      "fPPN",
      "fPPH",
      "fPackage",
    ].forEach((fid) => ($("#" + fid).value = ""));
    $("#fMuatan").value = "";
    $("#fTransport").value = "laut";
    if (typeof modaOtomatisMulai === "function") modaOtomatisMulai();
    if (typeof negaraDokumenMulai === "function") negaraDokumenMulai();
    $("#fStatus").value = "process";
    $("#fIncoterm").value = "FOB";
    $("#fRouteType").value = "direct";
    draftItems = [newItem()];
    draftNotesLog = [];
    draftStops = [];
    sidikAsalForm = null;
    draftDokPelengkap = dokPelengkapKosong();
    draftDataPabean = {};
    isiJenisJualForm(null, lokal);
  }
  /* Bea & Pajak Impor otomatis atau manual -- ditentukan SEBELUM apa pun
     menghitung ulang (renderItemTable di bawah memanggil recalcCustoms).
     Dulu ditentukan sesudahnya: penanda form SEBELUMNYA yang masih
     menempel membuat angka tersimpan (mis. dari PIB) tertimpa hitungan. */
  initAutoDutyFlags();
  // Lampiran yang dilepas & progres hasil impor milik form sebelumnya dibuang
  berkasDilepasForm = [];
  resetProgresImporForm();
  terapkanJenisJualForm(); // termasuk label moda (applyTransportLabels)
  applyDelayFieldVisibility();
  resetSelarasTiba();
  tandaiTanggalBlTersimpan();
  /* "CONSIGNEE NOTE" yang tersimpan tetap dikelola otomatis selama
     syaratnya masih berlaku (modal-fields.js) -- dibaca SEBELUM
     recalcCustoms() di bawah, yang memeriksa syarat itu lagi. */
  if (typeof tandaiAjuConsigneeNoteTersimpan === "function") tandaiAjuConsigneeNoteTersimpan();
  // Export: Tanggal PEB yang kosong / sama dengan tanggal nomor ajunya ikut nomor aju (modal-fields.js)
  if (typeof tandaiTanggalPebDariAju === "function") tandaiTanggalPebDariAju();
  /* Mesin prediksi disiapkan SETELAH seluruh isian terpasang: ia membaca
     ETD, moda, muatan, rute, dan progres dokumen sekaligus. Dipanggil
     lebih awal, ia akan menghitung dari form yang masih kosong. */
  if (typeof initPredictionForm === "function") {
    initPredictionForm(id ? currentList().find((x) => x.id === id) : null);
  }
  renderNotesTimeline();
  autoSizePackageFooter();
  $("#fNoteDraft").value = "";
  renderItemTable();
  renderDokPelengkapForm();
  // Invoice & Packing List ke-2 dst. + barang tiap invoice (invoice-form.js)
  bukaInvoiceForm(dokInvoiceDibuka);
  // Data PIB/PEB: nilai bawaan diisikan sesudah moda & Supplier/Customer terpasang
  bukaDataPabeanForm();
  siapkanPihakJadwal();
  // SKB PPh bawaan terbaru (pengguna lain bisa saja sudah menggantinya) -- tidak ditunggu (skb-bawaan.js)
  if (typeof skbBawaanMuat === "function") skbBawaanMuat();
  // No. & Tanggal Packing List baru terisi di atas: pasangan Invoice / Packing List ditandai sekarang
  tandaiPasanganTersimpan(PASANGAN_CI_PL);
  renderRouteStopsUI();
  recalcCustoms();
  syncAffixState();
  syncFormValidity();
  // Nomor yang sudah dipakai jadwal lain langsung ditandai (cek-duplikat.js)
  if (typeof periksaNomorGandaForm === "function") periksaNomorGandaForm();
  // Keterangan kurs terbaru di bawah NDPBM -- hanya keterangan, kotaknya tidak disentuh (kurs-sync.js)
  if (typeof kursSyncMulai === "function") kursSyncMulai();
  showFormView();
  // Isi form saat dibuka: pembanding perubahan yang belum disimpan & simpanan yang bentrok
  catatAsalForm(id);
  /* SIAP MENGETIK. Jadwal baru: kursor langsung di isian kosong pertama.
     Mengubah jadwal: isian pertama -- tapi tidak di layar sentuh, di
     sana papan ketiknya akan menutupi form padahal yang ingin diubah
     belum tentu isian pertama. */
  if (!id || !layarSentuh()) fokusIsianPertama($('.tab-pane[data-tabpane="umum"]'), { pertama: !!id, tanpaGulir: true });
  // Dibuka untuk satu isian (Cek PIB/PEB): langsung ke isian itu
  if (isianTertunda && id) {
    const letak = isianTertunda;
    isianTertunda = null;
    setTimeout(() => tujuIsianForm(letak), 0);
  }
}

/* PASANGAN ISIAN YANG SALING MENGIKUTI.

     Tanggal Master B/L-AWB  <->  Tanggal House B/L-AWB
     No. Invoice             <->  No. Packing List
     Tanggal Invoice         <->  Tanggal Packing List

   Begitu salah satu diisi, yang lain ikut sama -- kiriman langsung memakai
   satu tanggal B/L untuk keduanya, dan Commercial Invoice & Packing List
   satu kiriman SEHARUSNYA bernomor & bertanggal sama. Tetap bisa diketik
   sendiri: kotak yang diubah langsung menjadi isian MANUAL dan tidak
   pernah ditimpa lagi. Yang ikut ditandai data-ikut, jadi:
     - kotak kosong, atau berisi isian ikutan -> mengikuti yang lain;
     - kotak yang diketik sendiri -> dibiarkan.
   Yang diteruskan HANYA isian yang diisi. Mengosongkan satu kotak TIDAK
   mengosongkan pasangannya: isian tidak boleh hilang dua-duanya sekaligus
   gara-gara satu kotak dihapus (untuk diketik ulang, atau karena kiriman
   ini memang hanya punya Master / hanya House). Kotak yang ditinggal tetap
   ikutan, jadi begitu kotak yang kosong diisi lagi ia ikut berganti. Isian
   tersimpan yang sama dianggap ikutan keduanya.

   Invoice & Packing List yang BERBEDA tidak dicegah (bisa saja memang
   begitu), tetapi ditandai: keterangan di bawah barisnya (tandaiCiplBeda)
   dan peringatan saat impor CIPL / draft CEISA (apply-to-form.js). */
const PASANGAN_TANGGAL_BL = { fMasterBLDate: "fHouseBLDate", fHouseBLDate: "fMasterBLDate" };
const PASANGAN_CI_PL = {
  fInvoice: "fPackingList",
  fPackingList: "fInvoice",
  fInvoiceDate: "fPackingListDate",
  fPackingListDate: "fInvoiceDate",
};
const PASANGAN_ISIAN = Object.assign({}, PASANGAN_TANGGAL_BL, PASANGAN_CI_PL);
/* No. & Tanggal Packing List tersimpan di Data PIB/PEB (draftDataPabean,
   data-pabean-form.js) -- isian ikutan yang ditulis di sini ikut ke sana. */
const SIMPAN_PASANGAN = { fPackingList: "packingListNomor", fPackingListDate: "packingListTanggal" };

function samakanPasangan(dariId) {
  const dari = $("#" + dariId);
  const ke = $("#" + PASANGAN_ISIAN[dariId]);
  if (!dari || !ke) return;
  if (!dari.value) return; // dikosongkan: pasangannya tetap (lihat catatan di atas)
  if (ke.value && ke.dataset.ikut !== "1") return; // diisi sendiri: dibiarkan
  ke.value = dari.value;
  ke.dataset.ikut = "1";
  const k = SIMPAN_PASANGAN[ke.id];
  if (k && typeof draftDataPabean === "object" && draftDataPabean) draftDataPabean[k] = ke.value;
}

/* Saat form dibuka: dua isian yang sama = ikutan (yang mana pun yang
   diubah, yang lain mengikuti); yang berbeda = dua-duanya manual. */
function tandaiPasanganTersimpan(pasangan) {
  const sudah = new Set();
  Object.keys(pasangan || PASANGAN_ISIAN).forEach((id) => {
    if (sudah.has(id)) return;
    const pid = PASANGAN_ISIAN[id];
    sudah.add(id).add(pid);
    const a = $("#" + id);
    const b = $("#" + pid);
    if (!a || !b) return;
    const sama = !!a.value && a.value.trim() === b.value.trim();
    [a, b].forEach((el) => {
      if (sama) el.dataset.ikut = "1";
      else delete el.dataset.ikut;
    });
  });
  tandaiCiplBeda();
}
function tandaiTanggalBlTersimpan() {
  tandaiPasanganTersimpan(PASANGAN_TANGGAL_BL);
}

/* Sesudah impor berkas: isian yang terbaca mengisi pasangannya yang masih
   kosong -- aturan yang sama dengan mengetik. */
function lengkapiPasangan(pasangan) {
  const sudah = new Set();
  Object.keys(pasangan || PASANGAN_ISIAN).forEach((id) => {
    if (sudah.has(id)) return;
    const pid = PASANGAN_ISIAN[id];
    sudah.add(id).add(pid);
    const a = $("#" + id);
    const b = $("#" + pid);
    if (!a || !b) return;
    if (a.value && !b.value) samakanPasangan(id);
    else if (b.value && !a.value) samakanPasangan(pid);
  });
  tandaiCiplBeda();
}
function lengkapiTanggalBl() {
  lengkapiPasangan(PASANGAN_TANGGAL_BL);
}

/* Invoice vs Packing List yang berbeda: daftar perbedaannya (kosong =
   sama, atau salah satunya belum diisi). Nomor dibandingkan tanpa beda
   huruf besar/kecil & spasi. */
function bedaInvoicePackingList() {
  const v = (id) => ($("#" + id) ? String($("#" + id).value || "").trim() : "");
  const kunci = (x) => x.replace(/\s+/g, "").toUpperCase();
  const beda = [];
  if (v("fInvoice") && v("fPackingList") && kunci(v("fInvoice")) !== kunci(v("fPackingList")))
    beda.push({ jenis: "nomor", invoice: v("fInvoice"), pl: v("fPackingList") });
  if (v("fInvoiceDate") && v("fPackingListDate") && v("fInvoiceDate") !== v("fPackingListDate"))
    beda.push({ jenis: "tanggal", invoice: v("fInvoiceDate"), pl: v("fPackingListDate") });
  return beda;
}
function kalimatBedaCipl(beda) {
  return beda
    .map((b) =>
      b.jenis === "nomor"
        ? tt(`No. Packing List (${b.pl}) berbeda dengan No. Invoice (${b.invoice})`, `Packing List No. (${b.pl}) differs from Invoice No. (${b.invoice})`)
        : tt(
            `Tanggal Packing List (${fmtDate(b.pl)}) berbeda dengan Tanggal Invoice (${fmtDate(b.invoice)})`,
            `Packing List Date (${fmtDate(b.pl)}) differs from Invoice Date (${fmtDate(b.invoice)})`,
          ),
    )
    .join("; ");
}
// Keterangan di bawah baris Invoice | Packing List, selama keduanya berbeda
function tandaiCiplBeda() {
  const ket = $("#ciplBedaKet");
  if (!ket) return;
  const beda = bedaInvoicePackingList();
  ket.hidden = !beda.length;
  ket.textContent = beda.length
    ? `${kalimatBedaCipl(beda)}. ${tt("Nomor dan tanggal Invoice dengan Packing List seharusnya sama. Periksa dokumennya.", "The Invoice and Packing List should have the same number and date. Check the documents.")}`
    : "";
  ["fPackingList", "fPackingListDate"].forEach((id, i) => {
    const el = $("#" + id);
    if (el) el.classList.toggle("is-beda", beda.some((b) => b.jenis === (i ? "tanggal" : "nomor")));
  });
}

// Diubah sendiri = isian manual; pasangannya mengikuti kalau masih kosong / ikutan
Object.keys(PASANGAN_ISIAN).forEach((id) => {
  const el = $("#" + id);
  if (!el) return;
  const ubah = () => {
    delete el.dataset.ikut;
    samakanPasangan(id);
    tandaiCiplBeda();
  };
  el.addEventListener("input", ubah);
  el.addEventListener("change", () => {
    ubah();
    if (PASANGAN_TANGGAL_BL[id]) etdIkutTanggalBl();
  });
});

/* ETD MENGIKUTI TANGGAL B/L-AWB.

   Tanggal Master B/L-AWB (House kalau Master kosong) = tanggal kapal /
   pesawat benar-benar berangkat. Begitu tanggal itu ada -- diketik, atau
   dari impor dokumen pabean (terapkanTanggalDokumen, apply-to-form.js) --
   ETD berubah ke tanggal itu. Status Delay: yang diubah ETD revisi
   (Update ETD); ETD rencana tetap, karena selisih keduanya itulah lamanya
   delay.

   Lewat event "change" kotaknya, jadi aturan yang menempel di ETD
   (revisi gugur, status Export, hitung ulang ETA) ikut berjalan; kalimat
   penyesuaiannya dititipkan ke event itu supaya semuanya jadi SATU
   toast. Hasil { el, pesan }, atau null kalau tidak ada yang berubah. */
function etdIkutTanggalBl() {
  const tgl = $("#fMasterBLDate").value || $("#fHouseBLDate").value;
  if (!tgl) return null;
  const delay = $("#fStatus").value === "delayed" && !!$("#fEtd").value;
  const el = $(delay ? "#fEtdUpdate" : "#fEtd");
  if (el.value === tgl) return null;
  el.value = tgl;
  const pesan = tt(`${delay ? "ETD revisi" : "ETD"} mengikuti tanggal B/L-AWB: ${fmtDate(tgl)}.`,
    `${delay ? "Revised ETD" : "ETD"} follows the B/L-AWB date: ${fmtDate(tgl)}.`);
  el.dispatchEvent(new CustomEvent("change", { bubbles: true, detail: { pesan } }));
  return { el, pesan };
}

/* PENANDA LANGKAH & KELENGKAPAN */
function syncFormStep() {
  // Local Sale: tanpa tab Kepabeanan & Data PEB (jenis-jual.js)
  const tabs = $$("#detailTabs li:not(.d-none) .nav-link");
  const idx = Math.max(
    0,
    tabs.findIndex((b) => b.classList.contains("active")),
  );
  const lbl = $("#formStepLabel");
  if (lbl) lbl.textContent = t("x.langkah.dari", { n: idx + 1, total: tabs.length });
  $$("#formStepDots .form-progress-dot").forEach((d, i) => {
    d.classList.toggle("is-done", i < idx);
    d.classList.toggle("is-current", i === idx);
    d.classList.toggle("d-none", i >= tabs.length);
  });
}

/* ETA yang lebih awal dari ETD (tanggal revisinya, kalau ada) hampir pasti
   salah tanggal -- dokumennya sendiri bisa salah tulis -- dan membuat Est.
   Delivery terhitung dari tanggal yang keliru. Udara: selisih sehari
   dibiarkan, penerbangan yang melewati garis tanggal memang tiba di
   tanggal sebelumnya. */
function tandaiEtaSebelumEtd() {
  const ket = $("#etaBedaKet");
  if (!ket) return;
  const kotak = (id) => ($("#" + id + "Update").value ? $("#" + id + "Update") : $("#" + id));
  const etd = kotak("fEtd"), eta = kotak("fEta");
  const batas = etd.value && ($("#fTransport").value === "udara" ? addDaysISO(etd.value, -1) : etd.value);
  const salah = !!eta.value && eta.value < batas;
  ket.hidden = !salah;
  ket.textContent = salah
    ? tt(`ETA (${fmtDate(eta.value)}) lebih awal dari ETD (${fmtDate(etd.value)}). Periksa lagi tanggalnya.`, `The ETA (${fmtDate(eta.value)}) is earlier than the ETD (${fmtDate(etd.value)}). Check the dates.`)
    : "";
  ["fEta", "fEtaUpdate"].forEach((id) => $("#" + id).classList.toggle("is-beda", salah && eta.id === id));
}

// Syarat yang dipakai di sini SAMA PERSIS dengan yang diperiksa btnSaveShipment sebelum menyimpan
function syncFormValidity() {
  tandaiEtaSebelumEtd();
  const el = $("#formValidity");
  if (!el) return;
  const kurang = [];
  if (!$("#fEtd").value) kurang.push("ETD");
  if (!$("#fEta").value) kurang.push("ETA");
  if (!draftItems.some((it) => (it.namaBarang || "").trim() !== ""))
    kurang.push(tt("minimal 1 nama barang", "at least 1 item name"));
  if ($("#fRouteType").value === "transit" &&
      !draftStops.some((st) => (st.terminal || "").trim() !== ""))
    kurang.push(tt("minimal 1 terminal transit", "at least 1 transit terminal"));

  if (!kurang.length) {
    el.className = "form-validity form-validity--ok";
    el.innerHTML = `<i class="bi bi-check-circle-fill"></i> ${tt("Siap disimpan", "Ready to save")}<span class="form-validity-tuts"><kbd>Ctrl</kbd><kbd>S</kbd></span>`;
  } else {
    el.className = "form-validity form-validity--warn";
    el.innerHTML = `<i class="bi bi-exclamation-circle"></i> ${tt("Belum lengkap", "Incomplete")}: ${escapeHtml(kurang.join(", "))}`;
  }
}

// Dipantau terus supaya penandanya tidak pernah basi.
["fEtd", "fEta", "fEtdUpdate", "fEtaUpdate", "fTransport", "fRouteType"].forEach((idf) => {
  const el = $("#" + idf);
  if (el) el.addEventListener("change", syncFormValidity);
});

/* KOTAK TANGGAL UPDATE DELAY

   Tampil saat status DELAY, dan juga selama tanggal revisinya masih
   terisi walau statusnya bukan Delay -- tanggal itulah yang berlaku
   (aturan 1 di core/status.js). Bentuk kedua (is-sisa) berjudul lain
   dan punya tombol untuk mengosongkannya. */
function applyDelayFieldVisibility() {
  const isDelay = $("#fStatus").value === "delayed";
  const sisa = !isDelay && !!($("#fEtaUpdate").value || $("#fEtdUpdate").value);
  const blok = $("#delayBlock");
  blok.classList.toggle("d-none", !isDelay && !sisa);
  blok.classList.toggle("is-sisa", sisa);
  syncStatusTibaHint();
  if (!isDelay && !sisa) return;
  const info = shipmentDelayInfo({
    etaUpdate: $("#fEtaUpdate").value,
    etdUpdate: $("#fEtdUpdate").value,
    eta: $("#fEta").value,
    etd: $("#fEtd").value,
  });
  const el = $("#delaySummary");
  if (!info) {
    el.textContent =
      t("s.isi.update.eta.dan.atau.update.etd.untuk.mengh");
    return;
  }
  const d = info.days;
  const rentang = `${fmtDate(info.from)} → ${fmtDate(info.to)}`;
  el.textContent =
    d > 0
      ? t("x.mundur.hari.dari", { n: d, basis: info.basis, rentang })
      : d < 0
        ? t("x.lebih.cepat.hari.dari", { n: Math.abs(d), basis: info.basis, rentang })
        : t("x.tidak.ada.perubahan.dari", { basis: info.basis, rentang });
}
$("#fStatus").addEventListener("change", applyDelayFieldVisibility);
$("#fStatus").addEventListener("change", () => {
  if (!selarasTibaJalan) kabarkanForm(selaraskanTibaDariStatus());
});
$("#fFactoryDate").addEventListener("change", () => {
  if (!selarasTibaJalan) kabarkanForm(selaraskanStatusDariTiba());
});
["fEta", "fEtd", "fEtaUpdate", "fEtdUpdate"].forEach((idf) => {
  $("#" + idf).addEventListener("change", applyDelayFieldVisibility);
});
$("#fFactoryDate").addEventListener("change", syncStatusTibaHint);

const KOTAK_REVISI = { etdUpdate: "#fEtdUpdate", etaUpdate: "#fEtaUpdate" };

/* Mengosongkan kotak revisi di form. Lewat event "change" supaya panel
   prediksi & ringkasan delay ikut menghitung ulang. Selama itu,
   pendengar kotak revisi tahu perubahan ini bukan ketikan pengguna. */
let revisiSedangDikosongkan = false;
function kosongkanRevisiForm(kolom) {
  revisiSedangDikosongkan = true;
  try {
    kolom.forEach((k) => {
      const el = $(KOTAK_REVISI[k]);
      el.value = "";
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
  } finally {
    revisiSedangDikosongkan = false;
  }
}

/* Aturan 2 di core/status.js, di dalam form: ETD/ETA rencana diubah di
   luar status Delay -> revisi yang digantikannya dikosongkan saat itu
   juga (terlihat, dan bisa diketik ulang sebelum Simpan). Mengembalikan
   kalimat untuk pengguna, atau "" kalau tidak ada yang dikosongkan. */
function gugurkanRevisiForm(field) {
  const nilai = $(field === "etd" ? "#fEtd" : "#fEta").value;
  if (!nilai) return "";
  const sumber = { etdUpdate: $("#fEtdUpdate").value, etaUpdate: $("#fEtaUpdate").value };
  const gugur = revisiDigugurkan($("#fStatus").value, field, sumber);
  if (!gugur.length) return "";
  const teks = gugur.map((k) => `${LABEL_TANGGAL_REVISI[k]} ${fmtDate(sumber[k])}`).join(" & ");
  kosongkanRevisiForm(gugur);
  return tt(`${teks} dihapus. Yang berlaku sekarang ${field.toUpperCase()} yang baru.`, `${teks} removed. The new ${field.toUpperCase()} now applies.`);
}

/* EXPORT YANG BELUM BERANGKAT TIDAK BOLEH TETAP "DELIVERED".

   Status Delivered biasanya dipasang sendiri oleh aplikasi begitu ETD
   terlewati (shipmentsNeedingArrivalSync), lalu tersimpan di kolom
   status. Kalau ETD-nya kemudian dimundurkan ke tanggal yang belum
   lewat, status tersimpan itu yang tertinggal: kartu tetap Delivered
   walau kapalnya belum berangkat, dan pengguna harus mengubah status
   sendiri lagi. Begitu ETD yang berlaku digeser ke masa depan, status
   di form ikut kembali ke Process -- terlihat sebelum Simpan, dan masih
   bisa dipilih lain. Mengembalikan kalimat untuk pengguna, atau "". */
function kembalikanStatusBelumBerangkat() {
  if (activeMode !== "export" || $("#fStatus").value !== "arrived") return "";
  const sumber = { mode: "export", etd: $("#fEtd").value, etdUpdate: $("#fEtdUpdate").value };
  const berlaku = effectiveEtd(sumber);
  if (!berlaku || kolomPenyebabTiba(sumber).length) return "";
  const el = $("#fStatus");
  el.value = "process";
  el.dispatchEvent(new Event("change", { bubbles: true }));
  return tt(`ETD ${fmtDate(berlaku)} belum lewat, jadi statusnya kembali ke ${statusLabel("process", "export")}.`,
    `ETD ${fmtDate(berlaku)} has not passed, so the status is back to ${statusLabel("process", "export")}.`);
}

/* Satu toast untuk satu perubahan: kalimat-kalimatnya digabung, bukan
   saling menimpa. Selama impor berkas (tampungKabarForm) kalimatnya
   ditampung jadi catatan impor, bukan toast tersendiri. */
let tampunganKabarForm = null;
function kabarkanForm(...pesan) {
  const isi = pesan.filter(Boolean).join(" ");
  if (!isi) return;
  if (tampunganKabarForm) tampunganKabarForm.push(isi);
  else showToast(isi, "info");
}
function tampungKabarForm(fn) {
  const sebelum = tampunganKabarForm;
  const tampung = (tampunganKabarForm = []);
  try {
    fn();
  } finally {
    tampunganKabarForm = sebelum;
  }
  return tampung;
}
// Kalimat yang dititipkan ke event "change" buatan (etdIkutTanggalBl)
const pesanEvent = (e) => (e && e.detail && e.detail.pesan) || "";
$("#fEtd").addEventListener("change", (e) => kabarkanForm(pesanEvent(e), gugurkanRevisiForm("etd"), kembalikanStatusBelumBerangkat()));
$("#fEta").addEventListener("change", () => kabarkanForm(gugurkanRevisiForm("eta")));
$("#fEtdUpdate").addEventListener("change", (e) => {
  if (!revisiSedangDikosongkan) kabarkanForm(pesanEvent(e), kembalikanStatusBelumBerangkat());
});
$("#btnHapusRevisi").addEventListener("click", () => {
  kosongkanRevisiForm(["etdUpdate", "etaUpdate"].filter((k) => $(KOTAK_REVISI[k]).value));
  kabarkanForm(
    tt("Tanggal revisi dikosongkan. Yang berlaku ETD dan ETA di atas.", "Revised dates cleared. The ETD and ETA above apply."),
    kembalikanStatusBelumBerangkat(),
  );
});

/* IMPORT: STATUS ARRIVED <-> TANGGAL IN FACTORY, DUA ARAH.

   In Factory = tanggal barang benar-benar masuk pabrik, bukti kiriman
   Import sudah tiba (kolomPenyebabTiba, core/status.js). Di form keduanya
   selalu sejalan, dan tiap penyesuaian dikatakan lewat satu toast:
     - Status -> Arrived, In Factory kosong: diisi HARI INI (atau tanggal
       yang tadi dikosongkan di form ini);
     - Status -> selain Arrived: In Factory (& jamnya) dikosongkan --
       diingat, kembali lagi kalau statusnya dikembalikan ke Arrived;
     - In Factory diisi: status Arrived; dikosongkan: status sebelum
       Arrived (atau Process).
   Buku Export tidak: kotak In Factory tersembunyi di sana. */
let selarasTibaJalan = false;
function ubahStatusForm(nilai) {
  const el = $("#fStatus");
  el.value = nilai;
  selarasTibaJalan = true;
  try {
    el.dispatchEvent(new Event("change", { bubbles: true }));
  } finally {
    selarasTibaJalan = false;
  }
}

function selaraskanTibaDariStatus() {
  if (activeMode !== "import") return "";
  const tgl = $("#fFactoryDate");
  const jam = $("#fFactoryTime");
  if ($("#fStatus").value === "arrived") {
    if (tgl.value) return "";
    tgl.value = tgl.dataset.sebelum || todayISO();
    jam.value = tgl.dataset.sebelumJam || jam.value;
    delete tgl.dataset.sebelum;
    delete tgl.dataset.sebelumJam;
    syncStatusTibaHint();
    return tt(`In Factory diisi ${fmtDate(tgl.value)}. Ubah kalau barangnya masuk pabrik di tanggal lain.`,
      `In Factory is set to ${fmtDate(tgl.value)}. Change it if the goods reached the factory on another date.`);
  }
  if (!tgl.value) return "";
  const lama = tgl.value;
  tgl.dataset.sebelum = lama;
  tgl.dataset.sebelumJam = jam.value;
  tgl.value = "";
  jam.value = "";
  syncStatusTibaHint();
  return tt(`In Factory ${fmtDate(lama)} dikosongkan, karena barangnya belum masuk pabrik.`, `In Factory ${fmtDate(lama)} was cleared, because the goods have not reached the factory.`);
}

function selaraskanStatusDariTiba() {
  if (activeMode !== "import") return "";
  const status = $("#fStatus");
  if ($("#fFactoryDate").value) {
    delete $("#fFactoryDate").dataset.sebelum;
    if (status.value === "arrived") return "";
    status.dataset.sebelumTiba = status.value;
    ubahStatusForm("arrived");
    return tt(`Status jadi ${statusLabel("arrived", "import")}: In Factory sudah diisi.`, `Status set to ${statusLabel("arrived", "import")}: In Factory is filled in.`);
  }
  if (status.value !== "arrived") return "";
  ubahStatusForm(status.dataset.sebelumTiba || "process");
  delete status.dataset.sebelumTiba;
  return tt(`Status kembali ${statusLabel(status.value, "import")}: In Factory dikosongkan.`, `Status set back to ${statusLabel(status.value, "import")}: In Factory was cleared.`);
}

// Form dibuka: ingatan penyelarasan dari form sebelumnya dibuang
function resetSelarasTiba() {
  delete $("#fStatus").dataset.sebelumTiba;
  delete $("#fFactoryDate").dataset.sebelum;
  delete $("#fFactoryDate").dataset.sebelumJam;
}

/* STATUS YANG TIDAK AKAN BERLAKU

   Begitu tanggal kejadiannya lewat (Export: ETD yang berlaku; Import:
   In Factory), jadwal terbaca tiba apa pun pilihan di dropdown Status
   (lihat kolomPenyebabTiba). Dikatakan di bawah dropdown-nya, sebelum
   Simpan -- bukan baru ketahuan di kartu. */
function syncStatusTibaHint() {
  const el = $("#statusTibaHint");
  if (!el) return;
  const sumber = {
    mode: activeMode,
    etd: $("#fEtd").value,
    etdUpdate: $("#fEtdUpdate").value,
    factoryDate: $("#fFactoryDate").value,
  };
  const kolom = $("#fStatus").value === "arrived" ? [] : kolomPenyebabTiba(sumber);
  el.classList.toggle("d-none", !kolom.length);
  if (!kolom.length) {
    el.innerHTML = "";
    return;
  }
  /* SINGKAT di bawah Status (rute & tanggal sebaris, selnya sempit);
     kalimat lengkapnya di tooltip (title, .tip-ringkas) & untuk pembaca
     layar (teks tersembunyi). */
  const ikon = `<i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i> `;
  const ekspor = activeMode === "export";
  const lengkap = ekspor
    ? tt(
        `${sumber.etdUpdate ? "ETD revisi" : "ETD"} ${fmtDate(effectiveEtd(sumber))} sudah lewat, jadi jadwal ini tetap terbaca Delivered. Kalau kapalnya belum berangkat, ubah tanggal itu.`,
        `${sumber.etdUpdate ? "Revised ETD" : "ETD"} ${fmtDate(effectiveEtd(sumber))} has passed, so this schedule still reads as Delivered. If it has not departed, change that date.`,
      )
    : tt(
        `In Factory ${fmtDate(sumber.factoryDate)} sudah terisi, jadi jadwal ini tetap terbaca Arrived. Kosongkan In Factory kalau barangnya belum sampai.`,
        `In Factory ${fmtDate(sumber.factoryDate)} is filled in, so this schedule still reads as Arrived. Clear In Factory if the goods have not arrived.`,
      );
  const singkat = ekspor
    ? tt(`${sumber.etdUpdate ? "ETD revisi" : "ETD"} lewat: tetap <b>Delivered</b>`, `${sumber.etdUpdate ? "Revised ETD" : "ETD"} passed: still <b>Delivered</b>`)
    : tt("In Factory terisi: tetap <b>Arrived</b>", "In Factory filled: still <b>Arrived</b>");
  el.classList.add("tip-ringkas");
  el.title = lengkap;
  el.innerHTML = `${ikon}<span aria-hidden="true">${singkat}</span><span class="visually-hidden">${escapeHtml(lengkap)}</span>`;
}

/* ISIAN FORM -> payload jadwal + barang yang disimpan. Dipakai tombol
   Simpan dan potretForm() (isi form saat dibuka -- pembanding bentrok &
   perubahan yang belum disimpan). Tidak mengubah apa pun di form. */
function susunPayloadForm(cleanItems, routeType) {
  const payload = {
    transport: $("#fTransport").value,
    docNo: $("#fDocNo").value.trim(),
    docDate: $("#fDocDate").value,
    noAju: $("#fNoAju").value.trim(),
    party: $("#fParty").value.trim(),
    invoice: $("#fInvoice").value.trim(),
    invoiceDate: $("#fInvoiceDate").value,
    masterBL: $("#fMasterBL").value.trim(),
    masterBLDate: $("#fMasterBLDate").value,
    houseBL: $("#fHouseBL").value.trim(),
    houseBLDate: $("#fHouseBLDate").value,
    factoryDate: $("#fFactoryDate").value,
    factoryTime: normalkanJam($("#fFactoryTime").value),
    forwarder: $("#fForwarder").value.trim(),
    forwarderPic: $("#fForwarderPic").value.trim(),
    vessel: $("#fVessel").value.trim(),
    voyage: $("#fVoyage").value.trim(),
    // Peti kemas, segel, tipe & jenis muatan hanya kiriman laut (muatanKiriman / kontainerKiriman, helpers.js)
    container: kontainerKiriman({ transport: $("#fTransport").value, container: $("#fContainer").value.trim() }),
    seal: segelKiriman({ transport: $("#fTransport").value, seal: $("#fSeal").value.trim() }),
    containerType: tipeKontainerKiriman({ transport: $("#fTransport").value, containerType: $("#fContainerType").value }),
    // No. Kendaraan bebas format: disimpan persis seperti diketik (tepi spasi saja yang dibuang)
    vehicleNo: $("#fVehicleNo").value.trim(),
    muatan: muatanKiriman({ transport: $("#fTransport").value, muatan: $("#fMuatan").value }),
    routeType: routeType,
    origin: $("#fOrigin").value.trim(),
    destination: $("#fDestination").value.trim(),
    etd: $("#fEtd").value,
    eta: $("#fEta").value,
    /* Dirapikan SEKALI LAGI di sini. Kotaknya memang sudah merapikan
       sendiri saat selesai diisi, tapi menekan Simpan tepat setelah
       mengetik -- tanpa kotaknya kehilangan fokus lebih dulu -- bisa
       melewati perapian itu, dan yang tersimpan jadi "930" yang tidak
       terbaca sebagai jam oleh perhitungan mana pun. */
    etdTime: normalkanJam($("#fEtdTime").value),
    etaTime: normalkanJam($("#fEtaTime").value),
    etaUpdate: $("#fEtaUpdate").value,
    etdUpdate: $("#fEtdUpdate").value,
    /* Bukan tanggal, melainkan cara ETA di atas diperoleh. Tanpa ini
       tersimpan, jadwal yang ETA-nya sengaja diketik manual akan
       ditimpa mesin pada pemuatan berikutnya. */
    etaMode: typeof formEtaMode === "string" ? formEtaMode : "auto",
    deliveryMode: typeof formDeliveryMode === "string" ? formDeliveryMode : "auto",
    actual: $("#fActual").value,
    // Dibutuhkan di pabrik -- buku Import saja (kotaknya tersembunyi di Export)
    ...(activeMode === "import" ? { neededDate: $("#fNeededDate").value } : {}),
    status: $("#fStatus").value,
    notesLog: draftNotesLog,
    // `notes` = teks entri terbaru
    notes: notesLogToPlainNotes(draftNotesLog),
    incoterm: $("#fIncoterm").value,
    /* parseInputNumber, BUKAN excelNum.

       excelNum() hanyalah parseLooseNumber dengan nama lain, dan ia
       tinggal di js/import/ — pembaca untuk teks dari berkas ORANG
       LAIN, yang menebak arti koma dan titik dari susunan angkanya.

       Tujuh kotak ini milik aplikasi sendiri: isinya selalu ditulis
       dengan koma sebagai pemisah ribuan, jadi tidak ada yang perlu
       ditebak. Tebakan itu meleset seribu kali lipat tiap titiknya
       diikuti tepat tiga angka — dan yang kena termasuk NDPBM, Bea
       Masuk, PPN, dan PPH, yaitu seluruh dasar perhitungan PDRI.

         diketik  16.500   tersimpan  16500   seharusnya  16,5
         diketik  11.319   tersimpan  11319   seharusnya  11,319

       Ketertukaran ini gampang terjadi karena namanya tidak
       menyebutkan asal datanya. */
    freight: parseInputNumber($("#fFreight").value),
    insurance: parseInputNumber($("#fInsurance").value),
    ndpbm: parseInputNumber($("#fNdpbm").value),
    /* Tarif BM kini per barang (item.dataPabean.tarifBm). Kolom jadwal
       `tarif` = tarif bersama bila semua barang bertarif sama, selain
       itu kosong (tarifRingkasJadwal, tarif-hs.js). */
    tarif: activeMode === "export" ? null : tarifRingkasJadwal(draftItems),
    bm: parseInputNumber($("#fBM").value),
    ppn: parseInputNumber($("#fPPN").value),
    pph: parseInputNumber($("#fPPH").value),
    /* PI, LS & Polis Asuransi (buku Import) + dokumen lain; kolom lama
       pi / pi_date, ... ditulis dari ringkasannya (shipmentToRow) */
    dokPelengkap: dokPelengkapForm(),
    // Data PIB/PEB lengkap (data-pabean-form.js); per barang ikut di item.dataPabean
    dataPabean: dataPabeanForm(),
    /* Semua Invoice & Packing List (invoice-form.js). Kolom lama invoice /
       invoice_date & Packing List Data PIB/PEB ditulis dari ringkasannya
       (shipmentToRow). */
    dokInvoice: dokInvoiceForm(),
    package: joinPackageFields(),
  };
  const ringkasInvoice = ringkasDokInvoice(payload.dokInvoice);
  payload.invoice = ringkasInvoice.invoice;
  payload.invoiceDate = ringkasInvoice.invoiceDate;
  // Invoice tiap barang dirapikan (barang tanpa tanda ikut tetangganya); satu invoice = tanpa tanda
  const barangSimpan = tandaiInvoiceBarang(cleanItems, payload.dokInvoice);
  return { payload, barangSimpan };
}

$("#btnSaveShipment").addEventListener("click", async () => {
  if (!requireEdit()) return;
  /* Rumus "=" di Unit Price / Neto / Bruto yang belum dihitung (Simpan
     ditekan tanpa meninggalkan kotaknya) dihitung dulu; yang tidak valid
     menahan simpanan -- angka yang tersimpan harus angka yang terlihat. */
  const rumusSalah = typeof terapkanRumusBarangSemua === "function" ? terapkanRumusBarangSemua() : null;
  if (rumusSalah) {
    showToast(
      tt("Ada rumus yang salah di Daftar Barang. Perbaiki kotak yang bergaris merah. Contoh: =1250*4", "The Item List has an invalid formula. Fix the box outlined in red. Example: =1250*4"),
      "danger",
      { judul: tt("Rumus tidak valid", "Invalid formula") },
    );
    pilihTabForm("barang");
    fokuskan(rumusSalah);
    return;
  }
  /* Isian yang kurang tidak hanya disebut di pesan: langkahnya dibuka
     dan kursornya dibawa ke kotak itu, siap diisi. */
  if (!$("#fEtd").value || !$("#fEta").value) {
    showToast(t("m.mohon.isi.etd.dan.eta.terlebih.dahulu"), "danger", { judul: tt("Belum lengkap", "Incomplete") });
    pilihTabForm("umum");
    tandaiIsianKurang($(!$("#fEtd").value ? "#fEtd" : "#fEta"));
    return;
  }
  const cleanItems = draftItems.filter((it) => it.namaBarang.trim() !== "");
  if (cleanItems.length === 0) {
    showToast(t("m.mohon.isi.minimal.1.nama.barang.pada.tab.dafta"), "danger", { judul: tt("Belum lengkap", "Incomplete") });
    pilihTabForm("barang");
    tandaiIsianKurang($('#itemTableBody [data-f="namaBarang"]'));
    return;
  }
  const routeType = $("#fRouteType").value;
  // Direct = persis 2 terminal (asal & tujuan yang sudah ada)
  const cleanStops =
    routeType === "transit"
      ? draftStops.filter((st) => st.terminal.trim() !== "")
      : [];
  if (routeType === "transit" && cleanStops.length === 0) {
    showToast(
      tt("Tambahkan minimal 1 Terminal Transit, atau ganti Tipe Rute ke \"Direct\".", "Add at least 1 Transit Terminal, or change the Route Type to \"Direct\"."),
      "danger",
      { judul: tt("Belum lengkap", "Incomplete") },
    );
    pilihTabForm("umum");
    const terminal = $('#routeStopsBody [data-f="terminal"]');
    if (terminal) tandaiIsianKurang(terminal);
    else fokuskan($("#btnAddStop"));
    return;
  }
  const id = $("#fId").value;
  const { payload, barangSimpan } = susunPayloadForm(cleanItems, routeType);

  /* NOMOR GANDA (cek-duplikat.js) -- jadwal yang sama tidak terbuat dua
     kali. No. Invoice yang sudah dipakai supplier / customer yang sama:
     DITOLAK. B/L-AWB yang sudah dipakai jadwal lain: ditanyakan, tetap
     bisa disimpan. Tombolnya mati selama database dibaca -- klik kedua
     tidak boleh menyimpan dua kali. */
  const btnSimpan = $("#btnSaveShipment");
  btnSimpan.disabled = true;
  let nomor;
  try {
    nomor = await periksaNomorSimpan();
  } finally {
    btnSimpan.disabled = false;
  }
  if (nomor.tolak.length) {
    tahanInvoiceDobel(nomor.tolak);
    return;
  }
  if (nomor.tanya.length) {
    showConfirm(pesanNomorGanda(nomor.tanya), () => simpanJadwalForm(id, payload, barangSimpan, cleanStops), {
      title: tt("Nomor Sudah Dipakai Jadwal Lain", "Number Already Used by Another Schedule"),
      confirmText: tt("Tetap Simpan", "Save Anyway"),
      cancelText: tt("Periksa Lagi", "Review"),
      tone: "warning",
      icon: "bi-exclamation-triangle-fill",
    });
    return;
  }
  await simpanJadwalForm(id, payload, barangSimpan, cleanStops);
});

/* Galat simpan yang bisa dijelaskan: jadwal sudah dihapus / peran tidak
   boleh menulis (simpan_jadwal: P0002), ditolak RLS (42501), atau sudah
   terlalu sering diubah orang lain selagi disimpan. Selain itu pesan lama. */
function pesanGagalSimpanJadwal(err) {
  const kode = err && err.code;
  if (kode === "P0002" || /JADWAL_TIDAK_ADA/.test((err && err.message) || "")) {
    return tt("Jadwal ini tidak bisa disimpan. Mungkin sudah dihapus pengguna lain, atau peran Anda tidak boleh mengubahnya.",
      "This schedule can't be saved. Another user may have deleted it, or your role may not change it.");
  }
  if (kode === "42501") {
    return tt("Jadwal tidak tersimpan karena akun Anda tidak punya izin. Minta admin memeriksa peran akun Anda.",
      "The schedule was not saved because your account has no permission. Ask the admin to check your role.");
  }
  if (kode === "BENTROK" || kode === "TERPOTONG") return err.message;
  if (typeof rpcSimpanJadwalAda !== "undefined" && rpcSimpanJadwalAda === true) {
    return tt("Jadwal gagal disimpan. Isian Anda masih ada di form, jadi coba Simpan lagi.",
      "The schedule could not be saved. Your entries are still in the form, so try Save again.");
  }
  return t("m.gagal.menyimpan.jadwal.ke.database");
}

/* LAMPIRAN & PROGRES IKUT TERSIMPAN BERSAMA JADWAL.
     1. Berkas PI / LS yang menunggu diunggah lebih dulu (dok-pelengkap.js)
        -- payload.dokPelengkap disusun ulang sesudahnya, memuat path-nya.
     2. Progres hasil impor dokumen pabean digabung ke progres TERBARU
        jadwal ini (doc-steps.js), bukan salinan saat form dibuka.
     3. Simpanan berhasil -> lampiran yang dilepas di form ini baru
        dihapus dari bucket (gagal: tidak ada yang dihapus). */
async function simpanJadwalForm(id, payload, cleanItems, cleanStops) {
  const btn = $("#btnSaveShipment");
  const originalLabel = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML =
    '<span class="spinner-border spinner-border-sm" role="status"></span> ' + tt("Menyimpan…", "Saving…");
  try {
    if (adaLampiranTertundaForm()) {
      try {
        await unggahLampiranForm(id);
      } catch (e) {
        console.error(e);
        showToast(pesanGalatLampiran(e), "danger");
        return;
      }
      payload.dokPelengkap = dokPelengkapForm();
    }
    const progres = progresSimpanForm(id);
    if (progres) payload.docProgress = progres;
    const migrasiAwal = toastMigrasiKe;
    // Diisi saatSimpanBentrok: siapa yang menyimpan duluan & isian mereka yang dipertahankan
    const laporan = { nama: "", ikutMereka: [], mode: activeMode };
    const tersimpan = id
      ? await updateShipmentRecord(id, payload, cleanItems, cleanStops, sidikAsalForm, {
          versi: asalForm && asalForm.id === id ? asalForm.versi : null,
          saatBentrok: (hasil, ctx) => saatSimpanBentrok(hasil, ctx, laporan),
        })
      : await createShipment(payload, cleanItems, cleanStops);
    hapusLampiran(berkasDilepasForm);
    berkasDilepasForm = [];
    lepasPenjagaForm();
    await terapkanJadwalTersimpan(tersimpan);
    goBackToList();
    // "Jadwal tersimpan, tetapi ... migration-....sql" tidak ditimpa (toastMigrasiKe, feedback.js)
    if (toastMigrasiKe === migrasiAwal) {
      const ikut = laporan.ikutMereka.map((k) => labelKolomJadwal(k, laporan.mode));
      showToast(
        ikut.length
          ? tt(`Jadwal tersimpan. Perubahan ${laporan.nama} di ${ikut.join(", ")} tetap dipertahankan.`,
              `Schedule saved. ${laporan.nama}'s changes to ${ikut.join(", ")} were kept.`)
          : t("m.jadwal.berhasil.disimpan"),
        "success",
      );
    }
  } catch (err) {
    // Pertanyaan bentrok dijawab "Tinjau Dulu": form tetap terbuka, tanpa pesan galat
    if (typeof simpanDibatalkan === "function" && simpanDibatalkan(err)) {
      if (id && typeof tandaiFormDiubahLain === "function") tandaiFormDiubahLain(id, false);
      return;
    }
    console.error(err);
    showToast(pesanGagalSimpanJadwal(err), "danger");
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalLabel;
  }
}
