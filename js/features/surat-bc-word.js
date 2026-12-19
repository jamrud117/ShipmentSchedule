"use strict";

/* ==================================================================
   UNDUH SURAT BEA CUKAI SEBAGAI MS WORD (.docx)

   Isinya digambar dari BLOK yang sama dengan surat cetak
   (suratBlokSurat, surat-bc.js) -- judul, paragraf, daftar "label :
   isi", butir bernomor, tabel nama & fungsi barang, foto lampiran, tanda
   tangan -- jadi cetak & Word tidak bisa berbeda isi, dan semuanya bisa
   disunting di Word.

   KOP di KEPALA HALAMAN (header Word): logo, nama perusahaan, alamat
   Pusat/Cabang, garis tebal-tipis -- sama dengan kop Form Pengajuan Dana
   (SJ_LOGO, SJ_PERUSAHAAN) -- dan ikut tampil di setiap halaman, seperti
   berkas contoh. Surat Kuasa + Pernyataan Keabsahan Invoice satu berkas,
   tiap surat mulai di halaman baru.

   BANYAK SURAT SEKALIGUS (surat-bc-unduh.js): suratBcDocxBanyak
   menggabung beberapa surat jadi satu dokumen (tiap surat halaman baru);
   wordZip membungkus beberapa .docx jadi satu .zip.

   Berkas .docx disusun langsung dari XML-nya (WordprocessingML) dan
   dibungkus ZIP tanpa kompresi -- tanpa pustaka tambahan.
================================================================== */

/* ---------- ZIP tanpa kompresi (metode "store"), nama berkas UTF-8 ---------- */
const WORD_CRC = (() => {
  const tabel = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabel[n] = c >>> 0;
  }
  return tabel;
})();
function wordCrc32(data) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = WORD_CRC[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/* UTF-8 dari teks: TextEncoder; cadangan tulisan tangan untuk lingkungan
   yang tidak menyediakannya (jsdom uji, peramban sangat lama). */
function wordUtf8(teks) {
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
function wordZip(berkas) {
  const enc = { encode: wordUtf8 };
  const bagian = [];
  const pusat = [];
  let posisi = 0;
  const d = new Date();
  const waktuDos = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const tanggalDos = (Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  berkas.forEach(({ nama, data }) => {
    const n = enc.encode(nama);
    const isi = typeof data === "string" ? enc.encode(data) : data;
    const crc = wordCrc32(isi);
    const lokal = new DataView(new ArrayBuffer(30));
    lokal.setUint32(0, 0x04034b50, true);
    lokal.setUint16(4, 20, true);
    lokal.setUint16(6, 0x0800, true); // nama UTF-8
    lokal.setUint16(8, 0, true);
    lokal.setUint16(10, waktuDos, true);
    lokal.setUint16(12, tanggalDos, true);
    lokal.setUint32(14, crc, true);
    lokal.setUint32(18, isi.length, true);
    lokal.setUint32(22, isi.length, true);
    lokal.setUint16(26, n.length, true);
    bagian.push(new Uint8Array(lokal.buffer), n, isi);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(12, waktuDos, true);
    c.setUint16(14, tanggalDos, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, isi.length, true);
    c.setUint32(24, isi.length, true);
    c.setUint16(28, n.length, true);
    c.setUint32(42, posisi, true);
    pusat.push(new Uint8Array(c.buffer), n);
    posisi += 30 + n.length + isi.length;
  });
  const besarPusat = pusat.reduce((x, b) => x + b.length, 0);
  const akhir = new DataView(new ArrayBuffer(22));
  akhir.setUint32(0, 0x06054b50, true);
  akhir.setUint16(8, berkas.length, true);
  akhir.setUint16(10, berkas.length, true);
  akhir.setUint32(12, besarPusat, true);
  akhir.setUint32(16, posisi, true);
  const semua = bagian.concat(pusat, [new Uint8Array(akhir.buffer)]);
  const out = new Uint8Array(semua.reduce((x, b) => x + b.length, 0));
  let i = 0;
  semua.forEach((b) => {
    out.set(b, i);
    i += b.length;
  });
  return out;
}

/* ---------- gambar: data URL -> byte + ukuran piksel (logo kop) ---------- */
function wordGambar(dataUrl) {
  const m = String(dataUrl || "").match(/^data:image\/(png|jpe?g);base64,(.+)$/i);
  if (!m) return null;
  const bin = atob(m[2]);
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  const u = typeof suratUkuranGambar === "function" ? suratUkuranGambar(b) : { ext: /png/i.test(m[1]) ? "png" : "jpeg", w: 1, h: 1 };
  return { byte: b, ext: u.ext, w: u.w, h: u.h };
}

/* ---------- pembangun WordprocessingML ---------- */
const wordEsc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MM = (mm) => Math.round((mm * 1440) / 25.4); // mm -> twip (dxa)
const EMU = (mm) => Math.round(mm * 36000);
/* Tepi kertas = cetakan (SURAT_TEPI, surat-bc.js): kiri 30, kanan 25,
   bawah 25 mm; kop di kepala halaman 15 mm dari tepi atas, isi mulai
   ±2 baris di bawah garis kop (tepi atas 48 mm). */
const WORD_TEPI = { atas: 48, kanan: SURAT_TEPI.kanan, bawah: SURAT_TEPI.bawah, kiri: SURAT_TEPI.kiri, kepala: SURAT_TEPI.atas, kaki: 12 };
const WORD_LEBAR_ISI = 210 - WORD_TEPI.kiri - WORD_TEPI.kanan; // mm (155)

/* LEBAR TEKS Times New Roman, per seribu em (metrik Liberation Serif --
   sama persis dengan Times New Roman), huruf ASCII 32-126; di luar itu
   0,5 em. Dipakai menaruh blok tanda tangan Word sejauh mungkin ke kanan
   tanpa terbungkus -- Word tidak punya "selebar isinya" seperti cetakan. */
const WORD_LEBAR_HURUF = {
  biasa: [
    250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444,
    921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500,
    333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541,
  ],
  tebal: [
    250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 570, 570, 570, 500,
    930, 722, 667, 722, 722, 667, 611, 778, 778, 389, 500, 778, 667, 944, 722, 778, 611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667, 333, 278, 333, 581, 500,
    333, 500, 556, 444, 556, 444, 333, 500, 556, 278, 333, 556, 278, 833, 556, 500, 556, 556, 444, 389, 333, 556, 500, 722, 500, 500, 444, 394, 220, 394, 520,
  ],
};
function wordLebarTeksMm(teks, pt, tebal) {
  const tabel = tebal ? WORD_LEBAR_HURUF.tebal : WORD_LEBAR_HURUF.biasa;
  let n = 0;
  for (const ch of String(teks == null ? "" : teks)) {
    const c = ch.codePointAt(0);
    n += c >= 32 && c <= 126 ? tabel[c - 32] : 500;
  }
  return (n / 1000) * pt * (25.4 / 72);
}

/* Lebar satu kolom tanda tangan = baris terlebarnya (+0,6 mm cadangan
   pembulatan) -- sebagaimana wordTtdKolom menulisnya. */
function wordLebarTtd(k, tanggal, tebal, gaya) {
  const pt = (gaya && gaya.sz) || 12;
  return (
    Math.max(
      wordLebarTeksMm(tanggal, pt, false),
      wordLebarTeksMm(k.judul, pt, !!tebal),
      wordLebarTeksMm(k.pt, pt, true),
      wordLebarTeksMm(String(k.nama || "").toUpperCase(), pt, true),
      wordLebarTeksMm(k.jabatan, pt, false),
    ) + 0.6
  );
}

/* Satu potongan teks; baris baru (\n) jadi <w:br/>. Urutan anak rPr
   menurut skema OOXML: b, i, sz, szCs, u. */
function wordRun(teks, o) {
  const opsi = o || {};
  const rpr = [
    opsi.b ? "<w:b/><w:bCs/>" : "",
    opsi.i ? "<w:i/><w:iCs/>" : "",
    opsi.sz ? `<w:sz w:val="${Math.round(opsi.sz * 2)}"/><w:szCs w:val="${Math.round(opsi.sz * 2)}"/>` : "",
    opsi.u ? '<w:u w:val="single"/>' : "",
  ].join("");
  const isi = String(teks == null ? "" : teks)
    .split("\n")
    .map((x) => `<w:t xml:space="preserve">${wordEsc(x)}</w:t>`)
    .join("<w:br/>");
  return `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}${isi}</w:r>`;
}
// Isi blok paragraf: teks biasa, atau potongan berformat [{ teks, b, u, i }]
function wordIsi(isi, dasar) {
  const potong = Array.isArray(isi) ? isi : [{ teks: isi }];
  const rapi = typeof suratTitikDua === "function" ? suratTitikDua : (x) => x;
  return potong.map((r) => wordRun(rapi(r.teks), Object.assign({}, dasar || {}, r, { teks: undefined }))).join("");
}

/* Paragraf. Urutan anak pPr menurut skema OOXML: keepNext, keepLines,
   pageBreakBefore, pBdr, tabs, spacing, ind, jc. */
function wordPar(isi, o) {
  const opsi = o || {};
  const ind = opsi.ind
    ? `<w:ind w:left="${MM(opsi.ind.kiri || 0)}"${opsi.ind.gantung ? ` w:hanging="${MM(opsi.ind.gantung)}"` : ""}/>`
    : "";
  const ppr = [
    opsi.simpan ? "<w:keepNext/>" : "",
    opsi.utuh ? "<w:keepLines/>" : "",
    opsi.halamanBaru ? "<w:pageBreakBefore/>" : "",
    opsi.garisKop ? '<w:pBdr><w:bottom w:val="thickThinSmallGap" w:sz="18" w:space="1" w:color="000000"/></w:pBdr>' : "",
    opsi.tab ? `<w:tabs><w:tab w:val="left" w:pos="${MM(opsi.tab)}"/></w:tabs>` : "",
    `<w:spacing w:before="${MM(opsi.sebelum || 0)}" w:after="${MM(opsi.sesudah || 0)}" w:line="${opsi.baris || 264}" w:lineRule="${opsi.tepat ? "exact" : "auto"}"/>`,
    ind,
    opsi.jc ? `<w:jc w:val="${opsi.jc}"/>` : "",
  ].join("");
  return `<w:p><w:pPr>${ppr}</w:pPr>${Array.isArray(isi) ? isi.join("") : isi || ""}</w:p>`;
}

/* Tabel ber-lebar tetap. Sel: XML paragraf, atau { isi, shade, vAlign }.
   opsi: bergaris, kepala (baris pertama ulang tiap halaman + arsir),
   jc, ind (mm), utuh (baris tidak terpecah antarhalaman), sel (padding mm). */
function wordTabel(kolomMm, baris, o) {
  const opsi = o || {};
  const garis = ["top", "left", "bottom", "right", "insideH", "insideV"]
    .map((s) => (opsi.bergaris ? `<w:${s} w:val="single" w:sz="6" w:space="0" w:color="000000"/>` : `<w:${s} w:val="nil"/>`))
    .join("");
  const lebar = kolomMm.reduce((x, y) => x + MM(y), 0);
  const tepi = opsi.sel != null ? MM(opsi.sel) : opsi.bergaris ? MM(2) : 0;
  const atasBawah = opsi.bergaris ? MM(1.2) : 0;
  return `<w:tbl><w:tblPr><w:tblW w:w="${lebar}" w:type="dxa"/>${opsi.jc ? `<w:jc w:val="${opsi.jc}"/>` : ""}${opsi.ind ? `<w:tblInd w:w="${MM(opsi.ind)}" w:type="dxa"/>` : ""}<w:tblBorders>${garis}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="${atasBawah}" w:type="dxa"/><w:left w:w="${tepi}" w:type="dxa"/><w:bottom w:w="${atasBawah}" w:type="dxa"/><w:right w:w="${tepi}" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="0000" w:firstRow="0" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="1" w:noVBand="1"/></w:tblPr><w:tblGrid>${kolomMm.map((k) => `<w:gridCol w:w="${MM(k)}"/>`).join("")}</w:tblGrid>${baris
    .map((sel, r) => {
      const kepala = opsi.kepala && r === 0;
      const trPr = [opsi.utuh || kepala ? "<w:cantSplit/>" : "", kepala ? "<w:tblHeader/>" : ""].join("");
      return `<w:tr>${trPr ? `<w:trPr>${trPr}</w:trPr>` : ""}${sel
        .map((isi, c) => {
          const x = isi && typeof isi === "object" ? isi : { isi };
          const shade = x.shade || (kepala ? "F0F0F0" : "");
          return `<w:tc><w:tcPr><w:tcW w:w="${MM(kolomMm[c])}" w:type="dxa"/>${shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : ""}${x.vAlign ? `<w:vAlign w:val="${x.vAlign}"/>` : ""}</w:tcPr>${x.isi || wordPar("")}</w:tc>`;
        })
        .join("")}</w:tr>`;
    })
    .join("")}</w:tbl>`;
}

/* Satu bagian XML (badan dokumen / kepala halaman) yang mengumpulkan
   gambarnya sendiri (rId per bagian). `idAwal` memisahkan nomor docPr
   gambar kepala & badan supaya tidak kembar. */
function wordBagian(awalan, idAwal) {
  const media = [];
  let nomor = 0; // nomor docPr tiap gambar yang ditempatkan
  return {
    media,
    gambar(g, lebarMm, tinggiMaksMm) {
      if (!g || !g.byte || !g.byte.length) return "";
      // Foto yang sama dipakai dua kali: satu berkas media
      let ke = media.indexOf(g) + 1;
      if (!ke) ke = media.push(g);
      nomor++;
      const id = idAwal + nomor;
      const rId = `${awalan}${ke}`;
      let w = lebarMm;
      let h = (lebarMm * g.h) / g.w;
      if (tinggiMaksMm && h > tinggiMaksMm) {
        h = tinggiMaksMm;
        w = (tinggiMaksMm * g.w) / g.h;
      }
      return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${EMU(w)}" cy="${EMU(h)}"/><wp:docPr id="${id}" name="Gambar ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="gambar${id}.${g.ext === "png" ? "png" : "jpg"}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${EMU(w)}" cy="${EMU(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    },
  };
}

const WORD_NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

/* KOP (kepala halaman): logo + nama + alamat Pusat/Cabang berpusat,
   ditutup garis tebal-tipis -- bentuk kop Form Pengajuan Dana. */
function wordKopXml(bagian) {
  const kop = typeof SJ_PERUSAHAAN !== "undefined" ? SJ_PERUSAHAAN : { nama: SURAT_BC_PERUSAHAAN.nama, pusat: "", cabang: "" };
  const logo = typeof SJ_LOGO !== "undefined" ? bagian.gambar(wordGambar(SJ_LOGO), 22, 21) : "";
  return (
    wordTabel(
      [28, WORD_LEBAR_ISI - 28],
      [
        [
          { isi: wordPar(logo, { jc: "center", baris: 240 }), vAlign: "center" },
          {
            isi: [
              wordPar(wordRun(kop.nama, { b: true, sz: 20 }), { jc: "center", baris: 240 }),
              wordPar(wordRun(kop.pusat, { sz: 9.5 }), { jc: "center", baris: 240 }),
              wordPar(wordRun(kop.cabang, { sz: 9.5 }), { jc: "center", baris: 240 }),
            ].join(""),
            vAlign: "center",
          },
        ],
      ],
      { jc: "center" },
    ) + wordPar("", { garisKop: true, sesudah: 0, baris: 120 })
  );
}

/* Foto lampiran untuk Word: yang sudah diambil (peta), atau base64
   surat lama / foto pratinjau yang belum diunggah. */
function wordFotoBahan(foto, peta) {
  const k = typeof suratFotoKunci === "function" ? suratFotoKunci(foto) : "";
  let g = peta && k && peta.get(k);
  if (!g && foto && foto.dataUrl && typeof suratFotoDariByte === "function") g = suratFotoDariByte(suratDataUrlKeByte(foto.dataUrl));
  return g || null;
}

const wordStrip = (v) => (String(v == null ? "" : v).trim() ? String(v) : "-");

/* Satu kolom tanda tangan, RATA KIRI: kota & tanggal, salam penutup,
   ruang meterai 10.000 + tanda tangan (SURAT_RUANG_METERAI), nama,
   jabatan -- satu garis kiri. `kiri` (mm) = indentasinya (kolom tunggal:
   lebar isi - lebar baris terlebar, jadi baris itu berakhir di tepi
   kanan); di tabel dua kolom sel yang memberi letaknya. Semua baris
   "keep with next": blok tidak terpecah antarhalaman. */
function wordTtdKolom(k, tanggal, tebal, gaya, kiri) {
  const g = gaya || {};
  const R = (teks, o) => wordRun(teks, Object.assign({}, g, o || {}));
  const baris = g.sz ? 240 : 264;
  const ind = kiri ? { kiri } : undefined;
  return [
    wordPar(tanggal ? R(tanggal) : "", { simpan: true, baris, ind }),
    wordPar(R(k.judul, { b: !!tebal }), { simpan: true, baris, ind }),
    // Nama perusahaan di bawah salam penutup (Permohonan & Surat Kuasa Temporary Export)
    k.pt ? wordPar(R(k.pt, { b: true }), { simpan: true, baris, ind }) : "",
    wordPar(R(String(k.nama || "").toUpperCase(), { b: true, u: true }), { sebelum: SURAT_RUANG_METERAI, simpan: !!k.jabatan, baris, ind }),
    k.jabatan ? wordPar(R(k.jabatan), { baris, ind }) : "",
  ].join("");
}

/* Satu blok -> XML. `pertama` = paragraf pertama surat kedua dst.: mulai
   di halaman baru. `gaya` = { sz } surat rapat (11pt, suratBlokSurat). */
function wordBlokXml(b, bagian, peta, pertama, gaya, berikut) {
  const g = gaya || {};
  const R = (teks, o) => wordRun(teks, Object.assign({}, g, o || {}));
  const I = (isi, o) => wordIsi(isi, Object.assign({}, g, o || {}));
  const baris = g.sz ? 240 : 264; // jarak baris: rapat = satu spasi
  const halamanBaru = !!pertama;
  switch (b.t) {
    case "judul":
      return b.baris
        .map((x, i) => wordPar(R(x, { b: true, u: true, sz: g.sz ? 12 : 13 }), { jc: "center", simpan: true, halamanBaru: halamanBaru && i === 0, sesudah: i === b.baris.length - 1 ? 1 : 0, baris }))
        .join("");
    case "nomor":
      return wordPar(R(b.teks), { jc: "center", sesudah: 4, baris });
    case "p":
      // Paragraf penutup tetap sehalaman dengan tanda tangannya; `jarak` = ruang lebih di bawahnya (Kepada Yth.)
      return wordPar(I(b.isi), {
        jc: b.rata ? "both" : undefined,
        sebelum: 0,
        sesudah: b.jarak ? 5 : g.sz ? 1.8 : 2.2,
        halamanBaru,
        baris,
        simpan: !!berikut && berikut.t === "ttd",
        utuh: !!berikut && berikut.t === "ttd",
      });
    case "daftar": {
      const label = Number(b.lebarLabel) || 46;
      // `rata`: tanpa menjorok (Nomor / Lampiran / Perihal di kepala surat), seperti cetakannya
      const inden = b.rata ? 0 : 8;
      // Surat yang DIBUKA dengan daftar (Permohonan Temporary Export): tabel tidak bisa
      // berganti halaman sendiri -- paragraf kosong pendek di depannya yang membawa pindah halaman
      return (
        (halamanBaru ? wordPar("", { halamanBaru: true, baris: 20, tepat: true }) : "") +
        wordTabel(
          [label, 5, WORD_LEBAR_ISI - inden - 5 - label],
          b.baris.map(([k, v, gy]) => [wordPar(R(k), { baris }), wordPar(R(":"), { baris }), wordPar(I([Object.assign({ teks: wordStrip(v) }, gy || {})]), { baris })]),
          { ind: inden },
        ) +
        wordPar("", { sesudah: b.rata ? 4 : g.sz ? 1.2 : 1.6, baris: 120 })
      );
    }
    case "butir":
      return b.daftar
        .map(
          (x) =>
            wordPar([R(x.no), "<w:r><w:tab/></w:r>", I(x.isi)], { jc: "both", ind: { kiri: 7, gantung: 7 }, tab: 7, sesudah: 1, baris }) +
            (x.anak || [])
              .map((y) => wordPar([R(y.no), "<w:r><w:tab/></w:r>", I(y.isi)], { jc: "both", ind: { kiri: 14, gantung: 7 }, tab: 14, sesudah: 0.6, baris }))
              .join(""),
        )
        .join("") + wordPar("", { sesudah: 1.6, baris: 120 });
    case "subjudul":
      return wordPar(R(b.teks, { b: true }), { sebelum: 3, sesudah: 1.6, simpan: true, baris });
    case "tabel":
      // Tabel bergaris berkepala; lebar kolom (mm) menurut bloknya, kolom `tengah` rata tengah
      return (
        wordTabel(
          b.kolom.map((k) => k.lebar),
          [b.kolom.map((k) => wordPar(wordRun(k.judul, { b: true, sz: 11 }), { jc: "center" }))].concat(
            b.baris.map((r) => r.map((x, c) => ({ isi: wordPar(wordRun(wordStrip(x), { sz: 11.5 }), { jc: b.kolom[c].tengah ? "center" : undefined }), vAlign: "center" }))),
          ),
          { bergaris: true, kepala: true, utuh: true },
        ) + wordPar("", { sesudah: 2, baris: 120 })
      );
    case "tabelFungsi":
      return (
        wordTabel(
          [53, WORD_LEBAR_ISI - 53],
          [[wordPar(wordRun("NAMA BARANG", { b: true, sz: 11.5 }), { jc: "center" }), wordPar(wordRun("FUNGSI BARANG", { b: true, sz: 11.5 }), { jc: "center" })]].concat(
            b.baris.map((x) => [
              wordPar(wordRun(x.nama || "", { sz: 11.5 })) + (x.hs ? wordPar(wordRun(`HS CODE : ${x.hs}`, { sz: 10.5 }), { sebelum: 2 }) : ""),
              wordPar(wordIsi(x.fungsi || "", { sz: 11.5 }), { jc: "both" }),
            ]),
          ),
          { bergaris: true, kepala: true, utuh: true },
        ) + wordPar("", { sesudah: 2, baris: 120 })
      );
    case "foto": {
      const satu = b.daftar.length === 1;
      const lebarSel = satu ? WORD_LEBAR_ISI : WORD_LEBAR_ISI / 2;
      const sel = (x) => {
        const gb = wordFotoBahan(x.foto, peta);
        const gambar = gb
          ? wordPar(bagian.gambar(gb, satu ? 120 : lebarSel - 6, satu ? 100 : 85), { sesudah: 3 })
          : wordPar(R("[Foto tidak ditemukan]", { i: true }), { sesudah: 3 });
        return wordPar(R(x.label), { sesudah: 1.2, simpan: true, baris }) + gambar;
      };
      const daftarBaris = [];
      for (let i = 0; i < b.daftar.length; i += satu ? 1 : 2) daftarBaris.push(satu ? [sel(b.daftar[i])] : [sel(b.daftar[i]), b.daftar[i + 1] ? sel(b.daftar[i + 1]) : wordPar("")]);
      return wordTabel(satu ? [lebarSel] : [lebarSel, lebarSel], daftarBaris, { utuh: true, sel: 0 }) + wordPar("", { sesudah: 1, baris: 120 });
    }
    case "ttd": {
      const tebal = !!b.tebal;
      const jarak = wordPar("", { sesudah: g.sz ? 1 : 2, simpan: true, baris: 120 });
      // Blok kanan selebar baris terlebarnya, menempel ke tepi kanan isi
      const kanan = Math.min(WORD_LEBAR_ISI, wordLebarTtd(b.kanan, b.tanggal, tebal, g));
      const kiri = Math.round((WORD_LEBAR_ISI - kanan) * 10) / 10;
      // Surat Kuasa: Penerima Kuasa di tepi kiri, Yang memberi kuasa di tepi kanan -- nama sebaris
      if (b.kiri) return jarak + wordTabel([kiri, WORD_LEBAR_ISI - kiri], [[wordTtdKolom(b.kiri, "", tebal, g), wordTtdKolom(b.kanan, b.tanggal, tebal, g)]], { utuh: true });
      return jarak + wordTtdKolom(b.kanan, b.tanggal, tebal, g, kiri);
    }
    default:
      return "";
  }
}

/* Isi document.xml beberapa surat: tiap surat (dan tiap halaman surat
   -- Surat Kuasa lalu Pernyataan Keabsahan) mulai di halaman baru. */
function wordBadanSurat(rows, bagian, peta) {
  let ke = 0;
  return rows
    .map((row) =>
      suratBlokSurat(row)
        .map((surat) => {
          const pertama = ke++ > 0;
          const gaya = surat.rapat ? { sz: 11 } : {};
          return surat.blok.map((b, i) => wordBlokXml(b, bagian, peta, pertama && i === 0, gaya, surat.blok[i + 1])).join("");
        })
        .join(""),
    )
    .join("");
}

// Hubungan gambar satu bagian: rId<awalan>N -> media/<berkas>N.<ext>
function wordRelsGambar(media, awalan, berkas) {
  return media
    .map((g, i) => `<Relationship Id="${awalan}${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${berkas}${i + 1}.${g.ext === "png" ? "png" : "jpeg"}"/>`)
    .join("");
}

/* Berkas .docx lengkap (Uint8Array) dari beberapa baris surat. `peta` =
   foto yang sudah diambil (suratFotoSiapkan); `judul` = judul dokumen. */
function suratBcDocxBanyak(rows, peta, judul) {
  const badan = wordBagian("rIdImg", 100);
  const kepala = wordBagian("rIdKop", 0);
  const isi = wordBadanSurat(rows, badan, peta);
  const kopXml = wordKopXml(kepala);
  const dokumen = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document ${WORD_NS}><w:body>${isi || wordPar("")}<w:sectPr><w:headerReference w:type="default" r:id="rIdKepala"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${MM(WORD_TEPI.atas)}" w:right="${MM(WORD_TEPI.kanan)}" w:bottom="${MM(WORD_TEPI.bawah)}" w:left="${MM(WORD_TEPI.kiri)}" w:header="${MM(WORD_TEPI.kepala)}" w:footer="${MM(WORD_TEPI.kaki)}" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const header = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr ${WORD_NS}>${kopXml}</w:hdr>`;
  const relsDok = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/><Relationship Id="rIdKepala" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>${wordRelsGambar(badan.media, "rIdImg", "gambar")}</Relationships>`;
  const relsKepala = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wordRelsGambar(kepala.media, "rIdKop", "kop")}</Relationships>`;
  const judulDok = judul || (rows[0] && rows[0].doc_number) || "Surat";
  const berkas = [
    {
      nama: "[Content_Types].xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    },
    {
      nama: "_rels/.rels",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    },
    {
      nama: "docProps/core.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${wordEsc(judulDok)}</dc:title><dc:creator>${wordEsc(SURAT_BC_PERUSAHAAN.nama)}</dc:creator></cp:coreProperties>`,
    },
    { nama: "word/_rels/document.xml.rels", data: relsDok },
    { nama: "word/_rels/header1.xml.rels", data: relsKepala },
    {
      nama: "word/styles.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`,
    },
    {
      nama: "word/settings.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:defaultTabStop w:val="${MM(12.7)}"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`,
    },
    { nama: "word/header1.xml", data: header },
    { nama: "word/document.xml", data: dokumen },
  ]
    .concat(kepala.media.map((g, i) => ({ nama: `word/media/kop${i + 1}.${g.ext === "png" ? "png" : "jpeg"}`, data: g.byte })))
    .concat(badan.media.map((g, i) => ({ nama: `word/media/gambar${i + 1}.${g.ext === "png" ? "png" : "jpeg"}`, data: g.byte })));
  return wordZip(berkas);
}

// Satu surat (Surat Kuasa + Pernyataan Keabsahan bila disertakan)
function suratBcDocx(row, peta) {
  return suratBcDocxBanyak([row], peta, row && row.doc_number);
}

const WORD_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function suratUnduhBlob(blob, nama) {
  const tautan = document.createElement("a");
  tautan.href = URL.createObjectURL(blob);
  tautan.download = nama;
  document.body.appendChild(tautan);
  tautan.click();
  setTimeout(() => {
    URL.revokeObjectURL(tautan.href);
    tautan.remove();
  }, 1500);
}

/* Unduh satu surat dari riwayat. Foto lampiran diambil dari Storage
   lebih dulu (beberapa detik untuk surat berfoto). */
async function unduhSuratWord(rowId, rowLangsung) {
  const row = rowLangsung || (docNumHistoryRows || []).find((r) => String(r.id) === String(rowId));
  if (!row || !suratBcBolehCetak(row)) {
    showToast(tt("Data surat tidak ditemukan.", "Letter data not found."), "danger");
    return;
  }
  const berfoto = suratLampiranPayload(row.payload).some((l) => l.foto);
  if (berfoto) showToast(tt("Menyiapkan surat & fotonya…", "Preparing the letter & its photos…"), "info", { tetap: true });
  try {
    const peta = await suratFotoSiapkan([row]);
    const blob = new Blob([suratBcDocx(row, peta)], { type: WORD_MIME });
    suratUnduhBlob(blob, `${suratNamaBerkas(row) || "Surat"}.docx`);
    const gagal = suratFotoGagal(peta);
    if (gagal) showToast(tt(`${gagal} foto lampiran tidak bisa diambil — ditandai "[Foto tidak ditemukan]" di Word.`, `${gagal} attachment photo(s) could not be fetched — marked "[Foto tidak ditemukan]" in Word.`), "warning");
    else if (berfoto) hideToast();
  } catch (e) {
    console.error(e);
    showToast(tt("Surat Word gagal dibuat. Coba lagi.", "The Word letter could not be created. Try again."), "danger");
  }
}
