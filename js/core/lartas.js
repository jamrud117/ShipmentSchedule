"use strict";

/* LARTAS & FTA — dokumen yang wajib / menguntungkan menurut barangnya
   (buku Import).

   1. LARTAS PER HS CODE. Database HS Code (hs_code_master.lartas,
      migration-lampiran-lartas-kebutuhan.sql) menandai HS yang wajib
      PI (Persetujuan Impor), LS (Laporan Surveyor) atau SNI. PI & LS
      kebanyakan hanya untuk barang modal TIDAK BARU (BMTB), jadi
      tandanya berlaku untuk barang BUKAN BARU saja -- kecuali HS yang
      ditandai SELALU: dokumennya wajib apa pun kondisi barangnya (23 Des
      2026). SNI selalu. Barang yang kena -> dokumennya wajib ada di
      jadwal.

   2. BARANG BUKAN BARU. Barang ber-Kondisi 2 (BUKAN BARU) wajib PI --
      Permendag 24/2025 tentang impor barang dalam keadaan tidak baru,
      Pasal 5 (PI sebelum barang masuk daerah pabean). Verifikasi
      surveyor + LS hanya untuk HS tertentu (Pasal 7), jadi LS-nya
      mengikuti tanda di Database HS Code, bukan aturan ini.

   3. COO & FTA. Negara asal barang yang punya perjanjian dagang (FTA)
      dengan Indonesia -> COO (SKA) dengan form skemanya memberi tarif
      bea masuk preferensi. Ditampilkan sebagai petunjuk di tahap COO &
      kartu Dokumen Pelengkap Pabean -- bukan kewajiban.

   "Terpenuhi" dibaca dari kartu Dokumen Pelengkap Pabean: PI / LS
   dianggap ada begitu satu nomornya terisi. SNI tidak punya isian
   sendiri (sertifikatnya di Dokumen Lain), jadi hanya diingatkan. */

const LARTAS_KODE = ["PI", "LS", "SNI"];
const LARTAS_INFO = {
  PI: { get nama() { return tt("PI (Persetujuan Impor)", "PI (Import Approval)"); } },
  LS: { get nama() { return tt("LS (Laporan Surveyor)", "LS (Surveyor Report)"); } },
  // singkat: label sepertiga kotak HS Code -- satu baris, sejajar PI & LS
  SNI: {
    get nama() { return tt("SNI (Standar Nasional Indonesia)", "SNI (Indonesian National Standard)"); },
    get singkat() { return tt("SNI (Standar Nasional)", "SNI (National Standard)"); },
  },
};

/* Kolom lartas (text[]) -> [{ kode, selalu }] menurut urutan baku; kode
   lain dibuang. Kode yang tertulis SEKALI ("LS") = barang bukan baru saja,
   DUA KALI (["LS", "LS"]) = selalu wajib. Ditulis begitu, bukan dengan kode
   baru, supaya tidak perlu migrasi dan versi aplikasi yang lama tetap
   membacanya sebagai LS. */
function bacaLartas(x) {
  const daftar = (Array.isArray(x) ? x : String(x == null ? "" : x).split(/[\s,;/]+/)).map((v) => String(v || "").trim().toUpperCase());
  return LARTAS_KODE.map((kode) => ({ kode, n: daftar.filter((v) => v === kode).length }))
    .filter((k) => k.n)
    .map(({ kode, n }) => ({ kode, selalu: kode === "SNI" || n > 1 }));
}
const tulisLartas = (daftar) => daftar.flatMap(({ kode, selalu }) => (selalu && kode !== "SNI" ? [kode, kode] : [kode]));

const hsDelapanDigit = (kode) => String(kode == null ? "" : kode).replace(/\D/g, "").slice(0, 8);

/* HS 8 digit -> lartasnya, Map(kode -> selalu), dari Database HS Code (hsCodeRows,
   dimuat hscode-view.js). Disusun ulang hanya kalau isi database berubah
   (versiHsCode naik tiap dimuat / ditambah / diubah / dihapus). */
let petaLartasSimpan = { versi: -1, peta: new Map() };
function petaLartasHs() {
  const rows = typeof hsCodeRows !== "undefined" ? hsCodeRows : [];
  const versi = typeof versiHsCode !== "undefined" ? versiHsCode : rows.length;
  if (petaLartasSimpan.versi === versi && petaLartasSimpan.rows === rows) return petaLartasSimpan.peta;
  const peta = new Map();
  rows.forEach((r) => {
    const hs = hsDelapanDigit(r.hs_code);
    const lartas = bacaLartas(r.lartas);
    if (hs.length !== 8 || !lartas.length) return;
    if (!peta.has(hs)) peta.set(hs, new Map());
    lartas.forEach((k) => peta.get(hs).set(k.kode, k.selalu || !!peta.get(hs).get(k.kode)));
  });
  petaLartasSimpan = { versi, rows, peta };
  return peta;
}

// Dokumen yang wajib untuk satu barang menurut HS & kondisinya: ["PI", "LS"], [] bila tidak ada
function lartasHsCode(hsCode, bukanBaru) {
  const milik = petaLartasHs().get(hsDelapanDigit(hsCode));
  return milik ? LARTAS_KODE.filter((k) => milik.has(k) && (bukanBaru || milik.get(k))) : [];
}

/* KEBUTUHAN LARTAS satu jadwal: { PI: [alasan], LS: [...], SNI: [...] }
   -- alasan { hs, barang, bekas }: hs kosong = aturan 2 (barang bukan baru),
   bekas = karena barangnya bukan baru. `items` boleh diberikan (form:
   draftItems); bawaannya barang jadwalnya. */
function kebutuhanLartas(s, items) {
  const out = { PI: [], LS: [], SNI: [] };
  if (!s || s.mode === "export") return out;
  (items || s.items || []).forEach((it) => {
    if (!it) return;
    const hs = hsDelapanDigit(it.hsCode);
    const bukanBaru = kodeKondisiBarang(it.kondisiBarang) === "2";
    const kode = lartasHsCode(hs, bukanBaru);
    /* Nama tampilan barang (itemDisplayName: gabungan 5 kolom CEISA) baru
       dirakit untuk barang yang memang berlartas -- dipanggil untuk SEMUA
       barang semua jadwal tiap lonceng notifikasi & Ringkasan dihitung. */
    if (!kode.length && !bukanBaru) return;
    const barang = (typeof itemDisplayName === "function" ? itemDisplayName(it) : it.namaBarang) || "";
    if (!String(barang).trim() && !it.hsCode) return;
    kode.forEach((k) => out[k].push({ hs, barang, bekas: bukanBaru && k !== "SNI" }));
    if (bukanBaru && kode.indexOf("PI") < 0) out.PI.push({ hs: "", barang, bekas: true });
  });
  return out;
}

/* PI / LS yang WAJIB tapi BELUM ADA nomornya di Dokumen Pelengkap
   Pabean: ["PI", "LS"]. `dok` boleh diberikan (form: draftDokPelengkap). */
function lartasKurang(s, items, dok) {
  const perlu = kebutuhanLartas(s, items);
  const d = dok || dokPelengkapJadwal(s);
  const ada = (j) => ((d && d[j]) || []).some((x) => String((x && x.nomor) || "").trim());
  return ["PI", "LS"].filter((k) => perlu[k].length && !ada(k.toLowerCase()));
}

/* ------------------------------------------------------------------
   PERJANJIAN DAGANG (FTA) YANG BERLAKU UNTUK IMPOR KE INDONESIA

   Dipakai sebagai petunjuk COO, bukan perhitungan tarif. Form SKA
   ditulis hanya bila namanya baku. Sumber: portal FTA DJBC
   (ftadjbc.info) & daftar perjanjian berlaku Kemendag; diperiksa
   Oktober 2026. Perjanjian yang baru berlaku (mis. Indonesia-Kanada,
   Indonesia-Uni Eropa) ditambahkan di sini begitu berlaku.
------------------------------------------------------------------ */
const NEGARA_ASEAN = ["BN", "KH", "LA", "MY", "MM", "PH", "SG", "TH", "VN"];
const FTA_INDONESIA = [
  { kode: "ATIGA", form: "Form D", negara: NEGARA_ASEAN },
  { kode: "ACFTA", form: "Form E", negara: ["CN"] },
  { kode: "AKFTA", form: "Form AK", negara: ["KR"] },
  { kode: "IK-CEPA", form: "", negara: ["KR"] },
  { kode: "AJCEP", form: "Form AJ", negara: ["JP"] },
  { kode: "IJEPA", form: "Form IJEPA", negara: ["JP"] },
  { kode: "AIFTA", form: "Form AI", negara: ["IN"] },
  { kode: "AANZFTA", form: "Form AANZ", negara: ["AU", "NZ"] },
  { kode: "IA-CEPA", form: "", negara: ["AU"] },
  { kode: "AHKFTA", form: "Form AHK", negara: ["HK"] },
  { kode: "RCEP", form: "Form RCEP", negara: NEGARA_ASEAN.concat(["CN", "JP", "KR", "AU", "NZ"]) },
  { kode: "IP-PTA", form: "Form IP", negara: ["PK"] },
  { kode: "IC-CEPA", form: "", negara: ["CL"] },
  { kode: "IE-CEPA", form: "", negara: ["CH", "NO", "IS", "LI"] },
  { kode: "IUAE-CEPA", form: "", negara: ["AE"] },
  { kode: "IM-PTA", form: "", negara: ["MZ"] },
  // Berlaku 1 Des 2026 (PMK 83 & 84/2026; Declaration of Origin, kode fasilitas 76)
  { kode: "ICA-CEPA", form: "", negara: ["CA"] },
];

/* ------------------------------------------------------------------
   JENIS COO (SKEMA TARIF PREFERENSI) SATU BARANG

   Tidak semua COO membuat BM 0%: tarif preferensinya ditetapkan PMK
   masing-masing perjanjian PER POS TARIF (HS Code) -- bisa 0%, bisa
   5% dari MFN 15%, dst. -- dan berubah menurut jadwal penurunan
   tarifnya. Fasilitas COO barang (item.skb, jenis "E-COO") karena itu
   mencatat skemanya (`skema`, kode di bawah) dan tarif preferensinya
   (`tarif`, %): tarif-hs.js mencarikan tarif itu dari Tabel Tarif
   Preferensi (hs_tarif_preferensi) menurut HS Code + skema, dan
   customs.js memakainya (tarifBmBarangBerlaku). Bila tarif umum (MFN)
   lebih rendah, yang berlaku MFN (ketentuan PMK tiap skema).

   `fasilitas` = kode fasilitas CEISA yang dicantumkan di PIB (Referensi
   Fasilitas CEISA 4.0; ftadjbc.info) -- draft CEISA membawa skema COO
   barang lewat kode ini. RCEP PER NEGARA MITRA: Indonesia menetapkan
   tarif RCEP berbeda per mitra (tariff differentials, PMK
   221-226/PMK.010/2022), jadi tarifnya dicatat per mitra. Form SKA
   ditulis hanya bila namanya baku (sama dengan FTA_INDONESIA).
------------------------------------------------------------------ */
const SKEMA_COO = [
  { kode: "ATIGA", form: "Form D", fasilitas: "06", mitra: ["ASEAN", "ASEAN"], negara: NEGARA_ASEAN },
  { kode: "ACFTA", form: "Form E", fasilitas: "54", mitra: ["China", "China"], negara: ["CN"] },
  { kode: "AKFTA", form: "Form AK", fasilitas: "55", mitra: ["Korea", "Korea"], negara: ["KR"] },
  { kode: "IK-CEPA", form: "Form KI-CEPA", fasilitas: "72", mitra: ["Korea", "Korea"], negara: ["KR"] },
  { kode: "AJCEP", form: "Form AJ", fasilitas: "61", mitra: ["Jepang", "Japan"], negara: ["JP"] },
  { kode: "IJEPA", form: "Form IJEPA", fasilitas: "56", mitra: ["Jepang", "Japan"], negara: ["JP"] },
  { kode: "AIFTA", form: "Form AI", fasilitas: "57", mitra: ["India", "India"], negara: ["IN"] },
  { kode: "AANZFTA", form: "Form AANZ", fasilitas: "58", mitra: ["Australia & Selandia Baru", "Australia & New Zealand"], negara: ["AU", "NZ"] },
  { kode: "IA-CEPA", form: "", fasilitas: "65", mitra: ["Australia", "Australia"], negara: ["AU"] },
  { kode: "AHKFTA", form: "Form AHK", fasilitas: "64", mitra: ["Hong Kong", "Hong Kong"], negara: ["HK"] },
  { kode: "RCEP-ASEAN", form: "Form RCEP", fasilitas: "69", rcep: true, mitra: ["ASEAN", "ASEAN"], negara: NEGARA_ASEAN },
  { kode: "RCEP-AU", form: "Form RCEP", fasilitas: "69", rcep: true, mitra: ["Australia", "Australia"], negara: ["AU"] },
  { kode: "RCEP-CN", form: "Form RCEP", fasilitas: "69", rcep: true, mitra: ["China", "China"], negara: ["CN"] },
  { kode: "RCEP-JP", form: "Form RCEP", fasilitas: "69", rcep: true, mitra: ["Jepang", "Japan"], negara: ["JP"] },
  { kode: "RCEP-KR", form: "Form RCEP", fasilitas: "69", rcep: true, mitra: ["Korea", "Korea"], negara: ["KR"] },
  { kode: "RCEP-NZ", form: "Form RCEP", fasilitas: "69", rcep: true, mitra: ["Selandia Baru", "New Zealand"], negara: ["NZ"] },
  { kode: "IP-PTA", form: "Form IP", fasilitas: "59", mitra: ["Pakistan", "Pakistan"], negara: ["PK"] },
  { kode: "IC-CEPA", form: "", fasilitas: "63", mitra: ["Chili", "Chile"], negara: ["CL"] },
  { kode: "IE-CEPA", form: "", fasilitas: "67", mitra: ["EFTA", "EFTA"], negara: ["CH", "NO", "IS", "LI"] },
  { kode: "IUAE-CEPA", form: "Form IUAE", fasilitas: "74", mitra: ["Uni Emirat Arab", "United Arab Emirates"], negara: ["AE"] },
  { kode: "IM-PTA", form: "", fasilitas: "66", mitra: ["Mozambik", "Mozambique"], negara: ["MZ"] },
  { kode: "ICA-CEPA", form: "", fasilitas: "76", mitra: ["Kanada", "Canada"], negara: ["CA"] },
  { kode: "D-8", form: "", fasilitas: "68", mitra: ["D-8", "D-8"], negara: [] },
  { kode: "PALESTINA", form: "", fasilitas: "62", mitra: ["Palestina", "Palestine"], negara: ["PS"] },
];
const SKEMA_COO_PER_KODE = new Map(SKEMA_COO.map((s) => [s.kode, s]));
// Huruf & angka saja: "IK-CEPA" = "IKCEPA", "Form E" = "FORME"
const kunciSkemaCoo = (v) => String(v == null ? "" : v).toUpperCase().replace(/[^A-Z0-9]/g, "");

// Kode skema yang dikenal, atau "" (kode lama / salah ketik tidak ikut tersimpan)
function skemaCooBaku(v) {
  const k = String(v == null ? "" : v).trim().toUpperCase();
  if (SKEMA_COO_PER_KODE.has(k)) return k;
  const kunci = kunciSkemaCoo(k);
  const sk = kunci && SKEMA_COO.find((s) => kunciSkemaCoo(s.kode) === kunci);
  return sk ? sk.kode : "";
}

/* Nama tampil: "ACFTA · Form E", "IA-CEPA", "RCEP · China". `panjang`:
   pilihan di kotak (mitra ikut, "ACFTA · Form E (China)"). */
function labelSkemaCoo(kode, panjang) {
  const s = SKEMA_COO_PER_KODE.get(skemaCooBaku(kode));
  if (!s) return "";
  const mitra = tt(s.mitra[0], s.mitra[1]);
  if (s.rcep) return `RCEP · ${mitra}`;
  const dasar = s.form ? `${s.kode} · ${s.form}` : s.kode;
  return panjang ? `${dasar} (${mitra})` : dasar;
}

/* Teks skema / form di dokumen COO ("AKFTA", "FORM AK", "ASEAN-KOREA FREE
   TRADE AREA", "IK-CEPA", "E-COO · FORM D") -> kode skema, atau "".
   Dicocokkan per KATA (gabungan 1-4 kata berurutan), bukan potongan di
   tengah kata: "FORM E" cocok, "FORMERLY" tidak; "AFTA" tidak ikut
   tertangkap di dalam "AKFTA". RCEP butuh negara mitra (kode / nama
   negara penerbit atau asal barang): tanpa itu "". */
const SKEMA_COO_ALIAS = [
  ["ATIGA", ["ATIGA", "AFTA", "CEPT", "FORMD", "ASEANTRADEINGOODS"]],
  ["ACFTA", ["ACFTA", "FORME", "ASEANCHINA", "CHINAASEAN"]],
  ["AKFTA", ["AKFTA", "FORMAK", "ASEANKOREA", "KOREAASEAN"]],
  ["IK-CEPA", ["IKCEPA", "KICEPA", "INDONESIAKOREA", "KOREAINDONESIA"]],
  ["AJCEP", ["AJCEP", "AJCEPA", "FORMAJ", "ASEANJAPAN"]],
  ["IJEPA", ["IJEPA", "JIEPA", "INDONESIAJAPAN"]],
  ["AIFTA", ["AIFTA", "FORMAI", "ASEANINDIA"]],
  ["AANZFTA", ["AANZFTA", "FORMAANZ", "ASEANAUSTRALIANEWZEALAND", "ASEANAUSTRALIA"]],
  ["IA-CEPA", ["IACEPA", "INDONESIAAUSTRALIA"]],
  ["AHKFTA", ["AHKFTA", "FORMAHK", "ASEANHONGKONG"]],
  ["IP-PTA", ["IPPTA", "FORMIP", "INDONESIAPAKISTAN"]],
  ["IC-CEPA", ["ICCEPA", "INDONESIACHILE"]],
  ["IE-CEPA", ["IECEPA", "EFTA", "INDONESIAEFTA"]],
  ["IUAE-CEPA", ["IUAECEPA", "IUAE", "FORMIUAE", "INDONESIAUAE", "INDONESIAUNITEDARABEMIRATES"]],
  ["IM-PTA", ["IMPTA", "INDONESIAMOZAMBIQUE"]],
  ["ICA-CEPA", ["ICACEPA", "INDONESIACANADA"]],
  ["D-8", ["D8", "PTAD8"]],
  ["PALESTINA", ["PALESTINA", "PALESTINE", "INDONESIAPALESTINA", "INDONESIAPALESTINE"]],
  ["RCEP", ["RCEP", "FORMRCEP", "REGIONALCOMPREHENSIVEECONOMICPARTNERSHIP"]],
];
const SKEMA_COO_ALIAS_PETA = new Map([].concat(...SKEMA_COO_ALIAS.map(([kode, daftar]) => daftar.map((a) => [a, kode]))));

// Negara mitra (kode atau nama) -> varian RCEP-nya, atau ""
function skemaRcepNegara(negara) {
  const n = String(negara == null ? "" : negara).trim();
  if (!n) return "";
  let kode = /^[A-Za-z]{2}$/.test(n) ? n.toUpperCase() : "";
  if (!kode && typeof kodeNegara === "function") kode = kodeNegara(n) || "";
  if (!kode && /ASEAN/i.test(n)) return "RCEP-ASEAN";
  const s = SKEMA_COO.find((x) => x.rcep && x.negara.indexOf(kode) >= 0);
  return s ? s.kode : "";
}

function skemaCooDari(teks, negara) {
  const kata = String(teks == null ? "" : teks).toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  for (let i = 0; i < kata.length; i++) {
    for (let n = Math.min(4, kata.length - i); n >= 1; n--) {
      const kode = SKEMA_COO_ALIAS_PETA.get(kata.slice(i, i + n).join(""));
      if (!kode) continue;
      return kode === "RCEP" ? skemaRcepNegara(negara) : kode;
    }
  }
  return "";
}

/* Jenis COO yang berlaku untuk negara asal barang (kode / nama): ["ACFTA",
   "RCEP-CN"] untuk CN. Satu-satunya -> boleh langsung dipilih. */
function skemaCooNegara(negara) {
  const n = String(negara == null ? "" : negara).trim();
  let kode = /^[A-Za-z]{2}$/.test(n) ? n.toUpperCase() : "";
  if (!kode && n && typeof kodeNegara === "function") kode = kodeNegara(n) || "";
  return kode ? SKEMA_COO.filter((s) => s.negara.indexOf(kode) >= 0).map((s) => s.kode) : [];
}

/* Jenis COO yang terpilih sendiri menurut negara asal barangnya: ketentuan
   pengguna (24 Des 2026) Korea AKFTA & China ACFTA, atau satu-satunya jenis
   untuk negara itu (IN -> AIFTA). Negara lain yang punya beberapa jenis: ""
   -- dipilih sendiri. */
const SKEMA_COO_BAWAAN = { KR: "AKFTA", CN: "ACFTA" };
function skemaCooBawaan(negara) {
  const calon = skemaCooNegara(negara);
  return calon.length === 1 ? calon[0] : SKEMA_COO_BAWAAN[kodeNegara(negara)] || "";
}

/* Kode fasilitas CEISA (DOKUMEN draft: "55", "06", "6") -> kode skema;
   69 (RCEP) menurut negara mitra / asal barang. */
function skemaCooDariFasilitas(kode, negara) {
  const n = Number(String(kode == null ? "" : kode).trim());
  if (!String(kode == null ? "" : kode).trim() || !isFinite(n)) return "";
  const s = SKEMA_COO.find((x) => Number(x.fasilitas) === n);
  if (!s) return "";
  return s.rcep ? skemaRcepNegara(negara) : s.kode;
}

const skemaFtaNegara = (kode) => FTA_INDONESIA.filter((f) => f.negara.indexOf(kode) >= 0);
const teksSkemaFta = (f) => (f.form ? `${f.kode} (${f.form})` : f.kode);

// Kode negara asal barang-barang sebuah jadwal, unik, menurut urutan barang
function negaraAsalBarang(items) {
  const out = [];
  (items || []).forEach((it) => {
    const k = it && typeof kodeNegara === "function" ? kodeNegara(it.negaraAsal) : "";
    if (k && k !== "ID" && out.indexOf(k) < 0) out.push(k);
  });
  return out;
}

/* Satu kalimat petunjuk COO (buku Import), "" bila negara asal belum
   diisi: skema FTA per negara asal, atau keterangan bahwa negaranya
   tidak punya FTA -- COO-nya tidak menurunkan tarif. */
function petunjukFtaCoo(s, items) {
  if (!s || s.mode === "export") return "";
  const negara = negaraAsalBarang(items || s.items);
  if (!negara.length) return "";
  const dengan = negara.filter((k) => skemaFtaNegara(k).length);
  const tanpa = negara.filter((k) => !skemaFtaNegara(k).length);
  if (!dengan.length) {
    return tt(
      `${tanpa.join(", ")} tidak punya perjanjian dagang (FTA) dengan Indonesia, jadi COO tidak menurunkan bea masuknya.`,
      `${tanpa.join(", ")} has no trade agreement (FTA) with Indonesia, so a COO does not lower the import duty.`,
    );
  }
  const bagian = dengan.map((k) => `${k}: ${skemaFtaNegara(k).map(teksSkemaFta).join(" · ")}`);
  const sisa = tanpa.length ? tt(`; ${tanpa.join(", ")}: tanpa FTA`, `; ${tanpa.join(", ")}: no FTA`) : "";
  return tt(`Ada tarif preferensi dengan COO. ${bagian.join("; ")}${sisa}.`, `A COO gives a preferential rate. ${bagian.join("; ")}${sisa}.`);
}
