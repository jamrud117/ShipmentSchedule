"use strict";

/* ==================================================================
   FOTO -- dasar bersama foto barang Database HS Code (hs-foto.js) dan foto
   lampiran Surat Bea Cukai (surat-bc-foto.js). Modul tunda.

   MEMPERKECIL   foto pilihan pengguna digambar ulang lebih kecil di peramban
                 sebelum diunggah (fotoMuat, fotoKanvas): hemat kuota Storage,
                 cepat dibuka, dan catatan di dalam fotonya (lokasi memotret)
                 tidak ikut terunggah.
   MENAMPILKAN   bucket lampirannya privat, jadi gambarnya dipasang lewat
                 tautan bertanda tangan (fotoTautan) yang diingat sampai
                 mendekati kedaluwarsanya. <img data-foto-path> diisi
                 fotoIsiGambar.
   MELIHAT       fotoLihat: foto selayar penuh -- perbesar, pindah foto,
                 unduh satu atau semuanya.
================================================================== */

const FOTO_TERIMA = "image/jpeg,image/png,image/webp,image/gif,image/bmp";
const FOTO_MAKS_MB = 25; // berkas asli yang lebih besar ditolak sebelum dibaca
const FOTO_TAUTAN_DETIK = 3600;

const fotoBerkasGambar = (f) => !!f && (/^image\//i.test(f.type || "") || /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(f.name || ""));

/* ---------------- memperkecil ---------------- */

/* File -> <img> yang sudah termuat. Orientasi foto ponsel (EXIF) diterapkan
   peramban saat digambar. Galatnya ber-pesanPengguna. */
async function fotoMuat(file) {
  if (file.size > FOTO_MAKS_MB * 1024 * 1024) {
    throw Object.assign(new Error("besar"), { pesanPengguna: tt(`${file.name} lebih dari ${FOTO_MAKS_MB} MB.`, `${file.name} is larger than ${FOTO_MAKS_MB} MB.`) });
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((ok, gagal) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => gagal(new Error("gambar"));
      img.src = url;
    });
  } catch (e) {
    throw Object.assign(e, {
      pesanPengguna: tt(
        `${file.name || "Foto"} tidak bisa dibaca. Pakai JPG atau PNG; foto HEIC dari iPhone perlu diubah dulu ke JPG.`,
        `${file.name || "The photo"} can't be read. Use JPG or PNG; convert iPhone HEIC photos to JPG first.`,
      ),
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* Gambar (img / kanvas) -> kanvas dengan sisi terpanjang paling besar `sisi`
   px. Beralas putih: PNG transparan tidak berubah hitam saat jadi JPEG. */
function fotoKanvas(gambar, sisi) {
  const lebar = gambar.naturalWidth || gambar.width || 1;
  const tinggi = gambar.naturalHeight || gambar.height || 1;
  const skala = Math.min(1, sisi / Math.max(lebar, tinggi));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(lebar * skala));
  c.height = Math.max(1, Math.round(tinggi * skala));
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(gambar, 0, 0, c.width, c.height);
  return c;
}
const fotoJpeg = (kanvas, mutu) =>
  new Promise((ok, gagal) => kanvas.toBlob((b) => (b ? ok(b) : gagal(new Error("kanvas"))), "image/jpeg", mutu));

/* ---------------- menampilkan ---------------- */

const fotoTautanIngat = new Map(); // path -> { url, sampai }
// Tautan yang masih berlaku, atau ""
const fotoTautanSiap = (path) => {
  const x = fotoTautanIngat.get(path);
  return x && x.sampai > Date.now() ? x.url : "";
};
// Foto yang baru diunggah: gambarnya sudah ada di peramban ini, tidak perlu diunduh lagi
const fotoTautanLokal = (path, url) => fotoTautanIngat.set(path, { url, sampai: Infinity });

// Tautan beberapa foto sekaligus -- satu permintaan untuk yang belum punya
async function fotoTautan(paths) {
  const perlu = [...new Set(paths)].filter((p) => p && !fotoTautanSiap(p));
  if (!perlu.length) return;
  try {
    const { data, error } = await storageLampiran().createSignedUrls(perlu, FOTO_TAUTAN_DETIK);
    if (error) throw error;
    data.forEach((d) => d.signedUrl && fotoTautanIngat.set(d.path, { url: d.signedUrl, sampai: Date.now() + (FOTO_TAUTAN_DETIK - 300) * 1000 }));
  } catch (e) {
    console.error("Tautan foto:", e);
  }
}

/* <img data-foto-path> yang belum bergambar di `wadah` diisi. Yang gagal
   memakai data-foto-cadangan (foto besarnya, bila gambar kecilnya tidak ada);
   gagal juga -> .is-gagal di pembungkusnya ([data-foto-wadah]). */
async function fotoIsiGambar(wadah) {
  const gambar = wadah ? [...wadah.querySelectorAll("img[data-foto-path]:not([src])")] : [];
  if (!gambar.length) return;
  await fotoTautan(gambar.map((g) => g.dataset.fotoPath));
  gambar.forEach((g) => {
    const url = fotoTautanSiap(g.dataset.fotoPath);
    if (url) g.src = url;
    else fotoGambarGagal(g);
  });
}
function fotoGambarGagal(g) {
  const cadangan = g.dataset.fotoCadangan;
  if (cadangan) {
    g.dataset.fotoPath = cadangan;
    delete g.dataset.fotoCadangan;
    g.removeAttribute("src");
    fotoIsiGambar(g.parentElement);
    return;
  }
  const wadah = g.closest("[data-foto-wadah]");
  if (wadah) wadah.classList.add("is-gagal");
}
// Tautannya ada tapi gambarnya gagal dimuat (peristiwa error <img> tidak menggelembung: ditangkap saat turun)
document.addEventListener("error", (e) => e.target.dataset && e.target.dataset.fotoPath && fotoGambarGagal(e.target), true);

/* ---------------- mengunduh ---------------- */

// Nama berkas yang sah di Windows
const fotoNamaBerkas = (teks) => String(teks || "").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 120) || "Foto";

// Isi fotonya sebagai Blob: yang belum diunggah dari peramban, selain itu dari bucket
async function fotoIsi(f) {
  if (f.blob) return f.blob;
  const { data, error } = await storageLampiran().download(f.path);
  if (error || !data) throw error || new Error("kosong");
  return data;
}

async function fotoUnduh(f) {
  try {
    unduhBerkas(await fotoIsi(f), `${f.nama}.jpg`, "image/jpeg");
  } catch (e) {
    console.error(e);
    showToast(tt("Foto gagal diunduh. Periksa koneksi internet, lalu coba lagi.", "The photo could not be downloaded. Check your internet connection, then try again."), "danger");
  }
}

/* Beberapa foto dalam satu ZIP, paling banyak empat diunduh bersamaan. Foto
   bernama sama diberi nomor: "NAMA.jpg", "NAMA (2).jpg". */
async function fotoUnduhZip(daftar, namaZip) {
  const pakai = new Map();
  const entri = daftar.map((f) => {
    const n = (pakai.get(f.nama) || 0) + 1;
    pakai.set(f.nama, n);
    return { f, nama: `${f.nama}${n > 1 ? ` (${n})` : ""}.jpg`, isi: null };
  });
  const antre = entri.slice();
  await Promise.all(
    Array.from({ length: Math.min(4, antre.length) }, async () => {
      while (antre.length) {
        const x = antre.shift();
        try {
          x.isi = new Uint8Array(await (await fotoIsi(x.f)).arrayBuffer());
        } catch (e) {
          console.error("Foto tidak terunduh:", x.f.path, e);
        }
      }
    }),
  );
  const ada = entri.filter((x) => x.isi);
  const gagal = entri.length - ada.length;
  if (!ada.length) {
    showToast(tt("Fotonya gagal diunduh. Periksa koneksi internet, lalu coba lagi.", "The photos could not be downloaded. Check your internet connection, then try again."), "danger");
    return;
  }
  unduhBerkas(new Blob(zipPotongan(ada)), namaZip, "application/zip");
  showToast(
    gagal
      ? tt(`${ada.length} foto diunduh, ${gagal} gagal. Coba lagi untuk mendapatkan semuanya.`, `${ada.length} photo(s) downloaded, ${gagal} failed. Try again to get them all.`)
      : tt(`${ada.length} foto diunduh dalam satu berkas ZIP.`, `${ada.length} photos downloaded in one ZIP file.`),
    gagal ? "warning" : "success",
  );
}

/* ---------------- melihat selayar penuh ----------------

   fotoLihat({ judul, ket, daftar, mulai, zip, ubah })
     daftar  [{ path, kecil, nama }] dari bucket, atau yang belum diunggah
             { url, urlKecil, blob, nama }; `nama` = nama berkas unduhannya
     zip     nama ZIP tombol Unduh Semua
     ubah    (pilihan) tombol Ubah Foto: penampilnya ditutup, lalu ubah()

   Fotonya memenuhi panggung (object-fit), jadi gambar kecil yang tampil lebih
   dulu dan foto besarnya berada di tempat yang sama. Diklik = diperbesar di
   titik itu dan bisa digeser; klik di luar fotonya = tutup. */

let fotoSesi = null; // { daftar, i, opsi, besar }
let fotoLayarModal = null;
const fotoEl = (id) => document.getElementById(id);

function fotoLihat(opsi) {
  if (!opsi.daftar.length) return;
  if (!fotoLayarModal) fotoLayarModal = fotoPasangLayar();
  const banyak = opsi.daftar.length > 1;
  const tombol = (id, ikon, teks) => `<button type="button" class="foto-tombol" id="${id}" title="${escapeAttr(teks)}" aria-label="${escapeAttr(teks)}"><i class="bi ${ikon}" aria-hidden="true"></i><span>${escapeHtml(teks)}</span></button>`;
  fotoEl("fotoLayar").querySelector(".modal-content").innerHTML = `
    <div class="foto-kepala">
      <div class="foto-judul" data-tanpa-judul><h6 id="fotoLayarJudul">${escapeHtml(opsi.judul)}</h6><span id="fotoKet"></span></div>
      ${tombol("btnFotoBesar", "bi-zoom-in", tt("Perbesar", "Zoom In"))}
      ${opsi.ubah ? tombol("btnFotoUbah", "bi-pencil", tt("Ubah Foto", "Edit Photos")) : ""}
      ${tombol("btnFotoUnduh", "bi-download", tt("Unduh", "Download"))}
      ${banyak ? tombol("btnFotoSemua", "bi-file-earmark-zip", tt("Unduh Semua", "Download All")) : ""}
      <button type="button" class="foto-tombol foto-tutup" data-bs-dismiss="modal" title="${escapeAttr(tt("Tutup (Esc)", "Close (Esc)"))}" aria-label="${escapeAttr(tt("Tutup", "Close"))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
    </div>
    <div class="foto-panggung" id="fotoPanggung"><img id="fotoGambar" alt="" draggable="false">
      <div class="foto-pesan" id="fotoPesan" role="alert" hidden></div>
    </div>
    ${
      banyak
        ? `<button type="button" class="foto-geser is-kiri" data-foto-geser="-1" title="${escapeAttr(tt("Foto sebelumnya", "Previous photo"))}" aria-label="${escapeAttr(tt("Foto sebelumnya", "Previous photo"))}"><i class="bi bi-chevron-left" aria-hidden="true"></i></button>
    <button type="button" class="foto-geser is-kanan" data-foto-geser="1" title="${escapeAttr(tt("Foto berikutnya", "Next photo"))}" aria-label="${escapeAttr(tt("Foto berikutnya", "Next photo"))}"><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
    <div class="foto-deret" id="fotoDeret">${opsi.daftar
      .map(
        (f, i) => `<button type="button" data-foto-ke="${i}" data-foto-wadah aria-label="${escapeAttr(tt(`Foto ${i + 1}`, `Photo ${i + 1}`))}">${
          f.urlKecil ? `<img src="${escapeAttr(f.urlKecil)}" alt="">` : `<img data-foto-path="${escapeAttr(f.kecil)}" data-foto-cadangan="${escapeAttr(f.path)}" alt="">`
        }</button>`,
      )
      .join("")}</div>`
        : ""
    }`;
  fotoSesi = { daftar: opsi.daftar, i: 0, opsi, besar: false };
  fotoIsiGambar(fotoEl("fotoDeret"));
  fotoTampil(opsi.mulai || 0);
  fotoLayarModal.show();
}

// Alamat foto besarnya; tautan semua foto yang sedang dilihat diminta sekaligus
const fotoSumber = async (f) => {
  if (f.url) return f.url;
  await fotoTautan(fotoSesi.daftar.map((x) => x.path));
  return fotoTautanSiap(f.path);
};
const fotoMuatUrl = (url) =>
  new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(true);
    img.onerror = () => ok(false);
    img.src = url;
  });

async function fotoTampil(ke) {
  const s = fotoSesi;
  const n = s.daftar.length;
  s.i = (ke + n) % n;
  const f = s.daftar[s.i];
  const masih = () => fotoSesi === s && s.daftar[s.i] === f;
  const img = fotoEl("fotoGambar");
  fotoPerbesar(false);
  fotoEl("fotoPesan").hidden = true;
  fotoEl("fotoKet").textContent = [s.opsi.ket, n > 1 ? tt(`Foto ${s.i + 1} dari ${n}`, `Photo ${s.i + 1} of ${n}`) : ""].filter(Boolean).join(" · ");
  img.alt = `${s.opsi.judul} (${s.i + 1})`;
  if (n > 1) {
    [...fotoEl("fotoDeret").children].forEach((b, i) => b.setAttribute("aria-current", String(i === s.i)));
    const kini = fotoEl("fotoDeret").children[s.i];
    fotoEl("fotoDeret").scrollLeft = kini.offsetLeft - (fotoEl("fotoDeret").clientWidth - kini.offsetWidth) / 2;
  }
  // Gambar kecilnya dulu (buram), foto besarnya menyusul di tempat yang sama
  const kecil = f.urlKecil || fotoTautanSiap(f.kecil);
  img.classList.add("is-memuat");
  if (kecil) img.src = kecil;
  else img.removeAttribute("src");
  const url = await fotoSumber(f);
  const berhasil = !!url && (await fotoMuatUrl(url));
  if (!masih()) return;
  if (!berhasil) {
    fotoTautanIngat.delete(f.path);
    fotoEl("fotoPesan").innerHTML = `<p>${escapeHtml(tt("Fotonya tidak bisa dimuat. Periksa koneksi internet.", "The photo could not be loaded. Check your internet connection."))}</p><button type="button" class="foto-tombol" id="btnFotoLagi"><i class="bi bi-arrow-clockwise" aria-hidden="true"></i><span>${escapeHtml(tt("Coba Lagi", "Try Again"))}</span></button>`;
    fotoEl("fotoPesan").hidden = false;
    return;
  }
  img.src = url;
  img.classList.remove("is-memuat");
  // Foto di kiri & kanannya disiapkan supaya perpindahannya seketika
  if (n > 1) [s.i + 1, s.i - 1 + n].forEach((i) => fotoSumber(s.daftar[i % n]).then((u) => u && masih() && fotoMuatUrl(u)));
}

/* Kotak yang ditempati fotonya di layar: <img>-nya memenuhi panggung,
   gambarnya sendiri di tengahnya. */
function fotoLetak() {
  const img = fotoEl("fotoGambar");
  const r = img.getBoundingClientRect();
  if (!img.naturalWidth) return null;
  const skala = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight, fotoSesi.besar ? Infinity : 1);
  const lebar = img.naturalWidth * skala;
  const tinggi = img.naturalHeight * skala;
  return { skala, kiri: r.left + (r.width - lebar) / 2, atas: r.top + (r.height - tinggi) / 2, lebar, tinggi };
}

// titik: { x, y } di layar yang tetap di tempatnya; tanpa itu tengah panggung
function fotoPerbesar(besar, titik) {
  const img = fotoEl("fotoGambar");
  const panggung = fotoEl("fotoPanggung");
  const l = besar && !img.classList.contains("is-memuat") ? fotoLetak() : null;
  fotoSesi.besar = !!l;
  panggung.classList.toggle("is-besar", !!l);
  img.style.width = l ? `${Math.round(img.naturalWidth * Math.max(1, l.skala * 2))}px` : "";
  if (l) {
    const p = panggung.getBoundingClientRect();
    const { x, y } = titik || { x: p.left + p.width / 2, y: p.top + p.height / 2 };
    const baru = img.getBoundingClientRect();
    panggung.scrollLeft += baru.left + ((x - l.kiri) / l.lebar) * baru.width - x;
    panggung.scrollTop += baru.top + ((y - l.atas) / l.tinggi) * baru.height - y;
  }
  const tombol = fotoEl("btnFotoBesar");
  const teks = l ? tt("Perkecil", "Zoom Out") : tt("Perbesar", "Zoom In");
  tombol.title = teks;
  tombol.setAttribute("aria-label", teks);
  tombol.querySelector("span").textContent = teks;
  tombol.querySelector("i").className = `bi ${l ? "bi-zoom-out" : "bi-zoom-in"}`;
}

function fotoPasangLayar() {
  const layar = document.createElement("div");
  layar.className = "modal fade foto-layar";
  layar.id = "fotoLayar";
  layar.tabIndex = -1;
  layar.setAttribute("aria-labelledby", "fotoLayarJudul");
  layar.innerHTML = `<div class="modal-dialog modal-fullscreen"><div class="modal-content"></div></div>`;
  $("#toastStack").before(layar); // sebelum toast: letaknya mengikuti penampil ini (components.css)
  const modal = new bootstrap.Modal(layar);
  // Dibuka dari kotak lain (Ubah HS Code): perangkap fokus kotak itu sempat menarik fokusnya kembali
  layar.addEventListener("shown.bs.modal", () => layar.contains(document.activeElement) || layar.focus());

  const sibuk = async (tombol, kerja) => {
    tombol.disabled = true;
    await kerja();
    tombol.disabled = false;
  };
  let tarik = null; // { x, y, kiri, atas, jauh } selama tetikus / jari ditekan di panggung
  layar.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    const s = fotoSesi;
    if (!b) {
      if (!e.target.closest(".foto-panggung") || (tarik && tarik.jauh)) return;
      const l = fotoLetak();
      const diFoto = l && e.clientX >= l.kiri && e.clientX <= l.kiri + l.lebar && e.clientY >= l.atas && e.clientY <= l.atas + l.tinggi;
      if (diFoto) fotoPerbesar(!s.besar, { x: e.clientX, y: e.clientY });
      else modal.hide();
      return;
    }
    if (b.dataset.fotoGeser) fotoTampil(s.i + Number(b.dataset.fotoGeser));
    else if (b.dataset.fotoKe) fotoTampil(Number(b.dataset.fotoKe));
    else if (b.id === "btnFotoLagi") fotoTampil(s.i);
    else if (b.id === "btnFotoBesar") fotoPerbesar(!s.besar);
    else if (b.id === "btnFotoUnduh") sibuk(b, () => fotoUnduh(s.daftar[s.i]));
    else if (b.id === "btnFotoSemua") sibuk(b, () => fotoUnduhZip(s.daftar, s.opsi.zip));
    else if (b.id === "btnFotoUbah") {
      layar.addEventListener("hidden.bs.modal", () => s.opsi.ubah(), { once: true });
      modal.hide();
    }
  });
  layar.addEventListener("keydown", (e) => {
    const s = fotoSesi;
    if (s.daftar.length < 2 || e.altKey || e.ctrlKey || e.metaKey) return;
    const ke = { ArrowLeft: s.i - 1, ArrowRight: s.i + 1, Home: 0, End: s.daftar.length - 1 }[e.key];
    if (ke == null) return;
    e.preventDefault();
    fotoTampil(ke);
  });
  // Diperbesar: tetikus menyeret fotonya (jari sudah menggulir sendiri). Pas layar: usapan jari pindah foto
  layar.addEventListener("pointerdown", (e) => {
    const p = e.target.closest(".foto-panggung");
    tarik = p && e.isPrimary && !e.target.closest("button") ? { x: e.clientX, y: e.clientY, kiri: p.scrollLeft, atas: p.scrollTop, jauh: false } : null;
  });
  layar.addEventListener("pointermove", (e) => {
    if (!tarik || !e.isPrimary || (e.pointerType === "mouse" && !e.buttons)) return;
    const dx = e.clientX - tarik.x;
    const dy = e.clientY - tarik.y;
    if (Math.hypot(dx, dy) > 6) tarik.jauh = true;
    if (!fotoSesi.besar || e.pointerType !== "mouse") return;
    const p = fotoEl("fotoPanggung");
    p.scrollLeft = tarik.kiri - dx;
    p.scrollTop = tarik.atas - dy;
  });
  layar.addEventListener("pointerup", (e) => {
    if (!tarik || !e.isPrimary || e.pointerType === "mouse" || fotoSesi.besar || fotoSesi.daftar.length < 2) return;
    // Halaman yang sedang dicubit besar digeser jarinya, bukan pindah foto
    if (window.visualViewport && window.visualViewport.scale > 1.05) return;
    const dx = e.clientX - tarik.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - tarik.y)) fotoTampil(fotoSesi.i + (dx < 0 ? 1 : -1));
  });
  return modal;
}
