"use strict";

/* ==================================================================
   FOTO BARANG DI DATABASE HS CODE (29 Des 2026) -- modul tunda, sesudah
   foto.js. SEMUA PERAN melihat, mengunduh & menambah fotonya (1 Jan 2027);
   yang bukan EXIM hanya bisa melepas foto yang diunggahnya sendiri.

   TANPA KOLOM BARU DI DATABASE: fotonya di bucket lampiran yang sudah ada
   (js/data/lampiran.js), dan NAMA BERKASNYA yang menyebut milik HS Code
   mana & siapa pengunggahnya. Dua orang yang menambah foto ke HS Code yang
   sama tidak saling menimpa.

     hs-foto/<id HS Code>_<waktu>-<pengunggah><acak>.jpg   sisi terpanjang 1600 px
     hs-foto-kecil/<nama yang sama>                        320 px, untuk tabel & ubin

   <waktu> = jam unggahnya (basis 36), jadi urut nama = urut unggah; foto
   pertama yang tampil di tabel. Seluruh daftarnya diambil sekali saat
   halaman HS Code dibuka (hsFotoMuat).

   DI DATABASE dijaga kebijakan Storage, bukan tampilannya: EXIM seperti
   lampiran lain; peran lain oleh migration-foto-hs-semua-peran.sql (menambah
   hanya ke kedua folder itu, menghapus hanya miliknya). Sebelum migrasinya
   dijalankan unggahan mereka ditolak, dengan pesan yang menyebut berkasnya.

   Diunggah saat Simpan, sebelum baris HS Code-nya ditulis; yang dilepas
   dihapus sesudah barisnya tersimpan (hsFotoSimpan) -- Batal tidak
   mengubah apa pun, dan simpan yang gagal tidak meninggalkan berkas.
================================================================== */

const HS_FOTO_FOLDER = "hs-foto/";
const HS_FOTO_FOLDER_KECIL = "hs-foto-kecil/";
const HS_FOTO_SISI = 1600; // px, sisi terpanjang sesudah diperkecil (±200-400 KB)
const HS_FOTO_SISI_KECIL = 320;
const HS_FOTO_MUTU = 0.82; // mutu JPEG
const HS_FOTO_MAKS = 10; // per HS Code
const BERKAS_MIGRASI_HS_FOTO = "migration-foto-hs-semua-peran.sql";
const RE_HS_FOTO = /^([^_/]+)_[0-9a-z]+-([0-9a-z]+)\.jpg$/; // 1 = id HS Code, 2 = pengunggah + acak

let hsFotoPeta = null; // Map id HS Code -> [{ path, kecil, ukuran }]; null = belum dimuat
let hsFotoGagal = false;
let hsFotoJanji = null; // permintaan yang sedang berjalan, dipakai bersama

const hsFotoKecil = (path) => path.replace(HS_FOTO_FOLDER, HS_FOTO_FOLDER_KECIL);
const hsFotoPunya = (id) => (hsFotoPeta && hsFotoPeta.get(String(id))) || [];
// Pengunggahnya, di nama berkasnya: delapan huruf pertama id akunnya
const hsFotoPengunggah = () => String((authState.user || {}).id || "").replace(/[^0-9a-z]/gi, "").slice(0, 8).toLowerCase();
const hsFotoBolehLepas = (f) => canEdit() || (!!hsFotoPengunggah() && RE_HS_FOTO.exec(f.path.split("/").pop())[2].startsWith(hsFotoPengunggah()));
// "ALUMINIUM INGOT - 76012000": nama berkas unduhannya
const hsFotoNama = (r) => fotoNamaBerkas([r.item_name, r.hs_code].filter(Boolean).join(" - "));

/* ---------------- memuat ---------------- */

/* Semua berkas di sebuah folder bucket, urut nama. Jumlah per permintaan
   dibatasi server: diteruskan sampai halamannya tidak penuh lagi. */
async function hsFotoDaftar(folder) {
  const semua = [];
  for (;;) {
    const { data, error } = await storageLampiran().list(folder.slice(0, -1), { limit: 1000, offset: semua.length, sortBy: { column: "name", order: "asc" } });
    if (error) throw error;
    semua.push(...data);
    if (data.length < 100) return semua.filter((f) => RE_HS_FOTO.test(f.name));
  }
}

// segar: minta baru walau ada yang sedang berjalan (fotonya baru saja berubah)
function hsFotoMuat(segar) {
  if (hsFotoJanji && !segar) return hsFotoJanji;
  const janji = hsFotoAmbil().then((peta) => {
    if (hsFotoJanji !== janji) return hsFotoJanji; // disusul permintaan yang lebih baru
    hsFotoJanji = null;
    if (peta) hsFotoPeta = peta;
    hsFotoGagal = !hsFotoPeta;
    hsFotoIsiSel();
  });
  hsFotoJanji = janji;
  return janji;
}
/* Semua berkas fotonya, gambar kecil ikut -- untuk Unduh Lampiran
   (cadangan-lampiran.js): { path, nama, ukuran, tipe, idHs } */
async function hsFotoBerkas() {
  const berkas = [];
  for (const folder of [HS_FOTO_FOLDER, HS_FOTO_FOLDER_KECIL])
    (await hsFotoDaftar(folder)).forEach((f) => berkas.push({ path: folder + f.name, nama: f.name, ukuran: (f.metadata || {}).size, tipe: "image/jpeg", idHs: RE_HS_FOTO.exec(f.name)[1] }));
  return berkas;
}

// Map id HS Code -> fotonya, atau null bila daftarnya tidak terambil
async function hsFotoAmbil() {
  try {
    const peta = new Map();
    (await hsFotoDaftar(HS_FOTO_FOLDER)).forEach((f) => {
      const id = RE_HS_FOTO.exec(f.name)[1];
      if (!peta.has(id)) peta.set(id, []);
      peta.get(id).push({ path: HS_FOTO_FOLDER + f.name, kecil: HS_FOTO_FOLDER_KECIL + f.name, ukuran: Number((f.metadata || {}).size) || 0 });
    });
    return peta;
  } catch (e) {
    console.error("Daftar foto HS Code:", e);
    return null;
  }
}

/* ---------------- sel Foto di tabel ---------------- */

function hsFotoSel(r) {
  const nama = escapeAttr(r.item_name);
  if (!hsFotoPeta) {
    return hsFotoGagal
      ? `<button type="button" class="hs-foto-tambah" data-hs-foto-muat title="${escapeAttr(tt("Foto gagal dimuat. Klik untuk mencoba lagi", "Photos could not be loaded. Click to try again"))}" aria-label="${escapeAttr(tt("Muat ulang foto", "Reload photos"))}"><i class="bi bi-arrow-clockwise" aria-hidden="true"></i></button>`
      : `<span class="hs-foto-tunggu"></span>`;
  }
  const foto = hsFotoPunya(r.id);
  if (!foto.length) {
    return `<button type="button" class="hs-foto-tambah" data-hs-foto-tambah title="${escapeAttr(tt("Tambah foto", "Add a photo"))}" aria-label="${tt("Tambah foto", "Add a photo of")} ${nama}"><i class="bi bi-camera" aria-hidden="true"></i></button>`;
  }
  const siap = fotoTautanSiap(foto[0].kecil);
  const judul = foto.length > 1 ? tt(`Lihat ${foto.length} foto`, `View ${foto.length} photos`) : tt("Lihat foto", "View photo");
  return `<button type="button" class="hs-foto-lihat" data-hs-foto-lihat data-foto-wadah title="${escapeAttr(judul)}" aria-label="${escapeAttr(judul)}: ${nama}">
      <img data-foto-path="${escapeAttr(foto[0].kecil)}" data-foto-cadangan="${escapeAttr(foto[0].path)}"${siap ? ` src="${escapeAttr(siap)}"` : ""} alt="" decoding="async">${foto.length > 1 ? `<span class="hs-foto-jumlah">${foto.length}</span>` : ""}
    </button>`;
}

// Sel yang sedang tampil digambar ulang di tempat: tabelnya, fokus & letak gulirnya tetap
function hsFotoIsiSel() {
  const kotak = $("#hsCodeList");
  kotak.querySelectorAll("[data-hscode]").forEach((tr) => {
    const r = hsCodeRows.find((x) => String(x.id) === tr.dataset.hscode);
    if (r) hsFotoGambarSel(tr, r);
  });
  fotoIsiGambar(kotak);
}
function hsFotoGambarSel(tr, r) {
  tr.querySelector(".hs-kol-foto").innerHTML = hsFotoSel(r);
}

function hsFotoLihat(id) {
  const r = hsCodeRows.find((x) => String(x.id) === String(id));
  if (!r) return;
  const nama = hsFotoNama(r);
  fotoLihat({
    judul: r.item_name,
    ket: r.hs_code,
    daftar: hsFotoPunya(id).map((f) => ({ path: f.path, kecil: f.kecil, nama })),
    zip: `${nama}.zip`,
    ubah: () => hsFotoUbah(r.id),
  });
}

/* Menambah & melepas foto: EXIM di kotak Ubah HS Code (tab Foto); peran lain
   kotak yang isinya hanya foto -- data HS Code-nya tidak mereka ubah. */
function hsFotoUbah(id) {
  if (canEdit()) return editHsCode(id, "foto");
  const r = hsCodeRows.find((x) => String(x.id) === String(id));
  if (!r) return;
  showPrompt({
    title: tt("Foto Barang", "Item Photos"),
    icon: "bi-camera",
    rincian: [[tt("Nama Barang", "Item Name"), r.item_name], ["HS Code", r.hs_code]],
    fields: [{ key: "foto", type: "foto", label: tt("Foto barang", "Item photos"), pengelola: hsFotoPengelola(r) }],
    onSubmit: (v) => v.foto.ada && hsFotoSimpan(r.id, v.foto, () => {
      hsFotoIsiSel();
      showToast(tt("Foto tersimpan.", "Photos saved."), "dark");
      return true;
    }),
  });
}

$("#hsCodeList").addEventListener("click", (e) => {
  const b = e.target.closest(".hs-kol-foto button");
  if (!b) return;
  const id = b.closest("[data-hscode]").dataset.hscode;
  if ("hsFotoLihat" in b.dataset) hsFotoLihat(id);
  else if ("hsFotoTambah" in b.dataset) hsFotoUbah(id);
  else {
    hsFotoGagal = false;
    hsFotoIsiSel();
    hsFotoMuat();
  }
});

/* ---------------- isian Foto: kotak Tambah / Ubah HS Code & kotak Foto Barang ----------------

   Pengelola isian showPrompt (type "foto"): foto yang sudah ada, yang baru
   dipilih (disimpan di memori sampai Simpan), dan yang dilepas. Foto masuk
   lewat tombolnya, kamera ponsel, diseret ke kotaknya, atau ditempel
   (Ctrl+V) -- mis. tangkapan layar. */

function hsFotoPengelola(r) {
  const lama = r ? hsFotoPunya(r.id).slice() : [];
  const baru = []; // [{ blob, blobKecil, url, urlKecil }]
  const dilepas = [];
  let wadah = null;
  let ditutup = false;
  let mengolah = 0;
  let olahan = Promise.resolve(); // foto yang masih disiapkan: Simpan menunggunya
  const jumlah = () => lama.length + baru.length;
  // Nama & kodenya seperti yang sedang diketik di kotak HS Code; kotak Foto Barang: seperti tersimpan
  const barang = () => ($("#prompt_nama") ? { item_name: $("#prompt_nama").value.trim(), hs_code: $("#prompt_kode").value } : r);

  // Gambar yang batal dipakai dilepas dari memori; yang tersimpan masih ditampilkan tabelnya
  const lepasMemori = (f) => f.tersimpan || [f.url, f.urlKecil].forEach((u) => URL.revokeObjectURL(u));

  const ubin = (isi, i) => `<div class="hsf-ubin" data-foto-wadah>
      <button type="button" class="hsf-lihat" data-hsf-lihat="${i}" title="${escapeAttr(tt("Lihat besar", "View larger"))}" aria-label="${escapeAttr(tt(`Lihat foto ${i + 1}`, `View photo ${i + 1}`))}">${isi}</button>
      ${i >= lama.length ? `<span class="hsf-baru">${tt("Baru", "New")}</span>` : ""}
      ${
        i >= lama.length || hsFotoBolehLepas(lama[i])
          ? `<button type="button" class="hsf-lepas" data-hsf-lepas="${i}" title="${escapeAttr(tt("Hapus foto ini", "Remove this photo"))}" aria-label="${escapeAttr(tt(`Hapus foto ${i + 1}`, `Remove photo ${i + 1}`))}"><i class="bi bi-trash3" aria-hidden="true"></i></button>`
          : ""
      }
    </div>`;
  const tambah = (ikon, judul, ket, atribut) => `<label class="hsf-tambah"><i class="bi ${ikon}" aria-hidden="true"></i><b>${escapeHtml(judul)}</b>${ket ? `<small>${escapeHtml(ket)}</small>` : ""}
      <input type="file" class="visually-hidden" ${atribut}></label>`;
  const gambar = () => {
    if (ditutup || !wadah.isConnected) return; // foto atau daftarnya selesai sesudah kotaknya berganti
    const sentuh = layarSentuh();
    const penuh = jumlah() + mengolah >= HS_FOTO_MAKS;
    wadah.innerHTML = `<div class="hsf-kisi">${lama
      .map((f, i) => ubin(`<img data-foto-path="${escapeAttr(f.kecil)}" data-foto-cadangan="${escapeAttr(f.path)}" alt="">`, i))
      .concat(baru.map((f, i) => ubin(`<img src="${escapeAttr(f.urlKecil)}" alt="">`, lama.length + i)))
      .join("")}${`<div class="hsf-ubin is-tunggu" role="status" aria-label="${escapeAttr(tt("Menyiapkan foto…", "Preparing the photo…"))}"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span></div>`.repeat(mengolah)}${
      penuh
        ? ""
        : (sentuh ? tambah("bi-camera", tt("Ambil Foto", "Take Photo"), "", 'accept="image/*" capture="environment"') : "") +
          tambah(sentuh ? "bi-images" : "bi-plus-lg", sentuh ? tt("Pilih Foto", "Choose Photos") : tt("Tambah Foto", "Add Photos"), sentuh ? "" : tt("Pilih, seret, atau tempel (Ctrl+V)", "Choose, drag or paste (Ctrl+V)"), `accept="${FOTO_TERIMA}" multiple`)
    }</div>
    <p class="prompt-hint" data-tanpa-judul>${escapeHtml(
      tt(`Paling banyak ${HS_FOTO_MAKS} foto. Foto pertama tampil di tabel. Foto baru diunggah saat disimpan.`, `Up to ${HS_FOTO_MAKS} photos. The first one shows in the table. New photos are uploaded when you save.`) +
        (lama.every(hsFotoBolehLepas) ? "" : tt(" Foto dari orang lain hanya bisa dihapus Exim.", " Photos from other people can only be removed by Exim.")),
    )}</p>`;
    const tab = $("#promptTab-foto");
    if (tab && jumlah()) tab.dataset.jumlah = jumlah();
    else if (tab) delete tab.dataset.jumlah;
    fotoIsiGambar(wadah);
  };

  function terima(berkas) {
    const gambarnya = [...berkas].filter(fotoBerkasGambar);
    const muat = gambarnya.slice(0, Math.max(0, HS_FOTO_MAKS - jumlah() - mengolah));
    const galat = [];
    if (!gambarnya.length) galat.push(tt("Pilih berkas gambar (JPG / PNG).", "Choose image files (JPG / PNG)."));
    else if (muat.length < gambarnya.length) galat.push(tt(`Paling banyak ${HS_FOTO_MAKS} foto per barang.`, `Up to ${HS_FOTO_MAKS} photos per item.`));
    if (muat.length) bukaTabPrompt("foto");
    mengolah += muat.length;
    gambar();
    olahan = olahan.then(() => siapkan(muat, galat));
  }
  async function siapkan(muat, galat) {
    for (const file of muat) {
      if (ditutup) return;
      try {
        const besar = fotoKanvas(await fotoMuat(file), HS_FOTO_SISI);
        const blob = await fotoJpeg(besar, HS_FOTO_MUTU);
        const blobKecil = await fotoJpeg(fotoKanvas(besar, HS_FOTO_SISI_KECIL), HS_FOTO_MUTU);
        baru.push({ blob, blobKecil, url: URL.createObjectURL(blob), urlKecil: URL.createObjectURL(blobKecil) });
      } catch (e) {
        console.error(e);
        galat.push(e.pesanPengguna || tt(`${file.name} tidak bisa dibaca.`, `${file.name} could not be read.`));
      }
      mengolah--;
      gambar();
    }
    if (galat.length) showToast(galat.join(" "), "warning");
  }

  /* Gambar di papan klip: tangkapan layar atau gambar yang disalin. Salinan
     sel Excel juga membawa gambarnya -- yang berteks tetap ditempel sebagai
     teks di isian yang sedang diketik. */
  const tempel = (e) => {
    const isi = e.clipboardData;
    if (!wadah.isConnected || promptSibuk || !isi || [...isi.types].includes("text/plain")) return;
    const berkas = [...isi.files].filter(fotoBerkasGambar);
    if (!berkas.length) return;
    e.preventDefault();
    terima(berkas);
  };

  return {
    pasang(el) {
      wadah = el;
      gambar();
      el.addEventListener("change", (e) => {
        const berkas = [...e.target.files];
        if (berkas.length) terima(berkas);
      });
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b || promptSibuk) return;
        if (b.dataset.hsfLihat) {
          const nama = hsFotoNama(barang());
          return void fotoLihat({
            judul: barang().item_name || tt("Foto Barang", "Item Photos"),
            ket: barang().hs_code,
            daftar: lama.map((f) => ({ path: f.path, kecil: f.kecil, nama })).concat(baru.map((f) => ({ url: f.url, urlKecil: f.urlKecil, blob: f.blob, nama }))),
            mulai: Number(b.dataset.hsfLihat),
            zip: `${nama}.zip`,
          });
        }
        const i = Number(b.dataset.hsfLepas);
        if (i < lama.length) dilepas.push(lama.splice(i, 1)[0]);
        else lepasMemori(baru.splice(i - lama.length, 1)[0]);
        gambar();
        fokuskan(wadah.querySelectorAll(".hsf-lepas")[Math.min(i, jumlah() - 1)] || wadah.querySelector("input"));
      });
      // Foto boleh dilepas di tab mana pun: kotaknya pindah ke tab Foto
      [...$("#promptFields").children].forEach((panel) => pasangZonaLepas(panel, { teks: () => tt("Lepas foto di sini", "Drop photos here"), lepas: terima, boleh: () => !promptSibuk }));
      document.addEventListener("paste", tempel);
      promptModalEl.addEventListener("hidden.bs.modal", () => {
        ditutup = true;
        document.removeEventListener("paste", tempel);
        olahan.then(() => baru.forEach(lepasMemori));
      }, { once: true });
      // Daftar fotonya belum termuat (koneksi putus saat halamannya dibuka): dimuat sekarang
      if (r && !hsFotoPeta) {
        hsFotoMuat().then(() => {
          lama.push(...hsFotoPunya(r.id));
          gambar();
        });
      }
    },
    nilai: () => ({ baru, dilepas, olahan, ada: baru.length + dilepas.length + mengolah > 0 }),
  };
}

/* ---------------- menyimpan & menghapus ---------------- */

const hsFotoHapusBerkas = (foto) => hapusLampiran(foto.flatMap((f) => [f.path, f.kecil]));
function hsFotoAturPeta(id, ubah) {
  if (!hsFotoPeta) return;
  const daftar = ubah(hsFotoPunya(id));
  if (daftar.length) hsFotoPeta.set(String(id), daftar);
  else hsFotoPeta.delete(String(id));
}

async function hsFotoUnggah(id, baru) {
  const naik = [];
  const opsi = { contentType: "image/jpeg", upsert: false, cacheControl: "31536000" }; // namanya sekali pakai: boleh disimpan peramban
  try {
    for (const [i, f] of baru.entries()) {
      promptSibukTeks(tt(`Mengunggah foto ${i + 1}/${baru.length}…`, `Uploading photo ${i + 1}/${baru.length}…`));
      const path = `${HS_FOTO_FOLDER}${id}_${(Date.now() + i).toString(36)}-${hsFotoPengunggah()}${Math.random().toString(36).slice(2, 10) || "0"}.jpg`;
      const foto = { path, kecil: hsFotoKecil(path), ukuran: f.blob.size };
      naik.push(foto);
      const [besar, kecil] = await Promise.all([storageLampiran().upload(path, f.blob, opsi), storageLampiran().upload(foto.kecil, f.blobKecil, opsi)]);
      if (besar.error) throw besar.error;
      if (kecil.error) console.error("Foto kecil gagal diunggah:", kecil.error); // tabel memakai foto besarnya
      fotoTautanLokal(path, f.url);
      fotoTautanLokal(foto.kecil, f.urlKecil);
    }
  } catch (e) {
    await hsFotoHapusBerkas(naik);
    throw e;
  }
  return naik;
}

/* Foto baru diunggah, baris HS Code-nya disimpan (simpanBaris: true, atau
   galatnya), lalu yang dilepas dihapus. Hasilnya sama dengan simpanBaris. */
async function hsFotoSimpan(id, foto, simpanBaris) {
  let naik;
  try {
    await foto.olahan;
    naik = await hsFotoUnggah(id, foto.baru);
  } catch (e) {
    console.error(e);
    if (!canEdit() && /row-level security|policy|unauthori[sz]ed|403/i.test(String(e.message || e.error || e)))
      return tt(`Foto belum bisa diunggah dari akun ini. Minta admin menjalankan ${BERKAS_MIGRASI_HS_FOTO} di Supabase.`,
        `This account can't upload photos yet. Ask the admin to run ${BERKAS_MIGRASI_HS_FOTO} in Supabase.`);
    return pesanGalatLampiran(e, tt("Foto", "The photo"));
  }
  const lepas = new Set(foto.dilepas.map((f) => f.path));
  const sebelum = hsFotoPunya(id);
  hsFotoAturPeta(id, (daftar) => daftar.filter((f) => !lepas.has(f.path)).concat(naik));
  const hasil = await simpanBaris();
  if (hasil !== true) {
    hsFotoAturPeta(id, () => sebelum);
    await hsFotoHapusBerkas(naik);
    return hasil;
  }
  foto.baru.forEach((f) => (f.tersimpan = true));
  await hsFotoHapusBerkas(foto.dilepas);
  siarkanHsCodeBerubah(); // tab lain: daftar fotonya sudah lengkap sekarang
  hsFotoMuat(true);
  return true;
}

// HS Code-nya dihapus: semua fotonya ikut. Daftar fotonya tadi gagal dimuat -> diminta dulu
async function hsFotoHapusMilik(id) {
  if (!hsFotoPeta) await hsFotoMuat();
  const foto = hsFotoPunya(id);
  hsFotoAturPeta(id, () => []);
  await hsFotoHapusBerkas(foto);
}

/* ---------------- menu ⋮ > Unduh Foto ----------------
   Foto semua baris yang sedang tampil (kotak cari & saringan ikut berlaku,
   semua halamannya -- sama dengan Cetak & Excel) dalam satu ZIP. */
async function hsFotoUnduhTampil() {
  if (!hsFotoPeta) await hsFotoMuat();
  const baris = hsCodeTampil().filter((r) => hsFotoPunya(r.id).length);
  const foto = baris.flatMap((r) => hsFotoPunya(r.id).map((f) => ({ path: f.path, ukuran: f.ukuran, nama: hsFotoNama(r) })));
  if (!foto.length) {
    showToast(tt("Barang di daftar ini belum punya foto.", "The items in this list have no photos yet."), "info");
    return;
  }
  showConfirm(
    {
      teks: tt("Foto semua barang yang sedang tampil dikemas jadi satu berkas ZIP.", "Photos of every item currently listed go into one ZIP file."),
      rincian: [
        [tt("Barang", "Items"), String(baris.length)],
        [tt("Foto", "Photos"), `${foto.length} (± ${ukuranBerkasTeks(foto.reduce((n, f) => n + f.ukuran, 0))})`],
      ],
    },
    () => {
      showToast(tt(`Mengunduh ${foto.length} foto…`, `Downloading ${foto.length} photo(s)…`), "info", { tetap: true });
      fotoUnduhZip(foto, namaBerkasDdi("HS CODE PHOTOS", todayISO(), "zip"));
    },
    { title: tt("Unduh Foto?", "Download Photos?"), confirmText: tt("Unduh", "Download"), icon: "bi-images", tone: "primary" },
  );
}
