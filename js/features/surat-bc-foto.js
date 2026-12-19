"use strict";

/* ==================================================================
   FOTO LAMPIRAN SURAT BEA CUKAI -- DI SUPABASE STORAGE, BUKAN DATABASE

   Dulu foto Surat Keterangan Fungsi Barang ikut tersimpan sebagai teks
   base64 di payload document_numbers: tiap foto ±100 KB menambah isi
   DATABASE (kuota 500 MB paket gratis) dan ikut terunduh setiap kali
   riwayat Surat dibuka. Kini:

     - foto DIPERKECIL di peramban (sisi terpanjang SURAT_FOTO_SISI px,
       JPEG mutu SURAT_FOTO_MUTU -- ±150-250 KB, tetap tajam dicetak
       selebar 8 cm), lalu
     - DIUNGGAH ke bucket lampiran yang sudah ada (BUCKET_LAMPIRAN,
       js/data/lampiran.js; folder SURAT_FOTO_FOLDER) SAAT NOMOR TERBIT /
       PERUBAHAN DISIMPAN -- bukan saat dipilih, jadi form yang batal
       diisi tidak meninggalkan berkas yatim;
     - payload hanya menyimpan rujukannya, bentuknya sama dengan
       lampiran lain: { path, nama, ukuran, tipe, at, by } (rapikanBerkas).

   Storage punya kuota sendiri (1 GB paket gratis), terpisah dari database.
   Foto yang dilepas dari surat, diganti, atau suratnya dihapus ikut
   dihapus dari bucket SESUDAH simpanan / penghapusannya berhasil.

   Surat lama yang fotonya masih base64 tetap terbaca & tercetak; begitu
   suratnya disimpan ulang (Perbaiki Isian), fotonya ikut dipindah ke
   Storage dan payload-nya mengecil sendiri.

   Untuk cetak & Word, foto diunduh sekali lalu diingat selama halaman
   terbuka (suratFotoIngat) -- mengunduh banyak surat sekaligus tidak
   mengambil foto yang sama berulang-ulang.
================================================================== */

const SURAT_FOTO_FOLDER = "surat-foto";
const SURAT_FOTO_SISI = 1280; // px, sisi terpanjang sesudah diperkecil
const SURAT_FOTO_MUTU = 0.8; // mutu JPEG
const SURAT_FOTO_MAKS_MB = 25; // berkas asli yang lebih besar ditolak sebelum dibaca
const SURAT_FOTO_TANDA_URL_DETIK = 3600;

/* ---------- bentuk rujukan foto ----------

   Satu foto di daftar lampiran surat bisa berupa:
     { path, nama, ukuran, tipe, at, by }      sudah di Storage
     { dataUrl, nama, ukuran, tipe, baru }     dipilih di form, belum diunggah
     "data:image/jpeg;base64,..."              surat lama (sebelum Des 2026) */
function suratFotoRapi(f) {
  if (!f) return null;
  if (typeof f === "string") return /^data:image\//i.test(f) ? { dataUrl: f, nama: "", ukuran: Math.round((f.length * 3) / 4), tipe: "", lama: true } : null;
  if (typeof f !== "object") return null;
  if (typeof f.path === "string" && f.path.trim()) {
    return { path: f.path, nama: String(f.nama || ""), ukuran: Math.max(0, Number(f.ukuran) || 0), tipe: String(f.tipe || ""), at: String(f.at || ""), by: String(f.by || "") };
  }
  if (typeof f.dataUrl === "string" && /^data:image\//i.test(f.dataUrl)) {
    const out = { dataUrl: f.dataUrl, nama: String(f.nama || ""), ukuran: Math.max(0, Number(f.ukuran) || 0), tipe: String(f.tipe || "") };
    if (f.lama) out.lama = true;
    else out.baru = true;
    return out;
  }
  return null;
}
// Foto yang belum ada di Storage (baru dipilih, atau base64 surat lama)
const suratFotoTertunda = (f) => !!f && typeof f === "object" && !!f.dataUrl && !f.path;
// Kunci pengingat: path di Storage, atau data URL-nya sendiri
const suratFotoKunci = (f) => (f ? f.path || f.dataUrl || "" : "");

// Path Storage yang dirujuk sebuah payload surat
function suratFotoPathsPayload(p) {
  const out = [];
  ((p && p.lampiran) || []).forEach((l) => {
    const f = suratFotoRapi(l && l.foto);
    if (f && f.path && out.indexOf(f.path) < 0) out.push(f.path);
  });
  return out;
}

/* ---------- memperkecil foto pilihan pengguna ---------- */

function suratBacaBerkasDataUrl(file) {
  return new Promise((ok, gagal) => {
    const baca = new FileReader();
    baca.onerror = () => gagal(baca.error || new Error("baca"));
    baca.onload = () => ok(String(baca.result || ""));
    baca.readAsDataURL(file);
  });
}

function suratMuatGambar(src) {
  return new Promise((ok, gagal) => {
    const img = new Image();
    img.onerror = () => gagal(new Error("gambar"));
    img.onload = () => ok(img);
    img.src = src;
  });
}

// Panjang byte isi data URL base64 (tanpa mengurainya)
function suratUkuranDataUrl(dataUrl) {
  const isi = String(dataUrl || "").split(",")[1] || "";
  const pad = isi.endsWith("==") ? 2 : isi.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((isi.length * 3) / 4) - pad);
}

/* File -> { dataUrl (JPEG), nama, ukuran, tipe, baru }. Orientasi EXIF
   sudah diterapkan peramban saat menggambar <img> (image-orientation:
   from-image), jadi foto ponsel tidak tertidur. Latar putih: PNG
   transparan tidak berubah hitam saat jadi JPEG. */
async function suratPerkecilFoto(file) {
  if (!file) throw new Error(tt("Tidak ada berkas.", "No file."));
  if (file.size > SURAT_FOTO_MAKS_MB * 1024 * 1024) {
    throw Object.assign(new Error("besar"), {
      pesanPengguna: tt(`${file.name} lebih dari ${SURAT_FOTO_MAKS_MB} MB.`, `${file.name} is larger than ${SURAT_FOTO_MAKS_MB} MB.`),
    });
  }
  let img;
  try {
    img = await suratMuatGambar(await suratBacaBerkasDataUrl(file));
  } catch (e) {
    throw Object.assign(new Error("tidak terbaca"), {
      pesanPengguna: tt(
        `${file.name || "Foto"} tidak bisa dibaca peramban ini — gunakan JPG atau PNG (foto HEIC iPhone: ubah dulu ke JPG).`,
        `${file.name || "The photo"} cannot be read by this browser — use JPG or PNG (iPhone HEIC photos: convert to JPG first).`,
      ),
    });
  }
  const lebar = img.naturalWidth || img.width || 1;
  const tinggi = img.naturalHeight || img.height || 1;
  const skala = Math.min(1, SURAT_FOTO_SISI / Math.max(lebar, tinggi));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(lebar * skala));
  c.height = Math.max(1, Math.round(tinggi * skala));
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  const dataUrl = c.toDataURL("image/jpeg", SURAT_FOTO_MUTU);
  const dasar = String(file.name || "foto").replace(/\.[^.]+$/, "") || "foto";
  return { dataUrl, nama: dasar + ".jpg", ukuran: suratUkuranDataUrl(dataUrl), tipe: "image/jpeg", baru: true };
}

function suratDataUrlKeByte(dataUrl) {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/i.exec(String(dataUrl || ""));
  if (!m) return new Uint8Array(0);
  if (!m[2]) return wordUtf8(decodeURIComponent(m[3]));
  const bin = atob(m[3]);
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}
function suratDataUrlKeBlob(dataUrl) {
  const tipe = (/^data:([^;,]+)/i.exec(String(dataUrl || "")) || [])[1] || "image/jpeg";
  return new Blob([suratDataUrlKeByte(dataUrl)], { type: tipe });
}

// Byte -> data URL (untuk surat cetak: gambar ditanam, kotak cetak tidak perlu jaringan)
function suratByteKeDataUrl(byte, tipe) {
  let bin = "";
  const LANGKAH = 0x8000;
  for (let i = 0; i < byte.length; i += LANGKAH) bin += String.fromCharCode.apply(null, byte.subarray(i, i + LANGKAH));
  return `data:${tipe || "image/jpeg"};base64,${btoa(bin)}`;
}

/* ---------- unggah saat terbit / simpan ---------- */

function suratFotoPathBaru(nama) {
  const d = new Date();
  const bulan = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `${SURAT_FOTO_FOLDER}/${bulan}/${idAcakLampiran()}-${namaBerkasAman(nama || "foto.jpg")}`;
}

/* Semua foto TERTUNDA di payload.lampiran diunggah BERURUTAN lalu
   diganti rujukan Storage-nya (payload diubah di tempat). Satu gagal:
   yang sudah terunggah dari simpanan ini dihapus lagi, galatnya dilempar
   -- nomor tidak diterbitkan / perubahan tidak disimpan setengah.
   Hasil: { diunggah: [path] } (dipakai pemanggil untuk membersihkan bila
   langkah sesudahnya gagal). */
async function suratUnggahFotoPayload(payload) {
  const daftar = payload && Array.isArray(payload.lampiran) ? payload.lampiran : [];
  const diunggah = [];
  try {
    for (const l of daftar) {
      const f = suratFotoRapi(l && l.foto);
      if (!suratFotoTertunda(f)) {
        if (l) l.foto = f;
        continue;
      }
      const blob = suratDataUrlKeBlob(f.dataUrl);
      const tipe = blob.type === "image/png" ? "image/png" : "image/jpeg";
      const nama = (f.nama || `${String((l && l.ket) || "foto").trim() || "foto"}`).replace(/\.(jpe?g|png)$/i, "") + (tipe === "image/png" ? ".png" : ".jpg");
      const path = suratFotoPathBaru(nama);
      const { error } = await storageLampiran().upload(path, blob, { contentType: tipe, upsert: false });
      if (error) throw error;
      diunggah.push(path);
      // Diingat dari byte yang baru diunggah: unduh Word sesudah terbit tidak mengambilnya lagi
      SURAT_FOTO_INGAT.set(path, SURAT_FOTO_INGAT.get(f.dataUrl) || suratFotoDariByte(suratDataUrlKeByte(f.dataUrl)));
      l.foto = {
        path,
        nama,
        ukuran: blob.size,
        tipe,
        at: new Date().toISOString(),
        by: typeof penggunaSekarang === "function" ? penggunaSekarang() : "",
      };
    }
  } catch (e) {
    await hapusLampiran(diunggah);
    const pesan = typeof pesanGalatLampiran === "function" ? pesanGalatLampiran(e) : String((e && e.message) || e);
    throw Object.assign(new Error(tt(`foto lampiran gagal diunggah — ${pesan}`, `the attachment photo failed to upload — ${pesan}`)), { pesanPengguna: pesan });
  }
  return { diunggah };
}

/* Foto yang tidak lagi dirujuk sesudah perubahan disimpan (dilepas /
   diganti) -- dihapus dari bucket. Usaha terbaik: datanya sudah benar. */
function suratHapusFotoLepas(payloadLama, payloadBaru) {
  const sekarang = new Set(suratFotoPathsPayload(payloadBaru));
  const lepas = suratFotoPathsPayload(payloadLama).filter((p) => !sekarang.has(p));
  if (lepas.length) return hapusLampiran(lepas);
  return Promise.resolve();
}

// Surat dihapus dari riwayat: fotonya ikut dibuang dari bucket
function suratHapusFotoRow(row) {
  const paths = suratFotoPathsPayload(row && row.payload);
  return paths.length ? hapusLampiran(paths) : Promise.resolve();
}

/* ---------- membaca foto untuk cetak, Word & pratinjau ---------- */

// kunci (path / data URL) -> { byte, tipe, ext, w, h, dataUrl } | null (gagal)
const SURAT_FOTO_INGAT = new Map();
const SURAT_FOTO_INGAT_MAKS = 120;

// Ukuran piksel PNG / JPEG dari byte-nya (tanpa menggambar)
function suratUkuranGambar(b) {
  let w = 0;
  let h = 0;
  let ext = "jpeg";
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) {
    ext = "png";
    w = (b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19];
    h = (b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23];
  } else {
    for (let i = 2; i < b.length - 9; ) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const penanda = b[i + 1];
      const pjg = (b[i + 2] << 8) | b[i + 3];
      if (penanda >= 0xc0 && penanda <= 0xcf && penanda !== 0xc4 && penanda !== 0xc8 && penanda !== 0xcc) {
        h = (b[i + 5] << 8) | b[i + 6];
        w = (b[i + 7] << 8) | b[i + 8];
        break;
      }
      i += 2 + pjg;
    }
  }
  return { ext, w: w > 0 ? w : 1, h: h > 0 ? h : 1 };
}

function suratFotoDariByte(byte) {
  if (!byte || !byte.length) return null;
  const u = suratUkuranGambar(byte);
  const tipe = u.ext === "png" ? "image/png" : "image/jpeg";
  return { byte, tipe, ext: u.ext, w: u.w, h: u.h, dataUrl: suratByteKeDataUrl(byte, tipe) };
}

async function suratFotoAmbil(f) {
  const rapi = suratFotoRapi(f);
  const kunci = suratFotoKunci(rapi);
  if (!kunci) return null;
  if (SURAT_FOTO_INGAT.has(kunci) && SURAT_FOTO_INGAT.get(kunci)) return SURAT_FOTO_INGAT.get(kunci);
  let hasil = null;
  try {
    if (rapi.dataUrl) {
      hasil = suratFotoDariByte(suratDataUrlKeByte(rapi.dataUrl));
    } else if (typeof supabaseClient !== "undefined" && supabaseClient) {
      const toko = storageLampiran();
      if (typeof toko.download === "function") {
        const { data, error } = await toko.download(rapi.path);
        if (error) throw error;
        if (data) hasil = suratFotoDariByte(new Uint8Array(await data.arrayBuffer()));
      }
    }
  } catch (e) {
    console.error("Foto surat tidak terambil:", rapi.path || "(data)", e);
    hasil = null;
  }
  if (SURAT_FOTO_INGAT.size >= SURAT_FOTO_INGAT_MAKS) SURAT_FOTO_INGAT.delete(SURAT_FOTO_INGAT.keys().next().value);
  SURAT_FOTO_INGAT.set(kunci, hasil);
  return hasil;
}

/* Semua foto lampiran beberapa surat -> Map kunci -> foto (null = gagal),
   diambil paling banyak 4 sekaligus. */
async function suratFotoSiapkan(rows) {
  const kunci = new Map();
  (rows || []).forEach((r) => {
    suratLampiranPayload((r && r.payload) || {}).forEach((l) => {
      const k = suratFotoKunci(l.foto);
      if (k && !kunci.has(k)) kunci.set(k, l.foto);
    });
  });
  const hasil = new Map();
  const antre = [...kunci.entries()];
  const SERENTAK = 4;
  await Promise.all(
    Array.from({ length: Math.min(SERENTAK, antre.length) }, async () => {
      while (antre.length) {
        const [k, f] = antre.shift();
        hasil.set(k, await suratFotoAmbil(f));
      }
    }),
  );
  return hasil;
}

/* Foto yang gagal diambil (terhapus dari bucket, jaringan putus): suratnya
   tetap dibuat dengan kotak "foto tidak ditemukan" -- pengguna diberi tahu. */
function suratFotoGagal(peta) {
  let n = 0;
  (peta || new Map()).forEach((v) => {
    if (!v) n++;
  });
  return n;
}

/* Gambar kecil di form & Detail: tautan bertanda tangan (kedaluwarsa
   sendiri), diingat sampai mendekati kedaluwarsanya. */
const SURAT_TAUTAN_INGAT = new Map(); // path -> { url, sampai }
async function suratFotoTautan(path) {
  if (!path) return "";
  const ada = SURAT_TAUTAN_INGAT.get(path);
  if (ada && ada.sampai > Date.now()) return ada.url;
  try {
    const { data, error } = await storageLampiran().createSignedUrl(path, SURAT_FOTO_TANDA_URL_DETIK);
    if (error || !data || !data.signedUrl) throw error || new Error("tanpa tautan");
    SURAT_TAUTAN_INGAT.set(path, { url: data.signedUrl, sampai: Date.now() + (SURAT_FOTO_TANDA_URL_DETIK - 300) * 1000 });
    return data.signedUrl;
  } catch (e) {
    console.error("Tautan foto surat:", e);
    return "";
  }
}

/* <img data-surat-foto-path="..."> yang belum bergambar di `wadah`
   diisi tautannya (gambar kecil lampiran di form & panel Detail). */
function suratIsiGambarKecil(wadah) {
  if (!wadah) return;
  wadah.querySelectorAll("img[data-surat-foto-path]:not([src])").forEach(async (img) => {
    const url = await suratFotoTautan(img.dataset.suratFotoPath);
    if (url && img.isConnected) img.src = url;
    else if (!url) img.closest("[data-surat-foto-wadah]")?.classList.add("is-gagal");
  });
}
