"use strict";

/* ==================================================================
   SIMPANAN YANG BENTROK & NAMA KOLOM JADWAL

   simpan_jadwal (migration-simpan-atomik.sql) tidak menulis apa pun
   kalau jadwalnya sudah diubah orang lain sejak form dibuka (kolom
   `versi` di database sudah lain) -- jawabannya "bentrok" beserta isi
   terbarunya. Di sini keduanya digabung PER KOLOM:
     - hanya saya yang mengubah      -> isian saya ditulis;
     - hanya mereka                  -> nilai mereka dibiarkan (kolomnya
                                        tidak ikut dikirim);
     - dua-duanya, hasilnya sama     -> tidak ada masalah;
     - dua-duanya, hasilnya berbeda  -> BENTROK: ditanyakan dulu.

   PEMBANDING. "Saya mengubah" = isian sekarang vs isi FORM saat dibuka
   (potretForm, form-router.js). "Mereka mengubah" = isi database
   sekarang vs isi database saat form dibuka. Tiap pasangan lewat jalur
   perapian yang sama (form -> shipmentToRow, atau database ->
   rowToShipment -> shipmentToRow), jadi beda format -- angka, tanggal,
   urutan kunci, bawaan yang diisi form -- tidak terbaca sebagai ubahan.

   Daftar barang & terminal transit dibandingkan utuh (sidikIsiJadwal,
   api.js): kalau keduanya mengubah daftar yang sama, itu satu bentrok.
================================================================== */

/* Nilai pembanding satu kolom: kosong ("" / null / undefined) sama
   artinya; kunci objek diurutkan dan kunci kosong dibuang. */
function sidikNilaiKolom(v) {
  const rapi = (x) => {
    if (x === undefined || x === null || x === "") return null;
    if (Array.isArray(x)) return x.map(rapi);
    if (typeof x === "object") {
      const o = {};
      Object.keys(x)
        .sort()
        .forEach((k) => {
          const r = rapi(x[k]);
          if (r !== null) o[k] = r;
        });
      return Object.keys(o).length ? o : null;
    }
    return x;
  };
  return JSON.stringify(rapi(v));
}

/* o = {
     saya, asalForm, kini, asalDb   baris shipments (bentuk shipmentToRow)
     sidik: { saya, asalForm, kini, asalDb }   sidikIsiJadwal masing-masing
   }
   Hasil: { baris (kolom yang ditulis), tulisBarang, tulisTransit,
            bentrok: [{ kolom, saya, mereka }], ikutMereka: [kolom] }
   Kolom bentrok sudah ikut di `baris` (dengan isian saya) -- dipakai
   kalau pengguna memilih menyimpan isiannya. */
function gabungSimpanBentrok(o) {
  const baris = {};
  const bentrok = [];
  const ikutMereka = [];
  const asalForm = o.asalForm || {};
  const asalDb = o.asalDb || {};
  const kini = o.kini || {};
  Object.keys(o.saya || {}).forEach((k) => {
    const saya = sidikNilaiKolom(o.saya[k]);
    const merekaUbah = sidikNilaiKolom(kini[k]) !== sidikNilaiKolom(asalDb[k]);
    if (!merekaUbah) {
      baris[k] = o.saya[k];
      return;
    }
    const sayaUbah = !(k in asalForm) || saya !== sidikNilaiKolom(asalForm[k]);
    if (!sayaUbah) {
      ikutMereka.push(k);
      return;
    }
    baris[k] = o.saya[k];
    if (saya !== sidikNilaiKolom(kini[k])) bentrok.push({ kolom: k, saya: o.saya[k], mereka: kini[k] });
  });

  const sidik = o.sidik || {};
  const daftar = (nama, kolomTampil) => {
    const s = (x) => (sidik[x] || {})[nama];
    const merekaUbah = s("kini") !== s("asalDb");
    // Tanpa ubahan orang lain: aturan lama -- ditulis bila beda dengan yang tersimpan
    if (!merekaUbah) return s("saya") !== s("asalDb");
    if (s("saya") === s("asalForm") || s("saya") === s("kini")) {
      if (s("saya") !== s("kini")) ikutMereka.push(kolomTampil);
      return false;
    }
    bentrok.push({ kolom: kolomTampil, saya: o.jumlah ? o.jumlah[nama].saya : null, mereka: o.jumlah ? o.jumlah[nama].kini : null });
    return true;
  };
  const tulisBarang = daftar("barang", "items");
  const tulisTransit = daftar("transit", "routeStops");
  return { baris, tulisBarang, tulisTransit, bentrok, ikutMereka };
}

/* ---------------- nama kolom untuk manusia ---------------- */

/* Nama isian per kolom database, ID & EN. Yang bergantung buku (Import /
   Export) diambil dari MODE_LABELS (config.js). */
const LABEL_KOLOM_JADWAL = {
  transport: ["Moda Transportasi", "Transport Mode"],
  no_aju: ["No. Aju", "No. Aju"],
  invoice: ["No. Invoice", "Invoice No."],
  invoice_date: ["Tanggal Invoice", "Invoice Date"],
  master_bl: ["Master B/L-AWB", "Master B/L-AWB"],
  master_bl_date: ["Tanggal Master B/L-AWB", "Master B/L-AWB Date"],
  house_bl: ["House B/L-AWB", "House B/L-AWB"],
  house_bl_date: ["Tanggal House B/L-AWB", "House B/L-AWB Date"],
  needed_date: ["Dibutuhkan di Pabrik", "Needed at Factory"],
  forwarder: ["Nama Forwarder", "Forwarder Name"],
  forwarder_pic: ["PIC Forwarder", "Forwarder PIC"],
  vessel: ["Vessel / Flight", "Vessel / Flight"],
  voyage: ["No. Voyage / Flight", "Voyage / Flight No."],
  container: ["No. Kontainer", "Container No."],
  seal: ["No. Seal", "Seal No."],
  container_type: ["Tipe Kontainer", "Container Type"],
  vehicle_no: ["No. Kendaraan", "Vehicle No."],
  muatan: ["Jenis Muatan", "Load Type"],
  etd: ["ETD", "ETD"],
  eta: ["ETA", "ETA"],
  etd_time: ["Jam ETD", "ETD Time"],
  eta_time: ["Jam ETA", "ETA Time"],
  etd_update: ["ETD Revisi", "Revised ETD"],
  eta_update: ["ETA Revisi", "Revised ETA"],
  eta_mode: ["Cara ETA (Otomatis/Manual)", "ETA Mode (Auto/Manual)"],
  delivery_mode: ["Cara Est. Delivery", "Est. Delivery Mode"],
  status: ["Status", "Status"],
  notes: ["Catatan", "Notes"],
  notes_log: ["Kronologi Catatan", "Notes Log"],
  doc_progress: ["Progres Dokumen", "Document Progress"],
  incoterm: ["Incoterm", "Incoterm"],
  freight: ["Freight", "Freight"],
  insurance: ["Insurance", "Insurance"],
  ndpbm: ["NDPBM", "NDPBM"],
  tarif: ["Tarif BM", "Import Duty Rate"],
  bm: ["BM", "Import Duty"],
  ppn: ["PPN", "VAT"],
  pph: ["PPH", "Income Tax"],
  pi: ["PI", "PI"],
  pi_date: ["Tanggal PI", "PI Date"],
  ls: ["LS", "LS"],
  ls_date: ["Tanggal LS", "LS Date"],
  polis_asuransi: ["Polis Asuransi", "Insurance Policy"],
  polis_asuransi_date: ["Tanggal Polis Asuransi", "Insurance Policy Date"],
  package: ["Total Package", "Total Package"],
  route_type: ["Tipe Rute", "Route Type"],
  dokumen_pelengkap: ["PI, LS, Polis & Dokumen Lain", "PI, LS, Policies & Other Documents"],
  data_pabean: ["Data PIB/PEB", "PIB/PEB Data"],
  dokumen_invoice: ["Invoice & Packing List", "Invoice & Packing List"],
  items: ["Daftar Barang", "Item List"],
  routeStops: ["Terminal Transit", "Transit Terminals"],
  mode: ["Buku (Import/Export)", "Book (Import/Export)"],
};
// Kolom yang namanya ikut buku: kunci MODE_LABELS
const LABEL_KOLOM_BUKU = {
  doc_no: "docNo",
  doc_date: "docDate",
  party: "party",
  factory_date: "factoryDate",
  factory_time: "factoryTime",
  origin: "origin",
  destination: "destination",
  actual: "actual",
};
function labelKolomJadwal(kolom, mode) {
  const buku = LABEL_KOLOM_BUKU[kolom];
  if (buku && typeof MODE_LABELS !== "undefined") {
    const lbl = MODE_LABELS[mode === "export" ? "export" : "import"];
    if (lbl && lbl[buku]) return lbl[buku];
  }
  const l = LABEL_KOLOM_JADWAL[kolom];
  return l ? tt(l[0], l[1]) : kolom;
}

// Waktu simpan (timestamptz database) -> "06-12-2026 14:32" waktu setempat
function fmtWaktuJadwal(iso) {
  const d = new Date(iso);
  if (!iso || isNaN(d)) return "";
  const p2 = (n) => String(n).padStart(2, "0");
  return `${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

// Kolom berisi daftar / objek (jsonb): nilainya tidak ditampilkan mentah
const KOLOM_JADWAL_RINCI = new Set(["notes_log", "doc_progress", "dokumen_pelengkap", "data_pabean", "dokumen_invoice", "skb"]);

/* Nilai satu kolom untuk dibaca orang: tanggal "12-12-2026", angka
   berpemisah, kosong "—", teks panjang dipotong. Kolom rinci (jsonb)
   cukup "diubah" -- isinya terlalu panjang untuk satu baris. */
function nilaiKolomTampil(kolom, v) {
  if (v === undefined || v === null || v === "") return "—";
  if (KOLOM_JADWAL_RINCI.has(kolom) || (typeof v === "object" && !Array.isArray(v))) return tt("(isi rinci)", "(details)");
  if (Array.isArray(v)) return tt(`${v.length} baris`, `${v.length} row${v.length === 1 ? "" : "s"}`);
  if (typeof v === "number") return typeof fmtNum === "function" ? fmtNum(v) : String(v);
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}(T|$)/.test(s) && typeof fmtDate === "function") return fmtDate(s.slice(0, 10));
  if (kolom === "transport") return s === "udara" ? tt("Udara", "Air") : s === "laut" ? tt("Laut", "Sea") : s;
  // Tipe kontainer tersimpan sebagai kode CEISA: "5 - Reefer/Refrigerated"
  if (kolom === "container_type" && typeof teksTipeKontainer === "function") return teksTipeKontainer(s);
  return s.length > 80 ? s.slice(0, 77) + "…" : s;
}
