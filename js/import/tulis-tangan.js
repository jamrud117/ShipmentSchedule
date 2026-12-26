"use strict";

/* ==================================================================
   PEMBACA TULISAN TANGAN -- satu baris angka / kode

   Tesseract (js/import/ocr.js) dibuat untuk huruf cetak; angka tulisan
   tangan ("4" mirip "9", "5" mirip "S", "11" yang menyambung) hampir
   selalu salah dibacanya. Di sini baris tulisan 32 piksel dari
   js/import/laporan-berat.js dibaca jaringan saraf kecil yang dilatih
   khusus: 230 ribu contoh angka & huruf tulisan tangan dari ratusan
   orang (EMNIST & kensanata/numbers, domain publik) disusun menjadi
   baris seperti di form -- lalu diajari gaya tulisan di laporan nyata.

   Semuanya berjalan di peramban: laporannya "Classified as Confidential",
   jadi tidak dikirim ke layanan mana pun. Bobotnya di
   js/import/tulis-tangan-bobot.js.

   Hasilnya bukan satu tebakan, melainkan PELUANG tiap karakter di tiap
   kolom gambar. Dari situ: beberapa bacaan yang mungkin beserta
   peluangnya (ttBacaan), atau seberapa cocok tulisannya dengan teks yang
   sudah diketahui (ttSkor) -- dipakai mencocokkan Size & No. Mold dengan
   box di invoice.
================================================================== */

/* ------------------------------------------------------------------
   JARINGAN: tujuh lapis konvolusi 3x3 (tiga kali diperkecil), dilipat jadi
   satu baris, dua lapis 1x5, lalu peluang per kolom. Larik [kanal][tinggi *
   lebar]. Urutan & ukuran lapisnya dari berkas bobotnya:
     ["konv", kanal masuk, kanal keluar, tinggi inti, lebar inti, sisa]
     ["petak", 2 | 1]   nilai terbesar tiap petak 2 x 2 atau 2 x 1
   Lapis terakhir = kelas, tanpa ambang.

   Hampir seluruh waktunya habis di konvolusi, jadi bagian itu WebAssembly
   SIMD (TT_INTI, sumbernya js/import/tulis-tangan-inti.c): ±10x lebih cepat
   daripada hitungan yang sama dalam JavaScript (ttKonvJs), yang tetap ada
   untuk peramban tanpa WebAssembly SIMD.
------------------------------------------------------------------ */
const TT_INTI = "AGFzbQEAAAABEgFgDn9/f39/f39/f39/f39/AAMCAQAEBQFwAQEBBQMBABAGCQF/AUGAgMAACwcRAgZtZW1vcnkCAARrb252AAAK3Q8B2g8CJH8FeyAJQQF1IQ4gByAJakEPaiEPAkAgBEEBSA0AIA4gB2oiECAJQQ9qIhEgDmsiEkF8cSITaiEUIA0gECAPIAZBf2psakECdGohFSAHQQJ0IRYgD0ECdCEXIAdBA3EhGCAHQfz///8HcSEZIA5B/P///wdxIRogESAHaiEbIAYgD2xBAnQhHCAHIA9yQYCAgIACcSEdIA0gEEECdGohHiAAIAcgBmxBAnQiH2ohICAGQQFIISEgDkEESSEiIAdBCEkhIyAAISQgDSAOQQJ0aiIlISYgDSEnQQAhKANAAkAgIQ0AQQAhKSAjICUgHCAobCIRaiAgIB8gKGwiKmpJIAAgKmogFSARaklxIB1BAEdyckEBcSErICchLCAeIS0gJiEuICQhLwNAAkAgDkEBSA0AQQAhEQJAICINACAsIREgGiEqA0AgEf0MAAAAAAAAAAAAAAAAAAAAAP0LAgAgEUEQaiERICpBfGoiKg0ACyAaIREgDiAaRg0BCyAOIBFrISogLCARQQJ0aiERA0AgEUEANgIAIBFBBGohESAqQX9qIioNAAsLAkAgB0EBSA0AQQAhMAJAICsNACAvIREgLiEqIBkhMANAICogEf0AAgD9CwIAIBFBEGohESAqQRBqISogMEF8aiIwDQALIBkhMCAHIBlGDQELIDAhMQJAIBhFDQAgGCAwaiExIDBBAnQhESAYISoDQCAuIBFqIC8gEWoqAgA4AgAgEUEEaiERICpBf2oiKg0ACwsgMCAHa0F8Sw0AIDFBAnQhESAHIDFrITEDQCAuIBFqIiogLyARaiIwKgIAOAIAICpBBGogMEEEaioCADgCACAqQQhqIDBBCGoqAgA4AgAgKkEMaiAwQQxqKgIAOAIAIBFBEGohESAxQXxqIjENAAsLAkAgECAPTg0AIBAhEQJAIBJBBEkNACATISogLSERA0AgEf0MAAAAAAAAAAAAAAAAAAAAAP0LAgAgEUEQaiERICpBfGoiKg0ACyAUIREgEiATRg0BCyAbIBFrISogLCARQQJ0aiERA0AgEUEANgIAIBFBBGohESAqQX9qIioNAAsLIC0gF2ohLSAvIBZqIS8gLiAXaiEuICwgF2ohLCApQQFqIikgBkcNAAsLIB4gHGohHiAkIB9qISQgJiAcaiEmICcgHGohJyAoQQFqIiggBEcNAAsLAkAgBUEBSA0AIAhBAXUhKCAJQQJ0IS0gD0ECdCEsIAkgCGwiEUECdCEYIAYgD2xBAnQhFiANIA5BAnRqIR4gESAEbEECdCEmQQEgBiAKGyIbQQFIISdBACEkA0ACQCAnDQAgJCAGbCEUICQgG2whHCADICRBAnRqIStBACETA0ACQCAHQQFIDQAgASATIBxqIAdsQQJ0aiESQQAhGSANICxBACATIChrIAobIhdsaiEaIB4gEyAUaiAPbEECdGohIgNAICv9CQIAITICQAJAIARBAU4NACAyITMgMiE0IDIhNQwBC0EAIRAgAiEpIBohDiAyITUgMiE0IDIhMwNAAkAgCEEBSA0AQQAhLiApIS8gDiExA0ACQCAuIBdqIhFBAEgNACARIAZODQAgCUEBSA0AIC8hKiAxIREgCSEwA0AgEf0AAAAgKv0JAgAiNv3mASAz/eQBITMgNiARQTBq/QAAAP3mASAy/eQBITIgNiARQSBq/QAAAP3mASA1/eQBITUgNiARQRBq/QAAAP3mASA0/eQBITQgKkEEaiEqIBFBBGohESAwQX9qIjANAAsLIC8gLWohLyAxICxqITEgLkEBaiIuIAhHDQALCyApIBhqISkgDiAWaiEOIBBBAWoiECAERw0ACwsCQCALRQ0AICIgGUECdGoiEf0AADAgMv3kASEyIBH9AAAgIDX95AEhNSAR/QAAECA0/eQBITQgEf0AAAAgM/3kASEzCwJAIAxFDQD9DAAAAAAAAAAAAAAAAAAAAAAiNiAy/esBITIgNiA1/esBITUgNiA0/esBITQgNiAz/esBITMLIBIgGUECdGogM/0fADgCAAJAIBlBAXIiESAHTg0AIBIgEUECdGogM/0fATgCACAZQQJyIhEgB04NACASIBFBAnRqIDP9HwI4AgAgGUEDciIRIAdODQAgEiARQQJ0aiAz/R8DOAIAIBlBBHIiESAHTg0AIBIgEUECdGogNP0fADgCACAZQQVyIhEgB04NACASIBFBAnRqIDT9HwE4AgAgGUEGciIRIAdODQAgEiARQQJ0aiA0/R8COAIAIBlBB3IiESAHTg0AIBIgEUECdGogNP0fAzgCACAZQQhyIhEgB04NACASIBFBAnRqIDX9HwA4AgAgGUEJciIRIAdODQAgEiARQQJ0aiA1/R8BOAIAIBlBCnIiESAHTg0AIBIgEUECdGogNf0fAjgCACAZQQtyIhEgB04NACASIBFBAnRqIDX9HwM4AgAgGUEMciIRIAdODQAgEiARQQJ0aiAy/R8AOAIAIBlBDXIiESAHTg0AIBIgEUECdGogMv0fATgCACAZQQ5yIhEgB04NACASIBFBAnRqIDL9HwI4AgAgGUEPciIRIAdODQAgEiARQQJ0aiAy/R8DOAIACyAaQcAAaiEaIBlBEGoiGSAHSA0ACwsgE0EBaiITIBtHDQALCyACICZqIQIgJEEBaiIkIAVHDQALCws=";

const ttByte = (b64) => {
  const s = atob(b64), byte = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) byte[i] = s.charCodeAt(i);
  return byte;
};

/* Memori & fungsi inti; { konv: null } bila WebAssembly SIMD tidak tersedia */
let ttMesin = null;
function ttSiapkanMesin() {
  if (ttMesin) return ttMesin;
  ttMesin = { konv: null, memori: null, bebas: 0 };
  try {
    const e = new WebAssembly.Instance(new WebAssembly.Module(ttByte(TT_INTI)), {}).exports;
    ttMesin = { konv: e.konv, memori: e.memory, bebas: e.memory.buffer.byteLength };
  } catch (err) {
    console.warn("Pembaca tulisan tangan tanpa WebAssembly:", err && err.message);
  }
  return ttMesin;
}
// Tempat `n` angka di memori inti, mulai byte `dari`; memorinya ditambah bila kurang
function ttTempat(m, dari, n) {
  const akhir = dari + n * 4, kurang = akhir - m.memori.buffer.byteLength;
  if (kurang > 0) m.memori.grow(Math.ceil(kurang / 65536));
  return (akhir + 15) & ~15;
}

/* Bobot int8 (base64) -> Float32Array per lapis. Per kanal keluar: skala &
   bias (float32), lalu bobotnya. */
function ttBukaModel(b) {
  const byte = ttByte(b.bobot), bulat = new Int8Array(byte.buffer), pecahan = new DataView(byte.buffer), m = ttSiapkanMesin();
  let p = 0;
  const lapis = b.lapis.map((l) => {
    if (l[0] === "petak") return { jenis: "petak", langkah: l[1] };
    const [jenis, masuk, keluar, ti, li, sisa] = l, per = masuk * ti * li, bobot = new Float32Array(keluar * per), bias = new Float32Array(keluar);
    for (let k = 0; k < keluar; k++) {
      const skala = pecahan.getFloat32(p, true);
      bias[k] = pecahan.getFloat32(p + 4, true);
      p += 8;
      for (let i = 0; i < per; i++) bobot[k * per + i] = bulat[p++] * skala;
    }
    const isi = { jenis, masuk, keluar, ti, li, sisa: !!sisa, bobot, bias };
    if (m.konv) { // bobotnya menetap di memori inti
      isi.diBobot = m.bebas;
      isi.diBias = ttTempat(m, isi.diBobot, bobot.length);
      m.bebas = ttTempat(m, isi.diBias, keluar);
      new Float32Array(m.memori.buffer, isi.diBobot, bobot.length).set(bobot);
      new Float32Array(m.memori.buffer, isi.diBias, keluar).set(bias);
    }
    return isi;
  });
  return { lapis, abjad: b.abjad };
}

function ttKonv(l, x, h, w, lipat, positif) {
  const m = ttMesin, n = l.keluar * (lipat ? 1 : h) * w;
  if (!m.konv) return ttKonvJs(l, x, h, w, lipat, positif);
  const dx = m.bebas, dy = ttTempat(m, dx, x.length), db = ttTempat(m, dy, n);
  ttTempat(m, db, l.masuk * h * (w + l.li + 15));
  new Float32Array(m.memori.buffer, dx, x.length).set(x);
  m.konv(dx, dy, l.diBobot, l.diBias, l.masuk, l.keluar, h, w, l.ti, l.li, lipat ? 1 : 0, l.sisa ? 1 : 0, positif ? 1 : 0, db);
  return new Float32Array(m.memori.buffer, dy, n).slice();
}

// Hitungan yang sama dengan inti WebAssembly (tulis-tangan-inti.c)
function ttKonvJs(l, x, h, w, lipat, positif) {
  const hasil = lipat ? 1 : h, y = new Float32Array(l.keluar * hasil * w), rt = l.ti >> 1, rl = l.li >> 1;
  for (let k = 0; k < l.keluar; k++) {
    for (let r = 0; r < hasil; r++) {
      const o = (k * hasil + r) * w;
      for (let q = 0; q < w; q++) y[o + q] = l.bias[k] + (l.sisa ? x[(k * h + r) * w + q] : 0);
      for (let c = 0; c < l.masuk; c++) {
        for (let i = 0; i < l.ti; i++) {
          const rr = lipat ? i : r + i - rt;
          if (rr < 0 || rr >= h) continue;
          for (let j = 0; j < l.li; j++) {
            const b = l.bobot[((k * l.masuk + c) * l.ti + i) * l.li + j], a = (c * h + rr) * w + j - rl;
            const q0 = Math.max(0, rl - j), q1 = Math.min(w, w + rl - j);
            for (let q = q0; q < q1; q++) y[o + q] += b * x[a + q];
          }
        }
      }
      if (positif) for (let q = 0; q < w; q++) if (y[o + q] < 0) y[o + q] = 0;
    }
  }
  return y;
}

// Nilai terbesar tiap petak 2 x langkah
function ttPetak(x, kanal, h, w, langkah) {
  const hh = h >> 1, ww = langkah === 2 ? w >> 1 : w, y = new Float32Array(kanal * hh * ww);
  for (let k = 0; k < kanal; k++) {
    for (let r = 0; r < hh; r++) {
      const a = (k * h + r * 2) * w, c = (k * hh + r) * ww;
      for (let q = 0; q < ww; q++) {
        const p = a + q * langkah;
        y[c + q] = langkah === 2 ? Math.max(x[p], x[p + 1], x[p + w], x[p + w + 1]) : Math.max(x[p], x[p + w]);
      }
    }
  }
  return y;
}

/* Baris 32 x w (0..1) -> { lp: log-peluang [kolom * kelas], kolom, kelas }.
   Kelas terakhir = kosong (di antara karakter). */
function ttJalankan(model, nilai, w) {
  if (w % 2) { // lebar genap: tambah satu kolom kertas
    const b = new Float32Array(32 * (w + 1));
    for (let r = 0; r < 32; r++) b.set(nilai.subarray(r * w, r * w + w), r * (w + 1));
    nilai = b;
    w++;
  }
  let x = nilai, h = 32, kanal = 1;
  model.lapis.forEach((l, i) => {
    if (l.jenis === "petak") {
      x = ttPetak(x, kanal, h, w, l.langkah);
      h >>= 1;
      if (l.langkah === 2) w >>= 1;
      return;
    }
    const lipat = l.ti === h && h > 1;
    x = ttKonv(l, x, h, w, lipat, i < model.lapis.length - 1);
    kanal = l.keluar;
    if (lipat) h = 1;
  });
  const kelas = kanal, lp = new Float32Array(w * kelas);
  for (let q = 0; q < w; q++) {
    let maks = -Infinity, s = 0;
    for (let k = 0; k < kelas; k++) maks = Math.max(maks, x[k * w + q]);
    for (let k = 0; k < kelas; k++) s += Math.exp(x[k * w + q] - maks);
    const z = maks + Math.log(s);
    for (let k = 0; k < kelas; k++) lp[q * kelas + k] = x[k * w + q] - z;
  }
  return { lp, kolom: w, kelas, abjad: model.abjad };
}

/* ------------------------------------------------------------------
   PELUANG -> BACAAN
   Jaringan boleh ragu antara angka & huruf yang bentuknya sama; di kotak
   berat jawabannya pasti angka, jadi peluang kembarannya digabung.
------------------------------------------------------------------ */
const TT_KEMBAR = { O: "0", Q: "0", D: "0", I: "1", L: "1", Z: "2", S: "5", G: "6", B: "8" };

/* Peluang per kolom untuk sebagian karakter saja: `izin` = teks karakter yang
   boleh muncul. Hasil: { p: [kolom * (izin + 1)] (terakhir = kosong), n } */
function ttSaringKelas(h, izin) {
  const n = izin.length, p = new Float64Array(h.kolom * (n + 1)), peta = new Int32Array(h.kelas).fill(-1);
  for (let k = 0; k < h.kelas - 1; k++) {
    const c = h.abjad[k], i = izin.indexOf(c);
    peta[k] = i >= 0 ? i : izin.indexOf(TT_KEMBAR[c] || " ");
  }
  peta[h.kelas - 1] = n;
  for (let kol = 0; kol < h.kolom; kol++) {
    let s = 0;
    for (let k = 0; k < h.kelas; k++) {
      if (peta[k] < 0) continue;
      const v = Math.exp(h.lp[kol * h.kelas + k]);
      p[kol * (n + 1) + peta[k]] += v;
      s += v;
    }
    for (let k = 0; k <= n; k++) p[kol * (n + 1) + k] /= s || 1;
  }
  return { p, n, kolom: h.kolom };
}

/* Bacaan yang mungkin beserta peluangnya, dari yang paling mungkin:
   [{ teks, peluang }]. Penelusuran awalan CTC: semua cara sebuah teks bisa
   muncul di kolom-kolom gambar dijumlahkan, bukan hanya jalur terbaiknya. */
const TT_LEBAR_CARI = 24;
function ttBacaan(h, izin, maks) {
  const { p, n, kolom } = ttSaringKelas(h, izin);
  let kini = new Map([["", [1, 0]]]); // teks -> [berakhir kosong, berakhir karakter]
  for (let kol = 0; kol < kolom; kol++) {
    const baru = new Map(), a = kol * (n + 1), kosong = p[a + n];
    const tambah = (teks, i, v) => {
      if (v < 1e-12) return;
      let x = baru.get(teks);
      if (!x) baru.set(teks, (x = [0, 0]));
      x[i] += v;
    };
    kini.forEach(([pk, pc], teks) => {
      const akhir = teks ? izin.indexOf(teks[teks.length - 1]) : -1;
      tambah(teks, 0, (pk + pc) * kosong);
      if (akhir >= 0) tambah(teks, 1, pc * p[a + akhir]);
      for (let k = 0; k < n; k++) {
        const v = p[a + k];
        if (v > 1e-4) tambah(teks + izin[k], 1, (k === akhir ? pk : pk + pc) * v);
      }
    });
    const urut = [...baru].sort((x, y) => y[1][0] + y[1][1] - x[1][0] - x[1][1]).slice(0, TT_LEBAR_CARI);
    const s = urut.reduce((j, x) => j + x[1][0] + x[1][1], 0) || 1;
    kini = new Map(urut.map(([teks, v]) => [teks, [v[0] / s, v[1] / s]]));
  }
  return [...kini].map(([teks, v]) => ({ teks, peluang: v[0] + v[1] })).slice(0, maks || 8);
}

/* Log-peluang tulisan ini memang bertuliskan `teks` (spasi diabaikan).
   `bebas` { depan, belakang }: boleh ada tulisan lain sebelum / sesudahnya --
   "225/55R18 98Y", "96V S05" -- dengan denda kecil per karakternya, supaya
   teks yang menjelaskan LEBIH BANYAK tulisannya tetap menang. */
const TT_DENDA_BEBAS = 0.6;
function ttSkor(h, teks, bebas) {
  const huruf = String(teks).toUpperCase().replace(/\s+/g, ""), m = huruf.length, K = h.kelas;
  if (!m) return -Infinity;
  const kembar = (c) => TT_KEMBAR[c] || c;
  const kelas = [...huruf].map((c) => {
    const daftar = [];
    for (let k = 0; k < K - 1; k++) if (kembar(h.abjad[k]) === kembar(c)) daftar.push(k);
    return daftar;
  });
  const S = 2 * m + 1, b = bebas || {};
  let f = new Float64Array(S), log = 0;
  f[0] = 1;
  for (let kol = 0; kol < h.kolom; kol++) {
    const g = new Float64Array(S), a = kol * K, kosong = Math.exp(h.lp[a + K - 1]);
    let jumlah = 0;
    for (let s = 0; s < S; s++) {
      let v = f[s] + (s ? f[s - 1] : 0);
      if (s % 2) {
        const c = (s - 1) / 2;
        if (s > 1 && kembar(huruf[c]) !== kembar(huruf[c - 1])) v += f[s - 2];
        let e = 0;
        for (const k of kelas[c]) e += Math.exp(h.lp[a + k]);
        v *= e;
      } else {
        const lepas = (s === 0 && b.depan) || (s === S - 1 && b.belakang);
        v *= lepas ? kosong + (1 - kosong) * TT_DENDA_BEBAS : kosong;
      }
      g[s] = v;
      jumlah += v;
    }
    if (!(jumlah > 0)) return -Infinity;
    for (let s = 0; s < S; s++) g[s] /= jumlah;
    log += Math.log(jumlah);
    f = g;
  }
  return log + Math.log(f[S - 1] + f[S - 2] || 1e-300);
}
