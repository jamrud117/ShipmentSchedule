"use strict";

/* ==================================================================
   ATURAN DOKUMEN & LAPORAN KAWASAN BERIKAT (MODUL_KB)

   Satu tempat untuk semua yang berasal dari peraturan; formulir,
   pemeriksaan kelengkapan, berkas CEISA, dan laporan membacanya dari sini.

     Isian tiap dokumen & pilihan bernomornya: Lampiran I PER-7/BC/2021
       jo. PER-30/BC/2024 (elemen data minimal dokumen TPB)
     Alurnya: Lampiran II PER-21/BC/2025 (berlaku 30 Maret 2026)
     Perlakuan pungutan & kewajiban pengusaha: PMK 131/PMK.04/2018 jo.
       PMK 65/PMK.04/2021 (izin Pasal 4-9, saldo awal 13, kewajiban 14-15,
       pungutan 20-25, batas 50% 31, subkontrak & jaminan 32-36)
     Laporan IT Inventory: Pasal 19 PER-19/BC/2018 jo. PER-9/BC/2021

   Peraturannya berubah? Cukup ubah tabel di berkas ini.
================================================================== */

/* ---------- pilihan ---------- */
const KB_TPB = [
  ["1", "KAWASAN BERIKAT"], ["2", "GUDANG BERIKAT"], ["3", "TEMPAT PENYELENGGARAAN PAMERAN BERIKAT"], ["4", "TOKO BEBAS BEA"],
  ["5", "TEMPAT LELANG BERIKAT"], ["6", "KAWASAN DAUR ULANG BERIKAT"], ["7", "LAINNYA"],
];
// Kelompok barang IT Inventory (kb_barang.kelompok), sesuai pembagian laporannya
const KB_KELOMPOK = {
  bahan_baku: ["Bahan Baku", "Raw Material"], bahan_penolong: ["Bahan Penolong", "Auxiliary Material"], wip: ["Barang dalam Proses (WIP)", "Work in Process (WIP)"], hasil_produksi: ["Hasil Produksi", "Finished Goods"],
  barang_modal: ["Barang Modal", "Capital Goods"], peralatan_kantor: ["Peralatan Perkantoran", "Office Equipment"], sisa_scrap: ["Reject, Sisa Produksi & Scrap", "Reject, Waste & Scrap"],
};
const KB_TRANSAKSI = [["1", "PENYERAHAN BARANG KENA PAJAK"], ["2", "PENYERAHAN JASA KENA PAJAK"], ["3", "RETUR"], ["4", "NON PENYERAHAN"], ["5", "LAINNYA"]];
// Dipakai lewat DP_PILIHAN (kotak & nama pilihan yang sama dengan Data PIB/PEB, data-pabean-form.js)
Object.assign(DP_PILIHAN, {
  kbTpb: KB_TPB,
  // BC 2.3 memakai urutannya sendiri
  kbTujuan23: [
    ["1", "KAWASAN BERIKAT"], ["2", "GUDANG BERIKAT"], ["3", "TOKO BEBAS BEA"], ["4", "TEMPAT LELANG BERIKAT"],
    ["5", "KAWASAN DAUR ULANG BERIKAT"], ["6", "TEMPAT PENYELENGGARAAN PAMERAN BERIKAT"], ["7", "LAINNYA"],
  ],
  kbTujuan27: KB_TPB.concat([["8", "KAWASAN BEBAS"], ["9", "KAWASAN EKONOMI KHUSUS"], ["10", "KAWASAN EKONOMI LAINNYA"]]),
  kbTransaksi25: KB_TRANSAKSI.slice(0, 4),
  kbTransaksi: KB_TRANSAKSI,
  kbKeluar261: [["1", "DIPERBAIKI"], ["2", "DISUBKONTRAKKAN"], ["3", "DIPINJAMKAN"], ["4", "LAINNYA"]],
  kbMasuk262: [["1", "EKS DIPERBAIKI"], ["2", "EKS DISUBKONTRAKKAN"], ["3", "EKS DIPINJAMKAN"], ["4", "LAINNYA"]],
  kbKategori: [
    ["1", "HASIL PRODUKSI"], ["2", "BAHAN BAKU"], ["3", "BARANG MODAL"], ["4", "PERALATAN PERKANTORAN"], ["5", "SISA PROSES PRODUKSI / LIMBAH"],
    ["6", "BARANG YANG DITIMBUN UNTUK DIJUAL"], ["7", "BARANG YANG DIPAMERKAN UNTUK DIJUAL"], ["8", "BARANG LAINNYA"],
  ],
  kbWajibBayar: [["1", "PENGUSAHA TPB"], ["2", "PENERIMA"]],
  kbKondisi: [["1", "BARU"], ["2", "BUKAN BARU"]],
  kemasan: dpRef("kemasan"),
  dokumen: dpRef("dokumen"),
  kbUkuranPeti: [["20", "20 FEET"], ["40", "40 FEET"], ["45", "45 FEET"]],
  kbMuatanPeti: [["4", "EMPTY"], ["7", "LCL"], ["8", "FCL"]],
  kbTipePeti: TIPE_KONTAINER.map(([k, nama]) => [k, nama.toUpperCase()]),
  kbAngkut: [["1", "LAUT"], ["2", "KERETA API"], ["3", "DARAT"], ["4", "UDARA"], ["5", "POS"], ["6", "MULTIMODA"], ["7", "INSTALASI/PIPA"], ["8", "PERAIRAN"], ["9", "LAINNYA"]],
  kbAsalDokumen: [["23", "BC 2.3"], ["27", "BC 2.7"], ["40", "BC 4.0"], ["261", "BC 2.6.1"], ["262", "BC 2.6.2"]],
});

/* ---------- pihak ---------- */
const KB_PIHAK = {
  3: { label: ["Pengusaha Kawasan Berikat", "Bonded Zone Company"], isian: ["npwp", "nitku", "nama", "alamat", "nib", "izinNomor", "izinTanggal"] },
  5: { label: ["Pemasok", "Supplier"], isian: ["nama", "negara", "alamat"] },
  7: { label: ["Pemilik Barang", "Goods Owner"], isian: ["npwp", "nitku", "nama", "alamat"] },
  8: { label: ["Penerima Barang", "Consignee"], isian: ["npwp", "nitku", "nama", "alamat"] },
  9: { label: ["Pengirim Barang", "Sender"], isian: ["npwp", "nitku", "nama", "alamat"] },
};
const KB_PIHAK_ISIAN = {
  npwp: { label: ["NPWP 16 Digit", "Tax ID (16 digits)"] },
  nitku: { label: ["NITKU", "NITKU"] },
  nama: { label: ["Nama", "Name"], lebar: "s6" },
  negara: { label: ["Negara", "Country"], jenis: "pilihan", pilihan: "negara" },
  alamat: { label: ["Alamat", "Address"], jenis: "panjang", lebar: "s12" },
  nib: { label: ["NIB", "Business ID (NIB)"] },
  izinNomor: { label: ["Nomor Izin TPB", "TPB Permit No."], lebar: "s6" },
  izinTanggal: { label: ["Tanggal Izin TPB", "TPB Permit Date"], jenis: "tanggal" },
};

/* ---------- jenis dokumen ----------
   arah     masuk / keluar Kawasan Berikat (BC 2.7 dua arah: dibuat pengirimnya)
   buku     jadwal yang bisa mengisinya: import, lokal, export (kosong = tidak ada)
   lawan    pihak di seberang (kunci KB_PIHAK)
   impor    nilainya dalam valuta & NDPBM (selain itu rupiah: harga penyerahan)
   pungutan bagaimana BM & pajaknya diperlakukan (KB_PERLAKUAN)
   asal     dokumen pemasukan asal tiap barangnya dicantumkan
   bahan    bahan baku barang jadinya dirinci (impor & lokal)
   jaminan  disertai jaminan
   izin     persetujuan kantor pabean yang biasa menyertainya (kode dokumen CEISA) */
const KB_DOK = {
  23: { arah: "masuk", buku: ["import"], lawan: "5", impor: true, pungutan: "tunda", tujuanTpb: "kbTujuan23" },
  25: { arah: "keluar", buku: ["lokal"], lawan: "8", impor: true, pungutan: "bayar", transaksi: "kbTransaksi25", asal: true, bahan: true },
  261: { arah: "keluar", buku: [], lawan: "8", impor: true, pungutan: "jaminan", transaksi: "kbKeluar261", asal: true, jaminan: true, izin: ["03039", "03041", "03045", "03046"] },
  262: { arah: "masuk", buku: [], lawan: "9", impor: true, pungutan: "", transaksi: "kbMasuk262", asal: true },
  27: { arah: "keluar", buku: ["lokal"], lawan: "8", impor: true, pungutan: "tunda", tujuanTpb: "kbTujuan27", transaksi: "kbTransaksi", asal: true, bahan: true, izin: ["03040", "03042", "03043", "03044"] },
  40: { arah: "masuk", buku: [], lawan: "9", impor: false, pungutan: "tdp", transaksi: "kbTransaksi" },
  41: { arah: "keluar", buku: ["lokal"], lawan: "8", impor: false, pungutan: "tdp", transaksi: "kbTransaksi", asal: true },
};
const KB_URUT_DOK = ["23", "40", "27", "25", "41", "261", "262"];
// "Kapan dipakai" di pilihan Buat Dokumen
const KB_KAPAN = {
  23: ["Impor dari luar negeri", "Imports from abroad"],
  40: ["Beli dari supplier dalam negeri", "Buying from a domestic supplier"],
  27: ["Kirim ke Kawasan Berikat lain", "Sending to another bonded zone"],
  25: ["Jual ke dalam negeri", "Selling domestically"],
  41: ["Barang asal dalam negeri keluar lagi", "Domestic-origin goods leaving again"],
  261: ["Subkontrak, perbaikan, atau dipinjamkan", "Subcontracting, repair or loan"],
  262: ["Kembali sesudah BC 2.6.1", "Returning after BC 2.6.1"],
};

/* Pungutan: kolom tabel (DP_PUNGUTAN_KOLOM) tempat BM & pajaknya jatuh.
   Kode fasilitasnya di berkas CEISA: KB_KODE_FASILITAS (core/kawasan-berikat.js). */
const KB_PERLAKUAN = {
  tunda: { BM: "tunda", PPN: "tdp", PPh: "tdp" },
  bayar: { BM: "bayar", PPN: "bayar", PPh: "bayar" },
  jaminan: { BM: "jaminan", PPN: "jaminan", PPh: "jaminan" },
  tdp: { PPN: "tdp" },
};
const KB_NAMA_PERLAKUAN = {
  bayar: ["Dibayar", "Paid"], tunda: ["Ditangguhkan", "Deferred"], tdp: ["Tidak dipungut", "Not collected"], jaminan: ["Dijaminkan", "Guaranteed"],
};

/* ---------- isian kepala dokumen ----------
   [kunci, tab, bagian, label, { jenis, pilihan, dok (bawaan: semua), wajib, lebar, ket }]
   wajib = tidak boleh kosong saat dokumennya diajukan. */
const KB_ISIAN = [
  ["kodeKantor", "header", "kantor", ["Kantor Pabean Pengawas", "Supervising Customs Office"], { jenis: "pilihan", pilihan: "kantor", wajib: true, lebar: "s6" }],
  ["kodeKantorBongkar", "header", "kantor", ["Kantor Pabean Bongkar", "Discharge Customs Office"], { jenis: "pilihan", pilihan: "kantor", dok: ["23"], wajib: true, lebar: "s6" }],
  ["kodeKantorTujuan", "header", "kantor", ["Kantor Pabean Tujuan", "Destination Customs Office"], { jenis: "pilihan", pilihan: "kantor", dok: ["27"], wajib: true, lebar: "s6" }],
  ["kodeJenisTpb", "header", "lain", ["Jenis TPB", "TPB Type"], { jenis: "pilihan", pilihan: "kbTpb", dok: ["25", "261", "262", "27", "40", "41"], wajib: true }],
  ["kodeTujuanTpb", "header", "lain", ["Tujuan", "Destination Type"], { jenis: "pilihan", pilihan: "tujuanTpb", dok: ["23", "27"], wajib: true }],
  ["kodeTujuanPengiriman", "header", "lain", ["Jenis Transaksi", "Transaction Type"], { jenis: "pilihan", pilihan: "transaksi", dok: ["25", "261", "262", "27", "40", "41"], wajib: true }],
  ["kodeLokasiBayar", "header", "lain", ["Pembayaran melalui", "Paid via"], { jenis: "pilihan", pilihan: "pembayaran", dok: ["25"], wajib: true }],
  ["kodeWajibBayar", "header", "lain", ["Wajib Bayar", "Payer"], { jenis: "pilihan", pilihan: "kbWajibBayar", dok: ["25"], wajib: true }],

  ["kodeCaraAngkut", "pengangkut", "angkut", ["Cara Pengangkutan", "Mode of Transport"], { jenis: "pilihan", pilihan: "kbAngkut", wajib: true }],
  ["namaPengangkut", "pengangkut", "angkut", ["Nama Sarana Pengangkut", "Means of Transport"], { wajib: true }],
  ["nomorPengangkut", "pengangkut", "angkut", ["No. Voy / Flight / Polisi", "Voyage / Flight / Plate No."], { wajib: true }],
  ["kodeBendera", "pengangkut", "angkut", ["Bendera", "Flag"], { jenis: "pilihan", pilihan: "negara", dok: ["23"], wajib: true }],
  ["nomorBc11", "pengangkut", "bc11", ["Nomor BC 1.1", "BC 1.1 No."], { dok: ["23"], wajib: true }],
  ["tanggalBc11", "pengangkut", "bc11", ["Tanggal BC 1.1", "BC 1.1 Date"], { jenis: "tanggal", dok: ["23"], wajib: true }],
  ["posBc11", "pengangkut", "bc11", ["Pos BC 1.1", "BC 1.1 Item No."], { dok: ["23"], wajib: true }],
  ["subPosBc11", "pengangkut", "bc11", ["Sub Pos BC 1.1", "BC 1.1 Sub Item No."], { dok: ["23"] }],
  ["kodePelMuat", "pengangkut", "pelabuhan", ["Pelabuhan Muat", "Port of Loading"], { jenis: "pilihan", pilihan: "pelabuhan", dok: ["23"], wajib: true }],
  ["kodePelTransit", "pengangkut", "pelabuhan", ["Pelabuhan Transit", "Transit Port"], { jenis: "pilihan", pilihan: "pelabuhan", dok: ["23"] }],
  ["kodePelBongkar", "pengangkut", "pelabuhan", ["Pelabuhan Bongkar", "Port of Discharge"], { jenis: "pilihan", pilihan: "pelabuhan", dok: ["23"], wajib: true }],
  ["kodeTps", "pengangkut", "pelabuhan", ["Tempat Penimbunan (TPS)", "Storage Location (TPS)"], { dok: ["23"], wajib: true }],
  ["tanggalTiba", "pengangkut", "pelabuhan", ["Tanggal Tiba", "Arrival Date"], { jenis: "tanggal", dok: ["23"], wajib: true }],

  ["kodeValuta", "transaksi", "harga", ["Valuta", "Currency"], { jenis: "pilihan", pilihan: "valuta", impor: true, wajib: true }],
  ["ndpbm", "transaksi", "harga", ["NDPBM", "NDPBM"], { jenis: "angka", impor: true, wajib: true }],
  ["kodeIncoterm", "transaksi", "harga", ["Incoterm", "Incoterm"], { dok: ["23"], wajib: true }],
  ["freight", "transaksi", "harga", ["Freight", "Freight"], { jenis: "angka", dok: ["23"] }],
  ["asuransi", "transaksi", "harga", ["Nilai Asuransi", "Insurance Value"], { jenis: "angka", dok: ["23"] }],
  ["kodeAsuransi", "transaksi", "harga", ["Asuransi", "Insurance"], { jenis: "pilihan", pilihan: "asuransi", dok: ["23"], wajib: true }],
  ["uangMuka", "transaksi", "harga", ["Uang Muka (Rp)", "Down Payment (IDR)"], { jenis: "angka", dok: ["25", "27", "40", "41"] }],

  ["kota", "pernyataan", "ttd", ["Tempat", "Place"], { wajib: true }],
  ["tanggalTtd", "pernyataan", "ttd", ["Tanggal", "Date"], { jenis: "tanggal", wajib: true }],
  ["nama", "pernyataan", "ttd", ["Nama", "Name"], { wajib: true }],
  ["jabatan", "pernyataan", "ttd", ["Jabatan", "Position"], { wajib: true }],
].map(([k, tab, bagian, label, o]) => Object.assign({ k, tab, bagian, label }, o));
const KB_BAGIAN = {
  kantor: ["Kantor Pabean", "Customs Office"], lain: ["Keterangan Lain", "Other Details"], angkut: ["Pengangkutan", "Transport"], bc11: ["BC 1.1", "BC 1.1"],
  pelabuhan: ["Pelabuhan & Tempat Penimbunan", "Ports & Storage"], harga: ["Harga", "Price"], ttd: ["Pernyataan", "Declaration"],
};
const kbIsianBerlaku = (f, jenis) => (!f.dok || f.dok.includes(String(jenis))) && (!f.impor || KB_DOK[jenis].impor);
// Daftar pilihan isian ini untuk jenis dokumennya ("tujuanTpb" & "transaksi" berbeda per dokumen)
const kbPilihan = (f, jenis) => (["tujuanTpb", "transaksi"].includes(f.pilihan) ? KB_DOK[jenis][f.pilihan] : f.pilihan);

/* ---------- isian per barang ---------- */
const KB_BARANG = [
  ["kode", ["Kode Barang", "Item Code"], { wajib: true, lebar: "sepertiga" }],
  ["hs", ["HS Code", "HS Code"], { wajib: true, lebar: "sepertiga" }],
  ["kategori", ["Kategori Barang", "Goods Category"], { pilihan: "kbKategori", wajib: true, lebar: "sepertiga" }],
  ["uraian", ["Uraian Barang", "Description"], { wajib: true }],
  ["merek", ["Merek", "Brand"], { lebar: "sepertiga" }],
  ["tipe", ["Tipe", "Type"], { lebar: "sepertiga" }],
  ["ukuran", ["Ukuran", "Size"], { lebar: "sepertiga" }],
  ["spesifikasi", ["Spesifikasi Lain", "Other Specification"], { lebar: "duapertiga" }],
  ["kondisi", ["Kondisi", "Condition"], { pilihan: "kbKondisi", lebar: "sepertiga" }],
  ["jumlah", ["Jumlah", "Quantity"], { angka: true, wajib: true, lebar: "sepertiga" }],
  ["satuan", ["Satuan", "Unit"], { wajib: true, lebar: "sepertiga" }],
  ["negaraAsal", ["Negara Asal", "Country of Origin"], { pilihan: "negara", impor: true, wajib: true, lebar: "sepertiga" }],
  ["kemasan", ["Jumlah Kemasan", "Packages"], { angka: true, lebar: "sepertiga" }],
  ["jenisKemasan", ["Jenis Kemasan", "Package Type"], { pilihan: "kemasan", lebar: "sepertiga" }],
  ["netto", ["Berat Bersih (kg)", "Net Weight (kg)"], { angka: true, wajib: true, lebar: "sepertiga" }],
  ["bruto", ["Berat Kotor (kg)", "Gross Weight (kg)"], { angka: true, lebar: "sepertiga" }],
  ["volume", ["Volume (m³)", "Volume (m³)"], { angka: true, dok: ["27"], lebar: "sepertiga" }],
  ["nilai", ["Nilai Barang (valuta)", "Goods Value (currency)"], { angka: true, impor: true, wajib: true, lebar: "sepertiga" }],
  ["harga", ["Harga Penyerahan (Rp)", "Delivery Price (IDR)"], { angka: true, dok: ["25", "27", "40", "41"], wajib: true, lebar: "sepertiga" }],
  ["tarifBm", ["Tarif BM (%)", "Duty Rate (%)"], { angka: true, dok: ["23", "25", "261", "27"], lebar: "sepertiga" }],
  ["tarifPph", ["Tarif PPh (%)", "PPh Rate (%)"], { angka: true, dok: ["23", "25", "261", "27"], lebar: "sepertiga" }],
  // Dokumen pemasukan asalnya
  ["asalKode", ["Dokumen Asal", "Source Document"], { pilihan: "kbAsalDokumen", asal: true, lebar: "sepertiga" }],
  ["asalNomor", ["No. Daftar Asal", "Source Reg. No."], { asal: true, lebar: "sepertiga" }],
  ["asalTanggal", ["Tanggal Daftar Asal", "Source Reg. Date"], { jenis: "tanggal", asal: true, lebar: "sepertiga" }],
  ["asalAju", ["No. Aju Asal", "Source AJU No."], { asal: true, lebar: "duapertiga" }],
  ["asalSeri", ["Seri Barang Asal", "Source Serial No."], { angka: true, asal: true, lebar: "sepertiga" }],
].map(([k, label, o]) => Object.assign({ k, label }, o));
const kbBarangBerlaku = (f, jenis) => (!f.dok || f.dok.includes(String(jenis))) && (!f.impor || KB_DOK[jenis].impor) && (!f.asal || !!KB_DOK[jenis].asal);

/* ---------- bahan baku barang jadi (BC 2.5 & 2.7) ---------- */
const KB_BAHAN = [
  ["impor", ["Asal Bahan", "Material Origin"], { opsi: [["ya", ["Impor", "Imported"]], ["tidak", ["Dalam Negeri", "Domestic"]]], lebar: "sepertiga" }],
  ["kode", ["Kode Barang", "Item Code"], { wajib: true, lebar: "sepertiga" }],
  ["hs", ["HS Code", "HS Code"], { lebar: "sepertiga" }],
  ["uraian", ["Uraian Barang", "Description"], { wajib: true }],
  ["jumlah", ["Jumlah", "Quantity"], { angka: true, wajib: true, lebar: "sepertiga" }],
  ["satuan", ["Satuan", "Unit"], { wajib: true, lebar: "sepertiga" }],
  ["tarifBm", ["Tarif BM (%)", "Duty Rate (%)"], { angka: true, lebar: "sepertiga" }],
  ["nilai", ["Nilai CIF (valuta), bahan impor", "CIF Value (currency), imported"], { angka: true, lebar: "setengah" }],
  ["harga", ["Harga Perolehan (Rp), bahan lokal", "Acquisition Price (IDR), domestic"], { angka: true, lebar: "setengah" }],
].map(([k, label, o]) => Object.assign({ k, label }, o)).concat(KB_BARANG.filter((f) => f.asal));

/* ---------- daftar berbaris di formulir ---------- */
const KB_BARIS = {
  dokumen: { judul: ["Dokumen", "Documents"], tambah: ["Tambah Dokumen", "Add Document"], kolom: [
    ["kode", ["Jenis Dokumen", "Document Type"], { pilihan: "dokumen", lajur: "2fr" }], ["nomor", ["Nomor", "Number"], { lajur: "1.6fr" }], ["tanggal", ["Tanggal", "Date"], { jenis: "tanggal", lajur: "168px" }],
  ] },
  kemasan: { judul: ["Kemasan", "Packages"], tambah: ["Tambah Kemasan", "Add Packages"], kolom: [
    ["jumlah", ["Jumlah", "Quantity"], { angka: true, lajur: "120px" }], ["jenis", ["Jenis Kemasan", "Package Type"], { pilihan: "kemasan", lajur: "1.4fr" }], ["merek", ["Merek Kemasan", "Marks"], { lajur: "1.4fr" }],
  ] },
  kontainer: { judul: ["Peti Kemas", "Containers"], tambah: ["Tambah Peti Kemas", "Add Container"], kolom: [
    ["nomor", ["Nomor", "Number"], { lajur: "1.4fr" }], ["ukuran", ["Ukuran", "Size"], { pilihan: "kbUkuranPeti", lajur: "1fr" }], ["jenis", ["Muatan", "Load"], { pilihan: "kbMuatanPeti", lajur: "1fr" }], ["tipe", ["Tipe", "Type"], { pilihan: "kbTipePeti", lajur: "1.4fr" }],
  ] },
  jaminan: { judul: ["Jaminan", "Guarantee"], tambah: ["Tambah Jaminan", "Add Guarantee"], kolom: [
    ["jenis", ["Jenis Jaminan", "Guarantee Type"], { pilihan: "jaminan", lajur: "1.3fr" }], ["nomor", ["Nomor", "Number"], { lajur: "1.2fr" }], ["tanggal", ["Tanggal", "Date"], { jenis: "tanggal", lajur: "150px" }], ["nilai", ["Nilai (Rp)", "Amount (IDR)"], { angka: true, lajur: "1fr" }],
    ["jatuhTempo", ["Jatuh Tempo", "Due Date"], { jenis: "tanggal", lajur: "150px" }], ["penjamin", ["Penjamin", "Guarantor"], { lajur: "1.3fr" }], ["bpjNomor", ["No. BPJ", "BPJ No."], { lajur: "1fr" }], ["bpjTanggal", ["Tgl. BPJ", "BPJ Date"], { jenis: "tanggal", lajur: "150px" }],
  ] },
};
Object.values(KB_BARIS).forEach((b) => (b.kolom = b.kolom.map(([k, label, o]) => Object.assign({ k, label }, o))));

/* ---------- keadaan dokumen ---------- */
const KB_STATUS = {
  draft: { nama: ["Draft", "Draft"], kelas: "netral" },
  terkirim: { nama: ["Terkirim", "Sent"], kelas: "info" },
  terdaftar: { nama: ["Terdaftar", "Registered"], kelas: "info" },
  sppb: { nama: ["SPPB", "SPPB"], kelas: "info" },
  selesai: { nama: ["Selesai", "Completed"], kelas: "baik" },
  ditolak: { nama: ["Ditolak", "Rejected"], kelas: "buruk" },
  batal: { nama: ["Batal", "Cancelled"], kelas: "netral" },
};

/* ---------- laporan wajib IT Inventory ----------
   jenis "dokumen": satu baris per barang per dokumen pabean; "mutasi":
   satu baris per barang dengan saldonya; "posisi": jumlahnya saja (WIP). */
const KB_LAPORAN = [
  { k: "masuk", judul: ["Pemasukan Barang per Dokumen Pabean", "Goods Received per Customs Document"], jenis: "dokumen", mutasi: ["masuk"] },
  { k: "keluar", judul: ["Pengeluaran Barang per Dokumen Pabean", "Goods Released per Customs Document"], jenis: "dokumen", mutasi: ["keluar", "musnah"] },
  { k: "bahan", judul: ["Mutasi Bahan Baku & Bahan Penolong", "Raw & Auxiliary Material Movements"], jenis: "mutasi", kelompok: ["bahan_baku", "bahan_penolong"] },
  { k: "wip", judul: ["Posisi Barang dalam Proses (WIP)", "Work in Process (WIP) Position"], jenis: "posisi", kelompok: ["wip"] },
  { k: "jadi", judul: ["Mutasi Hasil Produksi", "Finished Goods Movements"], jenis: "mutasi", kelompok: ["hasil_produksi"] },
  { k: "modal", judul: ["Mutasi Barang Modal & Peralatan Perkantoran", "Capital Goods & Office Equipment Movements"], jenis: "mutasi", kelompok: ["barang_modal", "peralatan_kantor"] },
  { k: "scrap", judul: ["Mutasi Reject, Sisa Produksi & Scrap", "Reject, Production Waste & Scrap Movements"], jenis: "mutasi", kelompok: ["sisa_scrap"] },
];
const KB_JENIS_MUTASI = {
  awal: ["Saldo Awal", "Opening Balance"], masuk: ["Pemasukan", "Received"], keluar: ["Pengeluaran", "Released"], pakai: ["Dipakai Produksi", "Used in Production"],
  hasil: ["Hasil Produksi", "Production Output"], sesuai: ["Penyesuaian", "Adjustment"], musnah: ["Dimusnahkan", "Destroyed"],
};

/* ---------- daftar kesiapan ----------
   cek: nama pemeriksaan otomatis (KB_CEK, kb-view.js); tanpa itu dicentang
   sendiri oleh Exim. dasar = pasalnya. */
const KB_SIAP = [
  { judul: ["Izin & Lokasi", "Permit & Location"], butir: [
    { k: "izinUsaha", teks: ["NIB dan izin usaha industri masih berlaku", "NIB and industrial business licence are valid"], dasar: "Pasal 8 PMK 131/2018" },
    { k: "pajak", teks: ["Status PKP, KSWP valid, dan SPT Tahunan terakhir sudah lapor", "PKP status, valid KSWP and the latest annual tax return"], dasar: "Pasal 8 PMK 131/2018" },
    { k: "lokasi", teks: ["Lokasi di kawasan industri, atau kawasan budidaya minimal 10.000 m² satu hamparan", "Located in an industrial estate, or a cultivation area of at least 10,000 m² in one plot"], dasar: "Pasal 4 PMK 131/2018" },
    { k: "batas", teks: ["Batas lokasi jelas dan truk kontainer bisa masuk dari jalan umum", "Clear site boundary, and container trucks can enter from a public road"], dasar: "Pasal 5 PMK 131/2018" },
    { k: "hanggar", teks: ["Ruang kerja petugas Bea Cukai dan tempat pemeriksaan barang", "Office for customs officers and a place to inspect goods"], dasar: "Pasal 14 PMK 131/2018" },
    { k: "cctv", teks: ["CCTV pintu, bongkar muat, dan gudang: online, rekaman 7 hari", "CCTV at gates, loading area and warehouse: online, 7 days of recordings"], dasar: "Pasal 15 PMK 131/2018" },
  ] },
  { judul: ["Permohonan", "Application"], butir: [
    { k: "mohon", teks: ["Permohonan diajukan lewat OSS / Portal INSW", "Application filed through OSS / the INSW portal"], dasar: "Pasal 9 PMK 131/2018" },
    { k: "periksa", teks: ["Pemeriksaan lokasi, lalu Berita Acara terbit dalam 3 hari kerja", "Site inspection, with the inspection report issued within 3 working days"], dasar: "Pasal 9 PMK 131/2018" },
    { k: "papar", teks: ["Pemaparan proses bisnis, paling lama 3 hari kerja sesudah Berita Acara. Putusannya 1 jam kemudian", "Business process presentation, at most 3 working days after the report. The decision follows within 1 hour"], dasar: "Pasal 9 PMK 131/2018" },
    { k: "izinTerbit", teks: ["Izin terbit dan dicatat di aplikasi", "Permit issued and recorded in the app"], cek: "izin" },
  ] },
  { judul: ["Sistem", "Systems"], butir: [
    { k: "database", teks: ["Database Kawasan Berikat terpasang", "Bonded zone database installed"], cek: "database" },
    { k: "perusahaan", teks: ["Data perusahaan dan penanda tangan lengkap", "Company data and signatory complete"], cek: "perusahaan" },
    { k: "barang", teks: ["Daftar barang IT Inventory terisi", "IT Inventory item list filled in"], cek: "barang", dasar: "Pasal 19 PER-19/BC/2018" },
    { k: "saldo", teks: ["Saldo awal dicatat dari stock opname bersama Bea Cukai", "Opening balances recorded from the stock-take with customs"], cek: "saldo", dasar: "Pasal 13 PMK 131/2018" },
    { k: "akunBc", teks: ["Akun petugas Bea Cukai bisa membuka laporan", "A customs officer account can open the reports"], cek: "akun", dasar: "Pasal 19 PER-19/BC/2018" },
    { k: "akuntansi", teks: ["Saldo IT Inventory dicocokkan dengan pembukuan", "IT Inventory balances reconciled with accounting"], dasar: "Pasal 15 PMK 131/2018" },
    { k: "templat", teks: ["Berkas CEISA dicocokkan dengan contoh dari portal", "CEISA file matched with a sample from the portal"], cek: "templat" },
    { k: "ceisa", teks: ["Akun CEISA 4.0 aktif, satu dokumen uji coba berhasil", "CEISA 4.0 account active, one trial document accepted"] },
  ] },
];

/* ---------- yang berubah begitu berlaku ---------- */
const KB_BERUBAH = [
  [["Impor bahan dan mesin", "Importing materials and machines"], ["PIB (BC 2.0). Bea Masuk, PPN, dan PPh dibayar.", "PIB (BC 2.0). Import duty, PPN and PPh are paid."], ["BC 2.3. Bea Masuk ditangguhkan, PPN dan PPh tidak dipungut.", "BC 2.3. Import duty deferred, PPN and PPh not collected."]],
  [["Beli dari dalam negeri", "Buying domestically"], ["Tanpa dokumen pabean. PPN dibayar.", "No customs document. PPN is paid."], ["BC 4.0. PPN tidak dipungut.", "BC 4.0. PPN not collected."]],
  [["Ekspor", "Exporting"], ["PEB (BC 3.0), kategori umum.", "PEB (BC 3.0), general category."], ["PEB (BC 3.0), kategori dari Kawasan Berikat.", "PEB (BC 3.0), bonded zone category."]],
  [["Jual ke customer di Kawasan Berikat", "Selling to a customer in a bonded zone"], ["BC 4.0, dibuat customernya.", "BC 4.0, made by the customer."], ["BC 2.7, dibuat kita.", "BC 2.7, made by us."]],
  [["Jual ke customer lain di dalam negeri", "Selling to other domestic customers"], ["Tanpa dokumen pabean.", "No customs document."], ["BC 2.5. Bea Masuk dan pajak dibayar. Maksimal 50% dari ekspor dan penjualan antar-Kawasan Berikat tahun sebelumnya.", "BC 2.5. Duty and taxes are paid. At most 50% of the previous year's exports and sales between bonded zones."]],
  [["Subkontrak atau perbaikan di luar", "Subcontracting or repair outside"], ["Tanpa dokumen pabean.", "No customs document."], ["BC 2.6.1 dengan jaminan, kembali dengan BC 2.6.2.", "BC 2.6.1 with a guarantee, returning with BC 2.6.2."]],
  [["Stok barang", "Stock"], ["Catatan sendiri.", "Own records."], ["IT Inventory, 7 laporan yang bisa dibuka Bea Cukai.", "IT Inventory, 7 reports customs can open."]],
];
