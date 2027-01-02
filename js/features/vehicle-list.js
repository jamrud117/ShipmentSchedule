"use strict";

/* ------------------------------------------------------------------
   DAFTAR NOMOR MOBIL PADA PENGAJUAN DELIVERY ORDER

   Satu kiriman export kerap diangkut lebih dari satu mobil, dan surat
   jalannya harus menyebut semuanya (kolom Nopol).

   Pola yang sama dengan nomor PO (po-list.js): kotak PERTAMA tetap
   memakai data-dn="vehicle" -- jalur penyimpanan yang sudah ada.
   Mobil kedua dan seterusnya dikumpulkan terpisah sebagai
   `vehicleExtra`, sehingga pengajuan lama yang menyimpan satu nomor
   tetap terbaca apa adanya tanpa migrasi data.

   Tiap mobil membawa SOPIRNYA (kotak kedua di barisnya, lihat
   kendaraanSopirTambahan di bawah) dan, begitu ada dua mobil, nomor
   barang yang dibawanya (kotak ketiga, do-muatan.js).

   Enter TIDAK diambil alih (wadahnya tidak ber-data-enter-sendiri):
   kiriman dengan satu mobil -- yang paling sering -- tetap berpindah ke
   isian berikutnya seperti sebelum ada tombol ini. Mobil tambahan
   ditambah lewat tombol "+ Nomor Mobil".

   Penyatuan & penyaringan daftarnya (kosong dibuang, nomor kembar
   dicetak sekali) ada di sjDaftarKendaraan() -- surat-jalan-print.js --
   supaya form, cetakan, dan detail memakai satu aturan yang sama.
------------------------------------------------------------------ */

function kendaraanKotakTambahan() {
  return [...document.querySelectorAll("#vehicleList [data-veh-extra]")];
}

/* SOPIR TIAP MOBIL. Dua mobil = dua sopir: tiap baris = [nomor mobil]
   [nama sopir]. Sopirlah yang MENERIMA barang dari PPIC, jadi namanya
   tercetak di "Diterima oleh" surat jalan ("Dikirim oleh" = PPIC, di
   bagian tanda tangan). Sopir mobil pertama = data-dn="receivedBy" (kunci
   lama, pengajuan lama tetap terbaca); sopir mobil berikutnya dikumpulkan
   sejajar sebagai `driverExtra`. Surat jalannya dicetak SATU PER SOPIR
   (cetakSuratJalan, surat-jalan-print.js). */
function kendaraanSopirTambahan() {
  return [...document.querySelectorAll("#vehicleList [data-veh-sopir]")];
}

/* Nama yang dibacakan tiap kotak ("Nomor mobil ke-2", "Sopir mobil ke-2"),
   contoh isinya -- ikut bahasa (setLang) -- & penanda .ada-extra (kotak
   Barang & lajur tombol hapus di semua baris). */
function kendaraanRapikan() {
  const wadah = document.querySelector(".dn-kendaraan");
  const semua = [...document.querySelectorAll("#vehicleList .veh-baris")];
  if (wadah) wadah.classList.toggle("ada-extra", semua.length > 1);
  semua.forEach((baris, i) => {
    const ke = i + 1;
    const tulis = (sel, nama, contoh) => {
      const kotak = baris.querySelector(sel);
      if (!kotak) return;
      kotak.setAttribute("aria-label", nama);
      kotak.placeholder = contoh;
    };
    tulis("[data-veh-extra]", tt(`Nomor mobil ke-${ke}`, `Vehicle ${ke} number`), t("ph.nomor.polisi"));
    tulis("[data-veh-sopir]", tt(`Sopir mobil ke-${ke}`, `Vehicle ${ke} driver`), tt("Nama sopir", "Driver name"));
    tulis("[data-veh-muat]", tt(`Nomor barang di mobil ke-${ke}`, `Item numbers on vehicle ${ke}`), tt("mis. 1-6", "e.g. 1-6"));
    baris.querySelector(".veh-muat > span").textContent = tt("Barang", "Items");
  });
  muatSegarkan();
}

function kendaraanTambahKotak(nilai, sopir) {
  const box = document.getElementById("vehicleList");
  if (!box) return null;
  const el = document.createElement("div");
  el.className = "veh-baris veh-baris-extra";
  el.innerHTML = `
    <input type="text" class="form-control" data-veh-extra
           autocomplete="off"
           value="${escapeAttr(nilai || "")}">
    <input type="text" class="form-control" data-veh-sopir
           autocomplete="off" list="dnTtdList"
           value="${escapeAttr(sopir || "")}">
    <label class="veh-muat">
      <span></span>
      <input type="text" class="form-control" data-veh-muat data-sendiri autocomplete="off" spellcheck="false">
    </label>
    <button type="button" class="rm-row" data-veh-del
            title="${escapeAttr(t("f.hapus.baris"))}" aria-label="${escapeAttr(t("f.hapus.baris"))}">
      <i class="bi bi-x-lg" aria-hidden="true"></i>
    </button>`;
  box.appendChild(el);
  kendaraanRapikan();
  return el.querySelector("input");
}

/* Mengisi ulang baris tambahan dari data tersimpan (atau mengosongkannya
   dengan daftar kosong). Baris pertama ber-data-dn biasa (vehicle &
   receivedBy); kotak Barang-nya ikut di sini: `muat` = vehicleItems,
   mulai mobil pertama (tanpa `muat` = form baru, muatSetel). */
function setKendaraanExtra(daftar, sopir, muat) {
  const box = document.getElementById("vehicleList");
  if (!box) return;
  box.querySelectorAll(".veh-baris-extra").forEach((baris) => baris.remove());
  (daftar || []).forEach((v, i) => kendaraanTambahKotak(v, (sopir || [])[i]));
  muatSetel(muat);
  kendaraanRapikan();
}

/* Isi baris-baris mobil untuk draf form (dnFotoDraf) & mengembalikannya.
   Kotak pertama & sopirnya ber-data-dn: difoto bersama isian lain. */
const kendaraanFoto = () => ({
  nopol: kendaraanKotakTambahan().map((el) => el.value),
  sopir: kendaraanSopirTambahan().map((el) => el.value),
  muat: muatFoto(),
});
function kendaraanPulihkan(foto) {
  setKendaraanExtra(foto.nopol, foto.sopir);
  muatPulihkan(foto.muat);
}

const btnVehicleAddEl = document.getElementById("btnVehicleAdd");
if (btnVehicleAddEl) {
  btnVehicleAddEl.addEventListener("click", () => {
    muatIsiSendiri = true;
    const kotak = kendaraanTambahKotak("");
    if (kotak) kotak.focus();
  });
}

const vehicleListEl = document.getElementById("vehicleList");
if (vehicleListEl) {
  vehicleListEl.addEventListener("click", (e) => {
    const del = e.target.closest("[data-veh-del]");
    if (!del) return;
    const baris = del.closest(".veh-baris-extra");
    if (baris) baris.remove();
    kendaraanRapikan();
  });
}
