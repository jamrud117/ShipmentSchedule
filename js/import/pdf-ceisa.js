"use strict";

/* ==================================================================
   DRAFT PIB / PEB DARI PDF -> BUKU KERJA CEISA (Cek PIB/PEB)

   Cek PIB/PEB membaca draft dari ekspor Excel CEISA: sheet HEADER,
   ENTITAS, DOKUMEN, PENGANGKUT, KEMASAN, KONTAINER, BARANG,
   BARANGTARIF, BARANGDOKUMEN, PUNGUTAN. Seluruh aturan pemeriksaannya
   (EximEngine.extractDeclaration, parseBcExcelWorkbook, cetak draft
   cek-cetak.js) bekerja di atas sheet-sheet itu.

   PDF PIB (BC 2.0) & PEB (BC 3.0) -- draft maupun yang sudah terdaftar
   -- dibaca PENUH di sini lalu DITULIS ULANG menjadi sheet yang sama,
   berkolom & berkode seperti CEISA. Jadi PDF diperiksa dengan aturan
   yang persis sama dengan Excel, tanpa cabang kedua yang bisa diam-diam
   berbeda.

   Pembacanya memakai logika impor jadwal dari PDF (parsePibPdfText,
   pdf.js; parsePebPdfText, pdf-peb.js; data-pabean-baca.js) -- lalu
   melengkapi yang tidak dibutuhkan impor jadwal tetapi dibutuhkan
   pemeriksaan: nilai tiap barang (kolom 36 PIB / 54 PEB), FOB / CIF /
   freight / asuransi header, berat total, kode pelabuhan & negara,
   seluruh tabel pungutan (6 kolom), tarif per barang (kolom 34),
   dokumen beserta No. Urut & kode fasilitasnya, serta tautan barang ke
   dokumennya (kolom 33).

   Nilai CEISA yang perlu diketahui (dibuktikan dengan berkas CEISA
   sungguhan, lihat excel-bc.js & cek-cetak.js):
     - kolom CIF HEADER / BARANG = nilai barang SAJA; Nilai Pabean =
       CIF + FREIGHT + ASURANSI. PDF PIB mencetak Nilai Pabean (field 26
       & kolom 36), jadi CIF = Nilai Pabean - freight - asuransi, dibagi
       ke barang sebanding nilainya;
     - draft PEB mengisi FOB & mengosongkan CIF (0) -- mesin menghitung
       CIF-nya sendiri;
     - PPN tercetak 12% (DPP 11/12) disimpan CEISA sebagai tarif 11.
   Yang tidak tercetak tidak diisi -- tidak pernah ditebak.
================================================================== */

const PDFC_FASILITAS_TARIF = { BYR: "1", DTP: "2", DTD: "3", TDP: "4", BBS: "5", LNS: "6" };
// Baris tabel pungutan PIB 37-44 -> KODE JENIS PUNGUTAN CEISA
const PDFC_JENIS_PUNGUTAN = [
  [/^BM\s*KITE$/i, "BMKITE"],
  [/^BMT$/i, "BMT"],
  [/^BM$/i, "BM"],
  [/^Cukai$/i, "CUKAI"],
  [/^PPnBM$/i, "PPNBM"],
  [/^PPN$/i, "PPN"],
  [/^PPh$/i, "PPH"],
];
// Nama dokumen yang lazim tercetak berbeda dengan daftar Referensi CEISA
const PDFC_DOKUMEN_ALIAS = [
  ["MASTER B/L", "704"], ["MASTER BL", "704"], ["HOUSE B/L", "714"], ["HOUSE BL", "714"], ["B/L", "705"], ["BL", "705"],
  ["MASTER AWB", "741"], ["HOUSE AWB", "703"], ["AWB", "740"], ["POLIS ASURANSI", "530"], ["PACKING LIST", "217"], ["INVOICE", "380"],
  ["SURAT KETERANGAN BEBAS (SKB) PPN", "456"], ["SKB PPN", "456"], ["SURAT KETERANGAN BEBAS (SKB) PPH", "457"], ["SKB PPH", "457"],
  ["ELECTRONIC CERTIFICATE OF ORIGIN (E-CO)", "860"], ["E-COO", "860"], ["CERTIFICATE OF ORIGIN (CO)", "861"], ["CERTIFICATE OF ORIGIN", "861"],
  ["MASTERLIST", "912"], ["LAPORAN SURVEYOR", "958"], ["PERSETUJUAN IMPOR", "959"],
];

const pdfcTeks = (v) => (v == null ? "" : String(v).replace(/\s+/g, " ").trim());
const pdfcAngka = (s) => {
  if (s == null || s === "") return null;
  const n = Number(String(s).replace(/,/g, "").replace(/^-\s*(?=\d)/, ""));
  return Number.isFinite(n) ? n : null;
};
const pdfcBulat = (v, d) => {
  const f = Math.pow(10, d == null ? 2 : d);
  return Math.round((Number(v) || 0) * f + (v < 0 ? -1e-9 : 1e-9)) / f;
};
const pdfcKunci = (s) => pdfcTeks(s).toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

/* Kode referensi dari nama tercetak: cocok penuh dulu, lalu nama yang
   diawali teksnya (nama Referensi CEISA kadang lebih panjang). */
function pdfcKodeRef(tabel, nama) {
  const daftar = (typeof REF_CEISA !== "undefined" && REF_CEISA[tabel]) || [];
  const k = pdfcKunci(nama);
  if (!k) return "";
  const persis = daftar.find(([kode, n]) => pdfcKunci(n) === k || kode === k);
  if (persis) return persis[0];
  const awal = daftar.find(([, n]) => pdfcKunci(n).startsWith(k + " ") || k.startsWith(pdfcKunci(n) + " "));
  return awal ? awal[0] : "";
}
// "BOX" -> "BX", "PACKAGE" -> "PK", "(CT)" -> "CT"; kode 2 huruf yang sudah dikenal dipakai apa adanya
function pdfcKodeKemasan(teks) {
  const s = pdfcTeks(teks).toUpperCase();
  if (!s) return "";
  const kurung = /\(([A-Z0-9]{2})\)\s*$/.exec(s);
  if (kurung) return kurung[1];
  const daftar = (typeof REF_CEISA !== "undefined" && REF_CEISA.kemasan) || [];
  if (/^[A-Z0-9]{2}$/.test(s) && daftar.some(([k]) => k === s)) return s;
  const tunggal = s.replace(/(?:ES|S)$/, "");
  return pdfcKodeRef("kemasan", s) || pdfcKodeRef("kemasan", tunggal) || (s === "BOXES" || s === "BOX" ? "BX" : "");
}
function pdfcKodeDokumen(nama) {
  const k = pdfcKunci(nama);
  if (!k) return "";
  const alias = PDFC_DOKUMEN_ALIAS.find(([n]) => pdfcKunci(n) === k);
  if (alias) return alias[1];
  return pdfcKodeRef("dokumen", nama);
}
// Entri UN/LOCODE sebuah teks: menurut modanya dulu, lalu moda mana pun
const pdfcEntriPelabuhan = (teks, moda) =>
  (typeof resolvePortEntryMode === "function" ? resolvePortEntryMode(teks, moda) : null) || (typeof resolvePortEntry === "function" ? resolvePortEntry(teks) : null);
// "QINGDAO CNTAO" / "TANJUNG PRIOK\nIDTPP" -> UN/LOCODE; tanpa kode tercetak: dari namanya
function pdfcKodePelabuhan(teks, moda) {
  const s = pdfcTeks(teks).toUpperCase();
  if (!s) return "";
  const cari = (x) => pdfcEntriPelabuhan(x, moda);
  /* Kode tercetak di ujung ("QINGDAO CNTAO") dipakai bila memang kode
     yang dikenal. Kata terakhir nama pelabuhan bisa saja berbentuk kode
     ("TANJUNG PRIOK": PR + IOK) -- jadi nama lengkapnya dicoba dulu
     sebelum kode tak dikenal dipercaya. */
  const kode = /\b([A-Z]{2}[A-Z0-9]{3})\s*$/.exec(s);
  if (kode) {
    const e = cari(kode[1]);
    if (e && e.unlocode === kode[1]) return kode[1];
  }
  const e = cari(s);
  if (e && e.unlocode) return e.unlocode;
  if (kode && s.replace(kode[1], "").trim() && typeof NEGARA_PER_KODE !== "undefined" && NEGARA_PER_KODE.has(kode[1].slice(0, 2))) return kode[1];
  return "";
}
const pdfcModa = (teks) => (/UDARA/i.test(teks || "") ? "udara" : /LAUT/i.test(teks || "") ? "laut" : "");
const PDFC_CARA_ANGKUT = { LAUT: "1", KERETA: "2", DARAT: "3", UDARA: "4", POS: "5", MULTIMODA: "6", INSTALASI: "7", PERAIRAN: "8" };

// "3 BOX, Tanpa Merk" / "8 PACKAGE/ -" / "2 PALLET, 1 CASE, SESUAI B/L" -> [{jumlah, kode, merek}]
function pdfcKemasanTotal(teks) {
  const s = pdfcTeks(teks);
  if (!s) return [];
  const baris = [];
  const re = /(\d[\d,.]*)\s+([A-Za-z][A-Za-z ]*?)(?=\s*(?:,|\/|$))/g;
  let m;
  let sisa = s;
  while ((m = re.exec(s))) {
    const kode = pdfcKodeKemasan(m[2]);
    if (!kode) continue;
    baris.push({ jumlah: pdfcAngka(m[1]), kode, nama: m[2].trim().toUpperCase() });
    sisa = sisa.replace(m[0], "");
  }
  const merek = sisa.replace(/^[\s,/-]+|[\s,/]+$/g, "").trim();
  if (baris.length && merek && merek !== "-") baris.forEach((b) => (b.merek = merek));
  return baris;
}

// "TCLU1234567 / 20 / FCL, ..." -> baris sheet KONTAINER
function pdfcKontainer(teks) {
  const re = /\b([A-Z]{4}\s?\d{6,7})\b(?:\s*\/?\s*(20|40|45|53)(?:\s*(?:FEET|FT|')|\b))?(?:\s*\/?\s*(FCL|LCL|EMPTY)\b)?/g;
  return [...String(teks || "").toUpperCase().matchAll(re)].map((m, i) => ({
    SERI: i + 1,
    "NOMOR KONTAINER": m[1].replace(/\s+/g, ""),
    "KODE UKURAN KONTAINER": m[2] || "",
    // Kode angka CEISA (muatanDariKode): 8 FCL, 7 LCL, 4 Empty
    "KODE JENIS KONTAINER": m[3] === "FCL" ? "8" : m[3] === "LCL" ? "7" : m[3] === "EMPTY" ? "4" : "",
  }));
}

/* Tabel pungutan PIB (37-44), ENAM kolom: Dibayar, Ditanggung, Ditunda,
   Tidak Dipungut, Dibebaskan, Telah Dilunasi -> baris sheet PUNGUTAN
   (KODE FASILITAS TARIF 1..6). Dua tata letak, sama dengan
   parsePibPdfText: label + angka sebaris, atau label & barisan angka
   terpisah (dipasangkan menurut urutan). */
function pdfcPungutanPib(text) {
  const tabel = {};
  const antre = [];
  const kodeDari = (label) => {
    const bersih = label.replace(/^\d+\.\s*/, "").trim();
    const hit = PDFC_JENIS_PUNGUTAN.find(([re]) => re.test(bersih));
    return hit ? hit[1] : bersih.toUpperCase() === "TOTAL" ? "TOTAL" : "";
  };
  const angkaBaris = (s) => s.trim().split(/\s+/).map(pdfcAngka);
  String(text || "").split(/\r?\n/).forEach((raw) => {
    const baris1 = raw.trim();
    if (!baris1) return;
    const sebaris = /^(?:\d+\.\s*)?(BM KITE|BMT|BM|Cukai|PPnBM|PPN|PPh|TOTAL)\s+((?:-?[\d.,]+\s*){2,6})$/i.exec(baris1);
    if (sebaris) {
      const k = kodeDari(sebaris[1]);
      if (k && !tabel[k]) tabel[k] = angkaBaris(sebaris[2]);
      return;
    }
    const k = kodeDari(baris1);
    if (k && /^(?:\d+\.\s*)?(BM KITE|BMT|BM|Cukai|PPnBM|PPN|PPh|TOTAL)$/i.test(baris1)) {
      antre.push(k);
      return;
    }
    if (antre.length && /^-?[\d.,]+(?:\s+-?[\d.,]+){1,5}$/.test(baris1)) {
      const nama = antre.shift();
      if (!tabel[nama]) tabel[nama] = angkaBaris(baris1);
    }
  });
  const baris = [];
  Object.keys(tabel).forEach((k) => {
    if (k === "TOTAL") return;
    tabel[k].slice(0, 6).forEach((v, i) => {
      // Kolom Dibayar selalu ditulis (0 juga): menandai jenis pungutannya ada di draft
      if (v || i === 0) baris.push({ "KODE JENIS PUNGUTAN": k, "KODE FASILITAS TARIF": String(i + 1), "NILAI PUNGUTAN": v || 0 });
    });
  });
  return { baris, tabel };
}

/* Lembar "Pemenuhan Persyaratan/Fasilitas" PIB: "1 380 INVOICE No. X ...
   Tgl. 17-11-2026" (tanggal di baris berikutnya) -> baris sheet DOKUMEN.
   Nama dokumen yang terpotong dua baris ("ELECTRONIC CERTIFICATE OF
   ORIGIN (E-" + "CO)") tidak mengubah kodenya: kode tercetak di depan. */
function pdfcDokumenPib(text) {
  const re = /(?:^|\n)[ \t]*(\d+)[ \t]+(\d{3})[ \t]+([A-Z][A-Z0-9()./\-\s]*?)[ \t]*No\.[ \t]*([^\n]*?)(?:[ \t]+YA[ \t]*\/[ \t]*TIDAK)?[ \t]*\n[^\n]{0,30}?Tgl\.[ \t]*(\d{2}-\d{2}-\d{4})/g;
  const baris = [];
  let m;
  while ((m = re.exec(text))) {
    baris.push({ seri: String(Number(m[1])), kode: m[2], nama: pdfcTeks(m[3]), nomor: pdfcTeks(m[4]), tanggal: dpbTglDmy(m[5]) });
  }
  return baris;
}

/* Lembar dokumen PEB: "No. | Jenis Dokumen | Nomor Dokumen | Tanggal |
   Kantor Pendaftaran" tanpa kode -> kode dari nama jenisnya. Nomor
   dokumen BOLEH berspasi ("DDI - CRBM - XII - 074 - 20261203"): nama
   jenisnya dicocokkan dengan daftar dokumen yang dikenal (terpanjang
   dulu), sisanya sampai tanggal adalah nomornya. */
function pdfcDokumenPeb(text) {
  const nama = []
    .concat(PDFC_DOKUMEN_ALIAS.map(([n]) => n))
    .concat(((typeof REF_CEISA !== "undefined" && REF_CEISA.dokumen) || []).map(([, n]) => n))
    .filter((n, i, a) => n && a.indexOf(n) === i)
    .sort((a, b) => b.length - a.length);
  const lepas = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&").replace(/\s+/g, "\\s+");
  const reNama = new RegExp(`^(${nama.map(lepas).join("|")})\\s+(.+?)\\s+(\\d{2}-\\d{2}-\\d{4})(?:\\s+(.*))?$`, "i");
  const mulai = text.search(/LEMBAR LANJUTAN DOKUMEN PELENGKAP/i);
  const bagian = mulai >= 0 ? text.slice(mulai) : text;
  const baris = [];
  bagian.split(/\r?\n/).forEach((raw) => {
    const baris1 = raw.trim();
    const no = /^(\d{1,2})\s+(.+)$/.exec(baris1);
    if (!no) return;
    const m = reNama.exec(no[2]);
    if (m) {
      baris.push({ seri: String(Number(no[1])), kode: pdfcKodeDokumen(m[1]), nama: pdfcTeks(m[1]).toUpperCase(), nomor: pdfcTeks(m[2]), tanggal: dpbTglDmy(m[3]), kantor: pdfcTeks(m[4]) });
      return;
    }
    const lama = /^([A-Z][A-Z0-9()/.\-\s]*?)\s+(\S+)\s+(\d{2}-\d{2}-\d{4})/.exec(no[2]);
    if (lama) baris.push({ seri: String(Number(no[1])), kode: pdfcKodeDokumen(lama[1]), nama: pdfcTeks(lama[1]).toUpperCase(), nomor: lama[2], tanggal: dpbTglDmy(lama[3]) });
  });
  return baris;
}

/* Kolom 33 PIB per barang: "- KETERANGAN PAJAK (4) - PREFERENSI TARIF
   IMPORTASI ASEAN-CHINA (ACFTA) (5) - SURAT PERSETUJUAN IMPOR (8 - 1)"
   -> [{nama, seri, izin}]. Nama = fasilitas (KODE FASILITAS dokumennya)
   atau nama dokumen persyaratan; seri = No. Urut dokumennya. */
function pdfcRujukanPib(pagesItems, n) {
  if (typeof pibPitaBarang !== "function") return [];
  const hasil = pibPitaBarang(pagesItems, n, {
    headerKiri: /^33\.\s*Keterangan/i,
    headerKanan: /^34\.\s*Tarif/i,
    geserKiri: 6,
    xMinCadangan: 204,
    xMaxCadangan: 292,
    ambil: (lines) => {
      const teks = " " + lines.map((l) => l.text.trim()).filter(Boolean).join(" ");
      return [...teks.matchAll(/(?:^|\s)-\s+(.+?)\s*\(\s*(\d+)\s*(?:-\s*(\d+)\s*)?\)/g)].map((m) => ({ nama: pdfcTeks(m[1]).toUpperCase(), seri: String(Number(m[2])), izin: m[3] || "" }));
    },
  });
  return hasil.length === n ? hasil : [];
}

/* Kolom 34 PIB per barang: "BM 0% 100% BYR", "PPH 2.5% 100% BBS",
   "PPN 12% 100% BYR" -> baris sheet BARANGTARIF. */
function pdfcTarifPib(pagesItems, n) {
  if (typeof pibPitaBarang !== "function") return [];
  const hasil = pibPitaBarang(pagesItems, n, {
    headerKiri: /^34\.\s*Tarif/i,
    headerKanan: /^35\./i,
    geserKiri: 4,
    xMinCadangan: 292,
    xMaxCadangan: 396,
    ambil: (lines) => {
      const teks = lines.map((l) => l.text.trim()).filter(Boolean).join(" ");
      return [...teks.matchAll(/\b(BMKITE|BM KITE|BMTP|BMAD|BMT|BM|PPNBM|PPN|PPH|CUKAI)\s+([\d.,]+)\s*%(?:\s+([\d.,]+)\s*%\s*([A-Z]{3}))?/gi)].map((m) => ({
        kode: m[1].toUpperCase().replace(/\s+/g, ""),
        tarif: pdfcAngka(m[2]),
        persen: m[3] != null ? pdfcAngka(m[3]) : null,
        fasilitas: m[4] ? PDFC_FASILITAS_TARIF[m[4].toUpperCase()] || "" : "",
      }));
    },
  });
  return hasil.length === n ? hasil : [];
}

/* Kolom 36 PIB per barang: angka pertama = Nilai Pabean barang (valuta). */
function pdfcNilaiPib(pagesItems, n) {
  if (typeof pibPitaBarang !== "function") return [];
  const hasil = pibPitaBarang(pagesItems, n, {
    headerKiri: /^36\.\s*-?\s*Nilai Pabean/i,
    headerKanan: /(?!)/,
    geserKiri: 4,
    xMinCadangan: 480,
    xMaxCadangan: 100000,
    ambil: (lines) => {
      const hit = lines.map((l) => l.text.trim().replace(/^-\s+/, "")).find((x) => /^-?[\d,]+\.\d+$/.test(x));
      return hit ? pdfcAngka(hit) : null;
    },
  });
  return hasil.length === n ? hasil : [];
}

/* Kolom 35 PIB per barang: kode jenis kemasan tercetak "CASE (CS)" --
   juga bila jumlahnya 0 (barang yang dikemas bersama barang lain). */
function pdfcKemasanBarangPib(pagesItems, n) {
  if (typeof pibPitaBarang !== "function") return [];
  const hasil = pibPitaBarang(pagesItems, n, {
    headerKiri: /^35\.\s*-?\s*Jumlah dan Jenis/i,
    headerKanan: /^36\.\s*-?\s*Nilai Pabean/i,
    geserKiri: 6,
    xMinCadangan: 393,
    xMaxCadangan: 468,
    ambil: (lines) => {
      const kode = lines.map((l) => /\(([A-Z0-9]{2})\)\s*-?\s*$/.exec(l.text.trim())).filter(Boolean).pop();
      return kode ? kode[1] : "";
    },
  });
  return hasil.length === n ? hasil : [];
}

/* Sebanding: total dibagi ke barang menurut bobotnya, dibulatkan 2
   desimal; selisih pembulatan masuk ke barang terbesar supaya jumlahnya
   tepat sama dengan totalnya. */
function pdfcBagiSebanding(total, bobot) {
  const jml = bobot.reduce((a, b) => a + (Number(b) || 0), 0);
  if (!(total > 0) || !(jml > 0)) return bobot.map(() => 0);
  const hasil = bobot.map((b) => pdfcBulat(((Number(b) || 0) / jml) * total, 2));
  const sisa = pdfcBulat(total - hasil.reduce((a, b) => a + b, 0), 2);
  if (sisa) {
    let iBesar = 0;
    bobot.forEach((b, i) => {
      if ((Number(b) || 0) > (Number(bobot[iBesar]) || 0)) iBesar = i;
    });
    hasil[iBesar] = pdfcBulat(hasil[iBesar] + sisa, 2);
  }
  return hasil;
}

// Satu pihak dataPabean.pihak -> baris sheet ENTITAS
function pdfcEntitas(kode, p) {
  if (!p || !pdfcTeks(p.nama)) return null;
  const id = String(p.nitku || p.identitas || p.npwp || "").replace(/\D/g, "");
  return {
    "KODE ENTITAS": kode,
    "NOMOR IDENTITAS": id,
    "NAMA ENTITAS": pdfcTeks(p.nama),
    "ALAMAT ENTITAS": String(p.alamat || "").replace(/\s*\n\s*/g, " ").trim(),
    "KODE NEGARA": (/^[A-Z]{2}$/.test(String(p.negara || "").trim()) ? String(p.negara).trim() : typeof kodeNegara === "function" ? kodeNegara(p.negara || "") : "") || "",
    "NIB ENTITAS": p.nib || "",
    "KODE STATUS": p.status || "",
    "KODE AFILIASI": p.hubungan || "",
  };
}

function pdfcCariGaris(text, re) {
  const m = re.exec(text);
  return m ? pdfcTeks(m[1]) : "";
}

/* ---------------- PIB (BC 2.0) ---------------- */
function pdfcLembarPib(text, pagesItems) {
  const hasil = parsePibPdfText(text, pagesItems);
  const f = hasil.fields || {};
  const dp = f.dataPabean || {};
  const catatan = [];

  const caraAngkut = /9\.\s*Cara Pengangkutan\s*:\s*(LAUT|UDARA|DARAT|POS|KERETA|MULTIMODA)\s*(\d)?/i.exec(text);
  const moda = caraAngkut ? pdfcModa(caraAngkut[1]) : f.transport || "";
  const muatTeks = pdfcCariGaris(text, /12\.\s*Pelabuhan Muat\s*:\s*([^\n]*)/i).split(/\s+\d{1,2}\.\s+/)[0];
  const tujuanM = /14\.\s*Pelabuhan Tujuan\s*:\s*([^\n]*)(?:\n([^\n]*))?/i.exec(text);
  let tujuanTeks = tujuanM ? tujuanM[1] : "";
  if (tujuanM && /^\s*[A-Z]{2}[A-Z0-9]{3}\s*$/.test(tujuanM[2] || "")) tujuanTeks += " " + tujuanM[2].trim();

  // Nilai: 23 (incoterm + nilai), 24 asuransi (+ Nilai Pabean di ujung barisnya), 25 freight, Rp Nilai Pabean
  const nilai23 = /23\.\s*Nilai\s*:\s*([A-Z]{3})?\s*([\d,.]+)/i.exec(text);
  const incoterm = (nilai23 && nilai23[1] ? nilai23[1] : f.incoterm || "").toUpperCase();
  const nilaiIncoterm = nilai23 ? pdfcAngka(nilai23[2]) : null;
  const as24 = /24\.\s*Asuransi\/LDN\s*:\s*([\d,.]+)(?:[ \t]+([\d,.]+))?/i.exec(text);
  const asuransi = as24 ? pdfcAngka(as24[1]) : f.insurance;
  const freight = f.freight != null ? f.freight : pdfcAngka(pdfcCariGaris(text, /25\.\s*Freight\s*:\s*([\d,.]+)/i));
  const fiTotal = (Number(freight) || 0) + (Number(asuransi) || 0);
  let nilaiPabean = as24 && as24[2] ? pdfcAngka(as24[2]) : null;
  if (nilaiPabean == null && nilaiIncoterm != null) nilaiPabean = /^(?:FOB|FCA|EXW|FAS)$/.test(incoterm) ? pdfcBulat(nilaiIncoterm + fiTotal) : nilaiIncoterm;
  const pabeanRp = pdfcAngka(pdfcCariGaris(text, /\bRP\s+([\d,]+\.\d{2})\b/));
  const cifHeader = nilaiPabean != null ? pdfcBulat(nilaiPabean - fiTotal) : nilaiIncoterm;
  const fobHeader = incoterm === "FOB" ? nilaiIncoterm : cifHeader;

  // Berat total: baris angka di bawah label 29/30
  const iBerat = text.search(/Berat Kotor[^\n]*Berat Bersih/i);
  const jendela = iBerat >= 0 ? text.slice(iBerat, iBerat + 400) : "";
  const berat = /^[^\n]*?([\d,]+\.\d+)\s+([\d,]+\.\d+)\s*$/m.exec(jendela);
  const kemasTeks = (/^[ \t]*(\d[\d,.]*[ \t]+[A-Z][^\n]*?)[ \t]*$/m.exec(jendela.replace(/^[^\n]*\n/, "")) || [])[1] || "";
  const kemasan = pdfcKemasanTotal(kemasTeks.replace(/(\s+[\d,]+\.\d+)+\s*$/, ""));

  const tanggalAju = dpbTglDmy(pdfcCariGaris(text, /Tanggal Pengajuan\s*:\s*(\d{2}-\d{2}-\d{4})/i));
  const tps = String(dp.tempatTimbun || "").toUpperCase();

  const header = {
    "NOMOR AJU": f.noAju || "",
    "TANGGAL AJU": tanggalAju,
    "NOMOR DAFTAR": f.docNo || "",
    "TANGGAL DAFTAR": f.docDate || "",
    "KODE KANTOR": dp.kodeKantor || "",
    "KODE JENIS PROSEDUR": dp.jenisPib || "",
    "KODE JENIS IMPOR": dp.jenisImpor || "1",
    "KODE CARA BAYAR": dp.caraBayar || "",
    "KODE JENIS NILAI": dp.transaksiJenis || "",
    "KODE PELABUHAN MUAT": pdfcKodePelabuhan(muatTeks, moda),
    "KODE PELABUHAN TRANSIT": dp.pelabuhanTransit ? pdfcKodePelabuhan(dp.pelabuhanTransit, moda) || dp.pelabuhanTransit : "",
    "KODE PELABUHAN TUJUAN": pdfcKodePelabuhan(tujuanTeks, moda),
    "KODE TPS": tps && tps !== "NULL" && tps !== "-" ? tps : "",
    "TANGGAL TIBA": f.eta || "",
    "KODE VALUTA": dp.valuta || "",
    NDPBM: f.ndpbm,
    "KODE INCOTERM": incoterm,
    "NILAI INCOTERM": nilaiIncoterm,
    FOB: fobHeader,
    CIF: cifHeader,
    FREIGHT: freight,
    ASURANSI: asuransi,
    "CIF RUPIAH": pabeanRp,
    BRUTO: berat ? pdfcAngka(berat[1]) : null,
    NETTO: berat ? pdfcAngka(berat[2]) : null,
    "NOMOR BC11": dp.bc11Nomor || "",
    "TANGGAL BC11": dp.bc11Tanggal || "",
    "NOMOR POS": dp.bc11Pos || "",
    "NOMOR SUB POS": dp.bc11SubPos || "",
    "KODE LOKASI BAYAR": dp.pembayaran || "",
    "KOTA PERNYATAAN": dp.kotaPernyataan || "",
    "TANGGAL PERNYATAAN": dp.tanggalPernyataan || "",
    "NAMA PERNYATAAN": dp.namaPernyataan || "",
    "JABATAN PERNYATAAN": dp.jabatanPernyataan || "",
  };

  const pihak = dp.pihak || {};
  const entitas = [
    pdfcEntitas("1", pihak.importir),
    pdfcEntitas("4", pihak.ppjk),
    pdfcEntitas("7", pihak.pemilik),
    pdfcEntitas("9", pihak.pengirim),
    pdfcEntitas("10", pihak.penjual),
  ].filter(Boolean);

  // Dokumen + kode fasilitas dari kolom 33 barang
  const dokumen = pdfcDokumenPib(text);
  const items = hasil.items || [];
  const n = items.length;
  const rujukan = pdfcRujukanPib(pagesItems, n);
  const fasilitasDok = new Map();
  rujukan.forEach((daftar) =>
    (daftar || []).forEach((r) => {
      const kode = pdfcKodeRef("fasilitas", r.nama);
      if (kode && !fasilitasDok.has(r.seri)) fasilitasDok.set(r.seri, kode);
    }),
  );
  const barisDokumen = dokumen.map((d) => ({
    SERI: Number(d.seri),
    "KODE DOKUMEN": d.kode,
    "NOMOR DOKUMEN": d.nomor,
    "TANGGAL DOKUMEN": d.tanggal,
    "KODE FASILITAS": fasilitasDok.get(d.seri) || "",
  }));
  if (!dokumen.length) catatan.push(t("y.pdfc.pib.dokumen"));

  // Nilai per barang (kolom 36) -> CIF + FREIGHT + ASURANSI sebanding
  const nilaiBarang = pdfcNilaiPib(pagesItems, n);
  const adaNilai = nilaiBarang.length === n && nilaiBarang.every((v) => v != null);
  if (n && !adaNilai) catatan.push(t("y.pdfc.pib.nilai"));
  const bobot = adaNilai ? nilaiBarang : items.map(() => 0);
  const cifBarang = adaNilai ? (fiTotal > 0 && cifHeader != null ? pdfcBagiSebanding(cifHeader, bobot) : nilaiBarang) : [];
  const frBarang = adaNilai && freight > 0 ? pdfcBagiSebanding(freight, bobot) : [];
  const asBarang = adaNilai && asuransi > 0 ? pdfcBagiSebanding(asuransi, bobot) : [];

  const tarif = pdfcTarifPib(pagesItems, n);
  const kemasBarang = pdfcKemasanBarangPib(pagesItems, n);
  const pungutan = pdfcPungutanPib(text);
  const dibayar = (kode) => ((pungutan.tabel[kode] || [])[0] || 0);

  const barang = items.map((it, i) => {
    const dpb = it.dataPabean || {};
    const row = {
      "SERI BARANG": i + 1,
      HS: String(it.hsCode || "").replace(/\D/g, ""),
      "KODE BARANG": it.kodeBarang != null ? it.kodeBarang : "",
      URAIAN: it.namaBarang || "",
      MEREK: it.merek != null ? it.merek : "",
      TIPE: it.tipe != null ? it.tipe : "",
      UKURAN: it.ukuran != null ? it.ukuran : "",
      "SPESIFIKASI LAIN": it.spesifikasiLain != null ? it.spesifikasiLain : "",
      "KODE KONDISI BARANG": it.kondisiBarang || "",
      "KODE NEGARA ASAL": it.negaraAsal || "",
      "JUMLAH SATUAN": it.qty,
      "KODE SATUAN": it.satuan || "",
      NETTO: it.netto,
      "JUMLAH KEMASAN": pdfcAngka(it.packing) || 0,
      "KODE KEMASAN": kemasBarang[i] || (pdfcAngka(it.packing) ? pdfcKodeKemasan(it.packingUnit) || it.packingUnit || "" : ""),
      "METODE PENENTUAN NILAI": dpb.metodeNilai || "",
      "STATEMENT PERBEDAAN HARGA": /^T/i.test(dpb.bedaHargaLevel || "") ? "T" : /^Y/i.test(dpb.bedaHargaLevel || "") ? "Y" : "",
    };
    if (adaNilai) {
      row.CIF = cifBarang[i];
      if (frBarang.length) row.FREIGHT = frBarang[i];
      if (asBarang.length) row.ASURANSI = asBarang[i];
      if (incoterm === "FOB") row.FOB = cifBarang[i];
    }
    return row;
  });

  const barangTarif = [];
  if (tarif.length === n) {
    ["BM", "PPN", "PPH"].forEach((kode) => {
      // NILAI BAYAR per barang tidak tercetak: kolom Dibayar tabel pungutan dibagi sebanding nilai barang
      const bayar = pdfcBagiSebanding(dibayar(kode), adaNilai ? nilaiBarang : items.map(() => 1));
      tarif.forEach((daftar, i) => {
        const tarifIni = (daftar || []).find((x) => x.kode === kode);
        if (!tarifIni) return;
        barangTarif.push({
          "SERI BARANG": i + 1,
          "KODE PUNGUTAN": kode,
          TARIF: kode === "PPN" && tarifIni.tarif === 12 ? 11 : tarifIni.tarif,
          "KODE FASILITAS": tarifIni.fasilitas || "1",
          "TARIF FASILITAS": tarifIni.persen != null ? tarifIni.persen : 100,
          "NILAI BAYAR": bayar[i] || 0,
        });
      });
    });
  }

  const barangDokumen = [];
  rujukan.forEach((daftar, i) =>
    (daftar || []).forEach((r) => {
      if (!barangDokumen.some((x) => x["SERI BARANG"] === i + 1 && x["SERI DOKUMEN"] === Number(r.seri))) {
        barangDokumen.push({ "SERI BARANG": i + 1, "SERI DOKUMEN": Number(r.seri), "SERI IZIN": r.izin || "" });
      }
    }),
  );

  const kodeAngkut = caraAngkut && caraAngkut[2] ? caraAngkut[2] : PDFC_CARA_ANGKUT[String((caraAngkut && caraAngkut[1]) || "").toUpperCase()] || "";
  const lembar = {
    HEADER: [header],
    ENTITAS: entitas,
    DOKUMEN: barisDokumen,
    PENGANGKUT: [{ SERI: 1, "KODE CARA ANGKUT": kodeAngkut, "NAMA PENGANGKUT": f.vessel || "", "NOMOR PENGANGKUT": f.voyage || "", "KODE BENDERA": dp.bendera || "" }],
    KEMASAN: kemasan.map((k, i) => ({ SERI: i + 1, "JUMLAH KEMASAN": k.jumlah, "KODE KEMASAN": k.kode, MEREK: k.merek || dp.merekKemasan || "" })),
    KONTAINER: pdfcKontainer(f.container),
    BARANG: barang,
    BARANGTARIF: barangTarif,
    BARANGDOKUMEN: barangDokumen,
    PUNGUTAN: pungutan.baris,
  };
  if (/^ADA$/i.test(dp.ikb || "")) lembar.KOMPONENBIAYA = [{ SERI: 1, KETERANGAN: "IKB" }];
  if (dp.jaminanJenis) lembar.JAMINAN = [{ "KODE JAMINAN": dp.jaminanJenis }];
  return { lembar, jenis: "PIB", catatan, hasil };
}

/* ---------------- PEB (BC 3.0) ---------------- */
function pdfcLembarPeb(text, pagesItems) {
  const hasil = parsePebPdfText(text, pagesItems);
  const f = hasil.fields || {};
  const dp = f.dataPabean || {};
  const catatan = [];
  const satu = (re) => {
    const m = re.exec(text);
    return m ? m[1].split(/\s+(?:\d{1,2}\.|[A-H]\.)\s+[A-Z]/)[0].trim() : "";
  };
  const moda = f.transport || pdfcModa(satu(/21\.\s*Cara Pengangkutan\s*:\s*([^\n]+)/i));
  const muat = satu(/25\.\s*Pelabuhan Muat Asal\s*:\s*([^\n]+)/i);
  const tujuan = satu(/28\.\s*Pelabuhan Tujuan\s*:\s*([^\n]+)/i);
  const negaraTujuan = satu(/29\.\s*Negara Tujuan Ekspor\s*:\s*([^\n]+)/i);
  const invoice30 = /30\.\s*No\s*&\s*Tgl Invoice\s*:\s*No\.\s*(.+?)\s+tgl\.\s*(\d{2}-\d{2}-\d{4})/i.exec(text);
  const cara = /21\.\s*Cara Pengangkutan\s*:\s*(LAUT|UDARA|DARAT|POS|KERETA|MULTIMODA)/i.exec(text);

  const header = {
    "NOMOR AJU": f.noAju || "",
    "NOMOR DAFTAR": f.docNo || "",
    "TANGGAL DAFTAR": f.docDate || "",
    "KODE KANTOR": dp.kantorDaftar || dp.kantorEkspor || "",
    "KODE KANTOR MUAT": dp.kantorMuat || "",
    "KODE KANTOR EKSPOR": dp.kantorEkspor || "",
    "KODE KANTOR PERIKSA": dp.kantorPeriksa || "",
    "KODE JENIS EKSPOR": dp.jenisEkspor || "1",
    "KODE KATEGORI EKSPOR": dp.kategoriEkspor || "",
    "KODE CARA DAGANG": dp.caraDagang || "",
    "KODE CARA BAYAR": dp.caraBayar || "",
    "KODE PELABUHAN MUAT": pdfcKodePelabuhan(muat, moda),
    "KODE PELABUHAN EKSPOR": dp.pelabuhanEkspor || "",
    "KODE PELABUHAN TUJUAN": pdfcKodePelabuhan(tujuan, moda),
    "KODE NEGARA TUJUAN": typeof kodeNegara === "function" ? kodeNegara(negaraTujuan) : "",
    "KODE TPS": dp.tempatTimbun || "",
    "KODE LOKASI": dp.lokasiPeriksa || "",
    "TANGGAL EKSPOR": f.etd || "",
    "KODE INCOTERM": f.incoterm || "",
    "KODE VALUTA": dp.valuta || "",
    NDPBM: f.ndpbm,
    FOB: f.nilaiEkspor,
    FREIGHT: f.freight,
    ASURANSI: f.insurance,
    CIF: 0,
    "NILAI MAKLON": dp.nilaiMaklon || 0,
    BRUTO: f.bruto,
    NETTO: f.netto,
    "NOMOR BC11": dp.bc11Nomor || "",
    "TANGGAL BC11": dp.bc11Tanggal || "",
    "NOMOR POS": dp.bc11Pos || "",
    "NOMOR SUB POS": dp.bc11SubPos || "",
    "KOTA PERNYATAAN": dp.kotaPernyataan || "",
    "TANGGAL PERNYATAAN": dp.tanggalPernyataan || "",
    "NAMA PERNYATAAN": dp.namaPernyataan || "",
    "JABATAN PERNYATAAN": dp.jabatanPernyataan || "",
  };

  const pihak = dp.pihak || {};
  const entitas = [
    pdfcEntitas("2", pihak.eksportir),
    pdfcEntitas("4", pihak.ppjk),
    pdfcEntitas("6", pihak.pembeli),
    pdfcEntitas("7", pihak.pemilik),
    pdfcEntitas("8", pihak.penerima),
    pdfcEntitas("23", pihak.konsolidator),
  ].filter(Boolean);

  let dokumen = pdfcDokumenPeb(text);
  // Tanpa lembar dokumen: invoice & packing list dari field 30 / 31
  if (!dokumen.some((d) => d.kode === "380") && invoice30) dokumen.unshift({ seri: "", kode: "380", nomor: pdfcTeks(invoice30[1]), tanggal: dpbTglDmy(invoice30[2]) });
  if (!dokumen.some((d) => d.kode === "217") && dp.packingListNomor) dokumen.push({ seri: "", kode: "217", nomor: dp.packingListNomor, tanggal: dp.packingListTanggal || "" });
  dokumen = dokumen.map((d, i) => Object.assign({}, d, { seri: d.seri || String(i + 1) }));
  if (!dokumen.length) catatan.push(t("y.pdfc.peb.dokumen"));

  // Barang: nilai ekspor apa adanya dari kolom 54 (bukan harga satuan yang sudah dibulatkan)
  const mentah = typeof extractPebItems === "function" ? extractPebItems(pagesItems) : [];
  const items = hasil.items || [];
  const pasang = mentah.filter((it) => (it.kolom && it.kolom.namaBarang) || it.hsCode);
  const barang = items.map((it, i) => {
    const raw = pasang[i] || {};
    const dpb = it.dataPabean || {};
    const nilai = raw.nilai != null ? raw.nilai : it.harga && it.qty ? pdfcBulat(it.harga * it.qty) : null;
    return {
      "SERI BARANG": i + 1,
      HS: String(it.hsCode || "").replace(/\D/g, ""),
      "KODE BARANG": it.kodeBarang != null ? it.kodeBarang : "",
      URAIAN: it.namaBarang || "",
      MEREK: it.merek != null ? it.merek : "",
      TIPE: it.tipe != null ? it.tipe : "",
      UKURAN: it.ukuran != null ? it.ukuran : "",
      "SPESIFIKASI LAIN": it.spesifikasiLain != null ? it.spesifikasiLain : "",
      "KODE NEGARA ASAL": it.negaraAsal || "",
      "KODE DAERAH ASAL": dpb.daerahAsal || "",
      "KODE JENIS EKSPOR": dpb.jenisEkspor || "",
      "JUMLAH SATUAN": it.qty,
      "KODE SATUAN": it.satuan || "",
      NETTO: it.netto,
      FOB: nilai,
      CIF: 0,
      "JUMLAH KEMASAN": pdfcAngka(it.packing) || 0,
      "KODE KEMASAN": pdfcKodeKemasan(it.packingUnit) || it.packingUnit || "",
      "HARGA EKSPOR": dpb.he || 0,
    };
  });
  if (!barang.length) catatan.push(t("y.pdfc.peb.barang"));
  const barangTarif = [];
  items.forEach((it, i) => {
    const bk = (it.dataPabean || {}).tarifBk;
    if (bk) barangTarif.push({ "SERI BARANG": i + 1, "KODE PUNGUTAN": "BK", TARIF: bk, "KODE FASILITAS": "1", "TARIF FASILITAS": 100 });
  });
  const pungutan = [];
  if (dp.beaKeluar) pungutan.push({ "KODE JENIS PUNGUTAN": "BK", "KODE FASILITAS TARIF": "1", "NILAI PUNGUTAN": dp.beaKeluar });
  if (dp.pph22) pungutan.push({ "KODE JENIS PUNGUTAN": "PPHEKSPOR", "KODE FASILITAS TARIF": "1", "NILAI PUNGUTAN": dp.pph22 });

  const kemasan = pdfcKemasanTotal(f.package || "");
  const lembar = {
    HEADER: [header],
    ENTITAS: entitas,
    DOKUMEN: dokumen.map((d) => ({ SERI: Number(d.seri), "KODE DOKUMEN": d.kode, "NOMOR DOKUMEN": d.nomor, "TANGGAL DOKUMEN": d.tanggal })),
    PENGANGKUT: [{ SERI: 1, "KODE CARA ANGKUT": cara ? PDFC_CARA_ANGKUT[cara[1].toUpperCase()] || "" : moda === "udara" ? "4" : moda === "laut" ? "1" : "", "NAMA PENGANGKUT": f.vessel || "", "NOMOR PENGANGKUT": f.voyage || "", "KODE BENDERA": dp.bendera || "" }],
    KEMASAN: kemasan.map((k, i) => ({ SERI: i + 1, "JUMLAH KEMASAN": k.jumlah, "KODE KEMASAN": k.kode, MEREK: dp.merekKemasan || "" })),
    KONTAINER: pdfcKontainer(f.container),
    BARANG: barang,
    BARANGTARIF: barangTarif,
    PUNGUTAN: pungutan,
  };
  if (dp.bankDevisa) lembar.BANKDEVISA = [{ SERI: 1, NAMA: dp.bankDevisa }];
  return { lembar, jenis: "PEB", catatan, hasil };
}

/* Sheet-sheet -> buku kerja SheetJS (urutan sheet seperti ekspor CEISA).
   Sheet tanpa baris tetap dibuat (dengan kepala kolom) supaya pembaca
   membedakan "tidak ada" dari "tidak tercetak". */
function pdfcBuku(lembar) {
  const wb = XLSX.utils.book_new();
  Object.keys(lembar).forEach((nama) => {
    const rows = (lembar[nama] || []).filter(Boolean);
    if (!rows.length) return;
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), nama);
  });
  return wb;
}

/* Jenis PDF dari judulnya: PIB / PEB / "" (bukan draft pabean). */
function jenisPdfPabean(text) {
  const isi = String(text || "");
  if (/PEMBERITAHUAN\s+EKSPOR\s+BARANG/i.test(isi)) return "PEB";
  if (/PEMBERITAHUAN\s+IMPOR\s+BARANG/i.test(isi)) return "PIB";
  return "";
}

/* PDF PIB/PEB yang sudah diurai (teks + item per halaman) -> buku kerja
   CEISA. { wb, jenis, catatan, lembar } */
function draftPdfKeBukuCeisa(text, pagesItems) {
  const jenis = jenisPdfPabean(text);
  if (!jenis) throw new Error(t("y.pdfc.bukan.pib.peb"));
  const r = jenis === "PEB" ? pdfcLembarPeb(text, pagesItems) : pdfcLembarPib(text, pagesItems);
  return { wb: pdfcBuku(r.lembar), jenis, catatan: r.catatan, lembar: r.lembar };
}

async function bacaDraftPdfCeisa(file) {
  await ensureXLSX();
  const { text, pagesItems } = await extractPdfText(file);
  return draftPdfKeBukuCeisa(text, pagesItems);
}
