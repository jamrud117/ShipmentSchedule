/* ==================================================================
   PEKERJA PEMBACA LAPORAN BERAT (Web Worker -- BUKAN <script> halaman)

   Dibuat oleh js/features/laporan-berat-review.js. Mencari form di
   halaman, memotong kotaknya & membaca tulisan tangannya memakan 1-2
   detik per halaman -- di utas sendiri supaya laporan pertama sudah bisa
   direview selagi sisanya dibaca. Fungsinya persis berkas yang sama yang
   dipakai utas halaman bila Web Worker tidak tersedia.

   Pesan masuk: { id, abu (ArrayBuffer), w, h, box: [{ pattern, size,
   mold }] }; keluar: { id, hasil } (lbLaporan) atau { id, galat }.
================================================================== */
self.importScripts("laporan-berat.js", "tulis-tangan.js", "tulis-tangan-bobot.js");

let model = null;
self.onmessage = (e) => {
  const { id, abu, w, h, box } = e.data || {};
  try {
    model = model || TT_BOBOT.map(ttBukaModel);
    const hasil = lbLaporan(new Uint8Array(abu), w, h, box, model);
    self.postMessage({ id, hasil }, hasil ? [hasil.lurus.buffer] : []);
  } catch (err) {
    self.postMessage({ id, galat: String((err && err.message) || err) });
  }
};
