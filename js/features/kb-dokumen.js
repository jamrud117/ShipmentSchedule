"use strict";

/* ==================================================================
   MENYUSUN DOKUMEN BC (MODUL_KB) -- tanpa menyentuh layar

   Isi satu dokumen (kolom kb_dokumen.isi):
     { kepala: { <kunci KB_ISIAN>: nilai },
       pihak: { <kode entitas CEISA>: { <kunci KB_PIHAK_ISIAN>: nilai } },
       dokumen:   [{ kode, nomor, tanggal }],
       kemasan:   [{ jumlah, jenis, merek }],
       kontainer: [{ nomor, ukuran, jenis, tipe }],
       jaminan:   [{ jenis, nomor, tanggal, nilai, jatuhTempo, penjamin }],
       barang:    [{ <kunci KB_BARANG>: nilai, bahan: [bahan baku] }] }
   bahan baku: { impor: true|false, kode, uraian, hs, jumlah, satuan, nilai,
   harga, tarifBm, asalKode, asalNomor, asalTanggal, asalAju, asalSeri }
   -- nilai = CIF dalam valuta (impor), harga = harga perolehan rupiah (lokal).

   kbIsiAwal        dokumen kosong: data perusahaan & penanda tangannya terisi
   kbIsiDariJadwal  disalin dari jadwalnya, jadi tidak diketik ulang
   kbHitung         jumlah nilai, berat & pungutannya
   kbPeriksa        yang masih kurang sebelum bisa diajukan
   kbAlokasiBahan   bahan baku menurut konversi, dari pemasukan paling lama (FIFO)
================================================================== */

const kbAngka = (v) => {
  const n = typeof v === "number" ? v : parseLooseNumber(v);
  return isFinite(n) ? n : 0;
};
const kbTeks = (v) => String(v == null ? "" : v).replace(/\s+/g, " ").trim();
const kbBulat = (n, desimal) => Math.round(n * 10 ** desimal) / 10 ** desimal;
const kbKosong = (v) => v == null || kbTeks(v) === "";
// CEISA memakai kode pelabuhan UN/LOCODE ("IDTPP"), bukan kode pendek papan jadwal
const kbPelabuhan = (teks) => (resolvePortEntry(teks) || {}).unlocode || "";

/* DATA PERUSAHAAN: yang diisi di tab Kesiapan, selebihnya data yang sudah
   dipakai Data PIB (DP_PERUSAHAAN). */
function kbPerusahaan() {
  const s = kbSetelan;
  const d = DP_PERUSAHAAN;
  return {
    nama: s.nama || d.pib.nama, alamat: s.alamat || d.pib.alamat, npwp: s.npwp || d.npwp, nitku: s.nitku || d.nitku, nib: s.nib || d.pib.nib,
    izinNomor: s.izinNomor || "", izinTanggal: s.izinTanggal || "", kantor: s.kantor || "", kodeAju: s.kodeAju || "",
    ttdNama: s.ttdNama || "", ttdJabatan: s.ttdJabatan || "", ttdKota: s.ttdKota || "",
  };
}

function kbIsiAwal(jenis) {
  const def = KB_DOK[jenis];
  const p = kbPerusahaan();
  const kepala = {
    kodeKantor: p.kantor, kodeJenisTpb: "1", kodeTujuanTpb: "1", kodeTujuanPengiriman: "1", kodeLokasiBayar: "1", kodeWajibBayar: "1",
    kodeCaraAngkut: jenis === "23" ? "" : "3", namaPengangkut: jenis === "23" ? "" : "TRUK", kodeValuta: "USD", kodeAsuransi: "LN",
    kota: p.ttdKota, tanggalTtd: todayISO(), nama: p.ttdNama, jabatan: p.ttdJabatan,
  };
  // Hanya isian milik dokumen ini
  const berlaku = new Set(KB_ISIAN.filter((f) => kbIsianBerlaku(f, jenis)).map((f) => f.k));
  Object.keys(kepala).forEach((k) => (!berlaku.has(k) || kepala[k] === "") && delete kepala[k]);
  const sendiri = { npwp: p.npwp, nitku: p.nitku, nama: p.nama, alamat: p.alamat };
  return {
    kepala,
    pihak: { 3: { ...sendiri, nib: p.nib, izinNomor: p.izinNomor, izinTanggal: p.izinTanggal }, 7: sendiri, [def.lawan]: {} },
    dokumen: p.izinNomor ? [{ kode: "920", nomor: p.izinNomor, tanggal: p.izinTanggal }] : [],
    kemasan: [], kontainer: [], jaminan: [], barang: [],
  };
}

/* ---------- dari jadwal ---------- */

// Kategori barang CEISA menurut Goods Category jadwal
const KB_KATEGORI_JENIS = { "BAHAN BAKU": "2", "BARANG PENOLONG": "2", "BARANG MODAL": "3", "BARANG JADI": "1", SPAREPART: "8" };
// Nilai CEISA "-" / "TANPA MEREK" tetap isian; kode barang "-" berarti belum berkode
const kbKodeBarang = (v) => (/^-*$/.test(kbTeks(v)) ? "" : kbTeks(v).toUpperCase());

function kbBarangDariJadwal(s, jenis) {
  return (s.items || []).filter((it) => kbTeks(it.namaBarang)).map((it) => {
    const nilai = kbBulat(kbAngka(it.qty) * kbAngka(it.harga), 4);
    const dp = it.dataPabean || {};
    const b = {
      kode: kbKodeBarang(it.kodeBarang), hs: String(it.hsCode || "").replace(/\D/g, ""), kategori: KB_KATEGORI_JENIS[normalisasiJenisBarang(it.jenisBarang)] || "",
      uraian: kbTeks(it.namaBarang), merek: kbTeks(it.merek), tipe: kbTeks(it.tipe), ukuran: kbTeks(it.ukuran), spesifikasi: kbTeks(it.spesifikasiLain),
      kondisi: kbTeks(it.kondisiBarang), jumlah: kbAngka(it.qty), satuan: kbTeks(it.satuan).toUpperCase(), negaraAsal: kbTeks(it.negaraAsal).toUpperCase(),
      kemasan: extractLeadingNumber(String(it.packing || "")) || 0, jenisKemasan: pdfcKodeKemasan(it.packingUnit),
      netto: kbAngka(it.netto), bruto: kbAngka(it.bruto), nilai, harga: nilai,
    };
    if (jenis === "23") {
      b.tarifBm = tarifBmBarangBerlaku(it, 5).tarif;
      b.tarifPph = dpAda(dp.tarifPph) ? dp.tarifPph : TARIF_PPH_IMPOR;
    } else {
      // Local Sale dijual dalam rupiah: nilai valutanya dihitung dari bahan bakunya atau diisi sendiri
      if (mataJadwal(s) === "IDR") delete b.nilai;
      else delete b.harga;
      b.kategori = b.kategori || "1";
    }
    KB_BARANG.forEach((f) => !kbBarangBerlaku(f, jenis) && delete b[f.k]);
    Object.keys(b).forEach((k) => (b[k] === "" || (b[k] === 0 && !/^tarif/.test(k))) && delete b[k]);
    return b;
  });
}

function kbIsiDariJadwal(s, jenis) {
  const isi = kbIsiAwal(jenis);
  const impor = s.mode !== "export";
  const dp = dpEfektif(s);
  const pihakDp = dp.pihak || {};
  const k = isi.kepala;
  const pasang = (kunci, nilai) => {
    if (!kbKosong(nilai)) k[kunci] = nilai;
  };
  if (impor) {
    const udara = s.transport === "udara";
    pasang("kodeKantorBongkar", dp.kodeKantor);
    pasang("kodeCaraAngkut", udara ? "4" : "1");
    pasang("namaPengangkut", s.vessel);
    pasang("nomorPengangkut", s.voyage);
    pasang("kodeBendera", dp.bendera);
    pasang("nomorBc11", dp.bc11Nomor);
    pasang("tanggalBc11", dp.bc11Tanggal);
    pasang("posBc11", dp.bc11Pos);
    pasang("subPosBc11", dp.bc11SubPos);
    pasang("kodePelMuat", kbPelabuhan(s.origin));
    pasang("kodePelTransit", dp.pelabuhanTransit);
    pasang("kodePelBongkar", kbPelabuhan(s.destination));
    pasang("kodeTps", dp.tempatTimbun);
    pasang("tanggalTiba", milestoneDateOf(s, "berth") || effectiveEta(s));
    pasang("kodeIncoterm", s.incoterm);
    pasang("kodeValuta", dp.valuta);
    pasang("kodeAsuransi", dp.kodeAsuransi);
    ["freight", "insurance", "ndpbm"].forEach((f) => kbAngka(s[f]) && pasang(f === "insurance" ? "asuransi" : f, kbAngka(s[f])));
    isi.pihak[5] = { ...pihakDp.pengirim };
    isi.pihak[7] = { npwp: (pihakDp.pemilik || {}).identitas, nitku: (pihakDp.pemilik || {}).nitku, nama: (pihakDp.pemilik || {}).nama, alamat: (pihakDp.pemilik || {}).alamat };
    isi.kontainer = pdfcKontainer(s.container).map((x) => ({
      nomor: x["NOMOR KONTAINER"], ukuran: x["KODE UKURAN KONTAINER"], jenis: x["KODE JENIS KONTAINER"] || kodeMuatanKiriman(s), tipe: kodeTipeKontainer(s.containerType) || "1",
    }));
  } else {
    pasang("nomorPengangkut", nopolJadwal(s));
    const m = masterKenal("customer", s.party);
    isi.pihak[KB_DOK[jenis].lawan] = {
      nama: kbTeks(s.party), alamat: m ? masterAlamat(m.isian).replace(/\n/g, " ") : (pihakDp.pembeli || {}).alamat, npwp: m ? String(m.isian.npwp || "").replace(/\D/g, "") : "",
    };
  }
  // Dokumen jadwalnya (invoice, packing list, B/L-AWB, fasilitas); yang tanpa kode CEISA tidak bisa dikirim
  isi.dokumen = dpDokumenJadwal(s).filter((d) => d.kode && d.nomor).map((d) => ({ kode: d.kode, nomor: d.nomor, tanggal: d.tanggal })).concat(isi.dokumen);
  isi.barang = kbBarangDariJadwal(s, jenis);
  isi.kemasan = kbKemasanDariBarang(isi.barang, dp.merekKemasan);
  return isi;
}
// Kode jenis muatan peti kemas (8 FCL, 7 LCL) dari jadwalnya
const kodeMuatanKiriman = (s) => ({ FCL: "8", LCL: "7" })[muatanDariKode(muatanKiriman(s))] || "";

// Kemasan dijumlahkan per jenisnya dari tiap barang
function kbKemasanDariBarang(barang, merek) {
  const peta = new Map();
  barang.forEach((b) => b.kemasan && peta.set(b.jenisKemasan || "", (peta.get(b.jenisKemasan || "") || 0) + kbAngka(b.kemasan)));
  return [...peta].map(([jenis, jumlah]) => ({ jumlah, jenis, merek: merek || "" }));
}

/* ---------- hitungan ---------- */

/* Jumlah & pungutannya. Aturan pungutan impornya SATU dengan jadwal
   (hitungPungutanFasilitas, core/customs.js: per seri, pembulatan CEISA).
   BC 2.5 dihitung dari bahan baku impornya -- barang tanpa rincian bahan
   dari nilainya sendiri -- ditambah PPN bahan asal dalam negeri. BC 4.0 &
   4.1: PPN dari harga penyerahan. Hasilnya perkiraan; angka resminya
   dihitung CEISA. */
function kbHitung(isi, jenis) {
  const def = KB_DOK[jenis];
  const k = isi.kepala || {};
  const barang = isi.barang || [];
  const jumlah = (kunci) => kbBulat(barang.reduce((n, b) => n + kbAngka(b[kunci]), 0), 4);
  const nilai = jumlah("nilai");
  const freight = jenis === "23" ? kbAngka(k.freight) : 0;
  const asuransi = jenis === "23" ? kbAngka(k.asuransi) : 0;
  const ndpbm = def.impor ? kbAngka(k.ndpbm) : 0;
  const hasil = {
    nilai, freight, asuransi, ndpbm, cif: kbBulat(nilai + freight + asuransi, 4), harga: jumlah("harga"),
    netto: jumlah("netto"), bruto: jumlah("bruto"), volume: jumlah("volume"), kemasan: (isi.kemasan || []).reduce((n, x) => n + kbAngka(x.jumlah), 0),
  };
  hasil.pabean = kbBulat(hasil.cif * ndpbm, 2);

  const perlakuan = KB_PERLAKUAN[def.pungutan] || {};
  const seri = barang.map(() => ({ BM: 0, PPN: 0, PPh: 0, pabean: 0 }));
  const tarifBm = (x) => (kbKosong(x.tarifBm) ? 5 : kbAngka(x.tarifBm));
  const tarifPph = (x) => (kbKosong(x.tarifPph) ? TARIF_PPH_IMPOR : kbAngka(x.tarifPph));
  hasil.bahan = []; // pungutan tiap bahan baku (BC 2.5): { seri, ke, BM, PPN, PPh, tarifBm, tarifPph }
  if (def.impor && def.pungutan) {
    const dasar = def.pungutan === "bayar"
      ? barang.flatMap((b, i) => ((b.bahan || []).length ? b.bahan.map((x, ke) => ({ ...x, seri: i, ke })).filter((x) => x.impor) : [{ ...b, seri: i }]))
      : barang.map((b, i) => ({ ...b, seri: i }));
    const n = hitungPungutanFasilitas({
      items: dasar.map((x) => ({ qty: 1, harga: kbAngka(x.nilai), dataPabean: { tarifBm: tarifBm(x), tarifPph: tarifPph(x) } })),
      freightUsd: freight, asuransiUsd: asuransi, ndpbm,
    });
    dasar.forEach((x, i) => {
      const s = n.seri[i];
      seri[x.seri].BM += s.bm;
      seri[x.seri].PPN += s.ppn;
      seri[x.seri].PPh += s.pph;
      seri[x.seri].pabean += s.nilaiPabean;
      if (x.ke != null) hasil.bahan.push({ seri: x.seri, ke: x.ke, BM: kbBulat(s.bm, 2), PPN: s.ppn, PPh: kbBulat(s.pph, 2), tarifBm: tarifBm(x), tarifPph: tarifPph(x) });
    });
    // Bahan asal dalam negeri: PPN-nya saja
    if (def.pungutan === "bayar")
      barang.forEach((b, i) => (b.bahan || []).forEach((x, ke) => {
        if (x.impor) return;
        const ppn = Math.floor((kbAngka(x.harga) * TARIF_PPN_IMPOR) / 100);
        seri[i].PPN += ppn;
        hasil.bahan.push({ seri: i, ke, PPN: ppn });
      }));
  } else if (def.pungutan) {
    barang.forEach((b, i) => (seri[i].PPN = Math.floor((kbAngka(b.harga) * TARIF_PPN_IMPOR) / 100)));
  }
  const total = (j) => seri.reduce((n, s) => n + s[j], 0);
  hasil.seri = seri.map((s) => ({ BM: kbBulat(s.BM, 2), PPN: kbBulat(s.PPN, 2), PPh: kbBulat(s.PPh, 2), pabean: kbBulat(s.pabean, 2) }));
  hasil.pungutan = {};
  Object.keys(perlakuan).forEach((j) => (hasil.pungutan[j] = { nilai: j === "BM" ? bulatkanBm(total(j)) : Math.floor(kbBulat(total(j), 4)), cara: perlakuan[j] }));
  hasil.totalPungutan = Object.values(hasil.pungutan).reduce((n, x) => n + x.nilai, 0);
  return hasil;
}

/* ---------- bahan baku menurut konversi ---------- */

/* Kebutuhan bahan satu barang jadi, lengkap dengan dokumen pemasukannya:
   yang masuk lebih dulu dianggap dipakai lebih dulu (FIFO).
     konversi  [{ kode_bahan, pakai, sisa_persen }] milik barang jadinya
     mutasi    Map kode bahan -> semua mutasinya (baris kb_mutasi)
   Hasil { bahan: [...], kurang: [{ kode, jumlah }] } -- kurang = kebutuhan
   yang tidak tertutup stok yang pernah masuk. */
function kbAlokasiBahan(jumlahJadi, konversi, mutasi, barangDari) {
  const bahan = [];
  const kurang = [];
  konversi.forEach((kv) => {
    const info = barangDari(kv.kode_bahan) || { nama: kv.kode_bahan, satuan: "", hs_code: "" };
    let butuh = kbBulat((jumlahJadi * Number(kv.pakai)) / (1 - Number(kv.sisa_persen || 0) / 100), 4);
    const baris = (mutasi.get(kv.kode_bahan) || []).filter((m) => !m.dibatalkan && !m.batal_untuk);
    const masuk = baris.filter((m) => Number(m.jumlah) > 0).sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.nomor - b.nomor);
    // Yang sudah terpakai sebelumnya dihabiskan dari pemasukan paling lama
    let terpakai = -baris.filter((m) => Number(m.jumlah) < 0).reduce((n, m) => n + Number(m.jumlah), 0);
    masuk.forEach((m) => {
      if (butuh <= 0) return;
      let sisa = Number(m.jumlah);
      const habis = Math.min(sisa, terpakai);
      terpakai -= habis;
      sisa = kbBulat(sisa - habis, 4);
      const ambil = Math.min(sisa, butuh);
      if (ambil <= 0) return;
      butuh = kbBulat(butuh - ambil, 4);
      const impor = ["23", "27"].includes(m.dok_kode);
      const bagian = m.nilai == null ? null : kbBulat((Number(m.nilai) * ambil) / Number(m.jumlah), 4);
      bahan.push({
        impor, kode: kv.kode_bahan, uraian: info.nama, hs: info.hs_code || "", jumlah: kbBulat(ambil, 4), satuan: info.satuan,
        ...(bagian == null ? {} : impor ? { nilai: bagian } : { harga: bagian }),
        asalKode: m.dok_kode || "", asalNomor: m.dok_nomor || "", asalTanggal: m.dok_tanggal || "", asalAju: m.dok_aju || "", asalSeri: m.dok_seri || "",
      });
    });
    if (butuh > 0) kurang.push({ kode: kv.kode_bahan, jumlah: butuh });
  });
  return { bahan, kurang };
}

/* ---------- pemeriksaan kelengkapan ---------- */

const KB_RE_AJU = /^\d{6}[A-Z0-9]{6}\d{14}$/;
// Dokumen pendukung yang wajib ada: [kode yang diterima, sebutannya]
const KB_WAJIB_DOKUMEN = {
  23: [[["380"], "Invoice"], [["217"], "Packing List"], [["704", "705", "740", "741"], "B/L / AWB"]],
  25: [[["217", "640"], ["Packing List atau Surat Jalan", "Packing List or Delivery Order"]]],
  27: [[["217", "640"], ["Packing List atau Surat Jalan", "Packing List or Delivery Order"]]],
  40: [[["217", "640", "380", "388"], ["Packing List, Surat Jalan, atau Invoice", "Packing List, Delivery Order or Invoice"]]],
  41: [[["217", "640"], ["Packing List atau Surat Jalan", "Packing List or Delivery Order"]]],
};

/* Yang masih kurang: [{ tab, sel, teks }] -- tab & sel = letak kotaknya di
   formulir (kb-dokumen-view.js). Kosong = siap diajukan. */
function kbPeriksa(dok) {
  const { jenis, isi } = dok;
  const def = KB_DOK[jenis];
  const kurang = [];
  const tambah = (tab, sel, id, en) => kurang.push({ tab, sel, teks: tt(id, en) });
  const nama = (pasangan) => tt(pasangan[0], pasangan[1]);

  const aju = kbTeks(dok.nomor_aju).toUpperCase();
  if (!aju) tambah("header", "aju", "Nomor aju belum diambil", "No AJU number yet");
  else if (!KB_RE_AJU.test(aju)) tambah("header", "aju", "Nomor aju harus 26 karakter", "The AJU number must be 26 characters");
  else if (bcDariAju(aju) !== String(jenis)) tambah("header", "aju", `Nomor aju ini bukan untuk ${namaBc(jenis)}`, `This AJU number is not for ${namaBc(jenis)}`);

  KB_ISIAN.filter((f) => f.wajib && kbIsianBerlaku(f, jenis)).forEach((f) => {
    if (kbKosong(isi.kepala[f.k])) tambah(f.tab, `kepala.${f.k}`, `${nama(f.label)} belum diisi`, `${nama(f.label)} is empty`);
  });
  ["3", def.lawan, "7"].forEach((p) => {
    const x = isi.pihak[p] || {};
    KB_PIHAK[p].isian.filter((f) => f !== "nitku" && f !== "nib").forEach((f) => {
      if (kbKosong(x[f])) tambah("entitas", `pihak.${p}.${f}`, `${nama(KB_PIHAK_ISIAN[f].label)} ${nama(KB_PIHAK[p].label)} belum diisi`, `${nama(KB_PIHAK[p].label)}: ${nama(KB_PIHAK_ISIAN[f].label)} is empty`);
    });
    if (!kbKosong(x.npwp) && !/^\d{16}$/.test(x.npwp)) tambah("entitas", `pihak.${p}.npwp`, `NPWP ${nama(KB_PIHAK[p].label)} harus 16 angka`, `${nama(KB_PIHAK[p].label)}: the tax ID must be 16 digits`);
  });

  (KB_WAJIB_DOKUMEN[jenis] || []).forEach(([kode, sebutan]) => {
    const teks = Array.isArray(sebutan) ? nama(sebutan) : sebutan;
    if (!isi.dokumen.some((d) => kode.includes(String(d.kode)))) tambah("dokumen", "dokumen", `${teks} belum ada di daftar dokumen`, `${teks} is missing from the documents`);
  });
  // BC 2.6.1 selalu; BC 2.7 hanya yang bukan penjualan (subkontrak, pinjam pakai moulding)
  const perluIzin = jenis === "261" || (jenis === "27" && isi.kepala.kodeTujuanPengiriman === "4");
  if (perluIzin && !isi.dokumen.some((d) => def.izin.includes(String(d.kode))))
    tambah("dokumen", "dokumen", "Persetujuan kantor pabean belum ada di daftar dokumen", "The customs approval is missing from the documents");
  isi.dokumen.forEach((d, i) => {
    if (kbKosong(d.kode) || kbKosong(d.nomor) || kbKosong(d.tanggal)) tambah("dokumen", `dokumen.${i}`, `Dokumen ke-${i + 1} belum lengkap`, `Document ${i + 1} is incomplete`);
  });

  if (!isi.kemasan.length) tambah("kemasan", "kemasan", "Kemasan belum diisi", "No packages yet");
  isi.kemasan.forEach((x, i) => {
    if (!kbAngka(x.jumlah) || kbKosong(x.jenis)) tambah("kemasan", `kemasan.${i}`, `Kemasan ke-${i + 1} belum lengkap`, `Package line ${i + 1} is incomplete`);
  });
  isi.kontainer.forEach((x, i) => {
    if (!/^[A-Z]{4}\d{7}$/.test(kbTeks(x.nomor).toUpperCase())) tambah("kemasan", `kontainer.${i}`, `Nomor peti kemas ke-${i + 1} harus 4 huruf dan 7 angka`, `Container ${i + 1} must be 4 letters and 7 digits`);
  });

  if (!isi.barang.length) tambah("barang", "barang", "Belum ada barang", "No items yet");
  isi.barang.forEach((b, i) => {
    const kosong = KB_BARANG.filter((f) => f.wajib && kbBarangBerlaku(f, jenis) && (f.angka ? !kbAngka(b[f.k]) : kbKosong(b[f.k]))).map((f) => nama(f.label));
    if (def.asal && !(b.bahan || []).length && ["asalKode", "asalNomor", "asalTanggal"].some((f) => kbKosong(b[f]))) kosong.push(tt("dokumen asal", "source document"));
    if (kosong.length) tambah("barang", `barang.${i}`, `Barang ${i + 1}: ${kosong.join(", ")} belum diisi`, `Item ${i + 1}: ${kosong.join(", ")} missing`);
    if (!kbKosong(b.hs) && !/^\d{8}$/.test(b.hs)) tambah("barang", `barang.${i}`, `Barang ${i + 1}: HS Code harus 8 angka`, `Item ${i + 1}: the HS Code must be 8 digits`);
    if (kbAngka(b.bruto) && kbAngka(b.netto) > kbAngka(b.bruto)) tambah("barang", `barang.${i}`, `Barang ${i + 1}: berat bersih melebihi berat kotor`, `Item ${i + 1}: net weight exceeds gross weight`);
  });

  if (def.jaminan) {
    const dijamin = isi.jaminan.reduce((n, x) => n + kbAngka(x.nilai), 0);
    const perlu = kbHitung(isi, jenis).totalPungutan;
    if (!isi.jaminan.length) tambah("pungutan", "jaminan", "Jaminan belum diisi", "No guarantee yet");
    else if (dijamin < perlu) tambah("pungutan", "jaminan", `Jaminan kurang ${fmtRp(perlu - dijamin)}`, `The guarantee is short by ${fmtRp(perlu - dijamin)}`);
  }
  return kurang;
}
