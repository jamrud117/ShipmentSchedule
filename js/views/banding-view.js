"use strict";

/* ==================================================================
   HALAMAN BANDING QUOTATION (#/banding), tab pertamanya; tab kedua, Hitung
   Biaya (#/banding/biaya), di views/hitung-biaya-view.js

   Unggah invoice vendor (atau pilih yang sudah diinput, atau ketik) -> tiap
   tagihannya dibandingkan dengan semua vendor pada jenis transaksi & terms
   delivery yang sama. Hitungannya di features/banding-quotation.js.

   - Beberapa berkas sekaligus: dokumen satu vendor untuk BL/AWB yang sama
     (freight + storage terpisah) jadi satu; vendor / kiriman lain jadi
     pilihan tersendiri di deret atas.
   - Tanpa invoice, halaman ini daftar harga semua vendor.
   - Yang diunggah di sini hanya dibaca: tidak ada nomor yang terbit dan
     tidak ada yang tersimpan, kecuali kelompok tagihan yang dibetulkan &
     vendor yang dikecualikan (report_settings, dipakai bersama semua
     pengguna, realtime).
   - Ukuran (berat, volume, lama storage) & tipe mobil invoice lama yang
     belum tercatat bisa dilengkapi di sini -- tersimpan di Pengajuan Dana.
================================================================== */

const BQ_KUNCI_KAMUS = "banding-tagihan";
const BQ_KUNCI_KECUALI = "banding-kecuali";
const BQ_TERMS = ["EXW", "FCA", "FAS", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DPU", "DDP"];
const BQ_ATUR_AWAL = { transaksi: "", terms: "", muatan: "", tujuan: "", kelas: "auto", bulan: "12", mata: "IDR", angka: "median" };
const BQ_UKURAN_KOSONG = { terms: "", kg: 0, tagih: 0, cbm: 0, kontainer: 0, peti: "", muatan: "", hari: 0, kurs: 0 };

const bqHal = {
  tab: "banding", // "banding" | "biaya", mengikuti alamatnya
  semua: [], // kiriman per vendor dari semua invoice yang sudah diinput, tanpa vendor yang dikecualikan
  seluruh: [], // termasuk yang dikecualikan
  konteks: null, // { peta BL/AWB -> jadwal, kurs }
  tanpaKurs: 0,
  memuat: false,
  galat: "",
  dok: [], // yang diunggah / diketik: { id, payee, invoiceNo, ..., lines }
  pilihan: [], // kunci kiriman yang dipilih dari riwayat
  aktif: "", // id dokumen, atau kunci kiriman dari riwayat
  atur: Object.assign({}, BQ_ATUR_AWAL),
  dasar: {}, // tagihan -> satuan harga yang dipilih sendiri (bqSatuan)
  buka: new Set(), // tagihan yang sumbernya sedang dibuka
  lengkapi: false, // daftar ukuran yang belum tercatat sedang terbuka
  hasil: null,
  urut: 0,
};
const bqEl = (id) => document.getElementById(id);
const bqTampil = () => !!bqEl("viewBanding") && !bqEl("viewBanding").classList.contains("d-none");

// Rupiah tanpa desimal (kecuali harga satuan yang kecil), USD dua desimal
function bqAngka(n) {
  const usd = bqHal.atur.mata === "USD";
  return angkaLokal(n, "en-US", { minimumFractionDigits: usd ? 2 : 0, maximumFractionDigits: usd ? 2 : Math.abs(n) < 100 ? 1 : 0 });
}
const bqUang = (n) => `${bqHal.atur.mata === "USD" ? "USD" : "Rp"} ${bqAngka(n)}`;
function bqPersen(x) {
  const n = Math.round(x * 100);
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}%`;
}
function bqDasarTeks(dasar) {
  const [d, hari] = dasar.split("|");
  const teks = { kg: tt("per kg", "per kg"), wm: tt("per CBM (W/M)", "per CBM (W/M)"), kontainer: tt("per kontainer", "per container"), rit: tt("per rit", "per trip") }[d] || tt("per kiriman", "per shipment");
  return hari ? teks + tt(" per hari", " per day") : teks;
}
// Satuan yang masuk akal untuk tiap cara tarif; storage juga per hari
const BQ_DASAR = { udara: ["kiriman", "kg"], lcl: ["kiriman", "wm", "kg"], fcl: ["kiriman", "kontainer", "kg"], "": ["kiriman", "kg", "wm", "kontainer"] };
const BQ_DASAR_UTAMA = { udara: "kg", lcl: "wm", fcl: "kontainer" };
// Pengali harga satuannya: "395 kg", "1 W/M", "2 kontainer", "3 rit", + " × 4 hari"
function bqKaliTeks(k, b) {
  const [d, hari] = b.dasar.split("|");
  const n = angkaLokal(hari ? b.kali / k.hari : b.kali, "en-US", { maximumFractionDigits: 3 });
  const satuan = { kg: "kg", wm: "W/M", kontainer: tt("kontainer", "container(s)"), rit: tt("rit", "trip(s)") }[d];
  return `${n} ${satuan}${hari ? ` × ${bqHariAngka(k)} ${tt("hari", "days")}` : ""}`;
}
const bqNomor = (k) => k.invoice.map((x) => x.nomor).filter(Boolean).join(" + ") || tt("tanpa nomor", "no number");

/* ---------------- memuat ---------------- */

async function bqAmbilDana() {
  if (fsumBaris && Date.now() - fsumWaktu < FSUM_SEGAR_MS) return fsumBaris;
  const versi = fsumVersi;
  const baris = await fsumAmbilBersama();
  if (versi === fsumVersi) {
    fsumBaris = baris;
    fsumWaktu = Date.now();
  }
  return baris;
}

// Kelompok tagihan yang dibetulkan & vendor yang dikecualikan pengguna; gagal dimuat -> bawaan saja
async function bqMuatSetelan() {
  try {
    const { data: baris, error } = await supabaseClient.from("report_settings").select("key, value").in("key", [BQ_KUNCI_KAMUS, BQ_KUNCI_KECUALI]);
    if (error) throw error;
    const nilai = (kunci) => ((baris || []).find((b) => b.key === kunci) || {}).value || {};
    bqKamus = nilai(BQ_KUNCI_KAMUS).kamus || {};
    const vendor = nilai(BQ_KUNCI_KECUALI).vendor;
    bqKecuali = Array.isArray(vendor) ? vendor.filter((e) => e && e.nama) : BQ_KECUALI_AWAL;
    bqIngatan.clear();
  } catch (e) {
    console.error(e);
  }
}
// Diubah pengguna lain selagi halamannya terbuka (realtime.js)
async function bqSetelanBerubah() {
  if (!bqTampil()) return;
  await bqMuatSetelan();
  if (!fsumBaris) return;
  bqSusunRiwayat();
  bqGambar();
}
// Tersimpan untuk semua pengguna; false = hanya berlaku di sini
async function bqSimpanSetelan(kunci, value) {
  if (!canEdit()) return false;
  try {
    const { error } = await supabaseClient.from("report_settings").upsert({ key: kunci, value, updated_by: authState.user ? authState.user.id : null });
    if (error) throw error;
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
}

function bqSusunRiwayat() {
  const kurs = kursNdpbm(semuaKiriman());
  bqHal.konteks = { peta: bqPetaJadwal(data), kurs: (mata, tanggal) => kurs(mata, tanggal).nilai };
  const r = bqSusunKiriman(fsumBaris || [], bqHal.konteks);
  bqHal.seluruh = r.kiriman.sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));
  bqHal.semua = bqHal.seluruh.filter((k) => !bqDikecualikan(k.vendor));
  bqHal.tanpaKurs = r.tanpaKurs;
}

async function bqMuat() {
  bqHal.memuat = !bqHal.semua.length;
  bqGambar();
  try {
    await Promise.all([bqAmbilDana(), bqMuatSetelan()]);
    bqHal.galat = "";
    bqSusunRiwayat();
  } catch (e) {
    console.error(e);
    bqHal.galat = tt("Invoice yang sudah diinput gagal dimuat. Periksa koneksi internet, lalu coba lagi.", "The recorded invoices could not be loaded. Check your internet connection, then try again.");
  }
  bqHal.memuat = false;
  if (bqTampil()) bqGambar();
}

function showBandingView(tab) {
  bqHal.tab = tab;
  showPage("banding");
  window.scrollTo(0, 0);
  bqGambarTab();
  bqMuat();
  if (tab === "biaya") hbTampilkan();
}

function bqGambarTab() {
  const biaya = bqHal.tab === "biaya";
  document.querySelectorAll("[data-bq-tab]").forEach((b) => {
    const aktif = b.dataset.bqTab === bqHal.tab;
    b.classList.toggle("active", aktif);
    b.setAttribute("aria-selected", String(aktif));
    b.tabIndex = aktif ? 0 : -1;
    bqEl(b.getAttribute("aria-controls")).hidden = !aktif;
  });
  bqEl("bqJudul").textContent = biaya ? tt("Hitung Biaya Import & Export", "Import & Export Cost Calculator") : tt("Banding Quotation", "Compare Quotations");
  if (biaya) bqEl("bqSub").textContent = tt("Perkiraan biaya sebuah kiriman, dari freight sampai pajaknya", "Estimate the cost of a shipment, from freight to taxes");
}

// Pengajuan Dana berubah (realtime, docnum-view.js): salinan bersamanya sudah dipasangi barisnya
function bqDanaBerubah() {
  if (!bqTampil() || !fsumBaris) return;
  bqSusunRiwayat();
  bqGambar();
}

/* ---------------- invoice yang dibandingkan ---------------- */

/* Kiriman-kiriman yang bisa dibandingkan: { id, kiriman | null, dok: [...] }.
   Dokumen yang belum bernilai (baru mau diketik) belum punya kiriman. */
function bqDaftarSubjek() {
  const riwayat = bqHal.semua;
  const { kiriman } = bqHal.konteks ? bqSusunKiriman(bqHal.dok.map((d) => bqBarisUnggahan(d, bqHal.atur.transaksi)), bqHal.konteks) : { kiriman: [] };
  bqLengkapiStorage(kiriman, bqHal.seluruh);
  const milik = (k) => bqHal.dok.filter((d) => k.invoice.some((x) => x.id === d.id));
  const hasil = kiriman.map((k) => ({ id: milik(k)[0].id, kiriman: k, dok: milik(k) }));
  bqHal.dok.filter((d) => !hasil.some((h) => h.dok.includes(d))).forEach((d) => hasil.push({ id: d.id, kiriman: null, dok: [d] }));
  bqHal.pilihan.forEach((kunci) => {
    const k = riwayat.find((x) => x.kunci === kunci);
    if (k) hasil.push({ id: kunci, kiriman: k, dok: [] });
  });
  return hasil;
}
const bqSubjekAktif = (daftar) => daftar.find((x) => x.id === bqHal.aktif || x.dok.some((d) => d.id === bqHal.aktif)) || daftar[0] || null;

// Saringan mengikuti invoice yang dipilih: jenis transaksi, terms & muatannya
function bqPilihSubjek(id) {
  bqHal.aktif = id;
  const x = bqSubjekAktif(bqDaftarSubjek());
  const k = x && x.kiriman;
  Object.assign(bqHal.atur, { transaksi: (k && k.transaksi) || "", terms: (k && k.terms) || "", muatan: (k && /^Sea/.test(k.transaksi) && k.muatan) || "", tujuan: "", kelas: "auto" });
  bqHal.dasar = {};
  bqHal.buka.clear();
}

function bqDokumenBaru(isi) {
  const d = Object.assign({ id: `bq${++bqHal.urut}`, payee: "", invoiceNo: "", invoiceDate: todayISO(), blAwb: "", transactionType: "", customer: "", currency: "IDR", ukuran: Object.assign({}, BQ_UKURAN_KOSONG), lines: [], cocok: null, total: 0 }, isi);
  bqHal.dok.push(d);
  return d;
}

/* Berkas -> dokumen, lewat pembaca invoice Pengajuan Dana (PDF, scan / foto
   lewat OCR, Markdown). Billing DJBC bukan tagihan vendor: dilewati. */
async function bqBacaBerkas(daftar) {
  const berkas = [...(daftar || [])];
  const bisa = berkas.filter(danaBisaDibaca).slice(0, DANA_MAKS_BERKAS);
  if (!berkas.length) return;
  if (!bisa.length) {
    showToast(tt("Yang bisa dibaca hanya PDF, gambar (JPG / PNG), dan Markdown / teks.", "Only PDFs, images (JPG / PNG) and Markdown / text can be read."), "warning");
    return;
  }
  if (danaSedangMembaca) {
    showToast(tt("Berkas sebelumnya masih dibaca. Tunggu sebentar.", "The previous files are still being read. Please wait."), "info");
    return;
  }
  danaSedangMembaca = true;
  const terbaca = [];
  const catatan = [];
  try {
    const vendor = await danaDaftarVendor();
    for (let i = 0; i < bisa.length; i++) {
      const f = bisa[i];
      showToast(tt(`Membaca ${f.name}…`, `Reading ${f.name}…`), "info", { tetap: true });
      try {
        const r = await danaBacaBerkasBanyak(f, vendor, danaLaporOcr(f.name, i + 1, bisa.length));
        const tagihan = r.dokumen.filter((h) => h.jenisDokumen !== "billing" && h.lines.length);
        terbaca.push(...tagihan);
        catatan.push(...r.catatan);
        if (!tagihan.length) catatan.push(tt(`${f.name}: tidak ada tagihan vendor yang terbaca.`, `${f.name}: no vendor charges could be read.`));
      } catch (e) {
        console.error(e);
        catatan.push(tt(`${f.name} gagal dibaca.`, `${f.name} could not be read.`));
      }
    }
  } finally {
    danaSedangMembaca = false;
  }
  catatan.push(...danaSamakanBl(terbaca));
  const baru = terbaca.map((h) => bqDokumenBaru({
    payee: h.payee || "", invoiceNo: h.invoiceNo || "", invoiceDate: h.invoiceDate || todayISO(), blAwb: h.blAwb || "", transactionType: h.transactionType || "", customer: h.customer || "", currency: h.currency || "IDR",
    ukuran: Object.assign({}, h.ukuran), cocok: h.cocok, total: h.totalInvoice || 0,
    lines: h.lines.map((l) => Object.assign({}, l, { amount: typeof l.amount === "number" ? l.amount : danaAngka(l.amount) })),
  }));
  if (baru.length) {
    if (!bqHal.konteks) bqSusunRiwayat();
    bqPilihSubjek(baru[0].id);
    // Jumlah barisnya tidak sama dengan TOTAL invoice: rinciannya langsung terbuka untuk dicek
    bqEl("bqRincian").hidden = !baru.some((d) => d.cocok === false);
  }
  if (bqTampil()) bqGambar();
  const pesan = baru.length ? tt(`${baru.length} invoice dibaca. `, `${baru.length} invoice(s) read. `) : "";
  showToast(pesan + catatan.join(" ") || tt("Tidak ada invoice yang terbaca.", "No invoice could be read."), !baru.length || catatan.length ? "warning" : "success");
}

/* ---------------- menggambar: invoice ---------------- */

const BQ_STORAGE = {
  termasuk: { ikon: "bi-box-seam", teks: () => tt("Storage termasuk di invoice ini", "Storage included in this invoice") },
  terpisah: { ikon: "bi-boxes", teks: () => tt("Storage ditagih terpisah", "Storage billed separately") },
  "": { ikon: "bi-dash-circle", teks: () => tt("Tidak ada tagihan storage", "No storage charge") },
};

/* Isian ukuran menurut cara tarifnya: [isian Pengajuan Dana, label, nilai].
   Jumlah kontainer invoice yang sudah diinput mengikuti jadwalnya. */
function bqIsianUkuran(k, cara, unggahan) {
  // Perkiraan dari jadwal hanya jadi petunjuk di kotaknya: yang diketik tetap menang
  const hari = k.tagihan.has("storage") && ["storageHari", tt("Lama storage (hari)", "Storage (days)"), k.kira ? 0 : k.hari, k.kira ? tt(`Perkiraan: ${k.hari}`, `Estimate: ${k.hari}`) : ""];
  if (cara === "truk") return [];
  if (cara === "fcl") return [unggahan && ["kontainer", tt("Kontainer", "Containers"), k.kontainer], hari].filter(Boolean);
  const berat = cara === "udara" ? [tt("Berat tagih (kg)", "Chargeable (kg)"), k.tagih || k.kg] : [tt("Berat kotor (kg)", "Gross (kg)"), k.kg];
  return [["beratKg", ...berat], ["volumeCbm", "Volume (CBM)", k.cbm], hari].filter(Boolean);
}
// Yang ditagihkan dari ukurannya, atau ukuran apa yang masih perlu diisi
function bqHitunganHtml(k) {
  const { transaksi, muatan } = bqHal.atur;
  const cara = bqCara(transaksi, muatan);
  const d = BQ_DASAR_UTAMA[cara];
  if (d && bqSatuan(k, d)) return `<span class="bq-cip bq-hitungan"><i class="bi bi-calculator" aria-hidden="true"></i>${escapeHtml(tt(`Ditagih ${bqSatuanTeks(k, d)}`, `Charged on ${bqSatuanTeks(k, d)}`))}</span>`;
  const isi = {
    udara: tt("Isi beratnya, karena freight udara dihitung per kg", "Fill in the weight, because air freight is priced per kg"),
    lcl: tt("Isi volumenya, karena freight LCL dihitung per CBM", "Fill in the volume, because LCL freight is priced per CBM"),
    fcl: tt("Isi jumlah kontainernya, karena freight FCL dihitung per kontainer", "Enter the number of containers, because FCL freight is priced per container"),
  }[cara] || (/^Sea/.test(transaksi) ? tt("Pilih Muatan FCL / LCL di bawah, karena freight FCL dihitung per kontainer dan LCL per CBM", "Choose the FCL / LCL load below, because FCL freight is priced per container and LCL per CBM") : "");
  return isi && `<span class="bq-cip is-awas bq-hitungan"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i>${escapeHtml(isi)}</span>`;
}

function bqSubjekHtml(x) {
  const k = x.kiriman;
  const d = x.dok[0] || {};
  const cara = bqCara(bqHal.atur.transaksi, bqHal.atur.muatan);
  const storage = k && cara !== "truk" && BQ_STORAGE[k.storage];
  const lain = k && k.tagihan.has("storage") ? [...new Set(k.tagihan.get("storage").baris.filter((b) => !x.dok.length || !x.dok.some((y) => y.id === b.invoice.id)).map((b) => [b.vendorLain, b.invoice.nomor].filter(Boolean).join(" ")))].filter(Boolean) : [];
  const beda = x.dok.filter((y) => y.cocok === false);
  const keterangan = k ? [[cara === "truk" ? "DO" : "BL/AWB", k.blAwb], [tt("Tanggal", "Date"), k.tanggal ? fmtDate(k.tanggal) : ""], [tt("Tujuan", "Destination"), k.tujuan]].filter(([, v]) => v) : [];
  const ukuran = [
    ...(k ? bqIsianUkuran(k, cara, x.dok.length > 0) : []).map(([isian, label, nilai, petunjuk]) => `<div class="bq-isian"><label class="form-label" for="bqU-${isian}">${escapeHtml(label)}</label><input type="text" class="form-control" id="bqU-${isian}" data-bq-ukuran="${isian}" inputmode="decimal" autocomplete="off" placeholder="${escapeAttr(petunjuk || "")}" value="${escapeAttr(nilai ? (isian === "volumeCbm" ? bqVolumeRapi(nilai) : nilai) : "")}"></div>`),
    k ? bqHitunganHtml(k) : "",
    k && k.kira && k.tagihan.has("storage") ? `<span class="bq-cip"><i class="bi bi-calendar-range" aria-hidden="true"></i>${escapeHtml(tt(`Lama storage diperkirakan dari jadwal: ${fmtDate(k.kira.mulai)} s.d. ${fmtDate(k.kira.keluar)}`, `Storage days estimated from the schedule: ${fmtDate(k.kira.mulai)} to ${fmtDate(k.kira.keluar)}`))}</span>` : "",
    storage ? `<span class="bq-cip"><i class="bi ${storage.ikon}" aria-hidden="true"></i>${escapeHtml(storage.teks() + (k.storage === "terpisah" && lain.length ? `: ${lain.join(", ")}` : ""))}</span>` : "",
    beda.length ? `<span class="bq-cip is-awas"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i>${escapeHtml(tt(`Jumlah rinciannya berbeda dari total invoice (${fmtRp(beda[0].total)}). Periksa rinciannya`, `Its lines don't add up to the invoice total (${fmtRp(beda[0].total)}). Check the lines`))}</span>` : "",
  ].join("");
  return `<div class="bq-subjek">
      <div class="bq-subjek-nama"><b>${escapeHtml(k ? k.vendor : d.payee || tt("Invoice baru", "New invoice"))}</b><span data-tanpa-judul>${escapeHtml(k ? bqNomor(k) : d.invoiceNo || "")}</span></div>
      <dl class="bq-subjek-ket">${keterangan.map(([n, v]) => `<div><dt>${escapeHtml(n)}</dt><dd data-tanpa-judul>${escapeHtml(v)}</dd></div>`).join("")}</dl>
      <button type="button" class="btn-quiet" data-bq-rincian aria-expanded="${!bqEl("bqRincian").hidden}" aria-controls="bqRincian"><i class="bi bi-list-check" aria-hidden="true"></i> ${escapeHtml(tt("Periksa Rincian", "Check the Lines"))}</button>
      ${ukuran ? `<div class="bq-subjek-ukuran">${ukuran}</div>` : ""}
    </div>`;
}

function bqGambarInvoice(daftar, aktif) {
  bqEl("bqLepas").classList.toggle("is-ringkas", daftar.length > 0);
  bqEl("btnBqReset").hidden = !daftar.length;
  bqEl("bqPilihan").innerHTML = daftar.length < 2 ? "" : daftar.map((x) => {
    const nama = x.kiriman ? x.kiriman.vendor : x.dok[0].payee || tt("Invoice baru", "New invoice");
    const nomor = x.kiriman ? bqNomor(x.kiriman) : x.dok[0].invoiceNo;
    return `<button type="button" class="bq-pil" data-bq-subjek="${escapeAttr(x.id)}" aria-pressed="${x === aktif}"><b>${escapeHtml(nama)}</b><span data-tanpa-judul>${escapeHtml(nomor)}</span></button>`;
  }).join("");
  const el = bqEl("bqSubjek");
  const hitungan = aktif && aktif.kiriman && el.querySelector(".bq-hitungan");
  // Kotak ukuran yang sedang diketik tidak digambar ulang, hanya hitungannya
  if (hitungan && el.contains(document.activeElement) && document.activeElement.dataset.bqUkuran) hitungan.outerHTML = bqHitunganHtml(aktif.kiriman);
  else el.innerHTML = aktif ? bqSubjekHtml(aktif) : "";
  if (!aktif) bqEl("bqRincian").hidden = true;
}

/* Rincian yang bisa dibetulkan. Digambar ulang hanya saat dokumennya berganti
   atau barisnya bertambah / berkurang, supaya fokus kotak yang diketik tetap. */
const bqDokTruk = (d) => (d.transactionType || bqHal.atur.transaksi) === "Trucking";
// Kelompok tiap baris dokumen; baris diskon = kelompok tagihan yang didiskonnya
const bqKelompokDok = (d) => bqKelompokBaris(d.lines, fundLineValues(d.lines), bqDokTruk(d), d.payee).map((b) => b.id);
function bqOpsiKelompok(l, truk, id) {
  const urut = (truk ? [...fundTipeMobil(), ""].map((n) => BQ_TRUK + n) : []).concat(BQ_TAGIHAN.map((x) => x.id).filter((x) => !truk || x !== "trucking").sort(bqUrutTagihan));
  const lain = id.startsWith(BQ_LAIN) ? id : BQ_LAIN + (bqNamaBaku(l.desc) || "TANPA NAMA");
  return urut.concat(lain, urut.includes(id) || id === lain ? [] : id).map((x) => `<option value="${escapeAttr(x)}"${x === id ? " selected" : ""}>${escapeHtml(x === lain ? tt("Tersendiri", "On its own") + ": " + bqNamaTagihan(x) : bqNamaTagihan(x))}</option>`).join("");
}
function bqRincianHtml(aktif) {
  const boleh = aktif.dok.length > 0;
  const blok = boleh
    ? aktif.dok
    : aktif.kiriman.invoice.map((inv) => ({ id: String(inv.id), invoiceNo: inv.nomor, transactionType: aktif.kiriman.transaksi, lines: [...aktif.kiriman.tagihan].flatMap(([id, pos]) => pos.baris.filter((b) => b.invoice === inv).map((b) => ({ desc: b.desc, amount: b.nilai, bq: id, rit: b.rit }))) }));
  const isian = (d, k, label, tambahan) => `<div class="bq-isian bq-isian--${k}"><label class="form-label" for="bq-${k}-${d.id}">${escapeHtml(label)}</label><input class="form-control" id="bq-${k}-${d.id}" data-bq-dok="${k}" value="${escapeAttr(d[k] || "")}" ${tambahan || 'type="text" autocomplete="off"'}></div>`;
  return blok.map((d) => {
    const truk = bqDokTruk(d);
    const milik = bqKelompokDok(d);
    const kelompok = (l, i) => {
      const pilih = `<select class="form-select" data-bq-f="bq" aria-label="${escapeAttr(tt("Kelompok tagihan", "Charge group"))}"${boleh || !truk ? "" : " disabled"}>${bqOpsiKelompok(l, truk, milik[i])}</select>`;
      return truk ? `<div class="fl-mobil">${pilih}<input type="text" class="form-control" data-bq-f="rit" inputmode="numeric" value="${escapeAttr(l.rit || "")}" placeholder="1" aria-label="${escapeAttr(tt("Jumlah rit", "Number of trips"))}"${boleh ? "" : " readonly"}></div>` : pilih;
    };
    const judul = truk ? fundJudulMobil() : tt("Kelompok Tagihan", "Charge Group");
    return `<section class="bq-dok" data-bq-id="${escapeAttr(d.id)}">
      ${boleh ? `<div class="bq-dok-kepala">
        ${isian(d, "payee", tt("Vendor", "Vendor"), 'type="text" list="bqVendorList" autocomplete="off"')}
        ${isian(d, "invoiceNo", tt("No. Invoice / Quotation", "Invoice / Quotation No."))}
        ${isian(d, "invoiceDate", tt("Tanggal", "Date"), 'type="date"')}
        ${truk ? isian(d, "customer", tt("Tujuan", "Destination"), 'type="text" list="bqTujuanList" autocomplete="off"') : isian(d, "blAwb", "BL/AWB")}
        <div class="bq-isian bq-isian--currency"><label class="form-label" for="bq-currency-${d.id}">${escapeHtml(tt("Mata Uang", "Currency"))}</label><select class="form-select" id="bq-currency-${d.id}" data-bq-dok="currency">${["IDR", "USD"].concat(["IDR", "USD"].includes(d.currency) ? [] : d.currency).map((m) => `<option${m === d.currency ? " selected" : ""}>${escapeHtml(m)}</option>`).join("")}</select></div>
        <button type="button" class="rm-row" data-bq-dok-hapus title="${escapeAttr(tt("Lepas invoice ini", "Remove this invoice"))}" aria-label="${escapeAttr(tt("Lepas invoice ini", "Remove this invoice"))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      </div>` : `<p class="bq-dok-nama" data-tanpa-judul>${escapeHtml(d.invoiceNo)}</p>`}
      <table class="sb-tabel bq-baris-tabel">
        <thead><tr><th class="sb-no">No</th><th>${escapeHtml(tt("Uraian", "Description"))}</th><th class="bq-k-kelompok">${escapeHtml(judul)}</th><th class="bq-k-nilai">${escapeHtml(tt("Nilai", "Amount"))}</th>${boleh ? '<th class="sb-aksi"></th>' : ""}</tr></thead>
        <tbody>${d.lines.map((l, i) => `<tr data-bq-baris="${i}">
          <td class="sb-no">${i + 1}</td>
          <td class="st-nama"><input type="text" class="form-control" data-bq-f="desc" value="${escapeAttr(l.desc || "")}" aria-label="${escapeAttr(tt("Uraian", "Description"))}"${boleh ? "" : " readonly"}></td>
          <td class="bq-k-kelompok" data-label="${escapeAttr(judul)}">${kelompok(l, i)}</td>
          <td class="bq-k-nilai" data-label="${escapeAttr(tt("Nilai", "Amount"))}"><input type="text" class="form-control" data-bq-f="amount" inputmode="decimal" value="${escapeAttr(l.amount ? (barisDiskon(l) ? "−" : "") + formatNilai(l.amount) + (l.discType === "pct" ? "%" : "") : "")}" aria-label="${escapeAttr(tt("Nilai", "Amount"))}"${boleh && !barisDiskon(l) ? "" : " readonly"}></td>
          ${boleh ? `<td class="sb-aksi"><button type="button" class="rm-row" data-bq-hapus title="${escapeAttr(tt("Hapus baris ini", "Remove this row"))}" aria-label="${escapeAttr(tt("Hapus baris ini", "Remove this row"))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button></td>` : ""}
        </tr>`).join("")}</tbody>
      </table>
      ${boleh ? `<button type="button" class="btn-quiet" data-bq-tambah><i class="bi bi-plus-lg" aria-hidden="true"></i> ${escapeHtml(tt("Tambah Baris", "Add Row"))}</button>` : ""}
    </section>`;
  }).join("");
}
let bqRincianUntuk = "";
function bqGambarRincian(aktif, paksa) {
  const el = bqEl("bqRincian");
  const kunci = aktif ? `${aktif.id}|${aktif.dok.map((d) => `${d.id}:${d.lines.length}:${bqDokTruk(d)}`).join(",")}|${activeLang}` : "";
  if (!aktif || el.hidden || (!paksa && kunci === bqRincianUntuk)) return;
  bqRincianUntuk = kunci;
  el.innerHTML = bqRincianHtml(aktif);
}

/* ---------------- menggambar: hasil ---------------- */

function bqOpsi(nilai, daftar) {
  return daftar.map(([v, teks]) => `<option value="${escapeAttr(v)}"${v === nilai ? " selected" : ""}>${escapeHtml(teks)}</option>`).join("");
}
function bqSaringHtml(subjek, kelas) {
  const a = bqHal.atur;
  const truk = a.transaksi === "Trucking";
  const milik = bqHal.semua.filter((k) => k.transaksi === a.transaksi);
  const jumlah = (n) => ` (${n})`;
  const pilih = (k, label, opsi) => `<div class="bq-isian"><label class="form-label" for="bqA-${k}">${escapeHtml(label)}</label><select class="form-select" id="bqA-${k}" data-bq-atur="${k}">${opsi}</select></div>`;
  const terms = BQ_TERMS.map((x) => [x, milik.filter((k) => k.terms === x).length]).filter(([x, n]) => n || x === a.terms);
  const tujuan = new Map(milik.filter((k) => k.tujuan).map((k) => [pilihanKunci(k.tujuan), k.tujuan]));
  // Trucking: bawaannya mengutamakan tujuan yang sama; boleh satu tujuan saja
  const utamakan = kelas ? [["kelas:auto", tt(`Utamakan ke ${kelas.teks}`, `Prefer ${kelas.teks}`)], ["kelas:semua", tt("Semua tujuan", "All destinations")]] : [["kelas:auto", tt("Semua tujuan", "All destinations")]];
  return [
    pilih("transaksi", tt("Jenis Transaksi", "Transaction Type"), bqOpsi(a.transaksi, FUND_JENIS_TRANSAKSI.map((x) => [x, x + jumlah(bqHal.semua.filter((k) => k.transaksi === x).length)]))),
    truk ? pilih("tujuan", tt("Tujuan (Customer)", "Destination (Customer)"), bqOpsi(a.tujuan || `kelas:${a.kelas}`, utamakan.concat([...tujuan].sort((x, y) => (x[1] < y[1] ? -1 : 1)))))
      : pilih("terms", tt("Terms Delivery", "Delivery Terms"), bqOpsi(a.terms, [["", tt("Semua terms", "All terms")]].concat(terms.map(([x, n]) => [x, x + jumlah(n)])))),
    /^Sea/.test(a.transaksi) ? pilih("muatan", tt("Muatan", "Load"), bqOpsi(a.muatan, [["", "FCL & LCL"], ["FCL", "FCL"], ["LCL", "LCL"]])) : "",
    kelas && !truk ? pilih("kelas", tt("Ukuran Kiriman", "Shipment Size"), bqOpsi(a.kelas, [["auto", tt(`Utamakan ${kelas.teks}`, `Prefer ${kelas.teks}`)], ["semua", tt("Semua ukuran", "All sizes")]])) : "",
    pilih("bulan", tt("Periode", "Period"), bqOpsi(a.bulan, ["3", "6", "12", "24"].map((n) => [n, tt(`${n} bulan`, `${n} months`)]).concat([["", tt("Semua", "All")]]))),
    !subjek || subjek.kursInvoice ? pilih("mata", tt("Mata Uang", "Currency"), bqOpsi(a.mata, [["IDR", "IDR"], ["USD", tt("USD, kurs tgl invoice", "USD at invoice date")]])) : "",
    pilih("angka", tt("Harga Vendor", "Vendor Price"), bqOpsi(a.angka, [["median", tt("Nilai tengah", "Median")], ["terakhir", tt("Terakhir", "Latest")]])),
  ].join("");
}

const BQ_IKON_ARAH = { mahal: "bi-arrow-up", murah: "bi-arrow-down", setara: "bi-dash" };
function bqBeda(x, teks) {
  if (x == null) return "";
  const arah = bqArah(x);
  return `<span class="bq-beda is-${arah}"><i class="bi ${BQ_IKON_ARAH[arah]}" aria-hidden="true"></i>${escapeHtml(teks || bqPersen(x))}</span>`;
}

function bqKartuHtml(h) {
  const { subjek } = h;
  const total = h.total[h.acuan];
  const truk = h.cara === "truk";
  const jumlahIni = (dengan) => bqJumlah(subjek, dengan) / h.kurs(subjek);
  const kata = (r) => tt(`${r.n} dari ${r.dari} tagihan yang sama`, `${r.n} of ${r.dari} matching charges`);
  const storage = subjek.tagihan.has("storage") ? subjek.tagihan.get("storage").nilai / h.kurs(subjek) : 0;
  // `selisih` = pihak lain terhadap invoice ini; dibalik supaya dibaca dari sisi invoice ini
  const beda = total.selisih != null ? total.subjek / total.lain - 1 : null;
  const v = h.termurah;
  const hemat = v ? v[h.acuan].subjek - v[h.acuan].lain : 0;
  const jauh = h.baris.filter((b) => bqArah(b.selisih) === "mahal").map((b) => ({ b, rp: (b.subjek - b.patokan) * b.kali })).sort((a, b) => b.rp - a.rp).slice(0, 3);
  const kartu = (judul, isi, ket, arah) => `<div class="bq-kartu${arah ? " is-" + arah : ""}"><span class="bq-kartu-judul">${escapeHtml(judul)}</span><span class="bq-kartu-isi">${isi}</span><span class="bq-kartu-ket">${ket}</span></div>`;
  return `<div class="bq-kartu-deret">
    ${h.acuan === "dengan" ? kartu(tt("Storage Invoice Ini", "This Invoice's Storage"), escapeHtml(bqUang(storage)), "")
      : kartu(truk ? tt("Invoice Ini", "This Invoice") : tt("Invoice Ini, Tanpa Storage", "This Invoice, Excl. Storage"), escapeHtml(bqUang(jumlahIni())),
        truk ? "" : escapeHtml(storage ? tt(`+ storage ${bqUang(storage)} (${subjek.storage}) = ${bqUang(jumlahIni(true))}`, `+ storage ${bqUang(storage)} (${subjek.storage === "termasuk" ? "included" : "separate"}) = ${bqUang(jumlahIni(true))}`) : tt("tidak ada tagihan storage", "no storage charge")))}
    ${beda == null ? "" : kartu(tt("Dibanding Nilai Tengah Vendor", "Against the Vendor Median"),
      escapeHtml(bqArah(beda) === "setara" ? tt("Setara", "On par") : bqArah(beda) === "mahal" ? tt(`${bqPersen(beda).slice(1)} lebih mahal`, `${bqPersen(beda).slice(1)} higher`) : tt(`${bqPersen(beda).slice(1)} lebih murah`, `${bqPersen(beda).slice(1)} lower`)),
      escapeHtml(`${bqUang(Math.abs(total.subjek - total.lain))} ${total.subjek >= total.lain ? tt("di atas", "above") : tt("di bawah", "below")} · ${kata(total)}`), bqArah(beda))}
    ${v ? kartu(tt("Vendor Termurah", "Cheapest Vendor"), escapeHtml(hemat > 0 ? v.nama : tt("Invoice ini", "This invoice")),
      escapeHtml(hemat > 0 ? tt(`hemat ${bqUang(hemat)} (${bqPersen(v[h.acuan].selisih)}) · ${kata(v[h.acuan])}`, `saves ${bqUang(hemat)} (${bqPersen(v[h.acuan].selisih)}) · ${kata(v[h.acuan])}`) : tt(`terdekat ${v.nama}, ${bqPersen(v[h.acuan].selisih)}`, `closest is ${v.nama}, ${bqPersen(v[h.acuan].selisih)}`)), hemat > 0 ? "" : "murah") : ""}
    ${jauh.length ? kartu(tt("Paling Mahal Selisihnya", "Largest Overcharges"), jauh.map(({ b }) => `<span class="bq-jauh">${escapeHtml(bqNamaTagihan(b.id))} ${bqBeda(b.selisih)}</span>`).join(""), "") : ""}
  </div>`;
}

function bqSelVendorHtml(b, v, h) {
  const s = b.sel.get(v.kunci);
  if (!s) return `<td data-label="${escapeAttr(v.nama)}" class="is-kosong">—</td>`;
  const beda = b.subjek ? s.nilai / b.subjek - 1 : null;
  const murah = bqTermurah(b, h) === v.kunci;
  const ket = [
    beda == null || !s.dihitung ? "" : bqArah(beda) === "setara" ? tt("setara", "on par") : bqPersen(beda),
    s.bedaUkuran ? (h.cara === "truk" ? tt("tujuan lain", "other destination") : tt("ukuran lain", "other size")) : "",
    b.id === "storage" ? [v.storage.termasuk && tt(`${v.storage.termasuk} termasuk`, `${v.storage.termasuk} included`), v.storage.terpisah && tt(`${v.storage.terpisah} terpisah`, `${v.storage.terpisah} separate`)].filter(Boolean).join(", ")
      : s.n < s.dari ? tt(`${s.n} dari ${s.dari} kiriman`, `${s.n} of ${s.dari} shipment(s)`) : "",
  ].filter(Boolean).join(" · ");
  return `<td data-label="${escapeAttr(v.nama)}"${murah ? ' class="is-termurah"' : ""}><b>${bqAngka(s.nilai)}</b><small>${escapeHtml(ket)}</small></td>`;
}

/* Sumber angkanya: tagihan ini di tiap kiriman pembanding, termurah dulu --
   (tagihan - diskonnya) ÷ ukurannya = harga satuan */
function bqSumberHtml(b, h) {
  const semua = [...b.sel.values()].flatMap((s) => s.titik).sort((x, y) => x.nilai - y.nilai);
  const satuan = b.dasar !== "kiriman"; // per kiriman: tagihannya sudah harganya
  const truk = h.cara === "truk";
  const kolom = [
    [tt("Vendor", "Vendor")], [tt("Invoice", "Invoice")], [tt("Tanggal", "Date")], truk && [tt("Tujuan", "Destination")], [tt("Ditulis Sebagai", "Written As")],
    satuan && [tt("Tagihan", "Charge"), 1], satuan && [tt("Dibagi", "Divided By")], [bqDasarTeks(b.dasar), 1], b.subjek && [tt("Terhadap Ini", "Against This"), 1],
  ].filter(Boolean);
  const isi = semua.slice(0, 60).map(({ k, nilai }) => {
    const pos = k.tagihan.get(b.id);
    // "8,659,000 − 4,762,450 diskon": yang dibagi ukurannya sudah dikurangi diskon
    const diskon = pos.baris.reduce((n, x) => n + (x.diskon ? x.nilai : 0), 0) / h.kurs(k);
    const bersih = diskon ? `<small>${bqAngka(pos.nilai / h.kurs(k) - diskon)} − ${bqAngka(-diskon)} ${escapeHtml(tt("diskon", "discount"))}</small>` : "";
    const sel = [
      escapeHtml(k.vendor), `<span data-tanpa-judul>${escapeHtml([...new Set(pos.baris.map((x) => [x.vendorLain, x.invoice.nomor || x.invoice.surat].filter(Boolean).join(" ")))].join(" + "))}</span>`, escapeHtml(fmtDate(k.tanggal)),
      truk && escapeHtml(k.tujuan || "—"), escapeHtml([...new Set(pos.baris.map((x) => x.desc))].join(", ")),
      satuan && bqAngka(pos.nilai / h.kurs(k)) + bersih, satuan && escapeHtml(b.dasar === "rit" ? `${pos.rit} ${tt("rit", pos.rit > 1 ? "trips" : "trip")}` : bqSatuanTeks(k, b.dasar)), `<b>${bqAngka(nilai)}</b>${satuan ? "" : bersih}`, b.subjek && escapeHtml(bqPersen(nilai / b.subjek - 1)),
    ].filter((x) => x !== false && x !== null && x !== 0);
    return `<tr>${sel.map((x, i) => `<td${kolom[i][1] ? ' class="bq-angka"' : ""} data-label="${escapeAttr(kolom[i][0])}">${x}</td>`).join("")}</tr>`;
  }).join("");
  return `<table class="bq-sumber"><thead><tr>${kolom.map(([n, angka]) => `<th${angka ? ' class="bq-angka"' : ""}>${escapeHtml(n)}</th>`).join("")}</tr></thead><tbody>${isi}</tbody></table>
    ${semua.length > 60 ? `<p class="bq-ket">${escapeHtml(tt(`${semua.length - 60} kiriman lain tidak ditampilkan. Semuanya ada di unduhan Excel.`, `${semua.length - 60} more shipment(s) are not shown. All of them are in the Excel download.`))}</p>` : ""}`;
}

function bqTabelHtml(h) {
  const { subjek } = h;
  const kolom = 2 + h.vendor.length + (subjek ? 1 : 0);
  // Satuan harganya, bisa diganti per tagihan
  const satuan = (b) => {
    const d = BQ_DASAR[h.cara];
    if (b.dasar === "rit" || !d) return `<small>${escapeHtml(bqDasarTeks(b.dasar))}</small>`;
    const opsi = d.concat(b.id === "storage" ? d.slice(1).map((x) => x + "|hari") : []).map((x) => [x, bqDasarTeks(x)]);
    return `<select class="bq-dasar" data-bq-dasar="${escapeAttr(b.id)}" aria-label="${escapeAttr(tt(`Satuan harga ${bqNamaTagihan(b.id)}`, `Price unit of ${bqNamaTagihan(b.id)}`))}">${bqOpsi(b.dasar, opsi)}</select>`;
  };
  const isiDulu = { rit: tt("pilih tipe mobilnya", "choose the truck type"), kg: tt("isi beratnya", "enter the weight"), wm: tt("isi volumenya", "enter the volume"), kontainer: tt("isi jumlah kontainer", "enter the containers") };
  const baris = (b) => {
    const buka = bqHal.buka.has(b.id);
    const murahSendiri = b.subjek != null && b.patokan != null && [...b.sel.values()].every((s) => s.nilai >= b.subjek);
    const ini = !subjek ? "" : `<td class="bq-ini" data-label="${escapeAttr(tt("Invoice ini", "This invoice"))}">${b.subjek == null
      ? `<small>${escapeHtml(!subjek.tagihan.has(b.id) ? tt("tidak ditagih", "not billed") : b.dasar.endsWith("|hari") && !subjek.hari ? tt("isi lama storage", "enter the storage days") : isiDulu[b.dasar.split("|")[0]])}</small>`
      : `<b>${bqAngka(b.subjek)}</b>${b.dasar === "kiriman" || b.kali === 1 ? "" : `<small>× ${escapeHtml(bqKaliTeks(subjek, b))} = ${bqAngka(b.subjek * b.kali)}</small>`}${b.patokan == null ? `<small>${escapeHtml(tt("tanpa pembanding", "no comparison"))}</small>` : murahSendiri && bqArah(b.selisih) !== "setara" ? bqBeda(b.selisih, `${bqPersen(b.selisih)} · ${tt("termurah", "cheapest")}`) : bqBeda(b.selisih)}`}</td>`;
    return `<tr class="bq-baris${b.subjek != null && b.selisih != null ? " is-" + bqArah(b.selisih) : ""}">
      <th scope="row" class="bq-nama"><button type="button" class="bq-buka" data-bq-buka="${escapeAttr(b.id)}" aria-expanded="${buka}"${b.sel.size ? "" : " disabled"}><i class="bi bi-chevron-right" aria-hidden="true"></i><span${b.id.startsWith(BQ_TRUK) ? " data-tanpa-judul" : ""}>${escapeHtml(bqNamaTagihan(b.id))}</span></button>${satuan(b)}</th>
      ${ini}
      <td class="bq-tengah" data-label="${escapeAttr(tt("Nilai Tengah", "Median"))}">${b.patokan == null ? "—" : `<b>${bqAngka(b.patokan)}</b>`}</td>
      ${h.vendor.map((v) => bqSelVendorHtml(b, v, h)).join("")}
    </tr>${buka && b.sel.size ? `<tr class="bq-rinci"><td colspan="${kolom}">${bqSumberHtml(b, h)}</td></tr>` : ""}`;
  };
  const jumlah = (dengan, judul) => {
    const kunci = dengan ? "dengan" : "tanpa";
    const total = h.total[kunci];
    return `<tr class="bq-total"><th scope="row" class="bq-nama">${escapeHtml(judul)}<small>${escapeHtml(tt("tagihan yang sama saja", "matching charges only"))}</small></th>
      <td class="bq-ini" data-label="${escapeAttr(tt("Invoice ini", "This invoice"))}"><b>${bqAngka(bqJumlah(subjek, dengan) / h.kurs(subjek))}</b>${total.selisih == null ? "" : bqBeda(total.subjek / total.lain - 1)}</td>
      <td class="bq-tengah" data-label="${escapeAttr(tt("Nilai Tengah", "Median"))}">${total.n ? `<b>${bqAngka(total.lain)}</b><small>${total.n}/${total.dari}</small>` : "—"}</td>
      ${h.vendor.map((v) => {
        const r = v[kunci];
        return `<td data-label="${escapeAttr(v.nama)}"${v === h.termurah && r.selisih < 0 ? ' class="is-termurah"' : r.n ? "" : ' class="is-kosong"'}>${r.n ? `<b>${bqAngka(r.lain)}</b><small>${escapeHtml(`${bqPersen(r.selisih)} · ${r.n}/${r.dari}`)}</small>` : "—"}</td>`;
      }).join("")}</tr>`;
  };
  const storage = h.baris.filter((b) => b.id === "storage");
  const adaTotal = subjek && h.vendor.length && h.acuan === "tanpa";
  return `<div class="bq-tabel-wadah"><table class="bq-tabel">
    <thead><tr>
      <th class="bq-nama" scope="col">${escapeHtml(tt("Tagihan", "Charge"))}<small>${escapeHtml(`${bqHal.atur.mata === "USD" ? "USD" : "Rp"}, ${tt("sebelum PPN", "before VAT")}`)}</small></th>
      ${subjek ? `<th class="bq-ini" scope="col">${escapeHtml(tt("Invoice Ini", "This Invoice"))}<small>${escapeHtml(subjek.vendor)}</small></th>` : ""}
      <th class="bq-tengah" scope="col">${escapeHtml(tt("Nilai Tengah", "Median"))}<small>${escapeHtml(tt(`${h.vendor.length} vendor`, `${h.vendor.length} vendor(s)`))}</small></th>
      ${h.vendor.map((v) => `<th scope="col">${escapeHtml(v.nama)}<small>${escapeHtml([v.ini ? tt("vendor ini", "this vendor") : "", tt(`${v.kiriman.length} kiriman`, `${v.kiriman.length} shipment(s)`)].filter(Boolean).join(" · "))}</small></th>`).join("")}
    </tr></thead>
    <tbody>${h.baris.filter((b) => b.id !== "storage").map(baris).join("")}</tbody>
    <tfoot>${adaTotal ? jumlah(false, h.cara === "truk" ? tt("Total", "Total") : tt("Total Tanpa Storage", "Total Excl. Storage")) : ""}${storage.map(baris).join("")}${adaTotal && storage.length ? jumlah(true, tt("Total Dengan Storage", "Total Incl. Storage")) : ""}</tfoot>
  </table></div>`;
}

/* ---------------- ukuran & tipe mobil yang belum tercatat ---------------- */

const BQ_LABEL_ISIAN = {
  beratKg: () => tt("Berat tagih (kg)", "Chargeable (kg)"),
  volumeCbm: () => "Volume (CBM)",
  storageHari: () => tt("Lama storage (hari)", "Storage (days)"),
  mobil: () => tt("Tipe mobil", "Truck type"),
};
// Kiriman pembanding (dan invoice ini, bila sudah diinput) yang isiannya bisa dilengkapi di sini
function bqDaftarLengkapi(h, aktif) {
  const ini = aktif && aktif.kiriman && !aktif.dok.length ? [{ k: aktif.kiriman, isian: bqUkuranKurang(aktif.kiriman, h.cara) }] : [];
  return ini.concat(h.kurang).map((x) => ({ k: x.k, isian: x.isian.filter((i) => i !== "kontainer") })).filter((x) => x.isian.length);
}
function bqLengkapiHtml(daftar) {
  const isian = Object.keys(BQ_LABEL_ISIAN).filter((i) => daftar.some((x) => x.isian.includes(i)));
  const kotak = (k, i) => {
    const label = escapeAttr(`${BQ_LABEL_ISIAN[i]()} ${bqNomor(k)}`);
    return i === "mobil" ? `<select class="form-select" data-bq-isi="mobil" aria-label="${label}" data-tanpa-judul>${fundPilihanMobilHtml("")}</select>` : `<input type="text" class="form-control" data-bq-isi="${i}" inputmode="decimal" autocomplete="off" aria-label="${label}">`;
  };
  return `<table class="bq-lengkap"><thead><tr><th>${escapeHtml(tt("Vendor", "Vendor"))}</th><th>${escapeHtml(tt("Invoice", "Invoice"))}</th><th>${escapeHtml(daftar[0].isian.includes("mobil") ? "DO" : "BL/AWB")}</th><th>${escapeHtml(tt("Tanggal", "Date"))}</th>${isian.map((i) => `<th class="bq-isi">${escapeHtml(BQ_LABEL_ISIAN[i]())}</th>`).join("")}</tr></thead>
    <tbody>${daftar.slice(0, 50).map(({ k, isian: milik }) => `<tr data-bq-kunci="${escapeAttr(k.kunci)}">
      <td>${escapeHtml(k.vendor)}</td><td data-tanpa-judul>${escapeHtml(bqNomor(k))}</td><td data-tanpa-judul>${escapeHtml(k.blAwb || "—")}</td><td>${escapeHtml(fmtDate(k.tanggal))}</td>
      ${isian.map((i) => `<td class="bq-isi" data-label="${escapeAttr(BQ_LABEL_ISIAN[i]())}">${milik.includes(i) ? kotak(k, i) : ""}</td>`).join("")}
    </tr>`).join("")}</tbody></table>
    ${daftar.length > 50 ? `<p class="bq-ket">${escapeHtml(tt(`50 terbaru dari ${daftar.length}.`, `The latest 50 of ${daftar.length}.`))}</p>` : ""}`;
}
/* Tersimpan di Pengajuan Dana-nya. Payload dibaca ulang dulu, jadi perubahan
   pengguna lain tidak tertimpa. Tipe mobil dipasang di semua baris ongkos
   truk pengajuan itu yang tipenya belum diisi. */
async function bqSimpanIsian(k, isian, nilai) {
  const storage = k.tagihan.get("storage");
  const inv = (isian === "storageHari" && storage ? storage.baris[0].invoice : null) || k.invoice[0];
  try {
    const payload = Object.assign({}, await dnPayloadTerbaru(inv.id));
    if (isian === "mobil") payload.lines = payload.lines.map((l) => (barisDiskon(l) || bqIdBaris(l, true) !== BQ_TRUK ? l : Object.assign({}, l, { mobil: nilai })));
    else payload[isian] = bqUkuranTulis(payload[isian], inv.ke, inv.dari, nilai, isian === "volumeCbm");
    realtimeCatatTulis("document_numbers", inv.id);
    const { error } = await supabaseClient.from("document_numbers").update({ payload }).eq("id", inv.id);
    if (error) throw error;
    const baris = Object.assign({}, (fsumBaris || []).find((r) => String(r.id) === String(inv.id)), { payload });
    bkTerapkanBaris(inv.id, baris);
    fsumTerapkanBaris(inv.id, baris);
    lapTerapkanBaris(inv.id, baris, "fund");
    dnSimpananBersih(true, new Set(["fund"]));
    bqSusunRiwayat();
    return true;
  } catch (e) {
    console.error(e);
    showToast(tt(`Gagal disimpan ke ${inv.surat || inv.nomor}. Coba lagi.`, `Could not save to ${inv.surat || inv.nomor}. Try again.`), "danger");
    return false;
  }
}

function bqKosongHtml(ikon, judul, teks, tombol) {
  return `<div class="bq-kosong"><i class="bi ${ikon}" aria-hidden="true"></i><b>${escapeHtml(judul)}</b><p>${escapeHtml(teks)}</p>${tombol || ""}</div>`;
}

function bqGambarHasil(aktif) {
  const kiriman = aktif && aktif.kiriman;
  const el = bqEl("bqHasil");
  const a = bqHal.atur;
  bqEl("bqLengkapi").hidden = true;
  if (bqHal.memuat) {
    el.innerHTML = bqKosongHtml("bi-hourglass-split", tt("Memuat invoice…", "Loading invoices…"), "");
    return;
  }
  if (bqHal.galat) {
    el.innerHTML = bqKosongHtml("bi-wifi-off", tt("Gagal dimuat", "Could not load"), bqHal.galat, `<button type="button" class="btn-quiet" data-bq-muat>${escapeHtml(tt("Coba Lagi", "Try Again"))}</button>`);
    return;
  }
  const truk = a.transaksi === "Trucking";
  const h = bqBandingkan(bqHal.semua, kiriman, Object.assign({}, a, truk && { terms: "", muatan: "" }, { sejak: a.bulan ? bqSejak(Number(a.bulan)) : "" }), bqHal.dasar);
  bqHal.hasil = h;
  bqEl("btnBqExcel").disabled = !h.vendor.length;
  const fokus = document.activeElement && document.activeElement.id;
  bqEl("bqSaring").innerHTML = bqSaringHtml(h.subjek, h.kelas);
  if (fokus && fokus.startsWith("bqA-") && bqEl(fokus)) bqEl(fokus).focus();

  const lengkapi = bqDaftarLengkapi(h, aktif);
  const tanpaPeti = h.kurang.filter((x) => x.isian.includes("kontainer")).length;
  const kurang = {
    udara: tt("belum ada beratnya", "without a weight"), lcl: tt("belum ada volumenya", "without a volume"), truk: tt("belum ada tipe mobilnya", "without a truck type"),
  };
  const utama = { udara: "beratKg", lcl: "volumeCbm", truk: "mobil" }[h.cara];
  const n = lengkapi.filter((x) => x.isian.includes(utama)).length;
  const nHari = lengkapi.filter((x) => x.isian.includes("storageHari")).length;
  const catatan = [
    kiriman && !truk && !kiriman.terms && !a.terms ? tt("Terms delivery invoice ini belum diketahui. Pilih di atas supaya yang dibandingkan setara.", "This invoice's delivery terms are unknown. Choose them above for a like-for-like comparison.") : "",
    h.utamakan && [...h.baris].some((b) => [...b.sel.values()].some((s) => s.bedaUkuran)) ? (truk
      ? tt(`Ongkos mobil diambil dari pengiriman ke ${h.kelas.teks}. Vendor yang belum pernah ke sana ditandai “tujuan lain”.`, `Truck prices are taken from deliveries to ${h.kelas.teks}. Vendors that never went there are marked “other destination”.`)
      : tt(`Harga diambil dari kiriman ${h.kelas.teks} tiap vendor. Vendor yang belum punya kiriman seukuran ini ditandai “ukuran lain”.`, `Prices come from each vendor's ${h.kelas.teks} shipments. Vendors without shipments of this size are marked “other size”.`)) : "",
    h.tanpaTerms ? tt(`${h.tanpaTerms} kiriman tidak ikut karena terms-nya kosong. Isi Incoterms di Pengajuan Dana-nya, atau di jadwal dengan BL/AWB yang sama.`, `Left out: ${h.tanpaTerms} shipment(s) without terms. Fill in Incoterms on the fund request, or on the schedule with the same BL/AWB.`) : "",
    tanpaPeti ? tt(`${tanpaPeti} kiriman tidak ikut di harga per kontainer, karena jadwalnya belum memuat nomor kontainer.`, `${tanpaPeti} shipment(s) are left out of the per-container price, because their schedule has no container number.`) : "",
    bqHal.tanpaKurs ? tt(`${bqHal.tanpaKurs} invoice tidak ikut karena mata uangnya bukan IDR atau USD.`, `${bqHal.tanpaKurs} invoice(s) are left out because their currency is not IDR or USD.`) : "",
    bqTeksKecuali(a.transaksi),
  ].filter(Boolean).map((c) => `<p class="bq-ket"><i class="bi bi-info-circle" aria-hidden="true"></i><span>${escapeHtml(c)}</span></p>`).join("");
  const ajakan = lengkapi.length ? `<p class="bq-ket is-awas"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i><span>${escapeHtml([
    n && tt(`${n} kiriman ${kurang[h.cara]}, jadi tidak ikut dihitung`, `Not counted: ${n} shipment(s) ${kurang[h.cara]}`), nHari && tt(`${nHari} belum ada lama storage-nya`, `${nHari} without storage days`),
  ].filter(Boolean).join("; "))}.</span> <button type="button" class="btn-quiet" data-bq-lengkapi aria-expanded="${bqHal.lengkapi}" aria-controls="bqLengkapi">${escapeHtml(bqHal.lengkapi ? tt("Tutup", "Close") : tt("Lengkapi", "Fill In"))}</button></p>` : "";
  if (h.vendor.length) el.innerHTML = (h.subjek ? bqKartuHtml(h) : "") + bqTabelHtml(h) + catatan + ajakan;
  else {
    const saringan = [a.transaksi, !truk && a.terms, a.muatan].filter(Boolean).join(" · ");
    el.innerHTML = bqKosongHtml("bi-search", tt("Belum ada pembandingnya", "Nothing to compare with yet"), tt(`Belum ada invoice ${saringan} lain pada periode ini.`, `There are no other ${saringan} invoices in this period.`),
      a.terms || a.bulan || a.tujuan ? `<button type="button" class="btn-quiet" data-bq-longgar>${escapeHtml(truk ? tt("Lihat Semua Tujuan & Periode", "Show All Destinations & Periods") : tt("Lihat Semua Terms & Periode", "Show All Terms & Periods"))}</button>` : "") + catatan + (h.subjek ? bqTabelHtml(h) : "");
  }
  // Daftar yang sedang diisi dibiarkan sampai ditutup: barisnya tidak hilang selagi diketik
  const isi = bqEl("bqLengkapi");
  if (!lengkapi.length && !isi.querySelector(".is-tersimpan")) bqHal.lengkapi = false;
  isi.hidden = !bqHal.lengkapi;
  if (!bqHal.lengkapi) isi.innerHTML = "";
  else if (!isi.firstElementChild) isi.innerHTML = bqLengkapiHtml(lengkapi);
}
// "Tidak dibandingkan: JNE (3 kiriman)." -- yang dikecualikan pada jenis transaksi ini
function bqTeksKecuali(transaksi) {
  const n = new Map();
  bqHal.seluruh.filter((k) => k.transaksi === transaksi && bqDikecualikan(k.vendor)).forEach((k) => n.set(k.vendor, (n.get(k.vendor) || 0) + 1));
  const daftar = [...n].map(([nama, x]) => `${nama} (${tt(`${x} kiriman`, `${x} shipment(s)`)})`).join(", ");
  return daftar && tt(`Tidak dibandingkan: ${daftar}. Ubah lewat tombol Atur Vendor.`, `Not compared: ${daftar}. Change this with the Choose Vendors button.`);
}
function bqSejak(bulan) {
  const tgl = parseLocalDate(todayISO());
  tgl.setMonth(tgl.getMonth() - bulan);
  return toISODate(tgl);
}

function bqGambarDaftarPilih() {
  const isi = bqHal.semua.slice(0, 500).map((k) => `<option value="${escapeAttr(bqTeksPilih(k))}"></option>`).join("");
  bqEl("bqInvoiceList").innerHTML = isi;
  const pilihan = (nama) => [...new Set(nama)].filter(Boolean).sort().map((v) => `<option value="${escapeAttr(v)}"></option>`).join("");
  bqEl("bqVendorList").innerHTML = pilihan(bqHal.semua.map((k) => k.vendor));
  bqEl("bqTujuanList").innerHTML = pilihan(bqHal.semua.map((k) => k.tujuan));
}
const bqTeksPilih = (k) => [bqNomor(k), k.vendor, k.tanggal ? fmtDate(k.tanggal) : "", k.blAwb].filter(Boolean).join(" — ");

function bqGambar(paksaRincian) {
  bqGambarTab();
  if (bqHal.tab === "biaya") return hbGambar();
  // Jenis transaksinya tidak diketahui: yang terbanyak di riwayat
  if (!bqHal.atur.transaksi && bqHal.semua.length) {
    const n = (x) => bqHal.semua.filter((k) => k.transaksi === x).length;
    bqHal.atur.transaksi = FUND_JENIS_TRANSAKSI.slice().sort((x, y) => n(y) - n(x))[0];
  }
  const daftar = bqDaftarSubjek();
  const aktif = bqSubjekAktif(daftar);
  const vendor = new Set(bqHal.semua.map((k) => k.vendorKunci)).size;
  bqEl("bqSub").textContent = bqHal.memuat ? tt("Memuat…", "Loading…")
    : tt(`${bqHal.semua.length} kiriman dari ${vendor} vendor siap dibandingkan`, `${bqHal.semua.length} shipment(s) from ${vendor} vendor(s) ready to compare`);
  bqEl("bqCara").innerHTML = caraKerjaHtml([
    tt("Yang dibandingkan harga satuannya, bukan total invoicenya.", "Unit prices are compared, not invoice totals."),
    ckJudul(tt("Cara Menghitungnya", "How It Is Worked Out")),
    ckDaftar([
      tt("<b>Udara</b>: per kg. Beratnya yang lebih besar antara berat kotor dan berat volume (1 CBM = 167 kg).", "<b>Air</b>: per kg, using the larger of gross weight and volume weight (1 CBM = 167 kg)."),
      tt("<b>Laut LCL</b>: per CBM atau per ton, mana yang lebih besar. Paling sedikit dihitung 1.", "<b>Sea LCL</b>: per CBM or per ton, whichever is larger. The minimum counted is 1."),
      tt("<b>Laut FCL</b>: per kontainer.", "<b>Sea FCL</b>: per container."),
      tt("<b>Trucking</b>: per rit, menurut tipe mobilnya.", "<b>Trucking</b>: per trip, by truck type."),
      tt("<b>Diskon</b> FedEx dan DHL dikurangkan dulu, baru dibagi beratnya.", "<b>Discounts</b> from FedEx and DHL are taken off before dividing by the weight."),
      tt("Tagihan lain (D/O, handling, clearance) dihitung per kiriman. Satuannya bisa diganti di bawah nama tagihannya.", "Other charges (D/O, handling, clearance) are per shipment. Change the unit below the charge's name."),
    ]),
    ckJudul(tt("Yang Ikut Dibandingkan", "What Is Compared")),
    ckDaftar([
      tt("Hanya invoice dengan <b>jenis transaksi dan terms yang sama</b>.", "Only invoices with the <b>same transaction type and terms</b>."),
      tt("Diutamakan kiriman yang <b>ukurannya mirip</b>, karena kiriman besar biasanya lebih murah per kg. Untuk trucking: yang tujuannya sama.", "Shipments of a <b>similar size</b> come first, because larger ones usually cost less per kg. For trucking: the same destination."),
      tt("<b>Storage</b> punya baris sendiri. Totalnya ditampilkan tanpa dan dengan storage.", "<b>Storage</b> has its own row. Totals are shown without and with storage."),
      tt("Vendor yang tidak perlu dibandingkan, misalnya JNE, bisa dikecualikan lewat <b>Atur Vendor</b>.", "Vendors that need no comparison, e.g. JNE, can be left out with <b>Choose Vendors</b>."),
      tt("Semua angka sebelum PPN dan PPh.", "All figures are before VAT and withholding tax."),
    ]),
    ckJudul(tt("Lama Storage", "Storage Days")),
    bqAturanStorageHtml(),
    ckCatatan(tt("Ada tagihan di kelompok yang salah? Betulkan lewat Periksa Rincian. Pilihan Anda diingat untuk invoice berikutnya.", "Is a charge in the wrong group? Fix it under Check the Lines. Your choice is remembered for later invoices.")),
  ]);
  bqGambarDaftarPilih();
  bqGambarInvoice(daftar, aktif);
  bqGambarRincian(aktif, paksaRincian);
  bqGambarHasil(aktif);
}
// Selagi mengetik: rinciannya sendiri tidak disentuh, hasilnya menyusul
let bqTunda = null;
function bqGambarNanti() {
  clearTimeout(bqTunda);
  bqTunda = setTimeout(() => bqTampil() && bqGambar(), 180);
}

/* ---------------- kelompok tagihan yang dibetulkan ---------------- */

/* Diingat per NAMA tagihan, jadi "AGENCY FEE" yang dipindah ke Handling
   berlaku juga di semua invoice lama & berikutnya. Kembali ke kelompok
   bawaannya = catatannya dihapus. */
async function bqIngatKelompok(desc, id) {
  const nama = bqNamaBaku(desc);
  if (!nama) return;
  delete bqKamus[nama];
  bqIngatan.clear();
  if (bqKelompok(desc) !== id) bqKamus[nama] = id;
  bqIngatan.clear();
  bqSusunRiwayat();
  if (canEdit() && !(await bqSimpanSetelan(BQ_KUNCI_KAMUS, { kamus: bqKamus }))) {
    showToast(tt("Kelompok tagihannya dipakai di sini, tetapi belum tersimpan untuk pengguna lain.", "The charge group is used here, but was not saved for other users."), "warning");
  }
}

/* ---------------- vendor yang dibandingkan ---------------- */

/* Semua vendor yang pernah diinput, dicentang = dibandingkan; vendor yang
   dikecualikan tanpa punya invoice di sini (JNE) ikut di daftarnya. */
function bqAturVendor() {
  const milik = new Map();
  bqHal.seluruh.forEach((k) => {
    const v = milik.get(k.vendorKunci) || { nama: k.vendor, n: 0, terakhir: "" };
    v.n++;
    if (k.tanggal > v.terakhir) v.terakhir = k.tanggal;
    milik.set(k.vendorKunci, v);
  });
  const vendor = [...milik.values()].sort((a, b) => (a.nama.toUpperCase() < b.nama.toUpperCase() ? -1 : 1));
  const lama = bqKecuali.filter((e) => !vendor.some((v) => bqKenaKecuali(e, v.nama)));
  const ket = (v) => tt(`${v.n} kiriman, terakhir ${fmtDate(v.terakhir)}`, `${v.n} shipment(s), last ${fmtDate(v.terakhir)}`);
  showPrompt({
    title: tt("Vendor yang Dibandingkan", "Vendors to Compare"),
    icon: "bi-funnel",
    desc: tt("Hapus centang vendor yang tidak perlu dibandingkan, misalnya kurir surat lokal atau vendor yang sudah tidak dipakai. Berlaku untuk semua pengguna.", "Untick the vendors you do not want to compare, e.g. local letter couriers or vendors you no longer use. This applies to all users."),
    okText: tt("Simpan", "Save"),
    fields: [
      {
        key: "vendor", type: "checks", kolom: 2, pilihSemua: vendor.length > 1, label: tt("Vendor", "Vendor"),
        value: vendor.filter((v) => !bqDikecualikan(v.nama)).map((v) => v.nama),
        options: vendor.map((v) => ({ value: v.nama, label: v.nama, hint: ket(v) })).concat(lama.map((e) => ({ value: e.nama, label: e.nama, hint: tt("belum ada invoicenya", "no invoices yet") }))),
      },
      { key: "tambah", label: tt("Kecualikan vendor lain", "Exclude another vendor"), placeholder: tt("mis. TIKI", "e.g. TIKI"), hint: tt("Semua vendor yang namanya memuat kata ini tidak dibandingkan. Pisahkan dengan koma jika lebih dari satu.", "Every vendor whose name contains this word is left out. Separate several with commas.") },
    ],
    onSubmit: async (isi) => {
      const ikut = new Set(isi.vendor);
      const daftar = bqKecuali.filter((e) => !(lama.includes(e) ? ikut.has(e.nama) : vendor.some((v) => ikut.has(v.nama) && bqKenaKecuali(e, v.nama))));
      const kena = (nama) => daftar.some((e) => bqKenaKecuali(e, nama));
      vendor.filter((v) => !ikut.has(v.nama) && !kena(v.nama)).forEach((v) => daftar.push({ nama: v.nama }));
      String(isi.tambah).split(",").map(fundDocNoRapikan).filter((n) => n && !kena(n)).forEach((nama) => daftar.push({ nama, kata: true }));
      if (vendor.length && vendor.every((v) => kena(v.nama))) return tt("Sisakan sedikitnya satu vendor untuk dibandingkan.", "Keep at least one vendor to compare.");
      bqKecuali = daftar;
      bqSusunRiwayat();
      bqGambar();
      if (await bqSimpanSetelan(BQ_KUNCI_KECUALI, { vendor: daftar })) showToast(tt("Vendor yang dibandingkan sudah disimpan.", "The vendors to compare are saved."), "success");
      else showToast(tt("Dipakai di sini, tetapi belum tersimpan untuk pengguna lain.", "Used here, but not saved for other users."), "warning");
      return "";
    },
  });
}

/* ---------------- Excel ---------------- */

async function bqUnduhExcel() {
  const h = bqHal.hasil;
  if (!h) return;
  const { subjek } = h;
  try {
    await ensureExcelJS();
    const wb = new ExcelJS.Workbook();
    const usd = bqHal.atur.mata === "USD";
    const angka = usd ? "#,##0.00" : LAP_FMT_IDR;
    const persen = "+0%;-0%;0%";
    const mata = usd ? "USD" : "Rp";
    const kolom = [[tt("Tagihan", "Charge"), 30, null, "kiri"], [tt("Harga satuan", "Unit price"), 22]]
      .concat(subjek ? [[`${tt("Invoice ini", "This invoice")} (${subjek.vendor})`, 22, angka], [tt("Dikali", "Times"), 20], [tt("Tagihan invoice ini", "This invoice's charge"), 20, angka]] : [], [[tt("Nilai tengah vendor", "Vendor median"), 20, angka]], subjek ? [[tt("Selisih", "Difference"), 12, persen]] : [], h.vendor.map((v) => [`${v.nama} (${v.kiriman.length}×)`, 22, angka]));
    const isi = h.baris.map((b) => [bqNamaTagihan(b.id), `${mata} ${bqDasarTeks(b.dasar)}`].concat(
      subjek ? [lapKosongNull(b.subjek), b.subjek == null ? "" : b.dasar === "kiriman" ? "1" : bqKaliTeks(subjek, b), b.subjek == null ? null : b.subjek * b.kali] : [], [lapKosongNull(b.patokan)], subjek ? [lapKosongNull(b.selisih)] : [], h.vendor.map((v) => (b.sel.has(v.kunci) ? b.sel.get(v.kunci).nilai : null))));
    const ws = lapLembarData(wb, tt("Perbandingan", "Comparison"), kolom, isi);
    if (subjek && h.acuan === "tanpa") {
      [["tanpa", tt("Total tanpa storage (tagihan yang sama)", "Total excl. storage (matching charges)")], ["dengan", tt("Total dengan storage (tagihan yang sama)", "Total incl. storage (matching charges)")]].slice(0, h.cara === "truk" ? 1 : 2).forEach(([k, judul]) => {
        const total = h.total[k];
        const r = ws.addRow([judul, mata, null, "", bqJumlah(subjek, k === "dengan") / h.kurs(subjek), total.n ? total.lain : null, total.selisih == null ? null : total.subjek / total.lain - 1].concat(h.vendor.map((v) => (v[k].n ? v[k].lain : null))));
        r.eachCell((c, n) => {
          c.font = { bold: true };
          c.numFmt = n === 7 ? persen : angka;
          c.alignment = { horizontal: n === 1 ? "left" : "center" };
        });
      });
    }
    // Hijau = vendor termurah; merah / hijau di Selisih = invoice ini lebih mahal / murah dari nilai tengah
    const warna = (c, argb) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb } });
    const awalVendor = subjek ? 8 : 4;
    h.baris.forEach((b, i) => {
      const arah = subjek && bqArah(b.selisih);
      if (arah === "mahal" || arah === "murah") warna(ws.getCell(i + 2, 7), arah === "mahal" ? "FFFBE3E0" : "FFDFF3E7");
      const n = h.vendor.findIndex((v) => v.kunci === bqTermurah(b, h));
      if (n >= 0) warna(ws.getCell(i + 2, awalVendor + n), "FFDFF3E7");
    });
    const sumber = [];
    const catat = (k, ini) => k.tagihan.forEach((pos, id) => pos.baris.forEach((x) => sumber.push([
      ini ? tt("Invoice ini", "This invoice") : tt("Pembanding", "Comparison"), k.vendor, x.vendorLain || "", x.invoice.nomor, x.invoice.surat, fmtDate(x.invoice.tanggal), k.blAwb, k.transaksi, k.terms, k.muatan, k.tujuan,
      ...[k.kg, k.tagih || (bqUdara(k) ? bqSatuan(k, "kg") : 0), k.cbm, /^Sea/.test(k.transaksi) ? bqSatuan(k, "wm") : 0, k.kontainer, k.hari, x.rit, k.kursInvoice].map((n) => lapKosongNull(n || null)), bqNamaTagihan(id), x.desc, x.nilai,
    ])));
    if (subjek) catat(subjek, true);
    h.setara.forEach((k) => catat(k, false));
    lapLembarData(wb, tt("Sumber", "Sources"), [
      [tt("Jenis", "Type"), 14], ["Vendor", 26, null, "kiri"], [tt("Ditagih oleh", "Billed by"), 20], [tt("No. Invoice", "Invoice No."), 24], [tt("No. Surat", "Letter No."), 24], [tt("Tanggal", "Date"), 13], ["BL/AWB", 26], [tt("Jenis Transaksi", "Transaction"), 15], ["Terms", 9], [tt("Muatan", "Load"), 9], [tt("Tujuan", "Destination"), 20],
      [tt("Berat kotor (kg)", "Gross (kg)"), 14, "#,##0.##"], [tt("Berat tagih (kg)", "Chargeable (kg)"), 14, "#,##0.##"], ["CBM", 10, "#,##0.000"], ["W/M", 10, "#,##0.###"], [tt("Kontainer", "Containers"), 11], [tt("Storage (hari)", "Storage (days)"), 12], [tt("Rit", "Trips"), 8], [tt("Kurs USD", "USD rate"), 11, "#,##0"],
      [tt("Kelompok", "Group"), 24], [tt("Uraian di invoice", "Description"), 34, null, "kiri"], [tt("Nilai sebelum PPN (Rp)", "Amount before VAT (IDR)"), 20, LAP_FMT_IDR],
    ], sumber);
    const buf = await wb.xlsx.writeBuffer();
    const tautan = document.createElement("a");
    tautan.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    tautan.download = `${tt("Banding-Quotation", "Quotation-Comparison")}_${[bqHal.atur.transaksi, bqHal.atur.terms, subjek && subjek.vendor].filter(Boolean).join("_").replace(/[^A-Za-z0-9_-]+/g, "-")}_${todayISO()}.xlsx`;
    document.body.appendChild(tautan);
    tautan.click();
    tautan.remove();
    setTimeout(() => URL.revokeObjectURL(tautan.href), 1000);
  } catch (e) {
    console.error(e);
    showToast(tt("Berkas Excel gagal dibuat.", "The Excel file could not be created."), "danger");
  }
}

/* ---------------- peristiwa ---------------- */

(function pasangBanding() {
  const hal = bqEl("viewBanding");
  if (!hal) return;
  const dokumen = (el) => bqHal.dok.find((d) => d.id === (el.closest("[data-bq-id]") || { dataset: {} }).dataset.bqId);
  const baris = (el) => {
    const d = dokumen(el);
    const tr = el.closest("[data-bq-baris]");
    return d && tr ? d.lines[Number(tr.dataset.bqBaris)] : null;
  };

  hal.addEventListener("input", (e) => {
    const el = e.target;
    const l = el.dataset.bqF && baris(el);
    if (l && el.dataset.bqF !== "bq") {
      if (el.dataset.bqF === "rit") l.rit = el.value;
      else if (el.dataset.bqF === "amount") {
        formatKotakRupiah(el);
        const v = adalahRumus(el.value) ? hitungRumus(el.value) : nilaiKotakDana(el.value, false);
        l.amount = typeof v === "number" && isFinite(v) ? v : 0;
      } else {
        const d = dokumen(el);
        l.desc = el.value;
        delete l.bq;
        el.closest("tr").querySelector('[data-bq-f="bq"]').innerHTML = bqOpsiKelompok(l, bqDokTruk(d), bqKelompokDok(d)[d.lines.indexOf(l)]);
      }
    } else if (el.dataset.bqDok && el.tagName !== "SELECT") dokumen(el)[el.dataset.bqDok] = el.value;
    else if (el.dataset.bqUkuran) {
      const x = bqSubjekAktif(bqDaftarSubjek());
      if (!x || !x.dok.length) return; // sudah diinput: disimpan saat selesai diketik ("change")
      const f = { beratKg: bqUdara(x.kiriman) ? "tagih" : "kg", volumeCbm: "cbm", storageHari: "hari", kontainer: "kontainer" }[el.dataset.bqUkuran];
      // Ditimpa di semua dokumennya, supaya menang atas ukuran jadwalnya
      x.dok.forEach((d) => (d.ukuran[f] = bqUkuranAngka(el.value, f === "cbm")));
    } else return;
    bqGambarNanti();
  });

  hal.addEventListener("change", (e) => {
    const el = e.target;
    if (el.id === "bqBerkas") {
      const berkas = [...el.files];
      el.value = "";
      bqBacaBerkas(berkas);
    } else if (el.id === "bqCari") {
      const k = bqHal.semua.find((x) => bqTeksPilih(x) === el.value);
      if (!k) return;
      el.value = "";
      if (!bqHal.pilihan.includes(k.kunci)) bqHal.pilihan.push(k.kunci);
      bqPilihSubjek(k.kunci);
      bqGambar();
    } else if (el.dataset.bqAtur) {
      const kelas = el.value.startsWith("kelas:");
      if (kelas) Object.assign(bqHal.atur, { tujuan: "", kelas: el.value.slice(6) });
      else bqHal.atur[el.dataset.bqAtur] = el.value;
      if (el.dataset.bqAtur === "transaksi") Object.assign(bqHal.atur, { muatan: "", tujuan: "", kelas: "auto" });
      bqGambar();
    } else if (el.dataset.bqDasar) {
      bqHal.dasar[el.dataset.bqDasar] = el.value;
      const id = el.dataset.bqDasar;
      bqGambar();
      fokuskan(hal.querySelector(`[data-bq-dasar="${CSS.escape(id)}"]`), { tanpaGulir: true });
    } else if (el.dataset.bqUkuran) {
      const x = bqSubjekAktif(bqDaftarSubjek());
      if (!x || x.dok.length) return;
      const n = bqUkuranAngka(el.value, el.dataset.bqUkuran === "volumeCbm");
      bqSimpanIsian(x.kiriman, el.dataset.bqUkuran, n).then((ok) => {
        if (ok) showToast(tt("Ukuran tersimpan di Pengajuan Dana-nya.", "The size is saved on its payment request."), "success");
        bqGambar();
      });
    } else if (el.dataset.bqIsi) bqIsiDilengkapi(el);
    else if (el.dataset.bqDok) {
      dokumen(el)[el.dataset.bqDok] = el.value;
      bqGambar();
    } else if (el.dataset.bqF === "bq") {
      const l = baris(el);
      const desc = el.closest("tr").querySelector('[data-bq-f="desc"]').value;
      const mobil = el.value.startsWith(BQ_TRUK);
      if (l && mobil) {
        l.mobil = el.value.slice(BQ_TRUK.length);
        delete l.bq;
      } else if (l) l.bq = el.value;
      // Tipe mobil & diskon milik baris itu saja; kelompok lain diingat untuk semua invoice bernama tagihan sama
      if (!mobil && !barisDiskon(l)) bqIngatKelompok(desc, el.value);
      bqGambar();
    }
  });

  function bqIsiDilengkapi(el) {
    const k = bqHal.semua.find((x) => x.kunci === el.closest("[data-bq-kunci]").dataset.bqKunci);
    const isian = el.dataset.bqIsi;
    const simpan = async (nilai) => {
      if (!k || !nilai) return;
      const td = el.closest("td");
      if (!(await bqSimpanIsian(k, isian, nilai))) return;
      td.classList.add("is-tersimpan");
      bqGambar();
    };
    if (el.value !== FUND_MOBIL_LAIN) return simpan(isian === "mobil" ? el.value : bqUkuranAngka(el.value, isian === "volumeCbm"));
    el.value = "";
    fundMobilTambah((nama) => {
      el.insertAdjacentHTML("afterbegin", `<option selected>${escapeHtml(nama)}</option>`);
      simpan(nama);
    });
  }

  hal.addEventListener("click", (e) => {
    const el = e.target.closest("button");
    if (!el) return;
    const d = dokumen(el);
    if (el.id === "btnBqReset") {
      Object.assign(bqHal, { dok: [], pilihan: [], aktif: "", atur: Object.assign({}, BQ_ATUR_AWAL), dasar: {}, lengkapi: false });
      bqHal.buka.clear();
      bqGambar();
    } else if (el.id === "btnBqManual") {
      const baru = bqDokumenBaru({ lines: [0, 1, 2].map(() => ({ desc: "", amount: 0, ppnRate: 0 })) });
      bqHal.aktif = baru.id;
      bqEl("bqRincian").hidden = false;
      bqGambar();
      fokuskan(bqEl("bqRincian").querySelector("input"));
    } else if (el.id === "btnBqExcel") bqUnduhExcel();
    else if (el.id === "btnBqVendor") bqAturVendor();
    else if (el.dataset.bqSubjek) {
      bqPilihSubjek(el.dataset.bqSubjek);
      bqGambar();
    } else if (el.hasAttribute("data-bq-rincian")) {
      bqEl("bqRincian").hidden = !bqEl("bqRincian").hidden;
      bqRincianUntuk = "";
      bqGambar();
      fokuskan(hal.querySelector("[data-bq-rincian]"), { tanpaGulir: true });
    } else if (el.dataset.bqBuka) {
      const id = el.dataset.bqBuka;
      if (!bqHal.buka.delete(id)) bqHal.buka.add(id);
      bqGambarHasil(bqSubjekAktif(bqDaftarSubjek()));
      fokuskan(hal.querySelector(`[data-bq-buka="${CSS.escape(id)}"]`), { tanpaGulir: true });
    } else if (el.hasAttribute("data-bq-muat")) bqMuat();
    else if (el.hasAttribute("data-bq-lengkapi")) {
      bqHal.lengkapi = !bqHal.lengkapi;
      bqEl("bqLengkapi").innerHTML = "";
      bqGambarHasil(bqSubjekAktif(bqDaftarSubjek()));
      const isian = bqEl("bqLengkapi").querySelector("[data-bq-isi]");
      fokuskan(isian || hal.querySelector("[data-bq-lengkapi]"), { tanpaGulir: !isian });
    } else if (el.hasAttribute("data-bq-longgar")) {
      Object.assign(bqHal.atur, { terms: "", muatan: "", bulan: "", tujuan: "" });
      bqGambar();
    } else if (d && el.hasAttribute("data-bq-dok-hapus")) {
      bqHal.dok = bqHal.dok.filter((x) => x !== d);
      const sisa = bqSubjekAktif(bqDaftarSubjek());
      bqPilihSubjek(sisa ? sisa.id : "");
      bqGambar();
    } else if (d && el.hasAttribute("data-bq-tambah")) {
      d.lines.push({ desc: "", amount: 0, ppnRate: 0 });
      bqGambar();
      fokuskan(bqEl("bqRincian").querySelector(`[data-bq-id="${d.id}"] tbody tr:last-child input`));
    } else if (d && el.hasAttribute("data-bq-hapus")) {
      d.lines.splice(Number(el.closest("[data-bq-baris]").dataset.bqBaris), 1);
      bqGambar();
    }
  });

  // Tab: klik & panah kiri / kanan (pola tablist); alamatnya yang menentukan tab-nya
  const pindah = (tab) => (location.hash = tab === "biaya" ? "#/banding/biaya" : "#/banding");
  bqEl("bqTabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-bq-tab]");
    if (b) pindah(b.dataset.bqTab);
  });
  bqEl("bqTabs").addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    pindah(bqHal.tab === "biaya" ? "banding" : "biaya");
    bqEl(`bqTab-${bqHal.tab === "biaya" ? "banding" : "biaya"}`).focus();
  });

  pasangZonaLepas(bqEl("bqPanelInvoice"), {
    teks: () => tt("Lepaskan invoice vendor di sini", "Drop the vendor invoice here"),
    lepas: bqBacaBerkas,
    mulai: danaPanaskanOcr,
  });
})();
