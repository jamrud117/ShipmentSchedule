"use strict";

/* ==================================================================
   PENGATURAN CETAK CIPL -- form Permintaan Nomor Invoice (Des 2026)

   Isian per pengajuan (payload, tersimpan lewat jalur isian biasa):
     ciplJenis       "mold" (bawaan) | "non-mold" -- kepala kolom GOODS
                     DESCRIPTION bersub-judul "Description info : PTN,
                     SIZE, MOLD NO" hanya untuk barang Mold
     ciplTtdPt       nama perusahaan di kotak tanda tangan CI / PL ("For
                     and on behalf of"), bawaan PT. DYNAMIC DESIGN INDONESIA
     ciplBanker      kotak OTHER REFERENCES Commercial Invoice:
     ciplRekening    *BANKER & *ACCOUNT NO. -- baris pertama sebaris dengan
                     labelnya, baris berikutnya lanjutan. Kotaknya hanya
                     tercetak bila diisi, dan hanya di Commercial Invoice
                     (Non-Commercial tidak punya nilai dagang)
     ciplRef         kotak Other references dicetak (ya / tidak)
     ciplNamePlate   Name Plate (tabel berat per box) ikut tercetak bersama
                     CIPL -- begitu tabel beratnya diisi di halaman Name
                     Plate; selama kosong tidak ada yang tercetak
     ciplNamePlate2  Name Plate 2 (label karton, otomatis dari jadwal) --
                     tercetak juga selama tabel berat Name Plate kosong
     ciplSi          Shipping Instruction ikut tercetak
     ciplStempel     stempel perusahaan di tanda tangan CI, PL & SI
                     (cipl-stempel.js, 21 Des 2026) -- CI & PL hanya bila
                     nama PT tanda tangannya PT. DYNAMIC DESIGN INDONESIA
     ciplWarnaNp2    warna latar Name Plate 2 (pemilih warna), bawaan
                     #F2DCDB -- "Red, Accent 2, Lighter 80%" lembar contoh
   Sakelar = kotak centang ber-data-dn: readDocNumForm menulis "ya" /
   "tidak". Pengajuan lama tanpa isian ini tercetak dengan bawaan (semua
   On) -- KECUALI Stempel: invoice yang terbit sebelum sakelarnya ada
   tercetak tanpa stempel seperti dulu (Off sampai dinyalakan di Ubah,
   ciplAturStempelLama); invoice baru bawaannya On. Kumho lama tanpa
   isian Banker tetap memakai rekening bawaannya.

   PENGATURAN TERSIMPAN ("Simpan Pengaturan"): report_settings
   CIPL_ATUR_KUNCI = { preset: [{ nama, isian }], bawaan } -- untuk semua
   pengguna, realtime. Memilih satu mengisi pengaturan form; yang
   bertanda bawaan diterapkan ke tiap form invoice baru; preset bernama
   sama dengan customer diterapkan begitu customer itu dipilih -- selama
   pengaturannya belum diubah sendiri.
================================================================== */

const CIPL_ATUR_KUNCI = "cipl-pengaturan";
const CIPL_NP2_WARNA = "#F2DCDB";
const CIPL_ATUR_BAWAAN = {
  ciplJenis: "mold",
  ciplTtdPt: "PT. DYNAMIC DESIGN INDONESIA",
  ciplBanker: "",
  ciplRekening: "",
  ciplRef: "ya",
  ciplNamePlate: "ya",
  ciplNamePlate2: "ya",
  ciplSi: "ya",
  ciplStempel: "ya",
  ciplWarnaNp2: CIPL_NP2_WARNA.toLowerCase(),
};
const CIPL_ATUR_ISIAN = Object.keys(CIPL_ATUR_BAWAAN);

let ciplAturTersimpan = { preset: [], bawaan: "" };
let ciplAturOtomatis = null; // pengaturan yang terakhir diisikan mesin (preset / bawaan / profil)

/* ---------------- DIBACA CETAKAN ---------------- */

const ciplAturBaris = (teks) =>
  String(teks == null ? "" : teks)
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((x) => x.replace(/\s+/g, " ").trim())
    .filter(Boolean);

/* Pengaturan cetak satu pengajuan invoice (cetak CIPL, Excel, Name Plate). */
function ciplAtur(row) {
  const p = (row && row.payload) || {};
  const on = (v) => v !== "tidak";
  const warna = String(p.ciplWarnaNp2 || "").trim();
  return {
    mold: p.ciplJenis !== "non-mold",
    ttdPt: String(p.ciplTtdPt || "").replace(/\s+/g, " ").trim() || CIPL_ATUR_BAWAAN.ciplTtdPt,
    banker: ciplAturBaris(p.ciplBanker),
    rekening: ciplAturBaris(p.ciplRekening),
    // Pengajuan sebelum isian Banker ada (Kumho memakai rekening bawaannya)
    refLama: !("ciplBanker" in p) && !("ciplRekening" in p),
    ref: on(p.ciplRef),
    namePlate: on(p.ciplNamePlate),
    namePlate2: on(p.ciplNamePlate2),
    si: on(p.ciplSi),
    // Stempel: hanya bila dinyalakan -- pengajuan lama (tanpa isian ini) tetap tanpa stempel
    stempel: p.ciplStempel === "ya",
    warnaNp2: /^#[0-9a-f]{6}$/i.test(warna) ? warna.toUpperCase() : CIPL_NP2_WARNA,
    komersial: !/non/i.test(String(p.invoiceKind || "")),
  };
}

/* Kotak OTHER REFERENCES CI: baris "*BANKER : ..." & "*ACCOUNT NO. : ...",
   baris berikutnya lanjutan isinya. [] = kotaknya tidak dicetak (tidak
   diisi, dimatikan, atau Non-Commercial). `lama` = isi untuk pengajuan
   sebelum isian ini ada (rekening Kumho). */
function ciplRefLainBaris(row, lama) {
  const a = ciplAtur(row);
  if (!a.komersial || !a.ref) return [];
  if (a.refLama) return (lama || []).slice();
  const out = [];
  if (a.banker.length) out.push(`*BANKER : ${a.banker[0]}`, ...a.banker.slice(1));
  if (a.rekening.length) out.push(`*ACCOUNT NO. : ${a.rekening[0]}`, ...a.rekening.slice(1));
  return out;
}

// Kepala kolom barang CI / PL: sub-judul info mold hanya untuk barang Mold
function ciplKepalaBarang(row) {
  return ciplAtur(row).mold ? ["Goods Description", "Description info : PTN, SIZE, MOLD NO"] : ["Goods Description"];
}

/* Tanda tangan CI / PL: "For and on behalf of" + nama perusahaan pilihan
   pengajuan ini; `stempel` = stempel perusahaan di ruang tanda tangannya
   (sakelar On & penanda tangannya PT. DYNAMIC DESIGN INDONESIA). */
function ciplTtdUntuk(row) {
  const a = ciplAtur(row);
  const ttd = { atas: ["For and on behalf of", a.ttdPt] };
  if (a.stempel && typeof stempelSpek === "function" && stempelPtDdi(a.ttdPt)) ttd.stempel = stempelSpek(STEMPEL_CIPL_MM, "tengah");
  return ttd;
}
// Stempel di atas "Authorized Signature" Shipping Instruction (surat berkop PT DDI: ikut sakelarnya saja); null = tanpa
function ciplStempelSi(row) {
  return ciplAtur(row).stempel && typeof stempelSpek === "function" ? stempelSpek(STEMPEL_SI_MM, "kiri") : null;
}

/* ---------------- FORM ---------------- */

const ciplAturPanel = () =>
  typeof docNumPanelEl === "function" ? docNumPanelEl("invoice") : document.querySelector('[data-docnum-panel="invoice"]');
const ciplAturKotak = (panel, k) => (panel ? panel.querySelector(`[data-dn="${k}"]`) : null);

// Pengaturan di form saat ini (isian yang tidak ada dilewati)
function ciplAturBaca(panel) {
  const out = {};
  CIPL_ATUR_ISIAN.forEach((k) => {
    const el = ciplAturKotak(panel, k);
    if (!el) return;
    out[k] = el.type === "checkbox" ? (el.checked ? "ya" : "tidak") : String(el.value || "").replace(/\r\n/g, "\n").trim();
  });
  return out;
}

function ciplAturTulis(panel, isian) {
  if (!panel) return;
  Object.keys(isian || {}).forEach((k) => {
    if (CIPL_ATUR_ISIAN.indexOf(k) < 0) return;
    const el = ciplAturKotak(panel, k);
    if (!el) return;
    if (el.type === "checkbox") el.checked = isian[k] !== "tidak";
    else el.value = isian[k] == null ? "" : String(isian[k]);
  });
  ciplAturOtomatis = ciplAturBaca(panel);
  ciplAturSelaraskan(panel);
}

const ciplAturSama = (a, b) => CIPL_ATUR_ISIAN.every((k) => String((a || {})[k] || "").toLowerCase() === String((b || {})[k] || "").toLowerCase());

// Pengaturan form masih bawaan / masih yang diisikan mesin -- boleh diganti preset
function ciplAturBolehGanti(panel) {
  const kini = ciplAturBaca(panel);
  return ciplAturSama(kini, CIPL_ATUR_BAWAAN) || (!!ciplAturOtomatis && ciplAturSama(kini, ciplAturOtomatis));
}

/* Other references hanya untuk Commercial Invoice: kotaknya disembunyikan
   & isiannya dinonaktifkan (tidak tersimpan) untuk Non-Commercial.
   Dipanggil di ujung syncDocNumConditional & saat Jenis Invoice berganti. */
function ciplAturSelaraskan(panel) {
  const p = panel || ciplAturPanel();
  if (!p || p.dataset.docnumPanel !== "invoice") return;
  const kind = (p.querySelector('[data-dn="invoiceKind"]') || {}).value || "";
  const ci = !/non/i.test(kind);
  p.querySelectorAll(".cipl-ref").forEach((el) => {
    el.classList.toggle("d-none", !ci);
    el.querySelectorAll("[data-dn]").forEach((f) => {
      f.disabled = !ci;
    });
  });
  // Warna Name Plate 2 redup selama Name Plate 2 tidak dicetak
  const np2 = ciplAturKotak(p, "ciplNamePlate2");
  p.querySelectorAll(".cipl-warna").forEach((el) => el.classList.toggle("is-redup", !!np2 && !np2.checked));
  ciplAturStempelUi(p);
  ciplAturGambarPreset();
}

/* SAKELAR STEMPEL: contoh kecil stempelnya di samping sakelar (gambarnya
   dari cipl-stempel.js, bukan disalin ke index.html), redup selama Off;
   nama PT tanda tangan selain PT. DYNAMIC DESIGN INDONESIA -> tanda "hanya
   di SI" (suratnya berkop PT DDI). */
function ciplAturStempelUi(panel) {
  const el = ciplAturKotak(panel, "ciplStempel");
  const butir = el && el.closest(".cipl-saklar-butir");
  if (!butir) return;
  const contoh = butir.querySelector(".cipl-stempel-contoh");
  if (contoh && typeof STEMPEL_DDI_SRC !== "undefined" && contoh.getAttribute("src") !== STEMPEL_DDI_SRC) contoh.setAttribute("src", STEMPEL_DDI_SRC);
  const pt = String((ciplAturKotak(panel, "ciplTtdPt") || {}).value || "").trim() || CIPL_ATUR_BAWAAN.ciplTtdPt;
  butir.classList.toggle("is-pt-lain", typeof stempelPtDdi === "function" && !stempelPtDdi(pt));
  butir.classList.toggle("is-mati", !el.checked);
}

/* Membuka invoice LAMA untuk diubah (mulaiUbahDocNum): yang terbit sebelum
   sakelar Stempel ada tercetak tanpa stempel -- sakelarnya ikut Off, bukan
   bawaan On form baru (isiannya memang tidak ada di payload, jadi isi()
   tidak menyentuhnya). Dipanggil sesudah form dikosongkan, sebelum isian
   diisi. */
function ciplAturStempelLama(panel, row) {
  const p = panel || ciplAturPanel();
  const el = p && ciplAturKotak(p, "ciplStempel");
  if (!el || !row) return;
  if (!("ciplStempel" in ((row && row.payload) || {}))) el.checked = false;
  ciplAturStempelUi(p);
}

/* ---------------- PENGATURAN TERSIMPAN ---------------- */

function ciplAturRapiPreset(x) {
  const isian = {};
  CIPL_ATUR_ISIAN.forEach((k) => {
    if (x && x.isian && x.isian[k] != null) isian[k] = String(x.isian[k]);
  });
  return { nama: String((x && x.nama) || "").replace(/\s+/g, " ").trim().slice(0, 80), isian };
}
const ciplAturCariPreset = (nama) => {
  const k = kunciAlnum(nama);
  return (k && ciplAturTersimpan.preset.find((x) => kunciAlnum(x.nama) === k)) || null;
};

async function ciplAturBacaDb() {
  const { data: baris, error } = await supabaseClient.from("report_settings").select("key, value").eq("key", CIPL_ATUR_KUNCI).maybeSingle();
  if (error) throw error;
  const v = (baris && baris.value) || {};
  return {
    preset: (Array.isArray(v.preset) ? v.preset : []).map(ciplAturRapiPreset).filter((x) => x.nama),
    bawaan: String(v.bawaan || ""),
  };
}

async function ciplAturTulisDb(nilai) {
  const { error } = await supabaseClient.from("report_settings").upsert({
    key: CIPL_ATUR_KUNCI,
    value: nilai,
    updated_by: typeof authState !== "undefined" && authState && authState.user ? authState.user.id : null,
  });
  if (error) throw error;
  ciplAturTersimpan = nilai;
}

// Dibaca tiap halaman Nomor Dokumen dibuka & saat pengguna lain mengubahnya (realtime)
async function ciplAturMuat() {
  try {
    if (typeof supabaseClient !== "undefined" && supabaseClient) ciplAturTersimpan = await ciplAturBacaDb();
  } catch (e) {
    console.warn("Pengaturan cetak CIPL tidak termuat:", e);
  }
  ciplAturGambarPreset();
}

// Daftar pilihan "Pengaturan tersimpan" (bawaan bertanda ★)
function ciplAturGambarPreset() {
  const sel = document.getElementById("ciplPresetPilih");
  if (!sel) return;
  const pilih = sel.value;
  const daftar = ciplAturTersimpan.preset;
  sel.innerHTML =
    `<option value="">${escapeHtml(daftar.length ? tt("Pilih pengaturan tersimpan…", "Select a saved setting…") : tt("Belum ada pengaturan tersimpan", "No saved settings yet"))}</option>` +
    daftar
      .map((x) => {
        const bawaan = kunciAlnum(x.nama) === kunciAlnum(ciplAturTersimpan.bawaan);
        return `<option value="${escapeAttr(x.nama)}">${escapeHtml(x.nama)}${bawaan ? escapeHtml(tt(" ★ bawaan", " ★ default")) : ""}</option>`;
      })
      .join("");
  sel.value = ciplAturCariPreset(pilih) ? ciplAturCariPreset(pilih).nama : "";
  sel.disabled = !daftar.length;
  const hapus = document.getElementById("btnCiplPresetHapus");
  if (hapus) hapus.disabled = !sel.value;
}

function ciplAturTerapkanPreset(nama, opsi) {
  const x = ciplAturCariPreset(nama);
  const panel = ciplAturPanel();
  if (!x || !panel) return false;
  ciplAturTulis(panel, Object.assign({}, CIPL_ATUR_BAWAAN, x.isian));
  const sel = document.getElementById("ciplPresetPilih");
  if (sel) sel.value = x.nama;
  ciplAturGambarPreset();
  if (!(opsi && opsi.diam)) showToast(tt(`Pengaturan "${x.nama}" diterapkan.`, `Setting "${x.nama}" applied.`), "success");
  return true;
}

/* Form invoice baru (resetDocNumForm): pengaturan bertanda bawaan, bila ada. */
function ciplAturTerapkanBawaan(panel) {
  const p = panel || ciplAturPanel();
  if (!p) return;
  ciplAturOtomatis = null;
  const sel = document.getElementById("ciplPresetPilih");
  if (sel) sel.value = "";
  if (ciplAturTersimpan.bawaan && ciplAturCariPreset(ciplAturTersimpan.bawaan)) ciplAturTerapkanPreset(ciplAturTersimpan.bawaan, { diam: true });
  ciplAturSelaraskan(p);
}

/* Customer dipilih: preset bernama customer itu (selama pengaturan belum
   diubah sendiri); tanpa preset, rekening bawaan profil pelanggan
   (Kumho) mengisi Banker & Account No. yang masih kosong. */
function ciplAturUntukCustomer(panel, customer) {
  if (!panel || !ciplAturBolehGanti(panel)) return;
  if (ciplAturCariPreset(customer)) {
    ciplAturTerapkanPreset(customer);
    return;
  }
  const prof = typeof ciplProfilCocok === "function" ? ciplProfilCocok(customer) : null;
  const isi = (prof && prof.isianCipl) || null;
  const banker = ciplAturKotak(panel, "ciplBanker");
  const rek = ciplAturKotak(panel, "ciplRekening");
  if (!isi || !banker || !rek || banker.value.trim() || rek.value.trim()) return;
  ciplAturTulis(panel, Object.assign(ciplAturBaca(panel), isi));
}

function ciplAturSimpanPreset() {
  const panel = ciplAturPanel();
  if (!panel) return;
  const customer = String((ciplAturKotak(panel, "customer") || {}).value || "").trim();
  const sel = document.getElementById("ciplPresetPilih");
  const awal = (sel && sel.value) || customer;
  showPrompt({
    title: tt("Simpan Pengaturan Cetak CIPL", "Save CIPL Print Setting"),
    icon: "bi-bookmark-plus",
    desc: tt(
      "Semua pengaturan cetak di form ini disimpan untuk semua pengguna. Beri nama sesuai customer supaya terpilih sendiri saat customer itu dipilih.",
      "All print settings in this form are saved for everyone. Name it after a customer to have it chosen with that customer.",
    ),
    okText: tt("Simpan", "Save"),
    fields: [
      { key: "nama", label: tt("Nama pengaturan", "Setting name"), value: awal, placeholder: tt("Cth: KUMHO TIRE (VIETNAM) CO., LTD", "e.g. KUMHO TIRE (VIETNAM) CO., LTD") },
      {
        key: "bawaan",
        type: "checks",
        label: tt("Bawaan", "Default"),
        options: [{ value: "ya", label: tt("Jadikan bawaan untuk invoice baru", "Use as the default for new invoices") }],
        value: kunciAlnum(ciplAturTersimpan.bawaan) && kunciAlnum(ciplAturTersimpan.bawaan) === kunciAlnum(awal) ? ["ya"] : [],
      },
    ],
    onSubmit: async (v) => {
      const nama = String(v.nama || "").replace(/\s+/g, " ").trim().slice(0, 80);
      if (!nama) return tt("Nama pengaturan harus diisi.", "The setting name is required.");
      try {
        const kini = typeof supabaseClient !== "undefined" && supabaseClient ? await ciplAturBacaDb() : ciplAturTersimpan;
        const baru = { nama, isian: ciplAturBaca(panel) };
        const preset = kini.preset.filter((x) => kunciAlnum(x.nama) !== kunciAlnum(nama)).concat([baru]);
        preset.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
        const jadiBawaan = (v.bawaan || []).indexOf("ya") >= 0;
        const bawaan = jadiBawaan ? nama : kunciAlnum(kini.bawaan) === kunciAlnum(nama) ? "" : kini.bawaan;
        await ciplAturTulisDb({ preset, bawaan });
        ciplAturOtomatis = baru.isian;
        ciplAturGambarPreset();
        if (sel) sel.value = nama;
        ciplAturGambarPreset();
        showToast(tt(`Pengaturan "${nama}" tersimpan.`, `Setting "${nama}" saved.`), "success");
      } catch (e) {
        console.error(e);
        return tt(
          "Pengaturan belum tersimpan. Periksa koneksi internet, dan pastikan migration-report-settings.sql sudah dijalankan di Supabase.",
          "The setting was not saved. Check your connection, and make sure migration-report-settings.sql has been run in Supabase.",
        );
      }
      return null;
    },
  });
}

function ciplAturHapusPreset() {
  const sel = document.getElementById("ciplPresetPilih");
  const x = sel && ciplAturCariPreset(sel.value);
  if (!x) return;
  showConfirm(
    {
      teks: tt("Pengaturan ini dihapus untuk semua pengguna.", "This setting is removed for everyone."),
      rincian: [[tt("Pengaturan", "Setting"), x.nama]],
      catatan: tt("Invoice yang sudah terbit tidak berubah.", "Issued invoices do not change."),
    },
    async () => {
      try {
        const kini = await ciplAturBacaDb();
        const preset = kini.preset.filter((y) => kunciAlnum(y.nama) !== kunciAlnum(x.nama));
        const bawaan = kunciAlnum(kini.bawaan) === kunciAlnum(x.nama) ? "" : kini.bawaan;
        await ciplAturTulisDb({ preset, bawaan });
        if (sel) sel.value = "";
        ciplAturGambarPreset();
        showToast(tt(`Pengaturan "${x.nama}" dibuang.`, `Setting "${x.nama}" removed.`), "success");
      } catch (e) {
        console.error(e);
        showToast(tt("Pengaturan gagal dihapus. Periksa koneksi internet, lalu coba lagi.", "The setting could not be deleted. Check your internet connection, then try again."), "danger");
      }
    },
    { title: tt("Hapus Pengaturan?", "Remove Setting?"), confirmText: tt("Hapus Pengaturan", "Remove Setting"), icon: "bi-trash3" },
  );
}

(function pasangCiplAtur() {
  const dalam = (el) => !!(el && el.closest && el.closest('[data-docnum-panel="invoice"]'));
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el && el.id === "ciplPresetPilih") {
      if (el.value) ciplAturTerapkanPreset(el.value);
      ciplAturGambarPreset();
      return;
    }
    if (!dalam(el)) return;
    if (el.matches('[data-dn="invoiceKind"], [data-dn="ciplNamePlate2"]')) ciplAturSelaraskan(el.closest("[data-docnum-panel]"));
    if (el.matches('[data-dn="ciplStempel"], [data-dn="ciplTtdPt"]')) ciplAturStempelUi(el.closest("[data-docnum-panel]"));
    if (el.matches('[data-dn="customer"]')) ciplAturUntukCustomer(el.closest("[data-docnum-panel]"), el.value);
  });
  // Nama PT tanda tangan diketik: tanda "hanya di SI" langsung mengikuti
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (dalam(el) && el.matches('[data-dn="ciplTtdPt"]')) ciplAturStempelUi(el.closest("[data-docnum-panel]"));
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("#btnCiplPresetSimpan")) ciplAturSimpanPreset();
    else if (e.target.closest("#btnCiplPresetHapus")) ciplAturHapusPreset();
    else if (e.target.closest("#btnCiplWarnaBawaan")) {
      const el = ciplAturKotak(ciplAturPanel(), "ciplWarnaNp2");
      if (el) el.value = CIPL_ATUR_BAWAAN.ciplWarnaNp2;
    }
  });
  const pasang = () => {
    ciplAturGambarPreset();
    ciplAturSelaraskan(ciplAturPanel());
  };
  if (document.readyState !== "loading") pasang();
  else document.addEventListener("DOMContentLoaded", pasang);
})();
