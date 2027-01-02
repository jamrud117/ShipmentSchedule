"use strict";

/* HALAMAN DATABASE HS CODE — semua peran boleh MEMBACA (dipakai fitur
   cari HS Code di Daftar Barang), hanya exim yang boleh menambah/
   mengubah/menghapus (lihat RLS di migration-hs-code-database.sql). */

/* HS CODE INDONESIA (BTKI) PANJANGNYA 8 ANGKA.

   Titik hanya pemisah baca ("6404.19.00"), jadi yang dihitung
   ANGKANYA saja. Ketikan yang melebihi 8 angka dipotong saat itu juga
   -- bukan ditolak saat Simpan, supaya kelebihannya ketahuan sebelum
   seluruh kodenya terlanjur diketik. */
const HSCODE_MAKS_ANGKA = 8;

function batasiHsCode(teks) {
  let angka = 0;
  let hasil = "";
  for (const c of String(teks == null ? "" : teks)) {
    if (c >= "0" && c <= "9") {
      if (angka >= HSCODE_MAKS_ANGKA) continue;
      angka++;
      hasil += c;
    } else if (c === "." && hasil) {
      // Titik ganda tidak menambah keterbacaan apa pun.
      if (!hasil.endsWith(".")) hasil += c;
    }
    // Huruf & tanda lain dibuang: HS Code tidak pernah memuatnya.
  }
  return hasil;
}

function periksaHsCode(kode) {
  const angka = (String(kode || "").match(/\d/g) || []).length;
  if (!angka) return tt("HS Code harus diisi.", "HS Code is required.");
  if (angka > HSCODE_MAKS_ANGKA) return tt("HS Code paling banyak 8 angka.", "HS Code can have at most 8 digits.");
  return null;
}

let hsCodeRows = [];
/* Naik tiap isi database berubah (dimuat, ditambah, diubah, dihapus) --
   peta lartas per HS (core/lartas.js) disusun ulang hanya saat itu. */
let versiHsCode = 0;

/* ------------------------------------------------------------------
   PEMBERITAHUAN ANTAR-TAB

   HS Code kerap diisi sambil mengisi jadwal: satu tab untuk jadwal,
   satu tab untuk menambah kodenya. Dua tab itu TIDAK berbagi memori --
   `hsCodeRows` milik masing-masing halaman -- jadi kode yang baru
   ditambah di tab sebelah tidak akan pernah muncul di tombol cari HS
   Code sampai halamannya dimuat ulang.

   localStorage adalah satu-satunya kabar yang lewat antar tab tanpa
   tambahan apa pun: penulisnya menyetel penanda, tab lain menerima
   event `storage`. Yang dikirim cuma cap waktu -- isi datanya tetap
   diambil dari database, supaya tab penerima tidak pernah menampilkan
   salinan yang sudah basi.
------------------------------------------------------------------ */
const HSCODE_SINYAL = "exim.hscodeBerubah";

function siarkanHsCodeBerubah() {
  try {
    localStorage.setItem(HSCODE_SINYAL, String(Date.now()));
  } catch (e) {
    /* Penyimpanan bisa dimatikan peramban. Tab ini tetap benar;
       yang hilang cuma kabar ke tab sebelah. */
  }
}

/* Seluruh kolom ("*"), bukan daftar tetap: kolom lartas baru ada
   sesudah migration-lampiran-lartas-kebutuhan.sql, dan meminta kolom
   yang belum ada menggagalkan seluruh muatnya.

   Permintaan yang sedang berjalan DIPAKAI BERSAMA: membuka aplikasi
   langsung di halaman HS Code meminta daftarnya tiga kali dalam sekejap
   (halaman ini dua kali, tanda lartas papan sekali). `segar`: minta baru
   -- ada kabar perubahan dari luar, jawaban yang ditunggu sudah basi. */
let hsCodeJanji = null;
function ambilHsCodes(segar) {
  if (hsCodeJanji && !segar) return hsCodeJanji;
  const janji = (async () => {
    for (;;) {
      const versi = versiHsCode;
      // Per halaman: lewat dari 1000 HS Code tidak terpotong diam-diam (ambilSemuaBaris, api.js)
      const { data, error } = await ambilSemuaBaris((opsi) =>
        supabaseClient.from("hs_code_master").select("*", opsi).order("item_name", { ascending: true }).order("id", { ascending: true }),
      );
      // Sudah disusul permintaan yang lebih baru: jawaban itu yang dipakai
      if (hsCodeJanji !== janji) return hsCodeJanji || hsCodeRows;
      if (error) throw error;
      // Ada yang disimpan dari sini selagi menunggu: diminta sekali lagi
      if (versiHsCode !== versi) continue;
      hsCodeRows = data || [];
      versiHsCode++;
      return hsCodeRows;
    }
  })();
  hsCodeJanji = janji;
  const selesai = () => {
    if (hsCodeJanji === janji) hsCodeJanji = null;
  };
  janji.then(selesai, selesai);
  return janji;
}

/* LARTAS PER HS CODE (core/lartas.js): PI, LS & SNI yang wajib untuk HS
   ini -- tiap dokumen satu dropdown: tidak wajib, hanya barang bukan baru
   (bawaan PI & LS: kebanyakan untuk BMTB), atau selalu. Kolom `lartas`
   (text[]) dari migration-lampiran-lartas-kebutuhan.sql; database yang belum
   dimigrasi menolak kolomnya -> disimpan tanpa lartas, pengguna diberi tahu
   berkas migrasinya. */
function isianLartasHs(nilai) {
  const milik = new Map(bacaLartas(nilai).map((k) => [k.kode, k.selalu ? "selalu" : "bekas"]));
  const tidak = { value: "tidak", label: tt("Tidak Wajib", "Not Required") };
  return [
    {
      key: "lartas", type: "judul", label: tt("Dokumen wajib (lartas) untuk HS ini", "Documents required for this HS (lartas)"),
      ck: [
        tt("Jadwal Import berisi barang ber-HS ini diberi lencana \"PI / LS belum ada\" sampai nomor dokumennya diisi. Pilih kapan dokumennya wajib:",
          "Import schedules with items under this HS carry a \"Missing PI / LS\" badge until the document number is filled in. Choose when the document is required:"),
        ckDaftar([
          tt("<b>Bukan Baru Saja</b>: hanya kalau barangnya berkondisi Bukan Baru (BMTB) di Daftar Barang jadwalnya.",
            "<b>Not New Only</b>: only when the item is marked Not New (BMTB) in the schedule's Item List."),
          tt("<b>Selalu</b>: wajib untuk semua kondisi barang, baru maupun bukan baru.", "<b>Always</b>: required for every item, new or not new."),
        ]),
        ckCatatan(tt("Barang bekas (Bukan Baru) selalu butuh PI, walau HS Code-nya tidak ditandai di sini.", "Used goods (Not New) always need a PI, even when their HS Code is not flagged here.")),
      ],
    },
  ].concat(LARTAS_KODE.map((k) => ({
    key: "lartas" + k,
    label: LARTAS_INFO[k].singkat || LARTAS_INFO[k].nama,
    type: "select",
    value: milik.get(k) || "tidak",
    lebar: "sepertiga",
    options: k === "SNI" ? [tidak, { value: "selalu", label: tt("Wajib", "Required") }]
      : [tidak, { value: "bekas", label: tt("Bukan Baru Saja", "Not New Only") }, { value: "selalu", label: tt("Selalu", "Always") }],
  })));
}
const lartasDariIsian = (v) => tulisLartas(LARTAS_KODE.map((k) => ({ kode: k, pilih: v["lartas" + k] })).filter((x) => x.pilih !== "tidak").map((x) => ({ kode: x.kode, selalu: x.pilih === "selalu" })));
/* Kolom opsional hs_code_master yang mungkin belum dimigrasi: lartas
   (migration-lampiran-lartas-kebutuhan.sql), tarif_bm
   (migration-hs-tarif-bm.sql, tarif-hs.js) & coo (migration-hs-coo.sql). Ditolak karena kolomnya
   belum ada -> disimpan ulang tanpa kolom itu, dan pengguna diberi tahu
   berkas migrasinya. Hasil: { data, error, lartasDitinggal, tarifDitinggal, cooDitinggal }. */
async function simpanHsDenganLartas(kirim, row) {
  let hasil = await kirim(row);
  const ditinggal = {};
  for (let i = 0; i < 4 && hasil.error; i++) {
    const kolom = kolomBelumDikenal(hasil.error, ["lartas", "tarif_bm", "coo", "goods_category"].filter((k) => k in row));
    if (!kolom) break;
    ditinggal[kolom] = row[kolom];
    delete row[kolom];
    hasil = await kirim(row);
  }
  if (hasil.error) return hasil;
  if ("lartas" in ditinggal && (ditinggal.lartas || []).length) {
    showToast(
      tt(`HS Code tersimpan, tetapi tanda lartasnya belum. Jalankan ${BERKAS_MIGRASI_LAMPIRAN} di Supabase, lalu simpan lagi.`,
        `HS Code saved, but its restriction flags were not. Run ${BERKAS_MIGRASI_LAMPIRAN} in Supabase, then save again.`),
      "warning",
    );
    hasil.lartasDitinggal = true;
  }
  if ("tarif_bm" in ditinggal && ditinggal.tarif_bm != null) {
    showToast(
      tt(`HS Code tersimpan, tetapi Tarif BM-nya belum. Jalankan ${BERKAS_MIGRASI_TARIF_HS} di Supabase, lalu simpan lagi.`,
        `HS Code saved, but its duty rate was not. Run ${BERKAS_MIGRASI_TARIF_HS} in Supabase, then save again.`),
      "warning",
    );
    hasil.tarifDitinggal = true;
  }
  if ("coo" in ditinggal && ditinggal.coo) {
    showToast(
      tt(`HS Code tersimpan, tetapi COO-nya belum. Jalankan ${BERKAS_MIGRASI_COO_HS} di Supabase, lalu simpan lagi.`,
        `HS Code saved, but its COO was not. Run ${BERKAS_MIGRASI_COO_HS} in Supabase, then save again.`),
      "warning",
    );
    hasil.cooDitinggal = true;
  }
  if ("goods_category" in ditinggal && ditinggal.goods_category) {
    showToast(
      tt(`HS Code tersimpan, tetapi Goods Category-nya belum. Jalankan ${BERKAS_MIGRASI_KATEGORI_HS} di Supabase, lalu simpan lagi.`,
        `HS Code saved, but its Goods Category was not. Run ${BERKAS_MIGRASI_KATEGORI_HS} in Supabase, then save again.`),
      "warning",
    );
    hasil.kategoriDitinggal = true;
  }
  return hasil;
}

// Isian Tarif BM (%) di kotak Tambah / Ubah HS Code
function isianTarifHs(nilai) {
  const n = angkaTarifPersen(nilai);
  return {
    key: "tarif",
    label: tt("Tarif BM (%)", "Duty rate (%)"),
    ck: tt("Boleh kosong. Kalau diisi, Tarif BM barang ber-HS ini terisi sendiri di Daftar Barang.", "May stay empty. If set, items with this HS get this BM Rate in the Item List."),
    placeholder: tt("mis. 5", "e.g. 5"),
    value: n == null ? "" : String(n),
    inputmode: "decimal",
    lebar: "sepertiga",
  };
}
// Kosong = null; selain angka 0-100 = pesan galat
function bacaTarifHs(teks) {
  const t2 = String(teks == null ? "" : teks).trim();
  if (!t2) return { nilai: null };
  const n = angkaTarifPersen(t2);
  return n == null ? { galat: tt("Tarif BM harus angka 0–100.", "The duty rate must be a number from 0–100.") } : { nilai: n };
}
const teksTarifHs = (v) => {
  const n = angkaTarifPersen(v);
  return n == null ? "\u2014" : `${formatNumberValue(n) || "0"}%`;
};
/* COO PER HS CODE -- apakah Certificate of Origin (SKA / form FTA) bisa
   terbit untuk barang ber-HS ini: "bisa" = Applicable, "na" = N/A (istilah
   yang sama di kedua bahasa, cetakan & Excel -- 23 Des 2026); kosong =
   belum diisi. Kolom `coo` dari migration-hs-coo.sql
   -- database yang belum dimigrasi menyimpan HS Code-nya tanpa COO dan
   pengguna diberi tahu berkas migrasinya (simpanHsDenganLartas). Ikut
   dicetak & diunduh (hscode-print.js). */
const BERKAS_MIGRASI_COO_HS = "migration-hs-coo.sql";
const HS_COO = { bisa: "Applicable", na: "N/A" };
const cooHs = (v) => {
  const k = String(v == null ? "" : v).trim().toLowerCase();
  return HS_COO[k] ? k : "";
};
const labelCooHs = (v) => HS_COO[cooHs(v)] || "";
function isianCooHs(nilai) {
  return {
    key: "coo",
    label: "COO",
    ck: tt("Bisa tidaknya barang ber-HS ini memakai COO. Tarif tiap jenis COO ada di tab Tarif COO.", "Whether items with this HS can use a COO. The rate of each COO type is in the COO Rates tab."),
    type: "select",
    value: cooHs(nilai),
    lebar: "sepertiga",
    placeholder: tt("Pilih…", "Select…"),
    options: Object.keys(HS_COO).map((k) => ({ value: k, label: HS_COO[k] })),
  };
}
/* GOODS CATEGORY PER HS CODE (23 Des 2026): Jenis Barang yang otomatis
   dipasang ke barang ber-HS ini di Daftar Barang (features/jenis-hs.js).
   Kolom goods_category, migration-hs-goods-category.sql. */
const BERKAS_MIGRASI_KATEGORI_HS = "migration-hs-goods-category.sql";
const kategoriHs = (v) => {
  const j = normalisasiJenisBarang(v);
  return JENIS_OPTIONS.includes(j) ? j : "";
};
function isianKategoriHs(nilai) {
  return {
    key: "kategori",
    label: "Goods Category",
    ck: tt("Boleh kosong. Kalau diisi, Goods Category barang ber-HS ini terisi sendiri di Daftar Barang.", "May stay empty. If set, items with this HS get this Goods Category in the Item List."),
    type: "select",
    value: kategoriHs(nilai),
    lebar: "sepertiga",
    options: [{ value: "", label: tt("Belum diisi", "Not set") }].concat(JENIS_OPTIONS.map((k) => ({ value: k, label: labelJenisBarang(k) }))),
  };
}
function chipCooHs(v) {
  const k = cooHs(v);
  if (!k) return "\u2014";
  return `<span class="hs-coo hs-coo--${k}">${HS_COO[k]}</span>`;
}

// Lencananya cukup "PI", "LS", "SNI" (permintaan pengguna); kapan wajibnya ada di keterangan mengambang
function chipLartasHtml(lartas) {
  const kapan = (kode, selalu) => (selalu ? tt("wajib untuk semua kondisi barang", "required for every item") : tt("wajib untuk barang bukan baru", "required for items that are not new"));
  return bacaLartas(lartas).map(({ kode, selalu }) =>
    `<span class="lartas-chip lartas-chip--${kode.toLowerCase()}" title="${escapeAttr(`${LARTAS_INFO[kode].nama}: ${kapan(kode, selalu)}`)}">${kode}</span>`).join("") || "\u2014";
}

/* ulang: tombol Muat Ulang -- daftarnya dikosongkan dulu. Selain itu yang
   pernah dimuat langsung tampil dan disegarkan di tempat, jadi pulang ke
   halaman ini (ui/jejak.js) mendarat di posisi gulirnya. */
async function loadHsCodes({ ulang = false } = {}) {
  const box = $("#hsCodeList");
  if (versiHsCode && !ulang) renderHsCodes();
  else if (box) box.innerHTML = `<div class="panel-empty"><i class="bi bi-hourglass"></i> ${t("hscode.loading")}</div>`;

  try {
    await ambilHsCodes();
  } catch (error) {
    console.error(error);
    if (box) {
      box.innerHTML = `
        <div class="panel-empty">
          <i class="bi bi-exclamation-triangle"></i>
          ${t("hscode.loadFail")}
        </div>`;
    }
    return;
  }
  renderHsCodes();
  // Foto barangnya menyusul: modul tunda (hs-foto.js), mengisi kolom Foto di tempat
  if (typeof hsFotoMuat === "function") hsFotoMuat();
  else muatModulTunda().then(() => hsFotoMuat(), modulTundaGagal);
  // Tarif per jenis COO (saringan "Tarif COO belum lengkap" & tab Tarif COO) -- dimuat sekali, lalu digambar ulang
  if (typeof tarifPrefSiap === "function" && tarifPrefKeadaan !== "siap")
    tarifPrefSiap().then((ok) => {
      if (ok && $("#hsCodeList")) renderHsCodes();
    });
}

/* Memuat ulang TANPA mengosongkan layar dulu.

   Dipakai saat daftarnya disegarkan di latar (tombol cari HS Code
   dibuka, atau tab sebelah memberi kabar). Memanggil loadHsCodes() di
   situ akan menampilkan "Memuat…" menggantikan daftar yang sebenarnya
   masih benar -- berkedip tanpa alasan. */
async function segarkanHsCodeDiam() {
  try {
    await ambilHsCodes(true);
  } catch (e) {
    console.error(e);
    return false;
  }
  if ($("#hsCodeList")) renderHsCodes();
  // Pengguna lain bisa menambah / melepas fotonya
  if (document.documentElement.dataset.halaman === "hscode" && typeof hsFotoMuat === "function") hsFotoMuat(true);
  return true;
}

/* Database HS Code berubah di luar tab ini -- tab sebelah (storage) atau
   pengguna lain (pembaruan realtime, js/data/realtime.js). Daftar yang
   pernah dimuat disegarkan diam-diam; popover cari HS Code yang sedang
   terbuka ikut, dan tanda lartas di papan dihitung ulang. Tab yang belum
   pernah memuatnya tidak perlu apa-apa: memuatnya nanti sudah terbaru. */
function segarkanHsCodeDariLuar() {
  if (!versiHsCode) return Promise.resolve(false);
  return segarkanHsCodeDiam().then((ok) => {
    if (!ok) return false;
    if (typeof saringHscodeLookup === "function") {
      const pop = $("#hscodeLookupPop");
      if (pop && !pop.classList.contains("d-none")) saringHscodeLookup();
    }
    if (document.documentElement.dataset.halaman === "schedule" && typeof render === "function") render();
    return true;
  });
}
window.addEventListener("storage", (e) => {
  if (e.key !== HSCODE_SINYAL) return;
  segarkanHsCodeDariLuar();
});
let hsRtTunda = null;
if (typeof realtimeDaftar === "function") {
  realtimeDaftar("hs_code_master", () => {
    clearTimeout(hsRtTunda);
    hsRtTunda = setTimeout(segarkanHsCodeDariLuar, RT_JEDA.umum);
  });
}

/* Halaman yang sedang dilihat. Dijepit ke jumlah halaman yang benar
   di setiap render -- menghapus baris terakhir di halaman terakhir
   mengurangi jumlah halaman, dan tanpa penjepitan layarnya jadi kosong
   padahal datanya masih ada. */
let hsCodePage = 1;
let hsCodePageSize = 10;

/* PENCARIAN HS CODE -- satu aturan untuk halaman ini dan tombol cari di
   Daftar Barang (hscode-lookup.js).

   ANGKA dicari di HS Code dengan tanda baca diabaikan: "84", "8471",
   "8471.30", "8471 30 20" semua menemukan 8471.30.20, tersimpan bertitik
   maupun tidak. Yang AWALNYA sama didahulukan -- HS Code berjenjang (84
   bab, 8471 pos, 8471.30 subpos); mulai 4 angka, potongan di tengah kode
   ikut ditemukan. Angka di nama barang ("225/45R17") juga.
   Ketikan berhuruf dicari di nama barang per kata ("side plate 225");
   kata berupa angka boleh cocok dengan HS Code-nya ("plate 8708").

   Hasil: 0 = tidak cocok; makin besar makin cocok. */
const angkaHs = (v) => String(v == null ? "" : v).replace(/\D/g, "");
function nilaiCariHs(r, teks) {
  const q = String(teks == null ? "" : teks).trim().toLowerCase();
  if (!q) return 1;
  const nama = String(r.item_name || "").toLowerCase();
  const kode = angkaHs(r.hs_code);
  if (/^[\d\s.\-/]+$/.test(q)) {
    const d = angkaHs(q);
    if (kode.startsWith(d)) return 4;
    if (nama.includes(q)) return 2;
    return d.length >= 4 && kode.includes(d) ? 1 : 0;
  }
  const kata = q.split(/\s+/);
  const cocok = kata.every((k) => nama.includes(k) || (/^[\d.\-/]+$/.test(k) && kode.startsWith(angkaHs(k))));
  if (!cocok) return 0;
  return nama.startsWith(q) ? 3 : 2;
}

/* SARINGAN: tiga dropdown (24 Des 2026) -- Goods Category, lartas (PI, LS,
   SNI yang dibutuhkan; gabungannya, mis. PI + LS, bila ada datanya) & COO
   (Applicable, N/A; untuk yang boleh mengubah data juga HS yang tarif
   COO-nya belum lengkap). Berlaku bersama kotak cari untuk tabel, cetak &
   Excel. */
const HS_KOSONG = "-"; // kategori / COO belum diisi, tanpa lartas
const hsSaring = { kategori: "", lartas: "", coo: "" };
const hsAdaSaring = () => !!(hsSaring.kategori || hsSaring.lartas || hsSaring.coo);
const kodeLartasHs = (r) => bacaLartas(r.lartas).map((k) => k.kode);
// Semua pilihan sebuah dropdown yang cocok dengan baris r
const HS_SARING_NILAI = {
  kategori: (r) => [kategoriHs(r.goods_category) || HS_KOSONG],
  // PI + LS: "PI", "PI+LS" & "LS"
  lartas: (r) => {
    const semua = kodeLartasHs(r).reduce((ada, k) => [...ada, ...ada.map((x) => `${x}+${k}`), k], []);
    return semua.length ? semua : [HS_KOSONG];
  },
  coo: (r) => [cooHs(r.coo) || HS_KOSONG, ...(tarifPrefKurang(r.hs_code) ? ["kurang"] : [])],
};
// `lewati` = dropdown yang sedang dihitung jumlahnya, jadi tidak ikut menyaring dirinya sendiri
const lolosSaringHs = (r, lewati) => Object.keys(hsSaring).every((s) => s === lewati || !hsSaring[s] || HS_SARING_NILAI[s](r).includes(hsSaring[s]));

function renderHsSaring() {
  const el = $("#hsSaring");
  if (!el) return;
  el.hidden = !hsCodeRows.length;
  if (el.hidden) return;
  const q = ($("#hsCodeSearch") || {}).value;
  const cari = hsCodeRows.filter((r) => nilaiCariHs(r, q) > 0);
  const gabungan = [...new Set(hsCodeRows.map((r) => kodeLartasHs(r).join("+")).filter((k) => k.includes("+")))].sort();
  // [nilai, teks, selalu tampil] -- sisanya hanya bila ada datanya
  const dropdown = (saring, id, judul, semua, pilihan) => {
    const nilai = HS_SARING_NILAI[saring];
    const ada = new Set(hsCodeRows.flatMap((r) => nilai(r)));
    const jumlah = new Map();
    cari.forEach((r) => lolosSaringHs(r, saring) && nilai(r).forEach((k) => jumlah.set(k, (jumlah.get(k) || 0) + 1)));
    const isi = pilihan
      .filter(([k, , selalu]) => selalu || k === hsSaring[saring] || ada.has(k))
      .map(([k, teks]) => {
        const n = jumlah.get(k) || 0;
        const aktif = k === hsSaring[saring];
        return `<option value="${escapeAttr(k)}"${aktif ? " selected" : ""}${n || aktif ? "" : " disabled"}>${escapeHtml(teks)} (${n})</option>`;
      });
    return `<select id="${id}" class="control-select" data-hs-saring="${saring}" aria-label="${escapeAttr(judul)}"><option value="">${escapeHtml(semua)}</option>${isi.join("")}</select>`;
  };
  const fokus = document.activeElement && el.contains(document.activeElement) ? document.activeElement.id : "";
  el.innerHTML =
    dropdown("kategori", "hsSaringKategori", tt("Saring menurut Goods Category", "Filter by Goods Category"), tt("Semua Goods Category", "All Goods Categories"),
      JENIS_OPTIONS.map((k) => [k, labelJenisBarang(k)]).concat([[HS_KOSONG, tt("Belum diisi", "Not set")]])) +
    dropdown("lartas", "hsSaringLartas", tt("Saring menurut dokumen yang dibutuhkan", "Filter by required document"), tt("Semua Lartas", "All Restrictions"),
      LARTAS_KODE.map((k) => [k, tt(`Butuh ${k}`, `Requires ${k}`), true])
        .concat(gabungan.map((k) => [k, tt(`Butuh ${k.replace(/\+/g, " + ")}`, `Requires ${k.replace(/\+/g, " + ")}`)]))
        .concat([[HS_KOSONG, tt("Tanpa Lartas", "No Restrictions")]])) +
    dropdown("coo", "hsSaringCoo", tt("Saring menurut COO", "Filter by COO"), tt("Semua COO", "All COO"),
      Object.keys(HS_COO).map((k) => [k, HS_COO[k], true])
        .concat([[HS_KOSONG, tt("Belum diisi", "Not set")]])
        .concat(canEdit() || hsSaring.coo === "kurang" ? [["kurang", tt("Tarif COO belum lengkap", "COO rates incomplete")]] : [])) +
    (hsAdaSaring() ? `<button type="button" class="btn-quiet hs-saring-hapus" id="hsSaringHapus"><i class="bi bi-x-lg" aria-hidden="true"></i> ${escapeHtml(tt("Hapus Filter", "Clear Filters"))}</button>` : "");
  if (fokus) ($("#" + fokus) || $("#hsSaringKategori")).focus();
}
function pakaiHsSaring(pilihan) {
  Object.assign(hsSaring, pilihan);
  hsCodePage = 1;
  renderHsCodes();
}
const hsSaringEl = $("#hsSaring");
if (hsSaringEl) {
  hsSaringEl.addEventListener("change", (e) => {
    if (e.target.dataset.hsSaring) pakaiHsSaring({ [e.target.dataset.hsSaring]: e.target.value });
  });
  hsSaringEl.addEventListener("click", (e) => {
    if (e.target.closest("#hsSaringHapus")) pakaiHsSaring({ kategori: "", lartas: "", coo: "" });
  });
}

/* Baris yang tampil menurut kotak cari & saringannya, selalu A-Z menurut
   Nama Barang. Tidak ada pilihan urutan: daftar ini dipakai untuk MENCARI
   satu barang, dan abjad satu-satunya urutan yang bisa ditebak tanpa
   membacanya dulu. Tabel, cetak & Excel (hscode-print.js) memakai daftar
   yang sama. */
function hsCodeTampil() {
  const q = ($("#hsCodeSearch") || {}).value || "";
  const banding = pembandingTeks("id", { sensitivity: "base" });
  return hsCodeRows
    .filter((r) => nilaiCariHs(r, q) > 0 && lolosSaringHs(r))
    .sort((a, b) => banding(String(a.item_name || ""), String(b.item_name || "")));
}

function renderHsCodes() {
  const box = $("#hsCodeList");
  if (!box) return;
  const terurut = hsCodeTampil();

  const totalEl = $("#hsCodeCount");
  if (totalEl) totalEl.textContent = hsCodeRows.length;
  renderHsSaring();

  if (!terurut.length) {
    box.innerHTML = hsCodeRows.length
      ? `<div class="panel-empty"><i class="bi bi-search"></i> ${hsAdaSaring() ? escapeHtml(tt("Tidak ada HS Code yang cocok dengan filternya.", "No HS Code matches the filters.")) : t("hscode.empty.search")}</div>`
      : `<div class="panel-empty"><i class="bi bi-upc-scan"></i> ${t("hscode.empty.none")}</div>`;
    renderHsCodePagination(0);
    return;
  }

  const totalHalaman = Math.max(1, Math.ceil(terurut.length / hsCodePageSize));
  hsCodePage = Math.min(Math.max(1, hsCodePage), totalHalaman);
  const mulai = (hsCodePage - 1) * hsCodePageSize;
  const rows = terurut.slice(mulai, mulai + hsCodePageSize);

  renderHsCodePagination(terurut.length);

  /* TABEL selebar halaman: No (berlanjut antarhalaman), foto (diisi
     hs-foto.js), nama barang, HS Code, kategori, Tarif BM, COO (Applicable /
     N/A saja), lartas, catatan, aksi. Di ponsel tiap baris jadi kartu
     (auth.css): foto, nama & Tarif BM, lencana lartas & HS Code, dengan
     Ubah | Hapus bertulisan di dasarnya -- sisanya dibuka lewat Ubah. HS Code berupa tombol: sekali klik tersalin, siap
     ditempel ke CEISA atau Daftar Barang tanpa memilih teksnya dulu. */
  const salinJudul = escapeAttr(tt("Salin HS Code", "Copy HS Code"));
  // Belum diisi (\u2014) redup. Kartu ponsel menulis "Tanpa Lartas", bukan tanda pisah: sudut kiri bawahnya tidak kosong
  const sel = (kolom, isi) => `<td class="hs-kol-${kolom}${isi === "\u2014" ? " hs-kosong" : ""}"${kolom === "tarif" ? ` data-label="${escapeAttr(tt("Tarif BM", "Duty Rate"))}"` : ""}>${isi}</td>`;
  const tanpaLartas = `<td class="hs-kol-lartas hs-kosong"><span class="hs-strip">\u2014</span><span class="hs-tanpa-lartas">${escapeHtml(tt("Tanpa lartas", "No restrictions"))}</span></td>`;
  box.innerHTML = `
    <div class="hs-tabel-wrap">
      <table class="hs-tabel">
        <thead><tr>
          <th class="hs-kol-no">No</th>
          <th class="hs-kol-foto">${tt("Foto", "Photo")}</th>
          <th class="hs-kol-nama">${tt("Nama Barang", "Item Name")}</th>
          <th class="hs-kol-kode">HS Code</th>
          <th class="hs-kol-kategori">Goods Category</th>
          <th class="hs-kol-tarif">${tt("Tarif BM", "Duty Rate")}</th>
          <th class="hs-kol-coo">COO</th>
          <th class="hs-kol-lartas">${tt("Lartas", "Restrictions")}</th>
          <th class="hs-kol-catatan">${tt("Catatan", "Notes")}</th>
          <th class="hs-kol-aksi"><span class="visually-hidden">${escapeHtml(tt("Aksi", "Actions"))}</span></th>
        </tr></thead>
        <tbody>${rows
          .map(
            (r, i) => `
          <tr data-hscode="${r.id}">
            <td class="hs-kol-no">${mulai + i + 1}</td>
            <td class="hs-kol-foto"></td>
            <td class="hs-kol-nama"><span class="hscode-name">${escapeHtml(r.item_name)}</span></td>
            <td class="hs-kol-kode">
              <button type="button" class="hscode-code" data-salin-hs="${escapeAttr(r.hs_code)}" title="${salinJudul}"
                aria-label="${escapeAttr(tt(`Salin HS Code ${r.hs_code}`, `Copy HS Code ${r.hs_code}`))}">
                <span class="hscode-kode">${escapeHtml(r.hs_code)}</span>
                <i class="bi bi-clipboard" aria-hidden="true"></i>
              </button>
            </td>
            ${sel("kategori", kategoriHs(r.goods_category) ? escapeHtml(labelJenisBarang(kategoriHs(r.goods_category))) : "\u2014")}
            ${sel("tarif", teksTarifHs(r.tarif_bm))}
            ${sel("coo", chipCooHs(r.coo))}
            ${kodeLartasHs(r).length ? sel("lartas", chipLartasHtml(r.lartas)) : tanpaLartas}
            ${sel("catatan", r.notes ? escapeHtml(r.notes) : "\u2014")}
            <td class="hs-kol-aksi">
              <div class="hscode-actions">
                <button type="button" class="icon-btn" data-edit-hscode="${r.id}" title="${tt("Ubah", "Edit")}" aria-label="${tt("Ubah", "Edit")}">
                  <i class="bi bi-pencil" aria-hidden="true"></i><span class="hs-aksi-teks">${tt("Ubah", "Edit")}</span>
                </button>
                <button type="button" class="icon-btn danger" data-del-hscode="${r.id}" title="${tt("Hapus", "Delete")}" aria-label="${tt("Hapus", "Delete")}">
                  <i class="bi bi-trash3" aria-hidden="true"></i><span class="hs-aksi-teks">${tt("Hapus", "Delete")}</span>
                </button>
              </div>
            </td>
          </tr>`,
          )
          .join("")}</tbody>
      </table>
    </div>`;
  if (typeof hsFotoIsiSel === "function") hsFotoIsiSel();
}

/* Salin HS Code sekali klik. Cadangan execCommand untuk peramban tanpa
   Clipboard API (atau halaman yang dibuka bukan lewat https).

   Tanda berhasil di TOMBOLNYA SENDIRI -- ikon papan klip jadi centang,
   pil sesaat hijau -- bukan hanya pesan di pojok layar: mata sedang
   melihat tombol yang baru diklik, dan di ponsel pesannya mudah
   tertutup jari. */
async function salinHsCode(kode, tombol) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(kode);
    else {
      const ta = document.createElement("textarea");
      ta.value = kode;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    showToast(tt(`HS Code ${kode} disalin.`, `HS Code ${kode} copied.`), "success");
    if (tombol) {
      const ikon = tombol.querySelector("i");
      tombol.classList.add("is-tersalin");
      if (ikon) ikon.className = "bi bi-clipboard-check";
      clearTimeout(tombol._tundaSalin);
      tombol._tundaSalin = setTimeout(() => {
        tombol.classList.remove("is-tersalin");
        if (ikon) ikon.className = "bi bi-clipboard";
      }, 1500);
    }
  } catch (err) {
    showToast(tt("Gagal menyalin HS Code.", "Failed to copy the HS Code."), "danger");
  }
}
document.addEventListener("click", (e) => {
  const tombol = e.target.closest && e.target.closest("[data-salin-hs]");
  if (tombol) salinHsCode(tombol.dataset.salinHs, tombol);
});

/* ------------------------------------------------------------------
   HS CODE MENURUT NAMA BARANG

   CIPL biasanya hanya benar sampai 6 digit (kode internasional), atau
   menulis kode 10 digit negara asalnya; BTKI butuh 8 digit. Pasangan
   nama & kode yang disimpan EXIM di database ini yang melengkapinya --
   dipakai impor CIPL di form jadwal (import/dispatch.js) dan halaman
   Cek PIB/PEB (views/checker-view.js), aturan yang sama di keduanya.
------------------------------------------------------------------ */
const kunciNamaHs = (v) =>
  String(v == null ? "" : v)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();

/* Teks barang -> entri terbaik di sebuah daftar {kunci, kunciNama, kode, label}.
   `teks` = [uraian + tipe, uraian] dalam bentuk kunciNamaHs.
     3  sama persis (uraian + tipe, atau uraian saja)
     2  nama di daftar terkandung utuh di teks barang ("TYRE MOLD" di
        "TYRE MOLD TREAD ONLY ...") -- yang terpanjang menang
     1  uraian barang terkandung utuh di nama daftar (minimal dua kata)
   Beberapa entri setara dengan kode berbeda = belum pasti: dikembalikan
   sebagai kandidat, kecuali satu kode jelas paling sering. */
function cariHsMenurutNama(daftar, teks) {
  const lengkap = " " + teks[0] + " ";
  const uraian = teks[teks.length - 1];
  const uraianCukup = uraian.split(" ").length >= 2 && uraian.length >= 6;
  let terbaik = [];
  let nilai = 0;
  let panjang = 0;
  daftar.forEach((x) => {
    let n = 0;
    if (teks.includes(x.kunci) || (x.kunciNama && teks.includes(x.kunciNama))) n = 3;
    else if (x.kunci.length >= 3 && lengkap.includes(" " + x.kunci + " ")) n = 2;
    else if (uraianCukup && (" " + x.kunci + " ").includes(" " + uraian + " ")) n = 1;
    if (!n) return;
    const p = n === 2 ? x.kunci.length : 0;
    if (n > nilai || (n === nilai && p > panjang)) {
      terbaik = [x];
      nilai = n;
      panjang = p;
    } else if (n === nilai && p === panjang) terbaik.push(x);
  });
  if (!terbaik.length) return null;
  const hitung = new Map();
  terbaik.forEach((x) => hitung.set(x.kode, (hitung.get(x.kode) || 0) + 1));
  const urut = [...hitung.entries()].sort((a, b) => b[1] - a[1]);
  if (urut.length === 1 || urut[0][1] > urut[1][1] * 2) {
    const x = terbaik.find((y) => y.kode === urut[0][0]);
    return { kode: x.kode, label: x.label };
  }
  // cari: nama yang cocok -- untuk membuka pencarian HS Code dengan kata itu
  return { kandidat: urut.map((u) => u[0]).sort(), cari: terbaik[0].label };
}

/* Kata jamak sama dengan tunggalnya: SIPES = SIPE, MOLDS = MOLD -- tanpa
   menyentuh kata yang memang berakhiran SS (PRESS, GLASS). */
const lipatJamakHs = (kunci) =>
  kunci
    .split(" ")
    .map((k) => (k.length >= 4 && /[^S]S$/.test(k) ? k.slice(0, -1) : k))
    .join(" ");

/* Isi database sebagai daftar pencarian -- hanya kode 8 digit (BTKI).
   `lipat`: kunci namanya dengan kata jamak dilipat (lipatJamakHs) --
   pasangan teks barangnya harus dilipat juga. */
function daftarHsDatabase(lipat) {
  return hsCodeRows
    .map((r) => {
      const kunci = kunciNamaHs(r.item_name);
      return { kunci: lipat ? lipatJamakHs(kunci) : kunci, kunciNama: "", kode: String(r.hs_code || "").replace(/\D/g, "").slice(0, 8), label: r.item_name };
    })
    .filter((x) => x.kunci && x.kode.length === 8);
}

/* Kode 8 digit sebuah barang menurut database: {kode, label},
   {kandidat: [...], cari} bila beberapa nama setara berbeda kode, atau
   null. Dipakai impor CIPL dan HS Code otomatis saat nama barang
   diketik (hscode-lookup.js): nama di database yang termuat utuh di
   Uraian + Tipe -- "SIPE" di "SIPES BLADE 0.4T", "MASTER MODEL" di
   "MASTER MODEL 225/45R17" -- yang terpanjang menang. */
function hsDatabaseUntukBarang(uraian, tipe) {
  const teks = [kunciNamaHs(`${uraian || ""} ${tipe || ""}`), kunciNamaHs(uraian)].filter(Boolean).map(lipatJamakHs);
  if (!teks.length || !hsCodeRows.length) return null;
  return cariHsMenurutNama(daftarHsDatabase(true), teks);
}

/* Database dimuat sekali kalau belum -- tanpa menggambar halaman HS Code. */
async function hsCodeSiap() {
  if (hsCodeRows.length) return true;
  try {
    await ambilHsCodes();
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
}

/* Dipakai juga dari luar halaman ini -- tombol cari HS Code di Daftar
   Barang (item-table.js) mencari lewat array yang sama, tanpa perlu
   muat ulang dari Supabase tiap kali dibuka. Memuat sendiri kalau
   belum pernah (mis. pengguna langsung buka form tanpa pernah mampir
   ke halaman HS Code). */
async function pastikanHsCodeTermuat() {
  if (!hsCodeRows.length) await loadHsCodes();
}

/* KOTAK TAMBAH / UBAH HS CODE (r = baris yang diubah, kosong = baru), tiga
   tab: Detail (nama, HS Code, kategori, Tarif BM, COO, catatan, lartas),
   Foto (foto barangnya, hs-foto.js) & Tarif COO (tarif BM tiap jenis COO,
   tarif-hs.js). Sekali Simpan untuk ketiganya: tarif & fotonya dulu -- kalau
   gagal, HS Code-nya belum tertulis dan kotaknya tetap terbuka dengan
   pesannya. tabAwal: "foto" / "tarif" = langsung ke tab itu. */
function bukaKotakHsCode(r, tabAwal) {
  const lama = r || {};
  let tarifCoo = null;
  showPrompt({
    title: r ? tt("Ubah HS Code", "Edit HS Code") : tt("Tambah HS Code", "Add HS Code"),
    icon: r ? "bi-pencil-square" : "bi-upc-scan",
    okText: tt("Simpan", "Save"),
    tabs: [
      { id: "detail", label: tt("Detail", "Details") },
      { id: "foto", label: tt("Foto", "Photos") },
      { id: "tarif", label: tt("Tarif COO", "COO Rates"), kelas: "prompt-pane--tarif-coo" },
    ],
    tabAwal,
    fields: [
      { key: "nama", label: tt("Nama barang", "Item name"), value: lama.item_name || "", placeholder: tt("mis. Sole Material", "e.g. Sole Material"), lebar: "setengah" },
      {
        key: "kode",
        label: "HS Code",
        value: lama.hs_code || "",
        placeholder: tt("mis. 6404.19.00", "e.g. 6404.19.00"),
        lebar: "setengah",
        inputmode: "numeric",
        filter: batasiHsCode,
      },
      isianKategoriHs(lama.goods_category),
      isianTarifHs(lama.tarif_bm),
      isianCooHs(lama.coo),
      { key: "catatan", label: tt("Catatan (opsional)", "Notes (optional)"), value: lama.notes || "", placeholder: tt("mis. EVA Sole", "e.g. EVA Sole") },
      ...isianLartasHs(lama.lartas),
      { key: "foto", type: "foto", tab: "foto", label: tt("Foto barang", "Item photos"), pengelola: hsFotoPengelola(r) },
      ...isianTarifCooHs(),
    ],
    onSubmit: (v) => {
      const nama = (v.nama || "").trim();
      if (!nama) return { galat: tt("Nama barang harus diisi.", "Item name is required."), isian: "nama" };
      const galatKode = periksaHsCode(v.kode);
      if (galatKode) return { galat: galatKode, isian: "kode" };
      const tarif = bacaTarifHs(v.tarif);
      if (tarif.galat) return { galat: tarif.galat, isian: "tarif" };
      const perCoo = tarifCoo.baca(v);
      if (perCoo.galat) return perCoo;
      const kode = batasiHsCode(v.kode);
      const isi = [nama, kode, (v.catatan || "").trim(), lartasDariIsian(v), tarif.nilai, cooHs(v.coo), kategoriHs(v.kategori)];
      return (async () => {
        const galatTarif = perCoo.baru ? await simpanTarifPreferensiHs(kode, perCoo.baru, tarifCoo.tempelan) : null;
        if (galatTarif) return galatTarif;
        // Nama berkas fotonya menyebut id HS Code-nya, jadi id baris baru dibuat di sini
        const id = r ? r.id : v.foto.ada ? idAcakLampiran() : null;
        const simpanBaris = () => (r ? simpanUbahHsCode(id, ...isi) : simpanHsCodeBaru(...isi, id));
        return v.foto.ada ? hsFotoSimpan(id, v.foto, simpanBaris) : simpanBaris();
      })();
    },
  });
  tarifCoo = pasangTabTarifCoo();
}

// Kotaknya memakai hs-foto.js (modul tunda): biasanya sudah termuat, selain itu ditunggu
function bukaHsCode(r, tabAwal) {
  if (typeof hsFotoPengelola === "function") bukaKotakHsCode(r, tabAwal);
  else muatModulTunda().then(() => bukaKotakHsCode(r, tabAwal), modulTundaGagal);
}
function tambahHsCodeBaru() {
  if (requireEdit()) bukaHsCode(null);
}

function editHsCode(id, tabAwal) {
  if (!requireEdit()) return;
  const r = hsCodeRows.find((x) => x.id === id);
  if (r) bukaHsCode(r, tabAwal);
}

// Hasil: true = tersimpan, selain itu pesan galatnya (ditampilkan kotak isiannya). `id`: hanya bila fotonya sudah diunggah memakai id itu
async function simpanHsCodeBaru(nama, kode, catatan, lartas, tarif, coo, kategori, id) {
  const { data, error, lartasDitinggal, tarifDitinggal, cooDitinggal, kategoriDitinggal } = await simpanHsDenganLartas(
    (row) => supabaseClient.from("hs_code_master").insert(row).select().single(),
    {
      item_name: nama,
      hs_code: kode,
      notes: catatan || null,
      created_by: authState.user ? authState.user.id : null,
      lartas: lartas || [],
      ...(id ? { id } : {}),
      ...(tarif != null ? { tarif_bm: tarif } : {}),
      ...(coo ? { coo } : {}),
      ...(kategori ? { goods_category: kategori } : {}),
    },
  );
  if (error) {
    console.error(error);
    return t("m.gagal.menyimpan.hs.code.baru");
  }
  hsCodeRows.push(data);
  versiHsCode++;
  renderHsCodes();
  siarkanHsCodeBerubah();
  if (!lartasDitinggal && !tarifDitinggal && !cooDitinggal && !kategoriDitinggal) showToast(t("w.hs.code.untuk.tersimpan", { x: nama }), "dark");
  return true;
}

async function simpanUbahHsCode(id, nama, kode, catatan, lartas, tarif, coo, kategori) {
  const awal = hsCodeRows.find((x) => x.id === id);
  // Tarif & COO dikirim bila diisi, atau bila dikosongkan dari nilai yang ada (database lama tanpa kolomnya tidak ikut ditanya)
  const kirimTarif = tarif != null || (awal && angkaTarifPersen(awal.tarif_bm) != null);
  const kirimCoo = !!coo || !!(awal && cooHs(awal.coo));
  const kirimKategori = !!kategori || !!(awal && kategoriHs(awal.goods_category));
  const { error, lartasDitinggal, tarifDitinggal, cooDitinggal, kategoriDitinggal } = await simpanHsDenganLartas(
    (row) => supabaseClient.from("hs_code_master").update(row).eq("id", id),
    {
      item_name: nama,
      hs_code: kode,
      notes: catatan || null,
      lartas: lartas || [],
      ...(kirimTarif ? { tarif_bm: tarif == null ? null : tarif } : {}),
      ...(kirimCoo ? { coo: coo || null } : {}),
      ...(kirimKategori ? { goods_category: kategori || null } : {}),
    },
  );
  if (error) {
    console.error(error);
    return t("m.gagal.menyimpan.perubahan");
  }
  const r = hsCodeRows.find((x) => x.id === id);
  if (r) {
    r.item_name = nama;
    r.hs_code = kode;
    r.notes = catatan || null;
    if (!lartasDitinggal) r.lartas = lartas || [];
    if (!tarifDitinggal && kirimTarif) r.tarif_bm = tarif;
    if (!cooDitinggal && kirimCoo) r.coo = coo || null;
    if (!kategoriDitinggal && kirimKategori) r.goods_category = kategori || null;
  }
  versiHsCode++;
  renderHsCodes();
  siarkanHsCodeBerubah();
  if (!lartasDitinggal && !tarifDitinggal && !cooDitinggal && !kategoriDitinggal) showToast(t("m.perubahan.tersimpan"), "dark");
  return true;
}

function deleteHsCode(id) {
  if (!requireEdit()) return;
  const r = hsCodeRows.find((x) => x.id === id);
  if (!r) return;
  const foto = typeof hsFotoPunya === "function" ? hsFotoPunya(id).length : 0;
  showConfirm(
    {
      teks: tt("HS Code ini dihapus dari database dan tidak muncul lagi di pencarian.", "This HS Code is deleted from the database and no longer shows in searches."),
      rincian: [[tt("Nama Barang", "Item Name"), r.item_name], ["HS Code", r.hs_code], ...(foto ? [[tt("Foto", "Photos"), tt(`${foto} foto ikut dihapus`, `${foto} photo(s) deleted too`)]] : [])],
      catatan: tt("Jadwal yang sudah memakainya tidak berubah.", "Schedules already using it do not change."),
      permanen: true,
    },
    async () => {
      const { error } = await supabaseClient
        .from("hs_code_master")
        .delete()
        .eq("id", id);
      if (error) {
        console.error(error);
        showToast(t("m.gagal.menghapus"), "danger");
        return;
      }
      hsCodeRows = hsCodeRows.filter((x) => x.id !== id);
      versiHsCode++;
      if (typeof hsFotoHapusMilik === "function") hsFotoHapusMilik(id);
      renderHsCodes();
      siarkanHsCodeBerubah();
      showToast(t("w.hs.code.untuk.dihapus", { x: r.item_name }), "dark");
    },
    { title: tt("Hapus HS Code?", "Delete HS Code?"), confirmText: tt("Hapus HS Code", "Delete HS Code"), icon: "bi-trash3" },
  );
}

function showHsCodeView() {
  showPage("hscode");
  window.scrollTo(0, 0);
  loadHsCodes();
  /* Halaman ini dibuka untuk MENCARI HS Code: kotak carinya langsung
     siap diketik (tidak di layar sentuh -- papan ketiknya menutupi
     daftar yang mau dibaca). */
  if (!layarSentuh() && hsCodeSearchEl) fokuskan(hsCodeSearchEl, { tanpaGulir: true });
}

const btnHsCodeAdd = $("#btnHsCodeAdd");
if (btnHsCodeAdd) btnHsCodeAdd.addEventListener("click", tambahHsCodeBaru);
const btnHsCodeRefresh = $("#btnHsCodeRefresh");
if (btnHsCodeRefresh) btnHsCodeRefresh.addEventListener("click", () => loadHsCodes({ ulang: true }));
/* Cetak, Unduh Excel (hscode-print.js) & Unduh Foto (hs-foto.js) ada di
   modul tunda -- ditunggu dulu; biasanya sudah termuat di latar sejak
   aplikasi dibuka. */
function hsAlatTunda(nama) {
  return () =>
    muatModulTunda().then(
      () => window[nama](),
      modulTundaGagal,
    );
}
[["#btnHsCodeCetak", "cetakHsCode"], ["#btnHsCodeExcel", "unduhExcelHsCode"], ["#btnHsCodeFoto", "hsFotoUnduhTampil"]].forEach(([sel, nama]) => {
  const el = $(sel);
  if (el) el.addEventListener("click", hsAlatTunda(nama));
});
const hsCodeSearchEl = $("#hsCodeSearch");
if (hsCodeSearchEl) {
  hsCodeSearchEl.addEventListener("input", () => {
    hsCodePage = 1;
    renderHsCodes();
  });
}
const renderHsCodePagination = (total) =>
  gambarPaginasi($("#hsCodePagination"), { total, hal: hsCodePage, per: hsCodePageSize, awalan: "hs", idPer: "hsCodePageSize", sebutan: tt("HS Code", "HS Codes") });
/* Paginasi bentuk yang SAMA dengan daftar jadwal (renderPaginationBar
   di render/list.js): keterangan jumlah di kiri, nomor halaman di
   tengah, pemilih "per halaman" di kanan. Ditulis ulang di sini, bukan
   dipakai bersama, karena yang di sana terikat pada currentPage &
   pageSize milik daftar jadwal. Juga dipakai halaman Master Data.
   opsi: { total, hal, per, awalan (data-<awalan>page / nav), sebutan, idPer } */
function gambarPaginasi(bar, opsi) {
  if (!bar) return;
  const { total: totalItems, hal, per, awalan, sebutan } = opsi;
  /* Kelas hs-halaman DIPERTAHANKAN: ia yang memberi jarak kiri-kanan
     (panel HS Code tidak berpadding). Dulu className ditimpa jadi
     "pagination-bar" saja, dan teks "Showing ..." / "Per page" menempel
     ke tepi panel. */
  if (!totalItems) {
    bar.className = "hs-halaman";
    bar.innerHTML = "";
    return;
  }
  const idPer = opsi.idPer || `${awalan}PageSize`;
  const totalPages = Math.max(1, Math.ceil(totalItems / per));
  const awal = (hal - 1) * per + 1;
  const akhir = Math.min(hal * per, totalItems);
  const tombol = paginationRange(hal, totalPages)
    .map((p) =>
      p === "..."
        ? `<span class="page-ellipsis">\u2026</span>`
        : `<button type="button" class="page-btn ${p === hal ? "active" : ""}" data-${awalan}page="${p}">${p}</button>`,
    )
    .join("");

  bar.className = "pagination-bar hs-halaman";
  bar.innerHTML = `
    <div class="pagination-info">${t("hscode.pager.showing", {
      awal: `<b>${awal}\u2013${akhir}</b>`,
      total: `<b>${totalItems}</b>`,
      sebutan: escapeHtml(sebutan),
    })}</div>
    <div class="pagination-controls">
      <button type="button" class="page-nav" data-${awalan}nav="prev" ${hal <= 1 ? "disabled" : ""} title="${tt("Halaman sebelumnya", "Previous page")}" aria-label="${tt("Halaman sebelumnya", "Previous page")}"><i class="bi bi-chevron-left" aria-hidden="true"></i></button>
      <div class="page-numbers">${tombol}</div>
      <button type="button" class="page-nav" data-${awalan}nav="next" ${hal >= totalPages ? "disabled" : ""} title="${tt("Halaman berikutnya", "Next page")}" aria-label="${tt("Halaman berikutnya", "Next page")}"><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
    </div>
    <div class="pagination-size">
      <label for="${idPer}">${t("hscode.pager.perPage")}</label>
      <select id="${idPer}">
        ${[5, 10, 20, 50]
          .map((n) => `<option value="${n}" ${n === per ? "selected" : ""}>${n}</option>`)
          .join("")}
      </select>
    </div>`;
}

const hsCodePagerEl = $("#hsCodePagination");
if (hsCodePagerEl) {
  hsCodePagerEl.addEventListener("click", (e) => {
    const nomor = e.target.closest("[data-hspage]");
    if (nomor) {
      hsCodePage = Number(nomor.dataset.hspage);
      renderHsCodes();
      return;
    }
    const nav = e.target.closest("[data-hsnav]");
    if (nav) {
      hsCodePage += nav.dataset.hsnav === "next" ? 1 : -1;
      renderHsCodes();
    }
  });
  hsCodePagerEl.addEventListener("change", (e) => {
    if (e.target.id !== "hsCodePageSize") return;
    hsCodePageSize = Number(e.target.value);
    hsCodePage = 1;
    renderHsCodes();
  });
}

const hsCodeListEl = $("#hsCodeList");
if (hsCodeListEl) {
  hsCodeListEl.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-edit-hscode]");
    // Sedang menyaring yang tarif COO-nya belum lengkap: langsung ke tab yang perlu diisi
    if (editBtn) return editHsCode(editBtn.dataset.editHscode, hsSaring.coo === "kurang" ? "tarif" : "");
    const delBtn = e.target.closest("[data-del-hscode]");
    if (delBtn) return deleteHsCode(delBtn.dataset.delHscode);
  });
}
