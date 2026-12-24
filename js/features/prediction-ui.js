"use strict";

/* ==================================================================
   PREDIKSI DI FORM — keadaan & interaksi

   Menyimpan mode ETA/Delivery yang sedang berlaku di form, memasang
   pendengar pada isian yang mempengaruhi prediksi, dan menyegarkan
   panelnya.

   Tidak ada tombol "hitung ulang": perubahan masukan itu sendiri yang
   menggerakkan hitungannya. Menambah isian yang berpengaruh cukup
   menambah namanya di ETA_INPUT_FIELDS — DAN di predictionFormSource(),
   yang ada uji penjaganya.

   Pembangun HTML-nya ada di js/render/prediction-view.js.
==================================================================== */

/* ==================================================================
   TAMPILAN MESIN PREDIKSI

   Tiga tempat memakai hasil hitungan yang sama:

     form    ETA otomatis/manual + rincian bagaimana Estimated Delivery
             sampai pada angkanya
     kartu   satu baris ringkas: tanggal, sumber, tingkat keyakinan
     detail  rincian penuh, hanya baca

   Semua angkanya datang dari js/core/prediction.js. Berkas ini tidak
   menghitung apa pun sendiri — ia hanya menggambar.
================================================================== */

/* Kolom yang, kalau berubah, MENGUBAH ETA hasil hitungan.
   Persis daftar pada permintaan fitur: ETD, tipe pengiriman, rute,
   direct/transit. */

const ETA_INPUT_FIELDS = [
  "fEtd",
  // Nama kapal & no. voyage MENGUBAH ETA sekarang: dari keduanya
  // carrier terdeteksi, dan carrier menentukan lama transit.
  "fVessel",
  "fVoyage",
  "fTransport",
  "fMuatan",
  "fRouteType",
  "fOrigin",
  "fDestination",
  "fForwarder",
];
/* Progres dokumen milik jadwal yang SEDANG dibuka di form. Tidak ada
   di isian mana pun (tahap dokumen dikonfirmasi dari kartu), jadi
   dititipkan di sini supaya prediksi di dalam form ikut memperhitungkan
   milestone yang sudah terkumpul. */

let formDocProgress = {};
/* Penjaga: saat mesin yang mengisi kotak ETA, event `change` yang
   terpicu TIDAK boleh dibaca sebagai "pengguna mengetik manual". */

let predSedangMengisi = false;
/* Mode ETA yang sedang berlaku di form. Disimpan terpisah dari kotak
   isian karena ia bukan nilai, melainkan cara nilainya diperoleh. */

let formEtaMode = "auto";
/* Mode Estimated Delivery yang sedang berlaku di form. */

let formDeliveryMode = "auto";
/* DUA GERBANG DI FORM, sejajar dengan etaPredictionAppliesTo() &
   deliveryPredictionAppliesTo() di core/prediction.js.

   Mesinnya sudah dipisah lebih dulu, tapi form masih punya SATU
   saklarnya sendiri — jadi ETA otomatis Export tetap tidak menyala
   walau mesinnya sanggup. Gerbang yang tercecer di dua tempat memang
   begitu: yang satu diperbaiki, yang lain diam saja. */
function etaAktifDiForm() {
  return true;   // ETA berlaku di kedua buku
}
function deliveryAktifDiForm() {
  // Di Export kolom ini Stuffing — fakta milik pengguna, bukan hitungan.
  return activeMode !== "export";
}
/* Objek serupa-shipment dari isian form yang belum tersimpan. */

function predictionFormSource() {
  return {
    mode: activeMode,
    etd: $("#fEtd").value,
    eta: $("#fEta").value,
    etaUpdate: $("#fEtaUpdate").value,
    /* Tanpa baris ini, prediksi di dalam form mengabaikan ETD delay
       sepenuhnya — kapal berangkat lima hari lebih lambat, panel tetap
       menghitung dari jadwal rencana. Objek ini harus memuat SETIAP
       kolom yang dibaca engine; yang tertinggal tidak akan bersuara,
       cuma diam-diam dianggap kosong. */
    etdUpdate: $("#fEtdUpdate").value,
    etaMode: formEtaMode,
    transport: $("#fTransport").value,
    muatan: $("#fMuatan").value,
    routeType: $("#fRouteType").value,
    origin: $("#fOrigin").value,
    destination: $("#fDestination").value,
    forwarder: $("#fForwarder").value,
    // Dibaca deteksi carrier — tanpa ini carrier tidak pernah terdeteksi
    // di dalam form, dan rute per-pelayaran tidak akan pernah terpakai.
    vessel: $("#fVessel") ? $("#fVessel").value : "",
    voyage: $("#fVoyage") ? $("#fVoyage").value : "",
    actual: $("#fActual").value,
    factoryDate: $("#fFactoryDate").value,
    deliveryMode: formDeliveryMode,
    docProgress: formDocProgress,
  };
}
/* ==================================================================
   FORM
================================================================== */

/* Pengalih Auto/Manual di bawah kotak ETA & Estimated Delivery: tombol
   yang berlaku ditandai is-active (tampilan) & aria-pressed (pembaca
   layar). Pengalih inilah satu-satunya penanda mode di form -- chip
   "Auto"/"Manual" di samping labelnya dulu hanya mengulang isinya. */
function tandaiSakelarMode(sakelar, kunci, mode) {
  $$(sakelar + " .eta-mode-btn").forEach((b) => {
    const aktif = b.dataset[kunci] === mode;
    b.classList.toggle("is-active", aktif);
    b.setAttribute("aria-pressed", aktif ? "true" : "false");
  });
}
function setFormEtaMode(mode, opsi) {
  const o = opsi || {};
  formEtaMode = mode === "manual" ? "manual" : "auto";
  tandaiSakelarMode("#etaModeSwitch", "etaMode", formEtaMode);
  sembunyikanNoticeEta();
  if (o.recalc !== false) hitungUlangEtaForm({ paksa: formEtaMode === "auto" });
  syncPredictionForm();
}
function sembunyikanNoticeEta() {
  const el = $("#etaManualNotice");
  if (el) el.classList.add("d-none");
}
function tampilkanNoticeEta() {
  const el = $("#etaManualNotice");
  if (el) el.classList.remove("d-none");
}
/* Mengisi kotak ETA dari mesin. `paksa` dipakai saat pengguna memang
   meminta hitung ulang; tanpa itu, mode manual tidak pernah disentuh. */

function hitungUlangEtaForm(opsi) {
  const o = opsi || {};
  if (!etaAktifDiForm()) return;
  if (formEtaMode !== "auto" && !o.paksa) return;

  const p = predictEta(predictionFormSource());
  if (!p.ok || !p.eta) return;

  predSedangMengisi = true;
  $("#fEta").value = p.eta;
  predSedangMengisi = false;

  if (typeof syncFormValidity === "function") syncFormValidity();
  if (typeof applyDelayFieldVisibility === "function") applyDelayFieldVisibility();
}
/* Estimated Delivery di buku Import adalah hasil hitungan, bukan isian.
   Kotaknya dikunci supaya tidak ada dua sumber kebenaran yang
   bertengkar — yang mengubahnya adalah milestone, bukan ketikan. */

function isiEstimatedDeliveryForm() {
  const el = $("#fActual");
  if (!el) return null;
  if (!deliveryAktifDiForm()) return null;

  const d = predictDelivery(predictionFormSource());
  /* Mode manual: nilainya milik pengguna, jangan disentuh —

     KECUALI kalau yang mengembalikan tanggal itu Tanggal In Factory.
     Itu bukan hasil hitungan yang menimpa pilihan pengguna, melainkan
     fakta yang menggantikan perkiraan tentang fakta yang sama. Mode
     Manual menahan mesin dari MENGHITUNG ULANG; ia tidak dimaksudkan
     untuk menahan kenyataan.

     Tanpa pengecualian ini, jadwal bermode Manual tetap menampilkan
     perkiraan lama walau barangnya sudah diterima — dan itu keadaan
     yang paling sering, karena tanggal yang sudah dipatok tangan
     jarang disentuh lagi. */
  if (formDeliveryMode !== "manual" || d.source === "actual") {
    el.value = d.ok ? d.date : "";
  }
  return d;
}
function setFormDeliveryMode(mode, opsi) {
  const o = opsi || {};
  formDeliveryMode = mode === "manual" ? "manual" : "auto";
  tandaiSakelarMode("#deliveryModeSwitch", "deliveryMode", formDeliveryMode);
  // Keterangan di bawahnya ikut mode: "Dihitung otomatis." / "Dikunci untuk laporan."
  $$("#actualAutoHint [data-ket-mode]").forEach((el) => {
    el.hidden = el.dataset.ketMode !== formDeliveryMode;
  });
  if (o.sync !== false) syncPredictionForm();
}
/* Saat Estimated Delivery dikunci manual, hitungan mesin tetap
   ditampilkan sebagai PEMBANDING — bukan untuk menimpanya.

   Mengestimasi manual bukan berarti mengabaikan mesin: yang dibutuhkan
   justru angka pembandingnya, supaya terlihat sedang memundurkan berapa
   hari dari perkiraan sistem. Menyembunyikannya membuat penguncian
   terasa seperti menebak dalam gelap. */

function manualDeliveryRefHtml(src) {
  const d = predictDelivery(Object.assign({}, src, { deliveryMode: "auto" }));
  const dipatok = $("#fActual").value;

  let banding = "";
  if (d.ok && dipatok) {
    const selisih = calendarDaysBetweenISO(d.date, dipatok);
    if (selisih === 0) banding = t("v.sama.dengan.hitungan.mesin");
    else if (selisih > 0) banding = t("x.hari.lebih.mundur", { n: selisih });
    else banding = t("x.hari.lebih.maju", { n: Math.abs(selisih) });
  }

  return `
    <div class="pred-note-manual">
      <i class="bi bi-lock-fill"></i> ${tt("Tanggal ini dikunci untuk laporan, jadi tidak dihitung ulang.", "This date is locked for reports, so it is not recalculated.")}
    </div>
    ${
      d.ok
        ? `<div class="pred-compare">
             <span class="pred-muted">${tt("Hitungan otomatis sekarang", "Current calculation")}:</span>
             <b>${fmtDate(d.date)}</b>
             <span class="pred-muted">· ${escapeHtml(d.sourceLabel)}</span>
             ${banding ? `<span class="pred-compare-diff">${escapeHtml(banding)}</span>` : ""}
           </div>`
        : ""
    }`;
}
function syncPredictionForm() {
  const blok = $("#predictionBlock");
  const alih = $("#etaModeSwitch");
  /* Sakelar Auto/Manual ETA ikut buku Export sekarang — ia yang
     menentukan boleh-tidaknya mesin mengisi kotak ETA. */
  const aktifEta = etaAktifDiForm();
  const aktif = deliveryAktifDiForm();

  if (blok) blok.classList.toggle("d-none", !aktifEta);
  if (alih) alih.classList.toggle("d-none", !aktifEta);

  const el = $("#fActual");
  if (el) {
    /* Sengaja TIDAK read-only. Kalau terpikir menguncinya supaya tidak
       ada dua sumber kebenaran: laporan memang butuh tanggal yang bisa
       dipatok, dan jawabannya mode Manual — bukan kotak yang mati. */
    el.readOnly = false;
    el.title = aktif && formDeliveryMode === "auto"
      ? t("s.dihitung.otomatis.dari.eta.milestone.dokumen.k")
      : "";
  }
  const alihDel = $("#deliveryModeSwitch");
  if (alihDel) alihDel.classList.toggle("d-none", !aktif);
  const hint = $("#actualAutoHint");
  if (hint) hint.classList.toggle("d-none", !aktif);

  /* Papan mekanika (Lapis 0-4) seluruhnya menjelaskan Estimated
     Delivery, jadi di Export ia dikosongkan — TAPI hitungan ETA-nya
     sudah dijalankan di atas lewat hitungUlangEtaForm(). */
  if (!aktif) {
    hitungUlangEtaForm();
    const panel = $("#predictionPanel");
    if (panel) panel.innerHTML = "";
    renderRencanaMundurForm();
    return;
  }

  const d = isiEstimatedDeliveryForm();
  const src = predictionFormSource();
  const e = predictEta(src);
  const tipe = predictionShipmentTypeLabel(predictionShipmentType(src));

  const panel = $("#predictionPanel");
  if (!panel) return;

  const revisi = predictEtaRevised(src);
  const barisDelay = revisi
    ? `<div class="pred-delay-line"><i class="bi bi-clock-history"></i>
         ETD Delay ${fmtDate(revisi.etdUsed)} → ETA <b>${fmtDate(revisi.eta)}</b>
         <span class="pred-muted">${
           $("#fEtaUpdate").value
             ? t("v.update.eta.yang.diisi.yang.dipakai.sebagai.acu")
             : tt("· dipakai sebagai acuan proses darat", "· used as the basis for land processing")
         }</span></div>`
    : "";

  const barisEta = e.ok
    ? `ETD ${fmtDate(e.ctx.etd)} + <b>${predHariKalender(e)}</b> → <b>${fmtDate(e.eta)}</b>
       <span class="pred-muted">(${escapeHtml(e.ruleLabel)} · ${e.kind === "transit" ? "Transit" : "Direct"})</span>
       ${transitSourceHtml(e)}
       ${e.hasRange ? predRangeHtml(e.etaEarliest, e.etaLatest, tt("Paling cepat–paling lambat", "Earliest–latest")) : ""}`
    : `<span class="pred-muted">${escapeHtml(e.reason)}</span>`;

  // Tiap lapis: label di atas, isinya di bawah; susunan lajurnya menurut lebar panel (css/prediction.css)
  const lapis = (tanda, judul, isi) => `
      <div class="pred-panel-col">
        <div class="pred-panel-label"><span class="pred-layer-tag">${tanda}</span> ${judul}</div>
        ${isi}
      </div>`;
  const perkiraan = d && d.ok
    ? `<b>${fmtDate(d.date)}</b> <span class="pred-muted">· ${tt("Sumber", "Source")}: ${escapeHtml(d.sourceLabel)}</span>
       ${d.range ? predRangeHtml(d.range.earliest, d.range.latest, tt("Paling cepat–paling lambat", "Earliest–latest")) : ""}`
    : `<span class="pred-muted">${escapeHtml((d && d.reason) || tt("Belum bisa dihitung.", "Cannot be calculated yet."))}</span>`;
  const berjalan = d && d.ok && !d.arrived;
  panel.innerHTML = `
    <div class="pred-kepala">
      <i class="bi bi-graph-up-arrow" aria-hidden="true"></i>
      <span class="form-label">${tt("Mesin Prediksi", "Prediction Engine")}</span>
      <span class="pred-panel-type">${escapeHtml(tipe)}${predictionTypeIsAssumed(src) ? ` <span class="pred-muted">${tt("(dianggap)", "(assumed)")}</span>` : ""}</span>
    </div>
    <div class="pred-panel-grid">
      ${lapis(tt("Lapis 0", "Layer 0"), tt("Rute", "Route"), routeLayerHtml(resolveRouteLayer(src)))}
      ${lapis(tt("Lapis 1", "Layer 1"), `${tt("Prediksi ETA", "ETA Prediction")} ${etaModeChipHtml(formEtaMode)}`, `
        <div class="pred-panel-val">${barisEta}</div>
        ${barisDelay}
        ${
          formEtaMode === "manual" && e.ok && e.eta !== $("#fEta").value
            ? `<div class="pred-muted mt-1">${tt(`Menurut hitungan ${fmtDate(e.eta)}. ETA yang diisi sendiri tidak diubah.`, `Calculated: ${fmtDate(e.eta)}. The ETA typed by hand is not changed.`)}</div>`
            : ""
        }`)}
      ${lapis(tt("Lapis 2–4", "Layers 2–4"), `Est. Delivery ${deliveryModeChipHtml(formDeliveryMode)} ${d && d.ok ? confidenceChipHtml(d.confidence, "") : ""}`, `
        <div class="pred-panel-val">${perkiraan}</div>
        ${
          d && d.shifted
            ? `<div class="pred-late"><i class="bi bi-clock-history"></i> ${tt(
              `Perkiraan sebelumnya sudah lewat ${d.overdueDays} hari, jadi sekarang dihitung dari hari ini${d.delayBuffer ? `, plus penyangga ${d.delayBuffer} hari kerja` : ""}.`,
              `The previous estimate passed ${d.overdueDays} day(s) ago, so it is now counted from today${d.delayBuffer ? `, plus a ${d.delayBuffer}-working-day buffer` : ""}.`,
            )}</div>`
            : ""
        }
        ${berjalan && formDeliveryMode !== "manual" ? predStepsHtml(d, true) : ""}
        ${berjalan ? sisaPekerjaanHtml(src, d) : ""}
        ${formDeliveryMode === "manual" ? manualDeliveryRefHtml(src) : ""}
        ${d && d.arrived ? `<div class="pred-note-final"><i class="bi bi-check-circle-fill"></i> ${t("c.tanggal.in.factory.sudah.terisi")}</div>` : ""}`)}
    </div>`;
  renderRencanaMundurForm();
}

/* ------------------------------------------------------------------
   RENCANA MUNDUR DI FORM (core/prediction-mundur.js)

   Di kotak Dibutuhkan di Pabrik: ETA & ETD paling lambat untuk
   tanggal itu, dari rute, jenis muatan & jalur yang sedang diisi -- lalu
   dua pembanding: Estimated Delivery form ini (cadangan / telat) dan ETD
   yang berlaku (masih dalam batas atau sudah lewat). Ikut dihitung
   ulang tiap panel prediksi disegarkan.
------------------------------------------------------------------ */
function renderRencanaMundurForm() {
  const box = $("#rencanaMundurHasil");
  if (!box) return;
  if (activeMode === "export") {
    box.innerHTML = "";
    return;
  }
  const butuh = $("#fNeededDate").value;
  if (!butuh) {
    box.innerHTML = `<div class="rm-kosong"><i class="bi bi-calendar2-range" aria-hidden="true"></i> ${tt(
      "Isi kapan barang ini dibutuhkan produksi. ETA dan ETD paling lambat dihitung mundur dari tanggal itu.",
      "Enter when production needs these goods. The latest ETA and ETD are worked out backwards from that date.",
    )}</div>`;
    return;
  }
  const src = Object.assign(predictionFormSource(), { neededDate: butuh });
  const r = rencanaMundur(src, butuh);
  if (!r || !r.ok) {
    box.innerHTML = `<div class="rm-kosong"><i class="bi bi-info-circle" aria-hidden="true"></i> ${escapeHtml((r && r.reason) || "")}</div>`;
    return;
  }
  const hari = (n) => tt(`${n} hari`, `${n} day${n === 1 ? "" : "s"}`);
  const angka = (label, tgl, judul) =>
    `<div class="rm-angka"${judul ? ` title="${escapeAttr(judul)}"` : ""}><span class="rm-label">${escapeHtml(label)}</span><b>${tgl ? fmtDate(tgl) : "—"}</b></div>`;
  const transit = r.transit
    ? tt(`transit maks. ${hari(r.transit.max)}`, `transit up to ${hari(r.transit.max)}`) +
      (r.transit.min < r.transit.max ? ` (${r.transit.min}–${r.transit.max})` : "") +
      (r.transit.belajar ? tt(" · dari riwayat", " · from history") : "")
    : tt("lama perjalanan rute ini belum diketahui, jadi ETD belum bisa dihitung", "this route's transit time is unknown, so the ETD can't be worked out yet");
  const darat = r.langkah
    .filter((l) => l.days > 0)
    .map((l) => `${l.label} ${l.days} ${l.unit || ""}`.trim())
    .join(" · ");

  const baris = [];
  const k = statusKebutuhan(Object.assign({}, src, { factoryDate: $("#fFactoryDate").value, actual: $("#fActual").value }));
  if (k && k.fakta) {
    baris.push(
      k.kind === "tepat"
        ? { kelas: "aman", ikon: "bi-check-circle-fill", teks: tt(`Sudah masuk pabrik ${fmtDate(k.sampai)}, ${hari(k.selisih)} sebelum dibutuhkan.`, `Reached the factory ${fmtDate(k.sampai)}, ${hari(k.selisih)} before it was needed.`) }
        : { kelas: "telat", ikon: "bi-x-circle-fill", teks: tt(`Masuk pabrik ${fmtDate(k.sampai)}, ${hari(-k.selisih)} setelah dibutuhkan.`, `Reached the factory ${fmtDate(k.sampai)}, ${hari(-k.selisih)} after it was needed.`) },
    );
  } else if (k && k.sampai) {
    baris.push(
      k.kind === "telat"
        ? { kelas: "telat", ikon: "bi-exclamation-triangle-fill", teks: tt(`Est. Delivery ${fmtDate(k.sampai)}, lewat ${hari(-k.selisih)} dari tanggal dibutuhkan.`, `Est. Delivery ${fmtDate(k.sampai)}, ${hari(-k.selisih)} after it is needed.`) }
        : k.kind === "mepet"
          ? { kelas: "mepet", ikon: "bi-exclamation-circle-fill", teks: tt(`Est. Delivery ${fmtDate(k.sampai)}, hanya ${hari(k.selisih)} lebih awal.`, `Est. Delivery ${fmtDate(k.sampai)}, only ${hari(k.selisih)} early.`) }
          : { kelas: "aman", ikon: "bi-check-circle-fill", teks: tt(`Est. Delivery ${fmtDate(k.sampai)}, ${hari(k.selisih)} lebih awal.`, `Est. Delivery ${fmtDate(k.sampai)}, ${hari(k.selisih)} early.`) },
    );
  }
  // ETD yang berlaku vs batasnya -- selama barangnya belum sampai
  const etdKini = $("#fEtdUpdate").value || $("#fEtd").value;
  if (r.etd && etdKini && !(k && k.fakta)) {
    const lewat = calendarDaysBetweenISO(r.etd, etdKini);
    baris.push(
      lewat > 0
        ? { kelas: "telat", ikon: "bi-exclamation-triangle-fill", teks: tt(`ETD ${fmtDate(etdKini)}, lewat ${hari(lewat)} dari ETD paling lambat.`, `ETD ${fmtDate(etdKini)}, ${hari(lewat)} after the latest ETD.`) }
        : { kelas: "aman", ikon: "bi-check-circle-fill", teks: tt(`ETD ${fmtDate(etdKini)} masih dalam batas${lewat < 0 ? ` (${hari(-lewat)} lebih awal)` : ""}.`, `ETD ${fmtDate(etdKini)} is within the limit${lewat < 0 ? ` (${hari(-lewat)} earlier)` : ""}.`) },
    );
  }

  box.innerHTML = `
    <div class="rm-baris">
      ${angka(tt("ETA paling lambat", "Latest ETA"), r.eta, tt(`Proses darat ${hari(r.hariDarat)} sampai pabrik`, `${hari(r.hariDarat)} of land process to the factory`))}
      ${angka(tt("ETD paling lambat", "Latest ETD"), r.etd)}
    </div>
    <div class="rm-ket">${escapeHtml(transit)}${darat ? ` · ${escapeHtml(darat)}` : ""}</div>
    <div class="rm-daftar">${baris.map((b) => `<div class="rm-status rm-status--${b.kelas}"><i class="bi ${b.ikon}" aria-hidden="true"></i> ${escapeHtml(b.teks)}</div>`).join("")}</div>`;
}
const elNeededForm = $("#fNeededDate");
if (elNeededForm) {
  elNeededForm.addEventListener("change", renderRencanaMundurForm);
  elNeededForm.addEventListener("input", renderRencanaMundurForm);
}
/* ------------------------------------------------------------------
   PEMASANGAN PENDENGAR

   Tidak ada tombol "hitung ulang". Perubahan masukan langsung
   menggerakkan hitungannya.
------------------------------------------------------------------ */

ETA_INPUT_FIELDS.forEach((idf) => {
  const el = $("#" + idf);
  if (!el) return;
  const dengar = () => {
    if (!etaAktifDiForm()) return;
    if (formEtaMode === "manual") {
      /* Mode manual: mesin TIDAK boleh menimpa. Pengguna yang
         memutuskan — sesuai permintaan fitur. */
      tampilkanNoticeEta();
    } else {
      hitungUlangEtaForm();
    }
    syncPredictionForm();
  };
  el.addEventListener("change", dengar);
  if (el.tagName === "INPUT") el.addEventListener("input", dengar);
});
/* Mengetik di kotak ETA = ETA dari forwarder. Modenya berpindah sendiri
   ke Manual, dan itu dikatakan lewat toast supaya tidak terasa seperti
   aplikasi diam-diam mengubah setelan. */

const elEtaForm = $("#fEta");
if (elEtaForm) {
  elEtaForm.addEventListener("change", () => {
    if (predSedangMengisi || !etaAktifDiForm()) return;
    if (formEtaMode === "auto" && $("#fEta").value) {
      setFormEtaMode("manual", { recalc: false });
      showToast(t("m.eta.diketik.manual.mode.eta.berpindah.ke.manua"), "info");
      return;
    }
    syncPredictionForm();
  });
}

// In Factory diisi -> perkiraan berhenti, digantikan tanggal itu.
const elFactoryForm = $("#fFactoryDate");
if (elFactoryForm) {
  elFactoryForm.addEventListener("change", syncPredictionForm);
}
/* Kotak Tanggal Update Delay. Isinya tetap milik pengguna sepenuhnya —
   mesin tidak pernah menulisinya — tapi Estimated Delivery memang
   bertumpu pada ETA yang BERLAKU (etaUpdate kalau ada), jadi angkanya
   harus ikut bergerak begitu jadwal dimundurkan. */

["fEtaUpdate", "fEtdUpdate"].forEach((idf) => {
  const el = $("#" + idf);
  if (el) el.addEventListener("change", syncPredictionForm);
});
const alihEta = $("#etaModeSwitch");
if (alihEta) {
  alihEta.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-eta-mode]");
    if (!btn) return;
    setFormEtaMode(btn.dataset.etaMode);
  });
}
const alihDelivery = $("#deliveryModeSwitch");
if (alihDelivery) {
  alihDelivery.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-delivery-mode]");
    if (!btn) return;
    setFormDeliveryMode(btn.dataset.deliveryMode);
    if (btn.dataset.deliveryMode === "auto") {
      showToast(t("m.estimated.delivery.dihitung.ulang.otomatis"), "success");
    }
  });
}
/* Mengetik di kotak Estimated Delivery = tanggal yang sengaja dipatok.
   Modenya berpindah sendiri ke Manual, sama seperti perilaku ETA. */

const elActualForm = $("#fActual");
if (elActualForm) {
  elActualForm.addEventListener("change", () => {
    if (predSedangMengisi || !deliveryAktifDiForm()) return;
    if (formDeliveryMode === "auto" && $("#fActual").value) {
      const d = predictDelivery(
        Object.assign(predictionFormSource(), { deliveryMode: "auto" }),
      );
      // Hanya berpindah kalau nilainya BEDA dari hitungan mesin.
      if (!d.ok || d.date !== $("#fActual").value) {
        setFormDeliveryMode("manual");
        showToast(t("m.estimated.delivery.dikunci.mode.berpindah.ke.m"), "info");
      }
    } else if (formDeliveryMode === "manual") {
      // Tanggal yang sudah dipatok diganti lagi: panel & pembandingnya ikut
      syncPredictionForm();
    }
  });
}
const btnKeep = $("#btnKeepManualEta");
if (btnKeep) {
  btnKeep.addEventListener("click", () => {
    sembunyikanNoticeEta();
    syncPredictionForm();
  });
}
const btnRecalc = $("#btnRecalcEtaAuto");
if (btnRecalc) {
  btnRecalc.addEventListener("click", () => {
    setFormEtaMode("auto");
    showToast(t("m.eta.dihitung.ulang.otomatis"), "success");
  });
}
/* ------------------------------------------------------------------
   DIPANGGIL FORM SAAT DIBUKA
------------------------------------------------------------------ */

function initPredictionForm(s) {
  formDocProgress = (s && s.docProgress) || {};
  if (typeof resetRuteOtomatis === "function") resetRuteOtomatis(s);
  formEtaMode = s ? etaModeOf(s) : "auto";
  sembunyikanNoticeEta();
  tandaiSakelarMode("#etaModeSwitch", "etaMode", formEtaMode);
  setFormDeliveryMode(s ? deliveryModeOf(s) : "auto", { sync: false });
  // Jadwal BARU dengan mode auto: ETA langsung terisi begitu ETD diketik
  if (!s && formEtaMode === "auto") hitungUlangEtaForm();
  syncPredictionForm();
}
/* ==================================================================
   PERUBAHAN DARI KARTU

   ETD di kartu bisa diubah langsung. Kalau ETA-nya manual, pengguna
   harus memutuskan — sama seperti di form, hanya wadahnya kotak dialog
   karena di kartu tidak ada tempat untuk spanduk.
================================================================== */
async function handleCardDateChange(s, field) {
  // ETA dihitung ulang di KEDUA buku; yang import-saja cuma Estimated Delivery.
  if (!etaPredictionAppliesTo(s)) return;

  const mempengaruhiEta = field === "etd";
  if (mempengaruhiEta && etaModeOf(s) === "manual") {
    showConfirm(
      {
        teks: tt("ETA jadwal ini diisi sendiri, jadi tidak ikut berubah saat ETD-nya diganti.", "This schedule's ETA was typed by hand, so it does not change with the new ETD."),
        rincian: [[tt("ETA Manual", "Manual ETA"), fmtDate(s.eta)], [tt("ETD Baru", "New ETD"), s.etd ? fmtDate(s.etd) : ""]],
      },
      async () => {
        s.etaMode = "auto";
        await persistFields(s.id, { etaMode: "auto" });
        await refreshShipmentPrediction(s);
        showToast(t("m.eta.dihitung.ulang.otomatis"), "success");
      },
      {
        title: tt("Hitung Ulang ETA?", "Recalculate the ETA?"),
        confirmText: tt("Hitung Ulang", "Recalculate"),
        cancelText: tt("Pertahankan ETA Manual", "Keep Manual ETA"),
        tone: "primary",
        icon: "bi-magic",
      },
    );
    // Estimated Delivery tetap disegarkan memakai ETA manual yang berlaku
    await refreshShipmentPrediction(s);
    return;
  }

  /* Mengetik Estimated Delivery di kartu = tanggal yang sengaja
     dipatok untuk laporan. Dikunci ke Manual supaya milestone
     berikutnya tidak diam-diam menggesernya lagi. */
  if (field === "actual") {
    if (deliveryModeOf(s) === "auto" && s.actual) {
      s.deliveryMode = "manual";
      await persistFields(s.id, { deliveryMode: "manual" });
      showToast(t("m.estimated.delivery.dikunci.mode.manual"), "info");
      render();
    }
    return;
  }

  /* Mengetik ETA langsung di kartu = angka dari forwarder. */
  if (field === "eta" && etaModeOf(s) === "auto" && s.eta) {
    s.etaMode = "manual";
    await persistFields(s.id, { etaMode: "manual" });
    showToast(t("m.eta.diketik.manual.mode.eta.jadwal.ini.berpind"), "info");
  }

  await refreshShipmentPrediction(s);
  /* ETA manual / ETD baru di kiriman ini juga ETA kiriman lain di kapal +
     voyage yang sama yang ETA-nya otomatis (etaSekapal). */
  if (["eta", "etaUpdate", "etd", "etdUpdate"].includes(field) && typeof segarkanKirimanSekapal === "function") {
    await segarkanKirimanSekapal(s);
  }
}
