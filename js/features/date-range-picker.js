"use strict";

/* PEMILIH RENTANG TANGGAL -- satu komponen untuk semua saringan tanggal:
   papan jadwal (js/render/list.js), riwayat Pengajuan Dana
   (js/views/docnum-view.js), tab Summary (js/features/fund-summary.js) &
   dialog Export Excel (js/features/fund-export.js).

   Pemicunya menulis saringan yang BERLAKU ("Jatuh Tempo: 12 – 20 Nov 2026"),
   dengan × untuk melepasnya. Panelnya: jalan pintas, kotak ketik Dari /
   Sampai, kalender dua bulan, lalu di kakinya tanggal MANA yang disaring
   (opsi.jenis), Reset & Terapkan. Jenis & tanggalnya satu saringan: berlaku
   bersama saat Terapkan / jalan pintas ditekan; ditutup tanpa itu, keduanya
   kembali ke yang berlaku. */

/* Nama bulan & hari MENGIKUTI BAHASA TAMPILAN, jadi dipilih saat
   dipakai -- bukan tabel tetap yang dibaca sekali saat dimuat. */
const DRP_NAMA = {
  id: {
    pendek: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
    panjang: ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
    hari: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"],
  },
  en: {
    pendek: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    panjang: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    hari: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  },
};
const drpNama = () => DRP_NAMA[activeLang === "en" ? "en" : "id"];
const bulanPendek = (i) => drpNama().pendek[i];
const bulanPanjang = (i) => drpNama().panjang[((i % 12) + 12) % 12];

function drpFmtDisplay(iso) {
  const dt = parseLocalDate(iso);
  if (!dt) return "";
  return `${String(dt.getDate()).padStart(2, "0")} ${bulanPendek(dt.getMonth())} ${dt.getFullYear()}`;
}

/* Rentang di tombol pemicu, tanpa bulan & tahun yang berulang:
   "12 – 20 Nov 2026", "28 Nov – 05 Des 2026", "28 Des 2026 – 05 Jan 2027".
   Tanggal akhir belum dipilih: "12 Nov 2026 – …". */
function drpTeksRentang(a, b) {
  if (!a && !b) return tt("Pilih Rentang Tanggal", "Choose Date Range");
  if (!a || !b) return `${drpFmtDisplay(a || b)} – …`;
  if (a === b) return drpFmtDisplay(a);
  const [tahunA, bulanA, hariA] = a.split("-");
  const [tahunB, bulanB] = b.split("-");
  const awal = tahunA !== tahunB ? drpFmtDisplay(a) : bulanA !== bulanB ? `${hariA} ${bulanPendek(bulanA - 1)}` : hariA;
  return `${awal} – ${drpFmtDisplay(b)}`;
}

function drpIsoOf(year, month, day) {
  // month boleh di luar 0-11 -- Date menormalkannya sendiri (mis. bulan 12 -> Januari tahun depan)
  const dt = new Date(year, month, day);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

/* Kotak-kotak satu bulan, SELALU dari Senin, dengan tanggal bulan
   sebelum/sesudahnya sebagai pengisi (abu-abu, tetap bisa diklik --
   requirement umum date-range picker: memilih akhir Juni sampai awal
   Juli tanpa harus pindah bulan dulu). */
function drpBuildMonthCells(year, month) {
  const pertama = new Date(year, month, 1);
  // getDay(): 0=Minggu..6=Sabtu -> digeser supaya 0=Senin..6=Minggu
  const mulaiKosong = (pertama.getDay() + 6) % 7;
  const jumlahHari = new Date(year, month + 1, 0).getDate();
  const totalSel = Math.ceil((mulaiKosong + jumlahHari) / 7) * 7;

  const sel = [];
  for (let i = 0; i < totalSel; i++) {
    const hariKe = i - mulaiKosong + 1;
    sel.push({
      iso: drpIsoOf(year, month, hariKe),
      label: new Date(year, month, hariKe).getDate(),
      diLuarBulan: hariKe < 1 || hariKe > jumlahHari,
    });
  }
  return sel;
}

/* Penanda sebuah hari terhadap rentang yang sedang dipilih: ujung
   (awal/akhir) atau di antaranya. Satu-satunya tempat aturan ini ada --
   dipakai menggambar kotak-kotak (drpMonthGridHtml) dan mewarnai ulang
   yang sudah tergambar (drpWarnaiUlang). */
function drpKelasHari(iso, dari, sampai) {
  if (iso === dari || iso === sampai) return "drp-day--endpoint";
  return dari && sampai && iso > dari && iso < sampai ? "drp-day--inrange" : "";
}

function drpMonthGridHtml(year, month, dari, sampai) {
  const sel = drpBuildMonthCells(year, month);
  const baris = [];
  for (let i = 0; i < sel.length; i += 7) baris.push(sel.slice(i, i + 7));
  const kepala = drpNama().hari.map((h) => `<div class="drp-dow">${h}</div>`).join("");
  const badan = baris
    .map(
      (mgg) =>
        `<div class="drp-week">${mgg
          .map((c) => {
            const kelas = ["drp-day", c.diLuarBulan ? "drp-day--muted" : "", drpKelasHari(c.iso, dari, sampai)].filter(Boolean).join(" ");
            return `<button type="button" class="${kelas}" data-drp-day="${c.iso}">${c.label}</button>`;
          })
          .join("")}</div>`,
    )
    .join("");
  return `<div class="drp-dow-row">${kepala}</div>${badan}`;
}

/* Mewarnai ulang kotak-kotak hari yang SUDAH tergambar, tanpa
   menggantinya. Dipakai saat tanggalnya diketik di kotak Dari/Sampai:
   mengganti tombol hari pada saat itu bisa membuang tombol yang sedang
   ditekan pengguna (ketikan selesai karena fokus pindah ke tombol itu),
   sehingga kliknya tidak pernah sampai. */
function drpWarnaiUlang(grid, dari, sampai) {
  grid.querySelectorAll("[data-drp-day]").forEach((btn) => {
    btn.classList.remove("drp-day--endpoint", "drp-day--inrange");
    const tanda = drpKelasHari(btn.dataset.drpDay, dari, sampai);
    if (tanda) btn.classList.add(tanda);
  });
}

/* Bulan `iso` sudah terlihat di kalender? Selisihnya dalam bulan dari
   bulan pertama yang tampil; bulan kedua dihitung hanya bila memang
   ditampilkan (di layar sempit disembunyikan lewat CSS). */
function drpTerlihat(iso, tahunLihat, bulanLihat, duaBulan) {
  const dt = parseLocalDate(iso);
  if (!dt) return true;
  const selisih = (dt.getFullYear() - tahunLihat) * 12 + dt.getMonth() - bulanLihat;
  return selisih === 0 || (duaBulan && selisih === 1);
}

/* Rentang siap pakai. Dihitung SAAT diklik, bukan saat halaman dimuat:
   halaman yang dibiarkan terbuka melewati tengah malam tetap
   menghasilkan "hari ini" yang benar. */
const RENTANG_PINTAS = {
  mingguIni: () => {
    const kini = new Date();
    const senin = kini.getDate() - ((kini.getDay() + 6) % 7);
    return [drpIsoOf(kini.getFullYear(), kini.getMonth(), senin), drpIsoOf(kini.getFullYear(), kini.getMonth(), senin + 6)];
  },
  bulanIni: () => {
    const kini = new Date();
    return [drpIsoOf(kini.getFullYear(), kini.getMonth(), 1), drpIsoOf(kini.getFullYear(), kini.getMonth() + 1, 0)];
  },
  bulanLalu: () => {
    const kini = new Date();
    return [drpIsoOf(kini.getFullYear(), kini.getMonth() - 1, 1), drpIsoOf(kini.getFullYear(), kini.getMonth(), 0)];
  },
  // Jatuh tempo bulan depan: tagihan yang sebentar lagi harus dibayar
  bulanDepan: () => {
    const kini = new Date();
    return [drpIsoOf(kini.getFullYear(), kini.getMonth() + 1, 1), drpIsoOf(kini.getFullYear(), kini.getMonth() + 2, 0)];
  },
  tahunIni: () => {
    const y = new Date().getFullYear();
    return [drpIsoOf(y, 0, 1), drpIsoOf(y, 11, 31)];
  },
};
// Jalan pintas saringan Pengajuan Dana (riwayat, Summary, Export Excel)
const RENTANG_PINTAS_DANA = [
  { label: () => t("u.minggu.ini"), rentang: RENTANG_PINTAS.mingguIni },
  { label: () => t("u.bulan.ini"), rentang: RENTANG_PINTAS.bulanIni },
  { label: () => t("u.bulan.lalu"), rentang: RENTANG_PINTAS.bulanLalu },
  { label: () => tt("Bulan Depan", "Next Month"), rentang: RENTANG_PINTAS.bulanDepan },
  { label: () => t("u.tahun.ini"), rentang: RENTANG_PINTAS.tahunIni },
];

/* Memasang pemilih di `akar`. opsi:
     pintas   [{ label(), rentang() -> [dari, sampai] }], langsung berlaku
     jenis    () -> [[nilai, teks], ...] tanggal yang bisa disaring; yang
              pertama = bawaannya. Kosong: tanggalnya hanya satu macam
     awal     [dari, sampai, jenis]
     onApply  (dari, sampai, jenis), tiap kali saringannya berubah
   Kembali: ambil() -> [dari, sampai, jenis], setel(...) tanpa memanggil
   onApply, gambar() (bahasa / nama jenisnya berganti), lepas(). */
function buatRentangTanggal(akar, opsi) {
  const { pintas = [], jenis: pilihanJenis, awal = [], onApply = () => {} } = opsi;
  const daftarJenis = pilihanJenis || (() => []);
  const jenisBawaan = pilihanJenis ? pilihanJenis()[0][0] : "";
  const urut = (a, b) => (a && b && a > b ? [b, a] : [a, b]);
  let [dari = "", sampai = "", jenis = jenisBawaan] = awal; // yang berlaku
  let tDari = "", tSampai = ""; // yang sedang dipilih di panel
  let lihatTahun = 0, lihatBulan = 0;

  akar.classList.add("date-range-picker");
  akar.innerHTML = `
    <button type="button" class="date-range-trigger" aria-haspopup="true" aria-expanded="false" data-rt="pemicu">
      <span class="date-range-trigger-icon"><i class="bi bi-calendar3" aria-hidden="true"></i></span>
      <span class="date-range-trigger-teks" data-rt="teks"></span>
      <i class="bi bi-chevron-down date-range-trigger-caret" aria-hidden="true"></i>
    </button>
    <button type="button" class="date-range-clear" data-rt="hapus" hidden><i class="bi bi-x-lg" aria-hidden="true"></i></button>
    <div class="drp-popover d-none" data-rt="popover">
      ${pintas.length ? `<div class="drp-quick-row">${pintas.map((p, i) => `<button type="button" class="quick-date-btn" data-rt-pintas="${i}"></button>`).join("")}</div>` : ""}
      <div class="drp-typed" role="group" data-rt="ketik">
        <label class="drp-typed-field"><span data-rt="labelDari"></span>
          <input type="date" class="drp-typed-input" data-rt="isiDari" data-kotak-tanggal-tanpa-ikon></label>
        <span class="drp-typed-sep" aria-hidden="true">–</span>
        <label class="drp-typed-field"><span data-rt="labelSampai"></span>
          <input type="date" class="drp-typed-input" data-rt="isiSampai" data-kotak-tanggal-tanpa-ikon></label>
      </div>
      <div class="drp-header">
        <button type="button" class="drp-nav" data-rt="mundur"><i class="bi bi-chevron-left" aria-hidden="true"></i></button>
        <div class="drp-months">
          <div class="drp-month-label" data-rt="label0"></div>
          <div class="drp-month-label drp-month-label--second" data-rt="label1"></div>
        </div>
        <button type="button" class="drp-nav" data-rt="maju"><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
      </div>
      <div class="drp-grids" data-rt="grids">
        <div class="drp-grid" data-rt="grid0"></div>
        <div class="drp-grid drp-grid--second" data-rt="grid1"></div>
      </div>
      <div class="drp-footer">
        ${pilihanJenis ? '<select class="control-select drp-jenis" data-rt="jenis"></select>' : ""}
        <button type="button" class="drp-reset" data-rt="reset">Reset</button>
        <button type="button" class="btn-primary-navy drp-apply" data-rt="terapkan"></button>
      </div>
    </div>`;
  /* Pengamat DOM baru mengubah kotak <input type="date"> sesudah kode
     ini selesai; yang dibutuhkan di bawah (nilai ISO, peristiwa
     rapi-rapi) harus sudah ada sekarang. */
  pasangSemuaKotakTanggal(akar);

  const el = {};
  akar.querySelectorAll("[data-rt]").forEach((x) => (el[x.dataset.rt] = x));
  const kotakJenis = el.jenis;
  const terbuka = () => !el.popover.classList.contains("d-none");

  /* Teks tetap panel ini ditulis ulang TIAP kali digambar: pemilihnya hidup
     selama halaman terbuka, dan bahasa bisa diganti di tengahnya. */
  function tulisTeksTetap() {
    akar.querySelectorAll("[data-rt-pintas]").forEach((btn) => (btn.textContent = pintas[+btn.dataset.rtPintas].label()));
    el.terapkan.textContent = tt("Terapkan", "Apply");
    el.labelDari.textContent = tt("Dari", "From");
    el.labelSampai.textContent = tt("Sampai", "To");
    el.ketik.setAttribute("aria-label", tt("Ketik tanggal rentang", "Type the date range"));
    el.isiDari.setAttribute("aria-label", tt("Tanggal awal", "Start date"));
    el.isiSampai.setAttribute("aria-label", tt("Tanggal akhir", "End date"));
    el.mundur.setAttribute("aria-label", tt("Bulan sebelumnya", "Previous month"));
    el.maju.setAttribute("aria-label", tt("Bulan berikutnya", "Next month"));
    el.hapus.title = tt("Hapus rentang tanggal", "Clear date range");
    el.hapus.setAttribute("aria-label", el.hapus.title);
    if (!kotakJenis) return;
    const isi = daftarJenis().map(([nilai, teks]) => `<option value="${nilai}">${escapeHtml(teks)}</option>`).join("");
    if (kotakJenis.dataset.isi !== isi) {
      kotakJenis.innerHTML = isi;
      kotakJenis.dataset.isi = isi;
    }
    kotakJenis.setAttribute("aria-label", tt("Tanggal yang disaring", "Date to filter by"));
  }
  // "Jatuh Tempo: 12 – 20 Nov 2026"
  function tulisPemicu(a, b, j) {
    const nama = (daftarJenis().find(([nilai]) => nilai === j) || [])[1];
    el.teks.textContent = (nama && (a || b) ? `${nama}: ` : "") + drpTeksRentang(a, b);
    el.pemicu.setAttribute("aria-label", el.teks.textContent); // di papan ponsel tinggal ikonnya
  }
  const pratinjau = () => tulisPemicu(tDari, tSampai, kotakJenis && kotakJenis.value);
  function gambarPemicu() {
    tulisTeksTetap();
    if (kotakJenis) kotakJenis.value = jenis;
    tulisPemicu(dari, sampai, jenis);
    el.pemicu.classList.toggle("has-value", !!dari);
    el.hapus.hidden = !dari;
    // Jalan pintas yang cocok dengan rentang yang berlaku ikut menyala
    akar.querySelectorAll("[data-rt-pintas]").forEach((btn) => {
      const [a, b] = pintas[+btn.dataset.rtPintas].rentang();
      btn.classList.toggle("is-active", a === dari && b === sampai);
    });
  }
  function gambarKalender() {
    const nama = (m) => `${bulanPanjang(m)} ${lihatTahun + Math.floor(m / 12)}`;
    el.label0.textContent = nama(lihatBulan);
    el.label1.textContent = nama(lihatBulan + 1);
    el.grid0.innerHTML = drpMonthGridHtml(lihatTahun, lihatBulan, tDari, tSampai);
    el.grid1.innerHTML = drpMonthGridHtml(lihatTahun, lihatBulan + 1, tDari, tSampai);
    sinkronKotak();
    if (terbuka()) posisikan();
  }
  // Kotak ketik Dari/Sampai & pemicunya mengikuti rentang yang sedang dipilih (tanpa menembakkan peristiwa)
  function sinkronKotak() {
    el.isiDari.value = tDari;
    el.isiSampai.value = tSampai;
    pratinjau();
  }

  /* PANEL MENGAMBANG (position: fixed), tidak terpotong wadah mana pun di
     atasnya. Di bawah pemicunya; di atasnya kalau di sana lebih lega. Selalu
     utuh di dalam layar: Reset & Terapkan tidak pernah di luar jangkauan,
     juga di ponsel yang bagian bawahnya terpakai menu. */
  const JARAK = 8;
  function posisikan() {
    const menu = akar.closest(".modal") ? null : document.querySelector(".nav-bawah");
    const dasar = menu && menu.offsetHeight ? menu.getBoundingClientRect().top : innerHeight;
    const r = el.pemicu.getBoundingClientRect();
    const { offsetWidth: lebar, offsetHeight: tinggi } = el.popover;
    const diBawah = r.bottom + JARAK + tinggi <= dasar || r.top <= dasar - r.bottom;
    const atas = diBawah ? r.bottom + JARAK : r.top - JARAK - tinggi;
    el.popover.style.left = Math.max(JARAK, Math.min(r.left, document.documentElement.clientWidth - lebar - JARAK)) + "px";
    el.popover.style.top = Math.max(JARAK, Math.min(atas, dasar - JARAK - tinggi)) + "px";
  }

  function buka() {
    gambarPemicu();
    [tDari, tSampai] = [dari, sampai];
    const acuan = parseLocalDate(dari) || new Date();
    [lihatTahun, lihatBulan] = [acuan.getFullYear(), acuan.getMonth()];
    gambarKalender();
    el.popover.classList.remove("d-none");
    posisikan();
    // capture: gulir di wadah mana pun (bukan cuma halaman) ikut dihitung
    addEventListener("scroll", posisikan, true);
    addEventListener("resize", posisikan);
    document.addEventListener("click", diLuar);
    document.addEventListener("keydown", tombolEsc, true);
    el.pemicu.setAttribute("aria-expanded", "true");
    el.pemicu.classList.add("is-open");
  }
  function lepas() {
    removeEventListener("scroll", posisikan, true);
    removeEventListener("resize", posisikan);
    document.removeEventListener("click", diLuar);
    document.removeEventListener("keydown", tombolEsc, true);
  }
  function tutup() {
    lepas();
    if (el.popover.contains(document.activeElement)) el.pemicu.focus();
    el.popover.classList.add("d-none");
    el.pemicu.setAttribute("aria-expanded", "false");
    el.pemicu.classList.remove("is-open");
    gambarPemicu();
  }
  const diLuar = (e) => akar.contains(e.target) || tutup();
  // Fase tangkap: Esc menutup panelnya saja, bukan juga dialog yang memuatnya
  function tombolEsc(e) {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    tutup();
  }
  function terapkan(a, b, j) {
    // Satu tanggal saja (di kotak mana pun) = rentang sehari
    [dari, sampai] = urut(a || b, b || a);
    jenis = j;
    tutup();
    onApply(dari, sampai, jenis);
  }
  const terapkanPilihan = () => terapkan(tDari, tSampai, kotakJenis ? kotakJenis.value : "");

  el.pemicu.addEventListener("click", () => (terbuka() ? tutup() : buka()));
  el.hapus.addEventListener("click", () => terapkan("", "", jenis));
  el.reset.addEventListener("click", () => terapkan("", "", jenisBawaan));
  el.terapkan.addEventListener("click", terapkanPilihan);
  if (kotakJenis) kotakJenis.addEventListener("change", pratinjau);
  /* Klik pertama = awal, klik kedua = akhir (diurutkan sendiri), klik
     berikutnya mulai lagi dari nol.

     KRUSIAL: gambarKalender() mengganti tombol yang baru diklik. Kalau
     kliknya sampai ke `document`, diLuar() mengira klik itu di luar panel
     (tombolnya sudah lepas dari halaman) dan menutupnya -- karena itu klik
     di kalender berhenti di sini. */
  el.grids.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-drp-day]");
    if (!btn) return;
    e.stopPropagation();
    const iso = btn.dataset.drpDay;
    [tDari, tSampai] = !tDari || tSampai ? [iso, ""] : urut(tDari, iso);
    gambarKalender();
  });
  const pindahBulan = (n) => () => {
    lihatBulan += n;
    gambarKalender();
  };
  el.mundur.addEventListener("click", pindahBulan(-1));
  el.maju.addEventListener("click", pindahBulan(1));
  /* KOTAK KETIK DARI / SAMPAI: format apa pun, dirapikan js/ui/date-input.js;
     yang sampai ke sini hanya `change` yang sudah rapi. Bulan yang belum
     terlihat dibuka; yang sudah terlihat hanya diwarnai ulang. */
  function kotakBerubah(e) {
    const diketik = e.target.value;
    [tDari, tSampai] = urut(el.isiDari.value, el.isiSampai.value);
    if (diketik && !drpTerlihat(diketik, lihatTahun, lihatBulan, getComputedStyle(el.grid1).display !== "none")) {
      const dt = parseLocalDate(diketik);
      [lihatTahun, lihatBulan] = [dt.getFullYear(), dt.getMonth()];
      return gambarKalender();
    }
    drpWarnaiUlang(el.grid0, tDari, tSampai);
    drpWarnaiUlang(el.grid1, tDari, tSampai);
    sinkronKotak();
  }
  // Enter di "Dari" pindah ke "Sampai"; Enter di "Sampai" menerapkan
  function kotakTombol(e) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (e.target === el.isiDari) el.isiSampai.focus();
    else terapkanPilihan();
  }
  [el.isiDari, el.isiSampai].forEach((kotak) => {
    kotak.addEventListener("change", kotakBerubah);
    kotak.addEventListener("keydown", kotakTombol);
  });
  akar.querySelectorAll("[data-rt-pintas]").forEach((btn) =>
    btn.addEventListener("click", () => terapkan(...pintas[+btn.dataset.rtPintas].rentang(), kotakJenis ? kotakJenis.value : "")),
  );

  gambarPemicu();
  return {
    ambil: () => [dari, sampai, jenis],
    setel: (a, b, j) => {
      [dari, sampai] = urut(a || "", b || "");
      if (j) jenis = j;
      gambarPemicu();
    },
    gambar: () => terbuka() || gambarPemicu(),
    lepas,
  };
}
