"use strict";

/* ------------------------------------------------------------------
   TARIF BEA MASUK PER BARANG, OTOMATIS DARI HS CODE

   Tarif BM ditentukan HS Code barangnya (BTKI), jadi tarifnya milik
   TIAP BARANG -- item.dataPabean.tarifBm (core/data-pabean.js, kolom
   data_pabean per barang) -- bukan satu angka untuk seluruh jadwal.
   Kolom jadwal `tarif` yang lama tinggal cadangan untuk jadwal yang
   belum pernah dibuka lagi (hitungPungutanFasilitas, core/customs.js).

   Sumber tarif otomatis, berurutan:
     1. Database HS Code (kolom `tarif_bm`, migration-hs-tarif-bm.sql):
        baris ber-HS sama yang tarifnya diisi. Beberapa baris ber-HS
        sama dengan tarif berbeda -> tarif yang paling sering.
     2. Riwayat: tarif yang terakhir dipakai barang ber-HS sama di
        jadwal Import lain (tanggal dokumen terbaru menang).
   Keduanya dibaca lewat peta (petaTarifHs, indeksTarifRiwayat), bukan
   dengan menyisir ulang semua jadwal untuk tiap barang.
   Tidak ditemukan -> kosong, dan perhitungan memakai 5% bawaan.

   Aturan pengisian (segarkanTarifOtomatis):
     - Tarif yang DIKETIK sendiri tidak pernah ditimpa.
     - Tarif otomatis (it._tarifOtomatis = { hs, sumber }) mengikuti HS
       Code-nya: HS berganti -> dicari ulang; HS yang tidak dikenal
       mencabutnya (tarif itu milik HS yang lama).
     - Tarif tersimpan dari jadwal yang dibuka diperlakukan sebagai
       otomatis untuk HS-nya saat itu: tidak diubah selama HS Code-nya
       sama, dan ikut dicari ulang kalau HS Code-nya diganti.
   `_tarifOtomatis` hanya penanda layar (awalan _ tidak disimpan).
------------------------------------------------------------------ */
const TARIF_BM_BAWAAN = 5;
const BERKAS_MIGRASI_TARIF_HS = "migration-hs-tarif-bm.sql";

const kunciHsTarif = (kode) => String(kode == null ? "" : kode).replace(/\D/g, "");

// Tarif tersimpan barang ini (null = belum ada -> bawaan 5%)
function tarifBmBarang(it) {
  return angkaTarifPersen(it && it.dataPabean ? it.dataPabean.tarifBm : null);
}

function pasangTarifBmBarang(it, nilai) {
  if (!it) return;
  const dp = Object.assign({}, it.dataPabean && typeof it.dataPabean === "object" ? it.dataPabean : {});
  if (nilai == null) delete dp.tarifBm;
  else dp.tarifBm = nilai;
  it.dataPabean = dp;
}

/* HS (digit saja) -> tarif terbanyak di Database HS Code. Disusun ulang
   hanya bila isi database berubah (versiHsCode / hsCodeRows baru), sama
   seperti peta lartas (core/lartas.js). */
let petaTarifHsSimpan = { versi: -1, rows: null, peta: new Map() };
function petaTarifHs() {
  const rows = typeof hsCodeRows !== "undefined" ? hsCodeRows : [];
  const versi = typeof versiHsCode !== "undefined" ? versiHsCode : rows.length;
  if (petaTarifHsSimpan.versi === versi && petaTarifHsSimpan.rows === rows) return petaTarifHsSimpan.peta;
  const hitung = new Map(); // hs -> Map(tarif -> jumlah)
  rows.forEach((r) => {
    const kunci = kunciHsTarif(r.hs_code);
    const n = angkaTarifPersen(r.tarif_bm);
    if (!kunci || n == null) return;
    if (!hitung.has(kunci)) hitung.set(kunci, new Map());
    const m = hitung.get(kunci);
    m.set(n, (m.get(n) || 0) + 1);
  });
  const peta = new Map();
  hitung.forEach((m, kunci) => peta.set(kunci, [...m.entries()].sort((a, b) => b[1] - a[1])[0][0]));
  petaTarifHsSimpan = { versi, rows, peta };
  return peta;
}

function tarifBmDariDatabase(hs) {
  const kunci = kunciHsTarif(hs);
  if (!kunci) return null;
  const tarif = petaTarifHs().get(kunci);
  return tarif == null ? null : { tarif, sumber: "database" };
}

/* HS -> tarif terakhir di jadwal Import lain (tanggal dokumen terbaru
   menang). Disusun sekali per putaran kerja -- satu renderItemTable
   memanggilnya untuk tiap barang -- lalu dibuang di mikrotugas
   berikutnya, jadi jadwal yang baru disimpan langsung terbaca. */
let indeksTarifRiwayatSimpan = null;
function indeksTarifRiwayat(kecualiId) {
  const daftar = typeof data !== "undefined" && data && Array.isArray(data.import) ? data.import : null;
  const simpan = indeksTarifRiwayatSimpan;
  if (simpan && simpan.kecuali === kecualiId && simpan.daftar === daftar && simpan.n === (daftar ? daftar.length : 0)) return simpan.peta;
  const peta = new Map();
  if (daftar) {
    daftar
      .filter((s) => s && s.id !== kecualiId && Array.isArray(s.items))
      .sort((a, b) => String(b.docDate || "").localeCompare(String(a.docDate || "")))
      .forEach((s) => {
        s.items.forEach((it) => {
          if (!it) return;
          const kunci = kunciHsTarif(it.hsCode);
          if (!kunci || peta.has(kunci)) return;
          const n = tarifBmBarang(it);
          if (n != null) peta.set(kunci, { tarif: n, sumber: "riwayat", docNo: s.docNo || "" });
        });
      });
  }
  indeksTarifRiwayatSimpan = { kecuali: kecualiId, daftar, n: daftar ? daftar.length : 0, peta };
  queueMicrotask(() => {
    if (indeksTarifRiwayatSimpan && indeksTarifRiwayatSimpan.peta === peta) indeksTarifRiwayatSimpan = null;
  });
  return peta;
}

function tarifBmDariRiwayat(hs, kecualiId) {
  const kunci = kunciHsTarif(hs);
  if (!kunci) return null;
  return indeksTarifRiwayat(kecualiId).get(kunci) || null;
}

function tarifBmUntukHs(hs, kecualiId) {
  return tarifBmDariDatabase(hs) || tarifBmDariRiwayat(hs, kecualiId);
}

// Id jadwal yang sedang disunting (riwayat tidak membaca dirinya sendiri)
function idJadwalForm() {
  const el = typeof document !== "undefined" && document.getElementById("fId");
  return (el && el.value) || null;
}

/* Satu barang. Hasil: tarifnya berubah. */
function segarkanTarifOtomatis(it, kecualiId) {
  if (!it || activeMode === "export") return false;
  const hs = kunciHsTarif(it.hsCode);
  const auto = it._tarifOtomatis;
  if (auto && auto.hs === hs) return false;
  const kini = tarifBmBarang(it);
  if (!auto && kini != null) return false; // diketik sendiri / tersimpan untuk HS ini
  const hasil = hs ? tarifBmUntukHs(hs, kecualiId === undefined ? idJadwalForm() : kecualiId) : null;
  if (hasil) {
    pasangTarifBmBarang(it, hasil.tarif);
    it._tarifOtomatis = { hs, sumber: hasil.sumber, docNo: hasil.docNo || "" };
  } else {
    if (auto) pasangTarifBmBarang(it, null);
    delete it._tarifOtomatis;
  }
  return kini !== tarifBmBarang(it);
}

/* Kolom `tarif` jadwal lama. 0 = TIDAK DIISI: kotak Tarif yang lama
   menampilkan 0 sebagai kotak kosong dan menghitungnya 5%, dan Bulk
   Import menulis 0 untuk sel TARIF yang kosong. */
function tarifJadwalLama(v) {
  const n = angkaTarifPersen(v);
  return n ? n : null;
}

/* Jadwal yang dibuka di form: tarif jadwal lama (kolom `tarif`) turun ke
   barang yang belum bertarif, dan tarif tersimpan ditandai milik HS-nya
   saat itu. Dipanggil sebelum tabel barang digambar. */
function siapkanTarifBarangForm(items, tarifJadwal) {
  const lama = tarifJadwalLama(tarifJadwal);
  (items || []).forEach((it) => {
    if (tarifBmBarang(it) == null && lama != null) pasangTarifBmBarang(it, lama);
    if (tarifBmBarang(it) != null) it._tarifOtomatis = { hs: kunciHsTarif(it.hsCode), sumber: "jadwal" };
    // Tarif preferensi COO tersimpan: milik HS Code + jenis COO-nya saat itu (segarkanTarifPreferensi)
    if (tarifPreferensiCoo(it) != null) it._tarifPrefOtomatis = { kunci: kunciTarifPrefBarang(it), sumber: "jadwal" };
  });
}

/* Kolom `tarif` jadwal saat disimpan: tarif bersama bila SEMUA barang
   bertarif sama (jadwal satu HS -- tetap terbaca walau kolom
   data_pabean belum dimigrasi), selain itu kosong. */
function tarifRingkasJadwal(items) {
  const daftar = (items || []).map(tarifBmBarang);
  if (!daftar.length || daftar.some((n) => n == null)) return null;
  return daftar.every((n) => n === daftar[0]) ? daftar[0] : null;
}

/* ------------------------------------------------------------------
   TARIF PREFERENSI COO (jenis COO barang + HS Code -> tarif BM)

   Tidak semua COO membuat BM 0%: barang ber-COO memakai tarif preferensi
   SKEMA COO-nya untuk HS Code barang itu (SKEMA_COO lartas.js; aturan
   hitungnya tarifBmBarangBerlaku, customs.js -- MFN yang lebih rendah
   menang). Tarif itu dicatat di COO barang (sk.tarif) dan diisi
   otomatis, berurutan:
     1. Tabel Tarif Preferensi (hs_tarif_preferensi,
        migration-tarif-preferensi.sql): satu baris per HS Code + skema,
        dipakai bersama semua pengguna. Terisi dari draft CEISA yang
        diimpor (tarif BM barang ber-COO di draft = tarif preferensi
        hitungan CEISA; catatTarifPreferensiDraft) dan dari halaman HS Code
        (tab Tarif COO: diketik / ditempel dari INSW, insw.go.id/intr ->
        Detail Komoditas -> Tarif Preferensi; pasangTabTarifCoo).
     2. Bawaan aplikasi: tarif INSW HS Code yang dipakai perusahaan
        (core/tarif-preferensi-data.js), juga sebelum tabelnya ada.
     3. Riwayat: tarif preferensi terakhir untuk HS + skema yang sama di
        jadwal Import lain.
   Aturannya sama dengan Tarif BM di atas: yang diketik sendiri tidak
   ditimpa; yang otomatis (it._tarifPrefOtomatis) mengikuti HS Code +
   skemanya, dan ikut disegarkan bila isi tabelnya berubah; tarif
   tersimpan jadwal yang dibuka tetap selama HS Code & skemanya sama.
   Belum diketahui -> kosong, dihitung 0% (aturan lama) & kotaknya
   ditandai. `_tarifPrefOtomatis` hanya penanda layar.
------------------------------------------------------------------ */
const BERKAS_MIGRASI_TARIF_PREF = "migration-tarif-preferensi.sql";
let tarifPrefRows = [];
// Naik tiap isi tabelnya dimuat ulang -- tarif otomatis sesi ini ikut dicari ulang
let versiTarifPref = 0;
// "belum" | "memuat" | "siap" | "tanpa-tabel" (migrasi belum dijalankan) | "galat"
let tarifPrefKeadaan = "belum";
let tarifPrefJanji = null;

const tarifPrefTabelBelumAda = (e) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || (/hs_tarif_preferensi/.test(String(e.message || "")) && /does not exist|could not find the table/i.test(String(e.message || ""))));

const kunciTarifPref = (hs, skema) => `${kunciHsTarif(hs)}|${skemaCooBaku(skema)}`;
// Kunci HS + jenis COO satu barang ("84807190|ACFTA"; tanpa COO / skema: "84807190|")
function kunciTarifPrefBarang(it) {
  const c = cooBarang(it);
  return kunciTarifPref(it && it.hsCode, c && c.skema);
}

async function ambilTarifPreferensi() {
  const db = typeof supabaseClient !== "undefined" ? supabaseClient : null;
  if (!db || typeof ambilSemuaBaris !== "function") {
    tarifPrefKeadaan = "galat";
    return false;
  }
  tarifPrefKeadaan = "memuat";
  const { data, error } = await ambilSemuaBaris((opsi) =>
    db.from("hs_tarif_preferensi").select("*", opsi).order("hs_code", { ascending: true }).order("skema", { ascending: true }),
  );
  if (error) {
    tarifPrefKeadaan = tarifPrefTabelBelumAda(error) ? "tanpa-tabel" : "galat";
    if (tarifPrefKeadaan === "galat") console.warn("Tarif preferensi:", error);
    return false;
  }
  tarifPrefRows = data || [];
  versiTarifPref++;
  tarifPrefKeadaan = "siap";
  return true;
}

// Dimuat sekali; pemanggil bersamaan menunggu janji yang sama. Gagal (bukan tabel tak ada) dicoba lagi lain kali.
function tarifPrefSiap() {
  if (tarifPrefKeadaan === "siap") return Promise.resolve(true);
  if (tarifPrefKeadaan === "tanpa-tabel") return Promise.resolve(false);
  if (!tarifPrefJanji) tarifPrefJanji = ambilTarifPreferensi().finally(() => (tarifPrefJanji = null));
  return tarifPrefJanji;
}

/* JADWAL TARIF. Tarif preferensi turun menurut tahun tarifnya: tempelan
   INSW menyimpan tarif yang mulai kelak di `keterangan` ("4.6% sejak
   01-12-2026, 4.3% sejak 01-01-2027"), jadi tarifnya berganti sendiri di
   tanggal itu. Tanpa jadwal: kolom `tarif`. */
const teksJadwalTarif = (jadwal) => jadwal.map((j) => `${j.tarif}% sejak ${j.sejak.split("-").reverse().join("-")}`).join(", ");
function tarifBarisPref(r, tanggal) {
  let hasil = angkaTarifPersen(r.tarif);
  String(r.keterangan || "").replace(/(\d{1,3}(?:\.\d+)?)% sejak (\d{2})-(\d{2})-(\d{4})/g, (_, n, h, b, th) => {
    if (`${th}-${b}-${h}` <= tanggal) hasil = angkaTarifPersen(n);
    return "";
  });
  return hasil;
}

/* "hs|skema" -> baris tarifnya hari ini: bawaan INSW, ditimpa baris tabel.
   Disusun ulang hanya bila isi tabelnya / tanggalnya berganti. */
let petaTarifPrefSimpan = { versi: -1, rows: null, hari: "", peta: new Map() };
function petaTarifPreferensi() {
  const hari = todayISO();
  const s = petaTarifPrefSimpan;
  if (s.versi === versiTarifPref && s.rows === tarifPrefRows && s.hari === hari) return s.peta;
  const peta = new Map();
  Object.keys(INSW_ACUAN.hs).forEach((hs) =>
    INSW_ACUAN.skema.forEach((skema) => {
      const a = tarifAcuanInsw(hs, skema, hari);
      if (a && a.tarif != null) peta.set(`${hs}|${skema}`, { hs_code: hs, skema, tarif: a.tarif, sumber: "insw", dicek: INSW_ACUAN.dibaca, keterangan: null, bawaan: true });
    }),
  );
  tarifPrefRows.forEach((r) => {
    const hs = kunciHsTarif(r.hs_code);
    const skema = skemaCooBaku(r.skema);
    const tarif = tarifBarisPref(r, hari);
    if (hs && skema && tarif != null) peta.set(`${hs}|${skema}`, tarif === angkaTarifPersen(r.tarif) ? r : Object.assign({}, r, { tarif }));
  });
  petaTarifPrefSimpan = { versi: versiTarifPref, rows: tarifPrefRows, hari, peta };
  return peta;
}
const barisTarifPreferensi = (hs, skema) => petaTarifPreferensi().get(kunciTarifPref(hs, skema)) || null;

// Tarif satu HS Code yang diketahui, urut SKEMA_COO -- halaman HS Code
function tarifPreferensiHs(hs) {
  const kunci = kunciHsTarif(hs);
  if (!kunci) return [];
  const peta = petaTarifPreferensi();
  return SKEMA_COO.map((s) => peta.get(`${kunci}|${s.kode}`)).filter(Boolean);
}

/* HS + skema -> tarif preferensi terakhir di jadwal Import lain (tanggal
   dokumen terbaru menang). Sekali per putaran kerja, seperti
   indeksTarifRiwayat. */
let indeksTarifPrefRiwayatSimpan = null;
function indeksTarifPrefRiwayat(kecualiId) {
  const daftar = typeof data !== "undefined" && data && Array.isArray(data.import) ? data.import : null;
  const simpan = indeksTarifPrefRiwayatSimpan;
  if (simpan && simpan.kecuali === kecualiId && simpan.daftar === daftar && simpan.n === (daftar ? daftar.length : 0)) return simpan.peta;
  const peta = new Map();
  if (daftar) {
    daftar
      .filter((s) => s && s.id !== kecualiId && Array.isArray(s.items))
      .sort((a, b) => String(b.docDate || "").localeCompare(String(a.docDate || "")))
      .forEach((s) => {
        s.items.forEach((it) => {
          const c = cooBarang(it);
          const n = c ? angkaTarifPersen(c.tarif) : null;
          const kunci = kunciTarifPrefBarang(it);
          if (n == null || /^\||\|$/.test(kunci) || peta.has(kunci)) return;
          peta.set(kunci, { tarif: n, sumber: "riwayat", docNo: s.docNo || "" });
        });
      });
  }
  indeksTarifPrefRiwayatSimpan = { kecuali: kecualiId, daftar, n: daftar ? daftar.length : 0, peta };
  queueMicrotask(() => {
    if (indeksTarifPrefRiwayatSimpan && indeksTarifPrefRiwayatSimpan.peta === peta) indeksTarifPrefRiwayatSimpan = null;
  });
  return peta;
}

/* HS + skema -> { tarif, sumber: "tabel" | "riwayat", ... } atau null */
function tarifPrefUntuk(hs, skema, kecualiId) {
  const kunci = kunciTarifPref(hs, skema);
  if (/^\||\|$/.test(kunci)) return null;
  const r = petaTarifPreferensi().get(kunci);
  if (r) return { tarif: angkaTarifPersen(r.tarif), sumber: "tabel", asal: r.sumber || "", dicek: r.dicek || "", keterangan: r.keterangan || "" };
  return indeksTarifPrefRiwayat(kecualiId).get(kunci) || null;
}

/* Satu barang: tarif preferensi COO-nya dicari ulang bila perlu. Hasil:
   tarifnya berubah. */
function segarkanTarifPreferensi(it, kecualiId) {
  if (!it || activeMode === "export") return false;
  const c = cooBarang(it);
  const auto = it._tarifPrefOtomatis;
  if (!c) {
    if (auto) delete it._tarifPrefOtomatis;
    return false;
  }
  const kunci = kunciTarifPrefBarang(it);
  // Otomatis sesi ini & isi tabelnya sudah berganti -> dicari ulang; tersimpan / diketik -> tetap
  if (auto && auto.kunci === kunci && !(auto.sesi && auto.versi !== versiTarifPref)) return false;
  const kini = angkaTarifPersen(c.tarif);
  if (!auto && kini != null) return false;
  const hasil = tarifPrefUntuk(it.hsCode, c.skema, kecualiId === undefined ? idJadwalForm() : kecualiId);
  if (hasil && hasil.tarif != null) {
    c.tarif = hasil.tarif;
    it._tarifPrefOtomatis = Object.assign({ kunci, sesi: true, versi: versiTarifPref }, hasil);
  } else {
    if (auto) delete c.tarif;
    delete it._tarifPrefOtomatis;
  }
  return kini !== angkaTarifPersen(c.tarif);
}

// Baris barang di tabel isian (bukan baris fasilitasnya)
const barisBarangForm = (idx) =>
  typeof document !== "undefined" ? document.querySelector(`#itemTableBody tr[data-idx="${idx}"]:not(.item-fac-row)`) : null;

/* Semua barang form: tarif preferensinya dicari ulang (tabel baru termuat
   / berubah), kotaknya ditulis ulang, pungutan dihitung ulang. */
function segarkanTarifPreferensiForm() {
  if (typeof draftItems === "undefined" || !Array.isArray(draftItems)) return false;
  let berubah = false;
  draftItems.forEach((it, idx) => {
    if (!segarkanTarifPreferensi(it)) return;
    berubah = true;
    const baris = barisBarangForm(idx);
    if (baris) tulisKotakTarifBm(baris, it);
  });
  if (berubah && typeof recalcCustoms === "function") recalcCustoms();
  return berubah;
}

// Form dengan barang ber-COO berjenis: tabelnya dimuat (sekali), lalu tarifnya dicari ulang
function muatTarifPrefUntukForm() {
  if (tarifPrefKeadaan === "siap" || tarifPrefKeadaan === "tanpa-tabel" || tarifPrefKeadaan === "memuat") return;
  if (typeof draftItems === "undefined" || !draftItems.some((it) => skemaCooBaku((cooBarang(it) || {}).skema))) return;
  tarifPrefSiap().then((ok) => {
    if (ok) segarkanTarifPreferensiForm();
  });
}

// Pengguna lain mengubah tabelnya: dimuat ulang diam-diam (yang belum pernah dimuat tidak perlu apa-apa)
let tarifPrefRtTunda = null;
if (typeof realtimeDaftar === "function") {
  realtimeDaftar("hs_tarif_preferensi", () => {
    if (tarifPrefKeadaan !== "siap") return;
    clearTimeout(tarifPrefRtTunda);
    tarifPrefRtTunda = setTimeout(
      () =>
        ambilTarifPreferensi().then((ok) => {
          if (!ok) return;
          segarkanTarifPreferensiForm();
          if (typeof renderHsCodes === "function" && document.getElementById("hsCodeList")) renderHsCodes();
        }),
      typeof RT_JEDA !== "undefined" ? RT_JEDA.umum : 500,
    );
  });
}

const fmtTarif = (n) => `${formatNumberValue(n) || "0"}%`;

/* Asal tarif tabel: "draft CEISA, 10 Des 2026", "INSW, 21 Des 2026",
   "diisi di halaman HS Code" */
function asalTarifPrefTeks(a) {
  const tgl = a && a.dicek && typeof fmtDate === "function" ? fmtDate(a.dicek) : "";
  const nama = { draft: tt("draft CEISA", "CEISA draft"), insw: "INSW", excel: "Excel", manual: tt("diisi di halaman HS Code", "entered on the HS Code page") }[(a && a.asal) || ""] || "";
  return [nama, tgl].filter(Boolean).join(", ");
}

/* Judul kotak Tarif BM barang ber-COO: jenis COO-nya, tarif preferensi &
   asalnya, atau apa yang perlu dilakukan bila belum diketahui. Tanpa
   barang (it): penjelasan umum. */
function judulTarifBmCoo(it) {
  const c = cooBarang(it);
  if (!c) {
    return tt(
      "Barang dengan COO memakai tarif preferensi jenis COO-nya. Selama belum diketahui, dihitung 0%.",
      "Items with a COO use the preferential rate of their COO type. Until it is known, 0% is used.",
    );
  }
  const skema = skemaCooBaku(c.skema);
  const nama = skema ? `COO ${labelSkemaCoo(skema)}` : "COO";
  const pref = angkaTarifPersen(c.tarif);
  if (pref == null) {
    return skema
      ? tt(
          `${nama}: tarif preferensinya belum diketahui, jadi dihitung 0%. Ketik tarifnya di sini, atau isi sekali di halaman HS Code, tab Tarif COO.`,
          `${nama}: its preferential rate is not known yet, so 0% is used. Type the rate here, or fill it in once on the HS Code page, COO Rates tab.`,
        )
      : tt(
          "Barang ini memakai COO. Pilih jenis COO-nya (Form D, Form E, Form AK, …) di Fasilitas supaya tarifnya terisi. Sebelum itu dihitung 0%.",
          "This item uses a COO. Choose its COO type (Form D, Form E, Form AK, …) under Facilities to fill in the rate. Until then 0% is used.",
        );
  }
  const a = it._tarifPrefOtomatis;
  let teks;
  if (a && a.sumber === "tabel") {
    const asal = asalTarifPrefTeks(a);
    teks = tt(`${nama}: diambil dari Tabel Tarif Preferensi${asal ? ` (${asal})` : ""}. Ketik untuk mengganti.`, `${nama}: taken from the Preferential Tariff Table${asal ? ` (${asal})` : ""}. Type to replace it.`);
  } else if (a && a.sumber === "riwayat") {
    teks = tt(
      `${nama}: tarif preferensi yang terakhir dipakai untuk HS ini${a.docNo ? ` (jadwal ${a.docNo})` : ""}. Ketik untuk mengganti.`,
      `${nama}: the preferential rate last used for this HS${a.docNo ? ` (schedule ${a.docNo})` : ""}. Type to replace it.`,
    );
  } else if (a && a.sumber === "draft") {
    teks = tt(`${nama}: tarif preferensi dari draft CEISA yang diimpor. Ketik untuk mengganti.`, `${nama}: preferential rate from the imported CEISA draft. Type to replace it.`);
  } else if (a && a.sumber === "jadwal") {
    teks = tt(`${nama}: tarif preferensi yang tersimpan di jadwal ini. Ketik untuk mengganti, atau ganti HS Code / jenis COO untuk mencarinya lagi.`, `${nama}: the preferential rate saved with this schedule. Type to replace it, or change the HS Code / COO type to look it up again.`);
  } else teks = tt(`${nama}: tarif preferensi diisi sendiri.`, `${nama}: preferential rate entered manually.`);
  const berlaku = tarifBmBarangBerlaku(it, TARIF_BM_BAWAAN);
  if (berlaku.asal === "coo-mfn")
    teks += " " + tt(`Tarif umum (MFN) barang ini ${fmtTarif(berlaku.tarif)} lebih rendah, jadi yang berlaku ${fmtTarif(berlaku.tarif)}.`, `This item's general (MFN) rate of ${fmtTarif(berlaku.tarif)} is lower, so ${fmtTarif(berlaku.tarif)} applies.`);
  return teks;
}

/* Tampilan kotak Tarif BM: angka tersimpan, penanda asalnya. Barang
   ber-COO: tarif preferensinya (bukan MFN). */
function judulTarifBm(it) {
  if (barangPakaiCoo(it)) return judulTarifBmCoo(it);
  const a = it && it._tarifOtomatis;
  if (!a || tarifBmBarang(it) == null) {
    return tarifBmBarang(it) == null
      ? tt(`Kosong berarti memakai tarif bawaan ${TARIF_BM_BAWAAN}%. Terisi sendiri kalau HS Code-nya punya tarif di halaman HS Code.`, `Empty means the default rate of ${TARIF_BM_BAWAAN}%. It fills in by itself when the HS Code has a rate on the HS Code page.`)
      : tt("Tarif diisi sendiri.", "Rate entered manually.");
  }
  if (a.sumber === "database") return tt("Terisi dari Database HS Code. Ketik untuk mengganti.", "Filled in from the HS Code Database. Type to replace it.");
  if (a.sumber === "riwayat") {
    return tt(
      `Terisi sendiri dari tarif terakhir HS Code ini${a.docNo ? ` (jadwal ${a.docNo})` : ""}. Ketik untuk mengganti.`,
      `Filled in from the last rate used for this HS Code${a.docNo ? ` (schedule ${a.docNo})` : ""}. Type to replace it.`,
    );
  }
  return tt("Tarif yang tersimpan di jadwal ini. Ketik untuk mengganti, atau ganti HS Code untuk mencarinya lagi.", "The rate saved with this schedule. Type to replace it, or change the HS Code to look it up again.");
}

const kelasTarifBm = (it) => {
  if (barangPakaiCoo(it)) {
    if (tarifPreferensiCoo(it) == null) return "tarif-coo tarif-coo-kosong";
    const p = it._tarifPrefOtomatis;
    return p && p.sumber !== "jadwal" ? "tarif-coo tarif-otomatis" : "tarif-coo";
  }
  const a = it && it._tarifOtomatis;
  return a && (a.sumber === "database" || a.sumber === "riwayat") && tarifBmBarang(it) != null ? "tarif-otomatis" : "";
};

/* Isi kotak Tarif BM: tarif BM barangnya, atau -- barang ber-COO -- tarif
   preferensi COO-nya (kosong = belum diketahui, dihitung 0%). */
const angkaKotakTarifBm = (it) => (barangPakaiCoo(it) ? tarifPreferensiCoo(it) : tarifBmBarang(it));
const labelKotakTarifBm = (it) =>
  barangPakaiCoo(it) ? tt("Tarif preferensi Bea Masuk (%) dengan COO", "Preferential import duty rate (%) with a COO") : tt("Tarif Bea Masuk (%)", "Import duty rate (%)");

// Sel Tarif (Bea Masuk, %) di tabel/kartu barang -- buku Import saja (.import-col)
function isianTarifBmHtml(it) {
  const label = tt("Tarif", "Tariff");
  const coo = barangPakaiCoo(it);
  const n = angkaKotakTarifBm(it);
  return `<td class="tarif-col import-col" data-k="tarifBm" data-label="${escapeAttr(label)}"><div class="input-affix input-affix--end" data-affix="%"><input type="text" data-f="tarifBm" value="${n == null ? "" : escapeAttr(formatNumberValue(n) || "0")}" inputmode="decimal" placeholder="${coo ? "0" : TARIF_BM_BAWAAN}" aria-label="${escapeAttr(labelKotakTarifBm(it))}" title="${escapeAttr(judulTarifBm(it))}" class="${kelasTarifBm(it)}"></div></td>`;
}

// Tulis ulang kotak Tarif BM satu baris (tanpa menggambar ulang tabel)
function tulisKotakTarifBm(tr, it) {
  const kotak = tr && tr.querySelector('[data-f="tarifBm"]');
  if (!kotak) return;
  const n = angkaKotakTarifBm(it);
  if (document.activeElement !== kotak) kotak.value = n == null ? "" : formatNumberValue(n) || "0";
  kotak.placeholder = barangPakaiCoo(it) ? "0" : String(TARIF_BM_BAWAAN);
  kotak.setAttribute("aria-label", labelKotakTarifBm(it));
  kotak.title = judulTarifBm(it);
  kotak.className = kelasTarifBm(it);
}

// HS Code baris ini berubah (diketik / otomatis dari nama): tarifnya dicari ulang
function segarkanTarifBaris(tr, it) {
  const berubah = segarkanTarifOtomatis(it) | segarkanTarifPreferensi(it);
  tulisKotakTarifBm(tr, it);
  if (berubah && typeof recalcCustoms === "function") recalcCustoms();
  /* Database HS Code belum termuat (form dibuka langsung): dimuat dulu,
     lalu dicoba sekali lagi -- HS Code yang baru diketik tidak menunggu
     halaman HS Code dibuka. */
  if (!berubah && !it._tarifOtomatis && kunciHsTarif(it.hsCode) && typeof hsCodeRows !== "undefined" && !hsCodeRows.length && typeof hsCodeSiap === "function") {
    hsCodeSiap().then((siap) => {
      if (!siap || !segarkanTarifOtomatis(it)) return;
      const idx = draftItems.indexOf(it);
      const baris = idx >= 0 && document.querySelector(`#itemTableBody tr[data-idx="${idx}"]:not(.item-fac-row)`);
      if (baris) tulisKotakTarifBm(baris, it);
      if (typeof recalcCustoms === "function") recalcCustoms();
    });
  }
}

/* Kotak Tarif BM diketik: isian sendiri (kosong = bawaan 5%). Barang
   ber-COO: tarif preferensi COO-nya (kosong = belum diketahui, 0%). */
function ketikTarifBm(el, it) {
  const teks = String(el.value || "").trim();
  const n = teks === "" ? null : angkaTarifPersen(teks);
  if (barangPakaiCoo(it)) {
    const c = cooBarang(it);
    delete it._tarifPrefOtomatis;
    if (n == null) delete c.tarif;
    else c.tarif = n;
  } else {
    delete it._tarifOtomatis;
    pasangTarifBmBarang(it, n);
  }
  el.className = teks !== "" && n == null ? "fl-rumus-salah" : kelasTarifBm(it);
  el.title = teks !== "" && n == null ? tt("Tarif harus angka 0–100.", "The rate must be a number from 0–100.") : judulTarifBm(it);
}

/* Tarif BM yang BERLAKU untuk satu barang jadwal tersimpan: barang ber-COO
   tarif preferensinya (MFN yang lebih rendah menang; belum diketahui =
   0%), selain itu tarifnya sendiri, tarif jadwal lama (kolom `tarif`),
   atau bawaan 5% -- aturan yang sama dengan hitungPungutanFasilitas
   (tarifBmBarangBerlaku, core/customs.js). */
function tarifBmBerlaku(it, s) {
  const lama = tarifJadwalLama(s && s.tarif);
  return tarifBmBarangBerlaku(it, lama != null ? lama : TARIF_BM_BAWAAN).tarif;
}

// Ringkasan panel detail: "5%" atau "5% · 10%" (tarif berbeda per barang)
function ringkasTarifBm(s) {
  const daftar = [...new Set(((s && s.items) || []).map((it) => tarifBmBerlaku(it, s)))].sort((a, b) => a - b);
  if (!daftar.length) daftar.push(tarifBmBerlaku(null, s));
  const teks = daftar.map((n) => `${formatNumberValue(n) || "0"}%`).join(" · ");
  return daftar.length > 1 ? `${teks} ${tt("(per barang)", "(per item)")}` : teks;
}

/* ------------------------------------------------------------------
   DRAFT CEISA -> TABEL TARIF PREFERENSI

   Impor draft Excel CEISA (excel-bc.js) mencatat TARIF BM barang ber-COO
   -- tarif preferensi yang dihitung CEISA -- di COO barangnya (penanda
   sumber "draft"). Sesudah diterapkan ke form (applyImportedBcData),
   pasangan HS Code + jenis COO + tarif itu dicatat ke tabel bersama:
   hanya yang belum ada / berbeda, dan hanya bila tanggalnya tidak lebih
   lama dari catatan yang ada (draft lama tidak menimpa tarif yang lebih
   baru). Di latar & diam-diam: hanya peran yang boleh mengubah data
   (RLS: EXIM), gagal tidak mengganggu impornya. Hasil: jumlah baris
   yang dicatat.
------------------------------------------------------------------ */
async function catatTarifPreferensiDraft(items, info) {
  if (typeof canEdit === "function" && !canEdit()) return 0;
  const daftar = (items || []).filter((it) => it && it._tarifPrefOtomatis && it._tarifPrefOtomatis.sumber === "draft");
  if (!daftar.length) return 0;
  const ok = await tarifPrefSiap();
  if (!ok) return 0;
  const dicek = String((info && info.tanggal) || "").slice(0, 10) || todayISO();
  const keterangan = info && info.noAju ? `Draft CEISA ${info.noAju}` : "Draft CEISA";
  const kirim = new Map();
  daftar.forEach((it) => {
    const c = cooBarang(it);
    const hs = kunciHsTarif(it.hsCode);
    const skema = skemaCooBaku(c && c.skema);
    const tarif = c ? angkaTarifPersen(c.tarif) : null;
    if (!hs || !skema || tarif == null) return;
    const lama = barisTarifPreferensi(hs, skema);
    if (lama && angkaTarifPersen(lama.tarif) === tarif) return;
    if (lama && lama.dicek && String(lama.dicek).slice(0, 10) > dicek) return;
    kirim.set(`${hs}|${skema}`, { hs_code: hs, skema, tarif, sumber: "draft", dicek, keterangan });
  });
  if (!kirim.size) return 0;
  const { error } = await supabaseClient.from("hs_tarif_preferensi").upsert([...kirim.values()], { onConflict: "hs_code,skema" });
  if (error) {
    console.warn("Catat tarif preferensi dari draft:", error);
    return 0;
  }
  if (await ambilTarifPreferensi()) {
    if (typeof renderHsCodes === "function" && document.getElementById("hsCodeList")) renderHsCodes();
  }
  showToast(
    tt(`Tarif preferensi ${kirim.size} HS Code dari draft CEISA disimpan ke Tabel Tarif Preferensi.`, `Preferential rates for ${kirim.size} HS Code(s) from the CEISA draft were saved to the Preferential Tariff Table.`),
    "dark",
  );
  return kirim.size;
}

/* ------------------------------------------------------------------
   TEMPELAN DARI INSW -> TARIF PER JENIS COO

   INSW (insw.go.id/intr -> Detail Komoditas) menampilkan Tarif Preferensi
   HS Code per perjanjian. Teks tabelnya disalin pengguna dan ditempel:
   tiap nama skema (ATIGA, ACFTA, "Form E", IK-CEPA, RCEP + negara
   mitranya, ...) mendapat ANGKA TARIF pertama sesudahnya -- di baris yang
   sama, atau satu-dua baris berikutnya (sel tabel yang tersalin per
   baris). Ada tanda % di teksnya -> hanya angka bertanda % yang dibaca
   (nomor urut, kode fasilitas, PMK 26/PMK.010/2022, tahun tidak ikut);
   tanpa % -> angka 0-100 polos. "-" / EXCL sesudah skema = tanpa tarif.
   RCEP tanpa negara mitra di barisnya dilewati (tarifnya per mitra).
   Hasil: Map(kode skema -> tarif); yang pertama ditemukan menang.
------------------------------------------------------------------ */
const RCEP_MITRA_KATA = [
  [/\b(CHINA|TIONGKOK|RRT|CN)\b/, "RCEP-CN"],
  [/\b(JEPANG|JAPAN|JP)\b/, "RCEP-JP"],
  [/\b(KOREA|KR)\b/, "RCEP-KR"],
  [/\b(SELANDIA\s+BARU|NEW\s+ZEALAND|NZ)\b/, "RCEP-NZ"],
  [/\b(AUSTRALIA|AU)\b/, "RCEP-AU"],
  [/\bASEAN\b/, "RCEP-ASEAN"],
];
function bacaTempelTarifPreferensi(teks) {
  const hasil = new Map();
  const isi = String(teks == null ? "" : teks).replace(/(\d)\s+%/g, "$1%");
  if (!isi.trim()) return hasil;
  const adaPersen = /\d%/.test(isi);
  const angka = (tok) => {
    const m = adaPersen ? /^(\d{1,3}(?:[.,]\d+)?)%$/.exec(tok) : /^(\d{1,3}(?:[.,]\d+)?)%?$/.exec(tok);
    return m ? angkaTarifPersen(m[1]) : null;
  };
  let tertunda = null;
  let sisaBaris = 0;
  isi.split(/\r?\n/).forEach((baris) => {
    const atas = baris.toUpperCase();
    const tok = baris.split(/[\s|;:()[\]]+/).map((x) => x.trim()).filter(Boolean);
    for (let i = 0; i < tok.length; i++) {
      let ketemu = null;
      let lebar = 0;
      for (let n = Math.min(4, tok.length - i); n >= 1 && !ketemu; n--) {
        const kata = tok.slice(i, i + n).map(kunciSkemaCoo);
        // Tanda tanpa huruf / angka ("-") bukan bagian nama skema: "AKFTA -" bukan "AKFTA"
        if (kata.some((k) => !k)) continue;
        const kode = SKEMA_COO_ALIAS_PETA.get(kata.join(""));
        if (kode) {
          ketemu = kode;
          lebar = n;
        }
      }
      if (ketemu) {
        if (ketemu === "RCEP") {
          // Negara mitra sesudah kata RCEP di baris itu, atau di mana pun di baris itu
          const sisa = atas.slice(atas.indexOf(tok[i].toUpperCase()) + tok[i].length);
          const mitra = RCEP_MITRA_KATA.find(([re]) => re.test(sisa)) || RCEP_MITRA_KATA.find(([re]) => re.test(atas));
          ketemu = mitra ? mitra[1] : null;
        }
        tertunda = ketemu;
        sisaBaris = 2;
        i += lebar - 1;
        continue;
      }
      if (!tertunda) continue;
      if (/^(-|—|EXCL?|EXCLUDED|N\/?A)$/i.test(tok[i])) {
        tertunda = null;
        continue;
      }
      const n = angka(tok[i]);
      if (n == null) continue;
      if (!hasil.has(tertunda)) hasil.set(tertunda, n);
      tertunda = null;
    }
    if (tertunda && --sisaBaris < 0) tertunda = null;
  });
  return hasil;
}

/* HALAMAN INSW SEKARANG (sejak 2026): satu blok per perjanjian --
     ICACEPA (Indonesia–Canada Comprehensive Economic Partnership ...)
     Regulasi PMK Nomor 83 Tahun 2026
     Mulai Berlaku : 2026-12-01
     2026 : 4.6% (01 Desember 2026 s/d 31 Desember 2026)
     2027 : 4.3%
     * Tarif tahun berikutnya sesuai PMK yang berlaku
   Yang diambil: tarif yang berlaku pada `hari`; yang mulai sesudahnya
   ikut sebagai jadwalnya. "Baca Peraturan" = tarifnya di lampiran PMK,
   tidak ditebak. BM umum (BM MFN) & HS Code di halaman itu ikut terbaca.
   Bentuk lain (tabel lama, ketikan) lewat bacaTempelTarifPreferensi.
   Hasil: { tarif: Map(kode -> %), jadwal: Map(kode -> [{ tarif, sejak }]),
   mfn, hs: [kode 8 angka] }. */
const INSW_BULAN = ["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGU", "SEP", "OKT", "NOV", "DES"];
const INSW_RE_TARIF = /^(?:TAHUN\s+)?(20\d\d|TARIF SAAT INI)\s*:\s*(?:(\d{1,3}(?:[.,]\d+)?)\s*%|BACA PERATURAN)(?:\s*\(\s*(\d{1,2})\s+([A-Z]{3})[A-Z]*\s+(20\d\d))?/;
function skemaBarisInsw(baris) {
  const nama = baris.split("(")[0].trim();
  if (!nama || nama.length > 26 || /[:%]/.test(nama)) return "";
  if (/^RCEP\b/.test(nama)) {
    const mitra = RCEP_MITRA_KATA.find(([re]) => re.test(nama.slice(4)));
    return mitra ? mitra[1] : "";
  }
  return SKEMA_COO_ALIAS_PETA.get(kunciSkemaCoo(nama)) || "";
}
function bacaTempelInsw(teks, hari) {
  const isi = String(teks == null ? "" : teks).replace(/\u00a0/g, " ");
  const hasil = { tarif: new Map(), jadwal: new Map(), mfn: null, hs: [...new Set(isi.match(/\b\d{8}\b/g) || [])] };
  if (!/(?:20\d\d|TARIF SAAT INI)\s*:\s*(?:\d{1,3}(?:[.,]\d+)?\s*%|BACA PERATURAN)/i.test(isi)) {
    hasil.tarif = bacaTempelTarifPreferensi(isi);
    return hasil;
  }
  const tanggal = hari || todayISO();
  const semua = new Map(); // skema -> [{ sejak, tarif }]
  let skema = "";
  let tungguMfn = 0;
  isi
    .toUpperCase()
    // Tempelan sebaris: tiap bagian blok jadi baris sendiri
    .replace(/\s+(?=REGULASI\b|MULAI BERLAKU\b|TAHUN\s+20\d\d\s*:|TARIF SAAT INI\s*:|\*\s*TARIF TAHUN)/g, "\n")
    .replace(/(YANG BERLAKU)\s+/g, "$1\n")
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean)
    .forEach((baris) => {
      if (/^BM MFN\b/.test(baris)) tungguMfn = 4;
      if (tungguMfn > 0) {
        const n = /(\d{1,3}(?:[.,]\d+)?)\s*%/.exec(baris);
        if (n) hasil.mfn = angkaTarifPersen(n[1]);
        tungguMfn = n ? 0 : tungguMfn - 1;
        if (n) return;
      }
      const kepala = skemaBarisInsw(baris);
      if (kepala) {
        skema = kepala;
        return;
      }
      const m = skema && INSW_RE_TARIF.exec(baris);
      if (!m || m[2] == null) return;
      const bulan = m[4] ? INSW_BULAN.indexOf(m[4]) + 1 : 0;
      const sejak = bulan ? `${m[5]}-${String(bulan).padStart(2, "0")}-${m[3].padStart(2, "0")}` : /^\d/.test(m[1]) ? `${m[1]}-${/^RCEP/.test(skema) ? "04" : "01"}-01` : "2000-01-01";
      if (!semua.has(skema)) semua.set(skema, []);
      semua.get(skema).push({ sejak, tarif: angkaTarifPersen(m[2]) });
    });
  semua.forEach((daftar, kode) => {
    const urut = daftar.filter((x) => x.tarif != null).sort((a, b) => a.sejak.localeCompare(b.sejak));
    const kini = urut.filter((x) => x.sejak <= tanggal).pop();
    if (!kini) return;
    hasil.tarif.set(kode, kini.tarif);
    const nanti = urut.filter((x) => x.sejak > tanggal && x.tarif !== kini.tarif);
    if (nanti.length) hasil.jadwal.set(kode, [kini].concat(nanti));
  });
  return hasil;
}

/* ------------------------------------------------------------------
   TAB "TARIF COO" DI KOTAK TAMBAH / UBAH HS CODE (hscode-view.js)

   Satu kotak isian per jenis COO (SKEMA_COO): angka = tarif BM HS ini bila
   barangnya memakai COO itu, kosong = belum diketahui. Di bawahnya: negara
   mitranya & BM-nya turun dari berapa ke berapa. Tarifnya milik HS
   Code-nya, jadi berlaku untuk semua barang ber-HS itu; kotaknya mengikuti
   HS Code & Tarif BM yang sedang diketik di tab Detail. HS yang ada di
   tarif bawaan INSW (core/tarif-preferensi-data.js) langsung terisi. Yang
   lain: diketik, atau tempel seluruh halaman Detail INSW (bacaTempelInsw)
   -- HS Code & Tarif BM yang masih kosong ikut terisi dari halaman itu.
   Simpan: upsert yang berubah, hapus yang dikosongkan -- sumber "insw"
   untuk angka hasil tempelan yang tidak diubah lagi (jadwal tarif
   berikutnya ikut di `keterangan`), selain itu "manual"; tanggal dicek =
   hari ini. Hanya peran yang boleh mengubah data (RLS: EXIM).
------------------------------------------------------------------ */
const INSW_INTR = "https://insw.go.id/intr";
const formatHsTitik = (hs) => {
  const d = kunciHsTarif(hs);
  return d.length === 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}` : d;
};

async function bukaInswHs(hs) {
  const kode = kunciHsTarif(hs);
  try {
    if (kode && navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(kode);
  } catch (e) {
    /* Papan klip ditolak peramban: INSW tetap dibuka */
  }
  window.open(INSW_INTR, "_blank", "noopener");
  if (kode) showToast(tt(`HS Code ${kode} disalin. Tempel di kotak cari INSW, lalu buka Detail Komoditas → Tarif Preferensi.`, `HS Code ${kode} copied. Paste it into the INSW search box, then open Detail Komoditas → Tarif Preferensi.`), "dark");
}

// BM umum (MFN) sebuah HS: Tarif BM di Database HS Code, selain itu yang tercatat dari INSW
function bmUmumHs(hs) {
  const n = petaTarifHs().get(kunciHsTarif(hs));
  return n == null ? bmUmumAcuan(hs) : n;
}

/* Keterangan satu jenis COO: "BM 5% → 0%", "tidak turun", atau kenapa
   tarifnya kosong. */
function ketTarifPref(hs, skema, tarif, bmUmum) {
  if (tarif != null) {
    if (bmUmum == null) return `${tt("BM", "Duty")} ${fmtTarif(tarif)}`;
    return tarif < bmUmum ? `${tt("BM", "Duty")} ${fmtTarif(bmUmum)} → ${fmtTarif(tarif)}`.replace(/ /g, "\u00a0") : tt("BM tidak turun", "No lower duty");
  }
  if (bmUmum === 0) return tt("BM umum sudah 0%", "General duty is already 0%");
  const a = tarifAcuanInsw(hs, skema, todayISO());
  if (a && a.ket === "peraturan") return tt("lihat lampiran PMK-nya", "see the PMK annex");
  return a && a.ket === "tidak-ada" ? tt("tanpa tarif khusus", "no special rate") : tt("belum diketahui", "not known yet");
}

// Isiannya untuk showPrompt; angka & keterangannya diisi pasangTabTarifCoo
function isianTarifCooHs() {
  return [
    { key: "tarifCooKet", tab: "tarif", type: "teks" },
    {
      key: "tempel",
      tab: "tarif",
      type: "textarea",
      rows: 1,
      label: tt("Tempel dari INSW", "Paste from INSW"),
      aksi: { label: tt("Buka INSW", "Open INSW"), icon: "bi-box-arrow-up-right", onClick: () => bukaInswHs(document.getElementById("prompt_kode").value) },
      placeholder: tt("Buka Detail HS ini di INSW, salin seluruh halamannya (Ctrl+A lalu Ctrl+C), tempel di sini.", "Open the Detail of this HS on INSW, copy the whole page (Ctrl+A, then Ctrl+C) and paste it here."),
      hint: tt("Semua tarifnya terisi sekaligus.", "All the rates are entered at once."),
    },
    ...SKEMA_COO.map((s) => ({ key: "t_" + s.kode, tab: "tarif", label: labelSkemaCoo(s.kode), placeholder: "—", inputmode: "decimal", lebar: "sepertiga", hint: tt(s.mitra[0], s.mitra[1]) })),
  ];
}

/* Dipanggil sesudah showPrompt. Kotak yang sudah diubah / ditempel pengguna
   tidak tertimpa saat HS Code-nya diganti. Hasil: `baca(v)` -> { baru:
   Map(kode -> tarif | null) } atau { galat, isian }; `baru` null selama
   tabelnya belum bisa diisi (kotaknya terkunci). `tempelan`: Map(kode ->
   { tarif, jadwal }) untuk simpanTarifPreferensiHs. */
function pasangTabTarifCoo() {
  const el = (kunci) => document.getElementById("prompt_" + kunci);
  const panel = document.getElementById("promptPane-tarif");
  const diubah = new Set();
  const tempelan = new Map();
  let hs = "";
  let siap = false;
  const bmUmum = () => {
    const n = angkaTarifPersen(el("tarif").value);
    return n == null ? bmUmumAcuan(hs) : n;
  };
  const ketKotak = (kotak) => kotak.closest(".prompt-field").querySelector(".prompt-hint");
  const tulisKet = (s) => {
    const kotak = el("t_" + s.kode);
    ketKotak(kotak).textContent = `${tt(s.mitra[0], s.mitra[1])} · ${ketTarifPref(hs, s.kode, angkaTarifPersen(kotak.value), bmUmum())}`;
  };
  const ketPanel = (asal) => {
    if (tarifPrefKeadaan === "tanpa-tabel") return tt(`Tabel Tarif Preferensi belum ada. Jalankan ${BERKAS_MIGRASI_TARIF_PREF} di Supabase.`, `The Preferential Tariff Table does not exist yet. Run ${BERKAS_MIGRASI_TARIF_PREF} in Supabase.`);
    if (tarifPrefKeadaan === "galat") return tt("Tarifnya gagal dimuat. Tutup kotak ini, lalu buka lagi.", "The rates could not be loaded. Close this dialog, then open it again.");
    if (!siap) return tt("Memuat tarif…", "Loading rates…");
    if (hs.length !== HSCODE_MAKS_ANGKA) return tt("Isi HS Code 8 angka di tab Detail dulu, atau langsung tempel halaman INSW-nya.", "Fill in the 8-digit HS Code in the Details tab first, or paste its INSW page right away.");
    return (
      tt(`Tarif BM (%) HS ${formatHsTitik(hs)} kalau barangnya memakai COO itu. Berlaku untuk semua barang dengan HS ini. Yang kosong dihitung 0%.`, `The duty rate (%) of HS ${formatHsTitik(hs)} when the goods use that COO. It applies to every item with this HS. Empty counts as 0%.`) +
      (asal.length ? " " + tt(`Sumber: ${asal.join("; ")}.`, `Source: ${asal.join("; ")}.`) : "")
    );
  };
  // Tarif yang tercatat untuk HS Code di tab Detail
  const isi = () => {
    hs = kunciHsTarif(el("kode").value);
    const lama = new Map(tarifPreferensiHs(hs).map((r) => [skemaCooBaku(r.skema), r]));
    const asalBaris = (r) => asalTarifPrefTeks({ asal: r.sumber, dicek: r.dicek });
    SKEMA_COO.forEach((s) => {
      const r = lama.get(s.kode);
      if (!diubah.has(s.kode)) {
        el("t_" + s.kode).value = r ? formatNumberValue(angkaTarifPersen(r.tarif)) || "0" : "";
        el("t_" + s.kode).title = r ? asalBaris(r) : "";
      }
      tulisKet(s);
    });
    // Tanggal sumbernya tidak terpotong di tanda hubungnya
    el("tarifCooKet").innerHTML = escapeHtml(ketPanel([...new Set([...lama.values()].map(asalBaris).filter(Boolean))])).replace(/\d\d-\d\d-\d{4}/g, '<span class="text-nowrap">$&</span>');
  };
  const segarkan = () => {
    if (!panel.isConnected) return;
    siap = tarifPrefKeadaan === "siap";
    panel.querySelectorAll("input, textarea").forEach((x) => (x.disabled = !siap));
    isi();
  };
  const janji = tarifPrefKeadaan === "siap" ? null : tarifPrefSiap();
  segarkan();
  if (janji) janji.then(segarkan, segarkan);

  el("kode").addEventListener("input", isi);
  el("tarif").addEventListener("input", () => SKEMA_COO.forEach(tulisKet));
  SKEMA_COO.forEach((s) => {
    const kotak = el("t_" + s.kode);
    kotak.addEventListener("input", () => {
      diubah.add(s.kode);
      kotak.classList.remove("is-tempel");
      tulisKet(s);
    });
  });
  const ta = el("tempel");
  const petunjuk = ketKotak(ta).textContent;
  let ikut = []; // isian tab Detail yang tadinya kosong & terisi dari halaman itu
  ta.addEventListener("input", () => {
    const b = bacaTempelInsw(ta.value);
    const kosong = !ta.value.trim();
    if (kosong) ikut = [];
    if (!hs && b.hs.length === 1 && b.tarif.size) {
      el("kode").value = b.hs[0];
      isi();
      ikut.push("HS Code");
    }
    // Halaman HS lain yang tertempel: tidak diisikan
    const hsLain = b.hs.length && !b.hs.includes(hs) ? b.hs[0] : "";
    if (!hsLain && b.mfn != null && !el("tarif").value.trim()) {
      el("tarif").value = formatNumberValue(b.mfn) || "0";
      SKEMA_COO.forEach(tulisKet);
      ikut.push(tt("Tarif BM", "Duty Rate"));
    }
    if (!hsLain)
      b.tarif.forEach((n, kode) => {
        const kotak = el("t_" + kode);
        kotak.value = formatNumberValue(n) || "0";
        kotak.classList.add("is-tempel");
        diubah.add(kode);
        tempelan.set(kode, { tarif: n, jadwal: b.jadwal.get(kode) || null });
        tulisKet(SKEMA_COO_PER_KODE.get(kode));
      });
    ta.classList.toggle("is-invalid", !!hsLain || (!kosong && !b.tarif.size));
    const bm = angkaTarifPersen(el("tarif").value);
    ketKotak(ta).textContent = kosong
      ? petunjuk
      : !b.tarif.size
        ? tt("Tidak ada tarif yang terbaca. Salin seluruh halaman Detail-nya.", "No rates could be read. Copy the whole Detail page.")
        : hsLain
          ? tt(`Teks ini milik HS ${formatHsTitik(hsLain)}, sedangkan HS Code di tab Detail ${formatHsTitik(hs) || "kosong"}.`, `This text is for HS ${formatHsTitik(hsLain)}, but the HS Code in the Details tab is ${formatHsTitik(hs) || "empty"}.`)
          : (ikut.length
              ? tt(`${b.tarif.size} tarif terisi, berikut ${ikut.join(" dan ")} di tab Detail.`, `${b.tarif.size} rate(s) entered, along with the ${ikut.join(" and ")} in the Details tab.`)
              : tt(`${b.tarif.size} tarif terisi.`, `${b.tarif.size} rate(s) entered.`)) +
            (b.mfn != null && bm != null && b.mfn !== bm ? " " + tt(`Tarif BM di INSW ${fmtTarif(b.mfn)}, di tab Detail ${fmtTarif(bm)}. Periksa mana yang benar.`, `The duty rate is ${fmtTarif(b.mfn)} on INSW but ${fmtTarif(bm)} in the Details tab. Check which one is right.`) : "");
  });

  return {
    tempelan,
    baca: (v) => {
      if (!siap) return { baru: null };
      const baru = new Map();
      for (const s of SKEMA_COO) {
        const teks = String(v["t_" + s.kode] || "").trim();
        const n = teks === "" ? null : angkaTarifPersen(teks);
        if (teks !== "" && n == null) return { galat: tt(`${labelSkemaCoo(s.kode)}: tarif harus angka 0–100.`, `${labelSkemaCoo(s.kode)}: the rate must be a number from 0–100.`), isian: "t_" + s.kode };
        baru.set(s.kode, n);
      }
      return { baru };
    },
  };
}

/* Simpan tarif satu HS Code. Hasil: null = tersimpan / tidak ada yang
   berubah, selain itu galatnya untuk showPrompt. */
async function simpanTarifPreferensiHs(hsCode, baru, tempelan) {
  const hs = kunciHsTarif(hsCode);
  const lama = new Map(tarifPreferensiHs(hs).map((r) => [skemaCooBaku(r.skema), r]));
  const hari = todayISO();
  const upsert = [];
  const hapus = [];
  baru.forEach((n, kode) => {
    const r = lama.get(kode);
    if (n == null) {
      if (r && !r.bawaan) hapus.push(kode);
      return;
    }
    const tp = tempelan && tempelan.get(kode);
    const dariInsw = !!tp && tp.tarif === n;
    const keterangan = dariInsw && tp.jadwal ? teksJadwalTarif(tp.jadwal) : null;
    // Angka yang sama tidak ditulis lagi, kecuali tempelannya membawa jadwal tarif yang belum tercatat
    if (r && angkaTarifPersen(r.tarif) === n && (r.bawaan || !keterangan || r.keterangan === keterangan)) return;
    upsert.push({ hs_code: hs, skema: kode, tarif: n, sumber: dariInsw ? "insw" : "manual", dicek: hari, keterangan });
  });
  if (!upsert.length && !hapus.length) return null;
  if (upsert.length && hs.length !== HSCODE_MAKS_ANGKA) return { galat: tt("Tarif COO butuh HS Code 8 angka. Lengkapi HS Code-nya dulu.", "COO rates need an 8-digit HS Code. Complete the HS Code first."), isian: "kode" };
  if (upsert.length) {
    const { error } = await supabaseClient.from("hs_tarif_preferensi").upsert(upsert, { onConflict: "hs_code,skema" });
    if (error) {
      console.error(error);
      return tt("Tarif COO gagal disimpan. Coba lagi.", "The COO rates could not be saved. Try again.");
    }
  }
  if (hapus.length) {
    const { error } = await supabaseClient.from("hs_tarif_preferensi").delete().eq("hs_code", hs).in("skema", hapus);
    if (error) {
      console.error(error);
      return tt("Tarif COO yang dikosongkan gagal dihapus. Coba lagi.", "The cleared COO rates could not be removed. Try again.");
    }
  }
  await ambilTarifPreferensi();
  segarkanTarifPreferensiForm();
  return null;
}

/* Tarif jenis COO-nya masih perlu dilengkapi? Yang sudah dibaca dari INSW
   (bawaan / tempelan halamannya) tidak: sisanya "Baca Peraturan" atau
   memang tidak ada. Selain itu draft CEISA & ketikan mencatat satu-satu.
   HS yang BM umumnya sudah 0% juga tidak: COO tidak menurunkan apa pun. */
const TARIF_PREF_CUKUP = 12;
function tarifPrefKurang(hs) {
  if (!kunciHsTarif(hs) || bmUmumHs(hs) === 0) return false;
  const daftar = tarifPreferensiHs(hs);
  return daftar.length < TARIF_PREF_CUKUP && !daftar.some((r) => r.sumber === "insw");
}
