"use strict";

/* ==================================================================
   SALIN GROUPWARE -- PURCHASE ORDER (riwayat PO & PR, menu Aksi)

   KODE HTML satu PO untuk ditempel di mode HTML editor Groupware --
   sama caranya dengan "Groupware" Pengajuan Dana (salinGroupware,
   fund-invoice-summary.js): disalin sebagai teks, bergaya sendiri
   (<style> yang hanya berlaku di dalam .pogw), LEBAR PALING BESAR 900 px
   -- selebar templat Groupware lain (GW_GAYA .inv), ruang isi Groupware
   hanya sebesar itu. Warna navy & tabelnya serupa form PO cetak.

   Isinya ringkasan PO yang langsung terbaca tanpa membuka lampiran
   (susunan permintaan pengguna, 12 Des 2026):
     kepala   PURCHASE ORDER (rata tengah); PO Number | PO Date, PR Number
              | PR Date, lalu Total Order (selebar baris) -- Doc No
              Groupware tidak di sini: dokumen Groupware itu sendiri;
     1. Vendor (Supplier / Seller) | Buyer & Order Information
              (Buyer, Delivery Terms, Payment Terms) -- berdampingan;
     2. Shipping (Ship-To / Delivery Address, Shipping Mode / Port of
              Loading, Final Destination, Order Remarks);
     3. Items  No. | Item Description | Spec | Qty | Unit | U/Price |
              Amount (lebar kolom tetap, tanpa kolom Others), lalu TOTAL
              ORDER AMOUNT (format akuntansi yang sama dengan cetakannya);
   Warna = palet cetak CIPL & PO (navy #1f2a44, garis #c8c8c8).
     4. Attachment  Purchase Order, Purchase Request -- tanpa nomor.
   LABEL : NILAI (ATTN, TEL, Buyer, Delivery Terms, ...) disusun sebagai
   tabel kecil label | : | nilai -- titik duanya SEGARIS, nilai panjang
   terlipat dengan indentasi yang sama (tabel: bertahan di editor HTML
   Groupware, tidak seperti grid CSS).
   Semua teks dari data di-escape (escapeHtml).
================================================================== */

const POGW_GAYA = `<style>
  /* Warna = palet cetak CIPL & PO (PO_WARNA, po-print.js): navy #1f2a44, garis #c8c8c8, latar #eeeeee / #fafafa */
  .pogw {
    --n: #1f2a44;
    --l: #eeeeee;
    width: 100%;
    max-width: 900px;
    margin: 0 auto;
    font: 12px Arial, sans-serif;
    color: #222;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .pogw h2 {
    margin: 0 0 10px;
    font-size: 20px;
    letter-spacing: .5px;
    text-align: center;
    color: var(--n);
  }
  .pogw h3 {
    margin: 0 0 12px;
    padding: 8px 0;
    font-size: 15px;
    font-weight: 700;
    color: var(--n);
    border-bottom: 2px solid var(--n);
  }
  .pogw table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 22px;
  }
  .pogw th,
  .pogw td {
    padding: 9px;
    border: 1px solid #c8c8c8;
    vertical-align: middle;
  }
  .pogw th {
    background: var(--n);
    border-color: var(--n);
    color: #fff;
  }
  .pogw tbody tr:nth-child(even) {
    background: #fafafa;
  }
  .pogw tfoot td {
    background: var(--l);
    border-color: var(--n);
    color: #222;
    font-weight: 700;
    border-top: 2px solid var(--n);
  }
  .pogw .c { text-align: center; }
  .pogw .r { text-align: right; }
  .pogw .t { font-weight: 700; }
  .pogw .cur { white-space: nowrap; }
  .pogw .cur div { display: flex; justify-content: space-between; gap: 6px; }
  /* Kepala: label (latar abu-abu muda, teks navy) | nilai, dua pasang sebaris */
  .pogw .kv { table-layout: fixed; }
  .pogw .kv th {
    background: var(--l);
    color: var(--n);
    border-color: #c8c8c8;
    text-align: left;
    width: 18%;
  }
  .pogw .kv td { overflow-wrap: anywhere; }
  /* Vendor | Buyer berdampingan */
  .pogw .dua { table-layout: fixed; }
  .pogw .dua > tbody > tr > td { vertical-align: top; line-height: 1.5; }
  /* Label | : | nilai -- titik dua segaris, nilai panjang terlipat sejajar awal nilainya */
  .pogw table.lb { width: auto; margin: 2px 0 0; border: 0; }
  .pogw table.lb tr { background: none; }
  .pogw table.lb th,
  .pogw table.lb td { padding: 0 0 2px; border: 0; background: none; vertical-align: top; text-align: left; line-height: 1.5; }
  .pogw table.lb th { color: var(--n); font-weight: 700; white-space: nowrap; }
  .pogw table.lb td.sep { padding: 0 6px 2px; color: var(--n); font-weight: 700; }
  .pogw table.lb td + td + td { color: #222; overflow-wrap: anywhere; }
  /* Pengiriman: kepala & isi rata tengah, kecuali alamat & catatan */
  .pogw .kirim { table-layout: fixed; }
  .pogw .kirim th { text-align: center; }
  .pogw .kirim td { line-height: 1.45; overflow-wrap: anywhere; }
  /* Barang: lebar kolom tetap (colgroup), uraian & spek rata kiri, angka di tengah */
  .pogw .items { table-layout: fixed; }
  .pogw .items th { text-align: center; line-height: 1.3; }
  .pogw .items td { line-height: 1.4; overflow-wrap: anywhere; }
  .pogw .items .b { font-weight: 700; }
  .pogw ol { margin: 0 0 22px; padding: 0; list-style: decimal inside; }
  .pogw li { padding: 8px 12px; border-bottom: 1px solid var(--l); }
</style>`;

function poGroupwareHtml(row) {
  const p = (row && row.payload) || {};
  const e = (v) => escapeHtml(String(v == null ? "" : v).trim());
  const br = (v) => e(v).replace(/\r?\n/g, "<br>");
  const ada = (v) => String(v == null ? "" : v).trim() !== "";
  const mata = String(p.currency || "USD").trim().toUpperCase() || "USD";
  const barang = poBarangCetak(p);
  const total = poTotal("po", barang);
  const uang = (n, adaNilai) => {
    if (!adaNilai) return "<td></td>";
    const a = poAkuntansi(n, mata);
    return `<td class="cur"><div><span>${e(a.simbol)}</span>${e(a.angka)}</div></td>`;
  };
  const L = [];
  const tulis = (n, teks) => L.push(" ".repeat(n) + teks);
  L.push(POGW_GAYA, "", '<div class="pogw">');
  tulis(2, "<h2>PURCHASE ORDER</h2>");
  tulis(2, '<table class="kv">');
  tulis(4, "<tbody>");
  tulis(6, `<tr><th>PO Number</th><td class="t">${e(row.doc_number)}</td><th>PO Date</th><td>${e(poTglPo(row.doc_date))}</td></tr>`);
  tulis(6, `<tr><th>PR Number</th><td>${e(p.prNo) || "-"}</td><th>PR Date</th><td>${e(poTglPo(p.prTanggal)) || "-"}</td></tr>`);
  const totalTeks = poAkuntansi(total, mata);
  tulis(6, `<tr><th>Total Order</th><td class="t" colspan="3">${e(`${totalTeks.simbol} ${totalTeks.angka}`)} (${e(mata)})</td></tr>`);
  tulis(4, "</tbody>");
  tulis(2, "</table>");
  L.push("");

  tulis(2, "<h3>1. Vendor &amp; Buyer</h3>");
  /* Baris tanpa label (nama, alamat) apa adanya; baris berlabel satu tabel
     label | : | nilai, jadi titik duanya segaris & lipatannya sejajar */
  const susun = (daftar) => {
    const isi = daftar.filter((x) => ada(x[1]));
    const polos = isi.filter(([label]) => !label).map(([, v]) => `<div>${br(v)}</div>`).join("");
    const berlabel = isi.filter(([label]) => label);
    const tabel = berlabel.length
      ? `<table class="lb"><tbody>${berlabel.map(([label, v]) => `<tr><th>${label}</th><td class="sep">:</td><td>${br(v)}</td></tr>`).join("")}</tbody></table>`
      : "";
    return polos + tabel;
  };
  const vendor = susun([["", p.poPenjualNama], ["", p.poPenjualAlamat], ["ATTN", p.poPenjualAttn], ["TEL", p.poPenjualTel]]);
  const pembeli = susun([["Buyer", p.poPembeliNama], ["Delivery Terms", p.poDelivery], ["Payment Terms", p.poPayment]]);
  tulis(2, '<table class="dua">');
  tulis(4, "<thead><tr><th>Vendor (Supplier / Seller)</th><th>Buyer &amp; Order Information</th></tr></thead>");
  tulis(4, `<tbody><tr><td>${vendor || "&nbsp;"}</td><td>${pembeli || "&nbsp;"}</td></tr></tbody>`);
  tulis(2, "</table>");
  L.push("");

  tulis(2, "<h3>2. Shipping</h3>");
  const kirimKe = susun([["", p.poPembeliAlamat], ["ATTN", p.poPembeliAttn], ["Tel", p.poPembeliTel]]);
  tulis(2, '<table class="kirim">');
  tulis(4, "<thead><tr><th>Ship-To / Delivery Address</th><th>Shipping Mode / Port of Loading</th><th>Final Destination</th><th>Order Remarks</th></tr></thead>");
  tulis(
    4,
    `<tbody><tr><td>${kirimKe || "&nbsp;"}</td><td class="c">${e([p.poShipment, p.poPortLoading].filter(ada).map((x) => String(x).trim()).join(" / ")) || "&nbsp;"}</td><td class="c">${br(p.poFinalDest) || "&nbsp;"}</td><td>${br(p.poRemarks) || "&nbsp;"}</td></tr></tbody>`,
  );
  tulis(2, "</table>");
  L.push("");

  tulis(2, "<h3>3. Items</h3>");
  tulis(2, '<table class="items">');
  // No. | Item Description | Spec | Qty | Unit | U/Price | Amount (persen, jumlah 100)
  tulis(4, `<colgroup>${[6, 27, 21, 8, 8, 15, 15].map((x) => `<col style="width:${x}%">`).join("")}</colgroup>`);
  tulis(4, `<thead><tr><th>No.</th><th>Item Description</th><th>Spec</th><th>Qty</th><th>Unit</th><th>U/Price (${e(mata)})</th><th>Amount (${e(mata)})</th></tr></thead>`);
  tulis(4, "<tbody>");
  if (!barang.length) tulis(6, `<tr>${"<td></td>".repeat(7)}</tr>`);
  barang.forEach((b, i) => {
    const qty = poAngka(b.qty);
    tulis(
      6,
      `<tr><td class="c">${i + 1}</td><td class="b">${e(b.produk)}</td><td>${e(b.spek)}</td><td class="c">${qty ? e(formatNilai(qty)) : ""}</td><td class="c">${e(String(b.satuan || "").toUpperCase())}</td>${uang(poAngka(b.harga), b.harga !== "")}${uang(poJumlahBaris("po", b), b.harga !== "" && qty !== 0)}</tr>`,
    );
  });
  tulis(4, "</tbody>");
  const qtyTotal = barang.reduce((s, b) => s + poAngka(b.qty), 0);
  const satuan = [...new Set(barang.map((b) => String(b.satuan || "").trim().toUpperCase()).filter(Boolean))];
  const satuanTotal = satuan.length === 1 && barang.every((b) => String(b.satuan || "").trim()) ? satuan[0] : "";
  tulis(
    4,
    `<tfoot><tr><td colspan="3" class="r">TOTAL ORDER AMOUNT (${e(mata)})</td><td class="c">${qtyTotal ? e(formatNilai(qtyTotal)) : ""}</td><td class="c">${e(satuanTotal)}</td><td></td>${uang(total, true)}</tr></tfoot>`,
  );
  tulis(2, "</table>");
  L.push("");

  // Lampiran: nama dokumennya saja -- nomornya sudah di kepala
  tulis(2, "<h3>4. Attachment</h3>");
  tulis(2, "<ol>");
  tulis(4, "<li>Purchase Order</li>");
  tulis(4, "<li>Purchase Request</li>");
  tulis(2, "</ol>");
  L.push("</div>");
  return L.join("\n") + "\n";
}

async function salinPoGroupware(rowId) {
  const r = (typeof docNumHistoryRows !== "undefined" ? docNumHistoryRows || [] : []).find((x) => String(x.id) === String(rowId));
  if (!r) {
    showToast(tt("Data PO tidak ditemukan.", "PO data not found."), "danger");
    return false;
  }
  const ok = await copyToClipboard(poGroupwareHtml(r));
  showToast(
    ok
      ? tt(`Kode HTML Groupware PO ${r.doc_number} disalin. Tempel di mode HTML editor Groupware.`, `Groupware HTML code for PO ${r.doc_number} copied. Paste it into the Groupware editor's HTML mode.`)
      : tt("Gagal menyalin. Coba lagi.", "Could not copy. Try again."),
    ok ? "success" : "danger",
  );
  return ok;
}

document.addEventListener("click", (e) => {
  const tombol = e.target.closest && e.target.closest("[data-copy-po-groupware]");
  if (tombol) salinPoGroupware(tombol.dataset.copyPoGroupware);
});
