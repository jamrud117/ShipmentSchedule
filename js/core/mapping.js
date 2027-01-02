"use strict";

/* MAPPING: baris database (snake_case) <-> objek JS (camelCase) */
const FIELD_MAP = {
  transport: "transport",
  docNo: "doc_no",
  docDate: "doc_date",
  noAju: "no_aju",
  party: "party",
  invoice: "invoice",
  /* Tanggal invoice & tanggal Master / House B/L-AWB -- kolom baru,
     migration-ls-tanggal-dokumen.sql. Sebelum migrasinya dijalankan
     jadwal tetap tersimpan tanpa kolom ini (KOLOM_OPSIONAL, api.js). */
  invoiceDate: "invoice_date",
  masterBL: "master_bl",
  masterBLDate: "master_bl_date",
  houseBL: "house_bl",
  houseBLDate: "house_bl_date",
  factoryDate: "factory_date",
  factoryTime: "factory_time",
  /* Dibutuhkan di pabrik (Import) -- rencana mundur ETD/ETA
     (core/prediction-mundur.js). Kolom baru,
     migration-lampiran-lartas-kebutuhan.sql (KOLOM_OPSIONAL). */
  neededDate: "needed_date",
  forwarder: "forwarder",
  forwarderPic: "forwarder_pic",
  vessel: "vessel",
  voyage: "voyage",
  container: "container",
  /* Nomor segel & tipe peti kemas -- isian sendiri sejak 21 Des 2026
     (dulu ikut di isian "Container/Seal Number"). containerType = KODE
     TIPE KONTAINER CEISA ("1" General/Dry Cargo ... "99" Lain-lain,
     TIPE_KONTAINER di helpers.js). Kolom baru,
     migration-kontainer-seal.sql (KOLOM_OPSIONAL). */
  seal: "seal",
  containerType: "container_type",
  /* Nomor kendaraan / nomor polisi truk pengangkut (mis. "B 9123 KXT").
     Kolom baru -- migration-vehicle-no.sql. */
  vehicleNo: "vehicle_no",
  muatan: "muatan",
  origin: "origin",
  destination: "destination",
  etd: "etd",
  eta: "eta",
  /* Jam ETD/ETA — OPSIONAL, field TERPISAH dari tanggalnya (pola sama
     dengan factoryTime di atas: teks "HH:MM" polos, bukan digabung
     jadi satu datetime). Kosong = seperti sebelum fitur ini ada,
     seluruh perhitungan yang berbasis tanggal (laneProgress() di
     route-model.js, dst.) tetap jatuh ke presisi hari seperti biasa —
     lihat komentarnya sendiri di sana. */
  etdTime: "etd_time",
  etaTime: "eta_time",
  // TANGGAL UPDATE DELAY (requirement D): jadwal BARU setelah mundur
  etaUpdate: "eta_update",
  etdUpdate: "etd_update",
  /* Cara ETA diperoleh: "auto" (dihitung mesin prediksi) atau "manual"
     (angka dari forwarder). Bukan tanggal — melainkan penentu apakah
     mesin boleh menimpa kolom `eta`. Lihat js/core/prediction.js. */
  etaMode: "eta_mode",
  /* Cara Estimated Delivery diperoleh: "auto" (dihitung mesin) atau
     "manual" (tanggal yang dikunci pengguna untuk laporan). */
  deliveryMode: "delivery_mode",
  actual: "actual",
  status: "status",
  notes: "notes",
  // Kronologi catatan ber-tanggal & jam (jsonb)
  notesLog: "notes_log",
  docProgress: "doc_progress",
  incoterm: "incoterm",
  freight: "freight",
  insurance: "insurance",
  ndpbm: "ndpbm",
  tarif: "tarif",
  bm: "bm",
  ppn: "ppn",
  pph: "pph",
  pi: "pi",
  // LS (Laporan Surveyor, dokumen 958) -- sepaket dengan PI; kolom baru, migrasi yang sama
  ls: "ls",
  /* Tanggal PI & LS, nomor + tanggal Polis Asuransi (dokumen 530) --
     kolom baru, migration-tanggal-pi-ls-polis.sql (KOLOM_OPSIONAL). */
  piDate: "pi_date",
  lsDate: "ls_date",
  polisAsuransi: "polis_asuransi",
  polisAsuransiDate: "polis_asuransi_date",
  // Catatan: shipment-level "skb" SENGAJA tidak ada lagi di sini
  package: "package",
  routeType: "route_type",
};
const NUMERIC_FIELDS = [
  "freight",
  "insurance",
  "ndpbm",
  "tarif",
  "bm",
  "ppn",
  "pph",
];

// Data PIB/PEB tidak di FIELD_MAP: isinya dirapikan sendiri (shipmentToRow, rowToShipment)
function columnFor(camelField) {
  return camelField === "dataPabean" ? "data_pabean" : FIELD_MAP[camelField] || camelField;
}

/* Kolom teks yang di database NOT NULL DEFAULT '' -- isian kosong dikirim
   sebagai teks kosong, BUKAN NULL. Kolom lain menyimpan kosong sebagai
   NULL; untuk kolom ini NULL ditolak database ("null value in column
   ... violates not-null constraint") dan seluruh penyimpanannya gagal. */
const KOLOM_TEKS_TANPA_NULL = new Set(["vehicle_no"]);

// Nilai kosong untuk sebuah kolom: "" bagi kolom di atas, NULL bagi yang lain
function nilaiKosongKolom(kolom) {
  return KOLOM_TEKS_TANPA_NULL.has(kolom) ? "" : null;
}

// Payload form (camelCase) -> baris siap INSERT/UPDATE (snake_case)
/* ISIAN TERSEMBUNYI DI BUKU EXPORT: Tanggal & Jam Stuffing
   (factory_date / factory_time).

   Kotaknya disembunyikan di form Export (form.css) karena tanggal
   stuffing Export diisi lewat isian "Stuffing" (actual). Tapi dulu
   nilainya tetap tersimpan dan tetap DIBACA -- oleh urutan daftar,
   mesin prediksi, dan Report -- tanpa pernah terlihat atau bisa diubah.
   Bulk Import bahkan mengisinya: kolom tanggal stuffing di berkas
   Bulk Export mendarat di sini, bukan di isian Stuffing. Hasilnya
   jadwal yang tampak berstuffing hari ini tetap ikut tersalin ke
   Report, karena isian yang dibaca Report kosong.

   Sekarang ditegakkan di SATU titik: saat dibaca, nilai lama dilebur
   ke isian Stuffing yang terlihat (hanya kalau isian itu kosong --
   sama dengan cara daftar dulu menampilkannya), lalu dikosongkan; saat
   disimpan, kolomnya selalu ditulis kosong untuk Export. Data lama
   ikut bersih sendiri begitu jadwalnya disimpan ulang. */
function lepasIsianPabrikExport(s) {
  if (!s || s.mode !== "export") return s;
  if (!s.actual && s.factoryDate) s.actual = s.factoryDate;
  s.factoryDate = "";
  s.factoryTime = "";
  return s;
}

function shipmentToRow(payload, mode) {
  const row = {};
  Object.keys(FIELD_MAP).forEach((camel) => {
    if (!(camel in payload)) return;
    const col = FIELD_MAP[camel];
    let val = payload[camel];
    if (NUMERIC_FIELDS.includes(camel)) {
      val = Number(val) || 0;
    } else if (val === "" || (val == null && KOLOM_TEKS_TANPA_NULL.has(col))) {
      val = nilaiKosongKolom(col); // kosong -> NULL ('' untuk kolom NOT NULL di atas)
    }
    row[col] = val;
  });
  if (mode === "export") {
    row.factory_date = null;
    row.factory_time = null;
  }
  /* DOKUMEN PELENGKAP (PI, LS, Polis Asuransi -- masing-masing bisa lebih
     dari satu -- & dokumen lain) di kolom jsonb dokumen_pelengkap
     (migration-dokumen-pelengkap.sql; KOLOM_OPSIONAL). Kolom lama pi /
     pi_date, ls / ls_date, polis_asuransi / polis_asuransi_date tetap
     ditulis sebagai ringkasannya. Tanpa dokumen apa pun: NULL. */
  if ("dokPelengkap" in payload) {
    const dok = rapikanDokPelengkap(payload.dokPelengkap);
    row.dokumen_pelengkap = adaDokPelengkap(dok) ? dok : null;
    const ringkas = ringkasDokPelengkap(dok);
    Object.keys(ringkas).forEach((camel) => (row[FIELD_MAP[camel]] = ringkas[camel] || null));
  }
  /* DATA PIB / PEB LENGKAP (core/data-pabean.js) di kolom jsonb
     data_pabean (migration-data-pabean.sql; KOLOM_OPSIONAL). Kosong: NULL. */
  if ("dataPabean" in payload) {
    const dp = rapikanDataPabean(payload.dataPabean);
    row.data_pabean = Object.keys(dp).length ? dp : null;
  }
  /* INVOICE & PACKING LIST (core/helpers.js: rapikanDokInvoice) -- daftar
     di kolom jsonb dokumen_invoice (migration-dokumen-invoice.sql;
     KOLOM_OPSIONAL) hanya bila invoicenya lebih dari satu; satu invoice =
     NULL, seperti sebelum daftarnya ada. Kolom lama invoice / invoice_date
     & Packing List di data_pabean selalu ditulis dari ringkasannya. */
  if ("dokInvoice" in payload) {
    const daftar = rapikanDokInvoice(payload.dokInvoice);
    const r = ringkasDokInvoice(daftar);
    row.dokumen_invoice = daftar.length > 1 ? daftar : null;
    row.invoice = r.invoice || null;
    row.invoice_date = r.invoiceDate || null;
    if ("dataPabean" in payload) {
      const dp = rapikanDataPabean(Object.assign({}, row.data_pabean, { packingListNomor: r.pl, packingListTanggal: r.plTanggal }));
      row.data_pabean = Object.keys(dp).length ? dp : null;
    }
  }
  return row;
}

// Baris dari Supabase (snake_case + items[] hasil join) -> objek shipment (camelCase)
function rowToShipment(row) {
  const s = { id: row.id, mode: row.mode };
  /* Versi baris (migration-simpan-atomik.sql, dinaikkan pemicu database
     tiap baris diubah). Bukan isian form: tidak ada di FIELD_MAP, jadi
     tidak pernah ditulis balik. Form membawanya ke simpan_jadwal untuk
     mendeteksi simpanan yang bentrok (gabung-jadwal.js). Database tanpa
     migrasinya: null. */
  s.versi = row.versi == null || row.versi === "" ? null : Number(row.versi);
  Object.keys(FIELD_MAP).forEach((camel) => {
    const col = FIELD_MAP[camel];
    let val = row[col];
    if (NUMERIC_FIELDS.includes(camel)) {
      val = Number(val) || 0;
    } else if (val == null) {
      val = "";
    }
    s[camel] = val;
  });
  lepasIsianPabrikExport(s);
  /* Daftar dokumen pelengkap: kolom dokumen_pelengkap, atau -- jadwal
     sebelum kolom itu ada -- kolom lama (nomor "A, B" dipecah). Isian
     lama (s.pi, s.piDate, ...) jadi ringkasannya. */
  s.dokPelengkap = row.dokumen_pelengkap ? rapikanDokPelengkap(row.dokumen_pelengkap) : dokPelengkapJadwal(s);
  Object.assign(s, ringkasDokPelengkap(s.dokPelengkap));
  s.dataPabean = rapikanDataPabean(row.data_pabean);
  pindahkanPackingList(s);
  /* Daftar invoice & Packing List: kolom dokumen_invoice (dua invoice
     atau lebih), atau dari kolom lama -- yang menang kalau diubah dari
     luar (susunDokInvoice, helpers.js). */
  s.dokInvoice = susunDokInvoice(row.dokumen_invoice, s);
  s.items = urutkanBarisBarang(row.items || []).map(rowToItem);
  // Terminal transit diurutkan berdasar "seq" di sini
  s.routeStops = (row.routeStops || [])
    .map(rowToStop)
    .sort((a, b) => a.seq - b.seq);
  return s;
}

/* URUTAN BARANG = kolom urutan (migration-urutan-barang.sql), ditulis
   sisipkanBarang (api.js): 1 = barang pertama = Seri Barang 1. Bukan
   urutan baris jawaban database -- tanpa ORDER BY itu urutan FISIK
   baris, dan simpan ulang (hapus semua + sisipkan) memindahkannya:
   barang yang tersimpan urut Seri 1-14 terbaca kembali 9, 10, ..., 14,
   1, ..., 8, dan Seri Barang di tabel barang & Cek PIB/PEB ikut kacau.
   Baris tanpa urutan (tersimpan sebelum migrasinya) di belakang, dalam
   urutan jawabannya. */
function urutkanBarisBarang(rows) {
  return rows
    .map((r, i) => ({ r, i, n: Number(r && r.urutan) > 0 ? Number(r.urutan) : Infinity }))
    .sort((a, b) => a.n - b.n || a.i - b.i)
    .map((x) => x.r);
}

function itemToRow(it, shipmentId) {
  return {
    shipment_id: shipmentId,
    /* Kolom barang CEISA (KOLOM_NAMA_BARANG, helpers.js); Uraian tetap
       di nama_barang. Kolom lainnya dari migration-barang-ceisa.sql --
       sebelum dijalankan, sisipkanBarang() (api.js) meleburnya ke
       Uraian (kode kondisi & negara asal ditinggalkan). Kolom lama
       (size, pattern, mold_no, po_no) tidak lagi ditulis. */
    kode_barang: it.kodeBarang || "",
    nama_barang: it.namaBarang || "",
    merek: it.merek || "",
    tipe: it.tipe || "",
    ukuran: it.ukuran || "",
    spesifikasi_lain: it.spesifikasiLain || "",
    // Kode CEISA per barang (migration-barang-ceisa.sql): 1/2 & kode negara ISO
    kode_kondisi_barang: it.kondisiBarang || "",
    kode_negara_asal: it.negaraAsal || "",
    marks: it.marks || "",
    hs_code: it.hsCode || "",
    jenis_barang: it.jenisBarang || "",
    qty: parseLooseNumber(it.qty),
    satuan: it.satuan || "",
    harga: parseLooseNumber(it.harga),
    netto: parseLooseNumber(it.netto),
    bruto: parseLooseNumber(it.bruto),
    // Kemasan per barang (Jumlah+Jenis utk import, dimensi P*L*T utk export
    package: it.package || "",
    packing: it.packing || "",
    packing_unit: it.packingUnit || "",
    // PI barang ini & nomor urutnya di dokumen PI (migration-dokumen-pelengkap.sql)
    pi_nomor: String(it.piNomor || "").trim(),
    pi_no_item: String(it.piNoItem || "").trim(),
    /* Invoice barang ini -- hanya jadwal berinvoice lebih dari satu
       (tandaiInvoiceBarang, helpers.js; migration-dokumen-invoice.sql) */
    invoice_nomor: String(it.invoiceNomor || "").trim(),
    // Fasilitas per barang — SKB & COO (tersimpan "E-COO") 1 array yang sama
    skb: sanitizeSkbList(it.skb),
    // Data PIB/PEB per barang (core/data-pabean.js; migration-data-pabean.sql)
    data_pabean: adaDataPabeanBarang(it.dataPabean) ? rapikanDataPabeanBarang(it.dataPabean) : null,
  };
}

/* BARANG LAMA. Sebelum kolom CEISA ada, buku Export menyimpan Pattern,
   Size & Mold No di kolomnya sendiri (pattern, size, mold_no). Isinya
   dilebur ke Uraian dengan urutan nama lamanya -- Uraian, Pattern,
   Size, Mold No -- jadi nama yang tampil, tersalin & tercetak tetap
   sama persis, dan tidak ada isian yang dipindah ke kolom CEISA yang
   belum tentu benar. Kolom CEISA lainnya tetap kosong: barang lama
   dibandingkan per kata di Cek PIB/PEB (barangBerkolomCeisa). PO No
   bukan kolom CEISA dan memang tidak pernah ikut ke nama barang.
   Begitu jadwalnya disimpan ulang, barangnya tertulis dalam susunan
   baru (itemToRow tidak menulis kolom lama). */
function uraianBarangTersimpan(row) {
  const lama = [row.pattern, row.size, row.mold_no];
  if (!lama.some((v) => rapiBagianNama(v))) return row.nama_barang || "";
  return rakitBagianNama([row.nama_barang].concat(lama).map((v) => ({ teks: rapiBagianNama(v) })))
    .map((b) => b.teks)
    .join(" ");
}

function rowToItem(row) {
  return {
    id: row.id,
    kodeBarang: row.kode_barang || "",
    namaBarang: uraianBarangTersimpan(row),
    merek: row.merek || "",
    tipe: row.tipe || "",
    ukuran: row.ukuran || "",
    spesifikasiLain: row.spesifikasi_lain || "",
    // Barang lama / sebelum migrasi: kosong ("Belum diisi"), bukan bawaan 1 = BARU
    kondisiBarang: row.kode_kondisi_barang || "",
    negaraAsal: row.kode_negara_asal || "",
    marks: row.marks || "",
    hsCode: row.hs_code || "",
    /* Dibakukan di sini, satu pintu. Jadwal lama menyimpan
       "Bahan Baku"; tanpa ini ia tidak akan cocok dengan daftar
       pilihan yang sekarang huruf besar semua. */
    jenisBarang: normalisasiJenisBarang(row.jenis_barang),
    qty: parseLooseNumber(row.qty),
    satuan: row.satuan || "",
    harga: parseLooseNumber(row.harga),
    netto: parseLooseNumber(row.netto),
    bruto: parseLooseNumber(row.bruto),
    package: row.package || "",
    packing: row.packing || "",
    packingUnit: row.packing_unit || "",
    piNomor: row.pi_nomor || "",
    piNoItem: row.pi_no_item || "",
    invoiceNomor: row.invoice_nomor || "",
    skb: sanitizeSkbList(row.skb),
    dataPabean: rapikanDataPabeanBarang(row.data_pabean),
    _facOpen: false,
  };
}

// Terminal transit (shipment_route_stops)
function stopToRow(st, shipmentId, seq) {
  return {
    shipment_id: shipmentId,
    seq: seq,
    terminal: st.terminal || "",
    transport: st.transport || "laut",
    vessel: st.vessel || "",
    voyage: st.voyage || "",
    arrival_date: st.arrivalDate || null,
    departure_date: st.departureDate || null,
  };
}

function rowToStop(row) {
  return {
    id: row.id,
    seq: Number(row.seq) || 1,
    terminal: row.terminal || "",
    transport: row.transport || "laut",
    vessel: row.vessel || "",
    voyage: row.voyage || "",
    arrivalDate: row.arrival_date || "",
    departureDate: row.departure_date || "",
  };
}

/* ---------------- nama kolom untuk manusia ---------------- */

/* Nama isian per kolom database, ID & EN. Yang bergantung buku (Import /
   Export / Local Sale, bukuJadwal) diambil dari MODE_LABELS (config.js). */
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
function labelKolomJadwal(kolom, buku) {
  if (LABEL_KOLOM_BUKU[kolom]) return (MODE_LABELS[buku] || MODE_LABELS.import)[LABEL_KOLOM_BUKU[kolom]];
  const l = LABEL_KOLOM_JADWAL[kolom];
  return l ? tt(l[0], l[1]) : kolom;
}
