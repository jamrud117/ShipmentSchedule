"use strict";
/* ------------------------------------------------------------------
   MANIFES BC 1.1 DI FORM JADWAL (23 Des 2026)

   Tombol "Upload Manifes" di kartu Transportasi (tab Dokumen & Umum) --
   juga kotak isi otomatis & seret-lepas form (dispatch.js,
   bacaBerkasImport) -- membaca manifes INWARD / OUTWARD cetakan CEISA
   (pembaca js/import/dok-angkut.js, sama dengan tab Cek Manifest) lalu
   mengisi form:
     Dokumen  No. & Tanggal Master B/L; House B/L & tanggalnya bila masih
              kosong
     Umum     No. Kontainer "NOMOR / UKURAN / MUATAN" per kontainer
              (bentuk impor draft CEISA, teksKontainer), No. Seal, Jenis
              Muatan FCL / LCL (bila semua kontainernya sama)
     Data PIB Nomor & Tanggal BC 1.1, Pos & Sub Pos -- buku Import,
              manifes inward, hanya yang masih kosong
   Manifes = dokumen pabean: isian yang sudah berisi LAIN diganti dan
   disebut di catatan impor beserta nilai lamanya. Manifes untuk House
   B/L lain (dan Master B/L lain) ditanyakan dulu. Tanggal Master B/L ikut
   aturan form: ETD mengikuti tanggal B/L-AWB (terapkanTanggalDokumen).
------------------------------------------------------------------ */

/* Hasil dkUrai(doc, "MANIFEST") -> isian form. null = tidak ada yang bisa
   diisi. */
function manifesUntukForm(r, nama) {
  if (!r || r.jenis !== "MANIFEST" || !r.f) return null;
  const v = (k) => (r.f[k] && r.f[k].v != null ? r.f[k].v : "");
  const teks = (x) => String(x == null ? "" : x).trim();
  const kont = (v("kontainer") || []).filter((k) => k && k.no);
  const muatan = [...new Set(kont.map((k) => muatanDariKode(k.muatan)).filter(Boolean))];
  // No. Pos manifes 12 digit = Pos (4) + Sub Pos (8), seperti "Pos. 0300 Sub Pos. 00010000" di PIB
  const pos = /^(\d{4})(\d{8})$/.exec(teks(v("noPos")));
  const m = {
    nama: nama || r.nama || "",
    arah: teks(v("arah")).toUpperCase(),
    masterBL: teks(v("master") || v("masterKepala")),
    masterBLDate: teks(v("tglMaster") || v("tglMasterKepala")),
    houseBL: teks(v("house")),
    houseBLDate: teks(v("tglHouse")),
    container: kont.map((k) => teksKontainer({ nomor: k.no, ukuran: k.ukuran, jenis: k.muatan })).join(", "),
    seal: [...new Set(kont.map((k) => teks(k.segel)).filter(Boolean))].join(", "),
    muatan: muatan.length === 1 ? muatan[0] : "",
    jumlahKontainer: kont.length,
    bc11Nomor: teks(v("bc11")),
    bc11Tanggal: teks(v("tglBc11")),
    bc11Pos: pos ? pos[1] : "",
    bc11SubPos: pos ? pos[2] : "",
  };
  const ada = ["masterBL", "masterBLDate", "houseBL", "container", "seal", "muatan", "bc11Nomor"].some((k) => m[k]);
  return ada ? m : null;
}

/* Satu berkas PDF -> isian manifes, atau null bila bukan manifes BC 1.1 */
async function bacaManifesForm(file) {
  if (typeof dkBacaPdf !== "function") return null;
  const doc = await dkBacaPdf(file);
  if (dkJenis(doc.teks) !== "MANIFEST") return null;
  return manifesUntukForm(dkUrai(doc, "MANIFEST"), file.name);
}

/* House B/L manifes lain dengan jadwal ini (Master-nya pun lain): tanya dulu */
function tanyaManifesLain(m, houseForm) {
  return new Promise((jawab) => {
    let selesai = false;
    const akhiri = (ya) => {
      if (selesai) return;
      selesai = true;
      jawab(ya);
    };
    showConfirm(
      {
        teks: tt("House B/L di manifes berbeda dengan House B/L jadwal ini.", "The House B/L in the manifest differs from this schedule's."),
        rincian: [
          [tt("House B/L Manifes", "Manifest House B/L"), m.houseBL],
          [tt("House B/L Jadwal", "Schedule House B/L"), houseForm],
          [tt("Master B/L Manifes", "Manifest Master B/L"), m.masterBL],
          [tt("Berkas", "File"), m.nama],
        ],
      },
      () => akhiri(true),
      { tone: "warning", title: tt("Tetap Isi dari Manifes Ini?", "Fill from This Manifest Anyway?"), confirmText: tt("Tetap Isi", "Fill Anyway"), onCancel: () => akhiri(false) },
    );
    // Ditutup lewat X / klik di luar = batal
    const kotak = document.getElementById("confirmModal");
    if (kotak) kotak.addEventListener("hidden.bs.modal", () => akhiri(false), { once: true });
  });
}

const pesanManifesBatal = (m) => tt(`Manifes ${m.nama}: dibatalkan, form tidak diubah.`, `Manifest ${m.nama}: cancelled, the form was not changed.`);

/* Isi form dari manifes. Hasil { summary, notes } atau null (dibatalkan). */
async function terapkanManifesForm(m) {
  if (!m) return null;
  const nilai = (id) => String(($("#" + id) || {}).value || "").trim();
  const sama = (a, b) => kunciAlnum(a) === kunciAlnum(b);
  const houseForm = nilai("fHouseBL");
  const masterForm = nilai("fMasterBL");
  const houseLain = m.houseBL && houseForm && !sama(m.houseBL, houseForm);
  const masterSama = m.masterBL && masterForm && sama(m.masterBL, masterForm);
  if (houseLain && !masterSama && !(await tanyaManifesLain(m, houseForm))) return null;

  const notes = [];
  const diisi = [];
  const prio = typeof sourcePriority === "function" ? sourcePriority("manifest") : 30;
  const tulis = (id, isi, label, opsi) => {
    const el = $("#" + id);
    if (!isi || !el) return false;
    const lama = String(el.value || "").trim();
    if (lama === isi) return false;
    if (lama && opsi && opsi.kosongSaja) return false;
    if (lama && !sama(lama, isi)) notes.push(tt(`${label} diganti dari manifes. Sebelumnya ${lama}.`, `${label} was replaced from the manifest. It was ${lama}.`));
    el.value = isi;
    if (typeof importFieldOrigin !== "undefined") importFieldOrigin[id] = prio;
    diisi.push(label);
    return true;
  };

  // DOKUMEN: Master B/L (diganti bila lain), House B/L hanya bila kosong
  tulis("fMasterBL", m.masterBL, "Master B/L");
  tulis("fHouseBL", m.houseBL, "House B/L", { kosongSaja: true });
  [
    ["fMasterBLDate", m.masterBLDate, tt("Tanggal Master B/L", "Master B/L Date"), null],
    ["fHouseBLDate", m.houseBLDate, tt("Tanggal House B/L", "House B/L Date"), { kosongSaja: true }],
  ].forEach(([id, isi, label, opsi]) => {
    // Tanggal dari dokumen = isian MANUAL (bukan ikutan pasangannya)
    if (tulis(id, isi, label, opsi)) delete $("#" + id).dataset.ikut;
  });
  if (typeof lengkapiTanggalBl === "function") lengkapiTanggalBl();

  // UMUM: peti kemas -- hanya kiriman laut
  const adaPeti = m.container || m.seal || m.muatan;
  if (adaPeti && $("#fTransport").value === "udara") {
    notes.push(tt("Manifes ini memuat kontainer, tetapi jadwalnya Udara. No. Kontainer, No. Seal, dan Jenis Muatan tidak diisi.", "This manifest has containers, but the schedule is by Air. Container No., Seal No. and Load Type were not filled in."));
  } else if (adaPeti) {
    tulis("fContainer", m.container, tt("No. Kontainer", "Container No."));
    tulis("fSeal", m.seal, tt("No. Seal", "Seal No."));
    const muatanEl = $("#fMuatan");
    if (m.muatan && muatanEl && [...muatanEl.options].some((o) => o.value === m.muatan)) tulis("fMuatan", m.muatan, tt("Jenis Muatan", "Load Type"));
    if (m.jumlahKontainer > 1 && !m.muatan) notes.push(tt("Jenis muatan kontainernya berbeda-beda, jadi Jenis Muatan tidak diisi.", "The containers have different load types, so Load Type was not filled in."));
  }

  // DATA PIB: BC 1.1 (manifes inward, buku Import) -- hanya yang masih kosong
  if (activeMode === "import" && m.arah !== "OUTWARD" && typeof draftDataPabean !== "undefined" && typeof terapkanDataPabeanImpor === "function") {
    const dp = draftDataPabean || {};
    const bc11 = {};
    [
      ["bc11Nomor", tt("Nomor BC 1.1", "BC 1.1 No.")],
      ["bc11Tanggal", tt("Tanggal BC 1.1", "BC 1.1 Date")],
      ["bc11Pos", tt("Pos BC 1.1", "BC 1.1 Item No.")],
      ["bc11SubPos", tt("Sub Pos BC 1.1", "BC 1.1 Sub Item No.")],
    ].forEach(([k, label]) => {
      if (!m[k] || String(dp[k] || "").trim()) return;
      bc11[k] = m[k];
      diisi.push(label);
    });
    if (Object.keys(bc11).length) terapkanDataPabeanImpor(bc11);
  }

  // Aturan form yang menempel: ETD ikut tanggal B/L-AWB, label moda, penanda langkah, nomor ganda
  if (typeof terapkanTanggalDokumen === "function") terapkanTanggalDokumen({}, "manifest", notes);
  if (typeof applyTransportLabels === "function") applyTransportLabels();
  if (typeof syncFormValidity === "function") syncFormValidity();
  if (typeof periksaNomorGandaForm === "function") periksaNomorGandaForm();

  const arah = m.arah === "OUTWARD" ? "outward" : m.arah === "INWARD" ? "inward" : "";
  const summary = diisi.length
    ? tt(`${diisi.length} isian terisi dari manifes ${arah}${m.nama ? ` (${m.nama})` : ""}: ${diisi.join(", ")}.`, `${diisi.length} field(s) filled from the ${arah} manifest${m.nama ? ` (${m.nama})` : ""}: ${diisi.join(", ")}.`)
    : tt(`Isian form sudah sama dengan manifes ${arah}${m.nama ? ` (${m.nama})` : ""}.`, `The form already matches the ${arah} manifest${m.nama ? ` (${m.nama})` : ""}.`);
  return { summary: summary.replace(/\s+/g, " "), notes, diisi };
}

/* Tombol "Upload Manifes" (kartu Transportasi): hanya manifes BC 1.1 */
async function prosesManifesForm(files) {
  const input = $("#fileManifesForm");
  if (input) input.value = "";
  const btn = $("#btnManifesForm");
  if (!btn || btn.classList.contains("is-loading")) return;
  const asli = btn.innerHTML;
  btn.classList.add("is-loading");
  btn.disabled = true;
  btn.innerHTML = `<i class="bi bi-arrow-repeat spin" aria-hidden="true"></i> ${escapeHtml(tt("Membaca manifes…", "Reading manifest…"))}`;
  try {
    const ringkas = [];
    let notes = [];
    for (const f of files) {
      const m = await bacaManifesForm(f);
      if (!m) {
        notes.push(tt(`${f.name} bukan manifes BC 1.1 (inward / outward), jadi tidak dibaca.`, `${f.name} is not a BC 1.1 manifest (inward / outward), so it was not read.`));
        continue;
      }
      const h = await terapkanManifesForm(m);
      if (!h) {
        notes.push(tt(`${f.name}: dibatalkan.`, `${f.name}: cancelled.`));
        continue;
      }
      ringkas.push(h.summary);
      notes = notes.concat(h.notes);
    }
    if (typeof showImportNotes === "function") showImportNotes(ringkas.join(" "), notes);
    showToast(ringkas.length ? ringkas.join(" ") + (notes.length ? t("y.ada.catatan.perlu.dicek") : "") : notes[0] || tt("Tidak ada manifes yang terbaca.", "No manifest could be read."), ringkas.length ? (notes.length ? "warning" : "success") : "danger");
  } catch (err) {
    console.error(err);
    showToast(tt("Manifes tidak bisa dibaca. Coba lagi.", "The manifest could not be read. Please try again."), "danger");
  } finally {
    btn.classList.remove("is-loading");
    btn.disabled = false;
    btn.innerHTML = asli;
  }
}

(function pasangManifesForm() {
  const btn = $("#btnManifesForm");
  const input = $("#fileManifesForm");
  if (!btn || !input) return;
  btn.addEventListener("click", () => input.click());
  input.addEventListener("change", (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length) prosesManifesForm(files);
  });
})();
