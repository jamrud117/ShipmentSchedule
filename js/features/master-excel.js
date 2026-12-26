"use strict";

/* ==================================================================
   MASTER DATA LEWAT EXCEL (menu titik tiga halaman Master Data)

   Bulk Export: daftar yang sedang tampil (tab & kata kunci ikut berlaku),
   satu baris per perusahaan. Bulk Import: berkas itu sesudah diisi, atau
   tabel sendiri -- kolomnya dikenali dari judulnya, urutannya bebas. Nama
   baru ditambahkan, nama yang sudah ada diperbarui. SEL KOSONG TIDAK
   MENGHAPUS isian yang ada. Jumlah baru / diperbarui ditampilkan dulu
   sebelum disimpan (mxBanding).
================================================================== */

const MX_JUAL = { Export: "Export", Lokal: "Local", Keduanya: "Export & Local" };
// [isian, judul (customer, supplier), lebar, judul yang dikenali (huruf & angka saja)]
const MX_KOLOM = [
  ["nama", ["CUSTOMER NAME", "SUPPLIER NAME"], 42, /^(NAMA|NAME|CUSTOMER|SUPPLIER|COMPANY|PERUSAHAAN)/],
  ["jual", ["SALES TYPE"], 20, /^(SALESTYPE|JENIS)/],
  ["negara", ["COUNTRY", "COUNTRY"], 18, /^(COUNTRY|NEGARA)/],
  ["alamat", ["ADDRESS", "ADDRESS"], 56, /^(ADDRESS|ALAMAT)/],
  ["pic", ["PIC (ATTN)", "PIC (ATTN)"], 26, /^(PIC|ATTN|CONTACT|KONTAK)/],
  ["telepon", ["PHONE", "PHONE"], 24, /^(PHONE|TEL|HP)/],
  ["email", ["E-MAIL", "E-MAIL"], 32, /^EMAIL/],
  ["npwp", ["TAX ID", "TAX ID"], 26, /^(TAXID|NPWP)/],
  ["pembayaran", ["TERM OF PAYMENT", "TERM OF PAYMENT"], 22, /^(TERMS?OFPAYMENT|PAYMENT|PEMBAYARAN)/],
  ["mata", ["CURRENCY", "CURRENCY"], 12, /^(CURRENCY|MATAUANG)/],
  ["incoterm", ["INCOTERM", "INCOTERM"], 12, /^(INCOTERM|TERMS?OFDELIVERY)/],
  ["tempat", ["FINAL DESTINATION", "PORT OF LOADING"], 28, /^(FINALDESTINATION|DESTINATION|TUJUAN|PORTOFLOADING)/],
];
const mxKolom = (jenis) => MX_KOLOM.map(([k, judul, lebar]) => ({ k, judul: judul[jenis === "customer" ? 0 : 1], lebar })).filter((x) => x.judul);
// "Export" | "Lokal" | "Keduanya" yang berlaku untuk sebuah entri
const masterJualKini = (e) => (masterJual(e).length > 1 ? "Keduanya" : masterJual(e)[0]);

/* ---------- unduh ---------- */

function mxNilai(k, e) {
  if (k === "nama") return e.nama;
  if (k === "jual") return MX_JUAL[masterJualKini(e)];
  if (k === "negara") return namaNegara(e.isian.negara) || e.isian.negara || "";
  return e.isian[k] || "";
}
function mxWorkbook(jenis, daftar) {
  const kolom = mxKolom(jenis);
  const wb = new ExcelJS.Workbook();
  wb.creator = "EXIM DDI";
  const ws = wb.addWorksheet(jenis.toUpperCase());
  ws.columns = kolom.map(({ lebar }) => ({ width: lebar }));
  const tepi = { style: "thin", color: { argb: "FF000000" } };
  [kolom.map((x) => x.judul)].concat(daftar.map((e) => kolom.map((x) => mxNilai(x.k, e)))).forEach((nilai, r) =>
    nilai.forEach((v, i) => {
      const sel = ws.getCell(r + 1, i + 1);
      sel.value = v;
      sel.numFmt = "@"; // telepon & NPWP tetap teks: angka 0 di depan tidak hilang
      sel.border = { top: tepi, left: tepi, bottom: tepi, right: tepi };
      sel.font = { name: "Calibri", size: 11, bold: !r };
      sel.alignment = { vertical: "middle", horizontal: "center", wrapText: !!r };
      if (!r) sel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
    }));
  ws.getRow(1).height = 24;
  ws.views = [{ state: "frozen", xSplit: 1, ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: daftar.length + 1, column: kolom.length } };
  // Daftar pilihan di selnya, juga untuk baris baru di bawahnya
  const pilihan = { jual: Object.values(MX_JUAL), mata: MD_MATA, incoterm: MD_INCOTERM };
  kolom.forEach(({ k }, i) => {
    const huruf = ws.getColumn(i + 1).letter;
    if (pilihan[k]) ws.dataValidations.add(`${huruf}2:${huruf}1000`, { type: "list", allowBlank: true, showErrorMessage: false, formulae: [`"${pilihan[k].join(",")}"`] });
  });
  return wb;
}
async function unduhExcelMaster(jenis, daftar) {
  if (!daftar.length) {
    showToast(tt("Tidak ada data untuk diunduh. Kosongkan pencariannya dulu.", "There is no data to download. Clear the search first."), "warning");
    return;
  }
  try {
    await ensureExcelJS();
    unduhBerkas(await mxWorkbook(jenis, daftar).xlsx.writeBuffer(), namaBerkasDdi(`MASTER ${jenis.toUpperCase()}`, todayISO()));
    showToast(tt(`Berkas Excel diunduh: ${daftar.length} ${MD_JENIS[jenis].nama}.`, `Excel file downloaded: ${daftar.length} ${MD_JENIS[jenis].banyak()}.`), "success");
  } catch (e) {
    console.error(e);
    showToast(tt("Berkas Excel gagal dibuat. Coba lagi.", "The Excel file could not be created. Try again."), "danger");
  }
}

/* ---------- unggah ---------- */

// Isi sel -> isian; undefined = tidak dikenal
function mxBacaNilai(k, teks) {
  const v = teks.replace(/\r\n?/g, "\n").trim();
  if (k === "negara") return kodeNegara(v) || undefined;
  if (k === "mata") return /^[A-Z]{3}$/i.test(v) ? v.toUpperCase() : undefined;
  if (k === "incoterm") return kodeIncoterm(v) || undefined;
  if (k === "jual") {
    const ekspor = /EXPORT|EKSPOR/i.test(v);
    const lokal = /LOCAL|LOKAL/i.test(v);
    return ekspor && lokal ? "Keduanya" : ekspor ? "Export" : lokal ? "Lokal" : undefined;
  }
  return v;
}
/* Baris lembar kerja (array of array) -> { entri: [{ nama, isian }], tolak:
   ["Negara (baris 4)", ...] }, atau null bila tidak ada kolom namanya. */
function mxBaca(baris) {
  const kunci = (v) => kunciAlnum(v);
  let kepala = -1;
  let letak = [];
  baris.slice(0, 15).some((b, i) => {
    const l = MX_KOLOM.map(([k, , , pola]) => [k, (b || []).findIndex((v) => pola.test(kunci(v)))]).filter(([, c]) => c >= 0);
    // Judul: ada kolom nama dan minimal satu kolom lain
    if (!l.some(([k]) => k === "nama") || l.length < 2) return false;
    kepala = i;
    letak = l;
    return true;
  });
  if (kepala < 0) return null;
  const entri = new Map();
  const tolak = [];
  baris.slice(kepala + 1).forEach((b, i) => {
    const teks = ([, c]) => String((b || [])[c] == null ? "" : b[c]).trim();
    const nama = pihakRapi(teks(letak.find(([k]) => k === "nama")));
    if (!kunci(nama)) return;
    const isian = {};
    letak.filter(([k]) => k !== "nama").forEach((l) => {
      if (!teks(l)) return;
      const v = mxBacaNilai(l[0], teks(l));
      if (v === undefined) tolak.push(tt(`${MX_SEBUT[l[0]][0]} (baris ${kepala + i + 2})`, `${MX_SEBUT[l[0]][1]} (row ${kepala + i + 2})`));
      else isian[l[0]] = v;
    });
    entri.set(kunci(nama), { nama, isian: Object.assign((entri.get(kunci(nama)) || {}).isian || {}, isian) });
  });
  return { entri: [...entri.values()], tolak };
}
const MX_SEBUT = { negara: ["Negara", "Country"], mata: ["Mata uang", "Currency"], incoterm: ["Incoterm", "Incoterm"], jual: ["Jenis penjualan", "Sales type"] };

/* Dibandingkan dengan Master Data sekarang: { baru, ubah, sama, simpan }.
   Ejaan nama yang sudah ada dipertahankan. */
function mxBanding(jenis, entri) {
  const kini = new Map(masterSemua(jenis).map((e) => [kunciAlnum(e.nama), e]));
  const hasil = { baru: 0, ubah: 0, sama: 0, simpan: [] };
  entri.forEach(({ nama, isian }) => {
    const x = Object.assign({}, isian);
    if (jenis !== "customer") delete x.jual;
    const ada = kini.get(kunciAlnum(nama));
    if (!ada) {
      hasil.baru++;
      hasil.simpan.push({ nama, isian: masterIsianBersih(x) });
      return;
    }
    if (x.jual === masterJualKini(ada)) delete x.jual; // jenisnya memang sudah itu, belum tentu pilihan sendiri
    const gabung = masterIsianBersih(Object.assign({}, ada.isian, x));
    if (JSON.stringify(gabung) === JSON.stringify(masterIsianBersih(ada.isian))) hasil.sama++;
    else {
      hasil.ubah++;
      hasil.simpan.push({ nama: ada.nama, isian: gabung });
    }
  });
  return hasil;
}
async function unggahExcelMaster(jenisTab, berkas) {
  let jenis = jenisTab;
  let baca = null;
  try {
    await ensureXLSX();
    const wb = bacaExcel(await berkas.arrayBuffer(), { type: "array" });
    // Berkas Bulk Export menyebut jenisnya di nama lembarnya
    const lembar = wb.SheetNames.find((n) => /^(CUSTOMER|SUPPLIER)$/i.test(n)) || wb.SheetNames[0];
    if (MASTER_KUNCI[String(lembar).toLowerCase()]) jenis = lembar.toLowerCase();
    baca = mxBaca(XLSX.utils.sheet_to_json(wb.Sheets[lembar], { header: 1, defval: "", raw: true }));
  } catch (e) {
    console.error(e);
    showToast(e && e.berkasRusak ? e.message : tt("Berkas Excel ini tidak bisa dibaca.", "This Excel file could not be read."), "danger");
    return;
  }
  const { nama, banyak } = MD_JENIS[jenis];
  if (!baca || !baca.entri.length) {
    showToast(tt(`Tidak ada ${nama} di berkas ini. Pakai kolom seperti di hasil Bulk Export.`, `There are no ${banyak().toLowerCase()} in this file. Use the columns from a Bulk Export.`), "danger");
    return;
  }
  const b = mxBanding(jenis, baca.entri);
  if (!b.simpan.length) {
    showToast(tt(`Semua isi berkas ini sudah sama dengan Master Data.`, `Everything in this file already matches the Master Data.`), "success");
    return;
  }
  const lebih = baca.tolak.length - 5;
  const tolak = baca.tolak.slice(0, 5).join(", ") + (lebih > 0 ? tt(`, dan ${lebih} lainnya`, `, and ${lebih} more`) : "");
  showConfirm(
    {
      teks: tt(`${baca.entri.length} ${nama} terbaca di berkas ini.`, `${baca.entri.length} ${banyak().toLowerCase()} found in this file.`),
      rincian: [[tt("Baru", "New"), String(b.baru)], [tt("Diperbarui", "Updated"), String(b.ubah)], [tt("Tidak berubah", "Unchanged"), String(b.sama)]],
      catatan: tt("Sel kosong tidak menghapus isian yang sudah ada.", "Empty cells do not erase what is already filled in.") +
        (tolak ? " " + tt(`Tidak dikenal, jadi dilewati: ${tolak}.`, `Not recognised, so skipped: ${tolak}.`) : ""),
    },
    async () => {
      const hasil = await mdKerjakan(masterSimpanBanyak(jenis, b.simpan), tt(`${b.simpan.length} ${nama} tersimpan.`, `${b.simpan.length} ${banyak().toLowerCase()} saved.`));
      if (hasil !== true) showToast(hasil, "danger");
    },
    { title: tt(`Simpan ke Master Data ${nama}?`, `Save to the ${nama} Master Data?`), confirmText: tt("Simpan", "Save"), tone: "primary", icon: "bi-file-earmark-excel" },
  );
}
