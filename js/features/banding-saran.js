"use strict";

/* ==================================================================
   SARAN INVOICE YANG SUDAH DIINPUT -- kotak "Atau pilih yang sudah
   diinput" di halaman Banding Quotation (#bqCari)

   Dulu <datalist>: daftar bawaan peramban, bergaya gelap, memuat sampai
   500 baris yang terpotong. Kini gaya & cara kerjanya sama dengan saran
   BL/AWB Pengajuan Dana (fund-saran-awb.js) dan jadwal terkait
   (saran-jadwal.js):
   - kotak DIFOKUS -> 5 invoice terbaru;
   - MENGETIK -> 5 yang cocok: tiap kata ada di No. Invoice, vendor,
     BL/AWB, tanggal atau jenis transaksinya (spasi, strip & besar-kecil
     huruf tidak dihitung), bagian yang cocok ditebalkan; nomor yang
     persis ketikannya paling atas;
   - klik, atau panah lalu Enter; Enter tanpa sorotan berlaku bila tinggal
     satu yang cocok; Esc / Tab menutup.
   Yang dipilih ikut dibandingkan dan kotaknya kosong lagi; yang sudah
   dipilih bertanda centang.
================================================================== */
const bqSaran = { hasil: [], aktif: -1 };
const bqSaranKotak = () => bqEl("bqCari");
const bqSaranTerbuka = () => !bqEl("bqCariSaran").classList.contains("d-none");

// Invoice yang cocok dengan ketikan, terbaru dulu (bqHal.semua sudah berurut): { kata, saran }
function bqSaranCari(teks) {
  const kata = saranJadwalKata(teks);
  const utuh = kunciAlnum(teks);
  const persis = (k) => k.invoice.some((x) => kunciAlnum(x.nomor) === utuh) || kunciAlnum(k.blAwb) === utuh;
  const cocok = bqHal.semua.filter((k) => {
    const isi = [bqNomor(k), k.vendor, k.blAwb, k.tanggal && fmtDate(k.tanggal), k.transaksi].map(kunciAlnum);
    return kata.every((x) => isi.some((y) => y.includes(x)));
  });
  const saran = kata.length ? cocok.filter(persis).concat(cocok.filter((k) => !persis(k))) : cocok;
  return { kata, saran: saran.slice(0, SARAN_JADWAL_MAKS) };
}

function bqSaranSorot(i) {
  bqSaran.aktif = Math.max(-1, Math.min(i, bqSaran.hasil.length - 1));
  const kotak = bqSaranKotak();
  kotak.removeAttribute("aria-activedescendant");
  bqEl("bqCariSaran").querySelectorAll(".saran-awb-opsi").forEach((opsi, n) => {
    opsi.classList.toggle("is-aktif", n === bqSaran.aktif);
    if (n === bqSaran.aktif) kotak.setAttribute("aria-activedescendant", opsi.id);
  });
}

function bqSaranGambar() {
  const kotak = bqSaranKotak();
  const { kata, saran } = bqSaranCari(kotak.value);
  bqSaran.hasil = saran;
  const daftar = bqEl("bqCariSaran");
  daftar.innerHTML = saran.map((k, i) => {
    const dipilih = bqHal.pilihan.includes(k.kunci);
    const ket = [k.transaksi, k.tanggal && fmtDate(k.tanggal), k.vendor, k.blAwb].filter(Boolean);
    return `<div class="saran-awb-opsi" id="bqCariOpsi${i}" role="option" data-bq-saran="${i}" aria-selected="${dipilih}"><span class="saran-awb-isi"><span class="saran-awb-nomor" data-tanpa-judul>${saranJadwalSorot(bqNomor(k), kata)}</span> <span class="saran-awb-ket" data-tanpa-judul title="${escapeAttr(ket.join(" · "))}">${ket.map((x) => saranJadwalSorot(x, kata)).join(" · ")}</span></span>${dipilih ? '<i class="bi bi-check2" aria-hidden="true"></i>' : ""}</div>`;
  }).join("") || `<div class="saran-jadwal-kosong" role="presentation">${escapeHtml(
    bqHal.memuat ? tt("Memuat…", "Loading…")
      : kata.length ? tt("Tidak ada invoice yang cocok dengan ketikan ini.", "No invoice matches what you typed.")
        : tt("Belum ada invoice yang diinput.", "No invoices recorded yet."))}</div>`;
  daftar.classList.remove("d-none");
  kotak.setAttribute("aria-expanded", "true");
  // Dibuka ke atas bila di bawahnya sempit dan di atasnya muat, seperti saran jadwal
  const ruang = fundRuangSaranAwb(kotak);
  daftar.parentElement.classList.toggle("is-atas", ruang.bawah < SARAN_JADWAL_RUANG && ruang.atas >= SARAN_JADWAL_RUANG);
  bqSaranSorot(-1);
}

function bqSaranTutup() {
  bqEl("bqCariSaran").classList.add("d-none");
  bqSaranKotak().setAttribute("aria-expanded", "false");
  bqSaranKotak().removeAttribute("aria-activedescendant");
  bqSaran.aktif = -1;
}

function bqSaranPilih(i) {
  const k = bqSaran.hasil[i];
  if (!k) return;
  bqSaranKotak().value = "";
  bqSaranTutup();
  bqTambahPilihan(k.kunci);
}

// Riwayatnya selesai dimuat / berubah selagi daftarnya terbuka
function bqSaranDataBerubah() {
  if (bqSaranTerbuka()) bqSaranGambar();
}

(function pasangSaranInvoice() {
  const kotak = bqSaranKotak();
  const daftar = bqEl("bqCariSaran");
  if (!kotak) return;
  ["focus", "input"].forEach((jenis) => kotak.addEventListener(jenis, bqSaranGambar));
  // Sudah berfokus lalu diklik lagi (daftarnya ditutup Esc / sesudah memilih): dibuka lagi
  kotak.addEventListener("click", () => bqSaranTerbuka() || bqSaranGambar());
  kotak.addEventListener("blur", bqSaranTutup);
  kotak.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!bqSaranTerbuka()) bqSaranGambar();
      bqSaranSorot(bqSaran.aktif + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter" && bqSaranTerbuka()) {
      e.preventDefault();
      bqSaranPilih(bqSaran.aktif < 0 && bqSaran.hasil.length === 1 ? 0 : bqSaran.aktif);
    } else if (e.key === "Escape" && bqSaranTerbuka()) {
      e.stopPropagation();
      bqSaranTutup();
    }
  });
  // Menekan daftarnya tidak memindahkan fokus dari kotaknya (mousedown .saran-awb-daftar, fund-saran-awb.js)
  daftar.addEventListener("click", (e) => {
    const opsi = e.target.closest("[data-bq-saran]");
    if (opsi) bqSaranPilih(Number(opsi.dataset.bqSaran));
  });
})();
