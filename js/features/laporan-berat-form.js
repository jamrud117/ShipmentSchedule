"use strict";

/* ==================================================================
   FORM "DATA BERAT MOLD" -- tiruan form laporan produksi (CF-703-44)

   Satu gambar dipakai dua kali: di jendela review sesudah laporannya
   dibaca (kotaknya bisa diketik) dan di cetakan koreksi (angkanya teks).
   Garis & letak kotaknya LB_GARIS_* / LB_KOTAK (js/import/laporan-berat.js)
   -- ukuran yang sama dengan yang dipakai membaca, jadi rupanya sama
   dengan kertas aslinya. Teks cetaknya LBF_TEKS di bawah.

   TOTAL YANG SALAH HITUNG disorot jingga seperti distabilo, dan angka yang
   benar ditulis di sebelahnya. Pattern, Size, No. Mold, No. Order, dan
   kepala form ditampilkan sebagai potongan tulisan aslinya: penulisnya
   langsung mengenali laporannya, dan tidak ada yang bisa salah baca.
================================================================== */

const LBF_BIDANG = [LB_BIDANG[0], LB_BIDANG[1], LB_BIDANG[2] - LB_BIDANG[0], LB_BIDANG[3] - LB_BIDANG[1]]; // [x, y, lebar, tinggi]: bingkai + tepi + kaki

/* Teks cetak form: [x awal, x akhir, garis dasar, ukuran, tebal?, teks]. Lebarnya
   dikunci (textLength), jadi sama walau huruf Calibri tidak terpasang. */
const LBF_TEKS = [
  [277, 785, 115, 76, 1, "Data Berat Mold"], [940, 1006, 41, 22, 1, "Disusun"], [1059, 1158, 41, 22, 1, "Disesuaikan"], [1266, 1344, 41, 22, 1, "Diperiksa"], [1455, 1530, 41, 22, 1, "Disetujui"],
  [61, 95, 199, 24, 1, "Tgl."], [23, 134, 231, 24, 1, "Pengiriman"], [298, 369, 214, 24, 1, "Pattern"], [703, 741, 214, 24, 1, "Size"], [1127, 1215, 214, 24, 1, "No. Mold"],
  [39, 119, 273, 24, 1, "Kategori"], [702, 743, 273, 24, 1, "Cust"], [1140, 1202, 273, 24, 1, "Bagian"], [31, 127, 325, 24, 1, "No. Order"],
  [692, 1024, 377, 25, 1, "Detail Berat TREAD (Satuan : Kg)"],
  [165, 261, 424, 23, 0, "No. Sektor"], [188, 235, 474, 23, 0, "Berat"], [188, 233, 531, 23, 0, "Total"],
  [703, 1012, 585, 25, 1, "Detail Berat SIDE (Satuan : Kg)"],
  [164, 260, 626, 23, 0, "No. Sektor"], [351, 388, 626, 23, 0, "TOP"], [524, 606, 626, 23, 0, "BOTTOM"], [188, 235, 678, 23, 0, "Berat"], [188, 233, 732, 23, 0, "Total"],
  [671, 1044, 777, 25, 1, "Detail Berat BEADRING (Satuan : Kg)"],
  [189, 232, 863, 23, 0, "Jenis"], [352, 389, 831, 23, 0, "TOP"], [329, 411, 895, 23, 0, "BOTTOM"], [688, 818, 816, 23, 0, "Beadring yang"], [705, 800, 847, 23, 0, "Terpasang"],
  [688, 818, 880, 23, 0, "Beadring yang"], [705, 800, 911, 23, 0, "Terpasang"], [217, 406, 952, 23, 0, "Total berat beadring"],
  [880, 1522, 874, 23, 0, "*Jika ada produksi beadring tambahan, harap cantumkan pada bagian"], [1108, 1295, 904, 23, 0, "tambahan di bawah."],
  [632, 1083, 1006, 25, 1, "Detail Berat BOX dan CLADDLE (Satuan : Kg)"], [229, 321, 1067, 23, 0, "Berat BOX"], [843, 980, 1067, 23, 0, "Berat CLADDLE"],
  [513, 1200, 1128, 25, 1, "Berat total mold (satuan:   Kg)_Tidak termasuk Beadring tambahan"],
  [853, 1383, 1185, 23, 0, "= Berat sebenarnya tiap produk (TREAD, SIDE, BEADRING)"], [853, 1123, 1215, 23, 0, "+ Berat Craddle dan box kayu"],
  [596, 1120, 1287, 25, 1, "Informasi berat BEADRING tambahan (satuan:   Kg)"],
  [160, 462, 1344, 23, 0, "Jumlah beadring tambahan yang"], [263, 358, 1374, 23, 0, "diproduksi"], [206, 415, 1418, 23, 0, "Jumlah Berat beadring"], [188, 433, 1449, 23, 0, "tambahan yang diproduksi"],
  [689, 1525, 1397, 24, 1, "*Catatan: Ini adalah jumlah dan berat beadring tidak termasuk beadring yang terpasang"],
  [628, 1088, 1508, 25, 1, "Informasi berat BOX tambahan (satuan:   Kg)"], [165, 384, 1581, 23, 0, "Berat Boxing Tambahan"], [903, 1441, 1581, 23, 0, "*Berat Box tambahan karena tambahan produksi beadring"],
  [602, 1114, 1656, 25, 1, "Berat total untuk beadring tambahan (satuan: Kg)"], [853, 1401, 1729, 23, 0, "= Berat beadring tambahan + berat box beadring tambahan"],
  [636, 932, 1803, 25, 1, "Berat total mold (satuan: Kg)"],
  [853, 1511, 1880, 23, 0, "= Berat asli (TREAD,SIDE,BEADRING) masing-masing produk + berat box"], [853, 1491, 1911, 23, 0, "kayu dan Cradle + Berat beadring tambahan dan berat box tambahan"],
  [9, 928, 1975, 19, 0, "※ Data di atas adalah catatan pengukuran sebenarnya, dan pelanggaran apa pun akan mengakibatkan hukuman apa pun."],
  [164, 864, 2024, 21, 0, "1. Lembar ini harus ditulis untuk semua mold yang dikirim melalui kapal dan udara."],
  [164, 663, 2064, 21, 0, "2. Lembaran ini harus disiapkan berdasarkan 1 set cetakan."], [164, 425, 2104, 21, 0, "3. Lokasi penyimpanan lembar:"], [21, 138, 2085, 24, 1, "Keterangan"],
  [183, 1193, 2145, 21, 0, "1) FULL, TREAD ONLY - Item inspeksi TREAD 2) SIDE ONLY - Item inspeksi SIDE 3) BEADR ONLY - Item inspeksi BEADRING"],
  [42, 114, 1492, 25, 1, "Jumlah"], [24, 133, 1525, 25, 1, "Tambahan"],
  [0, 132, 2190, 19, 0, "CF-703-44 Rev.0"], [0, 192, 2218, 19, 0, "Classified as Confidential"], [650, 886, 2218, 19, 0, "PT Dynamic Design Indonesia"],
  [29, 213, 113, 21, 2, "PT dynamic design"], [72, 168, 131, 17, 2, "Indonesia"],
];
// "FULL SET" ditulis menurun: [huruf, garis dasar]
const LBF_FULL_SET = [["F", 686], ["U", 720], ["L", 753], ["L", 786], ["S", 852], ["E", 884], ["T", 917]];

/* Gaya form: dipasang di jendela review & ditulis ke dokumen cetaknya, jadi
   keduanya tidak bisa berbeda. Ukuran huruf mengikuti lebar form (cqw):
   1cqw = 15,88 piksel form. Kertasnya tetap putih di mode gelap, seperti
   pratinjau cetak lain. */
const LBF_GAYA = `
.lbf { container-type: inline-size; position: relative; width: 100%; aspect-ratio: ${LBF_BIDANG[2]} / ${LBF_BIDANG[3]}; background-color: #fff; color: #000; font-family: Calibri, Carlito, "Segoe UI", Arial, sans-serif; line-height: 1; }
.lbf-kosong { position: absolute; inset: 0; width: 100%; height: 100%; font-family: inherit; }
.lbf-potret { position: absolute; object-fit: contain; mix-blend-mode: multiply; }
.lbf-nilai, .lbf-samping { position: absolute; display: flex; align-items: center; justify-content: center; gap: 1.2cqw; font-size: 2cqw; font-weight: 600; font-variant-numeric: tabular-nums; }
.lbf-samping { justify-content: flex-start; padding-left: 1cqw; }
.lbf-teks { padding: 0.15em 0.35em; }
.lbf-teks:empty { min-width: 3em; min-height: 1em; }
.lbf input.lbf-in { width: 100%; min-width: 0; height: 100%; padding: 0; border: 0; border-radius: 0; background: transparent; color: #0b2a5b; font: inherit; font-variant-numeric: inherit; text-align: center; }
.lbf input.lbf-in:hover { background-color: rgba(37, 99, 235, 0.08); }
.lbf input.lbf-in:focus { outline: 2px solid #2563eb; outline-offset: -1px; box-shadow: none; }
.lbf .is-ragu input.lbf-in { box-shadow: inset 0 0 0 2px #2563eb; background-color: rgba(37, 99, 235, 0.14); }
.lbf .is-salah input.lbf-in { width: 4.4em; min-height: 0; height: 1.5em; }
.lbf .is-salah :is(.lbf-teks, input.lbf-in) { background: linear-gradient(100deg, rgba(255, 145, 0, 0) 0.4%, rgba(255, 145, 0, 0.85) 2.4%, rgba(255, 157, 26, 0.72) 50%, rgba(255, 145, 0, 0.88) 97.5%, rgba(255, 145, 0, 0) 99.6%); border-radius: 0.5em 0.2em 0.45em 0.25em; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.lbf-benar { display: inline-flex; align-items: center; gap: 0.35em; color: #b00020; white-space: nowrap; }
.lbf-benar i { font-style: normal; font-size: 0.8em; }
.lbf-benar b { font-size: 1.25em; font-weight: 800; }
.lbf-benar small { font-size: 0.72em; font-weight: 600; }
`;

let lbfKosongIngat = "";
/* Form kosong (garis, teks cetak, logo) sebagai satu SVG */
function lbfKosongSvg() {
  if (lbfKosongIngat) return lbfKosongIngat;
  const garis = LB_GARIS_DATAR.map(([y, a, b, tebal]) => `<path d="M${Math.max(1, a)} ${y}H${Math.min(1557, b)}" stroke-width="${tebal * 0.8}"/>`).join("") +
    LB_GARIS_TEGAK.map(([x, a, b, tebal]) => `<path d="M${x} ${a}V${Math.min(2158, b)}" stroke-width="${tebal * 0.8}"/>`).join("");
  const teks = LBF_TEKS.map(([a, b, y, u, tebal, isi]) =>
    `<text x="${a}" y="${y}" font-size="${u}"${tebal === 1 ? ' font-weight="700"' : tebal === 2 ? ' font-style="italic"' : ""} textLength="${b - a}" lengthAdjust="spacingAndGlyphs" xml:space="preserve">${escapeHtml(isi)}</text>`).join("");
  const sektor = Array.from({ length: 10 }, (_, i) => {
    const [a, , b] = LB_KOTAK["tread" + (i + 1)];
    return `<text x="${(a + b) / 2}" y="424" font-size="23" text-anchor="middle">${i + 1}</text>`;
  }).join("");
  const penuh = LBF_FULL_SET.map(([h, y]) => `<text x="78.5" y="${y}" font-size="24" font-weight="700" text-anchor="middle">${h}</text>`).join("");
  const [x, y, w, h] = LBF_BIDANG;
  return (lbfKosongIngat = `<svg class="lbf-kosong" viewBox="${x} ${y} ${w} ${h}" aria-hidden="true" focusable="false">
    <g stroke="#000" fill="none">${garis}<path d="M1183 170L1427 69" stroke-width="2"/></g>
    <g fill="#000">${teks}${sektor}${penuh}<text transform="translate(887 141) rotate(-90)" font-size="23" font-weight="700" textLength="103" lengthAdjust="spacingAndGlyphs">Persetujuan</text></g>
    <image href="${SJ_LOGO}" x="88" y="48" width="66" height="49"/>
  </svg>`);
}

// Letak kotak form dalam persen bidang -> gaya CSS
function lbfLetak([x0, y0, x1, y1]) {
  const [bx, by, bw, bh] = LBF_BIDANG, p = (v) => (v * 100).toFixed(3) + "%";
  return `left:${p((x0 - bx) / bw)};top:${p((y0 - by) / bh)};width:${p((x1 - x0) / bw)};height:${p((y1 - y0) / bh)}`;
}

/* Tempat angka yang benar bila sebuah total salah hitung: baris Total TREAD &
   SIDE masih kosong ke kanan, jadi ditulis di sana; total lain di kotaknya
   sendiri yang memang lebar, bersebelahan dengan sorotannya. */
const LBF_BENAR = { treadTotal: [395, 497, 1100, 552], sideTotal: [468.5, 705, 1100, 745.5] };
const lbfBenar = (benar) => (benar == null ? "" : `<i aria-hidden="true">➜</i><b>${escapeHtml(benar)}</b><small>seharusnya</small>`);

/* Form berisi satu laporan.
     lap.isi      { kotak: teks }                      angka tiap kotak (LB_KOTAK)
     lap.potret   { kotak: { letak, url } }            potongan tulisan aslinya
     salah        { kotak: angka yang benar }          total yang salah hitung
     ragu         Set kotak                            angka yang perlu dicek
     ketik        kotaknya bisa diketik (jendela review); kunci = hanya dilihat */
function lbfHtml(lap, { salah = {}, ragu = new Set(), ketik = false, kunci = false } = {}) {
  const potret = Object.values(lap.potret || {}).map((p) => `<img class="lbf-potret" style="${lbfLetak(p.letak)}" src="${p.url}" alt="">`).join("");
  const kotak = Object.keys(LB_KOTAK).filter((k) => !LB_KODE.includes(k)).map((k) => {
    const nilai = lap.isi[k] == null ? "" : String(lap.isi[k]);
    const isi = ketik
      ? `<input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" class="lbf-in" data-lap="${k}" value="${escapeAttr(nilai)}" aria-label="${escapeAttr(LBR_NAMA(k))}"${kunci ? " readonly" : ""}>`
      : `<span class="lbf-teks">${escapeHtml(nilai)}</span>`;
    const benar = `<span class="lbf-benar" data-lap-benar="${k}">${lbfBenar(salah[k])}</span>`;
    return `<div class="lbf-nilai${salah[k] == null ? "" : " is-salah"}${ragu.has(k) ? " is-ragu" : ""}" data-lap-kotak="${k}" style="${lbfLetak(LB_KOTAK[k])}">${isi}${LBF_BENAR[k] ? "" : benar}</div>` +
      (LBF_BENAR[k] ? `<div class="lbf-samping" style="${lbfLetak(LBF_BENAR[k])}">${benar}</div>` : "");
  }).join("");
  return `<div class="lbf" data-tanpa-judul>${lbfKosongSvg()}${potret}${kotak}</div>`;
}

// Sorotan satu total mengikuti hitungannya selagi formnya diketik
function lbfTandaiSalah(el, k, benar) {
  el.classList.toggle("is-salah", benar != null);
  const label = el.parentNode.querySelector(`[data-lap-benar="${k}"]`), isi = lbfBenar(benar);
  if (label && label.innerHTML !== isi) label.innerHTML = isi;
}

/* CETAKAN KOREKSI: satu laporan satu lembar A4, untuk orang yang membuat
   laporannya. Dokumen utuh untuk kotak cetak aplikasi (ui/cetak-modal.js). */
function lbfCetakHtml(daftar) {
  const lembar = daftar.map((x) => `<section class="lembar">
      <p class="ket"><b>KOREKSI</b> Total yang distabilo jingga salah. Tulis ulang dengan angka merah di sebelahnya.</p>
      ${lbfHtml(x, { salah: x.salah })}
    </section>`).join("");
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Koreksi Data Berat Mold</title><style>
  @page { size: A4 portrait; margin: 7mm 9mm; }
  body { margin: 0; background: #fff; }
  .lembar { width: 192mm; break-after: page; }
  .lembar:last-child { break-after: auto; }
  .ket { display: flex; align-items: center; gap: 3mm; margin: 0 0 2mm; font: 600 9.5pt/1.3 Calibri, Carlito, "Segoe UI", Arial, sans-serif; color: #000; }
  .ket b { padding: 0.6mm 2.4mm; border: 0.5mm solid #b00020; color: #b00020; font-size: 10pt; letter-spacing: 0.08em; }
  @media screen { .lembar { padding: 7mm 9mm; } }
  ${LBF_GAYA}</style></head><body>${lembar}</body></html>`;
}
