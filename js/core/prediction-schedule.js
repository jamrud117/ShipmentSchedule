"use strict";

/* ==================================================================
   LAPIS 2-4 — OPERASIONAL, MILESTONE, KENYATAAN

   Menyusun jadwal proses darat dari kedatangan sampai pabrik.

   LAPIS 2  PLP & stripping (LCL) -> clearance -> antar ke pabrik
   LAPIS 3  milestone yang dikonfirmasi menggantikan tebakan pada tahap
            yang sama; PIB & Billing berlaku sebagai GERBANG
   LAPIS 4  perkiraan yang tanggalnya sudah lewat dihitung ulang dari
            hari ini

   Rangkaiannya KEJADIAN FISIK, bukan rangkaian dokumen. Aturan yang
   memegang seluruh berkas ini: tidak ada proses darat yang bisa mulai
   sebelum alat angkutnya tiba.
==================================================================== */

/* ANGKA MENTAH DARI KONFIGURASI — tanpa riwayat sama sekali.

   Dipisah bukan demi kerapian, melainkan demi memutus lingkaran.
   Lapis belajar butuh tahu lama stripping untuk menghitung "kapan
   barang siap diurus". Kalau ia menanyakannya lewat predictionOpsDays,
   fungsi itu akan memanggil lapis belajar lagi — dan seterusnya sampai
   tumpukan panggilan habis. Persis itu yang terjadi.

   Aturannya sederhana dan berlaku seterusnya: YANG BELAJAR TIDAK BOLEH
   BERTANYA PADA YANG SUDAH BELAJAR. Ia hanya boleh membaca konfigurasi
   mentah, kalau tidak ia sedang belajar dari keluarannya sendiri. */

function configuredOpsDays(ctx) {
  // Pola jatuh-tingkat yang sama dengan transit, supaya aturan
  // operasional per-forwarder nanti boleh menyebut satu tipe saja.
  const kandidat = rankPredictionRules(PREDICTION_CONFIG.operations, ctx);
  let rule = null;
  for (let i = 0; i < kandidat.length; i++) {
    if (kandidat[i].days && kandidat[i].days[ctx.shipmentType]) {
      rule = kandidat[i];
      break;
    }
  }
  const d = (rule && rule.days && rule.days[ctx.shipmentType]) || {};
  /* Jalur PIB yang sudah dicatat menggantikan angka clearance umum:
     Hijau/MITA langsung SPPB, Merah menunggu pemeriksaan fisik. */
  const jalur = ctx.jalur ? jalurInfo(ctx.jalur) : null;
  const clrJalur = jalur && jalur.clearance ? jalur.clearance[ctx.shipmentType] : null;
  return {
    plp: Math.max(0, Number(d.plp) || 0),
    stripping: Math.max(0, Number(d.stripping) || 0),
    // Barang siap -> PIB diajukan; bawaan 0 (PIB lazim masuk sebelum/saat tiba), riwayat yang menentukan
    pibWait: Math.max(0, Number(d.pibWait) || 0),
    clearance: Math.max(0, Number(clrJalur != null ? clrJalur : d.clearance) || 0),
    delivery: Math.max(0, Number(d.delivery) || 0),
    jalur: clrJalur != null ? ctx.jalur : "",
    ruleId: (rule && rule.id) || "",
    ruleLabel: (rule && rule.label) || "",
  };
}
/* Angka yang BENAR-BENAR dipakai: konfigurasi, ditarik ke riwayat
   sesuai banyak & konsistensi kirimannya (lihat prediction-learning.js). */

function predictionOpsDays(ctx) {
  const dasar = configuredOpsDays(ctx);
  let clearance = dasar.clearance;
  let delivery = dasar.delivery;
  let pibWait = dasar.pibWait;
  const dipelajari = [];

  if (typeof learnedOpsDays === "function") {
    const bPib = learnedOpsDays(ctx, "pibWait", dasar.pibWait);
    if (bPib && bPib.cukup) {
      pibWait = bPib.days;
      if (bPib.days > 0) dipelajari.push({ leg: "pibWait", ...bPib });
    }
    const bClr = learnedOpsDays(ctx, "clearance", dasar.clearance);
    if (bClr && bClr.cukup) {
      clearance = bClr.days;
      dipelajari.push({ leg: "clearance", ...bClr });
    }
    const bDel = learnedOpsDays(ctx, "delivery", dasar.delivery);
    if (bDel && bDel.cukup) {
      delivery = bDel.days;
      dipelajari.push({ leg: "delivery", ...bDel });
    }
  }

  return {
    plp: dasar.plp,
    stripping: dasar.stripping,
    pibWait: pibWait,
    clearance: clearance,
    delivery: delivery,
    jalur: dasar.jalur,
    learned: dipelajari,
    ruleId: dasar.ruleId,
    ruleLabel: dasar.ruleLabel,
  };
}
function predictionStrippingApplies(ctx) {
  return (
    (PREDICTION_CONFIG.strippingAppliesTo || []).indexOf(ctx.shipmentType) >= 0
  );
}
/* LCL: barang baru siap diurus sesudah kontainer gabungannya dipindah ke
   CFS (PLP) lalu dibongkar (stripping) -- dua-duanya hari kalender,
   berjangkar pada KEDATANGAN. FCL & udara: kedatangan itu sendiri.
   Dipakai mesin (buildDeliverySchedule) & lapis belajar (sampelKiriman)
   supaya "barang siap" keduanya sama persis. */
function siapDiurusSesudahTiba(tiba, ops, ctx) {
  if (!tiba || !predictionStrippingApplies(ctx)) return tiba;
  return advanceLeg(advanceLeg(tiba, ops.plp || 0, "plp", ctx), ops.stripping || 0, "stripping", ctx);
}
/* ==================================================================
   MESIN 2 — PREDIKSI ESTIMATED DELIVERY

   Selalu bertumpu pada ETA, lalu ditimpa oleh milestone yang lebih
   meyakinkan begitu ada. Urutan prioritasnya, dari yang paling pasti:

     In Factory (fakta)  ->  SPPB  ->  PIB  ->  Manifest  ->  ETA

   Seluruh proses darat memakai HARI KERJA.
================================================================== */

/* ==================================================================
   JADWAL PROSES DARAT — BERJANGKAR PADA KEDATANGAN

   Ini bukan rangkaian dokumen, melainkan rangkaian KEJADIAN FISIK.
   Urutannya di lapangan:

     kapal sandar
       -> LCL: PLP ke CFS, stripping    (FCL & udara langsung lewat)
       -> customs clearance             (butuh PIB sudah masuk)
       -> SPPB terbit
       -> antar ke pabrik

   DUA HAL YANG SEBELUMNYA SALAH DIMODELKAN:

   1. Stripping dikira berjangkar pada PIB. Tidak. Kontainer tidak bisa
      dibongkar sebelum kapalnya sandar, secepat apa pun dokumennya
      diajukan.

   2. PIB dikira TITIK MULAI. Juga tidak. PIB kerap masuk berhari-hari
      sebelum kapal tiba — memakainya sebagai titik mulai bisa
      menghasilkan tanggal antar yang jatuh SEBELUM kapalnya sandar.

      PIB itu GERBANG: clearance tidak bisa mulai sebelum PIB masuk,
      tapi PIB yang masuk lebih awal tidak mempercepat apa pun. Jadi
      yang berlaku `max(barang siap, tanggal PIB)`.

   Milestone yang dikonfirmasi menggantikan TEBAKAN pada tahap yang
   sama, bukan melompati tahap yang belum terjadi.
================================================================== */

/* Komitmen pintu-ke-pintu yang berlaku untuk pengiriman ini, atau null.

   Hanya untuk carrier bertipe KURIR. Pelayaran dan maskapai biasa
   mengangkut sampai pelabuhan/bandara saja — kepabeanan dan
   pengantarannya tetap urusan kita, jadi rantai proses biasa yang
   berlaku di sana. */
function courierCommitmentFor(ctx) {
  if (!ctx || ctx.carrierKind !== "courier") return null;
  const rule = pickPredictionRule(
    PREDICTION_CONFIG.courierCommitments || [],
    ctx,
  );
  if (!rule || !(Number(rule.workingDays) > 0)) return null;
  return {
    label: rule.label || tt("Komitmen kurir", "Courier commitment"),
    workingDays: Number(rule.workingDays),
  };
}

/* Kapan alat angkut benar-benar tiba. Inilah jangkar seluruh proses
   darat — stripping tidak bisa mulai sebelum kapalnya sandar.

   Urutannya dari yang paling pasti (kedatanganTercatat,
   prediction-milestones.js):

     1. tahap SANDAR         tanggal ATA yang dikonfirmasi pengguna.
                             Satu-satunya yang benar-benar menyatakan
                             "alat angkutnya sudah di sini".

     2. KAPAL YANG SAMA      Sandar/ATA yang dikonfirmasi di kiriman
                             lain dengan kapal + voyage yang sama.

     3. tanggal Manifest     CADANGAN. BC 1.1 diajukan pengangkut
                             SEBELUM kapal sandar, jadi tanggalnya
                             ditambah jeda yang biasa terjadi (sehari
                             untuk laut, dipelajari dari riwayat) --
                             dan tetap hanya batas bawah bagi ETA.

     4. ETA yang berlaku     tebakan.

   `s.ata` dibaca lebih dulu kalau suatu saat kolomnya ditambahkan. */

function arrivalInfoOf(s) {
  const udara = !!(s && s.transport === "udara");
  const bukti = kedatanganTercatat(s);
  if (bukti && bukti.confirmed) {
    const label =
      bukti.kind === "ata"
        ? tt("ATA (Aktual)", "ATA (Actual)")
        : bukti.kind === "sekapal"
          ? udara
            ? tt("Mendarat (penerbangan yang sama)", "Landed (same flight)")
            : tt("Sandar (kapal & voyage yang sama)", "Berthed (same vessel & voyage)")
          : udara
            ? tt("Mendarat (ATA)", "Landed (ATA)")
            : tt("Sandar (ATA)", "Berthed (ATA)");
    return { date: bukti.date, label, confirmed: true, kind: bukti.kind };
  }

  // ETA yang BERLAKU — kotak delay menang atas ETA rencana.
  const eta = predictionEtaBasis(s);
  const manifest = bukti ? bukti.date : "";
  const labelManifest = bukti
    ? t("s.kedatangan.perkiraan.dari.manifest") +
      (bukti.jeda ? tt(` + ${bukti.jeda} hari`, ` + ${bukti.jeda} ${bukti.jeda === 1 ? "day" : "days"}`) : "") +
      (bukti.sekapal ? tt(" · kapal yang sama", " · same vessel") : "")
    : "";
  const dariEtdMundur =
    !!(s && s.etdUpdate && !s.etaUpdate && etaModeOf(s) === "auto");
  const labelEta = s && s.etaUpdate
    ? "ETA Delay (Update ETA)"
    : dariEtdMundur
      ? t("s.eta.dihitung.dari.etd.delay")
      : etaModeOf(s) === "manual"
        ? "ETA (Manual)"
        : "ETA (Auto)";

  /* MANIFEST ITU BATAS BAWAH, BUKAN TANGGAL KEDATANGAN.

     BC 1.1 diajukan pengangkut SEBELUM kapal sandar, jadi tanggalnya
     hanya berarti "paling cepat segini" — bukan "tiba di sini".

     Memakainya mentah-mentah menghasilkan angka yang mustahil: Manifest
     masuk 04-08 sementara ETA yang berlaku 08-08 membuat mesin
     memperkirakan barang sampai pabrik sebelum kapalnya sandar.

     Yang dipakai karena itu yang PALING BELAKANG di antara keduanya.
     Kalau Manifest justru lebih baru daripada ETA, berarti jadwalnya
     memang meleset dan Manifest yang lebih layak dipercaya. */
  if (manifest && eta) {
    return manifest > eta
      ? { date: manifest, label: labelManifest, confirmed: false, kind: "manifest" }
      : { date: eta, label: labelEta, confirmed: false, kind: "eta" };
  }
  if (manifest) {
    return { date: manifest, label: labelManifest, confirmed: false, kind: "manifest" };
  }
  return { date: eta, label: labelEta, confirmed: false, kind: "eta" };
}

// Kedatangan sudah PASTI, bukan lagi diturunkan dari dokumen.
function arrivalConfirmedOf(s) {
  return arrivalInfoOf(s).confirmed;
}
/* SATUAN TIAP LANGKAH.

   Tidak seragam, dan itu bukan kelalaian. CFS membongkar terus di akhir
   pekan; Bea Cukai dan trucking tidak. Memaksakan satu satuan untuk
   semuanya akan salah di salah satu sisi — dan selalu ke arah yang
   sama, jadi kesalahannya menumpuk alih-alih saling menghapus. */

function legUsesCalendarDays(key) {
  return (PREDICTION_CONFIG.calendarDayLegs || []).indexOf(key) >= 0;
}
function legUnitLabel(key) {
  return legUsesCalendarDays(key) ? tt("hari kalender", "calendar days") : tt("hari kerja", "working days");
}
/* Maju sekian hari menurut satuan langkah itu sendiri. Langkah hari
   kerja ikut melompati hari tutup khusus langkah itu -- pembatasan
   truk Lebaran/Nataru untuk antar ke pabrik (hariTutupLangkah). */

function advanceLeg(dari, hari, key, ctx) {
  return legUsesCalendarDays(key)
    ? addCalendarDaysISO(dari, hari)
    : addWorkingDaysISO(dari, hari, hariTutupLangkah(key, ctx));
}
/* Menyusun sisa jadwal dari titik yang sudah pasti sampai ke pabrik.
   Mengembalikan tanggal akhir + rincian langkahnya. */

function buildDeliverySchedule(s, ops, ctx) {
  const pakaiCfs = predictionStrippingApplies(ctx) && (ops.stripping > 0 || ops.plp > 0);
  const sppb = milestoneDateOf(s, "sppb");
  const kedatangan = arrivalInfoOf(s);
  const langkah = [];

  /* KOMITMEN KURIR — satu langkah, bukan rantai.

     Dihitung dari KEDATANGAN, bukan dari tanggal kirim. Komitmen 3
     hari kerja FedEx berjalan setelah pesawatnya mendarat: berangkat
     Kamis 06, mendarat Jumat 07, lalu Sabtu-Minggu dilewati — tiga
     hari kerjanya jatuh pada Senin 10, Selasa 11, Rabu 12.

     ATA yang sudah dikonfirmasi otomatis dipakai lebih dulu daripada
     ETA (lihat arrivalInfoOf), jadi komitmennya ikut bergeser kalau
     pesawatnya telat — tanpa perlu apa pun disetel ulang.

     Berhenti berlaku begitu PIB, Billing, atau SPPB dikonfirmasi: di
     titik itu yang NYATA mengalahkan yang DIJANJIKAN. Manifest dan
     Berths tidak menghentikannya — keduanya justru MEMPERTAJAM
     tanggal kedatangan yang jadi titik hitungnya. */
  const komitmen = courierCommitmentFor(ctx);
  const kepabeananMulai = ["pib", "billing", "sppb"].some((k) =>
    milestoneDateOf(s, k),
  );
  if (komitmen && !kepabeananMulai && kedatangan.date) {
    const mulai = kedatangan.date;
    const akhir = addWorkingDaysISO(mulai, komitmen.workingDays);
    return {
      ok: true,
      date: akhir,
      base: mulai,
      baseLabel: kedatangan.label,
      steps: [
        {
          key: "courier",
          label: komitmen.label,
          days: komitmen.workingDays,
          unit: tt("hari kerja", "working days"),
          from: mulai,
          to: akhir,
        },
      ],
    };
  }

  /* SPPB TERBIT — urusan kepabeanan selesai.

     Tapi barang tetap tidak bisa diantar sebelum alat angkutnya TIBA.
     Untuk kiriman udara ini bukan kasus langka: dokumen kerap rampung
     lebih dulu — PIB diajukan, billing dibayar, SPPB terbit — baru
     pesawatnya mendarat.

     Jadi pengantaran mulai dari yang PALING BELAKANG di antara SPPB
     dan kedatangan. Kalau tidak, papan akan menjanjikan barang sampai
     pabrik sebelum pesawatnya menyentuh landasan.

     LCL juga menunggu PLP & STRIPPING: SPPB boleh terbit lebih dulu,
     tapi barangnya baru bisa diambil setelah kontainer gabungannya
     sampai di CFS dan dibongkar. */
  if (sppb) {
    let mulai = sppb;
    if (kedatangan.date && kedatangan.date > mulai) {
      langkah.push({
        key: "waitArrival",
        label: kedatangan.confirmed ? tt("Menunggu kedatangan", "Waiting for arrival") : tt("Menunggu kedatangan (perkiraan)", "Waiting for arrival (estimated)"),
        days: null,
        from: mulai,
        to: kedatangan.date,
      });
      mulai = kedatangan.date;
    }
    if (pakaiCfs && kedatangan.date) {
      const selesaiStripping = siapDiurusSesudahTiba(kedatangan.date, ops, ctx);
      if (selesaiStripping > mulai) {
        langkah.push({
          key: "waitStripping",
          label: tt("Menunggu PLP & stripping di CFS selesai", "Waiting for CFS transfer & stripping to finish"),
          days: null,
          from: mulai,
          to: selesaiStripping,
        });
        mulai = selesaiStripping;
      }
    }
    const akhir = advanceLeg(mulai, ops.delivery, "delivery", ctx);
    if (ops.delivery > 0) {
      langkah.push({
        key: "delivery",
        label: t("v.antar.ke.pabrik"),
        days: ops.delivery,
        unit: legUnitLabel("delivery"),
        from: mulai,
        to: akhir,
      });
    }
    return {
      ok: true,
      date: akhir,
      base: sppb,
      baseLabel: tt("Tanggal SPPB", "SPPB Date"),
      steps: langkah,
    };
  }

  const tiba = kedatangan.date;
  if (!tiba) {
    return { ok: false, date: "", base: "", baseLabel: "ETA", steps: [] };
  }

  let cur = tiba;

  /* LCL: kontainer gabungan dipindah ke CFS konsolidator (PLP), lalu
     dibongkar -- baru barangnya bisa diurus. Keduanya HARI KALENDER:
     TPS & CFS bekerja terus, termasuk akhir pekan dan hari libur. */
  if (pakaiCfs && ops.plp > 0) {
    const sesudah = advanceLeg(cur, ops.plp, "plp", ctx);
    langkah.push({
      key: "plp",
      label: tt("Pindah ke CFS (PLP)", "Transfer to CFS (PLP)"),
      days: ops.plp,
      unit: legUnitLabel("plp"),
      from: cur,
      to: sesudah,
    });
    cur = sesudah;
  }
  if (pakaiCfs && ops.stripping > 0) {
    const sesudah = advanceLeg(cur, ops.stripping, "stripping", ctx);
    langkah.push({
      key: "stripping",
      label: tt("Stripping di CFS", "Stripping at CFS"),
      days: ops.stripping,
      unit: legUnitLabel("stripping"),
      from: cur,
      to: sesudah,
    });
    cur = sesudah;
  }

  /* PIB BELUM DIAJUKAN: jeda yang biasa terjadi antara barang siap dan
     PIB diajukan, dipelajari dari riwayat (per forwarder, lalu rute;
     sampelKiriman.pibWait). Clearance yang dipelajari diukur dari yang
     PALING BELAKANG di antara barang siap & PIB -- jedanya tidak ada di
     angka clearance, jadi tanpa langkah ini kiriman yang PIB-nya biasa
     menyusul sesudah barang tiba selalu diperkirakan terlalu cepat.
     Begitu PIB dicatat, gerbang di bawah yang berlaku (tanggal nyatanya). */
  if (ops.pibWait > 0 && !milestoneDateOf(s, "pib") && !milestoneDateOf(s, "billing")) {
    const sesudah = advanceLeg(cur, ops.pibWait, "pibWait", ctx);
    langkah.push({
      key: "pibWait",
      label: tt(`Menunggu ${namaBc(bcJadwal(s))} diajukan (perkiraan)`, `Waiting for the ${namaBc(bcJadwal(s))} to be filed (estimated)`),
      days: ops.pibWait,
      unit: legUnitLabel("pibWait"),
      from: cur,
      to: sesudah,
    });
    cur = sesudah;
  }

  /* GERBANG KEPABEANAN — PIB & Billing BC 2.0.

     Keduanya harus sudah lewat sebelum clearance bisa selesai, tapi
     menyelesaikannya lebih awal tidak mempercepat apa pun: PIB kerap
     diajukan sebelum kapal sandar. Yang mengikat karena itu yang
     PALING BELAKANG di antara "barang siap" dan seluruh gerbang. */
  (PREDICTION_CONFIG.clearanceGates || []).forEach((gk) => {
    const tgl = milestoneDateOf(s, gk);
    if (tgl && tgl > cur) {
      const m = (PREDICTION_CONFIG.milestones || []).find((x) => x.key === gk);
      langkah.push({
        key: "wait_" + gk,
        label: tt("Menunggu ", "Waiting for ") + (m ? labelMilestone(m, s) : gk),
        days: null,
        from: cur,
        to: tgl,
      });
      cur = tgl;
    }
  });

  /* Clearance & pengantaran memakai HARI KERJA. Kalau stripping selesai
     di akhir pekan, langkah berikutnya otomatis maju ke hari kerja
     terdekat — itu perilaku addWorkingDaysISO, bukan tambalan. */
  if (ops.clearance > 0) {
    const sesudah = advanceLeg(cur, ops.clearance, "clearance", ctx);
    const jalur = ops.jalur ? jalurInfo(ops.jalur) : null;
    langkah.push({
      key: "clearance",
      label: jalur ? `Customs clearance · ${tt("jalur", "lane")} ${jalur.label}` : "Customs clearance",
      days: ops.clearance,
      unit: legUnitLabel("clearance"),
      from: cur,
      to: sesudah,
    });
    cur = sesudah;
  }

  if (ops.delivery > 0) {
    const sesudah = advanceLeg(cur, ops.delivery, "delivery", ctx);
    langkah.push({
      key: "delivery",
      label: t("v.antar.ke.pabrik"),
      days: ops.delivery,
      unit: legUnitLabel("delivery"),
      from: cur,
      to: sesudah,
    });
    cur = sesudah;
  }

  return {
    ok: true,
    date: cur,
    base: tiba,
    baseLabel: kedatangan.label,
    steps: langkah,
  };
}
/* ------------------------------------------------------------------
   MODE ESTIMATED DELIVERY

   Sama polanya dengan Mode ETA. Ada saat laporan harus memuat tanggal
   yang sudah disepakati dengan produksi atau dijanjikan ke pelanggan,
   dan tanggal itu tidak boleh bergeser sendiri tiap kali sebuah
   dokumen dicentang.

   "manual" berarti manual sepenuhnya: mesin tidak pernah menimpanya,
   bahkan setelah barang masuk pabrik. Tanggal In Factory yang
   sebenarnya tetap terlihat di kolomnya sendiri, jadi tidak ada
   keterangan yang hilang — yang ada justru pilihan yang dihormati.
------------------------------------------------------------------ */

function deliveryModeOf(s) {
  const m = s && s.deliveryMode;
  return m === "manual" ? "manual" : "auto";
}
function deliveryModeLabel(mode) {
  return mode === "manual" ? "Manual" : "Auto";
}
/* Sudah sampai pabrik — tanggalnya FAKTA, bukan ramalan.

   Dipakai dua kali: sekali untuk buku Import (yang keluar lebih awal,
   sebelum cabang manual) dan sekali untuk Export. Dulu keduanya
   menuliskan objek yang sama persis. Kalau salah satunya diperbaiki
   sendirian — labelnya, atau cara keyakinannya dihitung — dua buku
   yang seharusnya sama jadi menjawab berbeda, dan tidak ada yang
   memberi tahu. */
function sudahSampaiPabrik(bungkus, s) {
  return bungkus({
    date: s.factoryDate,
    source: "actual",
    sourceLabel: PREDICTION_SOURCE_LABEL.actual,
    confidence: predictionConfidencePercent({ baseKey: "actual", routeResolved: true }),
    base: s.factoryDate,
    baseLabel: tt("Tanggal In Factory", "In Factory Date"),
    arrived: true,
  });
}

function predictDelivery(src) {
  const s = src || {};
  const rute = resolveRouteLayer(s);
  const ctx = rute;
  const ops = predictionOpsDays(ctx);
  const hariIni = typeof todayISO === "function" ? todayISO() : "";
  const belajar = !!(ops.learned && ops.learned.length);

  const bungkus = (extra) =>
    Object.assign(
      {
        ok: true,
        range: null,
        steps: [],
        ops: ops,
        ctx: ctx,
        route: rute,
        arrived: false,
        shifted: false,
        overdueDays: 0,
        delayBuffer: 0,
        reason: "",
      },
      extra,
    );

  /* ---- FAKTA MENGALAHKAN PERKIRAAN ----

     Tanggal In Factory adalah tanggal barang BENAR-BENAR masuk pabrik.
     Estimated Delivery adalah perkiraan kejadian yang sama. Begitu
     faktanya diketahui, perkiraannya tidak berlaku lagi — termasuk
     perkiraan yang dipatok tangan. Mode Manual berarti "jangan
     dihitung ulang", bukan "abaikan kenyataan".

     Diperiksa SEBELUM cabang manual. Kalau cabang manual didahulukan,
     jadwal bermode Manual akan tetap menampilkan tanggal perkiraan
     lama walau barangnya sudah diterima — dan itu justru keadaan yang
     paling sering: tanggal yang dipatok manual jarang disentuh lagi.

     HANYA IMPORT. Di buku Export kolom yang sama berarti Tanggal
     Stuffing, bukan kedatangan di pabrik — memakainya untuk menimpa
     kolom Stuffing akan menyamakan dua tanggal yang memang berbeda. */
  if (s.mode !== "export" && s.factoryDate) {
    return sudahSampaiPabrik(bungkus, s);
  }

  /* ---- MANUAL — dihormati sepenuhnya, tidak dihitung apa pun ---- */
  if (deliveryModeOf(s) === "manual") {
    return bungkus({
      ok: !!s.actual,
      date: s.actual || "",
      source: "manual",
      sourceLabel: PREDICTION_SOURCE_LABEL.manual,
      confidence: predictionConfidencePercent({ baseKey: "manual", routeResolved: true }),
      base: s.actual || "",
      baseLabel: tt("Diisi manual", "Entered manually"),
      arrived: !!s.factoryDate,
      reason: s.actual ? "" : t("s.mode.manual.tanggal.belum.diisi"),
    });
  }

  /* ---- LAPIS 2 & 3 — jadwal proses darat, berjangkar pada kedatangan ---- */
  const jadwal = buildDeliverySchedule(s, ops, ctx);

  /* Sumber & keyakinan tetap mengikuti milestone TERTINGGI yang sudah
     dikonfirmasi. Milestone memang mengurangi ketidakpastian walau
     tidak selalu memajukan tanggalnya — PIB yang masuk lebih awal
     menghapus satu kemungkinan hambatan tanpa mempercepat kapal. */
  const tertinggi = highestMilestoneOf(s);
  const sumber = tertinggi ? tertinggi.milestone.key : "eta";
  const baseKey = tertinggi
    ? tertinggi.milestone.key
    : etaModeOf(s) === "manual"
      ? "eta_manual"
      : "eta_auto";

  if (!jadwal.ok) {
    return bungkus({
      ok: false,
      date: "",
      source: "eta",
      sourceLabel: PREDICTION_SOURCE_LABEL.eta,
      confidence: predictionConfidencePercent({
        baseKey: "onlyEtd",
        routeResolved: rute.routeResolved,
        typeAssumed: rute.typeAssumed,
      }),
      base: "",
      baseLabel: "ETA",
      reason: t("s.eta.belum.ada.jadi.estimated.delivery.belum.bi"),
    });
  }

  let hasil = { date: jadwal.date, steps: jadwal.steps };
  let baseLabel = jadwal.baseLabel;
  let rentang = null;

  /* ================================================================
     LAPIS 4 — KENYATAAN

     Perkiraan yang tanggalnya sudah lewat tidak memberi tahu apa pun.
     Kalau hasilnya di masa lalu sementara barang belum masuk pabrik,
     sisa prosesnya dihitung ulang dari HARI INI — memang baru bisa
     dimulai sekarang, bukan pada tanggal yang sudah terlewat.

     Penyangga keterlambatan ditambahkan di atasnya, dengan batas atas
     supaya kiriman yang macet berbulan-bulan tidak melahirkan angka
     yang mengada-ada.
  ================================================================ */
  const rc = PREDICTION_CONFIG.reality || {};
  let digeser = false;
  let telat = 0;
  let penyangga = 0;

  if (rc.enabled !== false && hariIni) {
    const lewat = calendarDaysBetweenISO(hasil.date, hariIni);
    if (lewat != null && lewat > (rc.graceDays || 0)) {
      telat = lewat;
      digeser = true;
      penyangga = Math.min(
        rc.maxDelayBuffer || 0,
        Math.floor(telat / 7) * (rc.delayBufferPerWeek || 0),
      );
      // Gerbang "menunggu PIB" tidak dibawa: tanggalnya sudah lewat.
      const sisa = jadwal.steps.filter((l) => l.days > 0);
      if (penyangga > 0) {
        sisa.push({
          key: "buffer",
          label: t("x.penyangga.keterlambatan", { n: telat }),
          days: penyangga,
        });
      }
      hasil = jalankanLangkahKerja(hariIni, sisa, ctx);
      baseLabel = tt("Hari ini (perkiraan sebelumnya terlewat)", "Today (previous estimate passed)");
    }
  }

  /* ---- Rentang, hanya selama kedatangan masih tebakan mesin ---- */
  const kedatanganMasihTebakan = !kedatanganTercatat(s) && !milestoneDateOf(s, "sppb");
  if (kedatanganMasihTebakan && !digeser && etaModeOf(s) === "auto" && !s.etaUpdate && ctx.etd) {
    const e = predictEta(s);
    if (e.ok && e.hasRange) {
      const langkahBersih = jadwal.steps.filter((l) => l.days > 0);
      rentang = {
        earliest: jalankanLangkahKerja(e.etaEarliest, langkahBersih, ctx).date,
        latest: jalankanLangkahKerja(e.etaLatest, langkahBersih, ctx).date,
        etaEarliest: e.etaEarliest,
        etaLatest: e.etaLatest,
        daysMin: e.daysMin,
        daysMax: e.daysMax,
      };
    }
  }

  const transit = predictionTransitDays(ctx);
  return bungkus({
    date: hasil.date,
    range: rentang,
    source: digeser ? "today" : sumber,
    sourceLabel: (PREDICTION_SOURCE_LABEL[sumber] || labelMilestone({ key: sumber, label: sumber }, s)) + (digeser ? tt(", dihitung dari hari ini", ", counted from today") : ""),
    confidence: predictionConfidencePercent({
      baseKey: baseKey,
      routeResolved: rute.routeResolved,
      typeAssumed: rute.typeAssumed,
      ruleFallback: sumber === "eta" ? transit.ruleFallback : false,
      rangeWidth: rentang ? rentang.daysMax - rentang.daysMin : 0,
      overdueDays: telat,
      realityShifted: digeser,
      learned: belajar || !!transit.learned,
      arrivalConfirmed: arrivalConfirmedOf(s),
      laneKnown: !!ops.jalur && !milestoneDateOf(s, "sppb"),
    }),
    base: digeser ? hariIni : jadwal.base,
    baseLabel: baseLabel,
    steps: hasil.steps,
    shifted: digeser,
    overdueDays: telat,
    delayBuffer: penyangga,
  });
}
/* Menjalankan rangkaian proses darat satu per satu, mencatat tanggal
   selesai tiap langkah supaya bisa ditampilkan sebagai rincian. */

function jalankanLangkahKerja(mulai, langkah, ctx) {
  let cur = mulai;
  const rinci = [];
  (langkah || []).forEach((l) => {
    const dari = cur;
    cur = advanceLeg(cur, l.days, l.key, ctx);
    // `key` & `unit` ikut dibawa: tampilan dan uji perlu tahu langkah
    // APA ini dan satuannya, bukan cuma tulisannya.
    rinci.push({
      key: l.key,
      label: l.label,
      days: l.days,
      unit: l.unit || legUnitLabel(l.key),
      from: dari,
      to: cur,
    });
  });
  return { date: cur, steps: rinci };
}
