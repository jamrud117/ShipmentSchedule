"use strict";

/* ==================================================================
   DOKUMEN PENGIRIMAN DARI PDF -- bahan Cek BL/AWB, Cek Manifest, Cek
   COO & Cek Asuransi (js/features/cek-dokumen.js).

   Lima jenis dokumen dibaca dari teks PDF-nya (tanpa OCR):
     AWB       -- house / master air waybill (format IATA)
     B/L       -- bill of lading, termasuk lembar ATTACHED RIDER
     MANIFEST  -- inward / outward manifes BC 1.1 cetakan CEISA
     COO       -- certificate of origin (Form D, E, AK, AJ, ...)
     ASURANSI  -- marine cargo declaration / certificate of insurance

   AWB & B/L dari forwarder umumnya TANPA label di lapisan teksnya:
   kotak-kotak formulirnya gambar, yang berupa teks hanya isiannya. Jadi
   isiannya dikenali dari LETAK-nya di halaman (kotak shipper di kiri
   atas, consignee di bawahnya, ...) dan dari BENTUK isinya (nomor AWB
   3 + 8 digit dengan angka periksa, berat ber-KGS, volume ber-CBM,
   tanggal, nama pelabuhan yang dikenal UN/LOCODE). Manifes, COO &
   asuransi berlabel, jadi dibaca menurut labelnya.

   Manifes CEISA dicetak landscape dengan teks berputar 90 derajat:
   koordinatnya diluruskan dulu (dkLuruskan) sebelum dibaca.

   Tiap isian hasil baca membawa asalnya: { v: nilai, s: { dok, hal,
   kotak }, r: teks aslinya } -- yang ditampilkan di samping nilai pada
   hasil pemeriksaan. Yang tidak terbaca tidak diisi, tidak ditebak.
================================================================== */

const DK_BULAN = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, MEI: 5, JUN: 6, JUL: 7, AUG: 8, AGU: 8, AGT: 8, AGS: 8, SEP: 9, OCT: 10, OKT: 10, NOV: 11, DEC: 12, DES: 12 };
const DK_RE_BULAN = "(JAN(?:UARY|UARI)?|FEB(?:RUARY|RUARI)?|MAR(?:CH|ET)?|APR(?:IL)?|MAY|MEI|JUNE?|JUNI|JULY?|JULI|AUG(?:UST)?|AGU(?:STUS)?|AGT|AGS|SEP(?:T|TEMBER)?|OCT(?:OBER)?|OKT(?:OBER)?|NOV(?:EMBER)?|DEC(?:EMBER)?|DES(?:EMBER)?)";
const DK_INCOTERM = /^(EXW|FCA|CPT|CIP|DAP|DPU|DDP|FAS|FOB|CFR|CNF|C&F|CIF|DAT|DDU)$/;

/* Kemasan -> bentuk baku (kode CEISA bila ada) */
const DK_KEMASAN = [
  [/^(CASES?|CS|CASE\(S\)|WOODEN\s*CASES?)$/, "CS", "CASE"],
  [/^(PACKAGES?|PKGS?|PK|PACKAGE\(S\)|PACKAGING)$/, "PK", "PACKAGE"],
  [/^(BOX(?:ES)?|BX|BOX\(ES\)|WOODEN\s*BOX(?:ES)?)$/, "BX", "BOX"],
  [/^(CARTONS?|CTNS?|CT|CARTON\(S\))$/, "CT", "CARTON"],
  [/^(PALLETS?|PLTS?|PX|PALLET\(S\)|SKIDS?|SK)$/, "PX", "PALLET"],
  [/^(CRATES?|CR)$/, "CR", "CRATE"],
  [/^(DRUMS?|DR)$/, "DR", "DRUM"],
  [/^(BAGS?|BG)$/, "BG", "BAG"],
  [/^(ROLLS?|RO)$/, "RO", "ROLL"],
  [/^(BUNDLES?|BDLS?|BE)$/, "BE", "BUNDLE"],
  [/^(COILS?|CL)$/, "CL", "COIL"],
  [/^(REELS?|RL)$/, "RL", "REEL"],
  [/^(PIECES|PCS|PC|PIECE)$/, "PCE", "PIECE"],
  [/^(UNITS?)$/, "UNIT", "UNIT"],
  [/^(SETS?)$/, "SET", "SET"],
];
const DK_RE_KEMASAN = "(CASES?|CS|PACKAGES?|PKGS?|PK|BOX(?:ES)?|BX|CARTONS?|CTNS?|CT|PALLETS?|PLTS?|PX|SKIDS?|CRATES?|DRUMS?|BAGS?|ROLLS?|BUNDLES?|BDLS?|COILS?|REELS?|PIECES|PCS|UNITS?)";

/* Nomor prefiks AWB (3 digit) -> kode maskapai. Hanya maskapai yang
   lazim di rute DDI; yang lain dibandingkan lewat nama/kodenya. */
const DK_PREFIKS_AWB = {
  "722": "TW", "180": "KE", "988": "OZ", "618": "SQ", "160": "CX", "297": "CI", "695": "BR", "784": "CZ", "781": "MU", "999": "CA",
  "112": "CK", "126": "GA", "738": "VN", "217": "TG", "232": "MH", "176": "EK", "157": "QR", "235": "TK", "131": "JL", "205": "NH",
  "020": "LH", "057": "AF", "074": "KL", "125": "BA", "172": "CV", "023": "FX", "406": "5X", "615": "D0", "933": "KZ", "990": "JT",
  "501": "3U", "880": "HU", "479": "ZH",
};

/* ---------------- angka, tanggal, teks ---------------- */

const dkTeks = (v) => (v == null ? "" : String(v).replace(/\s+/g, " ").trim());
function dkAngka(s) {
  if (s == null) return null;
  let bersih = String(s).replace(/[^\d.,-]/g, "");
  if (!/\d/.test(bersih)) return null;
  const titik = bersih.lastIndexOf(".");
  const koma = bersih.lastIndexOf(",");
  if (titik >= 0 && koma >= 0) bersih = koma > titik ? bersih.replace(/\./g, "").replace(",", ".") : bersih.replace(/,/g, "");
  else if (koma >= 0) bersih = /,\d{3}(?!\d)/.test(bersih) && !/,\d{1,2}$/.test(bersih) ? bersih.replace(/,/g, "") : bersih.replace(",", ".");
  const n = Number(bersih);
  return Number.isFinite(n) ? n : null;
}
const dkIso = (y, m, d) => {
  let th = Number(y);
  if (th < 100) th += 2000;
  const bl = Number(m);
  const hr = Number(d);
  if (!(th >= 1990 && th <= 2100 && bl >= 1 && bl <= 12 && hr >= 1 && hr <= 31)) return "";
  return `${th}-${String(bl).padStart(2, "0")}-${String(hr).padStart(2, "0")}`;
};
const dkBulan = (s) => DK_BULAN[String(s || "").toUpperCase().slice(0, 3)] || DK_BULAN[String(s || "").toUpperCase().slice(0, 4)] || null;

/* Tanggal pertama di teks -> { iso, mentah }. Bentuk yang dikenal:
   2026-11-21 · 21-11-2026 · 21.11.2026 · 21/11/2026 · NOV.21.2026 ·
   Nov 27, 2026 · NOVEMBER 24, 2026 · 21.NOV.26 · 27 NOV 2026 ·
   15-Nov-2026. Angka-angka (21-11-2026) dibaca hari dulu. */
function dkTanggal(teks) {
  const s = String(teks || "").toUpperCase();
  const pola = [
    [new RegExp(`\\b(\\d{4})-(\\d{1,2})-(\\d{1,2})\\b`), (m) => dkIso(m[1], m[2], m[3])],
    [new RegExp(`\\b${DK_RE_BULAN}[\\s.,\\-]*(\\d{1,2})(?:ST|ND|RD|TH)?[\\s.,\\-]+(\\d{4}|\\d{2})\\b`), (m) => dkIso(m[3], dkBulan(m[1]), m[2])],
    [new RegExp(`\\b(\\d{1,2})(?:ST|ND|RD|TH)?[\\s.,\\-]*${DK_RE_BULAN}[\\s.,\\-]*(\\d{4}|\\d{2})\\b`), (m) => dkIso(m[3], dkBulan(m[2]), m[1])],
    [/\b(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})\b/, (m) => dkIso(m[3], m[2], m[1])],
  ];
  let terbaik = null;
  pola.forEach(([re, ubah]) => {
    const m = re.exec(s);
    if (!m) return;
    const iso = ubah(m);
    if (iso && (!terbaik || m.index < terbaik.i)) terbaik = { iso, mentah: m[0], i: m.index };
  });
  return terbaik ? { iso: terbaik.iso, mentah: terbaik.mentah } : null;
}

/* "1,570.000KGS" / "43.0 K" / "6,158.0000 Kgm" / "100 LBS" -> kg */
function dkBerat(teks) {
  const m = /(\d[\d.,]*)\s*(KGS?|KGM|KILOS?|KILOGRAMS?|K|LBS?|L)\b/i.exec(String(teks || ""));
  if (!m) return null;
  const n = dkAngka(m[1]);
  if (n == null) return null;
  const lb = /^L/i.test(m[2]);
  return { kg: lb ? Math.round(n * 0.45359237 * 1000) / 1000 : n, satuan: m[2].toUpperCase(), mentah: m[0] };
}
function dkVolume(teks) {
  const m = /(\d[\d.,]*)\s*(CBM|M3|M³|CUM|CU\.?\s*M)\b/i.exec(String(teks || ""));
  if (!m) return null;
  const n = dkAngka(m[1]);
  return n == null ? null : { cbm: n, mentah: m[0] };
}
function dkJenisKemasan(kata) {
  const k = dkTeks(kata).toUpperCase().replace(/[.:]+$/, "");
  const hit = DK_KEMASAN.find(([re]) => re.test(k));
  return hit ? { kode: hit[1], nama: hit[2] } : null;
}
/* "4 CASES" / "14 PACKAGES CONSIST OF" / "SAY : FOUR (4) CASES ONLY" /
   "3 / 3 CT" -> { jumlah, kode, nama, mentah } */
function dkKemasan(teks) {
  const s = dkTeks(teks).toUpperCase();
  let m = new RegExp(`\\((\\d[\\d,]*)\\)\\s*${DK_RE_KEMASAN}\\b`).exec(s) || new RegExp(`(?:^|[^\\d.,/])(\\d[\\d,]*)\\s*(?:X\\s*)?${DK_RE_KEMASAN}\\b`).exec(s);
  if (!m) return null;
  const jenis = dkJenisKemasan(m[2]);
  const jumlah = dkAngka(m[1]);
  return jenis && jumlah != null ? { jumlah, kode: jenis.kode, nama: jenis.nama, mentah: m[0].trim() } : null;
}

/* Tempat (pelabuhan / bandara) -> entri UN/LOCODE aplikasi */
function dkTempat(teks, moda) {
  const s = dkTeks(teks).replace(/\(u\)/gi, "").replace(/[.]+\s*$/, "").trim();
  if (!s || /\d{3,}/.test(s)) return null;
  const kodeDepan = /^([A-Z]{2}[A-Z0-9]{3})\s*\//.exec(s);
  const cari = (x) => (typeof resolvePortEntryMode === "function" ? resolvePortEntryMode(x, moda) : null) || (typeof resolvePortEntry === "function" ? resolvePortEntry(x) : null);
  const e = (kodeDepan && cari(kodeDepan[1])) || cari(s) || cari(s.replace(/\./g, ","));
  if (!e) return null;
  const ejaan = !kodeDepan && typeof portSalahKetik === "function" ? portSalahKetik(s) : null;
  return Object.assign({ teks: s, kode: e.unlocode || "", nama: e.name || s, negara: e.country || "", metro: e.metro || e.unlocode || "" }, ejaan ? { salahKetik: ejaan } : {});
}
const dkMirip = (s) => /^[A-Z][A-Z .'()\-]{1,40}(?:[,.]\s*[A-Z][A-Z .'()\-]{1,30})?$/i.test(dkTeks(s)) && dkTeks(s).split(/\s+/).length <= 6;

/* Nama maskapai dari kode / prefiks AWB */
function dkMaskapai(kode) {
  const k = String(kode || "").toUpperCase();
  if (!k) return "";
  if (typeof CARRIER_MASTER !== "undefined" && CARRIER_MASTER && CARRIER_MASTER.airlines) {
    const a = CARRIER_MASTER.airlines.find((x) => x.code === k);
    if (a) return a.name;
  }
  return "";
}

/* ---------------- halaman PDF ---------------- */

/* Teks berputar (manifes landscape): koordinat diputar balik supaya
   baris & kolomnya terbaca seperti halaman tegak. */
function dkLuruskan(items) {
  let r0 = 0;
  let r90 = 0;
  let r270 = 0;
  items.forEach((it) => {
    if (!it.str || !it.str.trim()) return;
    const [a, b] = it.transform;
    if (Math.abs(b) > Math.abs(a)) {
      if (b > 0) r90++;
      else r270++;
    } else r0++;
  });
  if (r0 >= r90 + r270) return { items, putar: 0 };
  const putar = r90 >= r270 ? 90 : 270;
  const maksE = Math.max(...items.map((it) => it.transform[4]));
  const maksF = Math.max(...items.map((it) => it.transform[5]));
  return {
    putar,
    items: items.map((it) => {
      const [a, b, , , e, f] = it.transform;
      const h = Math.hypot(a, b) || it.height || 8;
      const x = putar === 90 ? f : maksF - f;
      const y = putar === 90 ? maksE - e + 40 : e;
      return Object.assign({}, it, { transform: [h, 0, 0, h, x, y], height: h });
    }),
  };
}

const DK_WATERMARK = /^(D\s*R\s*A\s*F\s*T|DRAFT|COPY|ORIGINAL|NON[\s-]*NEGOTIABLE|SAMPLE|FOR\s+REFERENCE)$/i;

/* Satu halaman: item bersih, baris (pdfLines) & SEL -- potongan satu
   baris yang dipisah jarak lebar (kolom berbeda di formulir). */
function dkSiapkanHalaman(itemsMentah, lebar, tinggi, no) {
  const { items: lurus, putar } = dkLuruskan(itemsMentah.filter((it) => typeof it.str === "string" && it.str.trim()));
  const tinggiItem = lurus.map((it) => Math.abs(it.height || it.transform[3] || 0)).filter((h) => h > 0).sort((a, b) => a - b);
  const median = tinggiItem.length ? tinggiItem[Math.floor(tinggiItem.length / 2)] : 8;
  const items = lurus.filter((it) => {
    const h = Math.abs(it.height || it.transform[3] || 0);
    return !((h >= median * 2.2 && DK_WATERMARK.test(it.str.trim())) || h >= median * 2.9);
  });
  const lines = typeof pdfLines === "function" ? pdfLines(items) : [];
  const sel = [];
  lines.forEach((l, iBaris) => {
    const urut = l.items.slice().sort((a, b) => a.transform[4] - b.transform[4]);
    let cur = null;
    urut.forEach((it) => {
      const x0 = it.transform[4];
      const w = it.width || 0;
      const lebarHuruf = it.str.length ? w / it.str.length : 4;
      if (cur && x0 - cur.x1 <= Math.max(4, cur.huruf * 1.7)) {
        cur.teks += (x0 - cur.x1 > cur.huruf * 0.25 ? " " : "") + it.str;
        cur.x1 = Math.max(cur.x1, x0 + w);
        cur.huruf = lebarHuruf || cur.huruf;
      } else {
        if (cur) sel.push(cur);
        cur = { teks: it.str, x0, x1: x0 + w, y: l.y, h: Math.abs(it.height || it.transform[3] || median), hal: no, baris: iBaris, huruf: lebarHuruf || 4 };
      }
    });
    if (cur) sel.push(cur);
  });
  sel.forEach((c) => (c.teks = dkTeks(c.teks)));
  const xs = items.map((it) => it.transform[4] + (it.width || 0));
  const ys = items.map((it) => it.transform[5]);
  return {
    no,
    putar,
    w: putar ? Math.max(...xs, 1) : lebar,
    h: putar ? Math.max(...ys, 1) + 20 : tinggi,
    median,
    items,
    lines,
    teks: lines.map((l) => l.text).join("\n"),
    sel: sel.filter((c) => c.teks),
  };
}

function dkDokumenDari(halaman, nama) {
  return {
    nama: nama || "",
    halaman,
    teks: halaman.map((h) => h.teks).join("\n\n"),
    sel: [].concat(...halaman.map((h) => h.sel)),
    kosong: halaman.every((h) => !h.sel.length),
  };
}

/* Dari item pdf.js yang sudah ada (uji, atau PDF yang sudah diurai) */
function dkDariItems(pagesItems, ukuran, nama) {
  return dkDokumenDari(
    pagesItems.map((items, i) => dkSiapkanHalaman(items || [], ((ukuran || [])[i] || {}).w || 595, ((ukuran || [])[i] || {}).h || 842, i + 1)),
    nama,
  );
}

const dkCacheBerkas = new WeakMap();
function dkBacaPdf(file) {
  if (dkCacheBerkas.has(file)) return dkCacheBerkas.get(file);
  const janji = (async () => {
    const lib = await ensurePdfJs();
    const pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: typeof PDFJS_WASM_URL !== "undefined" ? PDFJS_WASM_URL : undefined }).promise;
    const halaman = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      const isi = await page.getTextContent();
      halaman.push(dkSiapkanHalaman(isi.items.filter((it) => typeof it.str === "string"), vp.width, vp.height, p));
    }
    return dkDokumenDari(halaman, file.name);
  })();
  dkCacheBerkas.set(file, janji);
  janji.catch(() => dkCacheBerkas.delete(file));
  return janji;
}

/* ---------------- jenis dokumen ---------------- */

const DK_RE_MAWB = /\b(\d{3})[\s-]*(?:([A-Z]{3})[\s-]+)?(\d{4})[\s-]*(\d{4})\b/;
function dkMawbSah(prefiks, serial) {
  const s = String(serial || "");
  return /^\d{8}$/.test(s) && Number(s.slice(0, 7)) % 7 === Number(s[7]);
}

/* PIB / PEB / MANIFEST / COO / ASURANSI / AWB / BL / CIPL / "" */
function dkJenis(teks) {
  const teksDok = String(teks || "");
  if (/PEMBERITAHUAN\s+EKSPOR\s+BARANG/i.test(teksDok)) return "PEB";
  if (/PEMBERITAHUAN\s+IMPOR\s+BARANG/i.test(teksDok)) return "PIB";
  if (/\b(INWARD|OUTWARD)\s+MANIFE(S|ST)\b/i.test(teksDok) || /MANIFES\s+BC\s*1\.1/i.test(teksDok)) return "MANIFEST";
  if (/CERTIFICATE\s+OF\s+ORIGIN/i.test(teksDok) && /(Goods\s+consigned\s+from|Goods\s+consigned\s+to|\bFORM\s+[A-Z]{1,4}\b|Origin\s+criteri)/i.test(teksDok)) return "COO";
  // e-COO INSW: "Electronic Certi fi cate Of Origin (e-COO)" -- judulnya bisa terpecah ligatur "fi"
  if (dkEcooJenis(teksDok)) return "COO";
  if (/(Marine\s+Cargo|Amount\s+Insured|Nilai\s+Pertanggungan|CERTIFICATE\s+OF\s+INSURANCE|Name\(s\)\s+of\s+Assured|INSURANCE\s+POLICY|Polis\s+Asuransi)/i.test(teksDok)) return "ASURANSI";
  const awal = teksDok.split("\n").slice(0, 4).join(" ");
  const mawb = DK_RE_MAWB.exec(awal);
  let awb = 0;
  let bl = 0;
  if (mawb && dkMawbSah(mawb[1], mawb[3] + mawb[4])) awb += 3;
  if (/AIR\s*WAY\s*BILL|AIRWAYBILL|AS\s+AGENT\s+FOR\s+(?:THE\s+)?CARRIER|AIRPORT\s+OF\s+DEPARTURE|\bHAWB\b|\bMAWB\b/i.test(teksDok)) awb += 2;
  if (/^\s*\d{1,5}\s+\d[\d,]*(?:\.\d+)?\s*(K|KG|L|LB)\s+[A-Z]?\s*\d/m.test(teksDok)) awb += 1;
  if (/\bCBM\b|\bM3\b/i.test(teksDok)) bl += 2;
  if (/ON\s+BOARD|BILL\s+OF\s+LADING|\bB\s*\/\s*L\b|PORT\s+OF\s+(LOADING|DISCHARGE)/i.test(teksDok)) bl += 2;
  if (/\b(CY|CFS)\s*\/\s*(CY|CFS)\b|SAID\s+TO\s+CONTAIN|SHIPPER'?S\s+LOAD/i.test(teksDok)) bl += 1;
  if (awb >= 3 && awb >= bl) return "AWB";
  if (bl >= 3) return "BL";
  if (awb >= 2) return "AWB";
  if (/COMMERCIAL\s+INVOICE|PACKING\s+LIST|PROFORMA\s+INVOICE/i.test(teksDok)) return "CIPL";
  return "";
}

/* ---------------- bantuan blok & pihak ---------------- */

/* Sel-sel yang bertumpuk vertikal dengan x kiri yang sama -> blok. */
function dkBlok(sel, opsi) {
  const o = Object.assign({ tolX: 14, jarak: 2.4 }, opsi);
  const urut = sel.slice().sort((a, b) => b.y - a.y || a.x0 - b.x0);
  const blok = [];
  urut.forEach((c) => {
    const b = blok.find((x) => Math.abs(x.x0 - c.x0) <= o.tolX && x.yBawah - c.y <= Math.max(c.h, 7) * o.jarak && x.yBawah > c.y);
    if (b) {
      b.sel.push(c);
      b.yBawah = c.y;
    } else blok.push({ x0: c.x0, yAtas: c.y, yBawah: c.y, sel: [c] });
  });
  return blok.sort((a, b) => b.yAtas - a.yAtas);
}

const DK_RE_KONTAK = /^\**\s*(ATTN|ATTENTION|TEL|T\s*E\s*L|TELP|PHONE|FAX|E\s*-?\s*MAIL|EMAIL|TAX\s*ID|NPWP|VAT|PIC|CONTACT|MOBILE|HP|CP)\b/i;
const DK_RE_ALAMAT = /\d|\b(RO|GIL|GU|DONG|RD|ROAD|STREET|ST|JALAN|JL|JLN|NO|BLOK|BLOCK|LOT|FLOOR|FL|BUILDING|BLDG|WARD|DISTRICT|KEC|KAB|KEL|DESA|PROVINSI|PROV|CITY|PARK|ZONE|INDUSTRIAL|AVENUE|AVE|LANE|TOWER|SUITE|KAWASAN|KOTA|PROVINCE|REPUBLIC)\b/i;

/* Baris-baris satu kotak pihak -> { nama, alamat, kontak, taxId, sama, order }.
   `kanan` (opsional): ujung kanan kotaknya di halaman PDF, bila baris berupa
   sel yang membawa letak (x0, x1). */
function dkPihak(baris, kanan) {
  const masuk = (baris || []).map((x) => ({ t: dkTeks(typeof x === "string" ? x : x.teks), x0: x && typeof x === "object" ? x.x0 : null, x1: x && typeof x === "object" ? x.x1 : null })).filter((x) => x.t);
  const lines = masuk.map((x) => x.t);
  if (!lines.length) return null;
  const nama = [];
  const alamat = [];
  const kontak = [];
  /* PATAH BARIS LUNAK: alamat yang dipatahkan karena kotaknya penuh, bukan
     oleh penulisnya, disambung dengan spasi, bukan koma -- "PROVINSI JAWA" +
     "BARAT,45193" = "PROVINSI JAWA BARAT,45193", bukan "JAWA, BARAT". Tandanya:
     kata pertama baris berikutnya tidak akan muat di sisa baris ini sebelum
     ujung kanan kotak (lebar huruf diukur dari baris itu sendiri). Baris yang
     berakhir singkatan bertitik ("KEC." + "PABEDILAN") juga lunak. Patah yang
     masih menyisakan tempat ("29BEON-GIL" | "BUK-GU", kotak AWB lebar) =
     sengaja dipatahkan penulis = pemisah koma. */
  const singkatan = /\b(?:KEC|KAB|KEL|DS|JL|JLN|NO|RT|RW|PROV|KOTA)\.$/i;
  const lunak = (m, berikut) => {
    if (singkatan.test(m.t)) return true;
    if (!kanan || m.x0 == null || m.x1 == null || !berikut) return false;
    const huruf = (m.x1 - m.x0) / Math.max(1, m.t.length);
    const kata = berikut.split(/\s+/)[0].length;
    return m.x1 + huruf * (1 + kata) > kanan;
  };
  masuk.forEach((m, i) => {
    const l = m.t;
    const bersih = l.replace(/\s*\*+\s*$/, "").trim();
    if (!bersih) return;
    if (DK_RE_KONTAK.test(bersih)) return kontak.push(bersih.replace(/^\*+\s*/, ""));
    if (!alamat.length && nama.length < 3 && !DK_RE_ALAMAT.test(bersih)) return nama.push(bersih);
    if (!nama.length) return nama.push(bersih);
    const berikut = masuk[i + 1] ? masuk[i + 1].t.replace(/\s*\*+\s*$/, "") : "";
    alamat.push({ t: bersih, lunak: lunak(m, berikut) });
  });
  const semua = lines.join(" ");
  const tax = /TAX\s*ID\s*[:.]?\s*([\d.\-\s]{8,30}\d)/i.exec(semua) || /NPWP\s*[:.]?\s*([\d.\-\s]{8,30}\d)/i.exec(semua);
  const namaTeks = nama.join(" ");
  return {
    nama: namaTeks,
    alamat: alamat.reduce((acc, a, i) => (i ? acc + (alamat[i - 1].lunak || /,$/.test(alamat[i - 1].t) ? " " : ", ") + a.t : a.t), "").replace(/,\s*,/g, ","),
    kontak: kontak.join(" · "),
    taxId: tax ? tax[1].replace(/\D/g, "") : "",
    sama: /SAME\s+AS\s+(?:THE\s+)?CONSIGNEE/i.test(semua),
    order: /\bTO\s+(?:THE\s+)?ORDER\b/i.test(namaTeks),
    baris: lines,
  };
}

const dkF = (dok, hal, kotak) => (v, r) => (v == null || v === "" || (Array.isArray(v) && !v.length) ? null : { v, s: { dok, hal, kotak }, r: r == null ? (typeof v === "object" ? "" : String(v)) : r });

/* ---------------- AWB ---------------- */
function dkAwb(doc) {
  const hal = doc.halaman[0];
  const W = hal.w;
  const H = hal.h;
  const sel = hal.sel;
  const teksDok = doc.teks;
  const f = {};
  const F = (kotak) => dkF("AWB", 1, kotak);

  // 1. Nomor: baris teratas -- MAWB (3 + 8 digit, angka periksa) & HAWB di sebelahnya
  const atas = sel.filter((c) => c.y > H * 0.78).sort((a, b) => b.y - a.y || a.x0 - b.x0);
  let mawb = null;
  let barisMawb = null;
  for (const l of hal.lines.filter((x) => x.y > H * 0.78).sort((a, b) => b.y - a.y)) {
    const m = DK_RE_MAWB.exec(l.text);
    if (m && dkMawbSah(m[1], m[3] + m[4])) {
      mawb = { prefiks: m[1], bandara: m[2] || "", serial: m[3] + m[4], teks: m[0], sisa: l.text.replace(m[0], "").trim() };
      barisMawb = { y: l.y };
      break;
    }
  }
  if (!mawb) {
    const m = DK_RE_MAWB.exec(teksDok);
    if (m && dkMawbSah(m[1], m[3] + m[4])) mawb = { prefiks: m[1], bandara: m[2] || "", serial: m[3] + m[4], teks: m[0], sisa: "" };
  }
  if (mawb) f.mawb = F("MAWB")(`${mawb.prefiks}-${mawb.serial}`, mawb.teks);
  const labelHawb = /(?:HAWB|HOUSE\s+AWB|HOUSE\s+AIR\s*WAY\s*BILL)\s*(?:NO|NUMBER)?\.?\s*[:.]?\s*([A-Z0-9-]{5,20})/i.exec(teksDok);
  let hawb = labelHawb ? labelHawb[1] : "";
  if (!hawb && barisMawb && mawb.sisa) {
    hawb = (/\b([A-Z]{2,}[A-Z0-9]*\d{3,}[A-Z0-9]*|\d{3,}[A-Z]+[A-Z0-9]*)\b/.exec(mawb.sisa) || [])[1] || "";
  }
  if (!hawb) {
    const bawah = sel.filter((c) => c.y < H * 0.12 && c.x0 > W * 0.5).map((c) => c.teks).find((x) => /^[A-Z0-9-]{6,20}$/.test(x) && /\d/.test(x) && /[A-Z]/.test(x));
    if (bawah) hawb = bawah;
  }
  if (hawb) f.hawb = F("HAWB")(hawb);
  f.nomor = f.hawb || f.mawb || null;

  // 2. Shipper & consignee: dua blok pertama kolom kiri
  const yMulai = barisMawb ? barisMawb.y - 2.5 : H * 0.95;
  const kiri = sel.filter((c) => c.x0 < W * 0.48 && c.y < yMulai && c.y > H * 0.55 && !DK_RE_MAWB.test(c.teks));
  const blok = dkBlok(kiri);
  const x0 = blok.length ? blok[0].x0 : 0;
  const blokPihak = blok.filter((b) => Math.abs(b.x0 - x0) <= 16);
  // Kotak shipper & consignee AWB IATA = separuh kiri halaman (sedikit ruang tepi sebelum garisnya)
  const kananKotak = W * 0.5 - 4;
  if (blokPihak[0]) f.shipper = F("Shipper")(dkPihak(blokPihak[0].sel, kananKotak), blokPihak[0].sel.map((c) => c.teks).join("\n"));
  if (blokPihak[1]) f.consignee = F("Consignee")(dkPihak(blokPihak[1].sel, kananKotak), blokPihak[1].sel.map((c) => c.teks).join("\n"));
  // Kontak consignee bertanda * di kotak lain (accounting information)
  const bintang = sel.filter((c) => /^\*[^*]/.test(c.teks) && c.y < (blokPihak[1] ? blokPihak[1].yBawah + 30 : H));
  if (f.consignee && bintang.length) {
    const tambah = sel.filter((c) => bintang.some((b) => Math.abs(c.x0 - b.x0) < 8 && c.y <= b.y && b.y - c.y < 40) && DK_RE_KONTAK.test(c.teks.replace(/^\*/, "")));
    const p = f.consignee.v;
    const tx = tambah.map((c) => c.teks).join(" ");
    const tax = /TAX\s*ID\s*[:.]?\s*([\d.\-\s]{8,30}\d)/i.exec(tx);
    if (tax && !p.taxId) p.taxId = tax[1].replace(/\D/g, "");
    if (tambah.length) p.kontak = [p.kontak].concat(tambah.map((c) => c.teks.replace(/^\*+\s*/, ""))).filter(Boolean).join(" · ");
  }
  // Agen penerbit (kanan atas)
  const kananAtas = dkBlok(sel.filter((c) => c.x0 >= W * 0.5 && c.y < yMulai && c.y > H * 0.75));
  if (kananAtas[0]) f.agen = F("Issuing Carrier's Agent")(kananAtas[0].sel[0].teks);
  // Notify
  const notify = /(SAME\s+AS\s+(?:THE\s+)?CONSIGNEE)/i.exec(teksDok) || /NOTIFY(?:\s+PARTY)?\s*[:.]\s*([^\n]+)/i.exec(teksDok);
  if (notify) f.notify = F("Notify")(dkPihak([notify[1]]), notify[1]);

  // 3. Bandara & rute
  const tempat = sel
    .filter((c) => c.y < H * 0.72 && c.y > H * 0.45 && c.x0 < W * 0.45 && dkMirip(c.teks) && c.teks.replace(/[^A-Z]/gi, "").length >= 4 && !/SAME AS|AGREED|NVD|N\.V\.D/i.test(c.teks))
    .map((c) => ({ c, e: dkTempat(c.teks, "udara") }))
    .filter((x) => x.e)
    .sort((a, b) => b.c.y - a.c.y);
  if (tempat[0]) f.asal = F("Airport of Departure")(tempat[0].e, tempat[0].c.teks);
  if (tempat[1]) f.tujuan = F("Airport of Destination")(tempat[1].e, tempat[1].c.teks);
  if (!f.asal && mawb && mawb.bandara) {
    const e = dkTempat(mawb.bandara, "udara");
    if (e) f.asal = F("Airport of Departure")(e, mawb.bandara);
  }
  let rute = /^([A-Z]{3})\s+([A-Z0-9]{2})\b/.exec((sel.find((c) => /^[A-Z]{3}\s+[A-Z0-9]{2}(\s|$)/.test(c.teks) && c.y < H * 0.7 && c.y > H * 0.5) || {}).teks || "");
  if (!rute) {
    // "CGK" & "GA" sebagai dua sel bersebelahan ("to" & "by first carrier")
    const kode = sel.find((c) => /^[A-Z]{3}$/.test(c.teks) && !/^(USD|EUR|JPY|KRW|IDR|SGD|CNY|NVD|NIL)$/.test(c.teks) && c.y < H * 0.7 && c.y > H * 0.5 && c.x0 < W * 0.3 && sel.some((d) => /^[A-Z0-9]{2}$/.test(d.teks) && Math.abs(d.y - c.y) < 2.5 && d.x0 > c.x1 && d.x0 - c.x1 < 60));
    if (kode) {
      const oleh = sel.filter((d) => /^[A-Z0-9]{2}$/.test(d.teks) && Math.abs(d.y - kode.y) < 2.5 && d.x0 > kode.x1).sort((a, b) => a.x0 - b.x0)[0];
      rute = [`${kode.teks} ${oleh.teks}`, kode.teks, oleh.teks];
    }
  }
  if (rute) {
    f.rute = F("Routing")(`${rute[1]} ${rute[2]}`);
    const e = dkTempat(rute[1], "udara");
    if (!f.tujuan) {
      if (e) f.tujuan = F("Airport of Destination")(e, rute[1]);
    } else if (e && e.kode && e.kode !== f.tujuan.v.kode && e.negara === f.tujuan.v.negara && (e.metro === f.tujuan.v.metro || e.metro === f.tujuan.v.kode || f.tujuan.v.metro === e.kode || f.tujuan.v.kode.slice(2) !== e.kode.slice(2))) {
      /* "JAKARTA, INDONESIA" = kota (IDJKT, yang juga pelabuhan laut);
         kode bandara di Routing ("to CGK by GA") yang tepat untuk AWB. */
      f.tujuan = { v: Object.assign({}, e, { teks: f.tujuan.v.teks }), s: f.tujuan.s, r: f.tujuan.r };
    }
  }
  const terbang = new RegExp(`\\b([A-Z]{2}|[A-Z]\\d|\\d[A-Z])\\s?(\\d{1,4}[A-Z]?)\\s*\\/?\\s*(\\d{1,2}[.\\-\\s]?${DK_RE_BULAN}[.\\-\\s]?\\d{2,4})`, "i").exec(teksDok);
  if (terbang) {
    const tgl = dkTanggal(terbang[4] ? terbang[0].slice(terbang[0].indexOf(terbang[3])) : terbang[3]);
    f.penerbangan = F("Flight/Date")({ no: `${terbang[1]}${terbang[2]}`.toUpperCase(), iso: tgl ? tgl.iso : "" }, terbang[0]);
  }
  const kodeMaskapai = (mawb && DK_PREFIKS_AWB[mawb.prefiks]) || (f.penerbangan && f.penerbangan.v.no.slice(0, 2)) || (rute && rute[2]) || "";
  const agenCarrier = /AS\s+AGENT\s+FOR\s+(?:THE\s+)?CARRIER\s*[:.]?\s*([^\n]+)/i.exec(teksDok);
  if (agenCarrier || kodeMaskapai) {
    f.maskapai = F("Carrier")({ nama: agenCarrier ? dkTeks(agenCarrier[1]).replace(/[`´']/g, "'") : dkMaskapai(kodeMaskapai), kode: kodeMaskapai }, agenCarrier ? agenCarrier[0] : kodeMaskapai);
  }
  const uang = sel.find((c) => c.y < H * 0.7 && c.y > H * 0.5 && /(?:^|\s)(USD|KRW|IDR|EUR|JPY|CNY|SGD|HKD|TWD|THB|MYR|VND)(?:\s|$)/.test(c.teks));
  if (uang) f.mataUang = F("Currency")(/(USD|KRW|IDR|EUR|JPY|CNY|SGD|HKD|TWD|THB|MYR|VND)/.exec(uang.teks)[1]);

  // 4. Baris tarif: koli, berat kotor, satuan, kelas, berat dikenakan
  let yTarif = null;
  for (const l of hal.lines) {
    /* Draft AWB: kolom Gross Weight kosong -- barisnya "3 K Q AS AGREED ...".
       Koli & uraian barang tetap terbaca; berat kotornya saja yang tidak. */
    const m = /^\s*(\d{1,5})\s+(?:(\d[\d,]*(?:\.\d+)?)\s*)?(K|KG|KGS|L|LB|LBS)\b(?:\s+([A-Z]))?(?:\s+(\d[\d,]*(?:\.\d+)?))?/.exec(l.text);
    if (m && l.y < H * 0.62 && l.y > H * 0.15) {
      yTarif = l.y;
      f.koli = F("No. of Pieces")(Number(m[1]), m[1]);
      if (m[2]) {
        const kg = /^L/.test(m[3]) ? Math.round(dkAngka(m[2]) * 0.45359237 * 1000) / 1000 : dkAngka(m[2]);
        f.bruto = F("Gross Weight")(kg, `${m[2]} ${m[3]}`);
      }
      if (m[5]) f.beratKena = F("Chargeable Weight")(dkAngka(m[5]), m[5]);
      break;
    }
  }
  // 5. Uraian barang: kolom kanan di bawah baris tarif
  if (yTarif != null) {
    const kanan = sel.filter((c) => c.x0 > W * 0.55 && c.y < yTarif - 1 && c.y > H * 0.2);
    const hitung = new Map();
    kanan.forEach((c) => {
      const k = Math.round(c.x0 / 4) * 4;
      hitung.set(k, (hitung.get(k) || 0) + 1);
    });
    const xUraian = [...hitung.entries()].sort((a, b) => b[1] - a[1])[0];
    if (xUraian) {
      const kol = sel.filter((c) => Math.abs(c.x0 - xUraian[0]) <= 10 && c.y <= yTarif + 1 && c.y > H * 0.15).sort((a, b) => b.y - a.y);
      const lain = /^(HS[\s-]*CODE|INV|INVOICE|C\/?I\s*NO|DIMS?\b|P\.?\s*O\b|PO\s*NO|ORDER|AS AGREED)/i;
      const uraian = kol.map((c) => c.teks).filter((x) => !lain.test(x));
      if (uraian.length) f.uraian = F("Nature and Quantity of Goods")(uraian, uraian.join("\n"));
    }
  }
  dkLengkapiBarang(f, teksDok, F, doc.halaman);
  const dim = [...teksDok.matchAll(/DIMS?\s*[:.]?\s*(\d+(?:\.\d+)?)\s*[xX*×]\s*(\d+(?:\.\d+)?)\s*[xX*×]\s*(\d+(?:\.\d+)?)\s*(CM|MM|M|INCH|IN)?\s*(?:\/|X|×|\*)?\s*(\d+)?/gi)];
  if (dim.length) f.dimensi = F("Dimensions")(dim.map((m) => ({ p: Number(m[1]), l: Number(m[2]), t: Number(m[3]), satuan: (m[4] || "CM").toUpperCase(), n: m[5] ? Number(m[5]) : 1 })), dim.map((m) => m[0]).join("; "));
  const inco = sel.find((c) => DK_INCOTERM.test(c.teks.toUpperCase()));
  const incoLabel = /\b(?:INCOTERMS?|TERMS?|TRADE\s+TERMS?)\s*[:.]?\s*(EXW|FCA|CPT|CIP|DAP|DPU|DDP|FAS|FOB|CFR|CIF|DAT|DDU)\b/i.exec(teksDok);
  if (inco || incoLabel) f.incoterm = F("Handling Information")((inco ? inco.teks : incoLabel[1]).toUpperCase());
  const ongkos = /FREIGHT\s+(PREPAID|COLLECT)/i.exec(teksDok);
  const kodePp = sel.find((c) => /^(P\s*P|C\s*C|PP|CC)(\s|$)/.test(c.teks) && c.y < H * 0.7 && c.y > H * 0.5);
  if (ongkos) f.ongkos = F("Charges")(ongkos[1].toUpperCase(), ongkos[0]);
  else if (kodePp) f.ongkos = F("Charges")(/^P/.test(kodePp.teks) ? "PREPAID" : "COLLECT", kodePp.teks);
  // 6. Tanggal & tempat terbit: tanggal terbawah di kaki halaman
  const kaki = sel.filter((c) => c.y < H * 0.2).map((c) => ({ c, d: dkTanggal(c.teks) })).filter((x) => x.d).sort((a, b) => a.c.y - b.c.y);
  if (kaki[0]) {
    f.tanggal = F("Executed on")(kaki[0].d.iso, kaki[0].c.teks);
    const tempatTerbit = kaki[0].c.teks.replace(kaki[0].d.mentah, "").trim().split(/\s+/)[0];
    if (tempatTerbit && /^[A-Z]{3}$/.test(tempatTerbit)) f.tempatTerbit = F("Executed at")(tempatTerbit);
  } else if (f.penerbangan && f.penerbangan.v.iso) f.tanggal = F("Flight/Date")(f.penerbangan.v.iso, f.penerbangan.r);
  const handling = sel.find((c) => /^(ATT|ATTN)\s*[:.]/.test(c.teks) && c.y < H * 0.6);
  if (handling) f.handling = F("Handling Information")(handling.teks);
  return { jenis: "AWB", nama: doc.nama, halaman: doc.halaman.length, f };
}

/* HS, invoice, PO di uraian barang (AWB, B/L, manifes). `halaman`
   (pilihan): halaman dokumen -- asal nilainya menyebut halaman tempat ia
   tercetak (rider B/L di halaman 2). */
function dkLengkapiBarang(f, teksDok, F, halaman) {
  const hal = (teks) => {
    const i = (halaman || []).findIndex((h) => String(h.teks || "").includes(teks));
    return i >= 0 ? (halaman[i].no || i + 1) : undefined;
  };
  const hs = [];
  let halHs;
  [...String(teksDok || "").matchAll(/HS[\s-]*CODES?\s*[:.]?\s*((?:\d[\d.]{3,13}\d?[\s,/&]*)+)/gi)].forEach((m) =>
    m[1].split(/[\s,/&]+/).forEach((x) => {
      const d = x.replace(/\D/g, "");
      if (d.length >= 4 && d.length <= 10 && !hs.includes(x.replace(/[^\d.]/g, ""))) hs.push(x.replace(/[^\d.]/g, ""));
    }),
  );
  if (hs.length) {
    halHs = hal(String(teksDok).match(/HS[\s-]*CODES?[^\n]*/i)[0]);
    f.hs = (halHs ? F("HS Code", halHs) : F("HS Code"))(hs, hs.join(", "));
  }
  const inv = [];
  let halInv;
  [...String(teksDok || "").matchAll(/\b(?:INV(?:OICE)?|C\.?\s?I)\.?\s*(?:NO|NUMBER)?\.?\s*[:#]\s*([A-Z0-9][A-Z0-9/\-]*(?:\s*-\s*[A-Z0-9]+)*)/gi)].forEach((m) => {
    const v = dkTeks(m[1]);
    if (v && /\d/.test(v) && !inv.some((x) => x.replace(/\W/g, "") === v.replace(/\W/g, ""))) {
      inv.push(v);
      if (halInv === undefined) halInv = hal(m[0]);
    }
  });
  if (inv.length) f.invoice = (halInv ? F("Invoice No.", halInv) : F("Invoice No."))(inv, inv.join(", "));
}

/* ---------------- B/L ---------------- */
const DK_RE_KONTAINER = /\b([A-Z]{3}[UJZ]\s?\d{6}\s?-?\d)\b/;
function dkBl(doc) {
  const hal = doc.halaman[0];
  const W = hal.w;
  const H = hal.h;
  const sel = hal.sel;
  const teksDok = doc.teks;
  const f = {};
  const F = (kotak, n) => dkF("B/L", n || 1, kotak);

  // 1. Nomor B/L: berlabel, atau token nomor yang berulang
  const label = /(?:HOUSE\s+)?(?:B\s*\/\s*L|BL|BILL\s+OF\s+LADING)\s*(?:NO|NUMBER)\.?\s*[:.]?\s*([A-Z]{2,}[A-Z0-9-]{5,22})/i.exec(teksDok.replace(/:\s*B\s*\/\s*L\s*No\.?\s*/gi, " B/L NO : "));
  const kandidat = new Map();
  doc.sel.forEach((c) => {
    [...c.teks.matchAll(/\b([A-Z]{3,8}\d{4,}[A-Z0-9]*)\b/g)].forEach((m) => {
      const k = m[1];
      if (DK_RE_KONTAINER.test(k) || /^(INV|PO|CI|HS)/.test(k)) return;
      const x = kandidat.get(k) || { n: 0, atas: 0 };
      x.n++;
      if (c.hal === 1 && c.y > H * 0.8) x.atas++;
      kandidat.set(k, x);
    });
  });
  let nomor = label ? label[1] : "";
  if (!nomor) {
    const urut = [...kandidat.entries()].sort((a, b) => b[1].atas - a[1].atas || b[1].n - a[1].n);
    if (urut[0] && (urut[0][1].n >= 2 || urut[0][1].atas)) nomor = urut[0][0];
  }
  if (nomor) f.nomor = F("B/L No.")(nomor);

  // 2. Pihak: blok kolom kiri dari atas -- shipper, consignee, notify
  const kiri = sel.filter((c) => c.x0 < W * 0.5 && c.y > H * 0.5 && c.teks !== nomor && !/^==|ATTACHED RIDER|^DRAFT|BILL OF LADING/i.test(c.teks));
  const semuaBlok = dkBlok(kiri);
  const x0 = semuaBlok.length ? semuaBlok[0].x0 : 0;
  const pihak = [];
  for (const b of semuaBlok) {
    if (Math.abs(b.x0 - x0) > 16) continue;
    const pertama = b.sel[0].teks;
    if (pihak.length && (dkKapal(pertama) || (dkMirip(pertama) && dkTempat(pertama, "laut") && !/SAME AS/i.test(pertama)))) break;
    pihak.push(b);
    if (pihak.length === 3) break;
  }
  // Sel di kanan pada baris yang sama (masih kolom kiri) ikut barisnya: "T E L" + ": +84 ..., TAX ID : ..."
  const isi = (b) => b.sel.map((c) => [c].concat(sel.filter((x) => x.hal === c.hal && x.baris === c.baris && x.x0 > c.x1 && x.x0 < W * 0.5 && !b.sel.includes(x))).map((x) => x.teks).join(" "));
  if (pihak[0]) f.shipper = F("Shipper")(dkPihak(isi(pihak[0])), isi(pihak[0]).join("\n"));
  if (pihak[1]) f.consignee = F("Consignee")(dkPihak(isi(pihak[1])), isi(pihak[1]).join("\n"));
  if (pihak[2]) {
    // Baris bertanda ** milik consignee (catatan kaki kotaknya), bukan notify
    const baris = isi(pihak[2]);
    const milikConsignee = f.consignee && /\*{2}\s*$/.test(isi(pihak[1]).join(" ")) ? baris.filter((x, i) => i > 0 && (/^\*\*/.test(x) || DK_RE_KONTAK.test(x))) : [];
    const sendiri = baris.filter((x) => !milikConsignee.includes(x));
    f.notify = F("Notify Party")(dkPihak(sendiri), sendiri.join("\n"));
    if (milikConsignee.length) {
      const p = f.consignee.v;
      const tx = milikConsignee.join(" ");
      const tax = /TAX\s*ID\s*[:.]?\s*([\d.\-\s]{8,30}\d)/i.exec(tx);
      if (tax && !p.taxId) p.taxId = tax[1].replace(/\D/g, "");
      p.kontak = [p.kontak].concat(milikConsignee.map((x) => x.replace(/^\*+\s*/, ""))).filter(Boolean).join(" · ");
    }
  } else {
    const n = /(SAME\s+AS\s+(?:THE\s+)?CONSIGNEE)/i.exec(teksDok);
    if (n) f.notify = F("Notify Party")(dkPihak([n[1]]), n[1]);
  }
  const bawahPihak = pihak.length ? pihak[pihak.length - 1].yBawah : H * 0.7;
  // Agen pengiriman / "for delivery apply to" (blok kanan sejajar notify)
  const agen = dkBlok(sel.filter((c) => c.x0 >= W * 0.45 && c.y < H * 0.85 && c.y > bawahPihak - 60 && c.teks !== nomor));
  const agenBlok = agen.find((b) => b.sel.length >= 2 && /[A-Z]{3,}/.test(b.sel[0].teks) && !dkKapal(b.sel[0].teks));
  if (agenBlok) f.agen = F("Delivery Agent")(dkPihak(agenBlok.sel.map((c) => c.teks)), agenBlok.sel.map((c) => c.teks).join("\n"));

  // 3. Pengangkutan: sel nama tempat & kapal di bawah kotak pihak
  const bawah = sel.filter((c) => c.y < bawahPihak - 2 && c.y > H * 0.3);
  const tempat = bawah.filter((c) => dkMirip(c.teks.replace(/,(?=\S)/g, ", "))).map((c) => ({ c, e: dkTempat(c.teks.replace(/,(?=\S)/g, ", "), "laut") })).filter((x) => x.e && !(agenBlok && agenBlok.sel.includes(x.c)));
  const kapalSel = bawah.map((c) => ({ c, k: dkKapal(c.teks) })).filter((x) => x.k && !dkTempat(x.c.teks, "laut"));
  const kapal = kapalSel.sort((a, b) => b.c.y - a.c.y)[0];
  const onBoard = /(?:SHIPPED|LADEN)\s+ON\s+BOARD[\s\S]{0,12}?\bBY\s+([^\n]+?)(?:\s{2,}|\s+(?:CY|CFS)\s*\/|$)/im.exec(teksDok);
  let kapalV = kapal ? kapal.k : onBoard ? dkKapal(onBoard[1]) : null;
  if (kapalV) f.kapal = F("Vessel / Voyage")(kapalV, kapal ? kapal.c.teks : onBoard[1]);
  const baris = [];
  tempat.forEach((x) => {
    const b = baris.find((r) => Math.abs(r.y - x.c.y) < 3);
    if (b) b.isi.push(x);
    else baris.push({ y: x.c.y, isi: [x] });
  });
  baris.sort((a, b) => b.y - a.y).forEach((r) => r.isi.sort((a, b) => a.c.x0 - b.c.x0));
  if (kapal) {
    const iKapal = baris.findIndex((r) => Math.abs(r.y - kapal.c.y) < 3);
    const sejajar = iKapal >= 0 ? baris[iKapal].isi.filter((x) => x.c.x0 > kapal.c.x0) : [];
    const atasnya = baris.filter((r) => r.y > kapal.c.y + 2);
    const bawahnya = baris.filter((r) => r.y < kapal.c.y - 2);
    if (atasnya.length) f.tempatTerima = F("Place of Receipt")(atasnya[atasnya.length - 1].isi[0].e, atasnya[atasnya.length - 1].isi[0].c.teks);
    if (sejajar[0]) f.pol = F("Port of Loading")(sejajar[0].e, sejajar[0].c.teks);
    if (bawahnya[0]) {
      const r = bawahnya[0].isi;
      f.pod = F("Port of Discharge")(r[0].e, r[0].c.teks);
      if (r[1]) f.tempatSerah = F("Place of Delivery")(r[1].e, r[1].c.teks);
      if (r[2]) f.tujuanAkhir = F("Final Destination")(r[2].e, r[2].c.teks);
    }
  }
  if (!f.pol || !f.pod) {
    const urut = [].concat(...baris.map((r) => r.isi));
    const ambil = urut.length >= 4 ? [1, 2, 3, 0] : urut.length === 3 ? [0, 1, 2] : [0, 1];
    if (!f.pol && urut[ambil[0]]) f.pol = F("Port of Loading")(urut[ambil[0]].e, urut[ambil[0]].c.teks);
    if (!f.pod && urut[ambil[1]]) f.pod = F("Port of Discharge")(urut[ambil[1]].e, urut[ambil[1]].c.teks);
    if (!f.tempatSerah && ambil[2] != null && urut[ambil[2]]) f.tempatSerah = F("Place of Delivery")(urut[ambil[2]].e, urut[ambil[2]].c.teks);
  }
  const atAt = /\bAT\s+([A-Z][A-Z ,.'-]{2,40})$/m.exec(teksDok);
  if (!f.pol && atAt) {
    const e = dkTempat(atAt[1], "laut");
    if (e) f.pol = F("Port of Loading")(e, atAt[0]);
  }

  // 4. Muatan: kemasan, berat, volume (sel ber-satuan, atau satuan di kepala kolom & angkanya di bawah)
  //    Daerah muatan halaman 1: di bawah baris pelabuhan terakhir, di atas catatan "ON BOARD"
  const yAngkut = [kapal && kapal.c.y].concat(["pol", "pod", "tempatSerah", "tujuanAkhir"].map((k) => f[k] && (tempat.find((x) => x.e === f[k].v) || {}).c).filter(Boolean).map((c) => c.y)).filter((y) => y != null);
  const ySeparuh = yAngkut.length ? Math.min(...yAngkut) : bawahPihak;
  const kakiMuatan = hal.sel.filter((c) => c.y < ySeparuh - 2 && /^(SHIPPED|LADEN)\s+ON\s+BOARD|FREIGHT\s+(PREPAID|COLLECT)\s+AS\s+ARRANGED/i.test(c.teks)).sort((a, b) => b.y - a.y)[0];
  const yKaki = kakiMuatan && kakiMuatan.x0 < W * 0.5 ? kakiMuatan.y : -Infinity;
  const muatan = doc.sel.filter((c) => c.hal > 1 || (c.y < ySeparuh - 2 && c.y > yKaki + 2));
  const angkaDiBawah = (kepala, re) => {
    const k = muatan.find((c) => re.test(c.teks) && c.hal === 1);
    if (!k) return null;
    return muatan.filter((c) => c.hal === 1 && c.y < k.y && k.y - c.y < 40 && c.x1 >= k.x0 - 30 && c.x0 <= k.x1 + 10 && /^\d[\d,]*\.?\d*$/.test(c.teks)).sort((a, b) => b.y - a.y)[0] || null;
  };
  let bruto = null;
  let neto = null;
  muatan.forEach((c) => {
    const m = /^(?:G\.?\s*W\.?\s*[:.]?\s*)?(\d[\d,]*\.?\d*)\s*(KGS?|KGM|KILOS?)$/i.exec(c.teks);
    if (m && !bruto) bruto = { kg: dkAngka(m[1]), c };
  });
  if (!bruto) {
    const n = angkaDiBawah("KGS", /^(KGS?|KILOS?|KGM)$/i) || angkaDiBawah("KGS", /\bKGS\b\s*(CBM)?$/i);
    if (n) bruto = { kg: dkAngka(n.teks), c: n };
  }
  const labelNeto = muatan.find((c) => /^(NET\s*WEIGHT|N\.?\s*W\.?|NETT?)\b/i.test(c.teks));
  if (labelNeto) {
    const nilai = /(\d[\d,]*\.?\d*)/.exec(labelNeto.teks.replace(/^[^:]*:/, ""));
    const bawahNya = muatan.filter((c) => c.hal === labelNeto.hal && c.y < labelNeto.y && labelNeto.y - c.y < 25 && Math.abs(c.x0 - labelNeto.x0) < 30 && /^\d[\d,]*\.?\d*$/.test(c.teks)).sort((a, b) => b.y - a.y)[0];
    const atasNya = muatan.filter((c) => c.hal === labelNeto.hal && c.y > labelNeto.y && c.y - labelNeto.y < 25 && Math.abs(c.x0 - labelNeto.x0) < 30 && /^\d[\d,]*\.?\d*$/.test(c.teks)).sort((a, b) => a.y - b.y)[0];
    const pilih = nilai && /\d/.test(labelNeto.teks.replace(/^[^:]*/, "")) ? { teks: nilai[1] } : bawahNya || atasNya;
    if (pilih && !(bruto && pilih === bruto.c)) neto = { kg: dkAngka(pilih.teks) };
  }
  if (bruto) f.bruto = F("Gross Weight")(bruto.kg, bruto.c.teks);
  if (neto && neto.kg != null) f.neto = F("Net Weight")(neto.kg);
  let volume = null;
  muatan.forEach((c) => {
    const v = /^(\d[\d,]*\.?\d*)\s*(CBM|M3|CUM)$/i.exec(c.teks);
    if (v && !volume) volume = { cbm: dkAngka(v[1]), r: c.teks };
  });
  if (!volume) {
    const n = angkaDiBawah("CBM", /^(CBM|M3)$/i) || angkaDiBawah("CBM", /\bCBM\b$/i);
    if (n && (!bruto || n !== bruto.c)) volume = { cbm: dkAngka(n.teks), r: n.teks };
  }
  if (!volume) {
    const v = dkVolume(teksDok);
    if (v) volume = { cbm: v.cbm, r: v.mentah };
  }
  if (volume) f.volume = F("Measurement")(volume.cbm, volume.r);
  // Kemasan: "SAY ... (4) CASES ONLY", sel jumlah kemasan, atau "14 PACKAGES CONSIST OF" di rider
  const kandidatKemas = [];
  muatan.forEach((c) => {
    if (/^\d+\s*X\s*\d{2}/i.test(c.teks) || DK_RE_KONTAINER.test(c.teks)) return;
    const k = dkKemasan(c.teks);
    if (k) kandidatKemas.push({ k, c, say: /^SAY\b/i.test(c.teks), consist: /CONSIST/i.test(c.teks) });
  });
  const kemas = kandidatKemas.find((x) => !x.say && x.c.hal === 1) || kandidatKemas.find((x) => x.consist) || kandidatKemas[0];
  if (kemas) f.kemasan = F("No. of Packages", kemas.c.hal)(kemas.k, kemas.c.teks);
  const say = kandidatKemas.find((x) => x.say);
  if (say) f.kemasanSay = F("Total No. of Packages (in words)")(say.k, say.c.teks);

  // 5. Peti kemas & segel, layanan, ongkos angkut, tanggal
  const kontainer = [];
  [...teksDok.matchAll(/\b([A-Z]{3}[UJZ]\s?\d{6}\s?-?\d)\b(?:\s*\/\s*([A-Z0-9-]{4,15}))?/g)].forEach((m) => {
    const no = m[1].replace(/[\s-]/g, "");
    if (!kontainer.some((k) => k.no === no)) kontainer.push({ no, segel: m[2] || "" });
  });
  const ukuran = /\b(\d+)\s*X\s*(20|40|45)\s*['’]?\s*(DR|DV|GP|HC|HQ|RF|OT|FR|TK|DC|ST)?\b/i.exec(teksDok) || /\b(20|40|45)\s*['’]?\s*(GP|HC|HQ|DV|DC|RF|OT|FR|ST)\b/i.exec(teksDok);
  if (kontainer.length) {
    if (ukuran) kontainer.forEach((k) => (k.ukuran = ukuran.length === 4 ? ukuran[2] : ukuran[1]));
    f.kontainer = F("Container / Seal")(kontainer, kontainer.map((k) => `${k.no}${k.segel ? " / " + k.segel : ""}`).join(", "));
  }
  const layanan = /\b(CY|CFS|DOOR)\s*\/\s*(CY|CFS|DOOR)\b/i.exec(teksDok);
  if (layanan) f.layanan = F("Service")(`${layanan[1]}/${layanan[2]}`.toUpperCase(), layanan[0]);
  const ongkos = /FREIGHT\s+(PREPAID|COLLECT)/i.exec(teksDok);
  if (ongkos) f.ongkos = F("Freight")(ongkos[1].toUpperCase(), ongkos[0]);
  const ob = /ON\s+BOARD\s+DATE\s*[:.]?\s*([^\n]{6,30})/i.exec(teksDok) || /(?:LADEN|SHIPPED)\s+ON\s+BOARD\s*[:.]?\s*\n?\s*([^\n]{6,30})/i.exec(teksDok) || /\bDD\s*[:.]\s*([^\n]{6,20})/i.exec(teksDok);
  const obTgl = ob ? dkTanggal(ob[1]) : null;
  if (obTgl) f.tanggalOnBoard = F("On Board Date")(obTgl.iso, ob[0]);
  const terbit = hal.sel.filter((c) => c.y < H * 0.22).map((c) => ({ c, d: dkTanggal(c.teks) })).filter((x) => x.d).sort((a, b) => a.c.y - b.c.y)[0];
  if (terbit) {
    f.tanggalTerbit = F("Place and Date of Issue")(terbit.d.iso, terbit.c.teks);
    const tanpaTgl = terbit.c.teks.replace(new RegExp(terbit.d.mentah.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"), "i"), "");
    const tempatTeks = tanpaTgl.replace(/\b(ZERO|ONE|TWO|THREE)\b|\(\d\)/gi, "").replace(/[\s,]+$/, "").trim() || (hal.sel.find((c) => c.y > terbit.c.y && c.y - terbit.c.y < 16 && Math.abs(c.x1 - terbit.c.x1) < 20) || {}).teks || "";
    if (tempatTeks) f.tempatTerbit = F("Place of Issue")(dkTeks(tempatTeks));
  }
  const asli = /\b(ZERO|ONE|TWO|THREE)\s*\(\s*(\d)\s*\)/i.exec(teksDok);
  if (asli) f.salinan = F("No. of Original B/L")(Number(asli[2]), asli[0]);
  if (/SAID\s+TO\s+CONTAIN/i.test(teksDok)) f.stc = F("Said to Contain")("SAID TO CONTAIN");
  if (/SHIPPER'?S\s+LOAD\s+(?:AND|&)\s+COUNT/i.test(teksDok)) f.slac = F("Shipper's Load and Count")("SHIPPER'S LOAD AND COUNT");

  // 6. Merek, uraian, HS & invoice: kolom muatan halaman 1 + ATTACHED RIDER
  const { marks, uraian } = dkBlMuatan(doc, ySeparuh, nomor, yKaki);
  if (marks.length) f.marks = F("Marks & Numbers", marks[0].hal)(marks.map((x) => x.teks), marks.map((x) => x.teks).join("\n"));
  if (uraian.length) f.uraian = F("Description of Goods", uraian[0].hal)(uraian.map((x) => x.teks), uraian.map((x) => x.teks).join("\n"));
  dkLengkapiBarang(f, teksDok, F, doc.halaman);
  const inco = /\b(?:INCOTERMS?|TERMS?\s+OF\s+DELIVERY|PRICE\s+TERMS?)\s*[:.]?\s*(EXW|FCA|CPT|CIP|DAP|DPU|DDP|FAS|FOB|CFR|CIF)\b/i.exec(teksDok);
  if (inco) f.incoterm = F("Terms")(inco[1].toUpperCase(), inco[0]);
  return { jenis: "BL", nama: doc.nama, halaman: doc.halaman.length, f };
}

/* "KMTC HOCHIMINH/2611S", "HUI ZHOU JIN HAI 2607N", "WAN HAI 316 V.N118" */
function dkKapal(teks) {
  const s = dkTeks(teks).toUpperCase().replace(/^BY\s+/, "");
  if (!s || s.length > 48 || /SAME AS|CONSIGNEE|FREIGHT|SAID|CONTAIN|ORDER|WEIGHT|ATTN|TEL|FAX/.test(s)) return null;
  const m = /^([A-Z][A-Z0-9 .'-]{2,38}?)\s*(?:\/\s*|\bV(?:OY)?\.?\s*|\s)([0-9]{2,4}[A-Z]{1,2}|[A-Z]{1,3}[0-9]{2,4}[A-Z]?|[0-9]{3,4}|[A-Z0-9]{2,3}\d{2,3}[A-Z0-9]{1,3})$/.exec(s);
  if (!m || !/[A-Z]{3,}/.test(m[1]) || /\d{5,}/.test(s)) return null;
  return { nama: dkTeks(m[1]).replace(/[\s/.-]+$/, ""), voyage: m[2], teks: s };
}

/* Kolom muatan B/L: merek (kiri) & uraian (tengah) di halaman 1 di bawah
   baris kapal, dan halaman ATTACHED RIDER -- satu kolom (uraian) atau
   dua kolom (merek | uraian). */
function dkBlMuatan(doc, yBatas, nomor, yKaki) {
  const marks = [];
  const uraian = [];
  const lewati = /^(==|\*\s*SEE|SEE THE ATTACHED|ATTACHED RIDER|HOUSE\s+B\/?L|B\s*\/\s*L\s+NO|PAGE\s*:|-{6,}|DESCRIPTION OF GOODS|SAID TO CONTAIN|SHIPPER'?S LOAD|FREIGHT|"?\s*FREIGHT|DRAFT|ON BOARD|LADEN|SHIPPED|SAY\s*:|CY\s*\/|CFS\s*\/|KGS?$|CBM$|NET WEIGHT|DESTINATION$)/i;
  const masuk = (c) => c.teks && /[A-Z0-9]/i.test(c.teks) && !/^\d+\s*\/\s*\d+$/.test(c.teks) && !lewati.test(c.teks) && c.teks !== nomor && !DK_RE_KONTAK.test(c.teks) && !/^\*+\s*E-?MAIL|^\*+\s*TEL/i.test(c.teks);
  doc.halaman.forEach((h) => {
    const W = h.w;
    if (h.no === 1) {
      const area = h.sel.filter((c) => c.y < yBatas - 2 && c.y > Math.max(h.h * 0.25, (yKaki == null ? -Infinity : yKaki) + 2));
      const kemasSel = area.find((c) => dkKemasan(c.teks) && !/^SAY\b/i.test(c.teks));
      const xKemas = kemasSel ? kemasSel.x0 : W * 0.2;
      area.forEach((c) => {
        if (!masuk(c) || dkBerat(c.teks) || /^\d[\d,]*\.?\d*$/.test(c.teks) || DK_RE_KONTAINER.test(c.teks) || /^\d+\s*X\s*\d{2}/i.test(c.teks) || dkKemasan(c.teks)) return;
        if (c.x0 < xKemas - 5) marks.push(c);
        else if (c.x0 < W * 0.72) uraian.push(c);
      });
      return;
    }
    // Halaman rider
    const isi = h.sel.filter((c) => masuk(c) && c.y < h.h * 0.92);
    if (!isi.length) return;
    const xs = isi.map((c) => c.x0).sort((a, b) => a - b);
    let pisah = null;
    for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > W * 0.18) pisah = (xs[i] + xs[i - 1]) / 2;
    const adaJudulUraian = h.sel.some((c) => /DESCRIPTION OF GOODS/i.test(c.teks));
    isi.forEach((c) => {
      if (/^(\*|E-?mail|Tel\b|Fax\b)/i.test(c.teks)) return;
      if (pisah != null && !adaJudulUraian && c.x0 < pisah) marks.push(c);
      else uraian.push(c);
    });
  });
  const urut = (a) => a.sort((x, y) => x.hal - y.hal || y.y - x.y || x.x0 - y.x0);
  return { marks: urut(marks), uraian: urut(uraian) };
}

/* ---------------- MANIFES BC 1.1 ---------------- */
const DK_MANIFES_LABEL = ["Kantor Pabean", "Kelompok", "No. Pengajuan", "No. BC 1.1", "Tgl.", "Nama Sarana Pengangkut", "No. Voy/Flight", "Tanggal Tiba/Berangkat", "Tgl. Master B/L", "No. Master B/L", "Jml. POS", "Jml. Barang"];
function dkManifest(doc) {
  const hal = doc.halaman[0];
  const teksDok = doc.teks;
  const f = {};
  const F = (kotak) => dkF("Manifest", 1, kotak);
  const arah = /\b(INWARD|OUTWARD)\s+MANIFE/i.exec(teksDok);
  f.arah = F("Jenis")(arah ? arah[1].toUpperCase() : "", arah ? arah[0] : "");

  // Kepala: "Label : nilai" -- beberapa pasang dalam satu baris
  const kepala = {};
  const lepas = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  const reLabel = new RegExp(`(${DK_MANIFES_LABEL.slice().sort((a, b) => b.length - a.length).map(lepas).join("|")})\\s*:`, "g");
  const iKepala = hal.lines.findIndex((l) => /^No\.\s*Pos\b/.test(l.text.trim()));
  hal.lines.slice(0, iKepala < 0 ? 12 : iKepala).forEach((l) => {
    const s = l.text;
    const hit = [...s.matchAll(reLabel)];
    hit.forEach((m, i) => {
      const akhir = i + 1 < hit.length ? hit[i + 1].index : s.length;
      const v = dkTeks(s.slice(m.index + m[0].length, akhir)).replace(/^:\s*/, "");
      if (!(m[1] in kepala)) kepala[m[1]] = v;
    });
  });
  const isiKepala = (k) => (kepala[k] && kepala[k] !== "-" ? kepala[k] : "");
  if (isiKepala("Kantor Pabean")) f.kantor = F("Kantor Pabean")(isiKepala("Kantor Pabean"));
  if (isiKepala("Kelompok")) f.kelompok = F("Kelompok")(isiKepala("Kelompok"));
  if (isiKepala("No. Pengajuan")) f.aju = F("No. Pengajuan")(isiKepala("No. Pengajuan").replace(/\s.*$/, ""));
  if (isiKepala("No. BC 1.1")) f.bc11 = F("No. BC 1.1")(isiKepala("No. BC 1.1"));
  // "No. BC 1.1 : 012345 Tgl. : 10-12-2026" -- tanggal BC 1.1 di label "Tgl." sebarisnya
  const tglBc11 = dkTanggal(isiKepala("Tgl."));
  if (tglBc11) f.tglBc11 = F("Tgl. BC 1.1")(tglBc11.iso, isiKepala("Tgl."));
  if (isiKepala("Nama Sarana Pengangkut")) f.sarana = F("Nama Sarana Pengangkut")(isiKepala("Nama Sarana Pengangkut"));
  if (isiKepala("No. Voy/Flight")) f.voyage = F("No. Voy/Flight")(isiKepala("No. Voy/Flight"));
  const tiba = dkTanggal(isiKepala("Tanggal Tiba/Berangkat"));
  if (tiba) f.tanggalTiba = F("Tanggal Tiba/Berangkat")(tiba.iso, isiKepala("Tanggal Tiba/Berangkat"));
  const jam = /\b(\d{1,2}):(\d{2})(?::\d{2})?\b/.exec(isiKepala("Tanggal Tiba/Berangkat"));
  if (jam) f.jamTiba = F("Tanggal Tiba/Berangkat")(`${jam[1].padStart(2, "0")}:${jam[2]}`, isiKepala("Tanggal Tiba/Berangkat"));
  const tglMasterKepala = dkTanggal(isiKepala("Tgl. Master B/L"));
  if (isiKepala("No. Master B/L")) f.masterKepala = F("No. Master B/L")(isiKepala("No. Master B/L"));
  if (tglMasterKepala) f.tglMasterKepala = F("Tgl. Master B/L")(tglMasterKepala.iso, isiKepala("Tgl. Master B/L"));
  const agen = hal.sel.find((c) => / \/ \d{15,16}\b/.test(c.teks) && c.y > (hal.lines[iKepala] || { y: 0 }).y);
  if (agen) {
    f.pengangkut = F("Pengangkut / PPJK")(dkTeks(agen.teks.split("/")[0]), agen.teks);
    // "WIDE LOGISTICS / 0025045345043000" lalu alamatnya di baris bawah, sejajar
    const npwp = /\/\s*(\d{15,16})\b/.exec(agen.teks);
    if (npwp) f.npwpPengangkut = F("Pengangkut / PPJK")(npwp[1], agen.teks);
    const alamat = hal.sel
      .filter((c) => c.y < agen.y - 1 && agen.y - c.y < 30 && Math.abs(c.x0 - agen.x0) < 6)
      .sort((a, b) => b.y - a.y)
      .map((c) => dkTeks(c.teks).replace(/\s*\/\s*$/, ""));
    if (alamat.length) f.alamatPengangkut = F("Pengangkut / PPJK")(alamat.join(", "), alamat.join("\n"));
  }

  // Tabel: kolom dari kepalanya
  const KOLOM = [
    ["pos", /^No\.\s*Pos/i],
    ["bl", /^Nomor\s*&\s*Tgl/i],
    ["pihak", /^Nama,\s*NPWP,\s*&\s*Alamat\s*Shipper/i],
    ["kemas", /^Merek,\s*Jumlah/i],
    ["uraian", /^Bruto\/Volume/i],
    ["ket", /^Keterangan,\s*Pel/i],
  ];
  const posKolom = KOLOM.map(([k, re]) => {
    const c = hal.sel.find((x) => re.test(x.teks));
    return c ? { k, x: c.x0, y: c.y } : null;
  }).filter(Boolean).sort((a, b) => a.x - b.x);
  const yKepalaTabel = posKolom.length ? Math.min(...posKolom.map((x) => x.y)) - 12 : null;
  const kaki = hal.sel.find((c) => /^Keterangan:\s*\(B\)/i.test(c.teks));
  const data = hal.sel.filter((c) => yKepalaTabel != null && c.y < yKepalaTabel && (!kaki || c.y > kaki.y + 2));
  const kolomDari = (c) => {
    let pilih = null;
    posKolom.forEach((p) => {
      if (c.x0 >= p.x - 6) pilih = p.k;
    });
    return pilih;
  };
  const kol = {};
  data.forEach((c) => {
    const k = kolomDari(c);
    if (!k) return;
    (kol[k] = kol[k] || []).push(c);
  });
  Object.values(kol).forEach((a) => a.sort((x, y) => y.y - x.y || x.x0 - y.x0));
  const teksKol = (k) => (kol[k] || []).map((c) => c.teks);
  const noPos = teksKol("pos").find((x) => /^\d{6,14}$/.test(x));
  if (noPos) f.noPos = F("No. Pos")(noPos);

  // Kolom BL: Master / House / Dokumen / Mother Vessel
  const blTeks = teksKol("bl").join("\n");
  const ambilNoTgl = (label) => {
    const m = new RegExp(`${label}\\s*:\\s*\\n?\\s*([A-Z0-9][A-Z0-9-]{3,})?\\s*\\n?\\s*(\\d{2}-\\d{2}-\\d{4})?`, "i").exec(blTeks);
    return m ? { no: m[1] || "", iso: m[2] ? dkTanggal(m[2]).iso : "" } : null;
  };
  const master = ambilNoTgl("Master");
  const house = ambilNoTgl("House");
  if (master && master.no) f.master = F("Master")(master.no);
  if (master && master.iso) f.tglMaster = F("Tgl. Master")(master.iso);
  if (house && house.no) f.house = F("House")(house.no);
  if (house && house.iso) f.tglHouse = F("Tgl. House")(house.iso);
  const dok = /Dokumen\s*(\d{3})?\s*:\s*([\s\S]*?)(?=Mother Vessel|$)/i.exec(blTeks);
  if (dok) {
    const isiDok = dok[2].split("\n").map(dkTeks).filter((x) => x && x !== "-" && x !== "- -");
    const no = isiDok.find((x) => /^\d{4,}$/.test(x) || /^[A-Z0-9]{5,}$/.test(x));
    const tgl = isiDok.map(dkTanggal).find(Boolean);
    if (no || tgl) f.dokumen = F(dok[1] ? `Dokumen ${dok[1]}` : "Dokumen")({ kode: dok[1] || "", no: no || "", iso: tgl ? tgl.iso : "", kantor: isiDok.find((x) => /^\d{6}$/.test(x) && x !== no) || "" }, isiDok.join(" "));
  }
  const mv = /Mother Vessel\s*:\s*([\s\S]*)$/i.exec(blTeks);
  if (mv) {
    const isiMv = mv[1].split("\n").map(dkTeks).filter((x) => x && x !== "-");
    if (isiMv.length) f.motherVessel = F("Mother Vessel")({ nama: isiMv[0], voyage: isiMv[1] || "" }, isiMv.join(" "));
  }

  // Kolom pihak: Shipper / Consignee / Notify Party
  const pihakTeks = teksKol("pihak").join("\n");
  const bagian = {};
  const reP = /(Shipper|Consignee|Notify Party)\s*:/gi;
  const hitP = [...pihakTeks.matchAll(reP)];
  hitP.forEach((m, i) => {
    const akhir = i + 1 < hitP.length ? hitP[i + 1].index : pihakTeks.length;
    bagian[m[1].toLowerCase().replace(/\s+party/, "")] = pihakTeks.slice(m.index + m[0].length, akhir);
  });
  const pihakManifes = (s) => {
    if (s == null) return null;
    const baris = s.split("\n").map(dkTeks).filter(Boolean);
    const entri = [];
    baris.forEach((b) => {
      if (/^-\s*/.test(b)) entri.push(b.replace(/^-\s*/, ""));
      else if (entri.length) entri[entri.length - 1] += (/^\(/.test(b) ? "" : " ") + b;
      else entri.push(b);
    });
    const namaMentah = entri[0] || "";
    const id = /\(([^)]*)\)\s*$/.exec(namaMentah);
    const nama = dkTeks(namaMentah.replace(/\(([^)]*)\)\s*$/, ""));
    const alamatKontak = entri.slice(1).join(" ").replace(/^-+$/, "").trim();
    const kontakIdx = alamatKontak.search(/\b(ATTN|E-?\s?MAIL|TEL|FAX|TAX ID)\b/i);
    return {
      nama: nama === "-" ? "" : nama,
      npwp: id && /\d{8,}/.test(id[1]) ? id[1].replace(/\D/g, "") : "",
      idTeks: id ? id[1] : "",
      alamat: kontakIdx >= 0 ? alamatKontak.slice(0, kontakIdx).trim() : alamatKontak,
      kontak: kontakIdx >= 0 ? alamatKontak.slice(kontakIdx).trim() : "",
      sama: /SAME\s+AS\s+(?:THE\s+)?CONSIGNEE/i.test(nama),
      baris,
    };
  };
  ["shipper", "consignee", "notify"].forEach((k) => {
    const p = pihakManifes(bagian[k]);
    if (p && (p.nama || p.alamat)) f[k] = F(k === "notify" ? "Notify Party" : k[0].toUpperCase() + k.slice(1))(p, (bagian[k] || "").trim());
  });

  // Kolom kemasan: merek, "3 / 3 CT", peti kemas & segel
  const kemasBaris = teksKol("kemas");
  const iKemas = kemasBaris.findIndex((x) => /^\d[\d,.]*\s*(?:\/\s*\d[\d,.]*)?\s*[A-Z]{2}$/.test(x.replace(/\*\*.*$/, "").trim()) || /^\d[\d,.]*\s*(?:\/\s*\d[\d,.]*)?\s*[A-Z]{2}\s*\*\*/.test(x));
  if (iKemas >= 0) {
    const m = /^(\d[\d,.]*)\s*(?:\/\s*(\d[\d,.]*))?\s*([A-Z]{2})/.exec(kemasBaris[iKemas]);
    const jenis = dkJenisKemasan(m[3]) || { kode: m[3], nama: m[3] };
    f.kemasan = F("Jumlah & Jenis Kemasan")({ jumlah: dkAngka(m[1]), total: m[2] ? dkAngka(m[2]) : null, kode: jenis.kode, nama: jenis.nama }, m[0]);
    const merek = kemasBaris.slice(0, iKemas).filter((x) => x && x !== "-" && !/^N\s*\/\s*M$/i.test(x));
    f.marks = F("Merek Kemasan")(merek, kemasBaris.slice(0, iKemas).join("\n") || "-");
  }
  const kemasTeks = kemasBaris.join("\n");
  const kontainer = [];
  [...kemasTeks.matchAll(/\b([A-Z]{4}\d{7})\b\s*;?\s*(\d{2})?["”']?\s*\/?\s*(FCL|LCL)?/g)].forEach((m) => kontainer.push({ no: m[1], ukuran: m[2] || "", muatan: m[3] || "" }));
  const segel = [...kemasTeks.matchAll(/Seal\s*number\s*:\s*([A-Z0-9-]+)/gi)].map((m) => m[1]);
  kontainer.forEach((k, i) => (k.segel = segel[i] || ""));
  const jmlKont = /\*\*\s*(\d+)\s*Kontainer\s*\*\*/i.exec(kemasTeks);
  f.kontainer = F("Peti Kemas")(kontainer.length ? kontainer : [], kemasTeks);
  if (jmlKont) f.jumlahKontainer = F("Jumlah Peti Kemas")(Number(jmlKont[1]));

  // Kolom uraian: bruto, volume, pos tarif, barang
  const urBaris = teksKol("uraian");
  const urTeks = urBaris.join("\n");
  const br = /Bruto\s*Total\s*:\s*([\d.,]+)\s*(Kgm|Kg|KGS?)?/i.exec(urTeks);
  if (br) f.bruto = F("Bruto Total")(dkAngka(br[1]), br[0]);
  const vol = /Volume\s*Total\s*:\s*([\d.,]+)\s*(M3)?/i.exec(urTeks);
  if (vol) f.volume = F("Volume Total")(dkAngka(vol[1]), vol[0]);
  const pos = [];
  const posLabel = /Pos\s*Tarif\s*:\s*(\d{4}(?:\.\d{2})*)/i.exec(urTeks);
  if (posLabel) pos.push(posLabel[1].replace(/\D/g, "").slice(0, 4));
  const barang = [];
  urBaris.forEach((x) => {
    if (/^(Bruto|Volume)\s*Total|^Pos\s*Tarif\s*:?\s*\d*$/i.test(x)) return;
    const m = /^(\d{4})-(.+)$/.exec(x);
    if (m) {
      if (!pos.includes(m[1])) pos.push(m[1]);
      // satu baris bisa memuat beberapa barang berawalan pos tarif ("8477-A ... 8481-B ...")
      m[0].split(/(?=\b\d{4}-)/).forEach((b) => {
        const mm = /^(\d{4})-(.+)$/.exec(b.trim());
        if (mm) {
          if (!pos.includes(mm[1])) pos.push(mm[1]);
          barang.push(dkTeks(mm[2]));
        }
      });
    } else if (x.replace(/^Pos\s*Tarif\s*:?\s*\d*/i, "").trim()) barang.push(dkTeks(x.replace(/^Pos\s*Tarif\s*:?\s*\d*/i, "")));
  });
  if (pos.length) f.posTarif = F("Pos Tarif")(pos, pos.join(", "));
  if (barang.length) f.uraian = F("Uraian Barang")(barang, barang.join("\n"));
  const lengkap = {};
  dkLengkapiBarang(lengkap, urTeks, F);
  if (lengkap.hs) f.hs = lengkap.hs;
  if (lengkap.invoice) f.invoice = lengkap.invoice;

  // Kolom keterangan: pelabuhan asal / transit / bongkar / akhir
  const ketTeks = teksKol("ket").join(" ");
  const kode = [...ketTeks.matchAll(/\b([A-Z]{2}[A-Z0-9]{3})\s*\//g)].map((m) => m[1]);
  const potong = ketTeks.split(/\b(?=[A-Z]{2}[A-Z0-9]{3}\s*\/)/).map(dkTeks).filter(Boolean);
  const nama = ["asal", "transit", "bongkar", "akhir"];
  nama.forEach((k, i) => {
    if (!kode[i]) return;
    const e = dkTempat(kode[i]) || { teks: kode[i], kode: kode[i], nama: kode[i], negara: kode[i].slice(0, 2), metro: kode[i] };
    f["pel" + k[0].toUpperCase() + k.slice(1)] = F(`Pel. ${k[0].toUpperCase() + k.slice(1)}`)(Object.assign({}, e, { kode: kode[i] }), potong[i] || kode[i]);
  });
  return { jenis: "MANIFEST", nama: doc.nama, halaman: doc.halaman.length, f };
}

/* ---------------- COO ---------------- */
function dkCoo(doc) {
  const teksDok = doc.teks;
  const f = {};
  const F = (kotak, n) => dkF("COO", n || 1, kotak);
  const hal = doc.halaman[0];
  const W = hal.w;
  const cari = (h, re) => h.sel.find((c) => re.test(c.teks));
  const form = /\bFORM\s+([A-Z]{1,4}(?:-[A-Z]{1,4})?)\b/.exec(teksDok);
  if (form) f.form = F("Form")(`FORM ${form[1]}`);
  const perjanjian = /^(.*AGREEMENT.*)$/m.exec(teksDok.split("\n").slice(0, 25).join("\n"));
  if (perjanjian) f.perjanjian = F("Agreement")(dkTeks(perjanjian[1]).replace(/\bCERTIFICATE OF ORIGIN\b.*$/, "").trim());
  const ref = /Reference\s*No\.?\s*[:.]?\s*([A-Z0-9][A-Z0-9/.\-]*|-)/i.exec(teksDok);
  if (ref && ref[1] !== "-") f.referensi = F("Reference No.")(ref[1]);
  const issued = /Issued\s+in\s+([A-Z][A-Z ]+?)\s*(?:\n|\(|$)/.exec(teksDok);
  if (issued) f.diterbitkan = F("Issued in")(dkTeks(issued[1]));

  // Kotak 1-3: kolom kiri di antara labelnya (kotak 4 & judul di kanan). Label
  // dicari per ITEM pdf.js: nomor kotak & teksnya item terpisah, dan sel
  // bisa tersambung dengan isian kotak sebelahnya.
  const item = (h, re) => {
    const it = h.items.find((x) => re.test(x.str.trim()));
    return it ? { x: it.transform[4], y: it.transform[5], x1: it.transform[4] + (it.width || 0) } : null;
  };
  const l1 = item(hal, /^(?:1\.\s*)?Goods\s+consigned\s+from/i);
  const l2 = item(hal, /^(?:2\.\s*)?Goods\s+consigned\s+to/i);
  const l3 = item(hal, /^(?:3\.\s*)?Means\s+of\s+transport/i);
  const l4 = item(hal, /^(?:4\.\s*)?For\s+Official\s+Use/i);
  const l5 = item(hal, /^Item$/i) || item(hal, /^(?:5\.\s*)?Item\b/i);
  const no4 = l4 ? hal.items.find((x) => /^4\.$/.test(x.str.trim()) && Math.abs(x.transform[5] - l4.y) < 3) : null;
  const xKanan = no4 ? no4.transform[4] - 4 : l4 ? l4.x - 18 : W * 0.56;
  const kotak = (atas, bawah) =>
    atas
      ? hal.sel
          .filter((c) => c.y < atas.y - 1 && c.y > (bawah ? bawah.y + 1 : 0) && c.x0 < xKanan && c.x0 >= atas.x - 3)
          .map((c) => Object.assign({}, c, { teks: dkTeks(c.teks.replace(/\s+\d+\.\s*(For Official Use|Goods consigned|Means of transport)[\s\S]*$/i, "")) }))
          .filter((c) => c.teks && !/^(\d+\.\s|See Overleaf|\(Country\)|Goods consigned|Means of transport)/i.test(c.teks))
          .sort((a, b) => b.y - a.y)
      : [];
  const k1 = kotak(l1, l2);
  const k2 = kotak(l2, l3);
  if (k1.length) f.eksportir = F("1. Goods consigned from")(dkPihak(k1.map((c) => c.teks)), k1.map((c) => c.teks).join("\n"));
  if (k2.length) f.consignee = F("2. Goods consigned to")(dkPihak(k2.map((c) => c.teks)), k2.map((c) => c.teks).join("\n"));
  // Label & isian kotak 3 sel terpisah di baris yang sama: digabung per baris
  const perBaris = new Map();
  kotak(l3, l5).forEach((c) => {
    const k = `${c.hal}:${c.baris}`;
    if (!perBaris.has(k)) perBaris.set(k, []);
    perBaris.get(k).push(c);
  });
  const k3 = [...perBaris.values()].map((a) => a.sort((x, y) => x.x0 - y.x0).map((c) => c.teks).join(" ")).join("\n");
  const berangkat = /Departure\s*Date\s*:?\s*([^\n]+)/i.exec(k3);
  if (berangkat) {
    const d = dkTanggal(berangkat[1]);
    if (d) f.berangkat = F("3. Departure Date")(d.iso, berangkat[1]);
  }
  const kapal = /Vessel'?s?\s*name\s*\/?\s*Aircraft\s*(?:etc\.?)?\s*:?\s*([^\n]+)/i.exec(k3);
  if (kapal && dkTeks(kapal[1])) f.kapal = F("3. Vessel's name/Aircraft")(dkKapal(kapal[1]) || { nama: dkTeks(kapal[1]), voyage: "", teks: dkTeks(kapal[1]) }, kapal[1]);
  const pelabuhan = /Port\s*of\s*Discharge\s*:?\s*([^\n]+)/i.exec(k3);
  if (pelabuhan && dkTeks(pelabuhan[1])) f.pod = F("3. Port of Discharge")(dkTempat(pelabuhan[1], "laut") || { teks: dkTeks(pelabuhan[1]), kode: "", nama: dkTeks(pelabuhan[1]) }, pelabuhan[1]);
  const muat = /Port\s*of\s*(?:Loading|Shipment)\s*:?\s*([^\n]+)/i.exec(k3);
  if (muat && dkTeks(muat[1])) f.pol = F("3. Port of Loading")(dkTempat(muat[1], "laut") || { teks: dkTeks(muat[1]) }, muat[1]);
  // Kotak 5-10: tabel barang, tiap halaman
  const barang = [];
  let totalKemas = null;
  let pihakKetiga = [];
  doc.halaman.forEach((h) => {
    const judulItem = item(h, /^Item$/i) || item(h, /^(?:5\.\s*)?Item\b/i);
    if (!judulItem) return;
    const nomorKolom = h.items
      .filter((x) => /^(5|6|7|8|9|10)\.$/.test(x.str.trim()) && Math.abs(x.transform[5] - judulItem.y) < 4)
      .sort((a, b) => a.transform[4] - b.transform[4]);
    const NAMA = { 5: "no", 6: "merek", 7: "uraian", 8: "kriteria", 9: "berat", 10: "invoice" };
    const kepala = nomorKolom.map((x) => ({ k: NAMA[parseInt(x.str, 10)], x: x.transform[4] + 2, y: x.transform[5] }));
    if (kepala.length < 4) return;
    const yAtas = Math.min(...kepala.map((x) => x.y)) - 22;
    const batasBawah = item(h, /^(?:11\.\s*)?Declaration\s+by\s+the\s+exporter/i) || cari(h, /^11\.\s*Declaration/i);
    const isi = h.sel.filter((c) => c.y < yAtas && (!batasBawah || c.y > batasBawah.y + 2));
    const kolomDari = (c) => {
      let pilih = null;
      kepala.forEach((p) => {
        if (c.x0 >= p.x - 8) pilih = p.k;
      });
      return pilih;
    };
    const awal = isi.filter((c) => kolomDari(c) === "no" && /^\d{1,3}$/.test(c.teks)).sort((a, b) => b.y - a.y);
    awal.forEach((a, i) => {
      const yBawah = i + 1 < awal.length ? awal[i + 1].y + 2 : -Infinity;
      const milik = isi.filter((c) => c.y <= a.y + 2 && c.y > yBawah && c !== a).sort((x, y) => y.y - x.y || x.x0 - y.x0);
      const per = {};
      milik.forEach((c) => {
        const k = kolomDari(c);
        if (k) (per[k] = per[k] || []).push(c.teks);
      });
      let ur = per.uraian || [];
      const konsist = ur.findIndex((x) => /PACKAGES?\s+CONSIST\s+OF|PACKAGES?\s+OF\b/i.test(x));
      if (konsist >= 0) {
        totalKemas = dkKemasan(ur[konsist]);
        ur = ur.filter((_, j) => j !== konsist);
      }
      const iPihak = ur.findIndex((x) => /THIRD[\s-]*PARTY\s+OPERATOR/i.test(x));
      if (iPihak >= 0) {
        pihakKetiga = ur.slice(iPihak);
        ur = ur.slice(0, iPihak);
      }
      const hsBaris = ur.find((x) => /^HS\s*(?:CODE)?\s*[:.]/i.test(x));
      const urBersih = ur.filter((x) => x !== hsBaris);
      const invTeks = (per.invoice || []).join(" ");
      const invTgl = dkTanggal(invTeks);
      const berat = dkBerat((per.berat || []).join(" "));
      const fob = /FOB\s*[:.]?\s*(?:USD|US\$)?\s*([\d.,]+)/i.exec((per.berat || []).join(" "));
      barang.push({
        no: Number(a.teks),
        hal: h.no,
        merek: (per.merek || []).join(" "),
        uraian: dkTeks(urBersih.join(" ")),
        hs: hsBaris ? hsBaris.replace(/^HS\s*(?:CODE)?\s*[:.]\s*/i, "").trim() : "",
        kemasan: dkKemasan(urBersih.join(" ")),
        kriteria: dkTeks((per.kriteria || []).join(" ")).replace(/["“”]/g, ""),
        bruto: berat ? berat.kg : null,
        fob: fob ? dkAngka(fob[1]) : null,
        invoice: dkTeks(invTgl ? invTeks.replace(invTgl.mentah, "") : invTeks).replace(/[,\s]+$/, ""),
        tglInvoice: invTgl ? invTgl.iso : "",
      });
    });
    // Operator pihak ketiga yang tercetak sesudah barang terakhir (halaman terakhir)
    if (!pihakKetiga.length) {
      const kolUraian = kepala.find((x) => x.k === "uraian");
      const sisa = kolUraian ? isi.filter((c) => Math.abs(c.x0 - kolUraian.x) < 40 && /THIRD[\s-]*PARTY/i.test(c.teks)) : [];
      if (sisa.length) {
        const y0 = sisa[0].y;
        pihakKetiga = isi.filter((c) => c.y <= y0 && Math.abs(c.x0 - sisa[0].x0) < 6).sort((a, b) => b.y - a.y).map((c) => c.teks);
      }
    }
  });
  if (barang.length) f.barang = F("5-10. Items")(barang, `${barang.length}`);
  if (totalKemas) f.kemasan = F("7. Number and type of packages")(totalKemas, totalKemas.mentah);
  if (pihakKetiga.length) {
    const baris = pihakKetiga.slice();
    baris[0] = baris[0].replace(/^.*THIRD[\s-]*PARTY\s+OPERATOR\s*[:.]?\s*/i, "");
    f.pihakKetiga = F("Third-Party Operator")(dkPihak(baris.filter(Boolean)), pihakKetiga.join("\n"));
  }
  // Kotak 13: pilihan yang dicentang ("v Third Country Invoicing")
  const centang = [];
  doc.halaman.slice(0, 1).forEach((h) => {
    h.items.forEach((it) => {
      if (!/^[vVxX✓✔√]$/.test(it.str.trim())) return;
      const x1 = it.transform[4] + (it.width || 0);
      const kanan = h.items
        .filter((x) => x !== it && Math.abs(x.transform[5] - it.transform[5]) < 3 && x.transform[4] >= x1 - 1 && x.transform[4] - x1 < 20 && /[A-Za-z]{3,}/.test(x.str))
        .sort((a, b) => a.transform[4] - b.transform[4])[0];
      if (kanan) centang.push(kanan.str.trim());
    });
  });
  const pilihan13 = /^(Third Country Invoicing|Exhibition|Accumulation|De Minimis|Back-to-Back CO|Issued Retroactively|Partial Cumulation)/i;
  const tercentang = centang.map((x) => (pilihan13.exec(x) || [])[1]).filter(Boolean);
  f.kotak13 = F("13.")(tercentang, tercentang.join(", ") || "-");
  // Negara tujuan (exported to ... Importing Country)
  const ekspor = /exported\s+to\s*\n+\s*([A-Z][A-Z ,.'-]+?)\s*\n\s*\(Importing Country\)/i.exec(teksDok) || /exported\s+to\s*\n+\s*([A-Z][A-Z ,.'-]+?)\s*\n/i.exec(teksDok);
  if (ekspor) f.negaraTujuan = F("11. Importing Country")(dkTeks(ekspor[1]));
  const produksi = /goods\s+were\s+produced\s+in[\s\S]{0,80}?\n\s*([A-Z][A-Z ]+?)(?:\s+ISSUING|\s*\n)/i.exec(teksDok);
  if (produksi) f.negaraAsal = F("11. Country of Origin")(dkTeks(produksi[1]));
  return { jenis: "COO", nama: doc.nama, halaman: doc.halaman.length, f };
}

/* ---------------- e-COO (INSW) ----------------
   "Electronic Certificate Of Origin (e-COO)" yang dicetak INSW dari data
   lembaga penerbit (mis. AKFTA dari Korea): bentuknya bukan Form D/AK
   berkotak, melainkan pasangan "Label : nilai" lalu satu tabel barang
   (Item No., Marks, Description, Quantity Code, Quantity, HS Number,
   Origin Criterion, Gross weight, ...). Isiannya dipetakan ke nama isian
   COO yang sama (dkCoo) supaya aturan cek COO tetap berlaku.
   Uraian barang di PDF dipotong per lebar kolom, bahkan di tengah kata
   ("TIRE MOLDP" / "W95_ 205/55R16T"): disambung dengan spasi, dan
   pencocokan barangnya memang tidak peka spasi (cdCariBarang). */
const DK_ECOO_FTA = { AKFTA: "AK", ATIGA: "D", ACFTA: "E", AIFTA: "AI", AANZFTA: "AANZ", IJEPA: "IJEPA", "IA-CEPA": "IA-CEPA", IKCEPA: "IK-CEPA", "IK-CEPA": "IK-CEPA", RCEP: "RCEP", AJCEP: "AJ", "IP-PTA": "IP", IPPTA: "IP" };
function dkEcooJenis(teks) {
  return /\(\s*e\s*-?\s*COO\s*\)/i.test(teks) && /No\.?\s*CO\s*:/i.test(teks) && /Date\s+of\s+CO\s*:/i.test(teks);
}
function dkEcoo(doc) {
  const hal = doc.halaman[0];
  const f = {};
  const F = (kotak) => dkF("e-COO", 1, kotak);
  const sel = hal.sel;
  const titikDua = (c) => /^:$/.test(c.teks);
  /* Nilai satu label: sel di kanannya pada baris yang sama (setelah ":"),
     lalu baris-baris di bawahnya yang sejajar dengan nilai itu -- sampai
     label berikutnya di kolom label yang sama. */
  const nilai = (reLabel) => {
    const l = sel.find((c) => reLabel.test(c.teks));
    if (!l) return null;
    // Label kolom kanan di baris yang sama ("Port of Discharge" di samping "Address of Exporter") menutup nilai kiri
    // (":" bisa menyatu dengan nilainya jadi satu sel ": -")
    const labelKanan = (c) => /^[A-Z][a-z]+(?:\s+[a-z]+)*(?:\s+[A-Z][a-z]+)*$/.test(c.teks) && sel.some((u) => /^:/.test(u.teks) && Math.abs(u.y - c.y) < 2.5 && u.x0 > c.x1 - 1 && u.x0 - c.x1 < 70);
    const sebaris = sel.filter((c) => c !== l && Math.abs(c.y - l.y) < 2.5 && c.x0 > l.x1 && !titikDua(c)).sort((a, b) => a.x0 - b.x0);
    const batas = sebaris.findIndex(labelKanan);
    const isi = (batas >= 0 ? sebaris.slice(0, batas) : sebaris).map((c) => ({ c, t: c.teks.replace(/^:\s*/, "") })).filter((x) => x.t);
    if (!isi.length) {
      // "Category :" dengan nilainya di baris bawah ("IRA (Issue Retroactively)")
      if (!/:\s*$/.test(l.teks)) return null;
      const bawah1 = sel.filter((c) => c.y < l.y - 2 && l.y - c.y < 16 && Math.abs(c.x0 - l.x0) < 6).sort((a, b) => b.y - a.y)[0];
      return bawah1 ? dkTeks(bawah1.teks) : null;
    }
    const x0 = isi[0].c.x0;
    const xKanan = batas >= 0 ? sebaris[batas].x0 - 2 : Infinity;
    const baris = [isi.map((x) => x.t).join(" ")];
    // Baris lanjutan: tepat di bawahnya (jarak baris wajar), sejajar nilai, bukan label lain
    let yAkhir = l.y;
    const bawah = sel
      .filter((c) => c.y < l.y - 2 && c.x0 >= x0 - 3 && c.x0 < xKanan && c.x1 <= xKanan + 4)
      .sort((a, b) => b.y - a.y || a.x0 - b.x0);
    for (const c of bawah) {
      if (Math.abs(c.y - yAkhir) < 2.5 && baris.length > 1) {
        baris[baris.length - 1] += " " + c.teks;
        continue;
      }
      if (yAkhir - c.y > 15) break;
      if (labelKanan(c) || sel.some((u) => Math.abs(u.y - c.y) < 2.5 && u.x0 < x0 - 3 && u.x1 > l.x0 - 3)) break;
      baris.push(c.teks);
      yAkhir = c.y;
    }
    // "29beon-" + "gil" -> "29beon-gil"
    return baris.reduce((a, b) => (/-$/.test(a) ? a + b : a + " " + b)).replace(/\s+/g, " ").trim();
  };
  const tanpaStrip = (v) => (v && v.trim() !== "-" ? v.trim() : "");
  const nomor = tanpaStrip(nilai(/^No\.?\s*CO$/i));
  const tglCo = dkTanggal(nilai(/^Date\s+of\s+CO$/i));
  const fta = tanpaStrip(nilai(/^FTA$/i)).toUpperCase();
  f.form = F("FTA")(`E-COO${fta ? ` · FORM ${DK_ECOO_FTA[fta.replace(/\s+/g, "")] || fta}` : ""}`);
  if (fta) f.perjanjian = F("FTA")(fta);
  if (nomor) f.referensi = F("No. CO")(nomor);
  if (tglCo) f.tanggal = F("Date of CO")(tglCo.iso, tglCo.mentah);
  const terbit = tanpaStrip(nilai(/^Issuing\s+Country$/i));
  if (terbit) f.diterbitkan = F("Issuing Country")(terbit);
  const pihak = (reNama, reAlamat, kotak) => {
    const nama = tanpaStrip(nilai(reNama));
    const alamat = tanpaStrip(nilai(reAlamat));
    if (!nama && !alamat) return null;
    return F(kotak)(Object.assign(dkPihak([nama].concat(alamat ? [alamat] : [])), { nama, alamat }), [nama, alamat].filter(Boolean).join("\n"));
  };
  const ek = pihak(/^Name\s+of\s+Exporter$/i, /^Address\s+of\s+Exporter$/i, "Exporter");
  if (ek) f.eksportir = ek;
  const im = pihak(/^Name\s+of\s+Importer$/i, /^Address\s+of\s+Importer$/i, "Importer");
  if (im) f.consignee = im;
  const tempat = (re, kunci, kotak) => {
    const v = tanpaStrip(nilai(re));
    if (!v) return;
    // "IDJKT - JAKARTA, JAVA": kode UN/LOCODE di depan
    const kode = /^([A-Z]{5})\s*-\s*/.exec(v);
    const dikenal = (kode && dkTempat(kode[1], "laut")) || dkTempat(v.replace(/^[A-Z]{5}\s*-\s*/, ""), "laut") || { teks: v, kode: kode ? kode[1] : "", nama: v };
    f[kunci] = F(kotak)(Object.assign({}, dikenal, { teks: v }), v);
  };
  tempat(/^Port\s+of\s+Loading$/i, "pol", "Port of Loading");
  tempat(/^Port\s+of\s+Discharge$/i, "pod", "Port of Discharge");
  const negara = (re) => {
    const v = tanpaStrip(nilai(re));
    const m = /^([A-Z]{2})\s*-\s*(.+)$/.exec(v);
    return m ? { kode: m[1], nama: m[2].trim(), teks: v } : v ? { kode: "", nama: v, teks: v } : null;
  };
  const asal = negara(/^Origin\s+Country$/i);
  if (asal) f.negaraAsal = F("Origin Country")(asal.kode || asal.nama, asal.teks);
  const tujuan = negara(/^Destination\s+Country$/i);
  if (tujuan) f.negaraTujuan = F("Destination Country")(tujuan.kode || tujuan.nama, tujuan.teks);
  const brgkt = dkTanggal(nilai(/^Date\s+of\s+Departure$/i));
  if (brgkt) f.berangkat = F("Date of Departure")(brgkt.iso, brgkt.mentah);
  const kapal = tanpaStrip(nilai(/^Vessel\s+Name$/i));
  if (kapal) f.kapal = F("Vessel Name")(dkKapal(kapal) || { nama: kapal, voyage: "", teks: kapal }, kapal);
  // Tagihan pihak ketiga: "Invoice Party" & "Invoice Country" terisi
  const pihakTagih = tanpaStrip(nilai(/^Invoice\s+Party$/i));
  const negaraTagih = tanpaStrip(nilai(/^Invoice\s+Country$/i));
  const kategori = tanpaStrip(nilai(/^Category\s*:?$/i));
  const centang = [];
  if (pihakTagih) centang.push("Third Country Invoicing");
  if (/\bIRA\b|Retroactiv/i.test(kategori)) centang.push("Issued Retroactively");
  f.kotak13 = F("Invoice Party / Category")(centang, [pihakTagih && `Invoice Party : ${pihakTagih}${negaraTagih ? ` (${negaraTagih})` : ""}`, kategori && `Category : ${kategori}`].filter(Boolean).join(" · ") || "-");
  if (pihakTagih) f.pihakKetiga = F("Invoice Party")(dkPihak([pihakTagih]), pihakTagih);
  // Invoice & tanggalnya di Remarks: "DD-HK26120801(2026-12-08)"
  const remarks = (/Remarks\s*:\s*([^\n]+)/i.exec(doc.teks) || [])[1] || "";
  const invRem = [...remarks.matchAll(/([A-Z0-9][A-Z0-9/.-]{3,})\s*\(\s*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{2}[/.-][0-9]{2}[/.-][0-9]{4})\s*\)/gi)].map((m) => ({ no: m[1], tgl: (dkTanggal(m[2]) || {}).iso || "" }));

  /* Tabel barang: kolom dari kepalanya (kata pertama tiap judul kolom) */
  const kepala = (re, setelah) => sel.filter((c) => re.test(c.teks) && (!setelah || c.x0 > setelah.x0 + 5)).sort((a, b) => a.x0 - b.x0)[0];
  const kItem = kepala(/^Item$/i);
  const kDesk = kepala(/^Description$/i);
  const kQtyKode = kepala(/^Quantity$/i);
  const kQty = kQtyKode && kepala(/^Quantity$/i, kQtyKode);
  const kHs = kepala(/^HS$/i) || kepala(/^HS\s+Number$/i);
  const kKrit = kepala(/^Origin$/i);
  const kBerat = kepala(/^Gross$/i) || kepala(/^weight$/i);
  const kSatuan = kepala(/^Weight\s+Code$/i);
  const kFob = kepala(/^FOB$/i);
  const barang = [];
  let totalKemas = null;
  if (kItem && kDesk && kQtyKode && kHs) {
    const kolom = [
      ["no", kItem.x0 - 6],
      ["merek", kItem.x1 + 4],
      ["uraian", kDesk.x0 - 10],
      ["kodeQty", kQtyKode.x0 - 4],
      ["qty", kQty ? kQty.x0 - 4 : kQtyKode.x1 + 6],
      ["hs", kHs.x0 - 14],
      ["kriteria", kKrit ? kKrit.x0 - 8 : kHs.x1 + 10],
      ["berat", kBerat ? kBerat.x0 - 8 : Infinity],
      ["satuanBerat", kSatuan ? kSatuan.x0 - 4 : Infinity],
      ["fob", kFob ? kFob.x0 - 30 : Infinity],
    ].sort((a, b) => a[1] - b[1]);
    const kolomDari = (c) => {
      let k = null;
      kolom.forEach(([n, x]) => {
        if (c.x0 >= x) k = n;
      });
      return k;
    };
    const yKepala = Math.min(...sel.filter((c) => c.y <= kItem.y + 30 && c.y >= kItem.y - 60 && c.x0 > kItem.x0 - 10 && (c === kItem || /^(No\.|Numbers|Code|Number|Criterion|Quantity|Measurement|Value|Date|Currency)$/i.test(c.teks))).map((c) => c.y));
    const bawah = sel.find((c) => /^Remarks\s*:/i.test(c.teks));
    const isi = sel.filter((c) => c.y < yKepala - 3 && (!bawah || c.y > bawah.y + 2));
    const awal = isi.filter((c) => kolomDari(c) === "no" && /^\d{1,3}$/.test(c.teks)).sort((a, b) => b.y - a.y);
    awal.forEach((a, i) => {
      const yBawah = i + 1 < awal.length ? awal[i + 1].y + 2 : bawah ? bawah.y + 2 : -Infinity;
      const milik = isi.filter((c) => c !== a && c.y <= a.y + 2 && c.y > yBawah).sort((x, y) => y.y - x.y || x.x0 - y.x0);
      const per = {};
      milik.forEach((c) => {
        const k = kolomDari(c);
        if (k) (per[k] = per[k] || []).push(c.teks);
      });
      let uraian = dkTeks((per.uraian || []).join(" "));
      // "1(BX)" di depan = jumlah & jenis kemasan; "2 SET" di belakang = jumlah barang
      const kemas = /^(\d[\d,.]*)\s*\(\s*([A-Z]{2,3})\s*\)\s*/.exec(uraian);
      if (kemas) {
        uraian = uraian.slice(kemas[0].length);
        const jenis = dkJenisKemasan(kemas[2]) || { kode: kemas[2], nama: kemas[2] };
        const jml = dkAngka(kemas[1]);
        totalKemas = { jumlah: (totalKemas ? totalKemas.jumlah : 0) + (jml || 0), kode: jenis.kode, nama: jenis.nama, mentah: kemas[0].trim() };
      }
      const kodeQty = (per.kodeQty || []).filter((x) => x !== "-");
      const qtyKol = (per.qty || []).filter((x) => x !== "-").map(dkAngka).filter((x) => x != null);
      const ekor = new RegExp(`(\\d[\\d,.]*)\\s*${kodeQty[0] ? kodeQty[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "[A-Z]{2,4}"}\\s*$`, "i").exec(uraian);
      if (ekor && (!qtyKol.length || dkAngka(ekor[1]) === qtyKol[0])) uraian = uraian.slice(0, ekor.index).trim();
      const hs = ((per.hs || []).join(" ").match(/\d{4,10}/) || [""])[0];
      const berat = dkAngka((per.berat || [])[0]);
      const satuanBerat = (per.satuanBerat || [])[0] || "";
      barang.push({
        no: Number(a.teks),
        hal: a.hal || 1,
        merek: dkTeks((per.merek || []).join(" ")).replace(/^NONE$/i, ""),
        uraian,
        hs,
        jumlah: qtyKol.length ? qtyKol[0] : ekor ? dkAngka(ekor[1]) : null,
        satuan: kodeQty[0] || (ekor ? (/[A-Z]{2,4}\s*$/i.exec(ekor[0]) || [""])[0].trim() : ""),
        kemasan: kemas ? { jumlah: dkAngka(kemas[1]), kode: (dkJenisKemasan(kemas[2]) || { kode: kemas[2] }).kode, nama: (dkJenisKemasan(kemas[2]) || { nama: kemas[2] }).nama } : null,
        kriteria: dkTeks((per.kriteria || []).join(" ")).replace(/["“”]/g, ""),
        bruto: berat != null && /^K/i.test(satuanBerat || "KG") ? berat : null,
        fob: null,
        invoice: invRem.length === 1 ? invRem[0].no : invRem.map((x) => x.no).join(", "),
        tglInvoice: invRem.length === 1 ? invRem[0].tgl : "",
      });
    });
  }
  if (barang.length) f.barang = F("Items")(barang, `${barang.length}`);
  if (totalKemas) f.kemasan = F("Quantity (Package)")(totalKemas, totalKemas.mentah);
  return { jenis: "COO", ecoo: true, nama: doc.nama, halaman: doc.halaman.length, f };
}

/* Isian e-COO untuk dipasang ke barang jadwal (tab Daftar Barang):
   nomor, tanggal, FTA & barangnya. Berkas PDF -> objek, atau null. */
async function dkBacaEcoo(file) {
  const doc = await dkBacaPdf(file);
  const r = dkEcooJenis(doc.teks) ? dkEcoo(doc) : dkJenis(doc.teks) === "COO" ? dkCoo(doc) : null;
  if (!r) return null;
  const v = (k) => (r.f[k] ? r.f[k].v : "");
  return {
    nomor: v("referensi"),
    tanggal: v("tanggal") || v("berangkat") || "",
    fta: v("perjanjian") || "",
    form: v("form") || "",
    // Negara penerbit COO ("KOREA") -- varian RCEP jenis COO-nya (skemaCooDari, lartas.js)
    negara: v("diterbitkan") || "",
    barang: (v("barang") || []).map((b) => ({ no: b.no, uraian: b.uraian, hs: b.hs, jumlah: b.jumlah != null ? b.jumlah : b.kemasan && b.kemasan.jumlah, satuan: b.satuan || "", invoice: b.invoice || "" })),
    ecoo: !!r.ecoo,
  };
}

/* ---------------- ASURANSI ---------------- */
function dkAsuransi(doc) {
  const hal = doc.halaman[0];
  const W = hal.w;
  const teksDok = doc.teks;
  const f = {};
  const F = (kotak) => dkF(tt("Asuransi", "Insurance"), 1, kotak);
  const labelRe = /\s\/\s+[A-Z][a-z]|:\s*$/;
  // Nilai di bawah label pada kolom yang sama, sampai label berikutnya
  const diBawah = (re, maks) => {
    const l = hal.sel.find((c) => re.test(c.teks));
    if (!l) return [];
    const kolKiri = l.x0 < W * 0.45;
    const isi = hal.sel.filter((c) => c.y < l.y - 1 && (kolKiri ? c.x0 < W * 0.48 : c.x0 >= W * 0.45) && Math.abs(c.x0 - l.x0) < 30).sort((a, b) => b.y - a.y);
    const hasil = [];
    for (const c of isi) {
      if (hasil.length && labelRe.test(c.teks) && !/^\d/.test(c.teks)) break;
      if (!hasil.length && labelRe.test(c.teks) && /\s\/\s+[A-Z][a-z]/.test(c.teks)) continue;
      hasil.push(c);
      if (hasil.length >= (maks || 1)) break;
    }
    return hasil;
  };
  const tertanggung = diBawah(/Name\(s\)\s+of\s+Assured/i, 8).filter((c) => !/Policy Number|Item Ref|Master Policy|External Ref/i.test(c.teks));
  const stop = tertanggung.findIndex((c) => /Policy Number|Nomor Polis/i.test(c.teks));
  const baris = (stop >= 0 ? tertanggung.slice(0, stop) : tertanggung).map((c) => c.teks);
  if (baris.length) f.tertanggung = F("Name(s) of Assured")(dkPihak(baris), baris.join("\n"));
  const polis = /Policy\s+Number[^:\n]*:\s*([A-Z0-9/.\-]+)/i.exec(teksDok);
  if (polis) f.polis = F("Policy Number")(polis[1]);
  const inv = /Invoice\s+No\.?[^:\n]*:\s*([^\n]+?)\s*$/im.exec(teksDok);
  if (inv) f.invoice = F("Invoice No.")(dkTeks(inv[1]));
  const ref = /General\s+Number\s*([^\n]+)/i.exec(teksDok);
  if (ref) f.referensi = F("External Reference No.")(dkTeks(ref[1]));
  const nilai = diBawah(/Amount\s+Insured/i, 1)[0];
  const nilaiM = nilai && /([A-Z]{3})\s*([\d.,]+)/.exec(nilai.teks);
  if (nilaiM) f.nilai = F("Amount Insured")({ mataUang: nilaiM[1], jumlah: dkAngka(nilaiM[2]) }, nilai.teks);
  const penanggung = diBawah(/^by\s*\/\s*oleh/i, 1)[0];
  if (penanggung) f.penanggung = F("Insurer")(penanggung.teks);
  const klausul = hal.sel.filter((c) => /^[A-Z]{3}\d{3}\s+\S/.test(c.teks)).map((c) => c.teks);
  if (klausul.length) f.klausul = F("Conditions")(klausul, klausul.join("\n"));
  const kapal = diBawah(/^Vessel\s*\/\s*Aircraft/i, 1)[0];
  if (kapal) f.kapal = F("Vessel/Aircraft")(dkKapal(kapal.teks) || { nama: kapal.teks, voyage: "", teks: kapal.teks }, kapal.teks);
  const berangkat = diBawah(/Sailing\s*\/\s*Departure/i, 1)[0];
  const tgl = berangkat && dkTanggal(berangkat.teks);
  if (tgl) f.berangkat = F("Sailing/Departure on or about")(tgl.iso, berangkat.teks);
  const tempat = (re, kotak) => {
    const c = diBawah(re, 1)[0];
    if (!c || labelRe.test(c.teks)) return;
    f[kotak[0]] = F(kotak[1])(dkTempat(c.teks.replace(/\.\s+/g, ", "), "laut") || { teks: c.teks, kode: "", nama: c.teks }, c.teks);
  };
  tempat(/^Voyage:\s*at\s+and\s+from/i, ["dari", "Voyage: at and from"]);
  tempat(/^Voyage\s+to\b/i, ["ke", "Voyage to"]);
  tempat(/^Thence\s+to\b|Thence\s+to\s*\//i, ["lanjut", "Thence to"]);
  tempat(/^Transhipment\s+at/i, ["transit", "Transhipment at"]);
  // Barang: di bawah "Goods and Merchandises" sampai garis / QTY
  const gl = hal.sel.find((c) => /Goods\s+and\s+Merchandises/i.test(c.teks));
  if (gl) {
    const ur = [];
    hal.sel
      .filter((c) => c.y < gl.y - 1 && Math.abs(c.x0 - gl.x0) < 20)
      .sort((a, b) => b.y - a.y)
      .some((c) => {
        if (/^(={4,}|-{4,}|QTY\b|Mark\(s\)|G\.?\s*W\b|BL\s*No)/i.test(c.teks)) return true;
        if (!/^HS\s*CODE/i.test(c.teks)) ur.push(c.teks);
        return false;
      });
    if (ur.length) f.uraian = F("Goods and Merchandises")(ur, ur.join("\n"));
  }
  const qty = /QTY\s*[:.]\s*([^\n]+)/i.exec(teksDok);
  if (qty) f.kemasan = F("QTY")(dkKemasan(qty[1]) || { jumlah: dkAngka(qty[1]), kode: "", nama: "" }, qty[1]);
  const gw = /G\.?\s*W\.?\s*[:.]\s*([^\n]+)/i.exec(teksDok);
  if (gw && dkBerat(gw[1])) f.bruto = F("G.W")(dkBerat(gw[1]).kg, gw[1]);
  const nw = /N\.?\s*W\.?\s*[:.]\s*([^\n]+)/i.exec(teksDok);
  if (nw && dkBerat(nw[1])) f.neto = F("N.W")(dkBerat(nw[1]).kg, nw[1]);
  const meas = /MEAS(?:UREMENT)?\.?\s*[:.]\s*([^\n]+)/i.exec(teksDok);
  if (meas && dkVolume(meas[1])) f.volume = F("MEAS")(dkVolume(meas[1]).cbm, meas[1]);
  const bl = /(?:B\s*\/\s*L|BL|AWB)\s*No\.?\s*[:.]\s*([A-Z0-9-]{5,25})/i.exec(teksDok);
  if (bl) f.nomorAngkut = F("BL No.")(bl[1]);
  const lengkap = {};
  dkLengkapiBarang(lengkap, teksDok.replace(/Invoice\s+No\.?[^\n]*\n/gi, "\n"), F);
  if (lengkap.hs) f.hs = lengkap.hs;
  const judul = /(Marine\s+Cargo[^\n]*Declaration|CERTIFICATE\s+OF\s+INSURANCE|INSURANCE\s+POLICY)/i.exec(teksDok);
  if (judul) f.judul = F("Document")(dkTeks(judul[1]));
  return { jenis: "ASURANSI", nama: doc.nama, halaman: doc.halaman.length, f };
}

/* Satu dokumen hasil dkBacaPdf -> hasil baca sesuai jenisnya */
function dkUrai(doc, jenis) {
  const j = jenis || dkJenis(doc.teks);
  if (j === "AWB") return dkAwb(doc);
  if (j === "BL") return dkBl(doc);
  if (j === "MANIFEST") return dkManifest(doc);
  if (j === "COO") return dkEcooJenis(doc.teks) ? dkEcoo(doc) : dkCoo(doc);
  if (j === "ASURANSI") return dkAsuransi(doc);
  return null;
}

/* ---------------- CIPL: isian tambahan untuk cek dokumen ----------------
   Mesin EXIM membaca nama pihak, pelabuhan, berat & barang CIPL. Cek
   dokumen juga butuh ALAMAT pihak, notify party, merek kemasan, volume
   (dimensi), dan teks kemasan total -- dibaca di sini dari grid yang
   sama (sheet Excel / halaman PDF), tanpa mengubah mesinnya. */
const DK_CIPL_LABEL = {
  shipper: /^(?:\d+[.)]\s*)?(shipper|exporter|shipper\s*\/\s*exporter|exporter\s*\/\s*shipper)\b/i,
  penjual: /^(?:\d+[.)]\s*)?(seller|seller\s*\/\s*exporter|beneficiary|vendor)\b/i,
  consignee: /^(?:\d+[.)]\s*)?(consignee|consignee\s*\/\s*buyer|buyer|importer|sold\s+to|messrs)\b/i,
  notify: /^(?:\d+[.)]\s*)?notify/i,
};
/* Label yang LEBIH TEPAT untuk satu peran menang atas label yang sekadar
   cocok: "Consignee" atas "BUYER : HANKOOK ..." (catatan di sisi lembar,
   ditemukan lebih dulu karena barisnya lebih atas). Angka kecil = lebih tepat. */
const DK_CIPL_LABEL_UTAMA = {
  shipper: /^(?:\d+[.)]\s*)?shipper\b/i,
  penjual: /^(?:\d+[.)]\s*)?seller\b/i,
  consignee: /^(?:\d+[.)]\s*)?consignee\b/i,
  notify: /^(?:\d+[.)]\s*)?notify/i,
};
// Baris yang sendiri berupa judul kotak lain ("FINAL DESTINATION", "Port of Loading"): bukan isi kotak di atasnya
const DK_CIPL_JUDUL_LAIN = /^(?:final\s+destination|port\s+of\s+[a-z]+|vessel(?:\s*\/\s*flight)?|flight|departure\s+date|other\s+references?|terms\s+of\s+.+|marks?\b.*|invoice\s+no\.?.*|remarks?)\s*:?$/i;

/* Hanya AREA CETAK lembar Excel (_xlnm.Print_Area, printCols dari mesin EXIM).
   Di luarnya catatan kerja penyusun CIPL -- tabel bantu harga, kurs,
   "BUYER : ..." pelanggan akhir -- yang tidak tercetak & bukan isi dokumen. */
function dkGridCetak(wb, nama) {
  const g = EximEngine.excelGrid(wb, nama);
  const a = g.printCols;
  if (a) g.rows = g.rows.map((row) => row.map((v, k) => (k < a.c0 || k > a.c1 ? "" : v)));
  return g;
}
function dkCiplDetail(sumber) {
  const grids = [];
  (sumber || []).forEach((s) => {
    try {
      if (s.wb && typeof EximEngine !== "undefined") (s.wb.SheetNames || []).forEach((n) => grids.push(Object.assign(dkGridCetak(s.wb, n), { asal: s.name || "" })));
      else if (s.pages && typeof EximEngine !== "undefined" && EximEngine.pdfCiplGrids) {
        /* pdfCiplGrids mengembalikan { ci, pl, missingSide } (bukan daftar):
           dulu .forEach-nya melempar galat, jadi CIPL PDF tidak pernah punya
           alamat pihak, notify, merek kemasan, maupun dimensi di cek B/L. */
        const g = EximEngine.pdfCiplGrids(s.pages) || {};
        [...new Set([g.ci, g.pl].filter(Boolean))].forEach((x) => grids.push(Object.assign(x, { asal: s.name || "" })));
      }
    } catch (e) {
      console.warn("dkCiplDetail:", e);
    }
  });
  const teksSel = (v) => (v == null ? "" : String(v).replace(/\r/g, "").trim());
  const hasil = { pihak: {}, marks: [], volume: null, dimensi: [], kemasanTeks: "" };
  const LABEL_LAIN = /^(invoice|packing|p\/o|po\b|l\/c|terms|price|payment|departure|depature|vessel|flight|port|loading|final|from|to\b|other\s+ref|remarks|item|description|marks|no\.|date|country|banker|account|signed)/i;
  grids.forEach((g) => {
    const rows = g.rows || [];
    rows.forEach((row, r) => {
      row.forEach((v, c) => {
        const s = teksSel(v);
        if (!s || s.length > 60) return;
        const kunci = Object.keys(DK_CIPL_LABEL).find((k) => DK_CIPL_LABEL[k].test(s));
        // Sudah terisi dari label yang lebih tepat ("Consignee"), atau label ini sama-sama hanya "cocok": yang pertama tetap
        if (!kunci || (hasil.pihak[kunci] && (hasil.pihak[kunci].labelTepat || !DK_CIPL_LABEL_UTAMA[kunci].test(s)))) return;
        // "Consignee: PT ABC" dalam satu sel, atau nilai di sel bawahnya
        const sebaris = /^[^:]{2,40}:\s*(\S.*)$/.exec(s);
        const baris = [];
        if (sebaris && !/^\(?if\b/i.test(sebaris[1])) baris.push(sebaris[1]);
        for (let i = r + 1; i < Math.min(rows.length, r + 10); i++) {
          const isi = teksSel((rows[i] || [])[c]);
          if (!isi) {
            if (baris.length) break;
            continue;
          }
          if (Object.values(DK_CIPL_LABEL).some((re) => re.test(isi)) || (LABEL_LAIN.test(isi) && baris.length) || /^\*\s*[A-Z ]+:/.test(isi)) break;
          // Kotak kosong ("Notify (if other than consignee)" tanpa isi): judul kotak berikutnya bukan isinya
          if (!baris.length && DK_CIPL_JUDUL_LAIN.test(isi)) break;
          isi.split(/\n/).forEach((x) => baris.push(x.trim()));
          if (baris.length >= 8) break;
        }
        if (baris.length) hasil.pihak[kunci] = Object.assign(dkPihak(baris), { asal: g.asal, lembar: g.name || "", labelTepat: DK_CIPL_LABEL_UTAMA[kunci].test(s) });
      });
    });
    // Merek kemasan: sheet "shipping mark", atau kolom di bawah "Marks"
    if (/mark/i.test(g.name || "") && !hasil.marks.length) {
      rows.forEach((row) => row.forEach((v) => {
        const s = teksSel(v);
        if (s) hasil.marks.push(s);
      }));
      hasil.marksAsal = `${g.asal} · ${g.name}`;
    }
    /* Merek kemasan di bawah label "SHIPPING MARK(S)" (CIPL PDF buatan
       aplikasi & yang serupa): baris-baris di bawahnya sampai baris kosong
       atau blok tanda tangan. PDF: hanya teks yang segaris (x) dengan
       labelnya; Excel: kolom di sekitar labelnya. */
    if (!hasil.marks.length) {
      rows.some((row, r) => row.some((v, c) => {
        if (!/^SHIPPING\s+MARKS?\s*:?$/i.test(teksSel(v))) return false;
        const L = rows.geo && rows.geo[r] && rows.geo[r][c];
        const dekat = (i, k) => {
          if (L) {
            const G = rows.geo[i] && rows.geo[i][k];
            return !!G && G.x0 < L.x1 + 160 && G.x1 > L.x0 - 160;
          }
          return Math.abs(k - c) <= 2;
        };
        const baris = [];
        for (let i = r + 1; i < Math.min(rows.length, r + 9); i++) {
          const isi = (rows[i] || []).map((x, k) => (dekat(i, k) ? teksSel(x) : "")).filter(Boolean);
          if (!isi.length) {
            if (baris.length) break;
            continue;
          }
          const gabung = isi.join(" ");
          if (/^(authori[sz]ed|signed\b|signature|for\s+and\s+on\s+behalf|stamp)/i.test(gabung)) break;
          gabung.split(/\n/).forEach((x) => x.trim() && baris.push(x.trim()));
        }
        if (!baris.length) return false;
        hasil.marks = baris;
        hasil.marksAsal = `${g.asal} · ${g.name || ""}`;
        return true;
      }));
    }
    /* Excel: merek kemasan di kolom "Marks & No." pada baris TOTAL -- satu
       sel bertumpuk ("Dynamic Design / KUMHO TIRE (VIETNAM) / DDI - ...").
       Nomor karton per barang ("C# : 14-1") bukan merek kemasan. */
    if (!hasil.marks.length && !rows.geo) {
      rows.some((row, r) => row.some((v, c) => {
        if (!/^MARKS?\s*(?:&|AND)\s*(?:NO|NOS|NUMBERS?)\b/i.test(teksSel(v))) return false;
        for (let i = r + 1; i < Math.min(rows.length, r + 120); i++) {
          const isi = teksSel((rows[i] || [])[c]);
          if (!isi || !/\n/.test(isi) || /^C\s*#|^C\/NO|^NO\.?\s*\d/i.test(isi)) continue;
          hasil.marks = isi.split(/\n/).map((x) => x.trim()).filter(Boolean);
          hasil.marksAsal = `${g.asal} · ${g.name || ""}`;
          return true;
        }
        return false;
      }));
    }
    rows.forEach((row) => row.forEach((v) => {
      const s = teksSel(v);
      if (!s) return;
      /* Volume TERCETAK ("MEASUREMENT : 6.304 M³", "11.032 CBM"): itulah yang
         dinyatakan CIPL -- dipakai sebelum hitungan dari dimensinya. */
      const ukur = /^(?:(?:TOTAL\s+)?(?:MEASUREMENT|MEAS\.?|VOLUME|CBM)\s*:?\s*)?(\d+(?:[.,]\d+)?)\s*(?:M3|M³|CBM)(?![A-Z0-9])/i.exec(s);
      if (ukur && hasil.volumeTercetak == null) {
        const n = Number(ukur[1].replace(",", "."));
        if (n > 0 && n < 10000) {
          hasil.volumeTercetak = n;
          hasil.volumeTeks = s;
        }
      }
      const dim = /(?:DIMENSION|SIZE|DIM)\s*:?\s*(\d+(?:\.\d+)?)\s*[*xX×]\s*(\d+(?:\.\d+)?)\s*[*xX×]\s*(\d+(?:\.\d+)?)\s*\(?\s*(MM|CM|M)?\s*\)?\s*[*xX×/]?\s*(\d+)?\s*([A-Z]{2,})?/i.exec(s);
      if (dim) hasil.dimensi.push({ p: Number(dim[1]), l: Number(dim[2]), t: Number(dim[3]), satuan: (dim[4] || "CM").toUpperCase(), n: dim[5] ? Number(dim[5]) : 1, asal: `${g.asal} · ${g.name || ""}`, teks: s });
      const tot = /^TOTAL\s*:?\s*(\d+)\s*([A-Z]+)(?:\s+(WOODEN|PLYWOOD|PLASTIC|STEEL|PAPER))?/i.exec(s);
      if (tot && !hasil.kemasanTeks && dkJenisKemasan(tot[2])) hasil.kemasanTeks = s;
    }));
  });
  if (hasil.dimensi.length) {
    const faktor = { MM: 1e-9, CM: 1e-6, M: 1 };
    const vol = hasil.dimensi.reduce((a, d) => a + d.p * d.l * d.t * (faktor[d.satuan] || 1e-6) * (d.n || 1), 0);
    hasil.volume = Math.round(vol * 1000) / 1000;
  }
  return hasil;
}
