"use strict";

/* ==================================================================
   HITUNG BIAYA IMPORT / EXPORT -- hitungannya
   (halamannya: js/views/hitung-biaya-view.js, tab di Banding Quotation)

   "Berapa biaya mengimpor master model dari China?" -- dijawab per pos
   biaya, dari tarif yang diketik atau harga acuan invoice yang sudah
   diinput (Pengajuan Dana).

   1. TERMS menentukan siapa yang membayar tiap pos (HB_PEMBELI). Import =
      kita pembelinya, export = kita penjualnya. Yang dibayar pihak lain
      tidak dihitung; tiap pos tetap bisa dicentang / dihapus centangnya.
   2. BANYAKNYA satuan (hbBanyak), sama dengan pembanding quotation:
        udara    berat tagih: yang lebih besar antara berat kotor & berat
                 volume (P x L x T / 6000, kurir / 5000), naik per 0,5 kg
        LCL      yang lebih besar antara volume (CBM) & berat (ton)
        FCL      banyaknya kontainer
        storage  dikali hari, sesudah hari gratisnya (BQ_SIMPAN_GRATIS)
      Di bawah minimumnya -- kg / CBM, atau nilai uang -- yang dipakai
      minimumnya.
   3. DUA KURS. Kurs forwarder (diketik) mengubah tarif valas ke rupiah.
      Kurs pajak -- yang dipakai form jadwal, js/core/kurs.js -- hanya
      untuk nilai pabean, dasar BM, PPN & PPh.
   4. PAJAK IMPOR dihitung hitungPungutanFasilitas (customs.js), sama
      dengan jadwal. Nilai pabean = CIF: harga barang + biaya angkut s.d.
      pelabuhan Indonesia + asuransi, yang belum termasuk menurut
      terms-nya. Yang belum diisi memakai PMK 144/2022: ongkos angkut laut
      5 / 10 / 15% dari harga barang (Pasal 8), asuransi 0,5% (Pasal 9).
   5. HARGA ACUAN (hbAcuan): nilai tengah antar vendor per satuan yang
      sama, didahulukan kiriman yang negara & ukurannya paling mirip.
      Vendor yang dikecualikan (bqKecuali) tidak ikut. Pos yang tidak
      pernah ada di invoice-invoicenya bawaannya tidak dihitung, dan
      tagihan lain yang biasa ada di sana ditambahkan.

   Tidak ada DOM di sini: masukannya objek isian `u` (HB_ISIAN_AWAL).
================================================================== */

const HB_ISIAN_AWAL = {
  arah: "import", moda: "udara", negara: "CN", terms: "FOB",
  barang: "", hs: "", nilai: "", mata: "USD", coo: "",
  kg: "", cbm: "", kontainer: "1", peti: "20", hari: "3",
  kemasan: [], // ukuran per kemasan: { n, p, l, t (cm), kg }
  kursForwarder: {}, // mata uang -> ketikan
  kursPajak: {},
  vendor: "", // tarif acuan: "" semua vendor, kunci vendor, "-" tanpa acuan
  pos: {}, // "import|udara" -> { id pos -> isian barisnya }
  tambahan: {}, // "import|udara" -> [{ id, tahap, nama }] biaya yang ditambah sendiri
};

const HB_MODA = {
  udara: { nama: ["Udara (Forwarder)", "Air (Forwarder)"], cara: "udara", transaksi: "Air" },
  kurir: { nama: ["Udara (Kurir)", "Air (Courier)"], cara: "udara", transaksi: "Air" },
  lcl: { nama: ["Laut LCL", "Sea LCL"], cara: "lcl", transaksi: "Sea" },
  fcl: { nama: ["Laut FCL", "Sea FCL"], cara: "fcl", transaksi: "Sea" },
};
const HB_MATA = ["USD", "IDR", "CNY", "KRW", "JPY", "EUR", "SGD"];

/* Terms yang posnya dibayar PEMBELI; selebihnya dibayar penjual.
   (Incoterms 2020: sampai titik mana penjual menanggung biayanya) */
const HB_PEMBELI = {
  jemput: /^EXW$/, // dari gudang penjual s.d. pelabuhan muat, dengan dokumen ekspornya
  muat: /^(?:EXW|FCA|FAS)$/, // terminal & dokumen di pelabuhan muat
  angkut: /^(?:EXW|FCA|FAS|FOB)$/, // freight
  asuransi: /^(?:EXW|FCA|FAS|FOB|CFR|CPT)$/,
  bongkar: /^[EFC]/, // terminal, D/O & antar di negara tujuan
  pabean: /^(?!DDP)/, // dokumen impor, storage, bea & pajak
};

/* Pos biaya bawaan, urut seperti di quotation. `id` yang juga kelompok
   tagihan (BQ_TAGIHAN) punya harga acuan dari invoice. per: satuannya per
   cara angkut (tanpa itu per kiriman); harian: juga per hari; persen: dari
   nilai barang; hanya / bukan: moda; lepas: baru dihitung kalau dicentang;
   nama: selain nama kelompoknya. */
const HB_PER = { udara: "kg", lcl: "wm", fcl: "kontainer" };
const HB_LAUT = { lcl: "wm", fcl: "kontainer" };
const HB_ANGKUT = [
  { id: "freight", tahap: "angkut", bayar: "angkut", per: HB_PER },
  { id: "surcharge", tahap: "angkut", bayar: "angkut", per: HB_PER },
  { id: "security", tahap: "angkut", bayar: "angkut", per: HB_PER, hanya: /udara/ },
  { id: "asuransi", tahap: "angkut", bayar: "asuransi", persen: "nilai%" },
];
const HB_POS = {
  import: [
    { id: "jemput", tahap: "asal", bayar: "jemput", bukan: /kurir/, nama: ["Pick-up dari Pemasok", "Pick-up from the Supplier"] },
    { id: "ekspor", tahap: "asal", bayar: "jemput", bukan: /kurir/, nama: ["Export Clearance di Negara Asal", "Export Clearance at Origin"] },
    { id: "thcAsal", tahap: "asal", bayar: "muat", per: HB_PER, bukan: /kurir/, nama: ["THC / Terminal di Negara Asal", "THC / Terminal at Origin"] },
    { id: "asal", tahap: "asal", bayar: "muat", bukan: /kurir/, nama: ["Handling & Dokumen di Negara Asal", "Handling & Documents at Origin"] },
    ...HB_ANGKUT,
    { id: "thc", tahap: "tujuan", bayar: "bongkar", per: HB_LAUT, bukan: /kurir/ },
    { id: "tujuan", tahap: "tujuan", bayar: "bongkar", per: HB_LAUT, hanya: /lcl/, nama: ["CFS / Co-load", "CFS / Co-load"] },
    { id: "do", tahap: "tujuan", bayar: "bongkar", bukan: /kurir/ },
    { id: "handling", tahap: "tujuan", bayar: "bongkar", bukan: /kurir/ },
    { id: "clearance", tahap: "tujuan", bayar: "pabean" },
    { id: "pib", tahap: "tujuan", bayar: "pabean", nama: ["EDI / PIB", "EDI / PIB"] },
    { id: "storage", tahap: "tujuan", bayar: "pabean", per: HB_PER, harian: true, bukan: /kurir/ },
    { id: "lolo", tahap: "tujuan", bayar: "bongkar", per: HB_LAUT, hanya: /fcl/ },
    { id: "trucking", tahap: "tujuan", bayar: "bongkar", per: { fcl: "kontainer" }, bukan: /kurir/, nama: ["Trucking ke Pabrik", "Trucking to the Factory"] },
    { id: "dokumen", tahap: "tujuan", bayar: "bongkar" },
  ],
  export: [
    { id: "trucking", tahap: "asal", bayar: "jemput", per: { fcl: "kontainer" }, bukan: /kurir/, nama: ["Trucking dari Pabrik", "Trucking from the Factory"] },
    { id: "clearance", tahap: "asal", bayar: "jemput" },
    { id: "pib", tahap: "asal", bayar: "jemput", nama: ["EDI / PEB", "EDI / PEB"] },
    { id: "coo", tahap: "asal", bayar: "jemput", lepas: true, nama: ["COO (SKA)", "Certificate of Origin"] },
    { id: "periksa", tahap: "asal", bayar: "jemput", lepas: true, nama: ["Fumigasi / ISPM-15", "Fumigation / ISPM-15"] },
    { id: "thc", tahap: "asal", bayar: "muat", per: HB_PER, bukan: /kurir/ },
    { id: "tujuan", tahap: "asal", bayar: "muat", per: HB_LAUT, hanya: /lcl/, nama: ["CFS / Co-load", "CFS / Co-load"] },
    { id: "handling", tahap: "asal", bayar: "muat", bukan: /kurir/ },
    { id: "storage", tahap: "asal", bayar: "muat", per: HB_PER, harian: true, lepas: true, bukan: /kurir/ },
    { id: "lolo", tahap: "asal", bayar: "muat", per: HB_LAUT, hanya: /fcl/ },
    { id: "awb", tahap: "asal", bayar: "muat", bukan: /kurir/ },
    { id: "dokumen", tahap: "asal", bayar: "muat" },
    ...HB_ANGKUT,
    { id: "thcTujuan", tahap: "tujuan", bayar: "bongkar", per: HB_PER, bukan: /kurir/, nama: ["THC / Terminal di Negara Tujuan", "THC / Terminal at Destination"] },
    { id: "dokTujuan", tahap: "tujuan", bayar: "bongkar", bukan: /kurir/, nama: ["D/O & Handling di Negara Tujuan", "D/O & Handling at Destination"] },
    { id: "antar", tahap: "tujuan", bayar: "bongkar", bukan: /kurir/, nama: ["Antar ke Pembeli", "Delivery to the Buyer"] },
    { id: "imporTujuan", tahap: "tujuan", bayar: "pabean", nama: ["Import Clearance di Negara Tujuan", "Import Clearance at Destination"] },
    { id: "beaTujuan", tahap: "tujuan", bayar: "pabean", persen: "cif%", nama: ["Bea & Pajak Negara Tujuan", "Duty & Tax at Destination"] },
  ],
};
const HB_TAHAP = ["asal", "angkut", "tujuan"];
const HB_KG_MINIMUM = 45; // berat tagih terkecil tarif udara forwarder
const HB_PPN_JASA = 1.1; // PPN jasa pengurusan transportasi: 10% dari nilainya x 11%
const HB_ASURANSI_PABEAN = 0.5; // % dari harga + ongkos angkut
const HB_PERTANGGUNGAN = 1.1; // yang diasuransikan: nilai CIF + 10%

const hbKunci = (u) => `${u.arah}|${u.moda}`;
// Freight & biaya di luar negeri: tarifnya lazim dalam USD, dan berbeda menurut negaranya
const hbAsing = (u, tahap) => tahap === "angkut" || tahap === (u.arah === "import" ? "asal" : "tujuan");
const hbKitaBayar = (u, siapa) => HB_PEMBELI[siapa].test(u.terms) === (u.arah === "import");
const hbNama = (pos) => (pos.nama ? tt(...pos.nama) : bqNamaTagihan(pos.id));
const hbCara = (u) => HB_MODA[u.moda].cara;

/* ---------------- ukuran & banyaknya satuan ---------------- */

// Isian ukuran -> bentuk kiriman yang dibaca bqSatuan / bqKelas. "DHL": berat volume kurir / 5000
function hbUkuran(u) {
  const n = (k) => parseInputNumber(u[k]);
  const fcl = u.moda === "fcl";
  return {
    transaksi: `${HB_MODA[u.moda].transaksi} ${u.arah === "import" ? "Import" : "Export"}`,
    vendor: u.moda === "kurir" ? "DHL" : "",
    kg: n("kg"), cbm: n("cbm"), tagih: 0, kontainer: fcl ? Math.max(1, n("kontainer")) : 0, peti: fcl ? u.peti : "", hari: n("hari"),
  };
}
// Jumlah ukuran per kemasan (P x L x T cm): { kg, cbm }, null bila belum ada yang lengkap
function hbJumlahKemasan(kemasan) {
  const isi = (kemasan || []).map((k) => {
    const [n, p, l, t, kg] = ["n", "p", "l", "t", "kg"].map((f) => parseInputNumber(k[f]));
    return { cbm: ((n || 1) * p * l * t) / 1e6, kg: (n || 1) * kg };
  });
  const jumlah = (f) => isi.reduce((a, x) => a + x[f], 0);
  return jumlah("cbm") || jumlah("kg") ? { cbm: jumlah("cbm"), kg: jumlah("kg") } : null;
}
// Banyaknya satuan tarif, sebelum minimumnya
function hbBanyak(o, dasar) {
  if (dasar === "kg") return bqUdara(o) ? Math.ceil(Math.round(Math.max(o.kg, bqBeratVolume(o)) * 2e6) / 1e6) / 2 : o.kg;
  return dasar === "wm" ? Math.max(o.cbm, o.kg / 1000) : dasar === "kontainer" ? o.kontainer : 1;
}

/* ---------------- satuan & minimum sebuah pos ---------------- */

/* "kg" | "wm" | "kontainer" | "kiriman", + "|hari" (storage); persen dari
   freight / nilai barang ("freight%", "nilai%", "cif%"); BQ_TRUK + tipe
   mobil = ongkos truk per rit dari invoice Trucking. */
const HB_SATUAN = { udara: ["kg", "kiriman"], lcl: ["wm", "kg", "kiriman"], fcl: ["kontainer", "kg", "kiriman"] };
function hbPilihanSatuan(pos, u, truk) {
  const dasar = HB_SATUAN[hbCara(u)];
  if (pos.persen) return [pos.persen, "kiriman"];
  if (pos.harian) return dasar.map((d) => (d === "kiriman" ? d : `${d}|hari`));
  return dasar.concat(pos.id === "surcharge" ? "freight%" : [], pos.id === "trucking" ? truk : []);
}
function hbSatuanBawaan(pos, u, c) {
  if (pos.persen) return pos.persen;
  if (pos.id === "surcharge" && u.moda === "kurir") return "freight%";
  // Forwarder-nya tidak pernah menagih trucking: ongkos truk yang paling sering dipakai
  if (pos.id === "trucking" && !c.pernah.has("trucking") && c.pilihanTruk.length) return c.pilihanTruk.reduce((a, b) => (c.pernahTruk.get(b) > c.pernahTruk.get(a) ? b : a));
  const d = pos.per && pos.per[hbCara(u)];
  return d ? d + (pos.harian ? "|hari" : "") : "kiriman";
}
function hbMinimumBawaan(pos, satuan, u) {
  if (satuan.endsWith("|hari")) return u.arah === "import" ? BQ_SIMPAN_GRATIS[hbCara(u)] : 0; // hari gratisnya
  if (satuan === "wm") return 1;
  return satuan === "kg" && pos.id === "freight" && u.moda === "udara" ? HB_KG_MINIMUM : 0;
}
// Minimumnya berupa apa: "banyak" (kg / CBM), "uang", "hari" (gratis), "" (tidak ada)
function hbJenisMinimum(satuan, dipilih) {
  if (satuan.endsWith("|hari")) return "hari";
  if (satuan === "kg" || satuan === "wm") return dipilih === "uang" ? "uang" : "banyak";
  return satuan.endsWith("%") ? "uang" : "";
}

/* ---------------- harga acuan ---------------- */

// Invoice yang bisa jadi acuan: transaksi & cara angkut yang sama, dua tahun terakhir
function hbRiwayat(u, o, kiriman) {
  if (u.vendor === "-") return [];
  const sejak = String(Number(todayISO().slice(0, 4)) - 2) + todayISO().slice(4);
  return kiriman.filter((k) => k.transaksi === o.transaksi && k.tanggal >= sejak && (!u.vendor || k.vendorKunci === u.vendor)
    && (hbCara(u) === "udara" ? bqKurir(k.vendor) === (u.moda === "kurir") : k.muatan === u.moda.toUpperCase()));
}
// Dibulatkan seperti yang tampil: rupiah penuh, valas & persen dua desimal
const hbBulat = (n, mata) => (mata === "IDR" ? Math.round(n) : Math.round(n * 100) / 100);

/* Harga satuan sebuah pos di invoice-invoice itu -> { nilai, n, vendor,
   negara } atau null. Didahulukan yang negaranya & kelas ukurannya sama
   (bqKelas), lalu negaranya, lalu ukurannya, lalu semuanya; `negara` ""
   = biaya lokal, negara mana pun setara. */
function hbAcuan(id, satuan, mata, c, negara) {
  const truk = satuan.startsWith(BQ_TRUK);
  const harga = (k) => {
    const pos = k.tagihan.get(truk ? satuan : id);
    if (!pos) return 0;
    if (satuan === "freight%") return k.tagihan.has("freight") ? (pos.nilai / k.tagihan.get("freight").nilai) * 100 : 0;
    const kurs = mata === "IDR" ? 1 : mata === "USD" ? k.kursInvoice : c.kursForwarder(mata);
    const q = truk ? pos.rit || 1 : satuan.endsWith("%") ? 0 : bqSatuan(k, satuan);
    return kurs && q ? pos.nilai / kurs / q : 0;
  };
  const cara = hbCara(c.u);
  const kelas = (k) => (bqKelas(k, cara) || {}).kunci;
  const ukuran = kelas(c.o);
  const titik = (truk ? c.truk : c.riwayat).map((k) => ({ k, nilai: harga(k) })).filter((x) => x.nilai > 0);
  const samaNegara = (x) => x.k.negara === negara;
  const samaUkuran = (x) => ukuran !== undefined && kelas(x.k) === ukuran;
  const urut = [bqIkutUkuran(id) && ((x) => samaNegara(x) && samaUkuran(x)), samaNegara, bqIkutUkuran(id) && samaUkuran, () => true].filter((f) => f && (negara || f !== samaNegara));
  const pakai = urut.map((f) => titik.filter(f)).find((x) => x.length);
  if (!pakai) return null;
  const perVendor = new Map();
  pakai.forEach((x) => perVendor.set(x.k.vendorKunci, (perVendor.get(x.k.vendorKunci) || []).concat(x.nilai)));
  return { nilai: hbBulat(lapMedian([...perVendor.values()].map(lapMedian)), satuan.endsWith("%") ? "%" : mata), n: pakai.length, vendor: perVendor.size, negara: !!negara && pakai.every(samaNegara) };
}

/* Storage impor tanpa invoice acuan: tarif resmi terminalnya, dirata-rata
   per hari yang ditagih. FCL: TPK Koja (1 Nov 2023), hari kedua 300% &
   berikutnya 600% dari tarif dasar per kontainer; udara: PT JAS (5 Okt
   2020), Rp 2.380 per kg per hari, mulai hari kesepuluh 150%. */
const HB_STORAGE_KOJA = { 20: 42500, 40: 85000, 45: 106250 };
function hbStorageResmi(satuan, u, ditagih) {
  if (u.arah !== "import" || !ditagih) return null;
  const rata = (kali) => Array.from({ length: ditagih }, (_, i) => kali(i)).reduce((a, b) => a + b, 0) / ditagih;
  if (satuan === "kontainer|hari") return { nilai: Math.round(HB_STORAGE_KOJA[u.peti] * rata((i) => (i ? 6 : 3))), resmi: tt("tarif TPK Koja 2023", "TPK Koja tariff 2023") };
  return satuan === "kg|hari" ? { nilai: Math.round(2380 * rata((i) => (i < 7 ? 1 : 1.5))), resmi: tt("tarif PT JAS 2020", "PT JAS tariff 2020") } : null;
}

/* ---------------- daftar pos ---------------- */

/* Pos bawaan arah & modanya, lalu tagihan lain yang biasa ada di invoice-
   invoicenya (BQ_LAZIM), lalu yang ditambah sendiri. */
function hbDaftarPos(c) {
  const { u } = c;
  const bawaan = HB_POS[u.arah].filter((p) => !(p.hanya && !p.hanya.test(u.moda)) && !(p.bukan && p.bukan.test(u.moda)));
  const lokal = u.arah === "import" ? { tahap: "tujuan", bayar: "bongkar" } : { tahap: "asal", bayar: "muat" };
  const lazim = [...c.pernah].filter(([id, n]) => c.riwayat.length > 1 && n / c.riwayat.length >= BQ_LAZIM && !bawaan.some((p) => p.id === id)).map(([id]) => Object.assign({ id, per: (BQ_PER_ID.get(id) || {}).per }, lokal));
  const sendiri = (u.tambahan[hbKunci(u)] || []).map((x) => ({ id: x.id, tahap: x.tahap, sendiri: true, nama: [x.nama, x.nama] }));
  return HB_TAHAP.flatMap((tahap) => bawaan.concat(lazim.sort((a, b) => bqUrutTagihan(a.id, b.id)), sendiri).filter((p) => p.tahap === tahap));
}

/* ---------------- menghitung ---------------- */

const hbDiketik = (v) => String(v == null ? "" : v).trim() !== "";

// Berapa kiriman yang ditagih tiap kelompok: id -> banyaknya
function hbBanyakTagihan(kiriman) {
  const n = new Map();
  kiriman.forEach((k) => k.tagihan.forEach((_, id) => n.set(id, (n.get(id) || 0) + 1)));
  return n;
}
const HB_CUKUP = 3; // sebanyak ini invoicenya, yang tidak pernah ditagih dianggap memang tidak ada

/* sumber = { kiriman (bqHal.semua), kursPajak(mata) }. Hasil:
     tagih    { q, dasar, volume } yang ditagih dari ukurannya
     tahap    [{ id, baris, lain: [pos yang dibayar pihak lain], idr }]
     baris    { id, pos, pilihan (satuan), ikut, jarang (tidak pernah ada di
              invoice acuannya), satuan, mata, tarif, diketik,
              acuan, banyak, hari, q, minimum, jenisMinimum, kena & kenaUang
              (minimumnya dipakai), nilai (dalam mata), dasar (persen), idr,
              pajak (idr menurut kurs pajak) }
     pabean   { barang, angkut, asuransi, cif, kira } (impor saja), dalam
              rupiah menurut kurs pajak; kira = yang memakai PMK 144/2022
     pajak    [{ id: "bm" | "ppn" | "pph" | "jasa", ikut, tarif, dasar, idr }]
     total    { biaya, pajak, semua, barang }; mata: valas yang dipakai */
function hbHitung(u, sumber) {
  const o = hbUkuran(u);
  const c = { u, o, riwayat: hbRiwayat(u, o, sumber.kiriman), truk: sumber.kiriman.filter((k) => k.transaksi === "Trucking") };
  c.kursPajak = (mata) => (mata === "IDR" ? 1 : parseInputNumber(u.kursPajak[mata]) || sumber.kursPajak(mata) || 0);
  c.kursForwarder = (mata) => (mata === "IDR" ? 1 : parseInputNumber(u.kursForwarder[mata]) || c.kursPajak(mata));
  c.pernah = hbBanyakTagihan(c.riwayat);
  c.pernahTruk = hbBanyakTagihan(c.truk);
  c.pilihanTruk = [...c.pernahTruk.keys()].filter((id) => id.startsWith(BQ_TRUK) && id !== BQ_TRUK).sort(bqUrutTagihan);
  const milik = u.pos[hbKunci(u)] || {};
  const barang = parseInputNumber(u.nilai);
  const impor = u.arah === "import";

  const semua = hbDaftarPos(c).map((pos) => ({ pos, b: milik[pos.id] || {}, kita: pos.sendiri || hbKitaBayar(u, pos.bayar) }));
  const baris = semua.filter((x) => x.kita || x.b.ikut === true).map(({ pos, b }) => {
    const pilihan = hbPilihanSatuan(pos, u, c.pilihanTruk);
    const satuan = pilihan.includes(b.satuan) ? b.satuan : hbSatuanBawaan(pos, u, c);
    const [dasar, harian] = satuan.split("|");
    const asing = hbAsing(u, pos.tahap);
    const mata = b.mata || (asing ? "USD" : "IDR");
    const jenisMinimum = hbJenisMinimum(satuan, b.jenisMinimum);
    const minimum = hbDiketik(b.minimum) ? parseInputNumber(b.minimum) : jenisMinimum === "uang" ? 0 : hbMinimumBawaan(pos, satuan, u);
    const hari = harian ? Math.max(0, o.hari - minimum) : 1;
    const banyak = hbBanyak(o, dasar);
    // Storage LCL: kolom minimumnya berisi hari gratis, minimum volumenya tetap 1
    const terkecil = jenisMinimum === "banyak" ? minimum : dasar === "wm" ? 1 : 0;
    const kena = banyak > 0 && banyak < terkecil;
    const acuan = hbAcuan(pos.id, satuan, mata, c, asing ? u.negara : "") || (harian && mata === "IDR" ? hbStorageResmi(satuan, u, hari) : null);
    const diketik = hbDiketik(b.tarif);
    const jarang = !diketik && !acuan && c.riwayat.length >= HB_CUKUP && BQ_PER_ID.has(pos.id) && !c.pernah.has(pos.id);
    return {
      id: pos.id, pos, pilihan, satuan, mata, jenisMinimum, minimum, kena, hari: harian ? hari : 0, acuan, diketik, jarang,
      ikut: b.ikut == null ? diketik || !(pos.lepas || jarang) : b.ikut,
      banyak: kena ? terkecil : banyak,
      q: (kena ? terkecil : banyak) * hari,
      tarif: diketik ? parseInputNumber(b.tarif) : acuan ? acuan.nilai : 0,
    };
  });
  const cari = (id) => baris.find((x) => x.id === id);
  const uang = (x, nilai, kurs) => {
    x.kenaUang = x.jenisMinimum === "uang" && nilai > 0 && nilai < x.minimum;
    return (x.kenaUang ? x.minimum : nilai) * kurs(x.mata);
  };
  // Yang per satuan dulu, lalu persen dari freight, lalu persen dari nilai barang
  baris.filter((x) => !x.satuan.endsWith("%")).forEach((x) => {
    x.nilai = x.tarif * x.q;
    x.idr = uang(x, x.nilai, c.kursForwarder);
    x.pajak = uang(x, x.nilai, c.kursPajak);
  });
  const persen = (x, dasar, kurs) => uang(x, (dasar * x.tarif) / 100 / (kurs(x.mata) || 1), kurs);
  const freight = cari("freight");
  baris.filter((x) => x.satuan === "freight%").forEach((x) => {
    x.dasar = freight ? freight.idr : 0;
    x.idr = persen(x, x.dasar, c.kursForwarder);
    x.pajak = persen(x, freight ? freight.pajak : 0, c.kursPajak);
  });
  /* Ongkos sampai pelabuhan tujuan yang belum termasuk di harga barangnya
     (terms E & F) -- dasar asuransi & nilai pabean */
  const terpisah = HB_PEMBELI.angkut.test(u.terms);
  const angkutan = (kolom) => (terpisah ? baris.filter((x) => x.ikut && x.pos.tahap !== "tujuan" && x.id !== "asuransi").reduce((n, x) => n + x[kolom], 0) : 0);
  baris.filter((x) => /^(?:nilai|cif)%$/.test(x.satuan)).forEach((x) => {
    const kali = x.satuan === "nilai%" ? HB_PERTANGGUNGAN : 1;
    x.dasar = (barang * c.kursForwarder(u.mata) + angkutan("idr")) * kali;
    x.idr = persen(x, x.dasar, c.kursForwarder);
    x.pajak = persen(x, (barang * c.kursPajak(u.mata) + angkutan("pajak")) * kali, c.kursPajak);
  });

  const biaya = baris.filter((x) => x.ikut).reduce((n, x) => n + Math.round(x.idr), 0);
  const pabean = impor ? hbNilaiPabean(u, barang * c.kursPajak(u.mata), angkutan("pajak"), freight, cari("asuransi")) : null;
  const pajak = hbPajak(u, milik, pabean, baris);
  const jumlahPajak = pajak.filter((x) => x.ikut).reduce((n, x) => n + x.idr, 0);
  const tarifKg = hbCara(u) === "fcl" ? "kontainer" : hbCara(u) === "lcl" ? "wm" : "kg";
  return {
    c, baris, pabean, pajak,
    tagih: { dasar: tarifKg, q: hbBanyak(o, tarifKg), volume: tarifKg === "kg" && bqBeratVolume(o) > o.kg },
    tahap: HB_TAHAP.map((id) => {
      const milikTahap = baris.filter((x) => x.pos.tahap === id);
      return { id, baris: milikTahap, lain: semua.filter((x) => x.pos.tahap === id && !baris.some((y) => y.id === x.pos.id)).map((x) => x.pos), idr: milikTahap.filter((x) => x.ikut).reduce((n, x) => n + Math.round(x.idr), 0) };
    }),
    total: { biaya, pajak: jumlahPajak, semua: biaya + jumlahPajak, barang: Math.round(barang * c.kursForwarder(u.mata)) },
    mata: [...new Set(["USD"].concat(baris.filter((x) => x.ikut).map((x) => x.mata)))].filter((m) => m !== "IDR"),
  };
}

/* Ongkos angkut laut yang tidak diketahui, dalam persen dari harga barang
   (PMK 144/2022 Pasal 8): ASEAN 5, Asia lainnya & Australia 10, selain itu 15 */
const HB_ASIA = "CN HK MO TW JP KR KP MN IN PK BD LK NP BT MV AF IR IQ SA AE QA KW BH OM YE JO LB SY IL PS TR KZ UZ KG TJ TM AZ AM GE AU".split(" ");
const hbPersenAngkut = (negara) => (NEGARA_ASEAN.includes(negara) ? 5 : HB_ASIA.includes(negara) ? 10 : 15);

/* Nilai pabean (CIF) dalam rupiah menurut kurs pajak. Freight yang tidak
   dicentang tetap bagian dari nilai pabean: barangnya tetap diangkut. */
function hbNilaiPabean(u, barang, angkutan, freight, asuransi) {
  const kira = {};
  let angkut = angkutan;
  if (HB_PEMBELI.angkut.test(u.terms)) {
    if (freight && !freight.ikut) angkut += freight.pajak;
    if (!(freight && freight.pajak) && HB_MODA[u.moda].transaksi === "Sea") angkut += (barang * (kira.angkut = hbPersenAngkut(u.negara))) / 100;
    else if (!(freight && freight.pajak)) kira.tanpaAngkut = true;
  }
  let premi = 0;
  if (HB_PEMBELI.asuransi.test(u.terms)) {
    premi = asuransi && asuransi.ikut ? asuransi.pajak : 0;
    if (!premi) premi = ((barang + angkut) * (kira.asuransi = HB_ASURANSI_PABEAN)) / 100;
  }
  return { barang, angkut, asuransi: premi, cif: barang + angkut + premi, kira };
}

// Tarif BM umum HS-nya & tarif COO yang dipilih: { tarif, umum, coo, asal: "umum" | "coo" | "bawaan" }
function hbTarifBm(u) {
  const umum = bmUmumHs(u.hs);
  const p = u.coo ? tarifPrefUntuk(u.hs, u.coo) : null;
  const coo = p ? p.tarif : null;
  if (coo != null && !(umum != null && umum < coo)) return { tarif: coo, umum, coo, asal: "coo" };
  return umum == null ? { tarif: 5, umum, coo, asal: "bawaan" } : { tarif: umum, umum, coo, asal: "umum" };
}

/* BM, PPN & PPh 22 impor, lalu PPN jasa forwarder (1,1% dari semua biaya
   kecuali asuransi & pajak luar negeri). Pungutan yang tidak dicentang
   dianggap dibebaskan, jadi BM-nya juga tidak ikut dasar PPN & PPh. */
function hbPajak(u, milik, pabean, baris) {
  const isian = (id, bawaan) => {
    const b = milik[id] || {};
    const diketik = id !== "ppn" && hbDiketik(b.tarif);
    return { id, diketik, bawaan, tarif: diketik ? parseInputNumber(b.tarif) : bawaan, ikut: b.ikut == null ? id === "jasa" || hbKitaBayar(u, "pabean") : b.ikut };
  };
  const hasil = [];
  if (pabean) {
    const asalBm = hbTarifBm(u);
    const bm = Object.assign(isian("bm", asalBm.tarif), { asalBm });
    const ppn = isian("ppn", TARIF_PPN_IMPOR);
    const pph = isian("pph", TARIF_PPH_IMPOR);
    const skb = [[bm, "BM"], [ppn, "PPN"], [pph, "PPH"]].filter(([x]) => !x.ikut).map(([, jenis]) => ({ jenis }));
    const { tabel, seri } = hitungPungutanFasilitas({ items: [{ qty: 1, harga: pabean.barang, dataPabean: { tarifBm: bm.tarif, tarifPph: pph.tarif }, skb }], freightUsd: pabean.angkut, asuransiUsd: pabean.asuransi, ndpbm: 1 });
    bm.dasar = pabean.cif;
    ppn.dasar = seri[0].nilaiImpor;
    pph.dasar = Math.floor(ppn.dasar / 1000) * 1000; // ribuan penuh, seperti di hitungPungutanFasilitas
    [[bm, "BM"], [ppn, "PPN"], [pph, "PPh"]].forEach(([x, jenis]) => hasil.push(Object.assign(x, { idr: tabel[jenis][PUNGUTAN_KOLOM_DIBAYAR] + tabel[jenis][PUNGUTAN_KOLOM_DIBEBASKAN] })));
  }
  const jasa = isian("jasa", HB_PPN_JASA);
  jasa.dasar = baris.filter((x) => x.ikut && x.id !== "asuransi" && x.id !== "beaTujuan").reduce((n, x) => n + Math.round(x.idr), 0);
  jasa.idr = Math.round((jasa.dasar * jasa.tarif) / 100);
  return hasil.concat(jasa);
}
