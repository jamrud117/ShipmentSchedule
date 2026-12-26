"use strict";

/* ==================================================================
   JENIS PENJUALAN DI FORM JADWAL EXPORT: EXPORT | LOCAL SALE

   Ditanyakan saat jadwal dibuat (tambahJadwalBaru, form-router.js) dan
   bisa diganti di isian Jenis Penjualan (#fJenisJual). Tersimpan di Data
   PIB/PEB (jenisJual, core/data-pabean.js); jadwal lama = Export.

   Form Local Sale hanya memuat yang dipakai penjualan dalam negeri:
     - isian khusus export ([data-khusus-ekspor]: No. Aju, B/L-AWB, PEB,
       kapal, kontainer, ...) dan tab Kepabeanan & Data PEB disembunyikan.
       Isian yang MASIH BERISI (jadwal Export yang diganti jadi Local Sale)
       tetap tampil supaya bisa dibaca & dikosongkan; ="selalu" untuk yang
       tidak pernah kosong (moda, tipe rute) & tombol;
     - Mata Uang harga barang (bawaan IDR; Export selalu USD);
     - Incoterm pindah ke kartu Transportasi (elemen yang sama).
   Bawaan jadwal Local Sale baru: asal Cirebon, Incoterm DAP, pembeli
   Indonesia, ETA = hari yang sama dengan ETD (prediction-eta.js).
================================================================== */

const LOKAL_ASAL = "CIREBON"; // nama kota, bukan kode pelabuhan: diangkut lewat darat
const LOKAL_INCOTERM = "DAP";

function formLokal() {
  return activeMode === "export" && $("#fJenisJual").value === JUAL_LOKAL;
}
// Mata uang harga barang di form ini
function mataForm() {
  return formLokal() ? $("#fMataJual").value || LOKAL_VALUTA : "USD";
}
// "Harga/Unit (USD)" -> "Harga/Unit (IDR)" menurut mata uang form
function judulHargaBarang(kunci) {
  return t(kunci).replace("USD", mataForm());
}

/* Isian form dari jadwal yang dibuka; jadwal baru: `lokal` = pilihan di
   kotak Tambah Jadwal. Dipanggil renderFormPage sesudah isian lain. */
function isiJenisJualForm(s, lokal) {
  const lokalKini = s ? jadwalLokal(s) : !!lokal && activeMode === "export";
  $("#fJenisJual").value = lokalKini ? JUAL_LOKAL : "EXPORT";
  pilihMataJual(s && lokalKini ? mataJadwal(s) : LOKAL_VALUTA);
  if (!lokalKini) return;
  draftDataPabean.jenisJual = JUAL_LOKAL;
  if (!s) isiBawaanLokal();
}
function pilihMataJual(mata) {
  const sel = $("#fMataJual");
  if (![...sel.options].some((o) => o.value === mata)) sel.add(new Option(mata, mata));
  sel.value = mata;
}

// Asal & Incoterm bawaan Local Sale; yang sudah diisi sendiri tidak ditimpa
function isiBawaanLokal() {
  if (!$("#fOrigin").value.trim()) $("#fOrigin").value = LOKAL_ASAL;
  if ($("#fIncoterm").value === "FOB") $("#fIncoterm").value = LOKAL_INCOTERM;
}
function lepasBawaanLokal() {
  if ($("#fOrigin").value.trim() === LOKAL_ASAL) $("#fOrigin").value = "";
  if ($("#fIncoterm").value === LOKAL_INCOTERM) $("#fIncoterm").value = "FOB";
}

const isianEksporBerisi = (el) => [...el.querySelectorAll("input, select")].some((x) => x.value.trim());

// Bentuk form menurut jenis penjualannya (juga sesudah ganti bahasa, terapkanLabelForm)
function terapkanJenisJualForm() {
  const ekspor = activeMode === "export";
  const lokal = formLokal();
  $("#viewForm").classList.toggle("is-lokal", lokal);
  $("#fJenisJualWrap").classList.toggle("d-none", !ekspor);
  $("#fMataJualWrap").classList.toggle("d-none", !lokal);
  $("#fPartyKolom").className = ekspor ? "s4" : "s6"; // Local Sale selebar s6 di layar lebar (form.css)
  $$("#viewForm [data-khusus-ekspor]").forEach((el) => {
    el.classList.toggle("jual-sembunyi", lokal && (el.dataset.khususEkspor === "selalu" || !isianEksporBerisi(el)));
  });
  ["pabean", "dpb"].forEach((tab) => $(`#detailTabs [data-tab="${tab}"]`).closest("li").classList.toggle("d-none", lokal));

  // Satu elemen Incoterm: di tab Kepabeanan (Export), di kartu Transportasi (Local Sale)
  const incoterm = $("#fIncotermKolom");
  const kartu = $("#fForwarderWrap");
  if (lokal && incoterm.parentElement !== kartu.parentElement) kartu.before(incoterm);
  else if (!lokal && incoterm.parentElement === kartu.parentElement) $('.tab-pane[data-tabpane="pabean"] .fgrid').prepend(incoterm);

  if (lokal) $("#lblParty").textContent = tt("Nama Customer", "Customer Name");
  $$("#viewForm [data-harga-mata]").forEach((el) => (el.textContent = judulHargaBarang(el.dataset.hargaMata)));
  applyTransportLabels();
  tulisJudulForm();
  syncFormStep();
}

/* Jenis penjualan atau mata uangnya diganti di form yang sudah terisi:
   bawaan jenis lamanya yang belum diubah ikut berganti. */
function gantiJenisJualForm() {
  if (formLokal()) {
    draftDataPabean.jenisJual = JUAL_LOKAL;
    isiBawaanLokal();
  } else {
    delete draftDataPabean.jenisJual;
    lepasBawaanLokal();
  }
  segarkanBawaanDataPabean(false);
  if (formLokal()) pilihMataJual(draftDataPabean.valuta || LOKAL_VALUTA);
  terapkanJenisJualForm();
  isiPihakForm();
  renderItemTable();
  if (typeof hitungUlangEtaForm === "function") hitungUlangEtaForm();
}
$("#fJenisJual").addEventListener("change", gantiJenisJualForm);
$("#fMataJual").addEventListener("change", (e) => {
  draftDataPabean.valuta = e.target.value;
  terapkanJenisJualForm();
  renderItemTable();
});
