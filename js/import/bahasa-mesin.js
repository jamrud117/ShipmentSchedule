"use strict";

/* ==================================================================
   BAHASA MESIN EXIM -> BAHASA APLIKASI (23 Des 2026)

   Mesin pemeriksa (js/import/exim-engine.js) dipakai bersama EXIM Checker
   dan berkasnya sama persis di kedua aplikasi, jadi catatan, nama isian &
   nilai bawaannya ("Not found") tetap miliknya sendiri: istilah teknis,
   sebagian Inggris, sebagian Indonesia. Di sini semuanya ditulis ulang
   TEPAT SEBELUM TAMPIL, singkat dan mengikuti bahasa aplikasi; isi
   hasilnya (yang dibaca kode lain & disimpan) tidak disentuh.

     mesinIsian(nama)   nama isian: "Gross Weight Total" -> "Total Berat Kotor"
     mesinNilai(nilai)  nilai: "Not found" -> "Tidak ada", 2026-10-16 -> 16-10-2026
     mesinCatatan(teks) catatan di bawah isian & catatan pembacaan CIPL

   Teks yang tidak dikenal dibiarkan apa adanya, termasuk catatan yang
   ditulis aplikasi ini sendiri. Dipakai views/checker-view.js,
   features/cek-cetak.js & import/dispatch.js.
   ================================================================== */

/* ---------- nama isian ---------- */

const MESIN_ISIAN = {
  "Invoice Number": ["No. Invoice", "Invoice No."],
  "Invoice Date": ["Tanggal Invoice", "Invoice Date"],
  "Packing List Number": ["No. Packing List", "Packing List No."],
  "Packing List Date": ["Tanggal Packing List", "Packing List Date"],
  "Master BL / AWB Number": ["No. Master B/L-AWB", "Master B/L-AWB No."],
  "Master BL / AWB Date": ["Tanggal Master B/L-AWB", "Master B/L-AWB Date"],
  "House BL / AWB Number": ["No. House B/L-AWB", "House B/L-AWB No."],
  "House BL / AWB Date": ["Tanggal House B/L-AWB", "House B/L-AWB Date"],
  "Estimated Export Date": ["Tanggal Ekspor", "Export Date"],
  "Departure Date (CIPL)": ["Tanggal Berangkat di CIPL", "Departure Date in the CIPL"],
  "Invoice Type": ["Jenis Invoice", "Invoice Type"],
  "Exporter / Shipper (Entity 7)": ["Eksportir (Entitas 7)", "Exporter (Entity 7)"],
  "Exporter Tax ID (Entity 7)": ["NPWP Eksportir (Entitas 7)", "Exporter Tax ID (Entity 7)"],
  "Goods Owner (Entity 2)": ["Pemilik Barang (Entitas 2)", "Goods Owner (Entity 2)"],
  "Goods Owner Tax ID (Entity 2)": ["NPWP Pemilik Barang (Entitas 2)", "Goods Owner Tax ID (Entity 2)"],
  "Buyer (Entity 6)": ["Pembeli (Entitas 6)", "Buyer (Entity 6)"],
  "Buyer Tax ID (Entity 6)": ["Tax ID Pembeli (Entitas 6)", "Buyer Tax ID (Entity 6)"],
  "Consignee (Entity 8)": ["Penerima (Entitas 8)", "Consignee (Entity 8)"],
  "Consignee Tax ID (Entity 8)": ["Tax ID Penerima (Entitas 8)", "Consignee Tax ID (Entity 8)"],
  "Importer / Buyer (Entity 1)": ["Importir (Entitas 1)", "Importer (Entity 1)"],
  "Importer Tax ID (Entity 1)": ["NPWP Importir (Entitas 1)", "Importer Tax ID (Entity 1)"],
  "Supplier / Seller (Entity 9/10)": ["Supplier (Entitas 9 / 10)", "Supplier (Entity 9 / 10)"],
  "Supplier Tax ID (Entity 9/10)": ["Tax ID Supplier (Entitas 9 / 10)", "Supplier Tax ID (Entity 9 / 10)"],
  "Transport Mode": ["Moda", "Mode"],
  "Country of Destination": ["Negara Tujuan", "Country of Destination"],
  "Port of Loading": ["Pelabuhan Muat", "Port of Loading"],
  "Port of Destination": ["Pelabuhan Tujuan", "Port of Destination"],
  "Vessel / Voyage": ["Kapal / Voyage", "Vessel / Voyage"],
  Currency: ["Mata Uang", "Currency"],
  "Total Amount / FOB": ["Total Nilai (FOB)", "Total Amount (FOB)"],
  "Total Amount / CIF": ["Total Nilai (CIF)", "Total Amount (CIF)"],
  "Extraction warning": ["Catatan Pembacaan", "Reading Note"],
  "Net Weight Total": ["Total Berat Bersih", "Total Net Weight"],
  "Gross Weight Total": ["Total Berat Kotor", "Total Gross Weight"],
  "Package Count": ["Jumlah Kemasan", "Package Count"],
};
// Kolom satu barang ("Item 3 Quantity"): bagian sesudah nomornya
const MESIN_KOLOM = {
  existence: ["Barang", "Item"],
  Description: ["Uraian", "Description"],
  Uraian: ["Uraian", "Description"],
  "Kode Barang": ["Kode Barang", "Item Code"],
  Merek: ["Merek", "Brand"],
  Brand: ["Merek", "Brand"],
  Tipe: ["Tipe", "Type"],
  "Type / Specification": ["Tipe / Spesifikasi", "Type / Specification"],
  Ukuran: ["Ukuran", "Size"],
  "Spesifikasi Lain": ["Spesifikasi Lain", "Other Specs"],
  Quantity: ["Jumlah", "Quantity"],
  Unit: ["Satuan", "Unit"],
  "Amount / FOB": ["Nilai (FOB)", "Amount (FOB)"],
  "Amount / CIF": ["Nilai (CIF)", "Amount (CIF)"],
  "Net Weight": ["Berat Bersih", "Net Weight"],
  "Fasilitas & No. Urut": ["Fasilitas & No. Urut", "Facility & Order No."],
  "Kode Kondisi Barang": ["Kode Kondisi Barang", "Condition Code"],
  "Kode Negara Asal": ["Kode Negara Asal", "Origin Country Code"],
  Kemasan: ["Kemasan", "Packages"],
};
/* `lengkap`: nomor barangnya ikut ("Barang 3 · Jumlah") -- untuk daftar
   yang tidak dikelompokkan per barang (salinan teks, Lembar Koreksi). */
function mesinIsian(nama, lengkap) {
  const f = String(nama == null ? "" : nama);
  const pilih = (x) => (x ? tt(x[0], x[1]) : "");
  const m = /^(?:(?:PIB|PEB) )?Item (\S+) (?:(not found in CIPL)$|(.+)$)/.exec(f);
  if (!m) return pilih(Object.hasOwn(MESIN_ISIAN, f) ? MESIN_ISIAN[f] : null) || f;
  const kolom = m[2] ? "existence" : m[3];
  const teks = pilih(Object.hasOwn(MESIN_KOLOM, kolom) ? MESIN_KOLOM[kolom] : null) || kolom;
  if (!lengkap) return teks;
  return tt(`Barang ${m[1]}`, `Item ${m[1]}`) + (kolom === "existence" ? "" : ` · ${teks}`);
}

/* ---------- nilai ---------- */

const MESIN_NILAI = {
  "Not found": ["Tidak ada", "Not found"],
  Missing: ["Tidak ada", "Missing"],
  "Tidak tercantum": ["Tidak ditulis", "Not stated"],
  "Belum diisi": ["Belum diisi", "Not filled in"],
  "Tidak ada di draft": ["Tidak ada di draft", "Not in the draft"],
  "Tidak dibandingkan": ["Tidak dibandingkan", "Not compared"],
  "Input manual": ["Diketik sendiri", "Typed by hand"],
  "Third party invoicing": ["Third party invoice", "Third party invoice"],
  "Invoice biasa": ["Invoice biasa", "Regular invoice"],
  "Entitas 6 / 8 belum lengkap": ["Entitas 6 / 8 belum lengkap", "Entity 6 / 8 incomplete"],
  "Pembeli (6) = Penerima (8)": ["Pembeli = Penerima", "Buyer = Consignee"],
  "Pembeli (6) ≠ Penerima (8)": ["Pembeli ≠ Penerima", "Buyer ≠ Consignee"],
  "Laut (sea)": ["Laut", "Sea"],
  "Udara (air)": ["Udara", "Air"],
};
function mesinNilai(nilai) {
  if (typeof nilai !== "string") return nilai;
  if (/^\d{4}-\d{2}-\d{2}$/.test(nilai)) return fmtDate(nilai);
  if (Object.hasOwn(MESIN_NILAI, nilai)) return tt(MESIN_NILAI[nilai][0], MESIN_NILAI[nilai][1]);
  const m = /^\(?Entity (?:Code )?(\d+(?:\/\d+)?) not found\)?$/.exec(nilai);
  return m ? tt(`Entitas ${m[1]} tidak ada`, `Entity ${m[1]} not found`) : nilai;
}

/* ---------- catatan ----------
   [pola, Indonesia, Inggris]; $1, $2 ... = bagian yang ikut dari catatannya,
   $n1 = angka berpemisah ribuan. Satu catatan bisa terdiri dari beberapa
   kalimat; tiap pola satu kalimat. */
const MESIN_CATATAN = [
  // Dokumen
  [/CEISA kode dokumen (\d+) \(([^)]+)\); kode ini tidak membedakan Master dan House\./, "Kode dokumen $1 ($2), berlaku untuk Master maupun House.", "Document code $1 ($2), used for both Master and House."],
  [/CEISA kode dokumen (\d+) \(([^)]+)\)\./, "Kode dokumen $1.", "Document code $1."],
  [/CEISA kode dokumen (\d+)\.?/, "Kode dokumen $1.", "Document code $1."],
  [/Dokumen kode (\d+) \(([^)]+)\) tidak ada di sheet DOKUMEN draft\./, "$2 (kode $1) belum ada di lembar DOKUMEN.", "$2 (code $1) is not in the DOKUMEN sheet."],
  [/Draft hanya memuat dokumen kode (\d+) \(([^)]+)\) dan nomornya sudah cocok dengan (Master|House) BL \/ AWB; tidak ada dokumen (Master|House) terpisah\./,
    "Di draft hanya ada satu $2 (kode $1), dan nomornya sama dengan $3. $4-nya tidak ditulis terpisah.", "The draft has only one $2 (code $1), and its number matches the $3. The $4 is not listed separately."],
  [/Tidak ada dokumen (Master|House) \(kode ([^)]+)\) atau BL\/AWB umum \(kode ([^)]+)\) di sheet DOKUMEN draft\./, "$1 B/L-AWB belum ada di lembar DOKUMEN (kode $2 atau $3).", "The $1 B/L-AWB is not in the DOKUMEN sheet (code $2 or $3)."],
  [/Nomor ini tercatat di draft sebagai (.+?) \(kode (\d+)\)\./, "Di draft, nomor ini ditulis sebagai $1 (kode $2).", "The draft lists this number as $1 (code $2)."],
  [/ ?Format tanggal disamakan \(YYYY-MM-DD\)\./, "", ""],
  [/Tanda hubung, spasi, dan garis miring diabaikan\./, "Tanda hubung, spasi, dan garis miring tidak dihitung.", "Hyphens, spaces and slashes are ignored."],
  [/Tidak dibandingkan: nomor (Master|House) BL\/AWB belum diisi\./, "Nomor $1 B/L-AWB belum diisi, jadi tidak dibandingkan.", "The $1 B/L-AWB number is empty, so it is not compared."],
  [/Tidak dibandingkan: tanggal (Master|House|Master \/ House) BL\/AWB belum diisi\./, "Tanggal $1 B/L-AWB belum diisi, jadi tidak dibandingkan.", "The $1 B/L-AWB date is empty, so it is not compared."],
  // Yang wajib tetapi kosong: "Tidak dibandingkan:" sudah dibuang checker-view.js (cekTerapkanWajib)
  [/Nomor (Master|House) BL\/AWB belum diisi\./, "No. $1 B/L-AWB belum diisi.", "The $1 B/L-AWB number is empty."],
  [/Tanggal (Master|House|Master \/ House) BL\/AWB belum diisi\./, "Tanggal $1 B/L-AWB belum diisi.", "The $1 B/L-AWB date is empty."],
  [/Perkiraan tanggal ekspor di HEADER \(TANGGAL EKSPOR\) harus sama dengan tanggal BL\/AWB\./, "Tanggal ekspor di draft harus sama dengan tanggal B/L atau AWB.", "The export date in the draft must equal the B/L or AWB date."],
  [/Tanggal Master \((\S+)\) dan House \((\S+)\) berbeda; tanggal ekspor sama dengan tanggal (Master|House)\./, "Tanggal Master ($1) dan House ($2) berbeda. Tanggal ekspornya sama dengan $3.", "The Master ($1) and House ($2) dates differ. The export date equals the $3 date."],
  [/Dibandingkan dengan tanggal Master \((\S+)\) dan House \((\S+)\)\./, "Dibandingkan dengan tanggal Master ($1) dan House ($2).", "Compared with the Master ($1) and House ($2) dates."],
  [/Dibandingkan dengan tanggal Master dan House BL\/AWB\./, "Dibandingkan dengan tanggal Master dan House B/L-AWB.", "Compared with the Master and House B/L-AWB dates."],
  [/Dibandingkan dengan tanggal (Master|House) BL\/AWB\./, "Dibandingkan dengan tanggal $1 B/L-AWB.", "Compared with the $1 B/L-AWB date."],
  [/Sheet PL tidak mencantumkan nomor dan tanggal sendiri; dipakai nomor dan tanggal invoice dari CI\./, "Packing List-nya tidak bernomor sendiri, jadi dipakai nomor dan tanggal invoice.", "The Packing List has no number of its own, so the invoice number and date are used."],
  [/Nomor di sheet PL berbeda dengan nomor invoice di sheet CI \((.+?)\)\./, "Nomornya berbeda dengan No. Invoice ($1).", "The number differs from the Invoice No. ($1)."],
  [/Tanggal di sheet PL berbeda dengan tanggal invoice di sheet CI \((\S+)\)\./, "Tanggalnya berbeda dengan tanggal invoice ($1).", "The date differs from the invoice date ($1)."],
  [/Tanggal berangkat di CIPL sama dengan perkiraan tanggal ekspor \(TANGGAL EKSPOR\) di HEADER\./, "Sama dengan tanggal ekspor di draft.", "Equals the export date in the draft."],
  [/Tanggal berangkat di CIPL hanya perkiraan; TANGGAL EKSPOR harus mengikuti tanggal BL\/AWB\. Periksa bila jadwal kapal berubah\./, "Tanggal di CIPL hanya perkiraan. Tanggal ekspor di draft harus mengikuti tanggal B/L atau AWB.", "The date in the CIPL is only an estimate. The export date in the draft must follow the B/L or AWB date."],
  // Entitas
  [/CEISA Entity Code (\d+)\. Eksportir = Shipper\/Exporter di CIPL\./, "Eksportir = Shipper di CIPL.", "Exporter = Shipper in the CIPL."],
  [/CEISA Entity Code (\d+)\. Pemilik barang = eksportir \(Shipper\/Exporter di CIPL\)\./, "Pemilik Barang = Shipper di CIPL.", "Goods Owner = Shipper in the CIPL."],
  [/CEISA Entity Code (\d+)\. Third party: pembeli = Seller di CIPL\./, "Third party invoice: Pembeli = Seller di CIPL.", "Third party invoice: Buyer = Seller in the CIPL."],
  [/CEISA Entity Code (\d+)\. Invoice biasa: pembeli = Consignee\/Buyer di CIPL\./, "Pembeli = Consignee di CIPL.", "Buyer = Consignee in the CIPL."],
  [/CEISA Entity Code (\d+)\. (?:Third party|Invoice biasa): penerima = Consignee(?:\/Buyer)? di CIPL\./, "Penerima = Consignee di CIPL.", "Consignee = Consignee in the CIPL."],
  [/^CEISA Entity Code (\d+)$/, "", ""],
  [/PIB mapping for current CEISA structure: Entity 1 = Importer\/Buyer; Entity 9\/10 = Supplier\/Seller\./, "Dicocokkan dengan Pengirim (entitas 9) atau Penjual (entitas 10).", "Matched with the Sender (entity 9) or the Seller (entity 10)."],
  [/NOMOR IDENTITAS entitas (\S+) dibandingkan dengan TAX ID (?:Shipper\/Exporter|Consignee\/Buyer|Seller) di CIPL\./, "Dibandingkan dengan Tax ID di CIPL.", "Compared with the Tax ID in the CIPL."],
  [/NOMOR IDENTITAS kosong di draft\./, "Nomor identitasnya kosong di draft.", "The identity number is empty in the draft."],
  [/Nol di belakang \(format 22 digit CEISA\) diabaikan\./, "Nol di belakangnya (format 22 digit CEISA) tidak dihitung.", "The trailing zeros (CEISA's 22-digit format) are ignored."],
  [/NPWP 15 digit dan 16 digit \(awalan 0\) dianggap sama\./, "NPWP 15 digit dan 16 digit (diawali 0) dianggap sama.", "A 15-digit NPWP and its 16-digit form (starting with 0) count as the same."],
  [/Seller \((.+?)\) berbeda dengan Shipper \((.+?)\) di CIPL\. Eksportir \(7\) = Pemilik Barang \(2\) = Shipper; Pembeli \(6\) = Seller; Penerima \(8\) = Consignee\./,
    "Seller ($1) dan Shipper ($2) di CIPL berbeda. Eksportir dan Pemilik Barang = Shipper, Pembeli = Seller, Penerima = Consignee.", "The Seller ($1) and the Shipper ($2) in the CIPL differ. Exporter and Goods Owner = Shipper, Buyer = Seller, Consignee = Consignee."],
  [/Tidak ada Seller yang berbeda dari Shipper di CIPL\. Eksportir \(7\) = Pemilik Barang \(2\) = Shipper; Pembeli \(6\) = Penerima \(8\) = Consignee\/Buyer\./,
    "Seller dan Shipper di CIPL sama. Eksportir dan Pemilik Barang = Shipper, Pembeli dan Penerima = Consignee.", "The Seller and the Shipper in the CIPL are the same. Exporter and Goods Owner = Shipper, Buyer and Consignee = Consignee."],
  [/Draft mengisi Pembeli sama dengan Penerima, padahal CIPL third party\./, "Di draft Pembeli sama dengan Penerima, padahal CIPL-nya third party invoice.", "In the draft the Buyer equals the Consignee, but the CIPL is a third party invoice."],
  [/Draft mengisi Pembeli berbeda dengan Penerima, padahal CIPL invoice biasa\./, "Di draft Pembeli berbeda dengan Penerima, padahal CIPL-nya invoice biasa.", "In the draft the Buyer differs from the Consignee, but the CIPL is a regular invoice."],
  // Pengangkutan & tujuan
  [/Draft tidak konsisten: (.+?), tetapi (.+?)\.(?=\s|$)/, "Isi draft-nya tidak cocok satu sama lain: $1, tetapi $2.", "The draft contradicts itself: $1, but $2."],
  [/Nomor penerbangan dibandingkan tanpa spasi dan tanda baca\./, "Spasi dan tanda baca di nomor penerbangan tidak dihitung.", "Spaces and punctuation in the flight number are ignored."],
  [/Tidak dibandingkan: CIPL tidak mencantumkan (?:Port of Loading|nama kapal dan voyage)\./, "Tidak ditulis di CIPL, jadi tidak dibandingkan.", "Not stated in the CIPL, so it is not compared."],
  [/CIPL tidak mencantumkan (?:Port of Loading|nama kapal dan voyage)\./, "Tidak ditulis di CIPL.", "Not stated in the CIPL."],
  [/Kolom Vessel\/Flight di CIPL berisi "(.+?)"\./, 'Kolom Vessel / Flight di CIPL berisi "$1".', 'The Vessel / Flight box of the CIPL says "$1".'],
  [/KODE PELABUHAN TUJUAN kosong di draft PIB; dipakai KODE PELABUHAN BONGKAR\./, "Pelabuhan tujuan di draft kosong, jadi dipakai pelabuhan bongkarnya.", "The port of destination in the draft is empty, so its port of discharge is used."],
  [/Tertulis "(.+?)"; dibaca sebagai (.+?) \(selisih \d+ huruf\)\./, 'Tertulis "$1", dibaca sebagai $2.', 'Written "$1", read as $2.'],
  [/CIPL hanya menulis negara \((.+?)\); dianggap sama dengan semua pelabuhan dan bandara di negara itu\./, "CIPL hanya menulis negaranya ($1), jadi semua pelabuhan dan bandara di sana dianggap cocok.", "The CIPL only states the country ($1), so any port or airport there counts as a match."],
  // Nilai, berat & kemasan
  [/Total CIPL diambil dari baris TOTAL tercetak \(amount item tidak lengkap\)\./, "Diambil dari baris TOTAL di CIPL, karena nilai per barangnya tidak lengkap.", "Taken from the TOTAL line of the CIPL, because the amounts per item are incomplete."],
  [/CIPL mencetak TOTAL (\S+); jumlah amount item (\S+?)\.(?=\s|$)/, "TOTAL yang tercetak di CIPL $n1, sedangkan jumlah per barangnya $n2.", "The TOTAL printed in the CIPL is $n1, while the items add up to $n2."],
  [/CIF PEB di CEISA = 0; dihitung dari FOB \+ Freight \+ Asuransi \([^)]*\)\./, "Kolom CIF di draft 0, jadi dihitung dari FOB + Freight + Asuransi.", "The CIF column of the draft is 0, so it is worked out from FOB + Freight + Insurance."],
  [/Incoterm (.+?) requires declaration (FOB|CIF)\./, "Terms di CIPL $1, jadi draft harus berisi nilai $2.", "The CIPL terms are $1, so the draft must state the $2 value."],
  [/Total (?:NW|GW) CIPL diambil dari baris TOTAL tercetak \((?:NW|GW) per item tidak lengkap\)\./, "Diambil dari baris TOTAL di CIPL, karena berat per barangnya tidak lengkap.", "Taken from the TOTAL line of the CIPL, because the weights per item are incomplete."],
  [/CIPL mencetak total (?:NW|GW) (\S+); jumlah (?:NW|GW) per item (\S+?)\.(?=\s|$)/, "Total yang tercetak di CIPL $n1, sedangkan jumlah per barangnya $n2.", "The total printed in the CIPL is $n1, while the items add up to $n2."],
  [/(?:NETTO|BRUTO) di sheet BARANG kosong atau tidak lengkap; memakai (NETTO|BRUTO) di HEADER\./, "Berat per barang di draft tidak lengkap, jadi dipakai $1 di HEADER.", "The weights per item in the draft are incomplete, so $1 in HEADER is used."],
  [/(NETTO|BRUTO) di HEADER = (\S+); dipakai jumlah (?:NETTO|BRUTO) sheet BARANG\./, "$1 di HEADER berbeda ($n2). Yang dipakai jumlah berat per barang di draft.", "$1 in HEADER differs ($n2). The sum of the item weights in the draft is used."],
  [/Jumlah semua baris sheet KEMASAN: (.+?)\.(?=\s|$)/, "Jumlah semua kemasan di draft: $1.", "All packages in the draft: $1."],
  // Barang
  [/Dibandingkan (\d) digit pertama; tanda baca diabaikan\./, "Yang dibandingkan $1 digit pertama, tanpa tanda bacanya.", "The first $1 digits are compared, without punctuation."],
  [/Enam digit pertama sama \(HS internasional\), digit berikutnya berbeda\. Kode 10 digit negara asal bisa berbeda dari BTKI 8 digit: periksa manual\./, "Enam digit pertamanya sama, sisanya berbeda. HS 10 digit negara asal bisa berbeda dengan HS Indonesia, jadi periksa sendiri.", "The first six digits match, the rest differ. The origin country's 10-digit HS can differ from the Indonesian HS, so check it yourself."],
  [/HS 8 digit untuk "(.*?)" menurut (.+?): ([\d.]+)\.(?=\s|$)/, 'HS untuk "$1" di $2: $3.', 'HS for "$1" in the $2: $3.'],
  [/HS di (CIPL|Jadwal) \((.+?)\) berbeda pada 6 digit pertama; periksa kembali dengan pemasok\./, "HS di $1 ($2) berbeda di 6 digit pertama. Tanyakan lagi ke supplier.", "The HS in the $1 ($2) differs in the first 6 digits. Ask the supplier again."],
  [/(CIPL|Jadwal) hanya menulis (\d+) digit \((.+?)\); 2 digit terakhir dari (.+?)\.(?=\s|$)/, "Di $1 baru $2 digit ($3), sisanya dari $4.", "The $1 has only $2 digits ($3); the rest comes from the $4."],
  [/HS di draft kosong\./, "HS di draft kosong.", "The HS in the draft is empty."],
  [/Draft berisi ([\d.]+?)\.(?=\s|$)/, "Di draft: $1.", "In the draft: $1."],
  [/Kode draft termasuk \d+ kode 8 digit di (.+?) yang cocok dengan HS (CIPL|Jadwal) \((.+?)\); barang ini sendiri belum tercatat\./, "HS di draft termasuk yang cocok dengan $2 menurut $1: $3. Barang ini sendiri belum ada di sana.", "The HS in the draft is one of those matching the $2 in the $1: $3. This item itself is not listed there."],
  [/6 digit sama\. Kode 8 digit draft \((.+?)\) belum tercatat di (.+?); kode yang ada: (.+?)\.(?=\s|$)/, "Enam digitnya sama, tetapi HS di draft ($1) belum ada di $2. Yang ada: $3.", "Six digits match, but the HS in the draft ($1) is not in the $2. Listed there: $3."],
  [/(CIPL|Jadwal) tidak mencantumkan HS Code dan "(.*?)" belum ada di (.+?); HS draft tidak bisa diverifikasi\./, 'HS-nya tidak ditulis di $1, dan "$2" belum ada di $3, jadi HS di draft tidak bisa dicocokkan.', 'The $1 states no HS, and "$2" is not in the $3, so the HS in the draft cannot be verified.'],
  [/(\d+) digit pertama sama; (\d+) digit terakhir draft \((.+?)\) belum bisa diverifikasi karena "(.*?)" belum ada di (.+?)\.(?=\s|$)/, '$1 digit pertamanya sama. $2 digit terakhir di draft ($3) belum bisa dicocokkan, karena "$4" belum ada di $5.', 'The first $1 digits match. The last $2 digits in the draft ($3) cannot be verified, because "$4" is not in the $5.'],
  [/(\S+) dan (\S+) adalah satuan yang sama\./, "$1 dan $2 satuan yang sama.", "$1 and $2 are the same unit."],
  [/(\S+) dan (\S+) sama-sama satuan hitung \([^)]*\); periksa kode satuan yang lazim dipakai untuk barang ini\./, "$1 dan $2 sama-sama satuan hitung. Periksa mana yang biasa dipakai untuk barang ini.", "$1 and $2 both count pieces. Check which one is normally used for this item."],
  // Pembacaan CIPL
  [/Amount item (\S+) dihitung dari Qty × Unit Price karena kolom Amount kosong\./, "Amount barang $1 kosong, jadi dihitung dari Qty × Unit Price.", "The Amount of item $1 is empty, so it is worked out from Qty × Unit Price."],
  [/Berat pada (?:CI|PL|CIPL) tertulis dalam [^;]+; dikonversi ke KG agar sebanding dengan draft\./, "Beratnya ditulis dalam satuan lain, jadi diubah ke KG.", "The weights use another unit, so they are converted to KG."],
  [/Angka pada baris (\d+) dipasangkan ke item (\S+) \(nama dan angka item berada di baris berbeda\)\./, "Nama dan angka barang $2 ada di baris berbeda. Angkanya diambil dari baris $1.", "The name and figures of item $2 are on different rows. The figures come from row $1."],
  [/HS Code (\S+)(?: \([^)]*\))? adalah satu-satunya HS Code di CIPL; dipasangkan ke semua (\d+) item walau uraiannya tidak menyebut ".*?"\. Periksa bila CIPL memuat barang lain\./, "Di CIPL hanya ada satu HS Code ($1), jadi dipakai untuk semua $2 barang. Periksa kalau ada barang yang lain.", "The CIPL has only one HS Code ($1), so it is used for all $2 items. Check whether any of them is different."],
  [/Ada (\d+) catatan HS Code di CIPL tetapi tidak bisa dipasangkan ke (\d+) item; HS Code item itu dibiarkan kosong\./, "HS Code di catatan CIPL tidak bisa dicocokkan ke $2 barang, jadi HS-nya dibiarkan kosong.", "The HS Codes in the CIPL notes could not be matched to $2 items, so their HS is left empty."],
  [/HS Code (.+?) diambil dari catatan di CIPL \(bukan dari kolom tabel\) dan dipasangkan ke (\d+) item\./, "HS Code $1 diambil dari catatan di CIPL, untuk $2 barang.", "HS Code $1 comes from a note in the CIPL, for $2 items."],
  [/Tabel berat per karton \(N\/W, GW\) tidak lengkap atau tidak cocok dengan baris item; dipakai kolom Net Wt\. \/ Gross Wt\. yang tercetak \(dibulatkan\)\./, "Tabel berat per kartonnya tidak lengkap, jadi dipakai kolom Net Wt. / Gross Wt. yang tercetak.", "The weight table per carton is incomplete, so the printed Net Wt. / Gross Wt. columns are used."],
  [/Baris PL (?:nomor )?(.+?) tidak punya pasangan di CI\./, "Baris $1 di Packing List tidak ada di invoice.", "Row $1 of the Packing List is not in the invoice."],
  [/Qty item (\S+) di PL \((\S+)\) berbeda dengan di CI \((\S+)\)\./, "Qty barang $1 di Packing List ($n2) berbeda dengan di invoice ($n3).", "The Qty of item $1 in the Packing List ($n2) differs from the invoice ($n3)."],
  [/Item (\S+) berada di (\d+) baris PL \(per karton\/palet\); qty dan berat dijumlahkan\./, "Barang $1 tersebar di $2 baris Packing List. Qty dan beratnya dijumlahkan.", "Item $1 spans $2 rows of the Packing List. Its Qty and weights are added up."],
  [/TAX ID (.+?) di sheet CI \((.+?)\) berbeda dengan di sheet PL \((.+?)\); dipakai sheet CI\./, "Tax ID $1 di invoice ($2) berbeda dengan di Packing List ($3). Yang dipakai dari invoice.", "The $1 Tax ID in the invoice ($2) differs from the Packing List ($3). The invoice's is used."],
  [/TAX ID (\S+) ditemukan di CIPL tetapi tidak berada di bawah label Seller, Shipper, atau Consignee; tidak dibandingkan\./, "Tax ID $1 di CIPL tidak jelas milik siapa, jadi tidak dibandingkan.", "It is not clear whose Tax ID $1 in the CIPL is, so it is not compared."],
  [/Nomor invoice tidak berada di bawah label "Invoice No\."; diambil dari teks yang menyerupai nomor invoice\./, "Kolom Invoice No. tidak ditemukan. Nomornya diambil dari teks yang mirip nomor invoice, jadi periksa lagi.", "No Invoice No. box was found. The number comes from text that looks like one, so check it."],
  [/Layout tabel CI tidak dikenali; item dibaca dengan parser darurat dan perlu diverifikasi manual\./, "Bentuk tabel invoice ini belum dikenali. Periksa lagi daftar barangnya satu per satu.", "The layout of this invoice table is not recognized. Check the item list one by one."],
  [/(\d+) baris tersembunyi \(hidden\) di tabel CI tidak dibaca\./, "$1 baris tersembunyi di tabel invoice tidak dibaca.", "Skipped $1 hidden row(s) in the invoice table."],
  [/(\d+) baris tersembunyi \(hidden\) di tabel packing list tidak dibaca\./, "$1 baris tersembunyi di tabel Packing List tidak dibaca.", "Skipped $1 hidden row(s) in the Packing List table."],
  [/Item (\S+): Amount \((\S+)\) tidak sama dengan Qty × Unit Price \((\S+)\)\./, "Barang $1: Amount ($n2) tidak sama dengan Qty × Unit Price ($n3).", "Item $1: the Amount ($n2) is not Qty × Unit Price ($n3)."],
  [/Sheet packing list tidak ditemukan; berat tidak bisa dibaca\./, "Packing List tidak ada di berkas ini, jadi beratnya tidak terbaca.", "This file has no Packing List, so the weights could not be read."],
  [/Tabel packing list \(Net Wt\. \/ Gross Wt\.\) tidak ditemukan; berat per item kosong\./, "Kolom Net Wt. / Gross Wt. tidak ditemukan, jadi berat per barangnya kosong.", "No Net Wt. / Gross Wt. columns were found, so the weights per item are empty."],
  [/Berat hanya tercantum sebagai total di CIPL \(tanpa rincian per item\); NW per item tidak bisa diperiksa\./, "CIPL hanya menulis total beratnya, jadi berat per barang tidak bisa diperiksa.", "The CIPL only states the total weight, so the weight per item cannot be checked."],
  [/Mata uang tidak ditemukan di CI \(teks maupun format angka\)\./, "Mata uangnya tidak ditulis di invoice.", "The invoice does not state its currency."],
  [/Lebih dari satu mata uang terbaca di tabel CI \((.+?)\); dipakai (\w+)\./, "Ada beberapa mata uang di invoice ($1). Yang dipakai $2.", "The invoice has several currencies ($1). $2 is used."],
  [/Tidak ada item yang berhasil dibaca dari CI\./, "Tidak ada barang yang terbaca dari invoice.", "No items could be read from the invoice."],
  [/Sheet invoice tidak ditemukan secara terpisah; data header dan item dibaca dari sheet yang ada\./, "Lembar invoice tidak ditemukan, jadi datanya dibaca dari lembar yang ada. Periksa lagi.", "No invoice sheet was found, so the data comes from the sheet there is. Check it."],
  [/(\d+) sel berformula tanpa nilai tersimpan; buka file di Excel lalu Save ulang sebelum diperiksa\./, "$1 sel rumus belum terhitung. Buka berkasnya di Excel, simpan ulang, lalu pilih lagi.", "Values are missing in $1 formula cell(s). Open the file in Excel, save it again, then pick it again."],
  // Berkas yang tidak terbaca
  [/CIPL tidak dikenali: tidak ada sheet yang memuat tabel invoice \(Qty, Amount\) atau packing list \(Net Wt\., Gross Wt\.\)\. Pastikan file adalah CIPL dan sheet-nya tidak tersembunyi\./, "Berkas ini tidak dikenali sebagai CIPL. Pastikan ada tabel invoice (Qty, Amount) atau Packing List (Net Wt., Gross Wt.), dan lembarnya tidak tersembunyi.", "This file is not recognized as a CIPL. Make sure it has an invoice table (Qty, Amount) or a Packing List (Net Wt., Gross Wt.), and that the sheet is not hidden."],
  [/CIPL tidak dikenali di berkas yang dipilih\./, "Berkas yang dipilih tidak dikenali sebagai CIPL.", "The chosen file is not recognized as a CIPL."],
  [/Draft harus memiliki minimal sheet HEADER dan BARANG CEISA\./, "Draft-nya harus punya lembar HEADER dan BARANG dari CEISA.", "The draft must have CEISA's HEADER and BARANG sheets."],
  [/PDF tidak berisi teks yang bisa dibaca \(kemungkinan hasil scan atau gambar\)\. Gunakan file Excel, atau PDF yang dibuat langsung dari Excel\/Word, bukan hasil scan\./, "PDF ini hasil scan, jadi teksnya tidak bisa dibaca. Pakai berkas Excel, atau PDF yang dibuat langsung dari Excel / Word.", "This PDF is a scan, so its text cannot be read. Use the Excel file, or a PDF made directly from Excel / Word."],
  [/PDF\.js gagal dimuat\. Pastikan internet aktif\./, "Pembaca PDF gagal dimuat. Periksa koneksi internet, lalu coba lagi.", "The PDF reader could not be loaded. Check your internet connection, then try again."],
];
// Kalimat yang sama bisa berulang (tiap barang), jadi semuanya diganti
const MESIN_POLA = MESIN_CATATAN.map(([pola, id, en]) => [new RegExp(pola.source, "g"), id, en]);
// Kata di dalam bagian yang ikut ($1 ...)
const MESIN_KATA_ID = [[/\b([Dd]i|dengan) Jadwal\b/g, "$1 jadwal"]];
const MESIN_KATA_EN = [
  [/\(laut\)/g, "(sea)"], [/\(udara\)/g, "(air)"], [/\(bandara\)/g, "(airport)"], [/\(pelabuhan laut\)/g, "(sea port)"], [/\bkode pelabuhan\b/g, "port code"],
  [/\b([Tt])he Jadwal\b/g, "$1he schedule"], [/\bRow ke-(\d+)/g, "Row $1"],
];

function mesinCatatan(teks) {
  let s = String(teks == null ? "" : teks);
  if (!s) return s;
  const en = activeLang === "en";
  let diubah = false;
  MESIN_POLA.forEach(([pola, id, inggris]) => {
    s = s.replace(pola, (...bagian) => {
      diubah = true;
      return (en ? inggris : id).replace(/\$(n?)(\d)/g, (_, angka, i) => {
        const v = bagian[i] == null ? "" : bagian[i];
        return angka && Number.isFinite(Number(v)) ? angkaLokal(Number(v), "en-US", { maximumFractionDigits: 3 }) : v;
      });
    });
  });
  if (!diubah) return s;
  (en ? MESIN_KATA_EN : MESIN_KATA_ID).forEach(([pola, ganti]) => (s = s.replace(pola, ganti)));
  s = s.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (iso) => fmtDate(iso)).replace(/\s{2,}/g, " ").trim();
  return en ? jamakEn(s) : s;
}
