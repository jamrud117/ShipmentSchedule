"use strict";

/* ------------------------------------------------------------------
   SALIN GROUPWARE -- INVOICE PAYMENT REPORT (dialog Export Pengajuan Dana)

   Format Groupware di dialog Export (fund-export.js) punya dua hasil:
     1. berkas Excel ringkasan tagihan (fexSusunGroupware) -- dilampirkan
        di Groupware, dan
     2. tombol "Salin Groupware": KODE HTML laporan permohonan pembayaran
        (Invoice Payment Report, desain contoh pengguna) untuk ditempel di
        mode HTML editor Groupware -- disalin sebagai teks, sama dengan
        "Salin Groupware" satu pengajuan (fund-invoice-summary.js).

   Isi laporan = pengajuan yang TERCENTANG di dialog (fexDipilih):
     - kepala: Logistics Department, Invoice Payment Report, Invoice Period
       (bulan Tanggal Invoice), Service Provider (vendor), Payment Due
       (tanggal jatuh tempo bila sama semua, selain itu bulannya);
     - 01. Purpose -- kalimat contoh pengguna, menyebut vendornya;
     - 02. Price Details -- GAMBAR tabel yang sama rupanya dengan Excel
       Groupware (fund-groupware-gambar.js: satu baris per invoice / debit
       note, Value, PPN, PPH23, Total Payment + TOTAL), selebar laporannya
       -- tabel sepuluh kolom tidak muat di ruang Groupware. Peramban tanpa
       kanvas -> tabel HTML berisi sama (digeser mendatar);
     - 03. Payment Method -- kartu rekening vendor (bank, nomor, mata uang,
       cabang, atas nama) yang dicentang di panel Rekening Pembayaran;
     - TOTAL INVOICE PAYMENT + jatuh temponya, lalu siapa yang menyusun.
   Lebarnya paling besar 900 px -- SAMA dengan templat Groupware yang lain
   (GW_GAYA .inv, fund-invoice-summary.js): ruang isi Groupware hanya
   selebar itu. Gayanya (<style>) hanya berlaku di dalam .ipr: menempelnya
   tidak mengubah tampilan Groupware di luar laporan. Semua teks dari data
   di-escape (escapeHtml).

   Disalin dua bentuk sekaligus (fexGwTulisPapan): teks KODE HTML (mode
   HTML editor Groupware, seperti biasa) dan HTML jadi (ditempel di mode
   biasa). Tombol gambar di sebelahnya menyalin gambar tabelnya saja
   (image/png) -- untuk editor yang membuang gambar di dalam kode HTML;
   peramban yang tidak bisa menyalin gambar mengunduhnya sebagai PNG.

   REKENING BAWAAN PER VENDOR. Panel "Rekening Pembayaran" (hanya Format
   Groupware) terisi otomatis begitu laporannya untuk SATU vendor -- vendor
   dipilih di saringan, atau semua yang tercentang milik satu vendor:
     1. bawaan tersimpan (report_settings "fund-vendor-bank", sama untuk
        semua pengguna, diperbarui langsung lewat realtime) -- nama vendor
        dicocokkan tanpa beda tanda baca, lalu per kata seperti Aturan Doc
        No ("PT WIDE LOGISTICS" = "PT. WIDE LOGISTICS INDONESIA");
     2. bawaan aplikasi (FEX_BANK_BAWAAN: WIDE & PRIME, dari invoicenya);
     3. selain itu satu baris kosong untuk diisi.
   Ubahan di panel hanya untuk salinan itu; "Simpan Sebagai Bawaan"
   (EXIM -- RLS report_settings) menjadikannya bawaan vendor itu untuk semua
   pengguna. Menyimpan tanpa rekening = menghapus bawaan tersimpannya
   (kembali ke bawaan aplikasi, bila ada). Rekening yang mata uangnya sama
   dengan invoice yang tercentang otomatis dicentang (PRIME: invoice rupiah
   -> rekening BNI IDR saja); tanpa satu pun yang sama -> semuanya.
------------------------------------------------------------------ */
const FEX_BANK_KUNCI = "fund-vendor-bank";
const FEX_BANK_MAKS = 6; // rekening per vendor
const FEX_BANK_MAKS_VENDOR = 200;
const FEX_BANK_MATA_UANG = ["IDR", "USD", "EUR", "SGD", "JPY", "CNY", "KRW"];
const FEX_BANK_PANJANG = { bank: 80, nomor: 40, cabang: 80, atasNama: 120 };
/* Bawaan aplikasi, dicocokkan per kata seperti FUND_VENDOR_ATURAN. WIDE:
   rekening contoh laporan pengguna; PRIME: BANK INFORMATION di invoicenya. */
const FEX_BANK_BAWAAN = [
  {
    vendor: "WIDE",
    atasNama: "",
    rekening: [
      { bank: "Bank Central Asia (BCA)", nomor: "6380171188", mataUang: "IDR", cabang: "Graha Kirana Sunter" },
      { bank: "Hana Bank", nomor: "2212000075", mataUang: "IDR", cabang: "" },
    ],
  },
  {
    vendor: "PRIME",
    atasNama: "PT Prime Freight Indonesia",
    rekening: [
      { bank: "Hana Bank", nomor: "1115-213-000043-11", mataUang: "USD", cabang: "" },
      { bank: "Bank Negara Indonesia (BNI)", nomor: "154-041-532", mataUang: "USD", cabang: "" },
      { bank: "Bank Negara Indonesia (BNI)", nomor: "154-041-496", mataUang: "IDR", cabang: "" },
    ],
  },
];

let fexBankTersimpan = []; // [{ nama, atasNama, rekening }] dari report_settings
let fexBankDimuat = false;
let fexBankJanji = null;
let fexBankSibuk = false;

/* ----------------------------- data ------------------------------ */

const fexBankTeks = (v, maks) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, maks);
function fexBankMataUang(v) {
  const m = String(v || "").trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
  return m.length === 3 ? m : "IDR";
}

// Satu rekening dirapikan; rekening tanpa bank & nomor dibuang
function fexBankRekeningBersih(daftar) {
  return (Array.isArray(daftar) ? daftar : [])
    .map((r) => ({
      bank: fexBankTeks(r && r.bank, FEX_BANK_PANJANG.bank),
      nomor: fexBankTeks(r && r.nomor, FEX_BANK_PANJANG.nomor),
      mataUang: fexBankMataUang(r && r.mataUang),
      cabang: fexBankTeks(r && r.cabang, FEX_BANK_PANJANG.cabang),
    }))
    .filter((r) => r.bank || r.nomor)
    .slice(0, FEX_BANK_MAKS);
}

// Isi report_settings dirapikan: satu entri per vendor (kunci tanpa tanda baca), entri tanpa rekening dibuang
function fexBankBersihkan(daftar) {
  const hasil = [];
  const sudah = new Set();
  (Array.isArray(daftar) ? daftar : []).forEach((v) => {
    const nama = fexBankTeks(v && v.nama, 120);
    const kunci = fexKunciVendor(nama);
    const rekening = fexBankRekeningBersih(v && v.rekening);
    if (!kunci || sudah.has(kunci) || !rekening.length || hasil.length >= FEX_BANK_MAKS_VENDOR) return;
    sudah.add(kunci);
    hasil.push({ nama, atasNama: fexBankTeks(v.atasNama, FEX_BANK_PANJANG.atasNama), rekening });
  });
  return hasil;
}

// Kata nama vendor tanpa bentuk badan usaha (PT, CV, ...): "PT. WIDE LOGISTICS" -> ["WIDE", "LOGISTICS"]
function fexBankKataInti(nama) {
  const umum = typeof FUND_DOCNO_KATA_UMUM !== "undefined" ? FUND_DOCNO_KATA_UMUM : [];
  return fundDocNoKata(nama).filter((k) => umum.indexOf(k) < 0);
}

/* Rekening bawaan untuk vendor ini:
   { sumber: "tersimpan" | "bawaan" | "", nama, atasNama, rekening }. */
function fexBankUntuk(namaVendor, tersimpan) {
  const daftar = tersimpan || fexBankTersimpan;
  const kunci = fexKunciVendor(namaVendor);
  const kata = fundDocNoKata(namaVendor);
  const salin = (v, sumber) => ({ sumber, nama: v.nama || "", atasNama: v.atasNama || "", rekening: fexBankRekeningBersih(v.rekening) });
  if (kunci) {
    const persis = daftar.find((v) => fexKunciVendor(v.nama) === kunci);
    if (persis) return salin(persis, "tersimpan");
    const perKata = daftar.find((v) => {
      const inti = fexBankKataInti(v.nama);
      return inti.length && fundDocNoCocok(kata, inti);
    });
    if (perKata) return salin(perKata, "tersimpan");
    const bawaan = FEX_BANK_BAWAAN.find((v) => fundDocNoCocok(kata, fundDocNoKata(v.vendor)));
    if (bawaan) return Object.assign(salin(bawaan, "bawaan"), { nama: namaVendor });
  }
  return { sumber: "", nama: namaVendor || "", atasNama: "", rekening: [] };
}

/* Dimuat saat dialog Export dibuka, dan lagi tiap ada yang menyimpan
   (realtime, RT_PENGATURAN). Gagal -> yang sedang berlaku tetap dipakai. */
function fexBankMuat() {
  fexBankJanji = (async () => {
    try {
      const { data, error } = await supabaseClient.from("report_settings").select("key, value").eq("key", FEX_BANK_KUNCI).maybeSingle();
      if (error) throw error;
      if (!fexBankSibuk) fexBankTersimpan = fexBankBersihkan(data && data.value && data.value.vendor);
      fexBankDimuat = true;
    } catch (e) {
      console.warn("Rekening bawaan vendor tidak termuat:", e);
    }
    fexGwBankBerubah();
  })();
  return fexBankJanji;
}
// Realtime: hanya bila sudah pernah dimuat (dialognya memuat sendiri saat dibuka)
const fexBankMuatUlang = () => (fexBankDimuat ? fexBankMuat() : null);

/* Simpan rekening bawaan satu vendor. Dibaca ulang lebih dulu lalu
   digabung, supaya bawaan vendor lain yang baru disimpan pengguna lain
   tidak tertimpa. Tanpa rekening -> bawaan tersimpan vendor itu dihapus. */
async function fexBankSimpan(namaVendor, isian) {
  if (fexBankSibuk) return false;
  fexBankSibuk = true;
  let galat = null;
  try {
    const { data, error: e1 } = await supabaseClient.from("report_settings").select("key, value").eq("key", FEX_BANK_KUNCI).maybeSingle();
    if (e1) throw e1;
    const kunci = fexKunciVendor(namaVendor);
    const lama = fexBankBersihkan(data && data.value && data.value.vendor).filter((v) => fexKunciVendor(v.nama) !== kunci);
    const baru = { nama: fexBankTeks(namaVendor, 120), atasNama: fexBankTeks(isian.atasNama, FEX_BANK_PANJANG.atasNama), rekening: fexBankRekeningBersih(isian.rekening) };
    const daftar = fexBankBersihkan(baru.rekening.length ? lama.concat([baru]) : lama);
    const { error } = await supabaseClient.from("report_settings").upsert({
      key: FEX_BANK_KUNCI,
      value: { vendor: daftar },
      updated_by: typeof authState !== "undefined" && authState && authState.user ? authState.user.id : null,
    });
    if (error) throw error;
    fexBankTersimpan = daftar;
    fexBankDimuat = true;
  } catch (e) {
    galat = e;
    console.error(e);
  }
  fexBankSibuk = false;
  return !galat;
}

/* --------------------------- laporan ----------------------------- */

const FEX_GW_BULAN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fexGwTgl = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${m[3]} ${FEX_GW_BULAN[+m[2] - 1].slice(0, 3)} ${m[1]}` : "";
};
const fexGwTglPanjang = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${m[3]} ${FEX_GW_BULAN[+m[2] - 1]} ${m[1]}` : "";
};

/* Rentang bulan dari tanggal-tanggal ISO: "August 2026",
   "July – September 2026", "December 2026 – January 2027"; kosong -> "-". */
function fexGwBulan(daftar) {
  const bulan = [...new Set((daftar || []).filter((x) => /^\d{4}-\d{2}/.test(x || "")).map((x) => x.slice(0, 7)))].sort();
  if (!bulan.length) return "-";
  const nama = (b) => FEX_GW_BULAN[+b.slice(5, 7) - 1];
  const a = bulan[0];
  const z = bulan[bulan.length - 1];
  if (a === z) return `${nama(a)} ${a.slice(0, 4)}`;
  if (a.slice(0, 4) === z.slice(0, 4)) return `${nama(a)} – ${nama(z)} ${z.slice(0, 4)}`;
  return `${nama(a)} ${a.slice(0, 4)} – ${nama(z)} ${z.slice(0, 4)}`;
}

// Jatuh tempo: satu tanggal yang sama untuk semua -> tanggalnya; selain itu bulannya
function fexGwJatuhTempo(baris) {
  const tgl = [...new Set(baris.map((b) => b.jatuhTempo).filter(Boolean))];
  return tgl.length === 1 ? fexGwTglPanjang(tgl[0]) : fexGwBulan(tgl);
}

// Angka laporan: rupiah tanpa sen, mata uang lain dua desimal
function fexGwAngka(v, m) {
  const d = m === "IDR" ? 0 : 2;
  return angkaLokal(Math.abs(Number(v) || 0), "en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}
const fexGwSimbol = (m) => (m === "IDR" ? "Rp" : m);
// Total akhir seperti contoh pengguna: "Rp56,185,230", "USD 1,250.00"
const fexGwJumlahAkhir = (v, m) => (m === "IDR" ? `Rp${fexGwAngka(v, m)}` : `${m} ${fexGwAngka(v, m)}`);

/* Nama vendor untuk laporan: ejaan tersering di baris yang dilaporkan,
   huruf judul ("PT. WIDE LOGISTICS" -> "PT. Wide Logistics"). Beberapa
   vendor -> daftar namanya (sampai dua), selebihnya "N vendors". */
function fexGwPenyedia(baris) {
  const vendor = fexDaftarVendor(baris);
  // Alias resmi vendor (WIDE -> PT. Wide Logistics, PRIME -> PT. Prime Freight Indonesia), selain itu huruf judul
  const judul = (v) => (typeof fundNamaLaporan === "function" ? fundNamaLaporan(v) : typeof fundKataJudul === "function" ? fundKataJudul(v) : v);
  if (!vendor.length) return { nama: "-", satu: null };
  if (vendor.length === 1) return { nama: judul(vendor[0].nama), satu: vendor[0] };
  if (vendor.length === 2) return { nama: vendor.map((v) => judul(v.nama)).join(" & "), satu: null };
  return { nama: `${vendor.length} vendors`, satu: null };
}

const FEX_GW_GAYA = `<style>
  .ipr {
    --navy: #172b4d;
    --blue: #3568e8;
    --blue-soft: #eef3ff;
    --ink: #26364f;
    --muted: #7d8ba3;
    --line: #e7ecf3;
    --red: #c4573f;

    width: 100%;
    max-width: 900px;
    margin: 0 auto;
    font: 13px/1.5 Arial, Helvetica, sans-serif;
    color: var(--ink);

    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .ipr * {
    box-sizing: border-box;
  }

  /* ==============================
     HEADER
  ============================== */

  .ipr .hd {
    position: relative;
    overflow: hidden;
    margin-bottom: 20px;
    padding: 30px 32px;
    border-radius: 16px;
    background: linear-gradient(120deg, #172b4d, #294d7b);
    color: #fff;
  }

  .ipr .hd::after {
    content: "";
    position: absolute;
    right: -70px;
    top: -145px;
    width: 270px;
    height: 270px;
    border: 42px solid rgba(255, 255, 255, 0.05);
    border-radius: 50%;
  }

  .ipr .eb {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 1.8px;
    text-transform: uppercase;
    color: #b8cff5;
  }

  .ipr h1 {
    margin: 9px 0 7px;
    font-size: 26px;
    line-height: 1.2;
    color: #fff;
  }

  .ipr .sub {
    margin: 0;
    font-size: 13px;
    color: #d3deee;
  }

  .ipr .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 16px 36px;
    margin-top: 24px;
  }

  .ipr .meta span {
    display: block;
    margin-bottom: 4px;
    font-size: 10px;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    color: #b8cff5;
  }

  .ipr .meta strong {
    font-size: 13px;
  }

  /* ==============================
     SECTION
  ============================== */

  .ipr .sec {
    margin-bottom: 22px;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: #fff;
    box-shadow: 0 3px 12px rgba(23, 43, 77, 0.03);
  }

  .ipr .sh {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 21px 25px;
    border-bottom: 1px solid var(--line);
  }

  .ipr .sh h2 {
    margin: 0;
    font-size: 15px;
    color: var(--navy);
  }

  .ipr .sh p {
    margin: 4px 0 0;
    font-size: 11px;
    color: var(--muted);
  }

  .ipr .pill {
    padding: 6px 10px;
    border-radius: 6px;
    background: var(--blue-soft);
    color: var(--blue);
    font-size: 10px;
    font-weight: 700;
    white-space: nowrap;
  }

  .ipr .purpose {
    margin: 0;
    padding: 22px 25px;
    font-size: 13px;
    line-height: 1.8;
    color: #586981;
  }

  /* ==============================
     02. PRICE DETAILS
  ============================== */

  /* Gambar tabel (seperti lembar Excel-nya) selebar bagiannya */
  .ipr .pic {
    padding: 18px 20px 20px;
  }

  .ipr .pic img {
    display: block;
    width: 100%;
    max-width: 100%;
    height: auto;
  }

  /* Cadangan tanpa gambar: tabel digeser mendatar; bayangan di tepi menandai kolom yang tersembunyi */
  .ipr .tw {
    overflow-x: auto;
    scrollbar-width: none;
    background:
      linear-gradient(to right, #fff 30%, rgba(255, 255, 255, 0)) left / 40px 100% no-repeat local,
      linear-gradient(to left, #fff 30%, rgba(255, 255, 255, 0)) right / 40px 100% no-repeat local,
      radial-gradient(farthest-side at 0 50%, rgba(23, 43, 77, 0.16), transparent) left / 14px 100% no-repeat scroll,
      radial-gradient(farthest-side at 100% 50%, rgba(23, 43, 77, 0.16), transparent) right / 14px 100% no-repeat scroll;
  }

  .ipr .tw::-webkit-scrollbar {
    display: none;
  }

  .ipr table {
    width: 100%;
    min-width: 1000px;
    border-collapse: collapse;
  }

  .ipr th {
    padding: 14px 12px;
    border-bottom: 1px solid var(--line);
    background: #f7f9fc;
    font-size: 10px;
    letter-spacing: 0.45px;
    text-align: left;
    text-transform: uppercase;
    color: #718098;
    white-space: nowrap;
  }

  .ipr td {
    padding: 14px 12px;
    border-bottom: 1px solid #edf0f5;
    font-size: 11px;
    vertical-align: top;
  }

  .ipr .c {
    text-align: center;
  }

  .ipr .r {
    text-align: right;
  }

  .ipr .nw {
    white-space: nowrap;
  }

  .ipr .term {
    display: inline-block;
    padding: 4px 8px;
    border-radius: 5px;
    background: #f0f3f8;
    color: #53647d;
    font-size: 10px;
    font-weight: 700;
  }

  .ipr .job {
    min-width: 240px;
    line-height: 1.65;
    color: #53647d;
  }

  .ipr .doc {
    font-weight: 700;
    color: var(--blue);
    white-space: nowrap;
  }

  .ipr .cur {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .ipr .neg {
    color: var(--red);
  }

  .ipr .pay {
    font-weight: 700;
    color: var(--navy);
  }

  .ipr .tot td {
    border-top: 2px solid #dce6fb;
    border-bottom: 0;
    background: #f0f5ff;
    font-size: 12px;
    font-weight: 800;
    color: var(--navy);
  }

  /* ==============================
     03. PAYMENT METHOD
  ============================== */

  .ipr .banks {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    padding: 22px 25px;
  }

  .ipr .bank {
    flex: 1 1 260px;
    padding: 20px;
    border: 1px solid var(--line);
    border-radius: 10px;
  }

  .ipr .bn {
    margin-bottom: 15px;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.8px;
    color: var(--navy);
  }

  .ipr .bl {
    margin-bottom: 4px;
    font-size: 10px;
    color: var(--muted);
  }

  .ipr .acc {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: 0.8px;
    color: var(--navy);
    overflow-wrap: anywhere;
  }

  .ipr .ccy {
    display: inline-block;
    margin-top: 10px;
    padding: 5px 9px;
    border-radius: 5px;
    background: var(--blue-soft);
    color: var(--blue);
    font-size: 10px;
    font-weight: 700;
  }

  .ipr .binfo {
    margin-top: 12px;
    font-size: 11px;
    color: var(--muted);
  }

  .ipr .binfo + .binfo {
    margin-top: 2px;
  }

  .ipr .note {
    margin: 0;
    padding: 22px 25px;
    font-size: 12px;
    color: var(--muted);
  }

  /* ==============================
     TOTAL INVOICE PAYMENT
  ============================== */

  .ipr .ft {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 15px;
    padding: 22px 25px;
  }

  .ipr .ft .lb {
    font-size: 11px;
    font-weight: 700;
    color: var(--muted);
  }

  .ipr .ft .due {
    margin-top: 4px;
    font-size: 11px;
    color: var(--muted);
  }

  .ipr .ft .amt {
    font-size: 24px;
    font-weight: 800;
    line-height: 1.3;
    text-align: right;
    color: var(--navy);
  }

  .ipr .foot {
    padding: 10px 0 18px;
    font-size: 10px;
    text-align: center;
    color: #98a4b5;
  }

  .ipr .foot strong {
    color: #65748b;
  }

  /* ==============================
     RESPONSIVE & PRINT
  ============================== */

  @media (max-width: 700px) {
    .ipr .hd {
      padding: 27px 22px;
    }

    .ipr h1 {
      font-size: 22px;
    }

    .ipr .meta {
      gap: 14px 18px;
    }

    .ipr .sh,
    .ipr .purpose,
    .ipr .note,
    .ipr .ft {
      padding: 17px;
    }

    .ipr .banks,
    .ipr .pic {
      padding: 15px;
    }

    .ipr .ft .amt {
      font-size: 22px;
      text-align: left;
    }
  }

  @media print {
    .ipr .sec {
      break-inside: avoid;
      box-shadow: none;
    }

    .ipr .tw {
      overflow: visible;
    }

    .ipr table {
      min-width: 0;
    }
  }
</style>`;

/* Kode HTML Invoice Payment Report untuk baris-baris ekspor (fexBaris)
   yang tercentang. opsi:
     rekening  [{ bank, nomor, mataUang, cabang }] -- kartu Payment Method
     atasNama  nama pemilik rekening (opsional)
     penyusun  nama yang menyusun (pengguna yang menyalin)
     gambar    { url, lebar, tinggi } gambar tabel Price Details
               (fexGbGambar); tidak diberikan -> dibuat di sini; false /
               gagal -> tabel HTML
     hariIni   "YYYY-MM-DD" (uji) */
function fexGwLaporanHtml(baris, opsi) {
  const o = opsi || {};
  const e = (v) => escapeHtml(String(v == null ? "" : v));
  const daftar = (baris || []).map((b) => {
    const p = (b.asli && b.asli.payload) || {};
    const dok = fexGwDokumen(p);
    return { b, dok: dok.length ? dok : [{ nomor: "", nilai: 0, ppn: 0, pph: 0 }], syarat: fexGwSyarat(p) };
  });
  const penyedia = fexGwPenyedia(baris || []);
  const jumlahDok = daftar.reduce((x, d) => x + d.dok.length, 0);
  const mataUang = fexUrutMataUang(daftar.map((d) => d.b.mataUang));
  const campur = mataUang.length > 1;
  const jumlah = new Map(mataUang.map((m) => [m, { nilai: 0, ppn: 0, pph: 0, total: 0 }]));
  daftar.forEach(({ b, dok }) => {
    const j = jumlah.get(b.mataUang);
    dok.forEach((d) => {
      j.nilai += d.nilai;
      j.ppn += d.ppn;
      j.pph += d.pph;
    });
    j.total += b.nominal;
  });
  jumlah.forEach((j, m) => Object.keys(j).forEach((k) => (j[k] = fexBulat(j[k], m))));
  const rekening = fexBankRekeningBersih(o.rekening);
  const L = [];
  const tulis = (n, teks) => L.push(" ".repeat(n) + teks);
  // Sel uang gaya akuntansi: simbol di kiri, angka di kanan; minus (PPH23) merah; nol -> "-"
  const selUang = (n, v, m, opsiSel) => {
    const x = opsiSel || {};
    const nol = !Math.round((Number(v) || 0) * 100);
    const kelas = ["cur", x.minus && !nol ? "neg" : "", x.kelas || ""].filter(Boolean).join(" ");
    tulis(n, `<td${x.rentang > 1 ? ` rowspan="${x.rentang}"` : ""}>`);
    // spasi di antara keduanya: tetap "Rp 1,500,000" bila editornya membuang gaya flex
    tulis(n + 2, `<div class="${kelas}"><span>${x.minus && !nol ? "-" : ""}${e(fexGwSimbol(m))}</span> <span>${nol ? "-" : e(fexGwAngka(v, m))}</span></div>`);
    tulis(n, "</td>");
  };

  L.push(FEX_GW_GAYA, "", '<div class="ipr">');
  tulis(2, "<!-- HEADER -->");
  tulis(2, '<div class="hd">');
  tulis(4, '<div class="eb">Logistics Department</div>');
  tulis(4, "<h1>Invoice Payment Report</h1>");
  tulis(4, '<p class="sub">Invoice payment submission and supporting cost details.</p>');
  tulis(4, '<div class="meta">');
  [
    ["Invoice Period", fexGwBulan(daftar.map((d) => d.b.tglInvoice))],
    ["Service Provider", penyedia.nama],
    ["Payment Due", fexGwJatuhTempo(baris || [])],
  ].forEach(([label, isi]) => tulis(6, `<div><span>${label}</span><strong>${e(isi)}</strong></div>`));
  tulis(4, "</div>");
  tulis(2, "</div>");
  L.push("");

  tulis(2, "<!-- 01. PURPOSE -->");
  tulis(2, '<div class="sec">');
  tulis(4, '<div class="sh"><div><h2>01. Purpose</h2><p>Report overview</p></div></div>');
  const oleh = penyedia.satu ? e(penyedia.nama) : "our logistics service providers";
  tulis(4, `<p class="purpose">I would like to provide a detailed report regarding the invoice payment submission, including invoice values, VAT (PPN), withholding tax (PPh 23), and the total payment amount for logistics services provided by ${oleh}.</p>`);
  tulis(2, "</div>");
  L.push("");

  tulis(2, "<!-- 02. PRICE DETAILS -->");
  tulis(2, '<div class="sec">');
  tulis(4, '<div class="sh">');
  tulis(6, "<div><h2>02. Price Details</h2><p>Invoice summary based on the attached Excel format</p></div>");
  tulis(6, `<span class="pill">${jumlahDok} INVOICE${jumlahDok === 1 ? "" : "S"}</span>`);
  tulis(4, "</div>");
  const gambar = o.gambar === false ? null : o.gambar || (typeof fexGbGambar === "function" ? fexGbGambar(baris || []) : null);
  if (gambar && gambar.url) {
    const ringkas = mataUang.map((m) => fexGwJumlahAkhir(jumlah.get(m).total, m)).join(" + ");
    tulis(4, '<div class="pic">');
    tulis(6, `<img src="${e(gambar.url)}" width="${Math.round(gambar.lebar)}" height="${Math.round(gambar.tinggi)}" alt="${e(`Price Details: ${jumlahDok} invoice${jumlahDok === 1 ? "" : "s"}, total ${ringkas}`)}">`);
    tulis(4, "</div>");
    tulis(2, "</div>");
  } else {
    tulis(4, '<div class="tw">');
    tulis(6, "<table>");
    tulis(8, "<thead>");
    tulis(10, "<tr>");
    [["No", "c"], ["Invoice Date"], ["Due Date"], ["Terms", "c"], ["Detail Job"], ["Invoice / Debit Note"], ["Value", "r"], ["PPN", "r"], ["PPH23", "r"], ["Total Payment", "r"]]
      .forEach(([h, k]) => tulis(12, `<th${k ? ` class="${k}"` : ""}>${h}</th>`));
    tulis(10, "</tr>");
    tulis(8, "</thead>");
    tulis(8, "<tbody>");
    daftar.forEach(({ b, dok, syarat }, i) => {
      const n = dok.length;
      const rentang = n > 1 ? ` rowspan="${n}"` : "";
      dok.forEach((d, j) => {
        tulis(10, "<tr>");
        if (!j) {
          tulis(12, `<td class="c"${rentang}>${i + 1}</td>`);
          tulis(12, `<td class="nw"${rentang}>${e(fexGwTgl(b.tglInvoice) || "-")}</td>`);
          tulis(12, `<td class="nw"${rentang}>${e(fexGwTgl(b.jatuhTempo) || "-")}</td>`);
          tulis(12, `<td class="c"${rentang}>${syarat ? `<span class="term">${e(syarat)}</span>` : "-"}</td>`);
          tulis(12, `<td class="job"${rentang}>${e(b.subject || "-")}</td>`);
        }
        tulis(12, `<td class="doc">${e(d.nomor || "-")}</td>`);
        selUang(12, d.nilai, b.mataUang);
        selUang(12, d.ppn, b.mataUang);
        selUang(12, d.pph, b.mataUang, { minus: true });
        if (!j) selUang(12, b.nominal, b.mataUang, { kelas: "pay", rentang: n });
        tulis(10, "</tr>");
      });
    });
    mataUang.forEach((m) => {
      const j = jumlah.get(m);
      tulis(10, '<tr class="tot">');
      tulis(12, `<td colspan="6" class="r">${campur ? `TOTAL ${e(m)}` : "TOTAL"}</td>`);
      selUang(12, j.nilai, m);
      selUang(12, j.ppn, m);
      selUang(12, j.pph, m, { minus: true });
      selUang(12, j.total, m);
      tulis(10, "</tr>");
    });
    tulis(8, "</tbody>");
    tulis(6, "</table>");
    tulis(4, "</div>");
    tulis(2, "</div>");
  }
  L.push("");

  tulis(2, "<!-- 03. PAYMENT METHOD -->");
  tulis(2, '<div class="sec">');
  tulis(4, '<div class="sh"><div><h2>03. Payment Method</h2><p>Bank account information for invoice settlement</p></div></div>');
  if (rekening.length) {
    tulis(4, '<div class="banks">');
    rekening.forEach((r) => {
      tulis(6, '<div class="bank">');
      tulis(8, `<div class="bn">${e(r.bank || "-")}</div>`);
      tulis(8, '<div class="bl">Account Number</div>');
      tulis(8, `<div class="acc">${e(r.nomor || "-")}</div>`);
      tulis(8, `<span class="ccy">${e(r.mataUang)} ACCOUNT</span>`);
      if (o.atasNama) tulis(8, `<div class="binfo">Account Name: ${e(o.atasNama)}</div>`);
      if (r.cabang) tulis(8, `<div class="binfo">Branch: ${e(r.cabang)}</div>`);
      tulis(6, "</div>");
    });
    tulis(4, "</div>");
  } else {
    tulis(4, `<p class="note">Bank account details follow the ${penyedia.satu ? "vendor's invoice" : "invoice of each vendor"}.</p>`);
  }
  tulis(2, "</div>");
  L.push("");

  tulis(2, "<!-- TOTAL INVOICE PAYMENT -->");
  tulis(2, '<div class="sec">');
  tulis(4, '<div class="ft">');
  tulis(6, "<div>");
  tulis(8, '<div class="lb">TOTAL INVOICE PAYMENT</div>');
  tulis(8, `<div class="due">Payment due: ${e(fexGwJatuhTempo(baris || []))}</div>`);
  tulis(6, "</div>");
  tulis(6, '<div class="amt">');
  mataUang.forEach((m) => tulis(8, `<div>${e(fexGwJumlahAkhir(jumlah.get(m).total, m))}</div>`));
  if (!mataUang.length) tulis(8, "<div>Rp0</div>");
  tulis(6, "</div>");
  tulis(4, "</div>");
  tulis(2, "</div>");
  const hari = fexGwTglPanjang(o.hariIni || (typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10)));
  tulis(2, `<div class="foot">${o.penyusun ? `Prepared by <strong>${e(o.penyusun)}</strong> · ` : "Prepared on "}${e(hari)}</div>`);
  L.push("</div>");
  return L.join("\n") + "\n";
}

/* ------------------------ panel di dialog ------------------------ */

/* Keadaan panel Rekening Pembayaran: isian untuk SATU vendor (kunci =
   fexKunciVendor). `ubah` = sudah diubah sejak diisi -- bawaan baru dari
   pengguna lain (realtime) tidak menimpanya. `pakaiManual` = centang
   rekening sudah diatur sendiri -- tidak lagi mengikuti mata uang invoice. */
const fexGwBank = { kunci: "", nama: "", sumber: "", atasNama: "", rekening: [], ubah: false, pakaiManual: false };

const fexGwPanel = () => document.getElementById("fexGwPanel");
const fexGwAktif = () => typeof fexFormatPilih !== "undefined" && fexFormatSah(fexFormatPilih) === "groupware";

/* Vendor laporan: dipilih di saringan Vendor, atau satu-satunya vendor
   pengajuan yang tercentang; null bila campuran / belum ada. */
function fexGwVendor() {
  if (!fexSemua) return null;
  const dipilih = fexDipilih();
  if (fexSaringan.vendor) {
    const v = fexDaftarVendor(fexSemua).find((x) => x.kunci === fexSaringan.vendor);
    if (v) return { kunci: v.kunci, nama: v.nama };
  }
  const vendor = fexDaftarVendor(dipilih);
  return vendor.length === 1 ? { kunci: vendor[0].kunci, nama: vendor[0].nama } : null;
}

// Mata uang invoice yang tercentang -> centang rekening (yang sama mata uangnya; tanpa yang sama -> semua)
function fexGwCentangMataUang() {
  if (fexGwBank.pakaiManual) return;
  const mata = new Set(fexDipilih().map((b) => b.mataUang));
  const ada = fexGwBank.rekening.some((r) => mata.has(r.mataUang));
  fexGwBank.rekening.forEach((r) => (r.pakai = !ada || mata.has(r.mataUang)));
}

// Isi panel dari bawaan vendor (tersimpan -> aplikasi -> satu baris kosong)
function fexGwIsiDariBawaan(vendor) {
  const b = fexBankUntuk(vendor.nama);
  Object.assign(fexGwBank, {
    kunci: vendor.kunci,
    nama: vendor.nama,
    sumber: b.sumber,
    atasNama: b.atasNama,
    rekening: (b.rekening.length ? b.rekening : [{ bank: "", nomor: "", mataUang: "IDR", cabang: "" }]).map((r) => Object.assign({}, r)),
    ubah: false,
    pakaiManual: false,
  });
  fexGwCentangMataUang();
}

function fexGwLabelSumber() {
  if (fexGwBank.ubah) return [tt("Diubah — Belum Disimpan", "Edited — Not Saved"), "ubah"];
  if (fexGwBank.sumber === "tersimpan") return [tt("Bawaan Tersimpan", "Saved Default"), "simpan"];
  if (fexGwBank.sumber === "bawaan") return [tt("Bawaan Aplikasi", "Built-In Default"), "simpan"];
  return [tt("Belum Ada Bawaan", "No Default Yet"), "kosong"];
}

function fexGwRekeningHtml(r, i) {
  const n = i + 1;
  const mata = FEX_BANK_MATA_UANG.indexOf(r.mataUang) >= 0 ? FEX_BANK_MATA_UANG : FEX_BANK_MATA_UANG.concat([r.mataUang]);
  const isian = (kunci, label, nilai, ekstra) =>
    `<input type="text" class="login-input fex-gw-isi-${kunci}" data-gw-isian="${kunci}" value="${escapeAttr(nilai)}" maxlength="${FEX_BANK_PANJANG[kunci]}"
      placeholder="${escapeAttr(label)}" title="${escapeAttr(label)}" aria-label="${escapeAttr(`${label} ${n}`)}" autocomplete="off" spellcheck="false"${ekstra || ""}>`;
  return `
    <div class="fex-gw-rek${r.pakai ? "" : " is-lepas"}" data-gw-rek="${i}">
      <label class="fex-gw-pakai" title="${escapeAttr(tt("Tampil di laporan", "Shown in the report"))}">
        <input type="checkbox" class="form-check-input" data-gw-pakai${r.pakai ? " checked" : ""} aria-label="${escapeAttr(tt(`Tampilkan rekening ${n} di laporan`, `Show account ${n} in the report`))}">
      </label>
      ${isian("bank", tt("Nama Bank", "Bank Name"), r.bank)}
      <select class="login-input fex-gw-mata" data-gw-isian="mataUang" aria-label="${escapeAttr(tt(`Mata uang rekening ${n}`, `Account ${n} currency`))}">${mata
        .map((m) => `<option value="${m}"${m === r.mataUang ? " selected" : ""}>${m}</option>`)
        .join("")}</select>
      <button type="button" class="btn-quiet fex-gw-hapus" data-gw-hapus title="${escapeAttr(tt("Hapus rekening", "Remove account"))}"
        aria-label="${escapeAttr(tt(`Hapus rekening ${n}`, `Remove account ${n}`))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      ${isian("nomor", tt("No. Rekening", "Account No."), r.nomor, ' inputmode="text"')}
      ${isian("cabang", tt("Cabang (Opsional)", "Branch (Optional)"), r.cabang)}
    </div>`;
}

/* Panel digambar ulang saat vendornya berganti, rekening ditambah /
   dihapus, bawaan dipulihkan / disimpan / diperbarui pengguna lain --
   BUKAN tiap ketukan (kotak yang sedang diketik tidak kehilangan fokus). */
// Yang sedang tergambar di panel: data belum termuat / ajakan memilih vendor / isian rekening
const fexGwKeadaan = () => (!fexSemua ? "muat" : !fexGwBank.kunci ? "pilih" : "isi");

function fexGwGambarPanel() {
  const el = fexGwPanel();
  if (!el) return;
  el.classList.toggle("d-none", !fexGwAktif());
  el.dataset.gw = fexGwKeadaan();
  const bantuan = typeof caraKerjaHtml === "function"
    ? caraKerjaHtml([
        ckJudul(tt("Rekening", "Accounts")),
        ckDaftar([
          tt("Terisi otomatis dari <b>bawaan vendor</b> laporan ini — vendor yang dipilih di saringan, atau satu-satunya vendor pengajuan yang tercentang.",
            "Filled in from the <b>vendor default</b> of this report — the vendor chosen in the filter, or the only vendor of the ticked requests."),
          tt("Yang dicentang tampil di bagian <b>Payment Method</b>; yang mata uangnya sama dengan invoice tercentang otomatis.",
            "Ticked accounts appear under <b>Payment Method</b>; those in the same currency as the invoices are ticked automatically."),
          tt("Ubahan di sini hanya untuk salinan ini. <b>Simpan Sebagai Bawaan</b> (EXIM) memakainya untuk semua pengguna; menyimpan tanpa rekening menghapus bawaan tersimpannya.",
            "Changes here only apply to this copy. <b>Save As Default</b> (EXIM) uses them for every user; saving with no account removes the saved default."),
        ]),
        ckJudul(tt("Menyalin ke Groupware", "Copying to Groupware")),
        ckLangkah([
          tt("Klik <b>Salin Groupware</b> — kode HTML Invoice Payment Report selebar Groupware (900 px): Price Details berupa gambar tabel seperti Excel-nya, lalu rekening & total.",
            "Click <b>Copy Groupware</b> — the HTML code of the Invoice Payment Report at Groupware width (900 px): Price Details as an image of the table like its Excel, then accounts & total."),
          tt("Tempel di mode HTML editor Groupware.", "Paste it in the Groupware editor's HTML mode."),
          tt("Lampirkan Excel Groupware-nya.", "Attach the Groupware Excel."),
        ]),
        ckCatatan(tt("Gambarnya hilang setelah ditempel? Tombol <b>gambar</b> di sebelahnya menyalin gambar tabel Price Details saja — tempel langsung di Groupware.",
          "Image gone after pasting? The <b>image</b> button next to it copies only the Price Details table image — paste it straight into Groupware.")),
      ])
    : "";
  const kepala = (ket) => `
    <div class="fex-gw-kepala">
      <span class="prompt-label">${escapeHtml(tt("Rekening Pembayaran", "Payment Accounts"))}</span>${bantuan}${ket || ""}
    </div>`;
  if (!fexSemua) {
    el.innerHTML = kepala();
    return;
  }
  if (!fexGwBank.kunci) {
    el.innerHTML = `${kepala()}
    <p class="fex-gw-pesan">${escapeHtml(tt(
      "Pilih satu vendor di saringan Vendor — rekening pembayarannya terisi otomatis. Laporan beberapa vendor tanpa rekening.",
      "Choose one vendor in the Vendor filter — its payment accounts fill in automatically. A report for several vendors has no accounts."))}</p>`;
    return;
  }
  const [label, jenis] = fexGwLabelSumber();
  const bolehSimpan = typeof canEdit === "function" && canEdit();
  const bisaPulih = fexGwBank.ubah;
  const penuh = fexGwBank.rekening.length >= FEX_BANK_MAKS;
  el.innerHTML = `${kepala(`<span class="fex-gw-tanda"><span class="fex-gw-vendor">${escapeHtml(fexGwNamaVendor(fexGwBank.nama) || fexGwBank.nama)}</span><span class="fex-gw-sumber is-${jenis}">${escapeHtml(label)}</span></span>`)}
    <div class="fex-gw-daftar">${fexGwBank.rekening.map(fexGwRekeningHtml).join("")}</div>
    <label class="fex-gw-an">
      <span class="fex-gw-an-label">${escapeHtml(tt("Atas Nama", "Account Name"))}</span>
      <input type="text" class="login-input" data-gw-an value="${escapeAttr(fexGwBank.atasNama)}" maxlength="${FEX_BANK_PANJANG.atasNama}"
        placeholder="${escapeAttr(tt("Opsional — Pemilik Rekening", "Optional — Account Holder"))}" autocomplete="off" spellcheck="false">
    </label>
    <div class="fex-gw-aksi">
      <button type="button" class="btn-quiet" data-gw-tambah${penuh ? " disabled" : ""}><i class="bi bi-plus-lg" aria-hidden="true"></i> ${escapeHtml(tt("Tambah Rekening", "Add Account"))}</button>
      ${bisaPulih ? `<button type="button" class="btn-quiet" data-gw-pulih><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> ${escapeHtml(tt("Kembalikan Bawaan", "Restore Default"))}</button>` : ""}
      ${bolehSimpan ? `<button type="button" class="btn-quiet fex-gw-simpan" data-gw-simpan${fexBankSibuk ? " disabled" : ""}><i class="bi bi-bookmark-check" aria-hidden="true"></i> ${escapeHtml(tt("Simpan Sebagai Bawaan", "Save As Default"))}</button>` : ""}
    </div>`;
}

// Tanda "Diubah" tanpa menggambar ulang kotak yang sedang diketik
function fexGwTandaiUbah() {
  if (fexGwBank.ubah) return;
  fexGwBank.ubah = true;
  const el = fexGwPanel();
  const sumber = el && el.querySelector(".fex-gw-sumber");
  if (sumber) {
    const [label, jenis] = fexGwLabelSumber();
    sumber.textContent = label;
    sumber.className = `fex-gw-sumber is-${jenis}`;
  }
  const aksi = el && el.querySelector(".fex-gw-aksi");
  if (aksi && !aksi.querySelector("[data-gw-pulih]")) {
    const tambah = aksi.querySelector("[data-gw-tambah]");
    const pulih = document.createElement("button");
    pulih.type = "button";
    pulih.className = "btn-quiet";
    pulih.setAttribute("data-gw-pulih", "");
    pulih.innerHTML = `<i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> ${escapeHtml(tt("Kembalikan Bawaan", "Restore Default"))}`;
    if (tambah) tambah.after(pulih);
    else aksi.prepend(pulih);
  }
}

/* Dipanggil dialog Export (fund-export.js) tiap format, saringan atau
   centangnya berubah: vendor laporan berganti -> panel diisi bawaannya;
   tombol Salin Groupware tampil hanya untuk Format Groupware. */
function fexGwSegarkan() {
  const aktif = fexGwAktif();
  const dialog = document.querySelector("#danaEksporModal .fex-dialog");
  if (dialog) dialog.classList.toggle("is-gw", aktif);
  const kosong = !fexSemua || !fexDipilih().length;
  const grup = document.querySelector("#danaEksporModal .fex-salin-grup");
  if (grup) grup.classList.toggle("d-none", !aktif);
  document.querySelectorAll("#danaEksporModal [data-fex-salin-gw], #danaEksporModal [data-fex-salin-gambar]").forEach((tombol) => (tombol.disabled = kosong));
  const el = fexGwPanel();
  if (!el) return;
  el.classList.toggle("d-none", !aktif);
  if (!aktif) return;
  const vendor = fexGwVendor();
  const kunci = vendor ? vendor.kunci : "";
  if (kunci !== fexGwBank.kunci) {
    if (vendor) fexGwIsiDariBawaan(vendor);
    else Object.assign(fexGwBank, { kunci: "", nama: "", sumber: "", atasNama: "", rekening: [], ubah: false, pakaiManual: false });
    fexGwGambarPanel();
    return;
  }
  /* Dialog baru digambar (Reset, ganti format) atau datanya baru termuat:
     panel digambar dari keadaannya -- ubahan yang belum disimpan tidak hilang. */
  if (el.dataset.gw !== fexGwKeadaan()) {
    fexGwGambarPanel();
    return;
  }
  // Vendor sama, centang invoice berubah: centang rekening mengikuti mata uangnya (bila belum diatur sendiri)
  if (!fexGwBank.pakaiManual) {
    fexGwCentangMataUang();
    el.querySelectorAll("[data-gw-rek]").forEach((baris) => {
      const r = fexGwBank.rekening[Number(baris.dataset.gwRek)];
      if (!r) return;
      baris.classList.toggle("is-lepas", !r.pakai);
      const cb = baris.querySelector("[data-gw-pakai]");
      if (cb) cb.checked = !!r.pakai;
    });
  }
}

/* Bawaan tersimpan dimuat / diperbarui (pengguna lain menyimpan): panel
   yang belum diubah diisi ulang dari bawaan terbaru. */
function fexGwBankBerubah() {
  const el = fexGwPanel();
  if (!el || !fexGwAktif() || !fexGwBank.kunci || fexGwBank.ubah) return;
  fexGwIsiDariBawaan({ kunci: fexGwBank.kunci, nama: fexGwBank.nama });
  fexGwGambarPanel();
}

// Dialog dibuka: panel kosong lagi, bawaan dimuat ulang (simpanan terbaru pengguna lain)
function fexGwDialogDibuka() {
  Object.assign(fexGwBank, { kunci: "", nama: "", sumber: "", atasNama: "", rekening: [], ubah: false, pakaiManual: false });
  return fexBankMuat();
}

// Rekening yang tampil di laporan: dicentang & berisi
const fexGwRekeningLaporan = () => (fexGwBank.kunci ? fexBankRekeningBersih(fexGwBank.rekening.filter((r) => r.pakai)) : []);

/* Salin laporan dalam dua bentuk sekaligus: text/plain = KODE HTML (mode
   HTML editor Groupware, seperti selama ini) dan text/html = laporan jadi
   (bila ditempel di mode biasa). Peramban tanpa ClipboardItem -> kode saja
   (copyToClipboard). Disusun SEBELUM menulis papan klip: Safari menuntut
   penulisannya masih di dalam klik pengguna. */
async function fexGwTulisPapan(html) {
  const papan = typeof navigator !== "undefined" && navigator.clipboard;
  if (papan && typeof papan.write === "function" && typeof ClipboardItem === "function") {
    try {
      await papan.write([
        new ClipboardItem({
          "text/plain": new Blob([html], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" }),
        }),
      ]);
      return true;
    } catch (e) {
      console.warn("Salin dua bentuk gagal, kode HTML saja:", e);
    }
  }
  return copyToClipboard(html);
}

async function fexGwSalin() {
  const hasil = fexDipilih();
  if (!hasil.length) return false;
  const rekening = fexGwRekeningLaporan();
  const profil = typeof authState !== "undefined" && authState && authState.profile;
  const gambar = typeof fexGbGambar === "function" ? fexGbGambar(hasil) : null;
  const html = fexGwLaporanHtml(hasil, {
    rekening,
    atasNama: fexGwBank.kunci ? fexBankTeks(fexGwBank.atasNama, FEX_BANK_PANJANG.atasNama) : "",
    penyusun: profil ? String(profil.full_name || profil.username || "").trim() : "",
    gambar: gambar || false,
  });
  const ok = await fexGwTulisPapan(html);
  const n = hasil.length;
  if (!ok) showToast(tt("Gagal menyalin. Coba lagi.", "Could not copy. Try again."), "danger");
  else if (!rekening.length)
    showToast(tt(
      `Kode HTML Groupware ${n} pengajuan disalin — tanpa rekening pembayaran. Tempel di mode HTML editor Groupware.`,
      `Groupware HTML code for ${n} request${n === 1 ? "" : "s"} copied — without payment accounts. Paste it into the Groupware editor's HTML mode.`), "warning");
  else
    showToast(tt(
      `Kode HTML Groupware ${n} pengajuan disalin. Tempel di mode HTML editor Groupware, lalu lampirkan Excel-nya.`,
      `Groupware HTML code for ${n} request${n === 1 ? "" : "s"} copied. Paste it into the Groupware editor's HTML mode, then attach the Excel.`), "success");
  return ok;
}

/* Gambar tabel Price Details saja: disalin sebagai gambar (image/png) --
   untuk ditempel langsung di Groupware bila editornya membuang gambar di
   dalam kode HTML. Tidak bisa menyalin gambar (peramban lama / izin) ->
   diunduh sebagai PNG. */
async function fexGwSalinGambar() {
  const hasil = fexDipilih();
  if (!hasil.length) return false;
  const gambar = typeof fexGbGambar === "function" ? fexGbGambar(hasil) : null;
  if (!gambar) {
    showToast(tt("Peramban ini tidak bisa membuat gambar tabel.", "This browser cannot draw the table image."), "danger");
    return false;
  }
  const blob = new Promise((ok, gagal) => gambar.kanvas.toBlob((b) => (b ? ok(b) : gagal(new Error("toBlob"))), "image/png"));
  const papan = typeof navigator !== "undefined" && navigator.clipboard;
  if (papan && typeof papan.write === "function" && typeof ClipboardItem === "function") {
    try {
      await papan.write([new ClipboardItem({ "image/png": blob })]);
      showToast(tt(
        "Gambar tabel Price Details disalin. Tempel (Ctrl+V) di Groupware.",
        "Price Details table image copied. Paste it (Ctrl+V) into Groupware."), "success");
      return true;
    } catch (e) {
      console.warn("Gambar tidak bisa disalin, diunduh:", e);
    }
  }
  try {
    const vendor = fexGwNamaVendor(fexDaftarVendor(hasil).length === 1 ? fexDaftarVendor(hasil)[0].nama : "");
    fexSimpanBerkas(await blob, `Price Details${vendor ? ` ${vendor}` : ""}.png`);
    showToast(tt(
      "Gambar tabel Price Details diunduh (peramban ini tidak bisa menyalin gambar).",
      "Price Details table image downloaded (this browser cannot copy images)."), "dark");
    return true;
  } catch (e) {
    console.error(e);
    showToast(tt("Gambar gagal dibuat. Coba lagi.", "The image could not be made. Try again."), "danger");
    return false;
  }
}

async function fexGwSimpanBawaan() {
  if (!fexGwBank.kunci || (typeof requireEdit === "function" && !requireEdit())) return;
  const nama = fexGwBank.nama;
  const tombol = document.querySelector("#fexGwPanel [data-gw-simpan]");
  if (tombol) tombol.disabled = true;
  const kosong = !fexBankRekeningBersih(fexGwBank.rekening).length;
  const ok = await fexBankSimpan(nama, { atasNama: fexGwBank.atasNama, rekening: fexGwBank.rekening });
  const label = fexGwNamaVendor(nama) || nama;
  if (!ok) {
    showToast(tt(
      "Rekening bawaan gagal disimpan. Pastikan migration-report-settings.sql sudah dijalankan.",
      "The default accounts could not be saved. Make sure migration-report-settings.sql has been run."), "danger");
    if (tombol && tombol.isConnected) tombol.disabled = false;
    return;
  }
  showToast(kosong
    ? tt(`Bawaan tersimpan ${label} dihapus.`, `The saved default for ${label} was removed.`)
    : tt(`Rekening ${label} disimpan sebagai bawaan — untuk semua pengguna.`, `${label}'s accounts saved as the default — for every user.`), "dark");
  if (fexGwBank.kunci === fexKunciVendor(nama)) {
    const pakai = fexGwBank.rekening.map((r) => r.pakai);
    const manual = fexGwBank.pakaiManual;
    fexGwIsiDariBawaan({ kunci: fexGwBank.kunci, nama });
    // centang yang diatur sendiri tetap (rekening yang sama, urutan sama)
    if (manual && fexGwBank.rekening.length === pakai.length) {
      fexGwBank.rekening.forEach((r, i) => (r.pakai = pakai[i]));
      fexGwBank.pakaiManual = true;
    }
    fexGwGambarPanel();
  }
}

/* --------------------------- pendengar --------------------------- */

document.addEventListener("click", (e) => {
  const el = e.target && e.target.closest ? e.target : null;
  if (!el || !el.closest("#danaEksporModal")) return;
  if (el.closest("[data-fex-salin-gw]")) {
    fexGwSalin();
    return;
  }
  if (el.closest("[data-fex-salin-gambar]")) {
    fexGwSalinGambar();
    return;
  }
  if (!el.closest("#fexGwPanel")) return;
  if (el.closest("[data-gw-tambah]")) {
    if (fexGwBank.rekening.length >= FEX_BANK_MAKS) return;
    fexGwBank.rekening.push({ bank: "", nomor: "", mataUang: (fexDipilih()[0] || {}).mataUang || "IDR", cabang: "", pakai: true });
    fexGwTandaiUbah();
    fexGwGambarPanel();
    const kotak = document.querySelectorAll("#fexGwPanel [data-gw-isian='bank']");
    if (kotak.length) kotak[kotak.length - 1].focus();
  } else if (el.closest("[data-gw-hapus]")) {
    const baris = el.closest("[data-gw-rek]");
    fexGwBank.rekening.splice(Number(baris.dataset.gwRek), 1);
    fexGwTandaiUbah();
    fexGwGambarPanel();
  } else if (el.closest("[data-gw-pulih]")) {
    fexGwIsiDariBawaan({ kunci: fexGwBank.kunci, nama: fexGwBank.nama });
    fexGwGambarPanel();
  } else if (el.closest("[data-gw-simpan]")) {
    fexGwSimpanBawaan();
  }
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (!el || !el.closest || !el.closest("#fexGwPanel")) return;
  if (el.matches("[data-gw-an]")) {
    fexGwBank.atasNama = el.value;
    fexGwTandaiUbah();
    return;
  }
  const kunci = el.dataset.gwIsian;
  const baris = el.closest("[data-gw-rek]");
  const r = baris && fexGwBank.rekening[Number(baris.dataset.gwRek)];
  if (!kunci || !r) return;
  r[kunci] = kunci === "mataUang" ? fexBankMataUang(el.value) : el.value;
  fexGwTandaiUbah();
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (!el || !el.closest || !el.closest("#fexGwPanel")) return;
  const baris = el.closest("[data-gw-rek]");
  const r = baris && fexGwBank.rekening[Number(baris.dataset.gwRek)];
  if (!r) return;
  if (el.matches("[data-gw-pakai]")) {
    // centang diatur sendiri: tidak lagi mengikuti mata uang invoice (bukan ubahan bawaan)
    r.pakai = el.checked;
    fexGwBank.pakaiManual = true;
    baris.classList.toggle("is-lepas", !el.checked);
  } else if (el.dataset.gwIsian === "mataUang") {
    r.mataUang = fexBankMataUang(el.value);
    fexGwTandaiUbah();
  }
});
