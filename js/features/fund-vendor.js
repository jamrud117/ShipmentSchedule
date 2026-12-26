"use strict";

/* ------------------------------------------------------------------
   DIBAYARKAN KEPADA (Paid To) -- PILIHAN VENDOR

   Dulu kotak ketik bebas, sehingga "PT DSV", "DSV" dan "DSV SOLUTIONS"
   tercatat sebagai tiga vendor di Ringkasan per Vendor, Laporan Biaya,
   dan pencocokan tagihan. Sekarang dropdown. Pilihannya gabungan:

     - daftar vendor tersimpan (tabel report_settings, sama untuk semua
       pengguna -- sama seperti Aturan Doc No di fund-docno.js), dan
     - nama yang sudah pernah dipakai di pengajuan sebelumnya,

   tanpa kembar (dibandingkan tanpa beda huruf besar/kecil & tanda baca),
   urut abjad. Vendor baru lewat pilihan paling bawah "+ Tambah vendor
   baru…": namanya langsung terpilih dan tersimpan ke daftar.

   Nilai yang datang dari luar daftar -- invoice PDF yang dibaca,
   pengajuan lama yang dibuka -- ikut ditambahkan sebagai pilihan, jadi
   tidak pernah diam-diam hilang dari kotaknya.
------------------------------------------------------------------ */
const FUND_VENDOR_KUNCI = "fund-vendor";
const FUND_VENDOR_BARU = "__vendor-baru__";
const FUND_VENDOR_MAKS_HURUF = 80;
// Selalu ada: penerima setoran Billing (diisikan otomatis, lihat syncDocNumConditional)
const FUND_VENDOR_BAWAAN = ["KAS NEGARA"];

let fundVendorTersimpan = [];
let fundVendorRiwayat = [];

// Perilaku dropdown-nya bersama dropdown Customer invoice: js/ui/pilihan-tambah.js
const fundVendorRapikan = pilihanRapikan;
const fundVendorKunci = pilihanKunci;

function fundVendorDaftar() {
  return pilihanSatukan(FUND_VENDOR_BAWAAN, fundVendorTersimpan, fundVendorRiwayat).filter((n) => n !== FUND_VENDOR_BARU);
}

function fundVendorKotak() {
  const panel = typeof docNumPanelEl === "function" ? docNumPanelEl("fund") : null;
  return panel ? panel.querySelector('[data-dn="payee"]') : null;
}

/* Tidak ada pilihan bertanda `selected` di HTML-nya, jadi mengosongkan
   form (resetDocNumForm) kembali ke "Pilih vendor…". */
function fundVendorGambar(el) {
  pilihanGambar(el || fundVendorKotak(), fundVendorDaftar(), {
    kosong: tt("Pilih vendor…", "Select a vendor…"),
    tambah: tt("+ Tambah vendor baru…", "+ Add a new vendor…"),
    sentinel: FUND_VENDOR_BARU,
  });
}

/* Vendor yang sama dengan tulisan lain ("pt. dsv" vs "PT DSV") memakai
   nama yang sudah ada. */
function fundVendorPastikan(nama, el) {
  return pilihanPastikan(el || fundVendorKotak(), nama);
}
function fundVendorPilih(el, nama) {
  pilihanPilih(el, nama);
}

async function fundVendorBaca() {
  const { vendor } = (await setelanBaca(FUND_VENDOR_KUNCI)) || {};
  return Array.isArray(vendor) ? vendor : [];
}
/* Dimuat tiap halaman Nomor Dokumen dibuka (bersama Aturan Doc No).
   Gagal -> pilihan yang ada tetap dipakai; isiannya tetap bisa diisi. */
async function fundVendorMuat() {
  const [tersimpan, dana] = await Promise.allSettled([fundVendorBaca(), bkAmbilDana()]);
  if (tersimpan.status === "fulfilled") fundVendorTersimpan = tersimpan.value;
  else console.warn("Daftar vendor tidak termuat:", tersimpan.reason);
  if (dana.status === "fulfilled") {
    const isi = dana.value.map((r) => r.payload || {});
    // Tipe mobil Trucking yang pernah dipakai ikut jadi pilihan (fund-lines.js)
    isi.forEach((p) => (p.lines || []).forEach((l) => l && l.mobil && fundMobilCatat(l.mobil)));
    fundVendorRiwayat = isi.map((p) => p.payee || "");
  }
  fundVendorGambar();
}

/* Vendor baru ke daftar tersimpan. Dibaca ulang lebih dulu lalu
   digabung, supaya vendor yang baru ditambahkan pengguna lain tidak
   tertimpa. Gagal (migrasi belum dijalankan, bukan EXIM) -> vendornya
   tetap terpilih untuk pengajuan ini, hanya belum masuk daftar. */
async function fundVendorSimpan(nama) {
  let galat = null;
  try {
    const lama = await fundVendorBaca();
    const daftar = lama.some((v) => fundVendorKunci(v) === fundVendorKunci(nama)) ? lama : lama.concat([nama]);
    await setelanSimpan(FUND_VENDOR_KUNCI, { vendor: daftar });
    fundVendorTersimpan = daftar;
  } catch (e) {
    galat = e;
  }
  if (galat) {
    console.error(galat);
    showToast(
      tt(
        `${nama} dipakai untuk pengajuan ini, tetapi belum masuk daftar vendor. Periksa koneksi, lalu coba lagi.`,
        `${nama} is used for this request, but was not added to the vendor list. Check your connection, then try again.`,
      ),
      "warning",
    );
    return false;
  }
  showToast(tt(`${nama} ditambahkan ke daftar vendor.`, `${nama} added to the vendor list.`), "dark");
  return true;
}

function fundVendorTambah(el) {
  showPrompt({
    title: tt("Tambah vendor baru", "Add a new vendor"),
    icon: "bi-building-add",
    okText: tt("Tambah", "Add"),
    fields: [
      {
        key: "nama",
        label: tt("Nama vendor", "Vendor name"),
        placeholder: tt("mis. PT DSV SOLUTIONS INDONESIA", "e.g. PT DSV SOLUTIONS INDONESIA"),
      },
    ],
    onSubmit: (v) => {
      const nama = fundVendorRapikan(v.nama);
      if (!nama) return tt("Nama vendor harus diisi.", "The vendor name is required.");
      if (nama.length > FUND_VENDOR_MAKS_HURUF)
        return tt(`Nama vendor paling panjang ${FUND_VENDOR_MAKS_HURUF} huruf.`, `The vendor name can have at most ${FUND_VENDOR_MAKS_HURUF} characters.`);
      const sudah = [...el.options].find((o) => o.value && !o.hasAttribute("data-pilihan-tambah") && fundVendorKunci(o.value) === fundVendorKunci(nama));
      fundVendorPilih(el, nama);
      if (sudah) showToast(tt(`${sudah.value} sudah ada di daftar, jadi langsung dipilih.`, `${sudah.value} is already on the list, so it was selected.`), "info");
      else fundVendorSimpan(nama);
      return true;
    },
  });
}

// "+ Tambah vendor baru…" membuka isian nama vendor
pilihanPasangTambah('[data-docnum-panel="fund"] [data-dn="payee"]', FUND_VENDOR_BARU, fundVendorTambah);

fundVendorGambar();
