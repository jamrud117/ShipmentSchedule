"use strict";

/* ==================================================================
   NAME PLATE & BERAT PER BOX -- CIPL KUMHO

   Buku kerja CIPL Kumho (Excel) punya tabel bantu di samping Packing
   List, satu baris per box:

     Carton No. | Pattern | Size | Mold No | Tread | Side | B/R | BOX |
     N/W | GW | FINISHED DATE OF PRODUCTION

   dan lembar NAME PLATE yang dirakit dari tabel itu. Di aplikasi
   keduanya jadi satu halaman (#/nameplate/<id nomor invoice>,
   views/name-plate-view.js). Berkas ini memegang hitungannya, cetakan
   A4-nya, dan lembar Excel-nya -- satu model (npModel) untuk ketiganya,
   jadi angka di layar, di PL, di name plate, dan di Excel tidak bisa
   berbeda. (Cetakan name plate-nya kini A3 tegak -- lihat NP_UKURAN.)

   HITUNGAN (rumus lembar aslinya, U = Q+R+S, V = U+T):
     N/W = Tread + Side + B/R          GW = N/W + BOX
   Isian boleh berupa penjumlahan seperti sel Excel-nya ("126+127",
   "=16.73+16.32+..."): berat tread memang ditimbang per segmen. Isian
   kosong = 0 -- mold TREAD ONLY tidak punya Side & B/R -- tetapi baris
   yang Tread, Side & B/R-nya kosong semua BELUM punya berat (bukan 0 kg).

   PL DIBULATKAN PER BARANG (profil `beratPlBulat`, cipl-print.js): Net
   & Gross Wt. tiap barang = ROUND(berat per set x Qty, 0) dan TOTAL =
   jumlah angka bulat itu -- persis =ROUND(U32*F32,0) dan =SUM(H32:H55)
   di lembar aslinya. BUKAN total mentah yang dibulatkan: baris yang
   tercetak harus menjumlah tepat ke TOTAL di bawahnya (contoh nyata
   DDI - CRBM - XI - 073: total mentah 4.686,39 -> 4.686, sedangkan
   barisnya yang sudah bulat menjumlah 4.687).

   NAME PLATE = 4 COPY PER BOX (`sisi`, bisa diubah): satu di tiap sisi
   box; dicetak A3 TEGAK, 5 baris name plate per lembar (NP_UKURAN). Box per barang = kolom Kemasan barang itu -- aturan yang sama
   dengan "N PACKAGES" & DIMENSION di Packing List (ciplVnDimensi):
   barang tanpa jumlah kemasan ikut box barang di atasnya, dan jadwal
   yang sama sekali tidak mencatat jumlah kemasan = satu set satu box.
   Isi plate = lembar NAME PLATE aslinya: MODEL NAME (Pattern), PART
   NAME, MATERIAL, MAKER | DATE(Y/M/D), WEIGHT (N/W per set, dibulatkan),
   EDITION/CAV, TYPE (Size); di kanannya kotak Carton No. penanda box.

   DATA tersimpan di payload nomor invoice -- tanpa kolom database baru:
     payload.namePlate = {
       baris: [{ nama, marks, tread, side, br, box, tanggal }],  // per barang
       material, edisi, sisi,
     }
   `nama` = nama barang saat disimpan: urutan barang jadwal yang berubah
   tidak menukar berat antarbarang (npCocokkan). Isian ditulis apa adanya
   (rumusnya ikut), supaya bisa diperiksa lagi segmen per segmen.
================================================================== */

// Isian bawaan -- sama dengan lembar NAME PLATE buku kerja CIPL Kumho
const NP_BAWAAN = { material: "AC7A, SS400", edisi: "1/1", sisi: 4 };
const NP_MAKER = "PT. DYNAMIC DESIGN INDONESIA";
const NP_SISI_MAKS = 8;
// Isian berat per baris (kg) & semua isian yang tersimpan
const NP_ISIAN_BERAT = ["tread", "side", "br", "box"];
const NP_ISIAN = NP_ISIAN_BERAT.concat(["tanggal"]);

/* CELAH TIPIS (19 Des 2026): antar plate diberi jarak SEDIKIT seperti
   lembar NAME PLATE buku kerja contoh pengguna (dua baris 2,1 pt = 4,2 pt
   ~ 1,5 mm): `jarak` 1,5 mm di cetakan, `barisCelah` [2,1, 2,1] pt di
   Excel; tiap plate berbingkai sendiri. (18 Des 2026 sempat bersambung
   tanpa celah -- garis bersama, sekali potong; sebelum itu 5 mm.)
   UKURAN CETAK (mm) -- PERMINTAAN PENGGUNA (12 Des 2026): kertas A3 TEGAK
   297 x 420, margin 10 mm, LIMA BARIS name plate per lembar berjarak
   5 mm: (420 - 2 x 10 - 4 x 5) / 5 = 76 mm tinggi satu plate (4 baris x
   19 mm), selebar bidang cetak 277 mm. Plate diisi BERURUTAN lima per
   lembar -- copy satu box tetap berurutan, box berikutnya menyambung di
   lembar yang sama (lembar tidak lagi dikosongkan sisa per box). Kolom
   kiri : kanan tetap 98 : 60 lembar aslinya (171,8 | 105,2 mm). Kotak
   Carton No. ("C# 18-1 · 1/4") TIDAK dicetak.
   Sebelumnya: A3 mendatar, plate 400 x 65,5 mm, satu lembar per box
   (4 copy); sebelum itu A4 tegak, 8 plate per halaman. */
const NP_UKURAN = { lebar: 277, kiri: 277 * (98 / 158), kanan: 277 * (60 / 158), baris: 76 / 4, jarak: 1.5, pad: 6, margin: 10, kertasL: 297, kertasT: 420, hurufMaks: 30, hurufMin: 10 };
const NP_PER_HALAMAN = 5;
/* Lembar NAME PLATE di Excel CIPL (berkas yang dikirim bersama invoice):
   SATU plate per Carton No. (per barang), bukan 4 copy -- 4 copy hanya
   untuk cetakan name plate dari halamannya. Ukurannya bentuk lembar
   aslinya (A4, kiri 98 | kanan 60 mm, 8 per halaman). */
// barisCelah: tinggi (pt) baris kosong di antara dua plate -- persis lembar contohnya (2 x 2,1 pt)
const NP_UKURAN_XL = { kiri: 98, kanan: 60, baris: 7.5, barisCelah: [2.1, 2.1], margin: 10, perHalaman: 8 };

/* ---------------- PROFIL ---------------- */

// Profil pelanggan nomor invoice ini (CIPL_PROFIL, cipl-print.js)
function npProfilBaris(row, shipment) {
  const p = (row && row.payload) || {};
  return (typeof ciplProfil === "function" && ciplProfil(p.customer || (shipment && shipment.party))) || {};
}

/* Nomor invoice ini bisa punya name plate? (tombol di riwayat, halaman)
   SEMUA invoice export sejak 18 Des 2026 -- dulu hanya profil Kumho
   (`namePlate`). Ikut dicetak bersama CIPL & Excel bila tabel beratnya
   diisi dan sakelar Name Plate di Pengaturan Cetak CIPL On (cipl-atur.js). */
function npBolehDibuat(row) {
  if (!row) return false;
  return typeof ciplBolehCetak === "function" ? ciplBolehCetak(row) : true;
}
// Sakelar Name Plate / Name Plate 2 di Pengaturan Cetak CIPL (bawaan On)
const npAturOn = (row, kunci) => typeof ciplAtur !== "function" || !!ciplAtur(row)[kunci];

/* ---------------- ANGKA ---------------- */

/* Satu angka dari ketikan / tempelan Excel:
     "132.49"    titik desimal (bentuk aplikasi & Excel berbahasa Inggris)
     "132,49"    koma desimal (Excel berbahasa Indonesia) -- koma yang
                 diikuti 1-2 angka tidak mungkin pemisah ribuan
     "1,250"     koma ribuan
     "1.234,56"  bentuk Eropa lengkap */
function npAngkaPotong(tok) {
  const s = String(tok);
  if (/^\d{1,3}(?:\.\d{3})+,\d+$/.test(s)) return s.replace(/\./g, "").replace(",", ".");
  if (/^\d+,\d{1,2}$/.test(s)) return s.replace(",", ".");
  return s.replace(/,/g, "");
}

/* Isian berat -> kg. "" -> null (belum diisi); yang tidak terbaca atau
   negatif -> NaN. Penjumlahan ala sel Excel boleh, dengan atau tanpa
   "=" -- dihitung pengurai bersama hitungRumus (ui/number-input.js),
   BUKAN eval(): isinya ketikan bebas. */
function npAngka(teks) {
  const s = String(teks == null ? "" : teks).trim().replace(/^=/, "").replace(/\s*kgs?\.?$/i, "").replace(/\s+/g, "");
  if (!s) return null;
  const rapi = s.replace(/\d[\d.,]*/g, npAngkaPotong);
  const v = typeof hitungRumus === "function" ? hitungRumus(rapi) : Number(rapi);
  return isFinite(v) && v >= 0 ? v : NaN;
}

// Isian yang berupa rumus (lebih dari satu angka): hasilnya ditampilkan di bawah kotaknya
const npAdaRumus = (teks) => /\d[^\d.,\s]+\d/.test(String(teks == null ? "" : teks).replace(/^\s*=/, "").replace(/\s+/g, ""));

/* ROUND(x, 0) Excel: setengah ke atas, tanpa sisa biner -- 16.73 + ...
   bisa jadi 220.49999999999997 padahal yang diketik menjumlah 220.5. */
const npBulat = (v) => Math.round(Number((Number(v) || 0).toFixed(6)));

// Angka berat di layar: dua desimal seperti tabel aslinya (424.49, 253.00)
const npAngkaTeks = (v) => (v == null || !isFinite(v) ? "" : angkaLokal(v, "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
// Angka bulat berpemisah ribuan (PL & total): 4,687
const npBulatTeks = (v) => (v == null || !isFinite(v) ? "" : angkaLokal(v, "en-US", { maximumFractionDigits: 0 }));

/* Hitungan satu baris dari isiannya. Hasil: tread/side/br/box (kg atau
   null), nw & gw (null = belum ada beratnya), salah = isian yang tidak
   terbaca. Isian Tread/Side/B/R yang salah membuat N/W tidak dihitung
   -- angka setengah jadi lebih berbahaya daripada kosong. */
function npHitung(isian) {
  const x = isian || {};
  const v = { salah: [] };
  NP_ISIAN_BERAT.forEach((k) => {
    const n = npAngka(x[k]);
    if (n != null && !isFinite(n)) v.salah.push(k);
    v[k] = n != null && isFinite(n) ? n : null;
  });
  const salahBerat = v.salah.some((k) => k !== "box");
  const adaBerat = ["tread", "side", "br"].some((k) => v[k] != null);
  v.nw = adaBerat && !salahBerat ? (v.tread || 0) + (v.side || 0) + (v.br || 0) : null;
  v.gw = v.nw == null || v.salah.includes("box") ? null : v.nw + (v.box || 0);
  return v;
}

/* ---------------- BARANG ---------------- */

// Barang yang tercetak di CIPL -- saringan yang sama dengan ciplVnBaris (indeksnya sejajar)
function npBarang(shipment) {
  return ((shipment && shipment.items) || []).filter((it) => String((it && it.namaBarang) || "").trim());
}

const npQty = (it) => parseLooseNumber(it && it.qty) || 1;

/* UKURAN BAN di nama barang: 215/60R16, 195/65 R15, 225/45ZR18,
   31X10.50R15, LT265/75R16, 11R22.5, 6.50-16. */
const NP_UKURAN_BAN = /(?:^|\s)((?:LT|ST|P)?\d{2,3}(?:[.,]\d{1,2})?(?:\/\d{2,3}(?:[.,]\d{1,2})?|X\d{1,2}(?:[.,]\d{1,2})?)?\s?Z?R\s?\d{2}(?:[.,]\d)?C?|\d{1,2}[.,]\d{2}-\d{2})(?=\s|$)/i;
const npRegexAman = (s) => String(s).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/* Nama barang lama (seluruhnya di Uraian): "TYRE MOLD FULL SET HA52
   215/60R16 S03" -> Part Name | Pattern | Size | Mold No. Jenis barang
   dipisah lewat aturan CIPL yang sudah ada (ciplPecahNama: " - " atau
   CIPL_JENIS_BARANG), lalu ukuran ban menjadi patokan: sebelum ukuran =
   Pattern, sesudahnya = Mold No. Tanpa pemisah & jenis terdaftar,
   Pattern = kata tepat sebelum ukuran. Yang tidak terurai dibiarkan di
   Part Name, tidak ditebak. */
function npUraiNama(nama) {
  const s = String(nama || "").replace(/\s+/g, " ").trim();
  const kosong = { part: s, pattern: "", size: "", mold: "" };
  if (!s) return kosong;
  const pisah = typeof ciplPecahNama === "function" ? ciplPecahNama(s) : { item: s, type: "" };
  if (pisah.type) {
    const m = NP_UKURAN_BAN.exec(pisah.type);
    if (!m) return { part: pisah.item, pattern: pisah.type, size: "", mold: "" };
    return {
      part: pisah.item,
      pattern: pisah.type.slice(0, m.index).trim(),
      size: m[1].trim(),
      mold: pisah.type.slice(m.index + m[0].length).trim(),
    };
  }
  const m = NP_UKURAN_BAN.exec(s);
  if (!m) return kosong;
  const depan = s.slice(0, m.index).trim().split(" ").filter(Boolean);
  const pattern = depan.length > 1 ? depan.pop() : "";
  return { part: depan.join(" "), pattern, size: m[1].trim(), mold: s.slice(m.index + m[0].length).trim() };
}

/* IDENTITAS BARANG untuk tabel berat & name plate -- dari kolom barang
   CEISA: Uraian = Part Name, Tipe = Pattern, Ukuran = Size, Spesifikasi
   Lain = Mold No (urutan nama CIPL Kumho: Description + Pattern + Size +
   Mold No). Kolom yang kosong diisi dari Uraian (barang lama). Ukuran
   yang tertulis juga di Uraian tidak diulang di Part Name. */
/* NOMOR MOLD DI KOLOM UKURAN (Des 2026): mold ditulis sesudah ukurannya
   di kolom Ukuran ("255/40R18 S03", "195/65R15 95V S07") -- dipisah
   lewat pola yang sama dengan pemecah nama CIPL (splitMoldDescription,
   import/exim-engine.js): ukuran (+ indeks beban / XL), lalu token mold
   pendek di ujung. Ukuran tanpa mold dibiarkan utuh. */
const NP_UKURAN_MOLD = /^(.*?\d{2,3}(?:[.,]\d{1,2})?\/\d{2}[A-Z]*\d{2}[A-Z]?(?:\s+\d{2,3}[A-Z]{1,2})?(?:\s+XL)?)\s+([A-Z]{0,2}\d{1,3}[A-Z]?)$/i;
function npPisahUkuran(ukuran) {
  const s = String(ukuran || "").replace(/\s+/g, " ").trim();
  const m = NP_UKURAN_MOLD.exec(s);
  return m ? { size: m[1].trim(), mold: m[2].toUpperCase() } : { size: s, mold: "" };
}

function npIdentitas(it) {
  const k = (f) => (typeof rapiBagianNama === "function" ? rapiBagianNama(it && it[f]) : String((it && it[f]) || "").trim());
  const ukuran = npPisahUkuran(k("ukuran"));
  const ceisa = { part: k("namaBarang"), pattern: k("tipe"), size: ukuran.size, mold: k("spesifikasiLain") || ukuran.mold };
  const urai = npUraiNama(ceisa.part);
  const berkolom = !!(ceisa.pattern || ceisa.size || ceisa.mold);
  const hasil = {
    part: berkolom ? ceisa.part : urai.part,
    pattern: ceisa.pattern || urai.pattern,
    size: ceisa.size || urai.size,
    mold: ceisa.mold || urai.mold,
  };
  if (hasil.size && berkolom) {
    const tanpa = hasil.part.replace(new RegExp(`(^|\\s)${npRegexAman(hasil.size)}(?=\\s|$)`, "i"), " ").replace(/\s+/g, " ").trim();
    if (tanpa) hasil.part = tanpa;
  }
  return hasil;
}

/* Box per barang -- aturan "N PACKAGES" / DIMENSION Packing List
   (ciplKoliBarang, ciplVnDimensi): angka di kolom Kemasan; kosong = ikut
   box barang di atasnya (0); jadwal tanpa jumlah kemasan sama sekali =
   satu set satu box. */
function npJumlahBox(items) {
  const daftar = items || [];
  const koli = (it) => (typeof ciplKoliBarang === "function" ? Math.round(ciplKoliBarang(it)) : 0);
  const adaKoli = daftar.some((it) => koli(it) > 0);
  return daftar.map((it) => {
    const n = koli(it);
    if (n > 0) return n;
    return adaKoli ? 0 : Math.max(1, Math.round(parseLooseNumber(it && it.qty)) || 1);
  });
}

// Carton No. = Marks & No. PKGS di CI & PL (ciplVnMarks): yang diketik di barang menang
function npMarks(it, i, total) {
  return typeof ciplVnMarks === "function" ? ciplVnMarks(it, i, total) : `C# : ${total}-${i + 1}`;
}

/* ---------------- ISIAN TERSIMPAN ---------------- */

const npTeks = (v) => (v == null ? "" : String(v).trim());
const npSisi = (v) => {
  const n = Math.round(Number(v));
  return n >= 1 && n <= NP_SISI_MAKS ? n : NP_BAWAAN.sisi;
};

// Satu baris tersimpan -> isian berbentuk teks (tanggal yyyy-mm-dd yang sah saja)
function npIsianBaris(b) {
  const x = b || {};
  const hasil = {};
  NP_ISIAN_BERAT.forEach((k) => (hasil[k] = npTeks(x[k])));
  const tgl = npTeks(x.tanggal);
  hasil.tanggal = typeof tanggalIsoSah === "function" ? (tanggalIsoSah(tgl) ? tgl : "") : tgl;
  return hasil;
}
const npIsianKosong = (isian) => NP_ISIAN.every((k) => !npTeks(isian && isian[k]));

/* BARIS TERSIMPAN -> BARANG JADWAL. Disimpan per barang beserta namanya:
     1. tempat & nama sama -- keadaan biasa;
     2. nama sama di tempat lain -- urutan barang jadwal berubah;
     3. nama berubah tetapi jumlah barangnya tetap -- tempat yang sama
        (salah ketik nama yang dibetulkan).
   Barang tanpa pasangan mulai kosong; berat tidak pernah pindah ke
   barang lain hanya karena urutannya. */
function npCocokkan(simpan, items) {
  const baris = Array.isArray(simpan && simpan.baris) ? simpan.baris : [];
  const kunci = (s) => kunciAlnum(s);
  const nama = items.map((it) => kunci(itemDisplayName(it)));
  const hasil = items.map(() => null);
  const dipakai = new Set();
  const pasang = (i, j) => {
    hasil[i] = baris[j];
    dipakai.add(j);
  };
  items.forEach((_, i) => {
    if (baris[i] && kunci(baris[i].nama) === nama[i]) pasang(i, i);
  });
  items.forEach((_, i) => {
    if (hasil[i]) return;
    const j = baris.findIndex((b, k) => !dipakai.has(k) && b && kunci(b.nama) === nama[i]);
    if (j >= 0) pasang(i, j);
  });
  if (baris.length === items.length) {
    items.forEach((_, i) => {
      if (!hasil[i] && baris[i] && !dipakai.has(i)) pasang(i, i);
    });
  }
  return hasil;
}

// Ada isian name plate yang tersimpan? (lembar Excel hanya disertakan bila ada)
function npAdaIsian(simpan) {
  return !!(simpan && Array.isArray(simpan.baris) && simpan.baris.some((b) => !npIsianKosong(npIsianBaris(b))));
}

/* Ringkasan satu baris untuk pop-up Detail nomor invoice (docnum-detail.js):
   "14 barang · berat 14/14 · tanggal produksi 14/14 · 4 copy per box (56
   name plate)". Kosong bila belum pernah diisi. */
function npRingkasPayload(row) {
  const simpan = ((row && row.payload) || {}).namePlate;
  if (!npAdaIsian(simpan)) return "";
  const shipment = typeof ciplCariShipment === "function" ? ciplCariShipment((row.payload || {}).shipmentId) : null;
  const m = npModel(row, shipment);
  if (!m.baris.length) {
    const n = simpan.baris.filter((b) => !npIsianKosong(npIsianBaris(b))).length;
    return tt(`${n} baris berat tersimpan (jadwalnya belum termuat)`, `${n} weight row(s) saved (schedule not loaded)`);
  }
  const n = m.baris.length;
  return tt(
    `${n} barang · berat ${m.total.berat}/${n} · tanggal produksi ${m.total.tanggal}/${n} · ${m.sisi} copy per box (${m.total.plat} name plate)`,
    `${n} item(s) · weight ${m.total.berat}/${n} · production date ${m.total.tanggal}/${n} · ${m.sisi} copies per box (${m.total.plat} name plates)`,
  );
}

/* Bentuk tersimpan dari isian per barang (sejajar `items`). */
function npBentukSimpan(items, isian, pengaturan) {
  const o = pengaturan || {};
  return {
    baris: items.map((it, i) => Object.assign({ nama: itemDisplayName(it), marks: npMarks(it, i, items.length) }, npIsianBaris(isian[i]))),
    material: npTeks(o.material) || NP_BAWAAN.material,
    edisi: npTeks(o.edisi) || NP_BAWAAN.edisi,
    sisi: npSisi(o.sisi),
  };
}

/* ---------------- MODEL ---------------- */

/* SATU MODEL untuk halaman, PL, cetakan & Excel. `simpan` (opsional) =
   isian yang sedang diketik di halaman (bentuk npBentukSimpan); tanpa
   itu = yang tersimpan di payload. */
function npModel(row, shipment, simpan) {
  const p = (row && row.payload) || {};
  const sumber = simpan || p.namePlate || {};
  const items = npBarang(shipment);
  const tersimpan = npCocokkan(sumber, items);
  const box = npJumlahBox(items);
  const sisi = npSisi(sumber.sisi);
  const baris = items.map((it, i) => {
    const isian = npIsianBaris(tersimpan[i]);
    const hitung = npHitung(isian);
    const qty = npQty(it);
    return {
      it,
      idx: i,
      marks: npMarks(it, i, items.length),
      id: npIdentitas(it),
      qty,
      box: box[i],
      plat: box[i] * sisi,
      isian,
      hitung,
      // Berat Packing List: per set x Qty, dibulatkan -- hanya bila beratnya sudah diisi
      pl: hitung.nw == null ? null : { netto: npBulat(hitung.nw * qty), bruto: npBulat(hitung.gw * qty) },
      jadwal: { netto: parseLooseNumber(it.netto), bruto: parseLooseNumber(it.bruto) },
    };
  });
  const jumlah = (f) => baris.reduce((n, b) => n + (f(b) || 0), 0);
  return {
    row,
    shipment,
    prof: npProfilBaris(row, shipment),
    items,
    baris,
    material: npTeks(sumber.material) || NP_BAWAAN.material,
    edisi: npTeks(sumber.edisi) || NP_BAWAAN.edisi,
    sisi,
    total: {
      box: jumlah((b) => b.box),
      plat: jumlah((b) => b.plat),
      nw: jumlah((b) => b.hitung.nw),
      gw: jumlah((b) => b.hitung.gw),
      berat: baris.filter((b) => b.hitung.nw != null).length,
      tanggal: baris.filter((b) => b.isian.tanggal).length,
    },
  };
}

/* BERAT PACKING LIST per barang (sejajar ciplVnBaris), dipakai
   ciplVnTata: dari tabel berat bila barisnya sudah berisi, selain itu
   Netto/Bruto barang jadwal; dibulatkan per barang untuk profil
   `beratPlBulat`. `simpan` opsional -- isian halaman yang belum disimpan. */
function npBeratPl(row, shipment, simpan) {
  const model = npModel(row, shipment, simpan);
  const bulat = model.prof.beratPlBulat ? npBulat : (v) => v;
  return model.baris.map((b) => ({
    netto: bulat(b.pl ? b.pl.netto : b.jadwal.netto),
    bruto: bulat(b.pl ? b.pl.bruto : b.jadwal.bruto),
    dariTabel: !!b.pl,
  }));
}

/* ---------------- NAME PLATE ---------------- */

// Semua plate berurutan: tiap barang `box x sisi` copy, copy satu box berdampingan
function npPlat(model) {
  const daftar = [];
  model.baris.forEach((b) => {
    for (let k = 1; k <= b.plat; k++) daftar.push({ b, ke: k, dari: b.plat });
  });
  return daftar;
}

// "2026-11-23" -> "2026.11.23" -- bentuk tanggal name plate aslinya
const npTanggalPlat = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(String(iso || "")) ? String(iso).replace(/-/g, ".") : "");

/* Isi satu plate: kolom kiri & kanan, masing-masing [label, nilai].
   WEIGHT = N/W per set, dibulatkan (=ROUND(PL!U32,0) di lembar aslinya). */
function npIsiPlat(b, model) {
  const kapital = (s) => String(s == null ? "" : s).toUpperCase();
  return {
    kiri: [
      ["MODEL NAME", kapital(b.id.pattern)],
      ["PART NAME", kapital(b.id.part)],
      ["MATERIAL", kapital(model.material)],
      ["MAKER", NP_MAKER],
    ],
    kanan: [
      ["DATE(Y/M/D)", npTanggalPlat(b.isian.tanggal)],
      ["WEIGHT", b.hitung.nw == null ? "" : `${npBulat(b.hitung.nw)} (KG)`],
      ["EDITION/CAV", kapital(model.edisi)],
      // Ukuran + nomor mold, seperti panduannya: "255/40R18 S03"
      ["TYPE", kapital([b.id.size, b.id.mold].filter(Boolean).join(" "))],
    ],
  };
}

/* SATU UKURAN HURUF untuk semua plate (paling besar `U.hurufMaks` pt):
   yang terlebar -- label selebar label terpanjang kolomnya (titik dua
   SEGARIS) + " : " + nilai tebal -- tetap satu baris di kolomnya, dan
   hurufnya tidak lebih tinggi dari barisnya. Diukur dengan metrik Arial
   cipl-tata.js. `U` = ukuran cetak (NP_UKURAN) atau Excel (NP_UKURAN_XL). */
function npUkuranHuruf(model, ukuran) {
  const U = ukuran || NP_UKURAN;
  const maks = U.hurufMaks || 13;
  const min = U.hurufMin || 8;
  if (typeof ttLebar !== "function") return Math.min(maks, 12);
  const label = (daftar) => Math.max(...daftar.map(([l]) => ttLebar(l, ttH("arial", 1))));
  const titik = ttLebar(" : ", ttH("arial", 1));
  const nilai = (daftar) => Math.max(0, ...daftar.map(([, v]) => ttLebar(v, ttH("arial", 1, { b: true }))));
  const ruang = (mm) => ttPt(mm - 2 * (U.pad || 2.5)) * TT_LONGGAR;
  // Tinggi huruf paling banyak ±55% tinggi barisnya
  let s = Math.min(maks, ttPt(U.baris) * 0.55);
  model.baris.forEach((b) => {
    const isi = npIsiPlat(b, model);
    const kiri = label(isi.kiri) + titik + nilai(isi.kiri);
    const kanan = label(isi.kanan) + titik + nilai(isi.kanan);
    if (kiri > 0) s = Math.min(s, ruang(U.kiri) / kiri);
    if (kanan > 0) s = Math.min(s, ruang(U.kanan) / kanan);
  });
  return Math.max(min, Math.floor(s * 4) / 4);
}

/* Halaman cetak: plate BERURUTAN (copy satu box berdampingan, lalu box
   berikutnya), NP_PER_HALAMAN (5) per lembar A3 tegak. */
function npHalamanCetak(model) {
  const plat = npPlat(model);
  const halaman = [];
  for (let i = 0; i < plat.length; i += NP_PER_HALAMAN) halaman.push(plat.slice(i, i + NP_PER_HALAMAN));
  return halaman;
}

/* Satu kolom plate -> sel-sel: label selebar label terpanjang kolomnya,
   titik dua SEGARIS, lalu nilai tebal (dulu "LABEL : nilai" sambung-
   menyambung -- titik duanya berselang-seling). */
function npKolomPlatHtml(daftar) {
  return daftar.map(([label, nilai]) => `<td class="np-lbl">${escapeHtml(label)}</td><td class="np-tt">:</td><td class="np-nilai"><b>${escapeHtml(nilai)}</b></td>`);
}

/* LEMBAR CETAK A3 TEGAK (permintaan pengguna): 5 plate per lembar,
   selebar 277 mm, BERSAMBUNG (sekali potong), margin 10 mm. Plate
   bergaris tepi untuk dipotong; titik dua segaris; TANPA kotak Carton No.
   Dua bagian -- gaya & halaman -- supaya cetak CIPL bisa menyisipkannya
   di antara PL & SI (`bernama`: halaman A3 bernama "np" di dokumen A4,
   cetakCipl); npDokumenHtml = dokumen name plate sendiri. */
function npDokumenHtml(model) {
  const b = npCetakBagian(model);
  const nomor = String((model.row && model.row.doc_number) || "");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${escapeHtml(`NAME PLATE ${nomor}`.trim())}</title>
<style>
  @page { size: A3 portrait; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #000; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
${b.css}
</style></head>
<body>${b.isi}</body></html>`;
}

function npCetakBagian(model, opsi) {
  const bernama = !!(opsi && opsi.bernama);
  const U = NP_UKURAN;
  const s = npUkuranHuruf(model);
  const halaman = npHalamanCetak(model);
  // Lebar label per kolom (mm) dari label terpanjangnya -- sama untuk semua plate
  const mmLabel = (daftar) => {
    if (typeof ttLebar !== "function") return 0.35 * Math.max(...daftar.map((x) => x[0].length)) * s;
    return (Math.max(...daftar.map((x) => ttLebar(x[0], ttH("arial", s)))) / TT_LONGGAR) * 25.4 / 72 + 1;
  };
  const contoh = npIsiPlat(model.baris[0] || { id: {}, isian: {}, hitung: {} }, model);
  const lblKiri = mmLabel(contoh.kiri);
  const lblKanan = mmLabel(contoh.kanan);
  const titik = s * 0.6 * 25.4 / 72 + 2;
  const slot = (x) => {
    const isi = npIsiPlat(x.b, model);
    const kiri = npKolomPlatHtml(isi.kiri);
    const kanan = npKolomPlatHtml(isi.kanan);
    const baris = [0, 1, 2, 3].map((k) => `<tr>${kiri[k]}${kanan[k]}</tr>`).join("");
    return `<div class="np-slot"><table class="np-plat"><colgroup>` +
      `<col style="width:${(lblKiri + U.pad).toFixed(2)}mm"><col style="width:${titik.toFixed(2)}mm"><col style="width:${(U.kiri - lblKiri - U.pad - titik).toFixed(2)}mm">` +
      `<col style="width:${(lblKanan + U.pad).toFixed(2)}mm"><col style="width:${titik.toFixed(2)}mm"><col style="width:${(U.kanan - lblKanan - U.pad - titik).toFixed(2)}mm">` +
      `</colgroup><tbody>${baris}</tbody></table></div>`;
  };
  const isiHalaman = halaman.length
    ? halaman.map((daftar) => `<section class="np-hal">${daftar.map(slot).join("")}</section>`).join("")
    : `<section class="np-hal"><p class="np-kosong">No goods to label.</p></section>`;
  const css = `
  ${bernama ? "@page np { size: A3 portrait; margin: 0; }" : ""}
  .np-hal { position: relative; width: ${U.kertasL}mm; height: ${U.kertasT}mm; padding: ${U.margin}mm; overflow: hidden; break-after: page; page-break-after: always;${bernama ? " page: np; color: #000;" : ""} }
  .np-hal:last-child { break-after: auto; page-break-after: auto; }
  /* Celah tipis antar plate (seperti lembar contoh): tiap plate berbingkai sendiri */
  .np-slot { height: ${(U.baris * 4).toFixed(3)}mm; margin-bottom: ${U.jarak}mm; }
  .np-slot:last-child { margin-bottom: 0; }
  .np-plat { border-collapse: collapse; table-layout: fixed; width: ${U.lebar}mm; height: ${(U.baris * 4).toFixed(3)}mm; }
  .np-plat td { height: ${U.baris.toFixed(3)}mm; padding: 0; border-top: 0.75pt solid #000; border-bottom: 0.75pt solid #000; font-family: Arial, 'Liberation Sans', Helvetica, sans-serif; font-size: ${s}pt; white-space: nowrap; overflow: hidden; vertical-align: middle; }
  /* Satu kolom plate = label | : | nilai -- garis tegak hanya di tepi kolomnya */
  .np-plat td.np-lbl { padding-left: ${U.pad}mm; border-left: 0.75pt solid #000; }
  .np-plat td.np-tt { text-align: center; }
  .np-plat td.np-nilai { padding-right: ${U.pad}mm; border-right: 0.75pt solid #000; }
  .np-plat b { font-weight: 700; }
  .np-kosong { font-family: Arial, sans-serif; font-size: 11pt; color: #555; }`;
  return { css, isi: isiHalaman, halaman: halaman.length };
}

/* Cetak lewat kotak cetak aplikasi (ui/cetak-modal.js). `model` dari
   npModel -- halaman mengirim isian yang sedang tampil, jadi yang
   dicetak = yang terlihat, sudah disimpan atau belum. */
function cetakNamePlate(model) {
  const nomor = String((model.row && model.row.doc_number) || "");
  return bukaModalCetak({
    jenis: "Name Plate (A3)",
    kertas: "a3",
    nomor,
    judulBerkas: `NAME PLATE ${nomor}`.trim(),
    muat: async () => npDokumenHtml(model),
  });
}

/* ---------------- LEMBAR EXCEL "NAME PLATE" ----------------

   Ikut unduhan Excel CIPL Kumho (ciplBukuKerja, cipl-excel.js) begitu
   tabel beratnya pernah diisi -- seperti lembar NAME PLATE buku kerja
   aslinya. SATU plate per Carton No. (per barang / ukuran) -- TIDAK 4
   copy: copy per sisi box hanya untuk cetakan name plate dari halamannya
   (Des 2026). A = kolom kiri plate, B = kanan, C = celah, D = Carton No.;
   label biasa + nilai tebal dalam satu sel (teks kaya), 8 plate per
   halaman A4 (pemisah halaman sesudah plate ke-8, ke-16, ...). */
function npXlLembar(wb, row, shipment, mdw) {
  const simpan = ((row && row.payload) || {}).namePlate;
  if (!npAturOn(row, "namePlate") || !npAdaIsian(simpan)) return null;
  const model = npModel(row, shipment);
  const plat = model.baris.filter((b) => b.plat > 0).map((b) => ({ b, ke: 1, dari: 1 }));
  if (!plat.length) return null;
  const U = Object.assign({}, NP_UKURAN_XL, { celah: 4, tag: 28, pad: 2.5, hurufMaks: 13, hurufMin: 8 });
  const ws = wb.addWorksheet("NAME PLATE", { views: [{ showGridLines: false }] });
  [U.kiri, U.kanan, U.celah, U.tag].forEach((mm, i) => (ws.getColumn(i + 1).width = ciplXlLebar(mm, mdw)));
  const s = npUkuranHuruf(model, U);
  // Tinggi baris dibulatkan ke piksel (0,75 pt) KE BAWAH: 8 plate tetap muat satu halaman
  const pt = (mm) => Math.floor(ttPt(mm) / 0.75) * 0.75;
  const huruf = (ukuran, o) => Object.assign({ name: "Arial", size: ukuran, color: { argb: "FF000000" } }, o || {});
  const garis = { style: "thin", color: { argb: "FF000000" } };
  const kotak = { top: garis, bottom: garis, left: garis, right: garis };
  let r = 1;
  plat.forEach((x, i) => {
    // Celah tipis antar plate di halaman yang sama: baris kosong seperti lembar contohnya (2 x 2,1 pt)
    if (i % U.perHalaman) U.barisCelah.forEach((h) => (ws.getRow(r++).height = h));
    const isi = npIsiPlat(x.b, model);
    for (let k = 0; k < 4; k++) {
      ws.getRow(r + k).height = pt(U.baris);
      [isi.kiri[k], isi.kanan[k]].forEach(([label, nilai], c) => {
        const sel = ws.getCell(r + k, c + 1);
        sel.value = { richText: [{ text: `${label} : `, font: huruf(s) }].concat(nilai ? [{ text: nilai, font: huruf(s, { bold: true }) }] : []) };
        sel.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
        sel.border = kotak;
      });
    }
    ws.mergeCells(r, 4, r + 3, 4);
    const tag = ws.getCell(r, 4);
    tag.value = { richText: [{ text: x.b.marks, font: huruf(10, { bold: true }) }] };
    tag.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let k = 0; k < 4; k++) {
      ws.getCell(r + k, 4).border = { left: garis, right: garis, top: k === 0 ? garis : undefined, bottom: k === 3 ? garis : undefined };
    }
    r += 4;
    if ((i + 1) % U.perHalaman === 0 && i + 1 < plat.length) ws.getRow(r - 1).addPageBreak();
  });
  const inci = (mm) => Math.round((mm / 25.4) * 10000) / 10000;
  Object.assign(ws.pageSetup, {
    paperSize: 9,
    orientation: "portrait",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    margins: { left: inci(U.margin), right: inci(U.margin), top: inci(U.margin), bottom: inci(U.margin), header: 0, footer: 0 },
    printArea: `A$1:D$${r - 1}`,
  });
  return ws;
}

/* ---------------- DI CETAKAN CIPL ----------------

   cetakCipl (cipl-print.js) menyisipkan halaman name plate di antara PL
   & SI -- hanya bila sakelar Name Plate di Pengaturan Cetak CIPL On dan
   tabel beratnya sudah diisi. Halaman A3 bernama ("np") di dokumen A4. */
function npCetakUntukCipl(row, shipment) {
  const simpan = ((row && row.payload) || {}).namePlate;
  if (!shipment || !npAturOn(row, "namePlate") || !npAdaIsian(simpan)) return null;
  const model = npModel(row, shipment);
  if (!model.total.plat) return null;
  return npCetakBagian(model, { bernama: true });
}

/* ==================================================================
   NAME PLATE 2 -- LABEL KARTON (18 Des 2026; 19 Des 2026: persis lembar contoh)

   Lembar "Name Plate 2" buku kerja CIPL pengguna, OTOMATIS dari jadwal
   export & isian invoice (tanpa isian tambahan), SATU label per karton
   -- per baris Marks & No. PKGS (barang yang berisi lebih dari satu box:
   satu label per box, "18-3 (1/2)"):
       CARTON NO : 18-1
       SHPR  : PT. DYNAMIC DESIGN INDONESIA
       CNEE  : <consignee>
       DEST  : <final destination -- sama dengan rincian CI>
       ITEM  : <size>    <pattern>                    <mold no>
       CI NO : <nomor invoice>
                                      MADE IN INDONESIA
   HANYA IKUT DICETAK BERSAMA NAME PLATE (19 Des 2026): tanpa tabel berat
   di halaman Name Plate (npAdaIsian) Name Plate 2 tidak dicetak dan tidak
   ada lembar Excel-nya -- sakelar Name Plate 2 tetap menentukan bila
   beratnya sudah diisi (npNp2Ikut).

   UKURAN = LEMBAR CONTOH PENGGUNA (DDI - CRBM - MM - 082, 19 Des 2026):
   kolom A 1,5 | B 7,125 | C 2,25 | D 44,25 | E 1,5 -- huruf Normal buku
   contohnya 돋움 (Dotum) 11, 9 px per satuan lebar di layar Excel, jadi
   13 | 64 | 20 | 398 | 13 px (~134,4 mm; diukur pula dari tangkapan
   layarnya: label -> titik dua 65 px, titik dua -> isi 20 px); baris
   9,75 | 19,5 | 23,25 x 6 | 9,75 pt (~63 mm), antar label satu baris
   4,5 pt; Calibri tebal 18 (CARTON NO), 16 (isi), 11 (MADE IN
   INDONESIA, rata kanan bawah kolom D); titik dua rata kiri di kolomnya.
   ITEM = rumus lembar contohnya: size & 4 spasi & pattern & 20 spasi &
   mold (NP2_SELA_ITEM) -- mold jauh di kanan, bukan berjarak sama.
   Huruf isi mengecil hanya bila isian terpanjang tidak muat di kolom D
   (metrik Calibri tebal = Carlito, NP2_CALIBRI_B). Bingkai hitam & bidang
   berwarna -- bawaan #F2DCDB seperti contohnya, bisa diganti lewat pemilih
   warna Pengaturan Cetak CIPL (cipl-atur.js, ciplWarnaNp2). Ikut cetak
   CIPL & Excel (lembar "NAME PLATE 2").
   KERTAS (19 Des 2026, siang): A3 TEGAK, TIGA label per lembar, SELEBAR
   NAME PLATE 1 (277 mm, NP_UKURAN.lebar) -- label contoh diperbesar
   seragam (np2Skala ~2,05: kolom, baris, huruf, celah; bingkai tetap
   1,5 pt): 3 x ~130 mm + 2 celah = ~398 mm dari 400 mm bidang cetak.
   Excel: kolom & huruf tetap persis lembar contohnya, dicetak A3 pada
   skala yang sama (pageSetup.scale), 3 label per halaman. (Sebelumnya
   A4 tegak, 4 label 134,4 mm per lembar.)
================================================================== */
/* Lebar kolom lembar contoh (satuan lebar Excel) & tinggi barisnya (pt).
   Piksel layar Excel: TRUNC((256 w + TRUNC(128 / MDW)) / 256 x MDW), MDW
   huruf Normal 돋움 11 = 9 px; 1 px = 0,75 pt. */
const NP2_KOLOM = [1.5, 7.125, 2.25, 44.25, 1.5];
const NP2_MDW_PX = 9;
const NP2_BARIS = [9.75, 19.5, 23.25, 23.25, 23.25, 23.25, 23.25, 23.25, 9.75];
const NP2_KOLOM_PX = NP2_KOLOM.map((w) => Math.trunc(((256 * w + Math.trunc(128 / NP2_MDW_PX)) / 256) * NP2_MDW_PX));
const NP2_KOLOM_MM = NP2_KOLOM_PX.map((px) => (px * 0.75 * 25.4) / 72);
const NP2_UKURAN = {
  lebar: NP2_KOLOM_MM.reduce((a, b) => a + b, 0), // ~134,4 mm
  tinggi: (NP2_BARIS.reduce((a, b) => a + b, 0) * 25.4) / 72, // ~63 mm
  jarak: 1.6, // baris celah 4,5 pt
  celahPt: 4.5,
  margin: 10,
  tepiPt: 1.5, // jarak teks ke tepi sel Excel (~2 px)
  huruf: 16,
  hurufCarton: 18,
  hurufMade: 11,
  hurufMin: 9,
};
/* Kertas cetak Name Plate 2: A3 tegak, 3 label per lembar, label (bingkai
   ikut) selebar Name Plate 1 -- NP_UKURAN.lebar 277 mm. */
const NP2_CETAK = { kertasL: 297, kertasT: 420, margin: 10, perHalaman: 3, lebar: NP_UKURAN.lebar, bingkaiPt: 1.5 };
// Pembesaran seragam label contoh (134,4 mm) sampai selebar Name Plate 1 -- bingkai 1,5 pt di luar ukurannya
const np2Skala = () => (NP2_CETAK.lebar - (2 * NP2_CETAK.bingkaiPt * 25.4) / 72) / NP2_UKURAN.lebar;
const NP2_SHPR = "PT. DYNAMIC DESIGN INDONESIA";
const NP2_HURUF_CSS = "Calibri, Carlito, 'Liberation Sans', Arial, sans-serif";
// Jarak ITEM seperti rumusnya: size & "    " & pattern & 20 spasi & mold
const NP2_SELA_ITEM = ["    ", " ".repeat(20)];
// Lebar huruf Calibri tebal (= Carlito Bold) ASCII 32..126, 1/2048 em
const NP2_CALIBRI_B = "463,667,898,1020,1038,1493,1443,478,638,638,1020,1020,528,627,547,880,1038,1038,1038,1038,1038,1038,1038,1038,1038,1038,565,565,1020,1020,1020,949,1840,1241,1148,1084,1291,999,940,1305,1292,546,678,1120,866,1790,1349,1385,1090,1405,1153,968,1014,1337,1211,1856,1128,1064,979,665,880,665,1020,1020,615,1011,1099,857,1099,1031,648,971,1099,503,523,983,503,1666,1099,1101,1099,1099,728,817,710,1099,969,1526,941,970,814,704,973,704,1020"
  .split(",")
  .map(Number);
// Lebar teks Calibri tebal (pt); huruf di luar ASCII selebar "M" (aman)
function np2Lebar(teks, pt) {
  let u = 0;
  for (const ch of String(teks == null ? "" : teks)) {
    const k = ch.codePointAt(0);
    u += k >= 32 && k <= 126 ? NP2_CALIBRI_B[k - 32] : NP2_CALIBRI_B[45];
  }
  return (u / 2048) * pt;
}

// Final Destination: isian invoice, profil pelanggan, lalu pelabuhan tujuan jadwal -- urutan rincian CI
function np2Tujuan(row, shipment) {
  const p = (row && row.payload) || {};
  const prof = (typeof ciplProfilCocok === "function" && ciplProfilCocok(p.customer || (shipment && shipment.party))) || {};
  const alias = typeof portKodeKeAlias === "function" ? portKodeKeAlias(p.finalDestination) : String(p.finalDestination || "");
  return alias || prof.finalDestination || (shipment && typeof portKotaNegara === "function" ? portKotaNegara(shipment.destination) : "") || "";
}

/* ITEM satu label: bagian-bagiannya ({ teks, sela }) -- size, pattern,
   mold dengan jarak rumus contohnya di DEPAN tiap bagian (bagian yang
   tidak ada dilewati bersama jaraknya); bukan ban: nama barang utuh. */
function np2BagianItem(it) {
  const kapital = (x) => String(x == null ? "" : x).replace(/\s+/g, " ").trim().toUpperCase();
  const id = npIdentitas(it);
  const urut = [
    { teks: kapital(id.size), sela: "" },
    { teks: kapital(id.pattern), sela: NP2_SELA_ITEM[0] },
    { teks: kapital(id.mold), sela: NP2_SELA_ITEM[1] },
  ].filter((b) => b.teks);
  if (urut.length < 2) return [{ teks: kapital(itemDisplayName(it)), sela: "" }];
  urut[0].sela = "";
  return urut;
}
// Teks ITEM persis seperti sel contohnya: "255/40R18    PS72                    S03"
const np2TeksItem = (bagian) => (bagian || []).map((b) => b.sela + b.teks).join("");

function np2Model(row, shipment) {
  const p = (row && row.payload) || {};
  const items = npBarang(shipment);
  const box = npJumlahBox(items);
  const kapital = (x) => String(x == null ? "" : x).replace(/\s+/g, " ").trim().toUpperCase();
  const label = [];
  items.forEach((it, i) => {
    const marks = String(npMarks(it, i, items.length) || "");
    const carton = marks.replace(/^\s*C\s*#\s*:?\s*/i, "").trim() || marks;
    const bagian = np2BagianItem(it);
    const item = bagian.map((b) => b.teks);
    const n = Math.max(1, box[i] || 0);
    for (let k = 1; k <= n; k++) label.push({ carton: n > 1 ? `${carton} (${k}/${n})` : carton, item, bagian, teksItem: np2TeksItem(bagian) });
  });
  const atur = typeof ciplAtur === "function" ? ciplAtur(row) : { warnaNp2: "#F2DCDB" };
  return {
    row,
    shipment,
    label,
    shpr: NP2_SHPR,
    cnee: kapital(p.penerimaNama || p.customer || (shipment && shipment.party) || ""),
    dest: kapital(np2Tujuan(row, shipment)),
    ciNo: String((row && row.doc_number) || "").trim(),
    warna: atur.warnaNp2 || "#F2DCDB",
  };
}

// Baris label [label, nilai]; ITEM (null) = bagian-bagian berjarak dari tiap label
const np2Baris = (m) => [["SHPR", m.shpr], ["CNEE", m.cnee], ["DEST", m.dest], ["ITEM", null], ["CI NO", m.ciNo]];

/* UKURAN HURUF: 16 pt seperti contohnya; mengecil (kelipatan 0,25) hanya
   bila isian terpanjang -- termasuk ITEM berjarak -- tidak muat di kolom
   D, atau label terpanjang tidak muat di kolom B. CARTON NO 18 pt (muat
   selebar B..D), MADE IN INDONESIA 11 pt (ikut mengecil sebanding). */
function np2UkuranHuruf(m, ukuran) {
  const U = ukuran || NP2_UKURAN;
  const pt = (mm) => (mm * 72) / 25.4;
  const [, b, , d] = NP2_KOLOM_MM;
  const ruangNilai = pt(d) - 2 * U.tepiPt;
  const ruangLabel = pt(b) - U.tepiPt;
  let s = U.huruf;
  [m.shpr, m.cnee, m.dest, m.ciNo].concat(m.label.map((x) => x.teksItem)).forEach((v) => {
    const w = np2Lebar(v, 1);
    if (w > 0) s = Math.min(s, ruangNilai / w);
  });
  np2Baris(m).forEach(([l]) => (s = Math.min(s, ruangLabel / np2Lebar(l, 1))));
  return Math.max(U.hurufMin, Math.floor(s * 4) / 4);
}
function np2UkuranCarton(m, U) {
  const pt = (mm) => (mm * 72) / 25.4;
  const ruang = pt(NP2_KOLOM_MM[1] + NP2_KOLOM_MM[2] + NP2_KOLOM_MM[3]) - 2 * U.tepiPt;
  let s = U.hurufCarton;
  m.label.forEach((x) => (s = Math.min(s, ruang / np2Lebar(`CARTON NO : ${x.carton}`, 1))));
  return Math.max(U.hurufMin, Math.floor(s * 4) / 4);
}
const np2UkuranMade = (s, U) => Math.max(7, Math.round((U.hurufMade * s) / U.huruf * 4) / 4);

/* Name Plate 2 ikut (cetak & Excel)? Sakelar Name Plate 2 On DAN tabel
   berat Name Plate sudah diisi -- Name Plate kosong = Name Plate 2 tidak
   dicetak (19 Des 2026). */
function npNp2Ikut(row) {
  return npAturOn(row, "namePlate2") && npAdaIsian(((row && row.payload) || {}).namePlate);
}

/* Halaman cetak (gaya & isi) -- disisipkan cetakCipl sesudah name plate,
   sebelum SI. A3 tegak, 3 label per lembar, ukuran contoh x np2Skala()
   (halaman A3 bernama "np2" di dokumen A4). */
function np2CetakBagian(row, shipment) {
  if (!shipment || !npNp2Ikut(row)) return null;
  const m = np2Model(row, shipment);
  if (!m.label.length) return null;
  const U = NP2_UKURAN;
  const C = NP2_CETAK;
  const k = np2Skala();
  // Huruf dihitung pada ukuran contoh (muat di kolomnya), lalu ikut diperbesar
  const s = np2UkuranHuruf(m, U);
  const sc = np2UkuranCarton(m, U);
  const made = np2UkuranMade(s, U);
  const [a, b, c] = NP2_KOLOM_MM;
  const [tepiAtas, tCarton, tBaris] = NP2_BARIS;
  const halaman = [];
  for (let i = 0; i < m.label.length; i += C.perHalaman) halaman.push(m.label.slice(i, i + C.perHalaman));
  // ITEM: bagian dalam <span>, jaraknya spasi asli (white-space: pre) seperti sel contohnya
  const item = (x) => x.bagian.map((bg) => `${bg.sela}<span>${escapeHtml(bg.teks)}</span>`).join("");
  const baris = (x) =>
    np2Baris(m)
      .map(([l, v]) => `<tr><td class="np2-l">${escapeHtml(l)}</td><td class="np2-t">:</td><td class="np2-v">${v == null ? item(x) : escapeHtml(v)}</td></tr>`)
      .join("");
  const label = (x) => `<div class="np2-label"><div class="np2-isi">
      <div class="np2-carton">CARTON NO : ${escapeHtml(x.carton)}</div>
      <table class="np2-tabel"><colgroup><col class="np2-kb"><col class="np2-kc"><col></colgroup><tbody>${baris(x)}</tbody></table>
      <div class="np2-made">MADE IN INDONESIA</div>
    </div></div>`;
  const isi = halaman.map((d) => `<section class="np2-hal">${d.map(label).join("")}</section>`).join("");
  const mm = (x) => `${(Math.round(x * 100) / 100).toFixed(2)}mm`;
  const pt = (x) => `${(Math.round(x * 100) / 100).toFixed(2)}pt`;
  const bingkai = 2 * C.bingkaiPt;
  const css = `
  @page np2 { size: A3 portrait; margin: 0; }
  .np2-hal { position: relative; width: ${C.kertasL}mm; height: ${C.kertasT}mm; padding: ${C.margin}mm; overflow: hidden; break-after: page; page-break-after: always; page: np2; color: #000; }
  .np2-hal:last-child { break-after: auto; page-break-after: auto; }
  /* Satu label = lembar contoh diperbesar seragam: tepi putih kolom A & E, baris 1 & 9;
     bidang berwarna B..D. Bingkai 1,5 pt di LUAR ukurannya -- label + bingkai = ${C.lebar} mm (Name Plate 1) */
  .np2-label { width: calc(${mm(U.lebar * k)} + ${bingkai}pt); height: calc(${mm(U.tinggi * k)} + ${bingkai}pt); padding: ${pt(tepiAtas * k)} ${mm(a * k)}; border: ${C.bingkaiPt}pt solid #000; background: #fff; }
  /* Celah tipis antar label (baris 4,5 pt lembar contoh, ikut diperbesar): tiap label berbingkai sendiri */
  .np2-label + .np2-label { margin-top: ${mm(U.jarak * k)}; }
  .np2-isi { display: flex; flex-direction: column; height: 100%; background: ${m.warna}; font-family: ${NP2_HURUF_CSS}; font-weight: 700; color: #000; }
  .np2-carton { flex: 0 0 ${pt(tCarton * k)}; display: flex; align-items: center; padding: 0 ${pt(U.tepiPt * k)}; font-size: ${pt(sc * k)}; line-height: 1; white-space: nowrap; }
  .np2-tabel { border-collapse: collapse; table-layout: fixed; width: 100%; }
  .np2-tabel col.np2-kb { width: ${mm(b * k)}; }
  .np2-tabel col.np2-kc { width: ${mm(c * k)}; }
  .np2-tabel td { height: ${pt(tBaris * k)}; padding: 0 ${pt(U.tepiPt * k)}; font-size: ${pt(s * k)}; line-height: 1.1; white-space: nowrap; vertical-align: middle; text-align: left; overflow: visible; }
  /* ITEM: spasi asli dipertahankan -- mold jauh di kanan seperti rumus contohnya */
  .np2-tabel td.np2-v { white-space: pre; }
  .np2-made { flex: 1 1 auto; display: flex; align-items: flex-end; justify-content: flex-end; padding: 0 ${pt(U.tepiPt * k)} ${pt(k)}; font-size: ${pt(made * k)}; line-height: 1.1; }`;
  return { css, isi, halaman: halaman.length, model: m };
}

/* LEMBAR EXCEL "NAME PLATE 2" -- persis lembar contohnya: kolom A..E
   selebar contohnya (dalam satuan huruf Normal buku kerja ini), tinggi
   baris contohnya, bingkai medium A1:E9, bidang berwarna B2:D8, Calibri
   tebal, antar label satu baris kosong 4,5 pt. Dicetak A3 TEGAK, 3 label
   per halaman, skala cetak np2Skala() -- label selebar Name Plate 1
   seperti cetakan aplikasi (Excel tidak pernah MEMBESARKAN lewat "Fit
   to", jadi skalanya ditulis langsung). */
function np2XlLembar(wb, row, shipment, mdw) {
  if (!shipment || !npNp2Ikut(row) || typeof ciplXlLebar !== "function") return null;
  const m = np2Model(row, shipment);
  if (!m.label.length) return null;
  const U = NP2_UKURAN;
  const ws = wb.addWorksheet("NAME PLATE 2", { views: [{ showGridLines: false }] });
  NP2_KOLOM_MM.forEach((mm, i) => (ws.getColumn(i + 1).width = ciplXlLebar(mm, mdw)));
  const s = np2UkuranHuruf(m, U);
  const sc = np2UkuranCarton(m, U);
  const isi = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + m.warna.replace("#", "").toUpperCase() } };
  const huruf = (ukuran) => ({ name: "Calibri", size: ukuran, bold: true, color: { argb: "FF000000" } });
  const garis = { style: "medium", color: { argb: "FF000000" } };
  const n = NP2_BARIS.length;
  let r = 1;
  m.label.forEach((x, i) => {
    // Celah tipis antar label di halaman yang sama: satu baris kosong 4,5 pt seperti lembar contohnya
    if (i % NP2_CETAK.perHalaman) ws.getRow(r++).height = U.celahPt;
    const r0 = r;
    NP2_BARIS.forEach((h, k) => (ws.getRow(r0 + k).height = h));
    // Bidang berwarna B..D, baris CARTON NO s.d. MADE IN INDONESIA
    for (let k = 1; k <= 7; k++) for (let c = 2; c <= 4; c++) ws.getCell(r0 + k, c).fill = isi;
    ws.mergeCells(r0 + 1, 2, r0 + 1, 4);
    Object.assign(ws.getCell(r0 + 1, 2), { value: `CARTON NO : ${x.carton}`, font: huruf(sc), alignment: { horizontal: "left", vertical: "middle" } });
    np2Baris(m).forEach(([l, v], k) => {
      const rr = r0 + 2 + k;
      Object.assign(ws.getCell(rr, 2), { value: l, font: huruf(s), alignment: { horizontal: "left", vertical: "middle" } });
      Object.assign(ws.getCell(rr, 3), { value: ":", font: huruf(s), alignment: { horizontal: "left", vertical: "middle" } });
      Object.assign(ws.getCell(rr, 4), { value: v == null ? x.teksItem : v, font: huruf(s), alignment: { horizontal: "left", vertical: "middle" } });
    });
    // MADE IN INDONESIA: kolom D, rata kanan bawah (seperti D8 contohnya)
    Object.assign(ws.getCell(r0 + 7, 4), { value: "MADE IN INDONESIA", font: huruf(np2UkuranMade(s, U)), alignment: { horizontal: "right", vertical: "bottom" } });
    // Bingkai luar A..E -- tiap label berbingkai sendiri
    for (let k = 0; k < n; k++) {
      for (let c = 1; c <= 5; c++) {
        const b = {};
        if (k === 0) b.top = garis;
        if (k === n - 1) b.bottom = garis;
        if (c === 1) b.left = garis;
        if (c === 5) b.right = garis;
        if (Object.keys(b).length) ws.getCell(r0 + k, c).border = Object.assign({}, ws.getCell(r0 + k, c).border || {}, b);
      }
    }
    r += n;
    if ((i + 1) % NP2_CETAK.perHalaman === 0 && i + 1 < m.label.length) ws.getRow(r - 1).addPageBreak();
  });
  const inci = (mm) => Math.round((mm / 25.4) * 10000) / 10000;
  // A3 (paperSize 8) tegak; skala dibulatkan ke bawah supaya tetap di dalam bidang cetak 277 mm
  Object.assign(ws.pageSetup, {
    paperSize: 8,
    orientation: "portrait",
    fitToPage: false,
    scale: Math.floor(np2Skala() * 100),
    margins: { left: inci(NP2_CETAK.margin), right: inci(NP2_CETAK.margin), top: inci(NP2_CETAK.margin), bottom: inci(NP2_CETAK.margin), header: 0, footer: 0 },
    printArea: `A$1:E$${r - 1}`,
  });
  return ws;
}
