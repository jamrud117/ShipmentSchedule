"use strict";

/* ==================================================================
   BANDING QUOTATION -- hitungannya (halamannya: js/views/banding-view.js)

   Tagihan sebuah invoice vendor dibandingkan dengan tagihan YANG SAMA di
   semua invoice yang sudah diinput (Pengajuan Dana), semua vendor, pada
   jenis transaksi & terms delivery yang sama.

   1. NAMA TAGIHAN tiap vendor berbeda ("DO FEE", "DELIVERY ORDER"; "P.I.B
      Charge", "EDI PIB"), jadi tiap baris masuk satu KELOMPOK (BQ_TAGIHAN).
      Yang tidak dikenal menjadi kelompok namanya sendiri. Kelompok yang
      dibetulkan pengguna diingat per nama (bqKamus) dan berlaku untuk
      semua invoice bernama tagihan sama.
   2. Satuan bandingnya KIRIMAN SATU VENDOR, bukan lembar invoice: freight,
      debit note & storage untuk BL/AWB yang sama disatukan. Invoice untuk
      beberapa BL/AWB dibagi per BL/AWB (tautan barisnya, selebihnya rata).
   3. STORAGE selalu baris tersendiri, dan totalnya dihitung dua kali: tanpa
      & dengan storage. Jadi invoice yang storage-nya sudah termasuk tetap
      setara dengan yang storage-nya ditagih terpisah -- juga bila ditagih
      vendor lain (gudang bandara) untuk BL/AWB yang sama.
   4. HARGA SATUAN menurut cara tarifnya dihitung (bqSatuan), bukan total:
        udara   per kg BERAT TAGIH = yang terbesar antara berat kotor dan
                berat volume (1 CBM = 166,67 kg, P x L x T / 6000)
        LCL     per W/M = yang terbesar antara volume (CBM) dan berat (ton),
                minimal 1 -- kiriman 0,26 CBM tetap ditagih 1
        FCL     per kontainer
        storage per satuan di atas PER HARI, bila lama gudangnya diketahui
        Trucking per RIT menurut tipe mobilnya (fund-lines.js) -- tiap tipe
                satu baris: CDD LONG tidak dibandingkan dengan FUSO
        lainnya (D/O, clearance, trucking LCL, dokumen) per kiriman.
      Ukurannya dari Pengajuan Dana (Berat, Volume -- terisi sendiri dari
      invoice yang dibaca), lalu dari jadwal ber-BL/AWB sama -- lama storage
      yang kosong diperkirakan dari sana (bqSimpanJadwal). Kiriman yang
      ukurannya tidak diketahui tidak ikut baris yang memerlukannya.
   5. UKURAN YANG SEKELAS: tarif per kg / CBM makin murah untuk kiriman yang
      makin besar. Untuk tagihan yang mengikuti ukuran, harga tiap vendor
      diambil dari kirimannya yang sekelas (BQ_KELAS). Vendor yang tidak
      punya kiriman sekelas tetap tampil dengan yang ada, ditandai -- tetapi
      tidak ikut nilai tengah, termurah & total selama vendor lain punya.
      Trucking: yang dianggap sekelas = bertujuan sama (Customer).
   6. Semua nilai SEBELUM PPN & PPh, dalam rupiah (mata uang lain: NDPBM
      jadwal yang tanggalnya terdekat) -- atau dalam USD menurut kurs tanggal
      invoicenya, supaya naik-turun kurs tidak terbaca sebagai beda harga.
      Bea & pajak talangan tidak ikut.
   7. Selisih total antar vendor hanya dari tagihan yang DUA-DUANYA ada --
      vendor yang tidak menagih trucking tidak terlihat lebih murah
      karenanya.
   8. DISKON dikurangkan dulu dari tagihan yang didiskonnya -- FedEx & DHL:
      dari ongkos freight-nya --, baru dibagi ukurannya (bqKelompokBaris).
   9. Vendor yang dikecualikan (bqKecuali: JNE, bisa diatur) tidak ikut sama
      sekali; storage-nya untuk BL/AWB vendor lain tetap dihitung.
================================================================== */

/* Urutan = urutan mencocokkan (yang khusus dulu: "TERMINAL HANDLING" adalah
   THC, bukan handling). `per` = satuan tarifnya di udara / LCL / FCL; tanpa
   itu per kiriman. `harian` = ikut lama simpannya. `urut` = letaknya di tabel. */
const BQ_TAGIHAN = [
  { id: "pajak", urut: 99, abaikan: true, nama: ["Bea & Pajak (Talangan)", "Duty & Tax (Advance)"], re: /\b(?:BEA MASUK|(?:IMPORT|CUSTOMS?) DUTY|DUTY|DUTIES|PPN|PPH|VAT|PDRI|TAX(?:ES)?)\b/, kecuali: /PROCESS|DISBURS|ADMIN/ },
  { id: "storage", urut: 90, nama: ["Storage / Gudang", "Storage / Warehouse"], per: { udara: "kg", lcl: "wm", fcl: "kontainer" }, harian: true, re: /\b(?:STORAGE|WAREHOUS\w*|GUDANG|PENUMPUKAN|DEMURRAGE|DETENTION|TPS)\b/ },
  { id: "lolo", urut: 9, nama: ["Lift On / Lift Off", "Lift On / Lift Off"], per: { fcl: "kontainer" }, re: /\bLIFT ?(?:ON|OFF)\b|\bLO ?LO\b/ },
  { id: "asuransi", urut: 15, nama: ["Insurance", "Insurance"], re: /\b(?:INSURANCE|ASURANSI)\b/ },
  { id: "thc", urut: 4, nama: ["THC / Terminal", "THC / Terminal"], per: { lcl: "wm", fcl: "kontainer" }, re: /\b[OD]?THC\b|\bTERMINAL\b|\bAIRPORT\b/ },
  { id: "surcharge", urut: 2, nama: ["Fuel & Surcharge", "Fuel & Surcharge"], per: { udara: "kg", lcl: "wm", fcl: "kontainer" }, re: /\b(?:FUEL|FSC|BUNKER|BAF|EBS|LSS|CAF|PSS|GRI|CIC|SURCHARGES?|PEAK SEASON|IMBALANCE|GO ?GREEN)\b/ },
  { id: "security", urut: 3, nama: ["Security / X-Ray", "Security / X-Ray"], per: { udara: "kg" }, re: /\b(?:SECURITY|SSC|X ?RAY|SCREENING|AMS|ENS)\b/ },
  { id: "clearance", urut: 11, nama: ["Customs Clearance", "Customs Clearance"], re: /\bCLEAR[AE]?NCE\b|\bBROKER\w*\b|\bPPJK\b|\bUNDER ?NAME\b/ },
  { id: "periksa", urut: 14, nama: ["Pemeriksaan / Fumigasi", "Inspection / Fumigation"], re: /\b(?:BEHANDLE|INSPECTION|PEMERIKSAAN|FUMIGA\w+|ISPM|QUARANTINE|KARANTINA)\b/ },
  { id: "manifes", urut: 13, nama: ["Manifest", "Manifest"], re: /\bMANIFES\w*\b/ },
  { id: "pib", urut: 12, nama: ["EDI / PIB / PEB", "EDI / PIB / PEB"], re: /\bP ?[I1L]? ?B\b|\bPEB\b|\bEDI\w*\b|\bMODUL\b/ },
  { id: "do", urut: 6, nama: ["D/O Fee", "D/O Fee"], re: /\bD ?\/? ?O\b|\bDO ?FEE\b|\bDELIVERY ORDER\b/ },
  { id: "trucking", urut: 10, nama: ["Trucking", "Trucking"], per: { fcl: "kontainer" }, re: /\b(?:TRUCK\w*|INLAND|CARTAGE|HAULAGE|DELIVERY|TRANSPORT\w*|PICK ?UP|DARAT)\b/ },
  { id: "asal", urut: 8, nama: ["Biaya Negara Asal", "Origin Charges"], re: /\bORIGIN\b|\bEX ?WORKS?\b|\bEXW\b|\bPRE ?CARRIAGE\b/ },
  { id: "tujuan", urut: 7, nama: ["Destination / Co-load", "Destination / Co-load"], per: { lcl: "wm", fcl: "kontainer" }, re: /\bCO ?LOAD\w*\b|\bDESTINATION\b|\bLOCAL\b|\b(?:DE)?CONSOL\w*\b|\bCFS\b|\bDEVANN?ING\b|\bSTRIPPING\b/ },
  // "STANDARD" = Standard Charge, ongkos angkut di invoice DHL Express
  { id: "freight", urut: 1, nama: ["Freight", "Freight"], per: { udara: "kg", lcl: "wm", fcl: "kontainer" }, re: /\b(?:AIR|SEA|OCEAN)? ?FREIGHT\b|\b[OA] ?\/ ?F\b|\bWEIGHT\b|\bEXPRESS\b|\bPRIORITY\b|^STANDARD$/ },
  { id: "handling", urut: 5, nama: ["Handling / Agency", "Handling / Agency"], re: /\bHANDLING\b|\bAGEN(?:CY|T)\b/ },
  { id: "kontainer", urut: 9.5, nama: ["Biaya Kontainer", "Container Charges"], per: { fcl: "kontainer" }, re: /\b(?:SEAL|CLEANING|WASHING|VGM|EQUIPMENT)\b/ },
  { id: "awb", urut: 16, nama: ["Dokumen B/L & AWB", "B/L & AWB Documents"], re: /\bAWB\b|\bAWC\b|\bAIR ?WAY ?BILL\b|\bB ?\/ ?L\b|\bBILL OF LADING\b|\bSURRENDER\b|\bTELEX\b/ },
  // "STAM": salah ketik / huruf terakhir hilang di hasil OCR
  { id: "stamp", urut: 18, nama: ["Stamp / Meterai", "Stamp Duty"], re: /\bSTAMP?S?\b|\bM[AE]TERAI\b/ },
  { id: "dokumen", urut: 17, nama: ["Dokumen & Admin", "Documents & Admin"], re: /\bDOC\w*\b|\bADM\w*\b|\bCOURIER\b|\bPROCESS\w*\b|\bDISBURS\w*\b/ },
];
const BQ_PER_ID = new Map(BQ_TAGIHAN.map((x) => [x.id, x]));
const BQ_LAIN = "lain:";
const BQ_TRUK = "truk:"; // + tipe mobilnya; "truk:" saja = tipenya belum diisi
function bqNamaTagihan(id) {
  if (BQ_PER_ID.has(id)) return tt(...BQ_PER_ID.get(id).nama);
  if (id.startsWith(BQ_TRUK)) return id.slice(BQ_TRUK.length) || tt("Tipe mobil belum diisi", "Truck type not filled in");
  // Kata pendek yang bukan singkatan: "NON ROUTINE ENTRY" -> "Non Routine Entry"
  return fundKataJudul(id.slice(BQ_LAIN.length)).replace(/\b(?:NON|RE|PRE|OF|FOR|AND|DAN|TO|KE|PER)\b/g, (k) => k[0] + k.slice(1).toLowerCase());
}
// Tipe mobil menurut urutan pilihannya (kecil ke besar), sesudah itu kelompok bernomor, lalu yang tidak dikenal
function bqUrut(id) {
  if (BQ_PER_ID.has(id)) return BQ_PER_ID.get(id).urut;
  if (!id.startsWith(BQ_TRUK)) return 50;
  const i = fundTipeMobil().indexOf(id.slice(BQ_TRUK.length));
  return i < 0 ? 0.9 : i / 100;
}
const bqUrutTagihan = (a, b) => bqUrut(a) - bqUrut(b) || (a < b ? -1 : 1);
// Tagihan yang harganya mengikuti ukuran / tujuan kirimannya (aturan 5)
const bqIkutUkuran = (id) => id.startsWith(BQ_TRUK) || !!(BQ_PER_ID.get(id) || {}).per;

/* Nama tagihan tanpa keterangan & kata umum: "Storage Charge (Advance)" ->
   "STORAGE", "Fuel Surcharge – AWB 877144218723" (danaAkhiranAwb) -> "FUEL
   SURCHARGE". Kunci kamus, dan nama kelompok yang tidak dikenal. */
function bqNamaBaku(desc) {
  const teks = String(desc || "").toUpperCase().replace(/\s*[–-]\s*AWB\s*\d{6,}\s*$/, "").replace(/\b([A-Z])\.+(?=[A-Z]\b)/g, "$1");
  const inti = (x) => x.replace(/[^A-Z0-9/]+/g, " ").replace(/\b(?:CHARGE\w*|FEES?|COSTS?|BIAYA|ONGKOS|JASA)\b/g, " ").replace(/\s+/g, " ").trim();
  return inti(teks.replace(/\([^)]*\)/g, " ")) || inti(teks);
}

let bqKamus = {}; // nama baku -> id kelompok, dibetulkan pengguna (report_settings, banding-view.js)
const bqIngatan = new Map(); // desc -> id; dikosongkan saat kamusnya berubah
function bqKelompok(desc) {
  const kunci = String(desc || "");
  let id = bqIngatan.get(kunci);
  if (id) return id;
  const nama = bqNamaBaku(kunci);
  const cocok = bqKamus[nama] ? null : BQ_TAGIHAN.find((x) => x.re.test(nama) && !(x.kecuali && x.kecuali.test(nama)));
  id = bqKamus[nama] || (cocok ? cocok.id : BQ_LAIN + (nama || "TANPA NAMA"));
  bqIngatan.set(kunci, id);
  return id;
}

/* ---------------- terms & ukuran ---------------- */

// "Freight Collect / FOB", "CNF" -> "FOB", "CFR"; tanpa kode Incoterm -> ""
function bqTerms(teks) {
  const m = String(teks || "").toUpperCase().match(/\b(EXW|FCA|FAS|FOB|CFR|CNF|CIF|CPT|CIP|DAP|DPU|DAT|DDP|DDU)\b|\bC ?& ?F\b/);
  if (!m) return "";
  return m[1] && m[1] !== "CNF" ? m[1] : "CFR";
}

// Peti kemas: "2x40HC" / "TGHU1234567 / 40 / FCL, BMOU7654321 / 40" -> { n: 2, ukuran: "40" }
function bqKontainer(teks) {
  const isi = String(teks || "").toUpperCase();
  const kali = [...isi.matchAll(/(\d{1,2})\s*[X*]\s*(?:20|40|45)/g)].reduce((n, m) => n + Number(m[1]), 0);
  const ukuran = (isi.match(/(?:^|[^\d])(20|40|45)(?!\d)/) || [])[1] || "";
  return { n: kali || new Set(isi.match(/\b[A-Z]{4}\s?\d{6,7}\b/g) || []).size || (ukuran ? 1 : 0), ukuran };
}

/* Volume selalu pecahan: "0.260" / "2,853" = 0,26 / 2,853 CBM, bukan ribuan
   seperti anggapan parseLooseNumber untuk tiga angka di belakang tanda. Berat
   di atas 100 ton dari tulisan seperti itu ("297.125") juga pecahan. */
function bqUkuranAngka(v, cbm) {
  const s = String(v == null ? "" : v).replace(/[^\d.,]/g, "");
  if (cbm && !/[.,].*[.,]/.test(s)) return Number(s.replace(",", ".")) || 0;
  const n = parseLooseNumber(s);
  return n >= 1e5 && !cbm ? n / 1000 : n;
}

/* Volume SELALU tiga desimal seperti di B/L (23 Des 2026, permintaan
   pengguna): "0.26" -> "0.260", "0,494/2.85" -> "0.494/2.850". */
const bqVolumeRapi = (teks) => String(teks == null ? "" : teks).split("/").map((x) => {
  const n = bqUkuranAngka(x, true);
  return n ? n.toFixed(3) : x.trim();
}).join("/");
// Diketik sendiri di form Pengajuan Dana & Review Split Invoice: dirapikan begitu kotaknya ditinggalkan
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.matches && el.matches('[data-dn="volumeCbm"], [data-dr-u="volumeCbm"]')) el.value = bqVolumeRapi(el.value);
}, true);

/* Volume di lembar invoice (CBM). Titik dua sesudah labelnya kerap terbaca OCR
   sebagai angka 1 ("B/L No. : … CBM 10.4810" untuk "CBM : 0.4810"): label lain di
   baris itu bertitik dua, yang ini tidak -- angka 1 di depannya dibuang. Titik
   desimalnya juga kerap hilang: "18 0810" = 18,081; "04810" = 0,481; "28150" =
   2,815 (dicetak empat desimal). Volume kiriman tidak pernah ribuan CBM. */
function bqVolumeTeks(lembar) {
  const wajar = (n) => (n > 0 && n < 1000 ? n : 0);
  const nilai = (teks) => {
    const s = teks.trim().replace(/^(\d{1,3})\s+(?=\d{3,4}$)/, "$1.").replace(/^0(?=\d{3,}$)/, "0.");
    return wajar(/^\d{4,}$/.test(s) ? Number(s) / 1e4 : bqUkuranAngka(s, true));
  };
  const label = /^(.*?)(\bCBM\b|\bMEAS\w*|\bVOL(?:UME)?\b(?!\s*(?:WEIGHT|WT|BERAT))|\bM3\b)([\s:.|]*(?:\(?(?:CBM|M3)\)?[\s:.|]*)?)(\d{1,3} \d{3,4}(?![\d.,])|1 \d[\d.,]*|\d[\d.,]*)(?!\s*KG)/i;
  for (const l of lembar.split("\n")) {
    const m = l.match(label);
    if (!m) continue;
    // "0.260 CBM 290,000.00", "0.26 CBM 1 PALLET": CBM di situ satuan angka di depannya, bukan label
    if (/^(?:CBM|M3)$/i.test(m[2]) && (/\d[.,]\d+\s*$/.test(m[1]) || (/\d\s*$/.test(m[1]) && !/[:|]/.test(m[3]) && !/\.\d{3,}$/.test(m[4])))) continue;
    const n = nilai(/:/.test(m[1]) && !/[:|]/.test(m[3]) ? m[4].replace(/^1\s*(?=\d+[. ]\d{3,}$|0\d{3,}$)/, "") : m[4]);
    if (n) return n;
  }
  return [...lembar.matchAll(/(\d[\d.,]*)\s*(?:CBM|M3|M³)(?![A-Z0-9])/gi)].map((m) => nilai(m[1])).find(Boolean) || 0;
}

/* Berat (kg) berlabel `label`: "G.W/T 66.0 KG", "Gross Weight (KG) : 297.0". Angka
   tanpa satuan hanya sesudah label yang ditulis lengkap ("GROSS WEIGHT 297.0"). */
function bqBeratTeks(lembar, label) {
  const m = [...lembar.matchAll(new RegExp(`(${label})[ \\t]*(\\(?KGS?\\b\\)?)?([\\s:.|]*)(\\d[\\d.,]*)(?:[ \\t|]*([A-Z%]+))?`, "gi"))].find((x) => {
    const satuan = String(x[5] || "").toUpperCase();
    if (/^KGS?$/.test(satuan)) return true;
    return !/\n/.test(x[3]) && (x[2] || (/W\w*IGHT|BERAT/i.test(x[1]) && /^(?:|K\w?|MEAS\w*|VOL\w*|CBM|INCO\w*)$/.test(satuan)));
  });
  return m ? bqUkuranAngka(m[4]) : 0;
}

/* LAMA STORAGE yang tertulis di invoicenya: jumlah harinya ("Storage 5 days",
   "Lama timbun : 5 hari", "Total days 5"), atau masa simpannya ("Storage period
   09/10/2026 - 14/10/2026", "Tgl Masuk … Tgl Keluar …") -- hari pertama &
   terakhir ikut dihitung. Beberapa angka yang berbeda (tarif bertingkat tanpa
   jumlahnya) = 0, tidak ditebak. */
const BQ_RE_SIMPAN = /STORAGE|PENUMPUKAN|TIMBUN|GUDANG|WAREHOUS|DEMURRAGE|DETENTION|\bINAP\b/i;
const BQ_RE_TANGGAL = /\d{4}-\d{2}-\d{2}|\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{1,2}[ -]*[A-Z]{3,9}\.?[ -]*\d{4}/gi;
function bqHariTeks(lembar) {
  if (!BQ_RE_SIMPAN.test(lembar)) return 0;
  const baris = lembar.split("\n").filter((l) => !/\bFREE\b|\bBEBAS\b/i.test(l));
  const satu = (daftar) => {
    const unik = new Set(daftar.map(Number).filter((n) => n >= 1 && n <= 366));
    return unik.size === 1 ? [...unik][0] : 0;
  };
  const jumlah = baris.flatMap((l) => {
    const m = l.match(/(?:(?:TOTAL|JUMLAH|JML\.?|LAMA|NO\.?\s*OF|NUMBER\s*OF)\s*(?:(?:STORAGE|PENUMPUKAN|TIMBUN|SIMPAN|INAP)\s*)?(?:DAYS?|HARI)|LAMA\s*(?:STORAGE|PENUMPUKAN|TIMBUN|SIMPAN|INAP)|(?:STORAGE|HARI)\s*(?:DAYS|PENUMPUKAN|TIMBUN))[\s:.|()]*(\d{1,3})\b(?!\s*[-–~/.,]\s*\d)|\bTOTAL\s*:?\s*(\d{1,3})\s*(?:DAYS?|HARI)\b/i);
    return m ? [m[1] || m[2]] : [];
  });
  const sebut = baris.filter((l) => BQ_RE_SIMPAN.test(l)).flatMap((l) => [...l.matchAll(/(?:^|[^\d.,/-])(\d{1,3})\s*(?:DAYS?|HARI)\b/gi)].map((m) => m[1]));
  if (jumlah.length || sebut.length) return satu(jumlah) || satu(sebut);
  const rentang = (a, b) => (a && b && b >= a ? [(Date.parse(b) - Date.parse(a)) / 864e5 + 1] : []);
  const tanggal = (l) => (l.match(BQ_RE_TANGGAL) || []).map((x) => danaTanggalIso(x, "dmy")).filter(Boolean);
  const masa = baris.filter((l) => BQ_RE_SIMPAN.test(l) || /\bPERIODE?\b|\bMASA\b/i.test(l)).map(tanggal).filter((x) => x.length === 2).flatMap(([a, b]) => rentang(a, b));
  const ujung = (re) => baris.filter((l) => re.test(l)).map((l) => tanggal(l.slice(l.search(re)))[0]).find(Boolean);
  return satu(masa) || satu(rentang(
    ujung(/\b(?:(?:TGL|TANGGAL|DATE)\.?\s*(?:MASUK|IN)|(?:GATE|DATE)\s*IN|MASUK)\b/i),
    ujung(/\b(?:(?:TGL|TANGGAL|DATE)\.?\s*(?:KELUAR|OUT)|(?:GATE|DATE)\s*OUT|KELUAR)\b/i),
  ));
}

/* Yang tertulis di lembar invoicenya: terms, berat kotor (G.W/T), berat
   tagih (C.W/T, Chargeable Weight), volume, lama storage, kontainer, muatan
   & kursnya. "C.WIT" / "G.W1T" = garis miring yang terbaca huruf. */
function bqUkuranTeks(teks) {
  const lembar = String(teks || "").replace(/\r/g, "");
  const kontainer = (lembar.match(/CONTAINER(?:[ \t]*NO\.?)?[ \t:.|]*([^\n|]{2,60})/i) || [])[1] || "";
  const k = bqKontainer(kontainer);
  const cbm = bqVolumeTeks(lembar);
  return {
    terms: lembar.split("\n").filter((l) => /incoterm|terms?\b|delivery/i.test(l)).map(bqTerms).find(Boolean) || "",
    kg: bqBeratTeks(lembar, "GROSS\\s*(?:W\\w*IGHT|WT)\\b|\\bG\\.?\\s?W[/I1L]?T?\\b\\.?|BERAT\\s*KOTOR"),
    tagih: bqBeratTeks(lembar, "CHARGE?ABLE\\s*(?:W\\w*IGHT|WT)\\b|\\bC\\.?\\s?W[/I1L]?T?\\b\\.?|BERAT\\s*TAGIH"),
    cbm,
    hari: bqHariTeks(lembar),
    kontainer: k.n,
    peti: k.ukuran,
    // Menyebut volume tanpa nomor kontainer = LCL
    muatan: /\bLCL\b/i.test(kontainer) ? "LCL" : /\bFCL\b/i.test(kontainer) || k.n ? "FCL" : cbm ? "LCL" : "",
    kurs: bqUkuranAngka((lembar.match(/(?:EXCHANGE\s*RATE|\bKURS)[\s:.|]*(?:IDR)?\s*(\d{2}[.,]\d{3}(?:[.,]\d+)?)/i) || [])[1]),
  };
}

/* ---------------- satuan tarif ---------------- */

const bqUdara = (k) => /^Air/.test(k.transaksi);
// Berat volume udara: P x L x T (cm) / 6000 = 166,67 kg per CBM; kurir / 5000 = 200 kg
const bqBeratVolume = (k) => (bqUdara(k) ? k.cbm * (/\b(?:DHL|FEDEX|UPS|TNT)\b/i.test(k.vendor) ? 200 : 1000 / 6) : 0);
/* Banyaknya satuan tarif sebuah kiriman (0 = ukurannya belum diketahui).
   dasar: "kiriman" | "kg" | "wm" | "kontainer", + "|hari" untuk storage. */
function bqSatuan(k, dasar) {
  const [satuan, hari] = dasar.split("|");
  const q = satuan === "kiriman" ? 1
    : satuan === "kontainer" ? k.kontainer
      : satuan === "wm" ? (k.cbm ? Math.max(k.cbm, k.kg / 1000, 1) : 0)
        : k.tagih || Math.max(k.kg, bqBeratVolume(k));
  return q * (hari ? k.hari : 1);
}
/* Dari mana banyaknya itu: "395 kg", "500 kg (volume 3 CBM)", "1 W/M
   (minimum; 0.260 CBM)", "2 × 40'", + " × 4 hari" */
function bqSatuanTeks(k, dasar) {
  const n = (x, d = 3) => angkaLokal(x, "en-US", { maximumFractionDigits: d });
  const cbm = `${bqVolumeRapi(k.cbm)} CBM`;
  const [satuan, hari] = dasar.split("|");
  const q = bqSatuan(k, satuan);
  let teks = tt("1 kiriman", "1 shipment");
  if (satuan === "kontainer") teks = `${n(q)} ${k.peti ? `× ${k.peti}'` : tt("kontainer", q > 1 ? "containers" : "container")}`;
  else if (satuan === "kg") {
    const asal = !k.tagih && q > k.kg ? tt(`volume ${cbm}`, `volume of ${cbm}`) : k.tagih && k.kg && k.kg !== k.tagih ? tt(`berat kotor ${n(k.kg, 1)} kg`, `gross ${n(k.kg, 1)} kg`) : "";
    teks = `${n(q, 1)} kg${asal ? ` (${asal})` : ""}`;
  } else if (satuan === "wm") {
    teks = q === k.cbm ? cbm : q === 1 ? `1 W/M (minimum; ${cbm})` : `${n(q)} ton (${cbm})`;
  }
  return hari ? `${teks} × ${bqHariAngka(k)} ${tt("hari", k.hari > 1 ? "days" : "day")}` : teks;
}
// "5", atau "± 5" bila lamanya diperkirakan dari jadwal (bqSimpanJadwal)
const bqHariAngka = (k) => (k.kira ? "± " : "") + angkaLokal(k.hari, "en-US");
// Cara tarif kirimannya dihitung: "udara" | "lcl" | "fcl" | "truk" | "" (muatan tidak diketahui)
function bqCara(transaksi, muatan) {
  if (transaksi === "Trucking") return "truk";
  if (/^Air/.test(transaksi)) return "udara";
  return /^Sea/.test(transaksi) && /^[FL]CL$/.test(muatan) ? muatan.toLowerCase() : "";
}

/* Kelas ukuran: patokan berat tarif udara (IATA) & rentang W/M LCL; FCL =
   ukuran petinya; Trucking = tujuannya. Hasil { kunci, teks } atau null
   bila belum diketahui. */
const BQ_KELAS = { udara: [45, 100, 300, 500, 1000], lcl: [1, 3, 5, 10, 15] };
function bqKelas(k, cara) {
  if (cara === "truk") return k.tujuan ? { kunci: pilihanKunci(k.tujuan), teks: k.tujuan } : null;
  if (cara === "fcl") return k.peti ? { kunci: k.peti, teks: `${k.peti}'` } : null;
  const batas = BQ_KELAS[cara];
  const q = batas ? bqSatuan(k, cara === "udara" ? "kg" : "wm") : 0;
  if (!q) return null;
  const i = batas.findIndex((b) => q <= b);
  const n = (x) => angkaLokal(x, "en-US");
  const satuan = cara === "udara" ? "kg" : "CBM";
  const teks = i === 0 ? tt(`sampai ${n(batas[0])} ${satuan}`, `up to ${n(batas[0])} ${satuan}`) : i < 0 ? tt(`di atas ${n(batas[batas.length - 1])} ${satuan}`, `over ${n(batas[batas.length - 1])} ${satuan}`) : `${n(batas[i - 1])}–${n(batas[i])} ${satuan}`;
  return { kunci: String(i), teks };
}

/* BL/AWB (Master & House) -> jadwalnya. Ukuran jadwal dihitung sekali, saat
   pertama dipakai: hanya jadwal yang ada invoicenya. */
function bqPetaJadwal(buku) {
  const peta = new Map();
  ["import", "export"].forEach((b) => ((buku && buku[b]) || []).forEach((s) => {
    const info = { s, buku: b, ukuran: null };
    // House lebih khusus daripada Master (satu Master bisa membawa beberapa kiriman)
    [s.masterBL, s.houseBL].forEach((no, i) => fundDaftarAwb(no).forEach((a) => {
      if (a.kunci.length >= 5 && (i || !peta.has(a.kunci))) peta.set(a.kunci, info);
    }));
  }));
  return peta;
}
function bqUkuranJadwal(info) {
  if (!info) return null;
  if (!info.ukuran) {
    const s = info.s;
    const jumlah = computeCustoms(s);
    const peti = bqKontainer(kontainerKiriman(s));
    const teks = muatanKiriman(s);
    const muatan = /LCL/i.test(teks) ? "LCL" : /FCL/i.test(teks) || peti.n ? "FCL" : "";
    info.ukuran = {
      id: String(s.id),
      kg: Number(jumlah.totalBruto) || 0,
      cbm: Number(jumlah.totalCbm) || 0,
      simpan: info.buku === "import" ? bqSimpanJadwal(s, s.transport === "udara" ? "udara" : muatan.toLowerCase()) : null,
      kontainer: peti.n,
      peti: peti.ukuran,
      muatan,
      negara: resolvePortCountry(info.buku === "export" ? s.destination : s.origin), // pemasok / pembelinya
      terms: bqTerms(s.incoterm),
      transaksi: `${s.transport === "udara" ? "Air" : "Sea"} ${info.buku === "export" ? "Export" : "Import"}`,
    };
  }
  return info.ukuran;
}

/* LAMA STORAGE IMPOR DIPERKIRAKAN DARI JADWALNYA, dipakai selama lamanya tidak
   tertulis di invoice maupun isian Pengajuan Dana. Dihitung hari yang DITAGIH
   (hari kalender, termasuk libur) sampai barang keluar -- In Factory, selain
   itu SPPB -- mulai:
     FCL    hari KEDUA setelah kapal sandar: hari pertama di lapangan
            penumpukan gratis (TPK Koja, tarif 1 Nov 2023)
     LCL    saat barang masuk gudang CFS, yaitu sesudah PLP & stripping
            (siapDiurusSesudahTiba, angka mesin prediksi); tanpa hari gratis
     udara  hari KETIGA setelah pesawat tiba: dua hari pertama gratis (PT JAS)
   Sedikitnya 1 hari. Kedatangan yang belum tercatat memakai ETA-nya. null =
   jadwalnya belum memuat tanggal keluar. */
const BQ_SIMPAN_GRATIS = { fcl: 1, lcl: 0, udara: 2 };
// Aturan itu untuk panel tanda tanya (halaman ini & Hitung Biaya)
const bqAturanStorageHtml = () => ckDaftar([
  tt("Jika Storage (hari) kosong, lamanya diperkirakan dari jadwal dengan BL/AWB yang sama dan diberi tanda ±.", "If Storage (days) is empty, it is estimated from the schedule with the same BL/AWB and marked ±."),
  tt("<b>FCL</b>: dihitung mulai hari kedua setelah kapal sandar. Hari pertama gratis.", "<b>FCL</b>: counted from the second day after the vessel berths. The first day is free."),
  tt("<b>LCL</b>: dihitung sejak barang masuk gudang CFS, sekitar 3 hari setelah kapal sandar.", "<b>LCL</b>: counted from the day the goods enter the CFS warehouse, about 3 days after the vessel berths."),
  tt("<b>Udara</b>: dihitung mulai hari ketiga setelah pesawat tiba. Dua hari pertama gratis.", "<b>Air</b>: counted from the third day after the flight arrives. The first two days are free."),
  tt("Dihitung sampai barang keluar (In Factory, atau SPPB), termasuk Sabtu, Minggu, dan hari libur.", "Counted until the goods leave (In Factory, or SPPB), including weekends and holidays."),
]);
function bqSimpanJadwal(s, cara) {
  const iso = (v) => String(v || "").slice(0, 10);
  const tiba = iso((kedatanganTercatat(s) || {}).date || s.etaUpdate || s.eta);
  const keluar = iso(s.factoryDate || milestoneDateOf(s, "sppb"));
  if (!tiba || !keluar || keluar < tiba) return null;
  const ctx = predictionContext(s);
  const masuk = cara === "lcl" ? siapDiurusSesudahTiba(tiba, configuredOpsDays(ctx), ctx) : tiba;
  const mulai = [addCalendarDaysISO(masuk, BQ_SIMPAN_GRATIS[cara] == null ? BQ_SIMPAN_GRATIS.fcl : BQ_SIMPAN_GRATIS[cara]), keluar].sort()[0];
  return { hari: calendarDaysBetweenISO(mulai, keluar) + 1, mulai, keluar };
}

/* Angka jadwal ber-BL/AWB itu, yang dipakai selama isian ukuran pengajuannya
   kosong -> petunjuk di dalam kotaknya ("Jadwal: 297", "Perkiraan: 5"). Udara:
   berat tagihnya. Beberapa kiriman sekaligus: tanpa petunjuk. */
function bqPetunjukUkuran(blAwb) {
  const cocok = fundJadwalDariAwb(blAwb);
  const u = cocok.length === 1 ? bqUkuranJadwal(cocok[0]) : { transaksi: "" };
  const teks = (v, cbm) => (v ? tt(`Jadwal: ${bqUkuranTulis("", 0, 1, v, cbm)}`, `Schedule: ${bqUkuranTulis("", 0, 1, v, cbm)}`) : "");
  return { beratKg: teks(bqUdara(u) ? bqSatuan(u, "kg") : u.kg), volumeCbm: teks(u.cbm, true), storageHari: u.simpan ? tt(`Perkiraan: ${u.simpan.hari}`, `Estimate: ${u.simpan.hari}`) : "" };
}

/* Ukuran yang tersimpan di Pengajuan Dana (isian Berat, Volume & Lama
   Storage). Beberapa BL/AWB: "0.494/2.853", urut seperti BL/AWB-nya; satu
   angka untuk semuanya dibagi rata. Beratnya: berat tagih di udara, berat
   kotor di laut. */
function bqUkuranPengajuan(p, ke, dari) {
  const nilai = (isian) => {
    const isi = String(p[isian] == null ? "" : p[isian]).split("/");
    const angka = bqUkuranAngka(isi[isi.length === 1 ? 0 : ke], isian === "volumeCbm");
    return isi.length === 1 && isian !== "storageHari" ? angka / dari : angka;
  };
  return { [/^Air/.test(p.transactionType) ? "tagih" : "kg"]: nilai("beratKg"), cbm: nilai("volumeCbm"), hari: nilai("storageHari") };
}
// Nilai satu bagian ditulis ke isian itu: ("0.494", ke 1, dari 2, 2.853) -> "0.494/2.853"; `cbm` = volume
function bqUkuranTulis(lama, ke, dari, nilai, cbm) {
  const isi = String(lama == null ? "" : lama).split("/");
  const semua = Array.from({ length: dari }, (_, i) => (i === ke ? (nilai ? String(Math.round(nilai * 1000) / 1000) : "") : (isi[i] || "").trim()));
  if (!semua.some(Boolean)) return "";
  return cbm ? bqVolumeRapi(semua.join("/")) : semua.join("/");
}

/* ---------------- invoice -> kiriman satu vendor ---------------- */

// Kelompok sebuah baris; Trucking: tipe mobilnya. `bq` = dipilih sendiri di halaman ini
function bqIdBaris(l, truk) {
  if (l.bq) return l.bq;
  if (truk && !String(l.desc || "").trim() && !l.mobil) return BQ_TRUK;
  const mobil = truk ? fundMobilBaris(l) : "";
  const id = mobil ? BQ_TRUK + mobil : bqKelompok(l.desc);
  return truk && id === "trucking" ? BQ_TRUK : id;
}

/* Kurir (paket & dokumen ekspres); selain itu forwarder / PPJK. Anak usaha
   forwarding-nya ("DHL Global Forwarding") bukan kurir. */
const BQ_RE_KURIR = /\b(?:DHL|FED ?EX|FEDERAL EXPRESS|UPS|TNT|ARAMEX|SF EXPRESS|JNE|JALUR NUGRAHA|J ?& ?T|SI ?CEPAT|TIKI|TITIPAN KILAT|POS INDONESIA|NINJA (?:VAN|XPRESS|EXPRESS)|LION PARCEL|ANTER ?AJA|WAHANA (?:PRESTASI|EXPRESS)|ID EXPRESS|PAXEL|GO ?SEND|GRAB ?EXPRESS|LALAMOVE|KURIR|COURIER)\b/i;
const bqKurir = (nama) => BQ_RE_KURIR.test(nama) && !/FORWARDING|SUPPLY CHAIN/i.test(nama);

/* Kelompok & BL/AWB tiap baris: [{ id, awb, diskon }]. DISKON -- baris diskon,
   atau pos bernilai minus -- masuk ke tagihan yang didiskonnya:
     1. yang dipilih sendiri, atau yang disebut namanya ("Fuel Surcharge
        Discount");
     2. kurir: ongkos freight BL/AWB itu, di baris mana pun diskonnya ditulis
        -- dulu diskon di bawah Fuel Surcharge mengurangi fuel-nya, dan harga
        per kg freight-nya masih harga sebelum diskon. Kecuali invoice yang
        tiap posnya diikuti diskonnya sendiri (DHL);
     3. selain itu pos di atasnya (diskon persen selalu: dihitung darinya). */
const BQ_RE_DISKON = /\b(?:DISC(?:OUNT)?S?|DISKON|POTONGAN|REBATE)\b/gi;
function bqKelompokBaris(lines, nilai, truk, vendor) {
  const diskon = lines.map((l, i) => barisDiskon(l) || nilai[i] < 0);
  const hasil = lines.map((l, i) => (diskon[i] ? null : { id: bqIdBaris(l, truk), awb: kunciAlnum(l.awb) }));
  let atas = -1;
  lines.forEach((l, i) => {
    if (!diskon[i]) {
      atas = i;
      return;
    }
    const awb = kunciAlnum(l.awb) || (atas < 0 ? "" : hasil[atas].awb);
    const pos = (id) => lines.findIndex((_, j) => !diskon[j] && hasil[j].id === id && (!awb || !hasil[j].awb || hasil[j].awb === awb));
    const sebut = bqKelompok(String(l.desc || "").replace(BQ_RE_DISKON, " "));
    const freight = pos("freight");
    let ke = pos(sebut);
    if (ke < 0) {
      const diskonPerPos = freight >= 0 && diskon[freight + 1] && !/FED ?EX|FEDERAL EXPRESS/i.test(vendor);
      ke = atas < 0 || (bqKurir(vendor) && l.discType !== "pct" && !diskonPerPos) ? (freight >= 0 ? freight : atas) : atas;
    }
    hasil[i] = { id: l.bq || (ke < 0 ? bqIdBaris(l, truk) : hasil[ke].id), awb: awb || (ke < 0 ? "" : hasil[ke].awb), diskon: true };
  });
  return hasil;
}

const bqVendorKunci = (payee) => fundVendorKunci(fundNamaVendorAlias(payee));

/* VENDOR YANG TIDAK DIBANDINGKAN: kurir yang hanya mengantar surat lokal, atau
   vendor yang sudah tidak dipakai. Diatur di halamannya (report_settings,
   banding-view.js); selama belum pernah diatur: JNE. Entri { nama } = tepat
   vendor itu; { nama, kata: true } = semua vendor yang namanya memuat kata itu,
   seperti Aturan No. Invoice ("JNE" mengenai PT JNE EXPRESS, tidak JNEXT);
   `juga` = nama lainnya. */
const BQ_KECUALI_AWAL = [{ nama: "JNE", kata: true, juga: ["JALUR NUGRAHA EKAKURIR"] }];
let bqKecuali = BQ_KECUALI_AWAL;
const bqKenaKecuali = (e, nama) => (e.kata ? [e.nama].concat(e.juga || []).some((x) => fundDocNoCocok(fundDocNoKata(nama), fundDocNoKata(x))) : bqVendorKunci(e.nama) === bqVendorKunci(nama));
const bqDikecualikan = (nama) => bqKecuali.some((e) => bqKenaKecuali(e, nama));
const bqBukanVendor = (p) => danaJenisBilling(p.expenseType) || p.expenseType === "Tax Advance" || !Array.isArray(p.lines) || !p.lines.length;

/* Bagian-bagian sebuah invoice: satu per kiriman ({ kunci, teks, jadwal }).
   Master & House jadwal yang sama = satu kiriman; Trucking menyebut nomor
   DO, bukan BL/AWB -- satu bagian utuh. Tanpa BL/AWB: kiriman sendiri
   (`row.kiriman` menyatukan quotation satu vendor yang diunggah bersama). */
function bqBagian(p, row, peta) {
  const awb = fundDaftarAwb(p.blAwb);
  if (!awb.length || fundTanpaPecahAwb(p)) return [{ kunci: awb.length ? "do:" + kunciAlnum(p.blAwb) : row.kiriman || "inv:" + row.id, teks: String(p.blAwb || "").trim(), awb: new Set(), jadwal: null }];
  const hasil = new Map();
  awb.forEach((a) => {
    const jadwal = bqUkuranJadwal(peta.get(a.kunci));
    const kunci = jadwal ? "id:" + jadwal.id : "bl:" + a.kunci;
    const ada = hasil.get(kunci) || { kunci, teks: a.teks, awb: new Set(), jadwal };
    ada.awb.add(a.kunci);
    hasil.set(kunci, ada);
  });
  return [...hasil.values()];
}

/* Baris-baris pengajuan ({ id, doc_number, doc_date, payload, ukuran? }) ->
   kiriman per vendor. `ukuran` = dari teks invoice yang diunggah. Kiriman:
     { kunci, vendor, vendorKunci, blAwb, tanggal, transaksi, terms, muatan,
       kg, tagih, cbm, kontainer, peti, hari, tujuan, negara, kursInvoice, jadwal,
       kira: { mulai, keluar } bila `hari` diperkirakan dari jadwalnya,
       invoice: [{ id, nomor, surat, tanggal, hanyaStorage, ke, dari }],
       tagihan: Map(id -> { nilai, rit?, baris: [{ desc, nilai, invoice, diskon?, rit?, vendorLain? }] }),
       storage: "termasuk" | "terpisah" | "" } */
function bqSusunKiriman(rows, konteks) {
  const { peta, kurs } = konteks;
  const semua = new Map();
  let tanpaKurs = 0;
  (rows || []).forEach((row) => {
    const p = row.payload || {};
    if (bqBukanVendor(p) || !String(p.payee || "").trim()) return;
    const tanggal = String(p.invoiceDate || row.doc_date || "").slice(0, 10);
    const faktor = lapKursUntuk(kurs, String(p.currency || "IDR").toUpperCase(), tanggal);
    if (!faktor) {
      tanpaKurs++;
      return;
    }
    const nilai = fundLineValues(p.lines);
    const bagian = bqBagian(p, row, peta);
    const dasar = { id: row.id, nomor: String(p.invoiceNo || "").trim(), surat: row.doc_number || "", tanggal };
    const truk = fundTanpaPecahAwb(p);
    const baris = bqKelompokBaris(p.lines, nilai, truk, p.payee)
      .map((b, i) => Object.assign(b, { desc: String(p.lines[i].desc || "").trim(), nilai: nilai[i] * faktor, rit: b.diskon ? 0 : fundRitBaris(p.lines[i]) }))
      .filter((b) => b.nilai);
    const berisi = baris.filter((b) => !(BQ_PER_ID.get(b.id) || {}).abaikan);
    if (!berisi.length) return;
    dasar.hanyaStorage = berisi.every((b) => b.id === "storage");
    const vendorKunci = bqVendorKunci(p.payee);
    bagian.forEach((g, ke) => {
      const invoice = Object.assign({ ke, dari: bagian.length }, dasar);
      const kunci = `${g.kunci}|${vendorKunci}`;
      let k = semua.get(kunci);
      if (!k) {
        k = { kunci, kiriman: g.kunci, vendor: fundNamaLaporan(p.payee), vendorKunci, blAwb: g.teks, tanggal: "", transaksi: "", terms: "", muatan: "", kg: 0, tagih: 0, cbm: 0, kontainer: 0, peti: "", hari: 0, tujuan: "", negara: "", kursInvoice: 0, jadwal: g.jadwal, invoice: [], tagihan: new Map(), storage: "" };
        semua.set(kunci, k);
      }
      const isi = (x) => Object.fromEntries(Object.entries(x || {}).filter(([, v]) => v));
      const u = Object.assign(bqUkuranPengajuan(p, ke, bagian.length), isi(row.ukuran));
      k.invoice.push(invoice);
      if (tanggal > k.tanggal) k.tanggal = tanggal;
      k.transaksi = k.transaksi || fundJenisTransaksiBaku(p.transactionType) || "";
      k.terms = k.terms || bqTerms(p.incoterm) || u.terms || "";
      ["muatan", "kg", "tagih", "cbm", "kontainer", "peti", "hari"].forEach((f) => (k[f] = k[f] || u[f] || k[f]));
      k.kursInvoice = k.kursInvoice || u.kurs || lapKursUntuk(kurs, "USD", tanggal);
      if (truk) k.tujuan = k.tujuan || String(p.customer || "").trim();
      berisi.forEach((b) => {
        const milik = g.awb.has(b.awb);
        if (!milik && bagian.some((x) => x.awb.has(b.awb))) return; // baris BL/AWB lain
        const v = milik ? b.nilai : b.nilai / bagian.length;
        const pos = k.tagihan.get(b.id) || { nilai: 0, baris: [] };
        pos.nilai += v;
        const x = { desc: b.desc, nilai: v, invoice, diskon: b.diskon };
        if (b.id.startsWith(BQ_TRUK)) pos.rit = (pos.rit || 0) + (x.rit = b.rit);
        pos.baris.push(x);
        k.tagihan.set(b.id, pos);
        if (b.id === "storage" && k.storage !== "termasuk") k.storage = invoice.hanyaStorage ? "terpisah" : "termasuk";
      });
    });
  });
  const hasil = [...semua.values()].filter((k) => k.tagihan.size);
  // Yang tertulis di invoice-invoicenya menang; jadwalnya hanya mengisi yang kosong
  hasil.forEach((k) => ["transaksi", "terms", "muatan", "kg", "cbm", "kontainer", "peti", "negara"].forEach((f) => (k[f] = k[f] || (k.jadwal && k.jadwal[f]) || k[f])));
  bqTempelStorage(hasil);
  hasil.filter((k) => !k.hari && k.jadwal && k.jadwal.simpan).forEach((k) => Object.assign(k, { hari: k.jadwal.simpan.hari, kira: k.jadwal.simpan }));
  return { kiriman: hasil, tanpaKurs };
}

/* Storage yang ditagih VENDOR LAIN (gudang bandara, TPS) untuk BL/AWB yang
   sama ikut di kiriman forwarder-nya -- yang tagihan bukan storage-nya
   paling besar -- supaya biaya kirimannya lengkap. */
function bqTempelStorage(daftar) {
  const perKiriman = new Map();
  daftar.forEach((k) => perKiriman.set(k.kiriman, (perKiriman.get(k.kiriman) || []).concat(k)));
  perKiriman.forEach((grup) => {
    if (grup.length < 2) return;
    const utama = grup.filter((k) => !bqHanyaStorage(k)).sort((a, b) => bqJumlah(b) - bqJumlah(a))[0];
    if (utama) grup.filter((k) => k !== utama && bqHanyaStorage(k)).forEach((k) => bqTambahStorage(utama, k));
  });
}
function bqTambahStorage(k, dari) {
  const pos = k.tagihan.get("storage") || { nilai: 0, baris: [] };
  const lain = dari.tagihan.get("storage");
  pos.nilai += lain.nilai;
  pos.baris = pos.baris.concat(lain.baris.map((b) => (dari.vendorKunci === k.vendorKunci ? b : Object.assign({ vendorLain: dari.vendor }, b))));
  k.tagihan.set("storage", pos);
  k.storage = k.storage || "terpisah";
  if (dari.hari && (!k.hari || (k.kira && !dari.kira))) Object.assign(k, { hari: dari.hari, kira: dari.kira });
}
/* Invoice yang diunggah tanpa storage, padahal storage BL/AWB-nya sudah
   diinput sendiri (vendor mana pun): ikut dihitung sebagai "terpisah". */
function bqLengkapiStorage(unggahan, riwayat) {
  unggahan.filter((k) => !k.storage && !bqHanyaStorage(k)).forEach((k) => {
    const nomor = new Set(k.invoice.map((x) => danaNomorKunci(x.nomor)));
    riwayat.filter((r) => r.kiriman === k.kiriman && bqHanyaStorage(r) && !r.invoice.some((x) => nomor.has(danaNomorKunci(x.nomor)))).forEach((r) => bqTambahStorage(k, r));
  });
}
const bqHanyaStorage = (k) => k.tagihan.size === 1 && k.tagihan.has("storage");
// Jumlah tagihan sebuah kiriman, tanpa storage kecuali diminta
const bqJumlah = (k, dengan) => [...k.tagihan].reduce((n, [id, pos]) => n + (id === "storage" && !dengan ? 0 : pos.nilai), 0);

/* ---------------- membandingkan ---------------- */

const BQ_SETARA = 0.05; // beda di bawah 5% dianggap sama
const BQ_LAZIM = 0.5; // ditagih di sedikitnya separuh kiriman = tagihan yang biasa ada
const bqArah = (x) => (x == null ? "" : x > BQ_SETARA ? "mahal" : x < -BQ_SETARA ? "murah" : "setara");

/* Kiriman yang setara dengan saringannya; `subjek` (boleh null) sendiri --
   vendor & BL/AWB atau nomor invoice yang sama -- tidak ikut. atur: { transaksi, terms, muatan, tujuan, sejak, mata }
   -- yang kosong tidak menyaring. `kurang` = yang ukurannya belum lengkap:
   { k, isian: [isian Pengajuan Dana yang perlu diisi] }. */
function bqSetara(semua, subjek, atur) {
  const nomor = new Set(subjek ? subjek.invoice.map((x) => danaNomorKunci(x.nomor)).filter(Boolean) : []);
  let tanpaTerms = 0;
  const setara = semua.filter((k) => {
    if (subjek && (k.kunci === subjek.kunci || (k.vendorKunci === subjek.vendorKunci && k.invoice.some((x) => nomor.has(danaNomorKunci(x.nomor)))))) return false;
    if (atur.transaksi && k.transaksi !== atur.transaksi) return false;
    if (atur.sejak && k.tanggal < atur.sejak) return false;
    // Muatan yang belum tercatat di jadwalnya tetap ikut; yang jelas berbeda tidak
    if (atur.muatan && k.muatan && k.muatan !== atur.muatan) return false;
    if (atur.tujuan && pilihanKunci(k.tujuan) !== atur.tujuan) return false;
    if (atur.mata === "USD" && !k.kursInvoice) return false;
    if (atur.terms && !k.terms) tanpaTerms++;
    return !atur.terms || k.terms === atur.terms;
  });
  const cara = bqCara(atur.transaksi, atur.muatan);
  const kurang = setara.map((k) => ({ k, isian: bqUkuranKurang(k, cara) })).filter((x) => x.isian.length);
  return { setara, tanpaTerms, cara, kurang };
}
function bqUkuranKurang(k, cara) {
  if (cara === "truk") return k.tagihan.has(BQ_TRUK) ? ["mobil"] : [];
  const utama = { udara: ["kg", "beratKg"], lcl: ["wm", "volumeCbm"], fcl: ["kontainer", "kontainer"] }[cara];
  if (!utama) return [];
  return [!bqSatuan(k, utama[0]) && utama[1], k.tagihan.has("storage") && !k.hari && "storageHari"].filter(Boolean);
}

/* Satuan harga sebuah tagihan (bqSatuan). `pilihan` = yang dipilih pengguna.
   Otomatis: menurut tarifnya, selama ada pembanding yang ukurannya diketahui;
   storage per hari bila lamanya diketahui di invoice ini & di sedikitnya
   separuh pembandingnya. */
function bqDasar(id, subjek, setara, cara, pilihan) {
  if (id.startsWith(BQ_TRUK)) return "rit";
  if (pilihan[id]) return pilihan[id];
  const aturan = BQ_PER_ID.get(id) || {};
  const dasar = aturan.per && aturan.per[cara];
  if (!dasar) return "kiriman";
  const ada = setara.filter((k) => k.tagihan.has(id));
  const tahu = (d) => ada.filter((k) => bqSatuan(k, d)).length;
  const harian = `${dasar}|hari`;
  if (aturan.harian && (!subjek || bqSatuan(subjek, harian)) && tahu(harian) && tahu(harian) >= ada.length / 2) return harian;
  return tahu(dasar) || !ada.length ? dasar : "kiriman";
}

/* Perbandingan lengkap. Hasil:
     vendor  [{ kunci, nama, kiriman, ini, tanpa, dengan, layak, storage }] forwarder
             dulu, kurir di kanannya; masing-masing termurah dulu (tanpa
             invoice: yang kirimannya terbanyak dulu)
     kelas   kelas ukuran / tujuan invoice ini (bqKelas); utamakan = dipakai (aturan 5)
     baris   [{ id, dasar, subjek, kali, patokan, selisih, sel: Map(vendor -> { nilai, n, dari, titik, bedaUkuran, dihitung }), termurah, lazim }]
             subjek / patokan / nilai = harga satuan; kali = banyak satuan invoice ini
     total   { tanpa, dengan }: { subjek, lain, n, dari, selisih } */
function bqBandingkan(semua, invoiceIni, atur, pilihan = {}) {
  // Transaksi & muatan yang tidak tertulis di invoicenya: yang dipilih di saringan
  const subjek = invoiceIni && Object.assign({}, invoiceIni, { transaksi: invoiceIni.transaksi || atur.transaksi, muatan: invoiceIni.muatan || atur.muatan });
  const lolos = bqSetara(semua, subjek, atur);
  const { setara, cara } = lolos;
  const kelas = subjek ? bqKelas(subjek, cara) : null;
  const utamakan = !!kelas && atur.kelas !== "semua";
  const sekelas = new Set(utamakan ? setara.filter((k) => (bqKelas(k, cara) || {}).kunci === kelas.kunci) : []);
  const kurs = (k) => (atur.mata === "USD" ? k.kursInvoice || Infinity : 1);
  const perVendor = new Map();
  setara.forEach((k) => {
    const v = perVendor.get(k.vendorKunci) || { kunci: k.vendorKunci, nama: k.vendor, kiriman: [], ini: !!subjek && k.vendorKunci === subjek.vendorKunci };
    v.kiriman.push(k);
    perVendor.set(k.vendorKunci, v);
  });
  const vendor = [...perVendor.values()];
  vendor.forEach((v) => v.kiriman.sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1)));

  const id = new Set(subjek ? subjek.tagihan.keys() : []);
  setara.forEach((k) => k.tagihan.forEach((_, x) => id.add(x)));
  const kali = (k, x, dasar) => (dasar === "rit" ? (k.tagihan.get(x) || {}).rit || 0 : bqSatuan(k, dasar));
  const harga = (k, x, dasar) => {
    const q = kali(k, x, dasar);
    return k.tagihan.has(x) && q ? k.tagihan.get(x).nilai / kurs(k) / q : null;
  };
  const baris = [...id].sort(bqUrutTagihan).map((x) => {
    const dasar = bqDasar(x, subjek, setara, cara, pilihan);
    const ikutUkuran = utamakan && bqIkutUkuran(x);
    const sel = new Map();
    // Mobil yang tipenya belum diisi tidak dibandingkan dengan apa pun
    if (x !== BQ_TRUK) vendor.forEach((v) => {
      const semuaTitik = v.kiriman.map((k) => ({ k, nilai: harga(k, x, dasar) })).filter((o) => o.nilai != null);
      const seukuran = ikutUkuran ? semuaTitik.filter((o) => sekelas.has(o.k)) : semuaTitik;
      const titik = seukuran.length ? seukuran : semuaTitik;
      if (!titik.length) return;
      const nilai = atur.angka === "terakhir" ? titik[0].nilai : lapMedian(titik.map((o) => o.nilai));
      sel.set(v.kunci, { nilai, n: titik.length, dari: v.kiriman.length, titik, bedaUkuran: titik !== seukuran });
    });
    // Yang beda ukuran / tujuan hanya jadi patokan bila tidak ada vendor yang sekelas
    const adaSekelas = [...sel.values()].some((s) => !s.bedaUkuran);
    sel.forEach((s) => (s.dihitung = !s.bedaUkuran || !adaSekelas));
    const angka = [...sel].filter(([, s]) => s.dihitung).map(([kunci, s]) => ({ kunci, nilai: s.nilai }));
    const patokan = angka.length ? lapMedian(angka.map((a) => a.nilai)) : null;
    const milik = subjek && x !== BQ_TRUK ? harga(subjek, x, dasar) : null;
    return {
      id: x, dasar, sel, patokan, subjek: milik,
      kali: subjek ? kali(subjek, x, dasar) : 0,
      selisih: milik != null && patokan ? milik / patokan - 1 : null,
      termurah: angka.length > 1 ? angka.reduce((a, b) => (b.nilai < a.nilai ? b : a)).kunci : "",
      lazim: setara.length > 1 && setara.filter((k) => k.tagihan.has(x)).length / setara.length >= BQ_LAZIM,
    };
  }).filter((b) => (subjek ? subjek.tagihan.has(b.id) || (b.lazim && b.sel.size) : b.sel.size));

  // Total dari tagihan yang ada di kedua sisi saja (aturan 7), untuk ukuran kiriman ini
  const bersama = (nilaiLain, dengan) => {
    const r = { subjek: 0, lain: 0, n: 0, dari: 0 };
    baris.forEach((b) => {
      if (!subjek.tagihan.has(b.id) || (b.id === "storage" && !dengan)) return;
      r.dari++;
      const v = b.subjek == null ? null : nilaiLain(b);
      if (v == null) return;
      r.n++;
      r.subjek += b.subjek * b.kali;
      r.lain += v * b.kali;
    });
    r.selisih = r.n && r.subjek ? r.lain / r.subjek - 1 : null;
    return r;
  };
  // Invoice storage saja: yang diperingkat storage-nya
  const acuan = subjek && bqHanyaStorage(subjek) ? "dengan" : "tanpa";
  if (subjek) {
    const jumlahSubjek = bqJumlah(subjek, acuan === "dengan") / kurs(subjek);
    vendor.forEach((v) => {
      const nilai = (b) => (b.sel.has(v.kunci) && b.sel.get(v.kunci).dihitung ? b.sel.get(v.kunci).nilai : null);
      v.tanpa = bersama(nilai, false);
      v.dengan = bersama(nilai, true);
      // Yang dibandingkan sedikitnya 60% nilai invoicenya: baru layak disebut termurah
      v.layak = jumlahSubjek > 0 && v[acuan].subjek / jumlahSubjek >= 0.6;
    });
    vendor.sort((a, b) => b.layak - a.layak || (a[acuan].selisih == null) - (b[acuan].selisih == null) || a[acuan].selisih - b[acuan].selisih);
  } else vendor.sort((a, b) => b.kiriman.length - a.kiriman.length);
  const termurah = vendor.find((v) => v.layak) || null;
  vendor.sort((a, b) => bqKurir(a.nama) - bqKurir(b.nama));
  vendor.forEach((v) => {
    v.storage = { termasuk: 0, terpisah: 0, tanpa: 0 };
    v.kiriman.forEach((k) => v.storage[k.storage || "tanpa"]++);
  });
  const patokan = (dengan) => (subjek ? bersama((b) => b.patokan, dengan) : null);
  return Object.assign({ vendor, baris, acuan, subjek, kelas, utamakan, kurs, total: { tanpa: patokan(false), dengan: patokan(true) }, termurah }, lolos);
}

// Vendor termurah yang memang berbeda (BQ_SETARA): dari invoice ini, atau dari nilai tengahnya bila tanpa invoice
function bqTermurah(b, h) {
  const s = b.sel.get(b.termurah);
  const terhadap = h.subjek ? b.subjek : b.patokan;
  return s && (h.subjek && !terhadap || bqArah(s.nilai / terhadap - 1) === "murah") ? b.termurah : "";
}

/* ---------------- invoice yang diunggah ---------------- */

/* Hasil baca invoice (danaBacaBerkasBanyak) / ketikan -> bentuk baris
   pengajuan, supaya lewat hitungan yang persis sama. Jenis transaksi yang
   tidak tertulis mengikuti saringannya. */
function bqBarisUnggahan(u, transaksi) {
  return {
    id: u.id,
    doc_number: "",
    doc_date: u.invoiceDate,
    kiriman: "unggah:" + bqVendorKunci(u.payee),
    ukuran: u.ukuran,
    payload: {
      payee: u.payee, invoiceNo: u.invoiceNo, invoiceDate: u.invoiceDate, blAwb: u.blAwb, transactionType: u.transactionType || transaksi,
      customer: u.customer, currency: u.currency, expenseType: "Freight", incoterm: u.ukuran.terms, lines: u.lines,
    },
  };
}
