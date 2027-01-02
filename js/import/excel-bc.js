"use strict";

/* IMPORT DARI EXCEL (dokumen BC mentah: sheet HEADER, ENTITAS */
function excelSerialToISODate(serial) {
  const epoch = Date.UTC(1899, 11, 30);
  const dt = new Date(epoch + Math.round(serial) * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const MONTH_ABBR_IDX = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};
// Robust terhadap beberapa kemungkinan bentuk tanggal dari SheetJS: string ISO
function excelValueToISODate(v) {
  if (v == null || v === "") return "";
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return "";
    /* Dibulatkan ke menit terdekat: SheetJS (cellDates) membuat tanggal
       lokal dari offset zona waktu tahun 1899 yang berdetik -- di WIB
       hasilnya 23:59:48 HARI SEBELUMNYA untuk tanggal tanpa jam. */
    v = new Date(Math.round(v.getTime() / 60000) * 60000);
    const y = v.getFullYear();
    const m = String(v.getMonth() + 1).padStart(2, "0");
    const d = String(v.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  if (typeof v === "number") return excelSerialToISODate(v);
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2,4})$/);
  if (m) {
    const mon = MONTH_ABBR_IDX[m[2].toLowerCase()];
    if (mon != null) {
      let yr = parseInt(m[3], 10);
      if (yr < 100) yr += 2000;
      return `${yr}-${String(mon + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    }
  }
  m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  return "";
}

function excelStr(v) {
  return v == null ? "" : String(v).trim();
}
// Diteruskan ke parseLooseNumber() (js/ui/number-input.js)
function excelNum(v) {
  return parseLooseNumber(v);
}
/* Nama kolom dibakukan: huruf besar, spasi tunggal, garis bawah =
   spasi ("Seri Barang", "SERI_BARANG " -> "SERI BARANG"). Satu kepala
   kolom yang ditulis lain membuat seluruh kolomnya tidak terbaca --
   untuk SERI BARANG artinya urutan barang & pasangan fasilitasnya ikut
   kacau tanpa ada yang tampak salah. */
function kunciKolomExcel(k) {
  return String(k).replace(/_/g, " ").replace(/\s+/g, " ").trim().toUpperCase();
}
function sheetRows(wb, name) {
  if (!wb.Sheets[name]) return [];
  return XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: null }).map((row) => {
    const out = {};
    Object.keys(row).forEach((k) => {
      const kunci = kunciKolomExcel(k);
      if (!(kunci in out)) out[kunci] = row[k];
    });
    return out;
  });
}

/* Kunci Seri Barang / Seri Dokumen: angka dibaca sebagai angka ("1", 1,
   "001" sama), selain itu teksnya. Lembar BARANG, BARANGDOKUMEN &
   DOKUMEN ditautkan lewat kunci ini. */
function kunciSeri(v) {
  const s = String(v == null ? "" : v).trim();
  const n = Number(s);
  return s !== "" && Number.isFinite(n) ? String(n) : s.toUpperCase();
}

/* Seri Barang ringkas untuk catatan: "1–3, 5, 8–10" (berurutan dirangkai) */
function ringkasSeriBarang(daftar) {
  const angka = daftar.map(Number);
  if (angka.some((n) => !Number.isInteger(n))) return daftar.join(", ");
  const bagian = [];
  angka.forEach((n, i) => {
    const akhir = bagian[bagian.length - 1];
    if (akhir && n === akhir[1] + 1 && i > 0) akhir[1] = n;
    else bagian.push([n, n]);
  });
  return bagian.map(([a, b]) => (a === b ? String(a) : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`)).join(", ");
}

/* Diurutkan NUMERIK menaik menurut Seri Barang -- bukan urutan baris
   apa adanya. Baris mentah CEISA TIDAK selalu berurutan (nemu di data
   sungguhan: 1, 4, 3, 2, 6, ...). Seri yang bukan angka didorong ke
   BELAKANG; yang setara tetap di urutan aslinya. */
function urutMenurutSeri(daftar, seriDari) {
  return daftar
    .map((x, i) => {
      const k = kunciSeri(seriDari(x));
      const n = k === "" ? NaN : Number(k);
      return { x, i, n: Number.isFinite(n) ? n : Infinity };
    })
    .sort((a, b) => (a.n === b.n ? a.i - b.i : a.n - b.n))
    .map((y) => y.x);
}

// Buang label field ("Tipe :", "Merek :", dst) yang kadang ke-ikut dalam teks deskripsi
function stripFieldLabels(s) {
  return (s || "")
    .replace(
      /\b(?:Merk|Merek|Tipe|Ukuran|Spesifikasi(?:\s+lain)?)\s*:\s*/gi,
      "",
    )
    .replace(/\s{2,}/g, " ")
    .trim();
}

/* KOLOM BARANG CEISA -> kolom yang SAMA di jadwal (KOLOM_NAMA_BARANG,
   helpers.js), satu lawan satu dan apa adanya -- "TANPA MEREK" & "-"
   juga, karena itulah isian CEISA-nya (nama barang yang ditampilkan
   melewatinya sendiri, rapiBagianNama). Kolom yang tidak ada di berkas
   tidak diisi: nilai bawaan newItem() yang berlaku. */
const KOLOM_BARANG_DRAFT = {
  kodeBarang: "KODE BARANG",
  namaBarang: "URAIAN",
  merek: "MEREK",
  tipe: "TIPE",
  ukuran: "UKURAN",
  spesifikasiLain: "SPESIFIKASI LAIN",
};
function kolomBarangDraft(row) {
  const out = {};
  Object.entries(KOLOM_BARANG_DRAFT).forEach(([field, kolom]) => {
    if (kolom in row) out[field] = stripFieldLabels(excelStr(row[kolom]));
  });
  return out;
}

/* KODE CEISA PER BARANG -> kolom yang sama di jadwal: KODE KONDISI
   BARANG (1 = BARU, 2 = BUKAN BARU) & KODE NEGARA ASAL (kode negara
   ISO). Kolom yang ada di berkas: isinya, boleh kosong. Yang tidak ada:
   undefined -- bukan kosong: isian barang lama / bawaan form yang
   berlaku (lengkapiKodeBarang, apply-to-form.js). */
const KOLOM_KODE_DRAFT = {
  kondisiBarang: "KODE KONDISI BARANG",
  negaraAsal: "KODE NEGARA ASAL",
};
function kodeBarangDraft(row) {
  const out = {};
  Object.entries(KOLOM_KODE_DRAFT).forEach(([field, kolom]) => {
    out[field] = kolom in row ? excelStr(row[kolom]).toUpperCase() : undefined;
  });
  return out;
}

/* RESPON CEISA (sheet RESPON: KODE RESPON, NOMOR RESPON, TANGGAL
   RESPON) -> progres dokumen (doc-steps.js). Kode yang dikenal:
     2003 = SPPB terbit -- tanggal SPPB. SPPB hanya terbit sesudah billing
            dibayar, jadi Billing ikut "sudah dibayar" (progresDariDokumen
            Pabean);
     2005 = SPJM, JALUR MERAH -- bukan SPPB: tahap SPJM diterima pada
            tanggalnya dan jalur PIB = merah. SPPB baru dicentang bila
            respon 2003-nya menyusul (sesudah pemeriksaan fisik).
   Baris yang kodenya sama lebih dari satu: yang tanggalnya paling akhir.

   Selain kode, TULISANNYA juga dibaca: SPJM / "JALUR MERAH", SPJH /
   "JALUR HIJAU", MITA / "JALUR PRIORITAS" -- di kolom mana pun pada baris
   RESPON, atau isi kolom JALUR HEADER bila ada. Tanpa kode 2005 atau
   tulisan itu jalur dibiarkan kosong (SPPB saja tidak membedakan hijau
   dari MITA): menebak jalur lebih buruk daripada tidak tahu. Merah
   mengalahkan yang lain (SPJM bisa terbit menyusul). */
const KODE_RESPON_SPPB = "2003";
const KODE_RESPON_SPJM = "2005";
const kodeRespon = (r) => excelStr(r && r["KODE RESPON"]);
function responTerakhir(respon, cocok) {
  return respon
    .filter(cocok)
    .map((r) => ({ r, tgl: excelValueToISODate(r["TANGGAL RESPON"]) }))
    .sort((a, b) => String(b.tgl).localeCompare(String(a.tgl)))
    .map((x) => x.r)[0] || null;
}
const teksSpjm = (v) => /\bSPJM\b|JALUR MERAH/i.test(String(v == null ? "" : v));
// Respon SPJM: kode 2005, atau baris yang menyebut SPJM / "Jalur Merah"
function responSpjm(respon) {
  return (
    responTerakhir(respon, (r) => kodeRespon(r) === KODE_RESPON_SPJM) ||
    responTerakhir(respon, (r) => Object.keys(r).some((k) => k !== "TANGGAL RESPON" && teksSpjm(r[k])))
  );
}
function jalurDariTeks(teks, kolomJalur) {
  const isi = String(teks == null ? "" : teks).toUpperCase().replace(/\s+/g, " ").trim();
  if (!isi) return "";
  if (/\bSPJM\b|JALUR MERAH/.test(isi) || (kolomJalur && /^MERAH\b/.test(isi))) return "merah";
  if (/\bSPJH\b|JALUR HIJAU/.test(isi) || (kolomJalur && /^HIJAU\b/.test(isi))) return "hijau";
  if (/\bMITA\b|JALUR PRIORITAS/.test(isi)) return "mita";
  return "";
}
function jalurDokumenCeisa(respon, header) {
  const temu = new Set();
  if (respon.some((r) => kodeRespon(r) === KODE_RESPON_SPJM)) temu.add("merah");
  ["JALUR", "KODE JALUR", "NAMA JALUR"].forEach((k) => {
    const j = jalurDariTeks(header[k], true);
    if (j) temu.add(j);
  });
  respon.forEach((r) => Object.values(r).forEach((v) => {
    const j = jalurDariTeks(v, false);
    if (j) temu.add(j);
  }));
  return ["merah", "hijau", "mita"].find((j) => temu.has(j)) || "";
}
function tanggalResponNpe(respon) {
  const r = respon.find((x) => Object.values(x).some((v) => /\bNPE\b|NOTA PELAYANAN EKSPOR/i.test(String(v == null ? "" : v))));
  return r ? excelValueToISODate(r["TANGGAL RESPON"]) : "";
}

/* DRAFT BC 2.3 (impor ke Kawasan Berikat). Lembar & kolomnya sama dengan
   PIB; yang berbeda pihaknya (3 pengusaha Kawasan Berikat, 5 pemasok),
   kantornya (KODE KANTOR = kantor pengawas, kantor bongkarnya kolom
   sendiri), dan izinnya ikut jadi dokumen (920). Disamakan di buku
   kerjanya, jadi pembaca & pemeriksaan PIB memakainya apa adanya.
   true = BC 2.3; memanggilnya dua kali tidak mengubah apa pun lagi. */
function samakanBc23(wb) {
  const h = sheetRows(wb, "HEADER")[0] || {};
  if (String(Number(excelStr(h["KODE DOKUMEN"])) || bcDariAju(h["NOMOR AJU"])) !== "23") return false;
  const ubah = (nama, fn) => {
    if (!wb.Sheets[nama]) return;
    const [kepala = [], ...baris] = XLSX.utils.sheet_to_json(wb.Sheets[nama], { header: 1, defval: null });
    const kolom = (k) => kepala.findIndex((x) => kunciKolomExcel(x) === k);
    wb.Sheets[nama] = XLSX.utils.aoa_to_sheet([kepala].concat(fn(baris, kolom)));
  };
  ubah("HEADER", (baris, kolom) => {
    const [kantor, bongkar] = [kolom("KODE KANTOR"), kolom("KODE KANTOR BONGKAR")];
    if (kantor >= 0 && bongkar >= 0) baris.forEach((b) => (b[kantor] = b[bongkar] = b[bongkar] || b[kantor]));
    return baris;
  });
  ubah("ENTITAS", (baris, kolom) => {
    const kode = kolom("KODE ENTITAS");
    const jadi = { 3: ["1"], 5: ["9", "10"] };
    return baris.flatMap((b) => (jadi[excelStr(b[kode])] || [b[kode]]).map((k) => b.map((v, i) => (i === kode ? k : v))));
  });
  ubah("DOKUMEN", (baris, kolom) => baris.filter((b) => excelStr(b[kolom("KODE DOKUMEN")]) !== "920"));
  return true;
}

function parseBcExcelWorkbook(wb) {
  const bc23 = samakanBc23(wb);
  const notes = [];
  const header = sheetRows(wb, "HEADER")[0] || {};
  const respon = sheetRows(wb, "RESPON");
  const entitas = sheetRows(wb, "ENTITAS");
  const dokumen = sheetRows(wb, "DOKUMEN");
  const pengangkut = sheetRows(wb, "PENGANGKUT")[0] || {};
  const kemasan = sheetRows(wb, "KEMASAN");
  const kontainer = sheetRows(wb, "KONTAINER");
  const barangTarif = sheetRows(wb, "BARANGTARIF");
  const barangDokumen = sheetRows(wb, "BARANGDOKUMEN");
  /* Barang diurutkan menurut SERI BARANG lebih dulu (urutMenurutSeri),
     baru dipetakan. Urutan inilah yang dipakai APA ADANYA untuk nomor
     Seri di tabel barang (dihitung dari POSISI baris, item-table.js) dan
     untuk memasangkan barang yang sudah ada di form (apply-to-form.js),
     jadi di sinilah ditentukan baris mana jadi "Seri Barang 1" dst.
     Seluruh rincian satu baris -- kolom barang, HS, jumlah, nilai,
     berat, kemasan, fasilitas -- dibaca dari baris BARANG-nya sendiri
     atau lewat Seri Barang-nya, tidak pernah lewat posisi. */
  const barang = urutMenurutSeri(sheetRows(wb, "BARANG"), (row) => row["SERI BARANG"]);

  const barisDokumen = (...codes) =>
    dokumen.find((r) => codes.includes(excelStr(r["KODE DOKUMEN"]))) || null;
  const nomorDokumen = (row) => (row ? excelStr(row["NOMOR DOKUMEN"]) : "");
  const tanggalDokumen = (row) => (row ? excelValueToISODate(row["TANGGAL DOKUMEN"]) : "");
  // Tanggal HEADER pertama yang terisi dari beberapa nama kolom
  const tanggalHeader = (...kolom) => kolom.map((k) => excelValueToISODate(header[k])).find(Boolean) || "";
  // Invoice & B/L-AWB beserta tanggalnya (kode dokumen: lihat masterBL di bawah)
  const dokMaster = barisDokumen("704", "741");
  const dokHouse = barisDokumen("714", "703") || barisDokumen("705", "740");
  const dokInvoice = barisDokumen("380");
  // BM/PPN/PPH: dijumlahkan dari sheet BARANGTARIF (rincian per barang)
  const sumBarangTarif = (kode) => {
    const rows = barangTarif.filter(
      (r) => excelStr(r["KODE PUNGUTAN"]).toUpperCase() === kode,
    );
    if (!rows.length) return null;
    return roundNum(
      rows.reduce((sum, r) => sum + excelNum(r["NILAI BAYAR"]), 0),
      2,
    );
  };

  const shipper = entitas.find((r) => excelStr(r["KODE ENTITAS"]) === "9");

  const kodeCaraAngkut = excelStr(pengangkut["KODE CARA ANGKUT"]);
  const transport =
    kodeCaraAngkut === "4" ? "udara" : kodeCaraAngkut === "1" ? "laut" : "";

  const modeHint =
    header["KODE JENIS EKSPOR"] != null
      ? "export"
      : bc23 || header["KODE JENIS IMPOR"] != null
        ? "import"
        : "";

  const packageStr = kemasan
    .map((r) => {
      const jml = r["JUMLAH KEMASAN"];
      const kode = excelStr(r["KODE KEMASAN"]);
      return [jml != null ? excelNum(jml) : "", kode]
        .filter((v) => v !== "")
        .join(" ");
    })
    .filter((v) => v)
    .join(", ");

  /* PETI KEMAS (sheet KONTAINER): Nomor, Ukuran, Jenis Muatan & Tipe --
     isian peti kemas CEISA. Ke isian Container jadwal satu kontainer per
     bagian, "NOMOR / UKURAN / MUATAN" (teksKontainer, helpers.js) --
     bentuk yang dibaca balik Cek PIB/PEB. KODE JENIS KONTAINER (8 FCL,
     7 LCL, 4 Empty) mengisi Jenis Muatan jadwal, KODE TIPE KONTAINER
     (1 General/Dry Cargo ... 99) Tipe Kontainer -- masing-masing hanya
     bila semua kontainernya sama. Nomor segel tidak ada di draft. */
  const daftarKontainer = kontainer
    .map((r) => ({
      nomor: excelStr(r["NOMOR KONTINER"] != null ? r["NOMOR KONTINER"] : r["NOMOR KONTAINER"]),
      ukuran: excelStr(r["KODE UKURAN KONTAINER"]),
      jenis: excelStr(r["KODE JENIS KONTAINER"]),
      tipe: excelStr(r["KODE TIPE KONTAINER"]),
    }))
    .filter((k) => k.nomor);
  const containerStr = daftarKontainer.map(teksKontainer).join(", ");
  const muatanKontainer = [...new Set(daftarKontainer.map((k) => muatanDariKode(k.jenis)).filter(Boolean))];
  const tipeKontainer = [...new Set(daftarKontainer.map((k) => kodeTipeKontainer(k.tipe)).filter(Boolean))];

  /* Tanggal SPPB = TANGGAL RESPON pada baris KODE RESPON 2003; tanggal
     SPJM (jalur merah) dari baris 2005 -- lihat RESPON CEISA di atas. */
  const sppbRespon = responTerakhir(respon, (r) => kodeRespon(r) === KODE_RESPON_SPPB);
  const respTanggal = sppbRespon
    ? excelValueToISODate(sppbRespon["TANGGAL RESPON"])
    : "";
  const spjmRespon = responSpjm(respon);
  const spjmTanggal = spjmRespon ? excelValueToISODate(spjmRespon["TANGGAL RESPON"]) : "";
  /* Jalur merah tanpa SPPB: barang masih diperiksa -- Tanggal SPPB
     dibiarkan kosong (bukan diganti Tanggal Daftar seperti berkas tanpa
     respon SPPB lainnya). */
  const merahBelumSppb = !sppbRespon && !!spjmRespon;
  if (merahBelumSppb) {
    notes.push(t("y.respon.2005.jalur.merah", { tanggal: spjmTanggal ? fmtDate(spjmTanggal) : "-" }));
  } else if (respon.length && !sppbRespon) {
    notes.push(
      t("y.respon.2003.tidak.ditemukan"),
    );
  }

  const bmTarif = sumBarangTarif("BM");
  const ppnTarif = sumBarangTarif("PPN");
  const pphTarif = sumBarangTarif("PPH");
  /* CADANGAN rumus saat salah satu (atau ketiganya) tidak punya baris
     di BARANGTARIF -- HANYA untuk Import. Export tidak kena BM/PPN/PPH
     sama sekali, jadi BARANGTARIF kosong di sana itu WAJAR, bukan data
     yang hilang (lihat catatan di bawah, tidak dipaksa dihitung).

     Nilai Pabean = (CIF + Freight + Asuransi) x NDPBM. Diverifikasi
     lewat berkas CEISA sungguhan: kolom "CIF" pada HEADER/BARANG
     ternyata cuma nilai barangnya saja (BUKAN sudah termasuk ongkos
     kirim & asuransi seperti namanya) — freight & asuransi memang
     ditambahkan terpisah untuk sampai ke Nilai Pabean, dan hasil
     rumus ini cocok PERSIS dengan kolom "CIF RUPIAH" yang sudah
     dihitung CEISA sendiri di berkas ujinya.
       BM  = Nilai Pabean x 5%
       PPN = (Nilai Pabean + BM) x 11%  -- BM 0 -> sama saja x 11% saja
       PPH = Nilai Pabean x 2,5%
     Tarifnya (5% / 11% / 2,5%) tetap seperti diminta, bukan dibaca
     dari kolom TARIF di BARANGTARIF — baris itu sendiri yang kosong,
     jadi tidak ada tarif sungguhan untuk dibaca. Kalau BARANGTARIF
     ADA datanya untuk salah satu jenis pungutan, nilai dari sana yang
     dipakai apa adanya (bmTarif/ppnTarif/pphTarif di atas); rumus ini
     murni pengisi celah yang kosong saja, per jenis pungutan sendiri
     -sendiri — bukan "kalau satu kosong, buang semua". */
  /* bmDasar = BM SEBELUM dibulatkan: itu yang menjadi dasar PPN (Nilai
     Impor = Nilai Pabean + BM seri sebelum dibulatkan). Yang dibawa ke
     form dibulatkan ke atas ke ribuan -- jumlah NILAI BAYAR per seri di
     draft CEISA belum dibulatkan (1.543.235), PIB-nya 1.544.000. */
  let bmDasar = bmTarif,
    ppnFinal = ppnTarif,
    pphFinal = pphTarif,
    dutyDihitungRumus = false;
  if (modeHint === "import" && (bmTarif == null || ppnTarif == null || pphTarif == null)) {
    const cifUsd = header["CIF"] != null ? excelNum(header["CIF"]) : 0;
    const freightUsd = header["FREIGHT"] != null ? excelNum(header["FREIGHT"]) : 0;
    const asuransiUsd = header["ASURANSI"] != null ? excelNum(header["ASURANSI"]) : 0;
    const ndpbmUntukPabean = header["NDPBM"] != null ? excelNum(header["NDPBM"]) : 0;
    if (ndpbmUntukPabean && (cifUsd || freightUsd || asuransiUsd)) {
      const nilaiPabean = (cifUsd + freightUsd + asuransiUsd) * ndpbmUntukPabean;
      if (bmDasar == null) bmDasar = roundNum(nilaiPabean * 0.05, 2);
      if (pphFinal == null) pphFinal = roundNum(nilaiPabean * 0.025, 2);
      if (ppnFinal == null)
        ppnFinal = roundNum((nilaiPabean + (bmDasar || 0)) * 0.11, 2);
      dutyDihitungRumus = true;
    }
  }

  const fields = {
    noAju: excelStr(header["NOMOR AJU"]),
    docNo: excelStr(header["NOMOR DAFTAR"]),
    docDate: respTanggal || (merahBelumSppb ? "" : excelValueToISODate(header["TANGGAL DAFTAR"])),
    incoterm: excelStr(header["KODE INCOTERM"]).toUpperCase(),
    party: shipper ? excelStr(shipper["NAMA ENTITAS"]) : "",
    invoice: nomorDokumen(dokInvoice),
    invoiceDate: tanggalDokumen(dokInvoice),
    /* KODE DOKUMEN mengikuti daftar UN/EDIFACT 1001 yang dipakai BC 2.0:

         704  Master bill of lading      (laut, tingkat master)
         741  Master air waybill         (udara, tingkat master)
         714  House bill of lading       (laut, tingkat house)
         703  House waybill              (udara, tingkat house)
         705  Bill of lading             (laut, umum -- dipakai di tingkat house)
         740  Air waybill                (udara, umum -- dipakai di tingkat house)

       House: 714 / 703 didahulukan, lalu 705 / 740. HATI-HATI untuk moda
       udara: 741 itu Master AWB dan 740 yang house — gampang tertukar
       kalau ditebak dari urutan angkanya. Tanggal dokumennya mengisi
       Tanggal Master / House. */
    masterBL: nomorDokumen(dokMaster),
    masterBLDate: tanggalDokumen(dokMaster),
    houseBL: nomorDokumen(dokHouse),
    houseBLDate: tanggalDokumen(dokHouse),
    freight: header["FREIGHT"] != null ? excelNum(header["FREIGHT"]) : null,
    insurance:
      header["ASURANSI"] != null ? excelNum(header["ASURANSI"]) : null,
    ndpbm: header["NDPBM"] != null ? excelNum(header["NDPBM"]) : null,
    origin: portDisplay(excelStr(header["KODE PELABUHAN MUAT"])),
    destination: portDisplay(excelStr(header["KODE PELABUHAN TUJUAN"])),
    /* ETD & ETA dari tanggal dokumen (terapkanTanggalDokumen,
       apply-to-form.js): ETD = tanggal Master / House B/L-AWB di atas;
       tanpa itu tanggal berangkat / perkiraan tanggal ekspor HEADER. ETA
       = perkiraan tanggal tiba HEADER (TANGGAL TIBA). */
    etd: tanggalHeader("TANGGAL BERANGKAT", "TANGGAL EKSPOR"),
    eta: tanggalHeader("TANGGAL PERKIRAAN TIBA", "PERKIRAAN TANGGAL TIBA", "TANGGAL TIBA"),
    vessel: excelStr(pengangkut["NAMA PENGANGKUT"]),
    voyage: excelStr(pengangkut["NOMOR PENGANGKUT"]),
    transport,
    package: packageStr,
    container: containerStr,
    // Semua kontainer satu jenis muatan / satu tipe -> Jenis Muatan / Tipe Kontainer jadwal; campuran dibiarkan
    muatan: muatanKontainer.length === 1 ? muatanKontainer[0] : "",
    containerType: tipeKontainer.length === 1 ? tipeKontainer[0] : "",
    bm: bulatkanBm(bmDasar),
    ppn: ppnFinal,
    pph: pphFinal,
  };

  /* DOKUMEN PELENGKAP (sheet DOKUMEN, ditautkan ke barang lewat
     BARANGDOKUMEN) -- kenaliDokumenPelengkap() di helpers.js, aturan yang
     sama dengan PIB PDF:
       - fasilitas (Masterlist 912, SKB PPN 456 / PPh 457, COO) -> per
         barang; yang tidak ditautkan ke barang mana pun berlaku untuk
         semua barang (lembar PIB juga tidak memisahkannya per barang);
       - PI 959, LS 958 & Polis Asuransi 530 -> daftar dokumen pengiriman,
         nomor + tanggal; PI yang ditautkan ke barang jadi PI barang itu;
       - dokumen lain (selain invoice & B/L-AWB, yang punya isiannya
         sendiri) -> dokumen lain jadwal, beserta kodenya.
     Dokumen ber-kode umum (911, 999) / tak dikenal yang ditautkan ke
     barang ditebak dari nomornya. */
  // Seri dokumen di lembar DOKUMEN: kolom SERI (atau SERI DOKUMEN)
  const seriDokumenDari = (r) => kunciSeri(r["SERI"] != null ? r["SERI"] : r["SERI DOKUMEN"]);
  const dokumenBySeri = new Map(
    dokumen
      .filter((r) => seriDokumenDari(r) !== "")
      .map((r) => [seriDokumenDari(r), r]),
  );
  const isiDokumen = (r) => ({ kode: excelStr(r["KODE DOKUMEN"]), nomor: nomorDokumen(r), tanggal: tanggalDokumen(r) });
  // Untuk Cek PIB/PEB (fasilitasBarang): No. Urut = seri dokumennya di sheet DOKUMEN, dan kodenya
  /* COO: KODE FASILITAS dokumennya = skema tarif preferensinya (55 AKFTA,
     54 ACFTA, 06 ATIGA, 69 RCEP, ...; skemaCooDariFasilitas, lartas.js) --
     disimpan dulu, dipetakan ke jenis COO barangnya di bawah (RCEP per
     negara asal barang). */
  const entriFasilitas = (r, kenal) => {
    const d = isiDokumen(r);
    const e = { jenis: kenal.jenis, jenisLainnya: kenal.jenisLainnya || "", nomor: d.nomor, tanggal: d.tanggal, noUrut: seriDokumenDari(r), kode: d.kode };
    if (kenal.jenis === "E-COO") e.kodeFasilitas = excelStr(r["KODE FASILITAS"]);
    return e;
  };
  const skbBySeriBarang = new Map();
  const piBySeriBarang = new Map();
  // Invoice (380) yang ditautkan ke barang -- PIB berinvoice lebih dari satu (item.invoiceNomor)
  const invoiceBySeriBarang = new Map();
  const seriTertaut = new Set();
  barangDokumen.forEach((row) => {
    const seriBarang = row["SERI BARANG"];
    const seriDokumen = row["SERI DOKUMEN"];
    if (seriBarang == null || seriDokumen == null) return;
    const seriDok = kunciSeri(seriDokumen);
    const docRow = dokumenBySeri.get(seriDok);
    if (!docRow) return;
    seriTertaut.add(seriDok);
    const key = kunciSeri(seriBarang);
    if (excelStr(docRow["KODE DOKUMEN"]) === "380") {
      if (!invoiceBySeriBarang.has(key)) invoiceBySeriBarang.set(key, nomorDokumen(docRow));
      return;
    }
    const kenal = kenaliDokumenPelengkap(isiDokumen(docRow), { tebakNomor: true });
    if (!kenal) return;
    if (kenal.pengiriman) {
      if (kenal.pengiriman === "pi" && !piBySeriBarang.has(key)) piBySeriBarang.set(key, nomorDokumen(docRow));
      return;
    }
    if (!skbBySeriBarang.has(key)) skbBySeriBarang.set(key, []);
    const daftar = skbBySeriBarang.get(key);
    const entri = entriFasilitas(docRow, kenal);
    if (!daftar.some((sk) => sk.jenis === entri.jenis && sk.nomor === entri.nomor))
      daftar.push(entri);
  });
  // Seluruh sheet DOKUMEN menurut urutannya: dokumen pengiriman, dokumen lain & fasilitas yang tidak ditautkan
  const dokPelengkap = dokPelengkapKosong();
  const fasilitasUmum = [];
  dokumen.forEach((r) => {
    const tertaut = seriTertaut.has(seriDokumenDari(r));
    const d = isiDokumen(r);
    const kenal = kenaliDokumenPelengkap(d, { tebakNomor: tertaut });
    if (kenal && kenal.pengiriman) tambahDokumenPengiriman(dokPelengkap[kenal.pengiriman], d.nomor, d.tanggal);
    else if (kenal) {
      if (!tertaut) fasilitasUmum.push(entriFasilitas(r, kenal));
    } else if (!KODE_DOKUMEN_BERISIAN.has(d.kode)) tambahDokumenPengiriman(dokPelengkap.lain, d.nomor, d.tanggal, d.kode);
  });
  fields.dokPelengkap = dokPelengkap;
  /* SEMUA invoice (380) & Packing List (217) -- satu PIB/PEB bisa memakai
     beberapa: dipasangkan (pasangkanInvoicePl, helpers.js) dan jadi baris
     Invoice & Packing List form (terapkanInvoiceImpor, apply-to-form.js).
     invoice / invoiceDate di atas tetap invoice pertama. */
  const dokKode = (kode) => dokumen.filter((r) => excelStr(r["KODE DOKUMEN"]) === kode).map((r) => ({ nomor: nomorDokumen(r), tanggal: tanggalDokumen(r) }));
  fields.dokInvoice = pasangkanInvoicePl(dokKode("380"), dokKode("217"));
  /* Fasilitas yang tidak ditautkan ke barang mana pun (fasilitasUmum)
     dipasang ke SEMUA barang -- wajar untuk Masterlist & SKB PPN/PPh yang
     memang berlaku umum. COO TIDAK: COO selalu per barang (di draft CEISA
     ia hanya tertaut ke barang yang memakainya, lewat BARANGDOKUMEN) dan
     menentukan tarif BM barangnya (tarif preferensi, tarifBmBarangBerlaku
     core/customs.js), jadi COO yang tak tertaut ke barang mana pun tidak
     boleh membuat SEMUA barang bertarif preferensi. Ia tidak dipasang ke barang & diberi catatan; tetap ikut di
     `fasilitasUmum` hasil parse (bahan Cek PIB/PEB, yang membandingkan
     dokumen draft apa adanya). */
  const fasilitasUmumSemuaBarang = fasilitasUmum.filter((sk) => sk.jenis !== "E-COO");
  const cooTakTertaut = fasilitasUmum.filter((sk) => sk.jenis === "E-COO");

  // DAFTAR BARANG
  const headerBruto = excelNum(header["BRUTO"]);
  /* HARGA SATUAN = nilai TOTAL baris barang dibagi JUMLAH SATUAN baris
     itu sendiri. Baris sudah diurutkan menurut SERI BARANG (di atas),
     jadi harga Seri Barang n selalu dari baris seri n. Kolom nilainya
     menurut terms (KODE INCOTERM) -- sama untuk Import & Export:
       - terms FOB         -> kolom FOB;
       - terms selain FOB  -> kolom CIF (termasuk KODE INCOTERM kosong).
     Kolom FOB pada PIB ber-terms FOB = harga invoice. Kolom CIF draft
     bisa sudah ditambah freight & asuransi, padahal Nilai Pabean form
     menambahkan freight & asuransi sendiri (recalcCustoms) -- CIF untuk
     terms FOB berarti terhitung dua kali.
     Cadangan bila kolom itu kosong / 0 di baris barang tersebut:
       - selain FOB: kolom FOB -- draft PEB ber-terms CIF sungguhan mengisi
         FOB per barang dan membiarkan CIF 0 (Import: + catatan);
       - FOB, Import: kolom CIF + catatan -- draft PIB kerap hanya mengisi
         CIF; harganya perlu dicocokkan dengan invoice;
       - FOB, Export: tidak ada (0 + catatan di bawah) -- PEB selalu
         mengisi FOB, dan CIF bukan pengganti harga FOB ekspor.
     Berlaku khusus untuk import Excel CEISA ini; sumber lain (CIPL, dst.)
     punya jalur sendiri. */
  const termsFob = fields.incoterm === "FOB";
  const kolomNilai = termsFob ? (modeHint === "export" ? ["FOB"] : ["FOB", "CIF"]) : ["CIF", "FOB"];
  const seriCadangan = [];
  const itemsRaw = barang.map((row) => {
    const qty = excelNum(row["JUMLAH SATUAN"]);
    const kolom = kolomNilai.find((k) => excelNum(row[k]) > 0);
    const nilaiTotal = kolom ? excelNum(row[kolom]) : 0;
    if (kolom && kolom !== kolomNilai[0]) seriCadangan.push(kunciSeri(row["SERI BARANG"]));
    return {
      seriBarang: kunciSeri(row["SERI BARANG"]),
      ...kolomBarangDraft(row),
      ...kodeBarangDraft(row),
      hsCode: excelStr(row["HS"]),
      satuan: excelStr(row["KODE SATUAN"]),
      qty,
      harga: qty ? roundNum(nilaiTotal / qty, 4) : 0,
      netto: excelNum(row["NETTO"]),
      bruto: excelNum(row["BRUTO"]),
      /* Kemasan PER BARANG ada di sheet BARANG sendiri (kolom JUMLAH
         KEMASAN + KODE KEMASAN), terpisah dari sheet KEMASAN yang
         memuat total per pengajuan. Keduanya dipakai: yang ini mengisi
         kolom Kemasan di tiap baris barang, yang satunya mengisi Total
         Package di kaki tabel. */
      /* Jumlah & jenis kemasan masuk ke kolom masing-masing, bukan
         digabung jadi satu teks — kolom Kemasan sekarang berisi angka
         saja supaya bisa dijumlahkan per jenis. */
      packing: (() => {
        const jml = row["JUMLAH KEMASAN"];
        return jml != null && jml !== "" ? String(excelNum(jml)) : "";
      })(),
      packingUnit: excelStr(row["KODE KEMASAN"]),
    };
  });
  const anyItemBruto = itemsRaw.some((it) => it.bruto > 0);
  if (!anyItemBruto && headerBruto > 0 && itemsRaw.length) {
    itemsRaw[0].bruto = headerBruto;
    notes.push(
      t("y.bruto.per.barang.tidak.ada", { n: fmtNum(headerBruto) }),
    );
  }
  const items = itemsRaw.map((it) => {
    const { seriBarang, ...rest } = it;
    return {
      ...newItem(),
      ...rest,
      /* Jenis barang TIDAK dipaksa di sini -- newItem() sudah
         memilihnya dari buku yang sedang dibuka: BARANG JADI untuk
         Export, BAHAN BAKU untuk Import. Nilai mati "BAHAN BAKU" di
         baris ini dulu menimpa pilihan itu, jadi berkas CEISA yang
         diimpor ke buku Export selalu mendarat sebagai bahan baku dan
         harus dibetulkan satu per satu. */
      // PI yang ditautkan ke barang ini; tanpa tautan: undefined -- isian barang lama yang berlaku
      piNomor: piBySeriBarang.get(seriBarang),
      // Invoice barang ini (tautan BARANGDOKUMEN ke dokumen 380); tanpa tautan: undefined, sama seperti PI
      invoiceNomor: invoiceBySeriBarang.get(seriBarang),
      skb: [...(skbBySeriBarang.get(seriBarang) || []), ...fasilitasUmumSemuaBarang]
        .filter(
          (sk, i, semua) =>
            semua.findIndex((x) => x.jenis === sk.jenis && x.nomor === sk.nomor) === i,
        )
        // Isian fasilitas form saja (No. Urut & kode dokumen hanya untuk Cek PIB/PEB); COO + jenisnya
        .map((sk) => {
          const e = { jenis: sk.jenis, jenisLainnya: sk.jenisLainnya, nomor: sk.nomor, tanggal: sk.tanggal };
          const skema = sk.jenis === "E-COO" && typeof skemaCooDariFasilitas === "function" ? skemaCooDariFasilitas(sk.kodeFasilitas, rest.negaraAsal) : "";
          if (skema) e.skema = skema;
          return e;
        }),
    };
  });

  /* Isian PIB/PEB lain yang tidak punya kolom sendiri (core/data-pabean.js):
     kantor, jenis dokumen, pihak, BC 1.1, nilai, pungutan lengkap,
     pernyataan -- dan per barang (sejajar urutan `barang`). */
  /* Baris mentah per sheet -- juga dikembalikan (`lembar`) untuk cetak
     draft Cek PIB/PEB (features/cek-cetak.js), yang menulis ulang
     lembar PIB/PEB dari isi draft apa adanya. */
  const lembar = {
    header, entitas, kemasan, kontainer, dokumen, barang, barangTarif, barangDokumen,
    pengangkut: [pengangkut],
    pungutan: sheetRows(wb, "PUNGUTAN"),
    bankDevisa: sheetRows(wb, "BANKDEVISA"),
    jaminan: sheetRows(wb, "JAMINAN"),
    komponenBiaya: sheetRows(wb, "KOMPONENBIAYA"),
    barangVd: sheetRows(wb, "BARANGVD"),
  };
  const pabean = ceisaDataPabean(lembar, modeHint);
  fields.dataPabean = pabean.jadwal;
  items.forEach((it, i) => {
    const dp = Object.assign({}, pabean.barang[i] || {});
    /* Barang ber-COO (Import): TARIF BM barisnya di BARANGTARIF adalah tarif
       PREFERENSI yang dihitung CEISA -- dicatat di COO-nya (sk.tarif, ikut
       Tabel Tarif Preferensi: catatTarifPreferensiDraft, tarif-hs.js), BUKAN
       sebagai tarif BM (MFN) barang, yang tetap dari Database HS Code. */
    const coo = modeHint === "import" ? (it.skb || []).find((sk) => sk.jenis === "E-COO") : null;
    if (coo && dp.tarifBm != null && dp.tarifBm !== "") {
      coo.tarif = Number(dp.tarifBm);
      delete dp.tarifBm;
      // Penanda layar: tarif ini dari draft (judul kotak Tarif BM; dicatat ke tabel sesudah diterapkan)
      if (coo.skema && typeof kunciTarifPref === "function") it._tarifPrefOtomatis = { kunci: kunciTarifPref(it.hsCode, coo.skema), sumber: "draft" };
    }
    if (Object.keys(dp).length) it.dataPabean = dp;
  });

  if (skbBySeriBarang.size) {
    notes.push(
      t("y.fasilitas.diisi.per.barang"),
    );
  } else if (!fasilitasUmum.length) {
    notes.push(
      t("y.skb.tidak.ditemukan.pemetaan"),
    );
  }
  const labelFasilitas = (daftar) => daftar.map((sk) => `${skbEntryLabel(sk)} ${sk.nomor}`.trim()).join(", ");
  if (fasilitasUmumSemuaBarang.length && items.length) {
    notes.push(t("y.fasilitas.umum.semua.barang", { daftar: labelFasilitas(fasilitasUmumSemuaBarang) }));
  }
  if (cooTakTertaut.length && items.length) {
    notes.push(t("y.coo.tidak.tertaut.barang", { daftar: labelFasilitas(cooTakTertaut) }));
  }
  if (dokPelengkap.lain.length) {
    notes.push(t("y.dokumen.lain.dicatat", { daftar: dokPelengkap.lain.map((d) => `${namaDokumenCeisa(d.kode)} ${d.nomor}`.trim()).join(", ") }));
  }

  if (!items.length) {
    notes.push(
      t("w.sheet.barang.kosong.tidak.ditemukan.daftar.bar"),
    );
  }
  if (
    modeHint === "export" &&
    termsFob &&
    barang.length &&
    barang.every((row) => row["FOB"] == null || row["FOB"] === "")
  ) {
    notes.push(
      t("w.terms.fob.tapi.kolom.fob.tidak.ditemukan.di.sh"),
    );
  }
  // Harga dari kolom cadangan (lihat HARGA SATUAN di atas) -- Export ber-terms selain FOB itu wajar, tanpa catatan
  if (seriCadangan.length && modeHint !== "export") {
    notes.push(
      t(termsFob ? "w.harga.fob.dari.kolom.cif" : "w.harga.cif.dari.kolom.fob", {
        terms: fields.incoterm || "-",
        daftar: ringkasSeriBarang(seriCadangan),
      }),
    );
  }
  if (!fields.party) {
    notes.push(
      t("w.nama.shipper.kode.entitas.9.tidak.ditemukan.di"),
    );
  }
  if (!fields.masterBL && !fields.houseBL) {
    notes.push(
      t("w.master.house.bl.awb.tidak.ditemukan.di.sheet.d"),
    );
  }
  if (!transport) {
    notes.push(
      t("w.moda.transportasi.tidak.terdeteksi.dari.kode.c"),
    );
  }
  /* Export tidak kena BM/PPN/PPH sama sekali -- BARANGTARIF kosong di
     sana itu wajar, jadi TIDAK diberi catatan apa pun (beda dari
     dulu, yang ikut memperingatkan Export juga). */
  if (modeHint === "import" && (bmTarif == null || ppnTarif == null || pphTarif == null)) {
    if (dutyDihitungRumus) {
      notes.push(
        t("y.pungutan.dihitung.otomatis"),
      );
    } else {
      notes.push(
        t("y.pungutan.tidak.cukup.dihitung"),
      );
    }
  }

  /* Kolom barang CEISA per Seri Barang APA ADANYA -- hanya kolom yang
     ada di berkas, tanpa nilai bawaan form (kode kondisi & negara asal
     ikut). Dibandingkan kolom demi kolom dengan jadwal di Cek PIB/PEB
     (checker-view.js). */
  const kolomBarang = barang.map((row) => {
    const kode = kodeBarangDraft(row);
    Object.keys(kode).forEach((k) => kode[k] === undefined && delete kode[k]);
    return { seri: kunciSeri(row["SERI BARANG"]), kolom: Object.assign(kolomBarangDraft(row), kode) };
  });
  /* Dokumen fasilitas yang DITAUTKAN ke tiap Seri Barang (BARANGDOKUMEN)
     beserta No. Urut-nya (seri dokumen di sheet DOKUMEN) -- Keterangan
     Fasilitas & No. Urut per barang di Cek PIB/PEB. Dokumen yang tidak
     ditautkan ke barang mana pun (fasilitasUmum) tidak ikut: di draft ia
     tidak tercantum pada barang mana pun, walau form jadwal
     menerapkannya ke semua barang (kecuali COO: tidak dipasang ke barang
     mana pun, lihat fasilitasUmumSemuaBarang di atas). */
  const fasilitasBarang = barang.map((row) => {
    const seri = kunciSeri(row["SERI BARANG"]);
    return { seri, dokumen: (skbBySeriBarang.get(seri) || []).map((sk) => ({ ...sk })) };
  });
  /* BAHAN PROGRES DOKUMEN (progresDariDokumenPabean, doc-steps.js):
     pendaftaran PIB/PEB APA ADANYA (docDate di atas bisa tanggal SPPB),
     SPPB (respon 2003; Billing dibayar ikut tanggal ini), SPJM (respon
     2005 / jalur merah), BC 1.1 HEADER (Manifest), jalur & NPE dari
     RESPON. */
  const headerTeks = (...kolom) => kolom.map((k) => excelStr(header[k])).find(Boolean) || "";
  const progres = {
    nomorDaftar: excelStr(header["NOMOR DAFTAR"]),
    tanggalDaftar: excelValueToISODate(header["TANGGAL DAFTAR"]),
    sppb: respTanggal,
    spjm: modeHint === "export" ? "" : spjmTanggal,
    bc11: {
      nomor: headerTeks("NOMOR BC11", "NOMOR BC 11", "NO BC11"),
      tanggal: tanggalHeader("TANGGAL BC11", "TANGGAL BC 11", "TGL BC11"),
    },
    jalur: jalurDokumenCeisa(respon, header),
    npe: modeHint === "export" ? tanggalResponNpe(respon) : "",
  };

  return {
    fields,
    items,
    notes,
    modeHint,
    progres,
    source: "excel",
    kolomBarang,
    fasilitasBarang,
    fasilitasUmum: fasilitasUmum.map((sk) => ({ ...sk })),
    kontainer: daftarKontainer,
    lembar,
  };
}
