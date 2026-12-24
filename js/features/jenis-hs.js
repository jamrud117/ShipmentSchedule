"use strict";
/* ------------------------------------------------------------------
   GOODS CATEGORY (Jenis Barang) OTOMATIS DARI DATABASE HS CODE
   (23 Des 2026, kolom goods_category -- migration-hs-goods-category.sql)

   Kategori tiap HS Code diatur di halaman HS Code. Barang di Daftar
   Barang mengikutinya menurut HS CODE dan NAMA BARANGNYA:
     1. baris database ber-HS sama; semuanya satu kategori -> itu;
     2. HS yang sama dipakai beberapa kategori -> yang namanya paling
        cocok dengan nama barang (cariHsMenurutNama, hscode-view.js);
     3. HS belum ada di database -> menurut namanya saja.
   Tidak pasti = tidak ditebak.

   Yang DIPILIH SENDIRI tidak pernah ditimpa (it._jenisManual). Barang
   jadwal tersimpan (_jenisManual = "simpan") hanya ikut bila HS / namanya
   diubah di form dan kategorinya masih bawaan. Penanda berawalan _ tidak
   disimpan. Berkas impor tetap tidak membawa kategori.
------------------------------------------------------------------ */
const jenisHs = (v) => {
  const j = normalisasiJenisBarang(v);
  return JENIS_OPTIONS.includes(j) ? j : "";
};

// { jenis, label } dari database, atau null
function jenisDariHs(it) {
  if (!it || typeof hsCodeRows === "undefined") return null;
  const baris = hsCodeRows.filter((r) => jenisHs(r.goods_category));
  if (!baris.length) return null;
  const angka = (v) => String(v || "").replace(/\D/g, "").slice(0, 8);
  const hs = angka(it.hsCode);
  const sama = hs.length >= 8 ? baris.filter((r) => angka(r.hs_code) === hs) : [];
  const calon = sama.length ? sama : baris;
  if (sama.length && new Set(sama.map((r) => jenisHs(r.goods_category))).size === 1) return { jenis: jenisHs(sama[0].goods_category), label: sama[0].item_name };
  const teks = [kunciNamaHs(`${it.namaBarang || ""} ${it.tipe || ""}`), kunciNamaHs(it.namaBarang)].filter(Boolean).map(lipatJamakHs);
  if (!teks.length) return null;
  const hasil = cariHsMenurutNama(
    calon.map((r) => ({ kunci: lipatJamakHs(kunciNamaHs(r.item_name)), kunciNama: "", kode: jenisHs(r.goods_category), label: r.item_name })).filter((x) => x.kunci),
    teks,
  );
  return hasil && hasil.kode ? { jenis: hasil.kode, label: hasil.label } : null;
}

const jenisMasihOtomatis = (it) => !!it._jenisOtomatis && it._jenisOtomatis.jenis === normalisasiJenisBarang(it.jenisBarang);

/* Satu barang; `diketik` = HS / namanya baru diubah pengguna. Hasil: ada
   yang berubah. */
function jenisIkutHs(it, diketik) {
  if (!it || it._jenisManual === true || (it._jenisManual && !diketik)) return false;
  const kini = normalisasiJenisBarang(it.jenisBarang);
  const auto = jenisMasihOtomatis(it);
  if (!auto && kini && kini !== normalisasiJenisBarang(newItem().jenisBarang)) return false;
  const hasil = jenisDariHs(it);
  if (!hasil) {
    // HS / nama berganti ke yang tidak dikenal: kategori otomatisnya milik barang lama
    if (!auto) return false;
    it.jenisBarang = newItem().jenisBarang;
    delete it._jenisOtomatis;
    return true;
  }
  const berubah = kini !== hasil.jenis || !auto;
  it.jenisBarang = hasil.jenis;
  it._jenisOtomatis = hasil;
  return berubah;
}

const judulJenisOtomatis = (it) =>
  jenisMasihOtomatis(it) ? tt(`Terisi otomatis dari Database HS Code: ${it._jenisOtomatis.label}`, `Filled automatically from the HS Code database: ${it._jenisOtomatis.label}`) : "";

function tandaiJenisOtomatis(tr, it) {
  const sel = tr && tr.querySelector('[data-f="jenisBarang"]');
  if (!sel) return;
  sel.value = normalisasiJenisBarang(it.jenisBarang);
  sel.classList.toggle("hs-otomatis", jenisMasihOtomatis(it));
  sel.title = judulJenisOtomatis(it);
}

const JENIS_HS_JEDA = 350; // sesudah HS Code otomatis (hscode-lookup.js, 250 ms)
let timerJenisHs = null;
const jenisHsTertunda = new Set();
function jalankanJenisHs() {
  const barang = [...jenisHsTertunda];
  jenisHsTertunda.clear();
  barang.forEach((it) => {
    const idx = draftItems.indexOf(it);
    if (idx < 0 || !jenisIkutHs(it, true)) return;
    tandaiJenisOtomatis($(`#itemTableBody tr[data-idx="${idx}"]:not(.item-fac-row)`), it);
  });
}
function jadwalkanJenisHs(it) {
  if (!it) return;
  jenisHsTertunda.add(it);
  clearTimeout(timerJenisHs);
  timerJenisHs = setTimeout(async () => {
    if (typeof hsCodeRows !== "undefined" && !hsCodeRows.length) await hsCodeSiap();
    jalankanJenisHs();
  }, JENIS_HS_JEDA);
}

(function pasangJenisHs() {
  const badan = $("#itemTableBody");
  if (!badan) return;
  const barangDari = (e) => {
    const tr = e.target.closest("tr[data-idx]");
    return tr && draftItems[Number(tr.dataset.idx)];
  };
  badan.addEventListener("input", (e) => {
    if (["hsCode", "namaBarang", "tipe"].includes(e.target.dataset.f)) jadwalkanJenisHs(barangDari(e));
  });
  badan.addEventListener("change", (e) => {
    if (e.target.dataset.f !== "jenisBarang") return;
    const it = barangDari(e);
    if (!it) return;
    it._jenisManual = true;
    delete it._jenisOtomatis;
    e.target.classList.remove("hs-otomatis");
    e.target.title = "";
  });
})();
