"use strict";

let docNumHistoryRows = [];

/* HALAMAN: PERMINTAAN NOMOR DOKUMEN */

/* Sebagian jenis dokumen punya SUB-JENIS yang seri nomornya terpisah */
/* POLA NOMOR BAWAAN -- bisa diganti per jenis dari kotak Atur Nomor Urut
   (features/format-nomor.js: formatNomorUntuk, kode {SEQ} {YYYY} {YY}
   {MM} {ROM} {DD} ...; {ROM} = bulan romawi). */
const DOCNUM_SUBTYPES = {
  /* INVOICE EXPORT & LOCAL SALE diajukan terpisah (tab di kepala form,
     invoice-jual.js): format & nomor urutnya sendiri-sendiri, kunci `key`
     untuk Export, `lokal` untuk Local Sale (mulai 001). Local Sale tidak
     melanjutkan nomor Export sejak 29 Des 2026; yang terbit sebelumnya tetap
     di deret Export.
     THIRD PARTY (Skema Invoice di form Export, mis. Kumho) punya format
     sendiri: `pihakKetiga` bawaannya, kunci pengaturannya
     `<key>@pihak-ketiga`. Yang berbeda cuma cara menuliskannya -- nomor
     urutnya tetap melanjutkan invoice Export (052 sesudah 051). */
  invoice: {
    Commercial: {
      key: "invoice",
      lokal: "invoice_lokal",
      label: "Commercial Invoice",
      /* Spasi di kiri-kanan tanda pisah memang disengaja —
         "DDI - CRBM - VIII - 045". Nomor lama tetap tersimpan tanpa
         spasi; pencarian sudah mengabaikan tanda pisah, jadi kedua
         bentuk itu saling ketemu. */
      pattern: "DDI - CRBM - {ROM} - {SEQ}",
      pihakKetiga: "DDI - CRBM - {ROM} - {SEQ} - {YYYYMMDD}",
    },
    "Non-Commercial": {
      key: "invoice_nc",
      lokal: "invoice_nc_lokal",
      label: "Non-Commercial Invoice",
      pattern: "DDI-{SEQ}/{YYYY}-{ROM}-EXIM-LOG",
      pihakKetiga: "DDI - CRBM - {ROM} - {SEQ} - {YYYYMMDD}",
    },
  },
  /* Surat jalan punya DUA seri terpisah.

     Export menyertai barang yang dikapalkan keluar dan menempel pada
     jadwal (daftar barangnya ditarik dari situ). Lokal untuk kiriman
     antar-lokasi di dalam negeri: tidak ada CIPL, jadi daftar barangnya
     diketik sendiri di formnya.

     Dua `key` berbeda berarti dua urutan nomor yang berjalan sendiri --
     nomor Lokal tidak akan memakan jatah nomor Export. */
  do: {
    Export: {
      key: "do",
      get label() { return tt("Surat Jalan Export", "Export Delivery Note"); },
      pattern: "{SEQ}/DDI/EXIM-LOG/{ROM}/{YYYY}",
    },
    Lokal: {
      key: "do_lokal",
      get label() { return tt("Surat Jalan Lokal", "Local Delivery Note"); },
      pattern: "{SEQ}/EXIM-LOG/{ROM}/{YYYY}",
    },
    /* RETUR (24 Des 2026): barang retur yang dikirim kembali ke customer.
       Form, jadwal & cetakannya sama dengan Lokal (sjLokal); deret & tab
       riwayatnya sendiri. Format bawaannya format surat jalan biasa +
       kode RETUR (dnFormatRetur), jadi dikenali dari nomornya. */
    Retur: {
      key: "do_lokal_retur",
      get label() { return tt("Surat Jalan Lokal Retur", "Local Return Delivery Note"); },
    },
    /* PER PERAN (23 Des 2026): semua peran kecuali Viewer membuat surat
       jalan -- masing-masing satu deret & riwayat sendiri, dipakai untuk
       semua Jenis DO (payload.doKind). Nomor returnya di deret yang sama,
       hanya formatnya sendiri: kunci `<key>_retur`, bawaannya berkode RETUR
       (dnFormatRetur). Peran selain EXIM terkunci ke deretnya; EXIM
       memilih di "Seri Nomor" (do-lines.js doTerapkanSeri). Nomornya
       diterbitkan next_sj_number (migration-surat-jalan-peran.sql). */
    Purchasing: {
      key: "do_purchasing",
      peran: "purchasing",
      get label() { return tt("Surat Jalan Purchasing", "Purchasing Delivery Note"); },
      pattern: "{SEQ}/PRC/{ROM}/{YYYY}",
    },
    Engineering: {
      key: "do_engineering",
      peran: "engineering",
      get label() { return tt("Surat Jalan Engineering", "Engineering Delivery Note"); },
      pattern: "{SEQ}/ENG/{ROM}/{YYYY}",
    },
    PPIC: {
      key: "do_ppic",
      peran: "ppic",
      get label() { return tt("Surat Jalan PPIC", "PPIC Delivery Note"); },
      pattern: "{SEQ}/PPIC/{ROM}/{YYYY}",
    },
    Marketing: {
      key: "do_marketing",
      peran: "marketing",
      get label() { return tt("Surat Jalan Marketing", "Marketing Delivery Note"); },
      pattern: "{SEQ}/MKT/{ROM}/{YYYY}",
    },
    Finance: {
      key: "do_finance",
      peran: "finance",
      get label() { return tt("Surat Jalan Finance", "Finance Delivery Note"); },
      pattern: "{SEQ}/FIN/{ROM}/{YYYY}",
    },
  },
  /* PO BERNOMOR PER ROLE (19 Des 2026): EXIM, Purchasing & Engineering
     masing-masing punya deret sendiri -- format & nomor awalnya diatur
     terpisah di Atur Nomor Urut. Deret mengikuti role pengaju: pilihan
     "Seri Nomor" di form PO terkunci untuk Purchasing & Engineering, EXIM
     boleh memilih (po-form.js poTerapkanSeri). PO lama (sebelum dipisah)
     tetap di deret EXIM ("po"). Riwayatnya bertab All | EXIM | Purchasing
     | Engineering (DOCNUM_SUBTYPES_SEMUA). Purchasing & Engineering
     menerbitkan nomornya lewat next_po_pr_number (migration-ppic-pr.sql). */
  po: {
    EXIM: { key: "po", label: "PO EXIM", pattern: "DDI-{YYYYMMDD}-{SEQ}" },
    Purchasing: { key: "po_purchasing", label: "PO Purchasing", pattern: "DDI-PUR-{YYYYMMDD}-{SEQ}" },
    Engineering: { key: "po_engineering", label: "PO Engineering", pattern: "DDI-ENG-{YYYYMMDD}-{SEQ}" },
  },
};
/* Jenis yang riwayatnya punya tab "All" di depan sub-jenisnya -- seluruh
   deretnya sekaligus (bawaan). Tanpa pilihan tab, riwayat jenis lain
   mengikuti sub-jenis di form. */
const DOCNUM_SUBTYPES_SEMUA = new Set(["po"]);
// doc_type satu sub-jenis: deretnya, dan deret Local Sale-nya (invoice)
const dnDeretSub = (s) => [s.key, s.lokal].filter(Boolean);
// Semua doc_type satu jenis dokumen
const dnSemuaDeret = (tab) => Object.values(DOCNUM_SUBTYPES[tab]).flatMap(dnDeretSub);
// Semua deret Surat Jalan (do, do_lokal, do_lokal_retur, do_<peran>)
const dnJenisSj = (k) => /^do(_|$)/.test(String(k || ""));
// Jenis DO (payload.doKind) & sebutannya di form, riwayat, Detail
const SJ_JENIS = {
  Export: () => "Export",
  Lokal: () => tt("Lokal", "Local"),
  Retur: () => tt("Lokal Retur", "Local Return"),
};
// Memakai surat jalan Lokal: kiriman biasa & retur
const sjLokal = (jenis) => jenis === "Lokal" || jenis === "Retur";
/* RIWAYAT SURAT JALAN: DUA TINGKAT (23 Des 2026). Tab pertama Export |
   Lokal | Lokal Retur (SJ_JENIS); di dalamnya All | EXIM | Purchasing | ...
   = deret nomornya. Satu deret peran dipakai untuk semua Jenis DO, jadi yang
   memisahkannya payload.doKind; deret EXIM sudah terpisah dari doc_type-nya
   (do / do_lokal / do_lokal_retur).
   docNumHistorySub: "Lokal/Purchasing"; "Lokal" = All; null = Jenis DO di
   form. */
function dnTabSj() {
  const [pilih, seri = ""] = String(docNumHistorySub || "").split("/");
  const panel = docNumPanelEl("do");
  const isian = panel && panel.querySelector("[data-dn-subtype]");
  const jenis = pilih || (isian && isian.value);
  return { jenis: SJ_JENIS[jenis] ? jenis : "Export", seri };
}
/* Deret yang riwayatnya boleh dibuka peran ini: EXIM semuanya; peran lain
   deretnya sendiri -- Marketing juga deret EXIM (sejak dulu melihat
   dokumennya). */
function dnDeretSj(jenis) {
  const subs = DOCNUM_SUBTYPES.do;
  const semua = typeof canEdit !== "function" || canEdit();
  const peran = semua ? "" : peranSaya();
  return Object.keys(subs)
    .filter((k) => (subs[k].peran ? semua || subs[k].peran === peran : k === jenis && (semua || peran === "marketing")))
    .map((k) => ({ label: subs[k].peran ? k : "EXIM", key: subs[k].key }));
}
/* Surat Jalan deret peran memuat semua Jenis DO sekaligus: disaring isian
   Jenis DO-nya. Tab All = deret EXIM jenis itu ATAU deret peran berjenis itu. */
function dnSaringSj(kueri) {
  if (docNumActiveTab !== "do") return kueri;
  const { jenis } = dnTabSj();
  const exim = DOCNUM_SUBTYPES.do[jenis].key;
  const deret = docNumHistoryJenis();
  if (!deret.includes(exim)) return kueri.filter("payload->>doKind", "eq", jenis);
  return deret.length > 1 ? kueri.or(`doc_type.eq.${exim},payload->>doKind.eq.${jenis}`) : kueri;
}
/* RIWAYAT INVOICE: DUA TINGKAT (24 Des 2026). Tab luar Export | Local Sale,
   di dalamnya Commercial | Non-Commercial. docNumHistorySub:
   "Lokal/Non-Commercial"; null = pilihan di form. */
function dnTabInvoice() {
  const panel = docNumPanelEl("invoice");
  const isian = (k) => ((panel && panel.querySelector(`[data-dn="${k}"]`)) || {}).value;
  const [jual, jenis] = docNumHistorySub ? String(docNumHistorySub).split("/") : [isian("jenisJual"), isian("invoiceKind")];
  return { jual: jual === "Lokal" ? "Lokal" : "Export", jenis: DOCNUM_SUBTYPES.invoice[jenis] ? jenis : "Commercial" };
}
// Aturan yang sama dengan invoiceLokal (invoice-jual.js): tanpa Jenis Penjualan, IDR = Local Sale
function dnSaringInvoice(kueri) {
  if (docNumActiveTab !== "invoice") return kueri;
  return kueri.or(
    dnTabInvoice().jual === "Lokal"
      ? "payload->>jenisJual.eq.Lokal,and(payload->>jenisJual.is.null,payload->>currency.eq.IDR)"
      : "payload->>jenisJual.eq.Export,and(payload->>jenisJual.is.null,or(payload->>currency.is.null,payload->>currency.neq.IDR))",
  );
}
// Deret PO (po, po_purchasing, po_engineering)
const dnJenisPo = (k) => /^po(_|$)/.test(String(k || ""));

const DOCNUM_TYPES = {
  invoice: {
    label: "Invoice",
    pad: 3,
    // Cadangan kalau sub-jenisnya tidak terpilih — bentuknya harus sama.
    pattern: "DDI - CRBM - {ROM} - {SEQ}",
  },
  do: {
    get label() { return tt("Delivery Order / Surat Jalan", "Delivery Order / Delivery Note"); },
    pad: 3,
    pattern: "{SEQ}/DDI/EXIM-LOG/{ROM}/{YYYY}",
  },
  fund: {
    // Sama dengan nama tabnya (Pengajuan Dana) -- Detail, pesan riwayat kosong, Atur Nomor Urut
    get label() { return tt("Pengajuan Dana", "Fund Request"); },
    pad: 3,
    pattern: "{SEQ}/EXIM/DDI/{ROM}/{YYYY}",
  },
  /* PR (js/features/po-form.js) -- diajukan sendiri sejak 19 Des 2026
     (dulu ikut nomor PO). Tanggal di nomornya = Tanggal Permintaan. */
  pr: {
    get label() { return tt("PR (Permintaan Pembelian)", "PR (Purchase Request)"); },
    pad: 3,
    pattern: "DDI-PR-{YYYYMMDD}-{SEQ}",
  },
  /* PO (js/features/po-form.js): deretnya per role (DOCNUM_SUBTYPES.po),
     PR-nya dipilih di Linked PR. Tanggal di nomornya = Tanggal PO. PO lama
     (sebelum 19 Des 2026) membawa PR-nya sendiri. */
  po: {
    get label() { return tt("PO (Purchase Order)", "PO (Purchase Order)"); },
    pad: 3,
    pattern: "DDI-{YYYYMMDD}-{SEQ}",
  },
  letter: {
    get label() { return tt("Surat Keluar", "Outgoing Letter"); },
    pad: 3,
    pattern: "DDI-{SEQ}/EXIM-LOG/{ROM}/{YYYY}",
  },
};

const DOCNUM_DEFAULT_TAB = "invoice";

// Kolom tersendiri di tabel document_numbers
const DOCNUM_COLUMN_FIELDS = new Set(["docDate", "requester", "department"]);

/* TAB YANG SEDANG DIBUKA, DIINGAT ANTAR KUNJUNGAN.

   Tanpa disimpan, memuat ulang halaman selalu melempar kembali ke tab
   Invoice -- dan orang yang sedang mengerjakan Pengajuan Dana harus
   mengklik ulang tiap kali. Disimpan di peramban, bukan di alamat,
   supaya menyalin tautan #/docnum tetap berarti "halaman nomor
   dokumen", bukan tab tertentu milik orang lain. */
const DOCNUM_TAB_KEY = "exim.docnumTab";

function bacaDocNumTabTersimpan() {
  try {
    const v = localStorage.getItem(DOCNUM_TAB_KEY);
    return dnTabBoleh(v) ? v : dnTabBawaan();
  } catch (e) {
    // Penyimpanan bisa dimatikan peramban; bukan alasan untuk gagal.
    return dnTabBawaan();
  }
}

/* TAB MENURUT PERAN (session.js: `docnum` di PERAN, bolehBukaTabDocNum):
   Finance hanya Invoice & Pengajuan Dana, Purchasing, Engineering & PPIC
   hanya PR & PO, peran lain semua jenis. Tab bawaan = Invoice, atau tab
   pertama yang terbuka bagi peran itu. */
const dnTabBoleh = (v) =>
  !!v && !!DOCNUM_TYPES[v] && (typeof bolehBukaTabDocNum !== "function" || bolehBukaTabDocNum(v));
const dnTabBawaan = () =>
  // Peran bertab terbatas: urutan `docnum`-nya (Purchasing dst. tetap mulai dari PR)
  (typeof aturanPeran === "function" && (aturanPeran().docnum || []).find(dnTabBoleh)) ||
  (dnTabBoleh(DOCNUM_DEFAULT_TAB) ? DOCNUM_DEFAULT_TAB : Object.keys(DOCNUM_TYPES).find(dnTabBoleh) || DOCNUM_DEFAULT_TAB);

let docNumActiveTab = bacaDocNumTabTersimpan();
/* Sub-jenis yang sedang DITELUSURI di riwayat. null = ikut pilihan di
   form. Dipisah supaya riwayat Lokal bisa dibuka tanpa mengubah form
   yang sedang diisi. */
let docNumHistorySub = null;
let docNumBusy = false;

/* ---------- pembentukan nomor ---------- */

// "2026"; kalau suatu saat ada yang perlu reset BULANAN
/* Jenis yang ditampilkan di RIWAYAT. Tab riwayat menang; kalau belum
   dipilih, ikut sub-jenis yang sedang aktif di form. */
function docNumHistoryKey() {
  return docNumHistoryJenis().join(",");
}
/* doc_type yang dibaca riwayat: satu sub-jenis, atau -- tab "All" jenis
   ber-DOCNUM_SUBTYPES_SEMUA (PO) tanpa tab sub-jenis terpilih, dan tab All
   Surat Jalan -- semua deretnya. */
function docNumHistoryJenis() {
  const subs = DOCNUM_SUBTYPES[docNumActiveTab];
  if (docNumActiveTab === "do") {
    const { jenis, seri } = dnTabSj();
    const deret = dnDeretSj(jenis);
    const pilih = deret.filter((d) => d.label === seri);
    const kunci = (pilih.length ? pilih : deret).map((d) => d.key);
    return kunci.length ? kunci : [subs[jenis].key];
  }
  if (docNumActiveTab === "invoice") return dnDeretSub(subs[dnTabInvoice().jenis]);
  if (subs && docNumHistorySub && subs[docNumHistorySub]) return [subs[docNumHistorySub].key];
  if (subs && DOCNUM_SUBTYPES_SEMUA.has(docNumActiveTab)) return Object.values(subs).map((s) => s.key);
  return [resolveDocNumType(docNumActiveTab).key];
}

/* Tab riwayat yang berlaku: yang dipilih di riwayat, atau -- belum dipilih --
   menurut form. Dua tab bisa membaca doc_type yang sama (Export & Local Sale),
   jadi tabnya ikut menjadi kunci simpanan riwayat. */
function dnSubBerlaku() {
  if (docNumActiveTab === "invoice") {
    const { jual, jenis } = dnTabInvoice();
    return `${jual}/${jenis}`;
  }
  if (docNumActiveTab === "do") {
    const { jenis, seri } = dnTabSj();
    return seri ? `${jenis}/${seri}` : jenis;
  }
  return docNumHistorySub || "";
}

/* TAB RIWAYAT LEWAT ISI PAYLOAD.

   Berbeda dari sub-jenis: Jenis Pengeluaran TIDAK memisahkan seri
   nomor -- seluruh pengajuan dana memakai satu urutan. Jadi tabnya
   tidak boleh lewat DOCNUM_SUBTYPES (itu akan memecah penomorannya);
   yang disaring isi payload-nya.

   Tab "Semua" sengaja ada dan jadi bawaan. Pengajuan lama tersimpan
   dengan pilihan dropdown yang dulu ("Biaya Kepabeanan", "Freight /
   Trucking", "Operasional") -- tanpa tab ini, riwayat itu tidak akan
   cocok dengan tab mana pun dan seolah lenyap. */
const DOCNUM_HISTORY_FILTERS = {
  fund: {
    field: "expenseType",
    options: ["Billing", "Billing SPTNP", "Freight", "Storage", "Tax Advance", "Lainnya"],
  },
};

/* Saringan tambahan berdasarkan isi payload, untuk jenis yang tabnya
   bukan sub-jenis (Pengajuan Dana). Dikembalikan sebagai argumen
   .filter() supaya bisa disebar; kalau tidak ada saringan, memakai
   pembanding yang selalu benar -- lebih aman daripada mencabangkan
   rantai kueri di dua tempat. */
/* ------------------------------------------------------------------
   PENCARIAN RIWAYAT

   Dikirim ke DATABASE, bukan menyaring baris di layar: riwayatnya
   berhalaman di server (5-50 baris per halaman), jadi saringan di
   layar hanya mencari di halaman yang kebetulan sedang tampil --
   nomor yang dicari di halaman 3 tidak akan pernah ketemu. Jumlah &
   halamannya ikut mengikuti hasil pencarian.

   Kolom yang dicari mencakup isian semua jenis dokumen sekaligus
   (penerima invoice, surat jalan, pengajuan dana, surat keluar); isian
   yang tidak dimiliki suatu jenis bernilai kosong dan tidak pernah
   cocok. NOMINAL (Nilai pengajuan dana, Amount invoice) dihitung di
   aplikasi, tidak tersimpan di database -- kata kunci berupa angka
   dicocokkan di aplikasi atas seluruh riwayat (dnAngkaCari).
------------------------------------------------------------------ */
let docNumCari = "";

/* STATUS BAYAR Pengajuan Dana, sama di riwayat, tab Summary & dialog Export.
   "lewat" = belum lunas dan jatuh temponya sebelum hari ini -- baris yang
   tanggal Jatuh Tempo-nya merah (dnSelJatuhTempo). */
const DN_STATUS_BAYAR = {
  lunas: () => tt("Lunas", "Paid"),
  belum: () => tt("Belum Lunas", "Unpaid"),
  lewat: () => tt("Lewat Jatuh Tempo", "Overdue"),
};
const dnPilihanBayar = () => Object.entries(DN_STATUS_BAYAR).map(([status, label]) => [status, label()]);
const dnLewatTempo = (jatuhTempo, lunas) => !lunas && !!jatuhTempo && jatuhTempo < todayISO();
const dnCocokBayar = (status, jatuhTempo, lunas) =>
  !status || (status === "lewat" ? dnLewatTempo(jatuhTempo, lunas) : lunas === (status === "lunas"));

/* SARINGAN STATUS BAYAR riwayat: "" semua, atau kunci DN_STATUS_BAYAR.
   Dikirim ke database seperti kotak cari -- riwayatnya berhalaman di
   server, dan menyaring baris di layar hanya menyaring halaman yang
   sedang tampil. Lunas = payload.paidAt terisi; membatalkan lunas
   MENGHAPUS kuncinya (dnSetelBayar), jadi belum lunas = kosong. Tanggal
   tersimpan "YYYY-MM-DD": dibandingkan sebagai teks pun urutannya benar;
   gt "" menyisihkan jatuh tempo yang dikosongkan. */
let docNumSaringBayar = "";
function dnTerapkanSaringBayar(kueri) {
  if (docNumActiveTab !== "fund" || !docNumSaringBayar) return kueri;
  if (docNumSaringBayar === "lunas") return kueri.not("payload->>paidAt", "is", null);
  const belum = kueri.is("payload->>paidAt", null);
  return docNumSaringBayar === "lewat" ? belum.gt("payload->>invoiceDueDate", "").lt("payload->>invoiceDueDate", todayISO()) : belum;
}

/* RENTANG TANGGAL di riwayat Pengajuan Dana, menurut tanggal yang dipilih
   di dalam kotaknya (date-range-picker.js). Dikirim ke database seperti
   kotak cari & status bayar, jadi berlaku untuk SELURUH riwayat, bukan cuma
   halaman yang sedang tampil -- dan jumlah halamannya ikut menyusut. Tanggal
   payload tersimpan "YYYY-MM-DD" (paidAt lewat set_fund_paid juga), jadi
   dibandingkan sebagai teks pun urutannya benar. */
const DN_DASAR_TANGGAL = {
  terbit: { kolom: "doc_date", label: () => tt("Tanggal Terbit", "Date of Issue") },
  invoice: { kolom: "payload->>invoiceDate", label: () => tt("Tanggal Invoice", "Invoice Date") },
  jatuhTempo: { kolom: "payload->>invoiceDueDate", label: () => tt("Jatuh Tempo", "Due Date") },
  bayar: { kolom: "payload->>paidAt", label: () => tt("Tanggal Bayar", "Paid Date") },
};
// Isi pilihan jenis tanggal pemilih rentang; yang pertama = bawaannya
const dnPilihanTanggal = (...jenis) => () => jenis.map((k) => [k, DN_DASAR_TANGGAL[k].label()]);
const DN_TANPA_RENTANG = ["", "", "terbit"];
let docNumRentang = DN_TANPA_RENTANG; // [dari, sampai, jenis tanggal]
const dnPemilihRentang = buatRentangTanggal($("#docNumRentang"), {
  jenis: dnPilihanTanggal("terbit", "invoice", "jatuhTempo", "bayar"),
  pintas: RENTANG_PINTAS_DANA,
  onApply: (...rentang) => {
    const perlu = docNumRentang[0] || rentang[0]; // jenisnya saja yang berganti: isinya sama
    docNumRentang = rentang;
    if (!perlu) return;
    docNumPage = 1;
    renderDocNumHistory();
  },
});
function dnTerapkanSaringTanggal(kueri) {
  const [dari, sampai, jenis] = docNumRentang;
  if (docNumActiveTab !== "fund" || !dari) return kueri;
  const { kolom } = DN_DASAR_TANGGAL[jenis];
  return kueri.gte(kolom, dari).lte(kolom, sampai);
}
function dnLepasRentang() {
  docNumRentang = DN_TANPA_RENTANG;
  dnPemilihRentang.setel(...DN_TANPA_RENTANG);
}

/* TAB KHUSUS riwayat Pengajuan Dana (Satu Mobil, Summary, Report): mengganti
   isi riwayat, bukan menyaringnya -- nilainya penanda, bukan jenis
   pengeluaran. Didaftarkan modulnya sendiri, urut seperti tombolnya:
     { ikon, nama(), gambar(box, bar), gambarUlang() -> true bila isinya cukup
       digambar dari salinan yang ada, tanpaAlat = tanpa kotak cari, muat
       ulang & Export (Report punya muat ulang & unduhannya sendiri) } */
const DN_TAB_KHUSUS = new Map();
const dnTabKhusus = () => (docNumActiveTab === "fund" && DN_TAB_KHUSUS.get(docNumHistorySub)) || null;

/* Saringan status bayar & rentang tanggal hanya tampil di Pengajuan
   Dana, dan TIDAK di tab Summary / Report -- keduanya punya saringan
   sendiri; dua pilihan untuk hal yang sama di satu layar hanya menunggu
   saatnya saling bertentangan. */
function dnTampilkanSaringBayar() {
  const sembunyi = docNumActiveTab !== "fund" || !!dnTabKhusus();
  document.querySelectorAll(".dn-saring-bayar, .dn-saring-tanggal").forEach((el) => el.classList.toggle("d-none", sembunyi));
  /* Export Excel (fund-export.js): saringannya di dialognya sendiri, jadi
     tampil juga di tab Summary -- tidak di Report, yang punya unduhan Excel
     sendiri, dan tidak di jenis dokumen lain. */
  const ekspor = document.getElementById("btnDnEkspor");
  const khusus = dnTabKhusus() || {};
  if (ekspor) ekspor.classList.toggle("d-none", docNumActiveTab !== "fund" || !!khusus.tanpaAlat || typeof fexBuka !== "function");
  document.querySelector(".docnum-history-aksi").classList.toggle("d-none", !!khusus.tanpaAlat);
}
/* `payload->>docNo` = isian "Doc No" di Form Pengajuan Dana (diketik
   manual, fund-docno.js): mencari Doc No sama saja dengan mencari nomor
   suratnya. Kolom ini juga dicocokkan di tab Summary (fsumSaring). */
const DN_KOLOM_CARI = [
  "doc_number", "requester", "department",
  "payload->>payee", "payload->>customer", "payload->>receiver",
  "payload->>recipient", "payload->>subject", "payload->>notes",
  "payload->>invoiceNo", "payload->>billingNo", "payload->>poNo", "payload->>reference",
  "payload->>blAwb", "payload->>docNo",
  "payload->>termsDelivery", "payload->>termPayment",
  "payload->>finalDestination", "payload->>carrier",
  "payload->>transactionType",
  // PO & PR: supplier, No. Pembelian PR, nama produk, departemen peminta, PR tertaut
  "payload->>poPenjualNama", "payload->>prNo", "payload->>prProduk", "payload->>prDepartemen", "payload->>prNomor",
];
/* Filter `or` PostgREST untuk kata kunci, atau null. Tanda yang punya
   arti khusus di sintaks filter -- koma, kurung, kutip, garis miring
   terbalik -- dan wildcard (%, *) dibuang: kata kunci "PT (Persero)"
   tidak boleh memecah filternya jadi potongan yang tidak valid.
   Nilainya dikutip ganda supaya titik & spasi aman. */
/* Jenis Transaksi di tabel riwayat: ikon moda + istilahnya. Pengajuan
   lama yang belum punya isian ini tampil "—". */
function dnTeksTransaksi(v) {
  const teks = fundJenisTransaksiBaku(v);
  if (!teks) return "\u2014";
  const ikon = /^Sea/.test(teks) ? "bi-water" : /^Air/.test(teks) ? "bi-airplane" : /Truck/i.test(teks) ? "bi-truck" : "bi-shop";
  return `<span class="dn-transaksi"><i class="bi ${ikon}"></i> ${escapeHtml(teks)}</span>`;
}

/* Carrier untuk tabel riwayat invoice: PERSIS yang tercetak di CIPL
   (carrierCipl -- isian Carrier, kalau kosong dari Jadwal Terkait;
   kiriman udara cukup No Flight). */
function dnCarrierInvoice(p) {
  const jadwal = p.shipmentId && typeof ciplCariShipment === "function" ? ciplCariShipment(p.shipmentId) : null;
  return carrierCipl(p, jadwal);
}

// Kata kunci bersih -- sama untuk filter database & pencocokan di aplikasi
function dnKataCari(q) {
  return String(q || "").replace(/[,()"\\%*]/g, " ").replace(/\s+/g, " ").trim();
}

function dnFilterCari(q) {
  const bersih = dnKataCari(q);
  if (!bersih) return null;
  return DN_KOLOM_CARI.map((k) => `${k}.ilike."%${bersih}%"`).join(",");
}

/* PENCARIAN NOMINAL. Kata kunci berupa angka -- "139.731", "139731",
   "Rp. 139.731", "15.242.517", "USD 1,234.56" -- juga dicari di kolom
   Nilai (Pengajuan Dana) / Amount (Invoice). Yang dicocokkan angka-
   angkanya saja, jadi ditulis dengan atau tanpa pemisah ribuan sama
   saja. Minimal 3 angka; kata kunci yang memuat huruf lain
   ("IN-WL2610-00060") bukan nominal. "139.731,00" ikut dicari sebagai
   "139.731" (rupiah tampil tanpa sen). Hasil: [] = bukan nominal. */
function dnAngkaCari(q) {
  const teks = String(q || "")
    .trim()
    .replace(/^(?:rp\.?|idr|usd|us\$|\$)\s*/i, "")
    .replace(/\s*(?:idr|usd)$/i, "")
    .replace(/[.,]-$/, "");
  if (!/^\d[\d.,\s]*$/.test(teks)) return [];
  const calon = [teks];
  if (/[.,]0{1,2}$/.test(teks)) calon.push(teks.replace(/[.,]0{1,2}$/, ""));
  return [...new Set(calon.map((x) => x.replace(/\D/g, "")))].filter((x) => x.length >= 3);
}

// Nilai satu baris persis seperti tampil di tabelnya; "" = jenis tanpa kolom nilai
function dnTeksNilaiBaris(r, jenisKey) {
  const p = r.payload || {};
  if (jenisKey === "fund") return frNilai(frTotalPengajuan(p), p.currency || "IDR");
  if (jenisKey === "invoice") return dnTeksNilaiInvoice(r);
  if (dnJenisPo(jenisKey)) return dnTeksNilaiPo(p);
  if (jenisKey === "pr") return dnTeksNilaiPr(p);
  return "";
}
// Perkiraan harga PR seperti tampil di riwayatnya; "" bila tanpa harga
function dnTeksNilaiPr(p) {
  if (typeof poTotal !== "function") return "";
  const pr = poTotal("pr", p.prItems || []);
  return pr ? `${p.prMataUang || "IDR"} ${formatNilai(pr)}` : "";
}

/* PR & PO: KATA KUNCI DICARI DI SELURUH ISIANNYA (19 Des 2026) -- nomor,
   tanggal (juga dd-mm-yyyy), drafter, departemen, dan semua isi payload
   termasuk daftar barang (nama, spesifikasi, supplier, catatan, harga,
   satuan) dan PR tertautnya. Tiap kata harus ada (urutan bebas); tanda
   baca diabaikan ("DDI-PR-20261219" = "ddi pr 20261219"). Dihitung di
   aplikasi atas seluruh riwayat jenis itu, seperti pencarian nominal. */
const dnCariSemuaIsian = (jenisKey) => jenisKey === "pr" || dnJenisPo(jenisKey);
const dnTeksIsianSimpan = new WeakMap();
function dnTeksSemuaIsian(r) {
  let teks = dnTeksIsianSimpan.get(r);
  if (teks != null) return teks;
  const bagian = [r.doc_number, r.doc_date, r.doc_date ? fmtDate(r.doc_date) : "", r.requester, r.department];
  const kumpul = (v) => {
    if (v == null || v === "") return;
    if (Array.isArray(v)) return v.forEach(kumpul);
    if (typeof v === "object") return Object.values(v).forEach(kumpul);
    const s = String(v);
    bagian.push(s);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) bagian.push(fmtDate(s));
  };
  kumpul(r.payload);
  // Tiap isian berpemisah (\u0001) -- juga versi tanpa tanda bacanya, jadi kata tidak cocok melintasi dua isian
  const isian = bagian.filter((x) => x != null && x !== "").map((x) => String(x).toLowerCase());
  teks = isian.join(" \u0001 ") + " \u0002 " + isian.map((x) => x.replace(/[^\p{L}\p{N}]+/gu, "")).join("\u0001");
  dnTeksIsianSimpan.set(r, teks);
  return teks;
}
function dnCocokSemuaIsian(r, q) {
  const kata = dnKataCari(q).toLowerCase().split(" ").filter(Boolean);
  if (!kata.length) return false;
  const teks = dnTeksSemuaIsian(r);
  return kata.every((k) => {
    if (teks.includes(k)) return true;
    const rapat = k.replace(/[^\p{L}\p{N}]+/gu, "");
    return !!rapat && teks.includes(rapat);
  });
}

// TOTAL PO (atau perkiraan PR bila PO belum berharga) seperti tampil di riwayat; "" bila tanpa harga
function dnTeksNilaiPo(p) {
  if (typeof poTotal !== "function") return "";
  const po = poTotal("po", p.poItems || []);
  if (po) return `${p.currency || "USD"} ${formatNilai(po)}`;
  const pr = poTotal("pr", p.prItems || []);
  return pr ? `${p.prMataUang || "IDR"} ${formatNilai(pr)}` : "";
}

/* Cocok = isian teks yang sama dengan filter database (DN_KOLOM_CARI,
   tanpa beda huruf) ATAU nilainya memuat nominal yang dicari. */
function dnCocokCari(r, jenisKey, q) {
  // PR & PO: seluruh isian (termasuk daftar barang) -- nominal ikut lewat teksnya
  if (dnCariSemuaIsian(r.doc_type || jenisKey)) {
    if (dnCocokSemuaIsian(r, q)) return true;
    const angkaPr = dnAngkaCari(q);
    const nilaiPr = angkaPr.length ? dnTeksNilaiBaris(r, r.doc_type || jenisKey).replace(/\D/g, "") : "";
    return !!nilaiPr && angkaPr.some((a) => nilaiPr.includes(a));
  }
  const kata = dnKataCari(q).toLowerCase();
  const p = r.payload || {};
  const cocokTeks =
    !!kata &&
    DN_KOLOM_CARI.some((k) => {
      const v = k.startsWith("payload->>") ? p[k.slice(10)] : r[k];
      return v != null && String(v).toLowerCase().includes(kata);
    });
  if (cocokTeks) return true;
  const angka = dnAngkaCari(q);
  const nilai = angka.length ? dnTeksNilaiBaris(r, jenisKey).replace(/\D/g, "") : "";
  return !!nilai && angka.some((a) => nilai.includes(a));
}

/* Seluruh baris yang lolos saringan lain, per 1.000 (batas satu permintaan
   Supabase). PENCARIAN BERUNTUN (19 Des 2026): hasilnya disimpan sebentar
   per keadaan riwayat tanpa kata kunci & halaman -- mengetik huruf
   berikutnya / pindah halaman hasil pencarian menyaring di memori, tidak
   mengambil seluruh riwayat lagi. Basi bila ada penulisan (versi simpanan)
   atau sesudah DN_SEMUA_SEGAR_MS. */
const DN_SEMUA_SEGAR_MS = 30000;
let dnSemuaSimpan = null; // { kunci, versi, waktu, janji }
function dnAmbilSemuaRiwayatSimpan(kueriDasar) {
  const kunci = dnDenganKeadaan({ cari: "", hal: 1 }, dnKunciRiwayat);
  const ada = dnSemuaSimpan;
  if (!dnSimpananMati && ada && ada.kunci === kunci && ada.versi === dnSimpananVersi && Date.now() - ada.waktu < DN_SEMUA_SEGAR_MS) return ada.janji;
  const isi = { kunci, versi: dnSimpananVersi, waktu: Date.now(), janji: null };
  isi.janji = dnAmbilSemuaRiwayat(kueriDasar).catch((e) => {
    if (dnSemuaSimpan === isi) dnSemuaSimpan = null;
    throw e;
  });
  dnSemuaSimpan = isi;
  return isi.janji;
}
async function dnAmbilSemuaRiwayat(kueriDasar) {
  const semua = [];
  for (let mulai = 0; mulai < 50000; mulai += 1000) {
    const { data, error } = await kueriDasar()
      .order("created_at", { ascending: false })
      .order("id")
      .range(mulai, mulai + 999);
    if (error) throw error;
    semua.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return semua;
}

function docNumPayloadFilter() {
  const saring = DOCNUM_HISTORY_FILTERS[docNumActiveTab];
  if (!saring || !docNumHistorySub) return ["id", "not.is", null];
  return [`payload->>${saring.field}`, "eq", docNumHistorySub];
}

function renderDocNumSubTabs() {
  const box = document.getElementById("docNumSubTabs");
  if (!box) return;

  const subs = DOCNUM_SUBTYPES[docNumActiveTab];
  const saring = DOCNUM_HISTORY_FILTERS[docNumActiveTab];
  const tombol = (nilai, teks, aktif) =>
    `<button type="button" class="docnum-subtab${aktif ? " active" : ""}" data-dn-subtab="${escapeAttr(nilai)}">${escapeHtml(teks)}</button>`;
  // Tingkat kedua (deret nomor): Surat Jalan -- hanya bila ada pilihannya -- & Invoice
  const dalam = document.getElementById("docNumSeriTabs");
  const sj = docNumActiveTab === "do" ? dnTabSj() : null;
  const inv = docNumActiveTab === "invoice" ? dnTabInvoice() : null;
  const deretSj = sj ? dnDeretSj(sj.jenis) : [];
  if (dalam) {
    const butir = inv
      ? Object.keys(subs).map((k) => tombol(`${inv.jual}/${k}`, k, k === inv.jenis))
      : deretSj.length > 1
      ? [["", "All"], ...deretSj.map((d) => [d.label, d.label])].map(([seri, teks]) => tombol(seri ? `${sj.jenis}/${seri}` : sj.jenis, teks, seri === sj.seri))
      : [];
    dalam.classList.toggle("d-none", !butir.length);
    dalam.innerHTML = butir.join("");
    if (butir.length) dnTabAktifTerlihat(dalam);
  }
  if (!subs && !saring) {
    box.classList.add("d-none");
    box.innerHTML = "";
    return;
  }
  box.classList.remove("d-none");

  if (sj) {
    box.innerHTML = Object.keys(SJ_JENIS).map((k) => tombol(k, SJ_JENIS[k](), k === sj.jenis)).join("");
    dnTabAktifTerlihat(box);
    return;
  }
  if (inv) {
    box.innerHTML = [["Export", "Export"], ["Lokal", "Local Sale"]].map(([k, teks]) => tombol(`${k}/${inv.jenis}`, teks, k === inv.jual)).join("");
    dnTabAktifTerlihat(box);
    return;
  }
  if (subs) {
    const aktif = docNumHistoryKey();
    // Tab "All" (PO): seluruh deret, aktif selama tidak ada sub-jenis yang dipilih
    const semua = DOCNUM_SUBTYPES_SEMUA.has(docNumActiveTab) ? tombol("", "All", !(docNumHistorySub && subs[docNumHistorySub])) : "";
    box.innerHTML = semua + Object.keys(subs).map((label) => tombol(label, label, subs[label].key === aktif)).join("");
    dnTabAktifTerlihat(box);
    return;
  }

  const semua = t("f.semua");
  box.innerHTML = [null, ...saring.options]
    .map((label) => {
      const nilai = label === null ? "" : label;
      // Nilai tab tetap nilai tersimpan; hanya teksnya yang diterjemahkan.
      const teks = label === null ? semua : label === "Lainnya" ? tt("Lainnya", "Other") : label;
      return tombol(nilai, teks, (docNumHistorySub || "") === nilai);
    })
    .concat(
      docNumActiveTab !== "fund" ? [] : [...DN_TAB_KHUSUS].map(([kunci, x]) =>
        `<button type="button" class="docnum-subtab docnum-subtab--summary${docNumHistorySub === kunci ? " active" : ""}" data-dn-subtab="${kunci}"><i class="bi ${x.ikon}" aria-hidden="true"></i> ${escapeHtml(x.nama())}</button>`),
    )
    .join("");
  dnTabAktifTerlihat(box);
}

/* Di ponsel baris tab ini digeser mendatar (lihat .docnum-subtabs di
   docnum.css). Setiap kali digambar ulang -- ganti bahasa, simpan
   nomor -- posisi gesernya kembali ke awal, dan tab aktif di ujung
   kanan (Summary) bisa tersembunyi di luar layar padahal sedang
   dipakai. Digeser LEWAT scrollLeft baris ini sendiri, bukan
   scrollIntoView: yang terakhir juga menggulir halaman kalau barisnya
   sedang di luar layar. */
function dnTabAktifTerlihat(baris) {
  /* Diukur di bingkai berikutnya, sesudah seluruh layar No. Dokumen
     selesai digambar: mengukur di tengah penggambaran memaksa halaman
     ditata dua kali (±25ms tiap kali layar ini dibuka). */
  requestAnimationFrame(() => {
    if (!baris.isConnected) return;
    const aktif = baris.querySelector(".docnum-subtab.active");
    if (aktif && baris.scrollWidth > baris.clientWidth)
      baris.scrollLeft = aktif.offsetLeft - (baris.clientWidth - aktif.offsetWidth) / 2;
  });
}

/* Format invoice Local Sale: miliknya sendiri; belum pernah diatur = sama
   dengan Export yang berlaku. Mengubah format Export tidak ikut mengubahnya
   (formatNomorSimpan). */
const dnFormatLokal = (sub) => formatNomorUntuk(sub.lokal) || formatNomorUntuk(sub.key);
/* Format bawaan nomor retur: format surat jalan biasa yang berlaku (`sub` =
   Lokal, atau deret peran) dengan kode RETUR sesudah nomor urutnya --
   "012/EXIM-LOG/XII/2026" -> "001/RETUR/EXIM-LOG/XII/2026". */
function dnFormatRetur(sub) {
  const biasa = formatNomorUntuk(sub.key) || { pola: sub.pattern, digit: DOCNUM_TYPES.do.pad };
  return { pola: biasa.pola.replace("{SEQ}", "{SEQ}/RETUR"), digit: biasa.digit };
}
// "DDI - CRBM - {ROM} - {SEQ}" = "DDI-CRBM-{ROM}-{SEQ}": nomornya dianggap sama
const dnPolaRapat = (pola) => String(pola || "").toUpperCase().replace(/[^A-Z0-9{}]+/g, "");

/* Jenis yang sedang aktif: `key` jenisnya, `format` kunci pengaturan
   formatnya, `deret` nomor urutnya (doc_type yang disimpan). Ketiganya sama,
   kecuali di invoice Local Sale (DOCNUM_SUBTYPES.invoice) dan retur di deret
   peran. `sebutFormat` = nama formatnya di Atur Nomor Urut bila satu jenis
   punya beberapa. Invoice: `jualLain` = { nama, pola } jenis penjualan
   satunya. `pihakKetiga` (invoice Export): format Third Party-nya, dan
   `dipakai` bila form ini ber-Skema Third Party. */
function resolveDocNumType(tabKey) {
  const base = DOCNUM_TYPES[tabKey] || {};
  const subs = DOCNUM_SUBTYPES[tabKey];
  const jenis = { ...base, key: tabKey };
  const panel = subs && docNumPanelEl(tabKey);
  const isian = (sel) => ((panel && panel.querySelector(sel)) || {}).value;
  // Surat Jalan: "Seri Nomor" peran menang atas Jenis DO (satu deret untuk Export & Lokal)
  const seri = tabKey === "do" && typeof doSeriTerpilih === "function" ? doSeriTerpilih() : "";
  const sub = subs && (subs[seri] || subs[isian("[data-dn-subtype]")]);
  if (sub) Object.assign(jenis, { key: sub.key, label: sub.label || base.label, pattern: sub.pattern || base.pattern });
  jenis.format = jenis.deret = jenis.key;
  jenis.labelDeret = jenis.label;
  if (tabKey === "do" && isian("[data-dn-subtype]") === "Retur") {
    const { pola, digit } = dnFormatRetur(sub.peran ? sub : subs.Lokal);
    Object.assign(jenis, { pattern: pola, pad: digit });
    // Deret peran: nomor urutnya tetap satu dengan surat jalan lainnya
    if (sub.peran) {
      jenis.sebutFormat = tt("Retur", "Return");
      jenis.format = `${sub.key}_retur`;
      jenis.label = `${sub.label} (${jenis.sebutFormat})`;
    }
  }
  const lokal = !!sub && !!sub.lokal && isian('[data-dn="jenisJual"]') === "Lokal";
  if (lokal) jenis.format = jenis.deret = sub.lokal;
  /* Format yang diatur dari kotak Atur Nomor Urut (format-nomor.js)
     menang atas bawaan kode; bawaannya tetap dibawa untuk keterangan. */
  const atur = lokal ? dnFormatLokal(sub) : formatNomorUntuk(jenis.format);
  jenis.patternBawaan = ((lokal && formatNomorUntuk(sub.key)) || { pola: jenis.pattern }).pola;
  if (atur) Object.assign(jenis, { pattern: atur.pola, pad: atur.digit });
  if (sub && sub.lokal) {
    jenis.sebutFormat = lokal ? "Local Sale" : "Export";
    jenis.jualLain = { nama: lokal ? "Export" : "Local Sale", pola: ((lokal ? formatNomorUntuk(sub.key) : dnFormatLokal(sub)) || { pola: sub.pattern }).pola };
    jenis.label = jenis.labelDeret = `${sub.label} (${jenis.sebutFormat})`;
  }
  if (sub && sub.pihakKetiga && !lokal) {
    const kunci = `${sub.key}@pihak-ketiga`;
    const punya = formatNomorUntuk(kunci);
    jenis.pihakKetiga = {
      kunci,
      nama: `${sub.label} (Third Party)`,
      sebut: "Third Party",
      bawaan: sub.pihakKetiga,
      diatur: !!punya,
      dipakai: isian('[data-dn="polaPihak"]') === "pihak-ketiga",
      ...(punya || { pola: sub.pihakKetiga, digit: jenis.pad }),
    };
  }
  return jenis;
}

/* SERI PENOMORAN */
const docNumSeries = {};

async function muatSeri(docType) {
  const { data, error } = await supabaseClient.rpc("current_document_series", {
    p_doc_type: docType,
  });
  if (error) throw error;
  const seri = String(data == null ? "1" : data);
  docNumSeries[docType] = seri;
  return seri;
}

/* Pola & digit nomor urut yang BERLAKU untuk form saat ini: format Third
   Party bila Skema Invoice-nya itu, selebihnya format jenisnya -- yang
   diatur, atau bawaan kode (resolveDocNumType). */
function docNumPolaBerlaku(typeKey) {
  const { pattern, pad, pihakKetiga } = resolveDocNumType(typeKey);
  return pihakKetiga && pihakKetiga.dipakai ? { pola: pihakKetiga.pola, pad: pihakKetiga.digit } : { pola: pattern || "{SEQ}", pad };
}

// Kode tanggal terisi menurut tanggal dokumen; {SEQ} diisi database saat terbit
function docNumTemplate(typeKey, isoDate) {
  return fnIsiTanggal(docNumPolaBerlaku(typeKey).pola, isoDate);
}

// Dipakai untuk PRATINJAU di layar
function docNumFormat(template, seq, pad) {
  return String(template).replace(
    /\{SEQ\}/g,
    String(seq).padStart(pad || 3, "0"),
  );
}

/* ---------- baca & validasi isian panel ---------- */

function docNumPanelEl(typeKey) {
  return document.querySelector(`[data-docnum-panel="${typeKey}"]`);
}

function readDocNumForm(typeKey) {
  const panel = docNumPanelEl(typeKey);
  const out = {};
  if (!panel) return out;
  panel.querySelectorAll("[data-dn]").forEach((el) => {
    /* Isian yang sedang disembunyikan (lihat data-dn-when) dilewati.
       Tanpa ini, nomor billing & nomor invoice akan tersimpan
       dua-duanya padahal cuma satu yang dimaksud, dan surat cetaknya
       memuat keduanya. Sub-jenis TIDAK: ia dikunci (bukan disembunyikan)
       di pop-up Ubah Isian, dan nilainya tetap bagian dari isian. */
    if (el.disabled && !el.hasAttribute("data-dn-subtype")) return;
    // Kotak centang (sakelar Pengaturan Cetak CIPL, cipl-atur.js): "ya" / "tidak"
    out[el.dataset.dn] = el.type === "checkbox" ? (el.checked ? "ya" : "tidak") : String(el.value || "").trim();
  });
  /* Doc No bawaan pengajuan dana (pola di kotak Aturan Doc No, mis.
     Distribution-<YYMM>-0000) yang belum diganti bukan Doc No: tidak
     disimpan, tidak dicetak (fund-docno.js). */
  if (typeKey === "fund" && "docNo" in out && typeof fundDocNoTanpaBawaan === "function") out.docNo = fundDocNoTanpaBawaan(out.docNo);
  /* Rincian biaya bukan isian ber-data-dn (ia tabel tersendiri), jadi
     disisipkan di sini supaya ikut tersimpan lewat jalur yang sama
     dengan isian lain -- tidak ada cabang penyimpanan kedua. */
  /* Nomor PO kedua dan seterusnya. Yang pertama sudah ikut lewat
     data-dn="poNo" di atas -- pemisahan ini yang membuat pengajuan
     lama tetap terbaca tanpa migrasi. */
  if (typeof poNoKotakTambahan === "function") {
    /* Nomor & tanggal disaring BERPASANGAN, bukan masing-masing.

       Menyaring kosong secara terpisah akan menggeser pasangannya:
       baris kedua yang nomornya kosong membuat tanggal baris ketiga
       naik jadi tanggal baris kedua. Yang dibuang adalah baris yang
       nomornya kosong -- tanggal tanpa nomor tidak menerangkan apa
       pun. */
    const tgl = typeof poTglKotakTambahan === "function" ? poTglKotakTambahan() : [];
    const pasangan = poNoKotakTambahan()
      .map((el, i) => ({
        no: String(el.value || "").trim(),
        tanggal: String((tgl[i] && tgl[i].value) || "").trim(),
      }))
      .filter((x) => x.no);
    if (pasangan.length) {
      out.poNoExtra = pasangan.map((x) => x.no);
      out.poDateExtra = pasangan.map((x) => x.tanggal);
    }
  }
  /* Nomor mobil kedua dan seterusnya (Delivery Order). Yang pertama sudah
     ikut lewat data-dn="vehicle" di atas, sama seperti nomor PO.

     Disatukan lewat sjDaftarKendaraan: kotak kosong dibuang -- kotak
     pertama kosong tapi yang kedua terisi menjadikan yang kedua mobil
     pertama, bukan meninggalkan lubang -- dan nomor yang sama diketik dua
     kali tersimpan sekali. */
  if (
    typeKey === "do" &&
    typeof kendaraanKotakTambahan === "function" &&
    typeof sjDaftarMobil === "function"
  ) {
    /* Tiap mobil berpasangan dengan SOPIRNYA (receivedBy = sopir mobil
       pertama = "Diterima oleh", driverExtra sejajar vehicleExtra) --
       sjDaftarMobil membuang pasangan kosong & nomor kembar tanpa
       memisahkan pasangannya. Barang yang dibawanya (vehicleItems, mulai
       mobil pertama) ikut bila ada dua mobil atau lebih (do-muatan.js). */
    const semua = sjDaftarMobil({
      vehicle: out.vehicle,
      receivedBy: out.receivedBy,
      vehicleExtra: kendaraanKotakTambahan().map((el) => el.value),
      driverExtra: typeof kendaraanSopirTambahan === "function" ? kendaraanSopirTambahan().map((el) => el.value) : [],
      vehicleItems: typeof muatNilai === "function" ? muatNilai() : [],
    });
    out.vehicle = semua[0] ? semua[0].nopol : "";
    out.receivedBy = semua[0] ? semua[0].sopir : "";
    if (semua.length > 1) {
      out.vehicleExtra = semua.slice(1).map((m) => m.nopol);
      if (semua.slice(1).some((m) => m.sopir)) out.driverExtra = semua.slice(1).map((m) => m.sopir);
      if (semua.some((m) => m.muat)) out.vehicleItems = semua.map((m) => m.muat);
    }
  }
  if (typeKey === "do" && out.itemManual !== "ya") delete out.itemManual;
  // Surat jalan Input Manual: barangnya dari tabel, bukan dari jadwal
  if (typeof doLines !== "undefined" && typeKey === "do" && out.itemManual === "ya") {
    const bersih = doLinesBersih(doLines);
    if (bersih.length) out.items = bersih;
  }
  if (typeof fundLines !== "undefined" && typeKey === "fund") {
    const pakaiRinci = out.expenseType && !danaJenisBilling(out.expenseType);
    const bersih = pakaiRinci ? fundRapikanTautanAwb(fundLinesBersih(fundLines), out.blAwb, out.transactionType) : [];
    if (bersih.length) out.lines = bersih;
    // Invoice / debit note tambahan dalam pengajuan yang sama
    if (pakaiRinci && typeof fundDokumenBersih === "function" && fundDokumen.length) out.dokumen = fundDokumenBersih();
    // GRAND TOTAL / TOTAL dokumen yang disesuaikan manual -- hanya yang masih berlaku pada rincian ini
    const manual = pakaiRinci && bersih.length && typeof fundTotalManualBersih === "function" ? fundTotalManualBersih(bersih) : null;
    if (manual) out.totalManual = manual;
  }
  /* Surat bea cukai: daftar invoice, barang & fungsi, lampiran foto, serta
     Kepada / Perihal yang disembunyikan untuk jenisnya (surat-bc.js) */
  if (typeKey === "letter" && typeof suratLengkapiPayload === "function") suratLengkapiPayload(out);
  // PO: daftar barang PO, salinan PR tertaut, Doc No bawaan tidak disimpan (po-form.js)
  if (typeKey === "po" && typeof poBacaForm === "function") poBacaForm(out);
  // PR: daftar barang PR, Tanggal Permintaan = tanggal PR (po-form.js)
  if (typeKey === "pr" && typeof prBacaForm === "function") prBacaForm(out);
  return out;
}

// Mengembalikan daftar pesan kesalahan; kosong berarti lolos
function validateDocNumForm(typeKey) {
  const panel = docNumPanelEl(typeKey);
  const errors = [];
  if (!panel) return [t("s.panel.form.tidak.ditemukan")];

  panel.querySelectorAll(".is-invalid").forEach((el) =>
    el.classList.remove("is-invalid"),
  );
  /* Rumus di Rincian Biaya yang belum valid ("=1000+") tidak boleh ikut
     tersimpan sebagai teks -- nilainya dihitung 0, jadi total pengajuan
     diam-diam kurang. */
  if (typeKey === "fund" && typeof fundLinesRumusGagal === "function" && fundLinesRumusGagal(fundLines)) {
    errors.push(tt(
      "Ada rumus yang salah di Rincian Biaya (kotak bertanda merah).",
      "The Cost Breakdown has an invalid formula (red box).",
    ));
  }
  // PO: sedikitnya satu barang PO (atau PR tertaut berbarang); PR: sedikitnya satu barang PR
  if (typeKey === "po" && typeof poValidasi === "function") errors.push(...poValidasi());
  if (typeKey === "pr" && typeof prValidasi === "function") errors.push(...prValidasi());
  // Surat Jalan Export berbarang manual: sedikitnya satu barang
  if (typeKey === "do" && typeof doManual === "function" && doEkspor() && doManual() && !doLinesBersih(doLines).length)
    errors.push(tt("Isi sedikitnya satu barang di Daftar Barang.", "Fill in at least one item in the Item List."));
  // Surat Jalan: nomor barang tiap mobil terbaca & memang ada (do-muatan.js)
  if (typeKey === "do" && typeof muatValidasi === "function") errors.push(...muatValidasi());
  // Surat Fungsi Barang: lampiran berketerangan yang belum ada fotonya (surat-bc.js)
  if (typeKey === "letter" && typeof suratValidasi === "function") errors.push(...suratValidasi(panel));
  /* Baris yang ditautkan ke BL/AWB yang sudah dihapus dari isian BL/AWB:
     biayanya tidak akan sampai ke kiriman mana pun. Ditolak supaya
     dipilih ulang -- bukan diam-diam dibagi rata. */
  if (typeKey === "fund" && typeof fundTautanAwbHilang === "function") {
    const isianAwb = panel.querySelector('[data-dn="blAwb"]');
    const nilaiAwb = isianAwb && !isianAwb.disabled ? isianAwb.value : "";
    const pakaiRinci = !danaJenisBilling((panel.querySelector('[data-dn="expenseType"]') || {}).value);
    // Trucking tidak dipecah per BL/AWB: tautan barisnya tidak dipakai
    const darat = fundTanpaPecahAwb({ transactionType: (panel.querySelector('[data-dn="transactionType"]') || {}).value });
    const hilang = pakaiRinci && !darat && fundDaftarAwb(nilaiAwb).length > 1 ? fundTautanAwbHilang(fundLines, nilaiAwb) : [];
    if (hilang.length) {
      errors.push(tt(
        `Baris ${hilang.join(", ")} di Rincian Biaya memakai BL/AWB yang sudah tidak ada di isian BL/AWB. Pilih ulang BL/AWB-nya.`,
        `Line ${hilang.join(", ")} in Cost Breakdown uses a BL/AWB that is no longer in the BL/AWB field. Choose its BL/AWB again.`,
      ));
    }
  }

  /* Nomor invoice bawaan vendor (WIDE: IN-WL2609-00000) yang belum diganti
     bukan nomor invoice sungguhan: "00000" tidak boleh ikut tersimpan dan
     tercetak. Kotak yang dikosongkan tetap boleh -- nomor invoice memang
     tidak wajib. */
  if (typeKey === "fund") {
    const kotakInvoice = panel.querySelector('[data-dn="invoiceNo"]');
    if (kotakInvoice && !kotakInvoice.disabled && fundNoInvoiceMasihBawaan(kotakInvoice)) {
      const bawaan = kotakInvoice.value.trim();
      errors.push(tt(
        `No. Invoice masih memakai nomor bawaan ${bawaan}. Ganti 00000 dengan nomor urut di invoice vendornya.`,
        `The Invoice No. still has the default number ${bawaan}. Replace 00000 with the sequence on the vendor's invoice.`,
      ));
      kotakInvoice.classList.add("is-invalid");
    }
  }

  // Sebutan isian yang salah = label kotaknya sendiri
  const sebutan = (el) => ((el.labels && el.labels[0]) || { textContent: el.dataset.dn }).textContent.replace("*", "").trim();
  panel.querySelectorAll("[data-dn-required], [data-dn-number]").forEach((el) => {
    // Isian tersembunyi tidak boleh dituntut wajib diisi.
    if (el.disabled) return;
    const nilai = String(el.value || "").trim();

    if (el.hasAttribute("data-dn-required") && !nilai) {
      const label = sebutan(el);
      errors.push(tt(`${label} wajib diisi.`, `${label} is required.`));
      el.classList.add("is-invalid");
      return;
    }
    if (el.hasAttribute("data-dn-number") && nilai) {
      /* parseInputNumber: kotak ini milik aplikasi, bentuknya kita
         sendiri yang tulis (koma ribuan, titik desimal). excelNum()
         menebak, dan tebakannya untuk "1.050" meleset seribu kali. */
      const angka = parseInputNumber(nilai);
      if (!isFinite(angka) || angka < 0) {
        errors.push(t("x.harus.berupa.angka", { label: sebutan(el) }));
        el.classList.add("is-invalid");
      }
    }
  });

  // Tanggal dokumen tidak boleh terlalu jauh ke depan: nomor terbit berurutan
  const isoTanggal = readDocNumForm(typeKey).docDate;
  const tgl = parseLocalDate(isoTanggal);
  if (tgl) {
    const batas = new Date();
    batas.setDate(batas.getDate() + 90);
    if (tgl > batas) {
      errors.push(
        t("v.tanggal.dokumen.lebih.dari.90.hari.ke.depan.pe"),
      );
      panel.querySelector('[data-dn="docDate"]')?.classList.add("is-invalid");
    }
  }
  return errors;
}

/* ---------- pratinjau nomor berikutnya ---------- */

// Menampilkan nomor yang AKAN terbit
/* NOMOR URUT PERMINTAAN PRATINJAU.

   Berganti sub-jenis dua kali beruntun (Export -> Lokal -> Export)
   melepas dua permintaan yang tidak saling menunggu. Yang menang
   adalah jawaban yang datang TERAKHIR, bukan yang paling baru diminta
   -- dan urutan datangnya tidak dijamin. Kalau yang menang jawaban
   lama, pratinjau DAN counterCtx menunjuk deret yang sudah tidak
   dipilih lagi: tombol Simpan di panel "Atur Nomor Urut" lalu menyetel
   nomor milik deret sebelah tanpa ada yang terlihat salah.

   Pola yang sama dengan `muatKe` di data/api.js. */
let dnPratinjauKe = 0;

/* Parameter jenis dokumen sengaja TIDAK bernama `t`: nama itu menutupi
   fungsi terjemahan global, dan memanggil t("...") di dalam sini akan
   melempar TypeError yang -- karena fungsinya asinkron -- cuma muncul
   di konsol. Persis jebakan yang sudah pernah kena di
   renderCounterPanel(). */
/* Nomor urut terakhir yang DIKETAHUI per deret ({ seri, terakhir }): dari
   bacaan database terakhir, nomor yang baru diterbitkan tab ini, atau
   kabar realtime nomor urutnya. Dipakai sebagai tampilan sementara saat
   pratinjau dibaca ulang -- dulu "001" berkedip sebelum nomor sebenarnya. */
const dnNomorUrutTahu = {};

/* "Nomor berikutnya" dari nomor urut terakhir yang sudah pasti (database /
   nomor yang baru terbit) -- tanpa membaca database lagi. */
function dnTampilkanNomorBerikut(typeKey, jenis, periodKey, lastSeq) {
  const el = document.querySelector(`[data-dn-preview="${typeKey}"]`);
  if (!el) return;
  const terakhir = Number(lastSeq) || 0;
  dnNomorUrutTahu[jenis.deret] = { seri: String(periodKey), terakhir };
  const template = docNumTemplate(typeKey, readDocNumForm(typeKey).docDate);
  const { pad } = docNumPolaBerlaku(typeKey);
  const berikut = terakhir + 1;
  el.textContent = docNumFormat(template, berikut, pad);
  el.dataset.pasti = "1";
  el.dataset.pola = template;
  renderCounterPanel(jenis, periodKey, terakhir);
  formatNomorGambar(berikut);
  /* Kotak No. SI dibiarkan KOSONG, bukan diisi otomatis: nomor SI
     bawaannya memang nomor urut CIPL, dan mengisikannya ke kotak
     akan menyimpannya sebagai isian manual — nomor itu lalu ikut
     terbawa ke pengajuan berikutnya. Yang ditulis cuma ancar-ancar
     di placeholder-nya. */
  if (typeKey === "invoice") {
    const elSi = docNumPanelEl("invoice")?.querySelector('[data-dn="siNo"]');
    if (elSi) elSi.placeholder = t("ph.no.si.otomatis", { n: berikut });
  }
}

// Seri & nomor urut terakhir satu deret, dibaca dari database
async function dnBacaUrutan(deret) {
  const seri = await muatSeri(deret);
  const { data, error } = await supabaseClient
    .from("document_number_counters")
    .select("last_seq")
    .eq("doc_type", deret)
    .eq("period_key", seri)
    .maybeSingle();
  if (error) throw error;
  return { seri, terakhir: data ? data.last_seq : 0 };
}

/* opsi.diam: dibaca ulang karena pengguna lain baru menerbitkan nomor
   (realtime) -- nomor yang sedang tampil tidak diganti tampilan
   sementara dulu, jadi tidak berkedip sebelum nomor sebenarnya. */
async function refreshDocNumPreview(typeKey, opsi) {
  const el = document.querySelector(`[data-dn-preview="${typeKey}"]`);
  if (!el) return;
  const nomorMinta = ++dnPratinjauKe;
  const jenis = resolveDocNumType(typeKey);
  const isoDate = readDocNumForm(typeKey).docDate;
  const template = docNumTemplate(typeKey, isoDate);
  const { pad } = docNumPolaBerlaku(typeKey);

  if (!(opsi && opsi.diam)) {
    /* Tampilan sementara: nomor berikut menurut nomor urut terakhir yang
       diketahui (biasanya sudah benar), atau titik-titik selebar nomor
       urutnya -- bukan "001" yang keliru lalu berganti. */
    const tahu = dnNomorUrutTahu[jenis.deret];
    el.textContent = docNumFormat(template, tahu ? tahu.terakhir + 1 : "·".repeat(pad || 3), pad);
    delete el.dataset.pasti; // belum dibaca dari nomor urut database
    el.dataset.pola = template;
  }
  try {
    const { seri, terakhir } = await dnBacaUrutan(jenis.deret);
    if (nomorMinta !== dnPratinjauKe) return; // sub-jenis sudah berganti lagi
    dnTampilkanNomorBerikut(typeKey, jenis, seri, terakhir);
  } catch (err) {
    console.error(err);
    if (nomorMinta !== dnPratinjauKe) return;
    // Gagal dibaca: nomor urut terakhir yang diketahui di seri yang sama (bila ada), bukan "001"
    const tahu = dnNomorUrutTahu[jenis.deret];
    const terakhir = tahu && tahu.seri === String(docNumSeries[jenis.deret] || "") ? tahu.terakhir : 0;
    el.textContent = docNumFormat(template, terakhir + 1, pad);
    /* Panel "Atur Nomor Urut" tetap ditunjuk ke seri yang BENAR walau
       angkanya gagal dibaca. Tanpa ini counterCtx masih menyimpan seri
       yang tadi dibuka, dan tombol Simpan di panel itu akan menyetel
       nomor milik jenis dokumen yang salah. */
    renderCounterPanel(jenis, docNumSeries[jenis.deret] || "-", terakhir);
    formatNomorGambar(terakhir + 1);
  }
}

/* Skema Invoice berganti: bentuk nomornya ikut, nomor urutnya tidak -- cukup
   digambar ulang dari yang sudah diketahui, tanpa membaca database lagi. */
function dnPratinjauIkutForm(typeKey) {
  const el = document.querySelector(`[data-dn-preview="${typeKey}"]`);
  if (!el || !el.dataset.pola || docNumActiveTab !== typeKey || dnUbahSesi) return;
  if (el.dataset.pola === docNumTemplate(typeKey, readDocNumForm(typeKey).docDate)) return;
  const jenis = resolveDocNumType(typeKey);
  const tahu = dnNomorUrutTahu[jenis.deret];
  if (el.dataset.pasti && tahu) dnTampilkanNomorBerikut(typeKey, jenis, tahu.seri, tahu.terakhir);
  else refreshDocNumPreview(typeKey);
}

/* ATUR / RESET NOMOR URUT */
let counterCtx = { typeKey: null, periodKey: null, lastSeq: 0, pad: 3 };

/* Parameternya DINAMAI ULANG jadi `jenis`.

   Dulu bernama `t`, yang MENUTUPI fungsi terjemahan global bernama
   sama -- memanggil t("...") di dalam sini melempar TypeError, dan
   karena pemanggilnya asinkron, kesalahannya cuma muncul di konsol
   tanpa ada yang gagal terang-terangan. */
function renderCounterPanel(jenis, periodKey, lastSeq) {
  counterCtx = { typeKey: jenis.deret, periodKey, lastSeq: lastSeq || 0, pad: jenis.pad };
  const info = $("#counterInfo");
  const input = $("#counterNext");
  if (!info || !input) return;
  /* NAMA SERINYA DISEBUT, bukan cuma periodenya.

     Surat Jalan Export & Lokal -- juga Commercial & Non-Commercial
     Invoice -- berbagi satu panel ini tapi BERBEDA deret nomor. Tanpa
     namanya tertulis, tidak ada cara membedakan sedang menyetel yang
     mana, dan angka yang diketik gampang mendarat di deret sebelah. */
  const terakhir = lastSeq ? String(lastSeq).padStart(jenis.pad, "0") : t("w.belum.ada.nomor");
  // Angka terakhirnya ditebalkan berhuruf tetap-lebar; kalimatnya huruf biasa (.counter-info)
  const angka = `<b class="counter-angka${lastSeq ? "" : " is-kosong"}">${escapeHtml(terakhir)}</b>`;
  info.innerHTML = tt(
    `${escapeHtml(jenis.labelDeret)} · seri ${escapeHtml(periodKey)} · terakhir terbit ${angka}`,
    `${escapeHtml(jenis.labelDeret)} · series ${escapeHtml(periodKey)} · last issued ${angka}`,
  );
  // Angka yang sedang diketik tidak ditimpa (penyegaran realtime saat nomor lain terbit)
  if (document.activeElement !== input) input.value = String((lastSeq || 0) + 1);
  input.placeholder = String(1).padStart(jenis.pad, "0");
}

// Nomor urut TERTINGGI yang sudah pernah terbit di periode ini
async function maxIssuedSeq(docType, periodKey) {
  const { data, error } = await supabaseClient
    .from("document_numbers")
    .select("seq")
    .eq("doc_type", docType)
    .eq("period_key", periodKey)
    .order("seq", { ascending: false })
    .limit(1);
  if (error) throw error;
  return data && data.length ? data[0].seq : 0;
}

async function simpanCounter(nilaiBerikutnya) {
  const { typeKey, periodKey, pad } = counterCtx;
  if (!typeKey) return;
  const isi = String(nilaiBerikutnya == null ? "" : nilaiBerikutnya).trim();
  const berikut = /^\d+$/.test(isi) ? parseInt(isi, 10) : NaN;
  if (!isFinite(berikut) || berikut < 1) {
    showToast(t("m.nomor.berikutnya.harus.angka.minimal.1"), "danger");
    return;
  }
  try {
    const terpakai = await maxIssuedSeq(typeKey, periodKey);
    if (berikut <= terpakai) {
      showToast(
        t("w.nomor.sudah.pernah.terbit", { n: String(berikut).padStart(pad, "0"), p: periodKey, m: String(terpakai + 1).padStart(pad, "0") }),
        "danger",
      );
      return;
    }
    const { error } = await supabaseClient.rpc("set_document_counter", {
      p_doc_type: typeKey,
      p_period_key: periodKey,
      p_last_seq: berikut - 1,
    });
    if (error) throw error;
    showToast(
      tt(`Nomor berikutnya disetel ke ${String(berikut).padStart(pad, "0")}.`, `Next number set to ${String(berikut).padStart(pad, "0")}.`),
      "success",
    );
    refreshDocNumPreview(docNumActiveTab);
  } catch (err) {
    console.error(err);
    showToast(t("x.gagal.menyetel.nomor", { err: sebabGalat(err) }), "danger");
  }
}

$("#btnCounterSave")?.addEventListener("click", () =>
  !requireEdit() ? null :
  simpanCounter($("#counterNext").value),
);
/* Reset manual: counter tidak dinolkan agar nomor tidak terbit ganda */
$("#btnCounterReset")?.addEventListener("click", () => {
  if (!requireEdit()) return;
  const { typeKey, pad } = counterCtx;
  if (!typeKey) return;
  const nama = resolveDocNumType(docNumActiveTab).labelDeret;
  const satu = String(1).padStart(pad, "0");
  showConfirm(
    {
      teks: tt(`Nomor ${nama} berikutnya dimulai dari ${satu}.`, `The next ${nama} number starts from ${satu}.`),
      catatan: tt("Nomor yang sudah terbit tidak dihapus. Semuanya tetap ada di riwayat.", "Numbers already issued are not deleted. They stay in the history."),
    },
    async () => {
      try {
        const { data, error } = await supabaseClient.rpc(
          "reset_document_series",
          { p_doc_type: typeKey },
        );
        if (error) throw error;
        docNumSeries[typeKey] = String(data == null ? "1" : data);
        showToast(
          tt(`Penomoran ${nama} dimulai ulang (seri ${docNumSeries[typeKey]}).`, `${nama} numbering restarted (series ${docNumSeries[typeKey]}).`),
          "success",
        );
        docNumPage = 1;
        refreshDocNumPreview(docNumActiveTab);
        renderDocNumHistory();
      } catch (err) {
        console.error(err);
        showToast(
          t("x.gagal.memulai.ulang", { err: sebabGalat(err) }),
          "danger",
        );
      }
    },
    { title: tt(`Mulai Ulang Penomoran ${nama}?`, `Restart ${nama} Numbering?`), confirmText: tt("Mulai Ulang", "Restart"), tone: "warning", icon: "bi-arrow-counterclockwise" },
  );
});

/* ==================================================================
   MEMPERBAIKI ISIAN NOMOR YANG SUDAH TERBIT

   Yang boleh diubah HANYA isian permintaannya — tanggal, pemohon,
   departemen, dan seluruh payload. NOMOR dan urutannya tidak ikut,
   dan itu bukan kelalaian: nomor yang sudah terbit sudah beredar di
   invoice, surat jalan, dan berkas pihak lain. Mengubahnya di sini
   menciptakan dua kebenaran yang tidak mungkin dipertemukan lagi.

   Salah nomor diperbaiki dengan menghapus lalu menerbitkan ulang —
   jalur itu sudah ada, dan ia meninggalkan jejak.
================================================================== */
let dnEditingId = null;

/* Mengubah apa pun di Nomor Dokumen -- mengajukan, memperbaiki isian,
   menandai status bayar -- khusus EXIM. Marketing hanya membaca.
   PENGECUALIAN: PO juga boleh diajukan & diubah Purchasing dan
   Engineering (bolehPoPr, session.js), PR juga oleh PPIC (bolehPr) --
   `tab` = jenis yang diubah (tab, atau doc_type deret PO). */
function bolehUbahDocNum(tab) {
  if (typeof canEdit !== "function" || canEdit()) return true;
  if (dnJenisPo(tab)) return typeof bolehPoPr === "function" && bolehPoPr();
  // Surat Jalan: hanya deret peran sendiri ("do" = tabnya, boleh mengajukan)
  if (dnJenisSj(tab)) return typeof bolehSj === "function" && bolehSj() && (tab === "do" || tab === `do_${peranSaya()}`);
  return tab === "pr" && typeof bolehPr === "function" && bolehPr();
}
// Tombol Ajukan / Simpan: penjaga hak yang sama, dengan pesan bila ditolak
function dnPeriksaHakUbah(tab) {
  if (bolehUbahDocNum(tab)) return true;
  return requireEdit();
}

/* ------------------------------------------------------------------
   STATUS PEMBAYARAN PENGAJUAN DANA

   Disimpan di payload (paidAt = tanggal bayar, paidBy = yang menandai,
   paidProof = BUKTI BAYAR opsional -- lampiran { path, nama, ukuran,
   tipe, at, by } di bucket lampiran-jadwal, folder bukti-bayar/<id>/),
   jadi tidak butuh kolom database baru. Bukan isian form: ditandai
   langsung dari daftar riwayat, dan jalur Ubah Isian membawanya
   (lihat simpanUbahDocNum) supaya tidak terhapus.
------------------------------------------------------------------ */
const DN_FIELD_BAYAR = ["paidAt", "paidBy", "paidProof"];
/* ISIAN PAYLOAD DI LUAR FORM -- dibawa apa adanya saat isian pengajuan
   diubah (simpanUbahDocNum), dibaca dari database tepat sebelum menyimpan:
   status bayar (di atas) dan tabel berat & name plate invoice Kumho
   (`namePlate`, diisi di halaman Name Plate -- name-plate-view.js).
   Tanpa ini membetulkan satu salah ketik di form invoice menghapus berat
   14 box yang sudah diketik. */
const DN_FIELD_LUAR_FORM = DN_FIELD_BAYAR.concat(["namePlate"]);
const BUKTI_BAYAR_FOLDER = "bukti-bayar";
const BERKAS_MIGRASI_BUKTI_BAYAR = "migration-bukti-bayar.sql";

/* NILAI INVOICE di riwayat Invoice Number: angka yang SAMA dengan baris
   Total di Commercial Invoice cetaknya -- dihitung dengan fungsi yang
   sama (barang jadwal yang ditautkan, jumlah x harga; mata uang dari
   isian invoice, bawaan USD), bukan disalin ke tempat lain yang bisa
   berbeda. null kalau invoice belum ditautkan ke jadwal atau jadwalnya
   tidak ada di data yang termuat. */
function dnNilaiInvoice(r) {
  const p = (r && r.payload) || {};
  if (!p.shipmentId || typeof ciplCariShipment !== "function") return null;
  const jadwal = ciplCariShipment(p.shipmentId);
  if (!jadwal) return null;
  const total = ciplBarisBarang(jadwal).reduce((s, b) => s + b.amount, 0);
  return { mata: p.currency || "USD", total };
}
const dnTeksNilaiInvoice = (r) => {
  const v = dnNilaiInvoice(r);
  return v ? `${v.mata} ${ciplAngka(v.total, 2)}` : "\u2014";
};

function dnSudahBayar(r) {
  return !!(r && r.payload && r.payload.paidAt);
}

// Bukti bayar pengajuan yang LUNAS (sisa di pengajuan belum lunas tidak dihitung)
function dnBuktiBayar(r) {
  return dnSudahBayar(r) && typeof rapikanBerkas === "function" ? rapikanBerkas(r.payload.paidProof) : [];
}

/* Bukti bayar di dekat lencana Lunas (letaknya .dn-bukti-baris,
   css/docnum.css): satu klip per berkas, klik membukanya (tautan bertanda
   tangan, penangan [data-buka-lampiran] di lampiran.js) -- untuk semua yang
   boleh membaca riwayatnya. */
function dnTautanBuktiBayar(r) {
  const klip = dnBuktiBayar(r)
    .map(
      (b) => `<button type="button" class="dn-bukti" data-buka-lampiran="${escapeAttr(b.path)}" data-nama="${escapeAttr(b.nama)}"
          title="${escapeAttr(tt(`Bukti bayar: ${b.nama}`, `Payment proof: ${b.nama}`))}"
          aria-label="${escapeAttr(tt(`Buka bukti bayar ${b.nama}`, `Open payment proof ${b.nama}`))}"><i class="bi bi-paperclip" aria-hidden="true"></i></button>`,
    )
    .join("");
  return klip && `<span class="dn-bukti-baris">${klip}</span>`;
}

/* Yang boleh menandai status bayar: EXIM & Finance (bolehTandaiBayar
   di session.js). Finance HANYA ini -- isian lain tetap bolehUbahDocNum. */
function dnBolehTandaiBayar() {
  return typeof bolehTandaiBayar !== "function" || bolehTandaiBayar();
}

/* Lencana status. Yang boleh menandai (EXIM, Finance) mendapat tombol;
   pembaca lain hanya melihat lencananya -- status bayar bukan sesuatu
   yang boleh diubah sembarang pembaca. */
function dnTombolBayar(r) {
  const lunas = dnSudahBayar(r);
  const p = r.payload || {};
  const teks = lunas
    ? `<i class="bi bi-check-circle-fill"></i> ${escapeHtml(tt("Lunas", "Paid"))}<span class="dn-bayar-tgl">${escapeHtml(fmtDate(p.paidAt))}</span>`
    : `<i class="bi bi-hourglass-split"></i> ${escapeHtml(tt("Belum Lunas", "Unpaid"))}`;
  const kelas = `dn-bayar ${lunas ? "dn-bayar--lunas" : "dn-bayar--belum"}`;
  const bukti = dnTautanBuktiBayar(r);
  if (!dnBolehTandaiBayar()) return `<span class="${kelas}">${teks}</span>${bukti}`;
  const judul = lunas
    ? tt(`Ditandai lunas${p.paidBy ? " oleh " + p.paidBy : ""}. Klik untuk membatalkan.`,
         `Marked paid${p.paidBy ? " by " + p.paidBy : ""}. Click to undo.`)
    : tt("Klik untuk menandai sudah dibayar", "Click to mark as paid");
  return `<button type="button" class="${kelas}" data-bayar-num="${r.id}" title="${escapeAttr(judul)}">${teks}</button>${bukti}`;
}

/* Menulis status bayar lewat fungsi database set_fund_paid
   (migration-bukti-bayar.sql; versi awalnya migration-finance-tanda-
   bayar.sql): HANYA paidAt, paidBy & paidProof yang diubah, langsung di
   database -- tidak ada salinan payload di layar yang bisa menimpa
   perubahan orang lain, paidBy diisi nama akun yang menandai, dan
   Finance tidak butuh izin mengubah tabelnya.

   `bukti` = lampiran bukti bayar yang SUDAH diunggah (unggahLampiran).
   p_bukti selalu dikirim (null kalau tanpa bukti): dengan tiga argumen
   panggilannya tidak pernah mendua, juga kalau versi dua argumen
   dihidupkan lagi oleh migrasi lama.

   Database belum mengenal bukti bayar (migration-bukti-bayar.sql belum
   dijalankan): tanpa bukti, fungsi lama dua argumen dipanggil. Fungsinya
   belum ada sama sekali: EXIM memakai jalur lama di bawah; Finance diberi
   tahu berkas migrasinya. */
const dnFungsiBayarBelumAda = (e) =>
  !!e && (e.code === "PGRST202" || (/set_fund_paid/.test(e.message || "") && /could not find the function|does not exist/i.test(e.message || "")));

async function dnSetelBayar(id, tanggal, bukti) {
  const daftarBukti = tanggal && typeof rapikanBerkas === "function" ? rapikanBerkas(bukti) : [];
  if (typeof bkLupakan === "function") bkLupakan(); // biaya per kiriman dihitung ulang
  // Gema perubahan ini sendiri tidak memicu pemberitahuan "diubah pengguna lain" (realtime)
  if (typeof realtimeCatatTulis === "function") realtimeCatatTulis("document_numbers", id);
  const dasar = { p_id: String(id), p_paid_at: tanggal || null };
  let { data, error } = await supabaseClient.rpc("set_fund_paid", Object.assign({}, dasar, { p_bukti: daftarBukti.length ? daftarBukti : null }));
  if (error && dnFungsiBayarBelumAda(error) && !daftarBukti.length) ({ data, error } = await supabaseClient.rpc("set_fund_paid", dasar));
  let payload;
  if (!error) payload = data || {};
  else if (dnFungsiBayarBelumAda(error) && bolehUbahDocNum()) payload = await dnSetelBayarLangsung(id, tanggal, daftarBukti);
  else if (dnFungsiBayarBelumAda(error)) {
    const berkas = daftarBukti.length ? BERKAS_MIGRASI_BUKTI_BAYAR : "migration-finance-tanda-bayar.sql";
    throw new Error(
      tt(
        `Finance belum bisa menandai status bayar. Minta admin menjalankan ${berkas} di Supabase.`,
        `Finance can't mark payments yet. Ask the admin to run ${berkas} in Supabase.`,
      ),
    );
  } else throw error;
  dnSimpananBersih(); // riwayat yang tersimpan di memori tidak lagi benar
  const baris = docNumHistoryRows.find((r) => r.id === id);
  if (baris) baris.payload = payload;
}

/* Galat unggah bukti bayar -> kalimat. Finance ditolak Storage sebelum
   migration-bukti-bayar.sql dijalankan (unggah ke bucket dulu khusus
   EXIM): sebutkan berkas migrasinya, bukan "hanya akun EXIM". */
function dnPesanGalatBukti(e) {
  const pesan = String((e && (e.message || e.error)) || e || "");
  if (!bolehUbahDocNum() && !(e && e.pesanPengguna) && /row-level security|policy|unauthori[sz]ed|403/i.test(pesan))
    return tt(
      `Finance belum bisa mengunggah bukti bayar. Minta admin menjalankan ${BERKAS_MIGRASI_BUKTI_BAYAR} di Supabase.`,
      `Finance can't upload payment proof yet. Ask the admin to run ${BERKAS_MIGRASI_BUKTI_BAYAR} in Supabase.`,
    );
  return pesanGalatLampiran(e);
}

/* Payload sebuah pengajuan seperti yang ada di database SAAT INI -- bukan
   salinan di layar, yang bisa sudah basi sejak daftarnya dimuat. */
async function dnPayloadTerbaru(id) {
  const { data, error } = await supabaseClient
    .from("document_numbers")
    .select("payload")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data && data.payload) || {};
}

/* Jalur lama (EXIM, sebelum fungsi database ada): payload TERBARU dibaca
   dulu dari database, baru digabung. Menulis dari salinan di layar akan
   menimpa perubahan yang dibuat orang lain sejak daftar ini dimuat. */
async function dnSetelBayarLangsung(id, tanggal, bukti) {
  const payload = Object.assign({}, await dnPayloadTerbaru(id));
  if (tanggal) {
    payload.paidAt = tanggal;
    const pr = (typeof authState !== "undefined" && authState.profile) || {};
    payload.paidBy = pr.full_name || pr.username || "";
    if (bukti && bukti.length) payload.paidProof = bukti;
    else delete payload.paidProof;
  } else {
    DN_FIELD_BAYAR.forEach((k) => delete payload[k]);
  }
  const { error: galat } = await supabaseClient
    .from("document_numbers")
    .update({ payload })
    .eq("id", id);
  if (galat) throw galat;
  return payload;
}

const dnPesanGagalBayar = (err) => t("x.gagal.menyimpan.perubahan.err", { err: sebabGalat(err) });

function dnKlikBayar(id) {
  const r = docNumHistoryRows.find((x) => x.id === id);
  if (!r || !dnBolehTandaiBayar()) return;
  if (dnSudahBayar(r)) {
    /* Membatalkan butuh konfirmasi: satu klik tak sengaja di daftar
       tidak boleh menghapus catatan pembayaran. Bukti bayarnya ikut
       dihapus dari tempat lampiran SESUDAH pembatalannya tersimpan. */
    const bukti = dnBuktiBayar(r);
    showConfirm(
      {
        teks: tt("Pengajuan ini kembali ditandai belum lunas.", "This request goes back to unpaid."),
        rincian: [
          [tt("Nomor", "Number"), r.doc_number],
          [tt("Bukti Bayar", "Payment Proof"), bukti.length ? tt(`${bukti.length} berkas ikut dihapus`, `${bukti.length} file(s) deleted too`) : ""],
        ],
      },
      async () => {
        try {
          await dnSetelBayar(id, null);
          // Usaha terbaik: gagal terhapus = sampah di bucket, bukan data rusak
          if (bukti.length) await hapusLampiran(bukti.map((b) => b.path));
          await renderDocNumHistory();
          showToast(tt(`${r.doc_number} ditandai belum lunas.`, `${r.doc_number} marked as unpaid.`), "success");
        } catch (err) {
          console.error(err);
          showToast(dnPesanGagalBayar(err), "danger");
        }
      },
      { title: tt("Batalkan Status Lunas?", "Undo the Paid Status?"), confirmText: tt("Tandai Belum Lunas", "Mark as Unpaid"), cancelText: tt("Tetap Lunas", "Keep as Paid"), tone: "primary", icon: "bi-arrow-counterclockwise" },
    );
    return;
  }
  /* Tanggal bayar ditanyakan (bawaan hari ini): pembayaran kerap
     ditandai sehari-dua sesudah uangnya keluar, dan tanggal yang
     sebenarnya yang dipakai laporan. Di sebelahnya BUKTI BAYAR,
     opsional: berkasnya baru diunggah saat Tandai Lunas ditekan (ke
     bukti-bayar/<id>/), lalu status & rujukannya tersimpan sekali jalan;
     simpan gagal -> berkas yang terlanjur terunggah dihapus lagi dan
     kotaknya tetap terbuka dengan pesannya. */
  const pengelola = buatPengelolaBerkas({ kosong: "" });
  showPrompt({
    title: tt("Tandai Sudah Dibayar", "Mark as Paid"),
    rincian: [[tt("No. Pengajuan", "Request No."), r.doc_number], ["Vendor", r.payload && r.payload.payee]],
    icon: "bi-cash-coin",
    fields: [
      { key: "tgl", label: tt("Tanggal bayar", "Payment date"), type: "date", value: todayISO(), lebar: "setengah" },
      {
        key: "bukti",
        label: tt("Bukti bayar (opsional)", "Payment proof (optional)"),
        type: "berkas",
        pengelola,
        lebar: "setengah",
        tombol: tt("Lampirkan bukti bayar", "Attach payment proof"),
        hint: tt(`PDF atau gambar · maks. ${LAMPIRAN_MAKS_MB} MB`, `PDF or image · max. ${LAMPIRAN_MAKS_MB} MB`),
      },
    ],
    okText: tt("Tandai Lunas", "Mark Paid"),
    busyText: tt("Menyimpan…", "Saving…"),
    onSubmit: (v) => {
      if (!v.tgl) return tt("Tanggal bayar wajib diisi.", "Payment date is required.");
      const baru = (v.bukti && v.bukti.baru) || [];
      return (async () => {
        let unggahan = [];
        if (baru.length) {
          try {
            unggahan = await unggahLampiran(baru, `${BUKTI_BAYAR_FOLDER}/${id}`);
          } catch (e) {
            console.error(e);
            return dnPesanGalatBukti(e);
          }
        }
        try {
          await dnSetelBayar(id, v.tgl, unggahan);
        } catch (err) {
          console.error(err);
          await hapusLampiran(unggahan.map((b) => b.path));
          return dnPesanGagalBayar(err);
        }
        // Kotaknya tertutup sesudah daftarnya sudah menampilkan Lunas (+ klip bukti)
        await renderDocNumHistory();
        showToast(
          unggahan.length
            ? tt(`${r.doc_number} ditandai lunas, bukti bayar terlampir.`, `${r.doc_number} marked as paid, payment proof attached.`)
            : tt(`${r.doc_number} ditandai lunas.`, `${r.doc_number} marked as paid.`),
          "success",
        );
        return true;
      })();
    },
  });
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest && e.target.closest("[data-bayar-num]");
  if (btn) dnKlikBayar(btn.dataset.bayarNum);
});

/* Kunci TAB dari jenis dokumen yang tersimpan.

   Sebagian jenis punya sub-jenis dengan seri nomor terpisah, dan yang
   masuk ke kolom doc_type adalah kunci SUB-JENIS-nya — "invoice_nc"
   untuk Non-Commercial Invoice. Panelnya cuma satu: "invoice".

   Tanpa pemetaan ini, docNumPanelEl("invoice_nc") mengembalikan null
   dan fungsi yang memanggilnya berhenti tanpa suara — tombolnya
   ditekan, tidak terjadi apa-apa, tidak ada pesan galat. */
function docNumTabKeyFor(docType) {
  if (DOCNUM_TYPES[docType]) return docType;
  const tab = Object.keys(DOCNUM_SUBTYPES).find((k) =>
    dnSemuaDeret(k).includes(docType),
  );
  return tab || DOCNUM_DEFAULT_TAB;
}

/* Label sub-jenis dari kunci tersimpan — dipakai mengembalikan pilihan
   dropdown-nya saat isian dibuka untuk diperbaiki. */
function docNumSubtypeLabelFor(docType) {
  let hasil = "";
  Object.keys(DOCNUM_SUBTYPES).forEach((tab) => {
    Object.keys(DOCNUM_SUBTYPES[tab]).forEach((label) => {
      if (dnDeretSub(DOCNUM_SUBTYPES[tab][label]).includes(docType)) hasil = label;
    });
  });
  return hasil;
}

/* ------------------------------------------------------------------
   UBAH ISIAN DI POP-UP

   Pensil di riwayat membuka pop-up -- bukan mengisi form di atas lalu
   menggulir ke sana, sehingga pengguna kehilangan baris riwayat yang
   sedang ia lihat. Form-nya tetap SATU: panel jenis dokumennya
   dipinjam ke dalam pop-up selama diubah, lalu dikembalikan ke
   tempatnya. Validasi, isian bersyarat, rincian biaya, pemilih jadwal,
   dropdown vendor -- semuanya jalur yang sama dengan pengajuan baru,
   tanpa salinan form kedua yang bisa berbeda.

   Pengajuan baru yang sedang setengah diisi di form itu difoto lebih
   dulu dan dipulihkan sesudah pop-up ditutup: membuka pop-up tidak
   boleh menghapus pekerjaan yang ada di belakangnya.
------------------------------------------------------------------ */
let dnUbahSesi = null; // { tab, panel, ganjal, draf, kunciSub, asal } selama panel dipinjam

/* Menyetel satu isian. Nilai lama yang tidak ada di daftar pilihan
   TETAP DIPERTAHANKAN.

   Isian Pemohon dulu kotak ketik bebas, jadi pengajuan lama bisa
   menyimpan nama mana pun -- termasuk ejaan yang tidak persis sama
   dengan pilihan sekarang. Menyetel .value ke nilai yang tidak ada
   pilihannya membuat <select> diam-diam jatuh ke kosong: membuka nomor
   lama untuk memperbaiki SATU isian lalu menyimpannya akan menghapus
   nama pemohonnya tanpa ada yang terlihat berubah. */
function dnSetelIsian(el, nilai) {
  if (!el || nilai == null) return;
  // Sakelar tersimpan "ya" / "tidak" (lihat readDocNumForm)
  if (el.type === "checkbox") {
    el.checked = nilai !== "tidak" && nilai !== false;
    return;
  }
  if (el.tagName === "SELECT" && nilai !== "" && !dnPunyaPilihan(el, nilai)) {
    const opsi = document.createElement("option");
    opsi.value = nilai;
    opsi.textContent = nilai;
    /* Ditandai supaya dibuang lagi saat form dikosongkan -- tanpa itu
       daftar pilihannya memanjang terus setiap satu nomor lama dibuka,
       dan nama yang sudah tidak dipakai ikut ditawarkan untuk
       pengajuan baru. Disisipkan sebelum "+ Tambah vendor baru…"
       (dropdown vendor), supaya pilihan itu tetap paling bawah. */
    opsi.dataset.dnLawas = "1";
    el.insertBefore(opsi, el.querySelector("option[data-pilihan-tambah]"));
  }
  el.value = nilai;
}

/* Foto seluruh isi form yang sedang diisi: isian ber-data-dn, kotak
   ketik pemilih jadwal, nomor PO tambahan, tabel-tabel rinciannya, dan
   catatan isian otomatis. Elemennya sendiri tidak pernah dibuat ulang
   (hanya pilihan <option>-nya), jadi yang dicatat elemen + nilainya. */
function dnFotoDraf(panel, tab) {
  const salin = (x) => JSON.parse(JSON.stringify(x == null ? null : x));
  const dalam = (sel) => {
    const el = $(sel);
    return el && panel.contains(el) ? el : null;
  };
  return {
    isian: [...panel.querySelectorAll("[data-dn]")].map((el) => ({ el, nilai: el.type === "checkbox" ? (el.checked ? "ya" : "tidak") : el.value, otomatis: el.dataset.autoFill })),
    cari: DN_PEMILIH_JADWAL.map((pas) => dalam(pas.cari))
      .filter(Boolean)
      .map((el) => ({ el, nilai: el.value })),
    po: dalam("#poNoList") && typeof poNoKotakTambahan === "function"
      ? { no: poNoKotakTambahan().map((el) => el.value), tgl: poTglKotakTambahan().map((el) => el.value) }
      : null,
    kendaraan: dalam("#vehicleList") && typeof kendaraanFoto === "function" ? kendaraanFoto() : null,
    fundLines: tab === "fund" && typeof fundLines !== "undefined" ? salin(fundLines) : null,
    fundDokumen: tab === "fund" && typeof fundDokumen !== "undefined" ? salin(fundDokumen) : null,
    fundTotalManual: tab === "fund" && typeof fundTotalManual !== "undefined" ? salin(fundTotalManual) : null,
    doLines: tab === "do" && typeof doLines !== "undefined" ? salin(doLines) : null,
    // Surat: daftar invoice, barang, lampiran foto & catatan isian otomatisnya (surat-bc.js)
    surat: tab === "letter" && typeof suratFotoDraf === "function" ? suratFotoDraf() : null,
    // Tab PO / PR (features/po-form.js) -- bukan `po` di atas (No. PO tambahan form Invoice)
    poPr: (tab === "po" || tab === "pr") && typeof poFotoDraf === "function" ? poFotoDraf(tab) : null,
    isianOtomatis: salin(dnIsianOtomatis),
  };
}

function dnPulihkanDraf(panel, tab, draf) {
  resetDocNumForm(tab);
  draf.isian.forEach((x) => {
    dnSetelIsian(x.el, x.nilai);
    if (x.otomatis) x.el.dataset.autoFill = x.otomatis;
    else delete x.el.dataset.autoFill;
  });
  // Sesudah id tersembunyinya: teks yang setengah diketik ikut kembali
  draf.cari.forEach((x) => {
    x.el.value = x.nilai;
    x.el.classList.toggle("is-invalid", !!String(x.nilai || "").trim() && !idTertautJadwal(x.el));
  });
  if (draf.po) setPoNoExtra(draf.po.no, draf.po.tgl);
  if (draf.kendaraan) kendaraanPulihkan(draf.kendaraan);
  if (draf.fundLines) {
    // Dokumen dulu: pengelompokan baris rincian bergantung padanya
    setFundDokumen(draf.fundDokumen || []);
    setFundLines(draf.fundLines);
    if (typeof setFundTotalManual === "function") setFundTotalManual(draf.fundTotalManual || {});
  }
  if (draf.doLines) setDoLines(draf.doLines);
  if (draf.surat && typeof suratPulihkanDraf === "function") suratPulihkanDraf(draf.surat);
  if (draf.poPr && typeof poPulihkanDraf === "function") poPulihkanDraf(draf.poPr);
  dnIsianOtomatis = draf.isianOtomatis || {};
  syncDocNumConditional(panel);
  if (tab === "letter" && typeof suratPerbaruiLabelAngkut === "function") suratPerbaruiLabelAngkut(panel);
  if (tab === "invoice" && typeof invPihakSegarkan === "function") invPihakSegarkan();
}

/* Pesan isian yang belum benar: di kaki pop-up saat mengubah, di baris
   tombol halaman saat mengajukan nomor baru. */
const dnKotakHint = () => (dnUbahSesi ? $("#dnEditHint") : $("#docNumHint"));

function dnTulisHint(pesan, galat) {
  const hint = dnKotakHint();
  if (!hint) return;
  hint.textContent = pesan || "";
  hint.classList.toggle("docnum-hint--error", !!(pesan && galat));
}

function mulaiUbahDocNum(id) {
  const r = (docNumHistoryRows || []).find((x) => String(x.id) === String(id));
  if (!r) return;
  const tabHak = docNumTabKeyFor(r.doc_type || docNumActiveTab);
  // Surat Jalan: hak menurut DERETNYA -- milik EXIM hanya diubah EXIM
  const jenisHak = tabHak !== "do" ? tabHak : r.doc_type === "do" ? "do_exim" : r.doc_type || tabHak;
  if (!bolehUbahDocNum(jenisHak)) {
    showToast(t("m.akun.viewer.tidak.bisa.mengubah.data"), "danger", { judul: tt("Tidak diizinkan", "Not allowed") });
    return;
  }
  // Pop-up sebelumnya yang belum sempat selesai menutup dirapikan dulu.
  if (dnUbahSesi) dnSelesaiUbah();

  /* Pindah ke panel jenis dokumennya dulu, baru isian diisi.

     Kalau doc_type tidak terbawa, yang dipakai TAB YANG SEDANG DIBUKA —
     bukan tab bawaan. Daftar riwayat selalu disaring per jenis, jadi
     baris yang sedang dilihat pasti milik tab itu. Jatuh ke tab bawaan
     berarti membuka form jenis lain tanpa ada yang bersuara. */
  const tabKey = docNumTabKeyFor(r.doc_type || docNumActiveTab);
  if (tabKey !== docNumActiveTab) showDocNumTab(tabKey);

  const panel = docNumPanelEl(tabKey);
  const badan = $("#dnEditBadan");
  if (!panel || !badan) {
    showToast(t("m.panel.jenis.dokumen.ini.tidak.ditemukan"), "danger");
    return;
  }

  /* Draf difoto & tingginya dicatat SEBELUM form dikosongkan. Pengganti
     setinggi panel itu menjaga halaman di belakang tidak melompat --
     tanpa itu riwayat yang sedang dilihat bergeser naik selama pop-up
     terbuka, dan turun lagi saat panelnya kembali. */
  const draf = dnFotoDraf(panel, tabKey);
  const ganjal = document.createElement("div");
  ganjal.className = "dn-edit-ganjal";
  ganjal.style.height = panel.offsetHeight + "px";
  panel.parentNode.insertBefore(ganjal, panel);
  badan.appendChild(panel);

  // Jenis Penjualan nomor ini lebih dulu: bawaan & isian yang tampil mengikutinya (invoice-jual.js)
  if (tabKey === "invoice") dnSetelIsian(panel.querySelector('[data-dn="jenisJual"]'), invoiceLokal(r.payload) ? "Lokal" : "Export");
  resetDocNumForm(tabKey);
  dnIsianOtomatis = {};
  // Invoice yang terbit sebelum sakelar Stempel ada: Off (tercetak tanpa stempel seperti dulu)
  if (tabKey === "invoice" && typeof ciplAturStempelLama === "function") ciplAturStempelLama(panel, r);
  /* Isian yang TIDAK ADA di pengajuan lama memakai nilai lamanya
     (data-dn-lama), bukan bawaan form baru -- mis. sakelar Stempel surat
     jalan Lokal: DO lama tercetak tanpa stempel. Yang ada di payload diisi
     isi() di bawah seperti biasa. */
  panel.querySelectorAll("[data-dn][data-dn-lama]").forEach((el) => {
    if (!(el.dataset.dn in ((r && r.payload) || {}))) dnSetelIsian(el, el.dataset.dnLama);
  });

  /* Sub-jenis dikembalikan ke pilihan semula. resetDocNumForm sengaja
     tidak menyentuhnya, tapi ia juga tidak tahu nomor mana yang sedang
     dibuka — kalau dibiarkan, Non-Commercial Invoice terbuka dengan
     dropdown menunjuk Commercial. */
  const subLabel = docNumSubtypeLabelFor(r.doc_type);
  const elSub = panel.querySelector("[data-dn-subtype]");
  // Deret Surat Jalan peran: Jenis DO-nya dari payload (doKind), diisi di bawah
  if (elSub && subLabel && dnPunyaPilihan(elSub, subLabel)) elSub.value = subLabel;

  const isi = (nama, nilai) => dnSetelIsian(panel.querySelector(`[data-dn="${nama}"]`), nilai);
  isi("docDate", r.doc_date);
  isi("requester", r.requester);
  isi("department", r.department);
  Object.keys(r.payload || {}).forEach((k) =>
    // Nama lama "Local Sale" / "Inland Trucking" dibuka dengan nama barunya (Trucking);
    // penanda tangan lama "Mr. Shin Na Ra" / "Mr. Kim Taewan" tanpa sapaannya
    isi(
      k,
      k === "transactionType"
        ? fundJenisTransaksiBaku(r.payload[k])
        : (k === "approver1Name" || k === "cfoName") && typeof frNamaTtd === "function"
          ? frNamaTtd(r.payload[k])
          : r.payload[k],
    ),
  );
  /* Kotak tersembunyi sudah terisi id-nya oleh isi() di atas, tapi
     kotak yang DITERLIHAT pengguna masih kosong — tanpa baris ini,
     membuka nomor lama untuk diubah menampilkan tautan jadwal sebagai
     kosong padahal datanya ada. */
  DN_PEMILIH_JADWAL.forEach((pas) => dnSegarkanLabelPemilih(pas));

  /* Rincian biaya BUKAN isian ber-data-dn (ia tabel tersendiri), jadi
     isi() di atas melewatinya diam-diam -- membuka nomor lama untuk
     diubah menampilkan tabel kosong padahal datanya tersimpan. */
  if (typeof setPoNoExtra === "function") {
    setPoNoExtra(
      (r.payload && r.payload.poNoExtra) || [],
      (r.payload && r.payload.poDateExtra) || [],
    );
  }
  if (typeof setKendaraanExtra === "function" && String(r.doc_type || "").startsWith("do")) {
    // Mobil kedua dst. + sopirnya, dan barang tiap mobil; mobil pertama sudah terisi lewat isi("vehicle") & isi("receivedBy") di atas
    const mobil = r.payload || {};
    setKendaraanExtra(mobil.vehicleExtra || [], mobil.driverExtra || [], mobil.vehicleItems || []);
  }
  // Penanda tangan nomor lama vs bawaan: ikon tombol "Simpan penanda tangan" mengikuti
  if (typeof ttdBawaanSegarkan === "function" && typeof TTD_BAWAAN_ISIAN !== "undefined") {
    const jenisTtd = String(r.doc_type || "").startsWith("do") ? "do" : r.doc_type;
    if (TTD_BAWAAN_ISIAN[jenisTtd]) ttdBawaanSegarkan(jenisTtd);
  }
  if (typeof doMuatPayload === "function" && String(r.doc_type || "").startsWith("do")) doMuatPayload(r.payload || {});
  if (typeof setFundLines === "function" && r.doc_type === "fund") {
    // Dokumen dulu: pengelompokan baris rincian bergantung padanya
    if (typeof setFundDokumen === "function") setFundDokumen((r.payload && r.payload.dokumen) || []);
    setFundLines((r.payload && r.payload.lines) || []);
    if (typeof setFundTotalManual === "function") setFundTotalManual((r.payload && r.payload.totalManual) || {});
    // Pengajuan lama tanpa Incoterms: diisi dari jadwal BL/AWB-nya, ikut tersimpan
    if (typeof fundLengkapiIncoterm === "function") fundLengkapiIncoterm(panel);
  }
  // Surat: daftar invoice, barang & lampiran foto; surat lama dicarikan jadwalnya lewat nomor aju
  if (typeof suratMuatPayload === "function" && r.doc_type === "letter") suratMuatPayload(r.payload, panel);
  // PO (semua deret): daftar barang PO, PR tertaut, Doc No bawaan bila kosong; PR: daftar barangnya
  if (typeof poMuatPayload === "function" && dnJenisPo(r.doc_type)) poMuatPayload(r.payload);
  if (typeof prMuatPayload === "function" && r.doc_type === "pr") prMuatPayload(r.payload);

  /* Dijalankan SESUDAH semuanya terisi: isian mana yang tampil
     bergantung pada Jenis Pengeluaran yang baru saja dimuat. Dipanggil
     lebih awal, ia membaca dropdown yang masih kosong dan menyembunyikan
     isian yang justru berisi data. */
  syncDocNumConditional(panel);
  /* Pihak invoice: pasangan yang sama jadi ikutan; pengajuan LAMA tanpa
     isian pihak dilengkapi dari profil customernya (invoice-pihak.js). */
  if (tabKey === "invoice" && typeof invPihakSegarkan === "function") invPihakSegarkan({ lengkapi: true });
  if (tabKey === "invoice") document.querySelectorAll(DN_ISIAN_PELABUHAN).forEach(dnPelabuhanJadiAlias);

  /* SUB-JENIS = DERET NOMOR, jadi dikunci selama diubah. Nomornya tidak
     ikut berubah (lihat simpanUbahDocNum), sehingga mengganti Commercial
     jadi Non-Commercial -- atau Export jadi Lokal -- di sini hanya
     menghasilkan nomor deret yang satu dengan isian deret yang lain.
     Isian yang dikunci tetap ikut terbaca (readDocNumForm). */
  const kunciSub = !!(elSub && !elSub.disabled);
  if (kunciSub) {
    elSub.disabled = true;
    elSub.title = tt("Jenis ini menentukan nomornya, jadi tidak bisa diganti di sini.",
      "This type sets the number, so it can't be changed here.");
  }

  dnEditingId = r.id;
  // asal: tombol pensil yang ditekan -- fokus kembali ke sana saat pop-up ditutup
  dnUbahSesi = { tab: tabKey, panel, ganjal, draf, kunciSub, asal: document.activeElement };

  $("#dnEditJenis").textContent = `${tt("Ubah isian", "Edit details")} · ${
    typeof dndNamaJenis === "function" ? dndNamaJenis(r, tabKey) : (DOCNUM_TYPES[tabKey] || {}).label || ""}`;
  $("#dnEditNomor").textContent = r.doc_number || "—";
  dnTulisHint("");
  bootstrap.Modal.getOrCreateInstance($("#dnEditModal")).show();
}

/* Panel kembali ke halaman dan draf pengajuan baru dipulihkan. Dipanggil
   SESUDAH pop-up selesai menghilang (hidden.bs.modal) -- dipanggil saat
   ia masih memudar, isinya tampak kosong sekejap. */
function dnSelesaiUbah() {
  dnEditingId = null;
  const sesi = dnUbahSesi;
  if (!sesi) return;
  dnUbahSesi = null;
  const elSub = sesi.panel.querySelector("[data-dn-subtype]");
  if (elSub && sesi.kunciSub) {
    elSub.disabled = false;
    elSub.removeAttribute("title");
  }
  if (sesi.ganjal.parentNode) sesi.ganjal.replaceWith(sesi.panel);
  dnPulihkanDraf(sesi.panel, sesi.tab, sesi.draf);
  /* Sub-jenis & tanggal draf bisa berbeda dari nomor yang tadi diubah:
     pratinjau dan panel Atur Nomor Urut menunjuk deret draf lagi. Hanya
     kalau tab-nya masih tab itu -- pop-up yang ditutup karena berpindah
     jenis dokumen tidak boleh menarik panel nomor urut ke jenis lama. */
  if (sesi.tab === docNumActiveTab) refreshDocNumPreview(sesi.tab);
  /* Pengguna papan ketik kembali ke baris riwayat yang tadi ia buka,
     bukan ke awal halaman. Sesudah menyimpan, riwayatnya digambar ulang
     dan tombol lamanya sudah lepas -- dilewati. */
  const asal = sesi.asal;
  if (asal && asal !== document.body && asal.isConnected && typeof asal.focus === "function") {
    try {
      asal.focus({ preventScroll: true });
    } catch (e) {
      /* Mengembalikan fokus hanya kenyamanan */
    }
  }
}

/* Menutup pop-up tanpa menyimpan. Form dikembalikan begitu pop-up
   hilang; kalau ia tidak sedang tampil, langsung saat itu juga. */
function batalUbahDocNum() {
  dnEditingId = null;
  const el = $("#dnEditModal");
  if (el && el.classList.contains("show")) bootstrap.Modal.getOrCreateInstance(el).hide();
  else dnSelesaiUbah();
}

$("#dnEditModal")?.addEventListener("hide.bs.modal", (e) => {
  // Sedang menyimpan: menutupnya sekarang meninggalkan simpanan setengah jalan
  if (docNumBusy) e.preventDefault();
});
$("#dnEditModal")?.addEventListener("hidden.bs.modal", dnSelesaiUbah);

/* ---------- tagihan ganda (Pengajuan Dana) ---------- */

/* SATU TAGIHAN HANYA BOLEH DIAJUKAN SEKALI -- pengajuan kedua untuk
   invoice yang sama berarti tagihannya dibayar dua kali. Berlaku juga
   untuk Nomor Billing (jenis Billing): isian itu menggantikan No.
   Invoice, dan membayar kode billing yang sama dua kali sama salahnya.

   Satu isian kadang memuat beberapa nomor untuk satu pembayaran
   ("INV-01, INV-02"); tiap nomornya diperiksa sendiri, jadi pengajuan
   berikutnya untuk INV-02 saja tetap tertahan. Pemisahnya hanya koma &
   titik koma -- garis miring bagian dari nomornya (INV/2026/001).

   Dibandingkan tanpa beda huruf besar/kecil dan spasi berlebih. Tanda
   baca lain TIDAK diabaikan: "INV-001" dan "INV001" bisa saja tagihan
   yang berbeda. Vendornya tidak ikut dibandingkan -- nama vendor
   diketik bebas, jadi "PT DSV" dan "DSV" akan lolos sebagai dua
   tagihan padahal satu.

   NO. RESI (trackingNo): vendor berekening (JNE, kirim surat) mengisi No.
   Invoice dengan nomor rekening yang sama di tiap pengajuan, jadi nomor
   itu dikecualikan (di bawah) -- yang unik per kiriman adalah resinya.
   Resi yang sudah diajukan ditahan dengan aturan yang sama; spasi & tanda
   hubung di dalamnya diabaikan (pengelompokan angka saja). Isiannya hanya
   aktif untuk vendor berekening, jadi vendor lain tidak terpengaruh.
   Pemicu database: dn_cegah_resi_ganda (migration-resi-ganda.sql). */
const DN_NOMOR_TAGIHAN = [
  { field: "invoiceNo", get label() { return tt("Nomor invoice", "Invoice number"); } },
  { field: "billingNo", get label() { return tt("Nomor billing", "Billing number"); } },
  { field: "trackingNo", get label() { return tt("Nomor resi", "Tracking number"); } },
];

/* PENGECUALIAN: VENDOR DI DAFTAR "ATURAN NO. INVOICE". Untuk sebagian vendor
   isian "No. Invoice" bukan nomor tagihan -- JNE, misalnya, diisi NOMOR
   REKENING tujuan bayar, yang sama di tiap pengajuan. Nomor yang berulang
   itu wajar, bukan tagihan yang dibayar dua kali.

   Daftar vendornya diatur pengguna (kotak "Aturan No. Invoice" di halaman
   Nomor Dokumen, js/features/fund-invoice-sama.js; bawaannya JNE) dan dibaca
   juga oleh pemicu database (dn_tagihan_boleh_sama,
   migration-invoice-boleh-sama.sql).

   Yang dikecualikan HANYA pengecekan No. Invoice, dan HANYA bila pengajuan
   yang sedang diisi / disimpan itu sendiri milik vendor di daftar. Nomor
   Billing tetap diperiksa, dan pengajuan vendor lain tetap diperiksa
   (juga terhadap nomor yang dipakai pengajuan vendor di daftar). */
const dnTagihanBolehSama = (payee) => typeof fundInvoiceBolehSama === "function" && fundInvoiceBolehSama(payee);

/* VENDOR BEREKENING -- vendor yang sama (daftar Aturan No. Invoice,
   bawaannya JNE; JNE kini tidak memakai nomor invoice): isian No.
   Invoice-nya NOMOR REKENING tujuan bayar. Labelnya jadi "No. Rekening"
   dan isian Nama Bank (bawaan BWS, Bank Woori Saudara -- nilai HTML-nya,
   jadi form yang dikosongkan kembali ke BWS) & No. Resi tampil di
   sampingnya. No. Rekening ikut ke cetakan (Bank No.); ketiganya ke
   Detail dan kode Groupware (Bank Number / Bank Name / Tracking Number).
   No. Resi juga penjaga bayar-ganda vendor ini (DN_NOMOR_TAGIHAN).
   Vendor lain: keduanya tersembunyi & nonaktif, jadi tidak tersimpan
   (readDocNumForm melewati isian nonaktif). */
function dnSelaraskanRekening(panel) {
  if (!panel || !panel.matches('[data-docnum-panel="fund"]')) return;
  const payee = (panel.querySelector('[data-dn="payee"]') || {}).value || "";
  // Billing dirujuk lewat Nomor Billing (isian No. Invoice tersembunyi): tanpa rekening
  const jenis = (panel.querySelector('[data-dn="expenseType"]') || {}).value || "";
  const rekening = dnTagihanBolehSama(payee) && !(typeof danaJenisBilling === "function" && danaJenisBilling(jenis));
  const wadah = panel.querySelector(".dn-tagihan");
  if (wadah) wadah.classList.toggle("is-rekening", rekening);
  panel.querySelectorAll("[data-dn-rekening]").forEach((sel) => {
    sel.hidden = !rekening;
    sel.querySelectorAll("[data-dn]").forEach((isian) => {
      isian.disabled = !rekening;
    });
  });
}
const dnTagihanDikecualikan = (form, field) => field === "invoiceNo" && dnTagihanBolehSama(form && form.payee);
// Isian tagihan yang diperiksa untuk form ini: yang terisi dan tidak dikecualikan
const dnJenisTagihan = (form) => DN_NOMOR_TAGIHAN.find((j) => dnNomorTagihan(form, j.field).length && !dnTagihanDikecualikan(form, j.field));

function dnPecahNomorTagihan(nilai) {
  return String(nilai || "")
    .split(/[,;\n]/)
    .map((x) => x.trim().replace(/\s+/g, " "))
    .filter(Boolean);
}
function dnKunciNomorTagihan(no, field) {
  const kunci = String(no || "").trim().replace(/\s+/g, " ").toLowerCase();
  // No. resi: "0123 4567-8901" = "012345678901" (dn_kunci_resi di database)
  return field === "trackingNo" ? kunci.replace(/[\s-]+/g, "") : kunci;
}

/* SEMUA NOMOR TAGIHAN sebuah form / pengajuan untuk satu jenis isian.
   invoiceNo = No. Invoice utama + invoice / debit note tambahannya
   (payload.dokumen, js/features/fund-lines.js): satu pengajuan bisa
   menagih beberapa dokumen, dan tiap nomornya sama-sama tidak boleh
   dibayar dua kali -- dulu hanya No. Invoice utama yang diperiksa, jadi
   invoice kedua / debit note yang sudah pernah diajukan lolos. billingNo
   = Nomor Billing. Pemicu database memakai aturan yang sama
   (dn_kunci_tagihan_dokumen, migration-tagihan-ganda-dokumen.sql). */
function dnNomorTagihan(p, field) {
  const sumber =
    field === "invoiceNo"
      ? [p && p.invoiceNo].concat(Array.isArray(p && p.dokumen) ? p.dokumen.map((d) => d && d.nomor) : [])
      : [p && p[field]];
  return sumber.flatMap((x) => dnPecahNomorTagihan(x));
}

/* Dokumen tambahan di form yang memakai nomor itu -- null = No. Invoice
   utama (atau Nomor Billing). Menentukan kotak mana yang ditandai merah
   dan nama dokumen di pesannya. */
function dnDokTagihan(form, field, nomor) {
  if (field !== "invoiceNo" || !form) return null;
  const kunci = dnKunciNomorTagihan(nomor, field);
  const sama = (teks) => dnPecahNomorTagihan(teks).some((no) => dnKunciNomorTagihan(no, field) === kunci);
  if (sama(form.invoiceNo)) return null;
  return (Array.isArray(form.dokumen) ? form.dokumen : []).find((d) => d && sama(d.nomor)) || null;
}
const dnNamaDokTagihan = (d) => (typeof fundDokNama === "function" ? fundDokNama(d.jenis) : d.jenis === "debit" ? "Debit Note" : "Invoice");
// "Nomor invoice" / "Nomor Debit Note" / "Nomor billing" -- dokumen yang kembar
function dnLabelTemuan(temuan) {
  if (!temuan.dok) return temuan.jenis.label;
  const nama = dnNamaDokTagihan(temuan.dok);
  return tt(`Nomor ${nama}`, `${nama} number`);
}

/* Pengajuan Dana LAIN yang sudah memakai nomor tagihan di form ini,
   atau null. `kecualiId` = pengajuan yang sedang diperbaiki; ia tidak
   dihitung ganda dengan dirinya sendiri.

   Database hanya MENYEMPITKAN calon: tanda yang punya arti khusus di
   filter/LIKE diganti wildcard satu huruf, jadi kuerinya bisa
   mengembalikan lebih banyak, tidak pernah melewatkan yang sama persis.
   Kecocokan pastinya diputuskan di sini. */
async function dnCariTagihanGanda(form, kecualiId) {
  // Daftar vendor yang dikecualikan (diatur pengguna) harus yang terbaru
  if (typeof fundInvoiceSiap === "function") await fundInvoiceSiap();
  const jenis = dnJenisTagihan(form);
  if (!jenis) return null;
  const nomor = dnNomorTagihan(form, jenis.field);
  if (!nomor.length) return null;
  const aman = (no) => no.replace(/[,()"\\%*_]/g, "_");
  // Resi tersimpan bisa berspasi / bertanda hubung di mana saja: tiap hurufnya dipisah wildcard
  const pola = (no) => (jenis.field === "trackingNo" ? aman(dnKunciNomorTagihan(no, jenis.field)).split("").join("%") : aman(no).replace(/\s+/g, "%"));
  /* No. Invoice dicari juga di invoice / debit note tambahan pengajuan
     lain (payload->>dokumen = teks JSON daftarnya) -- calon saja,
     kecocokan pastinya tetap diputuskan per nomor di bawah. */
  const kolom = jenis.field === "invoiceNo" ? ["invoiceNo", "dokumen"] : [jenis.field];
  const { data, error } = await supabaseClient
    .from("document_numbers")
    .select("id, doc_number, doc_date, payload")
    .eq("doc_type", "fund")
    .or(nomor.flatMap((no) => kolom.map((k) => `payload->>${k}.ilike."%${pola(no)}%"`)).join(","))
    // Yang pertama kali memakai nomornya -- itu yang disebut di pesan.
    .order("created_at", { ascending: true });
  if (error) throw error;
  const dicari = new Set(nomor.map((no) => dnKunciNomorTagihan(no, jenis.field)));
  for (const r of data || []) {
    if (kecualiId && r.id === kecualiId) continue;
    const sama = dnNomorTagihan(r.payload || {}, jenis.field).find((no) => dicari.has(dnKunciNomorTagihan(no, jenis.field)));
    if (sama) return { jenis, nomor: sama, baris: r, dok: dnDokTagihan(form, jenis.field, sama) };
  }
  return null;
}

/* Pengajuan yang sudah memakai nomornya, ringkas: "344/EXIM/DDI/X/2026
   (20-10-2026, FEDEX)" */
function dnRujukanTagihanGanda(r) {
  const p = r.payload || {};
  const rincian = [r.doc_date ? fmtDate(r.doc_date) : "", String(p.payee || "").trim()].filter(Boolean).join(", ");
  return `${r.doc_number}${rincian ? ` (${rincian})` : ""}`;
}

/* Tanda di isiannya: merah + satu kalimat di bawah kotak
   (#dn-fund-invoiceNo-ganda / #dn-fund-billingNo-ganda). temuan null =
   tanda dilepas -- hanya tanda yang dipasang di sini (data-ganda), merah
   karena isian wajib tidak ikut dilepas. */
function dnTandaiTagihanGanda(panel, temuan) {
  if (!panel) return;
  DN_NOMOR_TAGIHAN.forEach((j) => {
    const kotak = panel.querySelector(`[data-dn="${j.field}"]`);
    const ket = panel.querySelector(`#dn-fund-${j.field}-ganda`);
    // Invoice / debit note tambahan yang kembar ditandai di kotaknya sendiri (di bawah)
    const kena = !!temuan && temuan.jenis.field === j.field && !temuan.dok;
    if (kotak && kena) {
      kotak.classList.add("is-invalid");
      kotak.dataset.ganda = "1";
    } else if (kotak && kotak.dataset.ganda) {
      kotak.classList.remove("is-invalid");
      delete kotak.dataset.ganda;
    }
    if (ket) {
      ket.hidden = !kena;
      ket.textContent = kena
        ? tt(`Sudah diajukan di ${dnRujukanTagihanGanda(temuan.baris)}`, `Already submitted in ${dnRujukanTagihanGanda(temuan.baris)}`)
        : "";
    }
  });
  /* Invoice / debit note tambahan (#fundDokList, fund-lines.js): kotak
     nomornya merah + satu kalimat selebar barisnya. Barisnya digambar
     ulang tiap dokumen ditambah / dihapus -- renderFundDokumen memanggil
     pemeriksaan ini lagi. */
  panel.querySelectorAll("#fundDokList [data-fd]").forEach((baris) => {
    const kotak = baris.querySelector('[data-fd-f="nomor"]');
    const kena = !!temuan && !!temuan.dok && temuan.dok.id === baris.dataset.fd;
    let ket = baris.querySelector(".fd-ganda");
    if (kotak && kena) {
      kotak.classList.add("is-invalid");
      kotak.dataset.ganda = "1";
    } else if (kotak && kotak.dataset.ganda) {
      kotak.classList.remove("is-invalid");
      delete kotak.dataset.ganda;
    }
    if (!kena) {
      if (ket) ket.remove();
      if (kotak) kotak.removeAttribute("aria-describedby");
      return;
    }
    if (!ket) {
      ket = document.createElement("div");
      ket.className = "form-text-note dn-ganda-ket fd-ganda";
      ket.setAttribute("role", "status");
      ket.id = `fd-ganda-${baris.dataset.fd}`;
      baris.appendChild(ket);
    }
    ket.textContent = tt(
      `${dnNamaDokTagihan(temuan.dok)} ${temuan.nomor} sudah diajukan di ${dnRujukanTagihanGanda(temuan.baris)}`,
      `${dnNamaDokTagihan(temuan.dok)} ${temuan.nomor} was already submitted in ${dnRujukanTagihanGanda(temuan.baris)}`,
    );
    if (kotak) kotak.setAttribute("aria-describedby", ket.id);
  });
}

/* TANDA LANGSUNG, tanpa menunggu Simpan: nomor tagihan yang sudah
   diajukan ditandai begitu diketik (jeda 300 ms) atau terisi dari impor
   invoice. Dicocokkan dengan seluruh Pengajuan Dana yang dimuat
   (bkAmbilDana, shipment-cost.js -- sekali muat, disegarkan tiap
   pengajuan disimpan) dengan aturan yang sama dengan pemeriksaan
   database saat Simpan, yang tetap jadi penjaga terakhir. muat = boleh
   memuat daftarnya (ketikan / impor); penyegaran form (form dikosongkan,
   dibuka, ganti jenis) cukup memakai daftar yang sudah termuat. */
function dnTagihanGandaLokal(form, rows, kecualiId) {
  const jenis = dnJenisTagihan(form);
  if (!jenis) return null;
  const dicari = new Set(dnNomorTagihan(form, jenis.field).map((no) => dnKunciNomorTagihan(no, jenis.field)));
  if (!dicari.size) return null;
  // Yang pertama kali memakai nomornya -- itu yang disebut
  const urut = (rows || []).slice().sort((a, b) => String(a.created_at || a.doc_date || "").localeCompare(String(b.created_at || b.doc_date || "")));
  for (const r of urut) {
    if (!r || (kecualiId && r.id === kecualiId)) continue;
    const sama = dnNomorTagihan(r.payload || {}, jenis.field).find((no) => dicari.has(dnKunciNomorTagihan(no, jenis.field)));
    if (sama) return { jenis, nomor: sama, baris: r, dok: dnDokTagihan(form, jenis.field, sama) };
  }
  return null;
}

// Nomor tagihan yang sedang terisi di form Pengajuan Dana, sebentuk payload-nya
function dnFormTagihan(panel) {
  // Isian yang tersembunyi (Nomor Billing / No. Invoice lawannya) dinonaktifkan -- tidak ikut
  const form = {};
  DN_NOMOR_TAGIHAN.forEach((j) => {
    const el = panel.querySelector(`[data-dn="${j.field}"]`);
    form[j.field] = el && !el.disabled ? el.value.trim() : "";
  });
  // Vendornya ikut menentukan: No. Invoice JNE tidak diperiksa (dnTagihanBolehSama)
  const kotakVendor = panel.querySelector('[data-dn="payee"]');
  form.payee = kotakVendor ? kotakVendor.value : "";
  /* Invoice / debit note tambahan -- hanya bila ikut tersimpan
     (readDocNumForm: format rinci, bukan Billing) dan No. Invoice-nya
     memang diperiksa (kotaknya tidak tersembunyi). */
  const jenisBiaya = (panel.querySelector('[data-dn="expenseType"]') || {}).value;
  const kotakInvoice = panel.querySelector('[data-dn="invoiceNo"]');
  if (jenisBiaya && !danaJenisBilling(jenisBiaya) && kotakInvoice && !kotakInvoice.disabled && typeof fundDokumenBersih === "function") {
    form.dokumen = fundDokumenBersih();
  }
  return form;
}

let dnGandaJeda = null;
/* Pemeriksaan tanpa memuat (penggambaran ulang daftar dokumen, ganti
   bahasa, pembaruan realtime) TIDAK menunda pemeriksaan yang sudah
   menunggu, dan tidak membatalkan yang sedang memuat daftarnya: isian
   dibaca SESUDAH daftarnya ada, jadi yang mana pun selesai belakangan
   menilai isian terbaru. Hanya ketikan yang menggeser jedanya. */
function dnPeriksaTagihanGandaLangsung(panel, muat) {
  if (!panel || typeof bkAmbilDana !== "function") return;
  if (!muat && dnGandaJeda) return;
  clearTimeout(dnGandaJeda);
  dnGandaJeda = setTimeout(async () => {
    dnGandaJeda = null;
    if (!dnJenisTagihan(dnFormTagihan(panel))) {
      dnTandaiTagihanGanda(panel, null);
      return;
    }
    let rows;
    try {
      rows = muat ? await bkAmbilDana() : bkDanaTermuat();
    } catch (e) {
      rows = null;
    }
    if (!rows) return; // tanpa daftar: pemeriksaan saat Simpan yang menjaga
    dnTandaiTagihanGanda(panel, dnTagihanGandaLokal(dnFormTagihan(panel), rows, dnEditingId));
  }, 300);
}

document.addEventListener("input", (e) => {
  const el = e.target.closest(
    DN_NOMOR_TAGIHAN.map((j) => `[data-docnum-panel="fund"] [data-dn="${j.field}"]`)
      .concat('[data-docnum-panel="fund"] #fundDokList [data-fd-f="nomor"]')
      .join(", "),
  );
  if (el) dnPeriksaTagihanGandaLangsung(el.closest("[data-docnum-panel]"), true);
});

/* TOLAKAN DATABASE:
     - nomor kembar: constraint unik document_numbers_number_unique /
       _seq_unique -- nomor urut ternyata di belakang nomor yang sudah
       tersimpan -> ambil nomor berikutnya;
     - TAGIHAN_GANDA: pemicu tagihan ganda (migration-optimasi-
       database.sql) -- tagihan yang sama diajukan orang lain pada saat
       yang sama -> pop-up tagihan ganda. */
const dnTolakanTagihanGanda = (err) => /TAGIHAN_GANDA/.test(String((err && err.message) || ""));
const dnTolakanNomorKembar = (err) => !!err && err.code === "23505" && !dnTolakanTagihanGanda(err);
const DN_COBA_NOMOR = 5;

/* Pemicu database yang BELUM diperbarui (migration-invoice-boleh-sama.sql
   belum dijalankan) tidak membaca daftar "Aturan No. Invoice" -- ia masih
   menolak No. Invoice kembar milik vendor di daftar. Di form vendor itu
   tidak dianggap ganda, jadi tolakannya tidak punya pop-up tagihan ganda;
   tanpa ini yang muncul kode TAGIHAN_GANDA mentah. Galat lain, dan galat
   pengajuan vendor lain, dikembalikan apa adanya. */
function dnGalatInvoiceSama(err, form) {
  const kembar = /TAGIHAN_GANDA:invoiceNo:/.test(String((err && err.message) || ""));
  if (!kembar || !dnTagihanDikecualikan(form, "invoiceNo")) return err;
  return new Error(
    tt(
      "database belum memakai aturan No. Invoice terbaru. Jalankan migration-tagihan-ganda-dokumen.sql di Supabase, lalu coba lagi.",
      "the database does not use the latest Invoice No. rule yet. Run migration-tagihan-ganda-dokumen.sql in Supabase, then try again.",
    ),
  );
}

/* Saat Simpan: pop-up singkat + isiannya ditandai. */
function dnTolakTagihanGanda(temuan) {
  const r = temuan.baris;
  const label = dnLabelTemuan(temuan);
  dnTandaiTagihanGanda(docNumPanelEl("fund"), temuan);
  dnTulisHint(tt(`${label} ${temuan.nomor} sudah diajukan di ${r.doc_number}.`,
    `${label} ${temuan.nomor} was already submitted in ${r.doc_number}.`), true);
  showConfirm(
    {
      teks: tt("Pengajuan ini belum disimpan. Satu tagihan hanya diajukan sekali supaya tidak terbayar dua kali.",
        "This request was not saved. A bill is submitted only once so it is not paid twice."),
      rincian: [[label, temuan.nomor], [tt("Sudah Diajukan di", "Already Submitted in"), [r.doc_number, [r.doc_date ? fmtDate(r.doc_date) : "", String((r.payload || {}).payee || "").trim()].filter(Boolean).join(" · ")]]],
    },
    null,
    {
      title: temuan.jenis.field === "billingNo"
        ? tt("Nomor Billing Sudah Diajukan", "Billing Number Already Submitted")
        : temuan.jenis.field === "trackingNo"
          ? tt("Nomor Resi Sudah Diajukan", "Tracking Number Already Submitted")
        : temuan.dok && temuan.dok.jenis === "debit"
          ? tt("Nomor Debit Note Sudah Diajukan", "Debit Note Number Already Submitted")
          : tt("Nomor Invoice Sudah Diajukan", "Invoice Number Already Submitted"),
      icon: "bi-exclamation-triangle-fill",
      tone: "warning",
      tanpaBatal: true,
      confirmText: tt("Mengerti", "OK"),
    },
  );
}

async function simpanUbahDocNum() {
  /* Id & jenisnya dipegang sendiri sejak awal: selama kueri berjalan
     dnEditingId bisa saja sudah dilepas, dan menulis ke "id null"
     berarti perubahannya hilang tanpa pesan. */
  const id = dnEditingId;
  if (docNumBusy || !id) return;
  const typeKey = dnUbahSesi ? dnUbahSesi.tab : docNumActiveTab;
  const errors = validateDocNumForm(typeKey);
  if (errors.length) {
    dnTulisHint(errors[0], true);
    showToast(errors.length === 1 ? errors[0] : t("x.isian.belum.benar", { n: errors.length }), "danger", { judul: tt("Periksa isian", "Check the form") });
    return;
  }
  dnTulisHint("");

  const form = readDocNumForm(typeKey);
  const payload = {};
  Object.keys(form).forEach((k) => {
    if (!DOCNUM_COLUMN_FIELDS.has(k) && form[k] !== "") payload[k] = form[k];
  });
  const btn = $("#btnDnEditSimpan");
  const htmlAsli = btn ? btn.innerHTML : "";
  let tersimpan = false;
  let fotoSuratBaru = []; // path foto surat yang terunggah oleh simpanan ini
  let payloadLama = null; // payload sebelum diubah (foto yang dilepas)
  docNumBusy = true;
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i class="bi bi-arrow-repeat spin"></i> ${tt("Menyimpan…", "Saving…")}`;
  }
  try {
    if (typeKey === "fund") {
      const ganda = await dnCariTagihanGanda(form, id);
      if (ganda) {
        dnTolakTagihanGanda(ganda);
        return;
      }
    }
    if (typeof bkLupakan === "function") bkLupakan(); // biaya per kiriman dihitung ulang
    /* STATUS PEMBAYARAN DIBAWA, bukan dibangun ulang dari form.

       Payload di atas dirakit HANYA dari isian form, dan status lunas
       bukan isian form -- ia ditandai dari daftar riwayat. Tanpa ini,
       memperbaiki satu salah ketik di pengajuan yang sudah lunas
       diam-diam mengembalikannya jadi "belum lunas".

       Dibaca dari DATABASE tepat sebelum menyimpan, bukan dari salinan
       di layar: Finance ikut menandai Paid / Unpaid, jadi statusnya bisa
       berubah selama pop-up ini terbuka -- salinan lama akan menghapus
       tanda lunas yang baru dibuat, atau menghidupkan lagi yang baru
       dibatalkan. */
    const terbaru = await dnPayloadTerbaru(id);
    payloadLama = terbaru;
    DN_FIELD_LUAR_FORM.forEach((k) => {
      if (terbaru[k] != null && terbaru[k] !== "") payload[k] = terbaru[k];
    });
    if (typeKey === "fund") fundBawaUkuran(payload, terbaru);
    /* SURAT: foto baru (dan foto base64 surat lama) diunggah ke Storage
       sebelum disimpan; payload hanya membawa path-nya (surat-bc-foto.js) */
    if (typeKey === "letter" && typeof suratUnggahFotoPayload === "function") {
      fotoSuratBaru = (await suratUnggahFotoPayload(payload)).diunggah;
    }
    if (typeof realtimeCatatTulis === "function") realtimeCatatTulis("document_numbers", id);
    let kueriUbah = supabaseClient
      .from("document_numbers")
      .update({
        doc_date: form.docDate || null,
        requester: form.requester || null,
        department: form.department || null,
        payload,
      })
      .eq("id", id);
    /* Purchasing / Engineering / PPIC: RLS yang belum mengizinkan
       (migration-po-pr.sql / migration-ppic-pr.sql belum dijalankan)
       MENOLAK DIAM-DIAM -- tidak ada galat, nol baris berubah. Barisnya
       diminta kembali supaya penolakan itu terbaca. */
    const cekBaris = (typeKey === "po" || typeKey === "pr") && !canEdit();
    if (cekBaris) kueriUbah = kueriUbah.select("id");
    const { data: barisUbah, error } = await kueriUbah;
    if (!error && cekBaris && !(Array.isArray(barisUbah) && barisUbah.length)) throw dnGalatMigrasiPo({ code: "42501" }, typeKey);
    if (error && typeKey === "fund" && dnTolakanTagihanGanda(error)) {
      // Tagihan yang sama baru saja diajukan orang lain
      const ganda = await dnCariTagihanGanda(form, id);
      if (ganda) {
        dnTolakTagihanGanda(ganda);
        return;
      }
    }
    if (error) throw dnGalatInvoiceSama(error, form);
    tersimpan = true;
    fotoSuratBaru = [];
    dnSimpananBersih(); // riwayat yang tersimpan di memori tidak lagi benar
  } catch (err) {
    console.error(err);
    // Foto yang sempat terunggah untuk simpanan yang gagal: dibuang lagi
    if (fotoSuratBaru.length && typeof hapusLampiran === "function") hapusLampiran(fotoSuratBaru);
    showToast(
      t("x.gagal.menyimpan.perubahan.err", { err: sebabGalat(err) }),
      "danger",
    );
  } finally {
    docNumBusy = false;
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = htmlAsli;
    }
  }
  if (!tersimpan) return; // pop-up tetap terbuka: isiannya bisa dibetulkan lalu disimpan lagi

  // Data pengisian customer invoice diperbarui -- tidak ditunggu (invoice-pihak.js)
  if (typeKey === "invoice" && typeof invCustomerIngat === "function") invCustomerIngat(payload);
  masterDariDokumen(typeKey);
  if (typeKey === "do") nopolMuat(); // No. Kendaraan jadwal yang ditautkan
  if (typeKey === "letter") {
    // Foto yang dilepas / diganti di surat ini dihapus dari Storage; PPJK Surat Kuasa diingat
    if (payloadLama && typeof suratHapusFotoLepas === "function") suratHapusFotoLepas(payloadLama, payload);
    if (typeof suratPpjkIngat === "function") suratPpjkIngat(payload);
  }
  // Sesudah docNumBusy dilepas -- selama menyimpan, pop-up menolak ditutup
  batalUbahDocNum();
  await renderDocNumHistory();
  showToast(t("m.isian.nomor.berhasil.diperbarui"), "success");
}

/* Purchasing / Engineering / PPIC di database yang belum menjalankan
   migrasinya: fungsi nomornya belum ada, atau tulisannya ditolak RLS.
   Pesannya menyebut berkas migrasinya (ui/feedback.js menampilkannya
   sebagai "Database perlu diperbarui"): PR & deret PO per role (Des 2026)
   -> migration-ppic-pr.sql; PO deret lama -> migration-po-pr.sql. */
function dnGalatMigrasiPo(err, typeKey, docType) {
  if (["po", "pr", "do"].indexOf(typeKey) < 0 || (typeof canEdit === "function" && canEdit())) return err;
  const pesan = String((err && err.message) || "");
  const kode = String((err && err.code) || "");
  if (/next_po_number|next_po_pr_number|next_sj_number|row-level security|permission denied|42501|PGRST202|42883/i.test(pesan + " " + kode)) {
    if (typeKey === "do")
      return new Error(tt("peran Anda belum diizinkan membuat Surat Jalan. Jalankan migration-surat-jalan-peran.sql di Supabase.",
        "your role is not allowed to create delivery notes yet. Run migration-surat-jalan-peran.sql in Supabase."));
    const berkas = docType === "po" ? "migration-po-pr.sql" : "migration-ppic-pr.sql";
    return new Error(tt(`Purchasing, Engineering, dan PPIC belum diizinkan database. Jalankan ${berkas} di Supabase.`,
      `The database does not allow Purchasing, Engineering and PPIC yet. Run ${berkas} in Supabase.`));
  }
  return err;
}

/* ---------- penerbitan nomor ---------- */

/* Nomor berbentuk sama yang sudah terbit di deret invoice lainnya. Export &
   Local Sale berurutan sendiri-sendiri, jadi selama formatnya sama keduanya
   bisa sampai di nomor yang sama; yang sudah dipakai dilewati. Constraint unik
   database hanya menjaga di dalam satu deret. */
async function dnNomorDeretLain(deret, template) {
  const { data, error } = await supabaseClient
    .from("document_numbers")
    .select("doc_number")
    .in("doc_type", dnSemuaDeret("invoice").filter((d) => d !== deret))
    .like("doc_number", template.replace("{SEQ}", "%"));
  if (error) throw error;
  return new Set((data || []).map((r) => r.doc_number));
}

/* Hasil (dipakai Split Invoice, fund-invoice-review.js): { nomor } bila
   terbit; { galat } / { ganda } bila tidak. `opsi.review` = dipanggil dari
   pop-up review: kesalahan & tagihan ganda TIDAK ditampilkan di sini (pop-up
   itu yang menyebutnya), kursor tidak dipindah ke tombol Salin di balik
   pop-up, dan tanpa toast berhasil. */
async function submitDocNumRequest(opsi) {
  const review = !!(opsi && opsi.review);
  if (docNumBusy) return { galat: tt("Masih menyimpan pengajuan sebelumnya.", "Still saving the previous request.") };
  // Form yang sedang dipakai memperbaiki tidak boleh menerbitkan nomor baru.
  if (dnEditingId) {
    if (review) return { galat: tt("Form sedang dipakai mengubah pengajuan lain.", "The form is being used to edit another request.") };
    await simpanUbahDocNum();
    return null;
  }
  const typeKey = docNumActiveTab;
  /* Bukan `t`: nama itu menutupi fungsi terjemahan global, dan setiap
     t("...") di bawah -- termasuk pesan "Nomor ... berhasil diterbitkan"
     -- melempar TypeError. */
  let jenis = resolveDocNumType(typeKey);
  if (!jenis.key) return { galat: tt("Jenis dokumen tidak dikenal.", "Unknown document type.") };

  const errors = validateDocNumForm(typeKey);
  const hint = $("#docNumHint");
  if (errors.length && review) return { galat: errors[0] };
  if (errors.length) {
    hint.textContent = errors[0];
    hint.classList.add("docnum-hint--error");
    showToast(
      errors.length === 1
        ? errors[0]
        : t("x.isian.belum.benar", { n: errors.length }),
      "danger",
    );
    // Kursor dibawa ke kotak bertanda merah yang pertama, siap dibetulkan
    const salah = docNumPanelEl(typeKey) && docNumPanelEl(typeKey).querySelector(".is-invalid");
    if (salah) tandaiIsianKurang(salah);
    return { galat: errors[0] };
  }
  hint.textContent = "";
  hint.classList.remove("docnum-hint--error");

  const form = readDocNumForm(typeKey);

  const btn = $("#btnDocNumSubmit");
  const htmlAsli = btn.innerHTML;
  docNumBusy = true;
  btn.disabled = true;
  btn.innerHTML = `<i class="bi bi-arrow-repeat spin"></i> ${tt("Menerbitkan…", "Issuing…")}`;
  let fotoSuratBaru = []; // path foto surat yang terunggah oleh pengajuan ini

  try {
    /* Format nomor yang sedang dimuat ditunggu dulu (biasanya sudah ada):
       ia menentukan deret nomor urutnya. */
    if (typeof formatNomorSiap === "function") await formatNomorSiap();
    jenis = resolveDocNumType(typeKey);
    const template = docNumTemplate(typeKey, form.docDate);
    /* Bacaan sebelum nomor urut diambil, DIJALANKAN BERSAMAAN (dulu
       bergiliran -- tiap giliran satu perjalanan ke database):
         - Pengajuan Dana: tagihan yang sudah pernah diajukan ditolak
           SEBELUM nomor urut diambil (menolaknya sesudah itu meninggalkan
           nomor bolong);
         - seri dibaca ULANG tepat sebelum menerbitkan: kalau ada yang
           mereset dari perangkat lain;
         - invoice: nomor yang sudah dipakai deret satunya. */
    const [ganda, periodKey, terpakai] = await Promise.all([
      typeKey === "fund" ? dnCariTagihanGanda(form) : null,
      muatSeri(jenis.deret),
      jenis.jualLain ? dnNomorDeretLain(jenis.deret, template) : new Set(),
    ]);
    if (ganda) {
      if (!review) dnTolakTagihanGanda(ganda);
      return { ganda };
    }
    const { pad } = docNumPolaBerlaku(typeKey);
    /* "Nomor berikutnya" yang tadi tampil -- hanya perkiraan (dibaca dari
       nomor urut database, bukan tampilan sementaranya). */
    const elPratinjau = document.querySelector(`[data-dn-preview="${typeKey}"]`);
    const perkiraan = elPratinjau && elPratinjau.dataset.pasti ? elPratinjau.textContent.trim() : "";

    const payload = {};
    Object.keys(form).forEach((k) => {
      if (!DOCNUM_COLUMN_FIELDS.has(k) && form[k] !== "") payload[k] = form[k];
    });
    if (typeof bkLupakan === "function") bkLupakan(); // biaya per kiriman dihitung ulang
    /* SURAT: foto lampiran diunggah ke Storage LEBIH DULU (surat-bc-foto.js)
       -- gagal unggah tidak menghabiskan nomor urut. Gagal sesudahnya:
       fotonya dihapus lagi (catch di bawah). */
    if (typeKey === "letter" && typeof suratUnggahFotoPayload === "function") {
      fotoSuratBaru = (await suratUnggahFotoPayload(payload)).diunggah;
    }

    /* NOMOR DITENTUKAN DATABASE, bukan peramban. LANGKAH 1: nomor urut
       dari fungsi next_document_number (atomik, insert ... on conflict)
       -- dua orang yang menekan Ajukan bersamaan dilayani bergiliran:
       yang lebih dulu sampai mendapat 346, berikutnya 347. LANGKAH 2:
       catatan permintaannya. Nomor yang ternyata sudah tersimpan ditolak
       constraint unik dan langsung diganti nomor berikutnya -- paling
       banyak DN_COBA_NOMOR kali. */
    let baris = null;
    for (let coba = 1; ; coba++) {
      /* Purchasing, Engineering & PPIC menerbitkan nomor lewat fungsi
         sendiri: next_document_number khusus EXIM. PR & deret PO per role
         -> next_po_pr_number (migration-ppic-pr.sql, menolak deret yang
         bukan milik role-nya); deret PO lama "po" -> next_po_number
         (migration-po-pr.sql). EXIM tetap lewat jalur lama. */
      const lewatFungsi = (typeKey === "po" || typeKey === "pr" || typeKey === "do") && !canEdit();
      // Surat Jalan per peran -> next_sj_number (migration-surat-jalan-peran.sql)
      const fungsiNomor = !lewatFungsi ? "next_document_number" : typeKey === "do" ? "next_sj_number" : jenis.deret === "po" ? "next_po_number" : "next_po_pr_number";
      const { data: hasil, error: errSeq } = await supabaseClient.rpc(
        fungsiNomor,
        fungsiNomor === "next_po_number"
          ? { p_period_key: periodKey, p_template: template, p_pad: pad }
          : {
              p_doc_type: jenis.deret,
              p_period_key: periodKey,
              p_template: template,
              p_pad: pad,
            },
      );
      if (errSeq) throw dnGalatMigrasiPo(errSeq, typeKey, jenis.deret);
      baris = Array.isArray(hasil) ? hasil[0] : hasil;
      if (!baris || !baris.out_number) {
        throw new Error(t("s.database.tidak.mengembalikan.nomor"));
      }
      // Sudah dipakai deret satunya: dilompati (tiap nomor sekali saja, jadi pasti selesai)
      if (terpakai.delete(baris.out_number)) {
        coba--;
        continue;
      }
      const { error: errInsert } = await supabaseClient
        .from("document_numbers")
        .insert({
          doc_type: jenis.deret,
          doc_number: baris.out_number,
          period_key: periodKey,
          seq: baris.out_seq,
          doc_date: form.docDate || null,
          requester: form.requester || null,
          department: form.department || null,
          payload,
        });
      if (!errInsert) break;
      if (typeKey === "fund" && dnTolakanTagihanGanda(errInsert)) {
        // Tagihan yang sama baru saja diajukan orang lain
        const ganda = await dnCariTagihanGanda(form);
        if (!ganda) throw dnGalatInvoiceSama(errInsert, form);
        if (!review) dnTolakTagihanGanda(ganda);
        return { ganda };
      }
      if (!dnTolakanNomorKembar(errInsert)) throw dnGalatMigrasiPo(errInsert, typeKey, jenis.deret);
      if (coba >= DN_COBA_NOMOR) {
        throw new Error(tt("nomor urut berikutnya sudah terpakai. Periksa Atur Nomor Urut.",
          "the next sequence numbers are already taken. Check Set Sequence Number."));
      }
    }

    dnSimpananBersih(); // nomor baru: halaman riwayat yang tersimpan di memori tidak lagi benar
    // Kabar realtime nomor ini gema tab ini sendiri -- riwayatnya sudah digambar ulang di bawah
    dnNomorSendiri.forEach((pada, nomor) => {
      if (Date.now() - pada > RT_JEDA.tulisSendiri) dnNomorSendiri.delete(nomor);
    });
    dnNomorSendiri.set(baris.out_number, Date.now());
    if (typeKey === "invoice") {
      // Data pengisian customer diperbarui -- tidak ditunggu (invoice-pihak.js)
      if (typeof invCustomerIngat === "function") invCustomerIngat(payload);
      docNumHistorySub = null; // riwayat menampilkan jenis yang baru terbit
    }
    masterDariDokumen(typeKey);
    if (typeKey === "do") nopolMuat(); // No. Kendaraan jadwal yang ditautkan
    fotoSuratBaru = []; // sudah tertaut ke nomor ini
    // Surat Kuasa: data PPJK-nya diingat di daftar PPJK -- tidak ditunggu (surat-bc.js)
    if (typeKey === "letter" && typeof suratPpjkIngat === "function") suratPpjkIngat(payload);
    /* Form dikosongkan LEBIH DULU, baru kotak hasil tampil & tombol Salin
       difokus. Dulu terbalik: fokus menggulir ke tombol Salin, lalu form
       yang dikosongkan mengerut (daftar barang / rincian kembali satu
       baris) -- kotak hasil & tombolnya melompat lagi sesudah digulir. */
    resetDocNumForm(typeKey, { keepIdentity: true });
    docNumPage = 1;
    tampilkanHasilDocNum(baris.out_number);
    // Surat bea cukai: Cetak / Unduh Word langsung dari kotak hasil (surat-bc-unduh.js)
    if (typeof suratTawarkanCetak === "function")
      suratTawarkanCetak(typeKey === "letter" ? { id: `terbit-${baris.out_number}`, doc_type: "letter", doc_number: baris.out_number, doc_date: form.docDate || null, payload } : null);
    if (perkiraan && perkiraan !== baris.out_number) {
      dnTulisHint(tt(`Nomor ${perkiraan} sudah lebih dulu dipakai pengajuan lain, jadi pengajuan ini mendapat ${baris.out_number}.`,
        `Another request took number ${perkiraan} first, so this request got ${baris.out_number}.`));
    }
    /* Langkah berikutnya hampir selalu menyalin nomornya: tombol Salin
       langsung difokus -- Enter menyalin. */
    if (!review) fokuskan($("#btnCopyDocNum"));
    /* SELESAI di sini -- tombol & toast tidak lagi menunggu dua bacaan
       tambahan (dulu ±2 perjalanan ke database sesudah nomornya tersimpan):
         - "nomor berikutnya" langsung dari nomor urut yang baru dipakai,
           tanpa tampilan sementara "001";
         - riwayat dimuat ulang di belakang; tabel lama tetap tampil (redup)
           sampai yang baru tiba, jadi halaman tidak melompat. Pratinjaunya
           dicocokkan sekali lagi dengan database, diam-diam. */
    dnTampilkanNomorBerikut(typeKey, jenis, periodKey, baris.out_seq);
    renderDocNumHistory();
    refreshDocNumPreview(typeKey, { diam: true });
    if (!review) showToast(t("x.nomor.berhasil.diterbitkan", { nomor: baris.out_number }), "success");
    return { nomor: baris.out_number, payload };
  } catch (err) {
    console.error(err);
    // Foto surat yang sempat terunggah tidak tertaut ke nomor mana pun: dibuang lagi
    if (fotoSuratBaru.length && typeof hapusLampiran === "function") hapusLampiran(fotoSuratBaru);
    // Nomor urut mungkin SUDAH terpakai walau penyimpanan gagal — itu disengaja
    const pesan = t("w.gagal.menerbitkan.nomor", { err: sebabGalat(err) });
    if (!review) showToast(pesan, "danger");
    return { galat: pesan };
  } finally {
    docNumBusy = false;
    btn.disabled = false;
    btn.innerHTML = htmlAsli;
  }
}

function tampilkanHasilDocNum(nomor) {
  // Satu baris di samping tombol Salin (dnPasSatuBaris; tombol Salin membaca textContent)
  const el = $("#docNumResultNumber");
  el.textContent = String(nomor == null ? "" : nomor);
  $("#docNumResult").classList.remove("d-none");
  dnPasSatuBaris(el);
}

/* NOMOR TIKET SATU BARIS (Nomor Berikutnya & nomor yang baru terbit):
   nomor yang lebih lebar dari tempatnya diperkecil hurufnya seperlunya --
   bukan dibungkus ke baris kedua -- sampai DN_NOMOR_MIN_PX; baru bila
   masih tak muat ia boleh pindah baris di <wbr> (.dn-nomor-bungkus).
   Ukuran CSS dipulihkan dulu tiap kali, jadi nomor pendek / tiket yang
   melebar kembali penuh. Tersembunyi (lebar 0) dilewati -- tiketnya
   diamati (dnAmatiTiket) dan diukur lagi begitu tampil / berubah lebar.
   <wbr> dipasang HANYA untuk pindah baris itu: Chrome tetap mematahkan
   baris di <wbr> walau white-space: nowrap. */
const DN_NOMOR_MIN_PX = 11;
function dnNomorWbr(el, pasang) {
  if (!!el.querySelector("wbr") === pasang) return;
  const teks = el.textContent;
  el.replaceChildren(...(pasang ? teks.split(/(?<=[/-])/).flatMap((bagian, i) => (i ? [document.createElement("wbr"), bagian] : [bagian])) : [teks]));
}
function dnPasSatuBaris(el) {
  if (!el || !el.isConnected) return;
  dnNomorWbr(el, false);
  el.style.fontSize = "";
  el.classList.remove("dn-nomor-bungkus");
  const lebar = el.clientWidth;
  if (!lebar || el.scrollWidth <= lebar) return;
  const asal = parseFloat(getComputedStyle(el).fontSize) || 16;
  let ukuran = Math.max(DN_NOMOR_MIN_PX, Math.floor(asal * (lebar / el.scrollWidth) * 10) / 10);
  el.style.fontSize = `${ukuran}px`;
  // pembulatan lebar huruf: turun setengah piksel sampai muat
  for (let i = 0; i < 8 && el.scrollWidth > el.clientWidth && ukuran > DN_NOMOR_MIN_PX; i++) {
    ukuran = Math.max(DN_NOMOR_MIN_PX, ukuran - 0.5);
    el.style.fontSize = `${ukuran}px`;
  }
  if (el.scrollWidth > el.clientWidth) {
    el.classList.add("dn-nomor-bungkus");
    dnNomorWbr(el, true);
  }
}
const dnPasNomorTiket = () => ["dnRelNomor", "docNumResultNumber"].forEach((id) => dnPasSatuBaris(document.getElementById(id)));
// Lebar tiket berubah (halaman tampil, layar diputar, tata letak tablet / ponsel): ukur lagi
(function dnAmatiTiket() {
  const tiket = document.querySelector(".dn-tiket");
  if (!tiket || typeof ResizeObserver !== "function") return;
  let lebarLalu = -1;
  new ResizeObserver((catatan) => {
    const lebar = Math.round(catatan[0].contentRect.width);
    if (lebar === lebarLalu) return;
    lebarLalu = lebar;
    dnPasNomorTiket();
  }).observe(tiket);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(dnPasNomorTiket);
})();

// `keepIdentity` mempertahankan nama pemohon & departemen
/* Mengisi pemilih "Jadwal Terkait" dari data yang sudah dimuat.

   HANYA jadwal buku EXPORT (Export / Local Sale menurut jenis formnya).
   Surat jalan di sini memang bentuk untuk kiriman keluar — menawarkan
   jadwal Import cuma membuka peluang salah pilih, karena hasil cetaknya
   nanti ditolak oleh pemeriksa tombol cetak. */
/* Pasangan pemilih: kotak yang DITULIS pengguna, dan kotak tersembunyi
   yang menyimpan id jadwalnya. */
const DN_PEMILIH_JADWAL = [
  // Surat jalan: jadwal Export, atau jadwal Local Sale (do-lines.js)
  { cari: "#dnShipmentSearch", id: "#dnShipmentPick", get mode() { return doEkspor() ? "export" : "lokal"; } },
  // CIPL: jadwal Export, atau jadwal Local Sale (invoice-jual.js)
  { cari: "#dnInvoiceShipmentSearch", id: "#dnInvoiceShipmentPick", get mode() { return invJualForm() === "Lokal" ? "lokal" : "export"; } },
  // Surat bea cukai (surat-bc.js): jadwal IMPOR berlabel AWB / B/L
  { cari: "#dnSuratShipmentSearch", id: "#dnSuratShipmentPick", mode: "import" },
  // Permohonan Temporary Export (surat-bc.js): jadwal EXPORT berlabel AWB / B/L
  { cari: "#dnSuratEksporSearch", id: "#dnSuratEksporPick", mode: "export-awb" },
];

/* id jadwal -> label di kotaknya. Dibangun ulang tiap kali daftar jadwal
   berubah. Daftar sarannya (5 jadwal terbaru saat kotak difokus /
   diketik) digambar saran-jadwal.js dari data jadwalnya. */
let dnLabelPerId = new Map();
let dnLabelPerIdImpor = new Map(); // jadwal IMPOR (form Surat)
let dnLabelPerIdEksporAwb = new Map(); // jadwal EXPORT berlabel AWB / B/L (Permohonan Temporary Export)
const dnLabelUntuk = (mode) => (mode === "import" ? dnLabelPerIdImpor : mode === "export-awb" ? dnLabelPerIdEksporAwb : dnLabelPerId);

/* Label yang ditulis di daftar saran. Harus UNIK: dua jadwal dengan
   nomor invoice & buyer yang sama tidak bisa dibedakan, dan pengguna
   memilih satu tapi mendapat yang lain — tanpa ada tanda apa pun. Yang
   bentrok dibedakan dengan tanggalnya, lalu -- satu AWB untuk
   dua supplier tiba di hari yang sama -- nama pihak & No. Invoice-nya.
   SEMUANYA dibedakan, bukan hanya yang kedua: nomor polosnya tidak boleh
   diam-diam berarti jadwal yang pertama. */
function dnLabelJadwal(s) {
  return [dispVal(s.invoice), dispVal(s.party)]
    .filter((v) => v && v !== "—")
    .join(" · ");
}

/* Jadwal di form SURAT (impor -- surat bea cukai; export -- Permohonan
   Temporary Export) dikenali dari AWB / B/L-nya saja -- House, kalau
   kosong Master -- nomor yang tertulis di suratnya, bukan No. Invoice
   (permintaan pengguna, Des 2026). */
function dnAwbJadwal(s) {
  return teksIsi(s && s.houseBL) || teksIsi(s && s.masterBL);
}
const dnLabelJadwalImpor = (s) => dnAwbJadwal(s);

function dnSusunLabelJadwal(daftar, kolomTgl, labelTgl, labelFn) {
  const dipakai = new Set();
  const perId = new Map();
  const buatLabel = labelFn || dnLabelJadwal;
  const semua = (daftar || []).map((s) => ({ s, label: buatLabel(s) || (labelFn ? tt("(tanpa AWB / B/L)", "(no AWB / B/L)") : tt("(tanpa nomor)", "(no number)")) }));
  const pembeda = [(s) => `${labelTgl} ${s[kolomTgl] ? fmtDate(s[kolomTgl]) : String(s.id).slice(0, 6)}`, (s) => teksIsi(s.party), (s) => teksIsi(s.invoice)];
  for (const beda of pembeda) {
    const jumlah = new Map();
    semua.forEach((x) => jumlah.set(x.label, (jumlah.get(x.label) || 0) + 1));
    if (jumlah.size === semua.length) break;
    semua.filter((x) => jumlah.get(x.label) > 1).forEach((x) => {
      const teks = beda(x.s);
      if (teks && !x.label.includes(teks)) x.label += ` · ${teks}`;
    });
  }
  semua.forEach(({ s, label }) => {
    /* Masih bentrok juga — dibubuhi id supaya tetap bisa dipilih.
       Jelek dibaca, tapi jauh lebih baik daripada dua baris identik
       yang salah satunya tidak pernah bisa terpilih. */
    while (dipakai.has(label)) label += "·";
    dipakai.add(label);
    perId.set(String(s.id), label);
  });
  return perId;
}

function isiPilihanJadwal() {
  dnLabelPerId = dnSusunLabelJadwal(data.export, "etd", "ETD");
  dnLabelPerIdImpor = dnSusunLabelJadwal(data.import, "eta", "ETA", dnLabelJadwalImpor);
  dnLabelPerIdEksporAwb = dnSusunLabelJadwal(data.export, "etd", "ETD", dnLabelJadwalImpor);

  // Kotak yang sudah terisi disegarkan labelnya (nomor invoice bisa berubah).
  DN_PEMILIH_JADWAL.forEach((pas) => dnSegarkanLabelPemilih(pas));
  // Daftar saran yang sedang terbuka ikut jadwal terbaru (saran-jadwal.js)
  if (typeof saranJadwalDataBerubah === "function") saranJadwalDataBerubah();
}

/* Menulis ulang label yang terlihat dari id yang tersimpan. Kotak yang
   sedang diketik tidak disentuh -- daftar jadwal bisa digambar ulang di
   tengah mengetik (pembaruan realtime dari pengguna lain). Kotak tanpa id
   juga tidak: isinya ketikan pengguna yang belum cocok (sudah bertanda
   merah) -- dulu dikosongkan diam-diam begitu jadwal pengguna lain masuk,
   ketikannya hilang. Mengosongkan form tetap lewat resetDocNumForm. */
function dnSegarkanLabelPemilih(pas) {
  const elId = $(pas.id);
  const elCari = $(pas.cari);
  if (!elId || !elCari || document.activeElement === elCari) return;
  if (!elId.value) return;
  // Jadwalnya terhapus: labelnya tidak ada lagi — biarkan apa adanya
  const label = dnLabelUntuk(pas.mode).get(String(elId.value));
  if (label) elCari.value = label;
}

/* Menerjemahkan isi kotak jadi id jadwal, lalu memberi tahu pendengar yang
   sudah ada lewat event `change` pada kotak tersembunyi.

   SELAGI DIKETIK (kotak berfokus, kejadian input) jadwal TIDAK ditautkan,
   walau nomornya sudah lengkap: daftar saran di bawah kotaknya
   (saran-jadwal.js) menampilkan jadwal bernomor itu untuk dipilih. Dulu
   nomor yang lengkap langsung menautkan & mengisi seluruh form, dan
   daftarnya kembali ke 5 jadwal terbaru -- jadwal yang dicari tidak pernah
   terlihat. Tautan lama lepas begitu isinya bukan labelnya lagi.

   SELESAI DIKETIK: sarannya dipilih, atau kotaknya ditinggalkan (change)
   dengan nomor milik tepat SATU jadwal (saranJadwalId) -- tertaut, dan
   kotaknya memuat label jadwal itu. Isian yang dipasang tanpa diketik
   (draf, dari nomor aju) dibaca seperti ini juga. */
function dnPasangPemilihJadwal() {
  DN_PEMILIH_JADWAL.forEach((pas) => {
    const elCari = $(pas.cari);
    const elId = $(pas.id);
    if (!elCari || !elId || elCari.dataset.dnTerpasang) return;
    elCari.dataset.dnTerpasang = "1";

    const terapkan = (e) => {
      const teks = String(elCari.value || "").trim();
      const label = dnLabelUntuk(pas.mode);
      const sedangDiketik = e.type === "input" && document.activeElement === elCari && !saranJadwalSesi.memilih;
      const idBaru = !teks ? "" : elId.value && label.get(String(elId.value)) === teks ? elId.value : sedangDiketik ? "" : saranJadwalId(pas.mode, teks);
      if (idBaru && !sedangDiketik) elCari.value = label.get(String(idBaru)) || elCari.value;
      /* Kotak yang diisi tapi tidak cocok ditandai merah, bukan
         diam-diam dianggap "tidak ditautkan" — salah ketik satu huruf
         akan mencetak surat jalan tanpa daftar barang. Selagi diketik
         belum merah: daftar sarannya sedang menuntun. */
      elCari.classList.toggle("is-invalid", !!teks && !idBaru && !sedangDiketik);
      if (String(elId.value) === String(idBaru)) return;
      elId.value = idBaru;
      elId.dispatchEvent(new Event("change", { bubbles: true }));
    };
    elCari.addEventListener("input", terapkan);
    elCari.addEventListener("change", terapkan);
  });
}
document.addEventListener("DOMContentLoaded", dnPasangPemilihJadwal);
dnPasangPemilihJadwal();

/* Isian CIPL yang bisa DITURUNKAN dari jadwal.

   Yang diisi otomatis DICATAT nilainya. Saat jadwal ditukar, kotak
   yang isinya masih sama persis dengan yang diisikan mesin dianggap
   belum disentuh dan ikut diperbarui; yang sudah diubah pengguna
   dibiarkan.

   Tanpa catatan itu, dua perilaku sama-sama salah: menimpa semuanya
   menghapus koreksi yang sengaja dibuat, sementara mengisi "hanya yang
   kosong" membuat data jadwal LAMA menempel setelah jadwalnya ditukar
   — nilai invoice, pelabuhan, dan carrier tetap milik jadwal
   sebelumnya tanpa ada yang menyadari. */
let dnIsianOtomatis = {};
function dnIsiOtomatis(panel, nama, nilai) {
  const el = panel.querySelector(`[data-dn="${nama}"]`);
  if (!el) return;
  const sekarang = String(el.value || "").trim();
  // Kosong, atau masih persis seperti yang dulu diisikan mesin.
  if (sekarang && sekarang !== String(dnIsianOtomatis[nama] || "")) return;
  el.value = nilai || "";
  dnIsianOtomatis[nama] = el.value;
}
/* Jenis form (Export / Lokal) diganti: jadwal tertaut yang jenisnya lain
   dilepas, dan isian `kunci` yang masih persis isian dari jadwal itu
   dikosongkan. idPilih = kotak tersembunyinya di DN_PEMILIH_JADWAL. */
function dnLepasJadwalLain(idPilih, kunci) {
  const pas = DN_PEMILIH_JADWAL.find((p) => p.id === idPilih);
  const pilih = $(pas.id);
  const cari = $(pas.cari);
  cari.classList.remove("is-invalid");
  const s = pilih.value && (data.export || []).find((x) => String(x.id) === pilih.value);
  if (!pilih.value || (s && jadwalLokal(s) === (pas.mode === "lokal"))) return;
  pilih.value = "";
  cari.value = "";
  const panel = pilih.closest("[data-docnum-panel]");
  kunci.forEach((k) => {
    const el = panel.querySelector(`[data-dn="${k}"]`);
    if (!el || !el.value.trim() || el.value.trim() !== String(dnIsianOtomatis[k] || "").trim()) return;
    el.value = "";
    delete dnIsianOtomatis[k];
  });
}
/* Alamat consignee diisikan dari nama buyer-nya.

   Hanya kalau kotaknya masih KOSONG. Alamat yang sudah diketik boleh
   jadi versi yang sengaja dibetulkan untuk kiriman ini — menimpanya
   menghapus koreksi tanpa ada yang tahu. */
function isiAlamatConsignee() {
  const panel = docNumPanelEl("invoice");
  if (!panel || typeof ciplAlamatBuyer !== "function") return;
  const nama = panel.querySelector('[data-dn="customer"]');
  const alamat = panel.querySelector('[data-dn="consigneeAddress"]');
  if (!nama || !alamat) return;
  const sekarang = String(alamat.value || "").trim();
  const dulu = String(dnIsianOtomatis.consigneeAddress || "");
  if (sekarang && sekarang !== dulu) return;
  const isi = ciplAlamatBuyer(nama.value);
  if (isi) {
    alamat.value = isi;
    dnIsianOtomatis.consigneeAddress = isi;
  }
}

/* Dipasang sekali di sini, bukan di dalam isiPilihanJadwal() — daftar
   opsinya digambar ulang tiap kali data berubah, dan memasang
   pendengar di sana berarti menumpuk pendengar yang sama. */
const elPickInvoice = $("#dnInvoiceShipmentPick");
if (elPickInvoice) {
  elPickInvoice.addEventListener("change", isiOtomatisDariJadwal);
}

/* `change`, bukan `input`: alamat baru diisi setelah nama buyer selesai
   diketik. Pada `input`, "D" sudah cukup untuk mencocokkan sesuatu. */
const elCustomerInv = document.querySelector(
  '[data-docnum-panel="invoice"] [data-dn="customer"]',
);
if (elCustomerInv) {
  elCustomerInv.addEventListener("change", isiAlamatConsignee);
}

/* Port of Loading & Final Destination memakai ALIAS dokumen ("BUSAN,
   KOREA"), bukan kode pelabuhan: kode yang diketik -- atau yang tersimpan
   di pengajuan lama, saat dibuka untuk diubah -- diganti aliasnya. */
const DN_ISIAN_PELABUHAN = '[data-docnum-panel="invoice"] :is([data-dn="portLoading"], [data-dn="finalDestination"])';
function dnPelabuhanJadiAlias(el) {
  const alias = portKodeKeAlias(el.value);
  if (alias !== el.value.trim()) el.value = alias;
}
document.addEventListener("change", (e) => {
  const el = e.target.closest && e.target.closest(DN_ISIAN_PELABUHAN);
  if (el) dnPelabuhanJadiAlias(el);
});

function isiOtomatisDariJadwal() {
  const sel = $("#dnInvoiceShipmentPick");
  if (!sel) return;
  const s = (data.export || []).find((x) => x.id === sel.value);
  if (!s) return;

  const panel = docNumPanelEl("invoice");
  if (!panel) return;
  const lokal = jadwalLokal(s);
  const set = (nama, nilai) => dnIsiOtomatis(panel, nama, nilai);

  // Customer = dropdown: nama buyer jadwal dijadikan pilihan dulu (invoice-pihak.js)
  set("customer", typeof invCustomerPastikan === "function" ? invCustomerPastikan(s.party) : s.party);
  isiAlamatConsignee();
  // Pihak (Penjual, Pemilik, Pembeli, Penerima) dari Data PEB jadwalnya, bila ada
  if (typeof invIsiDariJadwal === "function") invIsiDariJadwal(s, set);

  /* Nilai invoice diambil dari total nilai barang di jadwalnya.

     `set()` tidak dipakai di sini: kotak Nilai kerap berisi "0" — bukan
     kosong — sehingga penjaga "isi hanya kalau kosong" menganggapnya
     sudah terisi dan angkanya tidak pernah masuk. Nol diperlakukan
     sama dengan kosong. */
  const elNilai = panel.querySelector('[data-dn="amount"]');
  if (elNilai && typeof computeCustoms === "function") {
    const total = computeCustoms(s).totalUSD;
    const sekarang = String(elNilai.value || "").trim();
    const dulu = String(dnIsianOtomatis.amount || "");
    // Nol diperlakukan sama dengan kosong: kotak ini kerap berisi "0".
    const belumDisentuh =
      !sekarang || !parseLooseNumber(sekarang) || sekarang === dulu;
    if (belumDisentuh) {
      elNilai.value = total ? formatNumberValue(Math.round(total * 100) / 100) : "";
      dnIsianOtomatis.amount = elNilai.value;
      if (lokal) dnSetelIsian(panel.querySelector('[data-dn="currency"]'), mataJadwal(s)); // nilainya dalam mata uang jadwal
    }
  }
  const kota = lokal ? invKotaLokal : portKotaNegara; // "BUSAN, KOREA", bukan KRPUS
  set("portLoading", kota(s.origin));
  set("finalDestination", kota(s.destination));
  set("carrier", lokal ? nopolJadwal(s) : carrierVesselFlight(s)); // udara: No Flight saja
  set("termsDelivery", s.incoterm);
  /* Sailing on or About SENGAJA tidak diisi dari ETD. Tanggal berlayar
     di invoice adalah keterangan pengangkut, bukan rencana kita — dan
     invoice kerap terbit sebelum kapalnya pasti. Local Sale: Delivery
     Date = tanggal berangkat dari pabrik. */
  if (lokal) set("sailingDate", effectiveEtd(s));
  invIsiSyarat(panel, s.party, true);
}

/* ISIAN YANG MUNCUL MENGIKUTI PILIHAN.

   data-dn-when="Billing"  -> tampil hanya saat Jenis Pengeluaran Billing
   data-dn-when="!Billing" -> tampil untuk pilihan SELAIN itu
   data-dn-when="A|B"      -> tampil bila pilihannya A atau B ("!A|B":
                              selain keduanya) -- Billing & Billing SPTNP
                              berbagi isian Nomor Billing & pungutan

   Yang disembunyikan juga di-disable, bukan cuma ditutup: isian
   tersembunyi yang tetap aktif akan ikut terkirim saat nomor
   diterbitkan, dan surat cetaknya bisa memuat nomor billing DAN nomor
   invoice sekaligus padahal cuma satu yang dimaksud. */
function syncDocNumConditional(panel) {
  if (!panel) return;
  // Satu pengemudi per form: Jenis Pengeluaran, Jenis DO, Jenis Surat, Jenis Penjualan (Invoice)
  const pilih = panel.querySelector('[data-dn="expenseType"], [data-dn="doKind"], [data-dn="letterType"], [data-dn="jenisJual"]');
  if (!pilih) return;
  const nilai = pilih.value;

  /* Billing (juga Billing SPTNP) selalu disetor ke kas negara -- diisikan otomatis supaya
     tidak diketik ulang tiap kali. Hanya diisi kalau kotaknya KOSONG
     atau masih berisi isian otomatis sebelumnya: begitu pengguna
     mengetik sendiri, ketikannya tidak diganggu. */
  const kotakPayee = panel.querySelector('[data-dn="payee"]');
  if (kotakPayee) {
    if (danaJenisBilling(nilai)) {
      if (!kotakPayee.value.trim() || kotakPayee.dataset.autoFill === "1") {
        // Dropdown vendor: pilihannya dipastikan ada dulu (fund-vendor.js)
        kotakPayee.value = typeof fundVendorPastikan === "function" ? fundVendorPastikan("KAS NEGARA", kotakPayee) : "KAS NEGARA";
        kotakPayee.dataset.autoFill = "1";
      }
    } else if (kotakPayee.dataset.autoFill === "1") {
      kotakPayee.value = "";
      delete kotakPayee.dataset.autoFill;
    }
  }

  panel.querySelectorAll("[data-dn-when]").forEach((el) => {
    const syarat = el.dataset.dnWhen;
    const negasi = syarat.startsWith("!");
    // "A|B" = cocok bila nilainya salah satu dari A atau B
    const target = (negasi ? syarat.slice(1) : syarat).split("|");
    const cocok = negasi ? target.indexOf(nilai) < 0 : target.indexOf(nilai) >= 0;
    el.classList.toggle("d-none", !cocok);
    el.querySelectorAll("[data-dn]").forEach((f) => {
      f.disabled = !cocok;
    });
  });
  /* Sesudah "Dibayarkan Kepada" diisikan di atas (KAS NEGARA untuk
     Billing): keterangan Doc No & isian CFO bergantung pada nama
     vendornya (fund-docno.js), Rincian bawaan pada jenis & vendornya
     (fund-rincian.js). */
  fundSelaraskanDocNo(panel);
  dnSelaraskanRekening(panel);
  /* Surat: bagian Pernyataan Nilai Asuransi bersyarat dua -- jenisnya,
     atau Surat Kuasa yang menyertakannya (surat-bc.js) */
  if (typeof suratSelaraskanAsuransi === "function") suratSelaraskanAsuransi(panel);
  // Surat Jalan Export: jadwal terkait, atau No. Invoice & barang manual (do-lines.js)
  if (typeof doSelaraskan === "function" && panel.matches && panel.matches('[data-docnum-panel="do"]')) doSelaraskan(panel);
  if (panel.matches && panel.matches('[data-docnum-panel="invoice"]')) {
    // Sebutan menurut Jenis Penjualan (invoice-jual.js); Other references hanya untuk Commercial Invoice (cipl-atur.js)
    invSelaraskanJual(panel);
    ciplAturSelaraskan(panel);
  }
  // Doc No bawaan yang masih utuh ikut bulan berjalan; keterangannya ikut isi kotak
  if (typeof fundIsiDocNoBawaan === "function") fundIsiDocNoBawaan(panel, false);
  if (typeof fundSelaraskanRincian === "function") fundSelaraskanRincian(panel);
  /* Keterangan nomor invoice bawaan vendor ikut isi kotaknya (form baru
     dikosongkan, draf dipulihkan). Hanya keterangannya: kotaknya sendiri
     tidak diisi dari sini -- pengajuan tersimpan yang dibuka untuk diubah
     tidak boleh mendadak mendapat nomor bawaan (fund-vendor-aturan.js). */
  fundNoInvoiceKeterangan(panel);
  // Isian nomor tagihan yang tampil bisa berganti (Billing / invoice), dan form bisa baru dikosongkan / dibuka
  if (panel.matches && panel.matches('[data-docnum-panel="fund"]')) {
    fundSelaraskanUkuran();
    dnPeriksaTagihanGandaLangsung(panel);
    // Total PDRI Billing: kotak pungutannya bisa baru diisi tanpa peristiwa input (draf, buka untuk diubah, kosongkan)
    if (typeof gambarTotalPdri === "function") gambarTotalPdri();
  }
}

function dnPunyaPilihan(sel, nilai) {
  return [...sel.options].some((o) => o.value === String(nilai));
}

function resetDocNumForm(typeKey, opts) {
  const panel = docNumPanelEl(typeKey);
  if (!panel) return;
  const keep = opts && opts.keepIdentity;
  // Pilihan sisipan dari nomor lama yang tadi dibuka (lihat isi()).
  panel.querySelectorAll("option[data-dn-lawas]").forEach((o) => o.remove());
  panel.querySelectorAll("[data-dn]").forEach((el) => {
    if (keep && (el.dataset.dn === "requester" || el.dataset.dn === "department"))
      return;
    if (keep && el.dataset.dn === "docDate") return;
    if (el.hasAttribute("data-dn-subtype") || el.dataset.dn === "jenisJual") return;
    if (el.dataset.dn === "docDate") {
      el.value = todayISO(); // sama dengan saat panelnya dibuka (showDocNumTab)
      el.classList.remove("is-invalid");
      return;
    }
    /* DIKEMBALIKAN KE NILAI BAWAAN, bukan dikosongkan.

       Beberapa isian memang punya bawaan di HTML (Lampiran "1 Set",
       jabatan Accounting/CFO/President Director, nama penanda tangan).
       Mengosongkannya membuat bawaan itu hilang setelah satu kali
       menerbitkan nomor, dan pengguna harus mengetiknya ulang tiap
       kali.

       defaultValue = atribut value di HTML; untuk <select>, pilihan
       yang bertanda selected. */
    if (el.tagName === "SELECT") {
      const bawaan = [...el.options].find((o) => o.defaultSelected);
      el.value = bawaan ? bawaan.value : "";
    } else if (el.type === "checkbox") {
      // Sakelar: kembali ke atribut checked di HTML
      el.checked = el.defaultChecked;
    } else if (el.type === "hidden") {
      /* Kotak tersembunyi (id jadwal tertaut, moda kiriman): nilainya
         ADALAH atribut value-nya, jadi defaultValue ikut berubah setiap
         kali diisi -- "dikembalikan ke bawaan" membiarkan id jadwal form
         sebelumnya tertaut diam-diam ke pengajuan berikutnya. Dikosongkan. */
      el.value = "";
    } else {
      el.value = el.defaultValue || "";
    }
    el.classList.remove("is-invalid");
    // Nomor invoice bawaan vendor & isian dari BL/AWB milik form yang LAMA -- bukan form kosong ini
    if (el.dataset.dn === "invoiceNo") delete el.dataset.autoFill;
    delete el.dataset.autoAwb;
  });
  /* Kotak ketik pemilih jadwal tidak ber-data-dn (yang ber-data-dn
     kotak tersembunyinya), jadi ia tidak ikut terhapus di atas. */
  DN_PEMILIH_JADWAL.forEach((pas) => {
    const elCari = $(pas.cari);
    if (!elCari) return;
    elCari.value = "";
    elCari.classList.remove("is-invalid");
  });
  if (typeof setPoNoExtra === "function") setPoNoExtra([], []);
  if (typeof setKendaraanExtra === "function" && typeKey === "do") setKendaraanExtra([]);
  if (typeof setDoLines === "function" && typeKey === "do") {
    setDoLines([]);
    if (typeof doTerapkanSeri === "function") doTerapkanSeri(true);
  }
  if (typeof setFundLines === "function" && typeKey === "fund") {
    if (typeof setFundDokumen === "function") setFundDokumen([]);
    setFundLines([]);
    if (typeof setFundTotalManual === "function") setFundTotalManual({});
  }
  if (typeof suratReset === "function" && typeKey === "letter") suratReset(panel);
  if (typeKey === "invoice") invBawaanJual(panel); // Local Sale: IDR, muat di Cirebon (invoice-jual.js)
  // Invoice baru: Pengaturan Cetak CIPL bertanda bawaan, bila ada (cipl-atur.js)
  if (typeof ciplAturTerapkanBawaan === "function" && typeKey === "invoice") ciplAturTerapkanBawaan(panel);
  // Pengajuan dana baru: Doc No bawaan bulan berjalan, mis. Distribution-<YYMM>-0000 (fund-docno.js)
  if (typeKey === "fund" && typeof fundIsiDocNoBawaan === "function") fundIsiDocNoBawaan(panel, true);
  // PO: daftar barang kosong, tanpa PR tertaut, seri nomor role-nya, Doc No DST-<YYMM>-0000 (po-form.js)
  if (typeKey === "po" && typeof poReset === "function") poReset();
  // PR: daftar barang kosong, Tenggat dihitung lagi (po-form.js)
  if (typeKey === "pr" && typeof prReset === "function") prReset();
  syncDocNumConditional(panel);
  // Pihak invoice: Pemilik & Pembeli mengikuti sumbernya lagi (invoice-pihak.js)
  if (typeKey === "invoice" && typeof invPihakSegarkan === "function") invPihakSegarkan();
  // Tombol "Simpan penanda tangan": isian kembali = bawaan (ttd-bawaan.js)
  if (typeof ttdBawaanSegarkan === "function" && typeof TTD_BAWAAN_ISIAN !== "undefined" && TTD_BAWAAN_ISIAN[typeKey]) ttdBawaanSegarkan(typeKey);
}

/* Pilihan jenis pengeluaran menentukan isian mana yang tampil. */
document.addEventListener("change", (e) => {
  const pilih = e.target.closest('[data-dn="expenseType"], [data-dn="doKind"], [data-dn="letterType"]');
  if (!pilih) return;
  if (pilih.dataset.dn === "doKind") doGantiJenis();
  syncDocNumConditional(pilih.closest("[data-docnum-panel]") || document);
});
document.addEventListener("click", (e) => {
  const tab = e.target.closest("[data-dn-subtab]");
  if (!tab) return;
  docNumHistorySub = tab.dataset.dnSubtab;
  docNumPage = 1;

  /* SUB-TAB MEMINDAHKAN FORM-nya juga -- untuk jenis yang sub-jenisnya
     memang deret nomor tersendiri (Surat Jalan Export/Lokal, Invoice
     Commercial/Non-Commercial).

     Tanpa ini ada DUA penunjuk deret yang bisa berselisih: tab riwayat
     menunjuk Lokal sementara form (dan panel "Atur Nomor Urut") masih
     menunjuk Export. Yang mana yang sedang disetel jadi soal tebakan,
     dan nomor yang diketik mendarat di deret yang salah.

     Sub-tab Pengajuan Dana TIDAK termasuk: ia menyaring isi payload
     (Jenis Pengeluaran), bukan memilih deret -- seluruh pengajuan dana
     memakai satu urutan. */
  const subs = DOCNUM_SUBTYPES[docNumActiveTab];
  if (!docNumHistorySub) docNumHistorySub = null; // tab "All"
  const panel = docNumPanelEl(docNumActiveTab);
  let sub = docNumHistorySub;
  let deretPindah = false;
  // Invoice: form ikut ke tab Export / Local Sale-nya, lalu Jenis Invoice-nya
  if (docNumActiveTab === "invoice") {
    const inv = dnTabInvoice();
    sub = inv.jenis;
    deretPindah = invBukaJual(inv.jual);
  }
  if (docNumActiveTab === "do" && sub) {
    // Surat Jalan: Jenis DO ikut tab Export / Lokal, Seri Nomor ikut tab deretnya ("All" membiarkannya)
    const sj = dnTabSj();
    sub = sj.jenis;
    deretPindah = !!sj.seri && typeof doPilihSeri === "function" && doPilihSeri(sj.seri);
  }
  if (subs && subs[sub] && !subs[sub].peran) {
    const elSub = panel && panel.querySelector("[data-dn-subtype]");
    // Seri nomor PO yang terkunci ke role (Purchasing / Engineering, po-form.js) tidak ikut dipindah tab riwayat
    if (elSub && !elSub.hasAttribute("data-seri-terkunci") && elSub.value !== sub) {
      elSub.value = sub;
      if (docNumActiveTab === "do") doGantiJenis();
      syncDocNumConditional(panel);
      deretPindah = true;
    }
  }
  if (deretPindah) refreshDocNumPreview(docNumActiveTab);
  renderDocNumHistory();
});
document.addEventListener("input", (e) => {
  // Begitu dipilih sendiri, isinya milik pengguna -- jangan ditimpa lagi.
  const el = e.target.closest('[data-dn="payee"]');
  if (!el || (typeof FUND_VENDOR_BARU !== "undefined" && el.value === FUND_VENDOR_BARU)) return;
  delete el.dataset.autoFill;
  // Nama vendor berubah -> keterangan Doc No (dicetak / hanya tersimpan) & isian CFO ikut menyesuaikan
  const panelVendor = el.closest("[data-docnum-panel]");
  fundSelaraskanDocNo(panelVendor);
  // Vendor berekening (JNE): label No. Rekening & isian Nama Bank
  dnSelaraskanRekening(panelVendor);
  /* ... dan tanda "sudah diajukan" dihitung ulang: No. Invoice JNE tidak
     diperiksa (dnTagihanBolehSama), jadi berganti ke atau dari JNE
     melepas atau memasang tandanya -- tanpa harus mengetik ulang nomornya. */
  if (panelVendor && panelVendor.matches('[data-docnum-panel="fund"]')) dnPeriksaTagihanGandaLangsung(panelVendor, true);
});

/* ---------- riwayat nomor terbit ---------- */

/* No. Invoice Surat Jalan (riwayat DO, 19 Des 2026): invoice jadwal yang
   ditautkan -- semuanya bila satu jadwal memakai beberapa invoice
   (dokInvoiceJadwal) -- sama dengan REF di cetakan Surat Jalan-nya; jadwal
   tidak ditemukan / tanpa jadwal: Referensi isian lama. */
/* Teks ringkas riwayat (kolom utama): nomor bertanda hubung ("Inv
   DD-DI26121101", "PIB-000123") tidak dipatahkan di tanda hubungnya --
   tiap potongan yang memuat angka & tanda hubung dibungkus .dn-utuh
   (nowrap). Teksnya (textContent) tetap sama. */
function dnTeksUtuh(teks) {
  return String(teks)
    .split(/(\s+)/)
    .map((potong) => (/-/.test(potong) && /\d/.test(potong) ? `<span class="dn-utuh">${escapeHtml(potong)}</span>` : escapeHtml(potong)))
    .join("");
}

function dnInvoiceDoDaftar(p) {
  const id = p && p.shipmentId;
  const s = id ? ((typeof data !== "undefined" && data.export) || []).find((x) => x.id === id) || ((typeof data !== "undefined" && data.import) || []).find((x) => x.id === id) : null;
  if (s) {
    const daftar = (typeof dokInvoiceJadwal === "function" ? dokInvoiceJadwal(s) : []).map((d) => String((d && d.nomor) || "").trim()).filter(Boolean);
    if (daftar.length) return daftar;
    if (s.invoice) return [String(s.invoice)];
  }
  // Diketik sendiri (Lokal, Export manual): satu nomor per baris
  if (p && p.reference) return pecahNomorInvoice(p.reference);
  // Lokal sebelum 23 Des 2026: No. Invoice tiap barangnya
  return [...new Set(((p && p.items) || []).map((it) => String((it && it.inv) || "").trim()).filter(Boolean))];
}
function dnInvoiceDo(p) {
  return dnInvoiceDoDaftar(p).join(" / ");
}
/* Jatuh tempo: tagihan yang BELUM lunas dan sudah lewat jatuh temponya
   ditandai -- ikon + keterangan, bukan warna saja. */
function dnSelJatuhTempo(r, p) {
  if (!p.invoiceDueDate) return "\u2014";
  const tgl = escapeHtml(fmtDate(p.invoiceDueDate));
  if (!dnLewatTempo(p.invoiceDueDate, dnSudahBayar(r))) return tgl;
  const hari = -daysFromToday(p.invoiceDueDate);
  const ket = tt(`Lewat jatuh tempo ${hari} hari`, `${hari} day(s) overdue`);
  return `<span class="dn-jatuh-lewat" title="${escapeAttr(ket)}"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i>${tgl}<span class="visually-hidden"> — ${escapeHtml(ket)}</span></span>`;
}

/* KOLOM RIWAYAT, SEMUA JENIS DOKUMEN. Satu baris = DUA TINGKAT (css/docnum.css):
   isian utama semua kolom di garis tengah baris, segaris dengan No;
   keterangannya kecil tepat di bawahnya -- jadi seluruh isian terlihat tanpa
   menggeser tabel, sampai di jendela yang dibelah dua.
     bawah : tingkat kedua dari kolom SEBELUMNYA di daftar ini
     mulai : lebar riwayat terkecil yang masih memuat kolomnya (860 / 960 / 1160
             px); di bawah 760px barisnya jadi kartu
   kelas dipakai kepala & sel. */
const DN_KOSONG = "\u2014";
const dnIsi = (v) => escapeHtml(v || DN_KOSONG);
// Nomor rujukan (invoice vendor, BL/AWB) yang tidak muat sebaris: patahnya sesudah garis miring, bukan di tengah angkanya
const dnIsiNomor = (v) => dnIsi(v).replace(/\//g, "/<wbr>");
const dnTgl = (v) => (v ? escapeHtml(fmtDate(v)) : DN_KOSONG);
const dnDept = (teks) => (teks ? ` <span class="dn-dept">${escapeHtml(teks)}</span>` : "");
// Siapa / apa dokumennya, menurut isian yang ada
const dnPihak = (p) => p.customer || p.receiver || p.payee || p.recipient || p.subject || p.notes || DN_KOSONG;
const DN_KOL_NO = { kelas: "dn-col-no", mulai: 860, judul: () => "No", isi: (r, p, urut) => String(urut) };
const dnKolNomor = (judul) => ({ kelas: "dn-col-nomor dn-num", judul, isi: (r) => escapeHtml(r.doc_number) });
const dnKolTanggal = (judul) => ({ kelas: "dn-col-tgl", bawah: true, judul, isi: (r) => dnTgl(r.doc_date) });
const dnKolPembuat = (judul, mulai, dept) => ({
  kelas: "dn-col-pemohon", mulai, judul,
  isi: (r, p) => `<span class="dn-nama">${dnIsi(r.requester)}</span><span class="dn-depts">${dnDept(r.department)}${dept ? dnDept(dept(r, p)) : ""}</span>`,
});
const dnKolKet = (judul, bawah, isi, judulPenuh) => ({
  kelas: "dn-col-ket", bawah, judul, isi: (r, p) => `<div class="dn-ket-isi">${isi(p)}</div>`, atribut: (r, p) => ` title="${escapeAttr(judulPenuh(p) || "")}"`,
});

/* Barang PO / PR: nama produknya + jumlah barang */
function dnBarangPo(p) {
  const daftar = p.prItems && p.prItems.length ? p.prItems.map((b) => b.nama) : (p.poItems || []).map((b) => b.produk);
  const utama = p.prProduk || daftar.find(Boolean) || "";
  if (!utama) return DN_KOSONG;
  const n = daftar.length;
  return `${escapeHtml(utama)}${n > 1 ? dnDept(tt(`${n} barang`, `${n} item(s)`)) : ""}`;
}
// Nama pemasok PR (kotaknya, atau dari barangnya: bisa lebih dari satu)
function dnPemasokPr(p) {
  if (p.prPemasok) return [p.prPemasok];
  const nama = new Map((p.prItems || []).map((b) => [kunciAlnum(b.pemasok), String(b.pemasok || "").trim()]));
  nama.delete("");
  return [...nama.values()];
}
const dnPemasokPrTeks = (nama) => (nama.length > 1 ? tt(`${nama.length} pemasok`, `${nama.length} suppliers`) : String(nama[0] || "").slice(0, 60));

/* Pengajuan Dana: vendor + untuk apa, nomor tagihan + tanggalnya, nilai +
   jatuh temponya, BL/AWB + transaksinya. Vendor = payee, bukan Customer. */
const DN_KOLOM_DANA = [
  DN_KOL_NO,
  dnKolNomor(() => tt("Nomor", "Number")),
  dnKolTanggal(() => tt("Tanggal Terbit", "Date of Issue")),
  { kelas: "dn-col-vendor", judul: () => "Vendor", isi: (r, p) => escapeHtml(String(p.payee || dnPihak(p)).slice(0, 60)) },
  // Keterangan = Subject surat cetaknya; dipotong 80, kalimat penuhnya di tooltip
  dnKolKet(() => tt("Keterangan", "Notes"), true, (p) => dnIsi(String(p.notes || "").slice(0, 80)), (p) => p.notes),
  // Billing: nomor billing; jenis lain: nomor invoice + dokumen tambahannya
  { kelas: "dn-col-billing dn-num", judul: () => t("f.nomor.billing.invoice"), isi: (r, p) => dnIsiNomor(p.billingNo || (typeof fundSemuaNomor === "function" ? fundSemuaNomor(p).join(" / ") : p.invoiceNo)) },
  { kelas: "dn-col-tglinv", bawah: true, judul: () => tt("Tanggal Invoice", "Invoice Date"), isi: (r, p) => dnTgl(p.invoiceDate) },
  // Nilai = jumlah akhir pengajuan, angka yang sama dengan "Terbilang" di surat cetaknya
  { kelas: "dn-col-nilai", judul: () => tt("Nilai", "Value"), isi: (r, p) => escapeHtml(frNilai(frTotalPengajuan(p), p.currency || "IDR")) },
  { kelas: "dn-col-jatuh", bawah: true, judul: () => tt("Jatuh Tempo", "Due Date"), isi: (r, p) => dnSelJatuhTempo(r, p) },
  { kelas: "dn-col-blawb dn-num", mulai: 960, judul: () => "BL/AWB", isi: (r, p) => dnIsiNomor(p.blAwb) },
  { kelas: "dn-col-transaksi", bawah: true, judul: () => tt("Transaksi", "Transaction"), isi: (r, p) => dnTeksTransaksi(p.transactionType) },
  dnKolPembuat(() => "Drafter", 1160),
  { kelas: "dn-col-bayar", judul: () => tt("Status Bayar", "Payment Status"), isi: (r) => dnTombolBayar(r) },
];
/* Invoice: syarat & tujuan pengiriman yang dicetak di CIPL, supaya tiap invoice
   dikenali tanpa membuka Detail. Amount = baris Total cetakannya. */
const DN_KOLOM_INVOICE = [
  DN_KOL_NO,
  dnKolNomor(() => tt("No. Invoice", "Invoice No.")),
  dnKolTanggal(() => tt("Tanggal", "Date")),
  { kelas: "dn-col-utama", judul: () => "Customer", isi: (r, p) => dnTeksUtuh(String(dnPihak(p)).slice(0, 60)) },
  { kelas: "dn-inv-tujuan", bawah: true, judul: () => "Final Destination", isi: (r, p) => dnIsi(portKodeKeAlias(p.finalDestination)) },
  { kelas: "dn-inv-terms", judul: () => "Terms of Delivery", isi: (r, p) => dnIsi(p.termsDelivery) },
  { kelas: "dn-inv-bayar", bawah: true, judul: () => "Terms of Payment", isi: (r, p) => dnIsi(p.termPayment) },
  { kelas: "dn-col-nilai", judul: () => "Amount", isi: (r) => escapeHtml(dnTeksNilaiInvoice(r)) },
  // Local Sale: pengangkutnya truk, isinya No. Kendaraan
  { kelas: "dn-inv-carrier", bawah: true, judul: () => (dnTabInvoice().jual === "Lokal" ? INV_SEBUTAN_LOKAL.carrier : "Carrier"), isi: (r, p) => dnIsi(dnCarrierInvoice(p)) },
  dnKolPembuat(() => tt("Pemohon", "Requester"), 860),
];
const DN_KOLOM_DO = [
  DN_KOL_NO,
  dnKolNomor(() => tt("Nomor", "Number")),
  dnKolTanggal(() => tt("Tanggal", "Date")),
  { kelas: "dn-col-utama", judul: () => tt("Tujuan / Penerima", "Destination / Recipient"), isi: (r, p) => dnTeksUtuh(String(dnPihak(p)).slice(0, 60)) },
  { kelas: "dn-col-rujukan dn-num", judul: () => tt("No. Invoice", "Invoice No."), isi: (r, p) => dnIsiNomor(dnInvoiceDo(p)) },
  dnKolPembuat(() => tt("Pemohon", "Requester")),
];
const DN_KOLOM_SURAT = [
  DN_KOL_NO,
  dnKolNomor(() => tt("Nomor Surat", "Letter No.")),
  dnKolTanggal(() => tt("Tanggal", "Date")),
  { kelas: "dn-col-utama", judul: () => tt("Perihal", "Subject"), isi: (r, p) => dnTeksUtuh(String((typeof suratRingkasRiwayat === "function" && suratRingkasRiwayat(p)) || p.subject || dnPihak(p)).slice(0, 90)) },
  dnKolPembuat(() => tt("Pemohon", "Requester")),
];
/* PO: supplier + barangnya, nilai + PR asalnya, Doc No Groupware ("belum"
   selama belum diisi). PR: + departemen peminta PR-nya. */
const DN_KOLOM_PO = [
  DN_KOL_NO,
  dnKolNomor(() => tt("Nomor PO", "PO Number")),
  dnKolTanggal(() => tt("Tanggal PO", "PO Date")),
  { kelas: "dn-col-vendor", judul: () => "Supplier", isi: (r, p) => escapeHtml(String(p.poPenjualNama || p.prPemasok || DN_KOSONG).slice(0, 60)) },
  dnKolKet(() => tt("Barang", "Items"), true, dnBarangPo, (p) => p.prTujuan),
  { kelas: "dn-col-nilai", judul: () => tt("Nilai", "Value"), isi: (r, p) => dnIsi(dnTeksNilaiPo(p)) },
  { kelas: "dn-col-prno dn-num", bawah: true, judul: () => tt("No. PR", "PR No."), isi: (r, p) => dnIsi(p.prNomor || p.prNo) },
  { kelas: "dn-col-docno dn-num", judul: () => "Doc No",
    isi: (r, p) => (p.docNo ? `<span class="dn-po-docno">${escapeHtml(p.docNo)}</span>` : `<span class="dn-po-belum">${escapeHtml(tt("belum", "pending"))}</span>`) },
  dnKolPembuat(() => "Drafter", 960, (r, p) => p.prDepartemen && `PR: ${p.prDepartemen}`),
];
/* PR: barang + pemasoknya, perkiraan harga + kapan barangnya masuk */
const DN_KOLOM_PR = [
  DN_KOL_NO,
  dnKolNomor(() => tt("Nomor PR", "PR Number")),
  dnKolTanggal(() => tt("Tanggal", "Date")),
  dnKolKet(() => tt("Barang", "Items"), false, dnBarangPo, (p) => p.prTujuan),
  { kelas: "dn-col-vendor", bawah: true, judul: () => tt("Pemasok", "Supplier"), isi: (r, p) => dnIsi(dnPemasokPrTeks(dnPemasokPr(p))),
    atribut: (r, p) => (dnPemasokPr(p).length > 1 ? ` title="${escapeAttr(dnPemasokPr(p).join(", "))}"` : "") },
  { kelas: "dn-col-nilai", judul: () => tt("Perkiraan", "Estimate"), isi: (r, p) => dnIsi(dnTeksNilaiPr(p)) },
  { kelas: "dn-col-tglinv", bawah: true, judul: () => tt("Barang Masuk", "Goods In"), isi: (r, p) => dnTgl(p.prTglMasuk) },
  { kelas: "dn-col-prno dn-num", mulai: 860, judul: () => tt("No. Pembelian", "Purchase No."), isi: (r, p) => dnIsi(p.prNo) },
  dnKolPembuat(() => "Drafter", 960, (r, p) => (p.prDepartemen !== r.department ? p.prDepartemen : "")),
];
const dnKolomRiwayat = (k) =>
  k === "fund" ? DN_KOLOM_DANA : k === "pr" ? DN_KOLOM_PR : k === "letter" ? DN_KOLOM_SURAT : dnJenisPo(k) ? DN_KOLOM_PO : dnJenisSj(k) ? DN_KOLOM_DO : DN_KOLOM_INVOICE;
/* Jumlah lajur di tiap ambang lebar (kolom aksi & centang surat ikut) untuk
   grid-template-columns-nya. */
const DN_AMBANG_LEBAR = [760, 860, 960, 1160];
const dnLajurRiwayat = (daftar, tambahan) =>
  DN_AMBANG_LEBAR.map((l) => `--l${l}:${daftar.filter((k) => !k.bawah && !(k.mulai > l)).length + tambahan}`).join(";");
/* Pembuka & penutup sel sebuah kolom (`sel` = "td" / "th"). Isian utama &
   keterangannya SATU SEL (.dn-pasang): tiap sel menengahkan isian utamanya
   sendiri, jadi semuanya bertemu di garis tengah baris yang sama. */
function dnBingkaiKolom(daftar, i, sel) {
  const k = daftar[i], atas = !!(daftar[i + 1] && daftar[i + 1].bawah);
  const tag = atas || k.bawah ? "div" : sel;
  const mulai = k.mulai ? ` dn-mulai-${k.mulai}` : "";
  return [
    `${atas ? `<${sel} class="dn-pasang${mulai}">` : ""}<${tag} class="${k.kelas}${atas ? " dn-atas" : k.bawah ? " dn-bawah" : mulai}"`,
    `</${tag}>${k.bawah ? `</${sel}>` : ""}`,
  ];
}
/* Baris dua tingkat dari daftar kolomnya, sebagai satu <tbody>. `depan` &
   `belakang`: [kepala, (baris) => sel] tambahan di tepi kiri / kanan; `awal`:
   nomor baris pertama. */
function dnIsiTabelHtml(kolom, data, { depan, belakang, awal = 1 } = {}) {
  const bingkai = kolom.map((k, i) => {
    const [buka, tutup] = dnBingkaiKolom(kolom, i, "td");
    return [`${buka} data-label="${escapeAttr(k.judul())}"`, tutup];
  });
  return `<tbody>${data.map((r, idx) => {
    const p = r.payload || {};
    const sel = kolom.map((k, i) => `${bingkai[i][0]}${k.atribut ? k.atribut(r, p) : ""}>${k.isi(r, p, awal + idx)}${bingkai[i][1]}`).join("");
    return `<tr>${depan ? depan[1](r) : ""}${sel}${belakang ? belakang[1](r) : ""}</tr>`;
  }).join("")}</tbody>`;
}
function dnTabelHtml(nama, kolom, data, opsi = {}) {
  const { depan, belakang, kaki = "" } = opsi;
  const kepala = kolom.map((k, i) => dnBingkaiKolom(kolom, i, "th").join(`>${escapeHtml(k.judul())}`)).join("");
  return `<table class="docnum-table docnum-table--${nama}" style="${dnLajurRiwayat(kolom, (depan ? 1 : 0) + (belakang ? 1 : 0))}">
      <thead><tr>${depan ? depan[0] : ""}${kepala}${belakang ? belakang[0] : ""}</tr></thead>
      ${dnIsiTabelHtml(kolom, data, opsi)}${kaki}
    </table>`;
}

/* Halaman & jumlah baris riwayat. Riwayat nomor tumbuh terus tiap hari */
let docNumPage = 1;
let docNumPageSize = 10;

/* ==================================================================
   PERPINDAHAN DATA SECEPAT KILAT (riwayat Nomor Dokumen)

   Tiap pindah tab, sub-tab, halaman, kata kunci, atau saringan dulu
   SELALU menunggu satu perjalanan ke database (±250-800 ms) sebelum
   apa pun berubah di layar. Sekarang tiga lapis:

   1. SIMPANAN (dnSimpanan) -- tiap halaman yang pernah dimuat disimpan
      per KEADAAN (tab|deret|sub-tab|kata kunci|halaman|ukuran|status
      bayar|rentang|tanggal dasar). Kembali ke keadaan itu = digambar
      SEKETIKA dari memori, lalu dibaca ulang diam-diam bila umurnya
      sudah lewat DN_SIMPANAN_SEGAR_MS -- digambar ulang hanya kalau
      isinya memang berubah (stale-while-revalidate).
   2. DIAMBIL LEBIH DULU (prefetch) -- halaman berikutnya diambil saat
      peramban senggang; tab / sub-tab / tombol halaman diambil begitu
      kursor menyentuhnya (pointerover, fokus keyboard, sentuhan) --
      ±150-300 ms sebelum klik, biasanya cukup untuk menutup seluruh
      waktu tunggunya. Tab jenis lain halaman 1-nya diambil sekali saat
      halaman ini pertama dibuka.
   3. PERMINTAAN DIPAKAI BERSAMA (dnSedangDiambil) -- klik yang jatuh saat
      prefetch untuk keadaan yang sama masih berjalan menunggu jawaban
      itu, bukan mengirim permintaan kedua.

   KEBENARAN DATA: simpanan DIKOSONGKAN setiap kali nomor ditulis dari
   aplikasi ini (terbit, ubah isian, tandai lunas, hapus, name plate) dan
   setiap kabar realtime dari pengguna lain (dnSimpananBersih) -- data
   yang sudah berubah tidak pernah digambar dari simpanan. Versi simpanan
   ikut naik: jawaban permintaan yang dikirim SEBELUM penulisan tidak
   disimpan dan tidak dipakai bersama. Tombol Muat Ulang melewati
   simpanan (opsi.segar).
================================================================== */
const DN_SIMPANAN_MAKS = 60; // halaman yang disimpan (yang paling lama tak dipakai dibuang)
const DN_SIMPANAN_SEGAR_MS = 15000; // lebih muda dari ini: dipercaya tanpa dibaca ulang
const dnSimpanan = new Map(); // kunci keadaan -> { data, count, waktu, versi }
const dnSedangDiambil = new Map(); // kunci#versi -> janji jawaban
let dnSimpananVersi = 0;
/* Sakelar: simpanan & prefetch dimatikan -- tiap gambar membaca database
   (uji DOM yang mengganti isi database tiruan di tengah tes). */
let dnSimpananMati = false;

// Keadaan riwayat yang menentukan isi tabel -- juga kunci simpanannya
function dnKunciRiwayat() {
  return [docNumActiveTab, docNumHistoryKey(), dnSubBerlaku(), docNumCari, docNumPage, docNumPageSize, docNumSaringBayar, docNumRentang.join("~")].join("|");
}
/* Pencarian nominal (angka) -- dan seluruh pencarian PR & PO (isian &
   daftar barang, dnCariSemuaIsian) -- dihitung di aplikasi atas seluruh
   riwayat: tidak disimpan per halaman (dnAmbilSemuaRiwayatSimpan). */
const dnRiwayatNominal = (jenisKey) =>
  (dnCariSemuaIsian(jenisKey) && dnKataCari(docNumCari) !== "") ||
  ((jenisKey === "fund" || jenisKey === "invoice") && dnAngkaCari(docNumCari).length > 0);
const dnTandaData = (data, count) => `${count || 0}|${JSON.stringify(data || [])}`;

function dnSimpananAmbil(kunci) {
  if (dnSimpananMati) return null;
  const isi = dnSimpanan.get(kunci);
  if (!isi || isi.versi !== dnSimpananVersi) return null;
  // Dipakai lagi = paling baru (urutan Map = urutan pakai, yang terdepan dibuang lebih dulu)
  dnSimpanan.delete(kunci);
  dnSimpanan.set(kunci, isi);
  return isi;
}
function dnSimpananTaruh(kunci, isi) {
  if (dnSimpananMati) return;
  dnSimpanan.delete(kunci);
  dnSimpanan.set(kunci, isi);
  while (dnSimpanan.size > DN_SIMPANAN_MAKS) dnSimpanan.delete(dnSimpanan.keys().next().value);
}
/* Dipanggil tiap penulisan & kabar realtime. `lunak`: kabar realtime --
   salinan Summary & Report sudah dipasangi baris barunya
   (fsumTerapkanBaris / lapTerapkanBaris), jadi cukup halaman riwayatnya.

   ISI LAMA TIDAK DIBUANG -- DITANDAI BASI (Des 2026). Dulu simpanan
   dikosongkan: di kantor dengan beberapa pengguna, TIAP nomor yang
   diterbitkan / diubah orang lain (kabar realtime) menghapus seluruh
   simpanan, jadi hampir tiap pindah tab menunggu database dengan tabel
   lama diredupkan abu-abu (paling terasa di PC mini kantor). Kini isi
   lama pindah ke versi baru dengan waktu 0: tab yang dibuka sesudahnya
   LANGSUNG tergambar dari memori, lalu dibaca ulang diam-diam dan
   digambar ulang hanya bila memang berubah (renderDocNumHistory).
   `jenisTerkena` (Set doc_type, kabar realtime): hanya riwayat jenis itu
   yang basi -- jenis lain tetap dipercaya tanpa dibaca ulang. */
function dnSimpananBersih(lunak, jenisTerkena) {
  dnSimpananVersi++;
  for (const [kunci, isi] of dnSimpanan) {
    isi.versi = dnSimpananVersi;
    if (!jenisTerkena || String(kunci).split("|")[1].split(",").some((j) => jenisTerkena.has(j))) isi.waktu = 0;
  }
  // Tab & sub-tab lain diambil lagi saat senggang sesudah gambar berikutnya
  dnTabLainDiambil = false;
  dnSubTabDiambil.clear();
  if (lunak) return;
  if (typeof fsumLupakan === "function") fsumLupakan();
  if (typeof lapLupakan === "function") lapLupakan();
}

// Kueri riwayat dengan semua saringan kecuali kata kunci & halaman -- dibuat baru tiap dipakai
function dnKueriDasar() {
  const kueri = supabaseClient
    .from("document_numbers")
    .select(
      /* doc_type WAJIB ikut diambil.

         Tanpanya, tiap baris di layar punya doc_type undefined —
         dan siapa pun yang menanyakannya akan mendapat jawaban yang
         kelihatan masuk akal tapi salah. Tombol Perbaiki memetakan
         undefined ke tab bawaan, jadi menekan edit pada Surat Jalan
         melompat ke panel Invoice dan mengisi form yang keliru.

         Baris ini memang sudah disaring per jenis di kueri, tapi
         datanya tetap harus membawa jenisnya sendiri — yang menyaring
         dan yang membaca bukan bagian kode yang sama. */
      /* `seq` dipakai sebagai bawaan Nomor SI pada cetak CIPL —
         lihat ciplNoSiBawaan(). Tanpa kolom ini nomor SI jatuh ke
         tebakan dari ekor nomor invoice, yang untuk pola Third Party
         menghasilkan tanggalnya. */
      "id, doc_type, doc_number, doc_date, requester, department, seq, payload, created_at",
      { count: "exact" },
    )
    .filter(...dnSaringJenis())
    .filter(...docNumPayloadFilter());
  return dnTerapkanSaringTanggal(dnTerapkanSaringBayar(dnSaringInvoice(dnSaringSj(kueri))));
}

// Saringan doc_type riwayat: satu jenis (eq) atau tab "All" PO & Surat Jalan (in)
function dnSaringJenis() {
  const jenis = docNumHistoryJenis();
  return jenis.length > 1 ? ["doc_type", "in", `(${jenis.join(",")})`] : ["doc_type", "eq", jenis[0]];
}

/* Satu halaman untuk keadaan yang SEDANG berlaku di variabel riwayat.
   Kuerinya disusun SEGERA (sinkron) -- dnDenganKeadaan bergantung pada
   itu untuk prefetch keadaan lain. Jawabannya disimpan bila tidak ada
   penulisan selama menunggu (versi sama). */
function dnAmbilHalaman(kunci) {
  const versi = dnSimpananVersi;
  const kunciJalan = `${kunci}#${versi}`;
  if (!dnSimpananMati && dnSedangDiambil.has(kunciJalan)) return dnSedangDiambil.get(kunciJalan);
  const dari = (docNumPage - 1) * docNumPageSize;
  let kueri = dnKueriDasar();
  const saringCari = dnFilterCari(docNumCari);
  if (saringCari) kueri = kueri.or(saringCari);
  const janji = Promise.resolve(kueri.order("created_at", { ascending: false }).range(dari, dari + docNumPageSize - 1))
    .then((hasil) => {
      if (hasil.error) throw hasil.error;
      const isi = { data: Array.isArray(hasil.data) ? hasil.data : [], count: hasil.count || 0, waktu: Date.now(), versi };
      if (versi === dnSimpananVersi) dnSimpananTaruh(kunci, isi);
      return isi;
    })
    .finally(() => dnSedangDiambil.delete(kunciJalan));
  if (!dnSimpananMati) dnSedangDiambil.set(kunciJalan, janji);
  return janji;
}

/* Menjalankan fn dengan variabel riwayat diganti sementara -- untuk
   menyusun kunci & kueri keadaan LAIN (prefetch). Penyusunan kueri
   sinkron, jadi tidak ada kode lain yang sempat melihat nilai pinjaman. */
function dnDenganKeadaan(ubah, fn) {
  const lama = [docNumActiveTab, docNumHistorySub, docNumCari, docNumPage, docNumPageSize, docNumSaringBayar, docNumRentang];
  ({ tab: docNumActiveTab = docNumActiveTab, sub: docNumHistorySub = docNumHistorySub, cari: docNumCari = docNumCari, hal: docNumPage = docNumPage,
    bayar: docNumSaringBayar = docNumSaringBayar, rentang: docNumRentang = docNumRentang } = ubah);
  try {
    return fn();
  } finally {
    [docNumActiveTab, docNumHistorySub, docNumCari, docNumPage, docNumPageSize, docNumSaringBayar, docNumRentang] = lama;
  }
}

/* Sakelar: prefetch saja yang dimatikan (uji DOM -- database tiruannya
   mencatat kueri TERAKHIR, prefetch di latar akan menimpa catatan itu). */
let dnPrefetchMati = false;
// Peramban senggang (requestIdleCallback; Safari: jeda pendek)
const dnSaatSenggang = (fn) => (typeof requestIdleCallback === "function" ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 150));

/* Mengambil lebih dulu satu keadaan (perubahan atas keadaan sekarang).
   Summary & Report: seluruh pengajuan (fsumAmbilDiam). Yang sudah ada &
   masih segar, atau pencarian nominal, dilewati. */
function dnPrefetch(ubah) {
  if (dnPrefetchMati || dnSimpananMati) return;
  if (typeof navigator !== "undefined" && navigator.connection && navigator.connection.saveData) return;
  try {
    dnDenganKeadaan(ubah, () => {
      if (dnTabKhusus()) return fsumAmbilDiam();
      if (dnRiwayatNominal(resolveDocNumType(docNumActiveTab).key)) return;
      const kunci = dnKunciRiwayat();
      const ada = dnSimpanan.get(kunci);
      if (ada && ada.versi === dnSimpananVersi && Date.now() - ada.waktu < DN_SIMPANAN_SEGAR_MS) return;
      dnAmbilHalaman(kunci).catch(() => {});
    });
  } catch (e) {
    /* Prefetch hanya mempercepat -- gagal menyusunnya tidak mengganggu apa pun */
  }
}

/* Sesudah satu halaman tergambar: halaman berikutnya diambil saat senggang.
   Halaman 1 tanpa saringan: sub-tab jenis ini juga (sekali per jenis).
   Pertama kali halaman ini dibuka: halaman 1 tab jenis lain juga. */
let dnTabLainDiambil = false;
const dnSubTabDiambil = new Set();
function dnPrefetchLanjutan(total) {
  const hal = docNumPage;
  const tab = docNumActiveTab;
  if (hal * docNumPageSize < (total || 0)) dnSaatSenggang(() => { if (docNumPage === hal && docNumActiveTab === tab) dnPrefetch({ hal: hal + 1 }); });
  const tanpaSaringan = hal === 1 && !docNumHistorySub && !docNumCari && !docNumSaringBayar && !docNumRentang[0];
  if (tanpaSaringan && !dnSubTabDiambil.has(tab)) {
    dnSubTabDiambil.add(tab);
    dnSaatSenggang(() => {
      if (docNumActiveTab !== tab) return;
      document.querySelectorAll("#docNumSubTabs [data-dn-subtab], #docNumSeriTabs [data-dn-subtab]").forEach((el) => {
        const sub = el.dataset.dnSubtab;
        // Tab khusus = seluruh pengajuan (berat): hanya saat kursor menyentuhnya
        if (!sub || DN_TAB_KHUSUS.has(sub)) return;
        dnPrefetch({ sub, hal: 1 });
      });
    });
  }
  if (dnTabLainDiambil) return;
  dnTabLainDiambil = true;
  dnSaatSenggang(() => {
    Object.keys(DN_MENU).forEach((tab) => {
      if (tab !== docNumActiveTab && dnTabBoleh(tab)) dnPrefetch(dnKeadaanTabBaru(tab));
    });
  });
}
// Keadaan riwayat sesudah pindah ke tab jenis lain -- sama dengan showDocNumTab
const dnKeadaanTabBaru = (tab) => ({ tab, sub: null, cari: "", hal: 1, bayar: "", rentang: DN_TANPA_RENTANG });

/* MENGHANGATKAN SIMPANAN SEJAK APLIKASI DIBUKA (Des 2026): halaman
   pertama riwayat tab Nomor Dokumen yang terakhir dipakai (DOCNUM_TAB_KEY)
   diambil saat peramban senggang sesudah modul tunda siap -- membuka
   Nomor Dokumen pertama kali tidak lagi menunggu database ("Memuat…").
   Satu kueri kecil; tab lain menyusul begitu halamannya dibuka
   (dnPrefetchLanjutan). Peran tanpa izin halaman ini dilewati. */
function dnHangatkanSimpanan() {
  if (typeof bolehBuka === "function" && !bolehBuka("docnum")) return;
  let tab = "";
  try {
    tab = localStorage.getItem(DOCNUM_TAB_KEY) || "";
  } catch (e) {
    tab = "";
  }
  if (!tab || !dnTabBoleh(tab)) tab = dnTabBawaan();
  if (tab) dnSaatSenggang(() => dnPrefetch(dnKeadaanTabBaru(tab)));
}

/* Niat menekan: kursor menyentuh / fokus keyboard / jari menyentuh tab,
   sub-tab, atau tombol halaman -- keadaan tujuannya diambil saat itu. */
let dnNiatTerakhir = null;
function dnPrefetchNiat(e) {
  const el = e.target && e.target.closest && e.target.closest("[data-docnum-tab], [data-dn-subtab], [data-dnpage], #dnPagePrev, #dnPageNext");
  if (!el || el === dnNiatTerakhir || el.disabled) return;
  dnNiatTerakhir = el;
  if (el.dataset.docnumTab) {
    if (el.dataset.docnumTab !== docNumActiveTab && dnTabBoleh(el.dataset.docnumTab)) dnPrefetch(dnKeadaanTabBaru(el.dataset.docnumTab));
  } else if (el.dataset.dnSubtab != null) {
    if ((el.dataset.dnSubtab || null) !== (docNumHistorySub || null)) dnPrefetch({ sub: el.dataset.dnSubtab, hal: 1 });
  } else if (el.dataset.dnpage) {
    dnPrefetch({ hal: parseInt(el.dataset.dnpage, 10) || 1 });
  } else {
    dnPrefetch({ hal: el.id === "dnPagePrev" ? Math.max(1, docNumPage - 1) : docNumPage + 1 });
  }
}
document.addEventListener("pointerover", dnPrefetchNiat, { passive: true });
document.addEventListener("focusin", dnPrefetchNiat);
document.addEventListener("touchstart", dnPrefetchNiat, { passive: true });

/* opsi.diam: digambar ulang DI LATAR (pembaruan realtime, lihat bagian
   akhir berkas ini) -- tanpa "Memuat…" dan tanpa mengosongkan halaman
   dulu. Summary & Report cukup dihitung ulang dari salinannya yang sudah
   dipasangi baris barunya, bukan memuat ulang seluruh pengajuan. */
/* Nomor permintaan riwayat: hanya jawaban permintaan TERAKHIR yang
   digambar. Dua permintaan beruntun (terbit nomor + kabar realtime, ganti
   halaman cepat) bisa dijawab terbalik -- yang lama menimpa yang baru. */
let dnRiwayatKe = 0;

async function renderDocNumHistory(opsi) {
  const diam = !!(opsi && opsi.diam);
  // segar: lewati simpanan (tombol Muat Ulang)
  const segar = !!(opsi && opsi.segar);
  const box = $("#docNumHistory");
  const bar = $("#docNumPagination");
  if (!box) return;
  const ke = ++dnRiwayatKe;
  const selesaiMemuat = () => {
    if (ke !== dnRiwayatKe) return;
    box.classList.remove("is-memuat", "is-ganti");
    box.removeAttribute("aria-busy");
  };
  // Jenis / sub-tab riwayat yang diminta -- tabel jenis lain yang masih tampil langsung diredupkan
  const kunciIsi = `${docNumActiveTab}|${docNumHistoryKey()}|${dnSubBerlaku()}`;
  renderDocNumSubTabs();
  dnTampilkanSaringBayar();
  /* Tab khusus menggambar panelnya sendiri di kotak ini, tanpa kueri
     berhalaman di bawah: catatan "tabel yang tampil" tidak berlaku lagi. */
  const khusus = dnTabKhusus();
  if (khusus) {
    dnTergambar = null;
    delete box.dataset.keadaan;
    selesaiMemuat();
    if (diam && khusus.gambarUlang()) return;
    return khusus.gambar(box, bar);
  }
  const jenis = resolveDocNumType(docNumActiveTab);
  const kunci = dnKunciRiwayat();
  /* SIMPANAN (stale-while-revalidate, dnSimpanan): keadaan yang pernah
     dimuat -- tab, sub-tab, halaman, kata kunci, saringan -- langsung
     digambar dari memori TANPA menunggu database; sesudahnya dibaca ulang
     diam-diam bila sudah lewat DN_SIMPANAN_SEGAR_MS, dan digambar ulang
     hanya kalau isinya memang berubah. Kabar realtime (`diam`) selalu
     membaca ulang. Pencarian nominal tidak disimpan (dihitung di aplikasi
     atas seluruh riwayat). */
  const nominal = dnRiwayatNominal(jenis.key);
  const simpan = !nominal && !segar ? dnSimpananAmbil(kunci) : null;
  if (simpan) {
    // Yang tampil sudah persis ini (keadaan, isi & bahasa sama): tidak digambar ulang
    if (!dnSudahTergambar(box, kunci, simpan) && dnGambarRiwayat(box, jenis, simpan.data, simpan.count, kunciIsi, kunci) === "ulang") return;
    selesaiMemuat();
    dnPrefetchLanjutan(simpan.count);
    if (!diam && Date.now() - simpan.waktu < DN_SIMPANAN_SEGAR_MS) return;
  } else if (!diam) {
    /* Tabel yang sedang tampil DIPERTAHANKAN -- redup & tak bisa diklik
       (.is-memuat, docnum.css) -- sampai data barunya tiba. Dulu diganti
       satu baris "Memuat…": kotaknya mengempis dari ±1.500px ke 40px lalu
       memanjang lagi, seluruh halaman melompat (paling terasa sesudah
       menerbitkan nomor, ganti halaman, ganti tab). Kotak yang masih
       kosong (pertama dibuka) tetap bertuliskan Memuat…. */
    if (box.querySelector(".docnum-history-wrap")) {
      box.classList.add("is-memuat");
      // Tabel jenis / sub-tab LAIN: redup seketika (bukan data jenis ini)
      box.classList.toggle("is-ganti", box.dataset.isi !== kunciIsi);
    } else {
      box.innerHTML = `<div class="docnum-empty">${tt("Memuat…", "Loading…")}</div>`;
      if (bar) bar.innerHTML = "";
      dnTergambar = null;
    }
    box.setAttribute("aria-busy", "true");
  }

  try {
    let data;
    let count;
    if (nominal) {
      /* Nominal: nilainya dihitung di aplikasi -- seluruh riwayat (saringan
         lain tetap berlaku) dicocokkan di sini, lalu dibagi per halaman. */
      const dari = (docNumPage - 1) * docNumPageSize;
      const cocok = (await dnAmbilSemuaRiwayatSimpan(dnKueriDasar)).filter((r) => dnCocokCari(r, jenis.key, docNumCari));
      count = cocok.length;
      data = cocok.slice(dari, dari + docNumPageSize);
    } else {
      // Ambil HANYA sebanyak satu halaman (permintaan yang sama sedang jalan -- mis. dari prefetch -- dipakai bersama)
      ({ data, count } = await dnAmbilHalaman(kunci));
    }
    // Saringan berubah selama menunggu / ada permintaan yang lebih baru: jawaban ini dibuang
    if (dnKunciRiwayat() !== kunci || ke !== dnRiwayatKe) return;
    // Sama persis dengan yang sudah tergambar dari simpanan: tidak digambar ulang (tanpa kedip)
    if (simpan && dnTandaData(data, count) === dnTandaData(simpan.data, simpan.count)) return;
    if (dnGambarRiwayat(box, jenis, data, count, kunciIsi, kunci) === "ulang") return;
    if (!simpan) dnPrefetchLanjutan(count);
  } catch (err) {
    console.error(err);
    if (ke !== dnRiwayatKe) return;
    // Tabel dari simpanan tetap tampil: gagal membaca ulang diam-diam bukan alasan menghapusnya
    if (simpan) return;
    dnTergambar = null;
    box.innerHTML = `<div class="docnum-empty">${tt("Gagal memuat riwayat", "Failed to load history")}: ${escapeHtml(sebabGalat(err))}.</div>`;
  } finally {
    selesaiMemuat();
  }
}

// Nama jenis di pesan riwayat kosong. Surat Jalan: menurut tab riwayatnya, bukan deret di form
function dnLabelRiwayat(jenis) {
  if (DOCNUM_SUBTYPES_SEMUA.has(docNumActiveTab) && docNumHistoryJenis().length > 1) return docNumActiveTab.toUpperCase(); // tab All: "PO"
  if (docNumActiveTab === "invoice") {
    const tab = dnTabInvoice();
    const nama = DOCNUM_SUBTYPES.invoice[tab.jenis].label;
    return tab.jual === "Lokal" ? tt(`${nama} Local Sale`, `Local Sale ${nama}`) : nama;
  }
  if (docNumActiveTab !== "do") return jenis.label;
  const sj = dnTabSj();
  return DOCNUM_SUBTYPES.do[sj.jenis].label + (sj.seri ? ` ${sj.seri}` : "");
}

/* Menggambar tabel riwayat dari baris yang sudah ada -- dari database
   atau dari simpanan. "ulang" = halaman terakhir ternyata kosong (data
   terhapus): halamannya diganti & riwayat digambar ulang. */
let dnTergambar = null; // { kunci, tanda, bahasa } isi tabel yang sedang tampil
const dnBahasa = () => (typeof activeLang !== "undefined" ? activeLang : "");
const dnSudahTergambar = (box, kunci, isi) =>
  !!dnTergambar && dnTergambar.kunci === kunci && dnTergambar.bahasa === dnBahasa() && box.dataset.keadaan === kunci &&
  !!box.querySelector(".docnum-history-wrap, .docnum-empty") && dnTergambar.tanda === dnTandaData(isi.data, isi.count);
function dnGambarRiwayat(box, jenis, data, count, kunciIsi, kunci) {
  data = Array.isArray(data) ? data : [];
  dnTergambar = { kunci, tanda: dnTandaData(data, count), bahasa: dnBahasa() };
  {
    /* Disimpan supaya tombol cetak tidak perlu memanggil database lagi —
       barisnya sudah ada di layar. Sengaja dipastikan berupa LARIK:
       kalau kueri mengembalikan null, .find() akan meledak saat ditekan.
       Salinan larik: simpanan tidak ikut berubah bila daftar ini disentuh. */
    docNumHistoryRows = data.slice();
    box.dataset.isi = kunciIsi;
    box.dataset.keadaan = kunci;
    // Rel "Terakhir Terbit": empat nomor teratas -- hanya dari bacaan tanpa saringan
    if (docNumPage === 1 && !docNumCari && !docNumSaringBayar && !docNumRentang[0])
      dnRelTerakhirGambar(docNumHistoryRows.slice(0, 4), jenis);

    const total = count || 0;
    // Halaman terakhir bisa jadi kosong setelah data dihapus
    if (total > 0 && (!data || !data.length) && docNumPage > 1) {
      docNumPage = Math.max(1, Math.ceil(total / docNumPageSize));
      renderDocNumHistory();
      return "ulang";
    }

    if (!total) {
      const teksBayar = docNumSaringBayar && DN_STATUS_BAYAR[docNumSaringBayar]();
      // Rentangnya disebut bersama jenis tanggalnya: "dengan Jatuh Tempo 01 – 31 Okt 2026"
      const teksRentang = docNumActiveTab === "fund" && docNumRentang[0] ? drpTeksRentang(...docNumRentang) : "";
      const dasar = escapeHtml(DN_DASAR_TANGGAL[docNumRentang[2]].label());
      box.innerHTML = docNumCari
        ? `<div class="docnum-empty"><div>${tt("Tidak ada nomor yang cocok dengan", "No numbers match")} <span data-tanpa-judul>“${escapeHtml(docNumCari)}”</span>.</div></div>`
        : docNumActiveTab === "fund" && (docNumSaringBayar || teksRentang)
        ? `<div class="docnum-empty">${
            docNumSaringBayar && teksRentang
              ? tt(`Tidak ada pengajuan berstatus ${teksBayar} dengan ${dasar} ${escapeHtml(teksRentang)}.`, `No ${teksBayar.toLowerCase()} requests with ${dasar} in ${escapeHtml(teksRentang)}.`)
              : docNumSaringBayar
              ? tt(`Tidak ada pengajuan berstatus ${teksBayar}.`, `No ${teksBayar.toLowerCase()} requests.`)
              : tt(`Tidak ada pengajuan dengan ${dasar} ${escapeHtml(teksRentang)}.`, `No requests with ${dasar} in ${escapeHtml(teksRentang)}.`)
          }</div>`
        : `<div class="docnum-empty">${tt(`Belum ada nomor ${escapeHtml(dnLabelRiwayat(jenis))} yang diterbitkan.`, `No ${escapeHtml(dnLabelRiwayat(jenis))} numbers issued yet.`)}</div>`;
      // Paginasi tab sebelumnya tidak boleh tertinggal ("Menampilkan 1–1 dari 1" di tab yang kosong)
      renderDocNumPagination(0);
      return;
    }

    /* Surat: kolom centang untuk mengunduh beberapa surat sekaligus
       (surat-bc-unduh.js) -- hanya surat bea cukai yang punya cetakan. */
    const surat = jenis.key === "letter" && typeof suratPilihSelHtml === "function";
    const nama = dnJenisPo(jenis.key) ? "po" : dnJenisSj(jenis.key) ? "do" : jenis.key === "fund" ? "dana" : jenis.key;
    box.innerHTML = `<div class="docnum-history-wrap">${dnTabelHtml(nama, dnKolomRiwayat(jenis.key), data, {
      awal: (docNumPage - 1) * docNumPageSize + 1,
      depan: surat && [suratPilihKepalaHtml(), suratPilihSelHtml],
      belakang: [`<th class="dn-act">${tt("Aksi", "Action")}</th>`, (r) => `<td class="dn-act">${dnAksiHtml(r, jenis)}</td>`],
    })}</div>`;
    renderDocNumPagination(total);
    if (surat && typeof suratPilihSegarkan === "function") suratPilihSegarkan();
  }
  return "";
}

/* KOLOM AKSI RIWAYAT (Des 2026): dulu sampai enam ikon sebaris (ubah,
   detail, cetak, Excel, name plate, hapus) -- kini paling banyak DUA ikon
   utama (Detail & Cetak) dan satu tombol "⋯" berisi aksi lainnya
   BERTULISAN (Perbaiki isian, unduh Excel, name plate, salin Inv Sum /
   Groupware, Word, lalu Hapus terpisah di bawah garis). Atribut data-*
   tombolnya tetap sama -- penangan klik #docNumHistory & yang lain tidak
   berubah. Kepala kolomnya "Aksi" / "Action". */
function dnAksiHtml(r, jenis) {
  // Surat Jalan: tab All memuat beberapa deret -- hak ubahnya menurut deret barisnya sendiri
  const k = String((dnJenisSj(jenis.key) && r.doc_type) || jenis.key || "");
  /* Tulisan singkat (.dn-act-teks) hanya tampil di kartu riwayat ponsel --
     di sana tombolnya jadi bilah aksi bertulisan selebar kartu
     (css/docnum.css); di tabel tetap ikon saja. */
  const cetak = tt("Cetak", "Print");
  const ikon = (attr, ikonBi, judul, singkat) =>
    `<button type="button" class="icon-btn" ${attr} title="${escapeAttr(judul)}" aria-label="${escapeAttr(judul)}"><i class="bi ${ikonBi}" aria-hidden="true"></i>${singkat ? `<span class="dn-act-teks" aria-hidden="true">${escapeHtml(singkat)}</span>` : ""}</button>`;
  const butir = (attr, ikonBi, label, kelas) =>
    `<li><button type="button" class="dropdown-item${kelas ? " " + kelas : ""}" ${attr}><i class="bi ${ikonBi}" aria-hidden="true"></i> ${escapeHtml(label)}</button></li>`;
  const utama = [ikon(`data-detail-num="${r.id}"`, "bi-list-ul", tt("Lihat seluruh isian", "View all fields"), "Detail")];
  const lain = [];
  // Cetak: satu ikon utama per jenis yang punya cetakan
  if (k.startsWith("do") && sjBolehCetak(r)) utama.push(ikon(`data-print-sj="${r.id}"`, "bi-printer", tt("Cetak surat jalan", "Print delivery note"), cetak));
  if (k === "fund") utama.push(ikon(`data-print-fund="${r.id}"`, "bi-printer", tt("Cetak Form Pengajuan Dana", "Print Fund Request Form"), cetak));
  if (dnJenisPo(k) && typeof cetakPoPr === "function") utama.push(ikon(`data-print-po="${r.id}"`, "bi-printer", tt("Cetak PO / PR", "Print PO / PR"), cetak));
  if (k === "pr" && typeof cetakPr === "function") utama.push(ikon(`data-print-pr="${r.id}"`, "bi-printer", tt("Cetak PR", "Print PR"), cetak));
  const surat = typeof suratBcBolehCetak === "function" && suratBcBolehCetak(r);
  if (surat) utama.push(ikon(`data-print-surat="${r.id}"`, "bi-printer", tt("Cetak surat", "Print letter"), cetak));
  const cipl = /^invoice/.test(k) && ciplBolehCetak(r);
  if (cipl) utama.push(ikon(`data-print-cipl="${r.id}"`, "bi-printer", tt("Cetak Commercial Invoice, Packing List, dan Shipping Instruction", "Print the Commercial Invoice, Packing List and Shipping Instruction"), cetak));
  /* Edit hanya untuk isian permintaannya — NOMOR dan urutannya tidak
     ikut diubah: nomor yang sudah terbit sudah beredar di dokumen lain. */
  if (bolehUbahDocNum(k === "do" ? "do_exim" : k)) lain.push(butir(`data-edit-num="${r.id}"`, "bi-pencil", tt("Perbaiki Isian", "Edit Fields")));
  if (cipl) lain.push(butir(`data-xls-cipl="${r.id}"`, "bi-file-earmark-excel", tt("Unduh Excel (Invoice, PL, SI)", "Download Excel (Invoice, PL, SI)")));
  // Kumho: berat per box & name plate -- halaman tersendiri (name-plate-view.js)
  if (cipl && typeof npBolehDibuat === "function" && npBolehDibuat(r)) lain.push(butir(`data-name-plate="${r.id}"`, "bi-tags", tt("Berat per Box & Name Plate", "Weight per Box & Name Plate")));
  if (surat) lain.push(butir(`data-word-surat="${r.id}"`, "bi-file-earmark-word", tt("Unduh Surat (Ms Word)", "Download Letter (Ms Word)")));
  if (k === "fund") {
    lain.push(butir(`data-copy-invsum="${r.id}"`, "bi-table", tt("Salin Inv Sum", "Copy Inv Sum")));
    lain.push(butir(`data-copy-groupware="${r.id}"`, "bi-code-slash", tt("Salin Groupware", "Copy Groupware")));
  }
  if (dnJenisPo(k)) lain.push(butir(`data-copy-po-groupware="${r.id}"`, "bi-code-slash", tt("Salin Groupware", "Copy Groupware")));
  // PR: langsung ke form PO dengan PR ini tertaut (po-form.js poBuatDariPr)
  if (k === "pr" && bolehUbahDocNum("po") && typeof poBuatDariPr === "function") lain.push(butir(`data-po-dari-pr="${r.id}"`, "bi-cart-plus", tt("Buat PO dari PR Ini", "Create PO From This PR")));
  const hapus = `<li><hr class="dropdown-divider"></li><li><button type="button" class="dropdown-item is-hapus" data-del-num="${r.id}" data-num-label="${escapeAttr(r.doc_number)}"><i class="bi bi-trash3" aria-hidden="true"></i> ${escapeHtml(tt("Hapus Nomor Ini", "Delete This Number"))}</button></li>`;
  const judulLain = tt("Aksi lainnya", "More actions");
  return `<div class="dn-act-tombol">${utama.join("")}<div class="dropdown dn-aksi-lain">
      <button type="button" class="icon-btn" data-bs-toggle="dropdown" data-bs-popper-config='{"strategy":"fixed"}' aria-expanded="false" title="${escapeAttr(judulLain)}" aria-label="${escapeAttr(judulLain)}"><i class="bi bi-three-dots" aria-hidden="true"></i><span class="dn-act-teks" aria-hidden="true">${escapeHtml(tt("Lainnya", "More"))}</span></button>
      <ul class="dropdown-menu dropdown-menu-end copy-template-menu dn-aksi-menu">${lain.join("")}${hapus}</ul>
    </div></div>`;
}

// Memakai kelas & susunan yang SAMA dengan paginasi daftar jadwal (.pagination-bar
function renderDocNumPagination(total) {
  const bar = $("#docNumPagination");
  if (!bar) return;
  // Riwayat kosong: tak ada halaman yang dipilih -- bilahnya disembunyikan
  bar.hidden = !total;
  if (!total) {
    bar.innerHTML = "";
    return;
  }
  const totalHal = Math.max(1, Math.ceil(total / docNumPageSize));
  if (docNumPage > totalHal) docNumPage = totalHal;
  const awal = (docNumPage - 1) * docNumPageSize + 1;
  const akhir = Math.min(docNumPage * docNumPageSize, total);

  const tombolHal = paginationRange(docNumPage, totalHal)
    .map((h) =>
      h === "..."
        ? `<span class="page-ellipsis">…</span>`
        : `<button type="button" class="page-btn ${h === docNumPage ? "active" : ""}" data-dnpage="${h}">${h}</button>`,
    )
    .join("");

  bar.className = "pagination-bar pagination-bar--compact";
  bar.innerHTML = `
    <div class="pagination-info">${tt(`Menampilkan <b>${awal}–${akhir}</b> dari <b>${total}</b> nomor`, `Showing <b>${awal}–${akhir}</b> of <b>${total}</b> number(s)`)}</div>
    <div class="pagination-controls">
      <button type="button" class="page-nav" id="dnPagePrev" ${docNumPage <= 1 ? "disabled" : ""} title="${tt("Halaman sebelumnya", "Previous page")}" aria-label="${tt("Halaman sebelumnya", "Previous page")}"><i class="bi bi-chevron-left" aria-hidden="true"></i></button>
      <div class="page-numbers">${tombolHal}</div>
      <button type="button" class="page-nav" id="dnPageNext" ${docNumPage >= totalHal ? "disabled" : ""} title="${tt("Halaman berikutnya", "Next page")}" aria-label="${tt("Halaman berikutnya", "Next page")}"><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
    </div>
    <div class="pagination-size">
      <label for="dnPageSize">${tt("Per halaman", "Per page")}</label>
      <select id="dnPageSize">
        ${[5, 10, 20, 50, 100]
          .map(
            (n) =>
              `<option value="${n}" ${n === docNumPageSize ? "selected" : ""}>${n}</option>`,
          )
          .join("")}
      </select>
    </div>`;
}

// Satu pendengar untuk seluruh bilah — isinya dirender ulang tiap kali
$("#docNumPagination")?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-dnpage], #dnPagePrev, #dnPageNext");
  if (!btn || btn.disabled) return;
  if (btn.dataset.dnpage) docNumPage = parseInt(btn.dataset.dnpage, 10);
  else if (btn.id === "dnPagePrev") docNumPage = Math.max(1, docNumPage - 1);
  else docNumPage += 1;
  renderDocNumHistory();
});
$("#docNumPagination")?.addEventListener("change", (e) => {
  if (e.target.id !== "dnPageSize") return;
  docNumPageSize = parseInt(e.target.value, 10) || 10;
  docNumPage = 1; // jumlah baris berubah -> nomor halaman lama tidak lagi bermakna
  renderDocNumHistory();
});

/* HAPUS SATU NOMOR */
$("#docNumHistory")?.addEventListener("click", (e) => {
  const ubah = e.target.closest("[data-edit-num]");
  if (ubah) {
    mulaiUbahDocNum(ubah.dataset.editNum);
    return;
  }
  const detail = e.target.closest("[data-detail-num]");
  if (detail) {
    // Melihat detail tidak mengubah apa pun — viewer pun boleh.
    tampilkanDetailNomor(detail.dataset.detailNum);
    return;
  }
  const cetak = e.target.closest("[data-print-sj]");
  if (cetak) {
    // Mencetak tidak mengubah apa pun, jadi viewer pun boleh.
    cetakSuratJalan(cetak.dataset.printSj);
    return;
  }
  const cetakFund = e.target.closest("[data-print-fund]");
  if (cetakFund) {
    cetakFundRequest(cetakFund.dataset.printFund);
    return;
  }
  const cetakPo = e.target.closest("[data-print-po]");
  if (cetakPo) {
    cetakPoPr(cetakPo.dataset.printPo);
    return;
  }
  const cetakPrBaris = e.target.closest("[data-print-pr]");
  if (cetakPrBaris) {
    cetakPr(cetakPrBaris.dataset.printPr);
    return;
  }
  const poDariPr = e.target.closest("[data-po-dari-pr]");
  if (poDariPr) {
    poBuatDariPr(poDariPr.dataset.poDariPr);
    return;
  }

  const cetakSurat = e.target.closest("[data-print-surat]");
  if (cetakSurat) {
    cetakSuratBc(cetakSurat.dataset.printSurat);
    return;
  }
  const wordSurat = e.target.closest("[data-word-surat]");
  if (wordSurat) {
    unduhSuratWord(wordSurat.dataset.wordSurat);
    return;
  }

  const cetakCi = e.target.closest("[data-print-cipl]");
  if (cetakCi) {
    cetakCipl(cetakCi.dataset.printCipl);
    return;
  }
  const xlsCi = e.target.closest("[data-xls-cipl]");
  if (xlsCi) {
    unduhCiplExcel(xlsCi.dataset.xlsCipl);
    return;
  }
  // Name Plate & Berat: halaman sendiri -- semua yang boleh melihat riwayat boleh membukanya (Simpan khusus EXIM)
  const namePlate = e.target.closest("[data-name-plate]");
  if (namePlate) {
    location.hash = "#/nameplate/" + encodeURIComponent(namePlate.dataset.namePlate);
    return;
  }
  if (e.target.closest("[data-del-num]") && !requireEdit()) return;
  const btn = e.target.closest("[data-del-num]");
  if (!btn) return;
  const id = btn.dataset.delNum;
  const label = btn.dataset.numLabel || tt("nomor ini", "this number");
  showConfirm(
    {
      teks: tt("Nomor ini dihapus beserta seluruh isiannya.", "This number is deleted together with everything filled in for it."),
      rincian: [[tt("Nomor", "Number"), label]],
      catatan: tt("Kalau ini nomor terakhir, nomornya dipakai lagi pada penerbitan berikutnya.", "If this is the latest number, the next one issued uses it again."),
      permanen: true,
    },
    async () => {
      btn.disabled = true;
      try {
        const { error } = await supabaseClient.rpc("delete_document_number", {
          p_id: id,
        });
        if (error) throw error;
        // Surat: foto lampirannya di Storage ikut dibuang (surat-bc-foto.js)
        const barisHapus = (docNumHistoryRows || []).find((x) => String(x.id) === String(id));
        if (barisHapus && barisHapus.doc_type === "letter" && typeof suratHapusFotoRow === "function") suratHapusFotoRow(barisHapus);
        if (typeof suratPilihan !== "undefined") suratPilihan.delete(String(id));
        dnSimpananBersih();
        if (docNumActiveTab === "do") nopolMuat();
        showToast(t("w.nomor.dihapus", { label }), "success");
        refreshDocNumPreview(docNumActiveTab);
        renderDocNumHistory();
      } catch (err) {
        console.error(err);
        btn.disabled = false;
        showToast(
          t("w.gagal.menghapus.err", { err: sebabGalat(err) }),
          "danger",
        );
      }
    },
    { title: tt("Hapus Nomor?", "Delete Number?"), confirmText: tt("Hapus Nomor", "Delete Number"), icon: "bi-trash3" },
  );
});

/* ---------- tab ---------- */

/* Jenis dokumennya sebagai menu kartu, seperti di Cek Dokumen
   (ui/menu-kartu.js; 29 Des 2026). Dulu sederet tab yang di ponsel harus
   digeser. Jenis yang tertutup bagi peran ini tidak ditampilkan. */
const DN_MENU_KELOMPOK = { jual: ["Penjualan", "Sales"], beli: ["Pembelian", "Purchasing"], dana: ["Keuangan & Surat", "Finance & Letters"] };
const DN_MENU = {
  invoice: { kelompok: "jual", ikon: "bi-receipt", nama: ["Invoice", "Invoice"], ket: ["Export & Local Sale", "Export & Local Sale"] },
  do: { kelompok: "jual", ikon: "bi-truck", nama: ["Delivery Order", "Delivery Order"], ket: ["Surat Jalan", "Delivery Note"] },
  pr: { kelompok: "beli", ikon: "bi-clipboard-check", nama: ["PR", "PR"], ket: ["Purchase Request", "Purchase Request"] },
  po: { kelompok: "beli", ikon: "bi-cart3", nama: ["PO", "PO"], ket: ["Purchase Order", "Purchase Order"] },
  fund: { kelompok: "dana", ikon: "bi-cash-coin", nama: ["Pengajuan Dana", "Fund Request"], ket: ["Tagihan & Pajak", "Bills & Tax"] },
  letter: { kelompok: "dana", ikon: "bi-envelope-paper", nama: ["Surat", "Letter"], ket: ["Bea Cukai & Umum", "Customs & General"] },
};
const dnMenu = menuKartu($("#docNumTabs"), {
  kelompok: DN_MENU_KELOMPOK,
  butir: DN_MENU,
  data: "docnum-tab",
  label: ["Jenis dokumen", "Document type"],
  aktif: () => docNumActiveTab,
  pilih: showDocNumTab,
  boleh: dnTabBoleh,
  // Jenis dokumen dipilih = mau mengisi: kursor langsung di isian kosong pertama
  sesudahKlik: () => fokusIsianPertama(docNumPanelEl(docNumActiveTab)),
});
dnMenu.gambar();

function showDocNumTab(key) {
  const panels = document.querySelectorAll("[data-docnum-panel]");

  // Kunci tidak dikenal (mis. tab lama yang sudah dihapus), atau tertutup bagi peran ini
  const active = dnTabBoleh(key) ? key : dnTabBawaan();
  /* Berpindah jenis dokumen menutup pop-up Ubah Isian yang masih
     terbuka (tanpa menyimpan) -- membiarkan dnEditingId hidup membuat
     simpanan berikutnya diam-diam menimpa nomor yang tadi dibuka. */
  if (typeof dnUbahSesi !== "undefined" && dnUbahSesi && active !== docNumActiveTab) batalUbahDocNum();
  /* Pindah jenis dokumen MELEPAS pilihan sub-tab riwayat: label seperti
     "Lokal" tidak ada di jenis lain, dan membiarkannya membuat riwayat
     tampil kosong tanpa alasan yang terlihat. */
  docNumHistorySub = null;
  // Jenis dokumen lain = data lain: kata kunci yang tertinggal hanya
  // membuat riwayatnya tampak kosong tanpa sebab yang terlihat.
  if (active !== docNumActiveTab) {
    docNumCari = "";
    const kotakCari = $("#docNumSearch");
    if (kotakCari) kotakCari.value = "";
    docNumSaringBayar = "";
    const pilihBayar = $("#docNumBayar");
    if (pilihBayar) pilihBayar.value = "";
    dnLepasRentang();
  }
  docNumActiveTab = active;
  // Centang surat di riwayat hanya berlaku di tab Surat (surat-bc-unduh.js)
  if (typeof suratPilihLepas === "function") suratPilihLepas(active);
  try {
    localStorage.setItem(DOCNUM_TAB_KEY, active);
  } catch (e) {
    /* Diabaikan: tab yang tidak terkenang cuma merepotkan sedikit,
       tidak sebanding dengan menggagalkan perpindahan tab. */
  }

  dnMenu.gambar();
  panels.forEach((p) =>
    p.classList.toggle("active", p.dataset.docnumPanel === active),
  );
  dnSelaraskanHakTampilan();

  $("#docNumResult").classList.add("d-none");
  $("#docNumHint").textContent = "";
  dnRelSalin();
  // Kotak "Aturan Doc No" & "Aturan No. Invoice" hanya milik Pengajuan Dana
  fundDocNoTampilkanKotak(active);
  if (typeof fundInvoiceTampilkanKotak === "function") fundInvoiceTampilkanKotak(active);

  // Tanggal dokumen default = hari ini, biar tidak perlu diketik tiap kali.
  const panel = docNumPanelEl(active);
  const tglEl = panel && panel.querySelector('[data-dn="docDate"]');
  if (tglEl && !tglEl.value) tglEl.value = todayISO();
  /* Isian bersyarat diselaraskan SETIAP kali panel dibuka. Tanpa ini
     panel tampil dengan keadaan HTML-nya: isian khusus Lokal (PO,
     Category Work, Total Packages, Item List) ikut muncul pada Surat Jalan
     Export sampai jenisnya diganti. */
  if (panel) syncDocNumConditional(panel);
  /* Label "Flight/Sail & Tanggal Tiba" ditulis dari JS (ikut moda dan
     bahasa). Tanpa disegarkan saat panel dibuka, form surat yang baru
     tampil dengan teks HTML-nya -- berbahasa Indonesia di mode Inggris. */
  if (active === "letter" && typeof suratPerbaruiLabelAngkut === "function") suratPerbaruiLabelAngkut(panel);
  // PO: seri nomor role-nya, Doc No bawaan bulan Tanggal PO, daftar PR untuk Linked PR
  if (active === "po" && typeof poSaatDibuka === "function") poSaatDibuka();
  // Surat Jalan: deret nomor peran ini
  if (active === "do" && typeof doTerapkanSeri === "function") {
    doTerapkanSeri();
    if (panel) syncDocNumConditional(panel);
  }
  // PR: departemen role-nya, Tenggat dari tanggal
  if (active === "pr" && typeof prSaatDibuka === "function") prSaatDibuka();
  // Pilihan Drafter / Pemohon dari akun ber-hak ubah (pemohon-akun.js; dibaca sekali)
  if (typeof pemohonMuat === "function") pemohonMuat();

  docNumPage = 1;
  refreshDocNumPreview(active);
  renderDocNumHistory();
}

/* Mengubah tanggal berarti mengubah periode penomoran (bulan/tahun di
   dalam nomor). Tidak berlaku di pop-up Ubah Isian: nomornya tetap, dan
   pratinjau & panel nomor urut di belakangnya milik draf pengajuan. */
document.querySelectorAll('[data-docnum-panel] [data-dn="docDate"]').forEach(
  (el) => {
    el.addEventListener("change", () => {
      if (!dnUbahSesi) refreshDocNumPreview(docNumActiveTab);
    });
  },
);
/* Mengganti sub-jenis berarti pindah DERET nomor: pratinjau, panel
   nomor urut, dan riwayatnya ikut dimuat ulang.

   `docNumHistorySub` dilepas supaya riwayat mengikuti form. Kalau
   dibiarkan, riwayat tetap menampilkan deret yang tadi dipilih lewat
   sub-tab padahal formnya sudah pindah -- dua penunjuk deret yang
   saling membantah di satu layar. */
document.querySelectorAll("[data-dn-subtype]").forEach((el) => {
  el.addEventListener("change", () => {
    if (dnUbahSesi) return; // dikunci selama diubah; berjaga-jaga
    docNumPage = 1;
    docNumHistorySub = null;
    refreshDocNumPreview(docNumActiveTab);
    renderDocNumHistory();
  });
});

$("#btnDocNumSubmit")?.addEventListener("click", () => {
  if (!dnPeriksaHakUbah(docNumActiveTab)) return;
  submitDocNumRequest();
});
$("#btnDnEditSimpan")?.addEventListener("click", () => {
  if (!dnPeriksaHakUbah(dnUbahSesi ? dnUbahSesi.tab : docNumActiveTab)) return;
  simpanUbahDocNum();
});
$("#btnDocNumReset")?.addEventListener("click", () => {
  resetDocNumForm(docNumActiveTab);
  $("#docNumResult").classList.add("d-none");
  $("#docNumHint").textContent = "";
});
document.addEventListener("click", (e) => {
  if (!e.target.closest || !e.target.closest("[data-dn-segarkan]")) return;
  refreshDocNumPreview(docNumActiveTab);
  // Muat Ulang = minta yang terbaru dari database: simpanan dilewati & dikosongkan
  dnSimpananBersih();
  renderDocNumHistory({ segar: true });
});
$("#btnCopyDocNum")?.addEventListener("click", async () => {
  const nomor = $("#docNumResultNumber").textContent.trim();
  if (!nomor || nomor === "—") return;
  const ok = await copyToClipboard(nomor);
  showToast(ok ? t("z.nomor.disalin") : t("z.gagal.menyalin.nomor"), ok ? "success" : "danger");
});

/* Kotak Detail Pengajuan Nomor ("Lihat seluruh isian") ada di
   js/features/docnum-detail.js. */

/* Ketikan di kotak cari: ditunda 250ms supaya tiap huruf tidak
   memanggil database (kata kunci yang pernah dicari langsung dari
   simpanan). Di tab Summary datanya sudah termuat semua, jadi
   cukup menyaring ulang di tempat -- tanpa memuat ulang. */
let dnCariTunda = null;
function dnCariJalankan(nilai) {
  docNumCari = String(nilai || "").trim();
  const khusus = dnTabKhusus();
  if (khusus) {
    khusus.gambarUlang();
    return;
  }
  docNumPage = 1;
  renderDocNumHistory();
}
document.addEventListener("input", (e) => {
  if (!e.target || e.target.id !== "docNumSearch") return;
  clearTimeout(dnCariTunda);
  /* Tanpa jeda: kotak dikosongkan (kembali ke daftar biasa -- biasanya
     sudah di simpanan) atau kata kuncinya sudah pernah dicari. */
  const kata = e.target.value.trim();
  const segera = !kata || dnDenganKeadaan({ cari: kata, hal: 1 }, () => !!dnSimpananAmbil(dnKunciRiwayat()));
  dnCariTunda = setTimeout(() => dnCariJalankan(e.target.value), segera ? 0 : 250);
});
// Enter di kotak cari: dicari SEKARANG, tanpa menunggu jeda ketikan
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || !e.target || e.target.id !== "docNumSearch" || e.isComposing) return;
  e.preventDefault();
  clearTimeout(dnCariTunda);
  dnCariJalankan(e.target.value);
});

document.addEventListener("change", (e) => {
  if (!e.target || e.target.id !== "docNumBayar") return;
  docNumSaringBayar = e.target.value;
  docNumPage = 1;
  renderDocNumHistory();
});

/* ------------------------------------------------------------------
   PEMBARUAN REALTIME (js/data/realtime.js)

   Nomor yang diterbitkan, diubah, atau dihapus pengguna lain:
     - salinan daftar Pengajuan Dana di memori (tanda "sudah diajukan",
       Summary, Report, biaya per kiriman) dipasangi barisnya -- tanpa
       memuat ulang seluruh pengajuan;
     - TANDA "SUDAH DIAJUKAN" di form Pengajuan Dana dihitung ulang
       seketika: invoice yang baru saja diajukan orang lain langsung
       merah, sebelum Ajukan ditekan (Ajukan tetap memeriksa database,
       dan pemicu database tetap penjaga terakhir);
     - halaman Nomor Dokumen yang sedang dilihat menggambar ulang riwayat
       jenis yang terkena diam-diam, dan membaca ulang "nomor berikutnya";
     - pop-up Ubah isian / Detail yang sedang membuka nomor itu ikut tahu.
------------------------------------------------------------------ */
const dnRtKabar = new Map(); // String(id) -> kabar terakhir
/* Nomor yang baru diterbitkan tab ini (nomor -> waktu): kabar INSERT-nya
   hanya gema -- riwayat & pratinjaunya sudah diperbarui saat terbit. */
const dnNomorSendiri = new Map();
const dnGemaSendiri = (x) => {
  if (!x.baris || x.kabar.jenis !== "INSERT") return false;
  const pada = dnNomorSendiri.get(x.baris.doc_number);
  if (pada == null) return false;
  dnNomorSendiri.delete(x.baris.doc_number);
  return Date.now() - pada < RT_JEDA.tulisSendiri;
};
let dnRtSambung = false;
let dnRtTunda = null;
let dnRtTundaSeri = null;
const dnRtHalamanTampil = () => document.documentElement.dataset.halaman === "docnum";
const dnRtBarisDana = (r) => ({ id: r.id, doc_number: r.doc_number, doc_date: r.doc_date, payload: r.payload || {} });

if (typeof realtimeDaftar === "function") {
  realtimeDaftar("document_numbers", (k) => {
    if (k.jenis === "SAMBUNG") dnRtSambung = true;
    else if (k.id != null) dnRtKabar.set(String(k.id), k);
    else return;
    clearTimeout(dnRtTunda);
    dnRtTunda = setTimeout(dnRtProses, RT_JEDA.umum);
  });
  /* Nomor urut berubah (nomor terbit, Atur Nomor Urut): "nomor berikutnya"
     LANGSUNG dari kabarnya bila barisnya utuh & jenis-serinya yang sedang
     tampil -- tanpa membaca database; selain itu dibaca ulang. */
  realtimeDaftar("document_number_counters", (k) => {
    if (!dnRtHalamanTampil()) return;
    const jenis = resolveDocNumType(docNumActiveTab);
    const baru = k && k.utuh ? k.baru : null;
    if (baru && baru.doc_type === jenis.deret && docNumSeries[jenis.deret] != null && String(baru.period_key) === String(docNumSeries[jenis.deret]) && baru.last_seq != null) {
      clearTimeout(dnRtTundaSeri);
      dnTampilkanNomorBerikut(docNumActiveTab, jenis, baru.period_key, baru.last_seq);
      return;
    }
    clearTimeout(dnRtTundaSeri);
    dnRtTundaSeri = setTimeout(() => refreshDocNumPreview(docNumActiveTab, { diam: true }), RT_JEDA.umum);
  });
}

// Baris lengkap yang dikabarkan; kabar yang terpotong (baris sangat besar) diambil ulang dari database
async function dnRtBaris(k) {
  if (k.jenis === "DELETE") return null;
  if (k.utuh && k.baru && k.baru.doc_type) return k.baru;
  const { data, error } = await supabaseClient
    .from("document_numbers")
    .select("id, doc_type, doc_number, doc_date, requester, department, seq, payload, created_at")
    .eq("id", k.id)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}

async function dnRtProses() {
  const kabar = [...dnRtKabar.values()];
  dnRtKabar.clear();
  const sambung = dnRtSambung;
  dnRtSambung = false;

  /* 1. Salinan di memori. Sambung ulang: kabar selama terputus hilang --
        salinannya dilupakan, dimuat ulang saat dipakai berikutnya. */
  if (sambung && typeof bkLupakan === "function") bkLupakan();
  const terkena = []; // { id, docType, baris, kabar }
  for (const k of kabar) {
    let baris;
    try {
      baris = await dnRtBaris(k);
    } catch (e) {
      console.error(e);
      if (typeof bkLupakan === "function") bkLupakan();
      continue;
    }
    const docType = baris ? baris.doc_type : null; // kabar hapus: jenisnya tidak diketahui
    const dana = docType === "fund" ? dnRtBarisDana(baris) : null;
    if (typeof bkTerapkanBaris === "function") bkTerapkanBaris(k.id, dana);
    if (typeof fsumTerapkanBaris === "function") fsumTerapkanBaris(k.id, dana);
    if (typeof lapTerapkanBaris === "function") lapTerapkanBaris(k.id, baris ? dnRtBarisDana(baris) : null, docType);
    terkena.push({ id: k.id, docType, baris, kabar: k });
  }
  if (!sambung && !terkena.length) return;
  // Daftar Linked PR form PO (po-form.js): PR / PO berubah -> dibaca ulang saat dipakai berikutnya
  if (typeof poPrBasi === "function" && (sambung || terkena.some((x) => !x.docType || x.docType === "pr" || dnJenisPo(x.docType)))) poPrBasi();
  // Surat jalan berubah: No. Kendaraan jadwal yang ditautkan (nopol-jadwal.js)
  if (sambung || terkena.some((x) => !x.docType || x.docType.startsWith("do"))) nopolMuat();
  /* Ada nomor yang berubah (atau kabar selama terputus hilang): halaman
     riwayat di simpanan tidak lagi bisa dipercaya -- ditandai basi, hanya
     jenis yang terkena (kabar hapus tak berjenis / sambung ulang: semua).
     Summary & Report sudah dipasangi barisnya di atas -- cukup halaman
     riwayatnya (lunak). */
  const jenisTerkena = sambung || terkena.some((x) => !x.docType) ? null : new Set(terkena.map((x) => x.docType));
  dnSimpananBersih(!sambung, jenisTerkena);
  const kenaDana = sambung || terkena.some((x) => x.docType === "fund" || x.docType == null);

  // 2. Biaya per kiriman di panel detail jadwal yang sedang terbuka
  if (kenaDana && typeof isDetailOpen === "function" && isDetailOpen() && typeof isiBiayaKiriman === "function" && typeof kirimanDenganId === "function") {
    const s = kirimanDenganId(currentDetailId);
    if (s) isiBiayaKiriman(s);
  }

  // 3. Pop-up Ubah isian yang sedang membuka nomor yang diubah / dihapus orang lain
  const ubahan = dnEditingId != null && terkena.find((x) => String(x.id) === String(dnEditingId) && !x.kabar.sendiri);
  if (ubahan) {
    dnTulisHint(
      ubahan.baris
        ? tt("Nomor ini baru saja diubah pengguna lain. Kalau disimpan, isian Anda yang dipakai. Untuk melihat versi terbarunya, tutup lalu buka lagi.",
            "Another user just changed this number. If you save, your entries are used. To see the latest version, close and reopen it.")
        : tt("Nomor ini baru saja dihapus pengguna lain, jadi perubahannya tidak bisa disimpan.",
            "Another user just deleted this number, so your changes can't be saved."),
      !ubahan.baris,
    );
  }

  // Halaman Banding Quotation yang sedang tampil: harga vendornya ikut
  if (kenaDana && typeof bqDanaBerubah === "function") bqDanaBerubah();

  // Halaman Name Plate & Berat yang sedang membuka nomor itu (name-plate-view.js)
  if (typeof npNomorBerubah === "function") terkena.forEach((x) => npNomorBerubah(x));

  if (!dnRtHalamanTampil()) return;

  // 4. Tanda "sudah diajukan" di form Pengajuan Dana -- dari salinan yang baru dipasangi
  if (kenaDana && typeof docNumPanelEl === "function") {
    const panel = docNumPanelEl("fund");
    if (panel) dnPeriksaTagihanGandaLangsung(panel, sambung);
  }

  // 5. Riwayat jenis yang sedang dilihat & nomor berikutnya (gema nomor terbitan tab ini dilewati)
  const lain = terkena.filter((x) => !dnGemaSendiri(x));
  const tabKena =
    sambung ||
    lain.some((x) =>
      x.docType
        ? docNumTabKeyFor(x.docType) === docNumActiveTab
        : (docNumHistoryRows || []).some((r) => String(r.id) === String(x.id)) || docNumActiveTab === "fund",
    );
  if (!tabKena) return;
  const box = $("#docNumHistory");
  const gambar = () => (sambung ? renderDocNumHistory() : renderDocNumHistory({ diam: true }));
  await (typeof realtimeGambarUlang === "function" ? realtimeGambarUlang(box, gambar) : gambar());
  if (sambung || terkena.some((x) => x.kabar.jenis !== "UPDATE")) refreshDocNumPreview(docNumActiveTab, { diam: true });
  // Detail nomor yang sedang terbuka ikut isi terbarunya
  if (typeof dndSegarkan === "function") terkena.forEach((x) => dndSegarkan(x.id, !x.baris));
}

/* ==================================================================
   DESAIN PETA LAUT: TAMPILAN AJUKAN / RIWAYAT, PENGATURAN NOMOR, REL

   Ajukan  = form jenis yang aktif + rel penerbitan di kanannya (di
             ponsel: bilah nomor & tombol Terbitkan menempel di bawah).
   Riwayat = seluruh nomor terbit, selebar halaman (komponen riwayat
             yang sama, renderDocNumHistory).
   Pengaturan Nomor (Atur Nomor Urut & aturan Doc No / No. Invoice) di
   kotak dialog, dibuka tombol gerigi di tiket Nomor Berikutnya: jarang
   diubah, dan form di belakangnya tetap di tempatnya (24 Des 2026; dulu
   di bawah form, tertimpa rel penerbitan di jendela sempit).
   Hanya kelas di #viewDocNum yang berubah; tidak ada yang digambar ulang.
   ================================================================== */
function dnAturTampilan(tampilan) {
  const halaman = document.getElementById("viewDocNum");
  if (!halaman) return;
  const riwayat = tampilan === "riwayat";
  halaman.classList.toggle("dn-lihat-riwayat", riwayat);
  document.querySelectorAll(".dn-tampilan [data-dn-tampilan]").forEach((b) => {
    const nyala = b.dataset.dnTampilan === (riwayat ? "riwayat" : "ajukan");
    b.classList.toggle("active", nyala);
    b.setAttribute("aria-pressed", String(nyala));
  });
}
/* Jenis dokumen, tampilan & halaman riwayatnya -- diingat ui/jejak.js dan
   dipasang lagi saat pengguna kembali ke halaman ini (showDocNumView sudah
   membuka jenisnya). Mis. sesudah Name Plate: riwayat invoice halaman 3 lagi. */
function dnKeadaan() {
  return { tab: docNumActiveTab, riwayat: $("#viewDocNum").classList.contains("dn-lihat-riwayat"), sub: docNumHistorySub, hal: docNumPage };
}
function dnPulihkan(k) {
  if (bolehUbahDocNum(docNumActiveTab)) dnAturTampilan(k.riwayat ? "riwayat" : "ajukan");
  if (k.sub === docNumHistorySub && k.hal === docNumPage) return;
  docNumHistorySub = k.sub;
  docNumPage = k.hal;
  renderDocNumHistory();
}
/* TAMPILAN MENURUT HAK PERAN. Tab yang tidak boleh diajukan peran ini
   (bolehUbahDocNum: Finance & Marketing di tab mana pun) langsung tampil
   sebagai RIWAYAT, dan pengalih Ajukan / Riwayat disembunyikan
   (.dn-hanya-riwayat) -- dulu tampilan Ajukan-nya kosong melompong,
   hanya rel "Nomor Berikutnya". Kembali ke tab yang boleh diajukan
   (peran campuran) = kembali ke Ajukan, kecuali Riwayat dipilih sendiri.
   Dipanggil showDocNumTab tiap tab dibuka / halaman ditampilkan. */
function dnSelaraskanHakTampilan() {
  const halaman = document.getElementById("viewDocNum");
  if (!halaman) return;
  const hanyaRiwayat = !bolehUbahDocNum(docNumActiveTab);
  const tadinyaDipaksa = halaman.classList.contains("dn-hanya-riwayat");
  halaman.classList.toggle("dn-hanya-riwayat", hanyaRiwayat);
  if (hanyaRiwayat) {
    dnAturPengaturan(false);
    dnAturTampilan("riwayat");
  } else if (tadinyaDipaksa) {
    dnAturTampilan("ajukan");
  }
}
function dnAturPengaturan(buka) {
  const kotak = document.getElementById("dnAturModal");
  if (buka) bootstrap.Modal.getOrCreateInstance(kotak).show();
  else if (kotak.classList.contains("show")) bootstrap.Modal.getInstance(kotak).hide();
}
document.addEventListener("click", (e) => {
  const pilih = e.target.closest && e.target.closest("[data-dn-tampilan]");
  if (pilih) {
    dnAturTampilan(pilih.dataset.dnTampilan);
    return;
  }
  if (e.target.closest && e.target.closest("#btnDnPengaturan")) dnAturPengaturan(true);
});

/* Ctrl + H di halaman Nomor Dokumen = tampilan RIWAYAT; ditekan lagi =
   kembali ke Ajukan. Tombol Control yang sesungguhnya, juga di Mac (⌘H
   menyembunyikan peramban dan tidak pernah sampai ke halaman). Riwayat
   penjelajahan peramban (Ctrl+H bawaan) tidak ikut terbuka di halaman ini.
   Berlaku juga selagi mengetik di form; tidak saat kotak dialog / Cari
   Cepat terbuka, dan tombol yang ditahan tidak berkedip bolak-balik.

   Fokus tidak dibiarkan hilang bersama bagian yang disembunyikan: ke
   Riwayat -> kotak cari riwayat (langsung bisa mengetik kata kunci);
   kembali ke Ajukan -> isian kosong pertama form jenis yang aktif, seperti
   saat halaman dibuka. */
function dnPintasanRiwayat(e) {
  if (!e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || (e.key !== "h" && e.key !== "H")) return;
  if (document.documentElement.dataset.halaman !== "docnum") return;
  const halaman = document.getElementById("viewDocNum");
  if (!halaman || halaman.classList.contains("d-none")) return;
  e.preventDefault();
  if (e.repeat || e.isComposing) return;
  if (document.querySelector(".modal.show") || (typeof isCmdkOpen === "function" && isCmdkOpen())) return;
  // Peran tanpa hak mengajukan: hanya ada Riwayat -- Ctrl + H cukup ke kotak cari
  const keRiwayat = halaman.classList.contains("dn-hanya-riwayat") || !halaman.classList.contains("dn-lihat-riwayat");
  dnAturTampilan(keRiwayat ? "riwayat" : "ajukan");
  if (keRiwayat) {
    const cari = document.getElementById("docNumSearch");
    if (cari && bisaDiisi(cari)) fokuskan(cari, { tanpaGulir: true });
    else fokuskan(document.querySelector('.dn-tampilan [data-dn-tampilan="riwayat"]'), { tanpaGulir: true });
  } else if (!fokusIsianPertama(docNumPanelEl(docNumActiveTab), { tanpaGulir: true })) {
    fokuskan(document.querySelector('.dn-tampilan [data-dn-tampilan="ajukan"]'), { tanpaGulir: true });
  }
}
document.addEventListener("keydown", dnPintasanRiwayat);

/* "Nomor Berikutnya" di rel = salinan pratinjau di kepala panel jenis
   yang aktif ([data-dn-preview]); diikuti lewat pengamat DOM, jadi
   semua jalur yang memperbaruinya (bacaan database, nomor baru terbit,
   realtime, Atur Nomor Urut) ikut tanpa disentuh satu per satu. */
function dnRelSalin() {
  const tujuan = document.getElementById("dnRelNomor");
  if (!tujuan) return;
  const sumber = document.querySelector(`[data-dn-preview="${docNumActiveTab}"]`);
  const teks = (sumber ? sumber.textContent.trim() : "") || "\u2014";
  if (tujuan.textContent === teks) return;
  /* Satu baris (dnPasSatuBaris); pindah baris -- hanya bila hurufnya sudah
     sekecil-kecilnya -- sesudah "/" & "-", tidak di tengah angka. */
  tujuan.textContent = teks;
  dnPasSatuBaris(tujuan);
}
(function pasangRelSalin() {
  if (typeof MutationObserver !== "function") return;
  const amati = new MutationObserver(dnRelSalin);
  document.querySelectorAll("[data-dn-preview]").forEach((el) =>
    amati.observe(el, { childList: true, characterData: true, subtree: true }),
  );
})();

/* Empat nomor terakhir jenis (& sub-tab riwayat) yang aktif. */
function dnRelTerakhirGambar(rows, jenis) {
  const box = document.getElementById("dnTerakhir");
  if (!box) return;
  if (!rows.length) {
    box.innerHTML = `<li class="dn-terakhir-kosong">${escapeHtml(tt("Belum Ada Nomor yang Terbit.", "No Numbers Issued Yet."))}</li>`;
    return;
  }
  box.innerHTML = rows
    .map((r) => {
      const p = r.payload || {};
      // Urutan yang sama dengan kolom Keterangan riwayat (Pengajuan Dana: vendor dulu; PO & PR: supplier)
      const ket = (jenis.key === "fund" ? p.payee : "") || p.customer || p.receiver || p.payee || p.recipient || p.poPenjualNama || p.prPemasok || p.subject || p.notes || "";
      return `<li><b>${escapeHtml(r.doc_number)}</b><span class="dn-terakhir-tgl">${escapeHtml(fmtDate(r.doc_date))}</span>${
        ket ? `<span class="dn-terakhir-ket" title="${escapeAttr(String(ket))}">${escapeHtml(String(ket))}</span>` : ""
      }</li>`;
    })
    .join("");
}
