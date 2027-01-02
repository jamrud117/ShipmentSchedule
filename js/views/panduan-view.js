"use strict";

/* ==================================================================
   HALAMAN USER MANUAL (#/panduan) -- 26 Des 2026

   Manual book aplikasi ini, terbuka untuk SEMUA peran (HALAMAN_SEMUA_PERAN,
   auth/session.js). Teksnya features/panduan-isi.js; gambarnya
   assets/panduan/<bahasa>/, letak penandanya features/panduan-gambar.js
   (dibuat qa/panduan/potret.js). Ketiga berkas ini baru dimuat begitu
   halamannya dibuka (MODUL_PANDUAN, core/modul.js). Gaya: css/panduan.css.

     #/panduan                   sampul & daftar isi
     #/panduan/<bab>/<bagian>    satu bab, digulir ke bagiannya

   Semua bab tampil untuk semua peran dan nomornya tetap, supaya "lihat
   3.4" berarti sama bagi siapa pun. Yang bukan untuk semua peran diberi
   keterangan "Untuk Exim, ..." dari tabel PERAN; tombol Buka Halaman hanya
   muncul bila perannya memang boleh membuka halaman itu.

   PENANDA & LANGKAH: nomor di gambar = nomor langkahnya. Menunjuk salah
   satunya menyorot pasangannya. Gambarnya ditekan: tampil besar.

   CETAK / SIMPAN PDF lewat kotak cetak bersama (ui/cetak-modal.js): satu
   buku A4 -- sampul, daftar isi bernomor halaman, lalu semua bab.
   pdTataHalaman membagi isinya ke halaman; satu bagian tidak pernah
   terpotong di tengah.
================================================================== */

const PD_EDISI = ["Edisi Januari 2027", "January 2027 Edition"];
const PD_SUDUT = ["", " pd-tanda--ka", " pd-tanda--kiba", " pd-tanda--kaba"]; // sudut nomor penanda (potret.js)
const PD_HASIL_MAKS = 24;

let pdBab = null; // id bab yang tergambar; "" = sampul & daftar isi, null = belum ada
let pdKata = ""; // isi kotak cari
let pdPengintai = []; // bagian yang sedang dibaca -> menu kiri
let pdTuju = null; // bagian yang terakhir dipilih dari menu itu
let pdIndeks = null; // { bahasa, butir } teks polos tiap bagian, untuk pencarian

const pdT = (x) => tt(x[0], x[1]);
const pdPolos = (html) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");
const pdNo = (i, j) => `${i + 1}.${j + 1}`;
const pdAlamat = (b, s) => `#/panduan/${b.id}${s ? "/" + s.id : ""}`;
const pdSusunKata = (daftar) => (daftar.length < 2 ? daftar.join("") : daftar.slice(0, -1).join(", ") + tt(daftar.length > 2 ? ", dan " : " dan ", " and ") + daftar[daftar.length - 1]);

/* ---------- untuk peran siapa ---------- */

const PD_PERAN = Object.keys(PERAN).filter((p) => p !== "nonaktif");
// Petugas Bea Cukai bukan karyawan: keterangannya tidak menyebut mereka di tiap bab, cukup tabel peran & bab Kawasan Berikat
const PD_KARYAWAN = PD_PERAN.filter((p) => p !== "beacukai");
// Seperti bolehBuka (session.js) untuk peran mana pun: Kawasan Berikat terbuka untuk semua begitu modenya menyala
const pdTerbuka = (p, halaman) => !PERAN[p].halaman || PERAN[p].halaman.includes(halaman) || (halaman === "kb" && kbSetelan.aktif);
const pdPeranBab = (b) => PD_KARYAWAN.filter((p) => !b.halaman || pdTerbuka(p, b.halaman));
const pdPeranBagian = (b, s) =>
  pdPeranBab(b).filter((p) => (!s.ubah || PERAN[p].ubah) && (!s.peran || s.peran.includes(p)) && (!s.tab || !PERAN[p].docnum || PERAN[p].docnum.includes(s.tab)));

/* "Untuk Exim dan Finance", atau "Untuk semua peran selain Viewer" bila yang
   tidak termasuk lebih sedikit. Kosong bila untuk semua peran, atau sama
   dengan yang sudah tertulis di kepala babnya (`induk`). */
function pdAksesHtml(peran, induk) {
  if (peran.length === PD_KARYAWAN.length || (induk && peran.length === induk.length)) return "";
  const saya = peran.includes(peranSaya());
  const label = (daftar) => pdSusunKata(daftar.map((p) => PERAN[p].label));
  const bukan = PD_KARYAWAN.filter((p) => !peran.includes(p));
  const teks = bukan.length < peran.length ? tt("Untuk semua peran selain ", "For every role except ") + label(bukan) : tt("Untuk ", "For ") + label(peran);
  return `<p class="pd-akses${saya ? "" : " is-tutup"}"><i class="bi ${saya ? "bi-person-check" : "bi-lock"}" aria-hidden="true"></i> ${escapeHtml(teks)}</p>`;
}

/* ---------- gambar, langkah & catatan ---------- */

const pdFoto = (s) => (s.foto && PANDUAN_GAMBAR[s.foto] ? PANDUAN_GAMBAR[s.foto][activeLang] || PANDUAN_GAMBAR[s.foto].id : null);

function pdLayarHtml(s, judul, segera) {
  const [w, h, tanda] = pdFoto(s);
  return `<img src="assets/panduan/${activeLang}/${s.foto}.webp" width="${w}" height="${h}" alt="${escapeAttr(judul)}"${segera ? "" : ' loading="lazy" decoding="async"'}>
    ${tanda
      .map((k, i) => (k ? `<span class="pd-tanda${PD_SUDUT[k[4] || 0]}" data-pd-no="${i + 1}" style="left:${k[0]}%;top:${k[1]}%;width:${k[2]}%;height:${k[3]}%"></span>` : ""))
      .join("")}`;
}

const pdLangkahHtml = (s) =>
  `<ol class="pd-langkah">${s.langkah.map((x, i) => `<li data-pd-no="${i + 1}"><span class="pd-no" aria-hidden="true">${i + 1}</span><span>${pdT(x)}</span></li>`).join("")}</ol>`;

const pdCatatanHtml = (x, jenis) =>
  x ? `<div class="pd-catatan pd-catatan--${jenis}"><b>${jenis === "tips" ? "Tips" : escapeHtml(tt("Penting", "Important"))}</b><p>${pdT(x)}</p></div>` : "";

/* Tabel peran: dari PERAN sendiri, jadi manual ini tidak pernah tertinggal
   dari hak akses yang sebenarnya. */
function pdTabelPeran() {
  const nama = (h) => pdT((PANDUAN_ISI.find((b) => b.halaman === h && b.id !== "detail") || { judul: [h, h] }).judul);
  const halaman = ["overview", "schedule", "docnum", "checker", "banding", "hscode", "master", "masterlist", "accounts", "kb"];
  return `<table class="pd-tabel"><thead><tr><th scope="col">${escapeHtml(tt("Peran", "Role"))}</th><th scope="col">${escapeHtml(tt("Halaman yang Terbuka", "Pages They Can Open"))}</th><th scope="col">${escapeHtml(tt("Yang Bisa Dilakukan", "What They Can Do"))}</th></tr></thead><tbody>${PD_PERAN.map((p) => {
    const a = PERAN[p];
    return `<tr><th scope="row">${escapeHtml(a.label)}${p === peranSaya() ? ` <span class="pd-saya">${escapeHtml(tt("Peran Anda", "Your Role"))}</span>` : ""}</th>
      <td>${escapeHtml(a.halaman ? pdSusunKata(halaman.filter((h) => pdTerbuka(p, h)).map(nama)) : tt("Semua halaman", "Every page"))}</td>
      <td>${escapeHtml(a.ket.charAt(0).toUpperCase() + a.ket.slice(1))}</td></tr>`;
  }).join("")}</tbody></table>`;
}

const pdTombol = (daftar) => daftar.map((k) => `<kbd>${k}</kbd>`).join(" ");
function pdTabelPintasan() {
  const baris = [
    [[["Ctrl", "K"]], tt("Cari Cepat, dari halaman mana pun", "Quick Search, from any page")],
    [[["/"]], tt("Ke kotak cari di papan Jadwal dan di manual ini", "Go to the search box on the Schedule board and in this manual")],
    [[["N"]], tt("Tambah jadwal", "Add a schedule")],
    [[["Ctrl", "S"]], tt("Simpan form atau kotak isian yang sedang dibuka", "Save the form or dialog that is open")],
    [[["Alt", "←"]], tt("Kembali ke halaman sebelumnya, di posisi terakhirnya", "Back to the previous page, where you left it")],
    [[["Alt", "PgDn"], ["Alt", "PgUp"]], tt("Tab berikutnya atau sebelumnya", "Next or previous tab")],
    [[["Ctrl", "H"]], tt("Buka atau tutup riwayat di Nomor Dokumen", "Open or close the history in Document Numbers")],
    [[["Ctrl", "D"]], tt("Salin isi kotak ke baris di bawahnya", "Copy a box to the rows below")],
    [[["Ctrl", "Shift", "D"]], tt("Salin ke satu baris berikutnya saja", "Copy to the next row only")],
    [[["←"], ["→"]], tt("Jadwal sebelum dan sesudahnya, di panel detail", "Previous and next schedule, in the detail panel")],
    [[["T"]], tt("Kembali ke atas halaman", "Back to the top of the page")],
    [[["Esc"]], tt("Tutup kotak atau panel yang terbuka", "Close the open dialog or panel")],
    [[["?"]], tt("Tampilkan pintasan utama", "Show the main shortcuts")],
  ];
  return `<table class="pd-tabel pd-tabel--pintasan"><thead><tr><th scope="col">${escapeHtml(tt("Tombol", "Keys"))}</th><th scope="col">${escapeHtml(tt("Kegunaan", "What It Does"))}</th></tr></thead><tbody>${baris
    .map(([tombol, ket]) => `<tr><th scope="row">${tombol.map(pdTombol).join(` ${escapeHtml(tt("atau", "or"))} `)}</th><td>${escapeHtml(ket)}</td></tr>`)
    .join("")}</tbody></table>`;
}

/* Kapan gambarnya duduk di samping langkahnya (css/panduan.css, bagian D): yang kecil selalu,
   yang menengah atau jangkung di layar sedang, yang lebar baru di layar lebar */
const pdBentuk = ([w, h]) => (w <= 580 ? "samping" : w <= 700 || (w <= 960 && h > 0.8 * w) ? "sedang" : "lebar");

function pdBagianHtml(b, i, s, j, cetak) {
  const g = pdFoto(s);
  const no = pdNo(i, j);
  const nama = `${tt("Gambar", "Figure")} ${no}`;
  const langkah = s.langkah ? pdLangkahHtml(s) : "";
  const gambar = g
    ? `<figure class="pd-gambar">
        ${cetak ? `<span class="pd-bingkai">${pdLayarHtml(s, pdT(s.judul), true)}</span>` : `<button type="button" class="pd-bingkai" data-pd-besar="${escapeAttr(b.id + "/" + s.id)}" aria-label="${escapeAttr(tt("Perbesar", "Enlarge") + " " + nama)}">${pdLayarHtml(s, pdT(s.judul))}</button>`}
        <figcaption>${escapeHtml(nama)}</figcaption>
      </figure>`
    : "";
  // Langkah, butir, dan catatannya satu kolom: di layar lebar seluruhnya di samping gambarnya
  const uraian = `<div class="pd-uraian">${langkah}
      ${s.butir ? `<ul class="pd-butir">${s.butir.map((x) => `<li>${pdT(x)}</li>`).join("")}</ul>` : ""}
      ${pdCatatanHtml(s.penting, "penting")}${pdCatatanHtml(s.tips, "tips")}</div>`;
  return `<section class="pd-bagian${g ? ` pd-bagian--${pdBentuk(g)}` : ""}" id="pd-${escapeAttr(b.id + "-" + s.id)}" data-pd-bagian="${escapeAttr(s.id)}">
    <h3 class="pd-judul"><span class="pd-judul-no">${no}</span> ${escapeHtml(pdT(s.judul))}</h3>
    ${pdAksesHtml(pdPeranBagian(b, s), pdPeranBab(b))}
    <p class="pd-teks">${pdT(s.teks || ["", ""])}</p>
    ${s.tabel === "peran" ? pdTabelPeran() : s.tabel === "pintasan" ? pdTabelPintasan() : ""}
    ${s.tanya ? `<dl class="pd-tanya">${s.tanya.map(([soal, jawab]) => `<div><dt>${pdT(soal)}</dt><dd>${pdT(jawab)}</dd></div>`).join("")}</dl>` : ""}
    ${g ? `<div class="pd-isi${s.langkah && s.langkah.length > 3 ? " pd-isi--dua" : ""}" style="--pd-w:${g[0]}px;--pd-r:${(g[0] / g[1]).toFixed(3)}">${gambar}${uraian}</div>` : uraian}
  </section>`;
}

/* ---------- sampul & daftar isi ---------- */

/* Peta jalur pelayaran layar login (index.html), digambar ulang dari garis
   yang sama: sampul manual ini memakai gambar merek yang sudah dikenal. */
function pdPetaHtml() {
  const d = (s) => [...document.querySelectorAll("#viewLogin " + s)].map((p) => p.getAttribute("d"));
  const titik = [...document.querySelectorAll("#viewLogin .lpeta-titik, #viewLogin .lpeta-asal")].map((x) => `<circle cx="${x.getAttribute("cx")}" cy="${x.getAttribute("cy")}" r="4.5"/>`).join("");
  return `<svg class="pd-peta" viewBox="0 0 1000 537" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <path class="pd-peta-kisi" d="${d(".lpeta-kisi").join("")}"/><path class="pd-peta-darat" d="${d(".lpeta-darat").join("")}"/>
    <path class="pd-peta-lajur" d="${d(".lpeta-lajur").join("")}"/><g class="pd-peta-titik">${titik}</g></svg>`;
}

const pdCariHtml = () => `<div class="search-box pd-cari">
    <i class="bi bi-search" aria-hidden="true"></i>
    <input type="text" id="pdCari" value="${escapeAttr(pdKata)}" autocomplete="off" placeholder="${escapeAttr(tt("Cari di manual", "Search the manual"))}" aria-label="${escapeAttr(tt("Cari di manual", "Search the manual"))}">
    <kbd class="search-kbd" aria-hidden="true">/</kbd>
    <button type="button" class="search-clear" data-cari-hapus title="${escapeAttr(tt("Kosongkan pencarian", "Clear search"))}" aria-label="${escapeAttr(tt("Kosongkan pencarian", "Clear search"))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
  </div>`;

const pdCetakHtml = (kelas) =>
  `<button type="button" class="${kelas}" id="btnPdCetak"><i class="bi bi-printer" aria-hidden="true"></i> ${escapeHtml(tt("Cetak atau Simpan PDF", "Print or Save as PDF"))}</button>`;

const pdSampulHtml = () => `<div class="container pd-sampul-bungkus"><header class="pd-sampul">
    ${pdPetaHtml()}
    <div class="pd-sampul-isi">
      <div class="judul-halaman">${mundurHtml()}<p class="pd-edisi">${escapeHtml(pdT(PD_EDISI))}</p></div>
      <h1>User Manual</h1>
      <p class="pd-sampul-ket">${escapeHtml(tt("Cara memakai setiap halaman, langkah demi langkah, lengkap dengan gambarnya.", "How to use every page, step by step, with pictures."))}</p>
      ${pdCariHtml()}
      <div class="pd-sampul-aksi">
        <a class="pd-mulai" href="${pdAlamat(PANDUAN_ISI[0])}">${escapeHtml(tt("Mulai Membaca", "Start Reading"))} <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
        ${pdCetakHtml("pd-cetak")}
      </div>
    </div>
  </header></div>`;

const pdDaftarIsiHtml = () => `<h2 class="pd-daftar-kepala" id="pdDaftarIsi">${escapeHtml(tt("Daftar Isi", "Contents"))}</h2>
  <ol class="pd-daftar" aria-labelledby="pdDaftarIsi">${PANDUAN_ISI.map(
    (b, i) => `<li class="pd-rute">
      <a class="pd-rute-judul" href="${pdAlamat(b)}"><span class="pd-rute-no">${i + 1}</span><b>${escapeHtml(pdT(b.judul))}</b></a>
      <p>${escapeHtml(pdT(b.isi))}</p>
      ${pdAksesHtml(pdPeranBab(b))}
      <ol>${b.bagian.map((s, j) => `<li><a href="${pdAlamat(b, s)}"><span>${pdNo(i, j)}</span>${escapeHtml(pdT(s.judul))}</a></li>`).join("")}</ol>
    </li>`,
  ).join("")}</ol>`;

/* ---------- membaca satu bab ---------- */

const pdKepalaHtml = () => `<header class="board"><div class="container board-inner"><div class="board-head">
    <div><div class="judul-halaman">${mundurHtml()}<h1 class="board-title"><a href="#/panduan">User Manual</a></h1></div><div class="board-sub">${escapeHtml(pdT(PD_EDISI))}</div></div>
    <div class="pd-kepala-aksi">${pdCariHtml()}${pdCetakHtml("btn-quiet")}</div>
  </div></div></header>`;

function pdMenuHtml(ini) {
  return `<nav class="pd-menu" aria-label="${escapeAttr(tt("Daftar isi", "Contents"))}">
    <button type="button" class="pd-menu-pemicu" id="btnPdMenu" aria-expanded="false" aria-controls="pdMenuIsi"><i class="bi bi-list" aria-hidden="true"></i> ${escapeHtml(tt("Daftar Isi", "Contents"))} <i class="bi bi-chevron-down" aria-hidden="true"></i></button>
    <ol id="pdMenuIsi">${PANDUAN_ISI.map((b, i) => {
      const aktif = i === ini;
      return `<li><a class="pd-menu-bab${aktif ? " active" : ""}" href="${pdAlamat(b)}"${aktif ? ' aria-current="page"' : ""}><span>${i + 1}</span>${escapeHtml(pdT(b.judul))}</a>
        ${aktif ? `<ol>${b.bagian.map((s) => `<li><a class="pd-menu-bagian" href="${pdAlamat(b, s)}" data-pd-menu="${escapeAttr(s.id)}">${escapeHtml(pdT(s.judul))}</a></li>`).join("")}</ol>` : ""}</li>`;
    }).join("")}</ol>
  </nav>`;
}

const pdBabJudulHtml = (b, i) => `<span class="pd-bab-no">${escapeHtml(tt("Bab", "Chapter"))} ${i + 1}</span>
    <h2 tabindex="-1">${escapeHtml(pdT(b.judul))}</h2>
    <p>${escapeHtml(pdT(b.isi))}</p>`;

function pdBabHtml(i) {
  const b = PANDUAN_ISI[i];
  const sebelum = PANDUAN_ISI[i - 1], sesudah = PANDUAN_ISI[i + 1];
  const pindah = (x, kelas, ket, no) => (x ? `<a class="pd-pindah-${kelas}" href="${pdAlamat(x)}"><small>${escapeHtml(ket)}</small><b>${no}. ${escapeHtml(pdT(x.judul))}</b></a>` : "<span></span>");
  return `<div class="pd-baca">${pdMenuHtml(i)}<article class="pd-bab">
      <header class="pd-bab-kepala">${pdBabJudulHtml(b, i)}
        ${pdAksesHtml(pdPeranBab(b))}
        ${b.alamat && bolehBuka(b.halaman) ? `<a class="btn-quiet pd-buka" href="${b.alamat}">${escapeHtml(tt("Buka Halaman", "Open Page"))} <i class="bi bi-arrow-up-right" aria-hidden="true"></i></a>` : ""}
      </header>
      ${b.bagian.map((s, j) => pdBagianHtml(b, i, s, j)).join("")}
      <nav class="pd-pindah" aria-label="${escapeAttr(tt("Bab lain", "Other chapters"))}">
        ${pindah(sebelum, "balik", tt("Sebelumnya", "Previous"), i)}${pindah(sesudah, "lanjut", tt("Berikutnya", "Next"), i + 2)}
      </nav>
    </article></div>`;
}

/* ---------- mencari ---------- */

const pdNormal = (x) => x.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");

function pdDaftarCari() {
  if (pdIndeks && pdIndeks.bahasa === activeLang) return pdIndeks.butir;
  const butir = PANDUAN_ISI.flatMap((b, i) =>
    b.bagian.map((s, j) => {
      const kalimat = [s.teks, ...(s.langkah || []), ...(s.butir || []), s.tips, s.penting, ...(s.tanya || []).map(([soal, jawab]) => [soal[0] + " " + jawab[0], soal[1] + " " + jawab[1]])].filter(Boolean).map((x) => pdPolos(pdT(x)));
      if (s.tabel === "peran") kalimat.push(...PD_PERAN.map((p) => PERAN[p].label + ": " + PERAN[p].ket));
      return { b, s, no: pdNo(i, j), judul: pdT(s.judul), bab: pdT(b.judul), kalimat, cari: pdNormal([pdT(s.judul), pdT(b.judul), ...kalimat].join(" \n ")) };
    }),
  );
  pdIndeks = { bahasa: activeLang, butir };
  return butir;
}

// Kata yang dicari ditebalkan; teksnya sudah polos, jadi di-escape per potong
function pdSorot(teks, kunci) {
  const pola = new RegExp("(" + kunci.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
  return teks.split(pola).map((x, n) => (n % 2 ? `<mark>${escapeHtml(x)}</mark>` : escapeHtml(x))).join("");
}

function pdHasilHtml() {
  const kunci = pdNormal(pdKata).split(/\s+/).filter(Boolean);
  const frasa = kunci.join(" ");
  // Judul paling menentukan, lalu frasa utuhnya -- lebih tinggi lagi bila di kalimat pembuka bagiannya
  const nilai = (x) => kunci.reduce((n, k) => n + (pdNormal(x.judul).includes(k) ? 10 : 0) + (pdNormal(x.bab).includes(k) ? 1 : 0),
    (kunci.length > 1 && x.cari.includes(frasa) ? 8 : 0) + (pdNormal(x.kalimat[0] || "").includes(frasa) ? 4 : 0));
  const cocok = pdDaftarCari().filter((x) => kunci.every((k) => x.cari.includes(k)));
  const hasil = cocok.map((x) => [nilai(x), x]).sort((a, b) => b[0] - a[0]).slice(0, PD_HASIL_MAKS).map(([, x]) => x);
  if (!hasil.length)
    return `<div class="pd-hasil"><p class="pd-hasil-kosong">${escapeHtml(tt(`Tidak ada bagian yang memuat “${pdKata.trim()}”. Coba kata lain, misalnya nama tombol atau halamannya.`, `No section mentions “${pdKata.trim()}”. Try another word, such as the name of a button or page.`))}</p></div>`;
  return `<div class="pd-hasil"><h2>${escapeHtml(tt(`${cocok.length} bagian ditemukan`, `${cocok.length} ${cocok.length === 1 ? "section" : "sections"} found`))}</h2><ol>${hasil
    .map((x) => {
      const potongan = x.kalimat.find((k) => pdNormal(k).includes(frasa)) || x.kalimat.find((k) => kunci.some((q) => pdNormal(k).includes(q))) || x.kalimat[0];
      return `<li><a href="${pdAlamat(x.b, x.s)}"><span class="pd-hasil-no">${x.no}</span><span><b>${pdSorot(x.judul, kunci)}</b> <small>${escapeHtml(x.bab)}</small><span class="pd-hasil-teks">${pdSorot(potongan, kunci)}</span></span></a></li>`;
    })
    .join("")}</ol></div>`;
}

/* ---------- menggambar halaman ---------- */

const pdNomorBabIni = () => PANDUAN_ISI.findIndex((b) => b.id === pdBab);

/* Isinya saja (kotak cari & kepalanya tetap): mengetik tidak memindahkan kursor */
function pdGambarIsi() {
  const i = pdNomorBabIni();
  const cari = !!pdKata.trim();
  $("#pdIsi").innerHTML = cari ? pdHasilHtml() : i < 0 ? pdDaftarIsiHtml() : pdBabHtml(i);
  pdPengintai.forEach((x) => x.disconnect());
  pdPengintai = [];
  pdTuju = null;
  if (!cari && i >= 0 && typeof IntersectionObserver === "function") pdIntaiBagian();
}

function renderPanduan() {
  const wadah = $("#viewPanduan");
  wadah.innerHTML = `${pdNomorBabIni() < 0 ? pdSampulHtml() : pdKepalaHtml()}<main class="container page-main" id="pdIsi"></main>`;
  jejakTombol(); // tombol kembali di kepala yang baru digambar
  pdGambarIsi();
}

/* Bagian yang sedang dibaca dinyalakan di menu kiri: yang judulnya terakhir
   melewati sepertiga atas layar. Bagian terakhir tidak selalu sampai ke sana,
   jadi di ujung halaman garisnya turun ke dasar layar. Yang dipilih dari menu
   tetap menyala selama judulnya masih di atas garis itu. */
function pdNyalakanMenu() {
  const bagian = [...document.querySelectorAll("#pdIsi [data-pd-bagian]")];
  const atas = (el) => el.getBoundingClientRect().top;
  const ujung = (pdTuju || window.scrollY > 0) && $("#pdIsi .pd-pindah").getBoundingClientRect().bottom <= window.innerHeight;
  const garis = window.innerHeight / (ujung ? 1 : 3);
  const kini = pdTuju && atas(pdTuju) > -40 && atas(pdTuju) <= garis ? pdTuju : bagian.filter((el) => atas(el) <= garis).pop() || bagian[0];
  document.querySelectorAll("#pdIsi [data-pd-menu]").forEach((a) => {
    const aktif = a.dataset.pdMenu === kini.dataset.pdBagian;
    a.classList.toggle("is-dibaca", aktif);
    if (aktif) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  });
}

// Dihitung lagi begitu sebuah bagian melewati garis itu atau ujungnya terlihat, bukan tiap kali digulir
function pdIntaiBagian() {
  const garis = new IntersectionObserver(pdNyalakanMenu, { rootMargin: "0px 0px -66% 0px" });
  document.querySelectorAll("#pdIsi [data-pd-bagian]").forEach((el) => garis.observe(el));
  const ujung = new IntersectionObserver(pdNyalakanMenu, { threshold: 1 });
  ujung.observe($("#pdIsi .pd-pindah"));
  pdPengintai = [garis, ujung];
  pdNyalakanMenu();
}

// Dipanggil router (form-router.js) tiap kali alamatnya #/panduan...
function showPanduanView(hash) {
  const [, bab = "", bagian = ""] = /^#\/panduan(?:\/([\w-]+))?(?:\/([\w-]+))?/.exec(hash) || [];
  const tujuan = PANDUAN_ISI.some((b) => b.id === bab) ? bab : "";
  const layar = $("#viewPanduan");
  const sudahTampil = !layar.classList.contains("d-none");
  const dariSini = layar.contains(document.activeElement);
  showPage("panduan");
  if (!sudahTampil || tujuan !== pdBab || pdKata) {
    pdBab = tujuan;
    pdKata = "";
    renderPanduan();
    if (!bagian) window.scrollTo(0, 0);
    // Tautan yang ditekan ikut terganti: kursor papan ketik pindah ke judul babnya
    const judul = dariSini && $("#pdIsi .pd-bab-kepala h2");
    if (judul) judul.focus({ preventScroll: true });
  }
  pdTuju = bagian && document.getElementById(`pd-${tujuan}-${bagian}`);
  if (!pdTuju) return;
  pdTuju.scrollIntoView({ block: "start" });
  pdNyalakanMenu();
}

// Mode Kawasan Berikat dinyalakan, atau setelannya baru tiba dari server: keterangan perannya ikut (pdTerbuka)
kbSaatBerubah(() => {
  if (pdBab !== null && !$("#viewPanduan").classList.contains("d-none")) renderPanduan();
});

/* ---------- gambar besar ---------- */

const pdCariAlamat = (kunci) => {
  const [bab, bagian] = kunci.split("/");
  const i = PANDUAN_ISI.findIndex((b) => b.id === bab);
  const j = PANDUAN_ISI[i].bagian.findIndex((s) => s.id === bagian);
  return { s: PANDUAN_ISI[i].bagian[j], no: pdNo(i, j) };
};

function pdBukaBesar(kunci) {
  const { s, no } = pdCariAlamat(kunci);
  let kotak = $("#pdBesar");
  if (!kotak) {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div class="modal fade" id="pdBesar" tabindex="-1" aria-labelledby="pdBesarJudul" data-tanpa-judul><div class="modal-dialog modal-dialog-centered pd-besar-dialog"><div class="modal-content">
        <div class="dialog-head"><h6 class="dialog-title" id="pdBesarJudul"></h6><button type="button" class="dialog-tutup" data-bs-dismiss="modal"><i class="bi bi-x-lg" aria-hidden="true"></i></button></div>
        <div class="modal-body pd-besar-isi"></div></div></div></div>`,
    );
    kotak = $("#pdBesar");
  }
  $("#pdBesarJudul").textContent = `${tt("Gambar", "Figure")} ${no} · ${pdT(s.judul)}`;
  kotak.querySelector(".dialog-tutup").setAttribute("aria-label", tt("Tutup", "Close"));
  kotak.querySelector(".pd-besar-isi").innerHTML = `<div class="pd-besar-meja" tabindex="0"><span class="pd-bingkai" style="--pd-w:${pdFoto(s)[0]}px">${pdLayarHtml(s, pdT(s.judul), true)}</span></div>${s.langkah ? pdLangkahHtml(s) : ""}`;
  bootstrap.Modal.getOrCreateInstance(kotak).show();
}

/* ---------- cetak: satu buku A4 ---------- */

const pdGayaCetak = () => `
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { background: #fff; color: #0b1d33; font: 400 10.5pt/1.5 "Archivo", "Segoe UI", sans-serif; }
  a { color: inherit; text-decoration: none; }
  ol, ul { list-style: none; }
  .lembar { position: relative; width: 210mm; height: 297mm; padding: 24mm 18mm 20mm; overflow: hidden; background: #fff; break-after: page; }
  .lembar:last-child { break-after: auto; }
  @media screen { body { background: #dfe6e8; } .lembar + .lembar { margin-top: 4mm; } }
  .lembar-kepala, .lembar-kaki { position: absolute; left: 18mm; right: 18mm; display: flex; justify-content: space-between; font-size: 8.5pt; color: #506773; }
  .lembar-kepala { top: 12mm; padding-bottom: 2.5mm; border-bottom: .3mm solid #d3ddda; }
  .lembar-kaki { bottom: 9mm; }
  .lembar-kaki b { color: #0b1d33; }
  #sumber { position: absolute; visibility: hidden; left: 0; top: 0; width: 174mm; }
  .sampul { background: #0b1d33; color: #fff; padding: 0; }
  .sampul .pd-peta { position: absolute; left: -20mm; bottom: 30mm; width: 250mm; height: 134mm; }
  .pd-peta-kisi { fill: none; stroke: rgba(255,255,255,.06); stroke-width: 1; }
  .pd-peta-darat { fill: #1b3a5c; }
  .pd-peta-lajur { fill: none; stroke: #c79a3e; stroke-width: 1.8; }
  .pd-peta-titik { fill: #f2f5f9; }
  .sampul-isi { position: absolute; left: 22mm; right: 22mm; top: 34mm; }
  .sampul-merek { font-family: "Barlow Condensed", "Archivo", sans-serif; font-weight: 700; font-size: 17pt; letter-spacing: .04em; }
  .sampul-merek i { color: #c79a3e; font-style: normal; }
  .sampul h1 { margin-top: 26mm; font-size: 50pt; line-height: 1; font-weight: 750; font-stretch: 118%; letter-spacing: -.02em; }
  .sampul p { margin-top: 7mm; max-width: 118mm; font-size: 13pt; line-height: 1.45; color: #c9d6e4; }
  .sampul-kaki { position: absolute; left: 22mm; right: 22mm; bottom: 16mm; display: flex; justify-content: space-between; font-size: 10pt; color: #c9d6e4; }
  .isi-kepala { font-size: 24pt; font-weight: 750; font-stretch: 118%; line-height: 1.1; margin-bottom: 7mm; }
  .isi-lajur { columns: 2; column-gap: 11mm; column-fill: balance; font-size: 8.6pt; line-height: 1.4; }
  .isi-bab { break-inside: avoid; margin-bottom: 4mm; }
  .isi-bab a { display: flex; align-items: baseline; gap: 2mm; padding: .35mm 0; }
  .isi-bab a > b { font-weight: 400; }
  .isi-bab a.isi-utama { font-size: 10pt; }
  .isi-bab a.isi-utama > b { font-weight: 700; }
  .isi-bab a::after { content: attr(data-hal); order: 3; font-variant-numeric: tabular-nums; }
  .isi-bab a > i { order: 2; flex: 1; border-bottom: .25mm dotted #8b98a6; transform: translateY(-.8mm); }
  .isi-bab a > span { flex: none; width: 8mm; color: #506773; font-variant-numeric: tabular-nums; }
  .pd-bab-kepala { padding-bottom: 6mm; margin-bottom: 7mm; border-bottom: .6mm solid #0b1d33; }
  .pd-bab-no { font-size: 10pt; font-weight: 600; color: #506773; }
  .pd-bab-kepala h2 { font-size: 25pt; line-height: 1.1; font-weight: 750; font-stretch: 118%; letter-spacing: -.01em; margin: 1mm 0 2mm; }
  .pd-bab-kepala p { font-size: 11.5pt; color: #34495e; }
  .pd-akses { font-size: 9pt; color: #506773; margin: 0 0 1.5mm; }
  .pd-akses .bi { display: none; }
  .pd-bagian { padding-bottom: 9mm; }
  .pd-judul { font-size: 14pt; line-height: 1.25; font-weight: 700; font-stretch: 108%; margin-bottom: 1.5mm; }
  .pd-judul-no { color: #506773; margin-right: 1mm; }
  .pd-teks { margin-bottom: 4mm; }
  .pd-gambar { position: relative; width: min(100%, var(--pd-w), var(--pd-muat, 100%)); margin: 0 0 4mm; }
  .pd-gambar figcaption { margin-top: 1.5mm; font-size: 8.5pt; color: #506773; }
  .pd-bingkai { position: relative; display: block; border: .3mm solid #c9d5d1; border-radius: 1.6mm; }
  .pd-bingkai img { display: block; width: 100%; height: auto; border-radius: 1.4mm; }
  .pd-tanda { position: absolute; border: .5mm solid #c2470f; border-radius: 1.4mm; box-shadow: 0 0 0 .3mm rgba(255,255,255,.85); }
  .pd-tanda::before, .pd-no { display: grid; place-items: center; width: 4.6mm; height: 4.6mm; border-radius: 50%; background: #c2470f; color: #fff; font-size: 7.6pt; line-height: 1; font-weight: 700; font-variant-numeric: tabular-nums; }
  .pd-tanda::before { content: attr(data-pd-no); position: absolute; z-index: 1; left: -2.5mm; top: -2.5mm; box-shadow: 0 0 0 .4mm #fff; }
  .pd-tanda--ka::before, .pd-tanda--kaba::before { left: auto; right: -2.5mm; }
  .pd-tanda--kiba::before, .pd-tanda--kaba::before { top: auto; bottom: -2.5mm; }
  .pd-isi--dua .pd-langkah { columns: 2; column-gap: 9mm; }
  .pd-langkah li { display: flex; gap: 2.5mm; padding: .9mm 0; break-inside: avoid; }
  .pd-no { flex: none; margin-top: .4mm; }
  .pd-uraian { display: contents; }
  .pd-nomor { white-space: nowrap; }
  .pd-bagian--samping .pd-isi { display: grid; grid-template-columns: min(var(--pd-w), var(--pd-muat, 92mm), 92mm) minmax(0, 1fr); column-gap: 8mm; align-items: start; }
  .pd-bagian--samping .pd-langkah { columns: auto; }
  .pd-bagian--samping .pd-butir, .pd-bagian--samping .pd-catatan { grid-column: 1 / -1; }
  .pd-butir li { position: relative; padding: .7mm 0 .7mm 4.5mm; }
  .pd-butir li::before { content: ""; position: absolute; left: .8mm; top: 3.1mm; width: 1.4mm; height: 1.4mm; border-radius: 50%; background: #506773; }
  .pd-catatan { display: grid; grid-template-columns: max-content 1fr; gap: 3mm; margin-top: 3mm; padding: 2.5mm 3.5mm; border-radius: 1.8mm; background: #e2edf8; }
  .pd-catatan--penting { background: #f3e6b8; }
  .pd-tabel { width: 100%; border-collapse: collapse; margin-top: 2mm; font-size: 9.5pt; }
  .pd-tabel th, .pd-tabel td { padding: 1.8mm 2.5mm; text-align: left; vertical-align: top; border-bottom: .25mm solid #d3ddda; }
  .pd-tabel thead th { font-size: 8.8pt; color: #506773; }
  .pd-saya { display: none; }
  .pd-tabel--pintasan th { white-space: nowrap; font-weight: 400; }
  kbd { padding: 0 1.2mm; border: .25mm solid #8b98a6; border-radius: .9mm; font: 600 .88em "Archivo", sans-serif; }
  .pd-tanya > div { padding: 2.5mm 0; border-top: .25mm solid #d3ddda; }
  .pd-tanya dt { font-weight: 700; }`;

function pdDokumenCetak() {
  const tautIsi = (b, s, no, kelas) => `<a href="#cetak-${b.id}${s ? "-" + s.id : ""}"${kelas ? ` class="${kelas}"` : ""}><span>${no}</span><b>${escapeHtml(pdT((s || b).judul))}</b><i></i></a>`;
  return `<!doctype html><html lang="${activeLang}"><head><meta charset="utf-8"><title>User Manual EXIM DDI</title><link rel="stylesheet" href="css/fonts.css"><style>${pdGayaCetak()}</style></head><body>
    <section class="lembar sampul">${pdPetaHtml()}<div class="sampul-isi"><div class="sampul-merek">EXIM<i>·</i>DDI</div><h1>User Manual</h1>
      <p>${escapeHtml(tt("Cara memakai setiap halaman, langkah demi langkah, lengkap dengan gambarnya.", "How to use every page, step by step, with pictures."))}</p></div>
      <div class="sampul-kaki"><span>PT Dynamic Design Indonesia</span><span>${escapeHtml(pdT(PD_EDISI))}</span></div></section>
    <section class="lembar" data-lembar-isi><h2 class="isi-kepala">${escapeHtml(tt("Daftar Isi", "Contents"))}</h2><div class="isi-lajur">${PANDUAN_ISI.map(
      (b, i) => `<div class="isi-bab">${tautIsi(b, null, i + 1, "isi-utama")}${b.bagian.map((s, j) => tautIsi(b, s, pdNo(i, j))).join("")}</div>`,
    ).join("")}</div></section>
    <div id="sumber">${PANDUAN_ISI.map(
      (b, i) => `<div data-bab="${i}"><header class="pd-bab-kepala" id="cetak-${b.id}">${pdBabJudulHtml(b, i)}</header>${b.bagian.map((s, j) => pdBagianHtml(b, i, s, j, true).replace(/id="pd-/, 'id="cetak-')).join("")}</div>`,
    ).join("")}</div></body></html>`;
}

/* Membagi buku ke halaman A4. Bagian dipindahkan utuh ke halaman pertama yang
   masih muat; gambar bagian yang lebih tinggi dari sisa / satu halaman
   dikecilkan seperlunya. Nomor halaman daftar isi diisi sesudahnya. */
async function pdTataHalaman(dok) {
  if (dok.fonts && dok.fonts.ready) await dok.fonts.ready;
  const sumber = dok.getElementById("sumber");
  const nomor = new Map(); // id -> nomor halaman
  let lembar = null, isi = null, sisa = 0, hal = 2;
  const baru = (i) => {
    hal++;
    lembar = dok.createElement("section");
    lembar.className = "lembar";
    lembar.innerHTML = `<div class="lembar-kepala"><span>User Manual EXIM DDI</span><span>${i + 1}. ${escapeHtml(pdT(PANDUAN_ISI[i].judul))}</span></div><div class="lembar-isi"></div><div class="lembar-kaki"><span>${escapeHtml(pdT(PD_EDISI))}</span><b>${hal}</b></div>`;
    sumber.before(lembar);
    isi = lembar.querySelector(".lembar-isi");
    const gaya = dok.defaultView.getComputedStyle(lembar);
    sisa = lembar.clientHeight - parseFloat(gaya.paddingTop) - parseFloat(gaya.paddingBottom);
    return sisa;
  };
  const taruh = (el, tinggi) => {
    isi.appendChild(el);
    sisa -= tinggi;
    nomor.set(el.id, hal);
  };
  for (const bab of [...sumber.children]) {
    const i = Number(bab.dataset.bab);
    const penuh = baru(i);
    for (const el of [...bab.children]) {
      let tinggi = cetakTinggi(el);
      const gambar = el.querySelector(".pd-gambar");
      // Hampir muat (gambarnya cukup dikecilkan sampai 3/4): tetap di halaman ini
      const kecilkan = (batas, terkecil) => {
        if (!gambar) return false;
        const lebar = gambar.getBoundingClientRect().width;
        const cukup = lebar * (1 - (tinggi - batas) / gambar.querySelector("img").getBoundingClientRect().height);
        if (cukup < lebar * terkecil) return false;
        gambar.style.setProperty("--pd-muat", Math.floor(cukup) + "px");
        tinggi = cetakTinggi(el);
        return tinggi <= batas;
      };
      if (tinggi > sisa && !kecilkan(sisa, 0.75)) {
        if (gambar) gambar.style.removeProperty("--pd-muat");
        tinggi = cetakTinggi(el);
        if (isi.childElementCount) baru(i);
        if (tinggi > penuh) kecilkan(penuh, 0.3);
      }
      taruh(el, tinggi);
    }
  }
  sumber.remove();
  dok.querySelectorAll("[data-lembar-isi] a").forEach((a) => (a.dataset.hal = nomor.get(a.getAttribute("href").slice(1)) || ""));
  // Semua gambar harus sudah terbaca: yang belum akan tercetak kosong
  await Promise.all([...dok.images].map((g) => (g.complete ? null : new Promise((beres) => ["load", "error"].forEach((k) => g.addEventListener(k, beres, { once: true }))))));
}

async function pdCetak() {
  try {
    await muatModulTunda();
  } catch (err) {
    modulTundaGagal();
    return;
  }
  bukaModalCetak({
    jenis: "EXIM DDI",
    nomor: "User Manual",
    judulBerkas: tt("User Manual EXIM DDI", "EXIM DDI User Manual"),
    muat: async () => pdDokumenCetak(),
    siapkan: pdTataHalaman,
  });
}

/* ---------- kejadian ---------- */

(() => {
  const layar = $("#viewPanduan");

  layar.addEventListener("input", (e) => {
    if (e.target.id !== "pdCari") return;
    pdKata = e.target.value;
    pdGambarIsi();
  });
  layar.addEventListener("keydown", (e) => {
    if (e.target.id !== "pdCari") return;
    if (e.key === "Enter") {
      const pertama = $("#pdIsi .pd-hasil a");
      if (pertama) pertama.click();
    } else if (e.key === "Escape" && pdKata) {
      e.preventDefault();
      e.target.value = pdKata = "";
      pdGambarIsi();
    }
  });
  layar.addEventListener("click", (e) => {
    const besar = e.target.closest("[data-pd-besar]");
    if (besar) return pdBukaBesar(besar.dataset.pdBesar);
    if (e.target.closest("#btnPdCetak")) return pdCetak();
    const menu = e.target.closest("#btnPdMenu");
    if (menu) return menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
    // Alamat yang sama tidak memicu router: digulirkan lagi dari sini
    const taut = e.target.closest('a[href^="#/panduan"]');
    if (taut && taut.getAttribute("href") === location.hash) {
      e.preventDefault();
      showPanduanView(location.hash);
    }
  });

  // Penanda <-> langkahnya: menunjuk salah satunya menyorot pasangannya (halaman & gambar besar)
  document.addEventListener("pointerover", (e) => {
    const di = e.target.closest && e.target.closest("[data-pd-no]");
    document.querySelectorAll(".pd-sorot").forEach((el) => el.classList.remove("pd-sorot"));
    if (!di) return;
    const wadah = di.closest(".pd-isi, .pd-besar-isi");
    if (wadah) wadah.querySelectorAll(`[data-pd-no="${di.dataset.pdNo}"]`).forEach((el) => el.classList.add("pd-sorot"));
  });
})();
