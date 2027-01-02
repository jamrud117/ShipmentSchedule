"use strict";

/* ==================================================================
   CADANGAN DATA -- SELURUH DATA KE SATU BERKAS EXCEL, DAN PULIHKAN
   (modul tunda, sesudah views/accounts-view.js; panel "Cadangan data"
   di halaman Akun -- khusus EXIM)

   UNDUH (cadanganUnduh): setiap tabel aplikasi menjadi SATU LEMBAR --
   satu baris = satu baris database, judul kolom = nama kolom database:
     Jadwal, Jadwal - Barang, Jadwal - Transit     papan & form Jadwal
     Nomor Dokumen, Nomor Urut                     Invoice, DO, Pengajuan Dana,
                                                   PO & PR, Surat + nomor urutnya
     Pengaturan                                    format nomor, vendor, aturan
                                                   Doc No / No. Invoice, penanda
                                                   tangan, customer, ...
     Masterlist, Masterlist - Baris, Masterlist - Realisasi
     HS Code
     KB - Dokumen, Barang, Konversi, Mutasi,       dokumen BC & IT Inventory halaman
     Stock Opname, Riwayat                         Kawasan Berikat (bila tabelnya ada)
     Akun                                          catatan saja (lihat PULIHKAN)
   Lembar "Info" di depan meringkas isinya; lembar tersembunyi "_skema"
   mencatat JENIS tiap kolom supaya pemulihan mengembalikan nilai PERSIS:
   teks tetap teks ("0012" tidak menjadi 12), angka tetap angka, isian
   jsonb (progres dokumen, Data PIB/PEB, rincian Pengajuan Dana, ...)
   ditulis sebagai teks JSON. Teks yang melebihi batas sel Excel (32.767
   karakter) dipecah ke kolom "nama #2", "nama #3", ... Teks kosong ("")
   dan NULL dibedakan: kolom NOT NULL DEFAULT '' (shipments.vehicle_no,
   shipment_items.invoice_nomor) tidak boleh kembali sebagai NULL.
   Berkas LAMPIRAN (PDF/foto di Storage) tidak ikut -- rujukannya saja.

   PULIHKAN (cadanganBukaBerkas -> cadanganTawarkan -> cadanganPulihkan):
   berkasnya dibaca DI PERAMBAN (SheetJS), lalu pengguna memilih halaman
   mana yang dipulihkan dan caranya:
     "hilang"  Tambahkan yang hilang saja (bawaan, paling aman): hanya
               baris yang TIDAK ADA di database -- terhapus sejak
               dicadangkan, atau database baru. Yang ada tidak disentuh.
     "timpa"   Samakan dengan cadangan: baris ber-ID sama ditimpa isi
               cadangan, yang hilang ditambahkan. Data yang dibuat
               SESUDAH cadangan tidak dihapus.
   - Jadwal dipulihkan bersama barang & terminal transitnya. Daftar barang
     jadwal yang dipulihkan DIGANTI daftar di cadangan, seperti menyimpan
     form (hapus lalu sisipkan, id barang dari database); gagal menyisipkan
     = daftar lamanya dikembalikan.
   - Nomor urut dokumen hanya DINAIKKAN (set_document_counter), tidak
     pernah diturunkan -- nomor yang sudah terbit tidak terbit dua kali.
   - Buku mutasi IT Inventory hanya DITAMBAH yang hilang, dengan cara mana
     pun (kb_pulihkan_mutasi): barisnya tidak bisa ditimpa di database.
     Riwayat perubahannya (kb_log) catatan saja.
   - Akun tidak dipulihkan: kata sandi tidak pernah ada di cadangan; akun
     dibuat ulang lewat panel Daftarkan akun baru.
   - Kolom yang belum dikenal database (migrasinya belum dijalankan)
     dilewati dan disebut; rujukan ke akun yang tidak ada (created_by /
     updated_by di database baru) dikosongkan. Baris yang ditolak database
     dicatat satu per satu, sisanya tetap dipulihkan. Hasilnya tertulis di
     panel (cadanganGambarHasil).
================================================================== */

const CADANGAN_VERSI = 1;
const CADANGAN_LEMBAR_SKEMA = "_skema";
// Batas Excel 32.767 karakter per sel -- dipecah sedikit di bawahnya
const CADANGAN_PANJANG_SEL = 32000;
// Baris per kiriman ke database; jadwal (jsonb besar) & barangnya lebih sedikit
const CADANGAN_PER_KIRIM = 200;
const CADANGAN_PER_KIRIM_JADWAL = 50;
// Kunci report_settings: kapan cadangan terakhir diunduh (tidak ikut dipulihkan)
const CADANGAN_KUNCI_TERAKHIR = "cadangan_terakhir";
// Karakter yang tidak sah di XML lembar Excel: kolomnya ditulis sebagai JSON (escape \uXXXX)
const CADANGAN_TAK_SAH_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF\uD800-\uDFFF]/u;

/* Tabel yang dicadangkan. kunci = primary key / kunci unik (upsert),
   urut = urutan baris di lembarnya (supaya enak dibaca), anak = barisnya
   milik satu jadwal (diganti per jadwal, id dari database), opsional = wajar
   belum ada di database, jadi tidak disebut saat mengunduh. */
const CADANGAN_TABEL = {
  shipments: { kunci: ["id"], urut: ["mode", "created_at"], lembar: () => tt("Jadwal", "Schedules") },
  shipment_items: { kunci: ["id"], urut: ["shipment_id", "urutan"], anak: "shipment_id", lembar: () => tt("Jadwal - Barang", "Schedule Items") },
  shipment_route_stops: { kunci: ["id"], urut: ["shipment_id", "seq"], anak: "shipment_id", lembar: () => tt("Jadwal - Transit", "Schedule Transit") },
  document_numbers: { kunci: ["id"], urut: ["doc_type", "created_at"], lembar: () => tt("Nomor Dokumen", "Document Numbers") },
  document_number_counters: { kunci: ["doc_type", "period_key"], urut: ["doc_type", "period_key"], lembar: () => tt("Nomor Urut", "Number Counters") },
  report_settings: { kunci: ["key"], urut: ["key"], lembar: () => tt("Pengaturan", "Settings") },
  masterlists: { kunci: ["id"], urut: ["created_at"], lembar: () => "Masterlist" },
  masterlist_items: { kunci: ["id"], urut: ["list_id", "no"], lembar: () => tt("Masterlist - Baris", "Masterlist Lines") },
  masterlist_usages: { kunci: ["id"], urut: ["created_at"], lembar: () => tt("Masterlist - Realisasi", "Masterlist Usage") },
  hs_code_master: { kunci: ["id"], urut: ["item_name"], lembar: () => "HS Code" },
  // Tarif preferensi per HS Code & jenis COO (migration-tarif-preferensi.sql; belum ada = dilewati)
  hs_tarif_preferensi: { kunci: ["id"], urut: ["hs_code", "skema"], lembar: () => tt("HS Code - Tarif Preferensi", "HS Code - Preferential Tariff") },
  // Kawasan Berikat (migration-kawasan-berikat.sql); mutasi & riwayat urut kejadian: pembatalan sesudah yang dibatalkannya
  kb_barang: { kunci: ["kode"], urut: ["kode"], opsional: true, lembar: () => tt("KB - Barang", "KB - Items") },
  kb_dokumen: { kunci: ["id"], urut: ["created_at"], opsional: true, lembar: () => tt("KB - Dokumen", "KB - Documents") },
  kb_konversi: { kunci: ["id"], urut: ["kode_jadi", "kode_bahan"], opsional: true, lembar: () => tt("KB - Konversi", "KB - Conversions") },
  kb_mutasi: { kunci: ["id"], urut: ["nomor"], opsional: true, lembar: () => tt("KB - Mutasi", "KB - Movements") },
  kb_opname: { kunci: ["id"], urut: ["tanggal", "kode_barang"], opsional: true, lembar: () => tt("KB - Stock Opname", "KB - Stock-take") },
  kb_log: { kunci: ["id"], urut: ["id"], opsional: true, lembar: () => tt("KB - Riwayat", "KB - History") },
  profiles: { kunci: ["id"], urut: ["role", "email"], lembar: () => tt("Akun", "Accounts") },
};

/* Halaman = kelompok tabel yang dipulihkan bersama, URUTAN PULIH (induk
   dulu: Masterlist sebelum barisnya, jadwal sebelum barangnya). Lembar
   di berkas mengikuti urutan halaman aplikasi (CADANGAN_URUT_LEMBAR). */
const CADANGAN_GRUP = [
  { kunci: "hscode", nama: () => "HS Code", tabel: ["hs_code_master", "hs_tarif_preferensi"] },
  { kunci: "pengaturan", nama: () => tt("Pengaturan", "Settings"), tabel: ["report_settings"] },
  { kunci: "masterlist", nama: () => "Masterlist", tabel: ["masterlists", "masterlist_items", "masterlist_usages"] },
  { kunci: "jadwal", nama: () => tt("Jadwal", "Schedule"), tabel: ["shipments", "shipment_items", "shipment_route_stops"] },
  { kunci: "docnum", nama: () => tt("Nomor Dokumen", "Document Numbers"), tabel: ["document_numbers", "document_number_counters"] },
  { kunci: "kb", nama: () => tt("Kawasan Berikat", "Bonded Zone"), tabel: ["kb_barang", "kb_konversi", "kb_dokumen", "kb_mutasi", "kb_opname"] },
  { kunci: "kblog", nama: () => tt("Riwayat Kawasan Berikat", "Bonded Zone History"), tabel: ["kb_log"], hanyaCatatan: true },
  { kunci: "akun", nama: () => tt("Akun", "Accounts"), tabel: ["profiles"], hanyaCatatan: true },
];
const CADANGAN_URUT_LEMBAR = [
  "shipments",
  "shipment_items",
  "shipment_route_stops",
  "document_numbers",
  "document_number_counters",
  "report_settings",
  "masterlists",
  "masterlist_items",
  "masterlist_usages",
  "hs_code_master",
  "hs_tarif_preferensi",
  "kb_dokumen",
  "kb_barang",
  "kb_konversi",
  "kb_mutasi",
  "kb_opname",
  "kb_log",
  "profiles",
];

let cadanganSibuk = false;

const cadanganBoleh = () => typeof canEdit === "function" && canEdit();
const cadanganAngka = (n) => angkaLokal(Number(n) || 0, activeLang === "en" ? "en-US" : "id-ID");
const cadanganDuaDigit = (n) => String(n).padStart(2, "0");
// Tanggal LOKAL (YYYY-MM-DD) sebuah cap waktu ISO -- bukan potongan UTC-nya
function cadanganTanggalLokal(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d)) return "";
  return `${d.getFullYear()}-${cadanganDuaDigit(d.getMonth() + 1)}-${cadanganDuaDigit(d.getDate())}`;
}
function cadanganWaktu(iso) {
  const tgl = cadanganTanggalLokal(iso);
  if (!tgl) return "";
  const d = new Date(iso);
  return `${fmtDate(tgl)} ${cadanganDuaDigit(d.getHours())}:${cadanganDuaDigit(d.getMinutes())}`;
}
function cadanganNamaSaya() {
  const p = (typeof authState !== "undefined" && authState && authState.profile) || {};
  return String(p.full_name || p.username || p.email || "").trim();
}
// Nilai kunci satu baris (kunci gabungan: dipisah karakter yang tidak mungkin ada di isinya)
const cadanganKunciBaris = (spek, r) => spek.kunci.map((k) => String(r[k])).join("\u0001");
// Tabel / kolom belum ada di database ini (migrasinya belum dijalankan)
const cadanganTabelBelumAda = (e) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || /relation .* does not exist|could not find the table/i.test(String(e.message || "")));

function cadanganPesanGalat(e) {
  if (!e) return "";
  return [e.message, e.details, e.hint].filter(Boolean).join(" — ").slice(0, 300) || String(e);
}

/* ------------------------------------------------------------------
   MENULIS BERKAS
------------------------------------------------------------------ */

/* Jenis satu kolom dari seluruh nilainya:
     teks / angka / boolean -- semua nilainya berjenis itu
     json                   -- objek, larik, campuran, atau teks berkarakter
                               yang tidak sah di XML (ditulis JSON.stringify)
   kt (kosong-teks) = ada "" dan tidak ada NULL: sel kosong dibaca "".
   Hasilnya disimpan di lembar _skema: { n, j, kt, p } (p = jumlah sel). */
function cadanganSkemaKolom(baris) {
  const nama = [];
  const lihat = new Set();
  baris.forEach((r) =>
    Object.keys(r).forEach((k) => {
      if (lihat.has(k)) return;
      lihat.add(k);
      nama.push(k);
    }),
  );
  return nama.map((n) => {
    let teks = 0;
    let angka = 0;
    let bool = 0;
    let lain = 0;
    let kosong = 0;
    let nol = 0;
    let takSah = false;
    baris.forEach((r) => {
      const v = r[n];
      if (v === null || v === undefined) nol++;
      else if (typeof v === "string") {
        teks++;
        if (v === "") kosong++;
        else if (!takSah && CADANGAN_TAK_SAH_XML.test(v)) takSah = true;
      } else if (typeof v === "number" && Number.isFinite(v)) angka++;
      else if (typeof v === "boolean") bool++;
      else lain++;
    });
    const jenisAda = [teks, angka, bool].filter(Boolean).length;
    const j = lain || takSah || jenisAda > 1 ? "json" : angka ? "angka" : bool ? "boolean" : "teks";
    return { n, j, kt: j === "teks" && kosong > 0 && nol === 0 ? 1 : 0, p: 1 };
  });
}

// Nilai sel sebelum dipecah: undefined = sel kosong (NULL)
function cadanganNilaiSel(kolom, v) {
  if (v === null || v === undefined) return undefined;
  if (kolom.j === "json") return JSON.stringify(v);
  if (kolom.j === "angka") return Number(v);
  if (kolom.j === "boolean") return !!v;
  return String(v);
}

/* Teks panjang dipecah per CADANGAN_PANJANG_SEL karakter -- tidak di
   tengah pasangan surrogate (emoji): potongannya harus tetap XML sah. */
function cadanganPecah(teks) {
  if (typeof teks !== "string" || teks.length <= CADANGAN_PANJANG_SEL) return [teks];
  const hasil = [];
  let i = 0;
  while (i < teks.length) {
    let akhir = Math.min(i + CADANGAN_PANJANG_SEL, teks.length);
    const c = teks.charCodeAt(akhir - 1);
    if (akhir < teks.length && c >= 0xd800 && c <= 0xdbff) akhir--;
    hasil.push(teks.slice(i, akhir));
    i = akhir;
  }
  return hasil;
}

const cadanganJudulPotong = (nama, ke) => (ke === 1 ? nama : `${nama} #${ke}`);

function cadanganUrutkan(baris, urut) {
  const bandingTeks = pembandingTeks("en", { numeric: true });
  const banding = (a, b) => {
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    if (typeof a === "number" && typeof b === "number") return a - b;
    return bandingTeks(String(a), String(b));
  };
  return baris
    .map((r, i) => ({ r, i }))
    .sort((x, y) => {
      for (const k of urut || []) {
        const h = banding(x.r[k], y.r[k]);
        if (h) return h;
      }
      return x.i - y.i;
    })
    .map((x) => x.r);
}

/* Seluruh baris satu tabel (per halaman 1.000 baris, ambilSemuaBaris).
   null = tabelnya belum ada di database ini. */
async function cadanganAmbilTabel(tabel) {
  const spek = CADANGAN_TABEL[tabel];
  const { data, error } = await ambilSemuaBaris((opsi) => {
    let q = supabaseClient.from(tabel).select("*", opsi);
    spek.kunci.forEach((k) => (q = q.order(k, { ascending: true })));
    return q;
  });
  if (error) {
    if (cadanganTabelBelumAda(error)) return null;
    throw error;
  }
  return cadanganUrutkan(data || [], spek.urut);
}

/* Isi berkas: { tabel: { nama: baris[] | null } } -> ArrayBuffer .xlsx
   (ExcelJS). Terpisah dari pengambilan & pengunduhan supaya bisa diuji. */
async function cadanganSusunBerkas(isi, info) {
  await ensureExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = "EXIM DDI";
  wb.created = new Date(info.dibuat);
  const NAVY = "FF0B1D33";
  const kepala = (row) => {
    row.font = { bold: true, color: { argb: "FFFFFFFF" } };
    row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    row.alignment = { vertical: "middle" };
  };

  const daftar = CADANGAN_URUT_LEMBAR.filter((tb) => Array.isArray(isi[tb]));

  // Lembar Info: untuk dibaca orang -- pemulihan membaca _skema, bukan lembar ini
  const wsInfo = wb.addWorksheet("Info");
  wsInfo.columns = [{ width: 30 }, { width: 18 }, { width: 70 }];
  wsInfo.addRow([tt("Cadangan Data EXIM DDI", "EXIM DDI Data Backup")]).font = { bold: true, size: 14 };
  wsInfo.addRow([tt("Dibuat", "Created"), cadanganWaktu(info.dibuat)]);
  wsInfo.addRow([tt("Oleh", "By"), info.oleh || "—"]);
  wsInfo.addRow([]);
  kepala(wsInfo.addRow([tt("Lembar", "Sheet"), tt("Baris", "Rows"), tt("Tabel database", "Database table")]));
  daftar.forEach((tb) => wsInfo.addRow([CADANGAN_TABEL[tb].lembar(), isi[tb].length, tb]));
  wsInfo.addRow([]);
  [
    tt(
      "Pulihkan lewat halaman Akun › Cadangan Data › Pulihkan dari Excel.",
      "Restore it from the Accounts page › Data Backup › Restore from Excel.",
    ),
    tt(
      "Jangan mengganti nama lembar dan judul kolom, dan jangan menghapus lembar tersembunyi _skema.",
      "Do not rename the sheets or column headers, and do not delete the hidden _skema sheet.",
    ),
    tt("Berkas lampiran (PDF / foto) tidak ikut; yang tersimpan hanya namanya.", "Attachment files (PDF / photos) are not included; only their names are."),
  ].forEach((k) => wsInfo.addRow([k]));

  const skema = [];
  daftar.forEach((tb) => {
    const baris = isi[tb];
    const kolom = cadanganSkemaKolom(baris);
    // Nilai sel tiap baris lebih dulu: banyaknya potongan teks panjang menentukan kolomnya
    const sel = baris.map((r) =>
      kolom.map((k) => {
        const v = cadanganNilaiSel(k, r[k.n]);
        const potong = typeof v === "string" ? cadanganPecah(v) : [v];
        if (potong.length > k.p) k.p = potong.length;
        return potong;
      }),
    );
    const judul = [];
    kolom.forEach((k) => {
      for (let i = 1; i <= k.p; i++) judul.push(cadanganJudulPotong(k.n, i));
    });
    const ws = wb.addWorksheet(CADANGAN_TABEL[tb].lembar(), { views: [{ state: "frozen", ySplit: 1 }] });
    kepala(ws.addRow(judul));
    sel.forEach((potongBaris) => {
      const nilai = [];
      potongBaris.forEach((potong, ki) => {
        for (let i = 0; i < kolom[ki].p; i++) nilai.push(potong[i]);
      });
      ws.addRow(nilai);
    });
    if (judul.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: judul.length } };
    // Lebar kolom: judulnya .. 48 karakter, dari 200 baris pertama
    let ci = 0;
    kolom.forEach((k, ki) => {
      for (let i = 0; i < k.p; i++) {
        let lebar = cadanganJudulPotong(k.n, i + 1).length + 3;
        for (let b = 0; b < Math.min(sel.length, 200); b++) {
          const v = sel[b][ki][i];
          if (v != null) lebar = Math.max(lebar, Math.min(48, String(v).length + 2));
        }
        ws.getColumn(++ci).width = Math.min(48, lebar);
      }
    });
    skema.push({ tabel: tb, lembar: ws.name, kunci: CADANGAN_TABEL[tb].kunci, baris: baris.length, kolom });
  });

  // _skema: jenis tiap kolom (JSON per tabel, dipecah bila panjang) -- disembunyikan
  const wsSkema = wb.addWorksheet(CADANGAN_LEMBAR_SKEMA);
  wsSkema.state = "veryHidden";
  wsSkema.addRow(["tabel", "skema"]);
  wsSkema.addRow(["_cadangan"].concat(cadanganPecah(JSON.stringify({ versi: CADANGAN_VERSI, dibuat: info.dibuat, oleh: info.oleh || "", aplikasi: "EXIM DDI" }))));
  skema.forEach((s) => wsSkema.addRow([s.tabel].concat(cadanganPecah(JSON.stringify(s)))));

  return wb.xlsx.writeBuffer();
}

function cadanganNamaBerkas(iso) {
  const d = new Date(iso);
  const jam = `${cadanganDuaDigit(d.getHours())}${cadanganDuaDigit(d.getMinutes())}`;
  return `${tt("Cadangan", "Backup")}_EXIM_DDI_${cadanganTanggalLokal(iso)}_${jam}.xlsx`;
}

function cadanganAturTombol(id, sibuk, teks) {
  const b = document.getElementById(id);
  if (!b) return;
  if (sibuk) {
    if (b.dataset.isiAsli == null) b.dataset.isiAsli = b.innerHTML;
    b.innerHTML = `<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> <span>${escapeHtml(teks || "")}</span>`;
  } else if (b.dataset.isiAsli != null) {
    b.innerHTML = b.dataset.isiAsli;
    delete b.dataset.isiAsli;
  }
  b.disabled = !!sibuk;
}

async function cadanganUnduh() {
  if (cadanganSibuk) return;
  if (!cadanganBoleh()) {
    if (typeof requireEdit === "function") requireEdit();
    return;
  }
  cadanganSibuk = true;
  cadanganAturTombol("btnCadanganUnduh", true, tt("Mengambil data…", "Fetching data…"));
  const pulih = document.getElementById("btnCadanganPulihkan");
  if (pulih) pulih.disabled = true;
  try {
    const isi = {};
    const belumAda = [];
    for (const tb of CADANGAN_URUT_LEMBAR) {
      cadanganAturTombol("btnCadanganUnduh", true, tt(`Mengambil ${CADANGAN_TABEL[tb].lembar()}…`, `Fetching ${CADANGAN_TABEL[tb].lembar()}…`));
      const baris = await cadanganAmbilTabel(tb);
      if (baris) isi[tb] = baris;
      else if (!CADANGAN_TABEL[tb].opsional) belumAda.push(tb);
    }
    cadanganAturTombol("btnCadanganUnduh", true, tt("Menyusun Excel…", "Building Excel…"));
    const info = { dibuat: new Date().toISOString(), oleh: cadanganNamaSaya() };
    const buf = await cadanganSusunBerkas(isi, info);
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const tautan = document.createElement("a");
    tautan.href = URL.createObjectURL(blob);
    tautan.download = cadanganNamaBerkas(info.dibuat);
    document.body.appendChild(tautan);
    tautan.click();
    document.body.removeChild(tautan);
    setTimeout(() => URL.revokeObjectURL(tautan.href), 1500);

    const jumlah = Object.values(isi).reduce((s, b) => s + b.length, 0);
    const lembar = Object.keys(isi).length;
    showToast(
      tt(
        `Cadangan diunduh: ${lembar} lembar, ${cadanganAngka(jumlah)} baris.${belumAda.length ? ` Tabel yang belum ada di database dilewati: ${belumAda.join(", ")}.` : ""}`,
        `Backup downloaded: ${lembar} sheet(s), ${cadanganAngka(jumlah)} row(s).${belumAda.length ? ` Tables not in the database yet were skipped: ${belumAda.join(", ")}.` : ""}`,
      ),
      "success",
    );
    // Kapan terakhir dicadangkan -- dilihat semua EXIM di panel ini. Gagal = tidak apa-apa.
    const terakhir = { at: info.dibuat, oleh: info.oleh, baris: jumlah, lembar };
    cadanganGambarTerakhir(terakhir);
    try {
      await setelanSimpan(CADANGAN_KUNCI_TERAKHIR, terakhir);
    } catch (e) {
      /* hanya pengingat */
    }
  } catch (e) {
    console.error(e);
    showToast(
      tt(`Cadangan gagal dibuat: ${cadanganPesanGalat(e)}`, `The backup could not be created: ${cadanganPesanGalat(e)}`),
      "danger",
    );
  } finally {
    cadanganSibuk = false;
    cadanganAturTombol("btnCadanganUnduh", false);
    if (pulih) pulih.disabled = false;
  }
}

/* ------------------------------------------------------------------
   MEMBACA BERKAS
------------------------------------------------------------------ */

// Satu nilai dari sel-sel (potongan) satu kolom. Melempar bila JSON-nya rusak.
function cadanganUraiSel(kolom, sel) {
  const ada = sel.filter((s) => s && s.v != null);
  if (!ada.length) return kolom.j === "teks" && kolom.kt ? "" : null;
  const teks = () => sel.map((s) => (s && s.v != null ? String(s.v) : "")).join("");
  if (kolom.j === "angka") {
    const v = ada[0].v;
    if (typeof v === "number") return v;
    const s = String(v).trim();
    if (!s) return null;
    const n = Number(s.replace(/,/g, ""));
    return Number.isFinite(n) ? n : s;
  }
  if (kolom.j === "boolean") {
    const v = ada[0].v;
    if (typeof v === "boolean") return v;
    const s = String(v).trim().toLowerCase();
    if (["true", "1", "ya", "yes"].includes(s)) return true;
    if (["false", "0", "tidak", "no"].includes(s)) return false;
    return s ? s : null;
  }
  if (kolom.j === "json") {
    const s = teks().trim();
    if (!s) return null;
    return JSON.parse(s);
  }
  return teks();
}

/* Baris satu lembar menurut skemanya. Kolom yang ada di skema tapi tidak
   ada di lembar (dihapus orang) TIDAK dikirim -- tidak mengosongkan isian
   di database; kolom tambahan di lembar diabaikan. */
function cadanganBacaLembar(ws, meta) {
  const hasil = { baris: [], kolomHilang: [], galat: [] };
  if (!ws || !ws["!ref"]) return hasil;
  const r0 = XLSX.utils.decode_range(ws["!ref"]);
  const di = new Map();
  for (let c = r0.s.c; c <= r0.e.c; c++) {
    const sel = ws[XLSX.utils.encode_cell({ r: r0.s.r, c })];
    if (sel && sel.v != null && String(sel.v).trim()) di.set(String(sel.v).trim(), c);
  }
  const kolom = [];
  (meta.kolom || []).forEach((k) => {
    if (!di.has(k.n)) {
      hasil.kolomHilang.push(k.n);
      return;
    }
    const posisi = [];
    for (let i = 1; i <= (k.p || 1); i++) posisi.push(di.get(cadanganJudulPotong(k.n, i)));
    kolom.push(Object.assign({}, k, { posisi }));
  });
  for (let r = r0.s.r + 1; r <= r0.e.r; r++) {
    let ada = false;
    const sel = kolom.map((k) =>
      k.posisi.map((c) => {
        if (c == null) return undefined;
        const s = ws[XLSX.utils.encode_cell({ r, c })];
        if (s) ada = true;
        return s;
      }),
    );
    if (!ada) continue;
    const obj = {};
    try {
      kolom.forEach((k, i) => {
        try {
          obj[k.n] = cadanganUraiSel(k, sel[i]);
        } catch (e) {
          throw new Error(tt(`kolom ${k.n}: isi JSON rusak`, `column ${k.n}: broken JSON`));
        }
      });
      hasil.baris.push(obj);
    } catch (e) {
      hasil.galat.push({ baris: r + 1, pesan: e.message });
    }
  }
  return hasil;
}

/* ArrayBuffer .xlsx -> { info, tabel: { nama: { meta, baris, kolomHilang, galat } } }.
   Melempar Error berpesan bila bukan berkas cadangan aplikasi ini. */
async function cadanganUraiBerkas(buf) {
  await ensureXLSX();
  const wb = bacaExcel(buf, { type: "array", cellDates: false, cellNF: false, cellStyles: false });
  const wsSkema = wb.Sheets[CADANGAN_LEMBAR_SKEMA];
  if (!wsSkema)
    throw new Error(
      tt(
        "Berkas ini bukan cadangan dari aplikasi ini. Pilih berkas hasil Unduh Cadangan.",
        "This file is not a backup from this app. Choose a file made with Download Backup.",
      ),
    );
  const barisSkema = XLSX.utils.sheet_to_json(wsSkema, { header: 1, raw: true, defval: null });
  let info = null;
  const skema = {};
  barisSkema.slice(1).forEach((b) => {
    if (!b || !b[0]) return;
    const json = b.slice(1).map((x) => (x == null ? "" : String(x))).join("");
    let isi;
    try {
      isi = JSON.parse(json);
    } catch (e) {
      return;
    }
    if (b[0] === "_cadangan") info = isi;
    else if (CADANGAN_TABEL[b[0]] && isi && Array.isArray(isi.kolom)) skema[b[0]] = isi;
  });
  if (!info || !Object.keys(skema).length)
    throw new Error(tt("Lembar _skema di berkas ini rusak.", "The _skema sheet in this file is damaged."));
  if (Number(info.versi) > CADANGAN_VERSI)
    throw new Error(
      tt(
        "Cadangan ini dibuat dengan versi aplikasi yang lebih baru. Tekan Ctrl+F5, lalu coba lagi.",
        "This backup was made with a newer version of the app. Press Ctrl+F5, then try again.",
      ),
    );
  const tabel = {};
  Object.keys(skema).forEach((tb) => {
    const meta = skema[tb];
    const ws = wb.Sheets[meta.lembar];
    tabel[tb] = Object.assign({ meta, lembarAda: !!ws }, cadanganBacaLembar(ws, meta));
  });
  return { info, tabel };
}

/* ------------------------------------------------------------------
   MEMULIHKAN
------------------------------------------------------------------ */

// Nama kolom yang DITOLAK database: belum dikenal (migrasi) atau kolom generated
function cadanganKolomDitolak(e) {
  if (!e) return null;
  const pesan = [e.message, e.details, e.hint].filter(Boolean).join(" ");
  const m =
    pesan.match(/Could not find the '([^']+)' column/i) ||
    pesan.match(/column "?([\w]+)"? (?:of relation "?[\w.]+"? )?does not exist/i) ||
    pesan.match(/non-DEFAULT value into column "([^"]+)"/i) ||
    pesan.match(/column "([^"]+)" can only be updated to DEFAULT/i);
  if (m) return m[1];
  return null;
}

/* Rujukan ke AKUN yang tidak ada (database baru: id akun lama tidak
   dikenal): { kolom, nilai } dari 23503 'Key (created_by)=(...) is not
   present in table "users"'. Rujukan ke data lain bukan urusan ini. */
function cadanganRujukanAkun(e) {
  if (!e || e.code !== "23503") return null;
  const m = String(e.details || e.message || "").match(/Key \(([\w]+)\)=\(([^)]*)\) is not present in table "(users|profiles)"/i);
  return m ? { kolom: m[1], nilai: m[2] } : null;
}

/* Sambungan putus / sesi habis: pemulihan DIHENTIKAN (dilempar) -- semua
   kiriman berikutnya pasti gagal juga. Dijalankan lagi dengan "Tambahkan
   yang hilang saja", yang sudah masuk dilewati. */
const cadanganGalatPutus = (e) =>
  !!e && (e.code === "PGRST301" || e.code === "PGRST302" || /Failed to fetch|NetworkError|Load failed|JWT|token is expired/i.test(String(e.message || e)));

/* Rujukan akun yang tidak ada di database ini -- BERSAMA untuk seluruh
   pemulihan: kolom (created_by, updated_by, ...) & id akunnya. Dikosongkan
   hanya di kolom yang memang terbukti merujuk akun. */
const cadanganAkun = { kolom: new Set(), hilang: new Set() };

// Salinan baris tanpa kolom yang ditolak, rujukan akun yang hilang dikosongkan
function cadanganSiapkan(r, keadaan, tanpaKolom) {
  const x = {};
  Object.keys(r).forEach((k) => {
    if (keadaan.buang.has(k) || (tanpaKolom && tanpaKolom.includes(k))) return;
    const akunHilang = cadanganAkun.kolom.has(k) && r[k] != null && cadanganAkun.hilang.has(String(r[k]));
    if (akunHilang) keadaan.akunDikosongkan.add(k);
    x[k] = akunHilang ? null : r[k];
  });
  return x;
}

/* Mengirim sekelompok baris. cara: "timpa" (upsert), "hilang" (upsert,
   yang sudah ada diabaikan), "sisip" (insert biasa -- barang jadwal).
   Kolom ditolak -> dibuang lalu diulang; rujukan akun hilang ->
   dikosongkan lalu diulang; galat lain -> satu per satu, yang tetap
   ditolak dicatat (opsi.utuh: tidak dipecah -- satu INSERT berisi banyak
   baris memang semua-atau-tidak-sama-sekali, dan pemanggilnya yang
   memutuskan). Mengembalikan { berhasil: baris asli yang tertulis, galat }. */
async function cadanganKirim(tabel, baris, cara, keadaan, opsi) {
  const o = opsi || {};
  const spek = CADANGAN_TABEL[tabel];
  const kirim = (isi) => {
    const q = supabaseClient.from(tabel);
    if (cara === "sisip") return q.insert(isi);
    return q.upsert(isi, cara === "hilang" ? { onConflict: spek.kunci.join(","), ignoreDuplicates: true } : { onConflict: spek.kunci.join(",") });
  };
  let galat = null;
  for (let coba = 0; coba < 60; coba++) {
    const isi = baris.map((r) => cadanganSiapkan(r, keadaan, o.tanpaKolom));
    try {
      ({ error: galat } = await kirim(isi));
    } catch (e) {
      galat = e;
    }
    if (!galat) return { berhasil: baris, galat: null };
    if (cadanganGalatPutus(galat)) throw galat;
    const kolom = cadanganKolomDitolak(galat);
    if (kolom && !keadaan.buang.has(kolom) && isi.some((r) => kolom in r) && !spek.kunci.includes(kolom)) {
      keadaan.buang.add(kolom);
      continue;
    }
    const akun = cadanganRujukanAkun(galat);
    if (akun && !(cadanganAkun.kolom.has(akun.kolom) && cadanganAkun.hilang.has(akun.nilai))) {
      cadanganAkun.kolom.add(akun.kolom);
      cadanganAkun.hilang.add(akun.nilai);
      continue;
    }
    break;
  }
  if (o.utuh) return { berhasil: [], galat };
  if (baris.length > 1) {
    const berhasil = [];
    for (const r of baris) berhasil.push(...(await cadanganKirim(tabel, [r], cara, keadaan)).berhasil);
    return { berhasil, galat: berhasil.length === baris.length ? null : galat };
  }
  keadaan.gagal.push({ kunci: cadanganKunciBaris(spek, baris[0]), pesan: cadanganPesanGalat(galat) });
  return { berhasil: [], galat };
}

function cadanganLaporanTabel(tabel, baris) {
  return {
    tabel,
    lembar: CADANGAN_TABEL[tabel].lembar(),
    diBerkas: baris.length,
    baru: 0,
    ditimpa: 0,
    dilewati: 0,
    gagal: [],
    buang: new Set(),
    akunDikosongkan: new Set(),
    catatan: [],
  };
}

// Kunci yang SUDAH ADA di database (sekali baca): penentu baru / ditimpa / dilewati
async function cadanganKunciAda(tabel) {
  const spek = CADANGAN_TABEL[tabel];
  const { data, error } = await ambilSemuaBaris((opsi) => {
    let q = supabaseClient.from(tabel).select(spek.kunci.join(", "), opsi);
    spek.kunci.forEach((k) => (q = q.order(k, { ascending: true })));
    return q;
  });
  if (error) throw error;
  return new Set((data || []).map((r) => cadanganKunciBaris(spek, r)));
}

/* Satu tabel biasa (bukan anak jadwal, bukan nomor urut). Mengembalikan
   kunci baris yang berhasil ditulis. */
async function cadanganPulihkanTabel(tabel, baris, cara, lap, maju) {
  const spek = CADANGAN_TABEL[tabel];
  const ada = await cadanganKunciAda(tabel);
  let kirim = baris.filter((r) => spek.kunci.every((k) => r[k] != null && r[k] !== ""));
  if (kirim.length < baris.length) lap.catatan.push(tt(`${baris.length - kirim.length} baris tanpa kunci dilewati`, `${baris.length - kirim.length} row(s) without a key skipped`));
  if (tabel === "report_settings") {
    const sebelum = kirim.length;
    kirim = kirim.filter((r) => r.key !== CADANGAN_KUNCI_TERAKHIR);
    lap.dilewati += sebelum - kirim.length; // pengingat "cadangan terakhir" milik database ini sendiri
  }
  if (cara === "hilang") {
    const sudah = kirim.filter((r) => ada.has(cadanganKunciBaris(spek, r)));
    lap.dilewati += sudah.length;
    kirim = kirim.filter((r) => !ada.has(cadanganKunciBaris(spek, r)));
  }
  if (typeof realtimeCatatTulis === "function" && spek.kunci.length === 1) realtimeCatatTulis(tabel, kirim.map((r) => r[spek.kunci[0]]), 60000);
  const ukuran = tabel === "shipments" ? CADANGAN_PER_KIRIM_JADWAL : CADANGAN_PER_KIRIM;
  const ditulis = new Set();
  for (let i = 0; i < kirim.length; i += ukuran) {
    const potong = kirim.slice(i, i + ukuran);
    const { berhasil } = await cadanganKirim(tabel, potong, cara, lap);
    berhasil.forEach((r) => ditulis.add(cadanganKunciBaris(spek, r)));
    maju(Math.min(i + ukuran, kirim.length), kirim.length);
  }
  ditulis.forEach((k) => (ada.has(k) ? lap.ditimpa++ : lap.baru++));
  lap.kosongSebelum = !ada.size;
  // Id angka yang disisipkan apa adanya: urutan id database perlu disetel bila databasenya BARU (cadanganGambarHasil)
  lap.idAngka = ditulis.size > 0 && spek.kunci.length === 1 && kirim.some((r) => typeof r[spek.kunci[0]] === "number");
  return { ditulis, ada };
}

/* BARANG & TERMINAL TRANSIT jadwal yang dipulihkan: daftar di database
   DIGANTI daftar di cadangan (id barang dari database, seperti simpan
   form). SISIPKAN DULU, HAPUS YANG LAMA SESUDAHNYA (menurut id-nya):
   sisipan yang gagal tidak menghilangkan apa pun -- jadwalnya tetap
   dengan daftar lamanya dan dicatat gagal. Satu sisipan banyak baris itu
   semua-atau-tidak-sama-sekali; kelompok yang ditolak dicoba per jadwal.
   Ditolak karena BENTROK dengan baris lama (kunci unik, mis. urutan):
   hapus dulu lalu sisipkan, dan bila tetap gagal daftar lamanya
   disisipkan kembali. */
async function cadanganPulihkanAnak(tabel, baris, idJadwal, lap, maju) {
  const kolom = CADANGAN_TABEL[tabel].anak;
  const milik = new Map();
  baris.forEach((r) => {
    const k = String(r[kolom]);
    if (!milik.has(k)) milik.set(k, []);
    milik.get(k).push(r);
  });
  lap.dilewati += baris.filter((r) => !idJadwal.has(String(r[kolom]))).length;
  const target = [...idJadwal.values()];
  const sisip = (isi) => cadanganKirim(tabel, isi, "sisip", lap, { tanpaKolom: ["id"], utuh: true });
  const hapusId = async (ids) => {
    for (let i = 0; i < ids.length; i += CADANGAN_PER_KIRIM) {
      const { error } = await supabaseClient.from(tabel).delete().in("id", ids.slice(i, i + CADANGAN_PER_KIRIM));
      if (error) throw error;
    }
  };

  // Satu jadwal: sisip -> hapus lama; bentrok -> hapus lama -> sisip (gagal: kembalikan)
  const satuJadwal = async (id, lamaJadwal) => {
    const punya = milik.get(String(id)) || [];
    const idLama = lamaJadwal.map((r) => r.id);
    let h = punya.length ? await sisip(punya) : { galat: null };
    if (!h.galat) {
      await hapusId(idLama);
      lap.baru += punya.length;
      return;
    }
    if (h.galat.code === "23505" && idLama.length) {
      await hapusId(idLama);
      h = await sisip(punya);
      if (!h.galat) {
        lap.baru += punya.length;
        return;
      }
      const balik = await cadanganKirim(tabel, lamaJadwal, "sisip", { buang: new Set(lap.buang), akunDikosongkan: new Set(), gagal: [] }, { tanpaKolom: ["id"], utuh: true });
      if (balik.galat)
        lap.gagal.push({ kunci: String(id), pesan: tt(`daftar yang lama juga gagal dikembalikan: ${cadanganPesanGalat(balik.galat)}`, `the old list could not be put back either: ${cadanganPesanGalat(balik.galat)}`) });
    }
    lap.gagal.push({ kunci: String(id), pesan: cadanganPesanGalat(h.galat) });
  };

  for (let i = 0; i < target.length; i += CADANGAN_PER_KIRIM_JADWAL) {
    const kelompok = target.slice(i, i + CADANGAN_PER_KIRIM_JADWAL);
    const { data: lama, error: galatBaca } = await ambilSemuaBaris((opsi) =>
      supabaseClient.from(tabel).select("*", opsi).in(kolom, kelompok).order("id", { ascending: true }),
    );
    if (galatBaca) {
      if (cadanganGalatPutus(galatBaca)) throw galatBaca;
      kelompok.forEach((id) => lap.gagal.push({ kunci: String(id), pesan: cadanganPesanGalat(galatBaca) }));
      continue;
    }
    const lamaDari = (id) => (lama || []).filter((r) => String(r[kolom]) === String(id));
    const baru = kelompok.flatMap((id) => milik.get(String(id)) || []);
    const h = baru.length ? await sisip(baru) : { galat: null };
    if (!h.galat) {
      await hapusId((lama || []).map((r) => r.id));
      lap.baru += baru.length;
    } else {
      for (const id of kelompok) await satuJadwal(id, lamaDari(id));
    }
    lap.diganti = (lap.diganti || 0) + (lama || []).length;
    maju(Math.min(i + CADANGAN_PER_KIRIM_JADWAL, target.length), target.length);
  }
}

/* NOMOR URUT: hanya dinaikkan, lewat fungsi database yang sama dengan
   Atur Nomor Urut (tulisan langsung ke tabelnya khusus fungsi nomor). */
async function cadanganPulihkanNomorUrut(baris, lap, maju) {
  const { data, error } = await ambilSemuaBaris((opsi) =>
    supabaseClient.from("document_number_counters").select("doc_type, period_key, last_seq", opsi).order("doc_type", { ascending: true }).order("period_key", { ascending: true }),
  );
  if (error) throw error;
  const spek = CADANGAN_TABEL.document_number_counters;
  const kini = new Map((data || []).map((r) => [cadanganKunciBaris(spek, r), Number(r.last_seq) || 0]));
  let ke = 0;
  for (const r of baris) {
    ke++;
    const k = cadanganKunciBaris(spek, r);
    const nilai = Number(r.last_seq) || 0;
    if (!r.doc_type || r.period_key == null || nilai <= (kini.get(k) || 0)) {
      lap.dilewati++;
      continue;
    }
    const { error: galat } = await supabaseClient.rpc("set_document_counter", {
      p_doc_type: String(r.doc_type),
      p_period_key: String(r.period_key),
      p_last_seq: nilai,
    });
    if (galat) lap.gagal.push({ kunci: `${r.doc_type} / ${r.period_key}`, pesan: cadanganPesanGalat(galat) });
    else if (kini.has(k)) lap.ditimpa++;
    else lap.baru++;
    maju(ke, baris.length);
  }
}

/* BUKU MUTASI Kawasan Berikat: hanya ditambah, lewat fungsi database-nya
   sendiri -- nomor, pencatat & tanda batalnya kembali persis seperti aslinya. */
async function cadanganPulihkanMutasi(baris, lap, maju) {
  for (let i = 0; i < baris.length; i += CADANGAN_PER_KIRIM) {
    const potong = baris.slice(i, i + CADANGAN_PER_KIRIM);
    const { data: masuk, error } = await supabaseClient.rpc("kb_pulihkan_mutasi", { p_baris: potong });
    if (error && cadanganGalatPutus(error)) throw error;
    if (error) lap.gagal.push({ kunci: `${potong[0].nomor}–${potong[potong.length - 1].nomor}`, pesan: cadanganPesanGalat(error) });
    else {
      lap.baru += masuk;
      lap.dilewati += potong.length - masuk;
    }
    maju(i + potong.length, baris.length);
  }
}

/* Memulihkan halaman-halaman yang dipilih. kemajuan(teks) dipanggil
   sepanjang jalan. Mengembalikan laporan { cara, waktu, tabel: [...] }. */
async function cadanganPulihkan(cad, grupDipilih, cara, kemajuan) {
  const lapor = { cara, waktu: new Date().toISOString(), info: cad.info, tabel: [] };
  cadanganAkun.kolom.clear();
  cadanganAkun.hilang.clear();
  const tulisMaju = typeof kemajuan === "function" ? kemajuan : () => {};
  const baris = (tb) => (cad.tabel[tb] && cad.tabel[tb].baris) || null;
  const mulai = (tb) => {
    const lap = cadanganLaporanTabel(tb, baris(tb) || []);
    const sumber = cad.tabel[tb];
    if (sumber && sumber.kolomHilang && sumber.kolomHilang.length)
      lap.catatan.push(tt(`kolom ini tidak ada di lembar, jadi tidak diubah: ${sumber.kolomHilang.join(", ")}`, `these columns are not in the sheet, so they stay unchanged: ${sumber.kolomHilang.join(", ")}`));
    if (sumber && sumber.galat && sumber.galat.length)
      sumber.galat.forEach((g) => lap.gagal.push({ kunci: tt(`baris ${g.baris}`, `row ${g.baris}`), pesan: g.pesan }));
    lapor.tabel.push(lap);
    return lap;
  };
  const maju = (lap) => (n, dari) => tulisMaju(`${lap.lembar} ${cadanganAngka(n)}/${cadanganAngka(dari)}…`);

  /* Sambungan putus / sesi habis di tengah jalan: berhenti, dan laporan
     yang sudah terkumpul tetap dikembalikan (lapor.terhenti) -- yang
     sudah masuk tetap masuk; dijalankan lagi dengan "Tambahkan yang
     hilang saja" melanjutkan sisanya. */
  try {
    await cadanganPulihkanGrup(cad, grupDipilih, cara, { baris, mulai, maju, tulisMaju });
  } catch (e) {
    console.error(e);
    lapor.terhenti = cadanganPesanGalat(e);
  }
  return lapor;
}

async function cadanganPulihkanGrup(cad, grupDipilih, cara, alat) {
  const { baris, mulai, maju, tulisMaju } = alat;
  for (const g of CADANGAN_GRUP) {
    if (g.hanyaCatatan || !grupDipilih.includes(g.kunci)) continue;
    if (g.kunci === "jadwal") {
      const jadwal = baris("shipments");
      if (!jadwal) continue;
      const lap = mulai("shipments");
      tulisMaju(`${lap.lembar}…`);
      const { ditulis, ada } = await cadanganPulihkanTabel("shipments", jadwal, cara, lap, maju(lap));
      /* Barang & transit: jadwal yang BARU ditambahkan (cara "hilang"),
         atau semua jadwal yang ditulis (cara "timpa"). */
      const spek = CADANGAN_TABEL.shipments;
      const sasaran = new Map();
      jadwal.forEach((r) => {
        const k = cadanganKunciBaris(spek, r);
        if (ditulis.has(k) && (cara === "timpa" || !ada.has(k))) sasaran.set(String(r.id), r.id);
      });
      const idSasaran = new Map([...sasaran.entries()].map(([k]) => [k, k]));
      for (const anak of ["shipment_items", "shipment_route_stops"]) {
        const isiAnak = baris(anak);
        if (!isiAnak) continue;
        const lapAnak = mulai(anak);
        if (!sasaran.size) {
          lapAnak.dilewati = isiAnak.length;
          continue;
        }
        tulisMaju(`${lapAnak.lembar}…`);
        await cadanganPulihkanAnak(anak, isiAnak, idSasaran, lapAnak, maju(lapAnak));
      }
      if (sasaran.size && typeof realtimeSiarkanJadwal === "function") realtimeSiarkanJadwal([...sasaran.values()]);
      continue;
    }
    for (const tb of g.tabel) {
      const isi = baris(tb);
      if (!isi) continue;
      const lap = mulai(tb);
      tulisMaju(`${lap.lembar}…`);
      if (tb === "document_number_counters") await cadanganPulihkanNomorUrut(isi, lap, maju(lap));
      else if (tb === "kb_mutasi") await cadanganPulihkanMutasi(isi, lap, maju(lap));
      else await cadanganPulihkanTabel(tb, isi, cara, lap, maju(lap));
    }
  }
}

/* ------------------------------------------------------------------
   PANEL (halaman Akun)
------------------------------------------------------------------ */

function cadanganGambarTerakhir(v) {
  const box = document.getElementById("cadanganTerakhir");
  if (!box) return;
  if (!v || !v.at) {
    box.innerHTML = `<i class="bi bi-clock-history" aria-hidden="true"></i> ${escapeHtml(tt("Belum pernah dicadangkan", "Never backed up"))}`;
    return;
  }
  const hari = typeof delayDaysBetween === "function" ? delayDaysBetween(cadanganTanggalLokal(v.at), todayISO()) : null;
  const lama = hari != null && hari >= 7;
  box.classList.toggle("is-lama", lama);
  box.innerHTML = `<i class="bi ${lama ? "bi-exclamation-triangle" : "bi-clock-history"}" aria-hidden="true"></i> ${escapeHtml(
    tt("Cadangan terakhir:", "Last backup:"),
  )} <b>${escapeHtml(cadanganWaktu(v.at))}</b>${v.oleh ? ` · ${escapeHtml(v.oleh)}` : ""}${
    v.baris != null ? ` · ${escapeHtml(tt(`${cadanganAngka(v.baris)} baris`, `${cadanganAngka(v.baris)} row(s)`))}` : ""
  }${lama ? ` · ${escapeHtml(tt(`${hari} hari lalu`, `${hari} day(s) ago`))}` : ""}`;
}

// Dipanggil saat halaman Akun dibuka (showAccountView)
async function cadanganSegarkan() {
  if (document.getElementById("cadanganPanel")) cadanganGambarTerakhir(await setelanBaca(CADANGAN_KUNCI_TERAKHIR).catch(() => null));
}

function cadanganGambarHasil(lapor) {
  const box = document.getElementById("cadanganHasil");
  if (!box) return;
  const gagal = lapor.tabel.reduce((s, l) => s + l.gagal.length, 0) + (lapor.terhenti ? 1 : 0);
  const caraTeks = lapor.cara === "timpa" ? tt("samakan dengan cadangan", "match the backup") : tt("tambahkan yang hilang saja", "add missing data only");
  const barisLap = lapor.tabel
    .map((l) => {
      const bagian = [
        tt(`${cadanganAngka(l.diBerkas)} di berkas`, `${cadanganAngka(l.diBerkas)} in the file`),
        tt(`${cadanganAngka(l.baru)} ditambahkan`, `${cadanganAngka(l.baru)} added`),
      ];
      if (l.ditimpa) bagian.push(tt(`${cadanganAngka(l.ditimpa)} ditimpa`, `${cadanganAngka(l.ditimpa)} overwritten`));
      if (l.dilewati) bagian.push(tt(`${cadanganAngka(l.dilewati)} dilewati`, `${cadanganAngka(l.dilewati)} skipped`));
      if (l.gagal.length) bagian.push(`<b class="cadangan-merah">${escapeHtml(tt(`${cadanganAngka(l.gagal.length)} gagal`, `${cadanganAngka(l.gagal.length)} failed`))}</b>`);
      const catatan = l.catatan.slice();
      if (l.buang.size)
        catatan.push(
          tt(
            `kolom ini belum ada di database, jadi dilewati: ${[...l.buang].join(", ")}. Jalankan migrasinya, lalu pulihkan lagi`,
            `these columns are not in the database yet, so they were skipped: ${[...l.buang].join(", ")}. Run their migration, then restore again`,
          ),
        );
      if (l.akunDikosongkan.size)
        catatan.push(tt(`akunnya sudah tidak ada, jadi dikosongkan: ${[...l.akunDikosongkan].join(", ")}`, `cleared because their account no longer exists: ${[...l.akunDikosongkan].join(", ")}`));
      const contoh = l.gagal.slice(0, 5).map((g) => `<li><code>${escapeHtml(String(g.kunci))}</code> ${escapeHtml(g.pesan)}</li>`).join("");
      return `<li>
          <div><b>${escapeHtml(l.lembar)}</b> <span class="cadangan-lap-angka">${bagian.map((x) => (x.startsWith("<b") ? x : escapeHtml(x))).join(" · ")}</span></div>
          ${catatan.length ? `<div class="cadangan-lap-catatan">${catatan.map(escapeHtml).join("<br>")}</div>` : ""}
          ${contoh ? `<ul class="cadangan-lap-gagal">${contoh}${l.gagal.length > 5 ? `<li>${escapeHtml(tt(`… dan ${l.gagal.length - 5} lagi`, `… and ${l.gagal.length - 5} more`))}</li>` : ""}</ul>` : ""}
        </li>`;
    })
    .join("");
  /* DATABASE BARU (semua tabel yang dipulihkan kosong sebelumnya): id angka
     yang disisipkan apa adanya tidak memajukan urutan id-nya -- data baru
     berikutnya akan bertabrakan. Database lama tidak perlu: urutannya sudah
     melewati id-id itu. */
  const tabelBiasa = lapor.tabel.filter((l) => l.kosongSebelum != null);
  const databaseBaru = tabelBiasa.length > 0 && tabelBiasa.every((l) => l.kosongSebelum);
  const urutan = databaseBaru ? tabelBiasa.filter((l) => l.idAngka).map((l) => l.tabel) : [];
  const sqlUrutan = urutan
    .map((tb) => `select setval(pg_get_serial_sequence('public.${tb}', 'id'), coalesce((select max(id) from public.${tb}), 1));`)
    .join("\n");
  box.innerHTML = `<div class="cadangan-lap${gagal ? " is-gagal" : ""}">
      <div class="cadangan-lap-judul"><i class="bi ${gagal ? "bi-exclamation-triangle-fill" : "bi-check-circle-fill"}" aria-hidden="true"></i>
        ${escapeHtml(
          lapor.terhenti
            ? tt("Pemulihan terhenti", "Restore stopped")
            : gagal
              ? tt("Pemulihan selesai dengan catatan", "Restore finished with notes")
              : tt("Pemulihan selesai", "Restore finished"),
        )}
        <span class="cadangan-lap-sub">${escapeHtml(cadanganWaktu(lapor.waktu))} · ${escapeHtml(caraTeks)}${
          lapor.info && lapor.info.dibuat ? ` · ${escapeHtml(tt(`cadangan ${cadanganWaktu(lapor.info.dibuat)}`, `backup of ${cadanganWaktu(lapor.info.dibuat)}`))}` : ""
        }</span></div>
      ${
        lapor.terhenti
          ? `<div class="cadangan-lap-catatan cadangan-merah">${escapeHtml(
              tt(
                `${lapor.terhenti}. Yang sudah masuk tetap tersimpan. Untuk melanjutkan, pulihkan lagi dengan "Tambahkan yang hilang saja".`,
                `${lapor.terhenti}. What was restored stays saved. To continue, restore again with "Add missing data only".`,
              ),
            )}</div>`
          : ""
      }
      <ul class="cadangan-lap-daftar">${barisLap || `<li>${escapeHtml(tt("Tidak ada yang dipulihkan.", "Nothing was restored."))}</li>`}</ul>
      ${
        sqlUrutan
          ? `<div class="cadangan-lap-catatan">${escapeHtml(
              tt(
                "Databasenya baru? Jalankan ini sekali di Supabase › SQL Editor supaya nomor data baru tidak bertabrakan:",
                "Is this a new database? Run this once in Supabase › SQL Editor so new record numbers don't collide:",
              ),
            )}<pre class="cadangan-sql">${escapeHtml(sqlUrutan)}</pre></div>`
          : ""
      }
      <button type="button" class="btn btn-form-cancel mst-tombol" data-cadangan-muat-ulang><i class="bi bi-arrow-clockwise" aria-hidden="true"></i> <span>${escapeHtml(
        tt("Muat ulang aplikasi", "Reload the app"),
      )}</span></button>
    </div>`;
  if (lapor.tabel.some((l) => l.gagal.length))
    console.warn("Cadangan data — baris yang gagal dipulihkan:", lapor.tabel.filter((l) => l.gagal.length).map((l) => ({ lembar: l.lembar, gagal: l.gagal })));
}

// "1 schedule" / "3 schedules" -- bahasa Indonesia tanpa bentuk jamak
const cadanganJumlah = (n, id, satu, banyak) => tt(`${cadanganAngka(n)} ${id}`, `${cadanganAngka(n)} ${n === 1 ? satu : banyak}`);

function cadanganRingkasGrup(cad, g) {
  const n = (tb) => (cad.tabel[tb] && cad.tabel[tb].baris ? cad.tabel[tb].baris.length : 0);
  const ada = g.tabel.some((tb) => cad.tabel[tb] && cad.tabel[tb].lembarAda);
  if (!ada) return null;
  const j = (tb, id, satu, banyak) => cadanganJumlah(n(tb), id, satu, banyak);
  const bagian = {
    jadwal: () => [j("shipments", "jadwal", "schedule", "schedules"), j("shipment_items", "barang", "item", "items"), j("shipment_route_stops", "transit", "transit stop", "transit stops")],
    docnum: () => [j("document_numbers", "nomor", "number", "numbers"), j("document_number_counters", "nomor urut", "counter", "counters")],
    masterlist: () => [j("masterlists", "dokumen", "document", "documents"), j("masterlist_items", "baris", "line", "lines"), j("masterlist_usages", "realisasi", "usage", "usages")],
    pengaturan: () => [j("report_settings", "pengaturan", "setting", "settings")],
    kb: () => [j("kb_dokumen", "dokumen BC", "BC document", "BC documents"), j("kb_barang", "barang", "item", "items"), j("kb_mutasi", "mutasi", "movement", "movements")],
    // Cadangan lama tanpa lembar tarif preferensi: tidak disebut "0 tarif preferensi"
    hscode: () =>
      [j("hs_code_master", "HS Code", "HS Code", "HS Codes")].concat(
        cad.tabel.hs_tarif_preferensi && cad.tabel.hs_tarif_preferensi.lembarAda ? [j("hs_tarif_preferensi", "tarif preferensi", "preferential rate", "preferential rates")] : [],
      ),
  }[g.kunci];
  return bagian ? bagian().join(" · ") : "";
}

// Berkas dipilih -> dibaca -> pilihan halaman & cara -> dipulihkan
async function cadanganBukaBerkas(berkas) {
  if (!berkas) return;
  if (!cadanganBoleh()) {
    if (typeof requireEdit === "function") requireEdit();
    return;
  }
  if (cadanganSibuk) return;
  cadanganSibuk = true;
  cadanganAturTombol("btnCadanganPulihkan", true, tt("Membaca berkas…", "Reading the file…"));
  let cad = null;
  try {
    cad = await cadanganUraiBerkas(await berkas.arrayBuffer());
  } catch (e) {
    console.error(e);
    showToast(e && e.message ? e.message : tt("Berkas tidak bisa dibaca.", "The file could not be read."), "danger");
  } finally {
    cadanganSibuk = false;
    cadanganAturTombol("btnCadanganPulihkan", false);
  }
  if (cad) cadanganTawarkan(cad, berkas.name);
}

function cadanganTawarkan(cad, namaBerkas) {
  const pilihan = [];
  CADANGAN_GRUP.forEach((g) => {
    if (g.hanyaCatatan) return;
    const ringkas = cadanganRingkasGrup(cad, g);
    if (ringkas != null) pilihan.push({ value: g.kunci, label: g.nama(), hint: ringkas });
  });
  if (!pilihan.length) {
    showToast(tt("Berkas cadangan ini tidak berisi data yang bisa dipulihkan.", "This backup file has no data to restore."), "warning");
    return;
  }
  const info = cad.info || {};
  showPrompt({
    title: tt("Pulihkan dari Cadangan", "Restore from Backup"),
    icon: "bi-database-up",
    rincian: [
      [tt("Berkas", "File"), namaBerkas],
      [tt("Dibuat", "Made"), cadanganWaktu(info.dibuat) || "?"],
      [tt("Oleh", "By"), info.oleh],
    ],
    ck: tt("Akun tidak ikut dipulihkan, dan data yang dibuat setelah cadangan ini tidak dihapus.", "Accounts are not restored, and data created after this backup is not deleted."),
    fields: [
      {
        key: "cara",
        label: tt("Cara memulihkan", "How to restore"),
        type: "select",
        value: "hilang",
        options: [
          { value: "hilang", label: tt("Tambahkan yang hilang saja", "Add missing data only") },
          { value: "timpa", label: tt("Samakan dengan cadangan", "Match the backup") },
        ],
        ck: ckDaftar([
          tt("<b>Tambahkan yang hilang saja</b>: data yang ada tidak diubah.", "<b>Add missing data only</b>: existing data is not changed."),
          tt("<b>Samakan dengan cadangan</b>: data yang sama ditimpa.", "<b>Match the backup</b>: the same data is overwritten."),
        ]),
      },
      {
        key: "grup",
        label: tt("Halaman yang dipulihkan", "Pages to restore"),
        type: "checks",
        value: pilihan.map((p) => p.value),
        options: pilihan,
      },
    ],
    okText: tt("Pulihkan", "Restore"),
    tanpaPintasan: true,
    busyText: tt("Memulihkan…", "Restoring…"),
    onSubmit: (nilai) => {
      if (!nilai.grup || !nilai.grup.length) return tt("Pilih paling sedikit satu halaman.", "Choose at least one page.");
      cadanganSibuk = true;
      return cadanganPulihkan(cad, nilai.grup, nilai.cara === "timpa" ? "timpa" : "hilang", cadanganTulisKemajuan).then(
        (lapor) => {
          cadanganSibuk = false;
          cadanganGambarHasil(lapor);
          const gagal = lapor.tabel.reduce((s, l) => s + l.gagal.length, 0);
          const masuk = lapor.tabel.reduce((s, l) => s + l.baru + l.ditimpa, 0);
          showToast(
            lapor.terhenti
              ? tt(`Pemulihan terhenti (${lapor.terhenti}). ${cadanganAngka(masuk)} baris sudah dipulihkan. Rinciannya di panel Cadangan Data.`, `The restore stopped (${lapor.terhenti}). ${cadanganAngka(masuk)} row(s) were restored. See the Data Backup panel for details.`)
              : gagal
              ? tt(`Pemulihan selesai: ${cadanganAngka(masuk)} baris dipulihkan, ${cadanganAngka(gagal)} gagal. Rinciannya di panel Cadangan Data.`, `Restore finished: ${cadanganAngka(masuk)} row(s) restored, ${cadanganAngka(gagal)} failed. See the Data Backup panel for details.`)
              : tt(`Pemulihan selesai: ${cadanganAngka(masuk)} baris dipulihkan.`, `Restore finished: ${cadanganAngka(masuk)} row(s) restored.`),
            lapor.terhenti ? "danger" : gagal ? "warning" : "success",
          );
          // Papan jadwal ikut segar tanpa memuat ulang halaman
          if (nilai.grup.includes("jadwal") && typeof loadShipments === "function") loadShipments({ diam: true });
          const panel = document.getElementById("cadanganHasil");
          if (panel && typeof panel.scrollIntoView === "function") requestAnimationFrame(() => panel.scrollIntoView({ block: "nearest", behavior: "smooth" }));
          return null;
        },
        (e) => {
          cadanganSibuk = false;
          console.error(e);
          return tt(`Pemulihan terhenti: ${cadanganPesanGalat(e)}`, `The restore stopped: ${cadanganPesanGalat(e)}`);
        },
      );
    },
  });
}

// Kemajuan di tombol Pulihkan pop-up yang sedang berputar (aturPromptSibuk, feedback.js)
function cadanganTulisKemajuan(teks) {
  const ok = document.getElementById("promptOk");
  if (!ok || ok.dataset.teks == null) return;
  ok.innerHTML = `<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> ${escapeHtml(teks)}`;
}

(function pasangCadangan() {
  const panel = document.getElementById("cadanganPanel");
  if (!panel) return;
  const berkas = document.getElementById("cadanganBerkas");
  panel.addEventListener("click", (e) => {
    if (e.target.closest("#btnCadanganUnduh")) return void cadanganUnduh();
    if (e.target.closest("#btnCadanganPulihkan")) {
      if (cadanganSibuk) return;
      if (!cadanganBoleh()) {
        if (typeof requireEdit === "function") requireEdit();
        return;
      }
      if (berkas) {
        berkas.value = "";
        berkas.click();
      }
      return;
    }
    if (e.target.closest("[data-cadangan-muat-ulang]")) location.reload();
  });
  if (berkas) berkas.addEventListener("change", () => cadanganBukaBerkas(berkas.files && berkas.files[0]));
})();
