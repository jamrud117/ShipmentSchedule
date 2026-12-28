"use strict";

/* IMPORT DARI PDF (dokumen PIB BC 2.0) */
const PDFJS_VER = "6.1.200";
/* Decoder WebAssembly pdf.js (JBIG2, JPEG 2000, profil warna ICC).
   WAJIB untuk membaca PDF hasil scan: mesin fotokopi / scanner kantor
   hampir selalu menyimpan halaman sebagai gambar JBIG2, dan tanpa
   wasmUrl pdf.js menolak menggambarnya -- halaman keluar KOSONG tanpa
   pesan galat (invoice scan AI2602950 persis begitu). Hanya diunduh
   kalau PDF-nya memang memuat gambar jenis itu. Wajib berakhiran "/". */
const PDFJS_WASM_URL = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VER}/wasm/`;
let pdfjsLibPromise = null;
// Unduhan yang gagal tidak diingat: percobaan berikutnya mengunduh lagi
function ensurePdfJs() {
  if (!pdfjsLibPromise) {
    pdfjsLibPromise = import(
      `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VER}/build/pdf.mjs`
    ).then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VER}/build/pdf.worker.mjs`;
      return lib;
    }).catch((e) => {
      pdfjsLibPromise = null;
      const pesan = tt("Pembaca PDF gagal dimuat. Periksa koneksi internet, lalu coba lagi.", "The PDF reader failed to load. Check your internet connection, then try again.");
      throw Object.assign(new Error(pesan), { pembacaGagal: true, cause: e });
    });
  }
  return pdfjsLibPromise;
}

/* Susun ulang item teks PDF.

   Pengelompokan baris & penyusunan teksnya ada di pdfLines()
   (js/import/pdf-coords.js), yang dimuat lebih dulu.

   Dulu berkas ini punya SALINANNYA SENDIRI — groupPdfItemsIntoLinesWithMeta,
   30-an baris yang mengerjakan hal yang sama persis: mengurutkan potongan
   dari atas ke bawah lalu kiri ke kanan, dan menyisipkan spasi kalau jarak
   antar potongan melebihi 15% ukuran font. Ambang 15% itu hasil
   penyetelan terhadap PDF PIB yang sesungguhnya; dua salinan berarti
   penyetelan berikutnya cuma masuk ke salah satunya, dan yang satu lagi
   diam-diam tetap salah.

   Keduanya sudah dibuktikan mengeluarkan hasil yang identik sebelum
   disatukan — lihat uji "dua pembaca baris PDF sudah jadi satu". */
function groupPdfItemsIntoLines(items, yTolerance = 2.5) {
  return pdfLines(items, yTolerance).map((l) => l.text);
}

// Dokumen pdf.js dari berkas pilihan pengguna; galatnya berpesan untuk pengguna (galatBerkas, ui/dom.js)
async function bukaPdf(file) {
  const lib = await ensurePdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  try {
    return await lib.getDocument({ data, wasmUrl: PDFJS_WASM_URL }).promise;
  } catch (e) {
    throw galatBerkas(e && e.name === "PasswordException"
      ? tt("PDF ini terkunci kata sandi. Simpan salinan tanpa kata sandi, lalu pilih lagi.", "This PDF is password-protected. Save a copy without the password, then choose it again.")
      : tt("PDF ini rusak atau tidak bisa dibuka. Pakai berkas aslinya, lalu pilih lagi.", "This PDF is damaged or can't be opened. Use the original file, then choose it again."), e);
  }
}

async function extractPdfText(file) {
  const pdfjsLib = await ensurePdfJs();
  const pdf = await bukaPdf(file);
  const pageTexts = [];
  const pagesItems = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    pageTexts.push(groupPdfItemsIntoLines(content.items).join("\n"));
    pagesItems.push(content.items);
  }
  /* pdf & lib ikut dikembalikan: mesin EXIM (impor CIPL di dispatch.js)
     membaca halamannya sendiri lewat EximEngine.pdfPagesFromDocument;
     pembaca invoice (fund-invoice-import.js) memakai pdf untuk OCR bila
     PDF-nya hasil scan (tanpa teks), dan pageTexts untuk memecah PDF
     berisi beberapa dokumen. */
  return { text: pageTexts.join("\n\n"), pageTexts, pagesItems, pdf, lib: pdfjsLib };
}

/* PDF hasil scan yang sudah disisipi teks oleh mesin atau aplikasi scannya ("searchable
   PDF"): yang terlihat gambar halamannya, teksnya sendiri tidak digambar (mode teks 3). Teks
   itu tebakan OCR mesin scan -- huruf O dan angka 0 di nomor kerap tertukar -- jadi pembaca
   invoice (fund-invoice-import.js) membaca gambarnya sendiri. */
async function pdfTeksTakTerlihat(pdf) {
  const { OPS } = await ensurePdfJs();
  const menulis = [OPS.showText, OPS.showSpacedText, OPS.nextLineShowText, OPS.nextLineSetSpacingShowText];
  let ada = false;
  for (let p = 1; p <= pdf.numPages; p++) {
    const { fnArray, argsArray } = await (await pdf.getPage(p)).getOperatorList();
    const simpanan = [];
    let mode = 0;
    for (let i = 0; i < fnArray.length; i++) {
      const fn = fnArray[i];
      if (fn === OPS.save) simpanan.push(mode);
      else if (fn === OPS.restore) mode = simpanan.length ? simpanan.pop() : mode;
      else if (fn === OPS.setTextRenderingMode) mode = argsArray[i][0];
      else if (menulis.includes(fn)) {
        if (mode !== 3) return false; // teks yang terlihat: PDF digital
        ada = true;
      }
    }
  }
  return ada;
}

/* Tanggal (DD-MM-YYYY) & angka gaya dokumen bea cukai -- dipakai pembaca
   PIB (di sini) & PEB (pdf-peb.js) */
function pabeanTglISO(dmy) {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec((dmy || "").trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
}
// Angka gaya PIB: koma = pemisah ribuan, titik = desimal (mis
function pabeanAngka(s) {
  if (s == null) return null;
  const n = Number(String(s).replace(/,/g, ""));
  return isFinite(n) ? n : null;
}

// Dipakai handler file-change utk memutuskan "PDF ini PIB atau bukan" TANPA bergantung ke field
const PIB_TITLE_RE = /PEMBERITAHUAN\s+IMPOR\s+BARANG/i;

/* PITA BARANG DI HALAMAN PIB — kerangka bersama.

   Dua kolom PIB dibaca dengan cara yang sama persis: temukan tiap baris
   "Pos Tarif :", jadikan Y-nya batas ATAS sebuah pita, dan Y baris
   "Pos Tarif" berikutnya jadi batas BAWAH-nya. Pita terakhir ditutup
   oleh tabel pungutan / blok tanda tangan di kaki halaman.

   Yang BERBEDA cuma dua: header mana yang menentukan batas kiri-kanan,
   dan apa yang dilakukan pada baris-baris di dalam pita. Sisanya —
   geometri pitanya — sama, dan dulu ditulis dua kali. Geometri seperti
   ini justru yang paling berbahaya kalau bercabang: perbaikan di satu
   kolom tidak ikut ke kolom lain, dan hasilnya baru ketahuan sebagai
   angka netto yang meleset di satu jenis cetakan PIB saja.

   `ambil` menerima array baris dalam satu pita dan mengembalikan satu
   hasil untuk barang itu. */
function pibPitaBarang(pagesItems, nItems, opsi) {
  if (!nItems || !pagesItems || !pagesItems.length) return [];
  const results = [];
  pagesItems.forEach((rawItems) => {
    if (!rawItems || !rawItems.length) return;
    const allLines = pdfLines(rawItems);

    /* Y baris "Pos Tarif :" diambil dari Y item TERTINGGI di baris itu,
       BUKAN dari l.y — satu baris bisa memuat potongan dengan Y yang
       sedikit berbeda, dan yang menentukan batas pita adalah yang
       paling atas. */
    const lineTopY = (l) => Math.max(...l.items.map((it) => it.transform[5]));
    const posTarifLines = allLines.filter((l) => /Pos Tarif\s*:/.test(l.text));
    if (!posTarifLines.length) return;

    // Batas bawah wilayah barang: tabel pungutan / blok tanda tangan.
    const endYs = allLines
      .filter((l) => /Jenis Pungutan|JAKARTA,|Importir\/PPJK/.test(l.text))
      .map(lineTopY);
    const pageBottomY = endYs.length ? Math.max(...endYs) : -Infinity;

    /* Batas kolom dicari dari posisi header-nya sendiri, bukan angka
       tetap — lebar kolom berbeda antar cetakan CEISA. */
    const kiri = pdfFindItemOnPage(rawItems, opsi.headerKiri);
    const kanan = pdfFindItemOnPage(rawItems, opsi.headerKanan);
    const xMin = kiri ? kiri.x - opsi.geserKiri : opsi.xMinCadangan;
    const xMax = kanan && kanan.x > xMin ? kanan.x - 6 : opsi.xMaxCadangan;

    posTarifLines.forEach((line, i) => {
      const yTop = lineTopY(line) + 1;
      const yBottom =
        i + 1 < posTarifLines.length
          ? lineTopY(posTarifLines[i + 1]) + 1
          : pageBottomY;
      results.push(opsi.ambil(pdfLinesInBox(rawItems, xMin, xMax, { yTop, yBottom })));
    });
  });
  return results;
}

// Ekstraksi qty/satuan/netto per barang berdasarkan KOORDINAT, bukan urutan baris teks
function extractItemUraianColumn(pagesItems, nItems) {
  const results = pibPitaBarang(pagesItems, nItems, {
    headerKiri: /^32\.\s*-?\s*Pos Tarif/i,
    headerKanan: /^33\.\s*Keterangan/i,
    geserKiri: 8,
    xMinCadangan: 20,
    xMaxCadangan: 200,
    // Digabung dengan SPASI (bukan baris baru) supaya sub-field yang terpotong di tengah
    ambil: (lines) =>
      lines.map((l) => l.text.trim()).filter(Boolean).join(" "),
  });
  return results.length === nItems ? results : [];
}

/* KOLOM 33 (Keterangan) per barang -> No. Urut dokumen yang DITAUTKAN ke
   barang itu (padanan sheet BARANGDOKUMEN Excel CEISA). Tiap rujukan
   ditulis "- <NAMA FASILITAS / DOKUMEN> (<No. Urut>)" -- No. Urut = nomor
   baris dokumennya di lembar Pemenuhan Persyaratan/Fasilitas:
     "- KETERANGAN PAJAK (5)"                                 -> "5"
     "- PREFERENSI TARIF IMPORTASI ASEAN-KOREA (AKFTA) (7)"   -> "7"
     "- SURAT PERSETUJUAN IMPOR DEP.DAG (8 - 1)"              -> "8"
   (angka kedua = urutan barang di dokumen izinnya). Kurung berisi huruf
   ("(AKFTA)") bukan No. Urut. Rujukan yang terpotong dua baris disambung
   dulu. Jumlah pita tidak sama dengan jumlah barang -> [] (tidak terbaca,
   bukan tebakan). */
function extractItemKeteranganColumn(pagesItems, nItems) {
  const results = pibPitaBarang(pagesItems, nItems, {
    headerKiri: /^33\.\s*Keterangan/i,
    headerKanan: /^34\.\s*Tarif/i,
    geserKiri: 6,
    xMinCadangan: 204,
    xMaxCadangan: 292,
    ambil: (lines) => {
      const teks = lines.map((l) => l.text.trim()).filter(Boolean).join(" ");
      return [...teks.matchAll(/\(\s*(\d+)\s*(?:-\s*\d+\s*)?\)/g)].map((m) => String(Number(m[1])));
    },
  });
  return results.length === nItems ? results : [];
}

function extractItemDetailColumn(pagesItems, nItems) {
  const results = pibPitaBarang(pagesItems, nItems, {
    // Batas kolom field 35 dari posisi header-nya (dulu di-hardcode 393-468)
    headerKiri: /^35\.\s*-?\s*Jumlah dan Jenis/i,
    headerKanan: /^36\.\s*-?\s*Nilai Pabean/i,
    geserKiri: 6,
    xMinCadangan: 393,
    xMaxCadangan: 468,
    ambil: (lines) => lines.map((l) => l.text.trim()),
  });

  if (results.length !== nItems) return [];

  // Token bisa berawalan "-" (varian cetakan CEISA tertentu) dan satuan bisa TERPECAH jadi beberapa
  const numTok = (s) => {
    const m = /^-?\s*([\d,]+\.?\d*)$/.exec((s || "").trim());
    return m ? pabeanAngka(m[1]) : null;
  };
  // "SET (SET)" -> "SET" · "NUMBER OF PACKAGE (PK)" -> "PK"
  const satuanCode = (s) => {
    const teks = (s || "").trim();
    const inKurung = /\(([A-Z0-9]{1,12})\)\s*$/i.exec(teks);
    if (inKurung) return inKurung[1].toUpperCase();
    return teks.split("(")[0].trim().toUpperCase();
  };
  // Teks satuan yang terpecah disambung
  const joinSatuanParts = (texts) => {
    const out = [];
    let buf = "";
    texts.forEach((teks) => {
      const cur = (buf ? buf + " " : "") + teks;
      if (/\([A-Z0-9]{1,12}\)\s*$/i.test(teks)) {
        out.push(cur);
        buf = "";
      } else {
        buf = cur;
      }
    });
    if (buf) out.push(buf);
    return out;
  };
  // Urutan baku field 35 (atas ke bawah, per barang): [0] jumlah satuan barang
  return results.map((tokens) => {
    const nums = [];
    const texts = [];
    tokens.forEach((tok) => {
      const n = numTok(tok);
      if (n != null) nums.push(n);
      else if ((tok || "").trim()) texts.push(tok.trim().replace(/^-\s*/, ""));
    });
    const satuanParts = joinSatuanParts(texts);
    // Urutan baku field 35: jumlah satuan barang, berat bersih, lalu jumlah kemasan
    const qty = nums.length > 0 ? nums[0] : null;
    const netto = nums.length > 1 ? nums[1] : null;
    const pkgQty = nums.length > 2 ? nums[2] : null;
    const satuan = satuanParts.length ? satuanCode(satuanParts[0]) : "";
    const pkgJenis =
      satuanParts.length > 1 ? satuanCode(satuanParts[1]) : satuan;
    if (qty == null || qty <= 0 || !satuan || netto == null) return null;
    return {
      qty,
      satuan,
      netto,
      // Kemasan per barang (requirement C: "Package Per Item (Import)
      packageQty: pkgQty,
      packageJenis: pkgJenis,
    };
  });
}

/* Negara asal satu barang PIB -> kode negara: kode dalam kurung lebih
   dulu ("KOREA, REPUBLIC OF (KR)"), lalu kode / namanya sendiri
   (kodeNegara, negara.js) -- sebelum sub-isian berikutnya. */
function kodeNegaraPib(teks) {
  const s = String(teks || "");
  const kurung = /\(\s*([A-Z]{2})\s*\)/.exec(s);
  if (kurung && NEGARA_PER_KODE.has(kurung[1])) return kurung[1];
  return kodeNegara(s.split(/\s*(?:Pos Tarif|Kondisi|Merk)\b/i)[0].replace(/[,;.\s]+$/, ""));
}

function parsePibPdfText(text, pagesItems) {
  const notes = [];
  const grab = (re) => {
    const mm = text.match(re);
    return mm ? mm[1].trim() : "";
  };
  // Field 1-baris yang labelnya kadang kena tempel nomor field LAIN di ujungnya
  const stopAtNextField = (s) =>
    (s || "").split(/\s+\d{1,2}[a]?\.\s+(?=[A-Z])/)[0].trim();

  // --- Lembar "Pemenuhan Persyaratan/Fasilitas": baris per baris
  const docTableRe =
    /(\d+)\s+(\d{3})\s+([A-Z][A-Z()./\-\s]*?)\s*No\.\s*([^\n]+?)(?:\s+YA\s*\/\s*TIDAK)?\s*\n\s*[^\n]{0,20}?Tgl\.\s*(\d{2}-\d{2}-\d{4})/g;
  const docRows = [];
  let m;
  while ((m = docTableRe.exec(text))) {
    const nomorClean = m[4]
      .trim()
      .replace(/\s+YA\s*\/\s*TIDAK\s*$/i, "")
      .trim();
    // seri = No. Urut dokumen di lembar ini -- dirujuk kolom 33 tiap barang (extractItemKeteranganColumn)
    docRows.push({ seri: String(Number(m[1])), kode: m[2], label: m[3].trim(), nomor: nomorClean, tanggalDMY: m[5] });
  }
  const findDoc = (re) => docRows.find((r) => re.test(r.label));
  const invoiceRow = findDoc(/^INVOICE$/i);
  // "AWB" (udara) atau "B/L" polos (laut) sama-sama berarti dokumen level house
  const houseRow = findDoc(/^(AWB|B\/?L)$/i) || findDoc(/HOUSE/i);
  const masterRow = findDoc(/MASTER\s*(AWB|B\/?L)/i);

  /* Fasilitas (SKB, Masterlist, COO), PI, LS, Polis Asuransi & dokumen
     lain dari lembar yang sama -- kode dokumennya ikut dibaca, aturannya
     sama dengan Excel CEISA (kenaliDokumenPelengkap, helpers.js). PI, LS
     & polis: daftar nomor + tanggal; dokumen lain (selain invoice & B/L-
     AWB, yang punya isian sendiri) dicatat beserta kodenya. */
  const skbList = [];
  const dokPelengkap = dokPelengkapKosong();
  docRows.forEach((r) => {
    const tanggal = pabeanTglISO(r.tanggalDMY);
    const kenal = kenaliDokumenPelengkap(r);
    if (kenal && kenal.pengiriman) return tambahDokumenPengiriman(dokPelengkap[kenal.pengiriman], r.nomor, tanggal);
    if (!kenal) {
      if (!KODE_DOKUMEN_BERISIAN.has(kodeDokumen(r.kode))) tambahDokumenPengiriman(dokPelengkap.lain, r.nomor, tanggal, r.kode);
      return;
    }
    // Dokumen yang sama di dua baris: satu entri, kedua No. Urut-nya tetap dikenali
    const sama = skbList.find((sk) => sk.jenis === kenal.jenis && sk.nomor === r.nomor);
    if (sama) return sama.seri.push(r.seri);
    skbList.push({ jenis: kenal.jenis, jenisLainnya: kenal.jenisLainnya, nomor: r.nomor, tanggal, seri: [r.seri] });
  });

  // --- Nomor Aju & Nomor/Tanggal Pendaftaran (SPPB): diambil dari baris "Nomor Pengajuan : ..
  const noAju = grab(/Nomor Pengajuan\s*:\s*(\S+)/);
  const pendaftaranMatch =
    text.match(/\bNomor\s*:\s*(\d+)\s*Tanggal\s*:\s*(\d{2}-\d{2}-\d{4})/) ||
    text.match(
      /G\.\s*Nomor dan Tanggal Pendaftaran[\s\S]*?\n(\d{4,})\n(\d{2}-\d{2}-\d{4})/,
    );

  // --- Field berlabel jelas yang isinya 1 baris
  const stripTrailingRegNo = (s) => (s || "").replace(/\s+\d{4,}\s*$/, "").trim();
  const partyName = stripTrailingRegNo(
    stopAtNextField(grab(/(?:^|\n)1\.\s*Nama,\s*Alamat\s*:\s*([^\n]+)/)) ||
      stopAtNextField(grab(/1a\.\s*Nama,\s*Alamat\s*:\s*([^\n]+)/)),
  );
  // Nama Forwarder diambil dari nama PPJK (field 7)
  const forwarder = stopAtNextField(
    grab(/7\.\s*Nama,\s*Alamat\s*:?\s*([^\n]+)/),
  );
  const pelabuhanMuat = grab(/12\.\s*Pelabuhan Muat\s*:\s*([^\n]+)/);
  const transportMatch = text.match(
    /9\.\s*Cara Pengangkutan\s*:\s*(UDARA|LAUT)/i,
  );
  const etaMatch = text.match(
    /11\.\s*Perkiraan Tanggal Tiba\s*:\s*(\d{2}-\d{2}-\d{4})/,
  );
  // Pelabuhan Tujuan sering kepotong jadi 2 baris (nama lalu kode bandara/pelabuhan)
  const destM = text.match(/14\.\s*Pelabuhan Tujuan\s*:\s*([^\n]+)\n([^\n]+)/);
  let destination = destM ? destM[1].trim() : "";
  if (destM && /^[A-Z]{3,6}$/.test(destM[2].trim()))
    destination += " " + destM[2].trim();
  // Incoterm paling stabil diambil dari field "23
  const incoterm = grab(/23\.\s*Nilai\s*:\s*([A-Z]{3})\b/).toUpperCase();
  const nilaiFobMatch = text.match(/23\.\s*Nilai\s*:\s*[A-Z]*\s*([\d,.]+)/);
  const asuransiMatch = text.match(/24\.\s*Asuransi\/LDN\s*:\s*([\d,.]+)/);
  const freightMatch = text.match(/25\.\s*Freight\s*:\s*([\d,.]+)/);
  // NDPBM: labelnya ("22
  const ndpbmMatch = text.match(/US DOLLAR\s+([\d,.]+)/i);
  // Berat Kotor/Berat Bersih TOTAL (field 29/30) + Package (field 28, "Jumlah, Jenis
  const berat27to30Idx = text.search(/Berat Kotor[^\n]*Berat Bersih/);
  const berat27to30Window =
    berat27to30Idx === -1
      ? ""
      : text.slice(berat27to30Idx, berat27to30Idx + 400);
  // Baris kemasan: dimulai angka lalu kata kemasan umum (PACKAGE/COLLI/ KEMASAN/dst)
  const packageTextMatch = berat27to30Window.match(
    /^(\d+\s+(?:PACKAGE|PACKAGES|KEMASAN|COLLI|CARTON|CARTONS|KOLI|PALLET|PALLETS|CRATE|CRATES|DRUM|DRUMS|BOX|BOXES)\b[^\n]*)$/im,
  );
  // Field 28 sering memuat uraian kemasan yang panjang: "4 BOX, WOODEN, NATURAL WOOD
  const packageDefault = (() => {
    const raw = packageTextMatch ? packageTextMatch[1].trim() : "";
    if (!raw) return "";
    const m = /^([\d.,]+)\s+([A-Za-z]+)/.exec(raw);
    return m ? `${m[1]} ${m[2].toUpperCase()}` : raw.replace(/[,\s]+$/, "");
  })();
  // Angka berat: baris APA PUN dlm jendela ini yg diakhiri PERSIS 2 angka desimal
  const beratNumMatch = berat27to30Window.match(
    /^[^\n]*?([\d,]+\.\d+)\s+([\d,]+\.\d+)\s*$/m,
  );
  const beratMatch = beratNumMatch
    ? [beratNumMatch[0], packageDefault, beratNumMatch[1], beratNumMatch[2]]
    : null;
  /* BM/PPN/PPh dari tabel "Jenis Pungutan" (field 37/41/43).

     Tabel itu punya ENAM kolom:
       Dibayar | Ditanggung | Ditunda | Tidak Dipungut | Dibebaskan | Telah Dilunasi
     Yang dicatat aplikasi ini HANYA kolom pertama — Dibayar. PPh yang
     dibebaskan tetap tercetak di kolom "Dibebaskan" (mis. 1.687.300),
     tapi itu bukan uang yang dikeluarkan.

     Ada DUA tata letak, tergantung bagaimana PDF-nya diekstrak:

     (a) sebaris —  "41. PPN  7,424,266.00  0.00  0.00 ..."

     (b) TERPISAH — nomor, label, lalu barisan angkanya sendiri:
           40.  41.  42.  43.  44.
           Cukai  PPN  PPnBM  PPh  TOTAL
           0.00 0.00 0.00 0.00 0.00 0.00
           7,424,266.00 0.00 0.00 0.00 0.00 0.00
           ...
         Di sini label dan angkanya cuma bisa dipasangkan lewat URUTAN.

     Bentuk (b) itulah yang membuat regex sebaris mengembalikan 0
     untuk PPN. */
  const bacaPungutan = () => {
    const hasil = {};
    const LABEL = ["BM KITE", "BMT", "BM", "CUKAI", "PPNBM", "PPN", "PPH", "TOTAL"];
    const baris = text.split(/\r?\n/);
    const antre = [];

    const cocokLabel = (teks) => {
      const bersih = teks.replace(/^\d+\.\s*/, "").trim().toUpperCase();
      // "BM KITE" & "PPnBM" harus diuji SEBELUM "BM"/"PPN"
      return LABEL.find((l) => bersih === l) || null;
    };

    baris.forEach((rawLine) => {
      const teks = rawLine.trim();
      if (!teks) return;

      // (a) label + angka pada satu baris
      const sebaris = teks.match(
        /^(?:\d+\.\s*)?(BM KITE|BMT|BM|Cukai|PPnBM|PPN|PPh|TOTAL)\s+((?:[\d.,]+\s*)+)$/i,
      );
      if (sebaris) {
        const nama = sebaris[1].toUpperCase().replace(/\s+/g, " ");
        const angka = sebaris[2].trim().split(/\s+/);
        if (hasil[nama] == null) hasil[nama] = pabeanAngka(angka[0]);
        return;
      }

      // (b) baris berisi LABEL saja -> masuk antrean
      const label = cocokLabel(teks);
      if (label) {
        antre.push(label);
        return;
      }

      // (b) baris berisi ANGKA saja -> dipasangkan dengan label terdepan
      if (/^[\d.,]+(?:\s+[\d.,]+)+$/.test(teks)) {
        const nama = antre.shift();
        if (!nama) return;
        const angka = teks.split(/\s+/);
        if (hasil[nama] == null) hasil[nama] = pabeanAngka(angka[0]);
      }
    });
    return hasil;
  };
  const pungutanMap = bacaPungutan();
  const bmM = pungutanMap["BM"] != null ? pungutanMap["BM"] : null;
  const ppnM = pungutanMap["PPN"] != null ? pungutanMap["PPN"] : null;
  const pphM = pungutanMap["PPH"] != null ? pungutanMap["PPH"] : null;

  // --- Nama sarana pengangkut & no
  let vessel = "";
  let voyage = "";
  const saranaWindow = text.match(/Nama Sarana Pengangkutan[\s\S]{0,320}/);
  if (saranaWindow) {
    const w = saranaWindow[0];
    // Dua gaya penomoran voyage yg sama-sama umum: huruf lalu angka (kode maskapai penerbangan, mis
    const voyM = w.match(/\b([A-Z]{1,3}\d{3,5}|\d{3,5}[A-Z]{1,2})\b/);
    if (voyM) voyage = voyM[1];
    const EXCLUDE_WORDS = [
      "PENGIRIM",
      "PENJUAL",
      "PEMILIK",
      "IMPORTIR",
      "PPJK",
      "NAMA SARANA",
    ];
    /* Nama sarana pengangkut selalu TEPAT DI BAWAH baris moda */
    const barisW = w.split("\n").map((l) => l.trim());
    const idxModa = barisW.findIndex((l) =>
      /^(LAUT|UDARA|DARAT)\s+\d+$/.test(l),
    );
    if (idxModa !== -1) {
      for (let i = idxModa + 1; i < Math.min(idxModa + 5, barisW.length); i++) {
        const cand = barisW[i];
        if (!cand) continue;
        if (/^[A-Z]{2}$/.test(cand)) continue; // kode bendera, bukan nama
        if (/^\d{2}-\d{2}-\d{4}$/.test(cand)) break; // sudah sampai tanggal
        if (
          /^[A-Z][A-Z0-9\s./&'-]{2,45}$/.test(cand) &&
          !EXCLUDE_WORDS.some((word) => cand.includes(word))
        ) {
          vessel = cand;
          break;
        }
      }
    }
    // Cadangan untuk cetakan yang susunannya berbeda.
    if (!vessel) {
      const candidate = barisW.find(
        (l) =>
          /^[A-Z][A-Z0-9\s./&'-]{3,45}$/.test(l) &&
          !/^\d/.test(l) &&
          !EXCLUDE_WORDS.some((word) => l.includes(word)),
      );
      if (candidate) vessel = candidate;
    }
  }

  // --- Kontainer & Jenis Muatan (field 27, requirement A: "Kontainer
  const petiKemas = (() => {
    const out = { container: "", muatan: "" };
    const hit27 = pdfFindItem(pagesItems, /^27\.\s*Nomor/i);
    const hit28 = pdfFindItem(pagesItems, /^28\.\s*Jumlah/i);
    if (!hit27) return out;
    const pageItems = pagesItems[hit27.page] || [];
    const xMax = hit28 && hit28.x > hit27.x ? hit28.x - 3 : hit27.x + 200;
    // Wilayah vertikal: dari baris header 27 ke bawah, berhenti sebelum header tabel barang
    const stopY = (() => {
      const hit = pdfFindItemOnPage(pageItems, /^32\.\s*-?\s*Pos Tarif/i);
      return hit ? hit.y : -Infinity;
    })();
    const lines = pdfLinesInBox(pageItems, hit27.x - 3, xMax, {
      yTop: hit27.y - 1,
      yBottom: stopY,
    });
    const blob = lines.map((l) => l.text).join(" ");
    out.container = pdfTeksKontainer(blob);
    const mu = blob.match(/\b(FCL|LCL|EMPTY)\b/i);
    if (mu) out.muatan = mu[1].toUpperCase();
    return out;
  })();

  // --- Tanggal B/L & AWB (dipakai menurunkan ETD — requirement A: "ETD
  const masterBlM = text.match(
    /Master-BL\/AWB\s*:\s*No\.\s*(\S+)\s*Tgl\.\s*(\d{2}-\d{2}-\d{4})/i,
  );
  const houseBlM = text.match(
    /17\.\s*House-BL\/AWB\s*:\s*No\.\s*(\S+)\s*Tgl\.\s*(\d{2}-\d{2}-\d{4})/i,
  );
  const masterBlDate =
    (masterBlM && pabeanTglISO(masterBlM[2])) ||
    (masterRow && pabeanTglISO(masterRow.tanggalDMY)) ||
    "";
  const houseBlDate =
    (houseBlM && pabeanTglISO(houseBlM[2])) ||
    (houseRow && pabeanTglISO(houseRow.tanggalDMY)) ||
    "";

  const fields = {
    noAju,
    docNo: pendaftaranMatch ? pendaftaranMatch[1] : "",
    docDate: pendaftaranMatch ? pabeanTglISO(pendaftaranMatch[2]) : "",
    party: partyName,
    forwarder,
    container: petiKemas.container,
    muatan: petiKemas.muatan,
    invoice: invoiceRow ? invoiceRow.nomor : "",
    invoiceDate: invoiceRow ? pabeanTglISO(invoiceRow.tanggalDMY) : "",
    /* Semua invoice (380) & Packing List (217) di lembar dokumen --
       dipasangkan jadi baris Invoice & Packing List form (helpers.js:
       pasangkanInvoicePl). invoice / invoiceDate = yang pertama. */
    dokInvoice: pasangkanInvoicePl(
      docRows.filter((r) => kodeDokumen(r.kode) === "380" || /^INVOICE$/i.test(r.label)).map((r) => ({ nomor: r.nomor, tanggal: pabeanTglISO(r.tanggalDMY) })),
      docRows.filter((r) => kodeDokumen(r.kode) === "217").map((r) => ({ nomor: r.nomor, tanggal: pabeanTglISO(r.tanggalDMY) })),
    ),
    dokPelengkap,
    masterBL: masterRow ? masterRow.nomor : (masterBlM ? masterBlM[1] : ""),
    houseBL: houseRow ? houseRow.nomor : (houseBlM ? houseBlM[1] : ""),
    masterBlDate,
    houseBlDate,
    origin: portDisplay(pelabuhanMuat),
    destination: portDisplay(destination),
    incoterm,
    transport: transportMatch
      ? transportMatch[1].toUpperCase() === "UDARA"
        ? "udara"
        : "laut"
      : "",
    vessel,
    voyage,
    ndpbm: ndpbmMatch ? pabeanAngka(ndpbmMatch[1]) : null,
    freight: freightMatch ? pabeanAngka(freightMatch[1]) : null,
    insurance: asuransiMatch ? pabeanAngka(asuransiMatch[1]) : null,
    // PIB final sudah bulat ke ribuan; dibulatkan lagi = sama (aturan satu, bulatkanBm)
    bm: bulatkanBm(bmM),
    ppn: ppnM,
    pph: pphM,
    // "2 PACKAGE, Tanpa Merk" -> "2 PACKAGE"
    package: (packageDefault || "")
      .replace(/,\s*(Tanpa\s+Merk|Tanpa\s+Merek|-)\s*$/i, "")
      .trim(),
    // Isian PIB lain yang tidak punya kolom sendiri (core/data-pabean.js), + Packing List (217)
    dataPabean: (() => {
      const dp = pibDataPabean(text, pagesItems);
      const pl = docRows.find((r) => kodeDokumen(r.kode) === "217");
      return pl ? rapikanDataPabean(Object.assign({ packingListNomor: pl.nomor, packingListTanggal: pabeanTglISO(pl.tanggalDMY) }, dp)) : dp;
    })(),
  };

  /* ETD & ETA (terapkanTanggalDokumen, apply-to-form.js): ETD mengikuti
     tanggal Master / House B/L-AWB di atas; ETA = Perkiraan Tanggal Tiba
     (field 11). */
  fields.eta = etaMatch ? pabeanTglISO(etaMatch[1]) : "";
  if (!masterBlDate && !houseBlDate) notes.push(t("w.tanggal.bl.awb.tidak.terbaca"));

  // --- Barang: field 32 form resmi BC 2.0 urutannya SELALU "Pos Tarif HS" dulu
  const TAX_COLUMN_BLEED =
    /\s+-?\s*(?:KETERANGAN PAJAK\b|SURAT PERSETUJUAN\b|LAPORAN SURVEYOR\b|PREFERENSI TARIF\b|IMPOR(?:TASI)?\s+(?:DEP\.?DAG\b|[A-Z-]+(?:\s*\([A-Z]+\))?)|METODE\s*\d|(?:BM|PPH|PPN|PPnBM|Cukai)\s+\d+(?:[.,]\d+)?\s*%)/i;
  const posTarifMatches = [];
  const posTarifRe = /Pos Tarif\s*:\s*(\d+)/g;
  let ptm;
  while ((ptm = posTarifRe.exec(text))) {
    posTarifMatches.push({ index: ptm.index, hsCode: ptm[1].trim() });
  }
  // Koordinat (lebih diandalkan) dicoba duluan
  const columnResults = extractItemDetailColumn(
    pagesItems,
    posTarifMatches.length,
  );
  const uraianBlocks = extractItemUraianColumn(
    pagesItems,
    posTarifMatches.length,
  );
  // Kolom 33, 34 & 36 per barang -> item.dataPabean (data-pabean-baca.js)
  const dataBarang = pibBarangDataPabean(pagesItems, posTarifMatches.length);
  // Kolom 33: No. Urut dokumen yang ditautkan ke tiap barang ([] = tidak terbaca)
  const rujukanBarang = extractItemKeteranganColumn(pagesItems, posTarifMatches.length);
  const rawItems = posTarifMatches
    .map((pt, i) => {
      const blockEnd =
        i + 1 < posTarifMatches.length
          ? posTarifMatches[i + 1].index
          : text.length;
      // Blok hasil potong koordinat lebih dipercaya
      const block = uraianBlocks[i] || text.slice(pt.index, blockEnd);
      // Uraian = teks setelah "Uraian :" sampai sub-field berikutnya
      const uraianRe =
        /Uraian\s*:\s*(.+?)(?=\s*(?:Merk\s*:|Kondisi\s*Brg|Negara\s*:|Pos Tarif\s*:)|$)/i;
      const uraianM = uraianRe.exec(block);
      const mtuM =
        /Merk:\s*([^,\n]*),\s*Tipe:\s*([^,\n]*),\s*Ukuran:\s*([^,\n]*),/i.exec(
          block,
        );
      const spekM = /Spesifikasi lain:\s*([^,\n]*),/i.exec(block);
      const kodeM = /Kode\s*Barang\s*:\s*([^,\n]*)/i.exec(block);

      /* Kolom barang CEISA masing-masing ke kolomnya sendiri di jadwal
         (KOLOM_NAMA_BARANG, helpers.js), apa adanya -- "TANPA MEREK"
         juga. Yang tidak tercetak tidak diisi: nilai bawaan newItem(). */
      const kolom = {};
      if (uraianM) kolom.namaBarang = stripFieldLabels(uraianM[1].trim().split(TAX_COLUMN_BLEED)[0].trim());
      if (mtuM) {
        kolom.merek = mtuM[1].trim();
        kolom.tipe = mtuM[2].trim();
        kolom.ukuran = mtuM[3].trim();
      }
      if (spekM) kolom.spesifikasiLain = spekM[1].trim();
      if (kodeM) kolom.kodeBarang = kodeM[1].trim();
      /* Kondisi barang & negara asal (D.32) -- tidak selalu tercetak
         terbaca. Yang tidak terbaca undefined, bukan kosong: isian barang
         lama / bawaan form yang berlaku (lengkapiKodeBarang). */
      const kondisiM = /Kondisi\s*(?:Brg|Barang)\.?\s*:?\s*(BUKAN\s+BARU|TIDAK\s+BARU|BARU|BEKAS|[12]\b)/i.exec(block);
      const negaraM = /Negara(?:\s*Asal)?\s*:?\s*([^\n]+)/i.exec(block);

      // Fallback berbasis teks (jarang cocok krn kolom sering ke-gabung)
      const col = columnResults[i];
      let qty = null;
      let netto = null;
      let satuan = "";
      if (col) {
        qty = col.qty;
        netto = col.netto;
        satuan = col.satuan;
      } else {
        const qtyM =
          /Pos Tarif\s*:\s*\d+[^\n]*\n\s*([\d.]+)\n\s*([\d.]+)\n\s*(\d+)\n\s*([A-Z]+)\s*\(([A-Z]+)\)/.exec(
            block,
          );
        if (qtyM) {
          qty = pabeanAngka(qtyM[1]);
          netto = pabeanAngka(qtyM[2]);
          satuan = qtyM[4];
        }
      }
      return {
        kolom,
        kondisiBarang: kondisiM ? kodeKondisiBarang(kondisiM[1]) : undefined,
        negaraAsal: (negaraM && kodeNegaraPib(negaraM[1])) || undefined,
        namaBarang: kolom.namaBarang || "",
        hsCode: pt.hsCode,
        qty,
        netto,
        satuan,
        packageQty: col ? col.packageQty : null,
        packageJenis: col ? col.packageJenis : "",
        dataPabean: dataBarang[i],
        // No. Urut dokumen di kolom 33 barang ini; undefined = kolomnya tidak terbaca
        rujukan: rujukanBarang[i],
      };
    })
    .filter((it) => it.namaBarang);

  // Berat Kotor (bruto) di form BC 2.0 CUMA ada di level pengiriman (field 29, total)
  const totalBrutoVal = beratMatch ? pabeanAngka(beratMatch[2]) : null;

  const items = rawItems.map((it, idx) => {
    const base = {
      ...newItem(),
      ...it.kolom,
      kondisiBarang: it.kondisiBarang,
      negaraAsal: it.negaraAsal,
      hsCode: it.hsCode,
      ...(it.dataPabean && Object.keys(it.dataPabean).length ? { dataPabean: it.dataPabean } : {}),
      /* Jenis barang dibiarkan mengikuti buku (newItem()). PIB memang
         dokumen impor, jadi hasilnya sama saja -- tapi nilai mati di
         sini akan salah begitu berkasnya dibuka dari buku Export,
         dan kesalahan seperti itu sudah pernah terjadi lewat jalur
         Excel CEISA. */
    };
    const gotQty = it.qty != null;
    if (gotQty) base.qty = it.qty;
    /* Kemasan PER BARANG dari kolom field 35 ("Jumlah dan Jenis Kemasan").

       MASUK KE `packing` + `packingUnit`, BUKAN `package`. Kolom
       `package` sekarang bernama "Dimensi" dan hanya berlaku di buku
       Export — di buku Import ia disembunyikan lewat CSS. Dulu hasil
       baca PIB ditulis ke situ sebagai satu teks "2 CS", jadi angkanya
       memang terbaca dari PDF tapi mendarat di kolom yang tidak
       kelihatan. Dari sisi pengguna: kemasannya "tidak terekstrak".

       Nilai 0 SENGAJA dibiarkan kosong. Di PIB, jumlah kemasan
       ditulis penuh pada satu barang dan 0 pada sisanya karena
       barang-barang itu berbagi peti yang sama — dan kolom Kemasan
       yang kosong memang berarti "ikut baris di atas". Menulis "0" di
       situ justru mengaburkan artinya. */
    if (it.packageQty != null && it.packageQty > 0) {
      base.packing = fmtPibNumber(it.packageQty, 2);
      base.packingUnit = it.packageJenis || "";
    }
    if (it.netto != null) base.netto = it.netto;
    if (it.satuan) base.satuan = it.satuan;
    if (rawItems.length === 1 && gotQty) {
      const nilaiFob = nilaiFobMatch ? pabeanAngka(nilaiFobMatch[1]) : null;
      if (nilaiFob != null && base.qty)
        base.harga = roundNum(nilaiFob / base.qty, 4);
    }
    if (!gotQty) {
      notes.push(
        t("w.barang.qty.tidak.terbaca", { n: idx + 1, nama: it.namaBarang }),
      );
    }
    return base;
  });
  // Bruto = TOTAL dokumen (field 29), ditaruh di barang pertama saja.
  applyTotalBrutoToFirstItem(items, totalBrutoVal);

  /* Cadangan: kalau field 35 tidak memuat rincian kemasan per barang,
     dipakai total dokumen dari field 28 ("2 PACKAGE, Tanpa Merk"),
     ditaruh di barang pertama.

     Ikut pindah ke `packing` + `packingUnit` dengan alasan yang sama
     seperti di atas — `package` sekarang kolom Dimensi, tidak tampil
     di buku Import. Angka dan jenisnya dipisah di sini supaya kolom
     Kemasan berisi bilangan yang bisa dijumlahkan, bukan teks. */
  if (items.length && !items.some((it) => (it.packing || "").trim())) {
    const m = /^\s*(\d+(?:[.,]\d+)?)\s*([A-Za-z][A-Za-z\s]*)?/.exec(packageDefault || "");
    if (m) {
      items[0].packing = m[1];
      items[0].packingUnit = (m[2] || "").trim().toUpperCase();
    }
  }

  if (rawItems.length > 1 && rawItems.some((it) => it.qty != null)) {
    notes.push(
      t("y.harga.satuan.tidak.dihitung"),
    );
  }

  /* FASILITAS PER BARANG -- lembar Pemenuhan Persyaratan/Fasilitas memuat
     SATU daftar dokumen untuk seluruh PIB; barang mana memakai dokumen mana
     tertulis di KOLOM 33 (Keterangan) barangnya, lewat No. Urut dokumen
     (extractItemKeteranganColumn). Aturannya sama dengan BARANGDOKUMEN
     Excel CEISA (excel-bc.js):
       - dokumen yang disebut kolom 33 sebuah barang -> barang itu saja;
       - tidak disebut barang mana pun -> semua barang (Masterlist, SKB
         PPN/PPh memang berlaku umum), KECUALI COO: COO selalu per barang
         dan menentukan tarif BM-nya (tarif preferensi, tarifBmBarangBerlaku),
         jadi tidak dipasang ke barang mana pun -- catatan meminta
         memasangnya sendiri.
     Kolom 33 tidak terbaca (jumlah pita tidak sama dengan jumlah barang,
     atau hanya teks tanpa koordinat): semua dokumen dianggap tidak
     tertaut -- kecuali PIB SATU barang, yang dokumennya pasti untuk barang
     itu (COO juga). */
  if (skbList.length && items.length) {
    const rujukan = rawItems.map((it) => it.rujukan);
    const terbaca = rujukan.every(Array.isArray);
    const disebut = new Set(terbaca ? [].concat(...rujukan) : []);
    const tertaut = (sk) => sk.seri.some((x) => disebut.has(x));
    const satuBarang = items.length === 1 && !terbaca;
    const umum = skbList.filter((sk) => !tertaut(sk));
    const umumSemua = umum.filter((sk) => sk.jenis !== "E-COO" || satuBarang);
    const cooTakTertaut = umum.filter((sk) => sk.jenis === "E-COO" && !satuBarang);
    const isian = (sk) => ({ jenis: sk.jenis, jenisLainnya: sk.jenisLainnya, nomor: sk.nomor, tanggal: sk.tanggal });
    items.forEach((it, i) => {
      const milik = terbaca ? skbList.filter((sk) => sk.seri.some((x) => rujukan[i].includes(x))) : [];
      it.skb = milik.concat(umumSemua.filter((sk) => !milik.includes(sk))).map(isian);
    });
    const daftar = (xs) => xs.map((sk) => `${skbEntryLabel(sk)} ${sk.nomor}`.trim()).join(", ");
    if (disebut.size && skbList.some(tertaut)) notes.push(t("y.fasilitas.pdf.per.barang"));
    if (umumSemua.length && items.length > 1)
      notes.push(t(terbaca ? "y.fasilitas.umum.semua.barang" : "y.fasilitas.diterapkan.semua.barang", { daftar: daftar(umumSemua) }));
    if (cooTakTertaut.length)
      notes.push(t(terbaca ? "y.coo.pdf.tidak.tertaut.barang" : "y.coo.pdf.kolom33.tidak.terbaca", { daftar: daftar(cooTakTertaut) }));
  }

  if (!fields.docNo)
    notes.push(
      t("w.nomor.tanggal.pendaftaran.sppb.tidak.terbaca.d"),
    );
  if (!fields.vessel)
    notes.push(
      t("w.nama.vessel.maskapai.tidak.terbaca.otomatis.da"),
    );
  if (!items.length)
    notes.push(
      t("w.tidak.ada.baris.pos.tarif"),
    );
  if (!skbList.length)
    notes.push(
      t("w.tidak.ditemukan.entri.skb.atau.e.coo.di.lembar"),
    );
  notes.push(
    t("y.hasil.baca.pdf.best.effort"),
  );

  /* BC 1.1 (field 18) -> tahap Manifest di Progres Dokumen
     (progresDariDokumenPabean, doc-steps.js), sama dengan Excel CEISA. */
  const progres = fields.dataPabean.bc11Tanggal
    ? { bc11: { nomor: fields.dataPabean.bc11Nomor || "", tanggal: fields.dataPabean.bc11Tanggal } }
    : undefined;

  return {
    fields,
    items,
    notes,
    modeHint: "import",
    source: "pdf",
    isPib: PIB_TITLE_RE.test(text),
    ...(progres ? { progres } : {}),
  };
}
