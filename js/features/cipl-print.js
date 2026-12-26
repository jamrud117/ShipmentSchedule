"use strict";

/* CETAK COMMERCIAL INVOICE & PACKING LIST

   Satu tombol, DUA halaman. Keduanya memakai kop, blok pihak, dan blok
   pengangkutan yang sama persis — yang berbeda hanya judul dan kolom
   tabelnya. Karena itu bagian yang sama dibangun sekali lalu dipakai
   dua kali; menyalinnya akan membuat keduanya berbeda cepat atau
   lambat, dan perbedaan pada dokumen ekspor bukan hal sepele.

   Datanya dari DUA tempat:
     - pengajuan nomor (document_numbers) -> nomor & tanggal invoice,
       consignee, PO, terms, pelabuhan, carrier, remarks
     - jadwal yang ditautkan (shipments)  -> daftar barang, berat,
       dimensi, nilai

   JUDULNYA mengikuti jenis invoice yang dipilih saat menerbitkan nomor:
   "COMMERCIAL INVOICE" atau "NON - COMMERCIAL INVOICE".
*/

const CIPL_PERUSAHAAN = {
  nama: "PT. DYNAMIC DESIGN INDONESIA",
  pusat:
    "Pusat : Jl. Mayjend Sutoyo No. 1 Pabedilan Kulon, Pabedilan, Kabupaten Cirebon, Jawa Barat - Indonesia 45193",
  cabang:
    "Cabang: JL. BKR No.27 Pasirluyu, Regol 40254 Kota Bandung 022-30507575",
};

/* TANDA TANGAN SEMUA LEMBAR CI / PL -- Dynamic Design, Kumho, dan bentuk
   pembeli mana pun: "For and on behalf of / PT. DYNAMIC DESIGN INDONESIA",
   ruang stempel 50 mm, garis + "Authorized Signature". Lembar Kumho dulu
   bertuliskan "Signed by" saja. Spek lembar yang tidak menyebut `ttd`
   memakai ini juga (cetak & Excel). `ttd.stempel` (ciplTtdUntuk,
   cipl-atur.js) = stempel perusahaan di ruang itu (cipl-stempel.js). */
const CIPL_TTD = { atas: ["For and on behalf of", CIPL_PERUSAHAAN.nama] };

/* PENGATURAN CETAK per pengajuan (cipl-atur.js, form Invoice): nama PT
   di tanda tangan, sub-judul kolom barang (Mold / Non-Mold), Other
   references Commercial Invoice. Tanpa modul itu = bentuk bawaan. */
const ciplTtdCetak = (row) => (typeof ciplTtdUntuk === "function" ? ciplTtdUntuk(row) : CIPL_TTD);
const ciplKepalaBarangCetak = (row) =>
  typeof ciplKepalaBarang === "function" ? ciplKepalaBarang(row) : ["Goods Description", "Description info : PTN, SIZE, MOLD NO"];
// Kotak kiri bawah "Other references" CI: titik dua sejajar, baris tanpa label = lanjutan (bank, SWIFT, nama rekening)
function ciplKotakRefLain(row, lama) {
  const baris = typeof ciplRefLainBaris === "function" ? ciplRefLainBaris(row, lama) : (lama || []).slice();
  return baris.length ? [{ judul: "Other references", baris: baris.map((tx) => [tx, false]), sejajar: true, lanjutan: true }] : [];
}
// GOODS DESCRIPTION rata tengah berjarak lega 9 px di kiri & kanan (ciplTataFormalRapat, tb.lega)
const CIPL_LEGA_BARANG = { 1: 6.75 };

/* Shipper selalu PT Dynamic Design Indonesia — dokumen ini hanya
   dipakai untuk kiriman KELUAR. Ditulis di sini, bukan diisi pengguna:
   satu kolom yang isinya selalu sama hanya menambah peluang salah
   ketik pada dokumen yang dibaca bea cukai negara lain. */
/* SELURUH kotak pihak (nama, alamat, ATTN) KAPITAL -- sama dengan nama
   consignee & baris tanda tangan, dan seragam di satu dokumen. Dulu
   alamatnya Huruf Awal Kapital; atas permintaan pengguna kini kapital
   semua, termasuk alamat surel pada baris ATTN. */
const CIPL_SHIPPER = [
  "PT DYNAMIC DESIGN INDONESIA",
  "JALAN MAYJEND SUTOYO NO. 1, DESA PABEDILAN KULON,",
  "KEC. PABEDILAN, KAB. CIREBON, JAWA BARAT 45193",
  "ATTN : JJH2296@DYNAMICDESIGN.CO.KR",
  "TEL : +622318886161",
  "TAX ID : 0656 3197 7906 1000",
];

/* Teks kotak pihak dicetak KAPITAL, dari SATU tempat ini.

   Alamat consignee diketik pengguna di form (atau terisi otomatis dari
   profil pembeli, yang sengaja dibiarkan bertulis aslinya supaya form
   tetap mudah dibaca). Dikapitalkan baru saat dicetak: cetak CI, cetak
   Packing List, Shipping Instruction, dan Excel memakai fungsi pembangun
   baris yang sama, sehingga tidak mungkin ada yang tertinggal berhuruf
   kecil. */
const ciplKapital = (s) => String(s == null ? "" : s).toUpperCase();

/* ------------------------------------------------------------------
   ALAMAT BUYER YANG SUDAH DIKENAL

   Diisikan otomatis begitu nama buyer-nya cocok, supaya alamat yang
   sama tidak diketik ulang tiap menerbitkan invoice — dan tidak
   berbeda-beda tiap kali diketik ulang.

   Dicocokkan dengan `includes` pada teks yang sudah dinormalkan
   (tanda baca dibuang), jadi "DYNAMIC DESIGN CO., LTD." dan
   "Dynamic Design Co Ltd" sama-sama ketemu (ciplAlamatBuyer, saat
   Customer dipilih). Nama Pembeli / Penerima yang DIKETIK dicari di buku
   alamat invoice-pihak.js -- riwayat invoice, data customer, profil di
   bawah, dan Data PEB jadwal -- jadi pihak baru cukup diketik sekali;
   profil di sini hanya untuk pelanggan yang bentuk CIPL-nya khusus.
------------------------------------------------------------------ */

/* PEMBELI BAWAAN THIRD PARTY INVOICE -- Dynamic Design Co., Ltd.
   (Korea) membeli dari PT DDI lalu menjual ke customer (Kumho Vietnam).
   Tulisannya persis yang diberikan pengguna (Des 2026). Mengisi kotak
   Pembeli form Permintaan Nomor Invoice saat Skema = Third Party (dan
   customer Kumho), serta Pembeli Data PEB jadwal customer third party
   (dpSkemaPihakKetiga, core/data-pabean.js). Pengajuan LAMA tanpa
   isian Pembeli tetap tercetak dengan CIPL_VN_SELLER seperti dulu. */
const CIPL_PEMBELI_PIHAK_KETIGA = [
  "DYNAMIC DESIGN CO., LTD.",
  "12, CHEOMDANYEONSIN-RO 29 BEON-GIL BUK-GU GWANGJU, 61089, KOREA",
  "ATTN : Jae Jun, Kim",
  "TEL : 82-62-720-7894",
  "E-Mail : info@dynamicdesign.co.kr",
];
const CIPL_PEMBELI_PIHAK_KETIGA_NEGARA = "KR";

/* ------------------------------------------------------------------
   PROFIL PELANGGAN

   Tiap pembeli punya bentuk CIPL sendiri: susunan kotaknya berbeda,
   pelabuhan bawaannya berbeda, dan sebagian isian yang wajib di satu
   pembeli tidak ada sama sekali di pembeli lain.

   Dikumpulkan di SATU tabel, bukan disebar sebagai percabangan di
   dalam kode cetak. Menambah pembeli baru berarti menambah satu entri
   di sini -- bukan menyisipkan `if` di belasan tempat yang harus
   ditemukan satu per satu.

   `layout` menunjuk templat mana yang dipakai. Pembeli yang bentuk
   suratnya sama cukup berbagi nilai yang sama.
------------------------------------------------------------------ */
const CIPL_PROFIL = [
  {
    id: "kumho-vn",
    nama: "KUMHO TIRE (VIETNAM) CO., LTD",
    match: ["KUMHO TIRE VIETNAM", "KUMHO TIRE"],
    layout: "vn",
    /* Isian form Pihak saat customer ini dipilih (invoice-pihak.js):
       PIHAK KETIGA -- pembeli Dynamic Design Korea (kotak "Seller" CIPL
       Kumho), penerima Kumho Vietnam. Penjual tidak diisi di sini: untuk
       SEMUA customer Penjual = blok baku CIPL_SHIPPER (ciplShipperBaku).
       pihakBaku: isian ini MENANG atas data customer tersimpan & pengajuan
       terakhir (dulu data tersimpan yang menang, jadi Kumho yang pernah
       diterbitkan sebagai Direct Invoice terus terisi Direct) -- isian
       yang diketik sendiri di form tetap tidak ditimpa. */
    pihakBaku: true,
    isianPihak: {
      polaPihak: "pihak-ketiga",
      pembeliNama: CIPL_PEMBELI_PIHAK_KETIGA[0],
      pembeliAlamat: CIPL_PEMBELI_PIHAK_KETIGA.slice(1).join("\n"),
      pembeliNegara: CIPL_PEMBELI_PIHAK_KETIGA_NEGARA,
      penerimaNegara: "VN",
    },
    /* Bentuk nomor invoice khusus pembeli ini ({ROM} = bulan romawi). {SEQ}
       tetap mengambil urutan yang sama dengan invoice lain -- lihat
       docNumPolaBerlaku(); bisa diganti dari kotak Atur Nomor Urut
       (format-nomor.js, kunci "invoice@kumho-vn"). */
    invoicePattern: "DDI - CRBM - {ROM} - {SEQ} - {YYYYMMDD}",
    /* Other references Commercial Invoice Kumho (rekening Dynamic Design
       Korea): mengisi Banker & Account No. Pengaturan Cetak CIPL yang
       masih kosong saat customer ini dipilih (cipl-atur.js). */
    isianCipl: {
      ciplBanker: "Citibank Korea Inc\nJungang Citi Service Center (27)\n(SWIFT : CITIKRSX)",
      ciplRekening: "1-089331-143-01\nDYNAMIC DESIGN CO.,LTD",
    },
    /* Name plate 4 copy per box + tabel berat per box (Tread, Side, B/R,
       BOX, tanggal produksi) -- halaman #/nameplate/<id>, name-plate.js. */
    namePlate: true,
    /* Net & Gross Wt. Packing List dibulatkan PER BARANG, TOTAL = jumlah
       angka bulatnya -- =ROUND(U*F,0) & =SUM(H) buku kerja Kumho (npBeratPl). */
    beratPlBulat: true,
    portLoading: "JAKARTA",
    portDischarge: "HOCHIMINH, VIETNAM",
    finalDestination: "HOCHIMINH CITY, VIETNAM",
    /* Alamat consignee (Penerima) -- PERSIS tulisan pengguna (12 Des 2026),
       termasuk spasi perata titik dua & "T E L". Kotak Address Consignee form
       Invoice berisi blok ini UTUH; Data PEB hanya memakai baris alamatnya
       (dpAlamatPeb membuang baris ATTN / T E L / E-MAIL / Fax). */
    lines: [
      "LOT D-3-CN, MY PHUOC 3 INDUSTRIAL PARK",
      "THOI HOA WARD, HO CHI MINH CITY, VIETNAM.",
      "ATTN   : Nguyen Thi Hiep, Dang Thi Ninh",
      "T E L      : +84 274 3599 000, TAX ID : 3700747000",
      "E-MAIL : thihiep@kumhotire.com, dangninh@kumhotire.com",
      "Fax : +84-274-357-6939",
    ],
  },
  {
    id: "ddi-kr",
    nama: "DYNAMIC DESIGN CO., LTD.",
    match: ["DYNAMIC DESIGN CO", "DYNAMIC DESIGN COLTD"],
    layout: "kr",
    // LANGSUNG: pembeli = penerima
    isianPihak: { polaPihak: "langsung", penerimaNegara: "KR" },
    portLoading: "Jakarta, Indonesia",
    portDischarge: "BUSAN, KOREA",
    finalDestination: "BUSAN, KOREA",
    lines: [
      "12, Cheomdanyeonsin-ro 29 beon-gil Buk-gu Gwangju, 61089",
      "Republic of Korea",
      "TEL : 82-62-720-7894   FAX : 82-62-443-0993",
    ],
  },
];

// Profil yang COCOK dengan nama customer, atau null
function ciplProfilCocok(nama) {
  const key = kunciAlnum(nama);
  return (key && CIPL_PROFIL.find((b) => (b.match || []).some((m) => key.includes(kunciAlnum(m))))) || null;
}

/* Profil yang dipakai untuk BENTUK LEMBAR satu pengajuan. Kalau tidak
   ada yang cocok, dipakai profil pertama yang layout-nya "kr" -- bentuk
   yang sudah dipakai selama ini. Isian bawaan profil (pelabuhan, alamat)
   hanya untuk customer yang COCOK (ciplProfilCocok): customer lain tidak
   ikut bertujuan Busan. */
function ciplProfil(nama) {
  return ciplProfilCocok(nama) || CIPL_PROFIL.find((b) => b.layout === "kr") || CIPL_PROFIL[0];
}

// Alamat consignee buyer yang dikenal (diisikan otomatis di form invoice)
function ciplAlamatBuyer(nama) {
  const hit = ciplProfilCocok(nama);
  return hit ? hit.lines.join("\n") : "";
}

/* ------------------------------------------------------------------
   PENGAMBILAN DATA
------------------------------------------------------------------ */

function ciplCariShipment(id) {
  if (!id) return null;
  return (
    (data.export || []).find((x) => x.id === id) ||
    (data.import || []).find((x) => x.id === id) ||
    null
  );
}

/* CIPL hanya untuk kiriman EXPORT. Yang belum ditautkan tetap boleh
   dicetak — kotak barangnya saja yang kosong, dan itu keadaan yang sah
   saat nomornya diterbitkan lebih dulu daripada jadwalnya. */
function ciplBolehCetak(row) {
  const id = ((row && row.payload) || {}).shipmentId;
  if (!id) return true;
  const s = ciplCariShipment(id);
  return !s || s.mode === "export";
}

/* Judul halaman pertama. Bentuk nomornya sendiri sudah membedakan
   keduanya, tapi yang dibaca orang adalah judulnya — jadi yang
   menentukan tetap pilihan jenis invoice saat nomor diterbitkan. */
function ciplJudulInvoice(row) {
  const jenis = ((row && row.payload) || {}).invoiceKind || "";
  return /non/i.test(jenis) ? "NON - COMMERCIAL INVOICE" : "COMMERCIAL INVOICE";
}

/* Nama barang di aplikasi ditulis "TYRE MOLD FULL SET - NOKIAN ENTRUST
   235/45R19", sementara berkas CIPL memisahkannya jadi kolom Item dan
   kolom Type. Dipecah pada tanda hubung PERTAMA yang diapit spasi;
   tanpa pemisah, seluruhnya masuk kolom Item dan kolom Type dibiarkan
   kosong — bukan ditebak. */
/* NAMA BARANG BAKU yang menempati kolom Item.

   Sebagian nama memakai tanda hubung sebagai pemisah — "TYRE MOLD FULL
   SET - NOKIAN ENTRUST 235/45R19" — dan itu sudah cukup jelas. Tapi
   sebagian lain menuliskannya menyambung tanpa pemisah apa pun:

     TYRE MOLD FULL SET CREDO SUNMODE SUV 215/65R16
     └──── jenis barang ────┘└──── keterangan ────┘

   Tanpa daftar ini tidak ada cara menebak di mana batasnya: "FULL SET"
   dan "CREDO SUNMODE" sama-sama huruf besar, sama-sama beberapa kata.
   Yang tahu batasnya cuma orang yang tahu katalog barangnya.

   Menambah jenis barang baru cukup satu baris di sini. Yang tidak
   terdaftar TIDAK dipecah — seluruhnya masuk kolom Item dan kolom Type
   dibiarkan kosong, bukan ditebak. */
const CIPL_JENIS_BARANG = [
  "TYRE MOLD FULL SET",
  "TYRE MOLD SIDE ONLY",
  "TYRE MOLD TREAD ONLY",
];

function ciplPecahNama(nama) {
  const s = String(nama || "").trim();

  /* Tanda hubung didahulukan: kalau penulisnya sudah memisahkan
     sendiri, itu batas yang paling bisa dipercaya. */
  const i = s.indexOf(" - ");
  if (i >= 0) {
    return { item: s.slice(0, i).trim(), type: s.slice(i + 3).trim() };
  }

  /* Jenis TERPANJANG dulu, supaya "TYRE MOLD FULL SET" tidak kalah
     oleh entri lain yang kebetulan jadi awalannya. */
  const urut = CIPL_JENIS_BARANG.slice().sort((a, b) => b.length - a.length);
  const atas = s.toUpperCase();
  const cocok = urut.find((j) => atas.startsWith(j.toUpperCase()));
  if (cocok) {
    return {
      item: s.slice(0, cocok.length).trim(),
      type: s.slice(cocok.length).trim(),
    };
  }

  return { item: s, type: "" };
}

/* "81*81*81" -> "81 CM x 81 CM x 81 CM", mengikuti tulisan di berkas
   aslinya. Yang tidak berbentuk dimensi ditulis apa adanya. */
function ciplDimensiTeks(paket) {
  const d = parsePackageDims(paket);
  if (!d) return String(paket || "").trim();
  return `${d.p} CM x ${d.l} CM x ${d.t} CM`;
}

function ciplCbmMentah(it) {
  const d = parsePackageDims(it.package);
  if (!d) return 0;
  const m = String(it.packing || "").match(/[\d.,]+/);
  const koli = m ? parseLooseNumber(m[0]) : 0;
  const jumlah = koli > 0 ? koli : parseLooseNumber(it.qty);
  return ((d.p * d.l * d.t) / 1000000) * jumlah;
}

function ciplBarisBarang(shipment) {
  const items = (shipment && shipment.items) || [];
  return items
    .filter((it) => String(it.namaBarang || "").trim())
    .map((it) => {
      /* NAMA BARANG = kolom barang CEISA kiri ke kanan, aturan yang sama
         dengan CIPL Kumho (itemDisplayName, core/helpers.js). Lembar ini
         punya dua kolom: Item = Kode Barang + Uraian, Type = sisanya
         (Merek, Tipe, Ukuran, Spesifikasi Lain) -- dibaca dari kiri ke
         kanan hasilnya urutan yang sama.

         ciplPecahNama() (menebak dari " - " atau CIPL_JENIS_BARANG)
         tinggal cadangan untuk barang yang kolom sesudah Uraian-nya
         kosong -- barang lama, seluruh namanya di Uraian. */
      const bagian = bagianNamaBarang(it);
      const rincian = rincianNamaBarang(it);
      const depan = bagian.filter((b) => !KOLOM_SESUDAH_URAIAN.includes(b.kolom)).map((b) => b.teks).join(" ");
      const n = rincian.length ? { item: depan, type: rincian.join(" ") } : ciplPecahNama(depan);
      const qty = parseLooseNumber(it.qty);
      const harga = parseLooseNumber(it.harga);
      return {
        item: n.item,
        type: n.type,
        // Nama utuh untuk kolom Goods Description (lembar CI / PL Dynamic Design, gaya Kumho)
        uraian: itemDisplayName(it),
        hs: String(it.hsCode || "").trim(),
        qty: qty,
        satuan: String(it.satuan || "").trim().toUpperCase(),
        harga: harga,
        amount: qty * harga,
        netto: parseLooseNumber(it.netto),
        bruto: parseLooseNumber(it.bruto),
        dimensi: ciplDimensiTeks(it.package),
        cbm: computeItemCbm(it),
        /* CBM tanpa pembulatan, khusus untuk menjumlah total.

           Menjumlahkan angka yang SUDAH dibulatkan menggeser totalnya:
           0,531441 + 1,594323 = 2,126 kalau dijumlah dulu, tapi 2,125
           kalau masing-masing dibulatkan lebih dulu. Berkas aslinya
           menulis 2,126, dan selisih satu angka di belakang koma pada
           dokumen ekspor bukan hal yang bisa diabaikan. */
        cbmRaw: ciplCbmMentah(it),
      };
    });
}

/* Jumlah kemasan SATU barang: angka pertama di kolom Kemasan ("3",
   "2 PALLET", "1BOX"). 0 = kosong -- barang itu masih satu kemasan
   dengan barang di atasnya ("↳ ikut" di tabel barang), jadi tidak
   menambah hitungan. */
function ciplKoliBarang(it) {
  const m = String((it && it.packing) || "").match(/[\d.,]+/);
  return m ? parseLooseNumber(m[0]) : 0;
}

/* Jumlah koli seluruh kiriman, untuk tulisan "4 Package" di Packing
   List. Diambil dari kolom `packing` per barang — di buku Export kolom
   `package` berisi DIMENSI, bukan jumlah. */
function ciplTotalKoli(shipment) {
  const items = (shipment && shipment.items) || [];
  return items.reduce((n, it) => n + ciplKoliBarang(it), 0);
}

/* Jenis kemasan yang tertulis pada barang: kolom Jenis Kemasan, atau
   huruf sesudah angka di kolom Kemasan ("2 PALLET", "1BOX" -- data lama
   dan hasil baca CIPL). "" = tidak disebut. */
function ciplJenisKemasanBarang(it) {
  const sendiri = String((it && it.packingUnit) || "").replace(/^[\d.,\s]+/, "").trim();
  if (sendiri) return sendiri.toUpperCase();
  const m = String((it && it.packing) || "").match(/[\d.,]+\s*([A-Za-z][A-Za-z ]*)/);
  return m ? m[1].trim().toUpperCase() : "";
}

/* Singkatan jenis kemasan di lembar CIPL ("120 * 122 * 71 (cm) * 4 BX").
   BOX tetap "BX" seperti lembar Kumho selama ini; jenis lain memakai
   singkatan yang lazim di CIPL dan dikenali pembaca CIPL kita (mesin
   EXIM: PLT, CTN, PKG, ...). Bentuk jamak & kode CEISA (PX, CT, ...) ikut
   dikenali; jenis di luar daftar ditulis apa adanya. */
const CIPL_SINGKATAN_KEMASAN = {
  BOX: "BX", BOXES: "BX", BX: "BX",
  PALLET: "PLT", PALLETS: "PLT", PLT: "PLT", PLTS: "PLT", PX: "PLT",
  CARTON: "CTN", CARTONS: "CTN", CTN: "CTN", CTNS: "CTN", CT: "CTN",
  PACKAGE: "PKG", PACKAGES: "PKG", PKG: "PKG", PKGS: "PKG", PK: "PKG",
  CRATE: "CRATE", CRATES: "CRATE", CR: "CRATE",
  CASE: "CASE", CASES: "CASE", CS: "CASE",
  DRUM: "DRUM", DRUMS: "DRUM", DR: "DRUM",
  ROLL: "ROLL", ROLLS: "ROLL", RO: "ROLL",
};
function ciplSatuanKemasan(jenis) {
  const kunci = String(jenis || "").trim().toUpperCase();
  return CIPL_SINGKATAN_KEMASAN[kunci] || kunci;
}

/* Angka bulat ditulis TANPA desimal; hanya yang pecahan yang diberi
   angka di belakang koma.

   "10,490.00" pada dokumen ekspor terbaca seperti hasil hitungan
   mesin, sementara berkas aslinya menulis "10,490". Yang pecahan tetap
   perlu desimalnya — harga satuan 0,44 tidak boleh dibulatkan jadi 0.

   `maks` = jumlah desimal untuk nilai pecahan. Bawaannya 2 (uang);
   CBM memakai 3 karena selisih angka ketiganya masih bermakna.

   Perbandingan dengan toleransi, bukan `n % 1 === 0`: hasil perkalian
   pecahan kerap menyisakan sisa mikroskopis (0,531441 x 4 tidak persis
   2,125764 dalam biner), dan tanpa toleransi angka yang sebenarnya
   bulat akan tampil dengan desimal nol. */
function ciplAngka(n, maks) {
  if (!isFinite(n)) return "";
  const d = maks == null ? 2 : maks;
  const bulat = Math.abs(n - Math.round(n)) < 1e-9;
  const pakai = bulat ? 0 : d;
  return angkaLokal(n, "en-US", {
    minimumFractionDigits: pakai,
    maximumFractionDigits: pakai,
  });
}

// "3 Aug 2026" — bentuk tanggal yang dipakai berkas aslinya.
function ciplTanggal(iso) {
  const d = parseLocalDate(iso);
  if (!d) return "";
  const bln = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${d.getDate()} ${bln[d.getMonth()]} ${d.getFullYear()}`;
}

function ciplBarisTeks(teks) {
  // Salah ketik yang dikenal di data tersimpan (email Dynamic Design) dibetulkan saat dicetak (invoice-pihak.js)
  const isi = typeof invBetulkanKetik === "function" ? invBetulkanKetik(String(teks || "")) : String(teks || "");
  return isi
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
}


/* ==================================================================
   COMMERCIAL INVOICE & PACKING LIST — DYNAMIC DESIGN (desain formal)

   Disusun sebagai MODEL KISI (cipl-tata.js) yang digambar cetakan
   (ttHtml). Unduhan Excel (cipl-excel.js) menyusun lembar kerjanya dari
   spek YANG SAMA (T.spek) -- isi, urutan & angkanya sama dengan cetakan,
   bentuknya lembar kerja biasa (kolom = kolom tabel barang).

   Dibaca dari atas:
     judul (garis hitam di bawahnya)
     kartu pihak: Shipper | Document reference, Consignee | Notify Party
     delapan rincian pengiriman (2 pita x 4)
     tabel barang -- kepala navy, baris bergaris tipis, TOTAL satu baris
     ruang kosong yang mendorong bagian akhir ke dasar halaman
     kiri: Packing details (PL); kanan: tanda tangan 50 mm (muat stempel)
   Mata uang SELALU di kiri angkanya: "USD 4,500".

   KISI KOLOM (11 + 1 bila kotak Packing details perlu batas sendiri):
     A | No | Item | Type | HS Code | celah | Qty | Unit | Harga/NW | Jumlah/GW | K
   A & K = tepi dalam bingkai (garis 2 px + DD_JARAK_SISI). "celah" =
   jarak 8 px antara kartu kiri & kanan, di tabel menyatu dengan kolom HS
   Code.
================================================================== */
const CIPL_ASAL_BARANG = "INDONESIA";
const DD_WARNA = {
  navy: "#1f2a44", teks: "#222222", abu: "#777777", putih: "#ffffff",
  garisRinci: "#c8c8c8", garisRinciDalam: "#e4e4e4", garisBarang: "#e2e2e2",
  zebra: "#fafafa", total: "#eeeeee", bingkai: "#222222",
};
/* Jarak isi ke bingkai di KIRI & KANAN (mm) -- 3 mm seperti jarak dalam
   bingkai PO (12 Des 2026; dulu 6 mm seperti atas & bawah: sisi kertas
   terlalu lapang). Atas & bawah tetap 6 mm. */
const DD_JARAK_SISI = 3;
const DD_ISI_MM = 190 - 2 * (ttMm(ttPx(2)) + DD_JARAK_SISI); // 182,94 mm = 190 mm bingkai - 2 x 2 px garis - 2 x jarak sisi
const DD_TABEL_PERSEN = [4, 18, 24, 12, 7, 7, 14, 14];
// CI Rupiah (Local Sale): Unit Price & Amount lebih lebar -- miliaran tercetak seukuran huruf lain
const DD_TABEL_PERSEN_IDR = [4, 18, 24, 12, 5.5, 5.5, 15.5, 15.5];
/* Lebar 4 kotak RINCIAN PENGIRIMAN lembar Dynamic Design (% bidang isi,
   12 Des 2026): kotak ke-4 (Sailing on or About / Remarks) isinya pendek
   -- cukup selebar labelnya satu baris (20%, dulu 28%); 8% sisanya DIBAGI
   RATA ke tiga kotak di kirinya (22 / 24 / 26% -> +2,67% masing-masing).
   Batas kotaknya membelah kolom kisi sendiri (ciplTataFormal). */
const DD_RINCI_KE4 = 20;
const DD_RINCI_PERSEN = [22, 24, 26].map((x) => x + (28 - DD_RINCI_KE4) / 3).concat(DD_RINCI_KE4);
const CIPL_TTD_MM = 50; // kotak tanda tangan di kertas, muat stempel perusahaan
const DD_PAD = ttPx(10); // 9 px jarak + 1 px garis kartu
const ddH = (s, o) => ttH("arial", s, Object.assign({ c: DD_WARNA.teks }, o || {}));

/* NOMOR + TANGGAL satu baris: nomor di kiri, tanggalnya menempel ke
   kanan kotak ("DD-260928-DDI-01_R1 ........ 28 SEP 2026"), tanpa tanda
   kurung. Tiap PO punya tanggalnya sendiri (po-list.js), satu PO per baris.
   satuBaris: nomor dokumen tidak dibungkus (ddIsiReferensi).
   iso: tanggal aslinya (YYYY-MM-DD) -- unduhan Excel menulisnya sebagai sel
   TANGGAL sungguhan (cipl-excel.js); cetakan memakai `tgl`. */
const ciplNoTanggal = (no, tanggal) => ({ no, tgl: ciplTanggal(tanggal || "").toUpperCase(), iso: String(tanggal || ""), satuBaris: true });
function ciplPoPasangan(p) {
  const no = [p.poNo].concat(p.poNoExtra || []);
  const tanggal = [p.poDate].concat(p.poDateExtra || []);
  return no
    .map((x, i) => ({ no: String(x || "").trim(), tgl: tanggal[i] }))
    .filter((x) => x.no)
    .map((x) => ciplNoTanggal(x.no, x.tgl));
}

/* Referensi dokumen: label di atas, isinya di bawah -- nomor PO yang
   banyak tetap rapi, satu per baris. */
function ciplRefBaris(row) {
  const p = row.payload || {};
  return [
    ["Invoice No. & Date", [row.doc_number ? ciplNoTanggal(row.doc_number, row.doc_date) : { no: "—", tgl: "" }]],
    ["PO No. & Date", ciplPoPasangan(p).length ? ciplPoPasangan(p) : [{ no: "—", tgl: "" }]],
  ];
}

/* KOTAK PIHAK dari isian Pihak form invoice (invoice-pihak.js), KAPITAL
   semua -- lihat ciplKapital(). Pengajuan lama tanpa isian itu tercetak
   seperti dulu: Shipper tetap, Consignee = customer + alamat consignee. */
const ciplPihakBaris = (nama, alamat) => [nama, ...ciplBarisTeks(alamat)].filter(Boolean).map(ciplKapital);

/* SHIPPER BAKU UNTUK SEMUA CUSTOMER: blok CIPL_SHIPPER -- alamat PT Dynamic
   Design Indonesia yang dipakai CIPL kiriman ke Dynamic Design Co., Ltd.
   -- tercetak SAMA di CI, PL, SI & Excel setiap invoice, customer apa pun
   (Dynamic Design, Kumho Vietnam, customer baru).

   Dulu kotak Shipper mengikuti isian Penjual tiap invoice (kecuali
   Dynamic Design), dan isian itu terisi dari data PEB jadwal, sisa
   customer sebelumnya, data customer tersimpan, atau ketikan. Akibatnya
   alamatnya berbeda-beda: "DESA/KELURAHAN PABEDILAN KULON" (gaya data
   PEB, juga kotak Shipper lembar Kumho) di satu invoice, "DESA PABEDILAN
   KULON" di invoice lain. Isian Penjual tersimpan TIDAK dipakai lagi
   untuk mencetak; di form ia diisi blok ini dan dikunci
   (invTerapkanShipperBaku, invoice-pihak.js). Satu sumber untuk cetak,
   Excel & form, jadi ketiganya tidak bisa berbeda. */
function ciplShipperBaku() {
  return CIPL_SHIPPER;
}

// Shipper / Exporter di kotak lembar: blok baku, KAPITAL (ciplKapital)
function ciplShipperBaris() {
  return ciplShipperBaku().map(ciplKapital);
}

// Consignee = Penerima (namanya mengikuti customer)
function ciplKonsigneeBaris(row, shipment) {
  const p = row.payload || {};
  return ciplPihakBaris(p.penerimaNama || p.customer || (shipment && shipment.party) || "", p.consigneeAddress);
}

/* Buyer = Pembeli, hanya untuk customer PIHAK KETIGA yang pembelinya
   memang lain dari penerimanya; selain itu [] (kotak Consignee / Buyer
   sudah mewakili keduanya). */
function ciplPembeliBaris(row, shipment) {
  const p = row.payload || {};
  if (p.polaPihak !== "pihak-ketiga" || !String(p.pembeliNama || "").trim()) return [];
  const pembeli = ciplPihakBaris(p.pembeliNama, p.pembeliAlamat);
  return pembeli.join("\n") === ciplKonsigneeBaris(row, shipment).join("\n") ? [] : pembeli;
}

/* NAMA BARANG DUA BARIS: "TYRE MOLD" di atas, jenisnya di bawah
   ("TREAD ONLY", "FULL SET", "SIDE ONLY", ...) -- kolomnya bisa lebih
   sempit dan daftar barang lebih mudah dipindai. Nama lain apa adanya. */
function ciplNamaDuaBaris(nama) {
  const m = String(nama || "").match(/^(T[YI]RE\s+MOLDS?)\s+(.+)$/i);
  return m ? [m[1], m[2]] : [String(nama || "")];
}

/* FORMAT ANGKA BERSAMA cetak & Excel -- teks cetaknya dan format sel
   Excel-nya menampilkan hal yang sama.
   Uang: mata uang di kiri; desimal PER ANGKA, sama dengan surat Pengajuan
   Dana (frSelUang): yang bersen ditulis dua desimal ("USD 6,300.25",
   "USD 12.50"), yang bulat tanpa ".00" ("USD 5,800") -- walau angka lain
   di kolom yang sama bersen. Aturan lama (satu bersen -> sekolom ".00")
   dicabut atas permintaan pengguna. `f(n)` & `teks(n)` per nilai, jadi
   sel Excel tiap angka diformat sama dengan teks cetaknya. */
const ciplAdaSen = (n) => Math.round((Number(n) || 0) * 100) % 100 !== 0;
function ciplFormatUang(mata) {
  const sen = (n) => (ciplAdaSen(n) ? ".00" : "");
  const angka = (n) => {
    const d = ciplAdaSen(n) ? 2 : 0;
    return angkaLokal(Number(n) || 0, "en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  return {
    // Satu angka saja; sekolom dirapikan ciplRapikanUang (jarak digit / koma yang kurang)
    f: (n) => `"${mata} "#,##0${sen(n)}`,
    teks: (n) => `${mata} ${angka(n)}`,
    // Potongan untuk baris `sebar` cetakan: kode di kiri, angka di kanan
    bagian: (n) => ({ kode: mata, angka: angka(n) }),
  };
}

/* UANG CI RAPI SEKOLOM -- UNIT PRICE & AMOUNT.
   Angka di baris barang dibuat SELEBAR yang terlebar di kolomnya: "USD"
   sejajar di kiri, digit sejajar di kanan, dan bloknya di TENGAH kolom
   seperti kepala tabel. Rapat: "USD" hanya bergeser sebanyak digit yang
   kurang dari angka terlebar (bukan melebar sampai tepi sel seperti
   format Accounting). Angka bulat di kolom yang ada sennya diberi ".00"
   tak terlihat supaya titik desimalnya sejajar.
   Angka TOTAL rata kanan pada tepi kanan blok kolomnya: digitnya segaris
   dengan angka di atasnya, "USD"-nya menempel (angka TOTAL biasanya lebih
   panjang -- tidak ikut melebarkan blok barang).
     a.ukur          teks terlebar barang sekolom: patokan lebar blok & huruf
     a.uang.samar    ".00" tak terlihat (angka bulat di kolom bersen)
     a.uang.kanan    angka TOTAL (rata kanan pada blok)
     a.fmt           Excel, rata tengah: barang diberi jarak _0 / _, sebanyak
                     digit / koma yang kurang di depan angkanya; TOTAL diberi
                     jarak sebanyak kelebihannya di BELAKANG, jadi tepi
                     kanannya segaris -- tampil sama dengan cetakannya */
function ciplRapikanUang(tb) {
  const urai = (a) => {
    const [bulat, pecahan] = String(a.uang.angka).split(".");
    return { a, pecahan: pecahan || "", digit: (bulat.match(/\d/g) || []).length, koma: (bulat.match(/,/g) || []).length };
  };
  const kolom = {};
  tb.baris.forEach((sel) => sel.forEach((x, k) => {
    const a = x && x.angka;
    if (a && a.uang) (kolom[k] = kolom[k] || []).push(urai(a));
  }));
  const blok = {};
  Object.keys(kolom).forEach((k) => {
    const daftar = kolom[k];
    const D = Math.max(...daftar.map((x) => x.digit));
    const C = Math.max(...daftar.map((x) => x.koma));
    const sen = daftar.some((x) => x.pecahan);
    const minus = daftar.some((x) => String(x.a.uang.angka).startsWith("-"));
    // Angka Arial / Times sama lebar: "0" mewakili digit apa pun
    const terlebar = (minus ? "-" : "") + "0".repeat(D).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (sen ? ".00" : "");
    blok[k] = { D, C, sen, terlebar };
    daftar.forEach((x) => {
      x.a.ukur = `${x.a.uang.kode} ${terlebar}`;
      x.a.uang.samar = sen && !x.pecahan ? ".00" : "";
      x.a.fmt = `"${x.a.uang.kode} "${"_0".repeat(D - x.digit)}${"_,".repeat(C - x.koma)}#,##0${x.pecahan ? ".00" : sen ? "_._0_0" : ""}`;
    });
  });
  tb.total.forEach((x) => {
    const b = x.kolom != null && blok[x.kolom];
    if (!b || !x.angka || !x.angka.uang) return;
    const jml = urai(x.angka);
    x.angka.ukur = `${x.angka.uang.kode} ${b.terlebar}`;
    x.angka.uang.kanan = true;
    x.angka.uang.samar = b.sen && !jml.pecahan ? ".00" : "";
    x.angka.fmt = `"${x.angka.uang.kode} "#,##0${jml.pecahan ? ".00" : b.sen ? "_._0_0" : ""}` +
      "_0".repeat(Math.max(0, jml.digit - b.D)) + "_,".repeat(Math.max(0, jml.koma - b.C));
  });
  return tb;
}
/* Angka bersatuan (berat KG, jumlah): desimal mengikuti nilainya
   (170 -> "170", 1,275.5 -> "1,275.5"). */
function ciplFormatAngka(n, satuan) {
  const v = Number(n) || 0;
  const d = Math.round(v * 100) % 100 === 0 ? 0 : Math.round(v * 100) % 10 === 0 ? 1 : 2;
  return {
    v,
    f: `#,##0${d ? "." + "0".repeat(d) : ""}${satuan ? `" ${satuan}"` : ""}`,
    teks: angkaLokal(v, "en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) + (satuan ? ` ${satuan}` : ""),
  };
}

/* ISI KOTAK PACKING DETAILS -- [teks, tebal]: jenis kemasan, ukuran peti
   (diringkas per ukuran seperti lembar Kumho), MEASUREMENT (total M3),
   lalu jumlah koli. */
function ciplRincianKemasan(p, shipment, baris) {
  const cbm = baris.reduce((x, b) => x + b.cbmRaw, 0);
  const koli = ciplTotalKoli(shipment);
  const dimensi = typeof ciplVnDimensi === "function" ? ciplVnDimensi((shipment && shipment.items) || []) : [];
  return (p.packing ? [[p.packing, false]] : [])
    .concat(dimensi.map((teks) => [teks, false]))
    .concat(cbm ? [[`MEASUREMENT : ${ciplAngka(cbm, 3)} M³`, true]] : [])
    .concat(koli ? [[`${ciplAngka(koli)} PACKAGE${koli > 1 ? "S" : ""}`, true]] : []);
}

/* TERMS OF DELIVERY bertempat: "CIF - BUSAN", "CIF - HOCHIMINH" -- incoterm saja
   ("CIF") belum lengkap. Kelompok C & D menyebut pelabuhan / tempat TUJUAN, kelompok
   E & F (EXW, FCA, FAS, FOB) tempat MUAT ("FOB - JAKARTA"). Isian yang sudah lebih
   dari kode incoterm ("CIF BUSAN", "FOB Jakarta port") dibiarkan apa adanya. Nama
   tempat = bagian sebelum koma ("BUSAN, KOREA" -> BUSAN). */
const CIPL_INCOTERM = new Set(["EXW", "FCA", "FAS", "FOB", "CFR", "CNF", "CIF", "CPT", "CIP", "DAP", "DPU", "DAT", "DDP", "DDU"]);
const CIPL_INCOTERM_MUAT = new Set(["EXW", "FCA", "FAS", "FOB"]);
function ciplSyaratKirim(syarat, tujuan, muat) {
  const isi = String(syarat || "").trim();
  const kode = isi.toUpperCase();
  if (!CIPL_INCOTERM.has(kode)) return isi;
  const tempat = String((CIPL_INCOTERM_MUAT.has(kode) ? muat : tujuan) || "").split(",")[0].trim().toUpperCase();
  return tempat ? `${kode} - ${tempat}` : isi;
}

/* Rincian pengiriman [label, isi] -- cetak & Excel.
   Urutan sumber pelabuhan: ketikan pengguna -> profil pembeli ->
   pelabuhan jadwal. Tanggal berlayar TIDAK diambil dari ETD jadwal:
   itu keterangan pengangkut, dan kosong lebih jujur. */
function ciplDdRincianData(row, shipment) {
  const p = row.payload || {};
  const prof = ciplProfilCocok(p.customer || (shipment && shipment.party)) || {};
  const muat = portKodeKeAlias(p.portLoading) || prof.portLoading || (shipment ? portKotaNegara(shipment.origin) : "");
  const tujuan = portKodeKeAlias(p.finalDestination) || prof.finalDestination || (shipment ? portKotaNegara(shipment.destination) : "");
  const sebut = (k, ekspor) => (invoiceLokal(p) ? INV_SEBUTAN_LOKAL[k] : ekspor);
  return [
    [sebut("portLoading", "Port of Loading"), muat],
    ["Final Destination", tujuan],
    // Udara: No Flight saja; laut: kapal + voyage; Local Sale: No. Kendaraan (carrierCipl, core/carrier-master.js)
    [sebut("carrier", "Vessel / Flight"), carrierCipl(p, shipment)],
    // Elemen ke-3 { iso }: unduhan Excel menulis sel tanggal sungguhan (cetakan hanya membaca [label, nilai])
    // KAPITAL seperti tanggal invoice & PO ("3 OCT 2026"), sama dengan sel tanggal Excel-nya
    [sebut("sailingDate", "Sailing on or About"), ciplTanggal(p.sailingDate || "").toUpperCase(), { iso: p.sailingDate || "" }],
    ["Terms of Delivery", ciplSyaratKirim(p.termsDelivery, tujuan, muat)],
    ["Terms of Payment", p.termPayment || ""],
    ["Country of Origin", CIPL_ASAL_BARANG],
    ["Remarks", p.remarks || ""],
  ];
}

/* Isian yang WAJIB satu baris: nama pelabuhan ("JAKARTA, INDONESIA").
   Hurufnya dikecilkan seperlunya (paling kecil 7 pt) supaya ", INDONESIA"
   tidak turun sendiri; kalau tetap tak muat, dibiarkan turun baris pada
   ukuran semula -- teks yang turun masih terbaca, yang terpotong tidak.
   Isian lain boleh turun baris. */
const CIPL_RINCI_SATU_BARIS = ["Port of Loading", "Place of Loading", "Final Destination"];
const CIPL_UKURAN_MIN_PT = 7;

/* ---------------- POTONGAN MODEL ---------------- */

/* Isi kotak pihak: nama tebal 9 pt (boleh turun baris), lalu alamat 8,5 pt.
   Baris alamat dijaga SATU baris masing-masing, SATU ukuran huruf untuk
   seluruh alamat sekotak (dikecilkan seperlunya, min. 7 pt); kalau tetap
   tak muat, alamat dibungkus pada ukuran semula.
   Baris berlabel ("ATTN :", "TEL :", "TAX ID :") titik duanya sejajar
   dengan titik dua terjauh sekotak (ttBarisLabel, cipl-tata.js). */
function ddIsiPihak(teks, lebar, alamatSatuBaris, R) {
  const pitch = (R || CIPL_RAPAT[0]).pitchPihak;
  const isi = [ttSpasi(ttPx(6))];
  const [nama, ...alamat] = teks;
  const hNama = ddH(9, { b: true });
  ttBungkus(nama || "", hNama, lebar).forEach((tx) => isi.push(ttBaris(tx, hNama, 9 * pitch)));
  if (alamat.length) {
    const s = alamatSatuBaris ? ttUkuranPasLabel(alamat, ddH(8.5), lebar, CIPL_UKURAN_MIN_PT) : null;
    const h = ddH(s || 8.5);
    const lebarLabel = ttLebarLabel(alamat, h);
    if (s) alamat.forEach((tx) => isi.push(ttBarisLabel(tx, h, s * pitch, lebarLabel)));
    else alamat.forEach((tx) => ttTeksLabel(tx, h, lebar, pitch, lebarLabel).forEach((b) => isi.push(b)));
  }
  return isi;
}

/* Isi kotak Document reference: dua sel berdampingan dengan baris yang
   sejajar -- nomor (kiri) & tanggalnya (rata kanan).

   NOMOR DOKUMEN SATU BARIS (x.satuBaris: Invoice, PO): nomor yang
   terbelah dua baris terbaca seperti dua nomor -- nomor Kumho "DDI - CRBM
   - X - 067 - 20261029" dulu turun ke baris kedua. Hurufnya dikecilkan
   seperlunya (paling kecil CIPL_UKURAN_MIN_PT); baru kalau itu pun tidak
   muat, dibungkus. Nama (Notify party) tetap boleh membungkus. */
function ddIsiReferensi(kelompok, lebarNo, lebarLabel, R) {
  const r = R || CIPL_RAPAT[0];
  const no = [ttSpasi(ttPx(6))];
  const tgl = [ttSpasi(ttPx(6))];
  const hK = ddH(6.8, { b: true, c: DD_WARNA.abu });
  const hV = ddH(8.8, { b: true });
  kelompok.forEach(([label, isi], k) => {
    if (k) { no.push(ttSpasi(ttPx(11) * r.celah)); tgl.push(ttSpasi(ttPx(11) * r.celah)); }
    ttBungkus(label.toUpperCase(), hK, lebarLabel).forEach((tx) => {
      no.push(ttBaris(tx, hK, 6.8 * r.pitchPihak));
      tgl.push(ttSpasi(6.8 * r.pitchPihak));
    });
    isi.forEach((x) => {
      const s = x.satuBaris ? ttUkuranPas([x.no], hV, lebarNo, CIPL_UKURAN_MIN_PT) : null;
      const h = s ? ddH(s, { b: true }) : hV;
      const baris = s ? [x.no] : ttBungkus(x.no, hV, lebarNo);
      baris.forEach((tx, i) => {
        const b = ttBaris(tx, h, 8.8 * 1.3);
        // Nomor satu baris yang berupa angka (HS Code) -> angka di Excel
        if (x.nilaiExcel && baris.length === 1) b.angka = x.nilaiExcel;
        no.push(b);
        tgl.push(i === 0 && x.tgl ? ttBaris(x.tgl, hV, 8.8 * 1.3) : ttSpasi(8.8 * 1.3));
      });
    });
  });
  return { no, tgl };
}

/* Isi satu kotak rincian: label abu-abu kecil, nilainya tebal 9 pt. */
function ddIsiRinci(label, nilai, lebar, satuBaris) {
  const hK = ddH(6.8, { b: true, c: DD_WARNA.abu });
  const hV = ddH(9, { b: true });
  const isi = [ttSpasi(ttPx(5))].concat(ttTeks(label.toUpperCase(), hK, lebar, 1.15), [ttSpasi(ttPx(2))]);
  const teks = String(nilai || "").trim() || "—";
  const s = (satuBaris || CIPL_RINCI_SATU_BARIS).includes(label) ? ttUkuranPas([teks], hV, lebar, CIPL_UKURAN_MIN_PT) : null;
  return isi.concat(s ? [ttBaris(teks, ddH(s, { b: true }), s * 1.15)] : ttTeks(teks, hV, lebar, 1.15));
}

/* Sel angka (rata tengah, satu baris): dikecilkan seperlunya kalau tak muat */
/* Sel angka a = { v, fmt, teks, uang?, ukur? }. Huruf dikecilkan bila
   teksnya tidak muat satu baris.
   Uang (a.uang, CI: UNIT PRICE & AMOUNT): blok selebar a.ukur -- teks
   terlebar barang sekolom (ciplRapikanUang) -- di TENGAH sel, satu baris
   `sebar` (cipl-tata.js): "USD" di tepi kiri blok, angka di tepi kanan.
   Blok sekolom sama lebar, jadi "USD" & digitnya sejajar dan bloknya
   segaris dengan kepala kolom. Angka TOTAL (a.uang.kanan) rata kanan pada
   tepi kanan blok itu: digitnya segaris dengan angka di atasnya. */
function ddSelAngka(T, r, c1, c2, a, h, gaya) {
  if (a.uang) {
    const lebarSel = ttLebarSel(T, c1, c2);
    const patokan = a.ukur || a.teks;
    const s = ttUkuranPas([patokan], h, ttLebarIsi(T, c1, c2, ttPx(5), ttPx(5)), 5) || h.s;
    const blok = Math.min(lebarSel - 2 * ttPx(5), ttLebar(patokan, Object.assign({}, h, { s })) / TT_LONGGAR);
    const pad = (lebarSel - blok) / 2;
    const samar = a.uang.samar ? [{ t: a.uang.samar, samar: true }] : [];
    const dasar = Object.assign({ va: "middle" }, gaya || {}, { angka: { v: a.v, fmt: a.fmt } });
    if (a.uang.kanan) {
      // TOTAL: muat di sebelah kiri tepi kanan blok (huruf dikecilkan bila perlu)
      const sT = Math.min(s, ttUkuranPas([a.teks + (a.uang.samar || "")], h, ttLebarIsi(T, c1, c2, ttPx(5), pad), 5) || s);
      const hT = Object.assign({}, h, { s: sT });
      return ttSel(T, r, c1, r, c2, [{ runs: [{ t: a.teks }].concat(samar).map((x) => Object.assign(x, { h: hT })), pitch: h.s * 1.3 }],
        Object.assign(dasar, { ha: "right", padL: 0, padR: pad }));
    }
    const hs = Object.assign({}, h, { s });
    const runs = [{ t: a.uang.kode + " " }, { t: a.uang.angka }].concat(samar).map((x) => Object.assign(x, { h: hs }));
    return ttSel(T, r, c1, r, c2, [{ runs, pitch: h.s * 1.3, sebar: true }], Object.assign(dasar, { ha: "left", padL: pad, padR: pad }));
  }
  const g = Object.assign({ ha: "center", va: "middle" }, gaya || {});
  // Ruang angka = lebar sel dikurangi padding-nya, minimal 5 px tiap sisi
  const pad = (k) => (g[k] > ttPx(5) ? g[k] : ttPx(5));
  const lebar = ttLebarIsi(T, c1, c2, pad("padL"), pad("padR"));
  const hs = Object.assign({}, h, { s: ttUkuranPas([a.teks], h, lebar, 5) || h.s });
  return ttSel(T, r, c1, r, c2, [ttBaris(a.teks, hs, h.s * 1.3)], Object.assign(g, { angka: { v: a.v, fmt: a.fmt } }));
}

/* ---------------- LEMBAR BERGAYA FORMAL (CI / PL) ----------------

   Satu penyusun untuk SEMUA CI & PL bergaya Dynamic Design: lembar
   Dynamic Design sendiri (ciplDdTata) dan lembar Kumho (ciplVnTata,
   cipl-vn-print.js) hanya berbeda ISI -- pita kartu, rincian, kolom
   tabel, kotak kiri bawah -- yang diserahkan lewat `spek`:

     nama, judul
     persen       8 kolom kisi tabel (%, jumlah 100); celah kartu dipotong
                  dari ujung kolom ke-4 (kartu kiri 58% - celah, kanan 42%)
     kartu        [{ kiri: { judul, isi(lebar) }, kanan: { judul, isi(lebar) }
                    | { judul, referensi(lebarNo, lebarLabel) -> { no, tgl } } }]
     rinci        8 x [label, nilai] dalam 2 pita x 4 kotak
     rinciPersen  (opsional) lebar 4 kotak rincian (%, jumlah 100) -- batasnya
                  membelah kolom kisi sendiri; tanpanya kotak mengikuti kisi
                  tabel (rinciKelompok, bawaan 22 | 24 | 26 | 28%)
     tabel        { kolom: [[k1, k2] ...] (indeks kisi 0..7), kepala: [[judul, sub?]],
                    baris: [[sel ...]], total: [sel ...], rataKiri: [k ...] }
                  sel = { teks: [baris...] } | { angka: { v, fmt, teks, uang? } } | null,
                  sel total boleh { rentang: [k1, k2], teks, kiri }; rataKiri =
                  kolom yang rata kiri di baris barang, kiri = sel total rata
                  kiri -- keduanya berlaku untuk teks maupun angka; angka
                  ber-uang ({ kode, angka }) dirapikan sekolom (ciplRapikanUang,
                  ddSelAngka)
     kiriBawah    [{ judul, baris: [[teks, tebal]], sejajar?, lanjutan? }] kotak
                  bertumpuk, SAMA LEBAR (selebar isi yang terlebar).
                  sejajar: label bertitik dua sekotak sejajar ("*BANKER",
                  "*ACCOUNT NO."); lanjutan: baris tanpa label sesudah baris
                  berlabel = lanjutan isinya, menjorok sejajar awal isi --
                  keduanya untuk Other references Kumho
     ttd          { atas: [teks...] } -- kotak tanda tangan 50 mm di kanan bawah
*/
/* KERAPATAN LEMBAR CI / PL. Isi yang lebih tinggi dari satu halaman dulu
   langsung DIPERKECIL (zoom, ttHtml): lebar lembar ikut menyusut dan sisi
   kertas kiri & kanan melebar (CI Kumho 18 barang: 88%, ±21 mm tiap
   sisi). Sekarang dirapatkan BERTAHAP dulu -- lebarnya tetap penuh -- dan
   baru diperkecil kalau tahap terakhir pun tidak muat:
     0  biasa
     1  jarak dalam baris barang separuhnya
     2  + baris barang seperempat, jarak antarbagian 60%, baris alamat &
          kotak kiri bawah lebih rapat, jarak dalam atas 4 mm, ruang
          pengisi paling sedikit 3 mm
     3  + huruf baris barang 8 pt
   Sisa ruang tahap yang muat (ruang pengisi di atas minimumnya)
   DIKEMBALIKAN ke jarak dalam baris barang, paling banyak sampai jarak
   biasanya: tabel tidak lebih sesak daripada perlu. Kotak tanda tangan
   tetap 50 mm (stempel). Unduhan Excel menyusun tingginya sendiri
   (cipl-excel.js). */
const CIPL_RAPAT = [
  { padBaris: 1, celah: 1, atas: 6, pengisi: 6, pitchPihak: 1.42, pitchKiri: 1.55, hurufBarang: 8.5 },
  { padBaris: 0.5, celah: 1, atas: 6, pengisi: 6, pitchPihak: 1.42, pitchKiri: 1.55, hurufBarang: 8.5 },
  { padBaris: 0.25, celah: 0.6, atas: 4, pengisi: 3, pitchPihak: 1.3, pitchKiri: 1.35, hurufBarang: 8.5 },
  { padBaris: 0.25, celah: 0.6, atas: 4, pengisi: 3, pitchPihak: 1.3, pitchKiri: 1.35, hurufBarang: 8 },
];
function ciplTataFormal(spek) {
  const muat = (T) => T.baris.reduce((a, b) => a + b, 0) <= ttBidang(T).h + 0.01;
  let T = null;
  for (let i = 0; i < CIPL_RAPAT.length; i++) {
    T = ciplTataFormalRapat(spek, CIPL_RAPAT[i]);
    T.rapat = i;
    if (muat(T)) break;
  }
  const R = CIPL_RAPAT[T.rapat];
  if (T.rapat > 0 && muat(T) && T.nBarang) {
    /* Cadangan 0,375 pt per baris: tinggi baris dibulatkan ke kelipatan
       0,75 pt (ttBulatkan) -- naik paling banyak setengahnya. Kalau tetap
       lewat, jarak tambahannya dikurangi sekali lagi sebesar kelebihannya. */
    const sisa = T.baris[T.pengisi] - ttPt(R.pengisi) - 0.375 * T.nBarang;
    let pad = Math.min(T.padIsiBiasa, T.padIsi + Math.max(0, sisa) / T.nBarang);
    for (let coba = 0; coba < 2 && pad > T.padIsi + 0.1; coba++) {
      const lapang = ciplTataFormalRapat(spek, Object.assign({}, R, { padBarisPt: pad }));
      lapang.rapat = T.rapat;
      if (muat(lapang)) return lapang;
      pad -= (lapang.baris.reduce((a, b) => a + b, 0) - ttBidang(lapang).h) / T.nBarang + 0.375;
    }
  }
  return T;
}
function ciplTataFormalRapat(spek, R) {
  const W = DD_WARNA;
  const isiMm = spek.persen.map((x) => (DD_ISI_MM * x) / 100);
  const celah = ttMm(ttPx(8));
  const tepi = DD_JARAK_SISI + ttMm(ttPx(2));
  const kolom = [tepi, isiMm[0], isiMm[1], isiMm[2], isiMm[3] - celah, celah, isiMm[4], isiMm[5], isiMm[6], isiMm[7], tepi];

  /* KISI MENURUT LETAK (mm dari tepi kiri bingkai): kolom kisi tabel k
     (0..7) & celah dicatat letaknya SEBELUM dibelah; batas lain (kotak
     rincian, kotak kiri bawah) membelah kolom di letaknya sendiri
     (ttBelahKolom). Indeks kolom sesungguhnya dicari dari letak (kolDi),
     jadi berapa pun belahannya rentang k1..k2 tetap utuh. */
  const xKol = [0];
  kolom.forEach((w, i) => xKol.push(xKol[i] + w));
  const kisi = [1, 2, 3, 4, 6, 7, 8, 9].map((i) => [xKol[i], xKol[i + 1]]);
  const xCelah = [xKol[5], xKol[6]];
  const belahDi = (x, toleransi) => ttBelahKolom(kolom, x, toleransi);
  const kolDi = (x) => ttKolomDi(kolom, x);

  // Kotak rincian pengiriman selebar rinciPersen: tiga batas di dalamnya membelah kolom sendiri
  let xRinci = null;
  if (spek.rinciPersen) {
    let x = kisi[0][0];
    xRinci = [x].concat(spek.rinciPersen.slice(0, 3).map((pr) => belahDi((x += (DD_ISI_MM * pr) / 100), 0.5)), [kisi[7][1]]);
  }

  /* Kotak kiri bawah: SEMUA kotak selebar isi yang terlebar (satu batas kolom
     sendiri, dibelah). Kotak `sejajar`: label bertitik dua sekotak sejajar --
     label selebar label terlebarnya; kotak `lanjutan`: baris tanpa label
     sesudah baris berlabel menjorok sejajar awal isinya:
         *BANKER      : Citibank Korea Inc
                        Jungang Citi Service Center (27)
         *ACCOUNT NO. : 1-089331-143-01 */
  const kotakKiri = spek.kiriBawah || [];
  const barisKiri = (k) => {
    const daftar = (k.baris.length ? k.baris : [["—", false]]).map(([tx, tebal]) => ({ tx, h: ddH(8.5, { b: tebal }), p: ttPecahLabel(tx) }));
    const lb = k.sejajar ? Math.max(0, ...daftar.filter((x) => x.p).map((x) => ttLebar(x.p.label, x.h))) : 0;
    let berlabel = false;
    return daftar.map((x) => {
      if (x.p) berlabel = true;
      const jorok = k.lanjutan && !x.p && berlabel && lb ? lb + ttLebar(TT_SAMBUNG_LABEL, x.h) : 0;
      return Object.assign(x, { lb, jorok });
    });
  };
  const lebarBarisKiri = (x) => (x.jorok ? x.jorok + ttLebar(x.tx, x.h) : ttLebarBarisLabel(x.tx, x.h, x.lb));
  const barisKiriTt = (x, pitch) => (x.jorok
    ? { runs: [{ t: "", h: x.h, lebar: x.jorok }, { t: x.tx, h: x.h }], pitch }
    : ttBarisLabel(x.tx, x.h, pitch, x.lb));
  let ujungKiri = null;
  if (kotakKiri.length) {
    const lebarPt = Math.max(...kotakKiri.map((k) => Math.max(
      ttLebar(String(k.judul).toUpperCase(), ddH(7, { b: true })) + ttPx(20),
      Math.max(...barisKiri(k).map(lebarBarisKiri)) / TT_LONGGAR + ttPx(10) + ttPx(15),
    )));
    ujungKiri = kolDi(belahDi(kisi[0][0] + Math.min(ttMm(lebarPt), isiMm[0] + isiMm[1] + isiMm[2]), 1.5));
  }
  // indeks kisi tabel (0..7, plus celah) -> kolom sesungguhnya sesudah dibelah
  const awal = (k) => kolDi(kisi[k][0]);
  const akhir = (k) => kolDi(kisi[k][1]) - 1;
  const cA = 0, cK = kolom.length - 1;
  const cKiri1 = awal(0), cKiri2 = akhir(3), cKanan1 = awal(4), cKanan2 = akhir(7);
  // Kotak Document reference: nomor sampai sebelum kisi 7, tanggalnya di kisi 7
  const cTgl = awal(7);
  const rentang = ([k1, k2]) => [awal(k1), k2 === 3.5 ? kolDi(xCelah[1]) - 1 : akhir(k2)];

  const T = ttTataBaru(spek.nama, kolom);
  /* Spek ikut disimpan di model: unduhan Excel (cipl-excel.js) menyusun
     lembarnya dari spek yang SAMA dengan cetakan ini -- satu sumber data,
     bentuk lembar kerjanya sendiri. Cetakan (ttHtml) tidak membacanya. */
  T.spek = spek;
  const tambah = (pt) => ttTambahBaris(T, pt);

  // JARAK DALAM ATAS + JUDUL (garis hitam 2 px di bawahnya)
  tambah(ttPt(R.atas) + ttPx(2));
  const rJudul = tambah(22 + ttPx(6));
  ttSel(T, rJudul, cKiri1, rJudul, cKanan2, [ttBaris(spek.judul, ddH(20, { b: true }), 22)], { ha: "center" });
  ttGaris(T, rJudul, cKiri1, rJudul, cKanan2, "bawah", { w: 2, warna: W.bingkai });
  tambah(ttPx(10) * R.celah + ttPx(2));

  // PITA KARTU: kepala navy + badan; dua kartu berdampingan berbagi baris
  const lebarKiri = ttLebarIsi(T, cKiri1, cKiri2, DD_PAD, DD_PAD);
  const lebarKanan = ttLebarIsi(T, cKanan1, cKanan2, DD_PAD, DD_PAD);
  const lebarNo = ttLebarIsi(T, cKanan1, cTgl - 1, DD_PAD, ttPx(8));
  const kepalaKartu = (r, c1, c2, teks) => ttSel(T, r, c1, r, c2, [ttBaris(String(teks).toUpperCase(), ddH(7, { b: true, c: W.putih }), 7 * 1.15)],
    { fill: W.navy, va: "middle", padL: DD_PAD });
  spek.kartu.forEach((pita, i) => {
    if (i) tambah(ttPx(8) * R.celah);
    const isiKiri = pita.kiri.isi(lebarKiri, R);
    let tinggiKanan;
    let pasangKanan;
    if (pita.kanan.referensi) {
      const ref = pita.kanan.referensi(lebarNo, lebarKanan, R);
      tinggiKanan = ttTinggiIsi(ref.no);
      pasangKanan = (r) => {
        ttSel(T, r, cKanan1, r, cTgl - 1, ref.no, { padL: DD_PAD });
        ttSel(T, r, cTgl, r, cKanan2, ref.tgl, { ha: "right", padR: DD_PAD });
      };
    } else {
      const isi = pita.kanan.isi(lebarKanan, R);
      tinggiKanan = ttTinggiIsi(isi);
      pasangKanan = (r) => ttSel(T, r, cKanan1, r, cKanan2, isi, { padL: DD_PAD, padR: DD_PAD });
    }
    const rK = tambah(ttPx(8) + 7 * 1.15 + ttPx(1));
    kepalaKartu(rK, cKiri1, cKiri2, pita.kiri.judul);
    kepalaKartu(rK, cKanan1, cKanan2, pita.kanan.judul);
    const rB = tambah(Math.max(ttTinggiIsi(isiKiri), tinggiKanan) + ttPx(7) + ttPx(1));
    ttSel(T, rB, cKiri1, rB, cKiri2, isiKiri, { padL: DD_PAD, padR: DD_PAD });
    pasangKanan(rB);
    ttKotak(T, rK, cKiri1, rB, cKiri2, { warna: W.navy });
    ttKotak(T, rK, cKanan1, rB, cKanan2, { warna: W.navy });
  });
  tambah(ttPx(8) * R.celah);

  // RINCIAN PENGIRIMAN: 2 pita x 4 kotak -- selebar rinciPersen (kolom dibelah), atau mengikuti kisi (22% | 24% | 26% | 28% kisi DD)
  const kelompok = xRinci
    ? xRinci.slice(0, 4).map((x, k) => [kolDi(x), kolDi(xRinci[k + 1]) - 1])
    : (spek.rinciKelompok || [[0, 1], [2, 2], [3, 5], [6, 7]]).map(([k1, k2]) => [awal(k1), akhir(k2)]);
  const rRinci = [];
  [0, 1].forEach((pitaKe) => {
    const isi = kelompok.map(([c1, c2], k) => {
      const [label, nilai] = spek.rinci[pitaKe * 4 + k];
      return ddIsiRinci(label, nilai, ttLebarIsi(T, c1, c2, DD_PAD, DD_PAD), spek.rinciSatuBaris || CIPL_RINCI_SATU_BARIS);
    });
    const r = tambah(Math.max(...isi.map(ttTinggiIsi)) + ttPx(5) + ttPx(1));
    kelompok.forEach(([c1, c2], k) => {
      ttSel(T, r, c1, r, c2, isi[k], { padL: DD_PAD, padR: DD_PAD });
      if (k < 3) ttGaris(T, r, c1, r, c2, "kanan", { warna: W.garisRinciDalam });
    });
    rRinci.push(r);
  });
  ttGaris(T, rRinci[0], cKiri1, rRinci[0], cKanan2, "bawah", { warna: W.garisRinciDalam });
  ttKotak(T, rRinci[0], cKiri1, rRinci[1], cKanan2, { warna: W.garisRinci });
  tambah(ttPx(10) * R.celah);

  // TABEL BARANG (uang sekolom dirapikan dulu: dipakai cetakan & Excel lewat T.spek)
  const tb = ciplRapikanUang(spek.tabel);
  const kol = tb.kolom.map(rentang);
  const lebarKol = (i) => ttLebarIsi(T, kol[i][0], kol[i][1], ttPx(5), ttPx(5));
  const hKepala = ddH(7, { b: true, c: W.putih });
  const hSub = ddH(6, { c: "#c9d0e0" });
  const isiKepala = tb.kepala.map(([judul, sub], i) => ttTeks(String(judul).toUpperCase(), hKepala, lebarKol(i), 1.15)
    .concat(sub ? ttTeks(sub, hSub, lebarKol(i), 1.15) : []));
  const rKepala = tambah(Math.max(...isiKepala.map(ttTinggiIsi)) + ttPx(12));
  kol.forEach(([c1, c2], i) => ttSel(T, rKepala, c1, rKepala, c2, isiKepala[i], { ha: "center", va: "middle", fill: W.navy }));

  const hIsi = ddH(R.hurufBarang);
  const pitchIsi = R.hurufBarang * 1.3;
  const padIsiBiasa = tb.padBaris == null ? ttPx(8) : tb.padBaris;
  const padIsi = R.padBarisPt != null ? R.padBarisPt : padIsiBiasa * R.padBaris;
  // Untuk ciplTataFormal: sisa ruang tahap rapat dikembalikan ke jarak dalam baris barang
  Object.assign(T, { padIsi, padIsiBiasa, nBarang: tb.baris.length });
  /* SEMUA BARIS BARANG SAMA TINGGI -- setinggi barang yang teksnya paling
     banyak baris. Satu nama barang yang turun baris tidak lagi membuat
     barisnya sendiri lebih tinggi daripada yang lain (tabel tampak tidak
     rata); teks yang lebih pendek berada di tengah barisnya (va: middle).
     Kolom di tb.rataKiri (GOODS DESCRIPTION) RATA KIRI, berjarak 9 px
     seperti TOTAL: nama barang yang panjang-pendek / turun baris berbaris
     lurus di tepi kiri. Uang CI: blok rapi di tengah kolom
     (ciplRapikanUang, ddSelAngka). Kepala tabel & kolom lain tetap rata
     tengah.
     Sel nama barang juga `pilih` (ttHtml): di PDF hasil cetak, KLIK TIGA
     KALI pada nama barang memilih nama itu saja, dari TYRE sampai ujungnya
     -- siap disalin untuk dicari (Ctrl+F); dulu ikut No, Qty & harga
     sebarisnya. */
  const rataKiri = new Set(tb.rataKiri || []);
  const padKiri = ttPx(9);
  /* tb.lega { k: pt }: kolom RATA TENGAH berjarak lega di kiri & kanan
     (GOODS DESCRIPTION, Des 2026) -- nama yang hampir menyentuh kolom di
     kanannya turun baris lebih dulu, bukan menempel garisnya. */
  const lega = tb.lega || {};
  const padLega = (k) => (lega[k] != null ? lega[k] : null);
  const lebarBarang = (k) =>
    rataKiri.has(k)
      ? ttLebarIsi(T, kol[k][0], kol[k][1], padKiri, ttPx(5))
      : padLega(k) != null
        ? ttLebarIsi(T, kol[k][0], kol[k][1], padLega(k), padLega(k))
        : lebarKol(k);
  const teksBarang = tb.baris.map((sel) => sel.map((x, k) => (x && x.teks ? x.teks.flatMap((tx) => ttBungkus(tx, hIsi, lebarBarang(k))) : null)));
  const nBarisBarang = Math.max(1, ...teksBarang.map((teks) => Math.max(1, ...teks.map((x) => (x ? x.length : 1)))));
  tb.baris.forEach((sel, i) => {
    const teks = teksBarang[i];
    const r = tambah(nBarisBarang * pitchIsi + padIsi + ttPx(1));
    const g = { ha: "center", va: "middle", fill: i % 2 === 1 ? W.zebra : null };
    sel.forEach((x, k) => {
      const [c1, c2] = kol[k];
      const gaya = rataKiri.has(k)
        ? Object.assign({}, g, { ha: "left", padL: padKiri, padR: ttPx(5), pilih: true })
        : padLega(k) != null
          ? Object.assign({}, g, { padL: padLega(k), padR: padLega(k), pilih: true })
          : g;
      if (x && x.angka) ddSelAngka(T, r, c1, c2, x.angka, hIsi, gaya);
      else {
        const s = ttSel(T, r, c1, r, c2, (teks[k] || [""]).map((tx) => ttBaris(tx, hIsi, pitchIsi)), gaya);
        if (x && x.nilaiExcel) s.angka = x.nilaiExcel;
      }
    });
    ttGaris(T, r, cKiri1, r, cKanan2, "bawah", { warna: W.garisBarang });
  });

  // TOTAL: satu baris memanjang tepat di bawah barang
  const rTotal = tambah(9 * 1.15 + ttPx(12) + ttPx(2));
  const hT = ddH(9, { b: true });
  const gT = { ha: "center", va: "middle", fill: W.total };
  tb.total.forEach((x) => {
    const [c1, c2] = x.rentang ? rentang(x.rentang) : kol[x.kolom];
    const gaya = Object.assign({}, gT, x.kiri ? { ha: "left", padL: ttPx(9) } : {});
    // Uang TOTAL seukuran uang barang (8,5 pt -- 8 pt saat paling rapat --, tebal): digitnya segaris dengan angka di atasnya
    if (x.angka) ddSelAngka(T, rTotal, c1, c2, x.angka, x.angka.uang ? ddH(R.hurufBarang, { b: true }) : hT, gaya);
    else ttSel(T, rTotal, c1, rTotal, c2, x.teks ? [ttBaris(x.teks, hT, 9 * 1.15)] : [], gaya);
  });
  ttGaris(T, rTotal, cKiri1, rTotal, cKanan2, "atas bawah", { w: 2, warna: W.navy });

  // RUANG PENGISI (mendorong bagian akhir ke dasar halaman, min. 6 mm -- 3 mm saat rapat)
  const rPengisi = tambah(ttPt(R.pengisi));

  // BAGIAN AKHIR: kotak kiri bertumpuk & tanda tangan 50 mm di kanan
  const ttdAtas = [];
  ((spek.ttd || CIPL_TTD).atas || []).forEach((tx, i) => {
    if (i) ttdAtas.push(ttSpasi(ttPx(1)));
    ttdAtas.push(ttBaris(tx, i ? ddH(8.5, { b: true }) : ddH(8), (i ? 8.5 : 8) * 1.15));
  });
  const ttdBawah = [ttSpasi(ttPx(3)), ttBaris("Authorized Signature", ddH(8), 8 * 1.15)];
  const rAkhirAtas = T.baris.length;
  kotakKiri.forEach((k, i) => {
    if (i) tambah(ttPx(8) * R.celah);
    const isi = [ttSpasi(ttPx(6))].concat(barisKiri(k).map((x) => barisKiriTt(x, 8.5 * R.pitchKiri)));
    const rKK = tambah(ttPx(8) + 7 * 1.15 + ttPx(1));
    const rKB = tambah(ttTinggiIsi(isi) + ttPx(7) + ttPx(1));
    const cUjung = ujungKiri - 1;
    ttSel(T, rKK, cKiri1, rKK, cUjung, [ttBaris(String(k.judul).toUpperCase(), ddH(7, { b: true, c: W.putih }), 7 * 1.15)], { ha: "center", va: "middle", fill: W.navy });
    ttSel(T, rKB, cKiri1, rKB, cUjung, isi, { padL: DD_PAD, padR: ttPx(15) });
    ttKotak(T, rKK, cKiri1, rKB, cUjung, { warna: W.navy });
  });
  const sudah = T.baris.slice(rAkhirAtas).reduce((a, b) => a + b, 0);
  const rRuang = tambah(Math.max(ttPx(10), ttPt(CIPL_TTD_MM) - sudah - ttTinggiIsi(ttdBawah), kotakKiri.length ? 0 : ttTinggiIsi(ttdAtas)));
  const rTtd = tambah(ttTinggiIsi(ttdBawah));
  const sTtd = ttSel(T, rAkhirAtas, cKanan1, rRuang, cKanan2, ttdAtas, { ha: "center" });
  // Stempel perusahaan (sakelar Pengaturan Cetak CIPL): di ruang kosong di bawah nama PT, di atas garis tanda tangan
  if ((spek.ttd || CIPL_TTD).stempel) sTtd.stempel = (spek.ttd || CIPL_TTD).stempel;
  ttSel(T, rTtd, cKanan1, rTtd, cKanan2, ttdBawah, { ha: "center" });
  ttGaris(T, rTtd, cKanan1, rTtd, cKanan2, "atas", { warna: W.teks });

  // JARAK DALAM BAWAH, BINGKAI, SETINGGI HALAMAN
  const rAkhir = tambah(ttPt(5) + ttPx(2));
  ttKotak(T, 0, cA, rAkhir, cK, { w: 2, warna: W.bingkai });
  ttPenuhiHalaman(T, rPengisi);
  return T;
}

/* KARTU PIHAK lembar Dynamic Design.
     Biasa         [Shipper / Exporter | Document reference]
                   [Consignee / Buyer  | Notify Party]
     Pihak ketiga  [Shipper / Exporter | Document reference + Notify]
                   [Consignee          | Buyer]
   (pembeli lain dari penerima -- notify pindah ke referensi, seperti
   lembar Kumho). */
/* Selain fungsi penggambar cetaknya (isi / referensi), tiap kotak membawa
   DATANYA: `teks` (baris kotak pihak) atau `ref` (butir referensi) --
   unduhan Excel menulis data yang sama ke sel lembar kerjanya. */
function ciplKotakPihak(judul, teks, alamatSatuBaris) {
  return { judul, teks, alamatSatuBaris, isi: (l, R) => ddIsiPihak(teks, l, alamatSatuBaris, R) };
}
function ciplKotakReferensi(judul, ref) {
  return { judul, ref, referensi: (lNo, lLabel, R) => ddIsiReferensi(ref, lNo, lLabel, R) };
}
function ciplDdKartu(row, shipment, baris) {
  const p = row.payload || {};
  const shipper = ciplKotakPihak(invoiceLokal(p) ? "Seller / Shipper" : "Shipper / Exporter", ciplShipperBaris(), true);
  const notify = ciplKapital(p.notifyParty || "SAME AS CONSIGNEE");
  const pembeli = ciplPembeliBaris(row, shipment);
  const hs = ciplRefHsCode(baris);
  if (!pembeli.length) {
    return [
      { kiri: shipper, kanan: ciplKotakReferensi("Document reference", ciplRefBaris(row).concat(hs)) },
      { kiri: ciplKotakPihak("Consignee / Buyer", ciplKonsigneeBaris(row, shipment), true),
        kanan: ciplKotakPihak("Notify Party", [notify], false) },
    ];
  }
  const referensi = ciplRefBaris(row).concat(hs, [["Notify (if other than consignee)", [{ no: notify, tgl: "" }]]]);
  return [
    { kiri: shipper, kanan: ciplKotakReferensi("Document reference", referensi) },
    { kiri: ciplKotakPihak("Consignee", ciplKonsigneeBaris(row, shipment), true),
      kanan: ciplKotakPihak("Buyer", pembeli, true) },
  ];
}

/* HS CODE SEKALI, sebagai butir kartu DOCUMENT REFERENCE CI & PL Dynamic
   Design -- label abu-abu & nomor tebal, sama seperti No. Invoice & PO di
   atasnya. Barangnya memakai HS Code yang sama, jadi menulisnya di tiap
   baris tabel hanya mengulang angka yang sama. HS berbeda (jarang)
   dipisah koma; tanpa HS Code sama sekali butirnya tidak ada. Satu HS
   berupa angka murni -> angka di Excel (tanpa segitiga hijau "angka
   sebagai teks"). */
function ciplRefHsCode(baris) {
  const hs = [...new Set((baris || []).map((b) => String((b && b.hs) || "").trim()).filter(Boolean))];
  if (!hs.length) return [];
  const teks = hs.join(", ");
  const angka = /^[1-9]\d{3,11}$/.test(teks) ? { nilaiExcel: { v: Number(teks), fmt: "0" } } : {};
  return [["HS Code", [Object.assign({ no: teks, tgl: "" }, angka)]]];
}

/* ---------------- LEMBAR CI / PL DYNAMIC DESIGN ---------------- */
/* TABEL BARANG gaya lembar Kumho (cipl-vn-print.js): NO | GOODS
   DESCRIPTION (nama barang utuh -- kolom barang CEISA kiri ke kanan,
   itemDisplayName; sub-judul "Description info : PTN, SIZE, MOLD NO"
   seperti lembar Kumho) | QTY | UNIT | UNIT PRICE & AMOUNT (CI) atau NET
   WT. & GROSS WT. (PL). Kolom Marks & No. PKGS lembar Kumho di sini
   cukup nomor urut barang; HS Code ditulis sekali di kartu Document
   reference (ciplRefHsCode). */
function ciplDdTata(jenis, row, shipment, baris) {
  const ci = jenis === "CI";
  const p = row.payload || {};
  const uang = ciplFormatUang(p.currency || "USD");
  const angka = (n, satuan) => {
    const f = ciplFormatAngka(n, satuan);
    return { angka: { v: f.v, fmt: f.f, teks: f.teks } };
  };
  // Uang bergaya akuntansi (ddSelAngka): "USD" di kiri, angka di kanan
  const duit = (n) => ({ angka: { v: Number(n) || 0, fmt: uang.f(n), teks: uang.teks(n), uang: uang.bagian(n) } });
  const satuan = [...new Set(baris.map((b) => b.satuan).filter(Boolean))];
  const kemasan = ci ? [] : ciplRincianKemasan(p, shipment, baris);
  return ciplTataFormal({
    nama: jenis,
    judul: ci ? ciplJudulInvoice(row) : "PACKING LIST",
    persen: ci && p.currency === "IDR" ? DD_TABEL_PERSEN_IDR : DD_TABEL_PERSEN,
    kartu: ciplDdKartu(row, shipment, baris),
    rinci: ciplDdRincianData(row, shipment),
    // Sailing on or About / Remarks lebih sempit, sisanya dibagi rata ke kiri (DD_RINCI_PERSEN)
    rinciPersen: DD_RINCI_PERSEN,
    tabel: {
      kolom: [[0, 0], [1, 3.5], [4, 4], [5, 5], [6, 6], [7, 7]],
      // Sub-judul info mold hanya untuk barang Mold (Pengaturan Cetak CIPL, cipl-atur.js)
      kepala: [["No"], ciplKepalaBarangCetak(row), ["Qty"], ["Unit"], [ci ? "Unit Price" : "Net Wt."], [ci ? "Amount" : "Gross Wt."]],
      baris: baris.map((b, i) => [
        { teks: [String(i + 1)], nilaiExcel: { v: i + 1, fmt: "0" } },
        { teks: [b.uraian || [b.item, b.type].filter(Boolean).join(" ")] },
        angka(b.qty, ""),
        { teks: [b.satuan || ""] },
        ci ? duit(b.harga) : angka(b.netto, "KG"),
        ci ? duit(b.amount) : angka(b.bruto, "KG"),
      ]),
      total: [
        { rentang: [0, 3.5], teks: "TOTAL", kiri: true },
        Object.assign({ kolom: 2 }, angka(baris.reduce((x, b) => x + (Number(b.qty) || 0), 0), "")),
        { kolom: 3, teks: satuan.length === 1 ? satuan[0] : "" },
        ci ? { kolom: 4 } : Object.assign({ kolom: 4 }, angka(baris.reduce((x, b) => x + b.netto, 0), "KG")),
        ci ? Object.assign({ kolom: 5 }, duit(baris.reduce((x, b) => x + b.amount, 0)))
          : Object.assign({ kolom: 5 }, angka(baris.reduce((x, b) => x + b.bruto, 0), "KG")),
      ],
      // Kolom 5 = kolom 2 x kolom 4 (Amount = Qty x Unit Price): rumus di Excel, cetakan tidak membacanya
      kali: ci ? { 5: [2, 4] } : null,
      // GOODS DESCRIPTION RATA TENGAH, berjarak lega -- nama panjang turun baris sebelum menyentuh kolom Qty
      lega: CIPL_LEGA_BARANG,
    },
    // CI: Other references (Banker & Account No.) bila diisi; PL: Packing details
    kiriBawah: ci ? ciplKotakRefLain(row) : [{ judul: "Packing details", baris: kemasan }],
    ttd: ciplTtdCetak(row),
  });
}

/* ------------------------------------------------------------------
   HALAMAN 3 — SHIPPING INSTRUCTION

   Berbeda bentuk dari dua halaman di atas: bukan tabel barang,
   melainkan surat berisi daftar instruksi ke forwarder, berkop
   perusahaan (Times New Roman). Disusun dengan model kisi yang sama
   (ciplSiTata); unduhan Excel memakai data yang sama (T.si = ciplSiData).

   Beberapa baris SENGAJA dibiarkan kosong (PEB Number, Booking
   Number, Vessel, ETD/ETA, Stuffing Date). Itu yang diisi forwarder
   setelah menerima instruksinya — mengisinya dari tebakan kita
   justru menghilangkan gunanya.
------------------------------------------------------------------ */

/* SUSUNAN SHIPPING INSTRUCTION — dipetakan dari berkas aslinya.

   Penanda di depan tiap label adalah huruf "T" berfont Wingdings pada
   berkas asli; di sini dipakai lambang setara (❋).

   `kosong: true` menandai baris yang SENGAJA dibiarkan kosong — diisi
   forwarder setelah menerima instruksinya. */
const CIPL_SI_BARIS = [
  { k: "Bill of Lading", f: "blType", bawaan: "Original/Telex" },
  { k: "Shipper", alamat: "shipper" },
  { k: "Consignee", alamat: "consignee" },
  { k: "Notify Party", f: "notifyParty", bawaan: "SAME AS CONSIGNEE", kapital: true },
  { k: "Place of Receipt", f: "portLoading", dari: "origin" },
  { k: "Port of Discharge", f: "finalDestination", dari: "destination" },
  { k: "Description of Goods", hitung: "barang", tebal: true },
  { k: "Volume", hitung: "muatan" },
  { k: "Gross Weight", hitung: "gw", satuan: "KG" },
  { k: "Net Weight", hitung: "nw", satuan: "KG" },
  { k: "QTY", hitung: "koli", tebal: true },
  { k: "PEB Number", kosong: true },
  { k: "PEB Date", kosong: true },
  { k: "Cont + Seal", kosong: true },
  { k: "HS Code", hitung: "hs", tebal: true },
  { k: "Ocean Freight", f: "oceanFreight" },
  { k: "Booking Number", kosong: true },
  { k: "Vessel", kosong: true },
  { k: "ETD", kosong: true },
  { k: "ETA", kosong: true },
  { k: "Stuffing Date", kosong: true },
  { k: "L/C Number", kosong: true },
  { k: "Special Instruction", kosong: true },
];

/* NOMOR SI = NOMOR URUT CIPL-nya sendiri.

   Yang dipakai kolom `seq` pada baris nomor dokumen — urutan yang
   diterbitkan database saat nomor invoice dibuat. Itulah "nomor urut
   CIPL" yang dimaksud, dan ia benar untuk SEMUA bentuk nomor.

   Ekor nomor invoice dipakai HANYA kalau seq tidak terbawa (baris
   lama yang dimuat sebelum kolomnya ikut diambil). Ekor itu tidak
   bisa jadi sumber utama: pola Kumho berakhir dengan TANGGAL —
   "DDI - CRBM - IX - 051 - 20260924" — sehingga yang terbaca
   20260924, bukan 51.

   Kalau kolom No. SI diisi manual, isian itu yang menang; nomor
   turunan ini hanya bawaan. */
function ciplNoSiDariInvoice(nomor) {
  const m = /(\d+)\s*$/.exec(String(nomor || ""));
  if (!m) return "";
  return String(Number(m[1]));
}

function ciplNoSiBawaan(row) {
  const seq = Number(row && row.seq);
  if (isFinite(seq) && seq > 0) return String(seq);
  return ciplNoSiDariInvoice(row && row.doc_number);
}

/* Nilai tiap baris dikumpulkan SEKALI di muka, lalu dipakai bersama
   oleh versi cetak dan versi Excel. Menghitungnya dua kali berarti dua
   sumber angka yang akan berbeda pelan-pelan — dan yang satu tercetak,
   yang satu terkirim ke forwarder. */
function ciplSiData(row, shipment, baris) {
  const p = row.payload || {};
  /* Kotak Consignee SI = kotak Consignee CI (satu pembangun baris,
     ikut kapital semua). Dulu disalin di sini dan bisa berbeda
     diam-diam dari yang tercetak di halaman 1. */
  const consignee = ciplKonsigneeBaris(row, shipment);
  const koli = ciplTotalKoli(shipment);

  return {
    tujuan: p.siTo || (shipment && shipment.forwarder) || "",
    no: p.siNo || ciplNoSiBawaan(row),
    shipper: ciplShipperBaris(),
    consignee: consignee,
    // Nama dasar barang ("TYRE MOLD"), tanpa jenisnya (TREAD ONLY, FULL SET, ...)
    barang: [...new Set(baris.map((b) => ciplNamaDuaBaris(b.item)[0].trim()).filter(Boolean))].join(", "),
    muatan: (shipment && shipment.muatan) || "",
    gw: ciplAngka(baris.reduce((s, b) => s + b.bruto, 0)),
    nw: ciplAngka(baris.reduce((s, b) => s + b.netto, 0)),
    koli: koli ? ciplAngka(koli) + " PACKAGE" : "",
    // Angka di balik teks di atas -- unduhan Excel menulis sel angka berformat
    angka: { gw: baris.reduce((s, b) => s + b.bruto, 0), nw: baris.reduce((s, b) => s + b.netto, 0), koli },
    hs: (baris.find((b) => b.hs) || {}).hs || "",
    tanggal: ciplTanggalId(row.doc_date),
    // Stempel perusahaan di atas "Authorized Signature" (sakelar Pengaturan Cetak CIPL, cipl-stempel.js); null = tanpa
    stempel: typeof ciplStempelSi === "function" ? ciplStempelSi(row) : null,
    payload: p,
    shipment: shipment,
  };
}

/* `kapital: true` pada definisi baris = nilainya dicetak KAPITAL (kotak
   pihak, seperti di CI). Baris lain tidak disentuh -- "Original/Telex"
   memang bertulis campur. */
function ciplSiNilai(def, d) {
  const nilai = ciplSiNilaiMentah(def, d);
  return def.kapital ? ciplKapital(nilai) : nilai;
}

function ciplSiNilaiMentah(def, d) {
  if (def.kosong) return "";
  if (def.hitung) return d[def.hitung] || "";
  if (def.f) {
    // Baris pelabuhan (`dari`): kode tersimpan dicetak sebagai aliasnya
    const v = def.dari ? portKodeKeAlias(d.payload[def.f]) : d.payload[def.f];
    if (v) return v;
    if (def.bawaan) return def.bawaan;
  }
  if (def.dari && d.shipment) return portKotaNegara(d.shipment[def.dari]);
  return "";
}


/* LEMBAR SHIPPING INSTRUCTION -- model kisi yang sama dengan CI & PL.

   Kolom: A (tepi + jorok label) | penanda | label | titik dua | isi | F.
   Bingkai 1 px hitam setinggi halaman; isi mengalir dari atas (kop,
   judul, nomor, tujuan, daftar instruksi, penutup), sisa tinggi di
   bawah tanda tangan. Huruf Times New Roman. */
// Teks di bawah stempel, dan tinggi ruang tanda tangannya (px): dasar + sisa halaman sampai `tambah`, menyisakan `jaga`
const CIPL_SI_TTD = "Authorized Signature";
const CIPL_SI_RUANG_TTD = { dasar: 84, tambah: 46, jaga: 8 };

function ciplSiTata(row, shipment, baris) {
  const d = ciplSiData(row, shipment, baris);
  const H = (s, o) => ttH("times", s, Object.assign({ c: "#000000" }, o || {}));
  const garis = ttMm(ttPx(1));
  const dalam = ttMm(ttPx(36));
  const kolom = [garis + dalam + ttMm(ttPx(26)), ttMm(ttPx(20)), ttMm(ttPx(194)), ttMm(ttPx(16)), 0, garis + dalam];
  kolom[4] = 190 - kolom.reduce((a, b) => a + b, 0);
  const T = ttTataBaru("SI", kolom);
  // Data SI ikut disimpan: unduhan Excel menyusun lembarnya dari data yang SAMA (cipl-excel.js)
  T.si = d;
  const tambah = (pt) => ttTambahBaris(T, pt);
  const [cA, cTanda, cLabel, cTitik, cIsi, cF] = [0, 1, 2, 3, 4, 5];
  const padTeks = ttPx(37); // garis + jarak dalam: tepi kiri teks bebas
  const lh = 1.15;
  const teks = (r, isi, gaya) => ttSel(T, r, cA, r, cF, isi, Object.assign({ padL: padTeks, padR: padTeks }, gaya || {}));

  tambah(ttPx(20) + ttPx(1));
  // KOP: logo di kiri (70 px), nama & alamat di tengah sisa lebarnya
  const padKopL = ttPx(37 + 70 + 6);
  const padKopR = ttPx(37 + 6);
  const lebarKop = ttLebarIsi(T, cA, cF, padKopL, padKopR);
  const hAlamat = H(9);
  const sAlamat = ttUkuranPas([CIPL_PERUSAHAAN.pusat, CIPL_PERUSAHAAN.cabang], hAlamat, lebarKop, 6) || 9;
  const kop = [ttSpasi(ttPx(4)), ttBaris(CIPL_PERUSAHAAN.nama, H(19, { b: true }), 19 * lh),
    ttBaris(CIPL_PERUSAHAAN.pusat, H(sAlamat), 9 * lh), ttBaris(CIPL_PERUSAHAAN.cabang, H(sAlamat), 9 * lh)];
  const rKop = tambah(ttTinggiIsi(kop) + ttPx(4));
  ttSel(T, rKop, cA, rKop, cF, kop, { ha: "center", padL: padKopL, padR: padKopR });
  if (typeof SJ_LOGO !== "undefined") {
    T.gambar.push({ src: SJ_LOGO, xMm: ttMm(ttPx(46)), yMm: ttMm(ttPx(25)), wMm: ttMm(ttPx(52)), hMm: ttMm(ttPx((52 * 94) / 127)) });
  }

  tambah(ttPx(36));
  const rJudul = tambah(16 * lh);
  ttSel(T, rJudul, cA, rJudul, cF, [ttBaris("SHIPPING INSTRUCTION", H(16, { b: true, u: true }), 16 * lh)], { ha: "center", va: "middle" });
  const rNo = tambah(ttPx(2) + 11.5 * lh);
  ttSel(T, rNo, cA, rNo, cF, [ttBaris(`NO. ${d.no}`, H(11.5, { b: true }), 11.5 * lh)], { ha: "center", va: "bottom" });
  tambah(ttPx(30));
  const hBiasa = H(10.5);
  const lebarBebas = ttLebarIsi(T, cA, cF, padTeks, padTeks);
  const isiTo = ttTeks(`To : ${d.tujuan}`, hBiasa, lebarBebas, lh);
  teks(tambah(ttTinggiIsi(isiTo) + ttPx(4)), isiTo);
  const rLead = tambah(10.5 * lh + ttPx(10));
  teks(rLead, [ttBaris("Please arrange our shipment per description below :", hBiasa, 10.5 * lh)]);

  // DAFTAR INSTRUKSI: penanda | label | : | isi -- satu baris kisi per butir
  const lebarIsi = ttLebarIsi(T, cIsi, cIsi, 0, 0);
  const butir = (label, nilai, o) => {
    const h = H(10.5, { b: !!o.tebal });
    /* Address: tiap baris alamat sendiri-sendiri; "ATTN :", "TEL :", "TAX ID :"
       titik duanya sejajar dengan titik dua terjauh alamat itu (ttTeksLabel). */
    const barisAlamat = o.alamat ? String(nilai || "").split("\n") : null;
    const lebarLabel = barisAlamat ? ttLebarLabel(barisAlamat, h) : 0;
    const isi = barisAlamat
      ? barisAlamat.flatMap((tx) => ttTeksLabel(tx, h, lebarIsi, lh, lebarLabel))
      : ttTeks(nilai, h, lebarIsi, lh);
    const r = tambah(ttTinggiIsi(isi) + ttPx(2));
    if (label != null) {
      if (!o.sub) ttSel(T, r, cTanda, r, cTanda, [ttBaris("❋", H(8.5), 10.5 * lh)], { va: "top" });
      ttSel(T, r, cLabel, r, cLabel, [ttBaris(label, o.sub ? H(9.5) : hBiasa, 10.5 * lh)]);
      if (!o.sub) ttSel(T, r, cTitik, r, cTitik, [ttBaris(":", hBiasa, 10.5 * lh)]);
    }
    const s = ttSel(T, r, cIsi, r, cIsi, isi);
    if (o.angka) s.angka = o.angka;
  };
  CIPL_SI_BARIS.forEach((def) => {
    if (def.alamat) {
      const isi = d[def.alamat];
      butir(def.k, isi[0] || "", {});
      butir("Address", isi.slice(1).join("\n"), { sub: true, alamat: true });
      return;
    }
    const nilai = ciplSiNilai(def, d);
    // HS Code angka murni -> angka di Excel (tanpa segitiga hijau "angka sebagai teks")
    const angka = def.hitung === "hs" && /^[1-9]\d{3,11}$/.test(nilai) ? { v: Number(nilai), fmt: "0" } : null;
    butir(def.k, `${nilai}${def.satuan && nilai ? `   ${def.satuan}` : ""}`, { tebal: def.tebal, angka });
  });

  // PENUTUP
  tambah(ttPx(16));
  teks(tambah(10.5 * lh), [ttBaris("Thank you for your good cooperation.", hBiasa, 10.5 * lh)]);
  tambah(ttPx(12));
  teks(tambah(10.5 * lh), [ttBaris(`Cirebon, ${d.tanggal}`, hBiasa, 10.5 * lh)]);
  teks(tambah(10.5 * lh), [ttBaris("Regards,", hBiasa, 10.5 * lh)]);
  // Ruang tanda tangan -- stempel perusahaan di sini, rata kiri sejajar teks surat (d.stempel)
  const rRuangTtd = tambah(ttPx(CIPL_SI_RUANG_TTD.dasar));
  if (d.stempel) teks(rRuangTtd, []).stempel = d.stempel;
  teks(tambah(10.5 * lh), [ttBaris(CIPL_SI_TTD, H(10.5, { b: true, u: true }), 10.5 * lh)]);
  const rPengisi = tambah(0);
  const rAkhir = tambah(ttPx(22) + ttPx(1));
  /* Sisa halaman dipakai ruang tanda tangan dulu (24 Des 2026): teksnya
     turun mendekati bingkai bawah, stempelnya bisa setinggi stempel CI & PL.
     Surat yang isinya panjang tetap memakai ruang dasarnya -- satu halaman. */
  const sisa = ttBidang(T).h * 0.998 - T.baris.reduce((n, x) => n + x, 0) - ttPx(CIPL_SI_RUANG_TTD.jaga);
  T.baris[rRuangTtd] += Math.min(Math.max(sisa, 0), ttPx(CIPL_SI_RUANG_TTD.tambah));
  d.ruangTtd = T.baris[rRuangTtd];
  ttKotak(T, 0, cA, rAkhir, cF, { warna: "#000000" });
  ttPenuhiHalaman(T, rPengisi);
  return T;
}

/* Lembar-lembar CIPL menurut profil pembeli: Kumho (layout "vn") CI & PL,
   selain itu Dynamic Design CI, PL & SI. Dipakai cetak DAN Excel. */
function ciplDaftarTata(row, shipment) {
  const prof = ciplProfil((row.payload || {}).customer || (shipment && shipment.party));
  const baris = ciplBarisBarang(shipment);
  const kumho = prof.layout === "vn" && typeof ciplVnTata === "function";
  /* Berat SI Kumho = berat Packing List-nya: dari tabel berat per box bila
     barisnya diisi, dibulatkan per barang (npBeratPl -- aturan PL Kumho);
     barisnya sejajar (saringan barang yang sama). */
  if (kumho && typeof npBeratPl === "function") {
    npBeratPl(row, shipment).forEach((b, i) => {
      if (!baris[i]) return;
      baris[i].netto = b.netto;
      baris[i].bruto = b.bruto;
    });
  }
  // Shipping Instruction untuk SEMUA invoice (Kumho juga, Des 2026) -- kecuali dimatikan di Pengaturan Cetak CIPL
  const si = typeof ciplAtur !== "function" || ciplAtur(row).si ? [ciplSiTata(row, shipment, baris)] : [];
  if (kumho) return [ciplVnTata("CI", row, shipment), ciplVnTata("PL", row, shipment)].concat(si);
  return [ciplDdTata("CI", row, shipment, baris), ciplDdTata("PL", row, shipment, baris)].concat(si);
}

/* "03 Agustus 2026" — bentuk tanggal Indonesia untuk penutup surat. */
function ciplTanggalId(iso) {
  const d = parseLocalDate(iso);
  if (!d) return "";
  const bln = ["Januari","Februari","Maret","April","Mei","Juni",
               "Juli","Agustus","September","Oktober","November","Desember"];
  return `${String(d.getDate()).padStart(2, "0")} ${bln[d.getMonth()]} ${d.getFullYear()}`;
}

/* Cari baris riwayat nomor dokumen, atau beri tahu kalau tidak ada.

   Dipakai bersama oleh pencetakan DAN pengunduhan Excel. Dulu keduanya
   punya salinan pencariannya sendiri, termasuk perbandingan
   String(id) === String(rowId) dan bunyi pesannya. Perbandingan itu
   sengaja longgar karena id bisa datang sebagai angka dari database
   atau sebagai teks dari atribut DOM — persis jenis aturan yang tidak
   boleh hidup di dua tempat. */
function ciplCariBarisRiwayat(rowId) {
  const row = (docNumHistoryRows || []).find(
    (r) => String(r.id) === String(rowId),
  );
  if (!row) showToast(t("m.data.invoice.tidak.ditemukan"), "danger");
  return row || null;
}


/* ------------------------------------------------------------------
   PEMICU CETAK
------------------------------------------------------------------ */
// Label klasifikasi di kiri bawah tiap halaman cetak CIPL (juga PO, po-print.js)
const CIPL_KAKI = "Classified as Confidential";
function cetakCipl(rowId) {
  const row = ciplCariBarisRiwayat(rowId);
  if (!row) return;

  const tautId = (row.payload || {}).shipmentId;
  const shipment = ciplCariShipment(tautId);
  if (tautId && !shipment) {
    showToast(t("m.jadwal.yang.ditautkan.tidak.ditemukan.daftar.b"),
      "warning",
    );
  } else if (!tautId) {
    showToast(t("m.invoice.ini.belum.ditautkan.ke.jadwal.export.d"),
      "warning",
    );
  }

  /* Lembar dipilih dari PROFIL PEMBELI (ciplDaftarTata) -- daftar & data
     yang sama dipakai unduhan Excel, jadi isi cetakan & Excel tidak bisa
     berbeda.
     Pratinjau & cetak di kotak cetak aplikasi (ui/cetak-modal.js): CI, PL
     (& SI) satu dokumen, tanpa jendela pop-up kedua. Tiap halamannya
     berlabel "Classified as Confidential" di kiri bawah (CIPL_KAKI). */
  // Nama berkas "Save as PDF" = NOMOR CIPL saja, sama dengan unduhan Excel (ciplNamaBerkas) -- tanpa "COMMERCIAL INVOICE" di depannya
  const judul = ciplNamaBerkas(row.doc_number);
  const dok = ciplCetakDokumen(judul, row, shipment);
  return bukaModalCetak({
    jenis: tt("Commercial Invoice & Packing List", "Commercial Invoice & Packing List"),
    nomor: row.doc_number || "",
    judulBerkas: judul,
    // Name plate A3 ikut: bingkai pratinjau selebar A3 (halaman A4 di tengahnya)
    kertas: dok.a3 ? "a3" : "a4",
    muat: async () => dok.html,
  });
}

/* DOKUMEN CETAK CIPL (18 Des 2026): CI, PL, lalu NAME PLATE (A3, bila
   tabel beratnya diisi) & NAME PLATE 2 (label karton dari jadwal, A3 tegak
   3 per lembar sejak 19 Des 2026), lalu
   SI -- halaman ikut menurut sakelar Pengaturan Cetak CIPL (bawaan On
   semua, cipl-atur.js). Tanpa name plate yang ikut, sama persis dengan
   ttDokumenHtml(judul, ciplDaftarTata(row, shipment), { kaki: CIPL_KAKI }). */
function ciplCetakDokumen(judul, row, shipment) {
  const tata = ciplDaftarTata(row, shipment);
  const np = typeof npCetakUntukCipl === "function" ? npCetakUntukCipl(row, shipment) : null;
  const np2 = typeof np2CetakBagian === "function" ? np2CetakBagian(row, shipment) : null;
  if (!np && !np2) return { html: ttDokumenHtml(judul, tata, { kaki: CIPL_KAKI }), a3: false, tata };
  const halaman = (daftar) => daftar.map((T) => ttHtml(T, CIPL_KAKI)).join("");
  const sebelum = tata.filter((T) => !T.si);
  const sesudah = tata.filter((T) => T.si);
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${ttEsc(judul)}</title>
<style>${ttCss()}${np ? np.css : ""}${np2 ? np2.css : ""}
  /* Pratinjau selebar A3: halaman A4 di tengah bingkai (kertasnya sendiri tidak berubah) */
  @media screen { .tt-hal { margin-left: auto; margin-right: auto; } }</style></head>
<body>${halaman(sebelum)}${np ? np.isi : ""}${np2 ? np2.isi : ""}${halaman(sesudah)}</body></html>`;
  // Name Plate & Name Plate 2 sama-sama A3 tegak (19 Des 2026): pratinjau selebar A3 bila salah satunya ikut
  return { html, a3: !!(np || np2), tata, np, np2 };
}
