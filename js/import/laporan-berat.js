"use strict";

/* ==================================================================
   LAPORAN BERAT MOLD -- MENEMUKAN FORM & MEMOTONG KOTAK ISIANNYA

   Form "Data Berat Mold" (CF-703-44 Rev.0) dicetak kosong, diisi tangan
   di produksi, lalu dipindai / difoto. Letak tiap kotaknya selalu sama,
   jadi yang dibaca bukan "teks di halaman", melainkan kotak demi kotak:

     halaman abu-abu -> tinta -> bingkai form -> dipaskan ke garis form
       -> tiap kotak dipotong tanpa garisnya -> baris tulisan 32 piksel
       (dibaca js/import/tulis-tangan.js)

   Berkas ini hanya berisi hitungan (larik bertipe, tanpa DOM): dipakai
   pekerja js/import/laporan-pekerja.js dan diuji langsung di Node.
   Satuan koordinat form = piksel pada 200 dpi, titik (0, 0) = sudut
   kiri-atas LUAR bingkai. Diukur dari rata-rata 10 halaman pindaian.
================================================================== */

const LB_LEBAR = 1560, LB_TINGGI = 2163;

// Garis datar form: [y, x awal, x akhir, tebal]
const LB_GARIS_DATAR = [
  [4, 2, 1559, 5], [66, 909, 1559, 3], [175, 2, 1559, 5], [239.5, 2, 1559, 4], [292, 2, 1559, 3], [344, 2, 1559, 5], [395, 153, 1559, 5], [439, 153, 1559, 3],
  [497, 153, 1559, 3], [552, 153, 1559, 5], [601, 153, 1559, 5], [638, 153, 659, 3], [705, 153, 659, 3], [745.5, 153, 1559, 4], [792, 153, 1559, 5],
  [856.5, 269, 848, 4], [921, 153, 848, 3], [971, 153, 1559, 5], [1024, 153, 1559, 5], [1096, 153, 1559, 5], [1144.5, 153, 1559, 5], [1242, 2, 1559, 5],
  [1316, 153, 1559, 5], [1388.5, 153, 659, 4], [1464, 153, 1559, 5], [1537, 153, 1559, 5], [1611, 153, 1559, 5], [1685, 153, 1559, 5], [1759, 2, 1559, 5],
  [1832, 2, 1559, 5], [1943.5, 2, 1559, 4], [1997, 2, 1559, 3], [2037, 154, 1559, 3], [2077, 154, 1559, 3], [2117.5, 154, 1559, 4], [2158, 2, 1559, 5],
];
// Garis tegak form: [x, y awal, y akhir, tebal]
const LB_GARIS_TEGAK = [
  [3, 4, 2162, 5], [153, 175, 1760, 5], [154, 1998, 2160, 5], [269, 175, 241, 3], [269, 396, 553, 3], [268.5, 602, 747, 3], [268, 792, 922, 3],
  [395, 175, 241, 3], [395, 396, 553, 3], [394.5, 1024, 1098, 3], [395, 1538, 1613, 3], [468.5, 602, 747, 3], [468.5, 792, 973, 3], [468, 1317, 1465, 3],
  [532.5, 396, 498, 3], [658, 175, 345, 3], [658, 396, 498, 3], [657.5, 602, 706, 3], [657.5, 792, 922, 3], [658, 1317, 1465, 3], [784, 175, 293, 3],
  [784, 396, 498, 3], [783.5, 1024, 1098, 3], [784, 1538, 1613, 3], [847, 4, 176, 3], [847, 792, 973, 5], [847, 1145, 1244, 5], [847, 1686, 1760, 5],
  [848, 1833, 1945, 5], [909.5, 4, 176, 3], [909.5, 396, 498, 3], [1036, 4, 176, 3], [1036, 396, 498, 3], [1035.5, 1024, 1098, 3], [1098.5, 175, 293, 3],
  [1180, 4, 176, 3], [1179.5, 396, 498, 3], [1242, 175, 293, 3], [1305, 396, 498, 3], [1306, 1944, 1999, 3], [1429.5, 4, 176, 3], [1429, 396, 498, 3],
  [1429, 1024, 1098, 3], [1554.5, 4, 2162, 5],
];

/* Kotak isian: [x kiri, y atas, x kanan, y bawah] = garis pembatasnya */
const LB_KOTAK = {
  pattern: [395, 175, 658, 239.5],
  size: [784, 175, 1098.5, 239.5],
  mold: [1242, 175, 1554.5, 239.5],
  treadTotal: [269, 497, 395, 552],
  sideTop: [268.5, 638, 468.5, 705],
  sideBottom: [468.5, 638, 657.5, 705],
  sideTotal: [268.5, 705, 468.5, 745.5],
  brTop: [468.5, 792, 657.5, 856.5],
  brBottom: [468.5, 856.5, 657.5, 921],
  brTotal: [468.5, 921, 847, 971],
  box: [394.5, 1024, 783.5, 1096],
  claddle: [1035.5, 1024, 1429, 1096],
  totalTanpa: [153, 1144.5, 847, 1242],
  brTambahanJumlah: [468, 1316, 658, 1388.5],
  brTambahan: [468, 1388.5, 658, 1464],
  boxTambahan: [395, 1537, 784, 1611],
  brTambahanTotal: [153, 1685, 847, 1759],
  total: [3, 1832, 848, 1943.5],
};
// Sepuluh kotak sektor TREAD
[269, 395, 532.5, 658, 784, 909.5, 1036, 1179.5, 1305, 1429, 1554.5].forEach((x, i, semua) => {
  if (i < 10) LB_KOTAK["tread" + (i + 1)] = [x, 439, semua[i + 1], 497];
});

/* ------------------------------------------------------------------
   TINTA
------------------------------------------------------------------ */

/* Tinta (1) / kertas (0): lebih gelap daripada rata-rata sekelilingnya
   (jendela ±25 piksel, tabel jumlah) -- tahan bayangan & foto yang
   terangnya tidak rata. */
const LB_JENDELA = 25, LB_BEDA_TINTA = 18;
function lbTinta(abu, w, h) {
  const jumlah = new Uint32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let baris = 0;
    const a = y * w, j = (y + 1) * (w + 1) + 1, k = y * (w + 1) + 1;
    for (let x = 0; x < w; x++) {
      baris += abu[a + x];
      jumlah[j + x] = jumlah[k + x] + baris;
    }
  }
  const tinta = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - LB_JENDELA) * (w + 1), y1 = Math.min(h, y + LB_JENDELA + 1), yb = y1 * (w + 1);
    const tinggi = y1 - Math.max(0, y - LB_JENDELA);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - LB_JENDELA), x1 = Math.min(w, x + LB_JENDELA + 1);
      const s = jumlah[yb + x1] - jumlah[yb + x0] - jumlah[y0 + x1] + jumlah[y0 + x0];
      if ((abu[y * w + x] + LB_BEDA_TINTA) * (x1 - x0) * tinggi < s) tinta[y * w + x] = 1;
    }
  }
  return tinta;
}

/* Komponen tersambung (8 arah) dari larik 1/0, lewat rentetan per baris.
   Hasil: { label (per rentetan), x0, x1, y (rentetan), daftar } -- `daftar`
   per komponen: { luas, kiri, atas, kanan, bawah, sx, sy } (kanan & bawah
   = piksel terakhir). */
function lbKomponen(tinta, w, h) {
  const x0 = [], x1 = [], ys = [];
  const awal = new Int32Array(h + 1);
  for (let y = 0; y < h; y++) {
    awal[y] = x0.length;
    const a = y * w;
    let x = 0;
    while (x < w) {
      if (!tinta[a + x]) { x++; continue; }
      const m = x;
      while (x < w && tinta[a + x]) x++;
      x0.push(m); x1.push(x - 1); ys.push(y);
    }
  }
  awal[h] = x0.length;
  const n = x0.length, induk = new Int32Array(n);
  for (let i = 0; i < n; i++) induk[i] = i;
  const cari = (i) => {
    while (induk[i] !== i) { induk[i] = induk[induk[i]]; i = induk[i]; }
    return i;
  };
  for (let y = 1; y < h; y++) {
    let p = awal[y - 1];
    const habis = awal[y];
    for (let c = awal[y]; c < awal[y + 1]; c++) {
      while (p < habis && x1[p] < x0[c] - 1) p++;
      for (let q = p; q < habis && x0[q] <= x1[c] + 1; q++) {
        const a = cari(c), b = cari(q);
        if (a !== b) induk[Math.max(a, b)] = Math.min(a, b);
      }
    }
  }
  const nomor = new Int32Array(n).fill(-1), label = new Int32Array(n), daftar = [];
  for (let i = 0; i < n; i++) {
    const r = cari(i);
    if (nomor[r] < 0) {
      nomor[r] = daftar.length;
      daftar.push({ luas: 0, kiri: w, atas: h, kanan: 0, bawah: 0, sx: 0, sy: 0 });
    }
    const k = label[i] = nomor[r], d = daftar[k], pj = x1[i] - x0[i] + 1;
    d.luas += pj;
    d.sx += ((x0[i] + x1[i]) / 2) * pj;
    d.sy += ys[i] * pj;
    if (x0[i] < d.kiri) d.kiri = x0[i];
    if (x1[i] > d.kanan) d.kanan = x1[i];
    if (ys[i] < d.atas) d.atas = ys[i];
    if (ys[i] > d.bawah) d.bawah = ys[i];
  }
  return { label, x0, x1, y: ys, daftar };
}

/* ------------------------------------------------------------------
   LETAK FORM DI HALAMAN
------------------------------------------------------------------ */

/* Penyelesaian persamaan linear (eliminasi Gauss); null bila tak tentu */
function lbSelesaikan(a, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    if (Math.abs(a[p][i]) < 1e-12) return null;
    [a[i], a[p]] = [a[p], a[i]];
    [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = a[r][i] / a[i][i];
      if (!f) continue;
      for (let c = i; c < n; c++) a[r][c] -= f * a[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = new Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= a[i][c] * x[c];
    x[i] = s / a[i][i];
  }
  return x;
}

// Homografi (8 angka) yang memetakan empat titik `asal` ke `tuju`
function lbHomografi(asal, tuju) {
  const a = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = asal[i], [u, v] = tuju[i];
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(u, v);
  }
  return lbSelesaikan(a, b);
}

/* Koreksi halus di atas homografi: kertas yang tertarik miring di pemindai
   tidak persis datar. Suku polinom rendah atas letak di form (-1..1). */
const lbBasis = (x, y) => {
  const u = (2 * x) / LB_LEBAR - 1, v = (2 * y) / LB_TINGGI - 1;
  return [1, u, v, u * v, u * u, v * v, u * u * v, u * v * v];
};

// Titik form -> titik gambar. peta = { h (homografi), dx, dy (koefisien lbBasis) }
function lbKeGambar(peta, x, y) {
  const b = lbBasis(x, y), h = peta.h;
  let xx = x, yy = y;
  for (let i = 0; i < 8; i++) {
    xx += peta.dx[i] * b[i];
    yy += peta.dy[i] * b[i];
  }
  const s = h[6] * xx + h[7] * yy + 1;
  return [(h[0] * xx + h[1] * yy + h[2]) / s, (h[3] * xx + h[4] * yy + h[5]) / s];
}

/* Garis form yang benar-benar ada di gambar, di sekitar letak perkiraannya.
   Tiap ±20 piksel sepanjang garis ditelusuri tegak lurus sejauh `r`: rentetan
   tinta setipis garis (<= 12 piksel) yang terdekat. Hasil: [{ x, y, geser }]
   dan banyak titik yang diperiksa. */
const LB_TEBAL_GARIS = 12;
function lbCariGaris(tinta, w, h, peta, garis, datar, r) {
  const hasil = [];
  let diperiksa = 0;
  for (const [tetap, dari, sampai] of garis) {
    for (let k = dari + 10; k < sampai - 5; k += 20) {
      const x = datar ? k : tetap, y = datar ? tetap : k;
      const [px, py] = lbKeGambar(peta, x, y);
      const [qx, qy] = datar ? lbKeGambar(peta, x, y + 10) : lbKeGambar(peta, x + 10, y);
      const nx = (qx - px) / 10, ny = (qy - py) / 10; // satu piksel form ke arah tegak lurus garis
      diperiksa++;
      let terdekat = null, mulai = null;
      for (let jarak = -r; jarak <= r + 1; jarak++) {
        const gx = Math.round(px + nx * jarak), gy = Math.round(py + ny * jarak);
        const ada = jarak <= r && gx >= 0 && gy >= 0 && gx < w && gy < h && tinta[gy * w + gx];
        if (ada) {
          if (mulai == null) mulai = jarak;
        } else if (mulai != null) {
          const tebal = jarak - mulai, tengah = (mulai + jarak - 1) / 2;
          // rentetan yang menyentuh ujung penelusuran = tinta lain yang terpotong
          if (tebal <= LB_TEBAL_GARIS && mulai > -r && jarak <= r && (terdekat == null || Math.abs(tengah) < Math.abs(terdekat))) terdekat = tengah;
          mulai = null;
        }
      }
      if (terdekat != null) hasil.push({ x, y, geser: terdekat });
    }
  }
  return { titik: hasil, diperiksa };
}

/* Koefisien lbBasis dari pergeseran yang terukur: kuadrat terkecil yang
   berbobot ulang -- coretan tangan di dekat garis tidak ikut menarik. */
function lbCocokkanGeser(titik, longgar) {
  let koef = new Array(8).fill(0);
  if (titik.length < 40) return koef;
  for (let putaran = 0; putaran < 6; putaran++) {
    const a = Array.from({ length: 8 }, () => new Array(8).fill(0)), b = new Array(8).fill(0);
    for (const p of titik) {
      const s = lbBasis(p.x, p.y);
      let kira = 0;
      for (let i = 0; i < 8; i++) kira += koef[i] * s[i];
      const e = putaran ? Math.abs(p.geser - kira) / longgar : 0;
      const bobot = 1 / (1 + e * e);
      for (let i = 0; i < 8; i++) {
        b[i] += bobot * s[i] * p.geser;
        for (let j = 0; j < 8; j++) a[i][j] += bobot * s[i] * s[j];
      }
    }
    for (let i = 0; i < 8; i++) a[i][i] += 1e-3 * titik.length; // bagian yang garisnya tak terlihat tetap datar
    const baru = lbSelesaikan(a, b);
    if (!baru) return koef;
    koef = baru;
  }
  return koef;
}

/* Homografi awal -> { h, dx, dy, skor }: skor = bagian garis form yang
   ditemukan tepat (<= 3 piksel) di tempatnya. */
function lbPaskan(tinta, w, h, homografi) {
  const peta = { h: homografi, dx: new Array(8).fill(0), dy: new Array(8).fill(0), skor: 0 };
  for (const r of [18, 10, 7]) {
    const datar = lbCariGaris(tinta, w, h, peta, LB_GARIS_DATAR, true, r);
    const tegak = lbCariGaris(tinta, w, h, peta, LB_GARIS_TEGAK, false, r);
    if (r === 18 && (datar.titik.length + tegak.titik.length) < 0.35 * (datar.diperiksa + tegak.diperiksa)) return peta; // bukan form ini
    const dy = lbCocokkanGeser(datar.titik, r / 5), dx = lbCocokkanGeser(tegak.titik, r / 5);
    for (let i = 0; i < 8; i++) {
      peta.dy[i] += dy[i];
      peta.dx[i] += dx[i];
    }
  }
  const datar = lbCariGaris(tinta, w, h, peta, LB_GARIS_DATAR, true, 4);
  const tegak = lbCariGaris(tinta, w, h, peta, LB_GARIS_TEGAK, false, 4);
  const kena = (x) => x.titik.filter((p) => Math.abs(p.geser) <= 3).length;
  peta.skor = (kena(datar) + kena(tegak)) / (datar.diperiksa + tegak.diperiksa);
  return peta;
}

/* Letak form di halaman. Bingkai & semua garisnya saling menyambung, jadi ia
   salah satu komponen tinta terbesar; empat ujungnya (x + y & x - y terkecil /
   terbesar) = sudut form. Empat arah dicoba (scan terbalik / rebah), yang
   garisnya paling pas dipakai. null = halaman ini bukan form Data Berat Mold. */
const LB_SKOR_MIN = 0.6;
function lbTemukanForm(tinta, w, h) {
  const k = lbKomponen(tinta, w, h);
  const besar = k.daftar
    .map((d, i) => ({ i, luas: (d.kanan - d.kiri + 1) * (d.bawah - d.atas + 1) }))
    .filter((d) => d.luas > 0.15 * w * h)
    .sort((a, b) => b.luas - a.luas)
    .slice(0, 4);
  let terbaik = null;
  for (const { i } of besar) {
    const s = [null, null, null, null], nilai = [Infinity, -Infinity, -Infinity, Infinity];
    for (let j = 0; j < k.label.length; j++) {
      if (k.label[j] !== i) continue;
      const y = k.y[j], a = k.x0[j], b = k.x1[j];
      if (a + y < nilai[0]) { nilai[0] = a + y; s[0] = [a, y]; }
      if (b - y > nilai[1]) { nilai[1] = b - y; s[1] = [b + 1, y]; }
      if (b + y > nilai[2]) { nilai[2] = b + y; s[2] = [b + 1, y + 1]; }
      if (a - y < nilai[3]) { nilai[3] = a - y; s[3] = [a, y + 1]; }
    }
    for (let putar = 0; putar < 4; putar++) {
      const sudut = [0, 1, 2, 3].map((c) => s[(c + putar) % 4]);
      const awal = lbHomografi([[0, 0], [LB_LEBAR, 0], [LB_LEBAR, LB_TINGGI], [0, LB_TINGGI]], sudut);
      if (!awal) continue;
      const peta = lbPaskan(tinta, w, h, awal);
      if (!terbaik || peta.skor > terbaik.skor) terbaik = Object.assign(peta, { putar: putar * 90 });
      if (terbaik.skor > 0.85) return terbaik;
    }
  }
  return terbaik && terbaik.skor >= LB_SKOR_MIN ? terbaik : null;
}

/* ------------------------------------------------------------------
   POTONGAN KOTAK ISIAN
------------------------------------------------------------------ */

const LB_TEPI = 16; // piksel di luar kotak yang ikut dilihat: ekor angka yang melewati garis

/* Jendela form [x0, y0, x1, y1] sebagai gambar abu-abu tegak lurus (bilinear) */
function lbAmbilJendela(abu, w, h, peta, x0, y0, x1, y1) {
  const lebar = Math.round(x1 - x0), tinggi = Math.round(y1 - y0);
  const g = new Uint8Array(lebar * tinggi).fill(255);
  for (let y = 0; y < tinggi; y++) {
    // Pemetaan halus: cukup dihitung di tiap 16 piksel, di antaranya lurus
    let p = lbKeGambar(peta, x0, y0 + y + 0.5);
    for (let x = 0; x < lebar; x += 16) {
      const n = Math.min(16, lebar - x), q = lbKeGambar(peta, x0 + x + n, y0 + y + 0.5);
      const dx = (q[0] - p[0]) / n, dy = (q[1] - p[1]) / n;
      for (let i = 0; i < n; i++) {
        const gx = p[0] + dx * (i + 0.5) - 0.5, gy = p[1] + dy * (i + 0.5) - 0.5;
        const ix = Math.floor(gx), iy = Math.floor(gy);
        if (ix < 0 || iy < 0 || ix >= w - 1 || iy >= h - 1) continue;
        const tx = gx - ix, ty = gy - iy, a = iy * w + ix;
        g[y * lebar + x + i] = (abu[a] * (1 - tx) + abu[a + 1] * tx) * (1 - ty) + (abu[a + w] * (1 - tx) + abu[a + w + 1] * tx) * ty;
      }
      p = q;
    }
  }
  return { g, w: lebar, h: tinggi };
}

/* Garis form dihapus dari jendela; goresan yang MELINTASI garis dibiarkan utuh.
   `sejajar` = sumbu garisnya mendatar. Letak garis dicari di ±6 piksel dari
   perkiraan: baris yang sebagian besar panjangnya tinta. */
function lbHapusGaris(g, tinta, w, h, letak, dari, sampai, datar) {
  const di = (k, l) => (datar ? l * w + k : k * w + l); // k = sepanjang garis, l = melintang
  const maksL = datar ? h : w, maksK = datar ? w : h;
  const a = Math.max(0, Math.round(dari)), b = Math.min(maksK, Math.round(sampai));
  if (b - a < 12) return;
  let atas = -1, bawah = -1;
  for (let l = Math.max(0, Math.round(letak) - 6); l <= Math.min(maksL - 1, Math.round(letak) + 6); l++) {
    let n = 0;
    for (let k = a; k < b; k++) n += tinta[di(k, l)];
    if (n >= 0.5 * (b - a)) {
      if (atas < 0) atas = l;
      bawah = l;
    }
  }
  if (atas < 0) return;
  atas = Math.max(0, atas - 1);
  bawah = Math.min(maksL - 1, bawah + 1);
  const sisi = (k, l) => {
    for (let d = -1; d <= 1; d++) if (k + d >= 0 && k + d < maksK && l >= 0 && l < maksL && tinta[di(k + d, l)]) return true;
    return false;
  };
  const lintas = new Uint8Array(maksK);
  for (let k = a; k < b; k++) if (sisi(k, atas - 1) && sisi(k, bawah + 1)) lintas[k] = 1;
  for (let k = a; k < b; k++) {
    if (lintas[k]) continue;
    for (let l = atas; l <= bawah; l++) {
      g[di(k, l)] = 255;
      tinta[di(k, l)] = 0;
    }
  }
}

/* Tulisan di satu kotak: jendela kotak + LB_TEPI, garis form dihapus, hanya
   goresan milik kotak itu yang disimpan (titik beratnya di dalam kotak, atau
   sebagian besar tubuhnya) -- angka tetangga yang ekornya masuk dibuang.
   `luar` (opsional) = [x kiri, x kanan] tempat angkanya boleh meluber.
   Hasil: { g, tinta, w, h, komponen } atau komponen kosong bila tak ditulisi. */
function lbTulisan(abu, w, h, peta, kotak, luar) {
  const [kx0, ky0, kx1, ky1] = kotak;
  const x0 = Math.round(luar ? luar[0] : kx0) - LB_TEPI, y0 = Math.round(ky0) - LB_TEPI, x1 = Math.round(luar ? luar[1] : kx1) + LB_TEPI, y1 = Math.round(ky1) + LB_TEPI;
  const j = lbAmbilJendela(abu, w, h, peta, x0, y0, x1, y1);
  const tinta = lbTintaJendela(j);
  LB_GARIS_DATAR.forEach(([y, a, b]) => {
    if (y > y0 - 4 && y < y1 + 4 && b > x0 && a < x1) lbHapusGaris(j.g, tinta, j.w, j.h, y - y0, a - x0 - 4, b - x0 + 4, true);
  });
  LB_GARIS_TEGAK.forEach(([x, a, b]) => {
    if (x > x0 - 4 && x < x1 + 4 && b > y0 && a < y1) lbHapusGaris(j.g, tinta, j.w, j.h, x - x0, a - y0 - 4, b - y0 + 4, false);
  });
  const k = lbKomponen(tinta, j.w, j.h);
  const kiri = kx0 - x0 + 2, atas = ky0 - y0 + 2, kanan = kx1 - x0 - 2, bawah = ky1 - y0 - 2;
  const dalam = new Int32Array(k.daftar.length);
  for (let i = 0; i < k.label.length; i++) {
    if (k.y[i] < atas || k.y[i] > bawah) continue;
    dalam[k.label[i]] += Math.max(0, Math.min(k.x1[i], kanan) - Math.max(k.x0[i], kiri) + 1);
  }
  const milik = k.daftar.map((d, i) => {
    const cx = d.sx / d.luas, cy = d.sy / d.luas;
    const tengah = cx > kiri && cx < kanan && cy > atas && cy < bawah;
    return d.luas >= 7 && (dalam[i] >= 0.5 * d.luas || (tengah && dalam[i] >= 0.3 * d.luas));
  });
  if (luar) lbSambungan(k.daftar, milik, luar[0] - x0, luar[1] - x0);
  // Yang bukan milik kotak ini -> kertas
  for (let i = 0; i < k.label.length; i++) if (!milik[k.label[i]]) tinta.fill(0, k.y[i] * j.w + k.x0[i], k.y[i] * j.w + k.x1[i] + 1);
  const tulisan = { g: j.g, tinta, w: j.w, h: j.h, kertas: j.kertas, komponen: k.daftar.filter((d, i) => milik[i]) };
  lbSelamatkanTitik(tulisan);
  return tulisan;
}

/* Angka yang meluber: goresan di luar kotak (di antara `dari` & `sampai`) ikut
   milik kotaknya bila MENYAMBUNG tulisannya -- setinggi & sejajar, renggangnya
   serapat antar-angka. "kg" yang ditulis terpisah di sebelahnya tidak. */
function lbSambungan(daftar, milik, dari, sampai) {
  for (let tambah = milik.includes(true); tambah; ) {
    tambah = false;
    const batas = lbBatas(daftar.filter((d, i) => milik[i])), tinggi = batas.bawah - batas.atas + 1;
    daftar.forEach((d, i) => {
      const setinggi = (d.bawah - d.atas + 1) / tinggi, geser = Math.abs(d.atas + d.bawah - batas.atas - batas.bawah) / 2 / tinggi;
      if (milik[i] || d.kiri < dari || d.kanan > sampai || setinggi < 0.6 || setinggi > 1.3 || geser > 0.3 || Math.max(d.kiri - batas.kanan, batas.kiri - d.kanan) > 0.35 * tinggi) return;
      milik[i] = tambah = true;
    });
  }
}

// Batas gabungan beberapa komponen (kanan & bawah = piksel terakhir)
function lbBatas(komponen) {
  const batas = { kiri: Infinity, atas: Infinity, kanan: -1, bawah: -1 };
  komponen.forEach((d) => {
    batas.kiri = Math.min(batas.kiri, d.kiri);
    batas.atas = Math.min(batas.atas, d.atas);
    batas.kanan = Math.max(batas.kanan, d.kanan);
    batas.bawah = Math.max(batas.bawah, d.bawah);
  });
  return batas;
}

/* TITIK DESIMAL YANG PUDAR: ujung pena yang hanya menyentuh kertas tinggal
   bintik abu-abu 2-3 piksel, di bawah ambang tinta. Diselamatkan bila memang di
   tempat titik desimal: di celah antar-angka (tidak ada goresan di atas /
   bawahnya), bukan di sepertiga atas angka. */
function lbSelamatkanTitik(tulisan) {
  if (!tulisan.komponen.length) return;
  const { kiri, atas, kanan, bawah } = lbBatas(tulisan.komponen);
  const isiKolom = new Uint8Array(tulisan.w), longgar = new Uint8Array(tulisan.w * tulisan.h);
  for (let y = atas; y <= bawah; y++) for (let x = kiri; x <= kanan; x++) if (tulisan.tinta[y * tulisan.w + x]) isiKolom[x] = 1;
  for (let y = Math.max(0, atas + Math.round((bawah - atas) / 3)); y <= Math.min(tulisan.h - 1, bawah + 3); y++) {
    for (let x = kiri + 1; x < kanan; x++) if (!isiKolom[x] && tulisan.g[y * tulisan.w + x] < tulisan.kertas - 30) longgar[y * tulisan.w + x] = 1;
  }
  const k = lbKomponen(longgar, tulisan.w, tulisan.h);
  k.daftar.forEach((d, i) => {
    const lebar = d.kanan - d.kiri + 1, tinggi = d.bawah - d.atas + 1;
    if (d.luas < 4 || lebar > 9 || tinggi > 14) return;
    let gelap = 255;
    for (let r = 0; r < k.label.length; r++) if (k.label[r] === i) for (let x = k.x0[r]; x <= k.x1[r]; x++) gelap = Math.min(gelap, tulisan.g[k.y[r] * tulisan.w + x]);
    if (gelap > tulisan.kertas - 55) return;
    for (let r = 0; r < k.label.length; r++) if (k.label[r] === i) tulisan.tinta.fill(1, k.y[r] * tulisan.w + k.x0[r], k.y[r] * tulisan.w + k.x1[r] + 1);
    tulisan.komponen.push(d);
  });
}

/* Tinta di jendela kecil: ambang antara kertas & goresan tergelap di situ */
function lbTintaJendela(j) {
  const histo = new Uint32Array(256);
  for (let i = 0; i < j.g.length; i++) histo[j.g[i]]++;
  let kertas = 255, n = 0;
  for (let v = 255; v >= 0; v--) {
    n += histo[v];
    if (n >= 0.4 * j.g.length) { kertas = v; break; }
  }
  j.kertas = kertas;
  const ambang = kertas - Math.max(38, 0.3 * kertas);
  const tinta = new Uint8Array(j.g.length);
  for (let i = 0; i < tinta.length; i++) tinta[i] = j.g[i] < ambang ? 1 : 0;
  return tinta;
}

/* Tulisan -> baris 32 piksel untuk pembaca (0 = kertas, 1 = tinta): setinggi
   LB_TINGGI_TULISAN piksel, di tengah, tepi kiri-kanan 8 piksel. null = kosong.
   `ubah` (opsional) { skala, dy } untuk pembacaan kedua yang sedikit berbeda. */
const LB_BARIS = 32, LB_TINGGI_TULISAN = 25, LB_LEBAR_MAKS = 256;
function lbBarisTulisan(tulisan, ubah) {
  if (!tulisan.komponen.length) return null;
  const { kiri, atas, kanan, bawah } = lbBatas(tulisan.komponen);
  const tinggi = bawah - atas + 1, lebar = kanan - kiri + 1;
  let skala = (LB_TINGGI_TULISAN / Math.max(24, Math.min(70, tinggi))) * ((ubah && ubah.skala) || 1);
  skala = Math.min(skala, (LB_LEBAR_MAKS - 16) / lebar);
  const w = Math.max(24, Math.round(lebar * skala) + 16);
  // Kedalaman tinta: 0 di kertas, 1 di goresan yang tergelap (persentil 25 pikselnya)
  const gelap = [];
  for (let i = 0; i < tulisan.tinta.length; i++) if (tulisan.tinta[i]) gelap.push(tulisan.g[i]);
  gelap.sort((a, b) => a - b);
  const hitam = gelap[gelap.length >> 2], putih = Math.max(hitam + 50, tulisan.kertas == null ? 250 : tulisan.kertas - 6);
  // Hanya goresan (dan tepi lembutnya, 2 piksel) yang ikut: latar kertas tidak
  const dekat = lbLebarkan(tulisan.tinta, tulisan.w, tulisan.h, 2);
  const nilai = new Float32Array(tulisan.w * tulisan.h);
  for (let i = 0; i < nilai.length; i++) if (dekat[i]) nilai[i] = Math.max(0, Math.min(1, (putih - tulisan.g[i]) / (putih - hitam)));
  const hasil = new Float32Array(LB_BARIS * w);
  const x0 = kiri + lebar / 2 - w / 2 / skala, y0 = atas + tinggi / 2 - LB_BARIS / 2 / skala - ((ubah && ubah.dy) || 0) / skala;
  const l = 1 / skala; // sisi satu piksel hasil, dalam piksel jendela -- dirata-ratakan
  for (let y = 0; y < LB_BARIS; y++) {
    const ya = y0 + y * l, yb = ya + l;
    for (let x = 0; x < w; x++) hasil[y * w + x] = lbRata(nilai, tulisan.w, tulisan.h, x0 + x * l, ya, x0 + (x + 1) * l, yb);
  }
  return { nilai: hasil, w, h: LB_BARIS };
}

// Rata-rata berbobot luas di kotak pecahan [xa, xb) x [ya, yb); di luar gambar = 0
function lbRata(nilai, w, h, xa, ya, xb, yb) {
  if (xb - xa < 1) { const c = (xa + xb) / 2; xa = c - 0.5; xb = c + 0.5; }
  if (yb - ya < 1) { const c = (ya + yb) / 2; ya = c - 0.5; yb = c + 0.5; }
  let s = 0;
  for (let y = Math.max(0, Math.floor(ya)); y < Math.min(h, Math.ceil(yb)); y++) {
    const by = Math.min(yb, y + 1) - Math.max(ya, y);
    for (let x = Math.max(0, Math.floor(xa)); x < Math.min(w, Math.ceil(xb)); x++) s += nilai[y * w + x] * by * (Math.min(xb, x + 1) - Math.max(xa, x));
  }
  return s / ((xb - xa) * (yb - ya));
}

// Tinta diperlebar r piksel ke segala arah
function lbLebarkan(tinta, w, h, r) {
  const a = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!tinta[y * w + x]) continue;
      for (let yy = Math.max(0, y - r); yy <= Math.min(h - 1, y + r); yy++) a.fill(1, yy * w + Math.max(0, x - r), yy * w + Math.min(w, x + r + 1));
    }
  }
  return a;
}

/* ------------------------------------------------------------------
   MEMBACA SATU HALAMAN
   Tiap kotak dibaca beberapa kali dengan ukuran yang sedikit berbeda oleh
   semua jaringan di `model`, lalu peluangnya dirata-rata: bacaan yang
   hanya muncul di satu ukuran tidak menang.
------------------------------------------------------------------ */
const LB_UBAH = [{ skala: 1, dy: 0 }, { skala: 0.88, dy: 0.7 }, { skala: 1.08, dy: -0.7 }];
const LB_ANGKA = "0123456789.-#u";
// Bentuk isian tiap kotak: "desimal" = dua angka di belakang koma, "bulat", "total", "banyak"
const LB_BENTUK = {
  treadTotal: "desimal", sideTop: "bulat", sideBottom: "bulat", sideTotal: "bulat", brTop: "desimal", brBottom: "desimal", brTotal: "desimal",
  box: "bulat", claddle: "bulat", totalTanpa: "total", brTambahanJumlah: "banyak", brTambahan: "desimal", boxTambahan: "bulat", brTambahanTotal: "total", total: "total",
};
for (let i = 1; i <= 10; i++) LB_BENTUK["tread" + i] = "desimal";
const LB_KODE = ["pattern", "size", "mold"]; // dibandingkan dengan box di invoice (lbSkorBox)
/* Tulisan kode sering meluber ke luar kotaknya ("225/55R18 96V" di kotak Size):
   bagian kotak label di kiri-kanannya yang tidak bercetak ikut dibaca. [x kiri, x kanan] */
const LB_LUBER = { pattern: [376, 697], size: [747, 1121], mold: [1221, 1554.5] };
// Total TREAD di atas 100 kg ("151.97") pas-pasan di kotaknya; kanannya kosong, kirinya sampai label "Total"
const LB_SAMBUNG = { treadTotal: [238, 480] };

/* Teks bacaan -> [{ nilai, bobot }]; nilai null = coretan nihil / strip.
   Titik desimal yang tidak tertulis dikembalikan menurut bentuk kotaknya. */
function lbTafsir(teks, bentuk) {
  let s = teks.replace(/u.*$/, "").replace(/^\.+|\.+$/g, "");
  if (!/\d/.test(s)) return /[-#]/.test(teks) ? [{ nilai: null, bobot: 1 }] : [];
  let bobot = /[-#]/.test(s) ? 0.3 : 1; // angka bercampur coretan: jarang benar
  // "kg" biasanya hanya di Berat total mold; di kotak lain, apalagi disusul angka, bisa jadi angka 5 yang mirip K
  if (/u/.test(teks) && bentuk !== "total") bobot *= 0.6;
  if (/u.*\d/.test(teks)) bobot *= 0.05;
  if (/^0\d/.test(s)) bobot *= 0.5; // "09.82": angka pertamanya kemungkinan hilang (109.82)
  s = s.replace(/[-#]/g, "").replace(/^\.+|\.+$/g, "");
  const ruas = s.split(".");
  if (ruas.length > 2) {
    s = ruas.slice(0, -1).join("") + "." + ruas[ruas.length - 1];
    bobot *= 0.3;
  }
  const [utuh, pecahan] = s.split(".");
  if (pecahan === undefined) {
    const n = utuh.length;
    if (bentuk === "desimal" && n >= 3) return [{ nilai: Number(utuh) / 100, bobot }];
    if (bentuk === "total" && n >= 4) return [{ nilai: Number(utuh) / 100, bobot: bobot * 0.6 }, { nilai: Number(utuh) / 10, bobot: bobot * 0.4 }];
    return [{ nilai: Number(utuh), bobot }];
  }
  if (bentuk === "desimal" && pecahan.length !== 2) bobot *= 0.25;
  if (bentuk === "banyak" || pecahan.length > 2) bobot *= 0.1;
  return [{ nilai: Number(s), bobot }];
}

/* Peluang karakter semua bacaan satu kotak -> calon isinya: [{ nilai, peluang }],
   teratas dulu; nilai null = nihil, larik kosong = tidak ditulisi. Peluangnya mutlak:
   bacaan yang janggal (bobot kecil) tetap kecil walau tidak ada saingannya. */
function lbCalonNilai(peluang, bentuk) {
  const jumlah = new Map();
  peluang.forEach((h) => {
    ttBacaan(h, LB_ANGKA, 10).forEach(({ teks, peluang: p }) => {
      lbTafsir(teks, bentuk).forEach(({ nilai, bobot }) => jumlah.set(nilai, (jumlah.get(nilai) || 0) + p * bobot));
    });
  });
  return [...jumlah].map(([nilai, p]) => ({ nilai, peluang: p / peluang.length })).sort((a, b) => b.peluang - a.peluang).filter((x, i) => i < 6 && x.peluang > 0.002);
}

/* Satu halaman (abu-abu ±200 dpi) -> null bila bukan form Data Berat Mold,
   atau { peta, skor, kotak: { nama: calon isinya }, kode: { nama: peluang per
   kolom } }. `model` = larik jaringan (ttBukaModel). */
function lbBacaHalaman(abu, w, h, model) {
  const peta = lbTemukanForm(lbTinta(abu, w, h), w, h);
  if (!peta) return null;
  const hasil = { peta, skor: peta.skor, kotak: {}, kode: {} };
  Object.keys(LB_KOTAK).forEach((nama) => {
    const [x0, y0, x1, y1] = LB_KOTAK[nama], luber = LB_LUBER[nama];
    const tulisan = lbTulisan(abu, w, h, peta, luber ? [luber[0], y0, luber[1], y1] : [x0, y0, x1, y1], LB_SAMBUNG[nama]);
    const peluang = [];
    if (tulisan.komponen.length) {
      LB_UBAH.forEach((ubah) => {
        const b = lbBarisTulisan(tulisan, ubah);
        model.forEach((m) => peluang.push(ttJalankan(m, b.nilai, b.w)));
      });
    }
    if (luber) hasil.kode[nama] = peluang;
    else hasil.kotak[nama] = lbCalonNilai(peluang, LB_BENTUK[nama]);
  });
  return hasil;
}

/* ------------------------------------------------------------------
   LAPORAN INI UNTUK BOX YANG MANA
   Pattern, Size & No. Mold sudah diketahui dari invoice, jadi tidak perlu
   ditebak huruf demi huruf: tulisannya diukur kecocokannya dengan tiap box.
   Load index yang kadang ikut ditulis ("225/55R18 98Y", "96V S05") tidak ada
   di aplikasi -- tulisan sesudah Size & sebelum No. Mold boleh berbeda.
------------------------------------------------------------------ */
const LB_ABJAD_KODE = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ/-.";
const lbTanpaIndeks = (s) => String(s || "").toUpperCase().replace(/\s+/g, "").replace(/(R\d{2}(?:\.5)?[A-Z]?)\d{2,3}(?:\/\d{2,3})?[A-Z]{1,2}$/, "$1");

// Rata-rata kecocokan sebuah teks di semua pembacaan kotak itu
const lbSkorTeks = (peluang, teks, bebas) => peluang.reduce((s, h) => s + Math.max(-60, ttSkor(h, teks, bebas)), 0) / peluang.length;

// Bacaan bebas sebuah kotak kode: { teks, skor }
function lbBacaKode(peluang) {
  if (!peluang.length) return { teks: "", skor: 0 };
  const calon = new Set();
  peluang.forEach((h) => ttBacaan(h, LB_ABJAD_KODE, 2).forEach((b) => b.teks && calon.add(b.teks)));
  return [...calon].map((teks) => ({ teks, skor: lbSkorTeks(peluang, teks) })).sort((a, b) => b.skor - a.skor)[0] || { teks: "", skor: 0 };
}

/* Kecocokan tiap box: 0 = sebaik bacaan bebasnya, makin negatif makin tidak
   mungkin (satu karakter yang jelas lain: -8 ke bawah). */
const LB_TANPA_BANDING = -3; // kotaknya tidak diisi, atau box-nya tidak punya kode itu
function lbSkorBox(kode, box) {
  const bebas = {};
  LB_KODE.forEach((k) => (bebas[k] = lbBacaKode(kode[k])));
  const skor = box.map((b) => {
    let s = 0;
    LB_KODE.forEach((k) => {
      const p = kode[k], teks = String(b[k] || "").toUpperCase().replace(/\s+/g, "");
      if (!p.length || !teks) {
        s += LB_TANPA_BANDING;
        return;
      }
      const cara = k === "size" ? [[teks, null], [lbTanpaIndeks(teks), { belakang: true }], [lbTanpaIndeks(teks).replace("ZR", "R"), { belakang: true }]] : [[teks, k === "mold" ? { depan: true } : null]];
      s += Math.min(0, Math.max(...cara.map(([x, y]) => lbSkorTeks(p, x, y))) - bebas[k].skor);
    });
    return s;
  });
  return { skor, teks: { pattern: bebas.pattern.teks, size: bebas.size.teks, mold: bebas.mold.teks } };
}

/* Halaman abu-abu -> hasil lengkap untuk jendela review, atau null bila bukan
   form ini: { skor, kotak, skorBox, teksKode, lurus (gambar form yang sudah
   diluruskan, tepi LB_BIDANG), w, h } */
const LB_BIDANG = [-14, -14, 1574, 2238]; // [x0, y0, x1, y1] gambar lurus: bingkai + tepi + kaki halaman
function lbLaporan(abu, w, h, box, model) {
  const baca = lbBacaHalaman(abu, w, h, model);
  if (!baca) return null;
  const cocok = lbSkorBox(baca.kode, box || []);
  const lurus = lbAmbilJendela(abu, w, h, baca.peta, ...LB_BIDANG);
  return { skor: baca.skor, kotak: baca.kotak, skorBox: cocok.skor, teksKode: cocok.teks, lurus: lurus.g, w: lurus.w, h: lurus.h };
}
