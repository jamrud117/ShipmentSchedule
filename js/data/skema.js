"use strict";

/* ==================================================================
   PEMERIKSAAN AWAL DATABASE (audit 6 Des 2026, F-05)

   Kolom baru yang belum dimigrasi tidak menggagalkan simpan -- isiannya
   dilewati dan pengguna diberi tahu SESUDAH menyimpan (KOLOM_OPSIONAL,
   api.js). Tapi saat itu isiannya sudah terlanjur tidak tersimpan, dan
   toastnya hilang sendiri. Di sini, sekali sesudah masuk, database
   ditanya kolom apa saja yang sudah dikenalnya -- migrasi yang belum
   dijalankan diketahui SEBELUM orang mengisi form, dan keadaannya tetap
   terbaca di menu akun ("Database"), bukan cuma toast sesaat.

   Hanya pengguna yang boleh menulis jadwal (EXIM): peran lain tidak
   bisa berbuat apa-apa dengan kabar ini.

   Cara bertanya:
     1. info_skema_jadwal() (migration-simpan-atomik.sql): satu panggilan,
        semua kolom tiga tabel jadwal.
     2. Fungsinya belum ada: kolom opsional dicoba lewat select ...
        limit 0 -- PostgREST menyebut satu kolom yang tidak ada per
        tolakan, jadi dicoba sampai tidak ada lagi yang ditolak.
================================================================== */

const skemaDb = {
  keadaan: "belum", // belum | memeriksa | lengkap | perlu | galat
  atomik: null, //     simpan_jadwal ada?
  hilang: [], //       [{ tabel, kolom, berkas, nama }]
  migrasi: [], //      berkas migrasi yang perlu dijalankan
  diberiTahu: false,
};

// Kolom yang tidak dikenal satu tabel (cara 2); null = tidak bisa dipastikan
async function skemaKolomTakAda(tabel, daftar) {
  const hilang = [];
  let sisa = daftar.slice();
  for (let i = 0; i <= daftar.length && sisa.length; i++) {
    const { error } = await supabaseClient.from(tabel).select(sisa.join(",")).limit(0);
    if (!error) return hilang;
    const kolom = kolomBelumDikenal(error, sisa);
    if (!kolom) return null;
    hilang.push(kolom);
    sisa = sisa.filter((k) => k !== kolom);
  }
  return hilang;
}

const SKEMA_KOLOM_JADWAL = () => Object.keys(KOLOM_OPSIONAL);
const SKEMA_KOLOM_BARANG = () => KOLOM_BARANG_CEISA.concat(Object.keys(KOLOM_BARANG_OPSIONAL));

function skemaCatatHilang(tabel, kolom) {
  if (tabel === "shipments") {
    const k = KOLOM_OPSIONAL[kolom];
    return k ? { tabel, kolom, berkas: k.berkas, get nama() { return k.nama; } } : null;
  }
  if (KOLOM_BARANG_CEISA.includes(kolom)) {
    return { tabel, kolom, berkas: BERKAS_BARANG_CEISA, get nama() { return tt("Kode Barang, Merek, Tipe, Ukuran & Spesifikasi Lain", "Item Code, Brand, Type, Size & Other Specification"); } };
  }
  const k = KOLOM_BARANG_OPSIONAL[kolom];
  return k ? { tabel, kolom, berkas: k.berkas, get nama() { return k.nama; } } : null;
}

async function periksaSkemaDb() {
  if (typeof canEdit !== "function" || !canEdit() || typeof supabaseClient === "undefined" || !supabaseClient) return skemaDb;
  if (skemaDb.keadaan === "memeriksa") return skemaDb;
  skemaDb.keadaan = "memeriksa";
  skemaGambarStatus();
  try {
    let kolomJadwal = null;
    let kolomBarang = null;
    const { data, error } = await supabaseClient.rpc("info_skema_jadwal");
    if (!error && data && data.kolom) {
      skemaDb.atomik = true;
      kolomJadwal = (data.kolom.shipments || []).map(String);
      kolomBarang = (data.kolom.shipment_items || []).map(String);
    } else if (fungsiDbBelumAda(error, "info_skema_jadwal") || (!error && data == null)) {
      skemaDb.atomik = false;
    } else {
      throw error || new Error("info_skema_jadwal");
    }
    let hilangJadwal;
    let hilangBarang;
    if (kolomJadwal) {
      hilangJadwal = SKEMA_KOLOM_JADWAL().filter((k) => !kolomJadwal.includes(k));
      hilangBarang = SKEMA_KOLOM_BARANG().filter((k) => !kolomBarang.includes(k));
    } else {
      [hilangJadwal, hilangBarang] = await Promise.all([
        skemaKolomTakAda("shipments", SKEMA_KOLOM_JADWAL()),
        skemaKolomTakAda("shipment_items", SKEMA_KOLOM_BARANG()),
      ]);
      if (!hilangJadwal || !hilangBarang) throw new Error("kolom tidak bisa dipastikan");
    }
    skemaDb.hilang = hilangJadwal
      .map((k) => skemaCatatHilang("shipments", k))
      .concat(hilangBarang.map((k) => skemaCatatHilang("shipment_items", k)))
      .filter(Boolean);
    skemaDb.migrasi = [...new Set((skemaDb.atomik ? [] : [BERKAS_MIGRASI_SIMPAN_ATOMIK]).concat(skemaDb.hilang.map((h) => h.berkas)))];
    skemaDb.keadaan = skemaDb.migrasi.length ? "perlu" : "lengkap";
  } catch (e) {
    console.error("Pemeriksaan skema database:", e);
    skemaDb.keadaan = "galat";
  }
  skemaGambarStatus();
  skemaBeriTahu();
  return skemaDb;
}

// Kalimat keadaan: berkas yang perlu dijalankan + akibatnya bila belum
function skemaPesanPerlu() {
  const berkas = skemaDb.migrasi.join(" & ");
  const akibat = [];
  if (!skemaDb.atomik) {
    akibat.push(tt("simpan jadwal belum dalam satu transaksi dan belum mencegah simpanan yang saling timpa",
      "schedule saves are not in one transaction yet and do not prevent overwriting each other"));
  }
  const nama = [...new Set(skemaDb.hilang.map((h) => h.nama))];
  if (nama.length) akibat.push(tt(`isian ${nama.join(", ")} belum ikut tersimpan`, `${nama.join(", ")} ${nama.length === 1 ? "is" : "are"} not saved yet`));
  return tt(`Jalankan ${berkas} di Supabase (SQL Editor, aman diulang). Sampai itu, ${akibat.join("; ")}.`,
    `Run ${berkas} in Supabase (SQL Editor, safe to re-run). Until then, ${akibat.join("; ")}.`);
}

/* Toast SEKALI per masuk -- otomatis berjudul "Database perlu diperbarui"
   dan tidak hilang sendiri (menyebut migration-*.sql, feedback.js). */
function skemaBeriTahu() {
  if (skemaDb.keadaan !== "perlu" || skemaDb.diberiTahu || typeof showToast !== "function") return;
  skemaDb.diberiTahu = true;
  showToast(skemaPesanPerlu(), "warning");
}

// Baris "Database" di menu akun (keadaan + penjelasan lengkap di title)
function skemaGambarStatus() {
  const baris = document.getElementById("dbStatusBaris");
  const el = document.getElementById("dbStatus");
  if (!baris || !el) return;
  const boleh = typeof canEdit === "function" && canEdit();
  baris.hidden = !boleh || skemaDb.keadaan === "belum";
  const TEKS = {
    memeriksa: ["menyambung", tt("Memeriksa…", "Checking…"), tt("Kolom database sedang diperiksa.", "Checking the database columns.")],
    lengkap: ["aktif", tt("Terbaru", "Up to date"), tt("Semua migrasi jadwal sudah dijalankan: simpan atomik & cek bentrok aktif.", "All schedule migrations have run: atomic saves & conflict checks are on.")],
    perlu: ["sebagian", tt("Perlu Diperbarui", "Needs Update"), () => skemaPesanPerlu()],
    galat: ["mati", tt("Tidak Terbaca", "Unreadable"), tt("Kolom database tidak bisa diperiksa (sambungan?). Dicoba lagi saat masuk berikutnya.", "The database columns could not be checked (connection?). Tried again at the next sign-in.")],
    belum: ["mati", "—", ""],
  };
  const [rt, teks, ket] = TEKS[skemaDb.keadaan] || TEKS.belum;
  el.dataset.rt = rt;
  el.title = typeof ket === "function" ? ket() : ket;
  const label = el.querySelector(".rt-teks");
  if (label) label.textContent = teks;
}
