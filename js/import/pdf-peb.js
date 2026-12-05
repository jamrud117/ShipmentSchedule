"use strict";

/* IMPORT DARI PDF PEB (Pemberitahuan Ekspor Barang, BC 3.0) */

const PEB_TITLE_RE = /PEMBERITAHUAN\s+EKSPOR\s+BARANG/i;

function isPebPdfText(text) {
  return PEB_TITLE_RE.test(text || "");
}

// Tanggal gaya dokumen bea cukai (DD-MM-YYYY) -> ISO
function pebDateToISO(dmy) {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec((dmy || "").trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
}
function pebNum(s) {
  if (s == null) return null;
  const n = Number(String(s).replace(/,/g, ""));
  return isFinite(n) ? n : null;
}

/* tabel "LEMBAR LANJUTAN DOKUMEN PELENGKAP PABEAN" */
function parsePebDocTable(text) {
  /* Nama dokumen yang dikenal CEISA (pdfcDokumenPeb, pdf-ceisa.js): nomor
     boleh berspasi -- "INVOICE DDI - CRBM - XII - 074 - 20261203 03-12-2026"
     tidak lagi terpotong jadi "DDI". Pola lama di bawah hanya cadangan. */
  if (typeof pdfcDokumenPeb === "function") {
    const dmy = (iso) => (/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "") ? iso.slice(8, 10) + "-" + iso.slice(5, 7) + "-" + iso.slice(0, 4) : "");
    const dikenal = pdfcDokumenPeb(text).map((d) => ({ label: d.nama, nomor: d.nomor, tanggalDMY: dmy(d.tanggal) }));
    if (dikenal.length) return dikenal;
  }
  const rows = [];
  const re = /^\s*(\d{1,2})\s+([A-Z][A-Z0-9()/.\-\s]*?)\s+(\S+)\s+(\d{2}-\d{2}-\d{4})\s*$/gm;
  let m;
  while ((m = re.exec(text))) {
    rows.push({
      label: m[2].trim(),
      nomor: m[3].trim(),
      tanggalDMY: m[4],
    });
  }
  return rows;
}

/* barang (kolom 47..54, halaman lanjutan) */
const PEB_ITEM_HEADERS = [
  { key: "no", re: /^47\.$/ },
  { key: "uraian", re: /^48\.\s*-?Pos\s*Tarif/i },
  { key: "izin", re: /^49\.\s*Perizinan/i },
  { key: "he", re: /^50\.\s*HE\s*barang/i },
  { key: "satuan", re: /^51\.\s*-?\s*Jumlah\s*&\s*Jenis/i },
  { key: "negara", re: /^52\.\s*Negara\s*Asal/i },
  { key: "nilai", re: /^54\.\s*Nilai\s*Ekspor/i },
];

/* Kolom barang dari blok teks kolom 48 satu barang -- Uraian, Merk,
   Tipe, Ukuran (juga Spesifikasi lain & Kode Barang bila tercetak) --
   masing-masing ke kolomnya sendiri di jadwal (KOLOM_NAMA_BARANG,
   helpers.js), apa adanya: "TANPA MEREK" juga. Kolom yang tidak
   tercetak tidak diisi (nilai bawaan newItem()). Label "Kode Barang"
   yang tertinggal sebagai isi dianggap kosong. */
function parsePebItemKolom(blockText) {
  const joined = blockText.replace(/\s+/g, " ").trim();
  // Buang "- <pos tarif>" di depan & "- EKSPOR BIASA/..." di belakang.
  const s = joined
    .replace(/^-\s*\d{6,10}\s*/, "")
    .replace(/-\s*EKSPOR\s+[A-Z\s]+$/i, "")
    .trim();
  const bersih = (v) => {
    const x = String(v || "").replace(/^-\s+/, "").replace(/,\s*$/, "").trim();
    return /^kode\s+barang$/i.test(x) ? "" : x;
  };
  const kolom = {};
  // Uraian = teks sebelum "Merk:" (atau seluruhnya kalau tidak ada).
  const uraianM = /^-?\s*(.+?)(?=,?\s*Merk\s*:|$)/i.exec(s);
  if (uraianM && uraianM[1]) kolom.namaBarang = bersih(uraianM[1]);
  [
    ["merek", /Merk\s*:\s*([^,]*)/i],
    ["tipe", /Tipe\s*:\s*([^,]*)/i],
    ["ukuran", /Ukuran\s*:\s*([^,]*)/i],
    ["spesifikasiLain", /Spesifikasi\s+lain\s*:\s*([^,]*)/i],
    ["kodeBarang", /Kode\s*Barang\s*:\s*([^,]*)/i],
  ].forEach(([field, re]) => {
    const m = re.exec(s);
    if (m) kolom[field] = bersih(m[1]);
  });
  return kolom;
}

function extractPebItems(pagesItems) {
  const items = [];
  pagesItems.forEach((pageItems) => {
    if (!pageItems || !pageItems.length) return;
    const bounds = pdfColumnBounds(pageItems, PEB_ITEM_HEADERS);
    if (!bounds.uraian || !bounds.satuan) return; // halaman ini bukan lembar barang

    const uraianLines = pdfLinesInBox(
      pageItems,
      bounds.uraian.xMin,
      bounds.uraian.xMax,
    );
    // Awal tiap barang = baris "- <8 digit pos tarif>" di kolom 48.
    const starts = [];
    uraianLines.forEach((l) => {
      const m = /^-\s*(\d{6,10})\s*$/.exec(l.text.trim());
      if (m) starts.push({ y: l.y, hsCode: m[1] });
    });
    if (!starts.length) return;

    /* Batas bawah tiap barang = baris awal barang berikutnya, DIKECUALIKAN
       (pdfLinesInBox membuang y <= yBottom). Dulu batasnya 0,5 pt di
       bawah baris itu, sehingga baris pertama barang berikutnya ("-
       84807990", "HE: 0", ...) ikut terbaca sebagai ekor barang ini --
       Kode Barang jadi "- EKSPOR BIASA - 84807990". */
    const footerY = Math.max(
      ...pdfLines(pageItems)
        .filter((l) => /Eksportir\/PPJK|^JAKARTA,/i.test(l.text.trim()))
        .map((l) => l.y),
      -Infinity,
    );

    starts.forEach((st, i) => {
      const yTop = st.y + 1;
      const yBottom =
        i + 1 < starts.length
          ? starts[i + 1].y + 1
          : isFinite(footerY)
            ? footerY
            : -Infinity;
      const yRange = { yTop, yBottom };

      // Baris-baris satu kolom barang ini (kolom yang tidak ada: kosong)
      const kolomBaris = (k) =>
        bounds[k] ? pdfLinesInBox(pageItems, bounds[k].xMin, bounds[k].xMax, yRange).map((l) => l.text.trim()) : [];
      const uraianBaris = kolomBaris("uraian");
      const nameBlock = uraianBaris.join(" ");

      const satuanLines = pdfLinesInBox(
        pageItems,
        bounds.satuan.xMin,
        bounds.satuan.xMax,
        yRange,
      ).map((l) => l.text.trim());

      let qty = null;
      let satuan = "";
      let netto = null;
      let packageText = "";
      satuanLines.forEach((teks) => {
        let m = /^-?\s*([\d,]+\.?\d*)\s+([A-Z]{1,12})\s*(?:\(([A-Z]{1,12})\))?\s*$/i.exec(teks);
        if (m && qty == null) {
          qty = pebNum(m[1]);
          satuan = (m[3] || m[2]).toUpperCase();
          return;
        }
        m = /^-?\s*([\d,]+\.?\d*)\s*Kgs?\b/i.exec(teks);
        if (m && netto == null) {
          netto = pebNum(m[1]);
          return;
        }
        m = /Kemasan\s*:\s*(.+)$/i.exec(teks);
        if (m && !packageText) packageText = m[1].trim();
      });

      const nilaiBaris = kolomBaris("nilai");
      const nilaiHit = nilaiBaris.find((teks) => /^[\d,]+\.?\d*$/.test(teks));
      const nilai = nilaiHit ? pebNum(nilaiHit) : null;

      /* Negara asal barang (kolom 52) -> kode negara; tidak terbaca = tidak
         dibawa (lengkapiKodeBarang). Daerah asal (53) tercetak di bawahnya. */
      const negaraBaris = kolomBaris("negara");
      const negaraAsal = (negaraBaris.length && kodeNegaraPib(negaraBaris.join(" "))) || undefined;

      items.push({
        kolom: parsePebItemKolom(nameBlock),
        negaraAsal,
        hsCode: st.hsCode,
        qty,
        satuan,
        netto,
        nilai,
        package: packageText,
        // Jenis ekspor, HE & BK, daerah asal (data-pabean-baca.js)
        dataPabean: pebBarangDataPabean({ uraian: uraianBaris, he: kolomBaris("he"), negara: negaraBaris }),
      });
    });
  });
  return items;
}

/* ================================================================== */
function parsePebPdfText(text, pagesItems) {
  const notes = [];
  const grab = (re) => {
    const mm = text.match(re);
    return mm ? mm[1].trim() : "";
  };
  // Label field lain sering ikut nempel di ujung baris karena form ini 2 kolom
  const stopAtNextField = (s) =>
    (s || "").split(/\s+\d{1,2}[a]?\.\s+(?=[A-Z])/)[0].trim();

  /* ---- identitas dokumen ---- */
  const noAju = grab(/Nomor Pengajuan\s*:\s*(\S+)/i);
  const docNo = grab(/1\.\s*Nomor Pendaftaran\s*:\s*(\d+)/i);
  // "Tanggal :" pendaftaran ada di baris BERBEDA dari nomornya (kolom kanan "H
  let docDate = "";
  const pendIdx = text.search(/1\.\s*Nomor Pendaftaran/i);
  if (pendIdx !== -1) {
    const win = text.slice(pendIdx, pendIdx + 260);
    const dm = /Tanggal\s*:\s*(\d{2}-\d{2}-\d{4})/i.exec(win);
    if (dm) docDate = pebDateToISO(dm[1]);
  }

  /* pihak-pihak */
  const pembeli = stopAtNextField(grab(/15\.\s*Nama\s*:\s*([^\n]+)/i));
  const penerima = stopAtNextField(grab(/18\.\s*Nama\s*:\s*([^\n]+)/i));
  const party = pembeli || penerima;
  // Forwarder = nama PPJK saja (field 9), sesuai requirement.
  const forwarder = stopAtNextField(grab(/9\.\s*Nama\s*:\s*([^\n]+)/i));

  /* ---- pengangkutan ---- */
  const transportM = text.match(/21\.\s*Cara Pengangkutan\s*:\s*(LAUT|UDARA|DARAT)/i);
  const transport = transportM
    ? transportM[1].toUpperCase() === "UDARA"
      ? "udara"
      : "laut"
    : "";
  const voyage = grab(/23\.\s*No\.\s*Pengangkut[^:\n]*:\s*([^\n]+)/i)
    .split(/\s+\d{1,2}\.\s+/)[0]
    .trim();
  // Nama sarana pengangkut ada di baris SESUDAH labelnya
  let vessel = "";
  const saranaIdx = text.search(/22\.\s*Nama\s*&\s*Bendera\s*Sarana\s*Pengangkut/i);
  if (saranaIdx !== -1) {
    const lines = text.slice(saranaIdx, saranaIdx + 400).split("\n");
    for (let i = 1; i < lines.length && i < 5; i++) {
      const cand = lines[i].split(/\s+\d{1,2}\.\s+/)[0].trim();
      if (
        cand &&
        !/^\d/.test(cand) &&
        !/^(DATA|PPJK|PEMBELI|PENERIMA|EKSPORTIR)\b/i.test(cand) &&
        /^[A-Z][A-Z0-9\s./&'-]{2,45}$/.test(cand)
      ) {
        vessel = cand.trim();
        break;
      }
    }
  }
  const etd = pebDateToISO(
    grab(/24\.\s*Tanggal Perkiraan Ekspor\s*:\s*(\d{2}-\d{2}-\d{4})/i),
  );

  /* ---- pelabuhan (ditampilkan sbg KODE UN/LOCODE, requirement B) ---- */
  const originRaw =
    grab(/25\.\s*Pelabuhan Muat Asal\s*:\s*([^\n]+)/i) ||
    grab(/26\.\s*Pelabuhan Muat Ekspor\s*:\s*([^\n]+)/i);
  const destinationRaw = grab(/28\.\s*Pelabuhan Tujuan\s*:\s*([^\n]+)/i);
  const origin = portDisplay(stopAtNextField(originRaw));
  const destination = portDisplay(stopAtNextField(destinationRaw));

  /* peti kemas & kemasan (field 42/43/44) */
  const petiKemas = (() => {
    const out = { container: "", muatan: "", package: "" };
    const hit44 = pdfFindItem(pagesItems, /^44\.\s*Jenis/i);
    if (!hit44) return out;
    const pageItems = pagesItems[hit44.page] || [];
    const split = hit44.x - 3;

    // Kolom KANAN (field 44) — baris sesudah labelnya = jumlah & jenis kemasan, mis
    const rightLines = pdfLinesInBox(pageItems, split, 100000);
    const i44 = rightLines.findIndex((l) => /^44\.\s*Jenis/i.test(l.text));
    if (i44 !== -1) {
      for (const l of rightLines.slice(i44, i44 + 3)) {
        const cand = l.text.replace(/^44\.[^:]*:?\s*/i, "").trim();
        const cleaned = cand.replace(/\s*\/\s*-\s*$/, "").trim();
        if (/^\d/.test(cleaned)) {
          out.package = cleaned;
          break;
        }
      }
    }

    // Kolom KIRI (field 43) — nomor/ukuran/jenis muatan peti kemas.
    const leftLines = pdfLinesInBox(pageItems, 0, split);
    const i43 = leftLines.findIndex((l) => /^43\.\s*No,\s*Ukuran/i.test(l.text));
    if (i43 !== -1) {
      const blob = leftLines
        .slice(i43, i43 + 4)
        .map((l) => l.text.replace(/^43\.[^:]*/i, "").replace(/^\s*:\s*/, ""))
        .join(" ");
      out.container = pdfTeksKontainer(blob);
      const mu = blob.match(/\b(FCL|LCL)\b/i);
      if (mu) out.muatan = mu[1].toUpperCase();
    }
    return out;
  })();
  const container = petiKemas.container;
  const muatan = petiKemas.muatan;
  const packageText = petiKemas.package;

  /* ---- dokumen pelengkap (invoice / B-L / fasilitas) ---- */
  const docRows = parsePebDocTable(text);
  const findDoc = (re) => docRows.find((r) => re.test(r.label));
  const invoiceRow = findDoc(/^INVOICE$/i);
  const masterRow = findDoc(/MASTER\s*(AWB|B\/?L)/i);
  const houseRow =
    findDoc(/^(HOUSE\s*)?(AWB|B\/?L)$/i) || findDoc(/HOUSE/i);
  const skbRows = docRows.filter((r) => /SURAT KETERANGAN BEBAS/i.test(r.label));
  const ecoRow = findDoc(/ELECTRONIC CERTIFICATE OF ORIGIN|\bE-?COO?\b/i);

  const invoice =
    (invoiceRow && invoiceRow.nomor) ||
    grab(/30\.\s*No\s*&\s*Tgl Invoice\s*:\s*No\.\s*(\S+)/i);

  // Di PEB, B/L biasanya cuma SATU baris (dokumen ekspor jarang punya Master & House sekaligus)
  let masterBL = masterRow ? masterRow.nomor : "";
  let houseBL = houseRow ? houseRow.nomor : "";
  let masterBLDate = masterRow ? pebDateToISO(masterRow.tanggalDMY) : "";
  let houseBLDate = houseRow ? pebDateToISO(houseRow.tanggalDMY) : "";
  if (!masterBL && houseBL) {
    masterBL = houseBL;
    houseBL = "";
    masterBLDate = houseBLDate;
    houseBLDate = "";
  }
  const invoiceDate = invoiceRow ? pebDateToISO(invoiceRow.tanggalDMY) : "";
  /* Semua invoice & Packing List di daftar dokumen PEB -> baris Invoice &
     Packing List form (pasangkanInvoicePl, helpers.js). Tanpa baris invoice
     di daftarnya: invoice dari field 30 saja. */
  const barisInvoice = docRows.filter((r) => /^INVOICE$/i.test(r.label)).map((r) => ({ nomor: r.nomor, tanggal: pebDateToISO(r.tanggalDMY) }));
  const dokInvoice = pasangkanInvoicePl(
    barisInvoice.length ? barisInvoice : [{ nomor: invoice, tanggal: invoiceDate }],
    docRows.filter((r) => /PACKING\s*LIST/i.test(r.label)).map((r) => ({ nomor: r.nomor, tanggal: pebDateToISO(r.tanggalDMY) })),
  );

  const skbList = skbRows.map((r) => {
    const tm = /\(SKB\)\s*([A-Z%0-9]*)/i.exec(r.label);
    const raw = (tm && tm[1] ? tm[1] : "").toUpperCase();
    const known = SKB_TYPE_OPTIONS.includes(raw) && raw !== "LAINNYA" ? raw : null;
    return known
      ? { jenis: known, jenisLainnya: "", nomor: r.nomor, tanggal: pebDateToISO(r.tanggalDMY) }
      : { jenis: "Lainnya", jenisLainnya: raw || "SKB", nomor: r.nomor, tanggal: pebDateToISO(r.tanggalDMY) };
  });
  if (ecoRow) {
    skbList.push({
      jenis: "E-COO",
      jenisLainnya: "",
      nomor: ecoRow.nomor,
      tanggal: pebDateToISO(ecoRow.tanggalDMY),
    });
  }

  /* ---- kepabeanan & biaya ---- */
  const incoterm = grab(/35\.\s*Cara Penyerahan Barang\s*:\s*([A-Z]{3})\b/i).toUpperCase();
  const freight = pebNum(grab(/39\.\s*Biaya Pengangkutan\s*:\s*([\d,.]+)/i));
  const insurance = pebNum(grab(/40\.\s*Asuransi[^:\n]*:\s*([\d,.]+)/i));
  const ndpbm = pebNum(grab(/55\.\s*Nilai Tukar Mata Uang\s*:\s*Rp\.?\s*([\d,.]+)/i));
  const nilaiEkspor = pebNum(grab(/38\.\s*Jumlah Nilai Ekspor\s*:\s*([\d,.]+)/i));
  const bruto = pebNum(grab(/45\.\s*Berat Kotor\s*\(kg\)\s*:\s*([\d,.]+)/i));
  const netto = pebNum(grab(/46\.\s*Berat Bersih\s*\(kg\)\s*:\s*([\d,.]+)/i));

  /* ---- barang ---- */
  const rawItems = extractPebItems(pagesItems);

  const items = rawItems
    .filter((it) => it.kolom.namaBarang || it.hsCode)
    .map((it) => {
      const base = {
        ...newItem(),
        ...it.kolom,
        negaraAsal: it.negaraAsal,
        hsCode: normalizeHsCodeInput(it.hsCode),
        jenisBarang: "BARANG JADI",
        qty: it.qty != null ? it.qty : 0,
        satuan: it.satuan || "",
        netto: it.netto != null ? it.netto : 0,
      };
      // Harga satuan = Nilai Ekspor barang itu / qty (kolom 54 memang nilai TOTAL per barang
      if (it.nilai != null && base.qty) {
        base.harga = roundNum(it.nilai / base.qty, 4);
      }
      /* Kemasan per barang ("Kemasan: 1 BX", kolom 51) -> kolom Kemasan
         (jumlah + jenis), sama dengan PIB & Excel CEISA. */
      const kemas = /^\s*(\d+(?:[.,]\d+)?)\s*([A-Za-z][A-Za-z\s]*)?$/.exec(it.package || "");
      if (kemas && pebNum(kemas[1]) > 0) {
        base.packing = String(pebNum(kemas[1]));
        base.packingUnit = (kemas[2] || "").trim().toUpperCase();
      }
      if (Object.keys(it.dataPabean || {}).length) base.dataPabean = it.dataPabean;
      return base;
    });

  // Bruto = TOTAL dokumen (field 45 Berat Kotor), di barang pertama saja.
  applyTotalBrutoToFirstItem(items, bruto);

  if (skbList.length && items.length) {
    items.forEach((it) => {
      it.skb = skbList.map((sk) => ({ ...sk }));
    });
  }

  /* ---- catatan ---- */
  if (!docNo)
    notes.push(t("w.nomor.tanggal.pendaftaran.peb.tidak.terbaca.da"));
  if (!vessel)
    notes.push(t("w.nama.vessel.sarana.pengangkut.tidak.terbaca.ot"));
  if (!items.length)
    notes.push(
      t("w.tidak.ada.baris.lembar.lanjutan"),
    );
  if (!container && !muatan)
    notes.push(
      t("w.peti.kemas.kosong"),
    );
  notes.push(
    tt(
      "Hasil baca PDF PEB ini best-effort — mohon cek ulang Vessel, Freight/Asuransi, dan berat per barang sebelum simpan.",
      "This PEB PDF was read on a best-effort basis — please double-check the Vessel, Freight/Insurance and per-item weights before saving.",
    ),
  );

  return {
    fields: {
      noAju,
      docNo,
      docDate,
      party,
      forwarder,
      invoice,
      invoiceDate,
      dokInvoice,
      masterBL,
      masterBLDate,
      houseBL,
      houseBLDate,
      transport,
      vessel,
      voyage,
      container,
      muatan,
      origin,
      destination,
      etd,
      incoterm,
      freight,
      insurance,
      ndpbm,
      package: packageText,
      bruto,
      netto,
      nilaiEkspor,
      // Isian PEB lain yang tidak punya kolom sendiri (core/data-pabean.js)
      dataPabean: pebDataPabean(text, pagesItems),
    },
    items,
    notes,
    modeHint: "export",
    source: "pdf-peb",
    isPeb: true,
  };
}
