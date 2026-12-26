"use strict";

/* ==================================================================
   LAPORAN BERAT MOLD -- HITUNGAN & PEMERIKSAAN (tanpa DOM)

   Bacaan tiap kotak datang sebagai beberapa kemungkinan beserta
   peluangnya (js/import/laporan-berat.js). Di sini:
     1. dipilih angka tiap kotak, dibantu hitungannya -- delapan sektor
        TREAD yang jumlahnya persis sama dengan Total-nya hampir pasti
        terbaca benar semua;
     2. ditandai yang perlu dicek mata;
     3. tiap total dihitung ulang dan yang salah hitung ditunjukkan;
     4. laporannya dicocokkan ke box di invoice.

   HITUNGAN TIDAK BOLEH MENUTUPI KESALAHAN. Laporannya dihitung tangan dan
   totalnya memang sering salah, jadi bacaan yang jelas tidak pernah
   diganti supaya jumlahnya cocok: angka yang jelas dipertahankan dan
   totalnya yang disorot. Hanya angka yang bentuknya memang meragukan
   yang dipilih lewat hitungan -- dan tetap ditandai untuk dicek.
================================================================== */

const LBR_SEKTOR = Array.from({ length: 10 }, (_, i) => "tread" + (i + 1));
// Berat satu box: semua yang dijumlahkan ke "Berat total mold"
const LBR_POKOK = [...LBR_SEKTOR, "sideTop", "sideBottom", "brTop", "brBottom", "box", "claddle"];
const LBR_TAMBAHAN = ["brTambahan", "boxTambahan"];
const LBR_KELOMPOK = [
  { total: "treadTotal", bagian: LBR_SEKTOR },
  { total: "sideTotal", bagian: ["sideTop", "sideBottom"] },
  { total: "brTotal", bagian: ["brTop", "brBottom"] },
  { total: "totalTanpa", bagian: LBR_POKOK },
  { total: "brTambahanTotal", bagian: LBR_TAMBAHAN },
  { total: "total", bagian: [...LBR_POKOK, ...LBR_TAMBAHAN] },
];
// Total yang selalu ditulis; yang lain biasa dicoret bila bagiannya hanya satu
const LBR_WAJIB = ["treadTotal", "sideTotal", "total"];
// Bagian yang subtotalnya ditulis di laporan: dipakai menelusuri kesalahan yang terbawa
const LBR_SUBTOTAL = { treadTotal: LBR_SEKTOR, sideTotal: ["sideTop", "sideBottom"], brTotal: ["brTop", "brBottom"] };

/* Nama kotak untuk pesan & label */
function LBR_NAMA(k) {
  const sektor = /^tread(\d+)$/.exec(k);
  if (sektor) return tt(`TREAD sektor ${sektor[1]}`, `TREAD sector ${sektor[1]}`);
  return {
    treadTotal: tt("Total TREAD", "TREAD total"), sideTop: "SIDE TOP", sideBottom: "SIDE BOTTOM", sideTotal: tt("Total SIDE", "SIDE total"),
    brTop: "BEADRING TOP", brBottom: "BEADRING BOTTOM", brTotal: tt("Total berat beadring", "Beadring total"), box: tt("Berat BOX", "BOX weight"), claddle: tt("Berat CLADDLE", "CLADDLE weight"),
    totalTanpa: tt("Berat total mold (tidak termasuk beadring tambahan)", "Mold total (without extra beadring)"),
    brTambahanJumlah: tt("Jumlah beadring tambahan", "Number of extra beadrings"), brTambahan: tt("Berat beadring tambahan", "Extra beadring weight"), boxTambahan: tt("Berat boxing tambahan", "Extra boxing weight"),
    brTambahanTotal: tt("Berat total beadring tambahan", "Extra beadring total"), total: tt("Berat total mold", "Mold total weight"),
  }[k] || k;
}

const lbrSen = (v) => Math.round(v * 100);
const LBR_NIHIL = "–";

// Isi kotak -> sen (0 bila kosong / nihil), NaN bila tidak terbaca
function lbrNilaiSen(teks) {
  const s = String(teks == null ? "" : teks).trim();
  if (!s || /^[-–—#]+$/.test(s)) return 0;
  const v = npAngka(s);
  return v == null ? 0 : lbrSen(v);
}
const lbrAdaIsi = (teks) => /\d/.test(String(teks == null ? "" : teks));

// Angka dalam bentuk kotaknya: TREAD, BEADRING & total dua desimal; SIDE & BOX bulat bila bulat
function lbrTulis(sen, k) {
  const bulat = sen % 100 === 0 && !["desimal", "total"].includes(LB_BENTUK[k]);
  return bulat ? String(sen / 100) : (sen / 100).toFixed(2);
}

/* ------------------------------------------------------------------
   MEMILIH ANGKA TIAP KOTAK
------------------------------------------------------------------ */

// Peluang di bawah ini = perlu dicek: biasanya; bila dibenarkan hitungannya; bila totalnya justru tidak cocok
const LBR_JELAS = 0.9, LBR_DIBENARKAN = 0.4, LBR_CURIGA = 0.97;
const LBR_SETARA = 0.25; // peluangnya terhadap bacaan teratas: cukup setara untuk dipilih lewat hitungan
const LBR_TERPIKIR = 0.004; // cukup mungkin untuk DITAWARKAN sebagai saran, tidak untuk dipakai

/* Berat antarsektor satu ban hampir sama (selisih beberapa persen): bacaan
   yang jauh dari sektor lainnya diturunkan peluangnya. */
function lbrSerupaSektor(kotak) {
  const teratas = LBR_SEKTOR.map((k) => (kotak[k] && kotak[k][0] ? kotak[k][0].nilai : null)).filter((v) => v != null).sort((a, b) => a - b);
  if (teratas.length < 4) return;
  const tengah = teratas[teratas.length >> 1];
  LBR_SEKTOR.forEach((k) => {
    const c = kotak[k];
    if (!c || !c.length || !tengah) return;
    const isi = () => c.reduce((a, x) => a + x.peluang, 0), semula = isi();
    c.forEach((x) => {
      const beda = x.nilai == null ? 0 : Math.abs(x.nilai - tengah) / tengah;
      if (beda > 0.35) x.peluang *= 0.03;
      else if (beda > 0.2) x.peluang *= 0.3;
    });
    const s = semula / (isi() || 1);
    c.forEach((x) => (x.peluang *= s));
    c.sort((a, b) => b.peluang - a.peluang);
  });
}

/* Semua jumlah (sen) yang mungkin dari calon bacaan kotak-kotak `bagian`:
   Map(jumlah -> { rasio, pilih }) -- rasio = peluangnya terhadap bacaan
   teratas semuanya, pilih = rantai { k, nilai, sebelum }. */
function lbrGabungan(kotak, bagian) {
  let peta = new Map([[0, { rasio: 1, pilih: null }]]);
  for (const k of bagian) {
    const c = kotak[k] && kotak[k].length ? kotak[k] : [{ nilai: null, peluang: 1 }];
    const baru = new Map();
    peta.forEach((x, jumlah) => {
      c.slice(0, 4).forEach((y) => {
        const rasio = (x.rasio * y.peluang) / c[0].peluang;
        if (rasio < LBR_TERPIKIR) return;
        const j = jumlah + lbrSen(y.nilai || 0), ada = baru.get(j);
        if (!ada || ada.rasio < rasio) baru.set(j, { rasio, pilih: { k, nilai: y.nilai, sebelum: x.pilih } });
      });
    });
    peta = baru;
  }
  return peta;
}

/* Bacaan satu halaman -> { isi: { kotak: teks }, ragu: { kotak: saran | "" } }.
   saran = bacaan lain yang membuat jumlahnya cocok. */
function lbrPilihIsi(kotak) {
  lbrSerupaSektor(kotak);
  const pilih = {}, ragu = {}, benar = new Set(), curiga = new Set();
  Object.keys(kotak).forEach((k) => (pilih[k] = kotak[k].length ? kotak[k][0].nilai : undefined));
  const calon = (k) => kotak[k] || [];
  const jumlah = (bagian) => bagian.reduce((s, k) => s + lbrSen(pilih[k] || 0), 0);
  const tulis = (k, v) => (v == null ? LBR_NIHIL : lbrTulis(lbrSen(v), k));

  /* Satu total terhadap bagiannya; `terbawa` (opsional) = jumlah yang memakai
     subtotal seperti TERTULIS -- subtotal yang salah hitung ikut terbawa ke
     total besar. Hasil: "cocok", "terbawa", "beda", atau "" (totalnya tidak diisi). */
  const cocokkan = (total, bagian, terbawa) => {
    const daftar = calon(total).filter((c) => c.nilai != null);
    if (!daftar.length) return "";
    const atas = daftar[0].peluang, terima = [jumlah(bagian), terbawa];
    // Totalnya sendiri yang meragukan: bacaan yang sama dengan jumlahnya dipakai
    const sama = daftar.find((c) => terima.includes(lbrSen(c.nilai)));
    if (sama && sama.peluang >= LBR_SETARA * atas) {
      pilih[total] = sama.nilai;
      return lbrSen(sama.nilai) === terima[0] ? "cocok" : "terbawa";
    }
    // Bacaan lain -- totalnya, bagiannya, atau keduanya -- yang jumlahnya cocok
    const gabungan = lbrGabungan(kotak, bagian);
    let ganti = sama ? { rasio: sama.peluang / atas, nilai: sama.nilai, pilih: null } : { rasio: 0 };
    daftar.forEach((c) => {
      const g = gabungan.get(lbrSen(c.nilai)), rasio = g ? (g.rasio * c.peluang) / atas : 0;
      if (rasio > ganti.rasio) ganti = { rasio, nilai: c.nilai, pilih: g.pilih };
    });
    if (ganti.rasio < LBR_TERPIKIR) return "beda";
    const pakai = ganti.rasio >= LBR_SETARA;
    const tukar = (k, v) => {
      if (lbrSen(v || 0) === lbrSen(pilih[k] || 0)) return;
      ragu[k] = tulis(k, pakai ? pilih[k] : v);
      if (pakai) pilih[k] = v;
    };
    tukar(total, ganti.nilai);
    for (let p = ganti.pilih; p; p = p.sebelum) tukar(p.k, p.nilai);
    return pakai ? "cocok" : "beda";
  };
  const catat = (hasil, daftar) => daftar.forEach((k) => hasil && (hasil === "beda" ? curiga : benar).add(k));
  Object.keys(LBR_SUBTOTAL).forEach((total) => catat(cocokkan(total, LBR_SUBTOTAL[total]), [total, ...LBR_SUBTOTAL[total]]));
  const semua = [...LBR_POKOK, ...LBR_TAMBAHAN];
  const terbawa = Object.keys(LBR_SUBTOTAL).reduce((s, total) => (pilih[total] ? s + lbrSen(pilih[total]) - jumlah(LBR_SUBTOTAL[total]) : s), jumlah(semua));
  const besar = cocokkan("total", semua, terbawa);
  catat(besar, ["total", "box", "claddle", ...LBR_TAMBAHAN, ...(besar === "beda" ? [] : Object.keys(LBR_SUBTOTAL)), ...(besar === "cocok" ? semua : [])]);
  if (besar === "cocok") {
    // Jumlah semuanya cocok tetapi satu subtotalnya tidak: bisa salah hitung, bisa juga salah baca -- dicek mata
    Object.keys(LBR_SUBTOTAL).forEach((total) => {
      const j = jumlah(LBR_SUBTOTAL[total]);
      if (pilih[total] && lbrSen(pilih[total]) !== j && !(total in ragu)) ragu[total] = lbrTulis(j, total);
    });
  }

  const isi = {};
  Object.keys(kotak).forEach((k) => {
    isi[k] = pilih[k] === undefined ? "" : tulis(k, pilih[k]);
    const c = calon(k), p = c.length ? (c.find((x) => x.nilai === pilih[k]) || c[0]).peluang : 1;
    if (!(k in ragu) && p < (benar.has(k) ? LBR_DIBENARKAN : curiga.has(k) ? LBR_CURIGA : LBR_JELAS)) ragu[k] = "";
  });
  return { isi, ragu };
}

/* ------------------------------------------------------------------
   MEMERIKSA TOTAL (dihitung ulang tiap kali kotaknya diubah)
------------------------------------------------------------------ */

/* { salah: { kotak: angka yang benar } (salah hitung, atau LBR_WAJIB yang tidak diisi),
     jumlah: { tread, side, br, box, total } (sen), rusak: [kotak tak terbaca] } */
function lbrPeriksaTotal(isi) {
  const sen = (k) => lbrNilaiSen(isi[k]);
  const rusak = Object.keys(isi).filter((k) => Number.isNaN(sen(k)));
  const hitung = (bagian) => bagian.reduce((s, k) => s + (sen(k) || 0), 0);
  const salah = {};
  LBR_KELOMPOK.forEach(({ total, bagian }) => {
    const benar = hitung(bagian);
    if (rusak.includes(total)) return;
    if (lbrAdaIsi(isi[total]) ? sen(total) !== benar : benar && LBR_WAJIB.includes(total)) salah[total] = lbrTulis(benar, total);
  });
  return {
    salah, rusak,
    jumlah: { tread: hitung(LBR_SEKTOR), side: hitung(["sideTop", "sideBottom"]), br: hitung(["brTop", "brBottom", "brTambahan"]), box: hitung(["box", "claddle", "boxTambahan"]), total: hitung([...LBR_POKOK, ...LBR_TAMBAHAN]) },
  };
}

/* Sektor TREAD yang beratnya jauh dari sektor lainnya: satu ban dibagi rata,
   jadi selisih seperempat berat berarti salah tulis (9.18 ditulis 99.18). */
function lbrSektorJauh(isi) {
  const ada = LBR_SEKTOR.filter((k) => lbrNilaiSen(isi[k]) > 0), nilai = ada.map((k) => lbrNilaiSen(isi[k])).sort((a, b) => a - b), tengah = nilai[nilai.length >> 1];
  return ada.length < 4 ? [] : ada.filter((k) => Math.abs(lbrNilaiSen(isi[k]) - tengah) > 0.25 * tengah);
}

/* Isi laporan -> isian tabel berat per box. Rinciannya ikut (9.45+9.44+...,
   69+85), jadi asal angkanya tetap terlihat di tabel. B/R = beadring terpasang
   + tambahan, BOX = box + claddle + box tambahan: GW-nya sama dengan "Berat
   total mold" di laporan. */
function lbrIsianBox(isi) {
  const rumus = (bagian) => bagian.filter((k) => lbrAdaIsi(isi[k])).map((k) => String(isi[k]).trim().replace(",", ".").replace(/\s*kg$/i, "")).join("+");
  return { tread: rumus(LBR_SEKTOR), side: rumus(["sideTop", "sideBottom"]), br: rumus(["brTop", "brBottom", "brTambahan"]), box: rumus(["box", "claddle", "boxTambahan"]) };
}

/* ------------------------------------------------------------------
   MENCOCOKKAN LAPORAN KE BOX
------------------------------------------------------------------ */

/* Skor box = log-peluang, relatif terhadap bacaan bebasnya: 0 = persis yang
   terbaca. Satu karakter yang jelas-jelas lain (S02 lawan S03) bernilai -8 ke
   bawah; tulisan yang susah dibaca bisa sampai sekitar -6. */
const LBR_BOX_MIN = -8; // di bawah ini: bukan box itu
const LBR_BOX_JELAS = 4; // kurang cocok sejauh ini, atau kalah jauh sekecil ini dari box lain: dicek mata
/* halaman: [{ skor: [skor per box] }]. Hasil: [indeks box | -1] per halaman.
   Tiap laporan mengambil box yang paling cocok; dua laporan berebut satu box:
   yang punya pilihan lain hampir sebaik itu yang mengalah. */
function lbrPilihBox(halaman) {
  const hasil = halaman.map(() => -1), dipakai = new Map();
  const urut = halaman.map((h, i) => {
    const s = (h.skor || []).map((v, b) => ({ b, v })).sort((x, y) => y.v - x.v);
    return { i, s, beda: s.length > 1 ? s[0].v - s[1].v : Infinity };
  }).sort((a, b) => b.beda - a.beda);
  urut.forEach(({ i, s }) => {
    if (!s.length || s[0].v < LBR_BOX_MIN) return;
    const bebas = s.find((x) => !dipakai.has(x.b));
    const pilih = bebas && s[0].v - bebas.v < LBR_BOX_JELAS && bebas.v > LBR_BOX_MIN ? bebas : s[0];
    hasil[i] = pilih.b;
    dipakai.set(pilih.b, i);
  });
  return hasil;
}

// Box yang terpilih itu sudah pasti: cocok sendirinya, dan box lain jauh kalah cocok
function lbrBoxPasti(skor, box) {
  const lain = Math.max(-Infinity, ...skor.filter((v, b) => b !== box));
  return skor[box] > -LBR_BOX_JELAS && skor[box] - lain > LBR_BOX_JELAS;
}
