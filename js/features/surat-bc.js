"use strict";

/* ==================================================================
   SURAT UNTUK BEA CUKAI -- tab Surat, halaman Nomor Dokumen

   LIMA JENIS (kelompok "Surat Bea Cukai" di Jenis Surat; nilai yang
   tersimpan bahasa Inggris, nama tampilnya di SURAT_BC_NAMA):
     Power of Attorney for Customs Declaration (TAMPIL "Customs Declaration" /
     "Pemberitahuan Pabean" sejak 19 Des 2026; nilai tersimpannya tetap)
       -> Surat Kuasa Pengajuan Pemberitahuan Pabean (kepada PPJK).
          Bawaannya DISERTAI Surat Pernyataan Keabsahan Invoice di halaman
          berikutnya -- satu dokumen, seperti berkas contoh pengguna
          (isian sertaKeabsahan, "tidak" = Surat Kuasa saja) -- DAN Surat
          Pernyataan Nilai Asuransi (isian sertaAsuransi, bawaan "ya";
          kosong = tidak; dulu hanya kiriman CIF / CIP), jadi sekali buat.
          Nilai CFR = total amount invoice + freight (suratNilaiCfr).
     Statement of Invoice Validity
       -> Surat Pernyataan Keabsahan Invoice, berdiri sendiri.
     Statement of Insurance Value
       -> Surat Pernyataan Nilai Asuransi, berdiri sendiri: nilai asuransi
          PIB = 0,5% Nilai CFR (kiriman CIF / CIP).
     Certificate of Function and Use of Goods
       -> Surat Keterangan Fungsi Barang: data kiriman, tabel nama &
          fungsi barang, lampiran foto.
     Certificate of No Proof of Payment
       -> Surat Pernyataan Tanpa Bukti Bayar (bentuk lama, tidak berubah).
     Temporary Export Application
       -> Permohonan Temporary Export: TIGA surat satu pengajuan (satu
          nomor), dari jadwal EXPORT yang ditautkan lewat AWB-nya --
          Surat Permohonan Ekspor Sementara untuk Diimpor Kembali (kepada
          Kepala KPU Bea dan Cukai), Surat Kuasa pelaksanaan pengurusan
          dokumen & barang ekspor sementara (kepada PPJK, nomor yang sama)
          dan Surat Pernyataan barang milik sendiri tanpa transaksi jual
          beli. Berkas contoh pengguna (Des 2026); tata letaknya dirapikan,
          tanda tangan tunggal di KANAN seperti surat lain.
   Isi Surat Kuasa, Keabsahan Invoice, Nilai Asuransi & Fungsi Barang
   mengikuti berkas contoh pengguna (Des 2026):
   SELURUH informasinya sama, tata letaknya dirapikan (salah ketik di
   kalimat bakunya dibetulkan; nomor surat hanya pada Surat Kuasa dan
   Tanpa Bukti Bayar, seperti contohnya).

   DATA DARI JADWAL IMPOR YANG DITAUTKAN. Kotak "Jadwal Impor Ditautkan"
   bekerja seperti "Jadwal Export Ditautkan" di Invoice (saran 5 jadwal
   terbaru, saran-jadwal.js; id jadwalnya di payload.shipmentId).
   Memilih jadwal mengisi nomor aju, MAWB/HAWB + tanggalnya, invoice
   (bisa lebih dari satu), nilai, penerbit invoice, barang, koli & berat,
   flight & tanggal, POL/POD, negara asal, kantor bea cukai, dan PPJK.
   Isian yang sudah diubah pengguna tidak ditimpa saat jadwal ditukar
   (suratIsianOtomatis); daftar invoice & barang diganti selama masih
   sama dengan yang diisikan mesin. "Ambil Ulang dari Jadwal" menimpa
   semuanya -- fungsi barang yang sudah diketik tetap menempel ke barang
   bernama sama.

   DAFTAR YANG BISA DITAMBAH / DIKURANGI: invoice, barang & fungsinya,
   lampiran foto (keterangan + foto, urutannya bisa diubah), dan daftar
   PPJK tersimpan (report_settings SURAT_PPJK_KUNCI, untuk semua
   pengguna; PPJK yang dipakai Surat Kuasa yang terbit ikut diingat).

   FOTO TIDAK MASUK DATABASE -- lihat surat-bc-foto.js.

   SATU ISI UNTUK CETAK & WORD. suratBlokSurat(row) menyusun isi surat
   sebagai daftar BLOK (judul, paragraf, daftar "label : isi", butir
   bernomor, tabel fungsi barang, foto, tanda tangan); cetak HTML
   (suratBcHtml, di sini) dan Word (surat-bc-word.js) sama-sama menggambar
   blok yang sama, jadi keduanya tidak mungkin berbeda isi.
================================================================== */

const SURAT_BC_KUASA = "Power of Attorney for Customs Declaration";
const SURAT_BC_KEABSAHAN = "Statement of Invoice Validity";
const SURAT_BC_ASURANSI = "Statement of Insurance Value";
const SURAT_BC_FUNGSI = "Certificate of Function and Use of Goods";
const SURAT_BC_TANPA_BAYAR = "Certificate of No Proof of Payment";
const SURAT_BC_TEMP_EKSPOR = "Temporary Export Application";
const SURAT_BC_JENIS = [SURAT_BC_KUASA, SURAT_BC_KEABSAHAN, SURAT_BC_ASURANSI, SURAT_BC_FUNGSI, SURAT_BC_TANPA_BAYAR, SURAT_BC_TEMP_EKSPOR];

// Nama tiap jenis: tampilan Indonesia / Inggris, dan nama pendek untuk nama berkas
const SURAT_BC_NAMA = {
  /* "Customs Declaration" (19 Des 2026; dulu "Power of Attorney for Customs Declaration" -- nilai tersimpannya TETAP
     itu): satu pengajuan = Surat Kuasa + Pernyataan Keabsahan Invoice + Pernyataan Nilai Asuransi (bawaan disertakan) */
  [SURAT_BC_KUASA]: { id: "Pemberitahuan Pabean", en: "Customs Declaration", pendek: "Pemberitahuan Pabean", pendekEn: "Customs Declaration" },
  [SURAT_BC_KEABSAHAN]: { id: "Surat Pernyataan Keabsahan Invoice", en: "Statement of Invoice Validity", pendek: "Pernyataan Keabsahan Invoice", pendekEn: "Invoice Validity" },
  [SURAT_BC_ASURANSI]: { id: "Surat Pernyataan Nilai Asuransi", en: "Statement of Insurance Value", pendek: "Nilai Asuransi", pendekEn: "Insurance Value" },
  [SURAT_BC_FUNGSI]: { id: "Surat Keterangan Fungsi Barang", en: "Certificate of Function and Use of Goods", pendek: "Fungsi Barang", pendekEn: "Function of Goods" },
  [SURAT_BC_TANPA_BAYAR]: { id: "Surat Pernyataan Tanpa Bukti Bayar", en: "Certificate of No Proof of Payment", pendek: "Tanpa Bukti Bayar", pendekEn: "No Proof of Payment" },
  [SURAT_BC_TEMP_EKSPOR]: { id: "Permohonan Temporary Export", en: "Temporary Export Application", pendek: "Temporary Export", pendekEn: "Temporary Export" },
};
const suratNamaJenis = (jenis) => {
  const n = SURAT_BC_NAMA[jenis];
  return n ? tt(n.id, n.en) : String(jenis || "");
};
const suratJenisBc = (jenis) => SURAT_BC_JENIS.indexOf(jenis) >= 0;

/* Perusahaan pemberi kuasa / yang membuat pernyataan -- bawaan isian
   Perusahaan di form (nilai HTML-nya sama), dipakai juga surat lama
   yang tersimpan sebelum isian itu ada. */
const SURAT_BC_PERUSAHAAN = {
  nama: "PT DYNAMIC DESIGN INDONESIA",
  alamat: "Jl. Mayjend Sutoyo No. 1, Desa/Kelurahan Pabedilan Kulon, Kec. Pabedilan, Kab. Cirebon, Provinsi Jawa Barat 45193",
  npwp: "0656.3197.7906.1000",
  nib: "0607220070822",
  telp: "0231-8886161",
  kota: "Cirebon",
};

// Penanda tangan bawaan tiap jenis (Surat Kuasa, Keabsahan & Nilai Asuransi: direktur; lainnya: Shin Na Ra)
const SURAT_BC_BAWAAN = {
  [SURAT_BC_KUASA]: { signer: "Jeon Jeongho", signerTitle: "Direktur" },
  [SURAT_BC_KEABSAHAN]: { signer: "Jeon Jeongho", signerTitle: "Direktur" },
  [SURAT_BC_ASURANSI]: { signer: "Jeon Jeongho", signerTitle: "Direktur" },
  [SURAT_BC_FUNGSI]: { signer: "Shin Na Ra", signerTitle: "Chief Marketing Officer" },
  [SURAT_BC_TANPA_BAYAR]: { signer: "Shin Na Ra", signerTitle: "Chief Marketing Officer" },
  // Permohonan Temporary Export: direktur di berkas contohnya
  [SURAT_BC_TEMP_EKSPOR]: { signer: "Park Youngho", signerTitle: "Direktur" },
};

// Kantor bea cukai yang dirujuk Surat Fungsi Barang ("Menunjuk surat ...")
const SURAT_BC_KANTOR = {
  soetta: "Kantor Pelayanan Utama Bea dan Cukai Tipe C Soekarno-Hatta",
  priok: "Kantor Pelayanan Utama Bea dan Cukai Tipe A Tanjung Priok",
};
// Surat Pernyataan Keabsahan Invoice & Nilai Asuransi ditujukan ke sini (riwayat & pencarian)
const SURAT_BC_DJBC = "Direktorat Jenderal Bea dan Cukai";

/* TATA LETAK SURAT (cetak & Word sama):
   - tepi kertas formal A4: kiri 30 mm, kanan 25 mm, bawah 25 mm; kop
     15 mm dari tepi atas, isi surat mulai ±2 baris di bawah garis kop;
   - blok tanda tangan sejauh mungkin ke KANAN: baris terlebarnya
     (biasanya kota & tanggal) berakhir di tepi kanan isi, sejajar
     paragraf di atasnya, tanpa terbungkus; semua barisnya RATA KIRI
     satu garis dengan kota & tanggal -- salam penutup, nama, jabatan.
     Ruang di atas nama cukup untuk meterai tempel 10.000 (21 x 28,95
     mm) beserta tanda tangan di atasnya. Tidak muat di halaman itu ->
     pindah ke halaman berikutnya bersama paragraf penutupnya. */
const SURAT_TEPI = { atas: 15, kanan: 25, bawah: 25, kiri: 30 }; // mm
const SURAT_RUANG_METERAI = 32; // mm, di atas nama penanda tangan

/* Jenis berkas foto lampiran yang ditawarkan pemilih berkas. Ditulis satu
   per satu (bukan "image/" + bintang): iPhone lalu mengubah foto HEIC
   menjadi JPEG sendiri saat dipilih. */
const SURAT_FOTO_TERIMA = "image/jpeg,image/png,image/webp,image/gif,image/bmp";

/* Nilai asuransi PIB yang dinyatakan Surat Pernyataan Nilai Asuransi:
   persen dari Nilai CFR (Cost and Freight), seperti kalimat suratnya. */
const SURAT_ASURANSI_PERSEN = 0.5;

function suratPerihalBawaan(jenis) {
  if (jenis === SURAT_BC_KUASA) return "Kuasa Pengajuan Pemberitahuan Pabean";
  if (jenis === SURAT_BC_KEABSAHAN) return "Pernyataan Keabsahan Invoice";
  if (jenis === SURAT_BC_ASURANSI) return "Pernyataan Nilai Asuransi";
  if (jenis === SURAT_BC_TANPA_BAYAR) return "Pernyataan Tanpa Bukti Bayar";
  if (jenis === SURAT_BC_FUNGSI) return "Keterangan Fungsi Barang";
  if (jenis === SURAT_BC_TEMP_EKSPOR) return "Permohonan Ekspor Sementara untuk Diimpor Kembali";
  return "";
}

/* PERMOHONAN TEMPORARY EXPORT: bawaan isian yang tidak ada di jadwal
   (nilainya juga tertulis di form, index.html) -- surat yang tersimpan
   tanpa isian itu tercetak dengan bawaan ini. */
const SURAT_TE_BAWAAN = {
  jangka: "3 (tiga) bulan",
  lokasi: "Cirebon, Indonesia",
  keperluan: "perbaikan/repair",
  alasan: "di Indonesia tidak tersedia layanan perbaikan untuk alat tersebut di atas",
};
// Isian Temporary Export yang diisi dari jadwal export (selama belum diubah pengguna)
const SURAT_TE_ISIAN = ["nilaiBarang", "teKoli", "teBerat", "teTujuan"];

/* ------------------------------------------------------------------
   FORMAT TEKS
------------------------------------------------------------------ */
const SURAT_BC_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/* "2026-09-03" -> "03 September 2026" */
function suratTanggalPanjang(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]} ${SURAT_BC_BULAN[Number(m[2]) - 1]} ${m[1]}` : String(iso || "");
}

/* Tanggal dokumen di surat: "2026-12-13" -> "13-12-2026" (seperti contoh); teks lain apa adanya */
function suratTglDok(iso) {
  const s = String(iso || "").trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : s;
}
// "No / Tgl" -- bagian yang kosong dilewati
const suratNoTgl = (no, tgl) => [String(no || "").trim(), suratTglDok(tgl)].filter(Boolean).join(" / ");

// Teks bebas jadwal: "-" / "—" = kosong
const suratBersih = (v) => {
  const s = String(v == null ? "" : v).replace(/\s+/g, " ").trim();
  return s === "-" || s === "—" ? "" : s;
};

/* Kode negara ISO -> nama negara dalam bahasa Indonesia, kapital */
function suratNamaNegara(kode) {
  const k = String(kode || "").toUpperCase();
  if (!k) return "";
  const tetap = { KR: "KOREA SELATAN", CN: "TIONGKOK", TW: "TAIWAN", JP: "JEPANG", US: "AMERIKA SERIKAT", CZ: "REPUBLIK CEKO" };
  if (tetap[k]) return tetap[k];
  try {
    const n = new Intl.DisplayNames(["id"], { type: "region" }).of(k);
    if (n && n !== k) return n.toUpperCase();
  } catch (e) {
    /* peramban tanpa Intl.DisplayNames: pakai kodenya */
  }
  return k;
}

const suratAngka = (n) => angkaLokal(n, "en-US", { maximumFractionDigits: 2 });
// Uang: bulat tanpa desimal ("USD 8,510"), bersen dua desimal ("USD 9,760.50")
const suratUang = (n) => angkaLokal(n, "en-US", Math.round(Number(n) * 100) % 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });

/* "USD 13,120" -> { valuta: "USD", angka: 13120 }. Koma ribuan & titik
   desimal seperti angka di seluruh aplikasi; "13.120,50" (koma desimal
   di akhir) dan "65,6" juga terbaca. Bukan nilai -> null. */
function suratUraiNilai(teks) {
  const m = String(teks || "").trim().toUpperCase().match(/^([A-Z]{3})?\s*(\d[\d.,\s]*?)\s*([A-Z]{3})?$/);
  if (!m) return null;
  let a = m[2].replace(/\s+/g, "");
  const titik = a.lastIndexOf(".");
  const koma = a.lastIndexOf(",");
  if (koma > titik && titik >= 0) a = a.replace(/\./g, "").replace(",", ".");
  else if (koma > titik && /,\d{1,2}$/.test(a) && (a.match(/,/g) || []).length === 1) a = a.replace(",", ".");
  else a = a.replace(/,/g, "");
  if ((a.match(/\./g) || []).length > 1) a = a.replace(/\./g, "");
  const angka = Number(a);
  return isFinite(angka) ? { valuta: m[1] || m[3] || "", angka } : null;
}

/* Nilai Asuransi = 0,5% Nilai CFR, dibulatkan ke sen: "USD 13,120" ->
   "USD 65.60". Nilai CFR yang tidak terbaca -> "". */
function suratHitungAsuransi(cfr) {
  const n = suratUraiNilai(cfr);
  if (!n || !(n.angka > 0)) return "";
  const nilai = Math.round(n.angka * SURAT_ASURANSI_PERSEN) / 100;
  return `${n.valuta ? n.valuta + " " : ""}${angkaLokal(nilai, "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/* Huruf kapital barang -> keterangan foto ("SPRING PLUG" -> "Spring Plug",
   "MASTER MODEL HP72 215/70R16" -> "Master Model HP72 215/70R16"): kata
   berangka dibiarkan, seperti contoh "2.1 Spring Plug". */
function suratKetFoto(nama) {
  return String(nama || "")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((w) => (/\d/.test(w) || w.length <= 1 ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(" ");
}

/* Pelabuhan POL / POD: kiriman udara kode IATA ("ICN / CGK", seperti
   contoh), kiriman laut UN/LOCODE ("KRPUS / IDTPP"). */
function suratKodePelabuhan(raw, moda) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (moda === "udara") return (typeof resolvePortCode === "function" && resolvePortCode(s)) || s;
  return (typeof portCodeLabel === "function" && portCodeLabel(s)) || s;
}

/* Kantor bea cukai kiriman: Kantor Pabean di Data PIB, lalu pelabuhan
   tujuannya, lalu modanya (udara = Soekarno-Hatta, laut = Tanjung Priok). */
function suratKantorBc(s) {
  const kode = String(((s && s.dataPabean) || {}).kodeKantor || "");
  if (kode === "040300") return SURAT_BC_KANTOR.priok;
  if (kode === "050100") return SURAT_BC_KANTOR.soetta;
  const tujuan = kunciAlnum(s && s.destination);
  if (/CGK/.test(tujuan)) return SURAT_BC_KANTOR.soetta;
  if (/TPP|PRI/.test(tujuan)) return SURAT_BC_KANTOR.priok;
  return s && s.transport === "laut" ? SURAT_BC_KANTOR.priok : SURAT_BC_KANTOR.soetta;
}

/* ------------------------------------------------------------------
   DATA DARI JADWAL IMPOR
------------------------------------------------------------------ */

/* Daftar barang unik (per nama yang ditampilkan, itemDisplayName) sebuah jadwal */
function suratBarangUnik(s) {
  const peta = new Map();
  ((s && s.items) || []).forEach((it) => {
    const nama = itemDisplayName(it);
    if (!nama) return;
    const k = nama.toUpperCase();
    if (!peta.has(k)) peta.set(k, { nama, hs: String(it.hsCode || "").trim(), fungsi: "" });
  });
  return [...peta.values()];
}

// Invoice jadwal: daftar dokInvoice (dua invoice atau lebih), atau kolom lamanya
function suratInvoiceJadwal(s) {
  const dok = Array.isArray(s && s.dokInvoice) && s.dokInvoice.length
    ? s.dokInvoice
    : typeof dokInvoiceDariKolomLama === "function"
      ? dokInvoiceDariKolomLama(s && s.invoice, s && s.invoiceDate, "", "")
      : [{ nomor: s && s.invoice, tanggal: s && s.invoiceDate }];
  return dok
    .map((d) => ({ nomor: suratBersih(d && d.nomor), tanggal: String((d && d.tanggal) || "").slice(0, 10) }))
    .filter((d) => d.nomor || d.tanggal);
}

/* Negara asal: kode negara asal per barang (CEISA) bila ada, selain itu
   negara pelabuhan asal. */
function suratNegaraAsalJadwal(s) {
  const kode = [...new Set(((s && s.items) || []).map((it) => String(it.negaraAsal || "").trim().toUpperCase()).filter(Boolean))];
  const daftar = kode.length ? kode : [typeof resolvePortCountry === "function" ? resolvePortCountry(s && s.origin) : ""].filter(Boolean);
  return daftar.map(suratNamaNegara).join(", ");
}

/* Tanggal PIB: tahap PIB terdaftar yang tercatat di jadwal, selain itu
   tanggal di nomor ajunya -- sama dengan bawaan tahap PIB (doc-steps.js). */
function suratTanggalPibJadwal(s) {
  const pib = typeof docProgressOf === "function" ? docProgressOf(s).pib : null;
  if (pib && !pib.skipped && !pib.draft && pib.date) return String(pib.date).slice(0, 10);
  return typeof tanggalDariAju === "function" ? tanggalDariAju(s && s.noAju) : "";
}

/* NILAI CFR (Cost and Freight) Pernyataan Nilai Asuransi = TOTAL AMOUNT
   INVOICE + FREIGHT jadwal (19 Des 2026; dulu nilai invoice saja). Invoice
   yang sudah memuat ongkos angkut (CFR, CPT, DAP, DDP, ...) tidak ditambah
   lagi; CIF / CIP dikurangi asuransinya. */
const SURAT_INCOTERM_BERONGKOS = ["CFR", "CNF", "C&F", "CPT", "CIF", "CIP", "DAP", "DPU", "DAT", "DDP", "DDU"];
function suratNilaiCfr(s, nilaiInvoice) {
  const nilai = Number(nilaiInvoice) || 0;
  if (!(nilai > 0)) return 0;
  const angka = (v) => (typeof parseLooseNumber === "function" ? parseLooseNumber(v) : Number(v)) || 0;
  const inc = String((s && s.incoterm) || "").trim().toUpperCase();
  if (inc === "CIF" || inc === "CIP") return Math.round((nilai - angka(s && s.asuransi)) * 100) / 100;
  if (SURAT_INCOTERM_BERONGKOS.indexOf(inc) >= 0) return nilai;
  return Math.round((nilai + angka(s && s.freight)) * 100) / 100;
}

/* Data surat dari satu jadwal impor */
function suratDataDariJadwal(s) {
  const calc = typeof computeCustoms === "function" ? computeCustoms(s) : { totalBruto: 0, totalUSD: 0 };
  const bruto = Number(calc.totalBruto) || 0;
  const nilai = Number(calc.totalUSD) || 0;
  const dp = (s && s.dataPabean) || {};
  const pihak = dp.pihak || {};
  const valuta = String(dp.valuta || "USD").trim().toUpperCase() || "USD";
  const barang = suratBarangUnik(s);
  const moda = s && s.transport === "laut" ? "laut" : "udara";
  const invoiceList = suratInvoiceJadwal(s);
  const tiba = effectiveEta(s);
  const ppjk = pihak.ppjk || {};
  return {
    noAju: suratBersih(s.noAju),
    invoiceList,
    invoiceRef: invoiceList.map((d) => suratNoTgl(d.nomor, d.tanggal)).join("; "),
    // Nama Penerbit Invoice = penjual di Data PIB, atau shipper jadwal
    shipper: suratBersih((pihak.penjual || {}).nama) || suratBersih(s.party),
    consignee: suratBersih((pihak.importir || {}).nama) || SURAT_BC_PERUSAHAAN.nama,
    awb: [s.masterBL, s.houseBL].map(suratBersih).filter(Boolean).join(" / "),
    mawbNo: suratBersih(s.masterBL),
    mawbTgl: String(s.masterBLDate || "").slice(0, 10),
    hawbNo: suratBersih(s.houseBL),
    hawbTgl: String(s.houseBLDate || "").slice(0, 10),
    koliBerat: [suratBersih(s.package), bruto ? `${suratAngka(bruto)} KGS` : ""].filter(Boolean).join(" / "),
    namaBarang: barang.map((b) => b.nama).join(", "),
    negaraAsal: suratNegaraAsalJadwal(s),
    // Surat Tanpa Bukti Bayar: pengangkut & tanggal TIBA yang berlaku (revisi delay bila ada)
    flightTiba: [carrierNameFromShipment(s), tiba ? suratTanggalPanjang(tiba) : ""].filter(Boolean).join(" / "),
    // Surat Fungsi Barang: Flight / Date = No Flight (laut: kapal + voyage) & tanggal berangkat
    angkut: typeof carrierVesselFlight === "function" ? carrierVesselFlight(s) : carrierNameFromShipment(s),
    angkutTgl: String(effectiveEtd(s) || s.masterBLDate || "").slice(0, 10),
    pol: suratKodePelabuhan(s.origin, moda),
    pod: suratKodePelabuhan(s.destination, moda),
    nilaiBarang: nilai ? `${valuta} ${suratAngka(nilai)}` : "",
    // Pernyataan Nilai Asuransi: Nilai CFR = total invoice + freight (suratNilaiCfr), Tanggal PIB.
    // Customs Declaration menyertakannya secara bawaan (isian sertaAsuransi di form, bukan dari jadwal)
    nilaiCfr: suratNilaiCfr(s, nilai) ? `${valuta} ${suratUang(suratNilaiCfr(s, nilai))}` : "",
    tglPib: suratTanggalPibJadwal(s),
    recipient: suratKantorBc(s),
    moda,
    barang,
    ppjk: { nama: suratBersih(ppjk.nama), npwp: suratBersih(ppjk.npwp), alamat: suratBersih(ppjk.alamat) },
    forwarder: suratBersih(s.forwarder),
  };
}

/* ------------------------------------------------------------------
   DATA DARI JADWAL EXPORT (Permohonan Temporary Export)
------------------------------------------------------------------ */
// "KOREA SELATAN" -> "Korea Selatan" (nama negara di kalimat surat)
const suratKataJudul = (teks) =>
  String(teks || "")
    .toLowerCase()
    .replace(/(^|[\s(/-])([a-z])/g, (m, a, b) => a + b.toUpperCase());

/* Kantor bea cukai kiriman EKSPOR: Kantor Pabean di Data PEB, lalu
   pelabuhan MUAT-nya (asal), lalu modanya (udara = Soekarno-Hatta). */
function suratKantorEkspor(s) {
  const kode = String(((s && s.dataPabean) || {}).kodeKantor || "");
  if (kode === "040300") return SURAT_BC_KANTOR.priok;
  if (kode === "050100") return SURAT_BC_KANTOR.soetta;
  const asal = kunciAlnum(s && s.origin);
  if (/CGK/.test(asal)) return SURAT_BC_KANTOR.soetta;
  if (/TPP|PRI/.test(asal)) return SURAT_BC_KANTOR.priok;
  return s && s.transport === "laut" ? SURAT_BC_KANTOR.priok : SURAT_BC_KANTOR.soetta;
}

function suratCariJadwalEkspor(id) {
  if (!id || typeof data === "undefined" || !data) return null;
  return (data.export || []).find((s) => String(s.id) === String(id)) || null;
}

/* Data Permohonan Temporary Export dari satu jadwal export: invoice,
   nilai, koli, berat, negara tujuan, kantor, barang (nama & jumlah --
   nomor seri diketik), PPJK. */
function suratDataDariJadwalEkspor(s) {
  const calc = typeof computeCustoms === "function" ? computeCustoms(s) : { totalBruto: 0, totalUSD: 0 };
  const bruto = Number(calc.totalBruto) || 0;
  const nilai = Number(calc.totalUSD) || 0;
  const dp = (s && s.dataPabean) || {};
  const valuta = String(dp.valuta || "USD").trim().toUpperCase() || "USD";
  const negara = typeof resolvePortCountry === "function" ? resolvePortCountry(s && s.destination) : "";
  const ppjk = (dp.pihak || {}).ppjk || {};
  const barang = ((s && s.items) || [])
    .map((it) => ({
      nama: itemDisplayName(it),
      sn: "",
      jumlah: [Number(it.qty) ? suratAngka(Number(it.qty)) : "", suratBersih(it.satuan).toUpperCase()].filter(Boolean).join(" "),
    }))
    .filter((b) => b.nama);
  return {
    invoiceList: suratInvoiceJadwal(s),
    nilaiBarang: nilai ? `${valuta} ${suratAngka(nilai)}` : "",
    teKoli: suratBersih(s && s.package),
    teBerat: bruto ? `${suratAngka(bruto)} KG` : "",
    teTujuan: negara ? suratKataJudul(suratNamaNegara(negara)) : "",
    recipient: suratKantorEkspor(s),
    barangTemp: barang,
    ppjk: { nama: suratBersih(ppjk.nama), npwp: suratBersih(ppjk.npwp), alamat: suratBersih(ppjk.alamat) },
    forwarder: suratBersih(s && s.forwarder),
  };
}

function suratCariJadwal(id) {
  if (!id || typeof data === "undefined" || !data) return null;
  return (data.import || []).find((s) => String(s.id) === String(id)) || null;
}
function suratCariJadwalAju(aju) {
  const k = kunciAlnum(aju);
  if (!k || typeof data === "undefined" || !data) return null;
  return (data.import || []).find((s) => kunciAlnum(s.noAju) === k) || null;
}

/* Nomor Aju yang diketik / ditempel sebelum jadwalnya ditautkan: jadwal
   impor ber-Nomor Aju sama (dicari tanpa tanda hubung) ikut ditautkan
   lewat kotak Jadwal Impor, jadi isiannya terisi seperti dipilih dari
   daftar. Jadwal yang sudah ditautkan tidak diganti. */
function suratTautkanDariAju(panel, aju) {
  const pick = panel && panel.querySelector("#dnSuratShipmentPick");
  const cari = panel && panel.querySelector("#dnSuratShipmentSearch");
  if (!pick || !cari || pick.value) return false;
  const s = suratCariJadwalAju(aju);
  const label = s && typeof dnLabelPerIdImpor !== "undefined" ? dnLabelPerIdImpor.get(String(s.id)) : "";
  if (!label) return false;
  // Nomor yang sama: ditulis seperti di jadwalnya (bertanda hubung) dan ikut jadwal itu
  const kotakAju = panel.querySelector('[data-dn="noAju"]');
  if (kotakAju && s.noAju) {
    kotakAju.value = s.noAju;
    suratIsianOtomatis.noAju = s.noAju;
  }
  cari.value = label;
  cari.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

/* ------------------------------------------------------------------
   DAFTAR PPJK TERSIMPAN (Surat Kuasa)

   report_settings SURAT_PPJK_KUNCI = { ppjk: [{ nama, npwp, pimpinan,
   alamat, telp }] }. Selama belum pernah disimpan, daftarnya bawaan
   (PPJK di berkas contoh). Memilih PPJK mengisi NPWP, pimpinan, alamat
   & telepon; "+ Tambah PPJK baru…" menambah nama baru; tombol tong
   sampah membuangnya dari daftar. Surat Kuasa yang terbit / disimpan
   memperbarui data PPJK-nya (suratPpjkIngat).
------------------------------------------------------------------ */
const SURAT_PPJK_KUNCI = "surat-ppjk";
const SURAT_PPJK_BARU = "__ppjk_baru__";
const SURAT_PPJK_ISIAN = { npwp: "ppjkNpwp", pimpinan: "ppjkPimpinan", alamat: "ppjkAlamat", telp: "ppjkTelp" };
const SURAT_PPJK_BAWAAN = [
  {
    nama: "PT. Prime Freight Indonesia",
    npwp: "02.869.871.0-402.000",
    pimpinan: "Kokok Kusnandar",
    alamat: "GEDUNG MENARA GLOBAL LT. 8 SUITE C&D\nJL. JEND. GATOT SUBROTO KAV. 27, KUNINGAN\nTIMUR SETIABUDI, JAKARTA SELATAN,\nDKI JAKARTA, 12950",
    telp: "021.526 5515 / 021. 526 52666",
  },
  // PPJK di berkas contoh Permohonan Temporary Export
  {
    nama: "PANCA ANDRI LOGISTIK",
    npwp: "0215616590402000",
    pimpinan: "Fauzan Andri",
    alamat: "JL. KOMPLEK LDII GG. IV NO. 354 RT.005 RW.007,\nNEGLASARI, NEGLASARI, KOTA TANGERANG, BANTEN",
    telp: "0811861974",
  },
];
let suratPpjkTersimpan = null; // null = belum pernah tersimpan di database: bawaan

const suratPpjkRapi = (p) => ({
  nama: pilihanRapikan(p && p.nama),
  npwp: String((p && p.npwp) || "").trim(),
  pimpinan: String((p && p.pimpinan) || "").trim(),
  alamat: String((p && p.alamat) || "").replace(/\r\n/g, "\n").trim(),
  telp: String((p && p.telp) || "").trim(),
});
const suratPpjkDaftar = () => (suratPpjkTersimpan || SURAT_PPJK_BAWAAN).map(suratPpjkRapi).filter((p) => pilihanKunci(p.nama));
function suratPpjkCari(nama) {
  const k = pilihanKunci(nama);
  return (k && suratPpjkDaftar().find((p) => pilihanKunci(p.nama) === k)) || null;
}
// PPJK yang namanya memuat kata pertama nama forwarder jadwal ("WIDE" -> "PT. Wide Logistics")
function suratPpjkDariForwarder(forwarder) {
  const kata = (teks) =>
    String(teks || "")
      .toUpperCase()
      .replace(/[^A-Z0-9 ]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3 && ["PT", "CV", "TBK", "THE"].indexOf(w) < 0);
  const kunci = kata(forwarder)[0];
  return (kunci && suratPpjkDaftar().find((p) => kata(p.nama).indexOf(kunci) >= 0)) || null;
}

const suratPanel = () => (typeof docNumPanelEl === "function" ? docNumPanelEl("letter") : document.querySelector('[data-docnum-panel="letter"]'));
const suratPpjkKotak = () => {
  const p = suratPanel();
  return p ? p.querySelector('[data-dn="ppjkNama"]') : null;
};

function suratPpjkGambar() {
  const kotak = suratPpjkKotak();
  if (!kotak || typeof pilihanGambar !== "function") return;
  pilihanGambar(kotak, suratPpjkDaftar().map((p) => p.nama), {
    kosong: tt("— pilih PPJK —", "— choose a PPJK —"),
    tambah: tt("+ Tambah PPJK baru…", "+ Add a new PPJK…"),
    sentinel: SURAT_PPJK_BARU,
  });
  suratPpjkSegarkanHapus();
}

// Tombol buang hanya untuk PPJK yang ada di daftar
function suratPpjkSegarkanHapus() {
  const tombol = document.getElementById("btnSuratPpjkHapus");
  const kotak = suratPpjkKotak();
  if (tombol) tombol.disabled = !(kotak && suratPpjkCari(kotak.value));
}

async function suratPpjkBaca() {
  const { data: baris, error } = await supabaseClient.from("report_settings").select("key, value").eq("key", SURAT_PPJK_KUNCI).maybeSingle();
  if (error) throw error;
  if (!baris || !baris.value || !Array.isArray(baris.value.ppjk)) return null;
  return baris.value.ppjk.map(suratPpjkRapi).filter((p) => pilihanKunci(p.nama));
}

// Dibaca tiap halaman Nomor Dokumen dibuka & saat pengguna lain mengubahnya (realtime)
async function suratPpjkMuat() {
  try {
    if (typeof supabaseClient !== "undefined" && supabaseClient) {
      const daftar = await suratPpjkBaca();
      if (daftar) suratPpjkTersimpan = daftar;
    }
  } catch (e) {
    console.warn("Daftar PPJK surat tidak termuat:", e);
  }
  suratPpjkGambar();
}

async function suratPpjkTulis(daftar) {
  const { error } = await supabaseClient.from("report_settings").upsert({
    key: SURAT_PPJK_KUNCI,
    value: { ppjk: daftar },
    updated_by: typeof authState !== "undefined" && authState && authState.user ? authState.user.id : null,
  });
  if (error) throw error;
  suratPpjkTersimpan = daftar;
}

/* Menyimpan / memperbarui satu PPJK: dibaca ulang dulu lalu digabung,
   supaya PPJK yang baru ditambahkan pengguna lain tidak tertimpa. */
async function suratPpjkSimpan(entri, opsi) {
  const baru = suratPpjkRapi(entri);
  const k = pilihanKunci(baru.nama);
  if (!k) return false;
  try {
    const daftar = (await suratPpjkBaca()) || suratPpjkDaftar();
    const i = daftar.findIndex((p) => pilihanKunci(p.nama) === k);
    if (i >= 0) {
      // Isian kosong tidak menghapus data PPJK yang sudah tersimpan
      Object.keys(SURAT_PPJK_ISIAN).forEach((f) => {
        if (!baru[f]) baru[f] = daftar[i][f];
      });
      baru.nama = daftar[i].nama;
      if (JSON.stringify(daftar[i]) === JSON.stringify(baru)) {
        suratPpjkTersimpan = daftar;
        return true;
      }
      daftar[i] = baru;
    } else daftar.push(baru);
    await suratPpjkTulis(daftar);
    suratPpjkGambar();
    return true;
  } catch (e) {
    console.error(e);
    if (!(opsi && opsi.diam)) {
      showToast(
        tt(
          "Data PPJK belum tersimpan ke daftar — pastikan migration-report-settings.sql sudah dijalankan.",
          "The PPJK data was not saved to the list — make sure migration-report-settings.sql has been run.",
        ),
        "warning",
      );
    }
    return false;
  }
}

async function suratPpjkHapus(nama) {
  const k = pilihanKunci(nama);
  if (!k) return;
  try {
    const daftar = ((await suratPpjkBaca()) || suratPpjkDaftar()).filter((p) => pilihanKunci(p.nama) !== k);
    await suratPpjkTulis(daftar);
    const kotak = suratPpjkKotak();
    if (kotak && pilihanKunci(kotak.value) === k) kotak.value = "";
    suratPpjkGambar();
    showToast(tt(`${nama} dibuang dari daftar PPJK.`, `${nama} was removed from the PPJK list.`), "success");
  } catch (e) {
    console.error(e);
    showToast(tt("Daftar PPJK gagal disimpan. Periksa sambungan lalu coba lagi.", "The PPJK list could not be saved. Check the connection and try again."), "danger");
  }
}

// Surat Kuasa terbit / disimpan: data PPJK-nya diingat untuk surat berikutnya (tidak ditunggu)
function suratPpjkIngat(payload) {
  const p = payload || {};
  if ((p.letterType !== SURAT_BC_KUASA && p.letterType !== SURAT_BC_TEMP_EKSPOR) || !pilihanKunci(p.ppjkNama) || p.ppjkNama === SURAT_PPJK_BARU) return Promise.resolve(false);
  if (typeof supabaseClient === "undefined" || !supabaseClient) return Promise.resolve(false);
  return suratPpjkSimpan({ nama: p.ppjkNama, npwp: p.ppjkNpwp, pimpinan: p.ppjkPimpinan, alamat: p.ppjkAlamat, telp: p.ppjkTelp }, { diam: true });
}

/* Isian PPJK dari daftar. `paksa` = dipilih pengguna (ditimpa semua);
   tanpa itu (dari jadwal) isian yang sudah diubah dibiarkan. */
function suratPpjkTerapkan(panel, entri, paksa) {
  if (!panel || !entri) return;
  Object.keys(SURAT_PPJK_ISIAN).forEach((f) => {
    const k = SURAT_PPJK_ISIAN[f];
    if (paksa) {
      const el = panel.querySelector(`[data-dn="${k}"]`);
      if (el) el.value = entri[f] || "";
      delete suratIsianOtomatis[k];
    } else suratSetel(panel, k, entri[f] || "");
  });
}

function suratPpjkTambah(kotak) {
  showPrompt({
    title: tt("Tambah PPJK baru", "Add a new PPJK"),
    icon: "bi-building-add",
    desc: tt(
      "PPJK langsung terpilih dan tersimpan di daftar untuk semua pengguna. Data yang diubah di form ikut tersimpan saat nomor surat diterbitkan.",
      "The PPJK is selected right away and saved to the list for everyone. Data changed on the form is saved too when the letter number is issued.",
    ),
    okText: tt("Tambah", "Add"),
    fields: [
      { key: "nama", label: tt("Nama PPJK", "PPJK name"), placeholder: tt("Cth: PT. Wide Logistics", "e.g. PT. Wide Logistics") },
      { key: "npwp", label: "NPWP", lebar: "setengah" },
      { key: "telp", label: tt("No. Telp/Fax", "Phone/Fax"), lebar: "setengah" },
      { key: "pimpinan", label: tt("Nama Pimpinan PPJK", "PPJK Director") },
      { key: "alamat", label: tt("Alamat PPJK", "PPJK Address"), type: "textarea", rows: 3 },
    ],
    onSubmit: (v) => {
      const nama = pilihanRapikan(v.nama);
      if (!nama) return tt("Nama PPJK harus diisi.", "The PPJK name is required.");
      const entri = suratPpjkRapi(Object.assign({}, v, { nama }));
      pilihanPilih(kotak, nama);
      suratPpjkTerapkan(suratPanel(), entri, true);
      suratPpjkSimpan(entri);
    },
  });
}

/* ------------------------------------------------------------------
   FORM: DAFTAR INVOICE, BARANG & FUNGSI, LAMPIRAN FOTO
------------------------------------------------------------------ */
let suratIsianOtomatis = {}; // kunci isian -> nilai yang terakhir diisikan mesin
let suratDaftarOtomatis = { invoice: "", barang: "", temp: "" }; // JSON daftar yang terakhir diisikan mesin
let suratInvoice = []; // [{ nomor, tanggal }]
let suratBarang = []; // [{ nama, hs, fungsi }]
let suratTempBarang = []; // Temporary Export: [{ nama, sn, jumlah }]
let suratLampiran = []; // [{ ket, foto }] -- foto: rujukan surat-bc-foto.js

const suratJenisAktif = (panel) => {
  const el = (panel || suratPanel() || document).querySelector('[data-dn="letterType"]');
  return el ? el.value : "";
};

// Id & jadwal yang sedang ditautkan di form
function suratJadwalTertaut(panel) {
  const el = (panel || suratPanel() || document).querySelector("#dnSuratShipmentPick");
  return el ? suratCariJadwal(el.value) : null;
}
// Permohonan Temporary Export: jadwal EXPORT yang ditautkan
function suratJadwalEksporTertaut(panel) {
  const el = (panel || suratPanel() || document).querySelector("#dnSuratEksporPick");
  return el ? suratCariJadwalEkspor(el.value) : null;
}

/* ---- invoice ---- */
const suratInvoiceRapi = (d) => ({ nomor: String((d && d.nomor) || "").trim(), tanggal: String((d && d.tanggal) || "").slice(0, 10) });
function suratInvoiceBersih() {
  return suratInvoice.map(suratInvoiceRapi).filter((d) => d.nomor || d.tanggal);
}
function setSuratInvoice(list) {
  suratInvoice = (Array.isArray(list) ? list : []).map(suratInvoiceRapi);
  renderSuratInvoice();
}
function renderSuratInvoice() {
  const box = document.getElementById("suratInvoiceList");
  if (!box) return;
  if (!suratInvoice.length) suratInvoice = [{ nomor: "", tanggal: "" }];
  const banyak = suratInvoice.length > 1;
  box.classList.toggle("ada-extra", banyak);
  box.innerHTML = suratInvoice
    .map(
      (d, i) => `<div class="si-baris" data-si="${i}">
        <input type="text" class="form-control" data-si-f="nomor" value="${escapeAttr(d.nomor)}" autocomplete="off"
          placeholder="${escapeAttr(tt("No. Invoice", "Invoice No."))}" aria-label="${escapeAttr(tt(`No. Invoice ${i + 1}`, `Invoice No. ${i + 1}`))}">
        <input type="date" class="form-control" data-si-f="tanggal" value="${escapeAttr(d.tanggal)}" aria-label="${escapeAttr(tt(`Tanggal Invoice ${i + 1}`, `Invoice Date ${i + 1}`))}">
        ${banyak ? `<button type="button" class="rm-row" data-si-del="${i}" title="${escapeAttr(tt("Hapus invoice ini", "Remove this invoice"))}" aria-label="${escapeAttr(tt(`Hapus invoice ${i + 1}`, `Remove invoice ${i + 1}`))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>` : ""}
      </div>`,
    )
    .join("");
}

/* ---- barang & fungsi ---- */
const suratBarangRapi = (b) => ({ nama: String((b && b.nama) || ""), hs: String((b && b.hs) || ""), fungsi: String((b && b.fungsi) || "") });
function setSuratBarang(list) {
  suratBarang = (Array.isArray(list) ? list : []).map(suratBarangRapi);
  renderSuratBarang();
}
function suratBarangBersih() {
  return suratBarang
    .map((b) => ({ nama: b.nama.trim(), hs: b.hs.trim(), fungsi: b.fungsi.trim() }))
    .filter((b) => b.nama || b.fungsi || b.hs);
}
function renderSuratBarang() {
  const body = document.getElementById("suratBarangBody");
  if (!body) return;
  if (!suratBarang.length) suratBarang = [{ nama: "", hs: "", fungsi: "" }];
  const hapus = suratBarang.length > 1;
  body.innerHTML = suratBarang
    .map(
      (b, i) => `
    <tr data-sb="${i}">
      <td class="sb-no">${i + 1}</td>
      <td class="sb-barang">
        <input type="text" class="form-control form-control-sm" data-sb-f="nama" value="${escapeAttr(b.nama)}" placeholder="${escapeAttr(tt("Nama barang", "Item name"))}" aria-label="${escapeAttr(tt(`Nama barang ${i + 1}`, `Item name ${i + 1}`))}">
        <input type="text" class="form-control form-control-sm mt-1" data-sb-f="hs" value="${escapeAttr(b.hs)}" placeholder="HS Code" aria-label="${escapeAttr(`HS Code ${i + 1}`)}" inputmode="numeric">
      </td>
      <td class="sb-fungsi" data-label="${escapeAttr(tt("Fungsi Barang", "Function of Goods"))}"><textarea class="form-control form-control-sm" rows="3" data-sb-f="fungsi" aria-label="${escapeAttr(tt(`Fungsi barang ${i + 1}`, `Function of item ${i + 1}`))}" placeholder="${escapeAttr(tt("Jelaskan fungsi & kegunaan barang…", "Describe the function & use of the goods…"))}">${escapeHtml(b.fungsi)}</textarea></td>
      <td class="sb-aksi">${hapus ? `<button type="button" class="rm-row" data-sb-del="${i}" title="${escapeAttr(tt("Hapus baris", "Delete row"))}" aria-label="${escapeAttr(tt(`Hapus barang ${i + 1}`, `Delete item ${i + 1}`))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>` : ""}</td>
    </tr>`,
    )
    .join("");
}

/* ---- barang Temporary Export: nama, nomor seri, jumlah ---- */
const suratTempRapi = (b) => ({ nama: String((b && b.nama) || ""), sn: String((b && b.sn) || ""), jumlah: String((b && b.jumlah) || "") });
function setSuratTempBarang(list) {
  suratTempBarang = (Array.isArray(list) ? list : []).map(suratTempRapi);
  renderSuratTempBarang();
}
function suratTempBersih() {
  return suratTempBarang
    .map((b) => ({ nama: b.nama.replace(/\s+/g, " ").trim(), sn: b.sn.replace(/\s+/g, " ").trim(), jumlah: b.jumlah.replace(/\s+/g, " ").trim() }))
    .filter((b) => b.nama || b.sn || b.jumlah);
}
function renderSuratTempBarang() {
  const body = document.getElementById("suratTempBody");
  if (!body) return;
  if (!suratTempBarang.length) suratTempBarang = [{ nama: "", sn: "", jumlah: "" }];
  const hapus = suratTempBarang.length > 1;
  body.innerHTML = suratTempBarang
    .map(
      (b, i) => `
    <tr data-st="${i}">
      <td class="sb-no">${i + 1}</td>
      <td class="st-nama"><input type="text" class="form-control form-control-sm" data-st-f="nama" value="${escapeAttr(b.nama)}" placeholder="${escapeAttr(tt("Nama barang", "Item name"))}" aria-label="${escapeAttr(tt(`Nama barang ${i + 1}`, `Item name ${i + 1}`))}"></td>
      <td class="st-sn" data-label="${escapeAttr(tt("Serial Number", "Serial Number"))}"><input type="text" class="form-control form-control-sm" data-st-f="sn" value="${escapeAttr(b.sn)}" placeholder="${escapeAttr(tt("mis. 131414220V", "e.g. 131414220V"))}" aria-label="${escapeAttr(`Serial Number ${i + 1}`)}" spellcheck="false"></td>
      <td class="st-jumlah" data-label="${escapeAttr(tt("Jumlah", "Quantity"))}"><input type="text" class="form-control form-control-sm" data-st-f="jumlah" value="${escapeAttr(b.jumlah)}" placeholder="${escapeAttr(tt("mis. 1 UNIT", "e.g. 1 UNIT"))}" aria-label="${escapeAttr(tt(`Jumlah barang ${i + 1}`, `Quantity of item ${i + 1}`))}"></td>
      <td class="sb-aksi">${hapus ? `<button type="button" class="rm-row" data-st-del="${i}" title="${escapeAttr(tt("Hapus baris", "Delete row"))}" aria-label="${escapeAttr(tt(`Hapus barang ${i + 1}`, `Delete item ${i + 1}`))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>` : ""}</td>
    </tr>`,
    )
    .join("");
}

/* ---- lampiran foto ---- */
const suratLampiranRapi = (l) => ({ ket: String((l && l.ket) || ""), foto: suratFotoRapi(l && l.foto) });
function setSuratLampiran(list) {
  suratLampiran = (Array.isArray(list) ? list : []).map(suratLampiranRapi);
  renderSuratLampiran();
}
function suratLampiranBersih() {
  return suratLampiran
    .map((l) => ({ ket: l.ket.replace(/\s+/g, " ").trim(), foto: l.foto }))
    .filter((l) => l.ket || l.foto);
}

/* Lampiran sebuah payload: daftar `lampiran`, atau -- surat Fungsi Barang
   sebelum Des 2026 -- foto yang dulu menempel di tiap barang (base64). */
function suratLampiranPayload(p) {
  const x = p || {};
  if (Array.isArray(x.lampiran)) return x.lampiran.map(suratLampiranRapi).filter((l) => l.ket || l.foto);
  return (Array.isArray(x.itemsFungsi) ? x.itemsFungsi : [])
    .filter((b) => b && b.foto)
    .map((b) => ({ ket: suratKetFoto(b.nama || ""), foto: suratFotoRapi(b.foto) }))
    .filter((l) => l.foto);
}

function suratFotoInfoTeks(f) {
  if (!f) return tt("Belum ada foto", "No photo yet");
  const ukuran = typeof ukuranBerkasTeks === "function" && f.ukuran ? ukuranBerkasTeks(f.ukuran) : "";
  if (f.path) return [tt("Tersimpan", "Saved"), ukuran].filter(Boolean).join(" · ");
  if (f.lama) return tt("Foto lama · dipindah ke penyimpanan berkas saat disimpan", "Old photo · moved to file storage on save");
  return [tt("Baru", "New"), ukuran, tt("diunggah saat terbit / simpan", "uploaded on issue / save")].filter(Boolean).join(" · ");
}

function renderSuratLampiran() {
  const box = document.getElementById("suratLampiranList");
  if (!box) return;
  const n = suratLampiran.length;
  box.classList.toggle("is-kosong", !n);
  box.innerHTML = n
    ? suratLampiran
        .map((l, i) => {
          const f = l.foto;
          const gambar = f
            ? f.path
              ? `<img data-surat-foto-path="${escapeAttr(f.path)}" alt="${escapeAttr(l.ket)}">`
              : `<img src="${escapeAttr(f.dataUrl)}" alt="${escapeAttr(l.ket)}">`
            : `<span class="sl-tanpa"><i class="bi bi-image" aria-hidden="true"></i>${escapeHtml(tt("Belum ada foto", "No photo yet"))}</span>`;
          return `<div class="sl-kartu${f ? "" : " is-tanpa-foto"}" data-sl="${i}">
            <label class="sl-gambar" data-surat-foto-wadah title="${escapeAttr(f ? tt("Ganti foto", "Change photo") : tt("Pilih foto", "Choose a photo"))}">
              ${gambar}
              <input type="file" accept="${SURAT_FOTO_TERIMA}" data-sl-foto="${i}" class="visually-hidden" aria-label="${escapeAttr(tt(`Foto lampiran ${i + 1}`, `Attachment photo ${i + 1}`))}">
            </label>
            <div class="sl-isi">
              <div class="sl-kepala">
                <span class="sl-nomor">${escapeHtml(tt(`Foto ${i + 1}`, `Photo ${i + 1}`))}</span>
                <span class="sl-aksi">
                  <button type="button" class="icon-btn" data-sl-geser="-1" ${i === 0 ? "disabled" : ""} title="${escapeAttr(tt("Pindah ke atas", "Move up"))}" aria-label="${escapeAttr(tt(`Pindahkan foto ${i + 1} ke atas`, `Move photo ${i + 1} up`))}"><i class="bi bi-arrow-up" aria-hidden="true"></i></button>
                  <button type="button" class="icon-btn" data-sl-geser="1" ${i === n - 1 ? "disabled" : ""} title="${escapeAttr(tt("Pindah ke bawah", "Move down"))}" aria-label="${escapeAttr(tt(`Pindahkan foto ${i + 1} ke bawah`, `Move photo ${i + 1} down`))}"><i class="bi bi-arrow-down" aria-hidden="true"></i></button>
                  <button type="button" class="rm-row" data-sl-del="${i}" title="${escapeAttr(tt("Hapus lampiran ini", "Remove this attachment"))}" aria-label="${escapeAttr(tt(`Hapus lampiran ${i + 1}`, `Remove attachment ${i + 1}`))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
                </span>
              </div>
              <input type="text" class="form-control form-control-sm" data-sl-f="ket" value="${escapeAttr(l.ket)}"
                placeholder="${escapeAttr(tt("Keterangan, mis. nama barang", "Caption, e.g. the item name"))}" aria-label="${escapeAttr(tt(`Keterangan foto ${i + 1}`, `Photo caption ${i + 1}`))}">
              <span class="sl-info">${escapeHtml(suratFotoInfoTeks(f))}</span>
            </div>
          </div>`;
        })
        .join("")
    : `<div class="sl-kosong">${escapeHtml(tt("Belum ada foto. Tambahkan foto barang — atau seret ke sini.", "No photos yet. Add photos of the goods — or drag them here."))}</div>`;
  if (typeof suratIsiGambarKecil === "function") suratIsiGambarKecil(box);
}

// Daftar & label yang dirakit JS ditulis ulang (ganti bahasa)
function suratGambarDaftar() {
  renderSuratInvoice();
  renderSuratBarang();
  renderSuratTempBarang();
  renderSuratLampiran();
}

/* Keterangan foto baru: nama barang berikutnya yang belum punya foto,
   selain itu nama berkasnya. */
function suratKetFotoBaru(file) {
  const sudah = new Set(suratLampiran.map((l) => kunciAlnum(l.ket)));
  const barang = suratBarangBersih().map((b) => suratKetFoto(b.nama)).find((n) => n && !sudah.has(kunciAlnum(n)));
  if (barang) return barang;
  return suratKetFoto(String((file && file.name) || "").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
}

const suratBolehGambar = (f) => !!f && (/^image\//i.test(f.type || "") || /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(f.name || ""));

/* Foto dipilih / diseret: diperkecil lalu ditambahkan (atau mengganti
   foto lampiran ke-`ganti`). Belum diunggah -- itu terjadi saat terbit. */
async function suratTambahFoto(daftarBerkas, ganti) {
  const berkas = [...(daftarBerkas || [])].filter(suratBolehGambar);
  if (!berkas.length) {
    showToast(tt("Pilih berkas gambar (JPG / PNG).", "Choose image files (JPG / PNG)."), "warning");
    return;
  }
  const galat = [];
  let posisi = ganti;
  for (const file of berkas) {
    try {
      const foto = await suratPerkecilFoto(file);
      if (posisi != null && suratLampiran[posisi]) {
        suratLampiran[posisi].foto = foto;
        if (!suratLampiran[posisi].ket.trim()) suratLampiran[posisi].ket = suratKetFotoBaru(file);
        posisi = null;
      } else suratLampiran.push({ ket: suratKetFotoBaru(file), foto });
    } catch (e) {
      galat.push((e && e.pesanPengguna) || tt(`${file.name} tidak bisa dibaca.`, `${file.name} could not be read.`));
    }
  }
  renderSuratLampiran();
  if (galat.length) showToast(galat.join(" "), "warning");
}

/* ------------------------------------------------------------------
   FORM: ISIAN OTOMATIS DARI JADWAL & BAWAAN TIAP JENIS
------------------------------------------------------------------ */

/* Isian yang diturunkan dari jadwal. Kotak yang isinya sudah diubah
   pengguna (beda dari yang dulu diisikan mesin) dibiarkan -- kecuali
   `paksa` (Ambil Ulang dari Jadwal). */
const SURAT_BC_ISIAN = [
  "noAju", "shipper", "consignee", "awb", "mawbNo", "mawbTgl", "hawbNo", "hawbTgl", "koliBerat", "namaBarang",
  "negaraAsal", "flightTiba", "angkut", "angkutTgl", "pol", "pod", "nilaiBarang", "nilaiCfr", "tglPib",
];

function suratSetel(panel, k, nilai, paksa) {
  const el = panel && panel.querySelector(`[data-dn="${k}"]`);
  if (!el) return;
  const sekarang = String(el.value || "").trim();
  if (!paksa && sekarang && sekarang !== String(suratIsianOtomatis[k] || "")) return;
  el.value = nilai || "";
  suratIsianOtomatis[k] = String(el.value || "").trim();
}

/* Daftar invoice / barang dari jadwal: diganti selama masih kosong atau
   sama dengan yang dulu diisikan mesin. Barang yang diganti (paksa)
   tetap membawa fungsi yang sudah diketik untuk nama yang sama. */
function suratSetelDaftar(jenis, baru, paksa) {
  if (jenis === "temp") {
    // Barang Temporary Export: nomor seri yang sudah diketik tetap menempel ke barang bernama sama
    const kini = suratTempBersih();
    const kiniJson = JSON.stringify(kini.map((b) => Object.assign({}, b, { sn: "" })));
    if (!paksa && kini.length && kiniJson !== suratDaftarOtomatis.temp) return;
    const sn = new Map(kini.filter((b) => b.sn).map((b) => [kunciAlnum(b.nama), b.sn]));
    setSuratTempBarang((baru || []).map((b) => Object.assign({}, b, { sn: b.sn || sn.get(kunciAlnum(b.nama)) || "" })));
    suratDaftarOtomatis.temp = JSON.stringify(suratTempBersih().map((b) => Object.assign({}, b, { sn: "" })));
    return;
  }
  if (jenis === "invoice") {
    const kini = JSON.stringify(suratInvoiceBersih());
    if (!paksa && kini !== "[]" && kini !== suratDaftarOtomatis.invoice) return;
    setSuratInvoice(baru);
    suratDaftarOtomatis.invoice = JSON.stringify(suratInvoiceBersih());
    return;
  }
  const kini = suratBarangBersih();
  const kiniJson = JSON.stringify(kini);
  if (!paksa && kiniJson !== "[]" && kiniJson !== suratDaftarOtomatis.barang) return;
  const fungsi = new Map(kini.filter((b) => b.fungsi).map((b) => [kunciAlnum(b.nama), b.fungsi]));
  setSuratBarang((baru || []).map((b) => Object.assign({}, b, { fungsi: b.fungsi || fungsi.get(kunciAlnum(b.nama)) || "" })));
  suratDaftarOtomatis.barang = JSON.stringify(suratBarangBersih().map((b) => Object.assign({}, b, { fungsi: "" })));
}

function suratIsiDariJadwal(s, opsi) {
  const panel = suratPanel();
  if (!panel || !s) return false;
  const paksa = !!(opsi && opsi.paksa);
  const d = suratDataDariJadwal(s);
  SURAT_BC_ISIAN.forEach((k) => suratSetel(panel, k, d[k], paksa));
  const moda = panel.querySelector('[data-dn="moda"]');
  if (moda) moda.value = d.moda;
  // Kepada (Fungsi Barang & Tanpa Bukti Bayar): kantor bea cukai kirimannya
  const jenis = suratJenisAktif(panel);
  if (jenis === SURAT_BC_FUNGSI || jenis === SURAT_BC_TANPA_BAYAR) suratSetel(panel, "recipient", d.recipient, paksa);
  suratSetelDaftar("invoice", d.invoiceList, paksa);
  suratSetelDaftar("barang", d.barang, paksa);
  suratIsiPpjkDariJadwal(panel, d, paksa);
  suratSegarkanAsuransi(panel, { paksa });
  suratSelaraskanAsuransi(panel);
  suratPerbaruiLabelAngkut(panel);
  return true;
}

/* Permohonan Temporary Export: isian dari jadwal EXPORT yang ditautkan --
   invoice, nilai, koli, berat, negara tujuan, kantor bea cukai, barang,
   PPJK. Yang sudah diubah pengguna tidak ditimpa, kecuali `paksa`. */
function suratIsiDariJadwalEkspor(s, opsi) {
  const panel = suratPanel();
  if (!panel || !s) return false;
  const paksa = !!(opsi && opsi.paksa);
  const d = suratDataDariJadwalEkspor(s);
  SURAT_TE_ISIAN.forEach((k) => suratSetel(panel, k, d[k], paksa));
  suratSetel(panel, "recipient", d.recipient, paksa);
  suratSetelDaftar("invoice", d.invoiceList, paksa);
  suratSetelDaftar("temp", d.barangTemp, paksa);
  suratIsiPpjkDariJadwal(panel, d, paksa);
  suratPerbaruiLabelAngkut(panel);
  return true;
}

/* PERNYATAAN NILAI ASURANSI DI FORM.
   Nilai Asuransi = 0,5% Nilai CFR, dihitung ulang tiap Nilai CFR berubah
   selama isiannya kosong / masih hasil hitungan (data-otomatis) -- yang
   diketik sendiri (angka di PIB berbeda) dibiarkan, kecuali `paksa`
   (Ambil Ulang dari Jadwal). Di bawahnya tampil hitungannya. */
function suratSegarkanAsuransi(panel, opsi) {
  const cfr = panel && panel.querySelector('[data-dn="nilaiCfr"]');
  const asr = panel && panel.querySelector('[data-dn="nilaiAsuransi"]');
  if (!cfr || !asr) return;
  const hitung = suratHitungAsuransi(cfr.value);
  const kini = asr.value.trim();
  if ((opsi && opsi.paksa) || !kini || kini === (asr.dataset.otomatis || "")) asr.value = hitung;
  asr.dataset.otomatis = hitung;
  const ket = panel.querySelector("#suratAsuransiKet");
  if (!ket) return;
  const isi = asr.value.trim();
  ket.textContent = hitung
    ? `${tt("0,5%", "0.5%")} × ${cfr.value.trim()} = ${hitung}` +
      (isi && isi !== hitung ? tt(" — Nilai Asuransi diketik sendiri.", " — Insurance Value typed manually.") : "")
    : tt("Dihitung 0,5% dari Nilai CFR.", "Calculated as 0.5% of the CFR Value.");
}

/* Bagian Pernyataan Nilai Asuransi tampil untuk suratnya sendiri, dan
   untuk Surat Kuasa yang menyertakannya (sertaAsuransi "ya"). data-dn-when
   hanya mengenal Jenis Surat, jadi syarat kedua dipasang di sini --
   dipanggil sesudah tiap syncDocNumConditional (docnum-view.js). */
function suratSelaraskanAsuransi(panel) {
  if (!panel || panel.dataset.docnumPanel !== "letter") return;
  const jenis = suratJenisAktif(panel);
  const serta = panel.querySelector('[data-dn="sertaAsuransi"]');
  const tampil = jenis === SURAT_BC_ASURANSI || (jenis === SURAT_BC_KUASA && !!serta && serta.value === "ya");
  panel.querySelectorAll(".sb-asuransi").forEach((el) => {
    el.classList.toggle("d-none", !tampil);
    el.querySelectorAll("[data-dn]").forEach((f) => {
      f.disabled = !tampil;
    });
  });
}

/* PPJK Surat Kuasa dari jadwal: PPJK di Data PIB (nama, NPWP, alamat),
   lalu daftar PPJK yang cocok dengan forwarder-nya. Hanya selama
   pilihan PPJK di form belum diubah pengguna. */
function suratIsiPpjkDariJadwal(panel, d, paksa) {
  const kotak = panel.querySelector('[data-dn="ppjkNama"]');
  if (!kotak) return;
  const sekarang = String(kotak.value || "").trim();
  if (!paksa && sekarang && sekarang !== String(suratIsianOtomatis.ppjkNama || "")) return;
  const entri = (d.ppjk.nama && (suratPpjkCari(d.ppjk.nama) || d.ppjk)) || suratPpjkDariForwarder(d.forwarder);
  if (!entri || !entri.nama) return;
  kotak.value = typeof pilihanPastikan === "function" ? pilihanPastikan(kotak, entri.nama) : entri.nama;
  suratIsianOtomatis.ppjkNama = kotak.value;
  // Data PIB tidak memuat pimpinan & telepon: dilengkapi dari daftar
  const daftar = suratPpjkCari(entri.nama) || {};
  suratPpjkTerapkan(panel, Object.assign({}, daftar, Object.fromEntries(Object.entries(entri).filter(([, v]) => v))), paksa);
  suratPpjkSegarkanHapus();
}

/* Jenis surat dipilih: penanda tangan bawaan jenis itu (selama isiannya
   kosong / masih bawaan jenis lain), Kepada = kantor bea cukai (Fungsi
   Barang & Tanpa Bukti Bayar), dan isian yang baru tampil terisi dari
   jadwal yang sudah tertaut. */
function suratTerapkanJenis(panel) {
  if (!panel) return;
  const jenis = suratJenisAktif(panel);
  const kepada = panel.querySelector('[data-dn="recipient"]');
  if (!suratJenisBc(jenis)) {
    // Surat umum: Kepada yang tadi diisikan mesin (kantor bea cukai) dilepas
    if (kepada && suratIsianOtomatis.recipient && kepada.value.trim() === suratIsianOtomatis.recipient) kepada.value = "";
    delete suratIsianOtomatis.recipient;
    suratPerbaruiLabelAngkut(panel);
    return;
  }
  const bawaan = SURAT_BC_BAWAAN[jenis];
  const semua = Object.values(SURAT_BC_BAWAAN);
  ["signer", "signerTitle"].forEach((k) => {
    const el = panel.querySelector(`[data-dn="${k}"]`);
    if (!el) return;
    const kini = k === "signer" ? suratNamaPenanda(el.value) : String(el.value || "").trim();
    el.value = !kini || semua.some((b) => b[k] === kini) ? bawaan[k] : kini;
  });
  const s = suratJadwalTertaut(panel);
  if (jenis === SURAT_BC_FUNGSI || jenis === SURAT_BC_TANPA_BAYAR) suratSetel(panel, "recipient", s ? suratKantorBc(s) : SURAT_BC_KANTOR.soetta);
  if (jenis === SURAT_BC_TEMP_EKSPOR) {
    // Jadwal EXPORT (bukan impor): kantor bea cukai pelabuhan muatnya
    const e = suratJadwalEksporTertaut(panel);
    suratSetel(panel, "recipient", e ? suratKantorEkspor(e) : SURAT_BC_KANTOR.soetta);
    if (e) suratIsiDariJadwalEkspor(e);
  } else if (s) suratIsiDariJadwal(s);
  suratSegarkanAsuransi(panel);
  suratSelaraskanAsuransi(panel);
  suratPerbaruiLabelAngkut(panel);
}

/* Ejaan resmi penanda tangan -- arsip lama yang masih "Shin Nara" ikut tampil "Shin Na Ra" */
function suratNamaPenanda(nama) {
  const isi = String(nama || "").trim();
  return /^shin\s*nara$/i.test(isi) ? "Shin Na Ra" : isi;
}

/* Penanda tangan & jabatan bawaan jenis surat yang dipilih -- hanya kalau
   kosong; ejaan lama dibetulkan (membuka surat lama untuk diubah). */
function suratBawaanPenandaTangan(panel) {
  if (!panel) return;
  const b = SURAT_BC_BAWAAN[suratJenisAktif(panel)] || SURAT_BC_BAWAAN[SURAT_BC_FUNGSI];
  const nama = panel.querySelector('[data-dn="signer"]');
  const jabatan = panel.querySelector('[data-dn="signerTitle"]');
  if (nama) nama.value = suratNamaPenanda(nama.value) || b.signer;
  if (jabatan && !jabatan.value.trim()) jabatan.value = b.signerTitle;
}

/* LABEL YANG BERGANTUNG MODA & JENIS: MAWB/HAWB (udara) atau MBL/HBL
   (laut), Flight/Vessel, dan nama isian yang dipakai surat itu sendiri
   (Total Invoice di Surat Kuasa, Value di Fungsi Barang, ...). Ditulis
   dari JS, ikut bahasa. Pilihan Jenis Surat berkelompok: label
   kelompoknya juga. */
function suratLabel(k, jenis, laut) {
  switch (k) {
    case "mawbNo":
      return laut ? tt("No. MBL", "MBL No.") : tt("No. MAWB", "MAWB No.");
    case "mawbTgl":
      return laut ? tt("Tanggal MBL", "MBL Date") : tt("Tanggal MAWB", "MAWB Date");
    case "hawbNo":
      return laut ? tt("No. HBL", "HBL No.") : tt("No. HAWB", "HAWB No.");
    case "hawbTgl":
      return laut ? tt("Tanggal HBL", "HBL Date") : tt("Tanggal HAWB", "HAWB Date");
    case "angkut":
      return laut ? tt("Vessel / Voyage", "Vessel / Voyage") : tt("No. Flight", "Flight No.");
    case "angkutTgl":
      return tt("Tanggal Berangkat", "Departure Date");
    case "flightTiba":
      return `${laut ? "Sail" : "Flight"}${tt(" & Tanggal Tiba", " & Arrival Date")}`;
    case "nilaiBarang":
      return jenis === SURAT_BC_KUASA
        ? "Total Invoice"
        : jenis === SURAT_BC_FUNGSI
          ? "Value"
          : jenis === SURAT_BC_TEMP_EKSPOR
            ? tt("Nilai Invoice", "Invoice Value")
            : tt("Nilai Barang", "Goods Value");
    case "namaBarang":
      return jenis === SURAT_BC_FUNGSI ? tt("Jenis Barang", "Type of Goods") : tt("Nama Barang", "Goods");
    case "koliBerat":
      return jenis === SURAT_BC_FUNGSI ? "Party" : tt("Koli / Berat", "Packages / Weight");
    case "recipient":
      return jenis === SURAT_BC_FUNGSI || jenis === SURAT_BC_TANPA_BAYAR || jenis === SURAT_BC_TEMP_EKSPOR ? tt("Kantor Bea Cukai", "Customs Office") : tt("Kepada", "To");
    default:
      return "";
  }
}

function suratPerbaruiLabelAngkut(panel) {
  if (!panel) return;
  const moda = panel.querySelector('[data-dn="moda"]');
  const laut = !!(moda && moda.value === "laut");
  const jenis = suratJenisAktif(panel);
  panel.querySelectorAll("[data-surat-label]").forEach((el) => {
    const teks = suratLabel(el.dataset.suratLabel, jenis, laut);
    // Label wajib ("Kepada *"): tanda bintangnya dipertahankan
    const wajib = el.querySelector(".req");
    if (teks) el.innerHTML = escapeHtml(teks) + (wajib ? ' <span class="req">*</span>' : "");
  });
  // Label lama "Flight & Tanggal Tiba" (data-label-angkut)
  const lama = panel.querySelector("[data-label-angkut]");
  if (lama) lama.textContent = suratLabel("flightTiba", jenis, laut);
  const grup = { bc: tt("Surat Bea Cukai — tercetak & Word", "Customs Letters — print & Word"), umum: tt("Surat Lain — nomor saja", "Other Letters — number only") };
  panel.querySelectorAll("optgroup[data-surat-grup]").forEach((g) => {
    if (grup[g.dataset.suratGrup]) g.label = grup[g.dataset.suratGrup];
  });
  // Tombol Ambil Ulang hanya bila jadwalnya tertaut
  const ambil = document.getElementById("btnSuratAmbilJadwal");
  if (ambil) ambil.disabled = !suratJadwalTertaut(panel);
  const ambilEkspor = document.getElementById("btnSuratAmbilJadwalEkspor");
  if (ambilEkspor) ambilEkspor.disabled = !suratJadwalEksporTertaut(panel);
  suratPpjkSegarkanHapus();
  suratRingkasPerusahaan(panel);
}

/* Ringkasan perusahaan di judul lipatan "Perusahaan Penanda Tangan" */
function suratRingkasPerusahaan(panel) {
  const el = document.getElementById("suratPerusahaanRingkas");
  if (!el || !panel) return;
  const nilai = (k) => String((panel.querySelector(`[data-dn="${k}"]`) || {}).value || "").trim();
  el.textContent = [nilai("perusahaanNama"), nilai("perusahaanNpwp") ? `NPWP ${nilai("perusahaanNpwp")}` : "", nilai("perusahaanNib") ? `NIB ${nilai("perusahaanNib")}` : ""]
    .filter(Boolean)
    .join(" · ");
}

/* Kolom Perihal riwayat Surat: jenis surat bea cukai + yang membedakannya
   (PPJK / barang, invoice atau nomor aju). Surat umum: kosong (riwayat
   memakai Kepada / Perihal seperti biasa). */
function suratRingkasRiwayat(p) {
  const x = p || {};
  const n = SURAT_BC_NAMA[x.letterType];
  if (!n) return "";
  const inv = Array.isArray(x.invoiceList)
    ? x.invoiceList.map((d) => d && d.nomor).filter(Boolean).join(", ")
    : String(x.invoiceRef || "").split(/\s+\/\s+|;/)[0].trim();
  const pihak =
    x.letterType === SURAT_BC_KUASA
      ? [x.ppjkNama, x.sertaAsuransi === "ya" ? tt("+ Nilai Asuransi", "+ Insurance Value") : ""].filter(Boolean).join(" ")
      : x.letterType === SURAT_BC_KEABSAHAN
        ? ""
        : x.letterType === SURAT_BC_ASURANSI
          ? x.nilaiAsuransi || ""
          : x.letterType === SURAT_BC_TEMP_EKSPOR
            ? (Array.isArray(x.itemsTemp) ? x.itemsTemp : []).map((b) => b && b.nama).filter(Boolean).join(", ")
            : x.namaBarang;
  return [tt(n.pendek, n.pendekEn), pihak, inv ? `Inv ${inv}` : x.noAju ? `Aju ${x.noAju}` : ""].filter(Boolean).join(" · ");
}

/* ------------------------------------------------------------------
   JALUR SIMPAN -- dipanggil docnum-view.js
------------------------------------------------------------------ */

/* readDocNumForm("letter"): daftar-daftar (bukan isian ber-data-dn) dan
   Kepada / Perihal yang disembunyikan untuk jenis ini (riwayat &
   pencarian tetap punya keterangannya). */
function suratLengkapiPayload(out) {
  if (!out || !suratJenisBc(out.letterType)) return out;
  const jenis = out.letterType;
  if (jenis === SURAT_BC_KUASA || jenis === SURAT_BC_FUNGSI || jenis === SURAT_BC_ASURANSI || jenis === SURAT_BC_TEMP_EKSPOR) {
    const inv = suratInvoiceBersih();
    if (inv.length) out.invoiceList = inv;
  }
  if (jenis === SURAT_BC_TEMP_EKSPOR) {
    const barang = suratTempBersih();
    if (barang.length) out.itemsTemp = barang;
  }
  if (jenis === SURAT_BC_FUNGSI) {
    const barang = suratBarangBersih();
    if (barang.length) out.itemsFungsi = barang;
    const lampiran = suratLampiranBersih();
    if (lampiran.length) out.lampiran = lampiran;
  }
  if (!out.subject) out.subject = suratPerihalBawaan(jenis);
  if (!out.recipient)
    out.recipient =
      jenis === SURAT_BC_KUASA
        ? out.ppjkNama || ""
        : jenis === SURAT_BC_KEABSAHAN || jenis === SURAT_BC_ASURANSI
          ? SURAT_BC_DJBC
          : jenis === SURAT_BC_TEMP_EKSPOR
            ? SURAT_BC_KANTOR.soetta
            : "";
  if (out.ppjkNama === SURAT_PPJK_BARU) out.ppjkNama = "";
  return out;
}

// validateDocNumForm("letter"): lampiran berketerangan tanpa foto
function suratValidasi(panel) {
  if (!suratJenisBc(suratJenisAktif(panel)) || suratJenisAktif(panel) !== SURAT_BC_FUNGSI) return [];
  const errors = [];
  suratLampiran.forEach((l, i) => {
    if (l.ket.trim() && !l.foto) {
      errors.push(
        tt(
          `Lampiran ${i + 1} (${l.ket.trim()}) belum ada fotonya — pilih fotonya atau hapus lampirannya.`,
          `Attachment ${i + 1} (${l.ket.trim()}) has no photo yet — choose the photo or remove the attachment.`,
        ),
      );
    }
  });
  if (errors.length) document.querySelector("#suratLampiranList .sl-kartu.is-tanpa-foto")?.classList.add("is-invalid");
  return errors;
}

// Form dikosongkan (resetDocNumForm)
function suratReset(panel) {
  suratIsianOtomatis = {};
  suratDaftarOtomatis = { invoice: "", barang: "", temp: "" };
  setSuratInvoice([]);
  setSuratBarang([]);
  setSuratTempBarang([]);
  setSuratLampiran([]);
  if (panel) {
    delete panel.dataset.suratJenis;
    const asr = panel.querySelector('[data-dn="nilaiAsuransi"]');
    if (asr) delete asr.dataset.otomatis;
    suratSegarkanAsuransi(panel);
    suratSelaraskanAsuransi(panel);
  }
  suratPpjkGambar();
  suratPerbaruiLabelAngkut(panel);
}

/* Surat tersimpan dibuka untuk diubah (mulaiUbahDocNum): daftar-daftarnya,
   dan surat lama tanpa tautan jadwal dicarikan jadwalnya lewat nomor aju. */
function suratMuatPayload(p, panel) {
  const x = p || {};
  const invoice = Array.isArray(x.invoiceList)
    ? x.invoiceList
    : x.invoiceRef
      ? String(x.invoiceRef)
          .split(/\s*;\s*/)
          .map((baris) => {
            const [nomor, tgl] = baris.split(/\s+\/\s+/);
            const m = String(tgl || "").match(/^(\d{2})-(\d{2})-(\d{4})$/);
            return { nomor: nomor || "", tanggal: m ? `${m[3]}-${m[2]}-${m[1]}` : "" };
          })
      : [];
  setSuratInvoice(invoice);
  setSuratBarang((Array.isArray(x.itemsFungsi) ? x.itemsFungsi : []).map(({ nama, hs, fungsi }) => ({ nama, hs, fungsi })));
  setSuratTempBarang(Array.isArray(x.itemsTemp) ? x.itemsTemp : []);
  setSuratLampiran(suratLampiranPayload(x));
  suratIsianOtomatis = {};
  suratDaftarOtomatis = { invoice: "", barang: "", temp: "" };
  const pick = panel && panel.querySelector("#dnSuratShipmentPick");
  if (pick && !pick.value && x.noAju) {
    const s = suratCariJadwalAju(x.noAju);
    if (s) pick.value = s.id; // tanpa `change`: isiannya milik surat ini, bukan diisi ulang
  }
  if (panel) {
    panel.dataset.suratJenis = x.letterType || "";
    const kotak = panel.querySelector('[data-dn="ppjkNama"]');
    if (kotak && x.ppjkNama && typeof pilihanPastikan === "function") kotak.value = pilihanPastikan(kotak, x.ppjkNama);
    suratBawaanPenandaTangan(panel);
    // Nilai Asuransi tersimpan: hasil hitungan atau diketik sendiri -- yang diketik tidak ditimpa
    const asr = panel.querySelector('[data-dn="nilaiAsuransi"]');
    if (asr) asr.dataset.otomatis = suratHitungAsuransi(x.nilaiCfr);
    suratSegarkanAsuransi(panel);
    suratSelaraskanAsuransi(panel);
  }
  suratPerbaruiLabelAngkut(panel);
}

// Foto & pemulihan form yang sedang diisi (pop-up Ubah Isian meminjam panelnya)
function suratFotoDraf() {
  const salin = (x) => JSON.parse(JSON.stringify(x));
  return {
    invoice: salin(suratInvoice),
    barang: salin(suratBarang),
    temp: salin(suratTempBarang),
    lampiran: salin(suratLampiran),
    otomatis: salin(suratIsianOtomatis),
    daftarOtomatis: salin(suratDaftarOtomatis),
    asuransiOtomatis: (suratPanel() && suratPanel().querySelector('[data-dn="nilaiAsuransi"]')?.dataset.otomatis) || "",
  };
}
function suratPulihkanDraf(x) {
  if (!x) return;
  setSuratInvoice(x.invoice || []);
  setSuratBarang(x.barang || []);
  setSuratTempBarang(x.temp || []);
  setSuratLampiran(x.lampiran || []);
  suratIsianOtomatis = x.otomatis || {};
  suratDaftarOtomatis = Object.assign({ invoice: "", barang: "", temp: "" }, x.daftarOtomatis || {});
  const panel = suratPanel();
  const asr = panel && panel.querySelector('[data-dn="nilaiAsuransi"]');
  if (asr) asr.dataset.otomatis = x.asuransiOtomatis || "";
  suratSegarkanAsuransi(panel);
}

/* ------------------------------------------------------------------
   PENGKABELAN FORM
------------------------------------------------------------------ */
(function pasangFormSuratBc() {
  const dalamSurat = (el) => !!(el && el.closest && el.closest('[data-docnum-panel="letter"]'));
  const tulisDaftar = (e) => {
    const si = e.target.closest("[data-si-f]");
    if (si && dalamSurat(si)) {
      const i = Number(si.closest("[data-si]").dataset.si);
      if (suratInvoice[i]) suratInvoice[i][si.dataset.siF] = si.value;
      return true;
    }
    const sb = e.target.closest("[data-sb-f]");
    if (sb && dalamSurat(sb)) {
      const i = Number(sb.closest("[data-sb]").dataset.sb);
      if (suratBarang[i]) suratBarang[i][sb.dataset.sbF] = sb.value;
      return true;
    }
    const st = e.target.closest("[data-st-f]");
    if (st && dalamSurat(st)) {
      const i = Number(st.closest("[data-st]").dataset.st);
      if (suratTempBarang[i]) suratTempBarang[i][st.dataset.stF] = st.value;
      return true;
    }
    const sl = e.target.closest("[data-sl-f]");
    if (sl && dalamSurat(sl)) {
      const i = Number(sl.closest("[data-sl]").dataset.sl);
      if (suratLampiran[i]) suratLampiran[i].ket = sl.value;
      return true;
    }
    return false;
  };
  document.addEventListener("input", (e) => {
    if (tulisDaftar(e)) return;
    const el = e.target;
    if (el && el.matches && el.matches('[data-docnum-panel="letter"] :is([data-dn="perusahaanNama"], [data-dn="perusahaanNpwp"], [data-dn="perusahaanNib"])')) {
      suratRingkasPerusahaan(el.closest("[data-docnum-panel]"));
    }
    // Nilai CFR diketik -> Nilai Asuransi (0,5%) & hitungannya ikut
    if (el && el.matches && el.matches('[data-docnum-panel="letter"] :is([data-dn="nilaiCfr"], [data-dn="nilaiAsuransi"])')) {
      suratSegarkanAsuransi(el.closest("[data-docnum-panel]"));
    }
  });

  document.addEventListener("change", async (e) => {
    if (tulisDaftar(e)) return;
    const el = e.target;
    if (!dalamSurat(el)) return;
    // Jenis surat (syncDocNumConditional sudah berjalan di docnum-view.js)
    if (el.matches('[data-dn="letterType"]')) {
      suratTerapkanJenis(el.closest("[data-docnum-panel]"));
      return;
    }
    // Nomor Aju diketik / ditempel sebelum jadwalnya ditautkan; tanpa
    // jadwal, Tanggal PIB (selama belum diisi sendiri) = tanggal di ajunya
    if (el.matches('[data-dn="noAju"]')) {
      const panel = el.closest("[data-docnum-panel]");
      if (!suratTautkanDariAju(panel, el.value) && typeof tanggalDariAju === "function") suratSetel(panel, "tglPib", tanggalDariAju(el.value));
      return;
    }
    // Surat Kuasa: Pernyataan Nilai Asuransi disertakan / tidak
    if (el.matches('[data-dn="sertaAsuransi"]')) {
      suratSelaraskanAsuransi(el.closest("[data-docnum-panel]"));
      return;
    }
    // Permohonan Temporary Export: jadwal EXPORT ditautkan / dilepas
    if (el.id === "dnSuratEksporPick") {
      const s = suratCariJadwalEkspor(el.value);
      if (s) suratIsiDariJadwalEkspor(s);
      suratPerbaruiLabelAngkut(suratPanel());
      return;
    }
    // Jadwal impor ditautkan / dilepas (dnPasangPemilihJadwal)
    if (el.id === "dnSuratShipmentPick") {
      const s = suratCariJadwal(el.value);
      if (s) suratIsiDariJadwal(s);
      suratPerbaruiLabelAngkut(suratPanel());
      return;
    }
    // PPJK dipilih dari daftar: datanya ditimpa
    if (el.matches('[data-dn="ppjkNama"]')) {
      if (el.value !== SURAT_PPJK_BARU) {
        const entri = suratPpjkCari(el.value);
        if (entri) suratPpjkTerapkan(suratPanel(), entri, true);
        suratIsianOtomatis.ppjkNama = "";
      }
      suratPpjkSegarkanHapus();
      return;
    }
    if (el.matches("[data-sl-foto]") && el.files && el.files.length) {
      const i = Number(el.dataset.slFoto);
      const berkas = [...el.files];
      el.value = "";
      await suratTambahFoto(berkas.slice(0, 1), i);
      return;
    }
    if (el.id === "suratFotoInput" && el.files && el.files.length) {
      const berkas = [...el.files];
      el.value = "";
      await suratTambahFoto(berkas);
    }
  });

  document.addEventListener("click", (e) => {
    const el = e.target;
    if (!dalamSurat(el)) return;
    if (el.closest("#btnSuratTambahInvoice")) {
      suratInvoice.push({ nomor: "", tanggal: "" });
      renderSuratInvoice();
      const kotak = document.querySelectorAll('#suratInvoiceList [data-si-f="nomor"]');
      if (kotak.length) kotak[kotak.length - 1].focus();
      return;
    }
    const delInv = el.closest("[data-si-del]");
    if (delInv) {
      suratInvoice.splice(Number(delInv.dataset.siDel), 1);
      renderSuratInvoice();
      return;
    }
    if (el.closest("#btnSuratTambahBarang")) {
      suratBarang.push({ nama: "", hs: "", fungsi: "" });
      renderSuratBarang();
      const kotak = document.querySelectorAll('#suratBarangBody [data-sb-f="nama"]');
      if (kotak.length) kotak[kotak.length - 1].focus();
      return;
    }
    const delBarang = el.closest("[data-sb-del]");
    if (delBarang) {
      suratBarang.splice(Number(delBarang.dataset.sbDel), 1);
      renderSuratBarang();
      return;
    }
    if (el.closest("#btnSuratTambahTemp")) {
      suratTempBarang.push({ nama: "", sn: "", jumlah: "" });
      renderSuratTempBarang();
      const kotak = document.querySelectorAll('#suratTempBody [data-st-f="nama"]');
      if (kotak.length) kotak[kotak.length - 1].focus();
      return;
    }
    const delTemp = el.closest("[data-st-del]");
    if (delTemp) {
      suratTempBarang.splice(Number(delTemp.dataset.stDel), 1);
      renderSuratTempBarang();
      return;
    }
    if (el.closest("#btnSuratAmbilJadwalEkspor")) {
      const s = suratJadwalEksporTertaut();
      if (!s) return;
      showConfirm(
        tt(
          "Invoice, nilai, koli, berat, negara tujuan, barang & PPJK diisi ulang dari jadwal export yang ditautkan — termasuk yang sudah diubah. Nomor seri yang sudah diketik tetap menempel ke barang bernama sama.",
          "The invoice, value, packages, weight, destination, goods & PPJK are refilled from the linked export schedule — including ones you changed. Typed serial numbers stay with goods of the same name.",
        ),
        () => {
          suratIsiDariJadwalEkspor(s, { paksa: true });
          showToast(tt("Isian surat diisi ulang dari jadwal.", "The letter fields were refilled from the schedule."), "success");
        },
        { title: tt("Ambil Ulang dari Jadwal?", "Refill From Schedule?"), confirmText: tt("Ambil Ulang", "Refill"), icon: "bi-arrow-repeat" },
      );
      return;
    }
    const delFoto = el.closest("[data-sl-del]");
    if (delFoto) {
      suratLampiran.splice(Number(delFoto.dataset.slDel), 1);
      renderSuratLampiran();
      return;
    }
    const geser = el.closest("[data-sl-geser]");
    if (geser) {
      const i = Number(geser.closest("[data-sl]").dataset.sl);
      const j = i + Number(geser.dataset.slGeser);
      if (j < 0 || j >= suratLampiran.length) return;
      [suratLampiran[i], suratLampiran[j]] = [suratLampiran[j], suratLampiran[i]];
      renderSuratLampiran();
      const tombol = document.querySelector(`#suratLampiranList [data-sl="${j}"] [data-sl-geser="${geser.dataset.slGeser}"]`);
      if (tombol && !tombol.disabled) tombol.focus();
      return;
    }
    if (el.closest("#btnSuratAmbilJadwal")) {
      const s = suratJadwalTertaut();
      if (!s) return;
      showConfirm(
        tt(
          "Isian kiriman, invoice, barang & PPJK diisi ulang dari jadwal yang ditautkan — termasuk yang sudah diubah. Fungsi barang yang sudah diketik tetap menempel ke barang bernama sama.",
          "The shipment, invoice, goods & PPJK fields are refilled from the linked schedule — including ones you changed. Typed functions stay with goods of the same name.",
        ),
        () => {
          suratIsiDariJadwal(s, { paksa: true });
          showToast(tt("Isian surat diisi ulang dari jadwal.", "The letter fields were refilled from the schedule."), "success");
        },
        { title: tt("Ambil Ulang dari Jadwal?", "Refill From Schedule?"), confirmText: tt("Ambil Ulang", "Refill"), icon: "bi-arrow-repeat" },
      );
      return;
    }
    if (el.closest("#btnSuratPpjkHapus")) {
      const kotak = suratPpjkKotak();
      const entri = kotak && suratPpjkCari(kotak.value);
      if (!entri) return;
      showConfirm(
        tt(`${entri.nama} dibuang dari daftar PPJK tersimpan (untuk semua pengguna). Surat yang sudah terbit tidak berubah.`, `${entri.nama} is removed from the saved PPJK list (for everyone). Issued letters do not change.`),
        () => suratPpjkHapus(entri.nama),
        { title: tt("Buang PPJK dari Daftar?", "Remove PPJK From the List?"), confirmText: tt("Buang", "Remove"), icon: "bi-trash3" },
      );
      return;
    }
    if (el.closest("#btnSuratPratinjau")) suratPratinjauForm();
  });

  const pasang = () => {
    suratGambarDaftar();
    const zona = document.getElementById("suratLampiranZona");
    if (zona && typeof pasangZonaLepas === "function" && !zona.dataset.zonaTerpasang) {
      zona.dataset.zonaTerpasang = "1";
      pasangZonaLepas(zona, {
        teks: () => tt("Lepas foto di sini", "Drop photos here"),
        lepas: (berkas) => suratTambahFoto(berkas),
        boleh: () => typeof canEdit !== "function" || canEdit(),
      });
    }
    if (typeof pilihanPasangTambah === "function") pilihanPasangTambah('[data-docnum-panel="letter"] [data-dn="ppjkNama"]', SURAT_PPJK_BARU, suratPpjkTambah);
    suratPpjkGambar();
    suratPerbaruiLabelAngkut(suratPanel());
  };
  if (document.readyState !== "loading") pasang();
  else document.addEventListener("DOMContentLoaded", pasang);
})();

/* ------------------------------------------------------------------
   ISI SURAT -- daftar blok yang digambar cetak HTML & Word
------------------------------------------------------------------ */
function suratBcBolehCetak(r) {
  return !!r && r.doc_type === "letter" && suratJenisBc((r.payload || {}).letterType);
}

/* Kiriman laut memakai "Sail" (kapal), udara "Flight". Modanya ikut
   tersimpan saat jadwal dipilih (p.moda); surat lama tanpa isian itu
   membacanya dari jadwal tertautnya / jadwal dengan nomor aju yang sama. */
function suratModa(p) {
  if (p.moda) return p.moda;
  const s = suratCariJadwal(p.shipmentId) || suratCariJadwalAju(p.noAju);
  return (s && s.transport) || "udara";
}
const suratLabelAngkut = (moda, pemisah) => `${moda === "laut" ? "Sail" : "Flight"}${pemisah}`;

/* Semua isian surat dari payload -- surat lama (sebelum Des 2026)
   dipetakan ke isian barunya. */
function suratLihat(row) {
  const p = (row && row.payload) || {};
  const moda = suratModa(p);
  const laut = moda === "laut";
  const awbLama = String(p.awb || "").split(/\s+\/\s+/);
  const invoice = Array.isArray(p.invoiceList)
    ? p.invoiceList.map(suratInvoiceRapi).filter((d) => d.nomor || d.tanggal).map((d) => suratNoTgl(d.nomor, d.tanggal))
    : p.invoiceRef
      ? String(p.invoiceRef).split(/\s*;\s*/).filter(Boolean)
      : [];
  return {
    jenis: p.letterType,
    nomor: (row && row.doc_number) || "",
    tanggal: (row && row.doc_date) || "",
    kota: SURAT_BC_PERUSAHAAN.kota,
    signer: suratNamaPenanda(p.signer),
    signerTitle: String(p.signerTitle || "").trim(),
    perusahaan: {
      nama: String(p.perusahaanNama || "").trim() || SURAT_BC_PERUSAHAAN.nama,
      alamat: String(p.perusahaanAlamat || "").trim() || SURAT_BC_PERUSAHAAN.alamat,
      npwp: String(p.perusahaanNpwp || "").trim() || SURAT_BC_PERUSAHAAN.npwp,
      nib: String(p.perusahaanNib || "").trim() || SURAT_BC_PERUSAHAAN.nib,
      telp: String(p.perusahaanTelp || "").trim() || SURAT_BC_PERUSAHAAN.telp,
    },
    ppjk: { nama: p.ppjkNama || "", npwp: p.ppjkNpwp || "", pimpinan: p.ppjkPimpinan || "", alamat: p.ppjkAlamat || "", telp: p.ppjkTelp || "" },
    sertaKeabsahan: p.letterType === SURAT_BC_KUASA && p.sertaKeabsahan !== "tidak",
    sertaAsuransi: p.letterType === SURAT_BC_KUASA && p.sertaAsuransi === "ya",
    moda,
    laut,
    mawb: p.mawbNo || p.mawbTgl ? suratNoTgl(p.mawbNo, p.mawbTgl) : awbLama[0] || "",
    hawb: p.hawbNo || p.hawbTgl ? suratNoTgl(p.hawbNo, p.hawbTgl) : awbLama[1] || "",
    invoice,
    nilai: p.nilaiBarang || "",
    penerbit: p.shipper || "",
    consignee: p.consignee || (p.letterType === SURAT_BC_FUNGSI ? SURAT_BC_PERUSAHAAN.nama : ""),
    angkut: p.angkut || p.angkutTgl ? suratNoTgl(p.angkut, p.angkutTgl) : p.flightTiba || "",
    polPod: [p.pol, p.pod].map((x) => String(x || "").trim()).filter(Boolean).join(" / "),
    koliBerat: p.koliBerat || "",
    // Surat Fungsi Barang lama tanpa Jenis Barang: nama-nama barang di tabelnya
    namaBarang:
      p.namaBarang ||
      (Array.isArray(p.itemsFungsi) ? [...new Set(p.itemsFungsi.map((b) => String((b && b.nama) || "").trim()).filter(Boolean))].join(", ") : ""),
    negaraAsal: p.negaraAsal || "",
    recipient: p.recipient || "",
    noAju: p.noAju || "",
    awb: p.awb || [p.mawbNo, p.hawbNo].filter(Boolean).join(" / "),
    flightTiba: p.flightTiba || "",
    tglBayar: p.tglBayar || "",
    // Pernyataan Nilai Asuransi: nomor invoice saja, seperti contohnya
    invoiceNomor: Array.isArray(p.invoiceList)
      ? p.invoiceList.map(suratInvoiceRapi).map((d) => d.nomor).filter(Boolean)
      : String(p.invoiceRef || "").split(/\s*;\s*/).map((baris) => baris.split(/\s+\/\s+/)[0].trim()).filter(Boolean),
    tglPib: p.tglPib || "",
    nilaiCfr: p.nilaiCfr || "",
    nilaiAsuransi: p.nilaiAsuransi || suratHitungAsuransi(p.nilaiCfr),
    barang: (Array.isArray(p.itemsFungsi) ? p.itemsFungsi : []).filter((b) => b && (b.nama || b.fungsi)),
    lampiran: suratLampiranPayload(p).filter((l) => l.foto),
    // Permohonan Temporary Export
    te: suratLihatTemp(p),
  };
}

/* Isian Permohonan Temporary Export. "Dikirim ke" kosong = pabrik pusat
   di negara tujuannya (bagian terakhir Negara Tujuan: "Gwangju, Korea
   Selatan" -> Korea Selatan). */
function suratLihatTemp(p) {
  const isi = (v, bawaan) => String(v == null ? "" : v).replace(/\s+/g, " ").trim() || bawaan || "";
  const tujuan = isi(p.teTujuan);
  const negara = tujuan.split(",").pop().trim();
  return {
    koli: isi(p.teKoli),
    berat: isi(p.teBerat),
    jangka: isi(p.teJangka, SURAT_TE_BAWAAN.jangka),
    lokasi: isi(p.teLokasi, SURAT_TE_BAWAAN.lokasi),
    tujuan,
    keperluan: isi(p.teKeperluan, SURAT_TE_BAWAAN.keperluan),
    alasan: isi(p.teAlasan, SURAT_TE_BAWAAN.alasan).replace(/[.\s]+$/, ""),
    dikirimKe: isi(p.teDikirimKe, negara ? `pabrik pusat kami di ${negara}` : ""),
    barang: (Array.isArray(p.itemsTemp) ? p.itemsTemp : []).map(suratTempRapi).filter((b) => b.nama || b.sn || b.jumlah),
  };
}

// Paragraf: teks biasa, atau potongan berformat [{ teks, b, u, i }]
const suratP = (isi, opsi) => Object.assign({ t: "p", isi }, opsi || {});
const suratTebal = (teks) => ({ teks, b: true });

function suratIdentitasBlok(v, opsi) {
  const kapital = !!(opsi && opsi.kapital);
  const ubah = (x) => (kapital ? String(x || "").toUpperCase() : x);
  return {
    t: "daftar",
    baris: [
      ["Nama", ubah(v.signer)],
      ["Jabatan", ubah(v.signerTitle)],
      [opsi && opsi.labelPerusahaan ? opsi.labelPerusahaan : "Perusahaan", v.perusahaan.nama, { b: !kapital }],
      ["Alamat", ubah(v.perusahaan.alamat)],
    ].concat(opsi && opsi.tanpaNomor ? [] : [["NPWP", v.perusahaan.npwp], ["NIB", v.perusahaan.nib]]),
  };
}

const suratTanggalKota = (v) => `${v.kota}, ${suratTanggalPanjang(v.tanggal)}`;

function suratBlokKuasa(v) {
  const awbLbl = v.laut ? ["MBL", "HBL"] : ["MAWB", "HAWB"];
  return [
    { t: "judul", baris: ["SURAT - KUASA", "PENGAJUAN PEMBERITAHUAN PABEAN"] },
    { t: "nomor", teks: `Nomor : ${v.nomor}` },
    suratP("Yang bertanda tangan di bawah ini :"),
    suratIdentitasBlok(v),
    suratP("Dengan ini memberikan kuasa kepada yang disebutkan di bawah ini :"),
    {
      t: "daftar",
      baris: [
        ["Nama PPJK", v.ppjk.nama],
        ["NPWP", v.ppjk.npwp],
        ["Nama Pimpinan PPJK", v.ppjk.pimpinan],
        ["Alamat PPJK", v.ppjk.alamat],
        ["No. Telp/Fax", v.ppjk.telp],
      ],
    },
    suratP(
      "Selanjutnya di dalam Surat Kuasa ini disebut sebagai PENERIMA KUASA, guna bertindak untuk dan atas nama pemberi kuasa untuk pengajuan pemberitahuan pabean pada Kantor Pelayanan Bea dan Cukai yang bersangkutan atas impor barang tersebut di bawah ini :",
      { rata: true },
    ),
    {
      t: "daftar",
      baris: [
        [`No. / Tgl. ${awbLbl[0]}`, v.mawb],
        [`No. / Tgl. ${awbLbl[1]}`, v.hawb],
        ["No. / Tgl. Invoice", v.invoice.join("\n")],
        ["Total Invoice", v.nilai],
        ["Nama Penerbit Invoice", v.penerbit],
        ["Nama Barang", v.namaBarang],
      ],
    },
    suratP(
      "Pemberi kuasa dengan ini menyatakan bertanggung jawab sepenuhnya atas kebenaran dokumen yang diserahkan kepada yang diberi kuasa, dan atas segala kewajiban kepabeanan sebagaimana dimaksud Undang-Undang Nomor 17 Tahun 2006 tentang Perubahan atas Undang-Undang Nomor 10 Tahun 1995 tentang Kepabeanan.",
      { rata: true },
    ),
    {
      t: "ttd",
      tebal: true,
      tanggal: suratTanggalKota(v),
      kiri: { judul: "Penerima Kuasa", nama: v.ppjk.pimpinan },
      kanan: { judul: "Yang memberi kuasa,", nama: v.signer },
    },
  ];
}

function suratBlokKeabsahan(v) {
  const pt = v.perusahaan.nama;
  return [
    { t: "judul", baris: ["SURAT PERNYATAAN KEABSAHAN INVOICE"] },
    suratP("Yang bertanda tangan di bawah ini :"),
    suratIdentitasBlok(v),
    suratP(
      "Sehubungan dengan kewajiban untuk menyertakan Asli Dokumen Pelengkap sebagaimana diatur dalam Keputusan Direktur Jenderal Bea & Cukai Nomor KEP-07/BC/2003 tentang Petunjuk Pelaksanaan Tatalaksana Kepabeanan dan Cukai Nomor KEP-68/BC/2003, menyatakan dan menjamin kebenaran hal-hal sebagai berikut:",
      { rata: true },
    ),
    {
      t: "butir",
      daftar: [
        {
          no: "1.",
          isi: "Bahwa dalam melakukan kegiatan impor, terdapat dokumen Invoice, Packing List, dan dokumen Bill of Lading atau Airwaybill yang dikeluarkan oleh pihak yang berwenang mengeluarkan dokumen tersebut yang dikirim melalui media elektronik;",
        },
        {
          no: "2.",
          isi: "Dokumen sebagaimana dimaksud dalam butir 1 yang diserahkan sebagai Dokumen Pelengkap Pabean :",
          anak: [
            { no: "a.", isi: "bukan merupakan dokumen yang dihasilkan dari mesin fotokopi atau faksimili;" },
            { no: "b.", isi: `merupakan dokumen resmi perusahaan yang diakui kebenarannya dan mengikat baik secara administratif maupun hukum antara ${pt} dengan pihak yang mengeluarkan dokumen;` },
            { no: "c.", isi: `diakui sebagai dokumen asli sebagaimana disyaratkan dalam Lampiran II, III, dan IV KEP-07/BC/2003 apabila telah ditandai/dibubuhi stempel “ASLI” disertai stempel ${pt};` },
            { no: "d.", isi: `merupakan alat bukti yang sah dalam proses peradilan di seluruh wilayah hukum antara Direktorat Jenderal Bea & Cukai dan ${pt};` },
            { no: "e.", isi: `Surat Pernyataan ini berlaku sejak tanggal yang tertera dalam Surat Pernyataan ini dan berakhir pada saat ${pt} mengadakan perubahan/pencabutan atas Surat Pernyataan ini.` },
          ],
        },
      ],
    },
    suratP(
      "Demikian Surat Pernyataan ini dibuat dan diserahkan secara terpusat kepada Direktur Jenderal Bea dan Cukai u.b. Direktur Teknis Kepabeanan Direktorat Jenderal Bea dan Cukai dan berlaku di Kantor Wilayah IV Bea dan Cukai Tanjung Priok (Kantor Pelayanan Bea dan Cukai Tanjung Priok I/II/III) dan Kanwil V (Kantor Pelayanan Bea dan Cukai Soekarno-Hatta) untuk dipergunakan sebagaimana mestinya.",
      { rata: true },
    ),
    { t: "ttd", tebal: true, tanggal: suratTanggalKota(v), kanan: { judul: "Yang membuat pernyataan,", nama: v.signer } },
  ];
}

/* Surat Pernyataan Nilai Asuransi (berkas contoh SURAT_PERNYATAAN_ASURANSI):
   tanpa nomor surat, seperti contohnya; Nilai Asuransi = 0,5% Nilai CFR. */
function suratBlokAsuransi(v) {
  return [
    { t: "judul", baris: ["SURAT PERNYATAAN NILAI ASURANSI"] },
    suratP([suratTebal("Yang bertanda tangan di bawah ini :")]),
    {
      t: "daftar",
      lebarLabel: 54,
      baris: [
        ["Nama", v.signer],
        ["Jabatan", v.signerTitle],
        ["Nama Perusahaan", v.perusahaan.nama, { b: true }],
        ["NPWP", v.perusahaan.npwp],
        ["Alamat", v.perusahaan.alamat],
      ],
    },
    suratP([suratTebal("Dengan ini menyatakan bahwa :")]),
    suratP(
      "Nilai asuransi yang tercantum pada Pemberitahuan Impor Barang (PIB) tersebut mengacu pada ketentuan Peraturan Direktur Jenderal Bea dan Cukai Nomor PER-02/BC/2005 Pasal 6 ayat (2), dengan perhitungan nilai asuransi sebesar 0,5% (nol koma lima persen) dari Nilai CFR (Cost and Freight).",
      { rata: true },
    ),
    suratP([suratTebal("Data PIB terkait :")]),
    {
      t: "daftar",
      lebarLabel: 54,
      baris: [
        ["Nomor Aju PIB", v.noAju],
        ["Tanggal PIB", suratTglDok(v.tglPib)],
        ["Nomor Invoice", v.invoiceNomor.join(", ")],
        ["Nilai CFR", v.nilaiCfr],
        ["Nilai Asuransi (0,5% CFR)", v.nilaiAsuransi],
      ],
    },
    suratP(
      "Demikian surat pernyataan ini dibuat dengan sebenar-benarnya untuk dapat dipergunakan sebagaimana mestinya dan sebagai penjelasan atas penetapan nilai asuransi pada PIB dimaksud.",
      { rata: true },
    ),
    { t: "ttd", tanggal: suratTanggalKota(v), kanan: { judul: "Hormat kami,", nama: v.signer } },
  ];
}

function suratBlokFungsi(v) {
  const awbLbl = v.laut ? ["HBL", "MBL"] : ["HAWB", "MAWB"];
  const blok = [
    { t: "judul", baris: ["SURAT KETERANGAN FUNGSI BARANG"] },
    suratP("Dengan hormat,"),
    suratP(`Menunjuk surat ${v.recipient || "Kantor Pelayanan Utama Bea dan Cukai"} tentang permintaan data tambahan, maka bersama ini dapat kami jelaskan sebagai berikut :`, { rata: true }),
    {
      t: "daftar",
      baris: [
        ["Consignee", v.consignee],
        [`${awbLbl[0]} No`, v.hawb],
        [`${awbLbl[1]} No`, v.mawb],
        [`${v.laut ? "Vessel" : "Flight"} / Date`, v.angkut],
        ["POL / POD", v.polPod],
        ["Party", v.koliBerat],
        ["Jenis Barang", v.namaBarang],
        ["Nomor & Tanggal Invoice", v.invoice.join("\n")],
        ["Value", v.nilai],
        ["Negara Asal", v.negaraAsal],
      ],
    },
  ];
  let bagian = 0;
  if (v.barang.length) {
    bagian++;
    blok.push({ t: "subjudul", teks: `${bagian}. NAMA DAN FUNGSI BARANG` }, { t: "tabelFungsi", baris: v.barang });
  }
  if (v.lampiran.length) {
    bagian++;
    const no = bagian;
    blok.push({ t: "subjudul", teks: `${no}. LAMPIRAN` }, { t: "foto", daftar: v.lampiran.map((l, i) => ({ label: `${no}.${i + 1} ${l.ket}`.trim(), foto: l.foto })) });
  }
  blok.push(
    suratP("Demikian kami jelaskan sebagai bahan pertimbangan, atas bantuannya kami ucapkan terima kasih.", { rata: true }),
    { t: "ttd", tanggal: suratTanggalKota(v), kanan: { judul: "Hormat kami,", nama: v.signer } },
  );
  return blok;
}

function suratBlokTanpaBayar(v) {
  return [
    { t: "judul", baris: ["SURAT PERNYATAAN TANPA BUKTI BAYAR"] },
    { t: "nomor", teks: `Nomor : ${v.nomor}` },
    suratP("Yang bertanda tangan di bawah ini :"),
    suratIdentitasBlok(v, { kapital: true, labelPerusahaan: "Nama Perusahaan", tanpaNomor: true }),
    suratP("Dengan ini menyatakan bahwa barang kiriman kami dengan data sebagai berikut :"),
    {
      t: "daftar",
      baris: [
        ["Nomor Aju", v.noAju],
        ["MAWB / HAWB", v.awb],
        ["Nama Barang", v.namaBarang],
        ["Koli / Berat", v.koliBerat],
        [suratLabelAngkut(v.moda, " / Tanggal"), v.flightTiba],
        ["Negara Asal", v.negaraAsal],
        ["Nilai Barang", v.nilai],
      ],
    },
    suratP(
      [
        { teks: "tidak memiliki bukti bayar, karena pembayaran kepada pengirim baru akan dilakukan pada tanggal " },
        suratTebal(suratTanggalPanjang(v.tglBayar) || "-"),
        { teks: " sesuai termin pembayaran yang disepakati. Dengan ini kami menyatakan tidak mempunyai bukti bayar (dokumentasi pembayaran) kepada pengirim atas barang tersebut di atas." },
      ],
      { rata: true },
    ),
    suratP("Demikian surat pernyataan ini kami buat dengan sebenar-benarnya untuk dapat dipergunakan sebagaimana mestinya. Atas bantuan dan kebijaksanaan Bapak/Ibu, kami ucapkan terima kasih.", { rata: true }),
    { t: "ttd", tanggal: suratTanggalKota(v), kanan: { judul: "Hormat kami,", nama: v.signer, jabatan: v.signerTitle } },
  ];
}

/* ------------------------------------------------------------------
   PERMOHONAN TEMPORARY EXPORT -- tiga surat, satu pengajuan, satu nomor
   (berkas contoh pengguna: Surat Permohonan, POA & Surat Pernyataan).
   Seluruh informasinya sama dengan contoh; kalimatnya dirapikan, data
   barang disusun dalam daftar "label : isi", tanda tangan tunggal di
   kanan, ruang meterai 10.000 seperti surat lain.
------------------------------------------------------------------ */
// Kantor bea cukai -> pintu keluarnya ("melalui Bandara Soekarno-Hatta")
const suratTeMelalui = (kantor) => (/priok/i.test(String(kantor || "")) ? "Pelabuhan Tanjung Priok" : "Bandara Soekarno-Hatta");
// Penerima surat permohonan: "Kepala " + kantor (sudah diawali "Kepala" dibiarkan)
const suratTeKepada = (kantor) => {
  const k = String(kantor || SURAT_BC_KANTOR.soetta).trim();
  return /^kepala\b/i.test(k) ? k : `Kepala ${k}`;
};
const suratTeNama = (te) => te.barang.map((b) => b.nama).filter(Boolean);
const suratTeSn = (te) => te.barang.map((b) => b.sn).filter(Boolean);

function suratBlokTeMohon(v) {
  const te = v.te;
  return [
    { t: "daftar", rata: true, lebarLabel: 24, baris: [["Nomor", v.nomor], ["Lampiran", "-"], ["Perihal", suratPerihalBawaan(SURAT_BC_TEMP_EKSPOR), { b: true }]] },
    suratP(`Kepada Yth.\n${suratTeKepada(v.recipient)}\ndi Jakarta`, { jarak: true }),
    suratP("Dengan hormat,"),
    suratP(
      "Bersama ini kami mengajukan permohonan izin Ekspor Sementara untuk diimpor kembali ke Indonesia, dengan mengikuti peraturan perundang-undangan yang berlaku pada Kantor Pelayanan Bea dan Cukai. Adapun data barang tersebut adalah sebagai berikut :",
      { rata: true },
    ),
    {
      t: "daftar",
      baris: [
        ["Nama Eksportir", v.perusahaan.nama],
        ["Jenis Barang", suratTeNama(te).join(", ")],
        ["Jumlah Barang", te.koli],
        ["No. Invoice", v.invoiceNomor.join(", ")],
        ["Nilai Invoice", v.nilai],
        ["Berat", te.berat],
        ["Jangka Waktu", te.jangka],
        ["Lokasi", te.lokasi],
        ["Negara Tujuan", te.tujuan],
        ["Serial Number", suratTeSn(te).join(", ")],
      ],
    },
    suratP(`Adapun tujuan barang diekspor sementara adalah untuk dilakukan ${te.keperluan}, mengingat ${te.alasan}.`, { rata: true }),
    suratP("Demikian Surat Permohonan Ekspor Sementara ini kami ajukan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.", { rata: true }),
    { t: "ttd", tanggal: suratTanggalKota(v), kanan: { judul: "Hormat kami,", pt: v.perusahaan.nama, nama: v.signer, jabatan: v.signerTitle } },
  ];
}

function suratBlokTeKuasa(v) {
  const te = v.te;
  const namaBarang = te.barang.map((b) => [b.nama, b.sn ? `S/N : ${b.sn}` : ""].filter(Boolean).join(" ")).filter(Boolean);
  return [
    { t: "judul", baris: ["SURAT KUASA", "PELAKSANAAN PENGURUSAN DOKUMEN", "DAN BARANG EKSPOR SEMENTARA"] },
    { t: "nomor", teks: `Nomor : ${v.nomor}` },
    suratP("Yang bertanda tangan di bawah ini :"),
    {
      t: "daftar",
      baris: [
        ["Nama", v.signer],
        ["Jabatan", v.signerTitle],
        ["Nama Perusahaan", v.perusahaan.nama, { b: true }],
        ["NPWP", v.perusahaan.npwp],
        ["Alamat", v.perusahaan.alamat],
        ["NIB", v.perusahaan.nib],
        ["Telp / Fax", v.perusahaan.telp],
      ],
    },
    suratP("Selanjutnya dalam Surat Kuasa ini disebut sebagai PEMBERI KUASA, dengan ini memberi kuasa kepada :", { rata: true }),
    {
      t: "daftar",
      baris: [
        ["Nama PPJK", v.ppjk.nama, { b: true }],
        ["NPWP", v.ppjk.npwp],
        ["Nama Pimpinan PPJK", v.ppjk.pimpinan],
        ["Alamat PPJK", v.ppjk.alamat],
        ["No. Telp / Fax", v.ppjk.telp],
      ],
    },
    suratP(
      `Selanjutnya di dalam Surat Kuasa ini disebut sebagai PENERIMA KUASA, bertindak untuk dan atas nama PEMBERI KUASA untuk proses pengurusan dokumen dan barang Ekspor Sementara pada Kantor Pelayanan Bea dan Cukai melalui ${suratTeMelalui(v.recipient)}, dengan data sebagai berikut :`,
      { rata: true },
    ),
    {
      t: "daftar",
      baris: [
        ["Nama Eksportir", v.perusahaan.nama],
        ["Nama Barang", namaBarang.join("\n")],
        ["Jumlah Barang", te.koli],
        ["No. Invoice", v.invoiceNomor.join(", ")],
        ["Nilai Invoice", v.nilai],
        ["Berat", te.berat],
        ["Jangka Waktu", te.jangka],
        ["Negara Tujuan", te.tujuan],
      ],
    },
    suratP(
      "Pemberi Kuasa dengan ini menyatakan bertanggung jawab sepenuhnya atas kebenaran serta keaslian dokumen yang diserahkan kepada Penerima Kuasa, dan atas segala kewajiban kepabeanan sebagaimana dimaksud Undang-Undang Nomor 10 Tahun 1995 tentang Kepabeanan sebagaimana telah diubah dengan Undang-Undang Nomor 17 Tahun 2006.",
      { rata: true },
    ),
    {
      t: "ttd",
      tanggal: suratTanggalKota(v),
      kiri: { judul: "Penerima Kuasa,", pt: v.ppjk.nama, nama: v.ppjk.pimpinan },
      kanan: { judul: "Pemberi Kuasa,", pt: v.perusahaan.nama, nama: v.signer, jabatan: v.signerTitle },
    },
  ];
}

function suratBlokTePernyataan(v) {
  const te = v.te;
  return [
    { t: "judul", baris: ["SURAT PERNYATAAN"] },
    suratP("Yang bertanda tangan di bawah ini :"),
    {
      t: "daftar",
      baris: [
        ["Nama", v.signer],
        ["Jabatan", v.signerTitle],
        ["Nama Perusahaan", v.perusahaan.nama, { b: true }],
        ["Alamat", v.perusahaan.alamat],
      ],
    },
    suratP("Dengan ini menyatakan bahwa barang kami di bawah ini :"),
    {
      t: "tabel",
      kolom: [
        { judul: "NO", lebar: 12, tengah: true },
        { judul: "NAMA BARANG", lebar: 63 },
        { judul: "SERIAL NUMBER", lebar: 50 },
        { judul: "JUMLAH", lebar: 30, tengah: true },
      ],
      baris: (te.barang.length ? te.barang : [{ nama: "", sn: "", jumlah: "" }]).map((b, i) => [String(i + 1), b.nama, b.sn, b.jumlah]),
    },
    suratP(
      `adalah benar barang milik kami dan akan dikirim ke ${te.dikirimKe || "pabrik pusat kami"} untuk dilakukan ${te.keperluan}, kemudian akan diimpor kembali (re-import) ke Indonesia, dan tidak ada transaksi jual beli atas barang tersebut.`,
      { rata: true },
    ),
    suratP("Demikian surat pernyataan ini kami buat dengan sebenar-benarnya, agar dapat dipergunakan sebagaimana mestinya.", { rata: true }),
    { t: "ttd", tanggal: suratTanggalKota(v), kanan: { judul: "Yang membuat pernyataan,", nama: v.signer, jabatan: v.signerTitle } },
  ];
}

/* Isi satu surat = daftar SURAT (tiap surat mulai di halaman baru):
   Surat Kuasa + Pernyataan Keabsahan Invoice (+ Pernyataan Nilai Asuransi
   untuk kiriman CIF / CIP) = dua / tiga. { blok, rapat }: `rapat` = huruf
   11pt (Surat Kuasa & Pernyataan Keabsahan -- isinya padat, dengan 12pt
   tanda tangannya terlempar ke halaman kedua). */
function suratBlokSurat(row) {
  const v = suratLihat(row);
  const surat = (blok, rapat) => ({ blok, rapat: !!rapat });
  if (v.jenis === SURAT_BC_KUASA)
    return [surat(suratBlokKuasa(v), true)]
      .concat(v.sertaKeabsahan ? [surat(suratBlokKeabsahan(v), true)] : [])
      .concat(v.sertaAsuransi ? [surat(suratBlokAsuransi(v))] : []);
  if (v.jenis === SURAT_BC_KEABSAHAN) return [surat(suratBlokKeabsahan(v), true)];
  if (v.jenis === SURAT_BC_ASURANSI) return [surat(suratBlokAsuransi(v))];
  if (v.jenis === SURAT_BC_FUNGSI) return [surat(suratBlokFungsi(v))];
  if (v.jenis === SURAT_BC_TANPA_BAYAR) return [surat(suratBlokTanpaBayar(v))];
  // Permohonan Temporary Export: Permohonan, Surat Kuasa (padat: 11pt), Pernyataan
  if (v.jenis === SURAT_BC_TEMP_EKSPOR) return [surat(suratBlokTeMohon(v)), surat(suratBlokTeKuasa(v), true), surat(suratBlokTePernyataan(v))];
  return [];
}

// Nama berkas surat: "DDI-059-EXIM-LOG-XII-2026 Surat Kuasa DD-DI26121101"
function suratNamaBerkas(row) {
  const p = (row && row.payload) || {};
  const n = SURAT_BC_NAMA[p.letterType];
  const nomor = typeof ciplNamaBerkas === "function" ? ciplNamaBerkas(row && row.doc_number) : String((row && row.doc_number) || "Surat");
  const inv = (Array.isArray(p.invoiceList) && p.invoiceList[0] && p.invoiceList[0].nomor) || String(p.invoiceRef || "").split(/\s+\/\s+|;/)[0] || "";
  return [nomor, n ? n.pendek : "", inv]
    .map((x) => String(x || "").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" ")
    .slice(0, 150);
}

/* ------------------------------------------------------------------
   CETAK HTML
------------------------------------------------------------------ */
// Titik dua sesudah spasi tidak boleh tertinggal sendirian di awal baris ("... Pabean :")
const suratTitikDua = (teks) => String(teks == null ? "" : teks).replace(/ :(?=\s|$)/g, "\u00a0:");

function suratIsiHtml(isi) {
  const potong = Array.isArray(isi) ? isi : [{ teks: isi }];
  return potong
    .map((r) => {
      let h = escapeHtml(suratTitikDua(r.teks)).replace(/\n/g, "<br>");
      if (r.b) h = `<b>${h}</b>`;
      if (r.u) h = `<u>${h}</u>`;
      if (r.i) h = `<i>${h}</i>`;
      return h;
    })
    .join("");
}

const suratNilaiAtauStrip = (v) => (String(v == null ? "" : v).trim() ? String(v) : "-");

function suratFotoUntukCetak(foto, peta) {
  const k = suratFotoKunci(foto);
  const ada = peta && peta.has(k) ? peta.get(k) : null;
  if (ada && ada.dataUrl) return ada.dataUrl;
  if (foto && foto.dataUrl) return foto.dataUrl;
  return "";
}

function suratBlokHtml(b, peta) {
  switch (b.t) {
    case "judul":
      return `<div class="judul">${b.baris.map((x) => `<div>${escapeHtml(x)}</div>`).join("")}</div>`;
    case "nomor":
      return `<div class="nomor">${escapeHtml(b.teks)}</div>`;
    case "p": {
      const kelas = [b.rata ? "rata" : "", b.jarak ? "jarak" : ""].filter(Boolean).join(" ");
      return `<p${kelas ? ` class="${kelas}"` : ""}>${suratIsiHtml(b.isi)}</p>`;
    }
    case "daftar": {
      // Lebar kolom label: bawaan 46 mm; blok berlabel panjang membawa lebarLabel (mm).
      // `rata`: tanpa menjorok (Nomor / Lampiran / Perihal di kepala surat)
      const lebar = b.lebarLabel ? ` style="width:${Number(b.lebarLabel)}mm"` : "";
      return `<table class="daftar${b.rata ? " daftar--rata" : ""}">${b.baris
        .map(([k, v, gaya]) => `<tr><td class="d-k"${lebar}>${escapeHtml(k)}</td><td class="d-t">:</td><td class="d-v">${suratIsiHtml([Object.assign({ teks: suratNilaiAtauStrip(v) }, gaya || {})])}</td></tr>`)
        .join("")}</table>`;
    }
    case "butir":
      return `<ol class="butir">${b.daftar
        .map(
          (x) => `<li><span class="b-no">${escapeHtml(x.no)}</span><div class="b-isi">${suratIsiHtml(x.isi)}${
            x.anak ? `<ol class="butir butir--anak">${x.anak.map((y) => `<li><span class="b-no">${escapeHtml(y.no)}</span><div class="b-isi">${suratIsiHtml(y.isi)}</div></li>`).join("")}</ol>` : ""
          }</div></li>`,
        )
        .join("")}</ol>`;
    case "subjudul":
      return `<div class="subjudul">${escapeHtml(b.teks)}</div>`;
    case "tabel": {
      // Tabel bergaris berkepala (barang Surat Pernyataan Temporary Export); lebar kolom dalam mm
      const total = b.kolom.reduce((x, k) => x + k.lebar, 0) || 1;
      return `<table class="fungsi tabel-data"><colgroup>${b.kolom.map((k) => `<col style="width:${((k.lebar / total) * 100).toFixed(2)}%">`).join("")}</colgroup>
        <thead><tr>${b.kolom.map((k) => `<th>${escapeHtml(k.judul)}</th>`).join("")}</tr></thead>
        <tbody>${b.baris
          .map((r) => `<tr>${r.map((x, c) => `<td${b.kolom[c].tengah ? ' class="tengah"' : ""}>${escapeHtml(suratNilaiAtauStrip(x))}</td>`).join("")}</tr>`)
          .join("")}</tbody></table>`;
    }
    case "tabelFungsi":
      return `<table class="fungsi"><colgroup><col style="width:32%"><col></colgroup>
        <thead><tr><th>NAMA BARANG</th><th>FUNGSI BARANG</th></tr></thead>
        <tbody>${b.baris
          .map((x) => `<tr><td>${escapeHtml(x.nama || "")}${x.hs ? `<div class="hs">HS CODE : ${escapeHtml(x.hs)}</div>` : ""}</td><td class="rata">${suratIsiHtml(x.fungsi || "")}</td></tr>`)
          .join("")}</tbody></table>`;
    case "foto": {
      const satu = b.daftar.length === 1;
      return `<div class="foto-grid${satu ? " foto-grid--satu" : ""}">${b.daftar
        .map((x) => {
          const src = suratFotoUntukCetak(x.foto, peta);
          return `<figure><figcaption>${escapeHtml(x.label)}</figcaption>${
            src ? `<img src="${escapeAttr(src)}" alt="">` : `<div class="foto-hilang">${escapeHtml("Foto tidak ditemukan")}</div>`
          }</figure>`;
        })
        .join("")}</div>`;
    }
    case "ttd": {
      const kolom = (k, tanggal) => `<div class="ttd-kol">
          <div class="ttd-tgl">${tanggal ? escapeHtml(tanggal) : "&nbsp;"}</div>
          <div class="ttd-judul">${escapeHtml(k.judul)}</div>
          ${k.pt ? `<div class="ttd-pt">${escapeHtml(k.pt)}</div>` : ""}
          <div class="ttd-ruang"></div>
          <div class="ttd-nama">${escapeHtml(String(k.nama || "").toUpperCase()) || "&nbsp;"}</div>
          ${k.jabatan ? `<div class="ttd-jabatan">${escapeHtml(k.jabatan)}</div>` : ""}
        </div>`;
      const kelas = `ttd${b.kiri ? " ttd--dua" : ""}${b.tebal ? " ttd--tebal" : ""}`;
      return b.kiri
        ? `<div class="${kelas}">${kolom(b.kiri, "")}${kolom(b.kanan, b.tanggal)}</div>`
        : `<div class="${kelas}">${kolom(b.kanan, b.tanggal)}</div>`;
    }
    default:
      return "";
  }
}

/* Satu surat (bisa lebih dari satu halaman surat) sebagai HTML. Kop di
   <thead>: ikut berulang di tiap halaman kertas saat dicetak, seperti
   kop di halaman kedua berkas contoh. `peta` = foto yang sudah diambil
   (suratFotoSiapkan); tanpa itu foto Storage tampil sebagai kotak. */
/* Blok-blok satu surat. Paragraf penutup + tanda tangan satu kesatuan
   (.ttd-ikat): tidak muat di halaman itu -> pindah bersama ke halaman
   berikutnya, tanda tangan tidak pernah sendirian di halaman baru. */
function suratIsiLembarHtml(blok, peta) {
  const i = blok.findIndex((b) => b.t === "ttd");
  const html = (daftar) => daftar.map((b) => suratBlokHtml(b, peta)).join("");
  if (i < 0) return html(blok);
  const awal = i > 0 && blok[i - 1].t === "p" ? i - 1 : i;
  return `${html(blok.slice(0, awal))}<div class="ttd-ikat">${html(blok.slice(awal, i + 1))}</div>${html(blok.slice(i + 1))}`;
}

function suratBcHtml(row, peta) {
  return suratBlokSurat(row)
    .map(
      (s) => `
  <section class="lembar${s.rapat ? " lembar--rapat" : ""}">
    <table class="lembar-tata">
      <thead><tr><td><div class="tepi-atas"></div>${kopSuratHtml()}<div class="jarak-kop"></div></td></tr></thead>
      <tfoot><tr><td><div class="tepi-bawah"></div></td></tr></tfoot>
      <tbody><tr><td class="lembar-isi">${suratIsiLembarHtml(s.blok, peta)}</td></tr></tbody>
    </table>
  </section>`,
    )
    .join("");
}

function suratBcCss() {
  return `
  /* TEPI FORMAL A4 (SURAT_TEPI): kiri 30, kanan 25, bawah 25 mm; kop 15 mm
     dari tepi atas. Margin kertas (@page) SENGAJA NOL -- seperti cetakan
     lain aplikasi ini: dengan margin @page peramban ikut mencetak kop &
     kaki bawaannya di tepi kertas (tanggal-jam, judul, alamat berkas,
     "1/1"). Jarak ke tepi datang dari isi lembar sendiri: kiri & kanan =
     padding .lembar, atas & bawah = kepala (.tepi-atas, di atas kop) &
     kaki (.tepi-bawah) tabel .lembar-tata -- peramban mengulang kepala &
     kaki tabel di TIAP halaman cetak, jadi halaman kedua surat panjang
     juga bertepi atas & bawah. */
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  /* Jarak baris 1,25 = 1,1 spasi Word (w:line 264) untuk Times New Roman --
     cetakan & berkas Word berganti halaman di tempat yang sama */
  body { margin: 0; font-family: "Times New Roman", Times, serif; color: #000; font-size: 12pt; line-height: 1.25; }
  /* Satu surat = mulai di lembar baru; di layar setinggi A4 dengan tepi yang sama */
  .lembar { width: 210mm; min-height: 297mm; padding: 0 ${SURAT_TEPI.kanan}mm 0 ${SURAT_TEPI.kiri}mm; page-break-after: always; break-after: page; }
  .lembar:last-child { page-break-after: auto; break-after: auto; }
  @media print {
    .lembar { width: auto; min-height: 0; }
  }
  .tepi-atas { height: ${SURAT_TEPI.atas}mm; }
  .tepi-bawah { height: ${SURAT_TEPI.bawah}mm; }
  .lembar-tata { width: 100%; border-collapse: collapse; }
  .lembar-tata > thead > tr > td, .lembar-tata > tbody > tr > td, .lembar-tata > tfoot > tr > td { padding: 0; vertical-align: top; }
  .lembar-tata > thead { display: table-header-group; }
  .lembar-tata > tfoot { display: table-footer-group; }
  /* Garis tipis kop menggantung 1,4 mm di bawah kotaknya: diberi ruang
     di sel kepala supaya tidak terpotong di halaman kertas berikutnya */
  .lembar-tata > thead > tr > td { padding-bottom: 1.4mm; }
  /* Isi surat ±2 baris di bawah garis kop -- di kepala tabel, jadi
     halaman lanjutan juga berjarak sama dari kopnya */
  .jarak-kop { height: 8mm; }

  /* KOP SURAT bersama (kopSuratCss, surat-jalan-print.js): sama persis
     dengan Form Pengajuan Dana & Surat Jalan Export -- logo, nama,
     alamat, garis tebal-tipis. */
${kopSuratCss()}

  .judul { text-align: center; font-weight: 700; font-size: 13pt; text-decoration: underline; line-height: 1.35; margin: 0 0 1mm; }
  .nomor { text-align: center; margin: 0 0 5mm; }
  .judul + p { margin-top: 5mm; }
  p { margin: 0 0 2.4mm; }
  .rata { text-align: justify; }
  .daftar { border-collapse: collapse; margin: 0 0 3.4mm 8mm; width: calc(100% - 8mm); }
  .daftar--rata { margin-left: 0; width: 100%; margin-bottom: 5mm; }
  p.jarak { margin-bottom: 5mm; }
  .daftar td { padding: 0.25mm 0; vertical-align: top; }
  .d-k { width: 46mm; } .d-t { width: 5mm; }
  .butir, .butir--anak { list-style: none; margin: 0 0 3mm; padding: 0; }
  .butir > li { display: flex; gap: 0; margin: 0 0 1.2mm; }
  .b-no { flex: 0 0 7mm; }
  .b-isi { flex: 1 1 auto; text-align: justify; }
  .butir--anak { margin: 1mm 0 0; }
  .butir--anak > li { margin: 0 0 0.8mm; }
  .subjudul { font-weight: 700; margin: 4mm 0 2mm; break-after: avoid; page-break-after: avoid; }
  .fungsi { width: 100%; border-collapse: collapse; margin: 0 0 4mm; font-size: 11.5pt; line-height: 1.3; }
  .fungsi th, .fungsi td { border: 1px solid #000; padding: 1.6mm 2.4mm; vertical-align: top; }
  .fungsi th { background: #f0f0f0; text-align: center; }
  .fungsi tr { break-inside: avoid; page-break-inside: avoid; }
  .fungsi .hs { margin-top: 2mm; font-size: 10.5pt; }
  .tabel-data th { font-size: 11pt; }
  .tabel-data td { vertical-align: middle; }
  .tabel-data td.tengah { text-align: center; }
  .foto-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm 6mm; margin: 0 0 4mm; }
  .foto-grid--satu { grid-template-columns: 1fr; justify-items: start; }
  .foto-grid figure { margin: 0; break-inside: avoid; page-break-inside: avoid; }
  .foto-grid figcaption { margin: 0 0 1.5mm; }
  .foto-grid img { display: block; max-width: 100%; max-height: 85mm; border: 0.2mm solid #bbb; }
  .foto-grid--satu img { max-width: 120mm; max-height: 100mm; }
  .foto-hilang { width: 60mm; height: 40mm; border: 0.3mm dashed #999; display: flex; align-items: center; justify-content: center; color: #666; font-size: 10pt; }
  /* TANDA TANGAN: blok selebar baris terlebarnya (max-content) menempel
     ke tepi KANAN isi -- kota & tanggal berakhir sejajar paragraf di
     atasnya -- dan semua barisnya RATA KIRI satu garis: kota & tanggal,
     salam penutup, nama, jabatan. Tidak terbungkus selama muat. Ruang di
     atas nama = meterai tempel 10.000 (21 x 28,95 mm) + tanda tangan.
     Surat Kuasa dua kolom: Penerima Kuasa di tepi kiri, Yang memberi
     kuasa di tepi kanan, namanya sebaris. Paragraf penutup + tanda
     tangan tidak terpisah halaman (.ttd-ikat). */
  .ttd-ikat { break-inside: avoid; page-break-inside: avoid; }
  .ttd { display: flex; justify-content: flex-end; gap: 10mm; margin: 6mm 0 0; text-align: left; break-inside: avoid; page-break-inside: avoid; }
  .ttd--dua { justify-content: space-between; }
  .ttd-kol { flex: 0 1 auto; width: max-content; max-width: 100%; }
  .ttd--tebal .ttd-judul { font-weight: 700; }
  .ttd-ruang { height: ${SURAT_RUANG_METERAI}mm; }
  .ttd-nama { font-weight: 700; text-decoration: underline; }
  .ttd-pt { font-weight: 700; }
  /* Surat Kuasa & Pernyataan Keabsahan: isinya padat -- 11pt supaya satu lembar */
  .lembar--rapat { font-size: 11pt; line-height: 1.15; }
  .lembar--rapat .judul { font-size: 12pt; }
  .lembar--rapat p { margin-bottom: 2mm; }
  .lembar--rapat .daftar { margin-bottom: 2.4mm; }
  .lembar--rapat .ttd { margin-top: 4mm; }
  `;
}

/* Kotak cetak aplikasi (ui/cetak-modal.js) berisi satu surat atau
   lebih -- tiap surat mulai di lembar baru, urutan yang diberikan. Foto
   diambil dulu (Storage) lalu ditanam -- kotak cetak tidak memuat apa pun
   dari jaringan. opsi: { jenis, nomor, judulBerkas, judul } */
function suratBukaCetak(rows, opsi) {
  const o = opsi || {};
  return bukaModalCetak({
    jenis: o.jenis,
    nomor: o.nomor,
    judulBerkas: o.judulBerkas,
    muat: async () => {
      const peta = typeof suratFotoSiapkan === "function" ? await suratFotoSiapkan(rows) : new Map();
      const gagal = typeof suratFotoGagal === "function" ? suratFotoGagal(peta) : 0;
      if (gagal) showToast(tt(`${gagal} foto lampiran tidak bisa diambil — ditandai "Foto tidak ditemukan".`, `${gagal} attachment photo(s) could not be fetched — marked "Foto tidak ditemukan".`), "warning");
      return `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<title>${escapeHtml(o.judul || "Surat")}</title>
<style>${suratBcCss()}</style></head>
<body>${rows.map((r) => suratBcHtml(r, peta)).join("")}</body></html>`;
    },
  });
}

/* Cetak satu surat: dari riwayat (rowId), atau baris yang diberikan
   langsung -- pratinjau form & surat yang baru terbit. */
function cetakSuratBc(rowId, rowLangsung) {
  const row = rowLangsung || (docNumHistoryRows || []).find((r) => String(r.id) === String(rowId));
  if (!row || !suratBcBolehCetak(row)) {
    showToast(tt("Data surat tidak ditemukan.", "Letter data not found."), "danger");
    return;
  }
  const nomor = row.doc_number || "";
  return suratBukaCetak([row], {
    jenis: suratNamaJenis((row.payload || {}).letterType) || tt("Surat ke Bea Cukai", "Letter to Customs"),
    nomor,
    judulBerkas: suratNamaBerkas(row) || nomor || "Surat",
    judul: nomor || "Surat",
  });
}

/* PRATINJAU sebelum nomor diterbitkan: isi form apa adanya (foto yang
   belum diunggah ikut tampil), nomornya perkiraan nomor berikutnya. */
function suratPratinjauForm() {
  const panel = suratPanel();
  if (!panel || typeof readDocNumForm !== "function") return;
  const form = readDocNumForm("letter");
  if (!suratJenisBc(form.letterType)) {
    showToast(tt("Pilih jenis surat bea cukai dulu.", "Choose a customs letter type first."), "warning");
    return;
  }
  const payload = {};
  Object.keys(form).forEach((k) => {
    if (k !== "docDate" && k !== "requester" && k !== "department" && form[k] !== "") payload[k] = form[k];
  });
  const elNomor = document.querySelector('[data-dn-preview="letter"]');
  const perkiraan = elNomor ? elNomor.textContent.trim() : "";
  const nomor = perkiraan && perkiraan !== "—" ? perkiraan : "…";
  const ubah = typeof dnEditingId !== "undefined" && dnEditingId ? (docNumHistoryRows || []).find((r) => String(r.id) === String(dnEditingId)) : null;
  return cetakSuratBc(null, { id: "pratinjau", doc_type: "letter", doc_number: ubah ? ubah.doc_number : nomor, doc_date: form.docDate || todayISO(), payload });
}
