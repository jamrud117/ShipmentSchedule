"use strict";

/* ==================================================================
   IT INVENTORY (MODUL_KB) -- tanpa menyentuh layar

   Stok tidak pernah disimpan sebagai angka: saldonya selalu jumlah seluruh
   mutasinya (kb_mutasi), jadi laporan, kartu stok, dan asal bahan baku
   selalu sama. Jenis mutasinya KB_JENIS_MUTASI (kb-aturan.js).

   kbBelumDicatat    dokumen BC & PEB yang barangnya sudah bergerak tetapi
                     belum masuk buku mutasi
   kbBarisDokumen    baris isian sebuah dokumen: kode barang yang cocok,
                     jumlah & nilainya
   kbBarisProduksi   barang jadi + bahan baku menurut konversinya
   kbLaporan         tujuh laporan wajib, siap digambar & diunduh
   kbBacaDaftarExcel daftar barang, saldo awal & stock opname dari Excel
================================================================== */

// Kelompok barang menurut kategori di dokumennya (KB_BARANG kategori); BC 2.3 & 4.0 yang tanpa kategori dianggap bahan baku
const KB_KELOMPOK_KATEGORI = { 1: "hasil_produksi", 2: "bahan_baku", 3: "barang_modal", 4: "peralatan_kantor", 5: "sisa_scrap" };
const kbTandaJumlah = (jenis, jumlah) => (["keluar", "pakai", "musnah"].includes(jenis) ? -Math.abs(jumlah) : jenis === "sesuai" ? jumlah : Math.abs(jumlah));

/* ---------- yang belum dicatat ---------- */

/* Dokumen BC yang barangnya sudah bergerak (SPPB ke atas), dan jadwal Export
   yang PEB-nya sudah terdaftar sejak tanggal berlaku. */
async function kbBelumDicatat() {
  const [{ data: tercatat, error }] = await Promise.all([
    ambilSemuaBaris((o) => supabaseClient.from("kb_mutasi").select("dokumen_id, dok_kode, dok_aju", o).in("jenis", ["masuk", "keluar"]).eq("dibatalkan", false).is("batal_untuk", null).order("nomor")),
    kbData.dokumen || kbMuatDokumen(),
  ]);
  if (error) throw error;
  const dokumen = new Set(tercatat.map((m) => m.dokumen_id).filter(Boolean));
  const peb = new Set(tercatat.filter((m) => m.dok_kode === "30").map((m) => kunciAlnum(m.dok_aju)));
  const daftar = kbData.dokumen
    .filter((d) => ["sppb", "selesai"].includes(d.status) && !dokumen.has(d.id))
    .map((d) => ({ kunci: d.id, kode: d.jenis, arah: d.arah, nomor: d.nomor_daftar, tanggal: d.tanggal_selesai || d.tanggal_sppb || d.tanggal_daftar, aju: d.nomor_aju, pihak: d.pihak }));
  (data.export || []).forEach((s) => {
    const tanggal = milestoneDateOf(s, "peb");
    if (jadwalLokal(s) || !tanggal || !kbBerlaku(tanggal) || !s.noAju || peb.has(kunciAlnum(s.noAju))) return;
    daftar.push({ kunci: s.id, kode: "30", arah: "keluar", nomor: s.docNo || "", tanggal, aju: s.noAju, pihak: s.party || "", jadwal: s });
  });
  return daftar.sort((a, b) => String(b.tanggal || "").localeCompare(String(a.tanggal || "")));
}

/* ---------- baris isian ---------- */

// Kode barang IT Inventory untuk sebuah barang dokumen: kodenya sendiri, lalu nama yang sama
function kbKodeCocok(b) {
  if (b.kode && kbBarangDari(b.kode)) return b.kode;
  const nama = kunciAlnum(b.uraian);
  const sama = nama && (kbData.barang || []).find((x) => kunciAlnum(x.nama) === nama);
  return sama ? sama.kode : b.kode || "";
}
/* Barang sebuah dokumen -> baris isian { seri, kode, nama, satuan, kelompok,
   hs, jumlah, nilai }. Kode yang belum ada di daftar barang didaftarkan
   begitu disimpan (kbCatat). */
function kbBarisDokumen(jenis, isi) {
  const impor = (KB_DOK[jenis] || {}).impor;
  return isi.barang.map((b, i) => ({
    seri: i + 1, kode: kbKodeCocok(b), nama: b.uraian || "", satuan: b.satuan || "", hs: b.hs || "", jumlah: kbAngka(b.jumlah),
    kelompok: KB_KELOMPOK_KATEGORI[b.kategori] || (KB_DOK[jenis] && KB_DOK[jenis].arah === "keluar" ? "hasil_produksi" : "bahan_baku"),
    nilai: kbAngka(impor ? b.nilai : b.harga),
  }));
}
// Barang jadwal Export (PEB): nilainya dalam valuta jadwalnya
const kbBarisJadwal = (s) =>
  kbBarangDariJadwal(s, "27").map((b, i) => ({ seri: i + 1, kode: kbKodeCocok(b), nama: b.uraian || "", satuan: b.satuan || "", hs: b.hs || "", jumlah: kbAngka(b.jumlah), kelompok: "hasil_produksi", nilai: kbAngka(b.nilai) || kbAngka(b.harga) }));

/* Produksi sejumlah barang jadi -> baris hasil + bahan yang dipakai
   (kebutuhan bersih ditambah bagian yang terbuang). */
function kbBarisProduksi(kodeJadi, jumlah) {
  const jadi = kbBarangDari(kodeJadi);
  return [{ jenis: "hasil", kode: kodeJadi, nama: jadi ? jadi.nama : "", satuan: jadi ? jadi.satuan : "", jumlah }].concat(
    (kbData.konversi || []).filter((k) => k.kode_jadi === kodeJadi).map((k) => {
      const b = kbBarangDari(k.kode_bahan) || { nama: k.kode_bahan, satuan: "" };
      return { jenis: "pakai", kode: k.kode_bahan, nama: b.nama, satuan: b.satuan, jumlah: kbBulat((jumlah * Number(k.pakai)) / (1 - Number(k.sisa_persen || 0) / 100), 4) };
    }),
  );
}

/* ---------- mencatat ---------- */

/* Satu kejadian ke buku mutasi. o: { jenis, tanggal, dok: { kode, nomor,
   tanggal, aju, id }, bukti: { nomor, tanggal }, pihak, valuta, keterangan,
   baris: [{ jenis?, seri, kode, nama, satuan, kelompok, hs, jumlah, nilai }] }.
   Barang yang belum terdaftar didaftarkan lebih dulu. */
async function kbCatat(o) {
  const baru = new Map();
  o.baris.forEach((b) => !kbBarangDari(b.kode) && baru.set(b.kode, { kode: b.kode, nama: b.nama || b.kode, kelompok: b.kelompok || "bahan_baku", satuan: b.satuan || "PCE", hs_code: b.hs || null }));
  if (baru.size) {
    await kbJalankan(supabaseClient.from("kb_barang").insert([...baru.values()]));
    await kbMuatBarang(true);
  }
  const transaksi = kbBaruTransaksi();
  const dok = o.dok || {};
  const bukti = o.bukti || {};
  await kbCatatMutasi(o.baris.map((b) => {
    const jenis = b.jenis || o.jenis;
    return {
      transaksi, tanggal: o.tanggal, jenis, kode_barang: b.kode, jumlah: kbTandaJumlah(jenis, kbAngka(b.jumlah)),
      dok_kode: dok.kode || null, dok_nomor: dok.nomor || null, dok_tanggal: dok.tanggal || null, dok_aju: dok.aju || null, dok_seri: dok.kode ? b.seri || null : null, dokumen_id: dok.id || null,
      bukti_nomor: bukti.nomor || null, bukti_tanggal: bukti.tanggal || null, pihak: o.pihak || null,
      nilai: b.nilai ? kbAngka(b.nilai) : null, valuta: b.nilai ? o.valuta || null : null, keterangan: o.keterangan || null,
    };
  }));
  return transaksi;
}

/* ---------- saldo ---------- */

// Map kode -> saldo per tanggal (bawaan: sekarang)
async function kbSaldo(sampai) {
  const baris = await kbLaporanMutasi(sampai || todayISO(), sampai || todayISO());
  return new Map(baris.map((b) => [b.kode, Number(b.saldo_akhir)]));
}

/* ---------- laporan ---------- */

const KB_KOLOM_LAPORAN = {
  dokumen: [
    ["dok", ["Jenis Dokumen", "Document Type"], 12], ["dokNomor", ["No. Daftar", "Reg. No."], 14], ["dokTanggal", ["Tgl. Daftar", "Reg. Date"], 13, "d"],
    ["bukti", ["No. Bukti", "Receipt No."], 18], ["buktiTanggal", ["Tgl. Bukti", "Receipt Date"], 13, "d"], ["pihak", ["Pengirim / Penerima", "Sender / Consignee"], 30],
    ["kode", ["Kode Barang", "Item Code"], 18], ["nama", ["Nama Barang", "Item Name"], 34], ["satuan", ["Satuan", "Unit"], 9],
    ["jumlah", ["Jumlah", "Quantity"], 14, "n"], ["valuta", ["Valuta", "Currency"], 9], ["nilai", ["Nilai", "Value"], 18, "n"],
  ],
  mutasi: [
    ["kode", ["Kode Barang", "Item Code"], 18], ["nama", ["Nama Barang", "Item Name"], 34], ["satuan", ["Satuan", "Unit"], 9],
    ["saldo_awal", ["Saldo Awal", "Opening"], 14, "n"], ["masuk", ["Pemasukan", "In"], 14, "n"], ["keluar", ["Pengeluaran", "Out"], 14, "n"], ["sesuai", ["Penyesuaian", "Adjustment"], 14, "n"],
    ["saldo_akhir", ["Saldo Akhir", "Closing"], 14, "n"], ["opname", ["Stock Opname", "Stock-take"], 14, "n"], ["selisih", ["Selisih", "Difference"], 12, "n"], ["keterangan", ["Keterangan", "Notes"], 24],
  ],
  posisi: [
    ["kode", ["Kode Barang", "Item Code"], 18], ["nama", ["Nama Barang", "Item Name"], 34], ["satuan", ["Satuan", "Unit"], 9], ["saldo_akhir", ["Jumlah", "Quantity"], 14, "n"], ["keterangan", ["Keterangan", "Notes"], 24],
  ],
};
// Selisih stock opname: cocok bila nol
const kbKetSelisih = (b) => b.keterangan || (b.opname == null ? "" : Number(b.selisih) === 0 ? tt("Sesuai", "Matches") : Number(b.selisih) > 0 ? tt("Lebih", "Over") : tt("Kurang", "Short"));

/* Isi sebuah laporan: [{ <kunci kolom>: nilai }]. Barang yang tidak pernah
   bergerak dan saldonya nol tidak ditulis. */
async function kbLaporan(kunci, dari, sampai) {
  const def = KB_LAPORAN.find((x) => x.k === kunci);
  if (def.jenis === "dokumen") {
    await kbMuatBarang();
    return (await kbMuatMutasi({ dari, sampai, jenis: def.mutasi }))
      .filter((m) => !m.dibatalkan && !m.batal_untuk)
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.nomor - b.nomor)
      .map((m) => {
        const b = kbBarangDari(m.kode_barang) || {};
        return {
          dok: m.dok_kode ? namaBc(m.dok_kode) : m.jenis === "musnah" ? tt("BA Pemusnahan", "Destruction Report") : "", dokNomor: m.dok_nomor || "", dokTanggal: m.dok_tanggal || "",
          bukti: m.bukti_nomor || "", buktiTanggal: m.bukti_tanggal || m.tanggal, pihak: m.pihak || "", kode: m.kode_barang, nama: b.nama || "", satuan: b.satuan || "",
          jumlah: Math.abs(Number(m.jumlah)), valuta: m.valuta || "", nilai: m.nilai == null ? null : Number(m.nilai),
        };
      });
  }
  return (await kbLaporanMutasi(dari, sampai, def.kelompok))
    .filter((b) => [b.saldo_awal, b.masuk, b.keluar, b.sesuai, b.saldo_akhir, b.opname].some((n) => Number(n)))
    .map((b) => Object.assign({}, b, { keterangan: kbKetSelisih(b) }));
}

const kbTanggalLaporan = (iso) => (iso ? iso.split("-").reverse().join("-") : "");
/* Satu lembar kerja per laporan: judul, perusahaan, periode, lalu tabelnya. */
function kbLembarLaporan(wb, def, baris, dari, sampai) {
  const kolom = [["no", ["No.", "No."], 6, "i"]].concat(KB_KOLOM_LAPORAN[def.jenis]);
  const judul = tt(...def.judul);
  const ws = wb.addWorksheet(judul.replace(/[\\/?*[\]:]/g, " ").slice(0, 31), { pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  ws.columns = kolom.map(([, , lebar]) => ({ width: lebar }));
  const p = kbPerusahaan();
  [[`LAPORAN ${judul}`.toUpperCase(), 13], [p.nama, 11], [`${tt("Izin Kawasan Berikat", "Bonded Zone Permit")}: ${p.izinNomor || "-"}`, 10], [`${tt("Periode", "Period")}: ${kbTanggalLaporan(dari)} ${tt("s.d.", "to")} ${kbTanggalLaporan(sampai)}`, 10]].forEach(([teks, ukuran], i) => {
    const sel = ws.getCell(i + 1, 1);
    sel.value = teks;
    sel.font = { name: "Calibri", size: ukuran, bold: i < 2 };
  });
  const tepi = { style: "thin", color: { argb: "FF000000" } };
  const bingkai = { top: tepi, left: tepi, bottom: tepi, right: tepi };
  const AWAL = 6;
  kolom.forEach(([, label], i) => {
    const sel = ws.getCell(AWAL, i + 1);
    sel.value = tt(...label);
    sel.border = bingkai;
    sel.font = { name: "Calibri", size: 10, bold: true };
    sel.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    sel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
  });
  ws.getRow(AWAL).height = 28;
  baris.forEach((b, r) =>
    kolom.forEach(([k, , , jenis], i) => {
      const sel = ws.getCell(AWAL + 1 + r, i + 1);
      const v = k === "no" ? r + 1 : b[k];
      sel.value = jenis === "d" ? kbTanggalLaporan(v) : jenis === "n" ? (v == null || v === "" ? null : Number(v)) : v == null ? "" : v;
      sel.border = bingkai;
      sel.font = { name: "Calibri", size: 10 };
      sel.alignment = { vertical: "middle", horizontal: jenis === "n" ? "right" : ["nama", "pihak", "keterangan"].includes(k) ? "left" : "center", wrapText: true };
      if (jenis === "n") sel.numFmt = "#,##0.####";
    }),
  );
  if (!baris.length) {
    ws.mergeCells(AWAL + 1, 1, AWAL + 1, kolom.length);
    const sel = ws.getCell(AWAL + 1, 1);
    sel.value = "NIHIL";
    sel.alignment = { horizontal: "center" };
    sel.border = bingkai;
  }
  ws.views = [{ state: "frozen", ySplit: AWAL }];
}
// Semua laporan dalam satu berkas, atau satu saja
async function kbUnduhLaporan(kunci, dari, sampai) {
  const daftar = KB_LAPORAN.filter((x) => !kunci || x.k === kunci);
  const [isi] = await Promise.all([Promise.all(daftar.map((x) => kbLaporan(x.k, dari, sampai))), ensureExcelJS()]);
  const wb = new ExcelJS.Workbook();
  wb.creator = "EXIM DDI";
  daftar.forEach((x, i) => kbLembarLaporan(wb, x, isi[i], dari, sampai));
  const rentang = `${dari}_${sampai}`.replace(/-/g, "");
  unduhBerkas(await wb.xlsx.writeBuffer(), `${kunci ? daftar[0].judul[0].toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim() : "LAPORAN IT INVENTORY"} ${rentang}.xlsx`);
}

/* ---------- Excel daftar barang, saldo awal & stock opname ---------- */

/* Kolom yang dikenali dari judulnya, dalam susunan apa pun. */
const KB_KOLOM_DAFTAR = [
  ["kode", ["KODE BARANG", "ITEM CODE"], /^(KODEBARANG|KODE|ITEMCODE|CODE|PARTNO|PARTNUMBER)$/, 20],
  ["nama", ["NAMA BARANG", "ITEM NAME"], /^(NAMABARANG|NAMA|URAIANBARANG|URAIAN|ITEMNAME|DESCRIPTION|DESCRIPTIONOFGOODS)$/, 42],
  ["kelompok", ["KELOMPOK", "GROUP"], /^(KELOMPOK|KELOMPOKBARANG|KATEGORI|GROUP|CATEGORY)$/, 30],
  ["satuan", ["SATUAN", "UNIT"], /^(SATUAN|UNIT|UOM)$/, 10],
  ["hs_code", ["HS CODE", "HS CODE"], /^(HSCODE|HS|POSTARIF)$/, 14],
  ["jumlah", ["JUMLAH", "QUANTITY"], /^(JUMLAH|SALDOAWAL|SALDO|STOCKOPNAME|STOKOPNAME|QTY|QUANTITY|STOCK|STOK)$/, 14],
  ["keterangan", ["KETERANGAN", "NOTES"], /^(KETERANGAN|CATATAN|NOTES?|REMARKS?)$/, 30],
];
const kbKelompokDari = (teks) => {
  const k = kunciAlnum(teks);
  const ada = k && Object.keys(KB_KELOMPOK).find((kode) => [kode, ...KB_KELOMPOK[kode]].some((nama) => kunciAlnum(nama) === k));
  if (ada) return ada;
  return [[/PENOLONG|AUXILIARY/, "bahan_penolong"], [/BAKU|RAW/, "bahan_baku"], [/WIP|PROSES|PROCESS/, "wip"], [/JADI|HASIL|FINISHED/, "hasil_produksi"], [/MODAL|MESIN|CAPITAL/, "barang_modal"], [/KANTOR|OFFICE/, "peralatan_kantor"], [/SCRAP|SISA|REJECT|WASTE/, "sisa_scrap"]]
    .filter(([re]) => re.test(k))
    .map(([, v]) => v)[0] || "";
};
/* Baris lembar kerja -> { baris: [{ kode, ... }], tolak: ["baris 4: ..."] },
   atau null bila tidak ada kolom Kode Barang. */
function kbBacaDaftarExcel(aoa) {
  let letak = null;
  const kepala = aoa.slice(0, 15).findIndex((b) => {
    const l = KB_KOLOM_DAFTAR.map(([k, , pola]) => [k, (b || []).findIndex((v) => pola.test(kunciAlnum(v)))]).filter(([, c]) => c >= 0);
    if (!l.some(([k]) => k === "kode") || l.length < 2) return false;
    letak = new Map(l);
    return true;
  });
  if (kepala < 0) return null;
  const baris = new Map();
  const tolak = [];
  aoa.slice(kepala + 1).forEach((b, i) => {
    const ambil = (k) => (letak.has(k) ? kbTeks((b || [])[letak.get(k)]) : "");
    const kode = ambil("kode").toUpperCase();
    if (!kode) return;
    const di = tt(`baris ${kepala + i + 2}`, `row ${kepala + i + 2}`);
    if (baris.has(kode)) return tolak.push(tt(`${di}: kode ${kode} tertulis dua kali`, `${di}: code ${kode} appears twice`));
    const ada = kbBarangDari(kode);
    const x = { kode, nama: ambil("nama") || (ada ? ada.nama : ""), kelompok: kbKelompokDari(ambil("kelompok")) || (ada ? ada.kelompok : ""), satuan: ambil("satuan").toUpperCase() || (ada ? ada.satuan : ""), hs_code: ambil("hs_code").replace(/\D/g, "") || (ada ? ada.hs_code : "") || null, keterangan: ambil("keterangan") };
    const jumlah = letak.has("jumlah") ? (b || [])[letak.get("jumlah")] : null;
    x.jumlah = kbKosong(jumlah) ? null : excelNum(jumlah);
    const kurang = [!x.nama && tt("nama barang", "item name"), !x.kelompok && tt("kelompok", "group"), !x.satuan && tt("satuan", "unit")].filter(Boolean);
    if (kurang.length) return tolak.push(tt(`${di}: ${kurang.join(", ")} belum diisi`, `${di}: ${kurang.join(", ")} missing`));
    if (x.jumlah != null && !(x.jumlah >= 0)) return tolak.push(tt(`${di}: jumlahnya tidak terbaca`, `${di}: the quantity cannot be read`));
    baris.set(kode, x);
  });
  return { baris: [...baris.values()], tolak };
}
// Templat isian: semua barang yang sudah terdaftar, kolom Jumlah kosong
async function kbUnduhDaftar(judul) {
  await Promise.all([ensureExcelJS(), kbMuatBarang()]);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(judul);
  ws.columns = KB_KOLOM_DAFTAR.map(([, , , lebar]) => ({ width: lebar }));
  const tepi = { style: "thin", color: { argb: "FF000000" } };
  [KB_KOLOM_DAFTAR.map(([, label]) => tt(...label))].concat(kbData.barang.map((b) => KB_KOLOM_DAFTAR.map(([k]) => (k === "kelompok" ? tt(...KB_KELOMPOK[b.kelompok]) : k === "jumlah" ? null : b[k] || "")))).forEach((nilai, r) =>
    nilai.forEach((v, i) => {
      const sel = ws.getCell(r + 1, i + 1);
      sel.value = v;
      sel.border = { top: tepi, left: tepi, bottom: tepi, right: tepi };
      sel.font = { name: "Calibri", size: 11, bold: !r };
      sel.alignment = { vertical: "middle", horizontal: "center", wrapText: !!r };
      if (KB_KOLOM_DAFTAR[i][0] !== "jumlah") sel.numFmt = "@";
      if (!r) sel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
    }),
  );
  ws.getRow(1).height = 24;
  ws.views = [{ state: "frozen", xSplit: 1, ySplit: 1 }];
  ws.dataValidations.add("C2:C2000", { type: "list", allowBlank: true, showErrorMessage: false, formulae: [`"${Object.values(KB_KELOMPOK).map((n) => tt(...n).replace(/,/g, "")).join(",")}"`] }); // koma = pemisah pilihannya
  unduhBerkas(await wb.xlsx.writeBuffer(), namaBerkasDdi(judul, todayISO()));
}
