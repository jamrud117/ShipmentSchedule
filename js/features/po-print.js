"use strict";

/* ==================================================================
   CETAK PO & PR -- satu tombol printer di riwayat PO & PR

   Pratinjau cetak (bukaModalCetak, ui/cetak-modal.js) dengan pilihan
   bergeser PO | PR di kepalanya (opsi `varian`): satu pengajuan membawa
   dua dokumen, keduanya dicetak dari kotak yang sama.

   KEDUA LEMBAR A4 TEGAK. Margin atas & bawah 25,4 mm ("Normal"), kiri &
   kanan 12,7 mm ("Narrow") -- bidang cetak selebar 184,6 mm, cukup untuk
   huruf yang sedikit lebih besar (lebih jelas) tanpa sisi kertas yang
   lapang kosong. Isinya PENUH selebar & setinggi bidang cetak: bingkainya
   selalu sampai ke margin bawah -- bagian yang lentur (ruang kosong tabel
   barang PO, kotak Catatan PR) yang memanjang, bukan lembar yang berhenti
   di tengah kertas. Margin kertas (@page) nol supaya kop & kaki bawaan
   peramban tidak ikut tercetak; jaraknya ditanggung tabel .halaman yang
   kepala & kakinya berulang di tiap halaman (sama dengan Form Pengajuan
   Dana), jadi PO berbarang banyak yang berlanjut ke halaman 2 tetap
   bermargin.

   PO -- MENGIKUTI FORM PENGGUNA "Document_Form_Purchase_Order_Eng_Version"
   (lembar Excel Purchase Order), warna NAVY (PO_NAVY) -- margin 10 mm
   seperti form itu (0,4"), satu lembar A4 untuk 17 baris barang:
     - pita navy: PT. DYNAMIC DESIGN INDONESIA + alamat HQ | Bandung Branch;
     - PURCHASE ORDER (kiri) | DOC NO GROUPWARE (kanan, di tempat tulisan
       "OFFICIAL PROCUREMENT DOCUMENT" form-nya; tebal & agak besar,
       tanpa label) -- DST-YYMM-SEQ, poDocNoCetak: bawaan DST-YYMM-0000
       selama nomor Groupware-nya belum diisi -- bergaris bawah navy;
     - VENDOR (SUPPLIER / SELLER): nama, alamat, ATTN, TEL penjual |
       BUYER & ORDER INFORMATION: PO Number (tebal), PO Date ("Dec 03,
       2026"), Buyer, Delivery Terms, Payment Terms;
     - Ship-To / Delivery Address (alamat, ATTN & Tel pembeli) | Shipping
       Mode / Port of Loading ("By Sea / Busan, South Korea") | Final
       Destination | Order Remarks;
     - tabel barang No. | Item Description (tebal) | Spec / Model | Qty |
       Unit | Unit Price (<mata uang>) | Amount (<mata uang>, tebal) |
       Others (= Catatan), berselang-seling putih / F8FAFC, PALING SEDIKIT
       17 baris seperti form-nya -- NOMOR hanya di baris yang berisi
       barang, baris pengisi kosong sama sekali; lalu TOTAL ORDER AMOUNT
       (<mata uang>) dengan jumlah Qty, satuan (bila sama semua) & jumlah
       Amount bergaris ganda navy;
     - TERMS & ORDER CONDITIONS (empat syarat form-nya, PO_SYARAT) |
       AUTHORIZED SIGNATURE ("For and on behalf of ...", ruang tanda
       tangan & cap, lalu nama & jabatan di dasar kotak -- tanpa garis
       pemisah di dalamnya dan tanpa baris Date; garis navy tebal di
       dasarnya tetap) -- menempel di margin bawah (ruang di atasnya yang
       melentur).
   Unit Price, Amount & TOTAL ber-FORMAT AKUNTANSI seperti Excel
   (Accounting): simbol mata uang di tepi kiri sel, angka rata kanan,
   selalu dua desimal ("$ 3,890.00") -- IDR / JPY / KRW tanpa desimal
   ("Rp 9,000,000"); nol "-", minus dalam kurung. Harga kosong = sel
   kosong (Amount juga, seperti rumus IF form-nya). Notify Party, Carrier
   & SAY tidak ada di form ini: isiannya tetap di form PO, tidak tercetak.

   PR (Formulir Pengajuan Pembelian CF-702-03, seperti aslinya): kolom
   Satuan TIDAK ADA -- QTY dicetak bersama satuannya ("1 SET"; di form
   dua kotak seperti PO); NO hanya untuk baris berisi; baris yang
   seluruhnya kosong tidak diberi "-" (sel kosong di baris berisi tetap
   "-", seperti formulir aslinya). Paling sedikit 10 baris supaya bentuk
   formulirnya tetap.
================================================================== */

/* Margin kertas (mm). PR: atas & bawah "Normal", kiri & kanan "Narrow" --
   lihat kepala berkas. PO: 10 mm keliling, seperti form Excel-nya (0,4"). */
const PO_MARGIN = { po: { tegak: 10, sisi: 10 }, pr: { tegak: 25.4, sisi: 12.7 } };
const PR_MIN_BARIS = 10;
const PO_MIN_BARIS = 17; // baris barang bernomor di form PO
/* Lebar kolom PO = lebar kolom A-H form Excel-nya (6, 26, 15, 9, 8, 14,
   16, 13): No. | Item Description | Spec / Model | Qty | Unit | Unit Price |
   Amount | Others. Kotak-kotak di atas & bawah tabel berbagi garis kolom
   yang sama (A:D | E:H, A:B | C:D | E:F | G:H, A:D | E | F:H). */
const PO_KOLOM = [6, 26, 15, 9, 8, 14, 16, 13];
// Pemasok paling lebar: nama supplier luar negeri panjang ("Qingdao Jiasong Machinery Technology")
const PR_KOLOM_MM = [9, 27, 22, 14, 18, 19, 36, 14.2];
const PO_BULAN_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const PO_TANPA_SEN = new Set(["IDR", "JPY", "KRW"]);
// Warna form PO: NAVY (pita, kepala bagian & tabel, judul, TOTAL); sisanya abu-abu netral form-nya
const PO_NAVY = "#1F3864";
// Kepala form PO -- teks persis form Excel-nya
const PO_KOP = {
  nama: "PT. DYNAMIC DESIGN INDONESIA",
  alamat: "HQ: Jl. Mayjend Sutoyo No. 1, Pabedilan Kulon, Pabedilan, Kab. Cirebon, Jawa Barat 45193  |  Bandung Branch: Jl. BKR No. 27, Pasirluyu, Regol, Bandung",
  ttd: "For and on behalf of PT. Dynamic Design Indonesia",
};
const PO_SYARAT = [
  "Please quote this PO Number on all invoices, packing lists, and shipping documents.",
  "Delivery must be made in accordance with the agreed Incoterms and schedule.",
  "Goods are subject to Buyer's quality inspection upon arrival.",
  "Any change in price, specification, or delivery date requires prior written approval.",
];

const poCetakTeks = (v) => escapeHtml(String(v == null ? "" : v).trim());
// Teks banyak baris (alamat): baris baru tetap baris baru
const poCetakBaris = (v) => poCetakTeks(v).replace(/\r?\n/g, "<br>");

// Tanggal PO seperti form-nya: "Dec 03, 2026"
function poTglPo(iso) {
  const d = parseLocalDate(iso);
  return d ? `${PO_BULAN_EN[d.getMonth()].slice(0, 3)} ${String(d.getDate()).padStart(2, "0")}, ${d.getFullYear()}` : "";
}
function poTglPr(iso) {
  const d = parseLocalDate(iso);
  const p2 = (n) => String(n).padStart(2, "0");
  return d ? `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}` : "";
}

/* Uang di PO ber-FORMAT AKUNTANSI (Excel "Accounting"): { simbol, angka }
   -- simbol mata uang ("$", "€", "Rp"; Intl narrowSymbol, kode mata uang
   bila tidak dikenal) di tepi kiri sel, angka rata kanan dengan desimal
   TETAP: dua, kecuali IDR / JPY / KRW tanpa desimal. Nol "-", minus
   dalam kurung -- seperti _($* #,##0.00_);_($* (#,##0.00);_($* "-"??_). */
function poAkuntansi(n, mata) {
  const v = Number(n) || 0;
  const kode = String(mata || "USD").trim().toUpperCase() || "USD";
  const d = PO_TANPA_SEN.has(kode) ? 0 : 2;
  let simbol = kode;
  try {
    const bagian = new Intl.NumberFormat("en-US", { style: "currency", currency: kode, currencyDisplay: "narrowSymbol" }).formatToParts(1);
    simbol = (bagian.find((x) => x.type === "currency") || {}).value || kode;
  } catch (e) {
    /* kode mata uang tidak dikenal Intl: kodenya saja */
  }
  const bulat = Math.round(Math.abs(v) * 10 ** d) / 10 ** d;
  const angka = bulat ? angkaLokal(bulat, "en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "-";
  return { simbol, angka: v < 0 && bulat ? `(${angka})` : angka };
}
// Isi sel uang: simbol mengapung di kiri, angka rata kanan (sel .po-akt)
function poAkuntansiHtml(n, mata) {
  const { simbol, angka } = poAkuntansi(n, mata);
  return `<span class="po-akt-simbol">${poCetakTeks(simbol)}</span><span class="po-akt-angka">${poCetakTeks(angka)}</span>`;
}

/* ---------- data ---------- */

// Barang PO yang dicetak: daftar PO, atau -- PO yang belum dilengkapi -- turunan PR-nya
function poBarangCetak(p) {
  const po = poBarisBersih("po", p.poItems);
  return po.length ? po : poDariPr(p.prItems, p.prMataUang, p.currency || "USD");
}

/* ---------- PO ---------- */

/* Lebar kolom dalam PERSEN dari jumlahnya: tabel-tabel selebar bidang
   cetak, jadi garis kolomnya segaris dari atas sampai bawah. */
const poPersen = (lebar, mm) => `${((mm / lebar.reduce((a, b) => a + b, 0)) * 100).toFixed(3)}%`;
function poColgroup(lebar) {
  return `<colgroup>${lebar.map((mm) => `<col style="width:${poPersen(lebar, mm)}">`).join("")}</colgroup>`;
}
// Gabungan kolom form PO (A=0 ... H=7) sebagai satu lebar
const poKolom = (dari, sampai) => PO_KOLOM.slice(dari, sampai + 1).reduce((a, b) => a + b, 0);

function buildPoHtml(row) {
  const p = row.payload || {};
  const mata = String(p.currency || "USD").trim().toUpperCase() || "USD";
  const barang = poBarangCetak(p);
  const total = poTotal("po", barang);
  const ada = (v) => String(v == null ? "" : v).trim() !== "";
  const teks = (v) => poCetakTeks(v);
  const baris = (v) => poCetakBaris(v);
  // Format akuntansi; harga kosong / Amount tanpa qty & harga = sel kosong (rumus IF form-nya)
  const uang = (n, adaNilai) => (adaNilai ? poAkuntansiHtml(n, mata) : "");
  // Vendor & Ship-To: baris demi baris, yang kosong tidak dicetak
  const susun = (daftar) => daftar.filter((x) => ada(x[1])).map(([label, v]) => `<div>${label ? `${label}: ` : ""}${baris(v)}</div>`).join("");
  const vendor = susun([["", p.poPenjualNama], ["", p.poPenjualAlamat], ["ATTN", p.poPenjualAttn], ["TEL", p.poPenjualTel]]);
  const kirimKe = susun([["", p.poPembeliAlamat], ["ATTN", p.poPembeliAttn], ["Tel", p.poPembeliTel]]);
  const info = [
    ["PO Number", `<b>${teks(row.doc_number)}</b>`],
    ["PO Date", teks(poTglPo(row.doc_date))],
    ["Buyer", teks(p.poPembeliNama)],
    ["Delivery Terms", baris(p.poDelivery)],
    ["Payment Terms", baris(p.poPayment)],
  ];
  const isi = barang.map((b, i) => {
    const jumlah = poJumlahBaris("po", b);
    const qty = poAngka(b.qty);
    return `<tr>
          <td class="po-c">${i + 1}</td>
          <td class="po-c po-tebal">${teks(b.produk)}</td>
          <td class="po-c">${teks(b.spek)}</td>
          <td class="po-c">${qty ? teks(formatNilai(qty)) : ""}</td>
          <td class="po-c">${teks(String(b.satuan || "").toUpperCase())}</td>
          <td class="po-akt">${uang(poAngka(b.harga), b.harga !== "")}</td>
          <td class="po-akt po-tebal">${uang(jumlah, b.harga !== "" && qty !== 0)}</td>
          <td class="po-c">${teks(b.catatan)}</td>
        </tr>`;
  });
  // Paling sedikit 17 baris seperti form-nya; nomor hanya di baris yang berisi barang
  for (let i = barang.length; i < PO_MIN_BARIS; i++) isi.push(`<tr class="po-kosong">${"<td></td>".repeat(PO_KOLOM.length)}</tr>`);
  const qtyTotal = barang.reduce((s, b) => s + poAngka(b.qty), 0);
  const satuan = [...new Set(barang.map((b) => String(b.satuan || "").trim().toUpperCase()).filter(Boolean))];
  const satuanTotal = satuan.length === 1 && barang.every((b) => String(b.satuan || "").trim()) ? satuan[0] : "";
  // Doc No Groupware (DST-YYMM-SEQ); belum diisi -> bawaan DST-YYMM-0000 bulan Tanggal PO
  const docNo = typeof poDocNoCetak === "function" ? poDocNoCetak(p, row.doc_date) : p.docNo;
  return `
  <table class="halaman"><thead><tr><td></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td>
  <div class="lembar po">
    <div class="po-pita">
      <div class="po-pita-nama">${teks(PO_KOP.nama)}</div>
      <div class="po-pita-alamat">${teks(PO_KOP.alamat)}</div>
    </div>
    <div class="po-judul">
      <h1>PURCHASE ORDER</h1>
      <span class="po-docno">${teks(docNo)}</span>
    </div>
    <table class="po-dua">
      ${poColgroup([poKolom(0, 3), poKolom(4, 5), poKolom(6, 7)])}
      <tr><th class="po-bagian">VENDOR (SUPPLIER / SELLER)</th><th colspan="2" class="po-bagian">BUYER &amp; ORDER INFORMATION</th></tr>
      ${info
        .map(([k, v], i) => `<tr>${i ? "" : `<td rowspan="${info.length}" class="po-vendor">${vendor || "&nbsp;"}</td>`}<th class="po-label">${k}</th><td class="po-nilai">${v || "&nbsp;"}</td></tr>`)
        .join("\n      ")}
    </table>
    <table class="po-kirim">
      ${poColgroup([poKolom(0, 1), poKolom(2, 3), poKolom(4, 5), poKolom(6, 7)])}
      <tr><th class="po-label">Ship-To / Delivery Address</th><th class="po-label">Shipping Mode / Port of Loading</th><th class="po-label">Final Destination</th><th class="po-label">Order Remarks</th></tr>
      <tr>
        <td>${kirimKe || "&nbsp;"}</td>
        <td>${teks([p.poShipment, p.poPortLoading].filter(ada).map((x) => String(x).trim()).join(" / "))}</td>
        <td>${baris(p.poFinalDest)}</td>
        <td>${baris(p.poRemarks)}</td>
      </tr>
    </table>
    <table class="po-barang">
      ${poColgroup(PO_KOLOM)}
      <thead><tr>
        <th>No.</th><th>Item Description</th><th>Spec / Model</th><th>Qty</th><th>Unit</th>
        <th>Unit Price (${teks(mata)})</th><th>Amount (${teks(mata)})</th><th>Others</th>
      </tr></thead>
      <tbody>
        ${isi.join("\n        ")}
      </tbody>
      <tfoot><tr>
        <td colspan="3" class="po-total-label">TOTAL ORDER AMOUNT (${teks(mata)})</td>
        <td class="po-c">${qtyTotal ? teks(formatNilai(qtyTotal)) : ""}</td>
        <td class="po-c">${teks(satuanTotal)}</td>
        <td></td>
        <td class="po-akt po-total">${uang(total, true)}</td>
        <td></td>
      </tr></tfoot>
    </table>
    <div class="po-lentur" aria-hidden="true"></div>
    <table class="po-bawah">
      ${poColgroup([poKolom(0, 3), poKolom(4, 4), poKolom(5, 7)])}
      <tr><th class="po-bagian">TERMS &amp; ORDER CONDITIONS</th><td class="po-sela" rowspan="2"></td><th class="po-bagian po-c">AUTHORIZED SIGNATURE</th></tr>
      <tr>
        <td class="po-syarat"><ol>${PO_SYARAT.map((x) => `<li>${teks(x)}</li>`).join("")}</ol></td>
        <td class="po-ttd"><div class="po-ttd-isi">
          <div class="po-ttd-untuk">${teks(PO_KOP.ttd)}</div>
          <div class="po-ttd-ruang"></div>
          <div class="po-ttd-nama">${teks(p.poTtdNama) || "&nbsp;"}</div>
          <div class="po-ttd-jabatan">${teks(p.poTtdJabatan) || "&nbsp;"}</div>
        </div></td>
      </tr>
    </table>
  </div>
  </td></tr></tbody></table>`;
}

/* ---------- PR ---------- */

function buildPrHtml(row) {
  const p = row.payload || {};
  const mata = p.prMataUang || "IDR";
  const barang = poBarisBersih("pr", p.prItems);
  const totalHarga = poTotal("pr", barang);
  const strip = (v) => poCetakTeks(v) || "-";
  // Angka saja di sel -- mata uangnya di judul kolom (sel sempit tidak terpecah dua baris)
  const uang = (n) => (n ? poCetakTeks(formatNilai(n)) : "-");
  const baris = barang.map(
    (b, i) => `<tr>
      <td class="po-c">${i + 1}</td>
      <td class="po-c">${strip(b.nama)}</td>
      <td class="po-c">${strip(b.spek)}</td>
      <td class="po-c">${strip(poQtyTeks(b))}</td>
      <td class="po-c">${uang(poAngka(b.harga))}</td>
      <td class="po-c">${uang(poJumlahBaris("pr", b))}</td>
      <td class="po-c pr-pemasok">${strip(b.pemasok)}</td>
      <td class="po-c">${strip(b.catatan)}</td>
    </tr>`,
  );
  // Baris pengisi sampai 10: TANPA nomor dan tanpa "-" -- kosong sama sekali
  for (let i = barang.length; i < PR_MIN_BARIS; i++) baris.push(`<tr class="pr-kosong">${"<td></td>".repeat(PR_KOLOM_MM.length)}</tr>`);
  const tglIsi = (iso) => poTglPr(iso) || "-";
  const setuju = (nama, tgl) => `<td class="pr-ttd">${nama ? `<div>${poCetakTeks(nama)}</div>` : ""}${tgl ? `<div>${poCetakTeks(tgl)}</div>` : ""}</td>`;
  const info = (k1, v1, k2, v2) => `<tr><th>${k1}</th><td>${v1}</td><th>${k2}</th><td>${v2}</td></tr>`;
  const pemohon = [
    ["Tanggal Permintaan", poTglPr(p.prTanggal)],
    ["Nama Departemen", p.prDepartemen],
    ["Kepala Departemen", p.prKepalaDept],
    ["Penanggung Jawab", p.prPenanggungJawab],
  ];
  return `
  <table class="halaman"><thead><tr><td></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td>
  <div class="lembar pr">
    <div class="pr-bingkai">
      <div class="pr-bagian"><table class="pr-kepala">
        ${poColgroup([29.2, 52, 6, 18, 18, 18, 18])}
        <tr>
          <td rowspan="2" class="pr-logo"><img src="${SJ_LOGO}" alt=""><div>PT dynamic design Indonesia</div></td>
          <td rowspan="2" class="pr-judul">Formulir Pengajuan<br>Pembelian</td>
          <td rowspan="2" class="pr-persetujuan"><span>Persetujuan</span></td>
          <th>Disusun</th><th>Disesuaikan</th><th>Diperiksa</th><th>Disetujui</th>
        </tr>
        <tr>${setuju(p.prDisusun, poTglPr(p.prDisusunTgl))}${setuju(p.prDisesuaikan)}${setuju(p.prDiperiksa)}${setuju(p.prDisetujui)}</tr>
      </table></div>
      <div class="pr-bagian"><table class="pr-info">
        ${poColgroup([29.2, 52, 30, 48])}
        ${info("No. Pembelian", strip(p.prNo), "Pemasok/Supplier", strip(p.prPemasok))}
        ${info("Nama Produk", strip(p.prProduk), "Tgl. Permintaan Barang Masuk", tglIsi(p.prTglMasuk))}
        ${info("Tgl. Permintaan Pengiriman", tglIsi(p.prTglKirim), "Tenggat Waktu", strip(p.prTenggat))}
        ${info("Tujuan Penggunaan", strip(p.prTujuan), "Kategori Barang", strip(p.prKategori))}
      </table></div>
      <table class="pr-tabel">
        ${poColgroup(PR_KOLOM_MM)}
        <thead><tr>
          <th>NO</th><th>Nama Produk</th><th>Spesifikasi</th><th>QTY</th><th>Perkiraan Harga Satuan${totalHarga ? ` (${poCetakTeks(mata)})` : ""}</th>
          <th>Perkiraan Jumlah Harga${totalHarga ? ` (${poCetakTeks(mata)})` : ""}</th><th>Pemasok/Supplier</th><th>Catatan</th>
        </tr></thead>
        <tbody>${baris.join("")}</tbody>
        <tfoot><tr><th colspan="2">※ Total Harga</th><td colspan="6" class="po-c">${totalHarga ? poCetakTeks(`${mata} ${formatNilai(totalHarga)}`) : "-"}</td></tr></tfoot>
      </table>
      <div class="pr-pernyataan">
        <p>Dengan ini kami mengajukan permohonan pembelian sesuai dengan rincian tersebut di atas.</p>
        <table class="pr-pemohon">${pemohon.map(([k, v]) => `<tr><th>${k}</th><td>: ${poCetakTeks(v) || "-"}</td></tr>`).join("")}</table>
      </div>
      <div class="pr-catatan">
        <b>Catatan</b>
        <div>${poCetakBaris(p.prCatatan)}</div>
      </div>
    </div>
    <footer class="pr-kaki">
      <div>CF-702-03 REV: 0<br>Classified as Confidential</div>
      <div class="pr-kaki-pt">PT Dynamic Design Indonesia</div>
    </footer>
  </div>
  </td></tr></tbody></table>`;
}

/* ---------- gaya ---------- */

function poCetakCss(jenis) {
  const { tegak, sisi } = PO_MARGIN[jenis === "pr" ? "pr" : "po"];
  return `
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #000; font-family: Arial, "Helvetica Neue", Helvetica, sans-serif; font-size: 10pt; }
  /* Margin berulang di tiap halaman: kepala & kaki tabel kosong setinggi
     margin atas & bawah, kiri-kanan di sel badannya (lihat kepala berkas). */
  .halaman { width: 100%; border-collapse: collapse; }
  .halaman > thead > tr > td { height: ${tegak}mm; padding: 0; }
  .halaman > tfoot > tr > td { height: ${tegak}mm; padding: 0; }
  .halaman > tbody > tr > td { padding: 0 ${sisi}mm; vertical-align: top; }
  /* Satu bidang cetak penuh (297 - 2 x margin atas/bawah; 1 mm cadangan pembulatan) */
  .lembar { display: flex; flex-direction: column; min-height: ${(297 - 2 * tegak - 1).toFixed(1)}mm; }
  table { border-collapse: collapse; width: 100%; }
  th, td { padding: 0; }
  .po-c { text-align: center; }
  .po-r { text-align: right; }

  /* ===== PO (form Excel pengguna, warna navy) ===== */
  .po { font-family: Calibri, Carlito, "Segoe UI", Arial, sans-serif; font-size: 8.6pt; color: #1e293b;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .po table { table-layout: fixed; }
  .po-tebal { font-weight: 700; }
  /* Pita perusahaan */
  .po-pita { background: ${PO_NAVY}; color: #fff; padding: 2.4mm 3mm 2.2mm; text-align: center; }
  .po-pita-nama { font-size: 13.5pt; font-weight: 700; letter-spacing: .2px; line-height: 1.2; }
  .po-pita-alamat { margin-top: 1mm; font-size: 7.6pt; color: #e2e8f0; white-space: pre-wrap; }
  /* PURCHASE ORDER | OFFICIAL PROCUREMENT DOCUMENT, bergaris bawah navy */
  .po-judul { display: flex; align-items: flex-end; justify-content: space-between; gap: 4mm;
    margin-top: 2.5mm; padding-bottom: 1.2mm; border-bottom: .6mm solid ${PO_NAVY}; }
  .po-judul h1 { margin: 0; font-size: 12.8pt; font-weight: 700; color: ${PO_NAVY}; line-height: 1.1; }
  /* Doc No Groupware di tempat "OFFICIAL PROCUREMENT DOCUMENT": tebal, agak besar */
  .po-docno { font-size: 11.5pt; font-weight: 700; color: ${PO_NAVY}; letter-spacing: .3px; line-height: 1.1;
    font-variant-numeric: tabular-nums; white-space: nowrap; }
  /* Kepala bagian (navy) & label (abu-abu di atas F0F4F8) */
  .po-bagian { background: ${PO_NAVY}; color: #fff; font-size: 8pt; font-weight: 700; text-align: left; padding: 1.4mm 2mm; letter-spacing: .2px; }
  .po-bagian.po-c { text-align: center; }
  .po-label { background: #f0f4f8; color: #4a5568; font-size: 7.6pt; font-weight: 700; text-align: left; padding: 1.2mm 2mm;
    border: .2mm solid #cbd5e1; vertical-align: middle; }
  .po-nilai { padding: 1.2mm 2mm; border: .2mm solid #cbd5e1; vertical-align: middle; overflow-wrap: anywhere; }
  /* Vendor | Buyer & Order Information */
  .po-dua { margin-top: 2.5mm; }
  .po-vendor { padding: 1.6mm 2mm; border: .2mm solid #cbd5e1; vertical-align: top; line-height: 1.35; overflow-wrap: anywhere; }
  .po-dua tr:last-child > :is(th, td) { border-bottom-color: ${PO_NAVY}; }
  /* Ship-To | Shipping Mode / Port | Final Destination | Order Remarks */
  .po-kirim { margin-top: 2.5mm; }
  .po-kirim td { height: 13mm; padding: 1.4mm 2mm; border: .2mm solid #cbd5e1; border-bottom-color: ${PO_NAVY};
    vertical-align: middle; line-height: 1.3; overflow-wrap: anywhere; }
  /* Tabel barang: kepala navy, baris berselang-seling, TOTAL bergaris ganda navy */
  .po-barang { margin-top: 3mm; }
  .po-barang thead th { background: ${PO_NAVY}; color: #fff; font-size: 8.6pt; font-weight: 700; text-align: center;
    padding: 1.6mm 1mm; border: .3mm solid ${PO_NAVY}; line-height: 1.15; }
  .po-barang tbody td { height: 6mm; padding: .8mm 1.4mm; border: .2mm solid #cbd5e1; vertical-align: middle; line-height: 1.2; overflow-wrap: anywhere; }
  .po-barang tbody tr:nth-child(even) td { background: #f8fafc; }
  .po-barang tfoot td { height: 7.4mm; padding: 1mm 1.4mm; background: #f0f4f8; color: ${PO_NAVY}; font-size: 9pt; font-weight: 700;
    border-top: .3mm solid ${PO_NAVY}; border-bottom: .9mm double ${PO_NAVY}; border-left: .2mm solid #cbd5e1; border-right: .2mm solid #cbd5e1; vertical-align: middle; }
  .po-total-label { text-align: left; }
  .po-total { font-size: 9.6pt; }
  /* Format akuntansi: simbol di tepi kiri, angka rata kanan -- desimalnya segaris */
  .po-barang td.po-akt { text-align: right; white-space: nowrap; padding-left: 1.6mm; padding-right: 1.8mm; }
  .po-akt-simbol { float: left; padding-right: 1mm; }
  /* Ruang lentur: kotak syarat & tanda tangan menempel di margin bawah */
  .po-lentur { flex: 1 1 auto; min-height: 5mm; }
  .po-bawah { break-inside: avoid; }
  .po-sela { border: 0; }
  .po-syarat { height: 44mm; padding: 1.8mm 2mm; border: .2mm solid #cbd5e1; border-bottom-color: ${PO_NAVY}; vertical-align: top;
    color: #4a5568; font-size: 7.6pt; line-height: 1.45; }
  .po-syarat ol { margin: 0; padding-left: 4.2mm; }
  .po-ttd { height: 44mm; padding: 0; border: .2mm solid #cbd5e1; border-bottom-color: ${PO_NAVY}; vertical-align: top; text-align: center; }
  /* Isi kotak tanda tangan: "For and on behalf of" di atas, ruang tanda tangan & cap melentur,
     nama & jabatan di dasar -- tanpa garis samar di antaranya (garis navy dasar kotak tetap) */
  .po-ttd-isi { display: flex; flex-direction: column; height: 44mm; }
  .po-ttd-untuk { padding: 1.4mm 2mm; color: #4a5568; font-size: 7.6pt; font-weight: 700; }
  /* Ruang tanda tangan + cap perusahaan */
  .po-ttd-ruang { flex: 1 1 auto; min-height: 22.5mm; }
  .po-ttd-nama { padding: 0 2mm .3mm; font-size: 9pt; font-weight: 700; }
  .po-ttd-jabatan { padding: 0 2mm 2.2mm; color: #64748b; font-size: 7.6pt; }

  /* ===== PR ===== */
  .pr { font-family: Calibri, Carlito, Arial, sans-serif; font-size: 10.5pt; }
  .pr-bingkai { flex: 1 1 auto; display: flex; flex-direction: column; border: .35mm solid #000; }
  .pr-bingkai table { border-style: hidden; table-layout: fixed; }
  .pr-bingkai th, .pr-bingkai td { border: .25mm solid #000; padding: 1.2mm 1.5mm; vertical-align: middle; }
  .pr-bagian { border-bottom: .25mm solid #000; }
  .pr-logo { text-align: center; font-size: 8pt; font-style: italic; line-height: 1.2; }
  .pr-logo img { height: 12.5mm; width: auto; display: block; margin: 0 auto 1mm; }
  .pr-judul { text-align: center; font-size: 16pt; font-weight: 700; line-height: 1.25; }
  .pr-persetujuan { padding: 1mm 0; text-align: center; }
  .pr-persetujuan span { writing-mode: vertical-rl; transform: rotate(180deg); font-size: 9.5pt; font-weight: 700; }
  .pr-kepala th { text-align: center; font-size: 9.5pt; height: 7mm; }
  .pr-ttd { height: 17mm; text-align: center; vertical-align: bottom; font-size: 9.5pt; line-height: 1.3; }
  .pr-info th { text-align: center; font-size: 9.5pt; line-height: 1.15; height: 9mm; padding-top: .6mm; padding-bottom: .6mm; }
  .pr-info td { text-align: center; }
  .pr-tabel thead th { text-align: center; font-size: 9pt; line-height: 1.15; padding: 1mm .8mm; }
  .pr-tabel tbody td { height: 9.5mm; padding-top: .8mm; padding-bottom: .8mm; font-size: 9.5pt; line-height: 1.2; overflow-wrap: anywhere; }
  .pr-pemasok { font-size: 8.5pt; }
  .pr-tabel tfoot th, .pr-tabel tfoot td { height: 7.5mm; }
  .pr-tabel tfoot th { text-align: left; }
  .pr-pernyataan { border-top: .35mm solid #000; padding: 2mm 2.5mm 2.5mm; }
  .pr-pernyataan p { margin: 0 0 2mm; font-weight: 700; }
  /* Rincian pemohon SEJAJAR dengan kalimat di atasnya -- tanpa menjorok ke kanan */
  .pr-bingkai table.pr-pemohon { width: auto; table-layout: auto; }
  .pr-bingkai .pr-pemohon th, .pr-bingkai .pr-pemohon td { border: 0; padding: .4mm 0; text-align: left; font-weight: 400; }
  .pr-bingkai .pr-pemohon th { padding-right: 1.5mm; white-space: nowrap; }
  /* Catatan: bagian yang memanjang sampai margin bawah */
  .pr-catatan { flex: 1 1 auto; min-height: 14mm; border-top: .25mm solid #000; padding: 2mm 2.5mm; }
  .pr-kaki { display: flex; align-items: flex-end; gap: 10mm; padding-top: 2mm; font-family: Arial, sans-serif; font-size: 8.5pt; line-height: 1.3; }
  .pr-kaki-pt { flex: 1; text-align: center; padding-right: 30mm; }
  `;
}

function poDokumenHtml(jenis, row) {
  const judul = jenis === "pr" ? `PR ${(row.payload || {}).prNo || row.doc_number || ""}` : `PO ${row.doc_number || ""}`;
  return `<!doctype html>
<html lang="${jenis === "pr" ? "id" : "en"}"><head><meta charset="utf-8">
<title>${escapeHtml(judul)}</title>
<style>${poCetakCss(jenis)}</style></head>
<body>${jenis === "pr" ? buildPrHtml(row) : buildPoHtml(row)}</body></html>`;
}

/* Tombol printer di riwayat. `awal` = dokumen yang tampil lebih dulu
   ("po" bawaan). */
function cetakPoPr(rowId, awal) {
  const row = (docNumHistoryRows || []).find((r) => String(r.id) === String(rowId));
  if (!row) {
    showToast(tt("Data PO tidak ditemukan.", "PO data not found."), "danger");
    return Promise.resolve(false);
  }
  const nomor = row.doc_number || "";
  const p = row.payload || {};
  return bukaModalCetak({
    nomor,
    awal: awal === "pr" ? "pr" : "po",
    varian: [
      { kunci: "po", label: "PO", jenis: "Purchase Order", judulBerkas: `PO ${nomor}`, muat: async () => poDokumenHtml("po", row) },
      {
        kunci: "pr",
        label: "PR",
        jenis: tt("Formulir Pengajuan Pembelian (PR)", "Purchase Request Form (PR)"),
        judulBerkas: `PR ${p.prNo || nomor}`,
        muat: async () => poDokumenHtml("pr", row),
      },
    ],
  });
}
