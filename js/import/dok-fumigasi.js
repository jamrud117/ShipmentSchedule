"use strict";

/* ==================================================================
   DRAFT ISPM#15 & SERTIFIKAT FUMIGASI -- bahan Cek ISPM & Cek Fumigasi
   (aturannya js/features/cek-fumigasi.js).

   Word (.doc, .docx), Excel (.xls, .xlsx) maupun PDF dijadikan satu bentuk
   dulu: LEMBAR berisi baris-baris bersel, tiap sel dengan letaknya
     [{ nama, baris: [{ sel: [{ teks, x0, x1, dari }] }] }]
   (x0, x1 dalam twip; dari = sel gabungan yang isinya ada di sel atasnya).

   SUSUNAN BEBAS. Tiap perusahaan fumigasi punya formulirnya sendiri, dan
   satu formulir pun berubah-ubah barisnya. Jadi isian tidak dicari di
   alamat sel atau nomor baris tertentu, melainkan lewat LABEL-nya
   (DF_LABEL: Inggris & Indonesia, dengan sebutan yang lazim), lalu nilainya
   diambil dari letaknya terhadap label itu (dfIsi):
     - sesudah titik dua di sel yang sama, dan baris-baris di bawahnya;
     - di sel sebelah kanannya, berikut baris lanjutan yang kolom labelnya
       kosong;
     - di sel bawahnya (kotak formulir, atau tabel berjudul kolom).
   Isian yang bentuknya khas -- nomor kontainer, HS Code, berat, tanda IPPC,
   nomor AFAS -- masih dicari di seluruh teks bila labelnya tidak ada.

   Yang disembunyikan pembuatnya (baris, kolom & lembar Excel, teks Word)
   dan yang di luar area cetak tidak dibaca: itu sisa kiriman sebelumnya.

   Hasil dfUrai sama bentuknya dengan dkUrai (dok-angkut.js):
     { jenis: "ISPM" | "FUMIGASI", nama, f: { isian: { v, s, r } } }
================================================================== */

/* ---------------- berkas -> lembar ---------------- */

const DF_TWIP = 15; // twip per piksel (lebar kolom Excel) -- satu satuan dengan Word
// Spasi khusus, titik dua lebar & garis pengisi formulir ("........", "______")
const dfRapi = (s) => String(s == null ? "" : s).replace(/[\u00a0\u2007\u202f]/g, " ").replace(/\uFF1A/g, ":").replace(/\.{4,}|\u2026+|_{2,}/g, "   ");

function dfLembarExcel(wb) {
  const buku = wb.Workbook || {};
  const semua = (wb.SheetNames || [])
    .map((n, i) => {
      const ws = wb.Sheets[n];
      const info = (buku.Sheets || [])[i];
      if (!ws || !ws["!ref"] || (info && info.Hidden)) return null;
      const area = dfAreaCetak(buku, i);
      let baris = dfBarisExcel(ws, area);
      if (area.length && !baris.length) baris = dfBarisExcel(ws, []);
      return baris.length ? { nama: n, baris } : null;
    })
    .filter(Boolean);
  // Nama lembarnya hanya disebut bila ada beberapa
  if (semua.length === 1) semua[0].nama = "";
  return semua;
}
function dfAreaCetak(buku, i) {
  const n = (buku.Names || []).find((x) => x && x.Name === "_xlnm.Print_Area" && x.Sheet === i);
  return [...String((n && n.Ref) || "").matchAll(/\$?([A-Z]{1,3})\$?(\d+):\$?([A-Z]{1,3})\$?(\d+)/g)].map((m) => XLSX.utils.decode_range(`${m[1]}${m[2]}:${m[3]}${m[4]}`));
}
// Tanggal Excel ditulis ISO: bentuk tampilannya (12/28/26, 28/12/26) bisa terbaca terbalik
function dfTeksExcel(c, buku1904) {
  if (!c || c.v == null || c.t === "e" || c.t === "z" || c.t === "b") return "";
  if (c.t === "n" && c.z && XLSX.SSF.is_date(c.z)) {
    const d = XLSX.SSF.parse_date_code(c.v, { date1904: buku1904 });
    if (d && d.y > 1990) return `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;
  }
  return dfRapi(c.t === "s" ? c.v : c.w || c.v);
}
function dfBarisExcel(ws, area) {
  const r = XLSX.utils.decode_range(ws["!ref"]);
  const kolom = ws["!cols"] || [];
  const lebar = (c) => (kolom[c] && kolom[c].hidden ? 0 : Math.round((kolom[c] && kolom[c].wpx) || 64) * DF_TWIP);
  const akhirKolom = Math.min(r.e.c, 200);
  const x = [0];
  for (let c = 0; c <= akhirKolom; c++) x.push(x[c] + lebar(c));
  const dalam = (b, k) => !area.length || area.some((a) => b >= a.s.r && b <= a.e.r && k >= a.s.c && k <= a.e.c);
  const gabung = new Map(); // "baris:kolom" -> { m, sel }
  (ws["!merges"] || []).forEach((m) => {
    for (let b = m.s.r; b <= m.e.r; b++) gabung.set(`${b}:${m.s.c}`, m);
  });
  const isiGabung = new Map();
  const baris = [];
  for (let b = r.s.r; b <= Math.min(r.e.r, 3000); b++) {
    if (((ws["!rows"] || [])[b] || {}).hidden) continue;
    const sel = [];
    for (let k = r.s.c; k <= akhirKolom; k++) {
      if (!lebar(k) || !dalam(b, k)) continue;
      const m = gabung.get(`${b}:${k}`);
      const x1 = m ? x[Math.min(m.e.c, akhirKolom) + 1] : x[k + 1];
      if (m && b > m.s.r) {
        if (isiGabung.has(m)) sel.push({ teks: "", x0: x[k], x1, dari: isiGabung.get(m) });
        continue;
      }
      const alamat = XLSX.utils.encode_cell({ r: b, c: k });
      const teks = dfTeksExcel(ws[alamat]);
      if (!teks.trim()) continue;
      const s = { teks, x0: x[k], x1, alamat };
      if (m) isiGabung.set(m, s);
      sel.push(s);
    }
    baris.push({ sel });
  }
  while (baris.length && !baris[baris.length - 1].sel.length) baris.pop();
  return baris;
}
/* PDF (dkBacaPdf): sel per baris, titik -> twip. Halamannya disambung jadi
   satu lembar -- tabel bisa terpotong tepat di antara label & nilainya. */
function dfLembarPdf(doc) {
  const baris = [];
  doc.halaman.forEach((h) =>
    h.sel.forEach((c) => {
      const b = baris[baris.length - 1];
      const sel = { teks: dfRapi(c.teks), x0: c.x0 * 20, x1: c.x1 * 20 };
      if (b && b.hal === h.no && b.no === c.baris) b.sel.push(sel);
      else baris.push({ hal: h.no, no: c.baris, sel: [sel] });
    }),
  );
  return [{ nama: "", baris }];
}

const dfBerkasWord = (f) => /\.docx?$/i.test((f && f.name) || "");
const dfCache = new WeakMap();
/* Berkas -> { nama, lembar, teks, kosong }. Dibaca sekali per berkas:
   pengenalan jenisnya dan pembacaan isinya memakai hasil yang sama. */
function dfBaca(file) {
  if (dfCache.has(file)) return dfCache.get(file);
  const janji = (async () => {
    let lembar;
    if (cekPdf(file)) lembar = dfLembarPdf(await dkBacaPdf(file));
    else {
      await ensureXLSX();
      const buf = await file.arrayBuffer();
      lembar = dfBerkasWord(file) ? [{ nama: "", baris: bacaWord(buf) }] : dfLembarExcel(bacaExcel(buf, EximEngine.XLSX_READ_OPTS));
    }
    return dfDokumen(lembar, file.name);
  })();
  dfCache.set(file, janji);
  janji.catch(() => dfCache.delete(file));
  return janji;
}
const dfTeks = (lembar) => lembar.map((l) => l.baris.map((b) => b.sel.map((c) => dfRapi(c.teks).replace(/\n/g, " ").trim()).filter(Boolean).join("  ")).join("\n")).join("\n\n");
function dfDokumen(lembar, nama) {
  lembar.forEach((l) => (l.baris = dfSambungLabel(l.baris)));
  const teks = dfTeks(lembar);
  return { nama: nama || "", lembar, teks, kosong: !teks.trim() };
}

/* ---------------- jenis ---------------- */

/* "ISPM" / "FUMIGASI" / "". Judulnya dulu ("ISPM#15 MB FUMIGATION
   CERTIFICATE" = ISPM: sertifikat kemasan kayu yang perlakuannya fumigasi),
   lalu isinya. Tanpa judul sertifikat bukan keduanya: B/L & CIPL juga bisa
   menyebut kemasan yang sudah difumigasi. */
const DF_RE_ISPM = /\bISPM\s*(?:NO\.?|#|-|NUMBER)?\s*15\b/i;
const DF_RE_JUDUL = /\b(?:CERTIFICATE|SERTIFIKAT|SURAT\s+KETERANGAN|STATEMENT|DECLARATION)\b/i;
const DF_RE_PERLAKUAN = /\b(?:FUMIGA\w+|HEAT\s+TREATMENT|TREATMENT|PERLAKUAN\s+PANAS)\b/i;
function dfJenis(teks) {
  const baris = String(teks || "").split("\n").map((x) => x.trim()).filter(Boolean);
  const awal = baris.slice(0, 16);
  const judul = awal.filter((x, i) => x.length <= 110 && !/:\s*\S/.test(x) && DF_RE_JUDUL.test(`${x} ${awal[i + 1] || ""}`) && (DF_RE_ISPM.test(`${x} ${awal[i + 1] || ""}`) || DF_RE_PERLAKUAN.test(`${x} ${awal[i + 1] || ""}`)));
  if (!judul.length) return "";
  const isi = baris.join("\n");
  if (/CERTIFICATE\s+OF\s+ORIGIN|BILL\s+OF\s+LADING|COMMERCIAL\s+INVOICE/i.test(awal.join("\n"))) return "";
  if (judul.some((x) => DF_RE_ISPM.test(x))) return "ISPM";
  // Judul umum ("HEAT TREATMENT CERTIFICATE", "TREATMENT CERTIFICATE"): ISPM bila isinya tentang kemasan kayu
  if (/\bAFAS\b|TARGET\s+OF\s+(?:THE\s+)?FUMIGATION|FINAL\s+TLV/i.test(isi)) return "FUMIGASI";
  if (DF_RE_ISPM.test(isi) && /TYPE\s+OF\s+WOOD|JENIS\s+KEMASAN|WOOD(?:EN)?\s+PACK\w*\s*(?:MATERIAL)?\s*:|\bIPPC\b|HEAT\s+TREATMENT/i.test(isi)) return "ISPM";
  if (/FUMIGA/i.test(isi)) return "FUMIGASI";
  return DF_RE_ISPM.test(isi) || /HEAT\s+TREATMENT|PERLAKUAN\s+PANAS/i.test(isi) ? "ISPM" : "";
}

/* Sertifikat di dalam satu berkas: { ISPM: [lembar], FUMIGASI: [lembar] }.
   Biasanya satu. Keduanya bila digabung (dua lembar Excel, satu PDF): lembar
   atau halaman yang berjudul & berisian lengkap memulai sertifikatnya,
   lampiran sesudahnya ikut. */
function dfSertifikat(doc) {
  const satuan = doc.lembar.flatMap((l) => {
    const halaman = [...new Set(l.baris.map((b) => b.hal))];
    return halaman.length > 1 ? halaman.map((h) => ({ nama: l.nama, baris: l.baris.filter((b) => b.hal === h) })) : l;
  });
  const lengkap = (l) => {
    const kunci = new Set(l.baris.flatMap((b) => b.sel.flatMap((c) => dfGaris(c).flat().map((p) => p.kunci))));
    return (kunci.has("shipper") || kunci.has("consignee")) && ["tanggal", "tempat", "dosis", "lama", "perlakuan", "fumigan"].filter((k) => kunci.has(k)).length > 1;
  };
  const hasil = {};
  const awal = []; // sebelum sertifikat pertamanya (kop, lembar isian)
  let jenis = "";
  satuan.forEach((l) => {
    const j = dfJenis(dfTeks([l]));
    if (j && (!jenis || lengkap(l))) jenis = j;
    (jenis ? (hasil[jenis] = hasil[jenis] || awal.splice(0)) : awal).push(l);
  });
  return hasil;
}
/* Jenis berkas Word / Excel. Buku kerja yang punya lembar Commercial Invoice
   adalah CIPL, walaupun sertifikatnya ikut dilampirkan. */
function dfJenisBerkas(doc) {
  if (doc.lembar.some((l) => /COMMERCIAL\s+INVOICE/i.test(dfTeks([{ baris: l.baris.slice(0, 16) }])))) return "";
  return Object.keys(dfSertifikat(doc))[0] || "";
}

/* ---------------- label ---------------- */

/* Kata yang berarti sama disamakan dulu, supaya kamus labelnya pendek:
   "Nomor Sertifikat", "Certificate No.", "CERT. NUMBER" -> "cert no" */
const DF_SAMA = [
  [/\bispm\s*(?:no|#|-|number)?\s*15\b/g, "ispm15"],
  [/\bpeti kemas\b|\b(?:containers?|kontainer|cont|cntr|ctnr)\b/g, "container"],
  [/\b(?:numbers?|nomor|nomer|nos|nr|num)\b|#/g, "no"],
  [/\b(?:certificates?|sertifikat|certs)\b/g, "cert"],
  [/\b(?:seals?|segel)\b/g, "seal"],
  [/\bfumigasi\b/g, "fumigation"],
  [/\b(?:wt|berat)\b/g, "weight"],
  [/\b(?:temperatures?|temperatur|suhu)\b/g, "temp"],
  [/\b(?:dosage|dosis|doses)\b/g, "dose"],
  [/\b(?:tanggal|tgl)\b/g, "date"],
  [/\b(?:locations?|tempat|lokasi|site)\b/g, "place"],
  [/\b(?:wooden|kayu)\b/g, "wood"],
  [/\b(?:kapal|vessels)\b/g, "vessel"],
  [/\bvoy\b/g, "voyage"],
  [/\b(?:dan|&)\b|&/g, "and"],
];
const DF_PIHAK_KIRI = "shipper|exporter|consignor|sender|client|customer|applicant|pengirim|eksportir|pemohon|pelanggan";
const DF_PIHAK_KANAN = "consignee|importer|buyer|receiver|penerima|importir|pembeli";
/* Kamus label: [isian, pola teks label yang sudah disamakan]. Urutannya
   berarti: yang lebih tepat lebih dulu. */
const DF_LABEL = [
  ["lampiran", "at+ach?e?ments?|attchment|lampiran|annex|appendix|rider|attached (?:sheet|list)|see attached|rincian(?: barang)?|(?:item|packing) (?:list|details?)"],
  ["judul", "(?:description|details?)(?: of)?(?: the)? (?:treatment|fumigation)|(?:treatment|fumigation|consignment|shipment|goods|container|target of fumigation|general|commodity) (?:details?|information|data|schedule)(?: .*)?|additional (?:declarations?|information)|declarations?|remarks?|keterangan|catatan|notes?|signature|signed(?: by)?|tanda tangan|ventilation|certification|section [a-z](?: .*)?|general"],
  ["nomor", "(?:(?:fumigation|treatment|heat treatment|ispm15|registration) )?cert (?:no|ref|id|reference)|no(?: of)?(?: the)? cert"],
  ["nomorLemah", "no|ref(?:erence)?(?: no)?|our ref(?:erence)?|(?:doc(?:ument)?|surat|letter) no|no (?:surat|dokumen)"],
  ["regFumigator", "(?:reg|registration|licen[cs]e|accreditation|id)(?: no)?(?: of)?(?: the)? fumigator|fumigator (?:reg|registration|licen[cs]e|accreditation|id)(?: no)?"],
  ["marka", "(?:ippc|ispm15)(?: (?:marking|mark|stamp|logo|code|no|reg|registration|reg no|registration no|id))?|marking(?: (?:on .*|code|no|applied))?|mark|stamp(?: mark)?|(?:tanda|cap)(?: (?:ispm15|ippc).*)?|(?:producer|registration) code"],
  ["registrasi", "(?:(?:afas|aei|agency|company|treatment provider|accredited|provider|barantan|quarantine) )*(?:registration|registered|accreditation|reg|aei|afas|id|registrasi)(?: id)?(?: no| code)?|no (?:registrasi|registration|aei)"],
  ["hs", "h ?s(?: code)?(?: no)?|kode hs|(?:customs )?tariff(?: code| no| heading)?|pos tarif"],
  ["bruto", "(?:total )?(?:gross weight|gross|g ?w|weight kotor|weight gross|bruto)"],
  ["neto", "(?:total )?(?:net(?:t|to)? weight|net(?:t|to)?|n ?w|weight bersih|neto)"],
  ["volume", "(?:total )?(?:measurements?|measure|meas|volume|cbm|cubic|kubikasi)"],
  ["tautan", "consignment (?:link|identification|id|reference|ref)|(?:unique )?identifiable link to the consignment|identification of consignment"],
  ["segel", "(?:no(?: of)? )?seal(?: no)?"],
  ["kontainer", "(?:no(?: of)? )?container(?: (?:no|id|identification)(?: no)?)?(?: ?(?:\\/|and|-) ?seal(?: no)?)?(?: ?(?:\\/|and) ?(?:size|type)(?: ?\\/ ?type)?)?"],
  ["mulai", "date(?: and time)?(?: of)?(?: the)?(?: (?:fumigation|treatment))? (?:commenced|commencement|started|start|mulai)(?: .*)?|(?:start|commencement) date|(?:fumigation|treatment) (?:started|commenced|start)(?: date| on)?"],
  ["tanggal", "date(?: and time)?(?: of)?(?: the)?(?: selesai)? (?:heat )?(?:fumigation|treatment|perlakuan|pelaksanaan)(?: (?:completed|finished|ended|completion|selesai|fumigation))?|(?:heat )?(?:fumigation|treatment)(?: completion| completed| end)? date|date (?:completed|finished|of completion)|completion date|(?:fumigated|treated) on|(?:fumigation|treatment) (?:completed|finish(?:ed)?|end(?:ed)?)(?: on)?"],
  ["tempatTanggal", "(?:place and date|date and place)(?: of)?(?: the)? (?:fumigation|treatment)"],
  ["tempat", "place(?: of)?(?: the)? (?:heat )?(?:fumigation|treatment|perlakuan|pelaksanaan)(?: .*)?|(?:fumigation|treatment) (?:place|address)|address of (?:fumigation|treatment)|place"],
  ["etd", "etd|(?:sailing|departure|shipment|shipping) date|date of (?:shipment|departure|sailing)|sailing(?: on)?(?: or)?(?: about)?"],
  ["terbit", "(?:place and )?date(?: of)? (?:issued?|terbit|penerbitan|cert)|issued?(?: date| on| at| in)?|cert date|(?:issued )?date|dated"],
  ["dosisPakai", "(?:applied|actual) dose(?: rate)?|dose(?: rate)? (?:applied|used)"],
  ["dosis", "(?:(?:daff|dawr|dawe|aqis|afas|icba|prescribed|specified|required|recommended|minimum|initial|fumigant|gas|treatment) )*dose(?: rate)?(?: of (?:the )?fumigant)?(?: prescribed| required)?|rate of dose|concentration|takaran"],
  ["tlv", "(?:final )?tlv(?: reading)?|final reading"],
  ["suhu", "(?:(?:forecast|average|avg|minimum|min|maximum|max|lowest|ambient|required|core|wood|air|heat|heating|treatment|applied|chamber|fumigation|recorded) )*temp(?: .*)?"],
  ["lama", "(?:exposure|exposed|treatment|fumigation|heating|holding) (?:time|period|duration)|exposure|duration(?: of(?: the)? (?:fumigation|exposure|treatment))?|period of(?: the)? (?:exposure|fumigation|treatment)|(?:lama|waktu|durasi)(?: .*)?"],
  ["lamaLemah", "time|period"],
  ["sasaran", "target of(?: the)? (?:fumigation|treatment)|(?:fumigation|treatment) target|sasaran fumigation"],
  ["cara", "how was the (?:fumigation|treatment) (?:conducted|carried out)\\??|(?:fumigation )?enclosure(?: type)?|type of enclosure|fumigation (?:performed|conducted|carried out)(?: (?:under|in|by))?|metode fumigation"],
  ["fumigan", "(?:type of |kind of )?(?:fumigants?|fumigan)(?: used)?|bahan fumigation|chemical(?: used)?|active ingredient"],
  ["fumigator", "(?:accredited |licensed )?fumigator(?: in charge)?|(?:accredited )?(?:fumigation|treatment) (?:company|provider|operator|contractor|facility)|(?:fumigated|treated|carried out|performed) by|(?:pelaksana|perusahaan)(?: fumigation)?"],
  ["perlakuan", "(?:(?:type|kind|method)s? of )?(?:treatment|perlakuan)(?: (?:type|method|given|applied|used))?|jenis perlakuan|metode(?: perlakuan)?"],
  ["jenisKemasan", "(?:type|kind|nature|jenis)s?(?: of)?(?: the)?(?: wood)? (?:pack\\w*|wpm|kemasan|peti)(?: materials?)?(?: wood)?(?: used)?|(?:wood )?(?:pack\\w*|kemasan)(?: material)? type|wood pack\\w*(?: materials?)?|wpm|packing|packaging|kemasan(?: wood)?"],
  ["koli", "(?:total )?(?:no of )?(?:(?:wood )?(?:pack(?:age)?s|pkgs?|boxes|cases|crates|pallets|cartons|ctns?)|koli|colli)"],
  ["jumlah", "(?:total |commodity |declared )?(?:quantity|qty|jumlah)(?: (?:declared|of|barang|kemasan|koli|peti|box|and)(?: .*)?)?|(?:total )?no(?: and (?:kind|type))? of (?:wood )?(?:pack\\w*|box(?:es)?|cases?|crates?|pallets?|pieces|koli)|total (?:pack\\w*|koli|kemasan)"],
  ["merek", "(?:shipping|distinguishing|case|cargo) marks?(?: .*)?|marks(?: .*)?|merek(?: .*)?"],
  ["notify", "notify(?: party| address)?(?: \\d)?"],
  ["alamat", `(?:(?:${DF_PIHAK_KIRI}|${DF_PIHAK_KANAN}) )?(?:address|alamat)(?: of(?: the)?)?(?: (?:${DF_PIHAK_KIRI}|${DF_PIHAK_KANAN}))?`],
  ["consignee", `(?:${DF_PIHAK_KANAN}|sold to|ship to|messrs)s?`],
  ["shipper", `(?:${DF_PIHAK_KIRI}|shipped by|exported by)s?`],
  ["pol", "(?:sea ?|air ?)?(?:port|place|point) of (?:loading|shipment|departure|export|embarkation)|(?:loading|shipping) port|pol|pelabuhan (?:muat|asal|pemuatan)"],
  ["dari", "from|dari"],
  ["ke", "to|ke"],
  ["negaraTujuan", "country of (?:(?:final )?destination|import(?:ation)?)|(?:destination|importing) country|negara tujuan"],
  ["pod", "(?:sea ?|air ?)?(?:port|place|point) of (?:(?:final )?destination|discharge|discharging|unloading|delivery|entry|arrival|import)|(?:declared )?point of entry|(?:destination|discharging|discharge|unloading) port|pod|pelabuhan (?:bongkar|tujuan)|(?:final )?destination|tujuan(?: akhir)?"],
  ["negaraAsal", "(?:commodity )?(?:country|place) of origin(?: of(?: the)? goods)?|origin(?: of goods)?|negara asal"],
  ["voyage", "(?:voyage|flight)(?: no)?"],
  ["kapal", "(?:ocean |mother |feeder |carrying )?(?:vessel|carrier|ship|(?:means|mode) of (?:transport(?:ation)?|conveyance)|conveyance)(?: (?:name|no))?(?: ?(?:\\/|and|-|) ?(?:voyage|flight)(?: no)?)?|shipped (?:per|on)"],
  ["invoice", "(?:commercial )?(?:invoice|inv)(?: no)?(?: ?(?:and|\\/) ?date)?"],
  ["bl", "(?:b\\/l|bl|bill of lading|awb|air ?way ?bill|hbl|mbl|hawb|mawb)(?: no)?"],
  ["komoditi", "(?:(?:kind|type|jenis|uraian|deskripsi) (?:of )?)?(?:commodit(?:y|ies)|goods|cargo|products?|barang|komodit(?:i|as)|articles?|muatan)(?: description)?|description(?: of(?: the)? (?:goods|commodit(?:y|ies)|consignment|cargo|articles?|shipment|products?)(?:\\/\\w+)?(?: and pack\\w*)?(?: (?:being )?treated)?)?|(?:consignment|shipment) description|uraian|deskripsi|said to contain"],
].map(([k, pola]) => [k, new RegExp(`^(?:${pola})$`)]);

const dfLabelCache = new Map();
/* Teks -> nama isiannya, atau "" bila bukan label. Nomor urut, tanda baca,
   keterangan dalam kurung "(hrs)" & awalan "Name and address of" dibuang;
   label dua bahasa ("Shipper / Pengirim") cocok lewat salah satunya. */
function dfLabel(mentah) {
  const asal = String(mentah || "");
  if (asal.length > 90 || !/[a-z]\W*[a-z]/i.test(asal)) return "";
  if (!dfLabelCache.has(asal)) dfLabelCache.set(asal, dfCocokLabel(asal));
  return dfLabelCache.get(asal);
}
function dfCocokLabel(asal) {
  let s = asal
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/^[\s\-\u2013\u2022*>\u25aa]+/, "")
    .replace(/^\(?(?:\d{1,2}|[ivx]{1,4}|[a-h])[.)]\s+/, "")
    .replace(/\/s\b|[\u2019']s\b/g, "")
    .replace(/[:=]+\s*$/, "")
    .replace(/\./g, " ")
    .replace(/\s+/g, " ")
    .trim();
  DF_SAMA.forEach(([re, ganti]) => (s = s.replace(re, ganti)));
  s = s.replace(/\s+/g, " ").trim();
  const cocok = (x) => {
    const tanpaNama = x.replace(/^(?:declared )?(?:full )?(?:name|nama)(?: and (?:address|alamat))?(?: of)?(?: the)? /, "").replace(/ (?:name|nama)(?: and (?:address|alamat))?$/, "");
    const h = DF_LABEL.find(([, re]) => re.test(x) || (tanpaNama !== x && re.test(tanpaNama)));
    return h ? h[0] : "";
  };
  if (!s) return "";
  const utuh = cocok(s);
  if (utuh) return utuh;
  const bagian = s.split(/\s*[/|]\s*|\s+-\s+/).filter(Boolean);
  if (bagian.length < 2 || bagian.length > 3) return "";
  return bagian.map(cocok).find(Boolean) || "";
}

/* Label yang boleh tanpa titik dua di depan nilainya ("GROSS WEIGHT
   4,369.00 KGS"), asal nilainya memang berbentuk isian itu */
const DF_TANPA_TITIK = {
  nomor: /^[A-Z0-9][A-Z0-9.-]*\/[A-Z0-9.\-/]+/i,
  nomorLemah: /^[A-Z0-9][A-Z0-9.-]*\/[A-Z0-9.\-/]+/i,
  terbit: /^(?:\d{1,2}[\s./-]|[A-Z]{3,9}\.?\s+\d{1,2}\b)/i,
  bruto: /^[\d.,]+\s*KG/i,
  neto: /^[\d.,]+\s*KG/i,
  volume: /^[\d.,]+\s*(?:CBM|M3|M\u00b3)/i,
  hs: /^\d{4}[\d.\s]*$/,
  kontainer: /^[A-Z]{3}[UJZ]\s?\d{6}/,
  segel: /^[A-Z]{0,4}\s?\d{4,}/,
};

/* Satu baris teks -> potongan berlabel: [{ kunci, cetak, titik, isi }].
   Potongan pertama tanpa kunci = teks sebelum label pertamanya. */
function dfPecah(baris) {
  const hasil = [];
  let kini = { kunci: "", cetak: "", titik: false };
  let awal = 0;
  const tutup = (sampai) => {
    const isi = baris.slice(awal, sampai).trim();
    if (kini.kunci || isi) hasil.push(Object.assign(kini, { isi }));
  };
  for (const m of baris.matchAll(/:/g)) {
    const depan = baris.slice(awal, m.index);
    // Titik dua di dalam kurung milik keterangannya: "(dd/mm/yyyy - HH:MM)"
    if (depan.lastIndexOf("(") > depan.lastIndexOf(")")) continue;
    const label = dfLabelDiUjung(depan);
    if (!label) continue;
    tutup(awal + label.mulai);
    kini = { kunci: label.kunci, cetak: label.cetak, titik: true };
    awal = m.index + 1;
  }
  tutup(baris.length);
  if (hasil.length === 1 && !hasil[0].kunci) {
    const seluruh = hasil[0].isi;
    // Garis titik-titik atau jarak lebar menggantikan titik duanya: "Certificate Number ........ 118/FS"
    const [depan, ...sisa] = seluruh.split(/\s{3,}/);
    const isi = sisa.join("  ");
    const kLebar = isi && !dfLabel(isi) ? dfLabel(depan) : "";
    if (kLebar) return [{ kunci: kLebar, cetak: depan, titik: true, isi }];
    const kunci = dfLabel(seluruh);
    if (kunci) return [{ kunci, cetak: seluruh, titik: false, isi: "" }];
    const kata = seluruh.split(/\s+/);
    for (let n = Math.min(6, kata.length - 1); n > 0; n--) {
      const depan = kata.slice(0, n).join(" ");
      const k = dfLabel(depan);
      const sisa = kata.slice(n).join(" ");
      if (k && DF_TANPA_TITIK[k] && DF_TANPA_TITIK[k].test(sisa)) return [{ kunci: k, cetak: depan, titik: true, isi: sisa }];
    }
  }
  return hasil;
}
/* Label di ujung sebuah teks: seluruhnya, bagian sesudah jarak lebar
   terakhirnya, atau beberapa kata terakhirnya ("... KGS Net Weight"). Label
   satu kata di tengah kalimat hanya dianggap label bila terpisah jarak lebar
   atau tanda baca. */
function dfLabelDiUjung(depan) {
  const utuh = dfLabel(depan);
  if (utuh) return { kunci: utuh, cetak: depan.trim(), mulai: 0 };
  const jarak = [...depan.trimEnd().matchAll(/\s{2,}/g)].pop();
  if (jarak) {
    const mulai = jarak.index + jarak[0].length;
    const kunci = dfLabel(depan.slice(mulai));
    if (kunci) return { kunci, cetak: depan.slice(mulai).trim(), mulai };
  }
  const kata = [...depan.matchAll(/\S+/g)].slice(-7);
  for (const [i, m] of kata.entries()) {
    if (!m.index) continue;
    const ekor = depan.slice(m.index);
    const kunci = dfLabel(ekor);
    if (kunci && (i < kata.length - 1 || /(?:\s{2,}|[,;|).])\s*$/.test(depan.slice(0, m.index)))) return { kunci, cetak: ekor.trim(), mulai: m.index };
  }
  return null;
}

/* Label yang patah ke baris bawahnya karena kolomnya sempit ("Date of" |
   "Treatment", "Gross Weight" | "(KGS)") disatukan lagi dengan sambungannya */
const DF_LONGGAR = 200; // selisih letak yang masih dianggap satu kolom (twip)
function dfSambungLabel(baris) {
  baris.forEach((b, r) => {
    const bawah = baris[r + 1];
    if (!bawah) return;
    b.sel.forEach((c) => {
      const teks = c.teks.trim();
      if (!teks || /\n/.test(teks) || /:/.test(teks)) return;
      const d = bawah.sel.find((x) => x.teks.trim() && Math.abs(x.x0 - c.x0) <= DF_LONGGAR);
      const sambungan = d ? d.teks.trim() : "";
      if (!sambungan || sambungan.length > 40 || /\n/.test(sambungan)) return;
      const label = dfLabel(teks);
      if (label ? !/^\([^)]*\)$/.test(sambungan) : !/(?:\b(?:of|and|the|no\.?|for|by|per)|[/&-])$/i.test(teks) || !dfLabel(`${teks} ${sambungan}`)) return;
      c.teks = `${teks} ${sambungan}`;
      d.teks = "";
    });
  });
  return baris.map((b) => (b.sel.some((c) => !c.teks && !c.dari) ? Object.assign({}, b, { sel: b.sel.filter((c) => c.teks || c.dari || b.tabel) }) : b)).filter((b, i) => b.sel.length || !baris[i].sel.length);
}

/* ---------------- isi sebuah label ---------------- */

// Isian yang nilainya memang berbaris-baris; selebihnya satu baris saja
const DF_BANYAK = new Set(["tanggal", "komoditi", "lampiran", "shipper", "consignee", "notify", "alamat", "marka", "merek", "tempat", "kontainer", "segel", "fumigan", "perlakuan"]);
// Label yang wajar berada DI DALAM uraian barang, jadi tidak mengakhirinya
const DF_DALAM_BARANG = new Set(["hs", "bruto", "neto", "volume", "jumlah", "invoice", "bl", "merek", "kontainer", "segel", "komoditi"]);
const DF_KALIMAT = /^(?:this is to|this certificate|we (?:hereby|the|certify)|it is (?:hereby )?certif|by signing|the (?:fumigation|above|undersigned|goods)\b|all wood|i,? the|dengan ini|menerangkan|yang bertanda)/i;
/* Kalimat pernyataan di antara isian: dikenali dari pembukanya, atau dari
   katanya yang banyak dan kebanyakan huruf kecil (alamat ditulis kapital) */
function dfKalimat(s) {
  if (DF_KALIMAT.test(s)) return true;
  const kata = s.split(/\s+/);
  return kata.length >= 12 && kata.filter((x) => /^[a-z]/.test(x)).length > kata.length * 0.6;
}
const dfBerisi = (c) => !!(c && (c.teks.trim() || c.dari));
const DF_TITIK = /^[:=\s]+$/;
const DF_RE_TOTAL = /^\s*(?:GRAND\s+|SUB\s*)?(?:TOTAL|JUMLAH)\b/i;

// "[x]", "(v)", "( )" -> kotak centang yang sama dengan pembaca Word
const dfKotak = (s) => s.replace(/[[(]\s*[xXvV\u221a\u2713\u2714]\s*[\])]|[\u2611\u2714\u25a0\u25cf]/g, "\u2612").replace(/[[(]\s{0,3}[\])]|[\u25a1\u25cb]/g, "\u2610");
// Baris-baris teks sebuah sel, masing-masing sudah dipecah menurut labelnya
function dfGaris(c) {
  if (!c.garis) c.garis = dfKotak(dfRapi(c.teks)).split("\n").map((g) => dfPecah(g.trim()));
  return c.garis;
}
const dfBerlabel = (g) => g.some((p) => p.kunci);

/* Baris judul tabel ("CONTAINER NO. | SEAL NO. | SIZE | GROSS WEIGHT"):
   kebanyakan selnya label tanpa isi, jadi nilainya ada di bawahnya */
function dfJudulKolom(b) {
  if (b.judulKolom == null) {
    const isi = b.sel.filter((c) => c.teks.trim());
    const label = isi.filter((c) => dfGaris(c).length === 1 && dfGaris(c)[0].length === 1 && dfGaris(c)[0][0].kunci && !dfGaris(c)[0][0].titik);
    b.judulKolom = label.length > 2 && label.length >= isi.length * 0.6;
  }
  return b.judulKolom;
}
const DF_KOLOM_ANGKA = new Set(["bruto", "neto", "volume", "koli", "jumlah"]);

/* Nilai milik satu label: [{ teks, sel, g, total }] -- baris teksnya berikut
   sel & nomor barisnya (total: baris TOTAL sebuah tabel).
   L = { lembar, r, k, g, potong, akhir } (akhir: tidak ada label lain
   sesudahnya di baris teks yang sama). */
function dfIsi(L) {
  const semua = L.lembar.baris;
  const sel = semua[L.r].sel[L.k];
  const { kunci } = L.potong;
  const tabel = !L.potong.titik && dfJudulKolom(semua[L.r]);
  const banyak = DF_BANYAK.has(kunci) || (tabel && DF_KOLOM_ANGKA.has(kunci));
  const barang = kunci === "komoditi" || kunci === "lampiran";
  const hasil = [];
  let tutup = false; // label berikutnya sudah ditemui
  const catat = (teks, c, g, total) => {
    // Satuan milik labelnya bisa terbaca di sel nilainya: "(ppm): 2.00ppm"
    const bersih = teks.replace(/^(?:\([^)]{1,30}\)\s*)?[:=]\s*/, "").replace(/\s+/g, " ").trim();
    if (bersih && !DF_TITIK.test(bersih)) hasil.push({ teks: bersih, sel: c, g, total });
  };
  // Baris-baris teks sel c mulai baris `dari`; label lain mengakhirinya, kecuali rincian barang (berat, HS)
  const isiSel = (c, dari, sampai) => {
    const garis = dfGaris(c);
    for (let g = dari; g < Math.min(garis.length, sampai == null ? Infinity : sampai) && !tutup; g++) {
      for (const p of garis[g]) {
        if (p.kunci && p.kunci !== kunci) {
          if (barang && DF_DALAM_BARANG.has(p.kunci)) continue;
          tutup = true;
          break;
        }
        catat(p.isi, c, g);
      }
    }
  };
  /* Baris-baris berikutnya di kolom [kiri, kanan). Berakhir di baris yang
     kolom labelnya (awal..kiri) terisi, di label lain, di kalimat
     pernyataan, di baris kosong, atau di luar tabelnya. */
  const lanjut = (awal, kiri, kanan) => {
    const asal = semua[L.r];
    let kosong = 0;
    for (let r = L.r + 1; r < semua.length && !tutup; r++) {
      if (!banyak && hasil.length) return;
      if (asal.tabel && semua[r].tabel !== asal.tabel) return;
      const isi = semua[r].sel.filter(dfBerisi);
      if (tabel && !isi.length && hasil.length) return;
      if (tabel && isi.some((c) => DF_RE_TOTAL.test(c.teks))) {
        isi.filter((c) => c.x0 >= kiri && c.x0 < kanan && c.teks.trim()).forEach((c) => catat(c.teks, c, 0, true));
        return;
      }
      if (isi.some((c) => c.teks.trim() && c.x0 >= awal && c.x0 < kiri)) return;
      const milik = isi.filter((c) => c.x0 >= kiri && c.x0 < kanan);
      const berteks = milik.filter((c) => c.teks.trim());
      if (!berteks.length) {
        /* Baris kosong mengakhirinya, kecuali di uraian barang atau sebelum
           nilainya ketemu. Baris yang hanya berisi kolom lain (dua kotak
           berdampingan di PDF tidak segaris) belum berarti kosong. */
        if (!milik.length) kosong += isi.length ? 0.4 : 1;
        if (kosong > (barang || !hasil.length ? 2 : 0.9)) return;
        continue;
      }
      const teks = berteks.map((c) => c.teks.trim()).join(" ");
      // Pernyataan, atau baris tempat & tanggal tanda tangan sesudah daftar barang
      if (dfKalimat(teks) || (barang && !CD_AWAL_BARANG.test(teks) && dfTanggal(teks))) return;
      kosong = 0;
      // Satu barang sebaris tabel ("1 | SET | TYRE MOLD ...") dibaca sebagai satu baris
      if (berteks.length > 1 && !berteks.some((c) => dfGaris(c).some(dfBerlabel))) catat(teks, berteks[0], 0);
      else berteks.forEach((c) => isiSel(c, 0));
    }
  };

  // 1. Di sel yang sama: sesudah titik dua, dan baris-baris di bawahnya
  if (L.potong.isi) catat(L.potong.isi, sel, L.g);
  if (!L.akhir) return hasil;
  const garisSel = dfGaris(sel);
  const labelBerikut = garisSel.findIndex((g, i) => i > L.g && dfBerlabel(g));
  isiSel(sel, L.g + 1);
  const kanan = semua[L.r].sel.slice(L.k + 1);
  // Label lain di baris yang sama membatasi kolom nilainya
  const batas = (dari) => {
    const c = dari.find((x) => x.teks.trim() && dfGaris(x)[0].length && dfGaris(x)[0][0].kunci);
    return c ? c.x0 - 1 : Infinity;
  };
  if (hasil.length) {
    if (banyak && !tutup) lanjut(sel.x0 - DF_LONGGAR, sel.x0 - DF_LONGGAR, batas(kanan));
    return hasil;
  }

  /* 2. Di sel sebelah kanannya. Satu sel berisi beberapa label bertumpuk:
     nilainya di baris teks yang sejajar di sel sebelahnya. */
  const bertumpuk = garisSel.filter(dfBerlabel).length > 1;
  tutup = false;
  let titik = L.potong.titik;
  const nilai = [];
  for (const [i, c0] of tabel ? [] : kanan.entries()) {
    const c = c0.dari || c0;
    if (!c.teks.trim()) {
      // Sel tabel yang kosong memisahkan isian: yang sesudahnya milik label lain
      if (nilai.length) break;
      continue;
    }
    if (DF_TITIK.test(c.teks)) {
      titik = true;
      continue;
    }
    const depan = (dfGaris(c).find((g) => g.length) || [])[0];
    /* Isi yang kebetulan berbunyi seperti label ("Type of Wood Packing :
       WOODEN PACKING") tetap isi, asal labelnya bertitik dua dan isi itu tidak */
    if (depan && depan.kunci && depan.kunci !== kunci && !bertumpuk && (depan.titik || !titik || nilai.length)) break;
    nilai.push({ c, sisa: kanan.slice(i + 1) });
  }
  if (nilai.length) {
    if (bertumpuk) {
      nilai.forEach(({ c }) => dfGaris(c).slice(L.g, labelBerikut < 0 ? undefined : labelBerikut).forEach((g, i) => catat(g.map((p) => [p.kunci ? p.cetak : "", p.isi].filter(Boolean).join(" ")).join(" "), c, L.g + i)));
      return banyak ? hasil : hasil.slice(0, 1);
    }
    // Isi sebaris yang terbagi di beberapa sel disatukan
    if (nilai.every(({ c }) => dfGaris(c).length === 1)) catat(nilai.map(({ c }) => c.teks.trim()).join(" "), nilai[0].c, 0);
    else nilai.forEach(({ c }) => isiSel(c, 0));
    if (banyak && !tutup) lanjut(sel.x0 - DF_LONGGAR, sel.x0 + DF_LONGGAR, batas(nilai[nilai.length - 1].sisa));
    return hasil;
  }
  if (bertumpuk && labelBerikut >= 0) return hasil;

  // 3. Di bawahnya, selebar kolomnya sampai sel di sampingnya
  const samping = kanan.find(dfBerisi);
  tutup = false;
  lanjut(sel.x0 - DF_LONGGAR, sel.x0 - DF_LONGGAR, samping ? samping.x0 - 1 : Infinity);
  return hasil;
}

/* Satu label untuk dua isian sekelompok ("Gross / Net Weight", "Port of
   Loading / Discharge") -> nama isiannya masing-masing, atau null */
const DF_SEKELOMPOK = [["bruto", "neto", "volume"], ["pol", "pod", "negaraTujuan"], ["dari", "ke"]];
function dfLabelGanda(cetak) {
  const bagian = cetak.split(/\s*(?:[/&]|\band\b|\bdan\b)\s*/i).filter(Boolean);
  if (bagian.length < 2) return null;
  const depan = (/^.*\bof\b/i.exec(bagian[0]) || [""])[0];
  const belakang = (/\S+$/.exec(bagian[bagian.length - 1]) || [""])[0];
  const kunci = bagian.map((x) => dfLabel(x) || dfLabel(`${depan} ${x}`) || dfLabel(`${x} ${belakang}`));
  return new Set(kunci).size === kunci.length && DF_SEKELOMPOK.some((k) => kunci.every((x) => k.includes(x))) ? kunci : null;
}

/* Semua label sebuah dokumen berurutan: [{ kunci, cetak, isi, s, ... }] */
function dfTemuan(doc, namaDok) {
  const semua = [];
  doc.lembar.forEach((lembar) =>
    lembar.baris.forEach((b, r) => {
      /* Pilihan bercentang ("Commodity [x] | Packing [ ] | Both ...") kebetulan
         juga nama label. Tanpa kotak yang terbaca (digambar di PDF), semua sel
         di baris pertanyaannya dianggap pilihan. */
      const kotak = b.sel.map((c) => dfKotak(c.teks));
      const adaKotak = kotak.some((x) => /[\u2610\u2612]/.test(x));
      const tanya = !adaKotak && b.sel.some((c) => dfGaris(c).some((x) => x.some((p) => p.kunci === "sasaran" || p.kunci === "cara")));
      b.sel.forEach((sel, k) => {
        if (!sel.teks.trim()) return;
        const pilihan = tanya || (adaKotak && (/[\u2610\u2612]/.test(kotak[k]) || [kotak[k - 1], kotak[k + 1]].some((x) => x && /^[\s\u2610\u2612]+$/.test(x))));
        dfGaris(sel).forEach((garis, g) =>
          garis.forEach((potong, p) => {
            if (!potong.kunci || potong.kunci === "judul" || (pilihan && !potong.titik && !/^(?:sasaran|cara)$/.test(potong.kunci))) return;
            const utuh = dfIsi({ lembar, r, k, g, potong, akhir: p === garis.length - 1 });
            const ganda = (utuh.length === 1 && dfLabelGanda(potong.cetak)) || [];
            const nilai = ganda.length ? utuh[0].teks.split(/\s*\/\s*/) : [];
            (ganda.length && nilai.length === ganda.length ? ganda.map((x, i) => [x, [Object.assign({}, utuh[0], { teks: nilai[i] })]]) : [[potong.kunci, utuh]]).forEach(([kunci, isi]) => {
              // Baris TOTAL sebuah tabel yang jadi nilainya, bukan baris pertamanya
              const asal = isi.find((x) => x.total) || isi[0];
              const alamat = ((asal && asal.sel) || sel).alamat;
              semua.push({
                kunci,
                cetak: potong.cetak.replace(/\s+/g, " ").trim(),
                isi,
                baris: isi.map((x) => x.teks),
                sel,
                lembar,
                r,
                s: { dok: namaDok, kotak: [potong.cetak.replace(/^[*\s]+|[\s:]+$/g, "").replace(/\s+/g, " "), alamat ? (lembar.nama ? `${lembar.nama}!${alamat}` : alamat) : lembar.nama].filter(Boolean).join(" \u00b7 "), hal: b.hal },
              });
            });
          }),
        );
      });
    }),
  );
  return semua;
}

/* ---------------- nilai ---------------- */

/* Angka berat & volume. Gaya penulisannya satu untuk seluruh dokumen:
   "en" (1,053.00) atau "id" (1.053,00), dari angka yang jelas gayanya. Yang
   menyalahi gaya itu tetap dibaca maksudnya dan ditandai: "1,053,00" ->
   1053, { tulis: "1,053,00", betul: "1,053.00" }. */
const DF_RE_ANGKA = /\d[\d.,]*/;
function dfGaya(teks) {
  let en = 0;
  let id = 0;
  teks.forEach((x) => {
    const a = (DF_RE_ANGKA.exec(x) || [""])[0].replace(/[.,]+$/, "");
    if (/^\d{1,3}(?:,\d{3})+\.\d+$|^\d+\.\d{1,2}$/.test(a)) en++;
    if (/^\d{1,3}(?:\.\d{3})+,\d+$|^\d+,\d{1,2}$/.test(a)) id++;
  });
  return id > en ? "id" : "en";
}
function dfAngka(teks, gaya, volume) {
  const a = (DF_RE_ANGKA.exec(teks) || [""])[0].replace(/[.,]+$/, "");
  if (!a) return null;
  const tanda = a.replace(/\d/g, "");
  if (!tanda) return { n: Number(a) };
  const bagian = a.split(/[.,]/);
  const ekor = bagian[bagian.length - 1];
  const akhir = tanda[tanda.length - 1];
  const koma = gaya === "id" ? "," : ".";
  const campur = new Set(tanda).size > 1;
  // Tanda terakhir = desimal, kecuali ia pemisah ribuan (selalu diikuti 3 angka)
  const ribuan = !campur && ekor.length === 3 && !volume && (tanda.length > 1 || akhir !== koma);
  if (ribuan) return { n: Number(bagian.join("")) };
  const n = Number(`${bagian.slice(0, -1).join("")}.${ekor}`);
  if (akhir === koma && (campur || tanda.length === 1)) return { n };
  const rapi = angkaLokal(n, gaya === "id" ? "id-ID" : "en-US", { minimumFractionDigits: ekor.length, maximumFractionDigits: ekor.length });
  return { n, tulis: a, betul: rapi };
}

/* Nilai sebuah kolom tabel: baris TOTAL-nya (berlabel, atau baris terakhir
   yang sama dengan jumlah baris di atasnya); tanpa itu jumlah baris-barisnya.
   -> { n, jumlahBaris } */
function dfTotalKolom(temu, angka) {
  const semua = temu.isi.map((x) => ({ n: angka(x.teks), total: x.total })).filter((x) => x.n != null);
  if (!semua.length) return null;
  const bulat = (n) => Math.round(n * 1e4) / 1e4;
  const jumlah = (daftar) => bulat(daftar.reduce((a, x) => a + x.n, 0));
  const total = semua.find((x) => x.total);
  const baris = semua.filter((x) => !x.total);
  if (total) return { n: total.n, jumlahBaris: baris.length ? jumlah(baris) : total.n };
  const akhir = baris[baris.length - 1].n;
  const atas = jumlah(baris.slice(0, -1));
  return baris.length > 2 && Math.abs(atas - akhir) < 0.011 * baris.length ? { n: akhir, jumlahBaris: atas } : { n: jumlah(baris), jumlahBaris: jumlah(baris) };
}

/* Tanggal, termasuk rentang ("December 27 - 28, 2026", "27 Dec 2026 to
   28 Dec 2026"): yang dipakai hari terakhirnya, saat perlakuannya selesai */
function dfTanggal(teks) {
  let s = String(teks || "").replace(/(\d)(?:st|nd|rd|th)\b/gi, "$1").replace(/\bnop(?:ember)?\b/gi, "Nov");
  s = s.replace(new RegExp(`(${DK_RE_BULAN.slice(1, -1)})[\\s.]*(\\d{1,2})\\s*(?:-|\u2013|to|s\\/d|and|&)\\s*(\\d{1,2})(?=\\s*,?\\s*\\d{4})`, "gi"), "$1 $3");
  let terakhir = "";
  for (;;) {
    const hari = dkTanggal(s);
    if (!hari) return terakhir;
    terakhir = hari.iso;
    s = s.slice(s.toUpperCase().indexOf(hari.mentah) + hari.mentah.length);
  }
}

/* Kemasan "10 WOODEN BOXES", "10 (TEN) PACKAGES", "10 PETI KAYU" -> jumlah,
   kode & nama kemasannya, dan apakah disebut dari kayu */
const DF_KEMASAN_ID = { PETI: "BOX", KOTAK: "BOX", KOLI: "PACKAGE", KEMASAN: "PACKAGE", PALET: "PALLET", KARTON: "CARTON", DUS: "CARTON", KRAT: "CRATE" };
function dfKemasan(teks) {
  const asal = dkTeks(teks).toUpperCase();
  const s = asal.replace(/\((?=[^)]*[A-Z])[^)]*\)/g, " ").replace(/\b(?:WOOD(?:EN)?|KAYU|PLYWOOD|TIMBER)\b/g, " ").replace(/\b(PETI|KOTAK|KOLI|KEMASAN|PALET|KARTON|DUS|KRAT)\b/g, (k) => DF_KEMASAN_ID[k]).replace(/\s+/g, " ").trim();
  const k = dkKemasan(s);
  const jenis = k || dkJenisKemasan(s.replace(/^[\d.,\sX]+/, ""));
  if (!jenis) return null;
  return { jumlah: k ? k.jumlah : dkAngka((/^\d[\d,]*/.exec(s) || [""])[0]), kode: jenis.kode, nama: jenis.nama, kayu: /\b(?:WOOD(?:EN)?|KAYU|TIMBER)\b/.test(asal), teks: asal };
}

/* Nomor kontainer & segelnya: "ABCU1234567 / SL0012345", "ABCU 123456-7
   SEAL NO. 0012" -> [{ no, segel }] */
const DF_RE_KONTAINER = /\b([A-Z]{4})[\s-]?(\d{6})[\s-]?(\d)\b/g;
const dfKontainer = (teks) => String(teks || "").split("\n").flatMap(dfKontainerBaris);
function dfKontainerBaris(baris) {
  const s = dkTeks(baris).toUpperCase();
  const temu = [...s.matchAll(DF_RE_KONTAINER)];
  return temu.map((m, i) => {
    const ekor = s.slice(m.index + m[0].length, temu[i + 1] ? temu[i + 1].index : undefined).replace(/\b(?:20|40|45|53)\s*(?:'|FT|FEET|HC|HQ|GP|DC|DRY|ST)\w*/g, " ");
    const segel = /(?:\bSEAL\s*(?:NO|NUMBER)?\s*[.:]?\s*|[/,(-]\s*|^\s+)([A-Z]{0,6}-?\d[A-Z0-9-]{3,})/.exec(ekor);
    return { no: m[1] + m[2] + m[3], segel: segel ? segel[1] : "" };
  });
}
/* Angka periksa ISO 6346: digit terakhir nomor kontainer dihitung dari
   sepuluh huruf & angka di depannya, jadi satu yang salah ketik ketahuan */
function dfKontainerSah(no) {
  const s = String(no || "");
  if (!/^[A-Z]{4}\d{7}$/.test(s)) return false;
  const nilai = (c) => {
    if (/\d/.test(c)) return Number(c);
    const n = c.charCodeAt(0) - 55; // A = 10
    return n + Math.floor((n - 1) / 10); // kelipatan 11 dilewati
  };
  const jumlah = [...s.slice(0, 10)].reduce((a, c, i) => a + nilai(c) * 2 ** i, 0);
  return (jumlah % 11) % 10 === Number(s[10]);
}

/* Jenis perlakuan ISPM#15 -> kode pada tandanya */
const DF_PERLAKUAN = [
  ["DH", /DIELECTRIC|\bDH\b/],
  ["SF", /SUL(?:F|PH)[UO]RYL|\bSF\b/],
  ["MB", /METHYL\s*BROMIDE|BROM(?:O)?METHANE|CH3BR|METIL\s*BROMIDA|\bMB(?:R)?\b/],
  ["HT", /HEAT|KILN|PEMANASAN|PANAS|\bHT\b/],
  ["", /FUMIGA/],
];
const dfKodePerlakuan = (teks) => (DF_PERLAKUAN.find(([, re]) => re.test(String(teks || "").toUpperCase())) || [""])[0];

// Dosis gas dalam g/m3 ("48 Gram per Cubic Meter", "3 lbs/1000 cu ft")
function dfDosis(teks) {
  const m = /(\d+(?:[.,]\d+)?)\s*(LBS?|POUNDS?)?/i.exec(teks);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return m[2] ? Math.round(n * 16) : n;
}
// Lama perlakuan dalam menit. Satuan boleh hanya tertulis di labelnya: "Exposure period (hrs)"
function dfLama(teks, label) {
  const n = /(\d+(?:[.,]\d+)?)/.exec(teks);
  if (!n) return null;
  const satuan = /\b(?:MIN\w*|MENIT)\b/i.test(teks) || (!/\b(?:H(?:OU)?RS?|JAM|H)\b/i.test(teks) && /MIN|MENIT/i.test(label)) ? 1 : 60;
  return Number(n[1].replace(",", ".")) * satuan;
}
/* Suhu dalam derajat C. "250 C": derajatnya diketik sebagai nol yang
   dinaikkan, jadi maksudnya 25 */
function dfSuhu(teks) {
  const m = /(-?\d+(?:[.,]\d+)?)\s*(?:\u00b0|\u00ba|DEG\w*)?\s*([CF])?\b/i.exec(teks);
  if (!m) return null;
  let n = Number(m[1].replace(",", "."));
  if (/f/i.test(m[2] || "")) return Math.round(((n - 32) * 50) / 9) / 10;
  if (n >= 100 && n % 10 === 0) n /= 10;
  return n;
}

// Tanda IPPC: "ID - 042" / "MB" -> { negara, nomor, kode }
function dfMarka(teks) {
  const s = dkTeks(teks).toUpperCase();
  const m = /\b([A-Z]{2})\s*[-\u2013]\s*([A-Z]{0,3}\d{2,4}[A-Z]?)\b/.exec(s);
  const kode = /\b(HT|MB|DH|SF)\b/.exec(s);
  if (!m && !kode) return null;
  return { negara: m && NEGARA_PER_KODE.has(m[1]) ? m[1] : "", nomor: m ? m[2] : "", kode: kode ? kode[1] : "", teks: [m ? `${m[1]}-${m[2]}` : "", kode ? kode[1] : ""].filter(Boolean).join(" ") };
}

/* Kotak pihak: baris-barisnya, ditambah baris Alamat yang berlabel sendiri.
   Nama & alamat yang ditulis satu baris dipisah di ujung bentuk badan usahanya. */
const DF_RE_NAMA_ALAMAT = [
  /^(.*?\b(?:CO\.?\s*,?\s*LTD|PTE\.?\s*,?\s*LTD|SDN\.?\s*BHD|LTD|INC|CORP(?:ORATION)?|LIMITED|TBK|LLC|GMBH|JSC)\b\.?)\s*[,;-]?\s+(?=\S)(.+)$/i,
  /^((?:PT|CV)\.?\s+[A-Z&.()'\- ]+?)\s*[,;]\s*(.+)$/i,
];
function dfPihak(baris) {
  const rapi = [];
  baris.forEach((x) => {
    const bersih = x.replace(/^(?:company\s+)?(?:name|nama|address|alamat)\s*:\s*/i, "").trim();
    // Alamat email yang turun ke baris sendiri tetap milik baris kontaknya
    if (/^\S+@\S+$/.test(bersih) && rapi.length) rapi[rapi.length - 1] += ` ${bersih}`;
    else if (bersih) rapi.push(bersih);
  });
  if (!rapi.length) return null;
  const m = !CD_RE_ATAS_NAMA.test(rapi[0]) && DK_RE_ALAMAT.test(rapi[0]) ? DF_RE_NAMA_ALAMAT.map((re) => re.exec(rapi[0])).find((x) => x && DK_RE_ALAMAT.test(x[2])) : null;
  return dkPihak(m ? [m[1], m[2]].concat(rapi.slice(1)) : rapi);
}

/* Kotak centang di sekitar sebuah label: pilihan yang dicentang & yang
   tidak. Dibaca dari teks mentahnya -- nama pilihannya ("Commodity",
   "Container") kebetulan juga nama label. */
function dfCentang(lembar, r, k) {
  const teks = [];
  for (let i = r; i < lembar.baris.length; i++) {
    if (i > r && (lembar.baris[i].tabel !== lembar.baris[r].tabel)) break;
    const isi = lembar.baris[i].sel.slice(i === r ? k : 0).map((c) => dfKotak(dfRapi(c.teks))).join("\n");
    if (i > r && !/[\u2610\u2612]/.test(isi)) break;
    teks.push(isi);
  }
  const s = teks.join("\n");
  const pilih = (re, n) => [...s.matchAll(re)].map((m) => ({ nama: m[n === 1 ? 2 : 1].replace(/\s+/g, " ").trim(), ya: m[n === 1 ? 1 : 2] === "\u2612" })).filter((x) => x.nama);
  // Kotaknya di depan ("☒ Packing") atau di belakang ("Packing ☒") nama pilihannya
  const depan = /[\u2610\u2612]\s*[A-Za-z]/.test(s) && !/[A-Za-z)]\s*[\u2610\u2612]\s*$/.test(s.trim());
  return depan ? pilih(/([\u2610\u2612])\s*([^\u2610\u2612\n:]+)/g, 1) : pilih(/([^\u2610\u2612\n:?]+?)\s*([\u2610\u2612])/g, 2);
}

/* ---------------- uraian barang ---------------- */

/* Baris-baris kotak barang: isi kontainer ("1X20' CONTAINER SAID TO
   CONTAIN"), kemasan ("10 PACKAGES CONSIST OF :"), dan tiap barangnya.
   Barang yang ditulis di lampiran ikut; label berat & HS di dalamnya
   dibaca sendiri-sendiri. */
function dfUraian(temuan, doc) {
  const hasil = { uraian: [], sUraian: null, kemasan: null, isi: null };
  const sudah = new Map(); // sel -> nomor baris teks yang sudah dipakai
  const pakai = (sel, g) => {
    const s = sudah.get(sel) || sudah.set(sel, new Set()).get(sel);
    return s.has(g) ? false : !!s.add(g);
  };
  const baca = (mentah, s) => mentah.split(/\s*[,;]\s*(?=\d+\s*(?:SETS?|PCS|UNITS?|PIECES)\b)/i).forEach((x) => bacaSatu(x, s));
  const bacaSatu = (teks, s) => {
    let kalimat = teks.replace(/^[*\-\u2022\u2013]+\s*|\s*\*+$/g, "").replace(/[\u2018\u2019]/g, "'").trim();
    const kont = /(\d{1,2})\s*X\s*(20|40|45|53)\s*'?\s*(?:FT|FEET|HC|HQ|GP|DC|DRY|ST)?/i.exec(kalimat);
    if (kont && !hasil.isi) hasil.isi = { v: { jumlah: Number(kont[1]), ukuran: kont[2] }, s, r: teks };
    if (kont) kalimat = kalimat.slice(kont.index + kont[0].length).replace(/^[\s']*(?:CONTAINERS?|CNTR)?\b/i, "");
    kalimat = kalimat.replace(/^\s*(?:SAID\s+TO\s+CONTAIN|S\.?T\.?C\.?)\b\s*:?/i, "").trim();
    const wadah = /^(.*?)\s*\b(?:CONSIST(?:S|ING)?(?:\s+OF)?|CONTAIN(?:S|ING)?|BERISI)\b\s*:?\s*(.*)$/i.exec(kalimat);
    const kemasan = dfKemasan(wadah ? wadah[1] : kalimat);
    // Kata kemasan saja = baris kemasan; "14 PACKAGES TYRE MOLD" = kemasan sekaligus uraiannya
    const sisa = wadah ? wadah[2] : kalimat;
    /* Satu barang dipatah ke beberapa baris (kolom sempit): baris yang tidak
       dibuka jumlah & satuan menyambung barang di atasnya */
    const atas = hasil.uraian.length - 1;
    if (atas >= 0 && !wadah && CD_AWAL_BARANG.test(hasil.uraian[atas]) && !CD_AWAL_BARANG.test(kalimat) && kalimat.length < 60 && !/^(?:TOTAL|SAY|SEE|AS\b)/i.test(kalimat) && /[A-Z0-9]/i.test(kalimat)) {
      hasil.uraian[atas] += ` ${kalimat}`;
      return;
    }
    const hanyaKemasan = kemasan && kemasan.jumlah != null && (wadah || /^\d[\d,.]*\s*(?:\([A-Z ]+\)\s*)?(?:[A-Z]+\s+)?[A-Z()]+\s*(?:OF|:)?\s*$/i.test(kalimat));
    if (kemasan && kemasan.jumlah != null && !hasil.kemasan && !/^(SET|UNIT|PCE)$/.test(kemasan.kode)) hasil.kemasan = { v: kemasan, s, r: teks };
    if (hanyaKemasan && !wadah && !/^(SET|UNIT|PCE)$/.test(kemasan.kode)) return;
    if (!sisa || !/[A-Z]/i.test(sisa) || /^(?:TOTAL|AS\s+(?:PER\s+)?ATTACH|SEE\s+ATTACH|DETAILS?\s+AS|TERLAMPIR|NO\s+COMMERCIAL|FREIGHT)\b/i.test(sisa) || dfKalimat(sisa)) return;
    hasil.uraian.push(sisa);
    hasil.sUraian = hasil.sUraian || s;
  };
  temuan.filter((temu) => temu.kunci === "komoditi" || temu.kunci === "lampiran").forEach((temu) => temu.isi.forEach((x) => pakai(x.sel, x.g) && baca(x.teks, temu.s)));
  // Rincian barang tanpa judul (lampiran di halaman berikutnya): baris berbentuk "1 SET ..."
  const berlabel = new Set(temuan.flatMap((temu) => temu.isi.map((x) => x.sel)));
  if (!hasil.uraian.some((x) => CD_AWAL_BARANG.test(x))) {
    doc.lembar.forEach((l) => l.baris.forEach((b) => {
      const teks = b.sel.filter((c) => !berlabel.has(c)).map((c) => dfRapi(c.teks).trim()).filter(Boolean).join(" ").replace(/^[*\-\u2022\u2013]+\s*/, "");
      if (CD_AWAL_BARANG.test(teks) && b.sel.every((c) => !dfGaris(c).some(dfBerlabel)) && pakai(b.sel[0], 0)) baca(teks, { dok: temuan.length ? temuan[0].s.dok : "", kotak: tt("Lampiran", "Attachment"), hal: b.hal });
    }));
  }
  return hasil;
}

/* ---------------- perlakuan di dalam kalimat ---------------- */

/* "... have been fumigated with METHYL BROMIDE at the dosage of 48 grams per
   cubic meter for 24 hours at 27 C on 18 December 2026 ...": data yang tidak
   punya isian berlabel dibaca dari kalimat pernyataannya. */
const DF_RE_DIPERLAKUKAN = /\b(?:FUMIGATED|TREATED|DIFUMIGASI|DIPERLAKUKAN|DIPANASKAN)\b/i;
function dfKalimatPerlakuan(f, teks, namaDok) {
  const satu = teks.replace(/\s+/g, " ");
  const m = DF_RE_DIPERLAKUKAN.exec(satu);
  if (!m) return;
  const isi = satu.slice(m.index, m.index + 600);
  const s = { dok: namaDok, kotak: tt("Kalimat Pernyataan", "Statement") };
  const taruh = (k, re, urai) => {
    if (f[k]) return;
    const x = re.exec(isi);
    const v = x && urai(x[0]);
    if (v) f[k] = { v, s, r: x[0] };
  };
  if (!f.perlakuan) taruh("fumigan", /METHYL\s*BROMIDE|METIL\s*BROMIDA|CH3BR|SUL(?:F|PH)[UO]RYL\s*FLUORIDE|HEAT\s+TREATMENT|DIELECTRIC/i, (x) => ({ kode: dfKodePerlakuan(x), teks: x }));
  taruh("dosis", /\d+(?:[.,]\d+)?\s*G(?:R|M|MS|RAMS?)?\s*(?:\/|PER\b)\s*(?:M3|M\u00b3|CBM|CU|METER|METRE)/i, dfDosis);
  taruh("lama", /\d+(?:[.,]\d+)?\s*(?:HOURS?|HRS?|JAM|MIN(?:UTE)?S?|MENIT)\b/i, (x) => dfLama(x, ""));
  taruh("suhu", /-?\d+(?:[.,]\d+)?\s*(?:\u00b0|\u00ba|DEG\w*)\s*C?\b/i, dfSuhu);
  taruh("tanggal", /\b(?:ON|DATED?|TANGGAL|PADA)\b.{4,40}/i, dfTanggal);
}

/* ---------------- dokumen utuh ---------------- */

function dfUrai(berkas, jenis) {
  const ispm = jenis === "ISPM";
  // Dua sertifikat dalam satu berkas: bagiannya sendiri saja. Halaman PDF disambung lagi jadi satu lembar
  const bagian = dfSertifikat(berkas);
  const milik = Object.keys(bagian).length > 1 && bagian[jenis];
  const lembar = milik && milik.some((l) => l.baris.some((b) => b.hal)) ? [{ nama: "", baris: milik.flatMap((l) => l.baris) }] : milik;
  const doc = lembar ? { nama: berkas.nama, lembar, teks: dfTeks(lembar) } : berkas;
  const namaDok = ispm ? "ISPM" : tt("Fumigasi", "Fumigation");
  const T = dfTemuan(doc, namaDok);
  const f = {};
  const ada = (v) => v != null && v !== "" && !(Array.isArray(v) && !v.length);
  // Nilai pertama yang terbaca dari label bernama `kunci`
  const ambil = (kunci, urai) => {
    for (const temu of T) {
      if (!temu.baris.length || ![].concat(kunci).includes(temu.kunci)) continue;
      const v = urai(temu.baris[0], temu);
      if (ada(v)) return { v, s: temu.s, r: temu.baris.join("\n") };
    }
    return null;
  };
  const taruh = (k, x) => x && (f[k] = x);
  const cari = (re, kotak, urai) => {
    const m = re.exec(doc.teks);
    const v = m && urai(m);
    return ada(v) ? { v, s: { dok: namaDok, kotak }, r: m[0] } : null;
  };
  const semuaNilai = (kunci, urai) => T.filter((temu) => temu.kunci === kunci && temu.baris.length).map((temu) => ({ v: urai(temu.baris.join("\n"), temu), s: temu.s, r: temu.baris.join("\n") })).filter((x) => ada(x.v));

  // Dokumen
  // Kode AFAS (ID0058MB) di sel sebelahnya bukan bagian nomor sertifikatnya
  const nomor = (x) => {
    const n = x.replace(/\s+\b[A-Z]{2}\d{4}(?:MB|SF|HT|EO)\b\s*$/, "").replace(/[\s,]+(?:dated?|tanggal|tgl)\b.*$/i, "");
    return /\d/.test(n) ? n : "";
  };
  const semuaNomor = semuaNilai("nomor", (x) => nomor(x.split("\n")[0]));
  taruh("nomor", semuaNomor[0] || ambil("nomorLemah", (x) => (/\d/.test(x) && /[/\-.]/.test(x) ? x : "")));
  if (semuaNomor.length > 1) f.nomorSemua = { v: semuaNomor.map((x) => x.v), s: semuaNomor[1].s };
  taruh("registrasi", ambil("registrasi", nomor) || cari(/\b[A-Z]{2}\d{4}(?:MB|SF|HT|EO)\b/, tt("No. Registrasi", "Registration No."), (m) => m[0]));
  taruh("regFumigator", ambil("regFumigator", nomor));
  // Tanpa label sendiri: "No. 118/FS dated 19 Dec 2026", lalu tanggal di baris tanda tangannya
  taruh("terbit", ambil("terbit", dfTanggal) || ambil(["nomor", "nomorLemah"], (x) => (/\b(?:dated?|tanggal|tgl)\b/i.test(x) ? dfTanggal(x) : "")) || dfTanggalTandaTangan(doc, T, namaDok));
  taruh("invoice", ambil("invoice", (x) => (/\d/.test(x) ? [x] : null)));

  // Pihak: baris Alamat yang berlabel sendiri ikut pihak yang disebut labelnya, atau yang terakhir ditulis di kolomnya
  const pihak = { shipper: null, consignee: null, notify: null };
  let akhir = [];
  T.forEach((temu) => {
    if (temu.kunci in pihak) {
      if (!pihak[temu.kunci] && temu.baris.length) pihak[temu.kunci] = { baris: temu.baris.slice(), s: temu.s };
      if (temu.baris.length) akhir = akhir.filter((x) => Math.abs(x.x0 - temu.sel.x0) > DF_LONGGAR).concat({ kunci: temu.kunci, x0: temu.sel.x0 });
    } else if (temu.kunci === "alamat" && temu.baris.length) {
      const sebut = new RegExp(`\\b(?:${DF_PIHAK_KIRI})\\b`, "i").test(temu.cetak) ? "shipper" : new RegExp(`\\b(?:${DF_PIHAK_KANAN})\\b`, "i").test(temu.cetak) ? "consignee" : "";
      const milik = sebut || ((akhir.find((x) => Math.abs(x.x0 - temu.sel.x0) <= DF_LONGGAR) || akhir[akhir.length - 1]) || {}).kunci;
      if (milik && pihak[milik]) pihak[milik].baris.push(...temu.baris);
    }
  });
  Object.entries(pihak).forEach(([k, x]) => x && taruh(k, { v: dfPihak(x.baris), s: x.s, r: x.baris.join("\n") }));

  // Pengangkutan
  const voyage = ambil("voyage", (x) => x);
  const tempat = (x) => dkTempat(x.replace(/\s*,\s*/g, ", "), "laut") || (/[A-Z]{3}/i.test(x) ? { teks: x, kode: "", nama: x, negara: kodeNegara(x) || kodeNegara(x.split(",").pop()) } : null);
  // Rutenya ditulis di belakang nama kapal: "BAHARI NIAGA V.118N from JAKARTA to HO CHI MINH CITY"
  const rute = (x) => /^(.*?)\s+(?:from|ex|dari)\s+(.+?)\s+(?:to|ke)\s+(.+)$/i.exec(x);
  taruh("kapal", ambil("kapal", (x) => {
    const s = (rute(x) || [x, x])[1].replace(/\s+&\s+/g, " / ").replace(/^\s*(?:M\s*\/?\s*V|KM|MT)\b\.?\s*/i, "").replace(/\b(?:VOY(?:AGE)?|V)\s*\.?\s*(?:NO\.?)?\s*[:.-]?\s*(?=[A-Z]{0,2}\d)/i, "V.");
    const k = dkKapal(s) || { nama: s.replace(/[\s/]+$/, ""), voyage: "", teks: x };
    return k.voyage || !voyage ? k : Object.assign({}, k, { voyage: voyage.v });
  }) || (voyage && { v: { nama: "", voyage: voyage.v, teks: voyage.v }, s: voyage.s, r: voyage.r }));
  // "From" / "To" juga dipakai untuk alamat surat: hanya diterima bila isinya memang nama tempat
  const tempatPasti = (x) => dkTempat(x.replace(/\s*,\s*/g, ", "), "laut");
  const dariKapal = (n) => ambil("kapal", (x) => rute(x) && tempat(rute(x)[n]));
  taruh("pol", ambil("pol", tempat) || ambil("dari", tempatPasti) || dariKapal(2));
  taruh("pod", ambil("pod", tempat) || ambil("ke", tempatPasti) || dariKapal(3));
  taruh("negaraTujuan", ambil("negaraTujuan", tempat));
  taruh("negaraAsal", ambil("negaraAsal", (x) => x));
  taruh("etd", ambil("etd", dfTanggal));
  taruh("bl", ambil("bl", (x) => (/\d/.test(x) ? [x] : null)));

  /* Kontainer & segel: semua tempat yang menyebutnya (tautan kiriman, kotak
     nomor kontainer), supaya yang tidak sama di dalam satu dokumen ketahuan */
  const segel = T.filter((temu) => temu.kunci === "segel").flatMap((temu) => temu.baris).flatMap((x) => x.split(/\s*[,;]\s*/)).filter((x) => /\d/.test(x));
  const kontainer = ["tautan", "kontainer"].flatMap((k) => semuaNilai(k, dfKontainer));
  if (!kontainer.length) {
    // Tidak terbaca sebagai nomor kontainer (salah ketik), atau disebut tanpa label
    const mentah = ambil("kontainer", (x) => (/[A-Z]{3,4}\s?\d{5,}/i.test(x) ? [{ no: x.toUpperCase().split(/\s*[/,]\s*|\s{2,}/)[0], segel: (x.split(/\s*[/,]\s*/)[1] || "").trim() }] : null));
    const lepas = dfKontainer(doc.teks).filter((x) => dfKontainerSah(x.no));
    if (mentah) kontainer.push(mentah);
    else if (lepas.length) kontainer.push({ v: lepas, s: { dok: namaDok, kotak: tt("No. Kontainer", "Container No.") } });
  }
  if (kontainer.length) {
    // Daftar terlengkap yang jadi nilainya; yang lain dibandingkan dengannya
    const utama = kontainer.slice().sort((a, b) => b.v.length - a.v.length || b.v.filter((x) => x.segel).length - a.v.filter((x) => x.segel).length)[0];
    if (segel.length) utama.v = utama.v.map((x, i) => (x.segel ? x : Object.assign({}, x, { segel: segel[i] || "" })));
    f.kontainer = utama;
    if (kontainer.length > 1) f.kontainerSemua = { v: kontainer, s: utama.s };
  }

  // Kemasan, berat & barang
  const barang = dfUraian(T, doc);
  taruh("isiKontainer", barang.isi);
  taruh("jenisKemasan", ambil("jenisKemasan", (x) => dfKemasan(x) || { jumlah: null, kode: "", nama: x.toUpperCase(), kayu: /WOOD|KAYU/i.test(x), teks: x.toUpperCase() }));
  /* Kolom jumlah sebuah tabel: baris TOTAL-nya, atau jumlah baris-barisnya.
     Kolom Qty yang hanya angka menghitung barangnya, bukan kemasannya. */
  const satuKemasan = (x) => dfKemasan(x) || (/^\d+$/.test(x) ? { jumlah: Number(x), kode: "", nama: "", kayu: false, teks: x } : null);
  const kemasan = (x, temu) => {
    const isi = satuKemasan(x);
    const berangka = temu.kunci === "jumlah" && isi && !isi.kode;
    if (!isi || (berangka && (temu.isi.length > 1 || temu.lembar.baris[temu.r].sel.some((c) => /^\s*(?:UNIT|UOM|SATUAN)\b/i.test(c.teks))))) return null;
    if (temu.isi.length < 2) return isi;
    const { n } = dfTotalKolom(temu, (y) => (satuKemasan(y) || {}).jumlah);
    return Object.assign({}, isi, { jumlah: n, teks: `${n} ${isi.nama}`.trim() });
  };
  const jumlah = ambil("koli", kemasan) || ambil("jumlah", kemasan);
  taruh("kemasan", barang.kemasan || jumlah || (f.jenisKemasan && f.jenisKemasan.v.jumlah != null ? f.jenisKemasan : null)); // "Packing : 5 WOODEN BOXES"
  if (barang.kemasan) taruh("jumlah", jumlah);
  if (barang.uraian.length) f.uraian = { v: barang.uraian, s: barang.sUraian, r: barang.uraian.join("\n") };
  const gaya = dfGaya(T.filter((temu) => /^(?:bruto|neto|volume)$/.test(temu.kunci)).flatMap((temu) => temu.baris));
  ["bruto", "neto", "volume"].forEach((k) => {
    let lain = {};
    const x = ambil(k, (teks, temu) => {
      const angka = dfAngka(teks, gaya, k === "volume");
      if (!angka) return null;
      const kali = /\b(?:MT|TONS?)\b/i.test(teks) ? 1000 : 1;
      const total = temu.isi.length > 1 ? dfTotalKolom(temu, (y) => (dfAngka(y, gaya, k === "volume") || {}).n) : null;
      lain = total ? { jumlahBaris: total.jumlahBaris * kali } : angka.tulis ? { salah: { tulis: angka.tulis, betul: angka.betul } } : {};
      return (total ? total.n : angka.n) * kali;
    });
    if (x) f[k] = Object.assign(x, lain);
  });
  const hs = [];
  T.filter((temu) => temu.kunci === "hs").forEach((temu) => temu.baris.forEach((x) => (x.match(/\d{4}[\d.]*/g) || []).forEach((d) => {
    const kode = d.replace(/[.]+$/, "");
    if (/^\d{4,10}$/.test(kode.replace(/\D/g, "")) && !hs.includes(kode)) hs.push(kode);
  })));
  if (hs.length) f.hs = { v: hs, s: T.find((temu) => temu.kunci === "hs").s, r: hs.join(", ") };
  else dkLengkapiBarang(f, doc.teks, (kotak) => dkF(namaDok, 1, kotak));

  // Perlakuan
  const perlakuan = (x, temu) => {
    const dua = temu.baris.slice(0, 2).join(" "); // "METHYL" | "BROMIDE" di kolom sempit
    return dfKodePerlakuan(x) || !dfKodePerlakuan(dua) ? { kode: dfKodePerlakuan(x), teks: x } : { kode: dfKodePerlakuan(dua), teks: dua };
  };
  taruh("perlakuan", ambil("perlakuan", perlakuan));
  taruh("fumigan", ambil("fumigan", perlakuan));
  const judul = doc.lembar[0].baris.slice(0, 16).flatMap((b) => b.sel.map((c) => dfRapi(c.teks).trim())).find((x) => DF_RE_JUDUL.test(x) && x.length < 110 && !/:\s*\S/.test(x));
  if (judul) f.judul = { v: judul.replace(/\s+/g, " "), s: { dok: namaDok, kotak: tt("Judul", "Title") } };
  const tempatTanggal = ambil("tempatTanggal", (x) => x);
  // "17 Dec 2026 14:00 to 18 Dec" | "2026 14:00": rentangnya terpotong ke baris berikutnya
  const terpotong = /(?:\bto|-|\u2013|s\/d|sampai|until|till|\b\d{1,2}\s+[a-z]{3,9}\.?,?)$/i;
  taruh("tanggal", ambil("tanggal", (x, temu) => dfTanggal(terpotong.test(x) && temu.baris[1] ? `${x} ${temu.baris[1]}` : x)) || (tempatTanggal && dfTanggal(tempatTanggal.v) ? { v: dfTanggal(tempatTanggal.v), s: tempatTanggal.s, r: tempatTanggal.r } : null));
  taruh("mulai", ambil("mulai", (x) => dfTanggal(x)));
  taruh("tempat", ambil("tempat", (x, temu) => temu.baris.join(" ").replace(/\b(?:street address|suburb\/town\/city|country|postcode)\b/gi, "").replace(/\s+/g, " ").trim()) || (tempatTanggal ? { v: tempatTanggal.v.replace(/[,\s]*\b(?:\d{1,2}\s+\w+\s+\d{4}|\w+\s+\d{1,2}\s*,?\s+\d{4}|[\d/.-]{8,10})\s*$/, ""), s: tempatTanggal.s } : null));
  const fumigator = ambil("fumigator", (x) => x);
  if (fumigator) {
    const reg = /\b[A-Z]{2}\s?\d{4}\s?(?:MB|SF|HT|EO)\b/.exec(fumigator.v.toUpperCase());
    if (reg && (!f.registrasi || f.registrasi.s.kotak === tt("No. Registrasi", "Registration No."))) f.registrasi = { v: reg[0].replace(/\s/g, ""), s: fumigator.s };
    f.fumigator = { v: fumigator.v.replace(/\b[A-Z]{2}\s?\d{4}\s?(?:MB|SF|HT|EO)\b/i, "").replace(/[\s,\-(/]+$/, "").trim(), s: fumigator.s, r: fumigator.r };
  }
  taruh("dosis", ambil("dosis", dfDosis));
  taruh("dosisPakai", ambil("dosisPakai", dfDosis));
  taruh("lama", ambil("lama", (x, temu) => dfLama(x, temu.cetak)) || ambil("lamaLemah", (x) => (/\d\s*(?:H(?:OU)?RS?|JAM|MIN\w*|MENIT)\b/i.test(x) ? dfLama(x, "") : null)));
  taruh("suhu", ambil("suhu", dfSuhu));
  // "Core temperature: 56 C for 30 minutes": lamanya ikut baris suhu
  const lamaSuhu = !f.lama && f.suhu && /\d+\s*(?:MIN\w*|MENIT|HOURS?|HRS?|JAM)\b/i.exec(f.suhu.r);
  if (lamaSuhu) f.lama = { v: dfLama(lamaSuhu[0], ""), s: f.suhu.s, r: lamaSuhu[0] };
  taruh("tlv", ambil("tlv", (x) => dkAngka((/[\d.,]+/.exec(x) || [""])[0])));
  dfKalimatPerlakuan(f, doc.teks, namaDok);
  /* Tanpa isian Fumigant: gasnya sering hanya disebut di judulnya ("METHYL
     BROMIDE FUMIGATION CERTIFICATE"), atau di ujung nomor AFAS-nya (ID0058MB) */
  const gasDari = (x) => {
    const kode = x ? dfKodePerlakuan(x.v) : "";
    return kode ? { v: { kode, teks: DF_PERLAKUAN.find(([k]) => k === kode)[1].exec(x.v.toUpperCase())[0] }, s: x.s } : null;
  };
  if (!f.fumigan && !(f.perlakuan && f.perlakuan.v.kode)) taruh("fumigan", gasDari(f.judul) || (f.registrasi && gasDari({ v: f.registrasi.v.replace(/^.*\d(?=[A-Z]{2}$)/, ""), s: f.registrasi.s })));
  taruh("marka", ambil("marka", (x, temu) => dfMarka(temu.baris.join(" "))) || (ispm && cari(/\b(?!NO\b)([A-Z]{2})\s*[-\u2013]\s*(\d{2,4})\b[\s\S]{0,40}?\b(HT|MB|DH|SF)\b/, tt("Tanda IPPC", "IPPC Mark"), (m) => (NEGARA_PER_KODE.has(m[1]) ? dfMarka(`${m[1]}-${m[2]} ${m[3]}`) : null))));
  taruh("kulit", cari(/\b(?:DE-?BARK(?:ED|ING)?|BARK[\s-]*FREE|FREE\s+(?:FROM|OF)\s+BARK|BEBAS\s+KULIT|TANPA\s+KULIT)\b/i, tt("Pernyataan Bebas Kulit Kayu", "Bark-Free Statement"), (m) => m[0]));
  taruh("rujukan", cari(DF_RE_ISPM, tt("Pernyataan", "Statement"), () => "ISPM#15"));

  // Pilihan bercentang
  const centang = (kunci) => {
    const temu = T.find((x) => x.kunci === kunci);
    if (!temu) return null;
    const pilihan = dfCentang(temu.lembar, temu.r, temu.lembar.baris[temu.r].sel.indexOf(temu.sel));
    if (pilihan.length) return { v: pilihan, s: temu.s };
    /* Tanpa kotak centang: satu pilihan saja = yang berlaku. Beberapa pilihan
       sekaligus = centangnya tidak terbaca (digambar di PDF), jadi tidak ditebak. */
    const teks = temu.lembar.baris[temu.r].sel.slice(temu.lembar.baris[temu.r].sel.indexOf(temu.sel)).map((c) => dfRapi(c.teks)).join(" ").replace(temu.cetak, "").replace(/^[\s:?]+/, "").replace(/\s+/g, " ").trim();
    const satu = (teks.match(/\b(?:COMMODITY|PACK(?:ING|AGING)|CONTAINER|CHAMBER|STACK|BOTH)\b/gi) || []).length < 2;
    return teks && satu ? { v: [{ nama: teks, ya: true }], s: temu.s } : null;
  };
  taruh("sasaran", centang("sasaran"));
  taruh("cara", centang("cara"));
  doc.lembar.some((l) => l.baris.some((b, r) => {
    const k = b.sel.findIndex((c) => /conform\s+to\s+the\s+plastic\s+wrapping|plastic\s+wrapping\s*,?\s*impervious/i.test(c.teks));
    const pilihan = k < 0 ? [] : dfCentang(l, r, k).filter((x) => /^(?:yes|no|ya|tidak)\b/i.test(x.nama));
    if (pilihan.length) f.syarat = { v: pilihan, s: { dok: namaDok, kotak: tt("Syarat Plastik, Lapisan & Tebal Kayu", "Wrapping, Surface & Timber Thickness") } };
    return pilihan.length > 0;
  }));
  return { jenis: ispm ? "ISPM" : "FUMIGASI", nama: doc.nama, f };
}

/* Tanggal sertifikat tanpa label: "Jakarta, December 30, 2026" atau tanggal
   di baris tanda tangan -- tanggal terakhir yang bukan milik label mana pun */
function dfTanggalTandaTangan(doc, T, namaDok) {
  const berlabel = new Set(T.flatMap((temu) => temu.isi.map((x) => x.sel)));
  let hasil = null;
  doc.lembar.forEach((l) => l.baris.forEach((b) => b.sel.forEach((c) => {
    const teks = dfRapi(c.teks).trim();
    if (berlabel.has(c) || teks.length > 60 || dfGaris(c).some(dfBerlabel) || /\b(?:REV|FORM|EDITION|VERSION|VALID|BERLAKU)/i.test(teks)) return;
    const iso = dfTanggal(teks);
    if (iso) hasil = { v: iso, s: { dok: namaDok, kotak: [tt("Tanda Tangan", "Signature"), c.alamat].filter(Boolean).join(" \u00b7 "), hal: b.hal }, r: teks };
  })));
  return hasil;
}
