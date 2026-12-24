"use strict";

/* ==================================================================
   BIAYA PER KIRIMAN — di panel detail jadwal

   Semua Pengajuan Dana yang menyebut BL/AWB kiriman ini (Master atau
   House) dikumpulkan, lalu dijumlahkan NILAI YANG DIBAYAR-nya -- uang
   yang benar-benar keluar, termasuk pajak:
     Total dikeluarkan = Bea & pajak (Billing, Tax Advance)
                       + Biaya logistik (freight, storage, lainnya; + PPN)
   Satu angka utama, dua rinciannya, dan perbandingannya dengan nilai
   barang -- tanpa istilah akuntansi.
   Nomor BL/AWB dicocokkan tanpa spasi, titik, dan tanda hubung; satu
   pengajuan boleh memuat beberapa nomor ("877144218723/877334611529").

   PENGAJUAN UNTUK BEBERAPA BL/AWB: yang dihitung BAGIAN kiriman ini
   saja (fundBagiPerAwb, fund-lines.js) -- baris yang ditautkan ke
   BL/AWB-nya, ditambah bagian rata dari baris tanpa tautan. Dulu seluruh
   nilai pengajuan masuk ke SETIAP kiriman yang disebutnya, jadi invoice
   dua AWB terhitung dua kali.
================================================================== */

const BK_TTL_MS = 60 * 1000;
let bkCache = null;
let bkVersi = 0; // naik tiap bkLupakan(): bacaan yang dikirim sebelumnya tidak disimpan

/* Dipanggil setiap Pengajuan Dana disimpan / diubah status bayarnya:
   detail kiriman yang dibuka sesudahnya memuat ulang angkanya. */
function bkLupakan() {
  bkCache = null;
  bkVersi++;
}

async function bkAmbilDana(paksa) {
  if (!paksa && bkCache && Date.now() - bkCache.waktu < BK_TTL_MS) return bkCache.rows;
  // Pengajuan Dana (fund-*.js) termasuk modul tunda: ditunggu dulu bila panel dibuka sangat awal
  await muatModulTunda();
  const versi = bkVersi;
  const rows = await fsumAmbilSemua();
  if (versi === bkVersi) bkCache = { waktu: Date.now(), rows };
  return rows;
}
// Daftar yang sudah termuat (boleh lewat masa segarnya), tanpa memuat; null = belum pernah dimuat
const bkDanaTermuat = () => (bkCache ? bkCache.rows : null);
/* Pengajuan yang baru disimpan / diubah / dihapus pengguna lain (realtime,
   docnum-view.js) dipasang di salinan yang sudah termuat -- tanda "sudah
   diajukan" langsung tahu, tanpa memuat ulang semua pengajuan.
   baris = { id, doc_number, doc_date, payload } atau null (dilepas). */
function bkTerapkanBaris(id, baris) {
  if (!bkCache || typeof realtimePasangBaris !== "function") return false;
  return realtimePasangBaris(bkCache.rows, id, baris);
}

// Nilai uang di isian pengajuan ("1,250,000.50" / angka) -> angka, 0 kalau bukan
const bkAngka = (v) => {
  const n = parseFloat(String(v == null ? "" : v).replace(/[^\d.-]/g, ""));
  return isFinite(n) ? n : 0;
};

/* Nomor BL/AWB kiriman (Master & House) */
function bkKunciKiriman(s) {
  return [...new Set([s && s.masterBL, s && s.houseBL].map(kunciAlnum).filter((k) => k.length >= 5))];
}

/* Nomor BL/AWB di sebuah pengajuan -- bisa lebih dari satu, dipisah
   "/", koma, titik koma, atau baris baru. Spasi DI DALAM satu nomor
   ("SRE 453834", "MAEU 1234567") bukan pemisah -- dirapatkan saja. */
function bkKunciDana(p) {
  return fundDaftarAwb(p && p.blAwb)
    .map((a) => a.kunci)
    .filter((k) => k.length >= 5);
}

function bkCocokkan(s, rows) {
  const kunci = new Set(bkKunciKiriman(s));
  if (!kunci.size) return [];
  return (rows || []).filter((r) => bkKunciDana((r && r.payload) || {}).some((k) => kunci.has(k)));
}

/* Hitungan biaya satu kiriman. `kursFn(mata, tanggal)` untuk pengajuan
   non-IDR & nilai barang ekspor; impor memakai NDPBM kirimannya. */
const BK_JENIS_PAJAK = ["Billing", "Billing SPTNP", "Tax Advance"];
function hitungBiayaKiriman(s, rows, kursFn) {
  const kurs = (mata, tgl) => (String(mata || "IDR").toUpperCase() === "IDR" ? 1 : Number(kursFn && kursFn(mata, tgl)) || bkAngka(s.ndpbm) || 0);
  const milikKiriman = new Set(bkKunciKiriman(s));
  const baris = (rows || []).map((r) => {
    const p = r.payload || {};
    const tanggal = String(p.invoiceDate || r.doc_date || "");
    const faktor = kurs(p.currency, tanggal);
    /* Nilai AKHIR yang dibayar -- sama dengan "Total Dibayar" di
       Pengajuan Dana: DPP + PPN - potongan PPh 23 (jasa), atau bea &
       pajak impor (Billing). Bukan DPP, bukan DPP + PPN saja.
       Untuk pengajuan beberapa BL/AWB: hanya bagian kiriman ini. */
    const bagian = fundBagiPerAwb(p);
    const milik = bagian.filter((b) => milikKiriman.has(b.kunci));
    const total = frTotalPengajuan(p) * faktor;
    const dibagi = milik.length > 0 && milik.length < bagian.length;
    return {
      id: r.id,
      nomor: r.doc_number || "",
      tanggal,
      vendor: String(p.payee || "").trim() || "—",
      jenis: String(p.expenseType || "").trim() || "Lainnya",
      dibayar: dibagi ? milik.reduce((x, b) => x + b.dibayar, 0) * faktor : total,
      // Pengajuan ini juga menagih kiriman lain: total & jumlah BL/AWB-nya
      dibagi: dibagi ? { total, jumlahAwb: bagian.length, rata: milik.some((b) => b.rata), tautan: milik.some((b) => b.tautan) } : null,
      lunas: String(p.paidAt || "").slice(0, 10),
    };
  }).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const jumlah = (arr) => arr.reduce((x, b) => x + b.dibayar, 0);
  const pajak = baris.filter((b) => BK_JENIS_PAJAK.indexOf(b.jenis) >= 0);
  const belum = baris.filter((b) => !b.lunas);
  const calc = computeCustoms(s);
  const impor = s.mode !== "export";
  const nilaiUsd = Number(calc.totalUSD) || 0;
  const kursBarang = impor ? bkAngka(s.ndpbm) : kurs("USD", s.etd || s.docDate || "");
  const nilaiBarang = impor ? calc.cifRupiah || calc.fobRupiah || nilaiUsd * kursBarang : nilaiUsd * kursBarang;
  const total = jumlah(baris);
  const logistik = total - jumlah(pajak);
  return {
    baris,
    total,
    pajak: jumlah(pajak),
    logistik,
    belumJumlah: belum.length,
    belumNilai: jumlah(belum),
    nilaiBarang,
    kursBarang,
    persen: nilaiBarang ? total / nilaiBarang : null,
    impor,
  };
}

const bkRp = (n) => (Math.round(n) ? fmtRp(n) : "—");
const bkNamaJenis = (j) => (j === "Lainnya" ? tt("Lainnya", "Other") : j);

function bkHtml(s, h) {
  const kunci = bkKunciKiriman(s);
  if (!kunci.length) {
    return `<div class="form-text-note">${escapeHtml(tt(
      "Isi Master/House B/L atau AWB jadwal ini supaya biayanya diambil dari Pengajuan Dana.",
      "Fill in this schedule's Master/House B/L or AWB so its costs come from Fund Requests."))}</div>`;
  }
  if (!h.baris.length) {
    return `<div class="form-text-note">${escapeHtml(tt(
      `Belum ada Pengajuan Dana dengan BL/AWB ${[s.masterBL, s.houseBL].filter(Boolean).join(" / ")}.`,
      `No Fund Request mentions B/L/AWB ${[s.masterBL, s.houseBL].filter(Boolean).join(" / ")} yet.`))}</div>`;
  }
  /* Judul kolom = label sel saat tabelnya jadi kartu di panel sempit */
  const judul = {
    nomor: tt("No. Pengajuan", "Request No."),
    tanggal: tt("Tgl Invoice", "Invoice Date"),
    vendor: "Vendor",
    jenis: tt("Jenis", "Type"),
    dibayar: tt("Dibayar", "Paid Amount"),
    status: "Status",
  };
  const sel = (kunci, html) => `<td class="bk-${kunci}" data-label="${escapeAttr(judul[kunci])}">${html}</td>`;
  const isi = h.baris.map((b) => `
      <tr>
        ${sel("nomor", escapeHtml(b.nomor))}
        ${sel("tanggal", fmtDate(b.tanggal))}
        ${sel("vendor", escapeHtml(b.vendor))}
        ${sel("jenis", escapeHtml(bkNamaJenis(b.jenis)))}
        ${sel("dibayar", bkRp(b.dibayar) + (b.dibagi ? `<div class="bk-bagian">${escapeHtml(tt(
          `bagian kiriman ini dari ${bkRp(b.dibagi.total)} (${b.dibagi.jumlahAwb} BL/AWB${b.dibagi.tautan ? "" : ", dibagi rata"})`,
          `this shipment's share of ${bkRp(b.dibagi.total)} (${b.dibagi.jumlahAwb} BL/AWBs${b.dibagi.tautan ? "" : ", split evenly"})`,
        ))}</div>` : ""))}
        ${sel("status", b.lunas ? `<span class="bk-lunas">${escapeHtml(tt("Lunas", "Paid"))}</span>` : `<span class="bk-belum">${escapeHtml(tt("Belum lunas", "Unpaid"))}</span>`)}
      </tr>`).join("");
  const kotak = (judul, nilai, ket, utama) => `
      <div class="bk-kotak${utama ? " bk-kotak--utama" : ""}">
        <div class="bk-kotak-judul">${escapeHtml(judul)}</div>
        <div class="bk-kotak-nilai">${nilai}</div>
        <div class="bk-kotak-ket">${escapeHtml(ket)}</div>
      </div>`;
  const statusTotal = h.belumJumlah
    ? tt(`${h.belumJumlah} belum lunas (${bkRp(h.belumNilai)})`, `${h.belumJumlah} unpaid (${bkRp(h.belumNilai)})`)
    : tt("Semua sudah lunas", "All paid");
  return `
    <div class="bk-ringkas">
      ${kotak(tt("Total dikeluarkan", "Total spent"), bkRp(h.total), tt("semua pengajuan, termasuk pajak", "all requests, taxes included"), true)}
      ${kotak(tt("Bea & pajak", "Duties & taxes"), bkRp(h.pajak), tt("Billing & Tax Advance", "Billing & Tax Advance"))}
      ${kotak(tt("Biaya logistik", "Logistics cost"), bkRp(h.logistik), "Freight, Storage, Other Charge")}
    </div>
    <div class="bk-wrap mb-2">
      <table class="bk-tabel">
        <thead><tr>${Object.values(judul).map((j) => `<th>${escapeHtml(j)}</th>`).join("")}</tr></thead>
        <tbody>${isi}</tbody>
        <tfoot><tr><td colspan="4">Total</td><td class="bk-dibayar">${bkRp(h.total)}</td><td class="bk-status">${escapeHtml(statusTotal)}</td></tr></tfoot>
      </table>
    </div>
    ${h.nilaiBarang ? `<div class="form-text-note">${escapeHtml(tt(
      `Nilai barang ${bkRp(h.nilaiBarang)} (kurs NDPBM ${bkRp(h.kursBarang)}). Biaya kiriman ini ${angkaLokal(h.persen * 100, "en-US", { maximumFractionDigits: 1 })}% dari nilai barang.`,
      `Goods value ${bkRp(h.nilaiBarang)} (NDPBM rate ${bkRp(h.kursBarang)}). This shipment's cost is ${angkaLokal(h.persen * 100, "en-US", { maximumFractionDigits: 1 })}% of the goods value.`))}</div>` : ""}`;
}

/* Bagian di panel detail: kerangka langsung, isinya menyusul. */
function biayaKirimanKerangka(s) {
  return `
    <div class="subsection-title"><i class="bi bi-calculator"></i> ${tt("Biaya Kiriman Ini", "This Shipment's Cost")}</div>
    <div id="detailBiaya" class="bk-isi" data-id="${escapeAttr(s.id)}"><div class="form-text-note">${escapeHtml(tt("Memuat biaya…", "Loading costs…"))}</div></div>`;
}

async function isiBiayaKiriman(s) {
  const wadah = () => {
    const el = document.getElementById("detailBiaya");
    return el && el.dataset.id === String(s.id) ? el : null; // panel sudah pindah kiriman lain -> abaikan
  };
  try {
    const rows = await bkAmbilDana();
    const cari = kursNdpbm(semuaKiriman());
    const kursFn = (mata, tgl) => cari(mata, tgl).nilai;
    const el = wadah();
    if (el) el.innerHTML = bkHtml(s, hitungBiayaKiriman(s, bkCocokkan(s, rows), kursFn));
  } catch (e) {
    console.warn("Biaya kiriman tidak termuat:", e);
    const el = wadah();
    if (el) el.innerHTML = `<div class="form-text-note">${escapeHtml(tt("Biaya kiriman tidak bisa dimuat.", "Shipment costs could not be loaded."))}</div>`;
  }
}
