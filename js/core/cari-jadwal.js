"use strict";

/* ------------------------------------------------------------------
   PENCARIAN JADWAL: SEMUA DATA YANG TERCANTUM DI JADWALNYA
   (1 Jan 2027)

   Dipakai kotak cari papan (render/list.js) & Cari Cepat Ctrl+K
   (features/command-palette.js). jelajahJadwal() menyebut SETIAP data
   sebuah jadwal berikut namanya -- nomor & tanggal dokumennya (PI, LS,
   polis, dokumen lain, invoice, packing list, AJU, SPPB / PEB, B/L),
   Data PIB/PEB, tiap barang & fasilitasnya, progres dokumen berikut nama
   lampirannya, rute, catatan, angka. Kolom baru cukup ditambahkan di
   sana: langsung bisa dicari, dan papan menyebut di mana ketemunya
   (cariLetak -> .pr-cocok, render/cards.js).

   TIGA CARA MENCOCOKKAN, supaya mencari sepotong nomor tidak mengenai
   setiap tanggal & harga yang kebetulan berangka sama:
     teks     sepotong saja cukup, tanpa beda huruf; juga tanpa tanda
              pisahnya ("PFSX260480" = "PFSX-260480"), tapi tidak pernah
              menyambung dua data yang berbeda;
     tanggal  hanya bila yang diketik berbentuk tanggal: 29-12-2026,
              29/12, 12-2026, 29 Des;
     angka    hanya bila sama persis: 1,250,000 = 1250000.
   Beberapa kata yang tidak tertulis bersambung ("hanbit busan") cocok bila
   tiap katanya ada, di data mana pun.

   Data perusahaan sendiri di Data PIB/PEB (importir, eksportir, NPWP
   pemusatan) tidak ikut: ada di semua jadwal, jadi mencari "Dynamic
   Design" akan menampilkan semuanya.
------------------------------------------------------------------ */

/* Tanda pisah dibuang supaya "PFSX-260480" dan "PFSX260480" saling
   ketemu. Hanya pencocokan CADANGAN: apa adanya tetap dicoba lebih dulu. */
function tanpaPemisah(teks) {
  return String(teks || "").replace(/[\s./_-]+/g, "");
}

// Kolom yang bukan data untuk dicari (pengaturan mesin), atau yang disebut tersendiri di jelajahJadwal
const CARI_KOLOM_LAIN = new Set([
  "transport", "etaMode", "deliveryMode", "status", "routeType", "docProgress", "containerType", "origin", "destination",
  "notesLog", // teksnya di `notes`
  "vehicleNo", // kosong = dari surat jalannya (nopolJadwal)
  "invoice", "invoiceDate", "pi", "piDate", "ls", "lsDate", "polisAsuransi", "polisAsuransiDate",
]);
const CARI_KOLOM = Object.keys(FIELD_MAP)
  .filter((k) => !CARI_KOLOM_LAIN.has(k))
  .map((k) => [k, (s) => labelKolomJadwal(FIELD_MAP[k], bukuJadwal(s))]);
const cariLabel = (id, en) => () => tt(id, en);
const CARI_LABEL = {
  invoice: cariLabel("No. Invoice", "Invoice No."), invoiceTgl: cariLabel("Tanggal Invoice", "Invoice Date"),
  pl: cariLabel("No. Packing List", "Packing List No."), plTgl: cariLabel("Tanggal Packing List", "Packing List Date"),
  status: () => "Status", jual: cariLabel("Jenis Penjualan", "Sales Type"),
  moda: cariLabel("Moda Transportasi", "Transport Mode"), tipeKontainer: cariLabel("Tipe Kontainer", "Container Type"),
  kapal: cariLabel("Vessel / Flight", "Vessel / Flight"), voyage: cariLabel("No. Voyage / Flight", "Voyage / Flight No."),
  transit: cariLabel("Terminal Transit", "Transit Terminal"), lampiran: cariLabel("Lampiran", "Attachment"),
  barang: cariLabel("Nama Barang", "Item Name"),
  hs: () => "HS Code", marks: () => "Marks", jenisBarang: cariLabel("Jenis Barang", "Goods Category"), asal: cariLabel("Negara Asal", "Country of Origin"),
  piBarang: () => "PI", kemasan: cariLabel("Kemasan", "Packaging"),
  qty: () => "Qty", harga: cariLabel("Harga/Unit", "Unit Price"), subtotal: () => "Subtotal",
  netto: cariLabel("Netto", "Net Weight"), bruto: cariLabel("Bruto", "Gross Weight"),
  totalNetto: cariLabel("Total Netto", "Total Net Weight"), totalBruto: cariLabel("Total Bruto", "Total Gross Weight"),
  totalNilai: cariLabel("Total Nilai", "Total Value"), cif: cariLabel("CIF Rupiah", "CIF (IDR)"), fob: cariLabel("FOB Rupiah", "FOB (IDR)"), pdri: () => "PDRI",
};
const CARI_PIHAK_SENDIRI = new Set(["importir", "pemusatan", "eksportir"]);
const RE_PERUSAHAAN_SENDIRI = /DYNAMIC\s*DESIGN\s*INDONESIA/i;

// Nama pelabuhan, kapal & pilihan CEISA dari kodenya: dicari di daftar panjang, jadi diingat per kode
const cariNama = new Map();
function cariNamaDari(jenis, kode, cari) {
  const k = `${jenis}|${kode}`;
  if (!cariNama.has(k)) cariNama.set(k, cari() || "");
  return cariNama.get(k);
}

/* terima(label, nilai, tanggal) untuk setiap teks & tanggal yang terisi di
   `s`: `label` fungsi yang menyebut namanya (diberi `s`). Urut dari yang
   paling khas. Angkanya di jelajahAngka. */
const RE_TANGGAL_ISO = /^\d{4}-\d{2}-\d{2}$/;
function jelajahJadwal(s, terima) {
  const beri = (label, v) => {
    const teks = v == null || typeof v === "number" ? "" : String(v).trim();
    if (teks) terima(label, teks, RE_TANGGAL_ISO.test(teks));
  };
  const lampiran = (daftar) => rapikanBerkas(daftar).forEach((b) => beri(CARI_LABEL.lampiran, b.nama));

  dokInvoiceJadwal(s).forEach((d) => {
    beri(CARI_LABEL.invoice, d.nomor);
    beri(CARI_LABEL.pl, d.pl);
    beri(CARI_LABEL.invoiceTgl, d.tanggal);
    beri(CARI_LABEL.plTgl, d.plTanggal);
  });
  CARI_KOLOM.forEach(([k, label]) => beri(label, s[k]));
  beri((x) => labelKolomJadwal("vehicle_no", bukuJadwal(x)), nopolJadwal(s));
  beri(CARI_LABEL.status, statusLabel(effectiveStatus(s), s.mode));
  if (jadwalLokal(s)) beri(CARI_LABEL.jual, sebutanJadwal(s));
  beri(CARI_LABEL.moda, s.transport === "udara" ? tt("Udara", "Air") : tt("Laut", "Sea"));
  [["origin", s.origin], ["destination", s.destination]].forEach(([k, kode]) => {
    const label = (x) => labelKolomJadwal(k, bukuJadwal(x));
    beri(label, kode);
    if (kode) beri(label, cariNamaDari("port" + s.transport, kode, () => (resolvePortEntryMode(kode, s.transport) || {}).name));
  });
  if (s.vessel) beri(CARI_LABEL.kapal, cariNamaDari("kapal" + s.transport, `${s.vessel}|${s.voyage}`, () => carrierNameFromShipment(s)));
  if (s.containerType) beri(CARI_LABEL.tipeKontainer, teksTipeKontainer(s.containerType));

  const dok = rapikanDokPelengkap(s.dokPelengkap);
  JENIS_DOK_PENGIRIMAN.concat("lain").forEach((j) => dok[j].forEach((d) => {
    const label = () => (j === "lain" ? namaDokumenCeisa(d.kode) || tt("Dokumen Lain", "Other Documents") : DOK_PENGIRIMAN[j].label);
    beri(label, d.nomor);
    beri(label, d.tanggal);
    if (j === "lain") beri(label, namaDokumenCeisa(d.kode));
    lampiran(d.berkas);
  }));

  (s.items || []).forEach((it) => {
    teksCariBarang(it).forEach((x) => beri(CARI_LABEL.barang, x));
    beri(CARI_LABEL.hs, it.hsCode);
    beri(CARI_LABEL.marks, it.marks);
    beri(CARI_LABEL.jenisBarang, it.jenisBarang);
    if (it.negaraAsal) beri(CARI_LABEL.asal, dpNamaPilihan("negara", it.negaraAsal));
    beri(CARI_LABEL.piBarang, it.piNomor);
    (it.skb || []).forEach((sk) => {
      const label = () => skbEntryLabel(sk);
      beri(label, sk.nomor);
      beri(label, sk.tanggal);
    });
    beri(CARI_LABEL.kemasan, [it.package, it.packing, it.packingUnit].filter(Boolean).join(" "));
    cariIsianPabean(DP_BARANG, it.dataPabean, s.mode, beri);
  });

  const dp = s.dataPabean || {};
  DP_GRUP.forEach((g) => cariIsianPabean(g.k === "dokumen" ? [] : g.isian, dp, s.mode, beri));
  DP_PIHAK.forEach((p) => {
    const isi = (dp.pihak || {})[p.k];
    if (!isi || CARI_PIHAK_SENDIRI.has(p.k) || RE_PERUSAHAAN_SENDIRI.test(isi.nama)) return;
    p.isian.forEach((k) => beri(() => `${dpLabel(p.label)}: ${dpLabel(DP_PIHAK_LABEL[k])}`, DP_PIHAK_PILIHAN[k] ? dpNamaPilihan(DP_PIHAK_PILIHAN[k], isi[k]) : isi[k]));
  });

  (s.routeStops || []).forEach((st) => {
    beri(CARI_LABEL.transit, st.terminal);
    if (st.terminal) beri(CARI_LABEL.transit, cariNamaDari("port" + st.transport, st.terminal, () => (resolvePortEntryMode(st.terminal, st.transport) || {}).name));
    beri(CARI_LABEL.kapal, st.vessel);
    beri(CARI_LABEL.voyage, st.voyage);
    beri(CARI_LABEL.transit, st.arrivalDate);
    beri(CARI_LABEL.transit, st.departureDate);
  });
  docStepsFor(s).forEach((st) => {
    const e = docProgressOf(s)[st.key];
    if (!e) return;
    const label = (x) => stepText(st.label, x);
    beri(label, e.date);
    beri(label, e.tglDraft);
    const jalur = e.jalur && jalurInfo(e.jalur);
    if (jalur) beri(label, tt(`Jalur ${jalur.label}`, `${jalur.label} lane`));
    lampiran(e.berkas);
  });
}
// Isian Data PIB/PEB yang terisi; pilihan CEISA ditulis dengan namanya ("040300 - KPU BEA DAN CUKAI ...")
function cariIsianPabean(daftar, isi, mode, beri) {
  if (!isi) return;
  daftar.forEach((f) => {
    const v = isi[f.k];
    if (v == null || v === "") return;
    const pilihan = f.jenis === "pilihan" && dpPilihanIsian(f, mode);
    beri(() => dpLabel(f.label), pilihan ? cariNamaDari(pilihan, v, () => dpNamaPilihan(pilihan, v)) : v);
  });
}
// terima(label, angka) untuk setiap angka jadwalnya, juga yang dihitung di panel detailnya
function jelajahAngka(s, terima) {
  const beri = (label, v) => Number(v) && terima(label, Number(v));
  NUMERIC_FIELDS.forEach((k) => beri((x) => labelKolomJadwal(FIELD_MAP[k], bukuJadwal(x)), s[k]));
  const h = computeCustoms(s);
  beri(CARI_LABEL.totalNilai, h.totalUSD);
  beri(CARI_LABEL.totalNetto, h.totalNetto);
  beri(CARI_LABEL.totalBruto, h.totalBruto);
  if (s.incoterm === "CIF") beri(CARI_LABEL.cif, h.cifRupiah);
  if (s.incoterm === "FOB") beri(CARI_LABEL.fob, h.fobRupiah);
  beri(CARI_LABEL.pdri, h.bmPdri);
  (s.items || []).forEach((it) => {
    ["harga", "qty", "netto", "bruto"].forEach((k) => beri(CARI_LABEL[k], it[k]));
    beri(CARI_LABEL.subtotal, (Number(it.qty) || 0) * (Number(it.harga) || 0));
  });
  const isian = (daftar, isi) => isi && daftar.forEach((f) => f.jenis === "angka" && beri(() => dpLabel(f.label), isi[f.k]));
  DP_GRUP.forEach((g) => isian(g.isian, s.dataPabean));
  (s.items || []).forEach((it) => isian(DP_BARANG, it.dataPabean));
}

/* ---------------- yang diketik ---------------- */

const CARI_BULAN = ["jan", "feb", "mar", "apr", "mei|may", "jun", "jul", "agu|aug|agt", "sep", "okt|oct", "nov", "des|dec"].map((x) => new RegExp(`^(?:${x})[a-z]*$`));
/* "29-12-2026", "29/12", "12-2026", "2026-12-29", "29 des 2026" -> potongan
   "\n29-12-2026\n", "\n29-12-", "-12-2026\n" yang dicari di daftar tanggal
   jadwalnya; bukan tanggal -> "". */
function cariTanggal(teks) {
  const b = teks.split(/\s*[-/.]\s*|\s+/).map((x) => {
    const bulan = CARI_BULAN.findIndex((re) => re.test(x));
    return bulan >= 0 ? String(bulan + 1) : x;
  });
  if (b.length < 2 || b.length > 3 || !b.every((x) => /^\d{1,4}$/.test(x))) return "";
  if (b.length === 3 && b[0].length === 4) b.reverse();
  const tahun = (x) => (x.length === 4 ? x : x.length === 2 ? "20" + x : "");
  const dua = (x, maks) => (x.length <= 2 && Number(x) >= 1 && Number(x) <= maks ? x.padStart(2, "0") : "");
  const sah = (...x) => (x.every(Boolean) ? x.join("-") : "");
  if (b.length === 3) {
    const tgl = sah(dua(b[0], 31), dua(b[1], 12), tahun(b[2]));
    return tgl && `\n${tgl}\n`;
  }
  if (b[1].length === 4) {
    const tgl = sah(dua(b[0], 12), b[1]);
    return tgl && `-${tgl}\n`;
  }
  const tgl = teks.includes(".") ? "" : sah(dua(b[0], 31), dua(b[1], 12)); // "10.04" angka, bukan 10 April
  return tgl && `\n${tgl}-`;
}
// Kata kunci -> yang dicocokkan (`bagian` = tiap katanya, bila lebih dari satu); null = kotaknya kosong
function cariKata(q) {
  const teks = String(q || "").trim().toLowerCase();
  if (!teks) return null;
  const angka = /^[\d.,]*\d$/.test(teks) ? parseLooseNumber(teks) : 0;
  const tanggal = cariTanggal(teks);
  const bagian = tanggal ? [] : teks.split(/\s+/);
  return { teks, rapat: tanpaPemisah(teks), tanggal, angka: cariBulat(angka), bagian: bagian.length > 1 ? bagian.map(cariKata) : [] };
}

/* ---------------- mencocokkan ---------------- */

/* TEKS DIINGAT SELAMA MENGETIK: tiap ketukan menyaring SEMUA jadwal, dan
   merakit teksnya berulang untuk data yang sama itu mahal. Dilupakan
   (cariLupakan) setiap papan digambar ulang karena sebab lain -- data
   berubah, ganti buku, kabar realtime --, jadi teks basi tidak dipakai. */
let cariIngat = new WeakMap();
const cariLupakan = () => void (cariIngat = new WeakMap());
const cariBulat = (n) => Math.round(n * 100) / 100;
function cariIsi(s) {
  let x = cariIngat.get(s);
  if (!x) {
    const teks = [], tanggal = [];
    jelajahJadwal(s, (_, v, tgl) => (tgl ? tanggal.push(fmtDate(v)) : teks.push(v)));
    x = { teks: teks.join("\n").toLowerCase(), rapat: null, tanggal: `\n${tanggal.join("\n")}\n`, angka: null };
    cariIngat.set(s, x);
  }
  return x;
}
function cariCocok(s, kata) {
  const x = cariIsi(s);
  if (x.teks.includes(kata.teks)) return true;
  if (kata.rapat) {
    if (x.rapat == null) x.rapat = x.teks.split("\n").map(tanpaPemisah).join("\n");
    if (x.rapat.includes(kata.rapat)) return true;
  }
  if (kata.tanggal && x.tanggal.includes(kata.tanggal)) return true;
  if (kata.bagian.length) return kata.bagian.every((k) => cariCocok(s, k));
  if (!kata.angka) return false;
  if (!x.angka) {
    x.angka = new Set();
    jelajahAngka(s, (_, n) => x.angka.add(cariBulat(n)));
  }
  return x.angka.has(kata.angka);
}

const cariAda = (teks, kata) => {
  const kecil = String(teks).toLowerCase();
  return kecil.includes(kata.teks) || (!!kata.rapat && tanpaPemisah(kecil).includes(kata.rapat));
};
/* Data pertama yang cocok, untuk disebut di hasil pencarian: { label, nilai,
   kata }. null bila yang dicari sudah terbaca di `tampil` (teks yang ditampilkan). */
function cariLetak(s, kata, tampil) {
  let letak = null;
  if (tampil.some((x) => x && cariAda(x, kata))) return letak;
  const ini = (label, nilai) => (letak = { label: label(s), nilai, kata });
  jelajahJadwal(s, (label, v, tgl) => {
    if (letak) return;
    if (tgl) {
      if (kata.tanggal && `\n${fmtDate(v)}\n`.includes(kata.tanggal)) ini(label, fmtDate(v));
    } else if (cariAda(v, kata)) ini(label, v);
  });
  if (!letak && kata.angka) jelajahAngka(s, (label, n) => letak || (cariBulat(n) === kata.angka && ini(label, fmtNum(n))));
  return kata.bagian.reduce((l, k) => l || cariLetak(s, k, tampil), letak);
}
// "Polis Asuransi EKD2273805": bagian yang cocok disorot, teks panjang dipotong di sekitarnya
const CARI_CUPLIKAN = 60;
function cariLetakHtml({ label, nilai, kata }) {
  const teks = nilai.replace(/\s+/g, " ");
  const i = teks.toLowerCase().indexOf(kata.teks);
  const awal = teks.length <= CARI_CUPLIKAN ? 0 : Math.max(0, Math.min(i - 20, teks.length - CARI_CUPLIKAN));
  const potong = (a, b) => escapeHtml(teks.slice(a, b));
  const akhir = Math.min(teks.length, awal + CARI_CUPLIKAN);
  const isi = i < 0 ? potong(awal, akhir) : `${potong(awal, i)}<mark>${potong(i, i + kata.teks.length)}</mark>${potong(i + kata.teks.length, akhir)}`;
  return `${escapeHtml(label)} <span data-tanpa-judul>${awal ? "…" : ""}${isi}${akhir < teks.length ? "…" : ""}</span>`;
}
