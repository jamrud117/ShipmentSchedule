"use strict";

/* BULK EXPORT / IMPORT (Excel, menggantikan Ekspor JSON & Impor) */
const IMPORT_BULK_HEADERS = [
  "NO",
  "IN FACTORY",
  "SPPB",
  "DATE",
  "AJU",
  "SUPPLIER NAME",
  "ITEM",
  "HS CODE",
  "DESCRIPTION",
  "QTY",
  "SAT",
  "AMOUNT",
  "NDPBM",
  "INCOTERMS",
  "FREIGHT",
  "INSURANCE",
  "CIF",
  "FOB RUPIAH",
  "CIF RUPIAH",
  "TARIF",
  "BEA MASUK",
  "PPN 11%",
  "PPH",
  "TOTAL BM+PDRI",
  "PI",
  "FASILITAS / SKB",
  "BL/AWB",
  "NO. INVOICE / DEL.NOTE",
  "VESSEL",
  "PACKAGE",
  "REMARK",
];
// Mengikuti PERSIS urutan kolom template copy "All Export" (17 kolom
const EXPORT_BULK_HEADERS = [
  "NO",
  "PENGIRIMAN DARI PABRIK",
  "PEB",
  "PEB DATE",
  "AJU",
  "CONSIGNEE (BUYER NAME)",
  "HS CODE",
  "DESCRIPTION",
  "QTY",
  "AMOUNT",
  "INCOTERMS",
  "FREIGHT",
  "INSURANCE",
  "BL/AWB",
  "NO. INVOICE",
  "VESSEL NAME",
  "PACKAGE",
  "REMARK",
];
// Index kolom (0-based, termasuk NO di depan) buat baca-balik saat Bulk Import
const IMPORT_IDX = {
  NO: 0,
  FACTORY: 1,
  DOCNO: 2,
  DATE: 3,
  AJU: 4,
  PARTY: 5,
  ITEM: 6,
  HS: 7,
  DESC: 8,
  QTY: 9,
  SAT: 10,
  AMOUNT: 11,
  NDPBM: 12,
  INCOTERM: 13,
  FREIGHT: 14,
  INSURANCE: 15,
  TARIF: 19,
  BM: 20,
  PPN: 21,
  PPH: 22,
  PI: 24,
  SKB: 25,
  BLAWB: 26,
  INVOICE: 27,
  VESSEL: 28,
  PACKAGE: 29,
  REMARK: 30,
};
const EXPORT_IDX = {
  NO: 0,
  FACTORY: 1,
  DOCNO: 2,
  DATE: 3,
  AJU: 4,
  PARTY: 5,
  HS: 6,
  DESC: 7,
  QTY: 8,
  AMOUNT: 9,
  INCOTERM: 10,
  FREIGHT: 11,
  INSURANCE: 12,
  BLAWB: 13,
  INVOICE: 14,
  VESSEL: 15,
  PACKAGE: 16,
  REMARK: 17,
};

function buildBulkRowsForShipment(s, no, mode, formatter) {
  if (mode === "export") {
    // buildAllExportCopyRows() SUDAH memuat kolom NO (kosong) & REMARK
    const rows = buildAllExportCopyRows(s, formatter);
    if (rows.length) rows[0][0] = formatter.num(no, 0);
    return rows;
  }
  return buildExcelCopyRows(s, formatter).map((cols, idx) => [
    idx === 0 ? formatter.num(no, 0) : "",
    ...cols,
    idx === 0 ? formatter.text(s.notes) : "",
  ]);
}

// Baris untuk sheet template SELAIN "All Import"/"All Export" (mis
function buildTemplateSheetRows(list, tpl, formatter) {
  const builder =
    tpl.id === "DailyImport"
      ? buildDailyImportCopyRows
      : tpl.id === "DailyExport"
        ? buildDailyExportCopyRows
        : null;
  if (!builder) return null;
  const rows = [];
  list.forEach((s, i) => {
    const r = builder(s, formatter);
    if (r.length) r[0][0] = formatter.num(i + 1, 0);
    r.forEach((row) => rows.push(row));
  });
  return rows;
}

const DAILY_IMPORT_HEADERS = [
  "NO.", "SPPB", "SPPB DATE", "AJU", "STATUS", "PELABUHAN/TERMINAL",
  "SHIPPER", "GOODS DESCRIPTION", "QTY", "BRUTO", "BL/AWB", "SHIPPER DOC",
  "INVOICE", "VESSEL NAME", "FORWARDER", "ETD", "ETA", "ESTIMATE DELIVERY",
  "IN FACTORY DATE", "IN FACTORY TIME", "LCL/FCL", "CONTAINER", "NO. POL",
  "INCOTERM", "NOTES",
];
const DAILY_EXPORT_HEADERS = [
  "NO", "PEB", "PEB DATE", "AJU", "STATUS", "PELABUHAN MUAT", "CUSTOMER",
  "ITEM NAME", "QTY", "GROSS WEIGHT", "BL/AWB", "SHIPPER DOC", "INVOICE",
  "VESSEL NAME", "FORWARDER", "ETD", "ETA", "INCOTERM", "NOTES",
];
function headersForTemplate(tplId) {
  if (tplId === "DailyImport") return DAILY_IMPORT_HEADERS;
  if (tplId === "DailyExport") return DAILY_EXPORT_HEADERS;
  return null;
}

/* ------------------------------------------------------------------
   SHEET "DATA PIB-PEB": Data PIB/PEB lengkap (core/data-pabean.js) --
   kantor, pihak, BC 1.1, nilai, pungutan, pernyataan, dan data per
   barang -- satu baris per isian berisi. Sheet utama tetap persis
   templat salin; sheet ini dibaca balik oleh Bulk Import supaya
   mengganti seluruh jadwal tidak menghapus data itu. Barang = urutan
   barang yang terbawa sheet utama (BULK_BARANG_TERBAWA), mulai 1.
------------------------------------------------------------------ */
const BULK_SHEET_PABEAN = "DATA PIB-PEB";
const BULK_PABEAN_HEADERS = ["NO", "AJU", "SERI BARANG", "KELOMPOK", "ISIAN", "NILAI", "KUNCI"];
// Baris barang yang dibaca balik Bulk Import (reconstructShipmentFromGroup)
const BULK_BARANG_TERBAWA = (it) => !!(itemDisplayName(it) || it.hsCode || excelNum(it.qty));

function barisSheetPabean(list) {
  const rows = [];
  const tambah = (no, s, seri, b) =>
    rows.push([no, s.noAju || "", seri || "", b.kelompok, b.label,
      b.jenis === "tanggal" ? new Date(`${b.nilai}T00:00:00Z`) : b.nilai, b.kunci]);
  list.forEach((s, i) => {
    dpKeBaris(s.dataPabean, s.mode || activeMode).forEach((b) => tambah(i + 1, s, "", b));
    (s.items || []).filter(BULK_BARANG_TERBAWA).forEach((it, j) =>
      dpBarangKeBaris(it.dataPabean).forEach((b) => tambah(i + 1, s, j + 1, b)));
  });
  return rows;
}

/* Baris sheet DATA PIB-PEB -> dataPabean jadwal & barangnya, menurut NO
   (sama dengan kolom NO sheet utama; tanpa NO: AJU). */
function terapkanSheetPabean(wb, reconstructed) {
  const ws = wb.Sheets[BULK_SHEET_PABEAN];
  if (!ws) return;
  const baris = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true }).slice(1);
  const kunciKolom = BULK_PABEAN_HEADERS.reduce((o, h, i) => Object.assign(o, { [h]: i }), {});
  reconstructed.forEach((r) => {
    const no = excelStr(r.no);
    const milik = baris.filter((b) => (no && excelStr(b[kunciKolom.NO]) ? excelStr(b[kunciKolom.NO]) === no : excelStr(b[kunciKolom.AJU]) === r.shipment.noAju));
    const isi = (b) => {
      const kunci = excelStr(b[kunciKolom.KUNCI]);
      const v = b[kunciKolom.NILAI];
      return { kunci, nilai: dpJenisKunci(kunci) === "tanggal" ? excelValueToISODate(v) : v };
    };
    const jadwal = dpDariBaris(milik.filter((b) => !excelStr(b[kunciKolom["SERI BARANG"]])).map(isi));
    if (Object.keys(jadwal).length) r.shipment.dataPabean = jadwal;
    r.items.forEach((it, j) => {
      const dp = dpBarangDariBaris(milik.filter((b) => excelStr(b[kunciKolom["SERI BARANG"]]) === String(j + 1)).map(isi));
      // Kolom TARIF sheet utama (per barang) menang atas Tarif BM di sheet ini -- itu yang terlihat & disunting
      const tarifUtama = it.dataPabean && it.dataPabean.tarifBm != null ? { tarifBm: it.dataPabean.tarifBm } : {};
      if (Object.keys(dp).length) it.dataPabean = Object.assign({}, dp, tarifUtama);
    });
  });
}

/* ------------------------------------------------------------------
   TATA LETAK BERKAS EKSPOR

   Ditulis dengan ExcelJS, bukan SheetJS: versi komunitas SheetJS
   mengabaikan gaya sel saat menulis. SheetJS tetap dipakai untuk
   MEMBACA berkas impor.
------------------------------------------------------------------ */
const XL_NAVY = "FF0A1B33";
const XL_TEPI = "FFDFE5ED";

function terapkanGayaSheet(ws, jumlahKolom) {
  ws.views = [{ state: "frozen", ySplit: 1 }];

  ws.eachRow((row, nomor) => {
    row.height = nomor === 1 ? 26 : 20;
    for (let c = 1; c <= jumlahKolom; c++) {
      const sel = row.getCell(c);
      sel.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: false,
      };
      sel.font = {
        name: "Calibri",
        size: 12,
        bold: nomor === 1,
        color: { argb: nomor === 1 ? "FFFFFFFF" : "FF1C2B45" },
      };
      if (nomor === 1) {
        sel.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: XL_NAVY },
        };
      }
      sel.border = {
        top: { style: "thin", color: { argb: XL_TEPI } },
        left: { style: "thin", color: { argb: XL_TEPI } },
        bottom: { style: "thin", color: { argb: XL_TEPI } },
        right: { style: "thin", color: { argb: XL_TEPI } },
      };
    }
  });
}

function isiSheet(ws, headers, rows, opsi) {
  const o = opsi || {};
  ws.addRow(headers);
  rows.forEach((r) => ws.addRow(r));

  ws.columns.forEach((kolom, i) => {
    kolom.width = Math.max(14, Math.min(30, String(headers[i] || "").length + 6));
  });

  /* Format tanggal & persen dipasang per kolom supaya angkanya tetap
     angka di Excel — bukan teks yang kebetulan terlihat seperti tanggal. */
  (o.kolomTanggal || []).forEach((c) => {
    ws.getColumn(c + 1).numFmt = "dd-mm-yyyy";
  });
  if (o.kolomPersen != null) {
    ws.getColumn(o.kolomPersen + 1).numFmt = "0.00%";
  }

  terapkanGayaSheet(ws, headers.length);
}

async function handleBulkExport(mode) {
  await ensureExcelJS(); // pustaka Excel diunduh saat dibutuhkan saja
  const list = (data[mode] || []).slice().sort((a, b) => {
    const da = a.docDate || a.factoryDate || "";
    const db = b.docDate || b.factoryDate || "";
    return da < db ? -1 : da > db ? 1 : 0;
  });
  if (!list.length) {
    showToast(
      t("w.tidak.ada.data.jadwal.untuk.diekspor", { mode: mode === "import" ? "Import" : "Export" }),
      "danger",
    );
    return;
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "EXIM DDI";
  wb.created = new Date();

  const headers =
    mode === "import" ? IMPORT_BULK_HEADERS : EXPORT_BULK_HEADERS;
  const rows = [];
  list.forEach((s, i) => {
    buildBulkRowsForShipment(s, i + 1, mode, nativeFormatter).forEach((r) =>
      rows.push(r),
    );
  });

  const mainSheetName = mode === "import" ? "ALL IMPORT" : "ALL EXPORT";
  isiSheet(wb.addWorksheet(mainSheetName), headers, rows, {
    kolomTanggal: mode === "import" ? [1, 3] : [EXPORT_IDX.FACTORY, EXPORT_IDX.DATE],
    kolomPersen: mode === "import" ? IMPORT_IDX.TARIF : null,
  });

  templatesForMode(mode)
    .filter((tpl) => tpl.sheet && tpl.sheet !== mainSheetName)
    .forEach((tpl) => {
      const tplHeaders = headersForTemplate(tpl.id);
      const tplRows = buildTemplateSheetRows(list, tpl, nativeFormatter);
      if (!tplHeaders || !tplRows) return;
      const kolomTanggal = tplHeaders
        .map((h, i) => (/DATE|ETD|ETA|DELIVERY|STUFFING/i.test(h) ? i : -1))
        .filter((i) => i >= 0);
      isiSheet(wb.addWorksheet(tpl.sheet), tplHeaders, tplRows, { kolomTanggal });
    });

  const barisPabean = barisSheetPabean(list);
  if (barisPabean.length) {
    const ws = wb.addWorksheet(BULK_SHEET_PABEAN);
    isiSheet(ws, BULK_PABEAN_HEADERS, barisPabean, {});
    // Satu kolom NILAI berisi teks, angka & tanggal: format & rata per sel
    [6, 30, 12, 30, 36, 60, 28].forEach((lebar, i) => (ws.getColumn(i + 1).width = lebar));
    ws.eachRow((row, nomor) => {
      if (nomor === 1) return;
      [4, 5, 6].forEach((c) => (row.getCell(c).alignment = { horizontal: "left", vertical: "middle", wrapText: c === 6 }));
      const nilai = row.getCell(6);
      if (nilai.value instanceof Date) nilai.numFmt = "dd-mm-yyyy";
      else if (typeof nilai.value === "number") nilai.numFmt = "#,##0.####";
      if (typeof nilai.value === "string" && nilai.value.includes("\n")) row.height = 20 * nilai.value.split("\n").length;
    });
  }

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const tautan = document.createElement("a");
  tautan.href = URL.createObjectURL(blob);
  // Tanggal lokal (todayISO): toISOString() = UTC, sehari mundur pukul 00.00-06.59 WIB
  tautan.download = `bulk-${mode}-${todayISO()}.xlsx`;
  document.body.appendChild(tautan);
  tautan.click();
  document.body.removeChild(tautan);
  setTimeout(() => URL.revokeObjectURL(tautan.href), 1000);

  showToast(
    t("x.berkas.excel.berhasil.diunduh", { n: list.length, mode: mode === "import" ? "Import" : "Export" }),
    "success",
  );
}

// Kolom VESSEL di file bulk berisi hasil gabungan
function splitVesselCell(raw) {
  const teks = String(raw || "").trim();
  if (!teks) return { vessel: "", voyage: "" };
  const bagian = teks.split(/\s+/);
  if (bagian.length === 1) return { vessel: "", voyage: bagian[0] };
  return {
    voyage: bagian[bagian.length - 1],
    vessel: bagian.slice(0, -1).join(" "),
  };
}

/* Jadwal baru dimulai di baris yang NO atau AJU-nya terisi (26 Des 2026).
   Dulu hanya AJU: jadwal yang belum punya nomor aju melebur ke jadwal di
   atasnya -- berkas Bulk Export 14 jadwal terbaca 12 saat diimpor kembali,
   dua jadwalnya hilang. NO / AJU yang diulang di baris barang berikutnya
   tetap jadwal yang sama. */
function groupBulkRows(rows, mode) {
  const idx = mode === "import" ? IMPORT_IDX : EXPORT_IDX;
  const groups = [];
  let current = null;
  rows.forEach((row) => {
    const isBlank = row.every((v) => v == null || String(v).trim() === "");
    if (isBlank) return;
    const no = excelStr(row[idx.NO]);
    const aju = excelStr(row[idx.AJU]);
    const beda = !current || (no && no !== current.no) || (aju && aju !== current.aju && (current.aju || !no));
    if ((no || aju) && beda) {
      current = { no, aju, rows: [row] };
      groups.push(current);
    } else if (current) {
      current.rows.push(row);
    }
  });
  return groups;
}

function reconstructShipmentFromGroup(group, mode) {
  const idx = mode === "import" ? IMPORT_IDX : EXPORT_IDX;
  const rows = group.rows;
  const first = rows[0];

  const s = {
    mode,
    status: "process",
    noAju: excelStr(first[idx.AJU]),
    docNo: excelStr(first[idx.DOCNO]),
    docDate: excelValueToISODate(first[idx.DATE]),
    party: excelStr(first[idx.PARTY]),
    /* Kolom ke-2 berkas Export berisi tanggal STUFFING (ditulis dari
       isian Stuffing oleh Bulk Export) -- masuknya ke isian yang sama,
       bukan ke Tanggal Stuffing tersembunyi. Di Import kolom itu
       memang Tanggal In Factory. */
    ...(mode === "export"
      ? { actual: excelValueToISODate(first[idx.FACTORY]) }
      : { factoryDate: excelValueToISODate(first[idx.FACTORY]) }),
    incoterm: excelStr(first[idx.INCOTERM]),
    freight: excelNum(first[idx.FREIGHT]),
    insurance: excelNum(first[idx.INSURANCE]),
    /* Kolom INVOICE: satu nomor per baris, di baris barang pertama tiap
       kelompok invoicenya (kolomInvoiceSalin, helpers.js) -- semua baris
       jadwal dibaca; berkas lama berisi "A, B" di baris pertama. Disimpan
       sebagai ringkasan "A, B" di kolom invoice; daftarnya (beserta
       Packing List dari sheet DATA PIB-PEB) disusun dari situ saat dimuat
       (susunDokInvoice). Barangnya ditandai invoicenya di bawah. */
    invoice: ringkasDokInvoice(
      [].concat(...rows.map((row) => pecahNomorInvoice(excelStr(row[idx.INVOICE])))).map((nomor) => ({ nomor })),
    ).invoice,
    // Kolom VESSEL berisi gabungan carrierNameFromShipment(): "<Nama> <Nomor>", kedua moda (nativeFormatter.vessel)
    ...splitVesselCell(excelStr(first[idx.VESSEL])),
    package: excelStr(first[idx.PACKAGE]),
    notes: excelStr(first[idx.REMARK]),
  };
  if (mode === "import") {
    s.ndpbm = excelNum(first[idx.NDPBM]);
    /* Kolom TARIF kini per barang (dibaca di daftar barang di bawah).
       Berkas lama hanya mengisinya di baris pertama: angka itu jadi tarif
       jadwal -- cadangan untuk barang yang barisnya kosong. */
    s.tarif = excelStr(first[idx.TARIF]) === "" ? null : roundNum(excelNum(first[idx.TARIF]) * 100, 4); // pecahan (0.05) -> persen (5)
    /* Kolom PI memuat semua dokumen pelengkap non-fasilitas, satu per
       baris lembar (barisKolomPi): PI, "LS <nomor>", "POLIS <nomor>",
       Dokumen Lain "<NAMA> <nomor>" -- semua baris jadwal dibaca. Berkas
       lama: satu sel bergaris baru yang diulang di setiap baris barang
       (baris kembar dibuang), nomor "A, B" jadi daftarnya. */
    const teksPi = [...new Set(rows.flatMap((row) => excelStr(row[idx.PI]).split(/\n+/)).map((x) => x.trim()).filter(Boolean))];
    const kolomPi = pecahKolomPi(teksPi.join("\n"));
    const lain = [];
    kolomPi.lain.forEach((d) => tambahDokumenPengiriman(lain, d.nomor, "", d.kode));
    s.dokPelengkap = Object.assign(dokPelengkapKosong(), {
      pi: pecahNomorDokumen(kolomPi.pi),
      ls: pecahNomorDokumen(kolomPi.ls),
      polis: pecahNomorDokumen(kolomPi.polis),
      lain,
    });
    Object.assign(s, ringkasDokPelengkap(s.dokPelengkap));
    s.bm = bulatkanBm(excelNum(first[idx.BM])); // ke atas ke ribuan, seperti semua jalan masuk BM
    s.ppn = excelNum(first[idx.PPN]);
    s.pph = excelNum(first[idx.PPH]);
  }
  /* Kolom FASILITAS / SKB: satu dokumen per baris ("MASTER LIST
     72/PABEAN-PB/...", lihat shipmentFacilitiesSummary), berkas lama
     berisi label berkoma di baris pertama saja. Semua baris dibaca;
     kolom ini level pengiriman, jadi hasilnya berlaku untuk semua
     barang. */
  const legacySkbText =
    mode === "import"
      ? rows.map((row) => excelStr(row[idx.SKB])).filter(Boolean).join("\n")
      : "";

  // BL/AWB: baris pertama = Master
  s.masterBL = excelStr(first[idx.BLAWB]);
  s.houseBL = rows.length >= 2 ? excelStr(rows[1][idx.BLAWB]) : "";

  // ITEMS: baris yang punya data barang asli (deskripsi/HS/qty tidak kosong semua)
  const items = [];
  // Invoice berjalan: nomor di baris barang = awal kelompok invoice itu (hanya bila invoicenya lebih dari satu)
  const banyakInvoice = pecahNomorInvoice(s.invoice).length > 1;
  let invoiceKini = "";
  rows.forEach((row) => {
    const desc = excelStr(row[idx.DESC]);
    const hs = excelStr(row[idx.HS]);
    const qty = excelNum(row[idx.QTY]);
    if (!desc && !hs && !qty) return;
    const nomorBaris = pecahNomorInvoice(excelStr(row[idx.INVOICE]));
    if (nomorBaris.length === 1) invoiceKini = nomorBaris[0];
    const amount = excelNum(row[idx.AMOUNT]);
    items.push({
      ...newItem(mode),
      invoiceNomor: banyakInvoice ? invoiceKini : "",
      /* DESCRIPTION berkas massal = nama barang UTUH (templat salin,
         itemDisplayName), bukan kolom CEISA yang terpisah: seluruhnya
         masuk Uraian dan kolom CEISA lainnya dikosongkan -- sama seperti
         barang lama (barangBerkolomCeisa).

         Huruf besar, sama seperti impor berkas tunggal. Impor massal
         punya jalurnya sendiri dan TIDAK lewat apply-to-form.js, jadi
         aturannya harus disebut lagi di sini — kalau tidak, satu-satunya
         jalur yang memasukkan ratusan baris sekaligus justru yang
         terlewat. */
      ...Object.fromEntries(KOLOM_CEISA_LAIN.map((k) => [k, ""])),
      namaBarang: String(desc || "").toUpperCase(),
      hsCode: normalizeHsCodeInput(hs),
      /* Isian dari Excel dibakukan juga: pengguna bisa menulis
         "bahan baku" huruf kecil, dan tanpa dibakukan nilai itu
         tidak akan cocok dengan daftar pilihan di kotak jenis. */
      jenisBarang:
        mode === "import"
          ? normalisasiJenisBarang(excelStr(row[idx.ITEM])) || "BAHAN BAKU"
          : "BARANG JADI",
      qty,
      satuan: mode === "import" ? excelStr(row[idx.SAT]) : "",
      package: excelStr(row[idx.PACKAGE]),
      harga: qty ? roundNum(amount / qty, 4) : amount,
      // Tarif BM barang ini (kolom TARIF per baris; kosong = tarif jadwal / 5%)
      ...(mode === "import" && excelStr(row[idx.TARIF]) !== "" ? { dataPabean: { tarifBm: roundNum(excelNum(row[idx.TARIF]) * 100, 4) } } : {}),
    });
  });

  if (legacySkbText && items.length) {
    const legacyEntries = skbTextToEntries(legacySkbText).filter(
      (sk, i, semua) =>
        semua.findIndex(
          (x) => x.jenis === sk.jenis && x.jenisLainnya === sk.jenisLainnya && x.nomor === sk.nomor,
        ) === i,
    );
    items.forEach((it) => {
      it.skb = legacyEntries.map((sk) => ({ ...sk }));
    });
  }

  // NO sheet utama: kunci sheet DATA PIB-PEB (terapkanSheetPabean)
  return { shipment: s, items, no: excelStr(first[idx.NO]) };
}

// Menghapus jadwal menurut id, seratus per kiriman (panjang alamatnya terbatas); barang & transitnya ikut (on delete cascade)
async function hapusBanyakJadwal(ids) {
  for (let i = 0; i < ids.length; i += 100) {
    const { error } = await supabaseClient.from("shipments").delete().in("id", ids.slice(i, i + 100));
    if (error) throw error;
  }
}

async function handleBulkImport(mode, file) {
  await ensureXLSX(); // pustaka Excel diunduh saat dibutuhkan saja
  const modeLabel = mode === "import" ? "Import" : "Export";
  try {
    const buf = await file.arrayBuffer();
    /* Tanggal dibaca sebagai NOMOR SERI (bukan Date): excelValueToISODate
       membulatkannya ke hari terdekat, jadi berkas yang tanggalnya
       tertulis sebagai tengah malam lokal WIB (Bulk Export lama: seri
       hari sebelumnya pukul 17.00) tetap terbaca pada harinya. */
    const wb = bacaExcel(buf, { type: "array" });
    const sheetName = wb.SheetNames[0];
    if (!sheetName) {
      showToast(t("m.file.excel.ini.tidak.punya.sheet.sama.sekali"), "danger");
      return;
    }
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], {
      header: 1,
      defval: null,
      raw: true,
    });
    if (rows.length < 2) {
      showToast(t("m.file.excel.ini.tidak.punya.data.cuma.header.at"),
        "danger",
      );
      return;
    }
    const groups = groupBulkRows(rows.slice(1), mode);
    if (!groups.length) {
      showToast(t("m.tidak.ada.baris.yang.bisa.dikenali.pastikan.ko"),
        "danger",
      );
      return;
    }
    const reconstructed = groups
      .map((g) => reconstructShipmentFromGroup(g, mode))
      .filter((r) => r.items.length);
    terapkanSheetPabean(wb, reconstructed);

    if (!reconstructed.length) {
      showToast(t("m.tidak.ada.jadwal.dengan.barang.yang.valid.di.f"),
        "danger",
      );
      return;
    }

    /* No. Invoice dobel untuk supplier / customer yang sama ditolak di sini
       juga (cek-duplikat.js) -- sebelum jadwal lama dihapus. */
    const dobel = kelompokInvoiceDobel(reconstructed.map((r) => r.shipment));
    if (dobel.length) {
      const nomorBaris = new Map(reconstructed.map((r) => [r.shipment, r.no]));
      showConfirm(pesanInvoiceDobelBerkas(dobel, mode, nomorBaris), null, {
        title: tt("No. Invoice Dobel di Berkas", "Duplicate Invoice No. in the File"),
        confirmText: tt("Mengerti", "OK"),
        tone: "warning",
        tanpaBatal: true,
      });
      return;
    }

    showConfirm(
      {
        teks: tt(`Semua jadwal ${modeLabel} diganti dengan isi berkas ini.`, `Every ${modeLabel} schedule is replaced with the contents of this file.`),
        rincian: [
          [tt("Sekarang", "Now"), tt(`${(data[mode] || []).length} jadwal`, `${(data[mode] || []).length} schedule(s)`)],
          [tt("Isi Berkas", "In the File"), tt(`${reconstructed.length} jadwal`, `${reconstructed.length} schedule(s)`)],
        ],
        catatan: tt("Berkas ini tidak memuat ETD, ETA, rute, progres dokumen, dan kronologi. Untuk cadangan lengkap, pakai Unduh Cadangan di halaman Akun.",
          "This file has no ETD, ETA, route, document progress or timeline. For a full backup, use Download Backup on the Accounts page."),
        permanen: true,
      },
      async () => {
        const lama = data[mode] || [];
        const idLama = lama.map((s) => s.id);
        const lampiranLama = lama.flatMap(semuaLampiranJadwal);
        const baru = [];
        let masuk = false; // seluruh isi berkas sudah tersimpan
        try {
          const migrasiAwal = toastMigrasiKe;
          showToast(tt(`Mengimpor ${reconstructed.length} jadwal. Jangan tutup halaman ini.`, `Importing ${reconstructed.length} schedule(s). Keep this page open.`), "info", { tetap: true });
          /* Isi berkas ditulis DULU, jadwal lama baru dihapus sesudah semuanya
             masuk: koneksi yang putus di tengah tidak menghilangkan jadwal
             lama (yang terlanjur masuk dikeluarkan lagi). */
          try {
            for (const r of reconstructed) {
              const baris = await createShipment(r.shipment, r.items, undefined, { tanpaSiaran: true, mode });
              if (baris && baris.id) baru.push(baris.id);
            }
          } catch (err) {
            await hapusBanyakJadwal(baru);
            throw err;
          }
          masuk = true;
          await hapusBanyakJadwal(idLama);
          // Jadwal lama terganti seluruhnya: lampiran berkasnya ikut dihapus dari bucket
          hapusLampiran(lampiranLama);
          // Satu siaran untuk seluruh berkas: pengguna lain memuat ulang papannya sekali (realtime.js)
          if (typeof realtimeSiarkanJadwal === "function") realtimeSiarkanJadwal(baru);
          await loadShipments();
          // "Jadwal tersimpan, tetapi ... migration-....sql" tidak ditimpa (toastMigrasiKe, feedback.js)
          if (toastMigrasiKe === migrasiAwal)
            showToast(
              t("x.jadwal.berhasil.diimpor", { n: reconstructed.length, mode: modeLabel }),
              "success",
            );
        } catch (err) {
          console.error(err);
          showToast(masuk
            ? tt("Isi berkas sudah masuk, tetapi sebagian jadwal lama belum terhapus. Hapus yang lama dari menu tiap jadwal.", "The file was imported, but some old schedules were not deleted. Delete them from each schedule's menu.")
            : t("m.gagal.mengimpor.data.ke.database"), "danger");
          loadShipments();
        }
      },
      { title: tt(`Ganti Semua Jadwal ${modeLabel}?`, `Replace All ${modeLabel} Schedules?`), confirmText: tt(`Ganti Jadwal ${modeLabel}`, `Replace ${modeLabel} Schedules`), icon: "bi-arrow-repeat" },
    );
  } catch (err) {
    console.error(err);
    showToast(err && err.berkasRusak ? err.message : t("m.gagal.membaca.file.excel.ini.pastikan.formatny"), "danger");
  }
}

/* ---- Modal pemilih mode (Bulk Export / Bulk Import) ---- */
let bulkAction = "export";
function openBulkModal(action) {
  bulkAction = action;
  // Requirement D: "Bulk export/import: hilangkan dropdown konfirmasi pilihan Import/Export
  const modeLabel = activeMode === "import" ? "Import" : "Export";
  $("#bulkModalTitle").textContent =
    action === "export"
      ? tt(`Unduh Excel: Jadwal ${modeLabel}`, `Download Excel: ${modeLabel} Schedule`)
      : tt(`Impor Excel: Jadwal ${modeLabel}`, `Import Excel: ${modeLabel} Schedule`);
  $("#bulkExportInfo").classList.toggle("d-none", action !== "export");
  $("#bulkImportSection").classList.toggle("d-none", action !== "import");
  $("#bulkActionBtn").textContent =
    action === "export" ? tt("Unduh Excel", "Download Excel") : tt("Proses Import", "Run Import");
  $("#bulkImportFile").value = "";
  bulkModal.show();
}


/* Templat mengikuti section yang sedang dibuka — sama dengan yang
   dipakai Bulk Import itu sendiri. Kolom Import dan Export berbeda,
   dan templat yang salah mode akan ditolak saat diunggah kembali. */
$("#btnBulkTemplate")?.addEventListener("click", () => {
  unduhTemplateBulk(activeMode === "export" ? "export" : "import");
});

$("#btnBulkExport").addEventListener("click", () => openBulkModal("export"));
$("#btnBulkImport").addEventListener("click", () => {
  if (!requireEdit()) return;
  openBulkModal("import");
});

/* ---- Hapus Semua Data (Import + Export, permanen dari database) ---- */
// Requirement D: "Hapus Semua harus per section"
async function handleDeleteAll() {
  const mode = activeMode;
  const modeLabel = mode === "import" ? "Import" : "Export";
  const total = (data[mode] || []).length;

  if (!total) {
    showToast(t("x.tidak.ada.data.untuk.dihapus", { mode: modeLabel }), "info");
    return;
  }

  showConfirm(
    {
      teks: tt(`Semua jadwal ${modeLabel} dihapus, termasuk daftar barang dan lampirannya.`, `Every ${modeLabel} schedule is deleted, including its item lists and attachments.`),
      rincian: [[tt("Dihapus", "To Delete"), tt(`${total} jadwal ${modeLabel}`, `${total} ${modeLabel} schedule(s)`)]],
      catatan: tt(`Jadwal ${mode === "import" ? "Export" : "Import"} tidak ikut terhapus.`, `${mode === "import" ? "Export" : "Import"} schedules are not affected.`),
      permanen: true,
    },
    async () => {
      const btn = $("#btnDeleteAll");
      const originalLabel = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML =
        '<span class="spinner-border spinner-border-sm" role="status"></span> ' + tt("Menghapus…", "Deleting…");
      try {
        // Dibatasi kolom `mode`, jadi hanya section yang sedang dibuka yang terhapus
        const lampiranLama = (data[mode] || []).flatMap(semuaLampiranJadwal);
        const { error } = await supabaseClient
          .from("shipments")
          .delete()
          .eq("mode", mode);
        if (error) throw error;
        hapusLampiran(lampiranLama);
        // shipment_items & shipment_route_stops ikut terhapus otomatis lewat "on delete cascade".
        data[mode] = [];
        render();
        showToast(t("x.semua.data.berhasil.dihapus", { mode: modeLabel }), "dark");
      } catch (err) {
        console.error(err);
        showToast(t("m.gagal.menghapus.data.dari.database"), "danger");
        loadShipments();
      } finally {
        btn.disabled = false;
        btn.innerHTML = originalLabel;
      }
    },
    { title: tt(`Hapus Semua Jadwal ${modeLabel}?`, `Delete All ${modeLabel} Schedules?`), confirmText: tt("Hapus Semua", "Delete All"), icon: "bi-trash3" },
  );
}
$("#btnDeleteAll").addEventListener("click", () => {
  if (!requireEdit()) return;
  handleDeleteAll();
});

$("#bulkActionBtn").addEventListener("click", async () => {
  const mode = activeMode;
  if (bulkAction === "export") {
    /* Pustaka Excel diunduh dari CDN saat dibutuhkan. Kalau jaringannya
       putus, kegagalannya harus sampai ke pengguna — bukan berhenti diam
       sebagai unhandled rejection di konsol. */
    try {
      await handleBulkExport(mode);
    } catch (err) {
      console.error(err);
      showToast(t("x.gagal.menyusun.excel", { err: sebabGalat(err) }), "danger");
    }
    bulkModal.hide();
  } else {
    const file = $("#bulkImportFile").files[0];
    if (!file) {
      showToast(t("m.pilih.file.excel.dulu"), "danger");
      return;
    }
    bulkModal.hide();
    await handleBulkImport(mode, file);
  }
});
