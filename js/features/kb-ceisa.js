"use strict";

/* ==================================================================
   BERKAS & SAMBUNGAN CEISA 4.0 UNTUK DOKUMEN BC (MODUL_KB)

   Satu susunan (KB_LEMBAR) dipakai tiga arah:
     dokumen -> Excel yang diunggah di portal CEISA 4.0 (kbWorkbookCeisa)
     dokumen -> JSON host to host                       (kbJsonCeisa)
     Excel dari portal -> dokumen                       (kbDariExcel)

   YANG BELUM PASTI. Nama lembar & kolomnya sama dengan berkas PIB / PEB
   dari portal yang sudah dibaca aplikasi, tetapi dokumen Kawasan Berikat
   belum pernah dicocokkan: perusahaannya belum punya. Karena itu ada
   kalibrasi: satu Excel dokumen BC yang diunduh dari portal dipilih di tab
   Koneksi CEISA, lalu urutan lembar & kolom serta kode fasilitas tarifnya
   diambil dari sana (kbCocokkanContoh). Kirimannya sendiri dicoba dulu di
   lingkungan uji coba Beacukai.
================================================================== */

const KB_PUNGUTAN_CEISA = { BM: "BM", PPN: "PPN", PPh: "PPH" };

/* Kolom: [nama di Excel, nama di JSON, asal, jenis].
     asal   kunci isiannya (ditulis & dibaca) atau fungsi (hanya ditulis)
     jenis  "n" angka, "d" tanggal, selain itu teks */
const KB_LEMBAR = {
  HEADER: [
    ["NOMOR AJU", "nomorAju", (x) => x.aju],
    ["KODE DOKUMEN", "kodeDokumen", (x) => x.jenis],
    ["KODE KANTOR", "kodeKantor", "kodeKantor"],
    ["KODE KANTOR BONGKAR", "kodeKantorBongkar", "kodeKantorBongkar"],
    ["KODE KANTOR TUJUAN", "kodeKantorTujuan", "kodeKantorTujuan"],
    ["KODE JENIS TPB", "kodeJenisTpb", "kodeJenisTpb"],
    ["KODE TUJUAN PENGIRIMAN", "kodeTujuanPengiriman", "kodeTujuanPengiriman"],
    ["KODE TUJUAN TPB", "kodeTujuanTpb", "kodeTujuanTpb"],
    ["KODE LOKASI BAYAR", "kodeLokasiBayar", "kodeLokasiBayar"],
    ["KODE PEMBAYAR", "kodePembayar", "kodeWajibBayar"],
    // 11 = manifes BC 1.1
    ["KODE TUTUP PU", "kodeTutupPu", (x) => (x.nomorBc11 ? "11" : "")],
    ["NOMOR BC11", "nomorBc11", "nomorBc11"],
    ["TANGGAL BC11", "tanggalBc11", "tanggalBc11", "d"],
    ["NOMOR POS", "posBc11", "posBc11"],
    ["NOMOR SUB POS", "subposBc11", "subPosBc11"],
    ["KODE PELABUHAN MUAT", "kodePelMuat", "kodePelMuat"],
    ["KODE PELABUHAN TRANSIT", "kodePelTransit", "kodePelTransit"],
    ["KODE PELABUHAN BONGKAR", "kodePelBongkar", "kodePelBongkar"],
    ["KODE TPS", "kodeTps", "kodeTps"],
    ["TANGGAL TIBA", "tanggalTiba", "tanggalTiba", "d"],
    ["KODE ASURANSI", "kodeAsuransi", "kodeAsuransi"],
    ["ASURANSI", "asuransi", "asuransi", "n"],
    ["NILAI BARANG", "nilaiBarang", (x) => x.h.nilai, "n"],
    ["FREIGHT", "freight", "freight", "n"],
    ["FOB", "fob", (x) => (/^(CIF|CIP)$/.test(x.kodeIncoterm || "") ? 0 : x.h.nilai), "n"],
    ["CIF", "cif", (x) => x.h.cif, "n"],
    ["HARGA PENYERAHAN", "hargaPenyerahan", (x) => x.h.harga, "n"],
    ["NDPBM", "ndpbm", "ndpbm", "n"],
    ["UANG MUKA", "uangMuka", "uangMuka", "n"],
    ["BRUTO", "bruto", (x) => x.h.bruto, "n"],
    ["NETTO", "netto", (x) => x.h.netto, "n"],
    ["VOLUME", "volume", (x) => x.h.volume, "n"],
    ["KOTA PERNYATAAN", "kotaTtd", "kota"],
    ["TANGGAL PERNYATAAN", "tanggalTtd", "tanggalTtd", "d"],
    ["NAMA PERNYATAAN", "namaTtd", "nama"],
    ["JABATAN PERNYATAAN", "jabatanTtd", "jabatan"],
    ["KODE VALUTA", "kodeValuta", "kodeValuta"],
    ["KODE INCOTERM", "kodeIncoterm", "kodeIncoterm"],
  ],
  ENTITAS: [
    ["SERI", "seriEntitas", "seri", "n"],
    ["KODE ENTITAS", "kodeEntitas", "entitas"],
    // 6 = NPWP 16 digit / NITKU, 4 = lainnya (pemasok luar negeri)
    ["KODE JENIS IDENTITAS", "kodeJenisIdentitas", (x) => (x.npwp || x.nitku ? "6" : "4")],
    ["NOMOR IDENTITAS", "nomorIdentitas", (x) => x.nitku || x.npwp || "-"],
    ["NAMA ENTITAS", "namaEntitas", "nama"],
    ["ALAMAT ENTITAS", "alamatEntitas", "alamat"],
    ["NIB ENTITAS", "nibEntitas", "nib"],
    ["NOMOR IJIN ENTITAS", "nomorIjinEntitas", "izinNomor"],
    ["TANGGAL IJIN ENTITAS", "tanggalIjinEntitas", "izinTanggal", "d"],
    ["KODE NEGARA", "kodeNegara", "negara"],
  ],
  DOKUMEN: [
    ["SERI", "seriDokumen", "seri", "n"],
    ["KODE DOKUMEN", "kodeDokumen", "kode"],
    ["NOMOR DOKUMEN", "nomorDokumen", "nomor"],
    ["TANGGAL DOKUMEN", "tanggalDokumen", "tanggal", "d"],
  ],
  PENGANGKUT: [
    ["SERI", "seriPengangkut", "seri", "n"],
    ["KODE CARA ANGKUT", "kodeCaraAngkut", "kodeCaraAngkut"],
    ["NAMA PENGANGKUT", "namaPengangkut", "namaPengangkut"],
    ["NOMOR PENGANGKUT", "nomorPengangkut", "nomorPengangkut"],
    ["KODE BENDERA", "kodeBendera", "kodeBendera"],
  ],
  KEMASAN: [
    ["SERI", "seriKemasan", "seri", "n"],
    ["KODE KEMASAN", "kodeJenisKemasan", "jenis"],
    ["JUMLAH KEMASAN", "jumlahKemasan", "jumlah", "n"],
    ["MEREK", "merkKemasan", "merek"],
  ],
  KONTAINER: [
    ["SERI", "seriKontainer", "seri", "n"],
    ["NOMOR KONTINER", "nomorKontainer", "nomor"],
    ["KODE UKURAN KONTAINER", "kodeUkuranKontainer", "ukuran"],
    ["KODE JENIS KONTAINER", "kodeJenisKontainer", "jenis"],
    ["KODE TIPE KONTAINER", "kodeTipeKontainer", "tipe"],
  ],
  BARANG: [
    ["SERI BARANG", "seriBarang", "seri", "n"],
    ["HS", "posTarif", "hs"],
    ["KODE BARANG", "kodeBarang", "kode"],
    ["URAIAN", "uraian", "uraian"],
    ["MEREK", "merk", "merek"],
    ["TIPE", "tipe", "tipe"],
    ["UKURAN", "ukuran", "ukuran"],
    ["SPESIFIKASI LAIN", "spesifikasiLain", "spesifikasi"],
    ["KODE SATUAN", "kodeSatuanBarang", "satuan"],
    ["JUMLAH SATUAN", "jumlahSatuan", "jumlah", "n"],
    ["KODE KEMASAN", "kodeJenisKemasan", "jenisKemasan"],
    ["JUMLAH KEMASAN", "jumlahKemasan", "kemasan", "n"],
    ["KODE DOKUMEN ASAL", "kodeDokAsal", "asalKode"],
    ["NOMOR DAFTAR ASAL", "nomorDaftarDokAsal", "asalNomor"],
    ["TANGGAL DAFTAR ASAL", "tanggalDaftarDokAsal", "asalTanggal", "d"],
    ["NOMOR AJU ASAL", "nomorAjuDokAsal", "asalAju"],
    ["SERI BARANG ASAL", "seriBarangDokAsal", "asalSeri", "n"],
    ["NETTO", "netto", "netto", "n"],
    ["BRUTO", "bruto", "bruto", "n"],
    ["VOLUME", "volume", "volume", "n"],
    ["CIF", "cif", (x) => x.cif, "n"],
    ["CIF RUPIAH", "cifRupiah", (x) => kbBulat(x.cif * x.h.ndpbm, 2), "n"],
    ["NDPBM", "ndpbm", (x) => x.h.ndpbm, "n"],
    ["FOB", "fob", (x) => kbAngka(x.nilai), "n"],
    ["ASURANSI", "asuransi", (x) => x.asuransi, "n"],
    ["FREIGHT", "freight", (x) => x.freight, "n"],
    ["HARGA SATUAN", "hargaSatuan", (x) => (kbAngka(x.jumlah) ? kbBulat(kbAngka(x.h.ndpbm ? x.nilai : x.harga) / kbAngka(x.jumlah), 4) : 0), "n"],
    ["HARGA PENYERAHAN", "hargaPenyerahan", "harga", "n"],
    ["KODE KATEGORI BARANG", "kodeKategoriBarang", "kategori"],
    ["KODE KONDISI BARANG", "kodeKondisiBarang", "kondisi"],
    ["KODE NEGARA ASAL", "kodeNegaraAsal", "negaraAsal"],
  ],
  BARANGTARIF: [
    ["SERI BARANG", "seriBarang", "seri", "n"],
    ["KODE PUNGUTAN", "kodeJenisPungutan", (x) => x.pungutan],
    // 1 = advalorum (persen)
    ["KODE TARIF", "kodeJenisTarif", () => "1"],
    ["TARIF", "tarif", (x) => x.tarif, "n"],
    ["KODE FASILITAS", "kodeFasilitasTarif", (x) => x.fasilitas],
    ["TARIF FASILITAS", "tarifFasilitas", () => 100, "n"],
    ["NILAI BAYAR", "nilaiBayar", (x) => (x.cara === "bayar" ? x.nilai : 0), "n"],
    ["NILAI FASILITAS", "nilaiFasilitas", (x) => (x.cara === "bayar" ? 0 : x.nilai), "n"],
    ["KODE SATUAN", "kodeSatuanBarang", (x) => x.satuan],
    ["JUMLAH SATUAN", "jumlahSatuan", (x) => x.jumlah, "n"],
  ],
  BAHANBAKU: [
    ["SERI BARANG", "seriBarang", "seri", "n"],
    ["SERI BAHAN BAKU", "seriBahanBaku", "seriBahan", "n"],
    // 0 = impor, 1 = lokal
    ["KODE ASAL BAHAN BAKU", "kodeAsalBahanBaku", "asalBahan"],
    ["HS", "posTarif", "hs"],
    ["KODE BARANG", "kodeBarang", "kode"],
    ["URAIAN", "uraianBarang", "uraian"],
    ["KODE SATUAN", "kodeSatuanBarang", "satuan"],
    ["JUMLAH SATUAN", "jumlahSatuan", "jumlah", "n"],
    ["KODE DOKUMEN ASAL", "kodeDokAsal", "asalKode"],
    ["NOMOR DAFTAR ASAL", "nomorDaftarDokAsal", "asalNomor"],
    ["TANGGAL DAFTAR ASAL", "tanggalDaftarDokAsal", "asalTanggal", "d"],
    ["NOMOR AJU ASAL", "nomorAjuDokAsal", "asalAju"],
    ["SERI BARANG ASAL", "seriBarangDokAsal", "asalSeri", "n"],
    ["CIF", "cif", "nilai", "n"],
    ["CIF RUPIAH", "cifRupiah", (x) => kbBulat(kbAngka(x.nilai) * x.h.ndpbm, 2), "n"],
    ["NDPBM", "ndpbm", (x) => x.h.ndpbm, "n"],
    ["HARGA PEROLEHAN", "hargaPerolehan", "harga", "n"],
  ],
  BAHANBAKUTARIF: [
    ["SERI BARANG", "seriBarang", "seri", "n"],
    ["SERI BAHAN BAKU", "seriBahanBaku", "seriBahan", "n"],
    ["KODE ASAL BAHAN BAKU", "kodeAsalBahanBaku", "asalBahan"],
    ["KODE PUNGUTAN", "kodeJenisPungutan", (x) => x.pungutan],
    ["KODE TARIF", "kodeJenisTarif", () => "1"],
    ["TARIF", "tarif", (x) => x.tarif, "n"],
    ["KODE FASILITAS", "kodeFasilitasTarif", (x) => x.fasilitas],
    ["TARIF FASILITAS", "tarifFasilitas", () => 100, "n"],
    ["NILAI BAYAR", "nilaiBayar", (x) => x.nilai, "n"],
  ],
  PUNGUTAN: [
    ["KODE FASILITAS TARIF", "kodeFasilitasTarif", (x) => x.fasilitas],
    ["KODE JENIS PUNGUTAN", "kodeJenisPungutan", (x) => x.pungutan],
    ["NILAI PUNGUTAN", "nilaiPungutan", (x) => x.nilai, "n"],
  ],
  JAMINAN: [
    ["KODE JAMINAN", "kodeJenisJaminan", "jenis"],
    ["NOMOR JAMINAN", "nomorJaminan", "nomor"],
    ["TANGGAL JAMINAN", "tanggalJaminan", "tanggal", "d"],
    ["NILAI JAMINAN", "nilaiJaminan", "nilai", "n"],
    ["PENJAMIN", "penjamin", "penjamin"],
    ["TANGGAL JATUH TEMPO", "tanggalJatuhTempo", "jatuhTempo", "d"],
    ["NOMOR BPJ", "nomorBpj", "bpjNomor"],
    ["TANGGAL BPJ", "tanggalBpj", "bpjTanggal", "d"],
  ],
};
const kbNilaiKolom = ([, , asal, jenis], x) => {
  const v = typeof asal === "function" ? asal(x) : x[asal];
  if (jenis === "n") return kbAngka(v);
  return kbTeks(v);
};

/* ---------- dokumen -> baris tiap lembar ---------- */

// Baris tiap lembar masih berupa objek sumbernya (dibaca kbNilaiKolom)
function kbBaris(dok) {
  const { jenis, isi } = dok;
  const h = kbHitung(isi, jenis);
  const def = KB_DOK[jenis];
  const berseri = (daftar) => (daftar || []).map((x, i) => ({ ...x, seri: i + 1 }));
  const perlakuan = KB_PERLAKUAN[def.pungutan] || {};
  // Freight & asuransi dibagi sebanding nilainya, sisa pembulatan di barang terbesar
  const bobot = isi.barang.map((b) => kbAngka(b.nilai));
  const bagi = (total) => (total ? pdfcBagiSebanding(total, bobot) : bobot.map(() => 0));
  const [freight, asuransi] = [bagi(h.freight), bagi(h.asuransi)];
  const barang = berseri(isi.barang).map((b, i) => ({ ...b, h, freight: freight[i] || 0, asuransi: asuransi[i] || 0, cif: kbBulat(kbAngka(b.nilai) + (freight[i] || 0) + (asuransi[i] || 0), 4) }));
  const TARIF = { BM: (b) => (kbKosong(b.tarifBm) ? 5 : kbAngka(b.tarifBm)), PPN: () => TARIF_PPN_IMPOR, PPh: (b) => (kbKosong(b.tarifPph) ? TARIF_PPH_IMPOR : kbAngka(b.tarifPph)) };
  return {
    HEADER: [{ ...isi.kepala, aju: kbTeks(dok.nomor_aju).toUpperCase(), jenis: String(jenis), h }],
    ENTITAS: berseri(["3", def.lawan, "7"].map((p) => ({ ...isi.pihak[p], entitas: p }))),
    DOKUMEN: berseri(isi.dokumen),
    PENGANGKUT: berseri([isi.kepala]),
    KEMASAN: berseri(isi.kemasan),
    KONTAINER: berseri(isi.kontainer).map((x) => ({ ...x, nomor: kbTeks(x.nomor).toUpperCase() })),
    BARANG: barang,
    BARANGTARIF: barang.flatMap((b, i) =>
      Object.keys(perlakuan).map((j) => ({ seri: b.seri, pungutan: KB_PUNGUTAN_CEISA[j], tarif: TARIF[j](b), cara: perlakuan[j], fasilitas: kbFasilitas(perlakuan[j]), nilai: h.seri[i][j], satuan: b.satuan, jumlah: b.jumlah })),
    ),
    BAHANBAKU: def.bahan ? barang.flatMap((b) => (b.bahan || []).map((x, i) => ({ ...x, h, seri: b.seri, seriBahan: i + 1, asalBahan: x.impor ? "0" : "1" }))) : [],
    BAHANBAKUTARIF: h.bahan.flatMap((x) =>
      Object.keys(perlakuan).filter((j) => x[j] != null).map((j) => ({ seri: x.seri + 1, seriBahan: x.ke + 1, asalBahan: barang[x.seri].bahan[x.ke].impor ? "0" : "1", pungutan: KB_PUNGUTAN_CEISA[j], tarif: { BM: x.tarifBm, PPN: TARIF_PPN_IMPOR, PPh: x.tarifPph }[j], fasilitas: kbFasilitas(perlakuan[j]), nilai: x[j] })),
    ),
    PUNGUTAN: Object.entries(h.pungutan).map(([j, x]) => ({ pungutan: KB_PUNGUTAN_CEISA[j], fasilitas: kbFasilitas(x.cara), nilai: x.nilai })),
    JAMINAN: isi.jaminan || [],
  };
}

/* ---------- Excel untuk portal ---------- */

// Nama lembar & kolom dibandingkan dalam bentuk bakunya: portal menulis "NOMOR KONTINER" maupun "NOMOR KONTAINER", "NOMOR BC11" maupun "NOMOR BC 11"
const kbNamaBaku = (k) => kunciKolomExcel(k == null ? "" : k).replace("KONTINER", "KONTAINER").replace("BC 11", "BC11");

/* Urutan lembar & kolomnya, [[lembar, [kolom]]]: dari contoh portal bila
   sudah dicocokkan, selain itu bawaan aplikasi. Lembar yang tidak ada di
   contohnya ditambahkan di belakang; kolom yang tidak ada di sana tidak
   ditulis, karena portal menolak kepala kolom yang tidak dikenalnya. */
function kbSusunanExcel(templat) {
  const bawaan = Object.entries(KB_LEMBAR).map(([nama, kolom]) => [nama, (nama === "HEADER" ? [] : ["NOMOR AJU"]).concat(kolom.map((k) => k[0]))]);
  if (!templat) return bawaan;
  const punya = new Set(templat.lembar.map(([nama]) => kbNamaBaku(nama)));
  return templat.lembar.concat(bawaan.filter(([nama]) => !punya.has(nama)));
}
// Lembar -> [Map nama baku kolom -> nilai]
function kbIsiExcel(dok) {
  const baris = kbBaris(dok);
  const aju = baris.HEADER[0].aju;
  return Object.fromEntries(Object.entries(KB_LEMBAR).map(([nama, kolom]) => [nama, baris[nama].map((x) => new Map([["NOMOR AJU", aju]].concat(kolom.map((k) => [kbNamaBaku(k[0]), kbNilaiKolom(k, x)]))))]));
}
function kbWorkbookCeisa(dok, templat) {
  const wb = new ExcelJS.Workbook();
  const isi = kbIsiExcel(dok);
  kbSusunanExcel(templat).forEach(([nama, kolom]) => {
    const ws = wb.addWorksheet(nama);
    ws.addRow(kolom);
    (isi[kbNamaBaku(nama)] || []).forEach((b) =>
      ws.addRow(kolom.map((k) => {
        const v = b.get(kbNamaBaku(k));
        return v === undefined || v === "" ? null : v;
      })),
    );
    if (kbNamaBaku(nama) === "VERSI" && templat.versi) ws.addRow(templat.versi);
  });
  return wb;
}
async function kbUnduhExcel(dok) {
  const [templat] = await Promise.all([setelanBaca(KB_KUNCI_TEMPLAT), ensureExcelJS()]);
  unduhBerkas(await kbWorkbookCeisa(dok, templat).xlsx.writeBuffer(), `${namaBc(dok.jenis).replace(/[\s.]/g, "")} ${kbTeks(dok.nomor_aju) || "DRAFT"}.xlsx`);
}

/* ---------- JSON host to host ---------- */

function kbJsonCeisa(dok) {
  const baris = kbBaris(dok);
  const objek = (nama, x) => Object.fromEntries(KB_LEMBAR[nama].map((k) => [k[1], kbNilaiKolom(k, x)]));
  const daftar = (nama) => baris[nama].map((x) => objek(nama, x));
  const milik = (nama, seri) => baris[nama].filter((x) => x.seri === seri).map((x) => objek(nama, x));
  const bahan = (seri) => baris.BAHANBAKU.filter((x) => x.seri === seri).map((x) => Object.assign(objek("BAHANBAKU", x), { bahanBakuTarif: baris.BAHANBAKUTARIF.filter((y) => y.seri === seri && y.seriBahan === x.seriBahan).map((y) => objek("BAHANBAKUTARIF", y)) }));
  const kepala = objek("HEADER", baris.HEADER[0]);
  // Isian kosong tidak dikirim; angka 0 tetap
  Object.keys(kepala).forEach((k) => kepala[k] === "" && delete kepala[k]);
  return Object.assign({ asalData: "S", disclaimer: "1" }, kepala, {
    seri: 0,
    tanggalAju: dok.tanggal_aju || tanggalDariAju(dok.nomor_aju) || "",
    jumlahKontainer: baris.KONTAINER.length,
    entitas: daftar("ENTITAS"),
    dokumen: daftar("DOKUMEN"),
    pengangkut: daftar("PENGANGKUT"),
    kemasan: daftar("KEMASAN"),
    kontainer: daftar("KONTAINER"),
    barang: baris.BARANG.map((b) => Object.assign(objek("BARANG", b), { kodeDokumen: String(dok.jenis), barangDokumen: [], barangTarif: milik("BARANGTARIF", b.seri), bahanBaku: bahan(b.seri) })),
    pungutan: daftar("PUNGUTAN"),
    jaminan: daftar("JAMINAN"),
  });
}

/* ---------- Excel dari portal -> dokumen ---------- */

const kbBacaKolom = (v, jenis) => (jenis === "n" ? excelNum(v) || 0 : jenis === "d" ? excelValueToISODate(v) : excelStr(v));
/* { jenis, nomor_aju, nomor_daftar, tanggal_daftar, isi } atau pengecualian
   bila berkasnya bukan dokumen Kawasan Berikat dari portal. */
function kbDariExcel(wb) {
  const kepala = sheetRows(wb, "HEADER")[0];
  if (!kepala) throw new Error(tt("Lembar HEADER tidak ada. Pilih Excel dokumen yang diunduh dari portal CEISA 4.0.", "There is no HEADER sheet. Choose the document Excel file downloaded from the CEISA 4.0 portal."));
  const aju = excelStr(kepala["NOMOR AJU"]).toUpperCase();
  const jenis = String(Number(excelStr(kepala["KODE DOKUMEN"])) || bcDariAju(aju));
  const def = KB_DOK[jenis];
  if (!def) throw new Error(tt(`Ini ${namaBc(jenis) || "dokumen lain"}, bukan dokumen Kawasan Berikat.`, `This is ${namaBc(jenis) || "another document"}, not a bonded zone document.`));
  const baca = (nama) =>
    sheetRows(wb, nama).map((r) => {
      const x = {};
      KB_LEMBAR[nama].forEach(([kolom, , asal, j]) => {
        if (typeof asal !== "string") return;
        const v = kbBacaKolom(r[kolom], j);
        if (v !== "" && v !== 0) x[asal] = v;
      });
      return Object.defineProperty(x, "asli", { value: r });
    });
  const isi = { kepala: baca("HEADER")[0], pihak: {}, dokumen: [], kemasan: [], kontainer: [], jaminan: [], barang: [] };
  Object.assign(isi.kepala, baca("PENGANGKUT")[0]);
  delete isi.kepala.seri;
  baca("ENTITAS").forEach((x) => {
    const id = excelStr(x.asli["NOMOR IDENTITAS"]).replace(/\D/g, "");
    const { entitas, seri, ...pihak } = x;
    if (KB_PIHAK[entitas]) isi.pihak[entitas] = Object.assign(pihak, id.length === 22 ? { npwp: id.slice(0, 16), nitku: id } : id ? { npwp: id } : {});
  });
  ["3", def.lawan, "7"].forEach((p) => (isi.pihak[p] = isi.pihak[p] || {}));
  const tanpaSeri = ({ seri, ...x }) => x;
  isi.dokumen = baca("DOKUMEN").map(tanpaSeri);
  isi.kemasan = baca("KEMASAN").map(tanpaSeri);
  isi.kontainer = baca("KONTAINER").map((x) => Object.assign(tanpaSeri(x), x.nomor ? {} : { nomor: excelStr(x.asli["NOMOR KONTAINER"]) }));
  isi.jaminan = baca("JAMINAN");
  const tarif = sheetRows(wb, "BARANGTARIF");
  const bahan = baca("BAHANBAKU");
  isi.barang = baca("BARANG").map((x) => {
    const b = tanpaSeri(x);
    if (def.impor) {
      const nilai = excelNum(x.asli.CIF) - (excelNum(x.asli.FREIGHT) || 0) - (excelNum(x.asli.ASURANSI) || 0);
      if (nilai) b.nilai = kbBulat(nilai, 4);
    }
    const tarifDari = (kode) => tarif.find((r) => kunciSeri(r["SERI BARANG"]) === kunciSeri(x.seri) && excelStr(r["KODE PUNGUTAN"]).toUpperCase() === kode);
    [["BM", "tarifBm"], ["PPH", "tarifPph"]].forEach(([kode, k]) => {
      const r = tarifDari(kode);
      if (r) b[k] = excelNum(r.TARIF) || 0;
    });
    const milik = bahan.filter((m) => m.seri === x.seri).map(({ seri, seriBahan, asalBahan, ...m }) => ({ impor: asalBahan !== "1", ...m }));
    if (milik.length) b.bahan = milik;
    return b;
  });
  return { jenis, nomor_aju: aju, nomor_daftar: excelStr(kepala["NOMOR DAFTAR"]), tanggal_daftar: excelValueToISODate(kepala["TANGGAL DAFTAR"]), isi };
}

/* ---------- kalibrasi dengan contoh dari portal ---------- */

const KB_KUNCI_TEMPLAT = "kawasan-berikat-templat";
/* Isi contoh -> { dok, templat, fasilitas, tanpaTempat, lembarKurang }:
     templat       urutan lembar & kolomnya, disimpan di setelan
     fasilitas     kode fasilitas tarif yang dipakai contohnya
     tanpaTempat   kolom yang kita isi tetapi tidak ada di contohnya
     lembarKurang  lembar kita yang tidak ada di contohnya */
function kbCocokkanContoh(wb, berkas) {
  const dok = kbDariExcel(wb);
  const isiLembar = (nama) => XLSX.utils.sheet_to_json(wb.Sheets[nama], { header: 1, defval: null });
  // Larik, bukan objek: jsonb tidak menyimpan urutan kunci
  const lembar = wb.SheetNames.map((nama) => {
    const kolom = (isiLembar(nama)[0] || []).map((k) => (k == null ? "" : String(k).trim()));
    while (kolom.length && !kolom[kolom.length - 1]) kolom.pop();
    return [nama, kolom];
  });
  const perlakuan = KB_PERLAKUAN[KB_DOK[dok.jenis].pungutan] || {};
  const fasilitas = {};
  sheetRows(wb, "BARANGTARIF").forEach((r) => {
    const j = Object.keys(perlakuan).find((k) => KB_PUNGUTAN_CEISA[k] === excelStr(r["KODE PUNGUTAN"]).toUpperCase());
    const kode = excelStr(r["KODE FASILITAS"]);
    if (j && kode && perlakuan[j] !== "bayar") fasilitas[perlakuan[j]] = fasilitas[perlakuan[j]] || kode;
  });
  const kolomContoh = new Map(lembar.map(([nama, kolom]) => [kbNamaBaku(nama), new Set(kolom.map(kbNamaBaku))]));
  const isi = kbIsiExcel(dok);
  // Kolom yang dipakai dokumen ini: isian miliknya, atau yang terisi di contohnya
  const berlaku = { HEADER: [KB_ISIAN, kbIsianBerlaku], BARANG: [KB_BARANG, kbBarangBerlaku] };
  const dipakai = (nama, [kolom, , asal]) => {
    const [daftar, cocok] = berlaku[nama] || [[]];
    const f = daftar.find((x) => x.k === asal);
    return f ? cocok(f, dok.jenis) : isi[nama].some((b) => b.get(kbNamaBaku(kolom)));
  };
  const tanpaTempat = Object.entries(KB_LEMBAR).flatMap(([nama, kolom]) =>
    kolomContoh.has(nama) ? kolom.filter((k) => !kolomContoh.get(nama).has(kbNamaBaku(k[0])) && dipakai(nama, k)).map((k) => `${nama}: ${k[0]}`) : []);
  return {
    dok, fasilitas, tanpaTempat,
    templat: { berkas, jenis: dok.jenis, pada: new Date().toISOString(), lembar, versi: wb.Sheets.VERSI ? isiLembar("VERSI")[1] || null : null },
    lembarKurang: Object.keys(KB_LEMBAR).filter((nama) => !kolomContoh.has(nama) && isi[nama].length),
    jumlahKolom: lembar.reduce((n, [, kolom]) => n + kolom.length, 0),
  };
}

/* ---------- host to host ---------- */

/* Lewat fungsi "ceisa" di Supabase (supabase/functions/ceisa/index.ts): kata
   sandi portal & API key hanya ada di sana. Jawabannya { lingkungan,
   jawaban }; tolakan CEISA & jembatannya dilempar sebagai galat yang
   kalimatnya sudah bisa dibaca pengguna. */
const KB_FUNGSI = "ceisa";
async function kbPanggilCeisa(aksi, isi) {
  const { data: jawab, error } = await supabaseClient.functions.invoke(KB_FUNGSI, { body: { aksi, bahasa: activeLang, ...isi } });
  if (error) {
    console.error("Jembatan CEISA:", error);
    const status = error.context && error.context.status;
    const belum = status === 404 || /failed to send/i.test(error.message || "");
    throw new Error(belum
      ? tt(`Fungsi "${KB_FUNGSI}" belum terpasang di Supabase, atau koneksinya terputus.`, `The "${KB_FUNGSI}" function is not installed in Supabase yet, or the connection dropped.`)
      : status === 401 // ditolak gerbang Supabase sebelum sampai ke fungsinya
        ? tt(`Di Supabase > Edge Functions > ${KB_FUNGSI}, matikan Verify JWT, lalu coba lagi. Akunnya tetap diperiksa oleh fungsinya sendiri.`, `In Supabase > Edge Functions > ${KB_FUNGSI}, turn off Verify JWT, then try again. The function still checks the account itself.`)
        : tt("Jembatan CEISA tidak menjawab. Coba lagi.", "The CEISA bridge did not answer. Try again."));
  }
  if (!jawab || !jawab.ok) throw Object.assign(new Error((jawab && jawab.pesan) || tt("CEISA menolak permintaannya.", "CEISA rejected the request.")), { rincian: jawab && jawab.rincian, lingkungan: jawab && jawab.lingkungan });
  return jawab;
}
// Rincian tolakan CEISA (bentuknya berbeda-beda) -> daftar kalimat
function kbRincianTolakan(rincian) {
  const keluar = [];
  const telusur = (x, jalur) => {
    if (x == null || keluar.length > 40) return;
    if (Array.isArray(x)) return x.forEach((y, i) => telusur(y, typeof y === "object" ? `${jalur}[${i + 1}]` : jalur));
    if (typeof x === "object") return Object.keys(x).forEach((k) => telusur(x[k], /^(status|code|success|timestamp|path)$/i.test(k) ? null : /^(message|messages|pesan|error|errors|data|detail|details)$/i.test(k) ? jalur : [jalur, k].filter(Boolean).join(".")));
    const teks = kbTeks(x);
    if (jalur !== null && teks && teks !== "[object Object]") keluar.push(jalur ? `${jalur}: ${teks}` : teks);
  };
  telusur(rincian, "");
  return [...new Set(keluar)];
}

/* STATUS DARI CEISA -> perubahan dokumennya + riwayatnya. Nama isiannya
   dicari di mana pun letaknya, karena bentuk jawabannya berbeda per dokumen:
   setiap objek yang membawa kode respon / proses atau keterangan dianggap
   satu kejadian. */
function kbBacaStatus(jawaban) {
  const riwayat = [];
  const kunci = (o, re) => {
    const k = Object.keys(o).find((x) => re.test(x));
    return k && o[k] != null && typeof o[k] !== "object" ? kbTeks(o[k]) : "";
  };
  const telusur = (x) => {
    if (Array.isArray(x)) return x.forEach(telusur);
    if (!x || typeof x !== "object") return;
    const e = {
      kode: kunci(x, /^kode_?(respon|proses|status)$/i), teks: kunci(x, /^(keterangan|uraian(Respon|Status|Proses)?|nama(Respon|Status|Proses)|deskripsi)$/i),
      waktu: kunci(x, /^(waktu|tanggal)_?(respon|status|proses)$/i) || kunci(x, /^(waktu|createdAt)/i), nomor: kunci(x, /^nomor_?respon$/i),
      daftar: kunci(x, /^nomor_?daftar$/i), tanggalDaftar: kunci(x, /^tanggal_?daftar$/i),
    };
    if (e.kode || e.teks || e.daftar) riwayat.push(Object.assign(e, { waktu: kbWaktu(e.waktu), tanggalDaftar: kbWaktu(e.tanggalDaftar).slice(0, 10) }));
    Object.values(x).forEach((v) => typeof v === "object" && telusur(v));
  };
  telusur(jawaban);
  riwayat.sort((a, b) => a.waktu.localeCompare(b.waktu));
  const ubah = {};
  riwayat.forEach((e) => {
    const teks = e.teks.toUpperCase();
    const tanggal = e.waktu.slice(0, 10) || null;
    if (e.daftar) Object.assign(ubah, { nomor_daftar: e.daftar, tanggal_daftar: e.tanggalDaftar || tanggal, status: ubah.status === "sppb" || ubah.status === "selesai" ? ubah.status : "terdaftar" });
    if (/SPJM|JALUR MERAH|PEMERIKSAAN FISIK/.test(teks)) ubah.jalur = "merah";
    else if (/JALUR HIJAU/.test(teks)) ubah.jalur = "hijau";
    if (/SPPB|PERSETUJUAN PENGELUARAN/.test(teks)) Object.assign(ubah, { status: "sppb", nomor_sppb: e.nomor || ubah.nomor_sppb || null, tanggal_sppb: tanggal });
    else if (/SPPD|PENYELESAIAN DOKUMEN|SELESAI/.test(teks)) Object.assign(ubah, { status: "selesai", tanggal_selesai: tanggal });
    else if (/\bNPP\b|PENOLAKAN|DITOLAK|REJECT/.test(teks)) ubah.status = "ditolak";
  });
  return { ubah, riwayat };
}
// "2027-01-02T10:00:00", "02-01-2027 10:00:00" -> "2027-01-02 10:00"
function kbWaktu(teks) {
  const s = kbTeks(teks);
  const jam = (/(\d{2}:\d{2})/.exec(s) || [])[1];
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m && (m = /^(\d{2})[-/](\d{2})[-/](\d{4})/.exec(s))) m = [m[0], m[3], m[2], m[1]];
  return m ? `${m[1]}-${m[2]}-${m[3]}${jam ? " " + jam : ""}` : "";
}
