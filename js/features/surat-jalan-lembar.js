"use strict";

/* ------------------------------------------------------------------
   SURAT JALAN LEBIH DARI SELEMBAR (Export & Lokal; 2 Jan 2027)

   Daftar barang yang sudah dirapatkan tetapi tetap tidak muat selembar
   dibagi di sini, tidak diserahkan ke peramban: sel gabungan (nomor mobil,
   kemasan) yang terpotong batas kertas hanya bertulisan di salah satu
   halamannya. Tiap lembar punya tabelnya sendiri -- kepala kolom, barangnya,
   dan sel mobil yang membentang tepat barang-barang di lembar itu.

   Gantinya di pergantian mobil, selama lembarnya tidak jadi lebih banyak &
   tetap terisi separuh lebih; kalau tidak bisa, di pergantian kemasan.
   Total & tanda tangan di lembar terakhir, selalu bersama barang.
------------------------------------------------------------------ */

const SJ_PX_MM = 96 / 25.4;
// Tinggi (mm) kepala lembar lanjutan & baris "Bersambung": dipakai pembaginya dan CSS-nya
const SJ_LANJUT_MM = { kepala: 9, sambung: 6 };

// Tinggi isi satu kertas: min-height kotaknya
const sjTinggiKertas = (kotak) => parseFloat(kotak.ownerDocument.defaultView.getComputedStyle(kotak).minHeight) || Infinity;
// Isi lembar menyambung ke halaman berikutnya?
const sjLebihSelembar = (kotak) => !!kotak && kotak.getBoundingClientRect().height > sjTinggiKertas(kotak) + 1;

/* Di baris berapa tiap lembar mulai, mis. [0, 12]. `dasar`: bawah tiap baris
   dari atas baris pertama; `ruang(ke)`: tinggi untuk barang di lembar itu;
   `kaki`: Total & tanda tangan; `tembus(i)`: sel gabungan yang terpotong bila
   baris i memulai lembar baru (0 tidak ada, 1 mobil, 2 kemasan). */
function sjPotongLembar({ dasar, ruang, kaki, sambung, tembus }) {
  const n = dasar.length;
  // Baris terbawah di antara `atas` & `k` yang memotong paling banyak `boleh`; tidak ada = dilonggarkan
  const tempat = (atas, k, boleh) => {
    for (let i = k; i >= atas; i--) if (tembus(i) <= boleh) return i;
    return boleh < 2 ? tempat(atas, k, boleh + 1) : k;
  };
  const potong = (boleh) => {
    const mulai = [0];
    for (;;) {
      const dari = mulai[mulai.length - 1];
      const lewat = dari ? dasar[dari - 1] : 0;
      const muat = ruang(mulai.length - 1);
      if (dari === n - 1 || dasar[n - 1] - lewat + kaki <= muat) return mulai;
      let k = dari + 1;
      while (k < n - 1 && dasar[k] - lewat + sambung <= muat) k++;
      mulai.push(tempat(dari + Math.ceil((k - dari) / 2), k, boleh));
    }
  };
  const pilihan = [0, 1, 2].map(potong);
  const tersedikit = Math.min(...pilihan.map((x) => x.length));
  return pilihan.find((x) => x.length === tersedikit);
}

/* Lembar `akar` dibagi jadi beberapa -> daftar lembarnya, yang terakhir
   bertanda tangan. `o`: kotak (setinggi kertas), tabel, ekor (baris ruang
   kosong, ikut lembar terakhir), judul, nomor, sebut(ke, dari), sambung(ke). */
function sjBagiLembar(akar, o) {
  const kotak = akar.querySelector(o.kotak);
  const tabel = akar.querySelector(o.tabel);
  const ekor = o.ekor ? tabel.querySelector(o.ekor) : null;
  const baris = [...tabel.tBodies[0].rows].filter((tr) => tr !== ekor);
  const n = baris.length;
  // Kisi: tiap baris berisi sel per kolomnya, termasuk yang membentang dari baris di atasnya
  const kisi = baris.map(() => []);
  baris.forEach((tr, i) => {
    let kolom = 0;
    [...tr.cells].forEach((sel) => {
      while (kisi[i][kolom]) kolom++;
      const x = { sel, dari: i, sampai: Math.min(n, i + sel.rowSpan) };
      for (let j = i; j < x.sampai; j++) kisi[j][kolom] = x;
    });
  });
  const letak = (el) => el.getBoundingClientRect();
  const atas = letak(baris[0]).top;
  const penuh = sjTinggiKertas(kotak) - SJ_SISA_AMAN_PX;
  const mulai = sjPotongLembar({
    dasar: baris.map((tr) => letak(tr).bottom - atas),
    ruang: (ke) => penuh - (ke ? SJ_LANJUT_MM.kepala * SJ_PX_MM + letak(tabel.tHead).height : atas - letak(kotak).top),
    kaki: letak(kotak).bottom - letak(baris[n - 1]).bottom,
    sambung: SJ_LANJUT_MM.sambung * SJ_PX_MM,
    tembus: (i) => Math.max(...kisi[i].map((x) => (x.dari === i ? 0 : x.sel.matches(".sj-muatan, .sj-nopol") ? 1 : 2))),
  });

  tabel.tBodies[0].replaceChildren();
  const jumlah = mulai.length;
  const lembar = mulai.map((dari, ke) => {
    const sampai = mulai[ke + 1] || n;
    const akhir = ke === jumlah - 1;
    const el = akar.cloneNode(true);
    el.classList.add("sj-halaman");
    const tabelnya = el.querySelector(o.tabel);
    if (ke) {
      while (tabelnya.previousElementSibling) tabelnya.previousElementSibling.remove();
      tabelnya.insertAdjacentHTML("beforebegin", `<div class="sj-lanjut"><span>${escapeHtml(o.judul)} <b>${escapeHtml(o.nomor)}</b></span><span>${escapeHtml(o.sebut(ke + 1, jumlah))}</span></div>`);
    }
    if (!akhir) {
      while (tabelnya.nextElementSibling) tabelnya.nextElementSibling.remove();
      tabelnya.tFoot.remove();
      tabelnya.insertAdjacentHTML("afterend", `<div class="sj-sambung">${escapeHtml(o.sambung(ke + 2))}</div>`);
    }
    for (let i = dari; i < sampai; i++) {
      const sel = kisi[i].filter((x) => x.dari === i || i === dari).map((x) => {
        const s = x.dari === i ? x.sel : x.sel.cloneNode(true);
        s.rowSpan = Math.min(sampai, x.sampai) - i;
        return s;
      });
      baris[i].replaceChildren(...sel);
      tabelnya.tBodies[0].append(baris[i]);
    }
    if (akhir && ekor) tabelnya.tBodies[0].append(ekor);
    return el;
  });
  akar.replaceWith(...lembar);
  return lembar;
}

function sjLembarCss() {
  return `
  /* LEMBAR LANJUTAN (sjBagiLembar): satu lembar satu kertas; nomor surat &
     urutan lembarnya di atas tabelnya. */
  .sj-halaman + .sj-halaman { break-before: page; page-break-before: always; }
  .sj-lanjut, .sj-sambung { display: flex; font-size: 8.5pt; }
  .sj-lanjut { height: ${SJ_LANJUT_MM.kepala}mm; justify-content: space-between; }
  .sj-lanjut + table { margin-top: 0; }
  .sj-sambung { height: ${SJ_LANJUT_MM.sambung}mm; justify-content: flex-end; align-items: flex-end; }
  @media screen {
    body:has(.sj-halaman) { background: rgba(0, 0, 0, 0.12); }
    .sj-halaman { background: white; }
    .sj-halaman + .sj-halaman { margin-top: 4mm; }
  }
  `;
}
