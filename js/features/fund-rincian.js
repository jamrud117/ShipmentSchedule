"use strict";

/* ==================================================================
   RINCIAN (DETAILS) BAWAAN PENGAJUAN DANA -- Subject surat cetak

   Disusun dari isian form supaya tidak diketik ulang tiap kali:
     Billing         "Payment Request - Billing Tax Import Bead Ring etc."
     Freight         "Payment Request - Invoice FedEx Freight Charge Import Bead Ring etc."
     Storage         "Payment Request - Invoice Wide Storage Charge Import ..."
     Tax Advance     "Payment Request - Invoice Wide Tax Advance Export ..."
     Lainnya/kosong  "Payment Request - Invoice <Vendor> <Import/Export>"
     Trucking        "Payment Request - Invoice PT Global Bati Ekspresindo
                     Trucking Charges (Mold Delivery to GTI)" -- vendor dari
                     Dibayarkan Kepada, tujuan dari isian Customer (18 Des 2026)
   Import / Export dari Jenis Transaksi (Trucking ditulis apa
   adanya); nama barang dari jadwal yang BL/AWB-nya (Master / House)
   cocok dengan isian BL/AWB.

   Kotak Rincian diisi selama KOSONG atau masih sama dengan bawaan yang
   terakhir diisikan (data-auto-fill = teks bawaan itu; ikut difoto &
   dipulihkan bersama draf form, docnum-view.js). Begitu diubah sendiri,
   tidak ditimpa lagi -- termasuk Rincian tersimpan pengajuan yang
   dibuka untuk diubah.
================================================================== */

const FUND_RINCIAN_BEBAN = { Freight: "Freight Charge", Storage: "Storage Charge", "Tax Advance": "Tax Advance" };

/* Huruf judul: "BEAD RING" -> "Bead Ring", "WIDE" -> "Wide", FedEx
   dengan ejaan merknya. Singkatan pendek (PT, DHL, CNC) & kata berangka
   (225/50R17) tetap. */
function fundKataJudul(teks) {
  return String(teks || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((k) => {
      if (/^fedex$/i.test(k)) return "FedEx";
      if (/\d/.test(k) || /^[A-Z&.]{1,3}$/.test(k)) return k;
      return k.toLowerCase().replace(/(^|[-/(])([a-z])/g, (m, a, b) => a + b.toUpperCase());
    })
    .join(" ");
}

// "Air Import" -> "Import", "Sea Export" -> "Export"; selain itu apa adanya ("Trucking")
function fundArahTransaksi(jenis) {
  const j = String((typeof fundJenisTransaksiBaku === "function" ? fundJenisTransaksiBaku(jenis) : jenis) || "").trim();
  const m = /\b(import|export)\b/i.exec(j);
  return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() : j;
}

/* isian: { expenseType, transactionType, payee, customer, barang } */
function fundRincianBawaan(isian) {
  const x = isian || {};
  const arah = fundArahTransaksi(x.transactionType);
  /* TRUCKING: antar mold ke customer -- "Payment Request - Invoice <Vendor>
     Trucking Charges (Mold Delivery to <Customer>)"; customer kosong: tanpa "to". */
  if (arah === "Trucking" && x.expenseType !== "Billing" && !danaJenisSptnp(x.expenseType)) {
    const vendor = String(x.payee || "").trim();
    const customer = String(x.customer || "").replace(/\s+/g, " ").trim();
    return ["Payment Request - Invoice", vendor && fundKataJudul(vendor), `Trucking Charges (Mold Delivery${customer ? ` to ${customer}` : ""})`]
      .filter(Boolean)
      .join(" ");
  }
  // Billing (pajak impor/ekspor ke kas negara): "Billing Tax", lalu barang BL/AWB-nya seperti tagihan lain
  if (x.expenseType === "Billing")
    return ["Payment Request - Billing Tax", arah === "Export" ? "Export" : "Import", x.barang].filter(Boolean).join(" ");
  // Billing SPTNP (kekurangan bea & pajak + denda dari penetapan pabean)
  if (danaJenisSptnp(x.expenseType))
    return ["Payment Request - Billing SPTNP", arah === "Export" ? "Export" : "Import", x.barang].filter(Boolean).join(" ");
  const vendor = String(x.payee || "").trim();
  return ["Payment Request - Invoice", vendor && fundKataJudul(vendor), FUND_RINCIAN_BEBAN[x.expenseType], arah, x.barang]
    .filter(Boolean)
    .join(" ");
}

/* Nama barang (Uraian) jadwal yang BL/AWB-nya cocok: barang PERTAMA
   saja -- "Master Model 255/40R18 PS72"; lebih dari satu barang (tanpa
   kembar) -> "Master Model 255/40R18 PS72 etc." */
function fundBarangDariAwb(blAwb) {
  const kunci = new Set(fundDaftarAwb(blAwb).map((a) => a.kunci).filter((k) => k.length >= 5));
  if (!kunci.size || typeof data === "undefined" || !data) return "";
  const nama = [];
  [...(data.import || []), ...(data.export || [])].forEach((s) => {
    if (!bkKunciKiriman(s).some((k) => kunci.has(k))) return;
    (s.items || []).forEach((it) => {
      const n = fundKataJudul((it && it.namaBarang) || "");
      if (n && !nama.includes(n)) nama.push(n);
    });
  });
  return nama.length > 1 ? `${nama[0]} etc.` : nama[0] || "";
}

/* Kotak Rincian form Pengajuan Dana mengikuti isiannya selama kosong /
   masih bawaan. Dipanggil syncDocNumConditional (Jenis Pengeluaran,
   form dikosongkan / dibuka) dan saat Jenis Transaksi, vendor, atau
   BL/AWB berubah. */
function fundSelaraskanRincian(panel) {
  if (!panel || !panel.matches || !panel.matches('[data-docnum-panel="fund"]')) return;
  const el = panel.querySelector('[data-dn="notes"]');
  if (!el) return;
  if (el.value.trim() && el.value !== el.dataset.autoFill) return;
  const nilai = (k) => {
    const v = String((panel.querySelector(`[data-dn="${k}"]`) || {}).value || "").trim();
    return typeof FUND_VENDOR_BARU !== "undefined" && v === FUND_VENDOR_BARU ? "" : v;
  };
  const bawaan = fundRincianBawaan({
    expenseType: nilai("expenseType"),
    transactionType: nilai("transactionType"),
    payee: nilai("payee"),
    customer: nilai("customer"),
    barang: fundBarangDariAwb(nilai("blAwb")),
  });
  el.value = bawaan;
  el.dataset.autoFill = bawaan;
}

/* ISI DARI BL/AWB -- isian PERTAMA form Pengajuan Dana.

   BL/AWB dipilih dari saran, atau selesai diketik (kotaknya
   ditinggalkan): jadwal yang BL/AWB-nya (Master / House) cocok mengisi:
     Jenis Transaksi    moda (laut -> Sea, udara -> Air) + buku (Import /
                        Export) -> "Sea Import", "Air Export", dst.
     Dibayarkan Kepada  forwarder jadwal, dipetakan ke vendor di daftar
                        yang namanya termuat di nama forwarder ("PT WIDE
                        LOGISTIK" -> WIDE); tanpa padanan -> nama
                        forwarder-nya sendiri jadi pilihan
     Customer           buyer jadwal EXPORT
     Incoterms          incoterm jadwal (jaga-jaga untuk kolom Terms
                        Export Groupware, fexGwSyarat)
     (Rincian ikut lewat fundSelaraskanRincian: nama barang jadwal.)

   Tiap isian hanya diisi bila masih KOSONG atau masih isian otomatis
   sebelumnya (data-auto-awb). Yang dipilih / diketik sendiri -- termasuk
   Trucking dan KAS NEGARA untuk Billing -- tidak ditimpa. Beberapa
   BL/AWB yang jadwalnya berbeda isi, atau tidak ada jadwal yang cocok ->
   isian itu dibiarkan. */
function fundJadwalDariAwb(blAwb) {
  const kunci = new Set(fundDaftarAwb(blAwb).map((a) => a.kunci).filter((k) => k.length >= 5));
  if (!kunci.size || typeof data === "undefined" || !data) return [];
  return ["import", "export"].flatMap((buku) =>
    (data[buku] || []).filter((s) => bkKunciKiriman(s).some((k) => kunci.has(k))).map((s) => ({ s, buku })),
  );
}
// Satu-satunya nilai (tanpa kosong) di antara jadwal yang cocok, atau ""
function fundSatuNilai(cocok, ambil) {
  const nilai = new Set(cocok.map(ambil).map((v) => String(v || "").trim()).filter(Boolean));
  return nilai.size === 1 ? [...nilai][0] : "";
}

/* INCOTERM PENGAJUAN DANA: isian Incoterms pengajuan, atau -- pengajuan
   yang terbit sebelum isian itu terisi otomatis -- incoterm jadwal yang
   BL/AWB-nya (Master / House) cocok dengan BL/AWB pengajuan
   (fundJadwalDariAwb), dihitung saat dibaca: tidak perlu membuka & mengetik
   ulang BL/AWB tiap pengajuan. Kiriman berlainan -> "CIF / FOB".
   Hasil { nilai, dariJadwal }. */
function fundIncotermPengajuan(p) {
  const isian = String((p && p.incoterm) || "").trim().toUpperCase();
  if (isian) return { nilai: isian, dariJadwal: false };
  const daftar = [...new Set(fundJadwalDariAwb(p && p.blAwb).map(({ s }) => String((s && s.incoterm) || "").trim().toUpperCase()).filter(Boolean))];
  return { nilai: daftar.join(" / "), dariJadwal: daftar.length > 0 };
}

/* Pengajuan lama dibuka untuk diubah: Incoterms yang masih kosong diisi
   dari jadwal BL/AWB-nya (HANYA isian ini -- vendor, rincian dst. tidak
   disentuh), jadi tersimpan bersama perubahan berikutnya. */
function fundLengkapiIncoterm(panel) {
  if (!panel) return false;
  const el = panel.querySelector('[data-dn="incoterm"]');
  const awb = panel.querySelector('[data-dn="blAwb"]');
  if (!el || !awb || String(el.value || "").trim()) return false;
  return fundIsiOtomatisAwb(el, fundSatuNilai(fundJadwalDariAwb(awb.value), ({ s }) => String(s.incoterm || "").trim().toUpperCase()));
}

function fundTransaksiDariAwb(blAwb) {
  return fundSatuNilai(fundJadwalDariAwb(blAwb), ({ s, buku }) => `${s.transport === "udara" ? "Air" : "Sea"} ${buku === "export" ? "Export" : "Import"}`);
}

// Vendor di daftar yang namanya termuat di nama forwarder (yang terpanjang), atau forwarder itu sendiri
function fundVendorDariForwarder(forwarder) {
  const kata = fundDocNoKata(forwarder);
  const umum = (k) => FUND_DOCNO_KATA_UMUM.indexOf(k) >= 0;
  const cocok = fundVendorDaftar()
    .map((v) => ({ v, kata: fundDocNoKata(v) }))
    .filter((x) => x.kata.some((k) => !umum(k)) && fundDocNoCocok(kata, x.kata))
    .sort((a, b) => b.kata.length - a.kata.length)[0];
  return cocok ? cocok.v : fundVendorRapikan(forwarder).toUpperCase();
}

/* Mengisi satu isian otomatis: hanya bila kosong / masih isian otomatis
   sebelumnya. Mengembalikan true bila nilainya berubah. */
function fundIsiOtomatisAwb(el, nilai) {
  if (!el || !nilai) return false;
  if (el.value && el.value !== el.dataset.autoAwb) return false; // diisi sendiri
  if (el.tagName === "SELECT") {
    nilai = el.dataset.dn === "payee" ? fundVendorPastikan(nilai, el) : nilai;
    if (![...el.options].some((o) => o.value === nilai)) return false;
  }
  if (el.value === nilai) return false;
  el.value = nilai;
  el.dataset.autoAwb = nilai;
  // Aturan yang menempel (Rincian, aturan vendor, Trucking) ikut lewat event yang sama dengan pilihan tangan
  el.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

function fundIsiDariAwb(panel) {
  if (!panel) return false;
  const awb = panel.querySelector('[data-dn="blAwb"]');
  if (!awb) return false;
  const cocok = fundJadwalDariAwb(awb.value);
  if (!cocok.length) return false;
  const kotak = (k) => panel.querySelector(`[data-dn="${k}"]`);
  const forwarder = fundSatuNilai(cocok, ({ s }) => s.forwarder);
  const hasil = [
    fundIsiOtomatisAwb(kotak("transactionType"), fundTransaksiDariAwb(awb.value)),
    fundIsiOtomatisAwb(kotak("payee"), forwarder && fundVendorDariForwarder(forwarder)),
    fundIsiOtomatisAwb(kotak("customer"), fundSatuNilai(cocok.filter((x) => x.buku === "export"), ({ s }) => s.party)),
    fundIsiOtomatisAwb(kotak("incoterm"), fundSatuNilai(cocok, ({ s }) => String(s.incoterm || "").trim().toUpperCase())),
  ];
  return hasil.some(Boolean);
}

/* Selagi diketik (kotak berfokus) belum ada yang diisi: daftar sarannya
   menampilkan jadwalnya untuk dipilih (fund-saran-awb.js). Dulu nomor yang
   baru separuh diketik pun sudah mengisi vendor & jenis transaksi begitu
   kebetulan sama dengan nomor jadwal lain. Isian yang dipasang tanpa
   diketik (impor invoice, draf) langsung diisi. */
document.addEventListener("input", (e) => {
  const el = e.target.closest('[data-docnum-panel="fund"] [data-dn="blAwb"]');
  if (el && document.activeElement !== el) fundIsiDariAwb(el.closest("[data-docnum-panel]"));
});
// Dipilih / diketik sendiri (bukan oleh fundIsiOtomatisAwb): bukan otomatis lagi
document.addEventListener("change", (e) => {
  const el = e.target.closest('[data-docnum-panel="fund"] :is([data-dn="transactionType"], [data-dn="payee"], [data-dn="customer"], [data-dn="incoterm"])');
  if (el && e.isTrusted && el.value !== el.dataset.autoAwb) delete el.dataset.autoAwb;
});

document.addEventListener("change", (e) => {
  if (e.target.closest && e.target.closest('[data-docnum-panel="fund"] [data-dn="blAwb"]')) fundIsiDariAwb(e.target.closest("[data-docnum-panel]"));
  const el = e.target.closest(["transactionType", "payee", "blAwb", "customer"].map((k) => `[data-docnum-panel="fund"] [data-dn="${k}"]`).join(", "));
  if (el) fundSelaraskanRincian(el.closest("[data-docnum-panel]"));
});
// Customer diketik (Trucking: "... Mold Delivery to <Customer>") -- Rincian bawaan ikut selagi mengetik
document.addEventListener("input", (e) => {
  const el = e.target.closest && e.target.closest('[data-docnum-panel="fund"] [data-dn="customer"]');
  if (el) fundSelaraskanRincian(el.closest("[data-docnum-panel]"));
});
