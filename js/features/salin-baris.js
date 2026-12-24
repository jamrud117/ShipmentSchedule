"use strict";

/* ==================================================================
   SALIN BARIS KE SEMUA BARIS DI BAWAHNYA -- semua daftar berinput banyak

   Daftar Barang form jadwal sudah punya "Samakan ke Bawah"
   (item-samakan.js). Berkas ini membawanya ke SEMUA daftar isian lain
   dengan tombol, menu, pintasan & bilah Urungkan yang sama:

     tombol ⤓ di tiap baris (kecuali yang terakhir) -> menu: Seluruh
     Baris, atau satu isian saja (hanya yang memang berbeda di bawahnya);
     Ctrl/⌘+D di sebuah kotak = isian itu ke semua baris di bawahnya;
     Ctrl/⌘+Shift+D = seluruh barisnya; Ctrl/⌘+Z = Urungkan.

   Satu daftar = satu entri SALIN_DAFTAR; menambah daftar baru cukup
   menambah entrinya:
     wadah   elemen pembungkus barisnya (tetap ada; isinya boleh digambar ulang)
     baris   satu baris;  isian  kotak-kotaknya
     kunci   nama kolom sebuah kotak: kunci dataset, atau fungsi(el)
     tempat  (opsional) deret tombol yang sudah ada di baris; tanpa ini
             tombolnya berbagi lajur dengan tombol hapus (.baris-aksi)
     grup    (opsional) baris hanya disalin di dalam elemen ini (PI, LS, ...)
     batas   (opsional) baris pemisah: penyalinan berhenti di sana
             (rincian biaya per invoice / debit note)
     label   (opsional) nama kolom yang tidak punya data-label
     unik    (opsional) (baris, kolom) => true: isian yang harus berbeda
             di tiap baris (nomor invoice, nomor aju) -- tidak pernah disalin
     cocok   (opsional) (baris sumber, baris tujuan) => boolean
     terap   (opsional) menulis sekaligus ke data modulnya, untuk tabel
             yang digambar ulang tiap isian berubah: [{ i, k, v }]
     amati   (opsional) elemen yang isinya digambar ulang, bila bukan wadahnya

   ATURAN: isian yang KOSONG tidak menimpa apa pun; kotak terkunci di
   baris tujuan dilewati; hanya baris yang tampil (saringan Cari baris)
   yang berubah. Tanpa `terap`, nilainya ditulis ke kotaknya lalu `input` &
   `change` dipicu -- sama persis dengan mengetiknya sendiri di tiap baris:
   hitungan, format angka & isian ikutan modulnya berjalan apa adanya.
================================================================== */
const SALIN_DAFTAR = [
  // Nomor Dokumen: Surat Jalan, PR, PO, Pengajuan Dana (+ review invoice)
  { wadah: "#doLinesBody", baris: "[data-dl]", isian: "[data-dl-f]", kunci: "dlF", label: { nama: () => t("f.nama.barang") } },
  { wadah: "#poPrBody", baris: "[data-pl]", isian: "[data-pl-f]", kunci: "plF" },
  { wadah: "#poPoBody", baris: "[data-pl]", isian: "[data-pl-f]", kunci: "plF" },
  {
    wadah: "#fundLinesBody", baris: "[data-fl]", isian: "[data-fl-f]", kunci: "flF", batas: ".fl-grup",
    label: { desc: () => t("f.uraian"), amount: () => t("f.nilai"), discType: () => tt("Jenis Diskon", "Discount Type"), mobil: () => tt("Tipe Mobil", "Truck Type"), rit: () => tt("Jumlah Rit", "Trips") },
    // Pos biaya hanya ke pos biaya, diskon hanya ke diskon
    cocok: (dari, ke) => dari.classList.contains("fl-row-diskon") === ke.classList.contains("fl-row-diskon"),
    terap: (ubah) => fundSalinTerapkan(ubah),
  },
  { wadah: "#fundDokList", baris: "[data-fd]", isian: "[data-fd-f]", kunci: "fdF", label: { nomor: () => tt("Nomor", "Number"), tanggal: () => tt("Tanggal", "Date") } },
  // Tombolnya ikut digambar drRincianHtml (tabelnya dibuat ulang tiap langkah review)
  { wadah: "#drRincian", baris: "[data-dr-baris]", isian: "[data-dr-l]", kunci: "drL", label: { desc: () => t("f.uraian"), amount: () => t("f.nilai"), ppnRate: () => "PPN", mobil: () => tt("Tipe Mobil", "Truck Type"), rit: () => tt("Jumlah Rit", "Trips") } },
  {
    wadah: "#poNoList", baris: ".po-row", isian: "input", kunci: (el) => (el.matches('[data-dn="poDate"], [data-po-tgl-extra]') ? "tanggal" : "nomor"),
    label: { nomor: () => "PO No.", tanggal: () => tt("Tanggal PO", "PO Date") },
  },
  {
    wadah: "#vehicleList", baris: ".veh-baris", isian: "input", kunci: (el) => (el.matches('[data-dn="receivedBy"], [data-veh-sopir]') ? "sopir" : "nopol"),
    label: { nopol: () => t("f.no.kendaraan"), sopir: () => tt("Sopir", "Driver") },
  },
  // Surat Bea Cukai: invoice, fungsi barang, barang Temporary Export, keterangan foto
  { wadah: "#suratInvoiceList", baris: "[data-si]", isian: "[data-si-f]", kunci: "siF", label: { nomor: () => tt("No. Invoice", "Invoice No."), tanggal: () => tt("Tanggal Invoice", "Invoice Date") } },
  { wadah: "#suratBarangBody", baris: "[data-sb]", isian: "[data-sb-f]", kunci: "sbF", label: { nama: () => t("f.nama.barang"), hs: () => "HS Code" } },
  { wadah: "#suratTempBody", baris: "[data-st]", isian: "[data-st-f]", kunci: "stF", label: { nama: () => t("f.nama.barang") } },
  { wadah: "#suratLampiranList", baris: "[data-sl]", isian: "[data-sl-f]", kunci: "slF", tempat: ".sl-aksi", label: { ket: () => t("f.keterangan") } },
  // Form jadwal: invoice & packing list, dokumen pelengkap, terminal transit
  {
    wadah: "#invoiceDaftar", amati: "#invoiceLainIsi", baris: ".inv-baris", isian: "[data-inv-k]", kunci: "invK", tempat: ".inv-info",
    unik: (tr, k) => k === "nomor" || k === "pl",
  },
  {
    wadah: "#dokPelengkapIsi", grup: "[data-dp]", baris: ".dp-baris", isian: "[data-dp-k]", kunci: "dpK",
    // Barang menunjuk PI-nya lewat nomornya (item.piNomor)
    unik: (tr, k) => k === "nomor" && !!tr.closest('[data-dp="pi"]'),
    label: { kode: () => tt("Kode Dokumen", "Document Code"), nomor: () => tt("Nomor", "Number"), tanggal: () => tt("Tanggal", "Date") },
  },
  { wadah: "#routeStopsBody", baris: ".route-stop-card", isian: "[data-f]", kunci: "f", tempat: ".route-stop-actions" },
  // Banding Quotation: rincian invoice yang diunggah / diketik
  { wadah: "#bqRincian", grup: ".bq-dok", baris: "[data-bq-baris]", isian: "[data-bq-f]", kunci: "bqF", label: { desc: () => t("f.uraian") } },
  // Hitung Biaya: ukuran per kemasan
  { wadah: "#hbKemasan", baris: "[data-hb-kemasan]", isian: "[data-hb-k]", kunci: "hbK" },
  // Berat per box (Name Plate): seluruh tabelnya digambar ulang tiap ditulis
  { wadah: "#npTabel", baris: "[data-np-baris]", isian: ".np-in", kunci: "npK", tempat: ".np-c-no", terap: (ubah) => npSalinTerapkan(ubah) },
  // Realisasi Masterlist: PIB & baris yang direalisasikan (pilihan barisnya sendiri harus berbeda-beda)
  {
    wadah: "#mstPib", baris: "[data-mst-pib]", isian: "input", kunci: (el) => (el.hasAttribute("data-mst-pib-aju") ? "aju" : "tanggal"),
    unik: (tr, k) => k === "aju",
    label: { aju: () => tt("Nomor Aju PIB", "PIB Aju Number"), tanggal: () => tt("Tanggal PIB", "PIB Date") },
  },
  {
    wadah: "#mstPilih", baris: "[data-mst-pilih]", isian: "[data-mst-pilih-qty], [data-mst-pilih-nilai]", kunci: (el) => (el.hasAttribute("data-mst-pilih-qty") ? "qty" : "nilai"),
    label: { qty: () => tt("Jumlah", "Quantity"), nilai: () => tt("Nilai Invoice", "Invoice Value") },
  },
];

/* ---------------- membaca daftarnya ---------------- */

const salinSemuaBaris = (d) => $$(`${d.wadah} ${d.baris}`);
const salinBisaDiisi = (el) => !el.readOnly && !el.matches(":disabled");
const salinKunci = (d, el) => (typeof d.kunci === "function" ? d.kunci(el) : el.dataset[d.kunci]) || "";

// Kotak-kotak satu baris: kolom -> elemennya
function salinIsian(d, tr) {
  const peta = new Map();
  if (tr) {
    tr.querySelectorAll(d.isian).forEach((el) => {
      const k = salinKunci(d, el);
      if (k && !peta.has(k)) peta.set(k, el);
    });
  }
  return peta;
}

/* Baris-baris sekelompok, urut: [[tr, ...], ...]. Baris yang disembunyikan
   (saringan) tidak ikut. */
function salinKelompok(d) {
  const hasil = [];
  $$(d.grup ? `${d.wadah} ${d.grup}` : d.wadah).forEach((g) => {
    let kini = [];
    hasil.push(kini);
    g.querySelectorAll(d.batas ? `${d.baris}, ${d.batas}` : d.baris).forEach((el) => {
      if (d.batas && el.matches(d.batas)) hasil.push((kini = []));
      else if (!el.hidden) kini.push(el);
    });
  });
  return hasil.filter((x) => x.length);
}

function salinLabel(d, k, el) {
  if (d.label && d.label[k]) return d.label[k]();
  const sel = el.closest("[data-label]");
  if (sel && sel.dataset.label) return sel.dataset.label;
  const label = el.labels && el.labels[0];
  // "Tanggal Invoice 2" -> "Tanggal Invoice": nomor barisnya bukan nama kolomnya
  return ((label && label.textContent) || el.getAttribute("aria-label") || k).trim().replace(/\s+\d+$/, "");
}

function salinTampil(el) {
  if (el.tagName === "SELECT") return el.selectedOptions.length ? el.selectedOptions[0].textContent.trim() : "";
  return tanggalIsoSah(el.value) ? fmtDate(el.value) : String(el.value).trim();
}

/* Yang akan berubah bila isian `kolom` (tanpa kolom = seluruh baris) `tr`
   disalin ke baris-baris di bawahnya: { butir: [{ k, label, nilai, v, tuju }], dari, n } */
function salinRencana(d, tr, kolom) {
  const kelompok = salinKelompok(d).find((x) => x.includes(tr)) || [tr];
  const dari = kelompok.indexOf(tr);
  const bawah = kelompok.slice(dari + 1).filter((x) => !d.cocok || d.cocok(tr, x)).map((x) => [x, salinIsian(d, x)]);
  const butir = [];
  salinIsian(d, tr).forEach((el, k) => {
    const v = el.value;
    if ((kolom && k !== kolom) || !String(v).trim() || (d.unik && d.unik(tr, k))) return;
    const tuju = bawah
      .filter(([, isian]) => {
        const ke = isian.get(k);
        return ke && salinBisaDiisi(ke) && ke.value !== v && (ke.tagName !== "SELECT" || [...ke.options].some((o) => o.value === v));
      })
      .map(([x]) => x);
    if (tuju.length) butir.push({ k, label: salinLabel(d, k, el), nilai: salinTampil(el), v, tuju });
  });
  return { butir, dari, n: kelompok.length };
}

/* ---------------- menulis & mengurungkan ---------------- */

/* ubah: [{ i, k, v }] -- i = nomor baris di seluruh daftar (termasuk yang
   tersaring). Barisnya dicari ulang tiap kali: modulnya boleh menggambar
   ulang daftar di tengah jalan. */
function salinTulis(d, ubah) {
  if (d.terap) {
    d.terap(ubah);
    return;
  }
  ubah.forEach(({ i, k, v }) => {
    const el = salinIsian(d, salinSemuaBaris(d)[i]).get(k);
    if (!el || el.value === v) return;
    el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    if (el.isConnected) el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

// Isi kotak-kotak `ubah` seperti tertulis sekarang (null = kotaknya tidak ada lagi)
function salinNilaiKini(d, ubah) {
  const semua = salinSemuaBaris(d);
  return ubah.map((c) => {
    const el = salinIsian(d, semua[c.i]).get(c.k);
    return el ? el.value : null;
  });
}

// Kotak yang baru berubah berkedip (.is-disamakan, components.css)
function salinSorot(d, ubah) {
  const semua = salinSemuaBaris(d);
  ubah.forEach(({ i, k }) => {
    const el = salinIsian(d, semua[i]).get(k);
    if (el) el.classList.add("is-disamakan");
  });
}
document.addEventListener("animationend", (e) => {
  if (e.animationName === "samakan-sorot") e.target.classList.remove("is-disamakan");
});

function salinPeringatan(teks) {
  urungSamakan = null;
  tampilkanBilahUrung("peringatan", teks);
}

/* Menyalin sekarang. `kolom` kosong = seluruh baris. Hasil: jumlah kotak
   yang berubah. */
function salinBarisKeBawah(d, tr, kolom) {
  const asal = salinSemuaBaris(d).indexOf(tr);
  const awal = salinRencana(d, tr, kolom);
  const sumber = barisSumberSamakan(awal.dari);
  const rentang = rentangSamakan(awal.n, awal.dari);
  if (awal.dari >= awal.n - 1) {
    salinPeringatan(awal.n < 2 ? tt("Baru ada satu baris, jadi tidak ada baris di bawahnya.", "There is only one row, so there is nothing below it.")
      : tt(`Baris ${awal.n} adalah baris terakhir, jadi tidak ada baris di bawahnya.`, `Row ${awal.n} is the last row, so there is nothing below it.`));
    return 0;
  }
  if (!awal.butir.length) {
    const el = kolom && salinIsian(d, tr).get(kolom);
    const label = el && salinLabel(d, kolom, el);
    salinPeringatan(el && d.unik && d.unik(tr, kolom) ? tt(`${label} berbeda di tiap baris, jadi tidak disalin.`, `${label} differs on every row, so it is not copied.`)
      : el && !String(el.value).trim() ? tt(`${label} ${sumber} masih kosong.`, `${label} in ${sumber} is still empty.`)
        : tt(`${rentang} sudah sama dengan ${sumber}.`, `${rentang} already match ${sumber}.`));
    return 0;
  }
  const aktif = document.activeElement;
  const fokusK = aktif && tr.contains(aktif) && aktif.matches(d.isian) ? salinKunci(d, aktif) : "";
  /* Dua putaran: isian yang baru terbuka karena isian lain (tarif PPh sesudah
     status PTKP) ikut disalin di putaran kedua. */
  const ubah = [];
  for (let r = awal, putaran = 0; putaran < 2 && r.butir.length; putaran++) {
    const semua = salinSemuaBaris(d);
    const kini = r.butir.flatMap((b) => b.tuju.map((x) => ({ i: semua.indexOf(x), k: b.k, v: b.v, lama: salinIsian(d, x).get(b.k).value })));
    salinTulis(d, kini);
    ubah.push(...kini);
    r = salinRencana(d, salinSemuaBaris(d)[asal], kolom);
  }
  // Yang benar-benar tertulis: modulnya bisa membakukan nilainya ("1000" -> "1,000")
  salinNilaiKini(d, ubah).forEach((v, n) => (ubah[n].baru = v));
  salinSorot(d, ubah);
  if (fokusK) fokuskan(salinIsian(d, salinSemuaBaris(d)[asal]).get(fokusK), { tanpaGulir: true });
  const label = kolom ? awal.butir[0].label : labelSeluruhBaris(awal.dari);
  const modal = !!document.querySelector(`.modal ${d.wadah}`);
  const jumlahBaris = salinSemuaBaris(d).length;
  urungSamakan = { modal, urungkan: () => salinUrungkan(d, ubah, jumlahBaris, label) };
  samakanUrungEl.classList.toggle("is-di-modal", modal);
  tampilkanBilahUrung("urung", tt(`${label} disalin ke ${rentang}.`, `${label} copied to ${rentang}.`));
  return ubah.length;
}

/* Isian lama tiap kotak kembali. Kotak yang sudah diubah lagi dilewati;
   baris yang bertambah / berkurang = letaknya tidak bisa dipastikan. */
function salinUrungkan(d, ubah, jumlahBaris, label) {
  const kini = salinNilaiKini(d, ubah);
  const kembali = salinSemuaBaris(d).length === jumlahBaris ? ubah.filter((c, i) => c.baru != null && kini[i] === c.baru) : [];
  if (!kembali.length) {
    salinPeringatan(tt("Tidak bisa dikembalikan, karena barisnya sudah diubah, ditambah, atau dihapus.", "This can't be undone, because the rows were changed, added or removed."));
    return;
  }
  salinTulis(d, kembali.map((c) => ({ i: c.i, k: c.k, v: c.lama })).reverse());
  salinSorot(d, kembali);
  const n = new Set(kembali.map((c) => c.i)).size;
  tampilkanBilahUrung("kabar", tt(`${label} dikembalikan di ${n} baris.`, `${label} restored in ${n} ${n === 1 ? "row" : "rows"}.`));
}

/* ---------------- tombol di tiap baris ---------------- */

/* Lajur tombol sebuah baris: [ ⤓ ][ x ] -- tombol hapusnya dibungkus di
   tempatnya; baris tanpa tombol hapus (baris pertama nomor PO, mobil)
   mendapat lajur yang sama, supaya semua barisnya tetap lurus. */
function salinLajur(tr) {
  let lajur = tr.querySelector(".baris-aksi");
  if (lajur) return lajur;
  lajur = document.createElement("span");
  lajur.className = "baris-aksi";
  const hapus = tr.querySelector(".rm-row, .dp-hapus");
  if (hapus) {
    hapus.replaceWith(lajur);
    lajur.appendChild(hapus);
  } else (tr.querySelector(".fl-act, .sb-aksi") || tr).appendChild(lajur);
  return lajur;
}

/* Dipanggil tiap daftarnya digambar ulang: baris yang masih punya baris di
   bawahnya mendapat tombol, yang terakhir tidak. .ada-salin = lajur
   tombolnya melebar di semua baris (--lajur-aksi, components.css). */
function salinPasangTombol(d) {
  const banyak = new Set();
  salinKelompok(d).forEach((kelompok) => {
    const bisa = kelompok.length > 1 && [...salinIsian(d, kelompok[0]).values()].some(salinBisaDiisi);
    if (bisa) banyak.add(kelompok[0].closest(d.grup || "table") || document.querySelector(d.wadah));
    kelompok.forEach((tr, i) => {
      const tombol = tr.querySelector("[data-salin-baris]");
      if (!bisa || i === kelompok.length - 1) {
        if (tombol) tombol.remove();
        if (bisa && !d.tempat) salinLajur(tr);
      } else if (!tombol) (d.tempat ? tr.querySelector(d.tempat) : salinLajur(tr)).insertAdjacentHTML("beforeend", tombolSalinHtml());
    });
  });
  const wadah = document.querySelector(d.wadah);
  (d.grup ? $$(`${d.wadah} ${d.grup}`) : [wadah.closest("table") || wadah.querySelector("table") || wadah]).forEach((el) => el.classList.toggle("ada-salin", banyak.has(el)));
}

/* ---------------- menu ---------------- */

/* SATU menu untuk semua daftar, dipasang di atas tombol yang ditekan. Di
   dalam pop-up ia menjadi anak pop-upnya: penahan fokus Bootstrap merebut
   fokus dari apa pun di luarnya. */
let salinMenuEl = null;
let salinMenuAktif = null; // { tombol, d, tr } -- Daftar Barang: { tombol, barang: true }
const salinJangkar = () => salinMenuEl && salinMenuEl.querySelector(".salin-menu-jangkar");

function salinMenuBuat() {
  salinMenuEl = document.createElement("div");
  salinMenuEl.className = "dropdown salin-menu";
  salinMenuEl.innerHTML =
    `<button type="button" class="salin-menu-jangkar" data-bs-toggle="dropdown" data-bs-popper-config='{"strategy":"fixed"}' tabindex="-1" aria-hidden="true"></button><ul class="dropdown-menu dropdown-menu-end samakan-menu"></ul>`;
  salinMenuEl.addEventListener("click", salinMenuDiklik);
  salinMenuEl.addEventListener("hidden.bs.dropdown", () => {
    const { tombol } = salinMenuAktif;
    tombol.removeAttribute("aria-expanded");
    // Esc / panah: fokus Bootstrap berhenti di jangkarnya yang tak terlihat
    if (salinMenuEl.contains(document.activeElement)) fokuskan(tombol, { tanpaGulir: true });
  });
  // Menunya berposisi tetap: halaman digulir menjauh = ditutup (menggulir isi menunya sendiri tidak)
  window.addEventListener("scroll", (e) => {
    if (!salinMenuAktif || (e.target.nodeType === 1 && salinMenuEl.contains(e.target))) return;
    if (Math.abs(salinMenuAktif.tombol.getBoundingClientRect().top - parseFloat(salinMenuEl.style.top)) < 40) return;
    const menu = bootstrap.Dropdown && bootstrap.Dropdown.getInstance(salinJangkar());
    if (menu) menu.hide();
  }, { capture: true, passive: true });
}

function salinBukaMenu(tombol, isiHtml, konteks) {
  if (!salinMenuEl) salinMenuBuat();
  (tombol.closest(".modal") || document.body).appendChild(salinMenuEl);
  const r = tombol.getBoundingClientRect();
  Object.assign(salinMenuEl.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
  salinMenuEl.querySelector(".samakan-menu").innerHTML = isiHtml;
  salinMenuAktif = Object.assign({ tombol }, konteks);
  tombol.setAttribute("aria-expanded", "true");
  // Sesudah klik ini selesai: klik yang sama menutup menu yang baru terbuka
  if (bootstrap.Dropdown) setTimeout(() => bootstrap.Dropdown.getOrCreateInstance(salinJangkar()).show(), 0);
}

function salinMenuDiklik(e) {
  const a = salinMenuAktif;
  if (a.barang) return samakanMenuDiklik(e);
  const butir = e.target.closest("[data-samakan-kolom], [data-samakan-baris]");
  if (butir && a.tr.isConnected) salinBarisKeBawah(a.d, a.tr, butir.dataset.samakanKolom || "");
}

document.addEventListener("click", (e) => {
  const tombol = e.target.closest && e.target.closest("[data-salin-baris]");
  if (!tombol) return;
  // Daftar Barang form jadwal: kolom & aturannya di item-samakan.js
  const barang = tombol.closest("#itemTableBody tr[data-idx]");
  if (barang) {
    samakanBarisAktif = Number(barang.dataset.idx);
    isiMenuSamakan();
    salinBukaMenu(tombol, samakanMenuIsiEl.innerHTML, { barang: true });
    return;
  }
  const d = SALIN_DAFTAR.find((x) => tombol.closest(x.wadah));
  const tr = d && tombol.closest(d.baris);
  if (!tr) return;
  const r = salinRencana(d, tr);
  salinBukaMenu(
    tombol,
    samakanMenuHtml({
      sumber: barisSumberSamakan(r.dari),
      rentang: rentangSamakan(r.n, r.dari),
      dari: r.dari,
      butir: r.butir.map((b) => ({ kunci: b.k, label: b.label, nilai: b.nilai, baris: b.tuju.length })),
    }),
    { d, tr },
  );
});

/* Ctrl/⌘+D = isian ini ke bawah, + Shift = seluruh baris. Daftar Barang &
   Rincian Biaya menangani Ctrl+D-nya sendiri (preventDefault). */
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || !(e.ctrlKey || e.metaKey) || e.altKey || String(e.key).toLowerCase() !== "d" || !e.target.closest) return;
  const el = e.target;
  const d = SALIN_DAFTAR.find((x) => el.matches(x.isian) && el.closest(x.wadah));
  const i = d ? salinSemuaBaris(d).indexOf(el.closest(d.baris)) : -1;
  if (i < 0) return;
  e.preventDefault();
  if (!salinBisaDiisi(el)) return;
  // Ketikan & rumusnya diselesaikan dulu, seperti pindah kotak (bisa menggambar ulang daftarnya)
  const k = salinKunci(d, el);
  el.blur();
  const tr = salinSemuaBaris(d)[i];
  fokuskan(salinIsian(d, tr).get(k), { tanpaGulir: true });
  salinBarisKeBawah(d, tr, e.shiftKey ? "" : k);
});

SALIN_DAFTAR.forEach((d) => {
  const isi = document.querySelector(d.amati || d.wadah);
  if (!isi) return; // digambar belakangan, tombolnya dirakit bersama barisnya
  salinPasangTombol(d);
  new MutationObserver(() => salinPasangTombol(d)).observe(isi, { childList: true });
});

// Pindah halaman: daftar yang baru disalin tidak lagi di layar
window.addEventListener("hashchange", () => {
  if (urungSamakan && urungSamakan.urungkan) sembunyikanBilahUrung();
});
