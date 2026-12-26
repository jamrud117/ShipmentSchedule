"use strict";

/* ==================================================================
   BELAJAR DARI RIWAYAT PENGIRIMAN

   Angka di prediction-config.js adalah tebakan terbaik SEBELUM ada
   data. Berkas ini menggantikannya dengan yang benar-benar terjadi,
   begitu jadwal yang sudah selesai cukup banyak terkumpul pada rute
   yang sama.

   YANG DIPELAJARI, DAN DARI BUKTI APA:

     lama transit      ETD -> tanggal Manifest.
                       Manifest diajukan setelah alat angkut tiba, jadi
                       tanggalnya bukti terkuat kapan barang BENAR-BENAR
                       sampai. Kalau Manifest belum ada, dipakai ETA
                       bermode Manual — angka yang dipastikan forwarder,
                       bukan hasil hitungan mesin sendiri. ETA otomatis
                       sengaja TIDAK dipakai: mempelajari keluaran
                       sendiri hanya akan meneguhkan asumsi awal
                       berulang-ulang tanpa ada kenyataan yang masuk.

     clearance         tanggal PIB -> tanggal SPPB (hari kerja).
     antar ke pabrik   tanggal SPPB -> Tanggal In Factory (hari kerja).

   Riwayat DIGABUNG dengan angka konfigurasi, berbobot menurut jumlah,
   kebaruan, dan konsistensi kirimannya -- lihat ringkasSampel().

   Hasilnya di-cache per tanda-tangan rute. Tanpa cache, menggambar
   seratus kartu berarti menyapu seluruh riwayat seratus kali.
================================================================== */

let PREDICTION_HISTORY_OVERRIDE = null;
const PREDICTION_LEARN_CACHE = new Map();

/* JARING PENGAMAN TERHADAP REKURSI.

   Perbaikan sebenarnya ada di configuredOpsDays() — lapis belajar
   sekarang hanya membaca konfigurasi mentah. Penjaga ini untuk jalur
   yang belum terpikirkan.

   Kalau lingkaran terbentuk lagi, akibatnya cuma "tidak jadi belajar"
   — perkiraan mundur ke angka konfigurasi, papan tetap jalan. Tanpa
   ini, akibatnya tab peramban mati dengan Maximum call stack size
   exceeded, dan tidak ada yang bisa dikerjakan sama sekali. */
let SEDANG_BELAJAR = false;

function denganPenjagaRekursi(fn) {
  if (SEDANG_BELAJAR) return null;
  SEDANG_BELAJAR = true;
  try {
    return fn();
  } finally {
    SEDANG_BELAJAR = false;
  }
}

/* Sumber riwayat. Biasanya seluruh jadwal yang sudah dimuat -- Import
   DAN Export (lama transit rute ekspor ikut belajar; proses darat
   hanya dari Import); bisa diganti untuk pengujian & uji mundur. */
function predictionHistory() {
  if (PREDICTION_HISTORY_OVERRIDE) return PREDICTION_HISTORY_OVERRIDE;
  return semuaKiriman();
}

/* RIWAYAT PENUH untuk sampel per kiriman (sampelKiriman). Uji mundur
   menyaring predictionHistory() per kiriman yang diuji, tapi sampel per
   kiriman disimpan sepanjang generasi -- jadi bukti kapal-yang-sama di
   dalamnya selalu dibaca dari daftar yang sama, apa pun saringan yang
   sedang berlaku. Sampelnya baru dipakai kalau kenyataannya sudah
   diketahui sebelum ETD kiriman yang diuji (prediction-backtest.js). */
let RIWAYAT_PENUH_UJI = null;
// null = riwayat yang sedang berlaku (kedatanganSekapal membacanya sendiri)
function riwayatPenuh() {
  return RIWAYAT_PENUH_UJI;
}

/* GENERASI DATA. Sampel per kiriman (sampelKiriman) berlaku selama
   generasinya sama; begitu data berubah, semuanya dihitung ulang. */
let GENERASI_BELAJAR = 0;

/* Dipanggil tiap kali data berubah. Hasil belajar yang basi lebih
   berbahaya daripada tidak belajar sama sekali: ia terlihat pasti. */
function resetPredictionLearning() {
  GENERASI_BELAJAR++;
  kosongkanRingkasanBelajar();
}

/* Hanya ringkasan per rute yang dibuang -- sampel per kiriman tetap.
   Dipakai saat yang berubah cuma PILIHAN riwayatnya (uji mundur),
   bukan isi kirimannya. */
function kosongkanRingkasanBelajar() {
  PREDICTION_LEARN_CACHE.clear();
  ACUAN_BELAJAR.ms = null;
  SAMPEL_RELEVAN.daftar = null;
}

function learningConfig() {
  return (
    (typeof PREDICTION_CONFIG !== "undefined" && PREDICTION_CONFIG.learning) || {
      enabled: false,
    }
  );
}

function medianOf(angka) {
  if (!angka.length) return null;
  const urut = angka.slice().sort((a, b) => a - b);
  const tengah = Math.floor(urut.length / 2);
  return urut.length % 2 ? urut[tengah] : (urut[tengah - 1] + urut[tengah]) / 2;
}

/* ------------------------------------------------------------------
   TANGGAL ACUAN "SEKARANG"

   Umur sampel (untuk relevansi & bobot kebaruan) dihitung dari tanggal
   ini. Biasanya hari ini; uji mundur menyetelnya ke ETD kiriman yang
   sedang diuji, supaya riwayat dibaca seperti saat kiriman itu
   direncanakan -- bukan dengan pengetahuan dari masa depannya.
------------------------------------------------------------------ */
let PREDICTION_LEARN_ASOF = null;
const ACUAN_BELAJAR = { ms: null };

function setPredictionAsOf(iso) {
  PREDICTION_LEARN_ASOF = iso || null;
  kosongkanRingkasanBelajar();
}

// Dihitung sekali per ringkasan, bukan per kiriman yang disapu.
function acuanBelajarMs() {
  if (ACUAN_BELAJAR.ms == null) {
    const d = PREDICTION_LEARN_ASOF ? parseLocalDate(PREDICTION_LEARN_ASOF) : null;
    ACUAN_BELAJAR.ms = d ? d.getTime() : Date.now();
  }
  return ACUAN_BELAJAR.ms;
}

const msTanggal = (iso) => {
  const d = iso ? parseLocalDate(iso) : null;
  return d ? d.getTime() : null;
};

/* Rentang "berayun" yang wajar, per tipe pengiriman. Dipakai saat
   sampelnya terlalu sedikit untuk mengukur sebarannya sendiri. */
function sebaranTipe(peta, tipe) {
  if (peta && typeof peta === "object") {
    if (peta[tipe] != null) return Number(peta[tipe]);
    if (peta.default != null) return Number(peta.default);
  }
  return 1.5;
}

function medianBerbobot(sampel) {
  const urut = sampel.slice().sort((a, b) => a.n - b.n);
  const total = urut.reduce((x, y) => x + y.w, 0);
  let jalan = 0;
  for (let i = 0; i < urut.length; i++) {
    jalan += urut[i].w;
    if (jalan >= total / 2) return urut[i].n;
  }
  return urut.length ? urut[urut.length - 1].n : null;
}

/* PENCILAN DIBUANG DENGAN MEDIAN & MAD, bukan rata-rata & simpangan baku.

   Aturan "lebih dari 2 simpangan baku dari rata-rata" punya titik buta:
   pencilannya sendiri ikut menggelembungkan rata-rata dan simpangan
   bakunya, sehingga ia lolos dari saringan yang dibuat untuk
   menangkapnya. Median dan MAD (simpangan mutlak dari median) tidak
   terpengaruh satu-dua angka ekstrem. 1,4826 menyetarakan MAD dengan
   simpangan baku pada sebaran normal, jadi outlierSigma tetap terbaca
   "sekian simpangan baku". */
function buangPencilan(sampel, sigma) {
  if (!sigma || sampel.length < 4) return sampel;
  const angka = sampel.map((x) => x.n);
  const med = medianOf(angka);
  const mad = medianOf(angka.map((x) => Math.abs(x - med))) * 1.4826;
  // Lantai setengah hari: tanpa ini, riwayat yang hampir seragam
  // (MAD 0) akan membuang setiap angka yang meleset sehari saja.
  const batas = sigma * Math.max(mad, 0.5);
  const sisa = sampel.filter((x) => Math.abs(x.n - med) <= batas);
  return sisa.length >= Math.max(2, Math.ceil(sampel.length / 2)) ? sisa : sampel;
}

/* ------------------------------------------------------------------
   INTI BELAJAR — riwayat DITARIK ke asumsi, bukan menggantikannya.

   Dulu riwayat bersifat semua-atau-tidak: di bawah 8 kiriman diabaikan
   sepenuhnya, dari kiriman ke-8 menggantikan angka konfigurasi
   sepenuhnya. Dengan volume DDI (puluhan kiriman tersebar di belasan
   rute & pelayaran) kebanyakan rute TIDAK PERNAH mencapai 8, sehingga
   bukti nyata yang sudah ada -- 3, 5, 7 kiriman yang konsisten
   meleset dari konfigurasi -- tidak pernah dipakai.

   Sekarang keduanya digabung, dengan bobot sesuai seberapa banyak dan
   seberapa konsisten buktinya:

     hasil = w * rata-rata riwayat + (1 - w) * asumsi
     w     = n / (n + (sebaran / ketidakpastian asumsi)^2)

   - n kiriman TERKINI berbobot penuh; yang lebih tua menyusut separuh
     tiap halfLifeDays -- jadwal pelayaran berubah.
   - Riwayat yang konsisten (sebaran kecil) cepat dipercaya: dua-tiga
     kiriman sudah menarik angkanya. Riwayat yang berayun liar perlu
     jauh lebih banyak kiriman sebelum berpengaruh -- pengganti gerbang
     "terlalu berayun" yang dulu menolaknya mentah-mentah.
   - Asumsi konfigurasi tidak pernah hilang sama sekali, tapi pada
     puluhan kiriman konsisten bobotnya tinggal beberapa persen.

   Ini bentuk baku penggabungan dugaan awal dengan pengamatan (model
   normal-normal). Selalu mengembalikan objek: `cukup: false` membawa
   jumlah sampel yang sudah terkumpul, supaya layar bisa menunjukkan
   "riwayat 1/2" -- pengguna melihat mesin sedang mengumpulkan.
------------------------------------------------------------------ */
/* `raguPrior` (opsional): ketidakpastian asumsi dalam hari, menggantikan
   priorSpreadDays tipe ini -- mis. asumsi dari aturan cadangan jauh lebih
   ragu daripada angka pelabuhan yang pasti (asumsiTransitKonfigurasi). */
function ringkasSampel(sampel, prior, tipe, raguPrior) {
  const cfg = learningConfig();
  const butuh = cfg.minSamples || 2;

  if (sampel.length < butuh) {
    return { cukup: false, samples: sampel.length, need: butuh, reason: t("w.belum.cukup") };
  }

  const bersih = buangPencilan(sampel, cfg.outlierSigma);
  const totalBobot = bersih.reduce((x, y) => x + y.w, 0) || 1;
  const rata = bersih.reduce((x, y) => x + y.w * y.n, 0) / totalBobot;
  const pusat = cfg.method === "median" ? medianBerbobot(bersih) : rata;
  const sd =
    bersih.length > 1
      ? Math.sqrt(bersih.reduce((x, y) => x + y.w * (y.n - rata) * (y.n - rata), 0) / totalBobot)
      : 0;

  // Sebaran yang dipakai menimbang: diukur sendiri kalau sampelnya
  // cukup (>= 3), kalau tidak memakai sebaran wajar tipe ini.
  const sebaran = bersih.length >= 3 ? Math.max(sd, 0.5) : sebaranTipe(cfg.typicalSpreadDays, tipe);
  const ragu = raguPrior != null && raguPrior > 0 ? raguPrior : sebaranTipe(cfg.priorSpreadDays, tipe);
  const k = prior == null ? 0 : (sebaran * sebaran) / (ragu * ragu);
  const bobotRiwayat = totalBobot / (totalBobot + k);
  const nilai = prior == null ? pusat : bobotRiwayat * pusat + (1 - bobotRiwayat) * prior;
  const nilaiBersih = bersih.map((x) => x.n);

  return {
    cukup: true,
    days: Math.max(0, Math.round(nilai)),
    exact: Math.round(nilai * 100) / 100,
    // Seberapa besar riwayat menentukan angkanya (0-1); sisanya asumsi.
    weight: Math.round(bobotRiwayat * 100) / 100,
    prior: prior == null ? null : Math.round(prior * 10) / 10,
    center: Math.round(pusat * 10) / 10,
    // Statistik lengkap, diminta spesifikasi & dipakai tampilan.
    samples: sampel.length,
    used: bersih.length,
    dropped: sampel.length - bersih.length,
    effective: Math.round(totalBobot * 10) / 10,
    avg: Math.round(rata * 10) / 10,
    min: Math.min.apply(null, nilaiBersih),
    max: Math.max.apply(null, nilaiBersih),
    stdError: Math.round((sd / Math.sqrt(totalBobot)) * 100) / 100,
  };
}

// Jadwal yang terlalu tua tidak lagi bercerita tentang rute yang sekarang.
function masihRelevan(s) {
  const cfg = learningConfig();
  const batas = cfg.maxAgeDays || 540;
  const acuan = sampelKiriman(s).tAcuan;
  if (acuan == null) return false;
  const umur = (acuanBelajarMs() - acuan) / 86400000;
  return umur >= 0 && umur <= batas;
}

/* Bobot kebaruan: kiriman setua halfLifeDays dihitung setengah. */
function bobotKebaruan(tMs) {
  const cfg = learningConfig();
  const paruh = cfg.halfLifeDays || 0;
  if (!paruh || tMs == null) return 1;
  const umur = (acuanBelajarMs() - tMs) / 86400000;
  return Math.pow(0.5, Math.max(0, umur) / paruh);
}

const selisihKalender = (a, b) => calendarDaysBetweenISO(a, b);

/* ------------------------------------------------------------------
   SAMPEL PER KIRIMAN, DIHITUNG SEKALI.

   Setiap rute yang diprediksi menyapu SELURUH riwayat, dan tiap kiriman
   di riwayat butuh konteks rute (resolusi pelabuhan & carrier) serta
   hitungan hari kerja (perulangan per hari dengan kalender libur).
   Seratus kartu x tiga lapis x ratusan kiriman riwayat = ratusan ribu
   perhitungan yang hasilnya sama terus.

   Yang bergantung pada KIRIMANNYA saja (bukan pada rute yang sedang
   diprediksi) dihitung sekali per GENERASI data: resetPredictionLearning()
   -- dipanggil tiap data dimuat ulang atau sebuah kiriman diubah --
   membuat semuanya dihitung ulang.
------------------------------------------------------------------ */
/* Kunci forwarder: "PT. Freight Express Indonesia" dan "FREIGHT
   EXPRESS" adalah forwarder yang sama. Bentuk badan usaha & kata yang
   ditempel di hampir semua nama dibuang, sisanya dibandingkan utuh. */
const KUNCI_FORWARDER = new Map(); // nama -> kunci: belasan nama untuk ratusan jadwal
function kunciForwarder(nama) {
  const teks = String(nama || "");
  let kunci = KUNCI_FORWARDER.get(teks);
  if (kunci == null) {
    kunci = teks
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, " ")
      .split(" ")
      .filter((k) => k && ["PT", "CV", "TBK", "LTD", "CO", "INDONESIA", "INTERNATIONAL", "INTL"].indexOf(k) < 0)
      .join(" ");
    KUNCI_FORWARDER.set(teks, kunci);
  }
  return kunci;
}

/* Asumsi konfigurasi sebuah kiriman riwayat hanya bergantung pada
   rutenya & tabel -- tidak pada riwayat. Disimpan LINTAS generasi
   (generasi berganti tiap kali satu tanggal diubah), dihitung ulang hanya
   kalau kolom rutenya atau jumlah aturan rute berubah. */
const PRIOR_SAMPEL = new WeakMap();
function priorKonfigurasiSampel(s, ctx) {
  const tanda = [s.origin, s.destination, s.transport, s.muatan, s.routeType, s.vessel, s.voyage, s.masterBL, s.forwarder, s.mode,
    (PREDICTION_CONFIG.routes || []).length].join("|");
  const ada = PRIOR_SAMPEL.get(s);
  if (ada && ada.tanda === tanda) return ada.a;
  const hasil = asumsiTransitKonfigurasi(ctx);
  const a = { asumsi: hasil.asumsi, cadangan: hasil.cadangan };
  PRIOR_SAMPEL.set(s, { tanda, a });
  return a;
}

const SAMPEL_KIRIMAN = new WeakMap();
function sampelKiriman(s) {
  const ada = SAMPEL_KIRIMAN.get(s);
  if (ada && ada.gen === GENERASI_BELAJAR) return ada;

  const tgl = (k) => milestoneDateOf(s, k);
  const ctx = predictionContext(s);
  const etdNyata = s.etdUpdate || s.etd || "";
  const out = {
    gen: GENERASI_BELAJAR, ctx, etdNyata, transit: null, clearance: null, delivery: null, pibWait: null,
    fwd: kunciForwarder(s.forwarder), jalur: ctx.jalur || "",
    tAcuan: msTanggal(s.etd || s.eta), tEtd: msTanggal(etdNyata), tSppb: null, tPabrik: null,
  };

  /* Kedatangan nyata (kedatanganTercatat): ATA/Sandar sendiri, Sandar
     kiriman lain di kapal yang sama, atau Manifest + jeda biasanya. */
  const bukti = kedatanganTercatat(s, riwayatPenuh());
  const tibaNyata = bukti ? bukti.date : "";

  // Transit: ETD berlaku -> kedatangan nyata (lihat hitungTransitDariRiwayat)
  const tiba = tibaNyata || (etaModeOf(s) === "manual" ? s.etaUpdate || s.eta : "");
  // Local Sale diangkut truk: bukan sampel lama pelayaran / penerbangan
  if (etdNyata && tiba && !jadwalLokal(s)) {
    const n = selisihKalender(etdNyata, tiba);
    if (n != null && n >= 0 && n <= 200) out.transit = n;
  }
  /* Asumsi konfigurasi kiriman ini SENDIRI (tanpa riwayat): selisih
     kenyataan terhadapnya yang dipelajari lintas rute
     (geserDariRuteLain di bawah). */
  if (out.transit != null && typeof asumsiTransitKonfigurasi === "function") {
    const a = priorKonfigurasiSampel(s, ctx);
    out.priorTransit = a.asumsi;
    out.priorCadangan = a.cadangan;
  }

  if (s.mode !== "export") {
    const sppb = tgl("sppb");
    const ops = configuredOpsDays(ctx);
    // Barang siap diurus: kedatangan, + PLP & stripping di CFS untuk LCL (sama dengan mesinnya)
    const siap = siapDiurusSesudahTiba(tibaNyata, ops, ctx);
    const pib = tgl("pib");
    if (siap && sppb) {
      const dari = pib && pib > siap ? pib : siap;
      const n = workingDaysBetweenISO(dari, sppb);
      /* SPPB yang terbit SEBELUM barang siap (udara, PIB yang diajukan
         jauh hari) berarti clearance tidak menahan apa pun: 0, bukan
         dibuang. Dulu dibuang -- yang tersisa justru kiriman yang
         lambat, dan angka belajarnya condong ke atas. */
      if (n != null && n >= -20 && n <= 60) out.clearance = Math.max(0, n);
    }
    /* MENUNGGU PIB: barang siap -> PIB diajukan (hari kerja), 0 bila PIB
       sudah masuk lebih dulu. Clearance di atas diukur dari yang PALING
       BELAKANG di antara keduanya, jadi jeda ini TIDAK ada di angka mana
       pun -- tanpa langkahnya sendiri, kiriman yang PIB-nya biasa
       diajukan sesudah barang tiba selalu diperkirakan terlalu cepat. */
    if (siap && pib) {
      const n = workingDaysBetweenISO(siap, pib);
      if (n != null && n >= -60 && n <= 30) out.pibWait = Math.max(0, n);
    }
    if (sppb && s.factoryDate) {
      /* Antar ke pabrik diukur dari yang PALING BELAKANG di antara SPPB
         dan barang siap -- sama dengan cara mesin memperkirakannya
         (buildDeliverySchedule). SPPB kiriman udara kerap terbit
         sebelum pesawat mendarat; diukur dari SPPB, waktu menunggu
         pesawat ikut terbaca sebagai lama pengantaran. */
      const mulai = siap && siap > sppb ? siap : sppb;
      const n = workingDaysBetweenISO(mulai, s.factoryDate, hariTutupLangkah("delivery", ctx));
      if (n != null && n >= 0 && n <= 60) out.delivery = n;
    }
    out.tSppb = msTanggal(sppb);
    out.tPabrik = msTanggal(s.factoryDate);
  }

  SAMPEL_KIRIMAN.set(s, out);
  return out;
}

/* SAMPEL YANG MASIH RELEVAN, dikumpulkan SEKALI per ringkasan belajar.

   Setiap rute yang diprediksi menyapu seluruh riwayat. Tanpa daftar
   ini tiap sapuan memeriksa ulang umur & mengambil sampel setiap
   kiriman -- puluhan rute x ratusan kiriman saat aplikasi dibuka.
   Umurnya sama dengan PREDICTION_LEARN_CACHE: dibuang bersama di
   kosongkanRingkasanBelajar() (data berubah, riwayat atau tanggal
   acuan diganti). Urutannya tetap urutan riwayat. */
const SAMPEL_RELEVAN = { daftar: null };
function sampelRelevan() {
  if (!SAMPEL_RELEVAN.daftar) {
    const daftar = [];
    predictionHistory().forEach((s) => {
      if (s && masihRelevan(s)) daftar.push({ s, k: sampelKiriman(s) });
    });
    SAMPEL_RELEVAN.daftar = daftar;
  }
  return SAMPEL_RELEVAN.daftar;
}

/* Transit yang DISENGAJA: berlabel Transit DAN terminal transitnya
   diisi. Label Direct tidak membuktikan apa-apa -- ia nilai bawaan. */
function transitSengaja(s) {
  return (
    !!s &&
    s.routeType === "transit" &&
    (s.routeStops || []).some((x) => String((x && x.terminal) || "").trim())
  );
}

/* ------------------------------------------------------------------
   LAMA TRANSIT DARI RIWAYAT

   `prior` = angka konfigurasi untuk rute ini, SUDAH termasuk
   penyesuaian carrier/forwarder kalau ada. Riwayat menariknya ke arah
   kenyataan -- penyesuaian manual itu berangsur tergantikan begitu
   kiriman forwarder tersebut terkumpul, tanpa dihitung dua kali.
------------------------------------------------------------------ */
/* `info` (opsional, dari asumsiTransitKonfigurasi): { ragu, cadangan } --
   seberapa ragu asumsinya, dan apakah ia aturan cadangan. */
function learnedTransitDays(ctx, prior, info) {
  return denganPenjagaRekursi(() => hitungTransitDariRiwayat(ctx, prior, info));
}

/* Arah rute terhadap Indonesia: impor "masuk", ekspor "keluar". Selisih
   kenyataan terhadap tabel dipelajari per arah -- putaran pelayaran ke
   utara kerap singgah lebih banyak daripada ke selatan. */
function arahRute(ctx) {
  if (ctx.toCountry === "ID" && ctx.fromCountry !== "ID") return "masuk";
  if (ctx.fromCountry === "ID" && ctx.toCountry !== "ID") return "keluar";
  return "lain";
}

/* ------------------------------------------------------------------
   SELISIH DARI RUTE LAIN -- riwayat yang menarik ASUMSI sebuah rute,
   sebelum rute itu sendiri punya riwayat yang cukup.

   Tiap kiriman riwayat diukur terhadap asumsi konfigurasinya SENDIRI
   (sampelKiriman: priorTransit), lalu selisihnya dikumpulkan:

     umum    seluruh rute searah (impor / ekspor) bertipe sama -- mis.
             semua kapal ke Priok sandar sehari lebih lambat dari tabel
             (antrean sandar). Ditarik ke nol: butuh banyak kiriman yang
             konsisten sebelum berpengaruh.
     negara  rute lain dari negara asal ke negara tujuan yang sama
             (Incheon & Gwangyang untuk Busan → Priok), ditarik ke
             selisih umum.

   Rute yang sedang diprediksi sendiri TIDAK ikut -- kirimannya sudah
   dihitung di tingkat rute; memasukkannya dua kali membuat mesin
   terlalu yakin pada sedikit bukti.

   Aturan CADANGAN (rute yang tidak ada di tabel) dipisah: angka 14 hari
   untuk Singapura dan untuk Hamburg sama-sama salah, ke arah yang
   berlawanan, jadi selisihnya tidak berarti apa pun bagi rute lain.
   Yang dipakai hanya kiriman bercadangan dari negara yang sama --
   pelabuhan Singapura mana pun ±2 hari ke Priok.
------------------------------------------------------------------ */
function geserDariRuteLain(ctx, cadangan, dari, ke) {
  const cfg = learningConfig();
  const arah = arahRute(ctx);
  const kunci = `geser|${ctx.shipmentType}|${arah}|${ctx.fromCountry}|${ctx.toCountry}|${dari}|${ke}|${cadangan ? 1 : 0}`;
  if (PREDICTION_LEARN_CACHE.has(kunci)) return PREDICTION_LEARN_CACHE.get(kunci);

  const umum = [];
  const negara = [];
  const pakaiNegara = !!(dari && ke && ctx.fromCountry && ctx.toCountry);
  sampelRelevan().forEach(({ k }) => {
    if (k.transit == null || k.priorTransit == null) return;
    const c = k.ctx;
    if (c.shipmentType !== ctx.shipmentType || arahRute(c) !== arah) return;
    if (dari && ke && (c.fromMetro || c.fromPort) === dari && (c.toMetro || c.toPort) === ke) return;
    const r = { n: k.transit - k.priorTransit, w: bobotKebaruan(k.tEtd) };
    if (!k.priorCadangan) umum.push(r);
    if (pakaiNegara && c.fromCountry === ctx.fromCountry && c.toCountry === ctx.toCountry && !!k.priorCadangan === !!cadangan) negara.push(r);
  });

  const ragu = cfg.poolSpreadDays || {};
  // umum 0 / kosong = tingkat umum mati (prediction-config.js)
  const hUmum = cadangan || !(Number(ragu.umum) > 0) ? null : ringkasSampel(umum, 0, ctx.shipmentType, Number(ragu.umum));
  const dasar = hUmum && hUmum.cukup ? hUmum.exact : 0;
  const hNegara = negara.length ? ringkasSampel(negara, dasar, ctx.shipmentType, Number(cadangan ? ragu.cadangan : ragu.negara) || 1.5) : null;

  const pilih = hNegara && hNegara.cukup ? { h: hNegara, scope: "negara" } : hUmum && hUmum.cukup ? { h: hUmum, scope: "umum" } : null;
  const hasil = pilih
    ? {
        nilai: pilih.h.exact,
        scope: pilih.scope,
        samples: pilih.h.samples,
        used: pilih.h.used,
        weight: pilih.h.weight,
      }
    : null;
  PREDICTION_LEARN_CACHE.set(kunci, hasil);
  return hasil;
}

function hitungTransitDariRiwayat(ctx, prior, info) {
  const cfg = learningConfig();
  if (!cfg.enabled) return null;

  const dari = ctx.fromMetro || ctx.fromPort;
  const ke = ctx.toMetro || ctx.toPort;
  const ragu = info && info.ragu != null ? info.ragu : null;
  const cadangan = !!(info && info.cadangan);
  const kunci = `transit|${ctx.carrier}|${dari}|${ke}|${ctx.fromCountry}|${ctx.toCountry}|${ctx.shipmentType}|${ctx.routeType}|${prior}|${ragu}|${cadangan ? 1 : 0}`;
  if (PREDICTION_LEARN_CACHE.has(kunci)) return PREDICTION_LEARN_CACHE.get(kunci);

  /* Impor DAN ekspor. Rute ekspor (Jakarta -> Busan) dulu tidak pernah
     belajar karena riwayatnya disaring keluar; kedatangannya tercatat
     lewat ETA manual dari forwarder, bukti yang sama sahnya. */
  const sampelRute = [];
  sampelRelevan().forEach(({ s, k }) => {
    if (!(s.etdUpdate || s.etd)) return;
    if (k.transit == null) return;
    const c = k.ctx;
    if (c.shipmentType !== ctx.shipmentType) return;
    // Rute dicocokkan per pelabuhan INDUK kalau keduanya diketahui
    // (Shekou & Yantian = Shenzhen), kalau tidak turun ke tingkat negara.
    if (dari && ke) {
      if ((c.fromMetro || c.fromPort) !== dari || (c.toMetro || c.toPort) !== ke) return;
    } else {
      if (c.fromCountry !== ctx.fromCountry || c.toCountry !== ctx.toCountry) return;
    }

    /* Angkanya (sampelKiriman): ETD BERLAKU -> kedatangan nyata.
       Kedatangan = ATA, tahap Sandar, lalu Manifest -- Sandar lebih
       dulu karena BC 1.1 diajukan sebelum kapal sandar. ETA otomatis
       sengaja TIDAK dipakai: mempelajari keluaran sendiri hanya
       meneguhkan asumsi awal berulang-ulang. ETD berlaku, bukan
       rencana: kapal yang berangkat lima hari telat lalu berlayar 20
       hari akan tercatat "transit 25 hari" kalau diukur dari rencana. */
    sampelRute.push({ n: k.transit, w: bobotKebaruan(k.tEtd), carrier: c.carrier, transitSengaja: transitSengaja(s) });
  });

  /* TIPE RUTE YANG TERCATAT TIDAK DIPERCAYA BUTA.

     "Direct" adalah nilai bawaan form -- di riwayat DDI hampir semua
     kiriman tercatat Direct karena rute aslinya memang tidak diketahui
     saat diisi, bukan karena kapalnya benar-benar langsung. Yang PASTI
     disengaja hanya Transit yang terminal transitnya diisi.

     Lama transit yang dipelajari diukur dari tanggal nyata (ETD ->
     kedatangan), jadi sudah mencerminkan apakah kirimannya singgah atau
     tidak -- apa pun label rutenya. Karena itu:

       prediksi Direct  : semua riwayat KECUALI Transit yang disengaja;
       prediksi Transit : Transit yang disengaja kalau cukup; kalau
                          belum, seluruh riwayat rute ini (yang tercatat
                          Direct bisa saja sebenarnya singgah).

     Dulu riwayat dipisah mentah menurut labelnya: begitu sebuah kiriman
     ditandai Transit -- misalnya oleh Rute Otomatis -- ia tidak lagi
     belajar dari satu pun kiriman lamanya, semuanya berlabel Direct. */
  const butuh = learningConfig().minSamples || 2;
  const sengaja = sampelRute.filter((x) => x.transitSengaja);
  const terpakai =
    ctx.routeType === "transit"
      ? sengaja.length >= butuh
        ? sengaja
        : sampelRute
      : sampelRute.filter((x) => !x.transitSengaja);

  /* DUA TINGKAT. Rute (semua pelayaran) ditarik ke angka konfigurasi;
     pelayaran yang dicari ditarik ke hasil rute itu. Selisih antar
     pelayaran pada rute yang sama bisa beberapa hari -- HMM 9 hari, MSC
     11 hari untuk Busan -> Priok -- tapi dua kiriman HMM saja belum
     cukup untuk mengabaikan apa yang diketahui tentang rutenya. */
  /* Asumsi rute ini lebih dulu digeser riwayat RUTE LAIN (negara yang
     sama / seluruh rute searah); riwayat rute ini sendiri lalu menarik
     asumsi yang sudah digeser itu. */
  const geser = prior == null ? null : geserDariRuteLain(ctx, cadangan, dari, ke);
  const priorRute = prior == null ? null : prior + (geser ? geser.nilai : 0);
  const rute = ringkasSampel(terpakai, priorRute, ctx.shipmentType, ragu);
  let hasil = { ...rute, scope: "rute" };
  if (rute.cukup && geser) hasil.pool = geser;
  /* Rute ini belum punya riwayat yang cukup, tapi rute lain sudah
     menunjukkan tabelnya meleset (setengah hari atau lebih): pakai
     asumsi yang sudah digeser, berlabel jelas dari mana asalnya. */
  if (!rute.cukup && geser && Math.abs(geser.nilai) >= 0.5) {
    const nilai = Math.max(0, priorRute);
    const hari = Math.max(0, Math.round(nilai));
    hasil = {
      cukup: true,
      days: hari,
      exact: Math.round(nilai * 100) / 100,
      weight: geser.weight,
      prior: Math.round(prior * 10) / 10,
      center: Math.round(nilai * 10) / 10,
      samples: geser.samples,
      used: geser.used,
      effective: geser.samples,
      avg: Math.round(nilai * 10) / 10,
      min: hari,
      max: hari,
      stdError: 0,
      scope: geser.scope,
      shift: Math.round(geser.nilai * 10) / 10,
      routeSamples: rute.samples,
    };
  }
  if (rute.cukup && ctx.carrier) {
    const milikCarrier = terpakai.filter((x) => x.carrier === ctx.carrier);
    const perCarrier = ringkasSampel(milikCarrier, rute.exact, ctx.shipmentType);
    if (perCarrier.cukup) {
      hasil = { ...perCarrier, prior: prior == null ? null : Math.round(prior * 10) / 10, routeDays: rute.exact, scope: "carrier" };
    }
  }

  PREDICTION_LEARN_CACHE.set(kunci, hasil);
  return hasil;
}

/* ------------------------------------------------------------------
   LAMA PROSES DARAT DARI RIWAYAT

   `leg` = "clearance" atau "delivery". Dihitung dalam HARI KERJA, sama
   seperti konfigurasinya, supaya angkanya bisa langsung menggantikan.
   `prior` = angka konfigurasi leg itu (configuredOpsDays).

   Clearance diukur dari BARANG SIAP DIURUS, bukan dari PIB diajukan:

     barang siap = kedatangan (+ stripping kalau LCL)
     mulai       = max(barang siap, tanggal PIB)

   Mengukurnya dari PIB akan mencatat waktu tunggu kapal sebagai waktu
   kepabeanan. PIB yang masuk seminggu sebelum kapal sandar akan
   terbaca sebagai "clearance sembilan hari", lalu angka itu dipakai
   untuk seluruh rute — kesalahan yang membesar sendiri.
------------------------------------------------------------------ */
function learnedOpsDays(ctx, leg, prior) {
  return denganPenjagaRekursi(() => hitungOpsDariRiwayat(ctx, leg, prior));
}

function hitungOpsDariRiwayat(ctx, leg, prior) {
  const cfg = learningConfig();
  if (!cfg.enabled) return null;

  const tujuan = ctx.toMetro || ctx.toPort || ctx.toCountry;
  const fwd = kunciForwarder(ctx.forwarder);
  /* Clearance kiriman yang jalurnya DICATAT belajar dari kiriman
     sejalur saja: Merah lima hari dan Hijau sehari bukan dua sampel
     dari satu sebaran. Yang jalurnya belum dicatat belajar dari semua
     -- itulah perkiraan terbaik selama jalurnya belum diketahui. */
  const jalur = leg === "clearance" ? ctx.jalur || "" : "";
  const tipe = jalur === "merah" ? "ops_merah" : "ops";
  const kunci = `ops|${leg}|${ctx.shipmentType}|${tujuan}|${fwd}|${jalur}|${prior}`;
  if (PREDICTION_LEARN_CACHE.has(kunci)) return PREDICTION_LEARN_CACHE.get(kunci);

  const sampel = [];
  sampelRelevan().forEach(({ s, k }) => {
    if (s.mode === "export") return;
    const n = leg === "clearance" ? k.clearance : leg === "delivery" ? k.delivery : leg === "pibWait" ? k.pibWait : null;
    if (n == null) return;
    if (jalur && k.jalur !== jalur) return;
    const c = k.ctx;
    if (c.shipmentType !== ctx.shipmentType) return;
    if (tujuan && (c.toMetro || c.toPort || c.toCountry) !== tujuan) return;
    sampel.push({ n, w: bobotKebaruan(leg === "delivery" ? k.tPabrik : k.tSppb), fwd: k.fwd });
  });

  /* DUA TINGKAT, seperti lama transit per pelayaran: rute (semua
     forwarder) ditarik ke konfigurasi, forwarder yang dipakai ditarik
     ke hasil rute itu.

     Kecepatan pengurusan berbeda per forwarder: ada yang SPPB-nya
     keluar sehari setelah sandar, ada yang tiga hari; ada yang truknya
     siap begitu SPPB terbit, ada yang menunggu jadwal armada. Rata-rata
     semua forwarder meleset untuk masing-masing. */
  const rute = ringkasSampel(sampel, prior, tipe);
  let hasil = { ...rute, scope: "rute" };
  if (rute.cukup && fwd) {
    const milikFwd = sampel.filter((x) => x.fwd === fwd);
    const perFwd = ringkasSampel(milikFwd, rute.exact, tipe);
    if (perFwd.cukup) {
      hasil = { ...perFwd, prior: prior == null ? null : Math.round(prior * 10) / 10, routeDays: rute.exact, scope: "forwarder" };
    }
  }
  PREDICTION_LEARN_CACHE.set(kunci, hasil);
  return hasil;
}

/* ------------------------------------------------------------------
   JEDA BC 1.1 -> KEDATANGAN

   Dari kiriman yang punya Manifest DAN Sandar/ATA. Dipakai untuk
   kiriman yang baru punya Manifest (jedaManifestHari, prediction-
   milestones.js) -- termasuk di dalam sampelKiriman, jadi di sini
   HANYA tanggal mentah yang dibaca: yang belajar tidak boleh bertanya
   pada yang sudah belajar.

   Satu angka per tipe pengiriman per generasi data -- kalibrasi umum
   (berapa lama kapal biasanya tiba sesudah BC 1.1), bukan sifat rute,
   jadi tidak ikut disaring per uji mundur. Manifest yang tercatat
   SESUDAH sandar (mis. pecah pos LCL) dihitung 0: kedatangan tidak
   pernah dimundurkan dari tanggal Manifest.
------------------------------------------------------------------ */
const JEDA_MANIFEST = { gen: -1, hasil: new Map() };

function learnedManifestLagDays(tipe) {
  const cfg = learningConfig();
  if (!cfg.enabled) return null;
  if (JEDA_MANIFEST.gen !== GENERASI_BELAJAR) {
    JEDA_MANIFEST.gen = GENERASI_BELAJAR;
    JEDA_MANIFEST.hasil = new Map();
  }
  if (JEDA_MANIFEST.hasil.has(tipe)) return JEDA_MANIFEST.hasil.get(tipe);

  const peta = (PREDICTION_CONFIG.arrival && PREDICTION_CONFIG.arrival.manifestLeadDays) || {};
  const prior = Number(peta[tipe] != null ? peta[tipe] : peta.default) || 0;
  const batasUmur = cfg.maxAgeDays || 540;
  const sampel = [];
  predictionHistory().forEach((s) => {
    if (!s || predictionShipmentType(s) !== tipe) return;
    const manifest = manifestKedatangan(s);
    const tiba = s.ata || milestoneDateOf(s, "berth");
    if (!manifest || !tiba) return;
    const n = selisihKalender(manifest, tiba);
    if (n == null || n < -10 || n > 10) return;
    const tMs = msTanggal(tiba);
    const umur = (acuanBelajarMs() - tMs) / 86400000;
    if (!(umur >= 0 && umur <= batasUmur)) return;
    sampel.push({ n: Math.max(0, n), w: bobotKebaruan(tMs) });
  });
  const hasil = ringkasSampel(sampel, prior, "lag");
  JEDA_MANIFEST.hasil.set(tipe, hasil);
  return hasil;
}
