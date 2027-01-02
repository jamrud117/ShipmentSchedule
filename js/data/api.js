"use strict";

/* CRUD KE SUPABASE */

/* Nomor urut permintaan muat.

   loadShipments() dipanggil dari banyak tempat — masuk aplikasi,
   impor massal, tombol coba lagi, penangan galat persistFields, dan
   simpan form kalau jawabannya tidak bisa langsung dipasang
   (terapkanJadwalTersimpan). Tidak ada yang menunggu yang lain selesai.

   Dua muat yang bertumpang berarti jawaban yang datang TERAKHIR yang
   menang, bukan yang paling baru diminta. Urutan itu tidak dijamin:
   permintaan pertama bisa saja lebih lambat sampai. Akibatnya papan
   menampilkan data yang lebih lama daripada yang sudah ada di layar —
   perubahan yang baru disimpan tampak hilang, lalu muncul lagi saat
   muat berikutnya.

   Nomor urut ini membuat jawaban yang sudah kedaluwarsa dibuang
   diam-diam: yang menang selalu permintaan TERBARU. */
let muatKe = 0;

/* Penanda apakah jadwal sudah selesai dimuat dari database.
   Dibaca router(): sebelum ini true, #/edit/<id> yang tidak ketemu
   BUKAN berarti jadwalnya tidak ada -- datanya memang belum sampai. */
let shipmentsLoaded = false;

/* Nomor muat terakhir yang sudah selesai (berhasil atau gagal). Berbeda
   dengan muatKe = ada muat penuh yang masih di jalan (terapkanJadwalTersimpan). */
let muatSelesai = 0;

function kueriShipments(opsi) {
  return supabaseClient
    .from("shipments")
    .select("*, items:shipment_items(*), routeStops:shipment_route_stops(*)", opsi)
    .order("created_at", { ascending: true });
}

/* SEMUA BARIS, PER HALAMAN. API Supabase (PostgREST) memotong jawaban di
   batas "Max rows" proyek -- bawaan 1000 baris -- TANPA galat apa pun.
   Tabel yang terus bertambah (jadwal, realisasi masterlist, HS Code)
   akan diam-diam kehilangan baris sesudah baris ke-1000: jadwal terbaru
   tidak muncul di papan, sisa kuota masterlist salah hitung.

   `susun(opsi)` membuat kueri SEGAR tiap halaman (pembangun kueri
   Supabase hanya bisa dijalankan sekali) dan WAJIB berurutan tetap.
   Halaman pertama meminta jumlah barisnya (count: "exact"), jadi batas
   proyek berapa pun (500, 1000, ...) tetap terbaca habis. Kurang dari
   satu halaman = satu permintaan saja, seperti dulu. */
const HALAMAN_BARIS = 1000;
/* Batas pengaman putaran (500 x 1000 = 500.000 baris). Tercapai sebelum
   semua baris terbaca = GALAT, bukan data separuh yang terlihat lengkap
   (audit F-06): papan yang diam-diam kehilangan jadwal lebih berbahaya
   daripada layar "Data tidak bisa dimuat". */
const BATAS_HALAMAN = 500;
/* Seperti kueri Supabase sendiri, janjinya TIDAK PERNAH ditolak: galat
   apa pun (termasuk pengecualian) kembali sebagai { data: null, error }. */
async function ambilSemuaBaris(susun) {
  const semua = [];
  let total = null;
  try {
    for (let ke = 0; ke < BATAS_HALAMAN; ke++) {
      const dari = semua.length;
      const { data, error, count } = await susun(total == null ? { count: "exact" } : undefined).range(dari, dari + HALAMAN_BARIS - 1);
      if (error) return { data: null, error };
      if (total == null && typeof count === "number") total = count;
      const baris = data || [];
      for (let i = 0; i < baris.length; i++) semua.push(baris[i]);
      if (!baris.length || (total != null ? semua.length >= total : baris.length < HALAMAN_BARIS)) return { data: semua, error: null };
    }
  } catch (e) {
    return { data: null, error: e };
  }
  const maks = (BATAS_HALAMAN * HALAMAN_BARIS).toLocaleString("id-ID");
  return {
    data: null,
    error: {
      code: "TERPOTONG",
      message: tt(
        `Datanya lebih dari ${maks} baris${total != null ? ` (${total.toLocaleString("id-ID")})` : ""}, jadi tidak ditampilkan supaya tidak tampil separuh.`,
        `There are more than ${maks} row(s)${total != null ? ` (${total.toLocaleString("id-ID")})` : ""}, so nothing is shown rather than half of the data.`,
      ),
      dimuat: semua.length,
      total,
    },
  };
}

// Seluruh jadwal (+ barang & terminal transit); id sebagai pengurut kedua supaya halaman tidak bertumpang
function ambilSemuaShipments() {
  return ambilSemuaBaris((opsi) => kueriShipments(opsi).order("id", { ascending: true }));
}

/* AMBIL LEBIH AWAL. Jadwal tidak bergantung pada profil pengguna --
   RLS membaca sesinya -- jadi permintaannya dimulai begitu sesi
   diketahui, BERSAMAAN dengan pengambilan profil, bukan sesudahnya.
   Satu perjalanan bolak-balik ke server lebih sedikit sebelum papan
   terisi; dari Indonesia ke server Supabase itu ratusan milidetik.

   `.then()` yang memulainya: kueri Supabase baru berjalan saat
   ditunggu. Hasilnya hanya dipakai SATU KALI oleh loadShipments()
   berikutnya; kalau login ternyata ditolak, initApp membuangnya. */
let ambilAwalShipments = null;
function mulaiAmbilShipments() {
  if (ambilAwalShipments) return;
  /* Ambil lebih awal hanya mempercepat: kalau gagal dimulai, loadShipments()
     meminta sendiri seperti biasa -- jangan sampai menggagalkan login. */
  try {
    ambilAwalShipments = ambilSemuaShipments();
  } catch (e) {
    console.error(e);
    ambilAwalShipments = null;
  }
}
function buangAmbilAwalShipments() {
  ambilAwalShipments = null;
}

/* opsi.diam: muat ulang DI LATAR (pembaruan realtime sesudah sambungan
   tersambung lagi, Bulk Import pengguna lain -- js/data/realtime.js):
   tanpa kerangka muat, dan kalau gagal papan yang ada tetap tampil --
   bukan layar "Data tidak bisa dimuat" untuk data yang masih benar. */
async function loadShipments(opsi) {
  const diam = !!(opsi && opsi.diam);
  const nomor = ++muatKe;
  if (!diam) showLoadingSkeleton();
  const permintaan = ambilAwalShipments || ambilSemuaShipments();
  ambilAwalShipments = null;
  const { data: rows, error } = await permintaan;

  /* Sudah ada permintaan yang lebih baru — jawaban ini punah. Termasuk
     galatnya: menampilkan layar gagal untuk permintaan usang akan
     menghapus data yang barusan berhasil dimuat. */
  if (nomor !== muatKe) return;
  muatSelesai = nomor;

  if (error) {
    console.error(error);
    if (!diam) showDbErrorState();
    return;
  }

  data.import = [];
  data.export = [];

  (rows || []).forEach((row) => {
    const s = rowToShipment(row);
    if (data[row.mode]) data[row.mode].push(s);
  });

  selaraskanPrediksi();
  const baruTiba = tandaiTiba();

  // PENTING: render() harus dipanggil di sini
  shipmentsLoaded = true;
  render();
  siapkanLartasLatar();
  nopolMuat();

  await syncArrivedStatuses(baruTiba);
}

/* PREDIKSI DISELARASKAN DI MEMORI, SEBELUM DIGAMBAR.

   Dengan begitu kartu, panel detail, template salin, dan Bulk Export
   semuanya membaca s.actual yang sama — tanpa satu pun berkas itu
   perlu tahu bahwa ada mesin prediksi.

   Tidak ada penulisan ke database di sini. Membuka halaman bukan
   mengubah data; kolom di Supabase baru diperbarui saat masukannya
   benar-benar diubah (tanggal di kartu, tahap dokumen, simpan form). */
function selaraskanPrediksi() {
  /* Hasil belajar dibuang lebih dulu: cache yang dibangun dari data
     lama akan tetap dipakai untuk data baru, dan perkiraan basi lebih
     berbahaya daripada tidak belajar sama sekali — ia terlihat pasti. */
  if (typeof resetPredictionLearning === "function") resetPredictionLearning();
  if (typeof tandaiDatalistCarrierBasi === "function") tandaiDatalistCarrierBasi();
  if (typeof applyPredictionToAll === "function") {
    applyPredictionToAll(data.import);
  }
  // Pelabuhan di luar daftar kurasi -> data dunia diambil saat senggang (core/data-dunia.js)
  if (typeof siapkanDataDuniaLatar === "function") siapkanDataDuniaLatar();
}

/* SESUDAH SIMPAN FORM: jadwal yang barusan tersimpan dimasukkan ke papan
   dari JAWABAN SIMPAN ITU SENDIRI (baris + barang + terminal transit,
   lihat updateShipmentRecord / createShipment) -- bukan memuat ulang
   SEMUA jadwal beserta seluruh barangnya. Tidak ada permintaan tambahan,
   dan papan tidak sempat berkedip menjadi kerangka muat.

   Muat penuh tetap dipakai kalau papan belum pernah termuat, ada muat
   penuh yang masih di jalan (jawabannya bisa memuat jadwal ini SEBELUM
   disimpan -- muat baru membuangnya, sama seperti dulu), atau jawabannya
   tidak lengkap. Daftar tidak digambar di sini: kembali ke daftar
   (router) yang menggambarnya, sekali. */
async function terapkanJadwalTersimpan(baris) {
  if (!baris || !baris.id || !data[baris.mode] || !shipmentsLoaded || muatSelesai !== muatKe) return loadShipments();
  try {
    const s = rowToShipment(baris);
    const daftar = data[baris.mode];
    const i = daftar.findIndex((x) => x.id === s.id);
    if (i >= 0) daftar[i] = s;
    else daftar.push(s); // jadwal baru: created_at terbaru, urutan muat tetap sama
    selaraskanPrediksi();
  } catch (e) {
    /* Jadwalnya SUDAH tersimpan -- jangan sampai terbaca "gagal
       menyimpan" (disimpan ulang = jadwal baru ganda): muat penuh saja. */
    console.error(e);
    return loadShipments();
  }
  await syncArrivedStatuses(tandaiTiba());
}

/* Database HS Code disiapkan di LATAR sesudah papan tergambar: tanda
   lartas per HS (core/lartas.js) baru terbaca sesudahnya. Kalau ada HS
   bertanda lartas, kartu & Ringkasan digambar ulang -- peringatan "PI /
   LS belum ada" ikut muncul tanpa harus membuka halaman HS Code dulu. */
function siapkanLartasLatar() {
  if (typeof hsCodeSiap !== "function" || (typeof hsCodeRows !== "undefined" && hsCodeRows.length)) return;
  hsCodeSiap().then((ok) => {
    if (!ok || !petaLartasHs().size) return;
    gambarUlangSesudahLatar();
    if (typeof segarkanLartasForm === "function") segarkanLartasForm();
  });
}

/* Papan & Ringkasan (bila sedang tampil) digambar ulang sesudah data latar
   siap: Database HS Code (di atas) dan data dunia (core/data-dunia.js). */
function gambarUlangSesudahLatar() {
  render();
  const ringkasan = $("#viewOverview");
  if (ringkasan && !ringkasan.classList.contains("d-none") && typeof renderOverview === "function") renderOverview();
}

/* ------------------------------------------------------------------
   MENYELARASKAN STATUS TIBA

   Tampilan sudah menganggap sebuah jadwal tiba begitu tanggal Actual
   Delivery terlewati (lihat isArrived() di core/status.js), tapi kolom
   `status` di database bisa tertinggal. Kalau dibiarkan, Bulk Export dan
   template salin akan menuliskan PROCESS untuk barang yang di layar
   sudah ARRIVED — dua sumber kebenaran yang saling bertentangan.

   Dirapikan sekali tiap aplikasi dibuka. Hanya untuk peran exim: viewer
   tidak punya izin menulis, dan mencobanya hanya akan ditolak RLS.

   tandaiTiba() menandai di MEMORI sebelum papan digambar, jadi papannya
   cukup digambar sekali; syncArrivedStatuses() menuliskannya ke database.
------------------------------------------------------------------ */
function tandaiTiba() {
  if (typeof canEdit === "function" && !canEdit()) return [];
  const tertinggal = ["import", "export"].flatMap((mode) => shipmentsNeedingArrivalSync(data[mode]).map((s) => ({ s, lama: s.status })));
  tertinggal.forEach((x) => (x.s.status = "arrived"));
  return tertinggal;
}
async function syncArrivedStatuses(tertinggal) {
  if (!tertinggal.length) return;

  const ids = tertinggal.map((x) => x.s.id);
  // Gema perubahan ini sendiri tidak perlu diambil ulang (realtime.js)
  if (typeof realtimeCatatTulis === "function") realtimeCatatTulis("shipments", ids);
  const { error } = await supabaseClient
    .from("shipments")
    .update({ status: "arrived" })
    .in("id", ids);

  if (error) {
    // Tampilan tetap benar; hanya penyelarasan database yang gagal.
    console.error("Gagal menyelaraskan status tiba:", error);
    tertinggal.forEach((x) => (x.s.status = x.lama));
    return;
  }

  showToast(
    t("x.jadwal.ditandai.tiba", { n: ids.length }),
    "dark",
  );
}

/* KERANGKA MUAT (skeleton) -- SELAYAR PENUH.

   Dulu tiga kartu tetap: di monitor setinggi 900px kerangkanya berhenti
   di tengah layar dan kaki halaman ikut naik, jadi halaman sesudah login
   terlihat setengah kosong. Sekarang wadahnya setinggi sisa layar dari
   tempatnya mulai (--kerangka-atas -> .skeleton-list, css/dashboard.css)
   dan isinya kartu secukupnya untuk layar setinggi apa pun yang mungkin
   dipakai jendela ini (screen.availHeight: jendela yang dibesarkan
   selagi memuat tetap penuh). Kelebihannya terpotong di tepi bawah. */
const KERANGKA_TINGGI_KARTU = 200; // perkiraan tinggi satu kartu kerangka + jaraknya (px)
function jumlahKartuKerangka() {
  const layar = Math.max(window.innerHeight || 0, (window.screen && window.screen.availHeight) || 0, 800);
  return Math.ceil(layar / KERANGKA_TINGGI_KARTU) + 1;
}
function showLoadingSkeleton() {
  emptyState.classList.add("d-none");
  const titik = '<div class="skeleton-dot"></div>'.repeat(9);
  const tanggal = '<div class="skeleton-date"><div class="skeleton-line"></div><div class="skeleton-line"></div></div>'.repeat(3);
  const satu = `
    <div class="skeleton-card" aria-hidden="true">
      <div class="skeleton-top">
        <div><div class="skeleton-line skeleton-line--title"></div><div class="skeleton-line skeleton-line--sub"></div></div>
        <div class="skeleton-pill"></div>
      </div>
      <div class="skeleton-lane"></div>
      <div class="skeleton-dates">${tanggal}</div>
      <div class="skeleton-steps">${titik}</div>
    </div>`;
  cardContainer.innerHTML =
    `<div class="skeleton-list" role="status" aria-live="polite" aria-busy="true">
       <span class="visually-hidden">${tt("Memuat jadwal…", "Loading schedules…")}</span>
       ${satu.repeat(jumlahKartuKerangka())}
     </div>`;
  const daftar = cardContainer.firstElementChild;
  /* Jarak dari puncak HALAMAN (bukan layar): halaman yang sudah tergulir
     tetap penuh sampai bawah. Diukur di bingkai berikutnya, tepat
     sebelum kerangkanya tergambar -- bukan di sini: mengukur sekarang
     memaksa seluruh halaman ditata saat aplikasi baru dibuka (±30ms), dan
     kalau datanya keburu tiba kerangka itu dibuang tanpa pernah terlihat. */
  requestAnimationFrame(() => {
    if (!daftar.isConnected) return;
    const atas = daftar.getBoundingClientRect().top + (window.scrollY || 0);
    daftar.style.setProperty("--kerangka-atas", `${Math.max(0, Math.round(atas))}px`);
  });
}

// Layar gagal: sebutkan APA yang gagal dan APA langkah berikutnya
function showDbErrorState() {
  emptyState.classList.add("d-none");
  cardContainer.innerHTML = `
    <div class="state-panel state-panel--error" role="alert">
      <div class="state-icon"><i class="bi bi-plug"></i></div>
      <div class="state-title">${tt("Data tidak bisa dimuat", "Data could not be loaded")}</div>
      <div class="state-desc">${tt(
        "Data gagal dimuat dari database. Periksa <code>SUPABASE_URL</code> dan <code>SUPABASE_ANON_KEY</code> di <b>js/config.js</b>, dan pastikan <b>schema-migration.sql</b> sudah dijalankan di Supabase.",
        "The data could not be loaded from the database. Check <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> in <b>js/config.js</b>, and make sure <b>schema-migration.sql</b> has been run in Supabase.",
      )}</div>
      <button type="button" class="btn btn-teal" data-muat-ulang-jadwal>
        <i class="bi bi-arrow-clockwise"></i> ${tt("Coba muat ulang", "Try reloading")}
      </button>
    </div>`;
}

/* KOLOM BARU YANG MUNGKIN BELUM DIMIGRASI. Kalau database belum
   mengenalnya, jadwal disimpan ulang TANPA kolom itu -- data lain tetap
   tersimpan -- dan pengguna diberi tahu berkas migrasi mana yang perlu
   dijalankan. Tanpa ini, satu kolom yang belum ada menggagalkan seluruh
   penyimpanan jadwal.

   Tiap penyimpanan mencoba kolomnya lagi (tidak diingat sepanjang sesi):
   begitu migrasinya dijalankan, simpan berikutnya langsung ikut, tanpa
   perlu memuat ulang halaman. */
const kolomOpsional = (berkas, id, en) => ({
  berkas,
  get nama() {
    return tt(id, en);
  },
});
const KOLOM_OPSIONAL = {
  vehicle_no: kolomOpsional("migration-vehicle-no.sql", "No. Kendaraan", "Vehicle No."),
  seal: kolomOpsional("migration-kontainer-seal.sql", "No. Seal", "Seal No."),
  container_type: kolomOpsional("migration-kontainer-seal.sql", "Tipe Kontainer", "Container Type"),
  ls: kolomOpsional("migration-ls-tanggal-dokumen.sql", "LS", "LS"),
  invoice_date: kolomOpsional("migration-ls-tanggal-dokumen.sql", "Tanggal Invoice", "Invoice Date"),
  master_bl_date: kolomOpsional("migration-ls-tanggal-dokumen.sql", "Tanggal Master B/L-AWB", "Master B/L-AWB Date"),
  house_bl_date: kolomOpsional("migration-ls-tanggal-dokumen.sql", "Tanggal House B/L-AWB", "House B/L-AWB Date"),
  pi_date: kolomOpsional("migration-tanggal-pi-ls-polis.sql", "Tanggal PI", "PI Date"),
  ls_date: kolomOpsional("migration-tanggal-pi-ls-polis.sql", "Tanggal LS", "LS Date"),
  polis_asuransi: kolomOpsional("migration-tanggal-pi-ls-polis.sql", "Polis Asuransi", "Insurance Policy"),
  polis_asuransi_date: kolomOpsional("migration-tanggal-pi-ls-polis.sql", "Tanggal Polis Asuransi", "Insurance Policy Date"),
  /* Satu dokumen per jenis tanpa dokumen lain tetap utuh di kolom lama
     (pi / pi_date, ...): yang tertinggal hanya dokumen kedua dst. & dokumen lain. */
  dokumen_pelengkap: Object.assign(
    kolomOpsional("migration-dokumen-pelengkap.sql", "PI, LS & Polis kedua dst., Dokumen Lain, serta lampiran PI & LS", "the second and further PI, LS & policies, Other Documents, and PI & LS attachments"),
    {
      hilang: (d) =>
        !!d &&
        (JENIS_DOK_PENGIRIMAN.some((j) => (d[j] || []).length > 1 || (d[j] || []).some((x) => (x.berkas || []).length)) ||
          (d.lain || []).length > 0),
    },
  ),
  // Dibutuhkan di pabrik -> rencana mundur ETD/ETA (core/prediction-mundur.js)
  needed_date: kolomOpsional("migration-lampiran-lartas-kebutuhan.sql", "Dibutuhkan di Pabrik", "Needed at Factory"),
  // Data PIB / PEB lengkap (core/data-pabean.js)
  data_pabean: Object.assign(kolomOpsional("migration-data-pabean.sql", "Data PIB/PEB lengkap", "Full PIB/PEB data"), {
    hilang: (d) => !!d && Object.keys(d).length > 0,
  }),
  /* Invoice & Packing List kedua dst. (rapikanDokInvoice, helpers.js).
     Yang pertama & ringkasan semuanya ("A, B") tetap di kolom invoice /
     invoice_date & data_pabean, jadi tanpa kolom ini yang hilang hanya
     tanggal & pasangan PL invoice kedua dst. */
  dokumen_invoice: Object.assign(
    kolomOpsional("migration-dokumen-invoice.sql", "tanggal & Packing List invoice kedua dst.", "the dates & Packing Lists of the second and further invoices"),
    { hilang: (d) => Array.isArray(d) && d.length > 1 },
  ),
};

/* Kolom opsional mana yang TIDAK DIKENAL database -- dan hanya itu.
   PGRST204 = kolom tidak ada di cache skema PostgREST, 42703 = kolom
   tidak ada di tabel. Galat lain yang kebetulan menyebut nama kolomnya
   (mis. "null value in column "vehicle_no" violates not-null
   constraint") BUKAN tanda migrasi belum jalan. Dulu tertangkap sebagai
   itu: kolomnya dibuang dari SEMUA penyimpanan berikutnya sampai halaman
   dimuat ulang, dan No. Kendaraan tidak pernah tersimpan walau
   migrasinya sudah dijalankan. */
function kolomBelumDikenal(error, daftar) {
  if (!error) return null;
  const pesan = [error.message, error.details, error.hint].filter(Boolean).join(" ");
  const kolomHilang =
    error.code === "PGRST204" ||
    error.code === "42703" ||
    /could not find the '\w+' column|column "?[\w.]+"? (?:of relation "?[\w.]+"? )?does not exist/i.test(pesan);
  if (!kolomHilang) return null;
  // Nama kolom utuh: "ls" tidak boleh tertangkap dari kata lain ("details")
  return (daftar || Object.keys(KOLOM_OPSIONAL)).find((k) => new RegExp(`(^|[^\\w])${k}([^\\w]|$)`).test(pesan)) || null;
}

/* KOLOM BARANG YANG MUNGKIN BELUM DIMIGRASI. Daftar barang disimpan
   dengan cara hapus semua lalu sisipkan, jadi sisipan yang ditolak karena
   kolomnya belum ada berarti barangnya HILANG. Ditolak karena itu ->
   disisipkan ulang tanpa kolom yang ditolak, dan pengguna diberi tahu
   berkas migrasinya:
     - Kode Barang s.d. Spesifikasi Lain (migration-barang-ceisa.sql):
       seluruh nama barang dilebur ke Uraian -- nama yang tampil tetap sama;
     - KOLOM_BARANG_OPSIONAL (Kode Kondisi Barang, Kode Negara Asal, PI
       barang & No. item di PI, invoice barang, Data PIB/PEB, urutan barang): HANYA kolom yang ditolak yang ditinggal
       (database yang sudah mengenal kolom nama barang tidak ikut dilebur).
       Kolom opsional yang kosong di semua barang tidak dikirim sama
       sekali -- nilainya sama dengan bawaan database, dan database yang
       belum dimigrasi tidak perlu menolaknya dulu.
   PostgREST menyebut satu kolom per penolakan, jadi dicoba sampai tidak
   ada lagi yang ditolak. */
const KOLOM_BARANG_CEISA = ["kode_barang", "merek", "tipe", "ukuran", "spesifikasi_lain"];
const BERKAS_BARANG_CEISA = "migration-barang-ceisa.sql";
const KOLOM_BARANG_OPSIONAL = {
  kode_kondisi_barang: { berkas: BERKAS_BARANG_CEISA, get nama() { return tt("Kondisi Barang", "Goods Condition"); } },
  kode_negara_asal: { berkas: BERKAS_BARANG_CEISA, get nama() { return tt("Negara Asal", "Country of Origin"); } },
  pi_nomor: { berkas: "migration-dokumen-pelengkap.sql", get nama() { return tt("PI barang", "Item PI"); } },
  pi_no_item: { berkas: "migration-dokumen-pelengkap.sql", get nama() { return tt("No. item di PI", "Item no. in PI"); } },
  // Hanya terisi di jadwal berinvoice lebih dari satu (tandaiInvoiceBarang, helpers.js)
  invoice_nomor: { berkas: "migration-dokumen-invoice.sql", get nama() { return tt("invoice tiap barang", "each item's invoice"); } },
  data_pabean: { berkas: "migration-data-pabean.sql", get nama() { return tt("Data PIB/PEB per barang", "Per-item PIB/PEB data"); } },
  // Tanpa kolomnya barang terbaca dalam urutan fisik baris (urutkanBarisBarang, mapping.js)
  urutan: { berkas: "migration-urutan-barang.sql", get nama() { return tt("urutan barang (Seri Barang)", "the item order (Seri Barang)"); } },
};

const isianKolom = (v) => String(v == null ? "" : v).trim() !== "";
const tanpaKolom = (rows, kolom) =>
  rows.map((r) => {
    const x = Object.assign({}, r);
    kolom.forEach((k) => delete x[k]);
    return x;
  });

/* Baris barang siap simpan. Urutan di daftar barang ikut tersimpan:
   1 = Seri Barang 1 (urutkanBarisBarang, mapping.js). Kolom opsional
   yang kosong di SEMUA barang tidak dikirim (lihat di atas). */
function barisBarangSimpan(items, shipmentId) {
  const opsional = Object.keys(KOLOM_BARANG_OPSIONAL);
  const rows = (items || []).map((it, i) => Object.assign(itemToRow(it, shipmentId), { urutan: i + 1 }));
  return tanpaKolom(rows, opsional.filter((k) => !rows.some((r) => isianKolom(r[k]))));
}

/* "Jadwal tersimpan, tetapi ..." -- kolom barang yang belum dikenal
   database. lebur = kolom nama barang CEISA digabung ke Uraian;
   ditinggal = KOLOM_BARANG_OPSIONAL yang isiannya tidak ikut tersimpan. */
function peringatkanKolomBarang(lebur, ditinggal) {
  if (!(lebur || ditinggal.length) || typeof showToast !== "function") return;
  const kode = ditinggal.map((k) => k.nama).join(" & ");
  const berkas = [...new Set((lebur ? [BERKAS_BARANG_CEISA] : []).concat(ditinggal.map((k) => k.berkas)))].join(" & ");
  showToast(
    lebur && kode
      ? tt(
          `Jadwal tersimpan, tetapi ${kode} belum. Kode Barang, Merek, Tipe, Ukuran, dan Spesifikasi Lain digabung dulu ke Uraian. Jalankan ${berkas} di Supabase, lalu simpan lagi.`,
          `Schedule saved, but ${kode} was not. Item Code, Brand, Type, Size and Other Specification were merged into the Description for now. Run ${berkas} in Supabase, then save again.`,
        )
      : lebur
        ? tt(
            `Jadwal tersimpan, tetapi Kode Barang, Merek, Tipe, Ukuran, dan Spesifikasi Lain digabung dulu ke Uraian. Supaya terpisah, jalankan ${berkas} di Supabase, lalu simpan lagi.`,
            `Schedule saved, but Item Code, Brand, Type, Size and Other Specification were merged into the Description for now. To keep them separate, run ${berkas} in Supabase, then save again.`,
          )
        : tt(
            `Jadwal tersimpan, tetapi ${kode} belum. Jalankan ${berkas} di Supabase, lalu simpan lagi.`,
            `Schedule saved, but ${kode} was not. Run ${berkas} in Supabase, then save again.`,
          ),
    "warning",
  );
}

/* Mengembalikan baris barang yang tersisip (bentuk database) -- dipakai
   terapkanJadwalTersimpan tanpa membaca ulang. */
async function sisipkanBarang(items, shipmentId, kirimBaris) {
  if (!items.length) return [];
  const opsional = Object.keys(KOLOM_BARANG_OPSIONAL);
  let rows = barisBarangSimpan(items, shipmentId);
  const kirim = kirimBaris || ((r) => supabaseClient.from("shipment_items").insert(r).select());
  let { data: tersisip, error } = await kirim(rows);
  let lebur = false;
  const ditinggal = [];
  for (let i = 0; error && i <= opsional.length; i++) {
    if (!lebur && kolomBelumDikenal(error, KOLOM_BARANG_CEISA)) {
      lebur = true;
      rows = tanpaKolom(rows, KOLOM_BARANG_CEISA).map((r, j) => Object.assign(r, { nama_barang: itemDisplayName(items[j]) }));
    } else {
      const kolom = kolomBelumDikenal(error, opsional);
      if (!kolom || !rows.some((r) => kolom in r)) break;
      ditinggal.push(KOLOM_BARANG_OPSIONAL[kolom]);
      rows = tanpaKolom(rows, [kolom]);
    }
    ({ data: tersisip, error } = await kirim(rows));
  }
  if (!error) peringatkanKolomBarang(lebur, ditinggal);
  if (error) throw error;
  return tersisip || [];
}

/* Isian jadwal yang benar-benar tidak ikut tersimpan karena kolomnya
   belum dikenal database. Kolom yang memang kosong (No. Kendaraan tidak
   diisi) tidak kehilangan apa pun -- peringatan di situ cuma gangguan. */
const kolomOpsionalHilang = (kolom, nilai) => {
  const k = KOLOM_OPSIONAL[kolom];
  return !!k && (k.hilang ? k.hilang(nilai) : isianKolom(nilai));
};
function peringatkanKolomJadwal(tertinggal) {
  if (!tertinggal.length || typeof showToast !== "function") return;
  const nama = tertinggal.map((k) => k.nama).join(", ");
  const berkas = [...new Set(tertinggal.map((k) => k.berkas))].join(" & ");
  showToast(tt(`Jadwal tersimpan, tetapi ${nama} belum. Jalankan ${berkas} di Supabase, lalu simpan lagi.`,
    `Schedule saved, but ${nama} was not. Run ${berkas} in Supabase, then save again.`), "warning");
}

/* Satu kolom yang belum dikenal dibuang per percobaan -- beberapa kolom
   dari migrasi yang sama (LS & tanggal dokumen) bisa sama-sama belum
   ada, jadi dicoba sampai tidak ada lagi yang ditolak. */
async function simpanDenganCadangan(kirim, row) {
  let hasil = await kirim(row);
  const tertinggal = [];
  for (let i = 0; i < Object.keys(KOLOM_OPSIONAL).length; i++) {
    const kolom = kolomBelumDikenal(hasil.error);
    if (!kolom || !(kolom in row)) break;
    if (kolomOpsionalHilang(kolom, row[kolom])) tertinggal.push(KOLOM_OPSIONAL[kolom]);
    delete row[kolom];
    hasil = await kirim(row);
  }
  peringatkanKolomJadwal(tertinggal);
  return hasil;
}

async function sisipkanTransit(stops, shipmentId) {
  if (!stops || !stops.length) return [];
  const { data: tersisip, error } = await supabaseClient
    .from("shipment_route_stops")
    .insert(stops.map((st, i) => stopToRow(st, shipmentId, i + 1)))
    .select();
  if (error) throw error;
  return tersisip || [];
}

/* Daftar barang & terminal transit disamakan dengan cara paling
   sederhana & aman: hapus semua yang lama, sisipkan yang baru. */
async function gantiBarang(id, items) {
  const { error } = await supabaseClient.from("shipment_items").delete().eq("shipment_id", id);
  if (error) throw error;
  return sisipkanBarang(items, id);
}
async function gantiTransit(id, stops) {
  const { error } = await supabaseClient.from("shipment_route_stops").delete().eq("shipment_id", id);
  if (error) throw error;
  return sisipkanTransit(stops, id);
}

/* Sidik daftar barang & terminal transit dalam bentuk baris database.
   Form jadwal mencatatnya saat dibuka (sidikAsalForm); sidik yang sama
   saat disimpan = tidak ada yang berubah, jadi tidak ditulis ulang. */
function sidikIsiJadwal(items, stops, id) {
  return {
    barang: JSON.stringify((items || []).map((it) => itemToRow(it, id))),
    transit: JSON.stringify((stops || []).map((st, i) => stopToRow(st, id, i + 1))),
  };
}

/* Semua jalur ditunggu sampai selesai -- juga kalau salah satunya gagal
   -- baru galat pertamanya dilempar. Tombol Simpan tidak boleh aktif
   lagi selagi barang masih dihapus/disisipkan: simpan kedua di
   tengahnya menggandakan barang. */
async function tungguSemua(janji) {
  const hasil = await Promise.allSettled(janji);
  const gagal = hasil.find((h) => h.status === "rejected");
  if (gagal) throw gagal.reason;
  return hasil.map((h) => h.value);
}

/* ==================================================================
   SIMPAN ATOMIK -- fungsi database simpan_jadwal
   (migration-simpan-atomik.sql; audit 6 Des 2026, F-01 & F-04)

   Jadwal, barang & terminal transit ditulis dalam SATU transaksi: gagal
   di langkah mana pun = tidak ada yang berubah (dulu jadwal bisa
   tersimpan tanpa barang, dan barang lama sudah terhapus sebelum yang
   baru masuk). Versi yang dibaca form ikut dikirim: kalau jadwalnya
   sudah diubah orang lain, tidak ada yang ditulis -- jawabannya
   "bentrok" + isi terbarunya, lalu form menggabungkan atau bertanya
   (opsi.saatBentrok, gabung-jadwal.js).

   Fungsinya belum ada (migrasi belum dijalankan, PGRST202): cara lama di
   bawah tetap dipakai -- aplikasi jalan di database mana pun.
================================================================== */
const BERKAS_MIGRASI_SIMPAN_ATOMIK = "migration-simpan-atomik.sql";
// null = belum diketahui, true = ada, false = belum dimigrasi (cara lama)
let rpcSimpanJadwalAda = null;
const fungsiDbBelumAda = (e, nama) =>
  !!e && (e.code === "PGRST202" || (new RegExp(nama).test(e.message || "") && /could not find the function|does not exist/i.test(e.message || "")));

// Simpanan yang dibatalkan pengguna di pertanyaan bentrok -- bukan galat
class SimpanJadwalDibatalkan extends Error {}
const simpanDibatalkan = (e) => e instanceof SimpanJadwalDibatalkan;

/* null = fungsinya belum ada (pemanggil memakai cara lama). Jawaban
   kosong juga dianggap begitu: fungsi ini tidak pernah menjawab kosong,
   jadi belum ada yang tertulis. Jawaban lain yang tidak dikenal = galat
   (BUKAN cara lama: simpanannya mungkin sudah terjadi). */
async function rpcSimpanJadwal(id, row, barang, transit, versi) {
  const { data, error } = await supabaseClient.rpc("simpan_jadwal", {
    p_id: id == null || id === "" ? null : String(id),
    p_jadwal: row || {},
    p_barang: barang == null ? null : barang,
    p_transit: transit == null ? null : transit,
    p_versi: versi == null || versi === "" || !isFinite(Number(versi)) ? null : Number(versi),
  });
  if (error) {
    if (fungsiDbBelumAda(error, "simpan_jadwal")) {
      rpcSimpanJadwalAda = false;
      return null;
    }
    throw error;
  }
  if (data == null) return null;
  if ((data.status !== "ok" && data.status !== "bentrok") || !data.jadwal) throw new Error("simpan_jadwal: " + tt("jawaban database tidak dikenal", "unknown database response"));
  rpcSimpanJadwalAda = true;
  return data;
}

/* Kolom yang dilewati simpan_jadwal karena belum dikenal database
   (jawaban `ditinggal`): pengguna diberi tahu migrasinya, sama dengan
   cara lama. Kolom nama barang CEISA yang terisi dilebur ke Uraian lalu
   barangnya ditulis ulang (transaksi kedua -- isi lain sudah aman
   tersimpan di yang pertama). Mengembalikan baris jadwal terbaru. */
async function terapkanDitinggal(hasil, row, barang, items) {
  const d = hasil.ditinggal || {};
  peringatkanKolomJadwal((d.shipments || []).filter((k) => kolomOpsionalHilang(k, row[k])).map((k) => KOLOM_OPSIONAL[k]));
  const tolakBarang = d.shipment_items || [];
  let jadwal = hasil.jadwal;
  if (!barang || !tolakBarang.length) return jadwal;
  const lebur = tolakBarang.some((k) => KOLOM_BARANG_CEISA.includes(k)) && barang.some((r) => KOLOM_BARANG_CEISA.some((k) => isianKolom(r[k])));
  if (lebur) {
    const rows = tanpaKolom(barang, KOLOM_BARANG_CEISA).map((r, j) => Object.assign(r, { nama_barang: itemDisplayName(items[j]) }));
    const ulang = await rpcSimpanJadwal(jadwal.id, {}, rows, null, hasil.versi);
    if (ulang && ulang.status === "ok") jadwal = ulang.jadwal;
  }
  peringatkanKolomBarang(lebur, tolakBarang.filter((k) => KOLOM_BARANG_OPSIONAL[k] && barang.some((r) => isianKolom(r[k]))).map((k) => KOLOM_BARANG_OPSIONAL[k]));
  return jadwal;
}

const barisTransitSimpan = (stops, shipmentId) => (stops || []).map((st, i) => stopToRow(st, shipmentId, i + 1));

/* Jadwal, barang & terminal transit ada di tabel yang saling lepas:
   ditulis BERSAMAAN, bukan berurutan -- satu perjalanan ke server, bukan
   lima. Mengembalikan baris jadwal lengkap (barang + terminal transit)
   untuk terapkanJadwalTersimpan. opsi.tanpaSiaran: Bulk Import menyiarkan
   sekali sesudah semua jadwalnya tersimpan, bukan sekali per jadwal. */
// opsi.mode = buku tujuannya; tanpa itu buku yang sedang dibuka (Bulk Import berjalan lama: pengguna bisa sudah pindah buku)
async function createShipment(payload, items, stops, opsi) {
  const mode = (opsi && opsi.mode) || activeMode;
  const row = shipmentToRow(payload, mode);
  row.mode = mode;
  if (rpcSimpanJadwalAda !== false) {
    const barang = barisBarangSimpan(items, null);
    const hasil = await rpcSimpanJadwal(null, row, barang, barisTransitSimpan(stops, null), null);
    if (hasil) {
      const jadwal = await terapkanDitinggal(hasil, row, barang, items);
      if (typeof realtimeCatatTulis === "function") realtimeCatatTulis("shipments", jadwal.id);
      if (!(opsi && opsi.tanpaSiaran) && typeof realtimeSiarkanJadwal === "function") realtimeSiarkanJadwal([jadwal.id]);
      return jadwal;
    }
  }
  const { data: inserted, error } = await simpanDenganCadangan(
    (r) => supabaseClient.from("shipments").insert(r).select().single(), row);
  if (error) throw error;
  if (typeof realtimeCatatTulis === "function") realtimeCatatTulis("shipments", inserted.id);
  const [barang, transit] = await tungguSemua([sisipkanBarang(items, inserted.id), sisipkanTransit(stops, inserted.id)]);
  // Pengguna lain mengambil jadwal ini SESUDAH barang & terminal transitnya ikut tersimpan
  if (!(opsi && opsi.tanpaSiaran) && typeof realtimeSiarkanJadwal === "function") realtimeSiarkanJadwal([inserted.id]);
  return Object.assign({}, inserted, { items: barang, routeStops: transit });
}

/* `asal` = sidikIsiJadwal saat form dibuka: barang / terminal transit
   yang tidak berubah tidak dihapus-sisipkan ulang, cukup ikut terbaca
   di jawaban simpan jadwalnya.

   opsi.versi       versi jadwal saat form dibuka (s.versi) -- cek bentrok
   opsi.saatBentrok (jawabanBentrok, { baris, sidik, jumlah, tulisBarang,
                    tulisTransit }) -- isian saya -- -> { baris, tulisBarang,
                    tulisTransit } yang akan
                    ditulis, atau null = batal (SimpanJadwalDibatalkan).
                    Tanpa opsi ini, bentrok = galat. */
async function updateShipmentRecord(id, payload, items, stops, asal, opsi) {
  const o = opsi || {};
  const row = shipmentToRow(payload, activeMode);
  const kini = sidikIsiJadwal(items, stops, id);
  let tulisBarang = !asal || asal.barang !== kini.barang;
  let tulisTransit = !asal || asal.transit !== kini.transit;
  if (rpcSimpanJadwalAda !== false) {
    if (typeof realtimeCatatTulis === "function") realtimeCatatTulis("shipments", id);
    let baris = row;
    let versi = o.versi;
    // Tiap putaran = orang lain menyimpan LAGI selagi pertanyaan bentrok terbuka
    for (let putaran = 0; putaran < 5; putaran++) {
      const barang = tulisBarang ? barisBarangSimpan(items, id) : null;
      const hasil = await rpcSimpanJadwal(id, baris, barang, tulisTransit ? barisTransitSimpan(stops, id) : null, versi);
      if (!hasil) break; // fungsinya belum ada: cara lama
      if (hasil.status === "ok") {
        const jadwal = await terapkanDitinggal(hasil, baris, barang, items);
        if (typeof realtimeSiarkanJadwal === "function") realtimeSiarkanJadwal([id]);
        return jadwal;
      }
      if (typeof o.saatBentrok !== "function") {
        const e = new Error(tt("Pengguna lain sudah mengubah jadwal ini sejak Anda membukanya. Muat ulang versi terbarunya dulu.", "Another user changed this schedule after you opened it. Reload the latest version first."));
        e.code = "BENTROK";
        throw e;
      }
      const putusan = await o.saatBentrok(hasil, {
        baris: row,
        sidik: kini,
        jumlah: { barang: (items || []).length, transit: (stops || []).length },
        tulisBarang,
        tulisTransit,
      });
      if (!putusan) throw new SimpanJadwalDibatalkan("batal");
      ({ baris, tulisBarang, tulisTransit } = putusan);
      versi = hasil.versi;
      if (typeof realtimeCatatTulis === "function") realtimeCatatTulis("shipments", id);
    }
    if (rpcSimpanJadwalAda) {
      throw new Error(tt("Pengguna lain masih mengubah jadwal ini. Tunggu sebentar, lalu simpan lagi.", "Another user is still changing this schedule. Wait a moment, then save again."));
    }
  }
  const pilih = ["*"]
    .concat(tulisBarang ? [] : ["items:shipment_items(*)"], tulisTransit ? [] : ["routeStops:shipment_route_stops(*)"])
    .join(", ");
  if (typeof realtimeCatatTulis === "function") realtimeCatatTulis("shipments", id);
  const [jadwal, barang, transit] = await tungguSemua([
    simpanDenganCadangan((r) => supabaseClient.from("shipments").update(r).eq("id", id).select(pilih).single(), row).then(
      ({ data: baris, error }) => {
        if (error) throw error;
        return baris;
      },
    ),
    tulisBarang ? gantiBarang(id, items) : null,
    tulisTransit ? gantiTransit(id, stops) : null,
  ]);
  if (typeof realtimeSiarkanJadwal === "function") realtimeSiarkanJadwal([id]);
  return Object.assign({}, jadwal, tulisBarang ? { items: barang } : {}, tulisTransit ? { routeStops: transit } : {});
}

// -> true bila tersimpan; gagal sudah diberitahukan di sini
async function persistFields(id, patch) {
  const row = {};
  Object.keys(patch).forEach((camel) => {
    const kolom = columnFor(camel);
    row[kolom] = patch[camel] === "" ? nilaiKosongKolom(kolom) : patch[camel];
  });
  // Papan tab ini sudah memuat perubahannya; gemanya dari realtime dilewati
  if (typeof realtimeCatatTulis === "function") realtimeCatatTulis("shipments", id);
  const { error } = await supabaseClient
    .from("shipments")
    .update(row)
    .eq("id", id);
  if (error) {
    console.error(error);
    showToast(t("m.gagal.menyimpan.perubahan.ke.database.memuat.u"),
      "danger",
    );
    loadShipments();
  }
  return !error;
}

/* TANGGAL DIBUTUHKAN DI PABRIK -- satu-satunya isian jadwal yang boleh
   diatur VIEWER (bolehAturTanggalPabrik, session.js), selain EXIM. Ditulis
   lewat fungsi database set_needed_date (migration-tanggal-pabrik-
   viewer.sql): hanya kolom needed_date, hanya jadwal Import, hanya EXIM &
   viewer -- viewer tetap tanpa izin UPDATE ke tabel shipments.
   Mengembalikan tanggal yang tersimpan ("" = dikosongkan).

   Fungsinya belum ada di database (migrasinya belum dijalankan): EXIM
   menulis kolomnya langsung seperti biasa; viewer diberi tahu nama berkas
   migrasinya. */
const BERKAS_MIGRASI_TANGGAL_PABRIK = "migration-tanggal-pabrik-viewer.sql";
const fungsiTanggalPabrikBelumAda = (e) =>
  !!e && (e.code === "PGRST202" || (/set_needed_date/.test(e.message || "") && /could not find the function|does not exist/i.test(e.message || "")));

async function simpanTanggalPabrik(id, tanggal) {
  const nilai = tanggal || null;
  // Gema perubahan ini sendiri tidak memicu pemberitahuan "diubah pengguna lain" (realtime)
  if (typeof realtimeCatatTulis === "function") realtimeCatatTulis("shipments", id);
  const { data, error } = await supabaseClient.rpc("set_needed_date", { p_id: String(id), p_tanggal: nilai });
  if (!error) return data ? String(data).slice(0, 10) : "";
  if (!fungsiTanggalPabrikBelumAda(error)) throw error;
  if (typeof canEdit === "function" && canEdit()) {
    const { error: galat } = await supabaseClient.from("shipments").update({ needed_date: nilai }).eq("id", id);
    if (galat) throw galat;
    return nilai || "";
  }
  throw new Error(
    tt(
      `Sebagai Viewer, Anda belum bisa mengisi Dibutuhkan di Pabrik. Minta admin menjalankan ${BERKAS_MIGRASI_TANGGAL_PABRIK} di Supabase.`,
      `As a Viewer you can't set Needed at Factory yet. Ask the admin to run ${BERKAS_MIGRASI_TANGGAL_PABRIK} in Supabase.`,
    ),
  );
}

/* Tombol "Coba muat ulang" di layar galat sambungan. Dulu onclick="..."
   sebaris -- diblokir Content-Security-Policy (index.html). */
document.addEventListener("click", (e) => {
  if (e.target.closest && e.target.closest("[data-muat-ulang-jadwal]")) loadShipments();
});
