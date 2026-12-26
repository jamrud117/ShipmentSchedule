"use strict";

/* ==================================================================
   UPLOAD LAPORAN BERAT MOLD (halaman Berat per box, #/nameplate/<id>)

   Tombol Upload -> Laporan Berat: PDF hasil scan / foto form "Data Berat
   Mold" yang diisi tangan. Tiap halaman dibaca di peramban ini juga
   (js/import/laporan-pekerja.js) -- tidak dikirim ke mana pun --, lalu
   direview satu per satu di #npLaporanModal sebelum masuk ke tabel:

     kiri   gambar laporannya, sudah diluruskan; kotak yang sedang dicek
            ditunjuk di sini;
     kanan  form yang sama rupanya (laporan-berat-form.js), angkanya bisa
            dibetulkan. Potongan tulisan aslinya muncul di bawah kotak yang
            dipilih. Angka yang tulisannya meragukan bertanda biru, total
            yang salah hitung distabilo jingga dengan angka yang benar di
            sebelahnya.

   Setuju = laporan itu ikut diterapkan. Di akhir: ringkasan, Cetak Koreksi
   (form yang totalnya salah, untuk pembuat laporannya), dan Terapkan ke
   Tabel. Yang masuk ke tabel rincian beratnya (9.45+9.44+..., 69+85),
   bukan total di laporan -- jadi total yang salah tidak ikut terbawa.

   Ditutup sebelum diterapkan: reviewnya menunggu di tombol "Lanjutkan
   review" sebelah Upload, selama halaman invoicenya sama.
================================================================== */

let lbrSesi = null;
/* { nomorInvoice, box: [{ marks, pattern, size, mold }], daftar: [laporan],
     i, selesai, memuat, baca: { ke, dari }, lewati: [teks halaman yang bukan form] }
   laporan: { urut, berkas, hal, status: tunggu | setuju | lewat, isi, ragu,
     box (indeks | -1), boxSendiri, skor, teksKode, potret, url } */

const LBR_MAKS_HALAMAN = 60; // sekali upload: satu halaman = satu box
const lbrEl = (id) => document.getElementById(id);
const lbrKini = () => (lbrSesi ? lbrSesi.daftar[lbrSesi.i] : null);

/* ------------------------------------------------------------------
   HALAMAN BERKAS -> GAMBAR ABU-ABU ±200 DPI
------------------------------------------------------------------ */

const LBR_SISI = 2339; // sisi panjang A4 pada 200 dpi: ukuran yang dipakai pembacanya

function lbrAbu(kanvas) {
  const { width: w, height: h } = kanvas, d = kanvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const abu = new Uint8Array(w * h);
  // Tinta berwarna (pulpen biru) harus tetap gelap: separuh kanal tergelap, separuh terang rata-rata
  for (let i = 0, j = 0; i < abu.length; i++, j += 4) abu[i] = (d[j] + d[j + 1] + d[j + 2] + 3 * Math.min(d[j], d[j + 1], d[j + 2])) / 6;
  return { abu, w, h };
}

function lbrKanvas(w, h) {
  const k = document.createElement("canvas");
  k.width = Math.max(1, Math.round(w));
  k.height = Math.max(1, Math.round(h));
  const cx = k.getContext("2d", { willReadFrequently: true });
  cx.fillStyle = "#fff"; // halaman transparan = kertas putih
  cx.fillRect(0, 0, k.width, k.height);
  return k;
}

/* Tiap halaman dari semua berkas, berurutan: { berkas, hal, dari, siapkan } */
async function* lbrHalaman(daftar) {
  for (const f of daftar) {
    if (ocrAdalahGambar(f)) {
      const bmp = await createImageBitmap(f).catch((e) => {
        throw galatBerkas(tt(`${f.name}: gambar ini rusak atau bentuknya tidak didukung. Pakai JPG, PNG, atau PDF.`, `${f.name}: this image is damaged or not supported. Use a JPG, PNG or PDF.`), e);
      });
      const s = Math.min(2, LBR_SISI / Math.max(bmp.width, bmp.height)), k = lbrKanvas(bmp.width * s, bmp.height * s);
      const cx = k.getContext("2d");
      cx.imageSmoothingQuality = "high";
      cx.drawImage(bmp, 0, 0, k.width, k.height);
      bmp.close();
      yield Object.assign({ berkas: f.name || "", hal: 1, dari: 1 }, lbrAbu(k));
      continue;
    }
    const pdf = await bukaPdf(f);
    try {
      for (let p = 1; p <= pdf.numPages; p++) {
        const hal = await pdf.getPage(p), v1 = hal.getViewport({ scale: 1 });
        const vp = hal.getViewport({ scale: LBR_SISI / Math.max(v1.width, v1.height) }), k = lbrKanvas(vp.width, vp.height);
        await hal.render({ canvasContext: k.getContext("2d"), viewport: vp, canvas: k }).promise;
        hal.cleanup();
        yield Object.assign({ berkas: f.name || "", hal: p, dari: pdf.numPages }, lbrAbu(k));
      }
    } finally {
      pdf.loadingTask.destroy(); // memori berkasnya dilepas
    }
  }
}

/* ------------------------------------------------------------------
   PEKERJA PEMBACA (Web Worker). Dua sekaligus bila prosesornya cukup.
   Tanpa Worker: dibaca di utas halaman dengan berkas yang sama.
------------------------------------------------------------------ */

const LBR_PEKERJA = "js/import/laporan-pekerja.js";
let lbrKolam = []; // [{ pekerja, janji: Map(id -> { beres, gagal }) }]
let lbrNomor = 0;

function lbrPekerjaBaru() {
  const kini = { pekerja: new Worker(LBR_PEKERJA), janji: new Map() };
  kini.pekerja.onmessage = (e) => {
    const d = e.data || {}, tunggu = kini.janji.get(d.id);
    kini.janji.delete(d.id);
    if (tunggu) d.galat ? tunggu.gagal(new Error(d.galat)) : tunggu.beres(d.hasil);
  };
  // Galat di luar pesannya = berkas pembacanya sendiri gagal dimuat
  kini.pekerja.onerror = (e) => {
    e.preventDefault();
    const galat = Object.assign(new Error(tt("Pembaca laporannya gagal diunduh. Periksa koneksi, lalu upload lagi.", "The report reader could not be downloaded. Check your connection, then upload again.")), { pembacaGagal: true, cause: e });
    kini.janji.forEach((x) => x.gagal(galat));
    kini.janji.clear();
  };
  return kini;
}

function lbrMinta(h, box) {
  if (!lbrKolam.length && typeof Worker === "function") {
    const n = Math.max(1, Math.min(2, (navigator.hardwareConcurrency || 2) - 1));
    try {
      while (lbrKolam.length < n) lbrKolam.push(lbrPekerjaBaru());
    } catch (e) {
      console.warn(e); // peramban menolak pekerja (mis. aplikasinya dibuka sebagai file://)
    }
  }
  if (!lbrKolam.length) return lbrBacaDiHalaman(h, box);
  const longgar = lbrKolam.reduce((a, b) => (b.janji.size < a.janji.size ? b : a)), id = ++lbrNomor;
  return new Promise((beres, gagal) => {
    longgar.janji.set(id, { beres, gagal });
    longgar.pekerja.postMessage({ id, abu: h.abu.buffer, w: h.w, h: h.h, box }, [h.abu.buffer]);
  });
}
function lbrLepasPekerja() {
  lbrKolam.forEach((x) => x.pekerja.terminate());
  lbrKolam = [];
}
let lbrModel = null;
async function lbrBacaDiHalaman(h, box) {
  if (typeof TT_BOBOT === "undefined") await pasangSkrip(["js/import/tulis-tangan.js", "js/import/tulis-tangan-bobot.js"]);
  lbrModel = lbrModel || TT_BOBOT.map(ttBukaModel);
  return lbLaporan(h.abu, h.w, h.h, box, lbrModel);
}

/* ------------------------------------------------------------------
   MEMBACA BERKAS -> SESI REVIEW
------------------------------------------------------------------ */

/* Kotak yang ditampilkan sebagai potongan tulisan aslinya di form */
const LBR_POTRET = {
  disusun: [909.5, 66, 1036, 175], disesuaikan: [1036, 66, 1180, 175], disetujui: [1429.5, 66, 1554.5, 175], kirim: [153, 175, 269, 239.5],
  pattern: LB_KOTAK.pattern, size: LB_KOTAK.size, mold: LB_KOTAK.mold, kategori: [153, 239.5, 658, 292], cust: [784, 239.5, 1098.5, 292], bagian: [1242, 239.5, 1554.5, 292], order: [153, 292, 658, 344],
};

// Larik abu-abu -> kanvas
function lbrLukis(abu, w, h) {
  const k = lbrKanvas(w, h), cx = k.getContext("2d"), isi = cx.createImageData(w, h), d = isi.data;
  for (let i = 0, j = 0; i < abu.length; i++, j += 4) {
    d[j] = d[j + 1] = d[j + 2] = abu[i];
    d[j + 3] = 255;
  }
  cx.putImageData(isi, 0, 0);
  return k;
}

/* Potongan tulisan di atas kertas putih bersih: hanya goresannya yang diambil,
   jadi foto yang kertasnya kelabu atau berbayang serapi hasil scan di form &
   cetakannya. null = kotaknya kosong. */
function lbrGoresan(lurus, lebar, [x0, y0, x1, y1]) {
  const w = x1 - x0, h = y1 - y0, jendela = { g: new Uint8Array(w * h) }, g = jendela.g;
  for (let y = 0; y < h; y++) {
    const a = (y0 - LB_BIDANG[1] + y) * lebar + x0 - LB_BIDANG[0];
    g.set(lurus.subarray(a, a + w), y * w);
  }
  const tinta = lbTintaJendela(jendela), dekat = lbLebarkan(tinta, w, h, 2);
  if (tinta.reduce((n, v) => n + v, 0) < 25) return null;
  for (let i = 0; i < g.length; i++) g[i] = dekat[i] ? Math.max(0, Math.min(255, (255 * (g[i] / jendela.kertas - 0.25)) / 0.7)) : 255;
  return lbrLukis(g, w, h).toDataURL("image/png");
}

/* Gambar lurus (abu-abu) -> { url: JPEG untuk pratinjau, potret: { kotak: { letak, url } } } */
async function lbrGambarLaporan({ lurus, w, h }) {
  const potret = {};
  Object.keys(LBR_POTRET).forEach((nama) => {
    const [x0, y0, x1, y1] = LBR_POTRET[nama].map(Math.round), letak = [x0 + 5, y0 + 5, x1 - 5, y1 - 5], url = lbrGoresan(lurus, w, letak);
    if (url) potret[nama] = { letak, url };
  });
  const blob = await new Promise((beres) => lbrLukis(lurus, w, h).toBlob(beres, "image/jpeg", 0.86));
  return { url: URL.createObjectURL(blob), potret };
}

const lbrDaftarBox = () => npModelHalaman().baris.map((b) => ({ marks: b.marks, pattern: b.id.pattern, size: b.id.size, mold: b.id.mold }));

/* Berkas laporan (PDF / gambar) untuk invoice yang sedang terbuka */
function lbrDariBerkas(daftar) {
  const lama = lbrSesi && lbrSesi.nomorInvoice === npHal.id ? lbrSesi : null;
  if (lama && lama.memuat) return lbrTampilkan(); // yang tadi masih dibaca: jendelanya dibuka lagi
  const n = lama ? lama.daftar.filter((x) => x.status !== "tunggu").length : 0;
  if (!n) return lbrBaca(daftar);
  showConfirm(
    tt(`${n} laporan sudah direview tetapi belum diterapkan ke tabel. Upload baru menggantikannya.`, `${n} report(s) are reviewed but not applied to the table yet. A new upload replaces them.`),
    () => lbrBaca(daftar),
    { title: tt("Ganti Review yang Belum Diterapkan?", "Replace the Review Not Applied Yet?"), confirmText: tt("Upload Baru", "New Upload"), tone: "warning", icon: "bi-clipboard2-check" },
  );
}

async function lbrBaca(daftar) {
  lbrBuang();
  const sesi = (lbrSesi = {
    nomorInvoice: npHal.id, box: lbrDaftarBox(),
    daftar: [], i: 0, selesai: false, memuat: true, baca: null, lewati: [],
  });
  lbrTampilkan();
  let galat = null, n = 0;
  const berjalan = [];
  try {
    for await (const h of lbrHalaman(daftar)) {
      if (lbrSesi !== sesi) return;
      if (++n > LBR_MAKS_HALAMAN) {
        showToast(tt(`Yang dibaca ${LBR_MAKS_HALAMAN} halaman pertama. Upload sisanya sesudah yang ini diterapkan.`, `Only the first ${LBR_MAKS_HALAMAN} pages were read. Upload the rest after applying these.`), "warning");
        break;
      }
      const urut = n;
      sesi.baca = { hal: h.hal, dari: h.dari, berkas: h.berkas };
      lbrGambarLangkah();
      berjalan.push(lbrMinta(h, sesi.box).then((hasil) => lbrTerima(sesi, urut, h, hasil)));
      if (berjalan.length > lbrKolam.length) await berjalan[berjalan.length - 1 - lbrKolam.length];
    }
    await Promise.all(berjalan);
  } catch (e) {
    console.error(e);
    await Promise.allSettled(berjalan);
    galat = e;
  }
  if (lbrSesi !== sesi) return;
  sesi.memuat = false;
  lbrLepasPekerja();
  if (!sesi.daftar.length) {
    bootstrap.Modal.getOrCreateInstance(lbrEl("npLaporanModal")).hide();
    lbrBuang();
    showToast(galat ? (galat.berkasRusak || galat.pembacaGagal ? galat.message : tt(`Laporan tidak bisa dibaca: ${sebabGalat(galat)}.`, `The report could not be read: ${sebabGalat(galat)}.`))
      : tt("Form Data Berat Mold tidak ditemukan di berkas ini. Pastikan seluruh bingkai formnya terlihat di hasil scan.", "No Data Berat Mold form was found in this file. Make sure the whole form frame is visible in the scan."), galat ? "danger" : "warning");
    return;
  }
  if (galat) showToast(tt("Sebagian halaman tidak bisa dibaca.", "Some pages could not be read."), "warning");
  lbrGambar();
}

/* Satu halaman selesai dibaca */
async function lbrTerima(sesi, urut, h, hasil) {
  if (lbrSesi !== sesi) return;
  if (!hasil) {
    sesi.lewati.push(h.dari > 1 ? tt(`halaman ${h.hal}`, `page ${h.hal}`) : h.berkas);
    return;
  }
  const gambar = await lbrGambarLaporan(hasil);
  if (lbrSesi !== sesi) {
    URL.revokeObjectURL(gambar.url);
    return;
  }
  const x = Object.assign({ urut, berkas: h.berkas, hal: h.hal, dari: h.dari, status: "tunggu", box: -1, boxSendiri: false, skor: hasil.skorBox, teksKode: hasil.teksKode }, lbrPilihIsi(hasil.kotak), gambar);
  // Halaman bisa selesai tidak berurutan (dua pekerja): disisipkan di tempatnya
  let ke = sesi.daftar.findIndex((y) => y.urut > urut);
  if (ke < 0) ke = sesi.daftar.length;
  if (sesi.daftar.length && ke <= sesi.i) sesi.i++;
  sesi.daftar.splice(ke, 0, x);
  lbrBagiBox();
  if (sesi.daftar.length === 1 || sesi.menunggu) {
    sesi.menunggu = false;
    if (sesi.daftar.length > 1) sesi.i = sesi.daftar.indexOf(x);
    lbrGambar();
  } else {
    lbrGambarKepala();
    lbrGambarLangkah();
    lbrGambarPeriksa();
    lbrGambarKaki();
  }
}

/* Box tiap laporan (yang dipilih sendiri tidak diubah) */
function lbrBagiBox() {
  const bebas = lbrSesi.daftar.filter((x) => !x.boxSendiri), dipilih = new Set(lbrSesi.daftar.filter((x) => x.boxSendiri).map((x) => x.box));
  const ke = lbrPilihBox(bebas.map((x) => ({ skor: x.skor.map((v, b) => (dipilih.has(b) ? v - 1000 : v)) })));
  bebas.forEach((x, i) => (x.box = ke[i]));
}

function lbrBuang() {
  if (!lbrSesi) return;
  lbrSesi.daftar.forEach((x) => URL.revokeObjectURL(x.url));
  lbrSesi = null;
  lbrLepasPekerja();
  lbrTombolLanjut();
}

/* ------------------------------------------------------------------
   PEMERIKSAAN SATU LAPORAN
------------------------------------------------------------------ */

const lbrNamaBox = (b) => [b.marks, b.size, b.mold].filter(Boolean).join(" · ");
const lbrKembar = (x) => (x.box < 0 ? null : lbrSesi.daftar.find((y) => y !== x && y.box === x.box && y.status !== "lewat"));

/* [{ jenis: galat | cek | awas | ok, html }]; "galat" menahan Setuju */
function lbrPeriksa(x) {
  const hasil = [], p = lbrPeriksaTotal(x.isi);
  const tuju = (k) => `<b><button type="button" class="lbr-tuju" data-lbr-tuju="${k}">${escapeHtml(LBR_NAMA(k))}</button></b>`;
  const terbaca = [x.teksKode.pattern, x.teksKode.size, x.teksKode.mold].filter(Boolean).join(" ");
  if (x.box < 0) {
    hasil.push({ jenis: "galat", html: tt(`Laporan ini tidak cocok dengan box mana pun di invoice (terbaca <b>${escapeHtml(terbaca || "—")}</b>). Pilih box-nya, atau lewati.`, `This report matches no box on the invoice (read as <b>${escapeHtml(terbaca || "—")}</b>). Pick the box, or skip it.`) });
  } else if (lbrKembar(x)) {
    const ke = lbrSesi.daftar.indexOf(lbrKembar(x)) + 1;
    hasil.push({ jenis: "galat", html: tt(`Box ini juga dipakai laporan ${ke}. Pilih box lain, atau lewati salah satunya.`, `Report ${ke} uses this box too. Pick another box, or skip one of them.`) });
  } else if (!x.boxSendiri && !lbrBoxPasti(x.skor, x.box)) {
    hasil.push({ jenis: "cek", html: tt(`Box-nya belum pasti, di laporan terbaca <b>${escapeHtml(terbaca)}</b>. Cocokkan dengan gambarnya.`, `Not sure about this box, the report reads <b>${escapeHtml(terbaca)}</b>. Check it against the image.`) });
  }
  if (p.rusak.length) hasil.push({ jenis: "galat", html: tt(`Angka tidak terbaca di ${p.rusak.map(tuju).join(", ")}. Betulkan dulu.`, `Unreadable number in ${p.rusak.map(tuju).join(", ")}. Correct it first.`) });
  Object.keys(p.salah).forEach((k) => hasil.push({ jenis: "awas", ikon: "bi-highlighter", html: lbrAdaIsi(x.isi[k])
    ? tt(`${tuju(k)} di laporan <b>${escapeHtml(x.isi[k])}</b>, seharusnya <b>${p.salah[k]}</b>.`, `${tuju(k)} on the report is <b>${escapeHtml(x.isi[k])}</b>, it should be <b>${p.salah[k]}</b>.`)
    : tt(`${tuju(k)} di laporan tidak diisi, seharusnya <b>${p.salah[k]}</b>.`, `${tuju(k)} is left blank on the report, it should be <b>${p.salah[k]}</b>.`) }));
  const ragu = Object.keys(LB_KOTAK).filter((k) => k in x.ragu);
  if (ragu.length) hasil.push({ jenis: "cek", html: tt(`Tulisannya kurang jelas, cocokkan dengan gambar: ${ragu.map(tuju).join(", ")}.`, `Hard to read, check against the image: ${ragu.map(tuju).join(", ")}.`) });
  const jauh = lbrSektorJauh(x.isi);
  if (jauh.length) hasil.push({ jenis: "awas", html: tt(`Beratnya jauh berbeda dari sektor lain: ${jauh.map(tuju).join(", ")}.`, `Weight far off the other sectors: ${jauh.map(tuju).join(", ")}.`) });
  if (!Object.keys(p.salah).length && !p.rusak.length) hasil.push({ jenis: "ok", html: escapeHtml(tt("Semua total di laporan ini cocok.", "Every total on this report adds up.")) });
  return hasil;
}
const lbrTertahan = (x) => lbrPeriksa(x).some((c) => c.jenis === "galat");
const lbrSalahTotal = (x) => Object.keys(lbrPeriksaTotal(x.isi).salah).length;
const lbrPerluKoreksi = () => (lbrSesi ? lbrSesi.daftar.filter((x) => x.status !== "lewat" && lbrSalahTotal(x)) : []);

/* ------------------------------------------------------------------
   MENGGAMBAR
------------------------------------------------------------------ */

function lbrTampilkan() {
  lbrGambar();
  bootstrap.Modal.getOrCreateInstance(lbrEl("npLaporanModal")).show();
  lbrTombolLanjut();
}

/* Tombol "Lanjutkan review" di sebelah Upload */
function lbrTombolLanjut() {
  const b = lbrEl("btnNpLanjutLaporan");
  if (!b) return;
  const tampil = !!lbrSesi && !!npHal && lbrSesi.nomorInvoice === npHal.id && (lbrSesi.memuat || lbrSesi.daftar.length > 0);
  b.classList.toggle("d-none", !tampil);
  if (tampil) b.innerHTML = `<i class="bi bi-clipboard2-check" aria-hidden="true"></i> ${escapeHtml(tt(`Lanjutkan review · ${lbrSesi.daftar.length} laporan`, `Resume review · ${lbrSesi.daftar.length} report(s)`))}`;
}

const lbrTeksBaca = () => {
  const b = lbrSesi.baca;
  return b ? tt(`Membaca halaman ${b.hal} dari ${b.dari}…`, `Reading page ${b.hal} of ${b.dari}…`) : tt("Membuka berkas…", "Opening the file…");
};

function lbrGambar() {
  if (!lbrSesi) return;
  const badan = lbrEl("npLaporanBadan"), x = lbrKini();
  lbrGambarKepala();
  lbrGambarLangkah();
  if (!x || lbrSesi.menunggu) {
    badan.innerHTML = `<div class="dr-tunggu"><span class="spinner-border" aria-hidden="true"></span>
      <p>${escapeHtml(x ? tt("Semua laporan yang terbaca sudah direview. Laporan berikutnya muncul di sini setelah terbaca.", "Every report read so far is reviewed. The next one appears here once it is read.") : tt("Laporannya sedang dibaca. Halaman pertama muncul sebentar lagi.", "Reading the report. The first page appears in a moment."))}</p>
      <small id="lbrTungguTeks">${escapeHtml(lbrTeksBaca())}</small></div>`;
    lbrGambarKaki();
    return;
  }
  if (lbrSesi.selesai) {
    badan.innerHTML = lbrRingkasanHtml();
    lbrGambarKaki();
    return;
  }
  badan.innerHTML = `
    <div class="dr-grid lbr-grid">
      <section class="dr-pratinjau" aria-label="${escapeAttr(tt("Gambar laporan", "Report image"))}">
        <div class="dr-pratinjau-alat">
          <span class="dr-berkas"><i class="bi bi-file-earmark-image" aria-hidden="true"></i> ${escapeHtml(x.berkas)}${x.dari > 1 ? ` · ${tt("hal.", "p.")} ${x.hal}` : ""}</span>
          <button type="button" class="btn-quiet dr-zoom" data-dr-zoom aria-pressed="false" title="${escapeAttr(tt("Perbesar / perkecil gambar", "Zoom the image in / out"))}">
            <i class="bi bi-zoom-in" aria-hidden="true"></i> <span>${escapeHtml(tt("Perbesar", "Zoom in"))}</span>
          </button>
        </div>
        <div class="dr-halaman"><div class="dr-kanvas lbr-kertas"><img src="${x.url}" alt="${escapeAttr(tt("Laporan asli", "Original report"))}" draggable="false"><span class="lbr-tunjuk" hidden></span></div></div>
      </section>
      <section class="dr-isi">
        <label class="lbr-box"><span class="dr-label">Box</span>
          <select class="form-select form-select-sm" id="lbrBox" data-tanpa-judul>${lbrPilihanBox(x)}</select></label>
        <ul class="dr-periksa" id="lbrPeriksa"></ul>
        <div class="lbr-form"><div class="lbr-form-isi" id="lbrForm"></div></div>
      </section>
    </div>`;
  lbrGambarForm();
  lbrGambarPeriksa();
  lbrGambarKaki();
}

function lbrPilihanBox(x) {
  return `<option value="-1">${escapeHtml(tt("— pilih box —", "— pick a box —"))}</option>` + lbrSesi.box.map((b, i) => {
    const lain = lbrSesi.daftar.findIndex((y) => y !== x && y.box === i && y.status !== "lewat");
    return `<option value="${i}"${i === x.box ? " selected" : ""}>${escapeHtml(lbrNamaBox(b) + (lain >= 0 ? tt(` (laporan ${lain + 1})`, ` (report ${lain + 1})`) : ""))}</option>`;
  }).join("");
}

function lbrGambarForm() {
  const x = lbrKini(), wadah = lbrEl("lbrForm");
  if (!wadah || !x) return;
  wadah.innerHTML = `<style>${LBF_GAYA}</style>${lbfHtml(x, { salah: lbrPeriksaTotal(x.isi).salah, ragu: new Set(Object.keys(x.ragu)), ketik: true, kunci: x.status !== "tunggu" })}<div class="lbr-intip" id="lbrIntip" hidden></div>`;
}

function lbrGambarKepala() {
  const x = lbrKini(), n = lbrSesi.daftar.length, lagi = lbrSesi.memuat ? tt(" (masih membaca)", " (still reading)") : "";
  const setuju = lbrSesi.daftar.filter((y) => y.status === "setuju").length;
  lbrEl("npLaporanSub").textContent = !x ? lbrTeksBaca()
    : lbrSesi.selesai ? tt(`${setuju} dari ${n} laporan disetujui`, `${setuju} of ${n} report(s) approved`)
      : [tt(`Laporan ${lbrSesi.i + 1} dari ${n}${lagi}`, `Report ${lbrSesi.i + 1} of ${n}${lagi}`), x.box >= 0 ? lbrNamaBox(lbrSesi.box[x.box]) : ""].filter(Boolean).join(" · ");
}

function lbrGambarLangkah() {
  const nav = lbrEl("npLaporanLangkah");
  if (!nav || !lbrSesi) return;
  nav.innerHTML = lbrSesi.daftar.map((x, i) => {
    const salah = lbrSalahTotal(x), tahan = x.status === "tunggu" && lbrPeriksa(x).some((c) => c.jenis === "galat" || c.jenis === "cek");
    const ikon = x.status === "setuju" ? "bi-check-circle-fill" : x.status === "lewat" ? "bi-skip-forward-circle" : tahan ? "bi-exclamation-circle-fill" : "bi-circle";
    const ket = x.status === "setuju" ? tt("Disetujui", "Approved") : x.status === "lewat" ? tt("Dilewati", "Skipped") : tahan ? tt("Perlu dicek", "Needs a check") : tt("Belum direview", "Not reviewed yet");
    const label = `${i + 1}. ${x.box >= 0 ? lbrNamaBox(lbrSesi.box[x.box]) : tt("(belum ada box)", "(no box yet)")} — ${ket}${salah ? tt(` · ${salah} total salah`, ` · ${salah} wrong total(s)`) : ""}`;
    const aktif = i === lbrSesi.i && !lbrSesi.selesai && !lbrSesi.menunggu;
    return `<button type="button" class="dr-langkah-butir is-${x.status === "setuju" ? "simpan" : x.status}${tahan ? " is-tahan" : ""}${salah ? " lbr-salah" : ""}${aktif ? " is-aktif" : ""}" data-lbr-ke="${i}"
      title="${escapeAttr(label)}" aria-label="${escapeAttr(label)}"${aktif ? ' aria-current="step"' : ""}><i class="bi ${ikon}" aria-hidden="true"></i><span>${i + 1}</span></button>`;
  }).join("") + (lbrSesi.memuat
    ? `<span class="dr-langkah-baca" role="status"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span>${escapeHtml(lbrTeksBaca())}</span>`
    : lbrAman().length > 1 && !lbrSesi.selesai ? `<button type="button" class="btn-quiet lbr-semua" data-lbr-semua><i class="bi bi-check2-all" aria-hidden="true"></i> ${escapeHtml(tt(`Setujui ${lbrAman().length} yang cocok`, `Approve the ${lbrAman().length} that match`))}</button>` : "");
  const aktif = nav.querySelector(".is-aktif"), teks = lbrEl("lbrTungguTeks");
  if (aktif) nav.scrollLeft = Math.max(0, aktif.offsetLeft - (nav.clientWidth - aktif.offsetWidth) / 2);
  if (teks) teks.textContent = lbrTeksBaca();
}
// Laporan yang tidak menyisakan pertanyaan: box ketemu, angkanya jelas, totalnya benar
const lbrAman = () => lbrSesi.daftar.filter((x) => x.status === "tunggu" && lbrPeriksa(x).every((c) => c.jenis === "ok"));

function lbrGambarPeriksa() {
  const ul = lbrEl("lbrPeriksa"), x = lbrKini();
  if (!ul || !x) return;
  const ikon = { galat: "bi-x-octagon-fill", awas: "bi-exclamation-triangle-fill", cek: "bi-eye", ok: "bi-check-circle-fill", info: "bi-info-circle" };
  const daftar = lbrPeriksa(x);
  if (lbrSesi.lewati.length && lbrSesi.i === 0) daftar.push({ jenis: "info", html: escapeHtml(tt(`Bukan form Data Berat Mold, jadi dilewati: ${lbrSesi.lewati.join(", ")}.`, `Not a Data Berat Mold form, so skipped: ${lbrSesi.lewati.join(", ")}.`)) });
  ul.innerHTML = daftar.map((c) => `<li class="dr-cek dr-cek--${c.jenis}"><i class="bi ${c.ikon || ikon[c.jenis]}" aria-hidden="true"></i><span>${c.html}</span></li>`).join("");
}

function lbrGambarKaki() {
  const lanjut = lbrEl("btnNpLapLanjut"), lewat = lbrEl("btnNpLapLewati"), cetak = lbrEl("btnNpLapCetak"), pesan = lbrEl("npLaporanPesan"), x = lbrKini();
  if (!lanjut || !lbrSesi) return;
  const koreksi = lbrPerluKoreksi().length, menunggu = !x || !!lbrSesi.menunggu;
  cetak.classList.toggle("d-none", !koreksi);
  cetak.innerHTML = `<i class="bi bi-printer" aria-hidden="true"></i> ${escapeHtml(tt("Cetak Koreksi", "Print Corrections"))} (${koreksi})`;
  lewat.classList.toggle("d-none", menunggu || lbrSesi.selesai);
  pesan.textContent = "";
  if (menunggu) {
    lanjut.disabled = true;
    lanjut.innerHTML = `<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> ${escapeHtml(tt("Membaca…", "Reading…"))}`;
    return;
  }
  if (lbrSesi.selesai) {
    const n = lbrSesi.daftar.filter((y) => y.status === "setuju").length;
    lanjut.disabled = !n;
    lanjut.innerHTML = `<i class="bi bi-check2-circle" aria-hidden="true"></i> ${escapeHtml(tt(`Terapkan ke Tabel (${n} box)`, `Apply to the Table (${n} box(es))`))}`;
    return;
  }
  lewat.innerHTML = x.status === "tunggu" ? escapeHtml(tt("Lewati", "Skip")) : `<i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> ${escapeHtml(tt("Ubah Lagi", "Change Again"))}`;
  const lagi = lbrSesi.memuat || lbrSesi.daftar.some((y, i) => i !== lbrSesi.i && y.status === "tunggu");
  if (x.status === "tunggu") {
    lanjut.disabled = lbrTertahan(x);
    lanjut.innerHTML = `<i class="bi bi-check2-circle" aria-hidden="true"></i> ${escapeHtml(lagi ? tt("Setuju & Lanjut", "Approve & Next") : tt("Setuju", "Approve"))}`;
    pesan.textContent = lbrTertahan(x) ? tt("Lengkapi yang bertanda merah dulu.", "Complete the items marked red first.") : matchMedia("(pointer: coarse)").matches ? "" : tt("Ctrl+Enter = setuju & lanjut", "Ctrl+Enter = approve & next");
  } else {
    lanjut.disabled = false;
    lanjut.innerHTML = `${escapeHtml(lagi ? tt("Berikutnya", "Next") : tt("Ringkasan", "Summary"))} <i class="bi bi-arrow-right" aria-hidden="true"></i>`;
  }
}

function lbrRingkasanHtml() {
  const angka = (sen) => escapeHtml(npAngkaTeks(sen / 100));
  const baris = lbrSesi.daftar.map((x, i) => {
    const j = lbrPeriksaTotal(x.isi).jumlah, salah = lbrSalahTotal(x), b = lbrSesi.box[x.box];
    const ket = x.status === "lewat" ? ["bi-skip-forward-circle", tt("Dilewati", "Skipped")] : salah ? ["bi-highlighter", tt(`${salah} total salah`, `${salah} wrong total(s)`)] : ["bi-check-circle", tt("Cocok", "Matches")];
    return `<tr class="is-${x.status}">
      <td class="dr-no">${i + 1}</td><td><button type="button" class="lbr-tuju" data-lbr-ke="${i}" data-tanpa-judul title="${escapeAttr(tt("Buka lagi laporan ini", "Open this report again"))}">${escapeHtml(b ? lbrNamaBox(b) : "—")}</button></td>
      <td class="lbr-angka">${angka(j.tread)}</td><td class="lbr-angka">${angka(j.side)}</td><td class="lbr-angka">${angka(j.br)}</td><td class="lbr-angka">${angka(j.box)}</td><td class="lbr-angka"><b>${angka(j.total)}</b></td>
      <td><span class="lbr-ket${salah && x.status !== "lewat" ? " is-salah" : ""}"><i class="bi ${ket[0]}" aria-hidden="true"></i> ${escapeHtml(ket[1])}</span></td></tr>`;
  }).join("");
  const koreksi = lbrPerluKoreksi().length;
  return `<div class="dr-ringkasan lbr-ringkasan">
      <p class="dr-ringkasan-judul"><i class="bi bi-check2-all" aria-hidden="true"></i> ${escapeHtml(tt("Semua laporan sudah direview.", "Every report is reviewed."))}</p>
      ${koreksi ? `<p class="dr-cek dr-cek--awas"><i class="bi bi-highlighter" aria-hidden="true"></i><span>${escapeHtml(tt(`${koreksi} laporan totalnya salah hitung. Cetak Koreksi menyiapkan formnya untuk pembuat laporan; tabel memakai hitungan yang benar.`, `${koreksi} report(s) with wrong totals. Print Corrections prepares the form for whoever wrote it; the table uses the correct sums.`))}</span></p>` : ""}
      <div class="lbr-tabel-wrap"><table class="dr-tabel"><thead><tr><th class="dr-no">No</th><th>Box</th><th class="lbr-angka">Tread</th><th class="lbr-angka">Side</th><th class="lbr-angka">B/R</th><th class="lbr-angka">BOX</th><th class="lbr-angka">GW</th><th>${escapeHtml(tt("Total di laporan", "Totals on the report"))}</th></tr></thead><tbody>${baris}</tbody></table></div>
    </div>`;
}

/* ------------------------------------------------------------------
   MENUNJUK KOTAK: di gambar kiri & potongan tulisan di bawah kotaknya
------------------------------------------------------------------ */

function lbrTunjuk(k) {
  const badan = lbrEl("npLaporanBadan"), x = lbrKini(), tanda = badan.querySelector(".lbr-tunjuk"), intip = lbrEl("lbrIntip");
  if (!tanda || !intip || !x) return;
  tanda.hidden = intip.hidden = !k;
  if (!k) return;
  const [x0, y0, x1, y1] = LB_KOTAK[k];
  tanda.style.cssText = lbfLetak([x0 - 4, y0 - 4, x1 + 4, y1 + 4]);
  // Gambar kiri digulir sampai kotaknya di tengah
  const wadah = badan.querySelector(".dr-halaman"), kertas = badan.querySelector(".lbr-kertas");
  const f = kertas.clientWidth / LBF_BIDANG[2];
  wadah.scrollTo({ top: ((y0 + y1) / 2 - LBF_BIDANG[1]) * f - wadah.clientHeight / 2, left: ((x0 + x1) / 2 - LBF_BIDANG[0]) * f - wadah.clientWidth / 2, behavior: "smooth" });
  // Potongan tulisannya, diperbesar
  const tepi = 14, w = x1 - x0 + 2 * tepi, h = y1 - y0 + 2 * tepi, s = Math.min(1.5, 300 / w), saran = x.ragu[k];
  const gambar = `<span class="lbr-intip-gambar" style="width:${Math.round(w * s)}px;height:${Math.round(h * s)}px;background-image:url(${x.url});background-size:${LBF_BIDANG[2] * s}px ${LBF_BIDANG[3] * s}px;background-position:${-(x0 - tepi - LBF_BIDANG[0]) * s}px ${-(y0 - tepi - LBF_BIDANG[1]) * s}px"></span>`;
  const cek = saran === undefined || x.status !== "tunggu" ? "" : `<span class="lbr-intip-aksi">
      ${saran ? `<button type="button" class="btn-quiet" data-lbr-saran="${k}">${escapeHtml(tt(`Ganti jadi ${saran}`, `Change to ${saran}`))}</button><small>${escapeHtml(tt("jumlahnya jadi cocok", "the sum then matches"))}</small>` : ""}
      <button type="button" class="btn-quiet" data-lbr-benar="${k}"><i class="bi bi-check2" aria-hidden="true"></i> ${escapeHtml(tt(`${x.isi[k] || LBR_NIHIL} sudah benar`, `${x.isi[k] || LBR_NIHIL} is right`))}</button></span>`;
  intip.innerHTML = `<b>${escapeHtml(LBR_NAMA(k))}</b>${gambar}${cek}`;
  // Di bawah kotaknya; di dekat dasar form di atasnya. Selalu utuh di bagian form yang terlihat (ponsel: form digulir mendatar)
  const form = lbrEl("lbrForm"), layar = form.parentElement, g = form.clientWidth / LBF_BIDANG[2], tinggi = form.querySelector(".lbf").clientHeight;
  const kiri = Math.max(layar.scrollLeft + 4, Math.min(layar.scrollLeft + layar.clientWidth - intip.offsetWidth - 4, ((x0 + x1) / 2 - LBF_BIDANG[0]) * g - intip.offsetWidth / 2));
  const bawah = (y1 - LBF_BIDANG[1]) * g + 6;
  intip.style.left = kiri + "px";
  intip.style.top = (bawah + intip.offsetHeight > tinggi ? (y0 - LBF_BIDANG[1]) * g - intip.offsetHeight - 6 : bawah) + "px";
  intip.scrollIntoView({ block: "nearest", inline: "nearest" });
  form.querySelector(`[data-lap="${k}"]`).scrollIntoView({ block: "nearest", inline: "nearest" });
}

/* Kotak diubah / dibenarkan: hanya yang berubah yang digambar ulang (kursor tetap) */
function lbrSegarkan() {
  const x = lbrKini(), form = lbrEl("lbrForm");
  if (!x || !form) return;
  const { salah } = lbrPeriksaTotal(x.isi);
  form.querySelectorAll("[data-lap-kotak]").forEach((el) => {
    const k = el.dataset.lapKotak;
    el.classList.toggle("is-ragu", k in x.ragu);
    lbfTandaiSalah(el, k, salah[k]);
  });
  lbrGambarLangkah();
  lbrGambarPeriksa();
  lbrGambarKaki();
}

function lbrFokus(k) {
  const el = lbrEl("lbrForm") && lbrEl("lbrForm").querySelector(`[data-lap="${k}"]`);
  if (!el) return;
  // Kotaknya terlihat dulu (ponsel: form digulir mendatar), baru potongan tulisannya ditempatkan di bawahnya (lbrTunjuk)
  el.scrollIntoView({ block: "center", inline: "center" });
  el.focus({ preventScroll: true });
  el.select();
}

// Kotak berikutnya sesudah k: yang masih perlu dicek dulu, lalu kotak di sebelahnya
function lbrSesudah(k) {
  const urut = [...lbrEl("lbrForm").querySelectorAll("[data-lap]")].map((el) => el.dataset.lap), x = lbrKini(), i = urut.indexOf(k);
  const ragu = urut.slice(i + 1).concat(urut.slice(0, i)).find((y) => y in x.ragu);
  if (ragu) lbrFokus(ragu);
  else if (Object.keys(x.ragu).length === 0 && urut[i + 1]) lbrFokus(urut[i + 1]);
  else lbrEl("btnNpLapLanjut").focus();
}

/* ------------------------------------------------------------------
   AKSI
------------------------------------------------------------------ */

function lbrKe(i) {
  if (!lbrSesi || !lbrSesi.daftar[i]) return;
  lbrSesi.i = i;
  lbrSesi.selesai = lbrSesi.menunggu = false;
  lbrGambar();
  lbrEl("npLaporanBadan").scrollTop = 0;
}

function lbrLanjut() {
  const n = lbrSesi.daftar.length;
  for (let k = 1; k <= n; k++) {
    const i = (lbrSesi.i + k) % n;
    if (lbrSesi.daftar[i].status === "tunggu") return lbrKe(i);
  }
  if (lbrSesi.memuat) lbrSesi.menunggu = true;
  else lbrSesi.selesai = true;
  lbrGambar();
}

function lbrSetuju() {
  const x = lbrKini();
  if (!x || lbrSesi.menunggu || lbrEl("btnNpLapLanjut").disabled) return;
  if (lbrSesi.selesai) return lbrTerapkan();
  if (x.status === "tunggu") x.status = "setuju";
  lbrLanjut();
}

function lbrLewati() {
  const x = lbrKini();
  if (!x) return;
  if (x.status !== "tunggu") {
    x.status = "tunggu";
    lbrGambar();
    return;
  }
  x.status = "lewat";
  lbrLanjut();
}

/* Laporan yang disetujui -> tabel berat per box (name-plate-view.js) */
function lbrTerapkan() {
  const setuju = lbrSesi.daftar.filter((x) => x.status === "setuju" && x.box >= 0), kini = lbrDaftarBox();
  // Barang di jadwalnya berubah selagi direview (pengguna lain): nomor barisnya tidak bisa dipercaya lagi
  if (setuju.some((x) => !kini[x.box] || lbrNamaBox(kini[x.box]) !== lbrNamaBox(lbrSesi.box[x.box]))) {
    showToast(tt("Daftar barang di jadwalnya baru saja berubah. Upload laporannya lagi supaya box-nya cocok.", "The schedule's item list just changed. Upload the report again so the boxes match."), "warning");
    return;
  }
  const baru = npHal.isian.map((x) => Object.assign({}, x));
  setuju.forEach((x) => {
    const isi = lbrIsianBox(x.isi);
    Object.keys(isi).forEach((k) => isi[k] && (baru[x.box][k] = isi[k])); // yang kosong di laporan tidak menghapus isian lama
  });
  const nama = [...new Set(setuju.map((x) => x.berkas))];
  npPakaiIsian(baru, {
    sumber: tt("laporan berat", "the weight reports"), berkas: nama[0] + (nama.length > 1 ? tt(` dan ${nama.length - 1} berkas lain`, ` and ${nama.length - 1} more`) : ""),
    selesai: () => {
      const koreksi = lbrPerluKoreksi().length;
      bootstrap.Modal.getOrCreateInstance(lbrEl("npLaporanModal")).hide();
      lbrBuang();
      showToast(tt(`Berat ${setuju.length} box terisi dari laporan. Periksa lalu Simpan.`, `Weights of ${setuju.length} box(es) filled in from the reports. Check, then Save.`) +
        (koreksi ? " " + tt(`${koreksi} laporan totalnya salah; tabel memakai hitungan yang benar.`, `${koreksi} report(s) had wrong totals; the table uses the correct sums.`) : ""), "success");
    },
  });
}

function lbrCetakKoreksi() {
  const daftar = lbrPerluKoreksi();
  if (!daftar.length) return;
  const nomor = (npHal.row && npHal.row.doc_number) || "";
  bukaModalCetak({
    jenis: tt("Koreksi Laporan Berat", "Weight Report Corrections"),
    nomor: daftar.length === 1 && daftar[0].box >= 0 ? lbrNamaBox(lbrSesi.box[daftar[0].box]) : tt(`${daftar.length} laporan`, `${daftar.length} report(s)`),
    judulBerkas: `Koreksi Data Berat Mold ${nomor}`.replace(/[\\/:*?"<>|]+/g, "-").trim(),
    muat: async () => lbfCetakHtml(daftar.map((x) => ({ isi: x.isi, potret: x.potret, salah: lbrPeriksaTotal(x.isi).salah }))),
  });
}

/* ------------------------------------------------------------------
   PENDENGAR
------------------------------------------------------------------ */

(function pasangReviewLaporan() {
  const modal = lbrEl("npLaporanModal"), badan = lbrEl("npLaporanBadan");
  if (!modal || !badan) return;
  const ubahIsi = (k, teks) => {
    const x = lbrKini();
    if (!x || x.status !== "tunggu") return;
    x.isi[k] = teks;
    delete x.ragu[k];
    lbrSegarkan();
  };
  badan.addEventListener("input", (e) => {
    if (e.target.dataset.lap) ubahIsi(e.target.dataset.lap, e.target.value.trim());
  });
  badan.addEventListener("change", (e) => {
    const x = lbrKini();
    if (e.target.id !== "lbrBox" || !x) return;
    x.box = Number(e.target.value);
    x.boxSendiri = true;
    lbrBagiBox();
    lbrGambarKepala();
    lbrSegarkan();
    e.target.innerHTML = lbrPilihanBox(x);
  });
  badan.addEventListener("focusin", (e) => {
    if (e.target.dataset.lap) lbrTunjuk(e.target.dataset.lap);
  });
  badan.addEventListener("focusout", (e) => {
    const ke = e.relatedTarget;
    if (!ke || !(ke.dataset.lap || ke.closest("#lbrIntip"))) lbrTunjuk(null);
  });
  badan.addEventListener("pointerdown", (e) => {
    if (e.target.closest("#lbrIntip") && !e.target.closest("button")) e.preventDefault(); // potongan tulisannya tidak menutup dirinya sendiri
  });
  badan.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.ctrlKey || e.metaKey || e.isComposing || !e.target.dataset.lap) return;
    e.preventDefault();
    const k = e.target.dataset.lap, x = lbrKini();
    if (x.status === "tunggu" && k in x.ragu) {
      delete x.ragu[k]; // Enter = sudah dicek
      lbrSegarkan();
    }
    lbrSesudah(k);
  });
  drPasangGeser(badan);
  modal.addEventListener("click", (e) => {
    const di = (sel) => e.target.closest(sel);
    let el;
    if (di("[data-dr-zoom]")) return drAturZoom(badan, !badan.querySelector(".dr-pratinjau").classList.contains("is-zoom"));
    if ((el = di("[data-lbr-tuju]"))) return lbrFokus(el.dataset.lbrTuju);
    if ((el = di("[data-lbr-ke]"))) return lbrKe(Number(el.dataset.lbrKe));
    if ((el = di("[data-lbr-saran]")) || (el = di("[data-lbr-benar]"))) {
      const x = lbrKini(), k = el.dataset.lbrSaran || el.dataset.lbrBenar;
      if (el.dataset.lbrSaran) lbrEl("lbrForm").querySelector(`[data-lap="${k}"]`).value = x.ragu[k];
      ubahIsi(k, el.dataset.lbrSaran ? x.ragu[k] : x.isi[k]);
      return lbrSesudah(k);
    }
    if (di("[data-lbr-semua]")) {
      const ini = lbrKini();
      lbrAman().forEach((x) => (x.status = "setuju"));
      if (ini.status === "tunggu") lbrGambar();
      else lbrLanjut();
    }
  });
  lbrEl("btnNpLapLanjut").addEventListener("click", lbrSetuju);
  lbrEl("btnNpLapLewati").addEventListener("click", lbrLewati);
  lbrEl("btnNpLapCetak").addEventListener("click", lbrCetakKoreksi);
  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey) || e.isComposing) return;
    e.preventDefault();
    lbrSetuju();
  });
  modal.addEventListener("hidden.bs.modal", lbrTombolLanjut);
})();
