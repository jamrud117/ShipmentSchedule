"use strict";

/* ==================================================================
   HURUF O ATAU ANGKA 0 -- DIPUTUSKAN DARI BENTUKNYA DI GAMBAR
   (modul tunda, sesudah import/ocr.js)

   Tesseract menebak O atau 0 dari huruf di sekitarnya, bukan dari bentuknya:
   "WLSO26128815" dibaca "WLS026128815", "PFIJKT004921" dibaca
   "PFIJKTO04921", dan "PO16921" kadang ditulis dengan kedua tebakannya
   sekaligus, "P0O16921". Ketiga pembacaannya (ocrTigaBacaan) menebak dengan
   cara yang sama, jadi pemungutan suaranya tidak menolong.

   Di sini gambarnya yang memutuskan, dengan CONTOH DARI HALAMAN YANG SAMA:
   nol yang pasti (angka uang "186,600.00") dan huruf O yang pasti (kata
   seperti "INVOICE", "TOTAL", "Ocean"). Jadi berlaku untuk vendor dan jenis
   huruf mana pun, tanpa daftar bentuk nomor:

     1. LEBAR. Pada huruf cetak biasa O 1,2-1,6x lebih lebar daripada 0.
        Lebar tinta huruf yang diperiksa dibandingkan dengan lebar contohnya.
     2. BENTUK. Huruf mesin tik (O dan 0 selebar), huruf yang menempel, dan
        lebar yang di tengah-tengah: gambarnya dicocokkan dengan rata-rata
        gambar contohnya; yang lebih mirip menang.
     3. Tidak terukur (tanpa contoh, terlalu rusak): tetap seperti terbaca.

   Yang diperiksa hanya kata campuran huruf dan angka ("AO2607101", "D0").
   Kata huruf semua dan angka uang tidak pernah diubah. Angka murni hanya
   huruf pertamanya, dan hanya bila bentuknya jelas huruf O: nomor B/L WIDE
   tercetak terpisah-pisah, "WLS O261 2881 5".

   Diukur pada 203 halaman invoice buatan (19 jenis huruf; scan bagus, pudar,
   200 dpi, tebal kabur, fotokopi): nomor yang salah karena O dan 0 turun dari
   27,5% menjadi 0,4%, dalam ±60 milidetik per halaman.

   Dipanggil ocrBacaSiapArah (ocr.js) sebelum ketiga pembacaan digabung.
================================================================== */

const OCR_O_SENTUH = 4; // dua huruf yang bersentuhan di paling banyak sekian piksel masih dipisahkan
const OCR_O_BEDA_LEBAR = 2.5; // beda lebar O dan 0 (piksel) yang cukup untuk memutuskan
/* Kisi pembanding bentuk: huruf setinggi OCR_O_TINGGI, dua baris kosong di atas & bawahnya */
const OCR_O_TINGGI = 20;
const OCR_O_KISI_T = OCR_O_TINGGI + 4;
const OCR_O_KISI_L = 34;
const OCR_O_GESER = 8; // letak perkiraan (kotak Tesseract) dicari sejauh ini ke kiri & kanan

const OCR_RE_PASTI_NOL = /^[(-]?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2,4})?\)?$|^\d+[.,]\d{2,4}$/;
const ocrPastiHurufO = (teks) => /^[(/]?[A-Za-z][A-Za-z/().,:&-]+$/.test(teks) && /[A-Z].*[A-Z]|^O[a-z]/.test(teks);

const ocrLebar = (kotak) => kotak.x1 - kotak.x0;
// nilai tengah; banyaknya genap = yang lebih kecil dari keduanya
const ocrTengah = (daftar) => daftar.slice().sort((a, b) => a - b)[(daftar.length - 1) >> 1];

/* ---------- letak huruf sebuah kata ----------
   hal = { abu, w, h }: gambar abu-abu halaman, 0 = hitam.
   k   = kata: { t, huruf: kotak tiap hurufnya dari Tesseract } */

// Sedikitnya dua piksel tinta di baris y: bintik fotokopi bukan tinta huruf
function ocrBarisTinta({ abu, w }, y, dari, sampai, batas) {
  for (let x = dari, o = y * w, n = 0; x < sampai; x++) if (abu[o + x] <= batas && ++n > 1) return true;
  return false;
}

/* Kotak kata yang sebenarnya. Kotak Tesseract kadang memanjang ke baris di bawahnya, jadi
   atas & bawahnya diikuti dari tinta: baris piksel bertinta yang bersambung dari tengah kata.
   `ambang` = batas gelapnya tinta, `tinggi` = tinggi huruf besarnya. */
function ocrKotakKata(hal, k) {
  const { abu, w, h } = hal;
  const tegak = k.huruf.filter((s, i) => /[A-Za-z0-9]/.test(k.t[i]));
  if (!tegak.length) return null;
  const x0 = Math.max(0, Math.min(...k.huruf.map((s) => s.x0)) - 3), x1 = Math.min(w, Math.max(...k.huruf.map((s) => s.x1)) + 3);
  const atas = ocrTengah(tegak.map((s) => s.y0)), bawah = ocrTengah(tegak.map((s) => s.y1));
  let gelap = 255;
  for (let y = atas; y < bawah; y++) for (let x = x0, o = y * w; x < x1; x++) if (abu[o + x] < gelap) gelap = abu[o + x];
  const ambang = gelap + 0.6 * (255 - gelap);
  const bertinta = (y) => ocrBarisTinta(hal, y, x0, x1, ambang);
  const tengah = Math.round((atas + bawah) / 2), jauh = Math.round((bawah - atas) * 0.9);
  if (!bertinta(tengah)) return null;
  let y0 = tengah, y1 = tengah + 1;
  while (y0 > 0 && tengah - y0 < jauh && bertinta(y0 - 1)) y0--;
  while (y1 < h && y1 - tengah <= jauh && bertinta(y1)) y1++;
  return { x0, x1, y0, y1, ambang, tinggi: Math.min(y1 - y0, ocrTengah(tegak.map((s) => s.y1 - s.y0))) };
}

/* Piksel tergelap ke-n tiap lajur kotak kata (n = 0: yang paling gelap). Lajur yang piksel
   ke-n-nya terang punya paling banyak n piksel tinta: celah antarhuruf, atau dua huruf yang
   hanya bersentuhan di sekian piksel itu. */
function ocrGelapLajur({ abu, w }, { x0, x1, y0, y1 }, n) {
  const gelap = Array.from({ length: n + 1 }, () => new Uint8Array(x1 - x0).fill(255));
  const terakhir = gelap[n];
  for (let y = y0; y < y1; y++) {
    for (let x = 0, o = y * w + x0; x < terakhir.length; x++) {
      let v = abu[o + x];
      if (v >= terakhir[x]) continue;
      for (let i = 0; i <= n; i++) {
        const lama = gelap[i][x];
        if (v < lama) { gelap[i][x] = v; v = lama; }
      }
    }
  }
  return terakhir;
}

/* Potongan tinta sebuah kata, satu per huruf, dari kiri: lajur yang lebih terang dari
   ambang = celah antarhuruf. Scan yang kabur mengaburkan celahnya, jadi ambangnya dicoba
   dari gelap ke terang; yang dipakai ambang di tengah rentang terpanjang yang banyak
   potongannya sama dengan banyak hurufnya. null = tidak ada. */
function ocrPotongHuruf(gelap, banyak) {
  let terbaik = [], runtun = [];
  for (let ambang = 60; ambang <= 244; ambang += 12) {
    const potong = [];
    let mulai = -1, tinta = 0;
    for (let x = 0; x <= gelap.length; x++) {
      if (gelap[x] <= ambang) {
        if (mulai < 0) mulai = x;
      } else if (mulai >= 0) {
        potong.push([mulai, x]);
        tinta += x - mulai;
        mulai = -1;
      }
    }
    // potongan yang menutupi kurang dari separuh kata = serpihan goresan yang kebetulan sebanyak hurufnya
    if (potong.length === banyak && ambang <= 232 && tinta * 2 >= gelap.length) runtun.push({ ambang, potong });
    else {
      if (runtun.length > terbaik.length) terbaik = runtun;
      runtun = [];
    }
  }
  return terbaik.length ? terbaik[terbaik.length >> 1] : null;
}

/* Potongan tinta untuk satu dugaan isi kata, beserta `meleset`-nya dari kotak Tesseract
   (rata-rata, piksel). null juga bila potongannya bukan satu-satu huruf: satu huruf pecah dua
   sementara dua huruf lain menempel, jadi banyaknya kebetulan sama tetapi urutannya bergeser.
   Tandanya huruf atau tanda baca yang terlalu lebar, angka yang jauh lebih sempit daripada angka lain di kata
   itu, atau O / 0 yang tinggal separuh. */
function ocrPotongDugaan({ abu, w }, kotak, gelap, dugaan) {
  const dapat = ocrPotongHuruf(gelap, dugaan.t.length);
  if (!dapat) return null;
  const { ambang } = dapat;
  const potong = dapat.potong.map(([dari, sampai]) => ({ x0: kotak.x0 + dari, x1: kotak.x0 + sampai }));
  const lebar = (pola) => potong.filter((s, i) => pola.test(dugaan.t[i])).map(ocrLebar);
  const melebihi = (pola, kali) => lebar(pola).some((n) => n > kali * kotak.tinggi);
  if (melebihi(/[WM]/, 1.5) || melebihi(/[^WM]/, 1.25) || melebihi(/[-.,:;'"]/, 0.55)) return null;
  const angka = lebar(/[2-9]/), bulat = lebar(/[O0]/);
  const biasa = ocrTengah(angka.length ? angka : bulat);
  if (angka.some((n) => n < 0.6 * biasa || n > Math.min(1.5 * biasa, 0.95 * kotak.tinggi))) return null;
  if (bulat.some((n) => n < 0.6 * biasa || n > 1.85 * biasa)) return null;
  // O dan 0 punya dinding kiri dan kanan di tengah tingginya; separuh O hanya satu: "(" atau ")"
  const tengah = (kotak.y0 + kotak.y1) >> 1, jeda = Math.round((kotak.y1 - kotak.y0) / 10);
  const berdinding = (dari, sampai) => {
    for (let y = tengah - jeda; y <= tengah + jeda; y++) for (let x = dari; x < sampai; x++) if (abu[y * w + x] <= ambang) return true;
    return false;
  };
  const utuh = ({ x0, x1 }) => berdinding(x0, x0 + Math.ceil((x1 - x0) / 3)) && berdinding(x1 - Math.ceil((x1 - x0) / 3), x1);
  if (potong.some((s, i) => /[O0]/.test(dugaan.t[i]) && !utuh(s))) return null;
  const meleset = potong.reduce((n, s, i) => n + Math.abs(s.x0 + s.x1 - dugaan.huruf[i].x0 - dugaan.huruf[i].x1) / 2, 0) / potong.length;
  return meleset > 0.18 * kotak.tinggi ? null : { ambang, potong, meleset };
}

/* Satu huruf bulat yang ditulis DUA KALI ("P0O16921" untuk "PO16921", "FGLOQS" untuk
   "FGLQS"). Kelihatan dari kotaknya: sepasang O / 0 / Q yang bersama-sama lebih sempit daripada
   dua angka, atau satu yang sebagian besar tertutup kotak tetangganya; yang palsu yang lebih
   sempit. Hasilnya nomor huruf yang dicurigai, -1 = tidak ada. Kotak saja belum bukti
   ("JKTO001528" yang benar pun kadang begitu): ocrUkurKata membuangnya hanya bila tintanya
   memang kurang satu huruf. */
const ocrBulat = (huruf) => /^[O0Q]$/.test(huruf || "");
function ocrKembarO(k, lebarAngka) {
  let pilih = -1, terburuk = 0;
  k.huruf.forEach((s, i) => {
    if (!ocrBulat(k.t[i])) return;
    const sebelah = [i - 1, i + 1].filter((n) => k.huruf[n]);
    const bulat = sebelah.filter((n) => ocrBulat(k.t[n])).map((n) => k.huruf[n]);
    if (!bulat.some((x) => ocrLebar(x) >= ocrLebar(s))) return;
    const berdua = Math.min(...bulat.map((x) => Math.max(x.x1, s.x1) - Math.min(x.x0, s.x0)));
    const tertutup = sebelah.reduce((n, j) => n + Math.max(0, Math.min(k.huruf[j].x1, s.x1) - Math.max(k.huruf[j].x0, s.x0)), 0) / ocrLebar(s);
    const curiga = Math.max(tertutup, (1.75 * lebarAngka) / berdua - 0.4);
    if (curiga >= 0.6 && curiga > terburuk) { pilih = i; terburuk = curiga; }
  });
  return pilih;
}

/* Letak & tinggi huruf-huruf sebuah kata. `pasti` = potongan tintanya (atau null), `kira` =
   kotak Tesseract yang bisa meleset beberapa piksel. Huruf O yang ditulis dua kali dibuang
   dari kata itu di sini. */
function ocrUkurKata(hal, k) {
  const kotak = ocrKotakKata(hal, k);
  if (!kotak) return null;
  const { y0, tinggi } = kotak;

  // Dugaan isinya: seperti terbaca, lalu tanpa satu atau dua huruf yang dicurigai kembar
  const lebarAngka = ocrTengah(k.huruf.filter((s, i) => /[2-9]/.test(k.t[i])).map(ocrLebar)) || 0.65 * tinggi;
  const dugaan = [{ t: k.t, huruf: k.huruf }];
  for (let kini = dugaan[0], i; dugaan.length < 3 && (i = ocrKembarO(kini, lebarAngka)) >= 0;) {
    const buang = i;
    kini = { t: kini.t.slice(0, buang) + kini.t.slice(buang + 1), huruf: kini.huruf.filter((s, n) => n !== buang) };
    dugaan.push(kini);
  }

  // Yang potongannya paling pas; membuang huruf dan memisahkan huruf yang bersentuhan ada harganya
  let terbaik = null;
  for (let sentuh = 0; sentuh <= OCR_O_SENTUH && !(terbaik && terbaik.harga < 0.08 * tinggi); sentuh++) {
    const gelap = ocrGelapLajur(hal, kotak, sentuh);
    dugaan.forEach((isi, dibuang) => {
      const dapat = ocrPotongDugaan(hal, kotak, gelap, isi);
      const harga = dapat && dapat.meleset + (0.05 * dibuang + 0.03 * sentuh) * tinggi;
      if (dapat && (!terbaik || harga < terbaik.harga)) terbaik = Object.assign(dapat, { harga, isi });
    });
  }
  let pasti = null;
  if (terbaik) {
    Object.assign(k, terbaik.isi);
    const batas = Math.max(kotak.ambang, terbaik.ambang);
    pasti = terbaik.potong.map(({ x0, x1 }) => {
      const s = { x0, x1, y0, y1: kotak.y1 };
      while (s.y1 - s.y0 > 1 && !ocrBarisTinta(hal, s.y0, x0, x1, batas)) s.y0++;
      while (s.y1 - s.y0 > 1 && !ocrBarisTinta(hal, s.y1 - 1, x0, x1, batas)) s.y1--;
      return s;
    });
  } else if (dugaan.length > 1) {
    // Hurufnya tidak terpisah: kembar bila deretan huruf bulatnya tidak cukup lebar untuk angka sebanyak itu
    const letak = k.huruf.findIndex((s) => !dugaan[1].huruf.includes(s));
    let awal = letak, akhir = letak;
    while (ocrBulat(k.t[awal - 1])) awal--;
    while (ocrBulat(k.t[akhir + 1])) akhir++;
    const deret = k.huruf.slice(awal, akhir + 1);
    // kotak angkanya sendiri bisa kelebaran (dua angka dalam satu kotak), jadi dibatasi lebar yang wajar
    const muat = 0.85 * deret.length * Math.min(lebarAngka, 0.62 * tinggi);
    if (Math.max(...deret.map((s) => s.x1)) - Math.min(...deret.map((s) => s.x0)) < muat) Object.assign(k, dugaan[1]);
  }

  const kira = k.huruf.map((s) => ({ x0: s.x0, x1: s.x1, y0, y1: y0 + tinggi }));
  // Kotak yang ikut menutupi huruf sebelahnya: yang lebih lebar dipotong di batas tetangganya
  for (let i = 1; i < kira.length; i++) {
    const kiri = kira[i - 1], kanan = kira[i];
    if (kiri.x1 - kanan.x0 < 0.25 * Math.min(ocrLebar(kiri), ocrLebar(kanan))) continue;
    if (ocrLebar(kanan) > ocrLebar(kiri)) kanan.x0 = kiri.x1;
    else kiri.x1 = kanan.x0;
  }
  const besar = (pasti || []).filter((s, i) => /[A-Z0-9]/.test(k.t[i])).map((s) => s.y1 - s.y0);
  return { pasti, kira, tinggi: besar.length ? ocrTengah(besar) : tinggi };
}

/* ---------- membandingkan bentuk ---------- */

/* Gambar huruf di kotak s, diskalakan sehingga huruf setinggi `tinggi` jadi OCR_O_TINGGI,
   dengan `sisi` lajur tambahan di kiri & kanan dan satu baris tambahan di atas & bawah (ruang
   untuk menggesernya, ocrMiripContoh). Nilainya kegelapan 0-1. */
function ocrKisiHuruf({ abu, w, h }, s, tinggi, sisi) {
  const cx = (s.x0 + s.x1) / 2, atas = (s.y0 + s.y1 - tinggi) / 2;
  const skala = tinggi / OCR_O_TINGGI;
  const l = OCR_O_KISI_L + 2 * sisi, n = OCR_O_KISI_T + 2;
  const kisi = new Float32Array(l * n);
  for (let j = 0; j < n; j++) {
    const fy = atas + (j - 2.5) * skala - 0.5, iy = Math.floor(fy), dy = fy - iy;
    if (iy < 0 || iy + 1 >= h) continue;
    for (let i = 0; i < l; i++) {
      const fx = cx + (i + 0.5 - l / 2) * skala - 0.5, ix = Math.floor(fx), dx = fx - ix;
      if (ix < 0 || ix + 1 >= w) continue;
      const o = iy * w + ix;
      kisi[j * l + i] = 1 - ((abu[o] * (1 - dx) + abu[o + 1] * dx) * (1 - dy) + (abu[o + w] * (1 - dx) + abu[o + w + 1] * dx) * dy) / 255;
    }
  }
  return kisi;
}

/* Kemiripan (korelasi -1..1) huruf di kisi dengan contoh nol dan contoh O, [nol, o], pada
   pergeseran -sisi..sisi mendatar & -1..1 tegak yang paling pas. Keduanya diukur di letak dan
   bidang yang sama, jadi selisihnya hanya berasal dari bagian yang memang berbeda. */
function ocrMiripContoh(kisi, sisi, c) {
  const l = OCR_O_KISI_L + 2 * sisi;
  let terbaik = [-1, -1];
  for (let dx = -sisi; dx <= sisi; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      let n = 0, jumlah = 0, kuadrat = 0, nol = 0, o = 0;
      for (let j = 0; j < OCR_O_KISI_T; j++) {
        const p = (j + dy + 1) * l + sisi + dx, q = j * OCR_O_KISI_L;
        for (let i = c.kiri; i <= c.kanan; i++) {
          const v = kisi[p + i];
          n++; jumlah += v; kuadrat += v * v; nol += v * c.nol.gambar[q + i]; o += v * c.o.gambar[q + i];
        }
      }
      // gambar contohnya sudah berjumlah 0 & bernorma 1 (ocrGambarContoh)
      const ragam = Math.sqrt(kuadrat - (jumlah * jumlah) / n), geser = 0.004 * Math.abs(dx);
      if (ragam > 0 && Math.max(nol, o) / ragam - geser > Math.max(...terbaik)) terbaik = [nol / ragam - geser, o / ragam - geser];
    }
  }
  return terbaik;
}

/* Melengkapi pasangan contoh c = { nol, o } dengan rata-rata gambarnya, dan selisih kemiripan
   contohnya sendiri (bedaNol, bedaO): seberapa jauh O dan 0 berbeda pada huruf halaman ini */
function ocrGambarContoh(hal, c) {
  if (c.nol.gambar) return c;
  const separuh = (Math.max(c.nol.lebar, c.o.lebar) * OCR_O_TINGGI) / 2 + 0.8;
  c.kiri = Math.max(0, Math.floor(OCR_O_KISI_L / 2 - separuh));
  c.kanan = Math.min(OCR_O_KISI_L, Math.ceil(OCR_O_KISI_L / 2 + separuh)) - 1;
  const kisiDari = (x) => x.kisi || (x.kisi = ocrKisiHuruf(hal, x.s, x.tinggi, 1));
  const tiap = (fn) => { for (let j = 0; j < OCR_O_KISI_T; j++) for (let i = c.kiri; i <= c.kanan; i++) fn(j * OCR_O_KISI_L + i, (j + 1) * (OCR_O_KISI_L + 2) + i + 1); };
  [c.nol, c.o].forEach((jenis) => {
    const gambar = new Float32Array(OCR_O_KISI_L * OCR_O_KISI_T);
    let jumlah = 0, kuadrat = 0;
    jenis.daftar.forEach((x) => { const kisi = kisiDari(x); tiap((p, q) => { gambar[p] += kisi[q]; jumlah += kisi[q]; }); });
    const rata = jumlah / (OCR_O_KISI_T * (c.kanan - c.kiri + 1));
    tiap((p) => { gambar[p] -= rata; kuadrat += gambar[p] * gambar[p]; });
    const norma = Math.sqrt(kuadrat) || 1;
    tiap((p) => { gambar[p] /= norma; });
    jenis.gambar = gambar;
  });
  const beda = (jenis) => ocrTengah(jenis.daftar.slice(0, 9).map((x) => {
    const [nol, o] = ocrMiripContoh(kisiDari(x), 1, c);
    return o - nol;
  }));
  c.bedaNol = beda(c.nol);
  c.bedaO = beda(c.o);
  return c;
}

/* ---------- memutuskan ----------
   Nilainya: 0 = persis angka nol, 1 = persis huruf O; null = tidak terukur */

function ocrNilaiLebar(s, c) {
  const beda = c.o.lebar - c.nol.lebar;
  if (!s || beda * (s.y1 - s.y0) < OCR_O_BEDA_LEBAR) return null;
  const nilai = (ocrLebar(s) / (s.y1 - s.y0) - c.nol.lebar) / beda;
  // di luar rentang ini belum jelas, atau potongannya bukan satu huruf utuh
  return Math.abs(nilai) <= 0.25 || Math.abs(nilai - 1) <= 0.25 ? nilai : null;
}

function ocrNilaiBentuk(hal, u, i, c) {
  ocrGambarContoh(hal, c);
  if (c.bedaO - c.bedaNol < 0.02) return null;
  const cocok = (s, sisi) => ocrMiripContoh(ocrKisiHuruf(hal, s, Math.min(1.12 * u.tinggi, Math.max(0.88 * u.tinggi, s.y1 - s.y0)), sisi), sisi, c);
  let mirip = u.pasti ? cocok(u.pasti[i], 2) : [-1, -1];
  if (Math.max(...mirip) < 0.75) {
    const kira = cocok(u.kira[i], OCR_O_GESER);
    if (Math.max(...kira) > Math.max(...mirip)) mirip = kira;
  }
  return Math.max(...mirip) < 0.6 ? null : { nilai: (mirip[1] - mirip[0] - c.bedaNol) / (c.bedaO - c.bedaNol), miripO: mirip[1] };
}

/* Memeriksa semua pembacaan satu halaman; isi kata yang keliru diperbaiki di tempat.
   bacaan = [kata[]] dengan `huruf` = kotak tiap hurufnya (ocrKataDariBlocks) */
function ocrPastikanO(bacaan, pra) {
  const hal = { abu: pra.gs || pra.bw, w: pra.w, h: pra.h };
  const ukuran = new Map();
  const ukur = (k) => {
    if (!ukuran.has(k)) ukuran.set(k, ocrUkurKata(hal, k));
    return ukuran.get(k);
  };

  // Contoh yang pasti, dari pembacaan utama; nol juga dari yang diapit angka ("WLSO26104282")
  const pasti = { 0: [], O: [] };
  bacaan[0].forEach((k) => {
    if (!k.huruf) return;
    const uang = OCR_RE_PASTI_NOL.test(k.t), kata = ocrPastiHurufO(k.t);
    if (!uang && !kata && !/[1-9]0[1-9]/.test(k.t)) return;
    const u = ukur(k);
    if (!u || !u.pasti) return;
    u.pasti.forEach((s, i) => {
      const huruf = k.t[i], tinggi = s.y1 - s.y0, lebar = ocrLebar(s) / tinggi;
      const yakin = huruf === "O" ? kata : huruf === "0" && (uang || (/[1-9]/.test(k.t[i - 1] || "") && /[1-9]/.test(k.t[i + 1] || "")));
      if (yakin && Math.abs(tinggi - u.tinggi) <= 0.15 * u.tinggi && tinggi >= 9 && lebar > 0.35 && lebar < 1.5) pasti[huruf].push({ s, tinggi, lebar });
    });
  });
  if (!pasti.O.length || !pasti[0].length) return;

  /* Pasangan contoh untuk huruf setinggi `tinggi` di sekitar y: yang setinggi dan paling dekat,
     sebab label, nomor, dan tabel satu invoice bisa berhuruf lain */
  const pilihan = new Map();
  const contoh = (tinggi, y) => {
    const susun = (jenis) => {
      const setinggi = pasti[jenis].filter((x) => Math.abs(x.tinggi - tinggi) <= 0.12 * tinggi);
      const daftar = setinggi.length < 3
        ? pasti[jenis].slice().sort((a, b) => Math.abs(a.tinggi - tinggi) - Math.abs(b.tinggi - tinggi)).slice(0, 8)
        : setinggi.sort((a, b) => Math.abs(a.s.y0 - y) - Math.abs(b.s.y0 - y)).slice(0, 16);
      const lebar = ocrTengah(daftar.map((x) => x.lebar));
      return { lebar, daftar: daftar.filter((x) => Math.abs(x.lebar - lebar) <= 0.12 * lebar) };
    };
    const kunci = tinggi + "/" + Math.round(y / 150);
    if (!pilihan.has(kunci)) pilihan.set(kunci, { nol: susun("0"), o: susun("O") });
    return pilihan.get(kunci);
  };

  // Ketiga pembacaan memuat kata yang sama di tempat yang sama: cukup diperiksa sekali
  const sudah = new Map();
  bacaan.forEach((kata) => kata.forEach((k) => {
    if (!k.huruf || OCR_RE_PASTI_NOL.test(k.t)) return;
    const angkaMurni = /^0\d{3,}$/.test(k.t);
    if (!angkaMurni && !(/[A-Z]/.test(k.t) && /\d|OO/.test(k.t))) return;
    const kunci = [k.t, Math.round(k.huruf[0].x0 / 6), Math.round(k.huruf[0].y0 / 6)].join("|");
    if (sudah.has(kunci)) { k.t = sudah.get(kunci); return; }
    const u = ukur(k);
    if (!u) return;
    const c = contoh(u.tinggi, u.kira[0].y0);
    const isi = [...k.t];
    isi.forEach((asal, i) => {
      if (!/[O0]/.test(asal) || (angkaMurni && i)) return;
      const lebar = ocrNilaiLebar(u.pasti && u.pasti[i], c);
      if (angkaMurni) {
        const bentuk = lebar !== null && lebar < 0.5 ? null : ocrNilaiBentuk(hal, u, i, c);
        if (bentuk && bentuk.miripO >= 0.85 && bentuk.nilai >= (lebar === null ? 0.7 : 0.45)) isi[i] = "O";
        return;
      }
      const bentuk = lebar === null ? ocrNilaiBentuk(hal, u, i, c) : null;
      if (lebar === null && !bentuk) return;
      /* Yang setengah-setengah condong ke tetangganya: di deretan angka ke nol, di deretan huruf
         ke O. Yang tepat di batasnya tetap seperti terbaca. */
      const kiri = isi[i - 1] || "", kanan = isi[i + 1] || "";
      const batas = /\d/.test(kiri) && !/[A-Z]/.test(kanan) ? 0.7 : /^[A-Z]?$/.test(kiri) && /[A-Z]/.test(kanan) ? 0.35 : 0.5;
      const nilai = bentuk ? bentuk.nilai : lebar;
      if (Math.abs(nilai - batas) > 0.06) isi[i] = nilai > batas ? "O" : "0";
    });
    k.t = isi.join("");
    sudah.set(kunci, k.t);
  }));
}
