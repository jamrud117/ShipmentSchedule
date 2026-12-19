"use strict";

/* ==================================================================
   CADANGAN LAMPIRAN -- BERKAS DI SUPABASE STORAGE KE SATU .ZIP, DAN
   PULIHKAN (modul tunda, sesudah cadangan-data.js; panel "Cadangan
   data" di halaman Akun -- khusus EXIM). Audit 6 Des 2026, F-07.

   Cadangan Excel (cadangan-data.js) hanya menyimpan RUJUKAN lampiran
   (path di bucket), bukan berkasnya. Kalau bucket hilang / terhapus,
   jadwal hasil pulihan menunjuk berkas yang tidak ada lagi. Di sini
   berkasnya sendiri yang dicadangkan:

   UNDUH LAMPIRAN (cadanganLampiranUnduh): semua lampiran yang DIRUJUK
   data -- tahap Progres Dokumen & Dokumen Pelengkap jadwal, Bukti Bayar
   Pengajuan Dana -- diunduh satu per satu lalu dikemas jadi satu .zip
   (tanpa kompresi: PDF & foto memang sudah terkompresi) berisi:
     manifest.json   path, nama, ukuran, jenis, SHA-256, dirujuk siapa;
                     juga lampiran yang dirujuk tapi TIDAK ADA di bucket
     lampiran-jadwal/<path>   berkasnya, di path yang sama dengan bucket
   Unduhan ini terhitung kuota egress paket Supabase: jumlah & ukurannya
   ditanyakan dulu.

   PULIHKAN LAMPIRAN (cadanganLampiranPulihkan): .zip itu dibaca di
   peramban, tiap berkas dicocokkan dengan SHA-256 di manifest (rusak =
   dilewati), lalu diunggah ke path-nya HANYA bila belum ada di bucket
   (upsert: false) -- berkas yang ada tidak pernah ditimpa. ZIP yang
   dikemas ulang dengan kompresi (Windows "Compressed folder") tetap
   terbaca di peramban yang punya DecompressionStream.
================================================================== */

const CL_JENIS = "cadangan-lampiran-ddi";
const CL_VERSI = 1;
const CL_FOLDER = BUCKET_LAMPIRAN + "/";
// ZIP biasa (bukan ZIP64): di bawah 4 GB & 65.535 berkas -- jauh di atas kuota Storage paket Free
const CL_MAKS_BYTE = 3.9 * 1024 * 1024 * 1024;
const CL_MAKS_BERKAS = 65000;

/* ---------------- ZIP kecil: tulis (tanpa kompresi) & baca ---------------- */

const CL_CRC_TABEL = (() => {
  const tabel = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabel[n] = c >>> 0;
  }
  return tabel;
})();
function clCrc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CL_CRC_TABEL[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

async function clSha256(bytes) {
  const subtle = typeof crypto !== "undefined" && crypto && crypto.subtle;
  if (!subtle) return "";
  const h = new Uint8Array(await subtle.digest("SHA-256", bytes));
  return [...h].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Waktu DOS (format ZIP), waktu setempat
function clWaktuDos(d) {
  const x = d instanceof Date && !isNaN(d) ? d : new Date();
  const waktu = (x.getHours() << 11) | (x.getMinutes() << 5) | Math.floor(x.getSeconds() / 2);
  const tanggal = (Math.max(0, x.getFullYear() - 1980) << 9) | ((x.getMonth() + 1) << 5) | x.getDate();
  return { waktu, tanggal };
}

/* entri: [{ nama, isi: Uint8Array }] -> Blob .zip (metode STORE, nama UTF-8) */
function clZipTulis(entri, kapan) {
  const enc = new TextEncoder();
  const { waktu, tanggal } = clWaktuDos(kapan);
  const bagian = [];
  const pusat = [];
  let letak = 0;
  entri.forEach((e) => {
    const nama = enc.encode(e.nama);
    const isi = e.isi;
    const crc = clCrc32(isi);
    const lokal = new DataView(new ArrayBuffer(30));
    lokal.setUint32(0, 0x04034b50, true);
    lokal.setUint16(4, 20, true);
    lokal.setUint16(6, 0x0800, true); // nama UTF-8
    lokal.setUint16(8, 0, true); // STORE
    lokal.setUint16(10, waktu, true);
    lokal.setUint16(12, tanggal, true);
    lokal.setUint32(14, crc, true);
    lokal.setUint32(18, isi.length, true);
    lokal.setUint32(22, isi.length, true);
    lokal.setUint16(26, nama.length, true);
    lokal.setUint16(28, 0, true);
    bagian.push(lokal.buffer, nama, isi);
    const p = new DataView(new ArrayBuffer(46));
    p.setUint32(0, 0x02014b50, true);
    p.setUint16(4, 20, true);
    p.setUint16(6, 20, true);
    p.setUint16(8, 0x0800, true);
    p.setUint16(10, 0, true);
    p.setUint16(12, waktu, true);
    p.setUint16(14, tanggal, true);
    p.setUint32(16, crc, true);
    p.setUint32(20, isi.length, true);
    p.setUint32(24, isi.length, true);
    p.setUint16(28, nama.length, true);
    p.setUint32(42, letak, true);
    pusat.push(p.buffer, nama);
    letak += 30 + nama.length + isi.length;
  });
  const ukuranPusat = pusat.reduce((n, b) => n + b.byteLength, 0);
  const akhir = new DataView(new ArrayBuffer(22));
  akhir.setUint32(0, 0x06054b50, true);
  akhir.setUint16(8, entri.length, true);
  akhir.setUint16(10, entri.length, true);
  akhir.setUint32(12, ukuranPusat, true);
  akhir.setUint32(16, letak, true);
  return new Blob(bagian.concat(pusat, [akhir.buffer]), { type: "application/zip" });
}

async function clInflasi(bytes) {
  if (typeof DecompressionStream === "undefined") {
    throw new Error(tt("ZIP ini terkompresi dan peramban ini tidak bisa membukanya. Pakai berkas .zip asli hasil Unduh Lampiran.",
      "This ZIP is compressed and this browser cannot open it. Use the original .zip from Download Attachments."));
  }
  const aliran = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(aliran).arrayBuffer());
}

/* ArrayBuffer .zip -> Map(nama -> async () => Uint8Array). Hanya STORE &
   DEFLATE, tanpa ZIP64 / enkripsi -- cukup untuk berkas buatan sendiri. */
function clZipBaca(buf) {
  const v = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error(tt("Berkas ini bukan ZIP.", "This file is not a ZIP."));
  const jumlah = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const isi = new Map();
  for (let i = 0; i < jumlah; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error(tt("Daftar isi ZIP rusak.", "The ZIP directory is damaged."));
    const metode = v.getUint16(p + 10, true);
    const ukuranZip = v.getUint32(p + 20, true);
    const panjangNama = v.getUint16(p + 28, true);
    const panjangEkstra = v.getUint16(p + 30, true);
    const panjangKomentar = v.getUint16(p + 32, true);
    const lokal = v.getUint32(p + 42, true);
    const nama = dec.decode(new Uint8Array(buf, p + 46, panjangNama));
    p += 46 + panjangNama + panjangEkstra + panjangKomentar;
    if (nama.endsWith("/")) continue;
    const mulai = lokal + 30 + v.getUint16(lokal + 26, true) + v.getUint16(lokal + 28, true);
    const mentah = new Uint8Array(buf, mulai, ukuranZip);
    isi.set(nama, async () => {
      if (metode === 0) return mentah;
      if (metode === 8) return clInflasi(mentah);
      throw new Error(tt(`Metode kompresi ZIP ${metode} tidak didukung.`, `ZIP compression method ${metode} is not supported.`));
    });
  }
  return isi;
}

/* ---------------- lampiran yang dirujuk data ---------------- */

/* Dari baris database (bentuk cadanganAmbilTabel): path -> { path, nama,
   ukuran, tipe, dirujuk: [teks] }. */
function clKumpulkanRujukan(jadwal, nomorDokumen) {
  const peta = new Map();
  const tambah = (daftar, oleh) =>
    rapikanBerkas(daftar).forEach((b) => {
      const ada = peta.get(b.path);
      if (ada) {
        if (ada.dirujuk.indexOf(oleh) < 0) ada.dirujuk.push(oleh);
        return;
      }
      peta.set(b.path, { path: b.path, nama: b.nama, ukuran: b.ukuran, tipe: b.tipe, dirujuk: [oleh] });
    });
  const json = (v) => {
    if (v && typeof v === "object") return v;
    try {
      return v ? JSON.parse(v) : null;
    } catch (e) {
      return null;
    }
  };
  (jadwal || []).forEach((r) => {
    const oleh = [tt("Jadwal", "Schedule"), r.party, r.invoice ? "Inv " + r.invoice : ""].filter(Boolean).join(" · ");
    const progres = json(r.doc_progress) || {};
    Object.keys(progres).forEach((k) => tambah(progres[k] && progres[k].berkas, oleh));
    const dok = json(r.dokumen_pelengkap) || {};
    Object.keys(dok).forEach((j) => (Array.isArray(dok[j]) ? dok[j] : []).forEach((d) => tambah(d && d.berkas, oleh)));
  });
  (nomorDokumen || []).forEach((r) => {
    const p = json(r.payload) || {};
    if (p.paidProof) tambah(p.paidProof, [tt("Pengajuan Dana", "Fund Request"), r.doc_number].filter(Boolean).join(" "));
    // Foto lampiran Surat bea cukai (surat-bc-foto.js) -- di bucket yang sama
    if (Array.isArray(p.lampiran)) tambah(p.lampiran.map((l) => l && l.foto).filter((f) => f && f.path), [tt("Surat", "Letter"), r.doc_number].filter(Boolean).join(" "));
  });
  return [...peta.values()].sort((a, b) => a.path.localeCompare(b.path));
}

function clNamaBerkas(iso) {
  const d = new Date(iso);
  const jam = `${cadanganDuaDigit(d.getHours())}${cadanganDuaDigit(d.getMinutes())}`;
  return `${tt("Lampiran", "Attachments")}_EXIM_DDI_${cadanganTanggalLokal(iso)}_${jam}.zip`;
}

const clMegabyte = (n) => ukuranBerkasTeks(n);
const clBelumAdaDiBucket = (e) => !!e && (Number(e.statusCode || e.status) === 404 || /not.?found|tidak ditemukan|object not found/i.test(String(e.message || "")));
const clSudahAda = (e) => !!e && (Number(e.statusCode || e.status) === 409 || /already exists|duplicate/i.test(String(e.message || "")));

function clTanya(pesan, opsi) {
  return new Promise((selesai) => {
    let beres = false;
    const putus = (x) => {
      if (!beres) {
        beres = true;
        selesai(x);
      }
    };
    if (typeof confirmModalEl !== "undefined" && confirmModalEl) confirmModalEl.addEventListener("hidden.bs.modal", () => putus(false), { once: true });
    showConfirm(pesan, () => putus(true), Object.assign({ tone: "primary", onCancel: () => putus(false) }, opsi));
  });
}

/* ---------------- UNDUH ---------------- */

async function cadanganLampiranUnduh() {
  if (cadanganSibuk) return;
  if (!cadanganBoleh()) {
    if (typeof requireEdit === "function") requireEdit();
    return;
  }
  cadanganSibuk = true;
  const ID = "btnCadanganLampiranUnduh";
  cadanganAturTombol(ID, true, tt("Mencari lampiran…", "Finding attachments…"));
  try {
    const [jadwal, nomor] = await Promise.all([cadanganAmbilTabel("shipments"), cadanganAmbilTabel("document_numbers")]);
    const daftar = clKumpulkanRujukan(jadwal || [], nomor || []);
    if (!daftar.length) {
      showToast(tt("Belum ada lampiran yang dirujuk data — tidak ada yang perlu dicadangkan.", "No attachments are referenced by the data yet — nothing to back up."), "info");
      return;
    }
    const total = daftar.reduce((n, b) => n + (Number(b.ukuran) || 0), 0);
    if (daftar.length > CL_MAKS_BERKAS || total > CL_MAKS_BYTE) {
      throw new Error(tt("Lampiran terlalu banyak / besar untuk satu ZIP.", "Too many / too large attachments for one ZIP."));
    }
    cadanganAturTombol(ID, false);
    const lanjut = await clTanya(
      tt(
        `${cadanganAngka(daftar.length)} lampiran (±${clMegabyte(total)}) akan diunduh dari Supabase Storage dan dikemas jadi satu berkas .zip.\n\nUnduhan ini terhitung kuota egress paket Supabase Anda — cukup dilakukan berkala (mis. sebulan sekali), simpan .zip-nya bersama cadangan Excel.`,
        `${cadanganAngka(daftar.length)} attachments (±${clMegabyte(total)}) will be downloaded from Supabase Storage and packed into one .zip file.\n\nThis download counts toward your Supabase plan's egress quota — doing it periodically (e.g. monthly) is enough; keep the .zip with the Excel backup.`,
      ),
      { title: tt("Unduh Lampiran", "Download Attachments"), confirmText: tt("Unduh", "Download"), cancelText: tt("Batal", "Cancel"), icon: "bi-file-earmark-zip" },
    );
    if (!lanjut) return;
    const entri = [];
    const manifest = {
      jenis: CL_JENIS,
      versi: CL_VERSI,
      dibuat: new Date().toISOString(),
      oleh: cadanganNamaSaya(),
      bucket: BUCKET_LAMPIRAN,
      berkas: [],
      hilang: [],
    };
    for (let i = 0; i < daftar.length; i++) {
      const b = daftar[i];
      cadanganAturTombol(ID, true, tt(`Mengunduh ${i + 1}/${daftar.length}…`, `Downloading ${i + 1}/${daftar.length}…`));
      const { data, error } = await storageLampiran().download(b.path);
      if (error || !data) {
        if (!error || clBelumAdaDiBucket(error)) {
          manifest.hilang.push({ path: b.path, nama: b.nama, dirujuk: b.dirujuk });
          continue;
        }
        throw error;
      }
      const isi = new Uint8Array(await data.arrayBuffer());
      manifest.berkas.push({ path: b.path, nama: b.nama, ukuran: isi.length, tipe: b.tipe || data.type || "", sha256: await clSha256(isi), dirujuk: b.dirujuk });
      entri.push({ nama: CL_FOLDER + b.path, isi });
    }
    manifest.jumlah = manifest.berkas.length;
    manifest.ukuran = manifest.berkas.reduce((n, b) => n + b.ukuran, 0);
    cadanganAturTombol(ID, true, tt("Mengemas ZIP…", "Packing ZIP…"));
    const zip = clZipTulis([{ nama: "manifest.json", isi: new TextEncoder().encode(JSON.stringify(manifest, null, 2)) }].concat(entri), new Date(manifest.dibuat));
    const tautan = document.createElement("a");
    tautan.href = URL.createObjectURL(zip);
    tautan.download = clNamaBerkas(manifest.dibuat);
    document.body.appendChild(tautan);
    tautan.click();
    document.body.removeChild(tautan);
    setTimeout(() => URL.revokeObjectURL(tautan.href), 1500);
    const hilang = manifest.hilang.length;
    showToast(
      tt(
        `Lampiran diunduh: ${cadanganAngka(manifest.jumlah)} berkas (${clMegabyte(manifest.ukuran)}).${hilang ? ` ${cadanganAngka(hilang)} lampiran dirujuk data tetapi tidak ada di Storage — tercatat di manifest.json.` : ""}`,
        `Attachments downloaded: ${cadanganAngka(manifest.jumlah)} files (${clMegabyte(manifest.ukuran)}).${hilang ? ` ${cadanganAngka(hilang)} attachments are referenced by the data but missing from Storage — listed in manifest.json.` : ""}`,
      ),
      hilang ? "warning" : "success",
    );
  } catch (e) {
    console.error(e);
    showToast(tt(`Lampiran gagal dicadangkan: ${cadanganPesanGalat(e)}`, `The attachments could not be backed up: ${cadanganPesanGalat(e)}`), "danger");
  } finally {
    cadanganSibuk = false;
    cadanganAturTombol(ID, false);
  }
}

/* ---------------- PULIHKAN ---------------- */

/* Hasil: { dipulihkan, sudahAda, rusak: [path], gagal: [{ path, pesan }], hilang } */
async function cadanganLampiranPulihkanBuf(buf, kemajuan) {
  const zip = clZipBaca(buf);
  const ambilManifest = zip.get("manifest.json");
  if (!ambilManifest) throw new Error(tt("manifest.json tidak ada — ini bukan berkas Unduh Lampiran.", "manifest.json is missing — this is not a Download Attachments file."));
  let manifest;
  try {
    manifest = JSON.parse(new TextDecoder().decode(await ambilManifest()));
  } catch (e) {
    throw new Error(tt("manifest.json rusak.", "manifest.json is damaged."));
  }
  if (!manifest || manifest.jenis !== CL_JENIS || !Array.isArray(manifest.berkas)) {
    throw new Error(tt("manifest.json bukan dari Unduh Lampiran aplikasi ini.", "manifest.json is not from this app's Download Attachments."));
  }
  const hasil = { dipulihkan: 0, sudahAda: 0, rusak: [], gagal: [], hilang: (manifest.hilang || []).length, jumlah: manifest.berkas.length };
  for (let i = 0; i < manifest.berkas.length; i++) {
    const b = manifest.berkas[i];
    if (typeof kemajuan === "function") kemajuan(i + 1, manifest.berkas.length);
    const ambil = zip.get(CL_FOLDER + b.path);
    if (!ambil || typeof b.path !== "string" || !b.path || b.path.indexOf("..") >= 0) {
      hasil.rusak.push(b.path);
      continue;
    }
    let isi;
    try {
      isi = await ambil();
    } catch (e) {
      hasil.rusak.push(b.path);
      continue;
    }
    const sidik = b.sha256 ? await clSha256(isi) : "";
    if (b.sha256 && sidik && sidik !== b.sha256) {
      hasil.rusak.push(b.path);
      continue;
    }
    const jenis = LAMPIRAN_JENIS[ekstensiLampiran(b.path)] || "application/octet-stream";
    const { error } = await storageLampiran().upload(b.path, new Blob([isi], { type: jenis }), { contentType: jenis, upsert: false });
    if (!error) hasil.dipulihkan++;
    else if (clSudahAda(error)) hasil.sudahAda++;
    else hasil.gagal.push({ path: b.path, pesan: cadanganPesanGalat(error) });
  }
  return hasil;
}

async function cadanganLampiranPulihkan(berkas) {
  if (!berkas || cadanganSibuk) return;
  if (!cadanganBoleh()) {
    if (typeof requireEdit === "function") requireEdit();
    return;
  }
  cadanganSibuk = true;
  const ID = "btnCadanganLampiranPulihkan";
  cadanganAturTombol(ID, true, tt("Membaca ZIP…", "Reading ZIP…"));
  try {
    const h = await cadanganLampiranPulihkanBuf(await berkas.arrayBuffer(), (ke, dari) =>
      cadanganAturTombol(ID, true, tt(`Memulihkan ${ke}/${dari}…`, `Restoring ${ke}/${dari}…`)),
    );
    const bagian = [
      tt(`${cadanganAngka(h.dipulihkan)} lampiran dikembalikan`, `${cadanganAngka(h.dipulihkan)} attachments put back`),
      tt(`${cadanganAngka(h.sudahAda)} sudah ada (tidak ditimpa)`, `${cadanganAngka(h.sudahAda)} already there (not overwritten)`),
    ];
    if (h.rusak.length) bagian.push(tt(`${cadanganAngka(h.rusak.length)} rusak / tidak cocok dengan manifest (dilewati)`, `${cadanganAngka(h.rusak.length)} damaged / not matching the manifest (skipped)`));
    if (h.gagal.length) bagian.push(tt(`${cadanganAngka(h.gagal.length)} ditolak Storage: ${h.gagal[0].pesan}`, `${cadanganAngka(h.gagal.length)} rejected by Storage: ${h.gagal[0].pesan}`));
    showToast(bagian.join(" · ") + ".", h.rusak.length || h.gagal.length ? "warning" : "success", { tetap: !!(h.rusak.length || h.gagal.length) });
  } catch (e) {
    console.error(e);
    showToast(tt(`Lampiran gagal dipulihkan: ${cadanganPesanGalat(e)}`, `The attachments could not be restored: ${cadanganPesanGalat(e)}`), "danger");
  } finally {
    cadanganSibuk = false;
    cadanganAturTombol(ID, false);
  }
}

(function pasangCadanganLampiran() {
  const panel = document.getElementById("cadanganPanel");
  if (!panel) return;
  const berkas = document.getElementById("cadanganLampiranBerkas");
  panel.addEventListener("click", (e) => {
    if (e.target.closest("#btnCadanganLampiranUnduh")) return void cadanganLampiranUnduh();
    if (e.target.closest("#btnCadanganLampiranPulihkan")) {
      if (cadanganSibuk) return;
      if (!cadanganBoleh()) {
        if (typeof requireEdit === "function") requireEdit();
        return;
      }
      if (berkas) {
        berkas.value = "";
        berkas.click();
      }
    }
  });
  if (berkas) berkas.addEventListener("change", () => cadanganLampiranPulihkan(berkas.files && berkas.files[0]));
})();
