"use strict";

/* ==================================================================
   ZIP TANPA KOMPRESI (metode STORE, nama berkas UTF-8)

   Satu pembuat ZIP untuk .docx surat bea cukai & .zip banyak surat
   (wordZip, surat-bc-word.js) dan cadangan lampiran (clZipTulis,
   cadangan-lampiran.js) -- tanpa pustaka tambahan. Isinya sudah
   terkompresi (PDF, gambar) atau kecil (XML surat), jadi tidak
   dikompresi lagi. Bukan ZIP64: di bawah 4 GB & 65.535 berkas.
================================================================== */

let ZIP_CRC = null; // tabel CRC-32, dibuat pada pemakaian pertama
function zipCrc32(bytes) {
  if (!ZIP_CRC) {
    ZIP_CRC = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      ZIP_CRC[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = ZIP_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/* UTF-8 dari teks: TextEncoder; cadangan tulisan tangan untuk lingkungan
   yang tidak menyediakannya (jsdom uji, peramban sangat lama). */
function zipUtf8(teks) {
  if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(teks);
  const out = [];
  for (const ch of String(teks)) {
    const c = ch.codePointAt(0);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}

// Waktu DOS (format ZIP), waktu setempat; tanggal tidak sah -> sekarang
function zipWaktuDos(kapan) {
  const x = kapan instanceof Date && !isNaN(kapan) ? kapan : new Date();
  return {
    waktu: (x.getHours() << 11) | (x.getMinutes() << 5) | Math.floor(x.getSeconds() / 2),
    tanggal: (Math.max(0, x.getFullYear() - 1980) << 9) | ((x.getMonth() + 1) << 5) | x.getDate(),
  };
}

/* entri: [{ nama, isi: Uint8Array | teks }] -> potongan Uint8Array berurutan.
   Tidak digabung di sini: cadangan lampiran bisa ratusan MB dan langsung
   menjadi Blob, tanpa salinan kedua di memori. */
function zipPotongan(entri, kapan) {
  const { waktu, tanggal } = zipWaktuDos(kapan);
  const bagian = [];
  const pusat = [];
  let letak = 0;
  entri.forEach((e) => {
    const nama = zipUtf8(e.nama);
    const isi = typeof e.isi === "string" ? zipUtf8(e.isi) : e.isi;
    const crc = zipCrc32(isi);
    const lokal = new DataView(new ArrayBuffer(30));
    lokal.setUint32(0, 0x04034b50, true);
    lokal.setUint16(4, 20, true);
    lokal.setUint16(6, 0x0800, true); // nama UTF-8
    lokal.setUint16(8, 0, true); // STORE
    lokal.setUint16(10, waktu, true);
    lokal.setUint16(12, tanggal, true);
    lokal.setUint32(14, crc, true);
    lokal.setUint32(18, isi.length, true);
    lokal.setUint32(22, isi.length, true);
    lokal.setUint16(26, nama.length, true);
    bagian.push(new Uint8Array(lokal.buffer), nama, isi);
    const p = new DataView(new ArrayBuffer(46));
    p.setUint32(0, 0x02014b50, true);
    p.setUint16(4, 20, true);
    p.setUint16(6, 20, true);
    p.setUint16(8, 0x0800, true);
    p.setUint16(12, waktu, true);
    p.setUint16(14, tanggal, true);
    p.setUint32(16, crc, true);
    p.setUint32(20, isi.length, true);
    p.setUint32(24, isi.length, true);
    p.setUint16(28, nama.length, true);
    p.setUint32(42, letak, true);
    pusat.push(new Uint8Array(p.buffer), nama);
    letak += 30 + nama.length + isi.length;
  });
  const akhir = new DataView(new ArrayBuffer(22));
  akhir.setUint32(0, 0x06054b50, true);
  akhir.setUint16(8, entri.length, true);
  akhir.setUint16(10, entri.length, true);
  akhir.setUint32(12, pusat.reduce((n, b) => n + b.length, 0), true);
  akhir.setUint32(16, letak, true);
  return bagian.concat(pusat, [new Uint8Array(akhir.buffer)]);
}
