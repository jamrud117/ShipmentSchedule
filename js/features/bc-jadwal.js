"use strict";

/* ==================================================================
   DOKUMEN PABEAN DI FORM JADWAL (Kawasan Berikat)

   Aturannya di core/kawasan-berikat.js (bcJadwal): Import memakai PIB
   atau BC 2.3, Local Sale BC 4.0 milik customer atau BC 2.7 / 2.5 / 4.1
   milik sendiri. Di form pilihannya (#fJenisBc) terisi sendiri dan baru
   tampil begitu perusahaannya Kawasan Berikat -- selama belum, form
   jadwal tidak berubah sama sekali. Yang dipilih tangan tersimpan di Data
   Pabean (jenisBc); memilih yang memang bawaannya = kembali otomatis.
================================================================== */

// Jadwal yang sedang diisi, sebatas yang menentukan dokumennya
function jadwalBcForm() {
  const id = $("#fId").value;
  const tersimpan = id ? currentList().find((x) => x.id === id) : null;
  return {
    mode: activeMode, dataPabean: draftDataPabean, docProgress: tersimpan ? tersimpan.docProgress : {},
    noAju: $("#fNoAju").value, docDate: $("#fDocDate").value,
    eta: $("#fEta").value, etaUpdate: $("#fEtaUpdate").value, etd: $("#fEtd").value, etdUpdate: $("#fEtdUpdate").value,
  };
}
const bcForm = () => bcJadwal(jadwalBcForm());

// "Data PIB" | "Data BC 2.3" | "Data PEB": nama tab ke-4 & judulnya
const namaDataPabean = () => tt(`Data ${namaBc(bcForm())}`, `${namaBc(bcForm())} Data`);

/* Pilihan, nama tab, contoh isian, dan kalimat pungutannya disamakan dengan
   dokumen yang berlaku. Dipanggil terapkanJenisJualForm (form dibuka, ganti
   jenis penjualan / bahasa), recalcCustoms, dan begitu tanggal atau nomor
   ajunya diubah. */
function segarkanBcForm() {
  const pilih = $("#fJenisBc");
  const kode = bcForm();
  const buku = formLokal() ? "lokal" : activeMode;
  const tampil = BC_BUKU[buku].length > 1 && (kbSetelan.aktif || !!draftDataPabean.jenisBc);
  const opsi = BC_BUKU[buku].map((k) => `<option value="${k}">${escapeHtml(namaBc(k))}</option>`).join("");
  if (pilih.innerHTML !== opsi) pilih.innerHTML = opsi;
  pilih.value = kode;
  pilih.title = ketBc(kode);
  $("#fJenisBcWrap").classList.toggle("d-none", !tampil);
  /* Sebaris dengan No. Aju: Import -- kolom nama menyempit; Local Sale --
     kolom No. Aju-nya yang berbagi setengah baris */
  if (activeMode === "import") $("#fPartyKolom").className = tampil ? "s4" : "s6";
  $("#fNoAjuKolom").className = formLokal() && !tampil ? "s6" : "s4";

  $("#tabDataPabeanLabel").textContent = namaDataPabean();
  $("#dpbJudul").textContent = namaDataPabean();
  if (formLokal()) {
    $("#fDocNo").placeholder = tt(`Nomor SPPB ${namaBc(kode)}`, `${namaBc(kode)} SPPB number`);
    $("#fNoAju").placeholder = tt(`Nomor aju ${namaBc(kode)}`, `${namaBc(kode)} AJU number`);
  }
  const ket = $("#bcPungutanKet");
  ket.hidden = kode !== "23";
  if (kode !== "23") return;
  const tabel = hitungPungutanFasilitas(dasarPungutanForm()).tabel;
  const jumlah = (kunci) => fmtRp(kunci.reduce((n, j) => n + tabel[j][PUNGUTAN_KOLOM_KB[j]], 0));
  ket.textContent = tt(
    `BC 2.3: Bea Masuk ${jumlah(["BM"])} ditangguhkan, PPN dan PPh ${jumlah(["PPN", "PPh"])} tidak dipungut.`,
    `BC 2.3: import duty ${jumlah(["BM"])} deferred, PPN and PPh ${jumlah(["PPN", "PPh"])} not collected.`,
  );
}

$("#fJenisBc").addEventListener("change", (e) => {
  const pilihan = e.target.value;
  delete draftDataPabean.jenisBc;
  if (bcForm() !== pilihan) draftDataPabean.jenisBc = pilihan;
  recalcCustoms(); // pungutannya ikut dokumennya, lalu segarkanBcForm
});
// Nomor aju & tanggal ikut menentukan dokumennya
["#fNoAju", "#fDocDate", "#fEta", "#fEtaUpdate", "#fEtd", "#fEtdUpdate"].forEach((sel) =>
  $(sel).addEventListener("change", () => {
    if (kbSetelan.aktif) recalcCustoms();
  }));
// Saklarnya dinyalakan / dimatikan selagi formnya terbuka
kbSaatBerubah(() => {
  if (document.documentElement.dataset.halaman === "form") recalcCustoms();
});
