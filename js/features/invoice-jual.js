"use strict";

/* ==================================================================
   INVOICE EXPORT & LOCAL SALE: PENGAJUAN TERPISAH

   Dua tab di kepala form Permintaan Nomor Invoice. Tiap tab satu pengajuan
   dengan drafnya sendiri (invBukaJual); pilihannya tersimpan di payload
   (data-dn="jenisJual": "Export" | "Lokal"). Yang berbeda:
     - format nomor & nomor urutnya (DOCNUM_SUBTYPES.invoice, docnum-view.js);
     - jadwal yang ditawarkan di kotak Jadwal Ditautkan: jadwal Export
       saja, atau jadwal Local Sale saja (DN_PEMILIH_JADWAL);
     - isian khusus export (SI, B/L, Ocean Freight) disembunyikan
       (data-dn-when, docnum-view.js) dan Shipping Instruction tidak
       dicetak (ciplAtur, cipl-atur.js);
     - bawaannya: IDR & muat di Cirebon, bukan USD & Jakarta (INV_JUAL);
     - sebutannya di form, Detail & cetakan (INV_SEBUTAN_LOKAL);
     - tab riwayatnya (dnTabInvoice, docnum-view.js).
================================================================== */
const INV_JUAL = {
  Export: { currency: "USD", portLoading: "JAKARTA, INDONESIA", negara: "" },
  Lokal: { currency: "IDR", portLoading: "CIREBON, INDONESIA", negara: "ID" },
};
const INV_SEBUTAN_LOKAL = { portLoading: "Place of Loading", carrier: "Vehicle No.", sailingDate: "Delivery Date" };

/* Invoice ini Local Sale? Invoice sebelum Jenis Penjualan ada: yang bermata
   uang IDR -- ekspor selalu ditagih dalam valuta asing. */
function invoiceLokal(p) {
  const x = p || {};
  return x.jenisJual ? x.jenisJual === "Lokal" : x.currency === "IDR";
}
const invJualForm = (panel) => (invNilai(invEl(panel || invPanel(), "jenisJual")) === "Lokal" ? "Lokal" : "Export");
// Kota dalam negeri di CIPL: "TANGERANG" -> "TANGERANG, INDONESIA"
function invKotaLokal(raw) {
  const kota = portKotaNegara(raw);
  return kota && !kota.includes(",") ? `${kota.toUpperCase()}, INDONESIA` : kota;
}

/* Bawaan menurut jenisnya. Isian yang masih bawaan jenis satunya, kosong,
   atau masih isian mesin diganti; yang diubah sendiri dibiarkan. */
function invBawaanJual(panel) {
  const jenis = invJualForm(panel);
  const lain = INV_JUAL[jenis === "Lokal" ? "Export" : "Lokal"];
  const terapkan = (k, nilai, bawaanLain) => {
    const el = invEl(panel, k);
    const v = invNilai(el);
    if (el && (!v || v === bawaanLain || v === invOtomatis(k))) el.value = nilai;
  };
  ["currency", "portLoading"].forEach((k) => terapkan(k, INV_JUAL[jenis][k], lain[k]));
  ["pembeliNegara", "penerimaNegara"].forEach((k) => {
    const el = invEl(panel, k);
    if (el && invNilai(el) === lain.negara) invIsiOtomatis(el, INV_JUAL[jenis].negara);
  });
}

/* TAB PENGAJUAN. Isian tab yang ditinggalkan disimpan, dan kembali utuh saat
   tabnya dibuka lagi -- tidak pernah terbawa ke pengajuan satunya. */
const invDraf = {}; // { Export | Lokal: foto isian (dnFotoDraf) }
function invBukaJual(jenis) {
  const panel = invPanel();
  const isian = invEl(panel, "jenisJual");
  if (isian.value === jenis) return false;
  invDraf[isian.value] = dnFotoDraf(panel, "invoice");
  const draf = invDraf[jenis];
  delete invDraf[jenis];
  isian.value = jenis;
  dnIsianOtomatis = {};
  if (draf) dnPulihkanDraf(panel, "invoice", draf);
  else resetDocNumForm("invoice", { keepIdentity: true });
  return true;
}

/* Jenis Penjualan nomor yang sudah terbit dibetulkan (pop-up Ubah Isian).
   Jadwal tertaut dari jenis lainnya dilepas, dan isian yang masih persis
   isian dari jadwal itu dikosongkan -- customer, pihak & nilainya milik
   penjualan yang lain. */
const INV_DARI_JADWAL = ["customer", "amount", "finalDestination", "carrier", "sailingDate", "termsDelivery"];
function invGantiJual(panel, jenis) {
  invEl(panel, "jenisJual").value = jenis;
  dnLepasJadwalLain("#dnInvoiceShipmentPick", INV_DARI_JADWAL.concat(INV_KUNCI_PIHAK));
  invBawaanJual(panel);
  invPihakSegarkan();
  syncDocNumConditional(panel);
}

// Dipanggil syncDocNumConditional: tab, sebutan & petunjuk isian menurut jenisnya
function invSelaraskanJual(panel) {
  const jenis = invJualForm(panel);
  const lokal = jenis === "Lokal";
  panel.classList.toggle("is-lokal", lokal);
  panel.querySelectorAll("[data-inv-jual]").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.invJual === jenis);
    tab.setAttribute("aria-pressed", String(tab.dataset.invJual === jenis));
  });
  const carrier = invEl(panel, "carrier");
  if (carrier) carrier.placeholder = lokal ? tt("Mis. B 1234 XYZ", "e.g. B 1234 XYZ") : t("ph.nama.kapal.atau.nomor.penerbangan");
  invSegarkanTanda(panel);
}

document.addEventListener("click", (e) => {
  const tab = e.target.closest && e.target.closest("[data-inv-jual]");
  if (!tab) return;
  const jenis = tab.dataset.invJual;
  if (dnUbahSesi) {
    if (jenis !== invJualForm()) invGantiJual(invPanel(), jenis);
    return; // riwayat di belakang pop-up tetap
  }
  if (!invBukaJual(jenis)) return;
  // Nomor yang baru terbit & pesannya milik pengajuan satunya
  $("#docNumResult").classList.add("d-none");
  dnTulisHint("");
  docNumHistorySub = null; // riwayat mengikuti form
  docNumPage = 1;
  refreshDocNumPreview("invoice");
  renderDocNumHistory();
});
