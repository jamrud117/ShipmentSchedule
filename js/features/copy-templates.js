"use strict";

/* COPY TEMPLATE PICKER — dropdown pilihan template di tombol Copy */

function rowsToClipboardText(rows) {
  return rows.map((cols) => cols.map(tsvField).join("\t")).join("\n");
}

/* Master di baris 1, House di baris 2. KALAU MASTER KOSONG, House naik */
function applyMasterHouseBL(rows, masterBL, houseBL, colIdx, totalCols, formatter) {
  const master = (masterBL || "").trim();
  const house = (houseBL || "").trim();
  if (!rows.length) return;

  if (!master) {
    if (house) rows[0][colIdx] = formatter.text(house);
    return;
  }

  rows[0][colIdx] = formatter.text(master);
  if (!house) return;
  if (rows.length >= 2) {
    rows[1][colIdx] = formatter.text(house);
  } else {
    const blankRow = new Array(totalCols).fill(formatter.blank);
    blankRow[colIdx] = formatter.text(house);
    rows.push(blankRow);
  }
}

/* KOLOM INVOICE SEMUA TEMPLAT SALIN: nomor tiap invoice di baris barang
   PERTAMA kelompok invoicenya, satu nomor per sel -- tidak pernah dua
   nomor bergaris baru dalam satu sel (kolomInvoiceSalin, helpers.js).
   Nomor yang tidak kebagian baris barang (invoicenya lebih banyak dari
   barangnya) mendapat baris tambahan berisi kolom itu saja. */
function tambahBarisInvoice(rows, invoiceBaris, colIdx, totalCols, formatter) {
  while (rows.length < invoiceBaris.length) {
    const blankRow = new Array(totalCols).fill(formatter.blank);
    blankRow[colIdx] = formatter.text(invoiceBaris[rows.length] || "");
    rows.push(blankRow);
  }
}

/* KOLOM "NO" DIBUANG SAAT DISALIN — TAPI HANYA SAAT DISALIN.

   Kolom itu selalu kosong di hasil salin, dan sel kosong yang ditempel
   ke Excel TETAP MENIMPA isi sel tujuan. Akibatnya penomoran dokumen
   yang sudah ada di sheet ikut terhapus setiap kali menempel. Menggeser
   satu kolom ke kanan sebelum menempel bisa dilupakan; membuang
   kolomnya tidak bisa.

   JANGAN dibuang dari pembangun barisnya. Baris yang sama dipakai
   ulang oleh Bulk Excel (js/features/bulk-excel.js), dan di sana kolom
   NO justru DIISI nomor sungguhan — lalu dibaca balik lewat
   IMPORT_IDX.NO = 0 saat Bulk Import. Menghapusnya di hulu akan
   menggeser SELURUH indeks kolom di kedua arah itu. */
function tanpaKolomNo(rows) {
  return rows.map((cols) => cols.slice(1));
}

/* ALL IMPORT — buildExcelCopyRows() yang sudah ada, ditambah 1 kolom */
function buildAllImportCopyText(s) {
  const rows = buildExcelCopyRows(s, clipboardFormatter).map((cols) => [
    clipboardFormatter.blank, // kolom NO — diisi Bulk Excel, dibuang saat disalin
    ...cols,
  ]);
  return rowsToClipboardText(tanpaKolomNo(rows));
}

/* ALL EXPORT — 17 kolom (requirement E) */
const ALL_EXPORT_COLS = 18;
function buildAllExportCopyRows(s, formatter) {
  formatter = formatter || clipboardFormatter;
  const items = s.items || [];
  // Kolom yang hanya diisi di BARIS PERTAMA (data tingkat pengiriman); 14 NO. INVOICE per kelompok invoice
  const FIRST_ROW_ONLY_IDX = [1, 2, 3, 4, 5, 10, 11, 12, 15, 17];
  const invoiceBaris = kolomInvoiceSalin(s, items);

  const rows = items.map((it, idx) => {
    const cols = [
      formatter.blank, // 0  NO — dikosongkan
      // Kolom 1 "PENGIRIMAN DARI PABRIK" ADA di sheet tujuan Bgenius
      formatter.date(s.actual), // 1  PENGIRIMAN DARI PABRIK = tanggal Stuffing
      formatter.text(s.docNo), // 2  PEB
      formatter.date(s.docDate), // 3  PEB DATE
      formatter.text(s.noAju), // 4  AJU
      formatter.text(s.party), // 5  CONSIGNEE (BUYER NAME)
      formatter.text(it.hsCode), // 6  HS CODE
      formatter.text(itemDisplayName(it)), // 7  DESCRIPTION (kolom barang CEISA, kiri ke kanan)
      formatter.num(it.qty, 2), // 8  QTY
      formatter.num((Number(it.qty) || 0) * (Number(it.harga) || 0), 2), // 9 AMOUNT
      formatter.text(s.incoterm), // 10 INCOTERMS
      formatter.num(s.freight, 2), // 11 FREIGHT
      formatter.num(s.insurance, 2), // 12 INSURANCE
      formatter.blank, // 13 BL/AWB — diisi terpisah
      formatter.text(invoiceBaris[idx] || ""), // 14 NO. INVOICE -- invoice kelompok barang ini
      formatter.vessel(s), // 15 VESSEL NAME (salin: udara No Flight saja)
      formatter.text(it.package), // 16 PACKAGE — dimensi per barang
      formatter.text(s.notes), // 17 REMARK
    ];
    if (idx > 0) FIRST_ROW_ONLY_IDX.forEach((i) => (cols[i] = formatter.blank));
    return cols;
  });

  tambahBarisInvoice(rows, invoiceBaris, 14, ALL_EXPORT_COLS, formatter);
  applyMasterHouseBL(rows, s.masterBL, s.houseBL, 13, ALL_EXPORT_COLS, formatter);
  return rows;
}
function buildAllExportCopyText(s) {
  return rowsToClipboardText(tanpaKolomNo(buildAllExportCopyRows(s, clipboardFormatter)));
}

/* ETD & ETA DI SEMUA TEMPLATE SALIN = TANGGAL TERBARU.

   effectiveEtd/Eta(): kalau jadwalnya pernah dimundurkan (Update ETD /
   Update ETA di kotak Tanggal Update Delay terisi), yang disalin tanggal
   update itu; kalau tidak, jadwal awalnya. Aturan yang sama sudah
   dipakai Report dan tampilan kartu -- template yang ditempel ke laporan
   harian tidak boleh melaporkan jadwal lama yang sudah diketahui
   meleset. Masing-masing berdiri sendiri: Update ETD saja yang terisi
   -> ETD terbaru, ETA tetap jadwal awalnya.

   Jadwal awalnya sendiri tidak diubah: tetap tersimpan di kolom etd/eta
   dan tetap terlihat lewat tombol pensil. */

/* DAILY IMPORT — 25 kolom (requirement E) */
const DAILY_IMPORT_COLS = 25;
/* Qty + satuan digabung jadi satu sel: "25 PCS".

   Di Daily Import/Export kolom QTY berdiri sendiri tanpa kolom satuan,
   jadi angka telanjang membuat 25 SET dan 25 PCS terbaca sama padahal
   maknanya jauh berbeda. Satuannya ditempel di belakang angka yang
   sudah diformat. */
function qtyDenganSatuan(it, formatter) {
  const angka = formatter.num(it.qty, 2);
  const satuan = (it.satuan || "").toString().trim();
  if (!satuan) return angka;
  return `${angka} ${satuan}`;
}

/* KOLOM LCL/FCL: kiriman UDARA ditulis "LCL". Form jadwal udara tidak
   punya isian Jenis Muatan (muatanKiriman() kosong), tetapi laporan
   harian mencatat kargo udara sebagai LCL -- kolomnya tidak dibiarkan
   bolong. Laut tetap isian FCL / LCL-nya. Sheet DAILY IMPORT di berkas
   Bulk Excel ikut (tidak dibaca balik Bulk Import). */
function muatanDailyImport(s) {
  return s && s.transport === "udara" ? "LCL" : muatanKiriman(s);
}

function buildDailyImportCopyRows(s, formatter) {
  formatter = formatter || clipboardFormatter;
  const items = s.items || [];
  /* BRUTO (kolom 9, dipakai sebagai "KGS") = TOTAL BRUTO se-pengiriman,
     langsung -- jumlah Bruto semua barang (computeCustoms(),
     core/customs.js). Dulu Netto didahulukan kalau terisi di semua
     barang; kolom ini memang kolom BRUTO, jadi isinya Bruto.

     Total se-PENGIRIMAN, bukan berat barang per baris -- makanya ikut
     masuk FIRST_ROW_ONLY_IDX di bawah, sebaris dengan field level-
     pengiriman lain (SPPB, AJU, dst.): sekali tampil di baris pertama,
     bukan diulang di semua baris. */
  const totalKgs = computeCustoms(s).totalBruto;
  // 12 INVOICE tidak di sini: per kelompok invoice (tambahBarisInvoice)
  const FIRST_ROW_ONLY_IDX = [
    1, 2, 3, 4, 5, 6, 9, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24,
  ];
  const invoiceBaris = kolomInvoiceSalin(s, items);

  const rows = items.map((it, idx) => {
    const cols = [
      formatter.blank, // 0  NO.
      formatter.text(s.docNo), // 1  SPPB
      formatter.date(s.docDate), // 2  SPPB DATE
      formatter.text(s.noAju), // 3  AJU
      formatter.text(statusTemplateValue(s.status)), // 4  STATUS
      formatter.text(s.destination), // 5  PELABUHAN / TERMINAL
      formatter.text(s.party), // 6  SHIPPER
      formatter.text(itemDisplayName(it)), // 7  GOODS DESCRIPTION (kolom barang CEISA, kiri ke kanan)
      qtyDenganSatuan(it, formatter), // 8  QTY (+ satuan)
      formatter.num(totalKgs, 2), // 9  BRUTO / KGS (Total Bruto se-pengiriman)
      formatter.blank, // 10 BL/AWB — diisi terpisah
      formatter.blank, // 11 SHIPPER DOC — tidak ada field-nya
      formatter.text(invoiceBaris[idx] || ""), // 12 INVOICE -- invoice kelompok barang ini
      formatter.vessel(s), // 13 VESSEL NAME (salin: udara No Flight saja)
      formatter.text(s.forwarder), // 14 FORWARDER
      formatter.date(effectiveEtd(s)), // 15 ETD (terbaru, lihat di atas)
      formatter.date(effectiveEta(s)), // 16 ETA (terbaru)
      formatter.date(s.actual), // 17 ESTIMATE DELIVERY
      formatter.date(s.factoryDate), // 18 IN FACTORY DATE
      formatter.text(s.factoryTime), // 19 IN FACTORY TIME
      formatter.text(muatanDailyImport(s)), // 20 LCL/FCL (udara: LCL)
      formatter.text(kontainerKiriman(s)), // 21 CONTAINER (udara: kosong)
      formatter.text(nopolJadwal(s)), // 22 NO. POL — nomor kendaraan
      formatter.text(s.incoterm), // 23 INCOTERM
      formatter.text(s.notes), // 24 NOTES
    ];
    if (idx > 0) FIRST_ROW_ONLY_IDX.forEach((i) => (cols[i] = formatter.blank));
    return cols;
  });

  tambahBarisInvoice(rows, invoiceBaris, 12, DAILY_IMPORT_COLS, formatter);
  applyMasterHouseBL(rows, s.masterBL, s.houseBL, 10, DAILY_IMPORT_COLS, formatter);
  return rows;
}

/* DAILY EXPORT — 19 kolom (urutan mengikuti berkas format aslinya */
const DAILY_EXPORT_COLS = 19;
function buildDailyExportCopyRows(s, formatter) {
  formatter = formatter || clipboardFormatter;
  const items = s.items || [];
  // 12 INVOICE tidak di sini: per kelompok invoice (tambahBarisInvoice)
  const FIRST_ROW_ONLY_IDX = [1, 2, 3, 4, 5, 6, 13, 14, 15, 16, 17, 18];
  const invoiceBaris = kolomInvoiceSalin(s, items);

  const rows = items.map((it, idx) => {
    const cols = [
      formatter.blank, // 0  NO
      formatter.text(s.docNo), // 1  PEB
      formatter.date(s.docDate), // 2  PEB DATE
      formatter.text(s.noAju), // 3  AJU
      formatter.text(statusTemplateValue(s.status)), // 4  STATUS
      formatter.text(s.origin), // 5  PELABUHAN MUAT
      formatter.text(s.party), // 6  CUSTOMER
      formatter.text(itemDisplayName(it)), // 7  ITEM NAME (kolom barang CEISA, kiri ke kanan)
      qtyDenganSatuan(it, formatter), // 8  QTY (+ satuan)
      formatter.num(it.bruto, 2), // 9  GROSS WEIGHT
      formatter.blank, // 10 BL/AWB — diisi terpisah
      formatter.blank, // 11 SHIPPER DOC
      formatter.text(invoiceBaris[idx] || ""), // 12 INVOICE -- invoice kelompok barang ini
      formatter.vessel(s), // 13 VESSEL NAME (salin: udara No Flight saja)
      formatter.text(s.forwarder), // 14 FORWARDER
      formatter.date(effectiveEtd(s)), // 15 ETD (terbaru)
      formatter.date(effectiveEta(s)), // 16 ETA (terbaru)
      formatter.text(s.incoterm), // 17 INCOTERM
      formatter.text(s.notes), // 18 NOTES
    ];
    if (idx > 0) FIRST_ROW_ONLY_IDX.forEach((i) => (cols[i] = formatter.blank));
    return cols;
  });

  tambahBarisInvoice(rows, invoiceBaris, 12, DAILY_EXPORT_COLS, formatter);
  applyMasterHouseBL(rows, s.masterBL, s.houseBL, 10, DAILY_EXPORT_COLS, formatter);
  return rows;
}

/* INFO BARANG BARU — pesan siap kirim ke tim saat ada kiriman IMPORT
   baru, dibuat dari satu Card (bukan agregat seperti Report). Daftar
   barang ikut urutan Daftar Barang di Card itu, TANPA di-dedupe
   (reportItemNames() menyatukan nama kembar). Tiga
   tanggalnya dari Card yang sama: ETD & ETA terbaru (effectiveEtd/Eta,
   lihat catatan di atas DAILY IMPORT), dan "Estimasi sampai
   pabrik" = kolom Estimasi Delivery (field `actual` -- sama seperti
   dipakai Report untuk arti yang sama, lihat reportDetailPairs()). */
function buildImportAnnouncementText(s) {
  const daftarBarang = (s.items || [])
    .map((it) => itemDisplayName(it))
    .filter(Boolean);
  if (!daftarBarang.length) return "";
  return [
    "Dear Team,",
    "",
    `Akan ada barang import baru nomor invoice ${s.invoice || ""}`,
    "",
    daftarBarang.map((nama) => `* ${nama}`).join("\n"),
    "",
    "",
    `ETD : ${fmtDate(effectiveEtd(s))}, ETA : ${fmtDate(effectiveEta(s))}, Estimasi sampai pabrik : ${fmtDate(s.actual)}`,
  ].join("\n");
}

/* PERMINTAAN INSPEKSI: email ke Quality Team untuk satu kiriman IMPORT.
   Tanggalnya In Factory (`factoryDate`); selama belum diisi memakai
   Est. Delivery (`actual`) dan ditulis sebagai estimasi. */
function buildInspectionRequestText(s) {
  const daftarBarang = (s.items || [])
    .map((it) => itemDisplayName(it))
    .filter(Boolean);
  if (!daftarBarang.length) return "";
  return [
    "Dear Quality Team,",
    "",
    "Mohon bantuannya untuk melakukan inspeksi kedatangan barang import berikut:",
    "",
    s.factoryDate
      ? `Tanggal kedatangan : ${fmtDate(s.factoryDate)}`
      : `Estimasi kedatangan : ${fmtDate(s.actual)}`,
    `Nomor invoice : ${s.invoice || "-"}`,
    "Nama barang :",
    ...daftarBarang.map((nama) => `* ${nama}`),
    "",
    "Terima kasih atas bantuannya.",
  ].join("\n");
}

/* REPORT — ringkasan SEMUA jadwal (Import + Export) yang belum selesai */

// Nama barang untuk Report: HANYA barang PERTAMA (sesuai permintaan)
function reportItemNames(s) {
  const seen = new Set();
  const out = [];
  (s.items || []).forEach((it) => {
    // Nama lengkap (Uraian + Tipe/Ukuran, dst.) supaya dua ukuran beda dari
    // Uraian yang sama (mis. "TYRE MOLD TREAD ONLY" 235/55R20 vs 195/65R15)
    // tidak ke-dedupe jadi satu baris seolah barang yang persis sama.
    const nama = itemDisplayName(it);
    if (!nama) return;
    const key = nama.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(nama);
  });
  return out;
}


/* MODE DI REPORT: kiriman udara ditulis bersama bukunya -- "Air Import" /
   "Air Export"; laut jenis muatannya (FCL / LCL). Kedua buku memuatnya. */
function modeReport(s, mode) {
  if (jadwalLokal(s)) return "Local Sale";
  if (s.transport === "udara") return mode === "export" ? "Air Export" : "Air Import";
  return dispVal(muatanKiriman(s));
}

// Baris ke-2 & ke-3 tiap pengiriman
function reportDetailPairs(s, mode) {
  // Daftar DATAR berisi pasangan [label, nilai]
  if (mode === "export") {
    const pkg = extractLeadingNumber(s.package);
    return [
      ["Packages", pkg == null ? "0" : String(Math.round(pkg))],
      ["Mode", modeReport(s, "export")],
      /* effectiveEtd/Eta = tanggal TERBARU: pakai hasil update delay
         kalau ada, kalau tidak jatuh ke jadwal awal. Report dikirim
         supaya penerimanya tahu keadaan sekarang -- melaporkan jadwal
         lama yang sudah diketahui meleset justru menyesatkan. */
      ["ETD", fmtTanggalReport(effectiveEtd(s))],
      ["ETA", fmtTanggalReport(effectiveEta(s))],
      // Tanggal STUFFING, bukan ETD
      ["Estimated Stuffing", fmtTanggalReport(s.actual)],
    ];
  }
  /* Import: yang dilaporkan PERKIRAAN tiba di pabrik — kolom `actual`
     yang di buku ini berlabel "Est. Delivery".

     Sengaja BUKAN In Factory: kolom itu baru terisi setelah barangnya
     benar-benar masuk, sementara Report justru daftar yang BELUM tiba.
     Memakainya berarti kolom tanggalnya selalu kosong. */
  return [
    ["Incoterm", dispVal(s.incoterm)],
    ["Mode", modeReport(s, "import")],
    ["ETD", fmtTanggalReport(effectiveEtd(s))],
    ["ETA", fmtTanggalReport(effectiveEta(s))],
    ["Estimated Arrival at Factory", fmtTanggalReport(s.actual)],
  ];
}

/* TANGGAL REPORT DALAM BAHASA INGGRIS: "21 September 2026".

   Report dikirim ke penerima berbahasa Inggris, jadi tidak memakai
   fmtDateLong() -- yang itu berlokal id-ID ("21 Agustus 2026") dan
   tetap dipakai tampilan aplikasi yang berbahasa Indonesia. Tanggal
   kosong ditulis "TBA" (to be advised), istilah baku di surel
   pengapalan, bukan "Tanggal Tidak Diketahui". */
function fmtTanggalReport(d) {
  const dt = parseLocalDate(d);
  if (!dt) return "TBA";
  return tanggalLokal(dt, "en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

/* Pembuka surel Report. Satu sumber untuk versi teks & HTML supaya
   keduanya tidak pernah berbeda kalimat. */
const REPORT_SAPAAN = "Dear Mr Shin,";
const REPORT_PENGANTAR = "Please find schedule for Export and Import as below";

/* URUTAN BAGIAN: Export dulu, baru Import -- mengikuti kalimat
   pengantarnya sendiri ("for Export and Import"). Membaca "Export and
   Import" lalu mendapati IMPORT di urutan pertama membuat penerima
   mencari-cari bagian yang disebut duluan. */
const REPORT_URUTAN_BUKU = ["export", "import"];

function reportHeadline(s, mode) {
  return `Shipment ${mode === "export" ? "To" : "From"} ${dispVal(s.party)}`;
}

/* Patokan urutan Report = tanggal yang DITAMPILKAN pada tiap baris,
   supaya urutannya bisa ditelusuri langsung dari yang terbaca:

     Import -> Estimated Delivery (perkiraan tiba di pabrik)
     Export -> Stuffing

   Keduanya kolom `actual`, hanya berbeda label per buku. */
function reportSortDate(s) {
  return s.actual || "";
}


/* Jadwal Export yang stuffing-nya sudah lewat ATAU jatuh HARI INI
   tidak ikut dilaporkan.

   Report dibaca sebagai daftar "yang masih akan dikerjakan". Muatan
   yang hari ini sedang di-stuffing sudah ditangani orang di lapangan;
   memasukkannya membuat penerima laporan menghubungi tim untuk hal
   yang sedang berjalan saat itu juga.

   Yang stuffing-nya BELUM diisi tetap masuk: belum ada tanggal berarti
   belum terjadi, dan justru itu yang perlu diingatkan. */
function exportStuffingBelumLewat(s) {
  if (!s.actual) return true;
  return s.actual > todayISO();
}

function pendingByMode(mode) {
  return (data[mode] || [])
    .filter((s) => !isArrived(s))
    .filter((s) => (mode === "export" ? exportStuffingBelumLewat(s) : true))
    // Yang paling DEKAT di paling atas
    .sort((a, b) => {
      const da = reportSortDate(a);
      const db = reportSortDate(b);
      // Jadwal yang tanggalnya BELUM diisi ditaruh paling bawah — belum bisa diurutkan
      if (!da && !db) return 0;
      if (!da) return 1;
      if (!db) return -1;
      return da < db ? -1 : da > db ? 1 : 0;
    });
}

/* ---- versi TEKS POLOS ---- */
function buildReportCopyText() {
  const blocks = [];
  REPORT_URUTAN_BUKU.forEach((mode) => {
    const list = pendingByMode(mode);
    if (!list.length) return;
    const lines = [mode.toUpperCase(), ""];
    const width = String(list.length).length;
    list.forEach((s, i) => {
      const no = String(i + 1).padStart(width, " ") + ".";
      const pad = " ".repeat(width + 2);
      const detail = reportDetailPairs(s, mode)
        .map(([k, v]) => `${k}: ${v}`)
        .join(" | ");
      lines.push(`${no} ${reportHeadline(s, mode)} | ${detail}`);
      // SEMUA barang, satu per baris (bukan "barang pertama + N Items")
      reportItemNames(s).forEach((nama) => lines.push(`${pad}o ${nama}`));
      if (i < list.length - 1) lines.push("");
    });
    blocks.push(lines.join("\n"));
  });
  // Tanpa jadwal apa pun, pembukanya ikut tidak ditulis: surel yang
  // cuma berisi sapaan tanpa isi lebih membingungkan daripada kosong.
  if (!blocks.length) return "";
  return [REPORT_SAPAAN, "", REPORT_PENGANTAR, "", blocks.join("\n\n")].join("\n");
}

/* JALUR MERAH DI REPORT: nama barang jadwal yang PIB-nya (Local Sale:
   BC 4.0-nya) jalur merah (jalurOf) diberi fill merah -- sama dengan
   sorotan "Text Highlight Color: Red" di Outlook, jadi penerima langsung
   melihat barang mana yang diperiksa fisik. background-color dibaca Outlook baru/web,
   mso-highlight dibaca Outlook desktop (Word). Warna teksnya sengaja
   tidak diatur: ikut teks surel, jadi mode gelap Outlook tetap
   menuliskannya terang di atas merah, seperti sorotan bawaannya. Versi
   teks polos tidak berubah -- tidak ada warna di sana. */
const REPORT_GAYA_JALUR_MERAH = "background-color:#ff0000;mso-highlight:red";
function reportJalurMerah(s) {
  return typeof jalurOf === "function" && jalurOf(s) === "merah";
}

/* ---- versi HTML (yang dipakai email) ---- */
function buildReportCopyHtml() {
  const sections = [];
  REPORT_URUTAN_BUKU.forEach((mode) => {
    const list = pendingByMode(mode);
    if (!list.length) return;
    const items = list
      .map((s) => {
        // Judul & label ditebalkan, nilainya biasa
        const detail = reportDetailPairs(s, mode)
          .map(([k, v]) => `<b>${escapeHtml(k)}:</b> ${escapeHtml(v)}`)
          .join(' <span style="color:#94a3b8">|</span> ');
        // SEMUA barang, satu butir per barang; jalur merah: ber-fill merah
        const barang = reportItemNames(s);
        const merah = reportJalurMerah(s);
        const namaHtml = (nama) =>
          merah ? `<span style="${REPORT_GAYA_JALUR_MERAH}">${escapeHtml(nama)}</span>` : escapeHtml(nama);
        const daftar = barang.length
          ? `<ul style="margin:4px 0 0;padding-left:18px;list-style:circle">
               ${barang.map((nama) => `<li style="margin:1px 0">${namaHtml(nama)}</li>`).join("")}
             </ul>`
          : "";
        return `<li style="margin-bottom:10px">
          <b>${escapeHtml(reportHeadline(s, mode))}</b>
          <span style="color:#94a3b8"> | </span>${detail}
          ${daftar}
        </li>`;
      })
      .join("");
    sections.push(
      `<p style="font-weight:700;letter-spacing:.04em;margin:0 0 8px">${mode.toUpperCase()}</p>
       <ol style="margin:0 0 20px;padding-left:24px">${items}</ol>`,
    );
  });
  if (!sections.length) return "";
  const pembuka =
    `<p style="margin:0 0 12px">${escapeHtml(REPORT_SAPAAN)}</p>` +
    `<p style="margin:0 0 16px">${escapeHtml(REPORT_PENGANTAR)}</p>`;
  return `<div style="font-family:'Segoe UI',Arial,sans-serif;font-size:14px;line-height:1.55;color:#111">${pembuka}${sections.join(
    "",
  )}</div>`;
}

/* REGISTRY TEMPLATE COPY */
const COPY_TEMPLATES = [
  {
    id: "AllImport",
    label: "All Import",
    icon: "bi-file-earmark-text",
    scope: "shipment",
    modes: ["import"],
    sheet: "ALL IMPORT",
    getText: (s) => buildAllImportCopyText(s),
    successMsg: () => t("v.template.all.import.berhasil.disalin.ke.clipbo"),
  },
  {
    id: "AllExport",
    label: "All Export",
    icon: "bi-file-earmark-text",
    scope: "shipment",
    modes: ["export"],
    sheet: "ALL EXPORT",
    getText: (s) => buildAllExportCopyText(s),
    successMsg: () => t("v.template.all.export.berhasil.disalin.ke.clipbo"),
  },
  {
    id: "DailyImport",
    label: "Daily Import",
    icon: "bi-file-earmark-text",
    scope: "shipment",
    modes: ["import"],
    sheet: "DAILY IMPORT",
    getText: (s) =>
      rowsToClipboardText(tanpaKolomNo(buildDailyImportCopyRows(s, clipboardFormatter))),
    successMsg: () => t("v.template.daily.import.berhasil.disalin.ke.clip"),
  },
  {
    id: "DailyExport",
    label: "Daily Export",
    icon: "bi-file-earmark-text",
    scope: "shipment",
    modes: ["export"],
    sheet: "DAILY EXPORT",
    getText: (s) =>
      rowsToClipboardText(tanpaKolomNo(buildDailyExportCopyRows(s, clipboardFormatter))),
    successMsg: () => t("v.template.daily.export.berhasil.disalin.ke.clip"),
  },
  {
    id: "ImportAnnouncement",
    /* Getter: label menu ikut bahasa aktif. Isi pesannya sendiri tetap
       bahasa Indonesia -- ditempel ke grup kerja, bukan teks layar. */
    get label() { return tt("Info Barang Baru", "New Goods Notice"); },
    icon: "bi-file-earmark-text",
    scope: "shipment",
    modes: ["import"],
    // Sengaja tanpa `sheet` — bukan data tabel, tidak untuk Bulk Excel.
    getText: (s) => buildImportAnnouncementText(s),
    successMsg: () => t("v.template.info.barang.baru.berhasil.disalin.ke."),
  },
  {
    id: "InspectionRequest",
    get label() { return tt("Permintaan Inspeksi", "Inspection Request"); },
    icon: "bi-file-earmark-text",
    scope: "shipment",
    modes: ["import"],
    getText: (s) => buildInspectionRequestText(s),
    successMsg: () => tt("Template Permintaan Inspeksi disalin.", "Inspection Request template copied."),
  },
  {
    id: "Report",
    label: "Report",
    icon: "bi-file-earmark-text",
    scope: "global",
    modes: ["import", "export"],
    // Report SENGAJA tidak punya `sheet`
    getText: () => buildReportCopyText(),
    // Versi berformat untuk email — lihat copyRichToClipboard().
    getHtml: () => buildReportCopyHtml(),
    successMsg: () => t("v.template.report.berhasil.disalin.ke.clipboard"),
    /* Getter, bukan nilai: dulu dihitung SEKALI saat berkas dimuat, jadi
       tetap berbahasa awal walau bahasanya sudah diganti. */
    get emptyMsg() { return t("s.tidak.ada.jadwal.pending.semua.sudah.delivered"); },
  },
];

// Template yang berlaku di section yang sedang aktif.
function templatesForMode(mode) {
  return COPY_TEMPLATES.filter((templat) => templat.modes.includes(mode || activeMode));
}

function copyTemplateMenuHtml(shipmentId) {
  return templatesForMode(activeMode)
    .map(
      (tpl) => `
      <li><button type="button" class="dropdown-item" data-action="copyTemplate" data-template="${tpl.id}" data-id="${shipmentId}">
        <i class="bi ${tpl.icon}"></i> ${escapeHtml(tpl.label)}
      </button></li>`,
    )
    .join("");
}

async function copyShipment(templateId, id) {
  const tpl = COPY_TEMPLATES.find((templat) => templat.id === templateId);
  if (!tpl) return;

  let s = null;
  if (tpl.scope === "shipment") {
    s = currentList().find((x) => x.id === id);
    if (!s) return;
    if (!s.items || !s.items.length) {
      showToast(t("m.tidak.ada.barang.untuk.disalin"), "danger");
      return;
    }
  }

  const text = tpl.getText(s);
  if (!text) {
    showToast(tpl.emptyMsg || t("s.tidak.ada.data.untuk.disalin"), "info");
    return;
  }

  const html = tpl.getHtml ? tpl.getHtml(s) : "";
  const ok = html
    ? await copyRichToClipboard(html, text)
    : await copyToClipboard(text);
  showToast(
    ok ? tpl.successMsg(s) : t("v.gagal.menyalin.ke.clipboard"),
    ok ? "success" : "danger",
  );
}
