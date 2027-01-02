"use strict";

/* SUPABASE CONFIG */
const SUPABASE_URL = "https://nigxxpzgunibuotluapv.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_ZMgHTAl6ELfm4UeR-Gqn6w_by8JbSFd";
/* realtime.worker: detak jantung sambungan realtime (js/data/realtime.js)
   dijalankan di Web Worker. Peramban memperlambat pewaktu tab yang
   sedang di latar sampai sekali per menit; tanpa worker, tab yang
   ditinggal lama kehilangan sambungannya dan harus menyambung ulang. */
const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  { realtime: { worker: typeof Worker === "function" }, global: { fetch: ambilLewatAwal } },
);

/* PERMINTAAN SAAT APLIKASI DIBUKA (profil & jadwal) dikirim lebih dulu oleh
   js/auth/login-awal.js, sebelum skrip aplikasi terbaca. Di sini jawabannya
   dijemput -- hanya untuk permintaan yang SAMA PERSIS (alamat, kepala,
   sesi) dan berhasil; selain itu diminta seperti biasa.

   Resep kunjungan berikutnya (alamat & kepala, TANPA sesi) dicatat dari
   permintaan yang dikirim sebelum initAuth() selesai. Kolom atau versi
   pustaka yang berganti karena itu membetulkan dirinya sendiri: sekali
   buka tanpa percepatan, sesudahnya resepnya sudah yang baru. */
const RESEP_AWAL = "exim.permintaan-awal";
const resepAwal = [];
function ambilLewatAwal(alamat, opsi) {
  // Pencabutan sesi (signOut, js/auth/session.js) tetap terkirim walau halamannya langsung dimuat ulang
  if (String(alamat).startsWith(SUPABASE_URL + "/auth/v1/logout")) return fetch(alamat, { ...opsi, keepalive: true });
  const minta = () => fetch(alamat, opsi);
  const saatBuka = typeof authState !== "undefined" && !authState.siap;
  if (!saatBuka || typeof alamat !== "string" || !alamat.startsWith(SUPABASE_URL + "/rest/v1/") || (opsi && opsi.method && opsi.method !== "GET")) return minta();
  const kepala = Object.fromEntries(new Headers((opsi || {}).headers));
  const { authorization, ...tanpaSesi } = kepala;
  resepAwal.push({ alamat, kepala: tanpaSesi });
  try {
    localStorage.setItem(RESEP_AWAL, JSON.stringify(resepAwal));
  } catch (e) {
    /* Penyimpanan ditolak: kunjungan berikutnya tanpa percepatan. */
  }
  const peta = window.__permintaanAwal;
  const awal = peta && peta.get(alamat);
  if (!awal) return minta();
  peta.delete(alamat); // satu jawaban hanya bisa dibaca sekali
  const sama = Object.keys({ ...kepala, ...awal.kepala }).every((k) => kepala[k] === awal.kepala[k]);
  return sama ? awal.janji.then((r) => (r.ok ? r : minta()), minta) : minta();
}

/* CONSTANTS */
// Label di sini cuma default
/* Kelas warna per status. Namanya (yang berbeda per buku: Arrived di
   Import, Delivered di Export) dari statusLabel() di core/status.js. */
const STATUS_META = {
  process: { class: "status-process" },
  transit: { class: "status-transit" },
  arrived: { class: "status-arrived" },
  delayed: { class: "status-delayed" },
};

/* Supabase Auth selalu butuh alamat email sebagai identitas — tidak bisa
   dimatikan. Karena sistem ini internal dan penggantian sandi dilakukan
   admin, alamatnya DIBENTUK dari username, bukan diminta ke pengguna.

   ".internal" adalah TLD yang memang dicadangkan untuk pemakaian dalam
   jaringan sendiri, jadi tidak akan pernah bentrok dengan domain nyata.
   Ubah di sini kalau ingin memakai domain perusahaan. */
const INTERNAL_MAIL_DOMAIN = "dynamicdesign.id";

function emailFromUsername(username) {
  return String(username || "").trim().toLowerCase() + "@" + INTERNAL_MAIL_DOMAIN;
}

/* Dibangun sekali per BAHASA, bukan sekali saat berkas dimuat.

   Isinya lewat t(), dan t() membaca bahasa yang sedang aktif. Objek
   yang dinilai sekali saat berkas dimuat akan MEMBEKU pada bahasa saat
   itu — mengganti bahasa tidak akan mengubah satu label pun sampai
   halaman dimuat ulang. Dibangun ulang tiap dibaca pun mahal: papan
   membacanya puluhan kali per baris.

   Namanya dipertahankan (MODE_LABELS) lewat getter di bawah supaya
   pemanggil yang sudah ada tidak perlu diubah. */
function buildModeLabels() {
  const label = {
  import: {
    addBtn: t("f.tambah.jadwal.import"),
    section: t("f.daftar.jadwal.pengiriman.import"),
    arrivedStat: "Arrived",
    docNo: t("f.no.sppb"),
    docDate: t("f.tanggal.sppb"),
    party: t("f.nama.shipper"),
    // Kepala kolom pertama papan: pemasok paling atas, nama barang di bawahnya
    kolomPapan: tt("Supplier & Barang", "Supplier & Items"),
    factoryDate: t("f.tanggal.in.factory"),
    factoryTime: t("f.jam.in.factory"),
    origin: t("f.pelabuhan.asal"),
    destination: t("f.pelabuhan.tujuan"),
    // Versi moda udara — dipakai applyTransportLabels() (requirement B: "kalau moda udara
    originAir: t("f.terminal.asal"),
    destinationAir: t("f.terminal.tujuan"),
    actual: "Est. Delivery",
    showDuty: true,
    modalTitleNew: t("f.tambah.jadwal.import"),
    modalTitleEdit: t("f.edit.jadwal.import"),
  },
  export: {
    addBtn: t("f.tambah.jadwal.export"),
    section: t("f.daftar.jadwal.pengiriman.export"),
    arrivedStat: "Delivered",
    docNo: "No. PEB",
    docDate: tt("Tanggal PEB", "PEB Date"),
    party: t("f.nama.buyer.consignee"),
    kolomPapan: tt("Pembeli & Barang", "Buyer & Items"),
    factoryDate: t("f.tanggal.stuffing"),
    factoryTime: t("f.jam.stuffing"),
    origin: t("f.pelabuhan.muat"),
    destination: t("f.pelabuhan.tujuan"),
    originAir: t("f.terminal.muat"),
    destinationAir: t("f.terminal.tujuan"),
    actual: "Stuffing",
    showDuty: false,
    modalTitleNew: t("f.tambah.jadwal.export"),
    modalTitleEdit: t("f.edit.jadwal.export"),
  },
  };
  /* Local Sale: buku Export juga, tetapi dokumen pabeannya BC 4.0 (customer
     di Kawasan Berikat) -- bernomor SPPB, bukan PEB */
  label.lokal = Object.assign({}, label.export, { docNo: label.import.docNo, docDate: label.import.docDate, party: tt("Nama Customer", "Customer Name") });
  return label;
}

/* Getter: MODE_LABELS.import tetap bisa dibaca seperti objek biasa,
   tapi nilainya selalu dari bahasa yang sedang aktif. */
const labelPerBahasa = {};
const labelModeKini = () => labelPerBahasa[activeLang] || (labelPerBahasa[activeLang] = buildModeLabels());
const MODE_LABELS = {
  get import() {
    return labelModeKini().import;
  },
  get export() {
    return labelModeKini().export;
  },
  get lokal() {
    return labelModeKini().lokal;
  },
};
const labelJadwal = (s) => MODE_LABELS[bukuJadwal(s)]; // label menurut jadwalnya sendiri, bukan buku yang dibuka

/* LABEL SARANA PENGANGKUT & PELABUHAN MENGIKUTI MODA (requirement B) */
function vesselNoun(transport) {
  return transport === "udara" ? "Vessel" : "Voyager";
}
function voyageNoun(transport) {
  return transport === "udara" ? tt("No. Flight", "Flight No.") : tt("No. Voyage", "Voyage No.");
}
// Isian alias kapal (samaLewatAlias, core/data-pabean.js): "Alias Voyager", "Alias Voyage", "Alias Flight"
function labelAlias(isian, transport) {
  const nama = isian === "vessel" ? vesselNoun(transport) : transport === "udara" ? "Flight" : "Voyage";
  return tt(`Alias ${nama}`, `${nama} Alias`);
}
// "Pelabuhan Asal" -> "Terminal Asal" saat moda udara.
function portNoun(which, transport, mode) {
  const lbl = MODE_LABELS[mode || activeMode];
  const air = transport === "udara";
  if (which === "origin") return air ? lbl.originAir : lbl.origin;
  return air ? lbl.destinationAir : lbl.destination;
}

/* Diurutkan sendiri saat dimuat, BUKAN ditulis berurutan di sini.

   Menambah jenis baru cukup dengan menempelkannya di mana saja dalam
   daftar ini — urutan tampilnya tetap alfabetis. Daftar yang harus
   ditulis rapi oleh tangan pada akhirnya selalu berantakan, dan yang
   berantakan bikin orang ragu apakah urutannya punya arti.

   sort() polos cukup: semuanya huruf besar A–Z & spasi. localeCompare()
   membuat peramban menyiapkan aturan urut bahasa -- ±8 ms di komputer
   cepat -- di tengah pembacaan skrip, sebelum papan tampil. */
const JENIS_OPTIONS = urutkanJenis([
  "BARANG MODAL",
  "BARANG JADI",
  "SPAREPART",
  "BAHAN BAKU",
  "BARANG PENOLONG",
]);

function urutkanJenis(daftar) {
  return daftar.slice().sort();
}

/* Nilai lama tersimpan dalam Huruf Kapital Di Awal ("Bahan Baku"),
   daftar di atas HURUF BESAR SEMUA. Perbandingan biasa akan meleset,
   dan kotak pilihan lalu jatuh ke pilihan pertama — jadwal lama
   diam-diam berubah jenis barangnya begitu dibuka.

   Semua perbandingan lewat sini, jadi ejaan lama tetap dikenali. */
function normalisasiJenisBarang(v) {
  const s = String(v == null ? "" : v).trim().toUpperCase().replace(/\s+/g, " ");
  // "SPARE PART", "SPARE-PARTS", "SPAREPARTS" -> SPAREPART (ejaan di daftar)
  return /^SPARE[ -]?PARTS?$/.test(s) ? "SPAREPART" : s;
}

/* Daftar pilihan untuk SATU baris barang.

   Kalau nilai tersimpan tidak ada di daftar — "BARANG JADI" dari
   jadwal Export, atau apa pun yang ditulis sebelum daftar ini
   dirapikan — nilai itu IKUT DITAMPILKAN, bukan dibuang. Menghapusnya
   dari daftar berarti menghapusnya dari data begitu barisnya
   tersentuh, tanpa ada yang tahu. */
/* Teks TAMPILAN jenis barang. Nilai yang tersimpan & dipakai dokumen
   pabean tetap istilah aslinya ("BAHAN BAKU") -- yang berganti hanya
   teks pilihannya saat aplikasi berbahasa Inggris. */
const JENIS_BARANG_EN = {
  "BARANG MODAL": "CAPITAL GOODS",
  "BARANG JADI": "FINISHED GOODS",
  "SPAREPART": "SPAREPART",
  "BAHAN BAKU": "RAW MATERIAL",
  "BARANG PENOLONG": "AUXILIARY GOODS",
};
function labelJenisBarang(nilai) {
  return tt(nilai, JENIS_BARANG_EN[nilai] || nilai);
}

function jenisOptionsUntuk(nilai) {
  const kini = normalisasiJenisBarang(nilai);
  if (!kini || JENIS_OPTIONS.indexOf(kini) >= 0) return JENIS_OPTIONS;
  /* Nilai tambahan ikut diurutkan, tidak ditempel di ujung. Satu
     baris yang tidak alfabetis di antara yang alfabetis terbaca
     seperti kerusakan, bukan seperti penanda. */
  return urutkanJenis(JENIS_OPTIONS.concat([kini]));
}

/* Jenis fasilitas yang sudah dikenal aplikasi -- NILAI TERSIMPAN.
   "E-COO" ditampilkan sebagai "COO" (skbJenisLabel, skb-bawaan.js);
   nilainya sendiri dibiarkan supaya data lama & hasil impor tetap
   terbaca. */
const SKB_TYPE_OPTIONS = ["BM", "PPN", "PPH", "Masterlist", "E-COO", "Lainnya"];
