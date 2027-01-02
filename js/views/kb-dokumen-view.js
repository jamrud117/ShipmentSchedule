"use strict";

/* ==================================================================
   DOKUMEN BC (#/kb/dokumen) -- daftar & formulirnya (MODUL_KB)

     #/kb/dokumen                        daftar
     #/kb/dokumen/<id>                   satu dokumen
     #/kb/dokumen/baru-23                dokumen baru yang kosong
     #/kb/dokumen/baru-23-<id jadwal>    disalin dari jadwalnya; kalau jadwal
                                         itu sudah punya, dokumennya yang dibuka
     #/kb/dokumen/baru-262-<id dokumen>  BC 2.6.2 dari BC 2.6.1-nya

   Formulirnya bernomor seperti layar isian CEISA 4.0. Yang belum lengkap
   dihitung selagi diisi (kbPeriksa) dan tiap barisnya menuju kotaknya.
   Isinya terkunci begitu dikirim: untuk memperbaikinya statusnya
   dikembalikan ke Draft. Selain Exim: lihat saja.

   Hasil dari Bea Cukai -- dari host to host (Cek Status) atau dicatat
   sendiri -- ikut ke jadwalnya: No. Aju, No. SPPB, dan tahap dokumennya
   (kbKeJadwal).
================================================================== */

const kbDaftarDok = { jenis: "", status: "", cari: "", hal: 1, per: 10 };
let kbForm = null; // dokumen yang sedang dibuka: kolom kb_dokumen + { rute, tab, kotor }
const kbTerkunci = (f) => !kbExim() || !["draft", "ditolak"].includes(f.status);
const kbJadwalDok = (d) => (d.shipment_id ? semuaKiriman().find((s) => String(s.id) === String(d.shipment_id)) || null : null);
const kbNomorJadwal = (s) => s.invoice || s.masterBL || s.houseBL || s.noAju || "";
const kbSebutJadwal = (s) => [kbNomorJadwal(s), s.party].filter(Boolean).join(" · ") || tt("Jadwal tanpa nomor", "Schedule without a number");

/* ---------- daftar ---------- */

function kbDokCocok() {
  const kata = kbDaftarDok.cari.toUpperCase().split(/\s+/).filter(Boolean);
  return kbData.dokumen.filter((d) => {
    if (kbDaftarDok.jenis && d.jenis !== kbDaftarDok.jenis) return false;
    if (kbDaftarDok.status && d.status !== kbDaftarDok.status) return false;
    if (!kata.length) return true;
    const s = kbJadwalDok(d);
    const teks = [namaBc(d.jenis), d.nomor_aju, d.nomor_daftar, d.nomor_sppb, d.pihak, s && kbSebutJadwal(s)].join(" ").toUpperCase();
    return kata.every((k) => teks.includes(k));
  });
}
function kbBarisDokHtml(d) {
  const s = kbJadwalDok(d);
  return `<tr><td class="kb-utama"><a href="#/kb/dokumen/${d.id}"><b>${escapeHtml(namaBc(d.jenis))}</b><span>${escapeHtml(d.nomor_aju || tt("Belum bernomor aju", "No AJU number yet"))}</span></a></td>
    <td class="kb-utuh" data-label="${escapeAttr(tt("Tanggal", "Date"))}">${d.tanggal_aju ? fmtDate(d.tanggal_aju) : "—"}</td>
    <td data-label="${escapeAttr(tt("Pemasok / Penerima", "Supplier / Consignee"))}">${escapeHtml(d.pihak || "—")}</td>
    <td data-label="${escapeAttr(tt("Jadwal", "Schedule"))}">${s ? escapeHtml(kbNomorJadwal(s) || kbSebutJadwal(s)) : "—"}</td>
    <td class="kb-utuh" data-label="${escapeAttr(tt("No. Daftar", "Reg. No."))}">${d.nomor_daftar ? `${escapeHtml(d.nomor_daftar)}<small>${d.tanggal_daftar ? fmtDate(d.tanggal_daftar) : ""}</small>` : "—"}</td>
    <td data-label="Status">${kbPil(d.status)}</td></tr>`;
}
function kbGambarDaftarDok() {
  const cocok = kbDokCocok();
  const halAkhir = Math.max(1, Math.ceil(cocok.length / kbDaftarDok.per));
  kbDaftarDok.hal = Math.min(kbDaftarDok.hal, halAkhir);
  const awal = (kbDaftarDok.hal - 1) * kbDaftarDok.per;
  const saring = kbDaftarDok.cari || kbDaftarDok.jenis || kbDaftarDok.status;
  kbEl("kbDokDaftar").innerHTML = cocok.length
    ? `<div class="kb-tabel-wrap"><table class="kb-tabel"><thead><tr><th scope="col">${tt("Dokumen", "Document")}</th><th scope="col">${tt("Tanggal", "Date")}</th><th scope="col">${tt("Pemasok / Penerima", "Supplier / Consignee")}</th><th scope="col">${tt("Jadwal", "Schedule")}</th><th scope="col">${tt("No. Daftar", "Reg. No.")}</th><th scope="col">Status</th></tr></thead><tbody data-tanpa-judul>${cocok.slice(awal, awal + kbDaftarDok.per).map(kbBarisDokHtml).join("")}</tbody></table></div>`
    : saring
      ? kbKosongHtml("bi-search", tt("Tidak ada dokumen yang cocok.", "No documents match."))
      : kbKosongHtml("bi-file-earmark-text", tt("Belum ada dokumen BC.", "No BC documents yet."), kbExim() ? tt("Buat dari jadwal yang sudah ada, jadi tidak perlu mengetik ulang.", "Create one from an existing schedule, so nothing has to be typed again.") : "");
  gambarPaginasi(kbEl("kbDokHalaman"), { total: cocok.length, hal: kbDaftarDok.hal, per: kbDaftarDok.per, awalan: "kbdok", sebutan: tt("dokumen", "documents") });
}
function kbKerangkaDaftarDok() {
  const opsi = (daftar, nilai, semua) => `<option value="">${escapeHtml(semua)}</option>` + daftar.map(([k, n]) => `<option value="${k}"${k === nilai ? " selected" : ""}>${escapeHtml(n)}</option>`).join("");
  kbEl("kbIsi").innerHTML = `<section class="panel">
    <div class="panel-head hs-bar"><div class="hs-bar-judul"><h2><span>${tt("Dokumen BC", "BC Documents")}</span></h2></div>
      <div class="hs-bar-aksi"><div class="search-box hs-cari"><i class="bi bi-search" aria-hidden="true"></i>
          <input type="text" id="kbDokCari" autocomplete="off" placeholder="${escapeAttr(t("ph.cari"))}" value="${escapeAttr(kbDaftarDok.cari)}" aria-label="${escapeAttr(tt("Cari nomor aju, nomor daftar, atau nama", "Search an AJU number, registration number or name"))}">
          <button type="button" class="search-clear" data-cari-hapus title="${escapeAttr(tt("Kosongkan Pencarian", "Clear search"))}" aria-label="${escapeAttr(tt("Kosongkan pencarian", "Clear search"))}"><i class="bi bi-x-lg"></i></button></div>
        ${kbExim() ? `<button type="button" class="btn-teal hs-tambah" data-kb="buatdok"><i class="bi bi-plus-lg" aria-hidden="true"></i> <span>${tt("Buat Dokumen", "Create Document")}</span></button>
        <div class="dropdown hs-lain"><button type="button" class="btn-more" data-bs-toggle="dropdown" aria-expanded="false" title="${escapeAttr(tt("Aksi lainnya", "More actions"))}" aria-label="${escapeAttr(tt("Aksi lainnya", "More actions"))}"><i class="bi bi-three-dots-vertical" aria-hidden="true"></i></button>
          <ul class="dropdown-menu dropdown-menu-end copy-template-menu"><li><button type="button" class="dropdown-item" data-kb="impordok"><i class="bi bi-file-earmark-arrow-up" aria-hidden="true"></i> <span>${tt("Ambil dari Excel CEISA", "Import a CEISA Excel File")}</span></button></li></ul>
          <input type="file" id="kbDokBerkas" accept=".xlsx,.xls" hidden></div>` : ""}</div></div>
    <div class="hs-saring"><select class="control-select" id="kbDokJenis" aria-label="${escapeAttr(tt("Jenis dokumen", "Document type"))}">${opsi(KB_URUT_DOK.map((k) => [k, namaBc(k)]), kbDaftarDok.jenis, tt("Semua Dokumen", "All Documents"))}</select>
      <select class="control-select" id="kbDokStatus" aria-label="Status">${opsi(Object.keys(KB_STATUS).map((k) => [k, tt(...KB_STATUS[k].nama)]), kbDaftarDok.status, tt("Semua Status", "All Statuses"))}</select></div>
    <div id="kbDokDaftar"></div><div id="kbDokHalaman" class="hs-halaman"></div></section>`;
  kbGambarDaftarDok();
}

async function kbGambarDokumen(id) {
  if (id) return kbBukaForm(id);
  kbForm = null;
  if (!kbData.dokumen) {
    kbEl("kbIsi").innerHTML = `<section class="panel">${kbKosongHtml("bi-hourglass-split", tt("Memuat…", "Loading…"))}</section>`;
    try {
      await kbMuatDokumen();
    } catch (e) {
      kbEl("kbIsi").innerHTML = `<section class="panel">${kbKosongHtml("bi-wifi-off", tt("Dokumennya belum bisa dimuat.", "The documents could not be loaded."), kbGalat(e), kbTombol("ulang", "bi-arrow-clockwise", tt("Coba Lagi", "Try Again")))}</section>`;
      return;
    }
    if (!kbTampil() || kbHal.tab !== "dokumen" || kbHal.id) return;
  }
  kbKerangkaDaftarDok();
}
KB_TAB.dokumen.gambar = kbGambarDokumen;
KB_TAB.dokumen.bahasa = () => (kbForm ? kbGambarForm() : kbGambarIsi());

/* ---------- membuat ---------- */

// Jadwal yang cocok untuk dokumen ini, terbaru dulu; yang sudah punya dokumennya tidak ditawarkan
function kbCalonJadwal(jenis) {
  const buku = KB_DOK[jenis].buku;
  const punya = new Set(kbData.dokumen.filter((d) => d.jenis === jenis && d.status !== "batal").map((d) => String(d.shipment_id)));
  return semuaKiriman()
    .filter((s) => buku.includes(bukuJadwal(s)) && !punya.has(String(s.id)))
    .sort((a, b) => String(b.etd || b.eta || "").localeCompare(String(a.etd || a.eta || "")))
    .slice(0, 200);
}
function kbBuatDokumen() {
  showPrompt({
    title: tt("Buat Dokumen BC", "Create a BC Document"),
    icon: "bi-file-earmark-plus",
    fields: [{
      key: "jenis", type: "kartu", label: tt("Barangnya ke mana?", "Where are the goods going?"),
      options: KB_URUT_DOK.map((k) => ({ value: k, label: namaBc(k), icon: KB_DOK[k].arah === "masuk" ? "bi-box-arrow-in-down" : "bi-box-arrow-up-right", hint: tt(...KB_KAPAN[k]) })),
    }],
    onSubmit: (v) => void setTimeout(kbPilihSumber, 350, v.jenis),
  });
}
// Langkah kedua: dari jadwal / BC 2.6.1 yang mana, atau kosong
function kbPilihSumber(jenis) {
  const calon = jenis === "262"
    ? kbData.dokumen.filter((d) => d.jenis === "261" && !["draft", "ditolak", "batal"].includes(d.status)).map((d) => [d.id, [d.nomor_daftar || d.nomor_aju, d.pihak, d.tanggal_daftar && fmtDate(d.tanggal_daftar)].filter(Boolean).join(" · ")])
    : KB_DOK[jenis].buku.length ? kbCalonJadwal(jenis).map((s) => [s.id, [kbSebutJadwal(s), fmtDate(s.mode === "export" ? effectiveEtd(s) : effectiveEta(s))].filter((x) => x && x !== "—").join(" · ")]) : [];
  const buka = (sumber) => (location.hash = `#/kb/dokumen/baru-${jenis}${sumber ? "-" + encodeURIComponent(sumber) : ""}`);
  if (!calon.length) return buka("");
  showPrompt({
    title: tt(`Buat ${namaBc(jenis)}`, `Create ${namaBc(jenis)}`),
    icon: "bi-file-earmark-plus",
    okText: tt("Lanjut", "Continue"),
    tanpaPintasan: true,
    fields: [{
      key: "sumber", type: "select", label: jenis === "262" ? tt("Barang dari BC 2.6.1 yang mana?", "Which BC 2.6.1 are the goods from?") : tt("Salin dari jadwal", "Copy from a schedule"),
      value: String(calon[0][0]), options: calon.map(([k, n]) => ({ value: String(k), label: n })).concat([{ value: "", label: tt("Kosong, saya isi sendiri", "Blank, I will fill it in") }]),
    }],
    onSubmit: (v) => void setTimeout(buka, 0, v.sumber),
  });
}
function kbFormBaru(jenis, isi, lain) {
  return Object.assign({ id: null, versi: 0, jenis, arah: KB_DOK[jenis].arah, status: "draft", nomor_aju: "", tanggal_aju: todayISO(), shipment_id: null, asal_id: null, isi, tab: "header", kotor: false }, lain);
}
// BC 2.6.2: barang & pihaknya dari BC 2.6.1, yang menjadi dokumen asalnya
function kbIsiDari261(asal) {
  const isi = kbIsiAwal("262");
  isi.pihak[9] = Object.assign({}, asal.isi.pihak[8]);
  ["kodeValuta", "ndpbm", "kodeTujuanPengiriman"].forEach((k) => asal.isi.kepala[k] && (isi.kepala[k] = asal.isi.kepala[k]));
  isi.barang = asal.isi.barang.map((b, i) => Object.assign({}, b, { asalKode: "261", asalNomor: asal.nomor_daftar || "", asalTanggal: asal.tanggal_daftar || "", asalAju: asal.nomor_aju || "", asalSeri: i + 1 }));
  isi.kemasan = (asal.isi.kemasan || []).map((x) => Object.assign({}, x));
  return isi;
}

async function kbBukaForm(id) {
  if (kbForm && kbForm.rute === id) return kbGambarForm();
  const wadah = kbEl("kbIsi");
  const masih = () => kbTampil() && kbHal.tab === "dokumen" && kbHal.id === id;
  wadah.innerHTML = `<section class="panel">${kbKosongHtml("bi-hourglass-split", tt("Memuat…", "Loading…"))}</section>`;
  try {
    await Promise.all([kbData.dokumen || kbMuatDokumen(), kbMuatBarang(), masterMuat()]);
    const baru = /^baru-(\d+)(?:-(.+))?$/.exec(id);
    let form;
    if (baru && KB_DOK[baru[1]] && kbExim()) {
      const [, jenis, sumber] = baru;
      if (sumber && jenis !== "262") {
        // Alamatnya dibuka langsung: jadwalnya belum dimuat; router() dijalankan lagi sesudahnya
        if (!shipmentsLoaded) return;
        const ada = kbData.dokumen.find((d) => d.jenis === jenis && String(d.shipment_id) === sumber && d.status !== "batal");
        if (ada) return masih() && gantiHalaman(`#/kb/dokumen/${ada.id}`);
        const s = semuaKiriman().find((x) => String(x.id) === sumber);
        form = s ? kbFormBaru(jenis, kbIsiDariJadwal(s, jenis), { shipment_id: String(s.id), nomor_aju: bcDariAju(s.noAju) === jenis ? s.noAju : "", kotor: true }) : kbFormBaru(jenis, kbIsiAwal(jenis));
      } else if (sumber) {
        const asal = await kbBukaDokumen(sumber);
        form = asal ? kbFormBaru(jenis, kbIsiDari261(asal), { asal_id: asal.id, kotor: true }) : kbFormBaru(jenis, kbIsiAwal(jenis));
      } else form = kbFormBaru(jenis, kbIsiAwal(jenis));
    } else {
      const baris = baru ? null : await kbBukaDokumen(id);
      if (!masih()) return;
      if (!baris) {
        showToast(tt("Dokumen itu sudah tidak ada.", "That document no longer exists."), "warning");
        return gantiHalaman("#/kb/dokumen");
      }
      form = Object.assign({ tab: "header", kotor: false }, baris);
    }
    if (!masih()) return;
    form.rute = id;
    // Bagian yang tidak ada di isian lama tetap bisa digambar
    form.isi = Object.assign({ kepala: {}, pihak: {}, dokumen: [], kemasan: [], kontainer: [], jaminan: [], barang: [] }, form.isi);
    kbForm = form;
    kbGambarForm();
  } catch (e) {
    if (masih()) wadah.innerHTML = `<section class="panel">${kbKosongHtml("bi-wifi-off", tt("Dokumennya belum bisa dibuka.", "The document could not be opened."), kbGalat(e), kbTombol("ulang", "bi-arrow-clockwise", tt("Coba Lagi", "Try Again")))}</section>`;
  }
}

/* ---------- formulir ---------- */

const KB_TAB_FORM = {
  header: [["Header", "Header"], kbTabHeader],
  entitas: [["Entitas", "Parties"], kbTabEntitas],
  dokumen: [["Dokumen", "Documents"], () => kbBarisHtml("dokumen")],
  pengangkut: [["Pengangkut", "Transport"], () => kbBagianIsian("pengangkut")],
  kemasan: [["Kemasan & Peti Kemas", "Packages & Containers"], () => kbBarisHtml("kemasan") + kbBarisHtml("kontainer")],
  transaksi: [["Transaksi", "Transaction"], kbTabTransaksi],
  barang: [["Barang", "Items"], kbTabBarang],
  pungutan: [["Pungutan", "Duties & Taxes"], kbTabPungutan],
  pernyataan: [["Pernyataan", "Declaration"], () => kbBagianIsian("pernyataan")],
};
const kbTabForm = (f) => Object.keys(KB_TAB_FORM).filter((k) => k !== "pungutan" || KB_DOK[f.jenis].pungutan);

// Satu kotak isian; alamatnya "kepala.ndpbm", "pihak.5.nama", "dokumen.0.nomor"
function kbKotakForm(alamat, f, lebar) {
  const nilai = alamat.split(".").reduce((x, k) => (x == null ? x : x[k]), kbForm.isi);
  return dpbKotakHtml({
    id: `kbf-${alamat.replace(/\./g, "-")}`, label: tt(...f.label), nilai, lebar: lebar == null ? f.lebar : lebar,
    jenis: f.pilihan ? "pilihan" : f.angka ? "angka" : f.jenis, pilihan: f.pilihan && kbPilihan(f, kbForm.jenis), alamat: `data-kbf="${alamat}"`,
  });
}
// Semua isian kepala sebuah tab, per bagian
function kbBagianIsian(tab, kecuali) {
  const isian = KB_ISIAN.filter((f) => f.tab === tab && f.bagian !== kecuali && kbIsianBerlaku(f, kbForm.jenis));
  return [...new Set(isian.map((f) => f.bagian))].map((b) => dpbBagian(tt(...KB_BAGIAN[b]), isian.filter((f) => f.bagian === b).map((f) => kbKotakForm(`kepala.${f.k}`, f)).join(""))).join("");
}
function kbTabHeader() {
  const f = kbForm;
  const aju = `<div class="s8"><label class="form-label" for="kbfAju">${tt("Nomor Aju", "AJU No.")}</label><div class="kb-aju"><input type="text" class="form-control" id="kbfAju" data-kbf-dok="nomor_aju" value="${escapeAttr(f.nomor_aju || "")}" maxlength="32" autocomplete="off" spellcheck="false" placeholder="${escapeAttr(`${f.jenis.padStart(6, "0")}XXXXXX…`)}">${f.nomor_aju || kbTerkunci(f) ? "" : kbTombol("ambilaju", "bi-123", tt("Ambil Nomor", "Get a Number"))}</div></div>
    <div class="s4"><label class="form-label" for="kbfAjuTgl">${tt("Tanggal Aju", "AJU Date")}</label><input type="date" class="form-control" id="kbfAjuTgl" data-kbf-dok="tanggal_aju" value="${escapeAttr(f.tanggal_aju || "")}"></div>`;
  return dpbBagian(tt("Pengajuan", "Submission"), aju, { catatan: [tt("Nomornya: kode dokumen, kode perusahaan, tanggal, lalu nomor urut.", "The number: document code, company code, date, then a running number."), tt("Nomor yang sudah dibuat di portal bisa ditempel di sini.", "A number already created on the portal can be pasted here.")] }) + kbBagianIsian("header");
}
function kbTabEntitas() {
  return ["3", KB_DOK[kbForm.jenis].lawan, "7"].map((p) => dpbBagian(tt(...KB_PIHAK[p].label), KB_PIHAK[p].isian.map((k) => kbKotakForm(`pihak.${p}.${k}`, KB_PIHAK_ISIAN[k])).join(""))).join("");
}
function kbBarisHtml(kunci) {
  const def = KB_BARIS[kunci];
  const baris = kbForm.isi[kunci];
  const kunciForm = kbTerkunci(kbForm);
  const lajur = def.kolom.map((f) => (/px$/.test(f.lajur) ? f.lajur : `minmax(0, ${f.lajur})`)).join(" ");
  const isi = `<div class="kb-baris-daftar" style="--lajur:${lajur}">${baris.length ? `<div class="kb-baris kb-baris--kepala" aria-hidden="true">${def.kolom.map((f) => `<span>${kbT(f.label)}</span>`).join("")}<span></span></div>` : ""}
    ${baris.map((x, i) => `<div class="kb-baris">${def.kolom.map((f) => kbKotakForm(`${kunci}.${i}.${f.k}`, f, "")).join("")}${kunciForm ? "<span></span>" : `<button type="button" class="icon-btn danger" data-kb="buangbaris" data-daftar="${kunci}" data-i="${i}" title="${escapeAttr(tt("Hapus baris", "Delete row"))}" aria-label="${escapeAttr(tt(`Hapus baris ${i + 1}`, `Delete row ${i + 1}`))}"><i class="bi bi-trash" aria-hidden="true"></i></button>`}</div>`).join("")}
    ${!baris.length ? `<p class="dpb-kosong">${tt("Belum ada.", "None yet.")}</p>` : ""}
    ${kunciForm ? "" : `<button type="button" class="btn-quiet kb-tambah" data-kb="tambahbaris" data-daftar="${kunci}"><i class="bi bi-plus-lg" aria-hidden="true"></i> ${kbT(def.tambah)}</button>`}</div>`;
  return dpbBagian(tt(...def.judul), isi, { mentah: true });
}

const kbSelHitung = (id, label, nilai, lebar) => dpbBacaHtml({ id: `kbh-${id}`, label, nilai, hitung: true, lebar, kanan: true });
function kbHitunganHtml() {
  const { jenis, isi } = kbForm;
  const h = kbHitung(isi, jenis);
  const angka = (n, d = 2) => (n ? formatNumberValue(kbBulat(n, d)) : "");
  const sel = KB_DOK[jenis].impor
    ? kbSelHitung("nilai", tt("Nilai Barang", "Goods Value"), angka(h.nilai)) + (jenis === "23" ? kbSelHitung("cif", tt("Nilai CIF", "CIF Value"), angka(h.cif)) : "") + kbSelHitung("pabean", tt("Nilai Pabean (Rp)", "Customs Value (IDR)"), angka(h.pabean))
    : "";
  return sel + (["25", "27", "40", "41"].includes(jenis) ? kbSelHitung("harga", tt("Harga Penyerahan (Rp)", "Delivery Price (IDR)"), angka(h.harga)) : "")
    + kbSelHitung("netto", tt("Berat Bersih (kg)", "Net Weight (kg)"), angka(h.netto, 4)) + kbSelHitung("bruto", tt("Berat Kotor (kg)", "Gross Weight (kg)"), angka(h.bruto, 4));
}
function kbTabTransaksi() {
  return kbBagianIsian("transaksi") + dpbBagian(tt("Jumlah dari Daftar Barang", "Totals from the Item List"), `<div class="fgrid" id="kbHitungan">${kbHitunganHtml()}</div>`, { mentah: true });
}

function kbTabBarang() {
  const { jenis, isi } = kbForm;
  const def = KB_DOK[jenis];
  const kunci = kbTerkunci(kbForm);
  const nilai = (b) => (def.impor && kbAngka(b.nilai) ? formatNumberValue(kbBulat(kbAngka(b.nilai), 2)) : b.harga ? `Rp ${formatNumberValue(kbBulat(kbAngka(b.harga), 2))}` : "—");
  const ikon = (aksi, i, gambar, id, en, kelas) => `<button type="button" class="icon-btn${kelas || ""}" data-kb="${aksi}" data-i="${i}" title="${escapeAttr(tt(id, en))}" aria-label="${escapeAttr(tt(`${id} ${i + 1}`, `${en} ${i + 1}`))}"><i class="bi ${gambar}" aria-hidden="true"></i></button>`;
  const asal = (b) => ((b.bahan || []).length ? tt(`${b.bahan.length} bahan baku`, `${b.bahan.length} material(s)`) : b.asalNomor ? `${namaBc(b.asalKode)} ${b.asalNomor}` : "—");
  const baris = isi.barang.map((b, i) => `<tr id="kbBarang-${i}"><td class="dpb-no">${i + 1}</td><td>${escapeHtml(b.kode || "—")}</td><td>${escapeHtml(b.hs || "—")}</td><td class="dpb-uraian">${escapeHtml(b.uraian || "—")}</td>
      <td>${escapeHtml([b.jumlah ? formatNumberValue(b.jumlah) : "—", b.satuan].filter(Boolean).join(" "))}</td><td>${nilai(b)}</td>${def.asal ? `<td>${escapeHtml(asal(b))}</td>` : ""}
      <td class="dpb-aksi"><div class="kb-aksi">${kunci ? "" : (def.bahan ? ikon("bahan", i, "bi-diagram-3", "Bahan baku barang", "Materials of item") : "") + ikon("ubahbarang", i, "bi-pencil", "Ubah barang", "Edit item") + ikon("buangbarang", i, "bi-trash", "Hapus barang", "Delete item", " danger")}</div></td></tr>`).join("");
  const tabel = isi.barang.length
    ? `<div class="dpb-tabel-gulir"><table class="dpb-tabel dpb-tabel-barang"><thead><tr><th scope="col">${tt("Seri", "Serial")}</th><th scope="col">${tt("Kode Barang", "Item Code")}</th><th scope="col">HS Code</th><th scope="col">${tt("Uraian Barang", "Description")}</th><th scope="col">${tt("Jumlah", "Quantity")}</th><th scope="col">${tt("Nilai", "Value")}</th>${def.asal ? `<th scope="col">${tt("Asal", "Source")}</th>` : ""}<th scope="col"></th></tr></thead><tbody>${baris}</tbody></table></div>`
    : `<p class="dpb-kosong">${tt("Belum ada barang.", "No items yet.")}</p>`;
  const tombol = kunci ? "" : `<div class="kb-baris-daftar"><button type="button" class="btn-quiet kb-tambah" data-kb="tambahbarang"><i class="bi bi-plus-lg" aria-hidden="true"></i> ${tt("Tambah Barang", "Add Item")}</button>${def.bahan && isi.barang.length ? `<button type="button" class="btn-quiet kb-tambah" data-kb="konversibahan"><i class="bi bi-diagram-3" aria-hidden="true"></i> ${tt("Isi Bahan Baku dari Konversi", "Fill Materials from Conversions")}</button>` : ""}</div>`;
  const bahan = isi.barang.flatMap((b, i) => (b.bahan || []).map((x, j) => ({ x, i, j })));
  const tabelBahan = !bahan.length ? "" : dpbBagian(tt("Bahan Baku", "Raw Materials"), `<div class="dpb-tabel-gulir"><table class="dpb-tabel dpb-tabel-barang"><thead><tr><th scope="col">${tt("Barang", "Item")}</th><th scope="col">${tt("Kode", "Code")}</th><th scope="col">${tt("Uraian", "Description")}</th><th scope="col">${tt("Jumlah", "Quantity")}</th><th scope="col">${tt("Nilai", "Value")}</th><th scope="col">${tt("Dokumen Asal", "Source Document")}</th><th scope="col"></th></tr></thead><tbody>${bahan
    .map(({ x, i, j }) => `<tr><td class="dpb-no">${i + 1}</td><td>${escapeHtml(x.kode || "—")}</td><td class="dpb-uraian">${escapeHtml(x.uraian || "—")}</td><td>${escapeHtml([formatNumberValue(kbAngka(x.jumlah)) || "—", x.satuan].filter(Boolean).join(" "))}</td><td>${x.impor ? formatNumberValue(kbAngka(x.nilai)) || "—" : x.harga ? `Rp ${formatNumberValue(kbAngka(x.harga))}` : "—"}</td><td>${escapeHtml(x.asalNomor ? `${namaBc(x.asalKode)} ${x.asalNomor}` : x.asalKode ? namaBc(x.asalKode) : "—")}</td>
      <td class="dpb-aksi"><div class="kb-aksi">${kunci ? "" : `<button type="button" class="icon-btn" data-kb="ubahbahan" data-i="${i}" data-j="${j}" title="${escapeAttr(tt("Ubah bahan", "Edit material"))}" aria-label="${escapeAttr(tt("Ubah bahan", "Edit material"))}"><i class="bi bi-pencil" aria-hidden="true"></i></button><button type="button" class="icon-btn danger" data-kb="buangbahan" data-i="${i}" data-j="${j}" title="${escapeAttr(tt("Hapus bahan", "Delete material"))}" aria-label="${escapeAttr(tt("Hapus bahan", "Delete material"))}"><i class="bi bi-trash" aria-hidden="true"></i></button>`}</div></td></tr>`).join("")}</tbody></table></div>`, { mentah: true });
  return dpbBagian(tt("Barang", "Items"), tabel + tombol, { mentah: true }) + tabelBahan;
}

function kbTabPungutan() {
  const { jenis, isi } = kbForm;
  const h = kbHitung(isi, jenis);
  const baris = Object.entries(h.pungutan).map(([j, x]) => `<tr><th scope="row">${j === "BM" ? tt("Bea Masuk", "Import Duty") : j}</th><td>${kbT(KB_NAMA_PERLAKUAN[x.cara])}</td><td class="dpb-angka">${fmtRp(x.nilai)}</td></tr>`).join("");
  return dpbBagian(tt("Perkiraan Pungutan", "Estimated Duties & Taxes"), `<div class="dpb-tabel-gulir"><table class="dpb-tabel kb-tabel-pungutan"><thead><tr><th scope="col">${tt("Pungutan", "Levy")}</th><th scope="col">${tt("Perlakuan", "Treatment")}</th><th scope="col" class="dpb-angka">${tt("Jumlah", "Amount")}</th></tr></thead><tbody>${baris}<tr class="dpb-total"><th scope="row">Total</th><td></td><td class="dpb-angka">${fmtRp(h.totalPungutan)}</td></tr></tbody></table></div>`, {
    mentah: true,
    catatan: [tt("Dihitung dari tarif tiap barang. Angka resminya dihitung CEISA.", "Worked out from each item's rates. The official figures come from CEISA."), jenis === "25" ? tt("Barang jadi dihitung dari bahan baku impornya, ditambah PPN bahan asal dalam negeri.", "Finished goods are worked out from their imported materials, plus the PPN on domestic materials.") : ""].filter(Boolean),
  }) + (KB_DOK[jenis].jaminan ? kbBarisHtml("jaminan") : "");
}

// Draft -> Terkirim -> Terdaftar -> SPPB -> Selesai
const KB_ALUR = ["draft", "terkirim", "terdaftar", "sppb", "selesai"];
function kbAlurHtml(f) {
  const kini = KB_ALUR.indexOf(f.status);
  if (kini < 0) return "";
  const ket = { terdaftar: f.nomor_daftar, sppb: f.nomor_sppb, selesai: f.tanggal_selesai && fmtDate(f.tanggal_selesai) };
  return `<ol class="kb-alur">${KB_ALUR.map((k, i) => `<li class="${i < kini ? "is-lewat" : i === kini ? "is-kini" : ""}"${i === kini ? ' aria-current="step"' : ""}><span class="kb-alur-titik" aria-hidden="true">${i < kini || f.status === "selesai" ? '<i class="bi bi-check-lg"></i>' : i + 1}</span><span><b>${kbT(KB_STATUS[k].nama)}</b>${ket[k] ? `<small>${escapeHtml(ket[k])}</small>` : ""}</span></li>`).join("")}</ol>`;
}

function kbGambarForm() {
  const f = kbForm;
  const kunci = kbTerkunci(f);
  const s = kbJadwalDok(f);
  const lain = [
    kbExim() && ["unduhexcel", "bi-file-earmark-excel", tt("Unduh Excel CEISA", "Download CEISA Excel")],
    kbExim() && ["salinjson", "bi-braces", tt("Salin JSON Host to Host", "Copy Host to Host JSON")],
    kbExim() && f.id && f.status === "draft" && ["hapusdok", "bi-trash", tt("Hapus Dokumen", "Delete Document"), " text-danger"],
    kbExim() && f.id && !["draft", "batal"].includes(f.status) && ["bataldok", "bi-slash-circle", tt("Tandai Batal", "Mark as Cancelled"), " text-danger"],
  ].filter(Boolean);
  kbEl("kbIsi").innerHTML = `<section class="panel kb-form">
      <div class="panel-head kb-kepala"><h2><span>${escapeHtml(namaBc(f.jenis))}</span></h2><span class="panel-head-note">${escapeHtml(ketBc(f.jenis))}</span>${kbPil(f.status)}${f.jalur ? `<span class="kb-pil kb-pil--${f.jalur === "merah" ? "buruk" : "baik"}">${f.jalur === "merah" ? tt("Jalur Merah", "Red Lane") : tt("Jalur Hijau", "Green Lane")}</span>` : ""}
        <div class="mst-aksi">${s ? `<a class="btn btn-form-cancel mst-tombol" href="#/edit/${encodeURIComponent(s.id)}"${bolehBuka("form") ? "" : " hidden"}><i class="bi bi-calendar3" aria-hidden="true"></i> <span>${tt("Buka Jadwal", "Open Schedule")}</span></a>` : ""}
          ${lain.length ? `<div class="dropdown hs-lain"><button type="button" class="btn-more" data-bs-toggle="dropdown" aria-expanded="false" title="${escapeAttr(tt("Aksi lainnya", "More actions"))}" aria-label="${escapeAttr(tt("Aksi lainnya", "More actions"))}"><i class="bi bi-three-dots-vertical" aria-hidden="true"></i></button><ul class="dropdown-menu dropdown-menu-end copy-template-menu">${lain.map(([aksi, ikon, teks, kelas]) => `<li><button type="button" class="dropdown-item${kelas || ""}" data-kb="${aksi}"><i class="bi ${ikon}" aria-hidden="true"></i> <span>${escapeHtml(teks)}</span></button></li>`).join("")}</ul></div>` : ""}</div></div>
      ${kbAlurHtml(f)}
      <div class="panel-body dpb-isi kb-form-isi">
        ${kunci && kbExim() && f.status !== "batal" ? `<p class="kb-kabar" data-tanpa-judul><i class="bi bi-lock" aria-hidden="true"></i><span>${tt("Isinya terkunci karena sudah dikirim. Untuk memperbaikinya, ubah statusnya ke Draft.", "The contents are locked because the document has been sent. To correct it, set its status back to Draft.")}</span></p>` : ""}
        <details class="kb-kurang" id="kbKurang" hidden data-tanpa-judul><summary></summary><ul></ul></details>
        <div class="dpb-tabs" id="kbFormTabs" role="tablist" aria-label="${escapeAttr(namaBc(f.jenis))}"></div>
        <div id="kbFormIsi" role="tabpanel"></div>
      </div></section>
    ${kbExim() ? `<div class="page-form-actions-row kb-bilah"><div class="page-form-actions-inner"><span class="form-validity" id="kbKeadaan" role="status"></span><div class="page-form-actions-btns" id="kbTombolForm"></div></div></div>` : ""}`;
  const alur = document.querySelector(".kb-alur");
  if (alur) kbGeserKe(alur, alur.querySelector(".is-kini"));
  kbGambarTabForm();
  kbGambarBilah();
}
function kbGambarTabForm(fokus) {
  const f = kbForm;
  const daftar = kbTabForm(f);
  if (!daftar.includes(f.tab)) f.tab = "header";
  kbEl("kbFormTabs").innerHTML = daftar.map((k, i) => `<button type="button" class="dpb-tab${k === f.tab ? " is-aktif" : ""}" role="tab" id="kbFormTab-${k}" data-kb-form-tab="${k}" aria-selected="${k === f.tab}" aria-controls="kbFormIsi" tabindex="${k === f.tab ? 0 : -1}"><span class="dpb-tab-no">${i + 1}</span>${kbT(KB_TAB_FORM[k][0])}</button>`).join("");
  kbGeserKe(kbEl("kbFormTabs"), kbEl(`kbFormTab-${f.tab}`));
  const wadah = kbEl("kbFormIsi");
  wadah.setAttribute("aria-labelledby", `kbFormTab-${f.tab}`);
  wadah.innerHTML = KB_TAB_FORM[f.tab][1]();
  if (kbTerkunci(f)) wadah.querySelectorAll("input, select, textarea").forEach((el) => Object.assign(el, { disabled: true, placeholder: "" }));
  const i = daftar.indexOf(f.tab);
  // Enter di isian terakhir: tab berikutnya; di tab terakhir: Simpan
  delete wadah.dataset.enterKirim;
  delete wadah.dataset.enterAkhir;
  if (i < daftar.length - 1) wadah.dataset.enterKirim = `#kbFormTab-${daftar[i + 1]}`;
  else wadah.dataset.enterAkhir = '[data-kb="simpandok"]';
  kbGambarKurang();
  if (fokus === "isian") fokusIsianPertama(wadah, { pertama: true });
  else if (fokus === "tab") kbEl(`kbFormTab-${f.tab}`).focus();
}
// Yang belum lengkap: daftarnya, jumlahnya di tab & di bilah bawah
function kbGambarKurang() {
  const f = kbForm;
  const kotak = kbEl("kbKurang");
  const kurang = kbTerkunci(f) ? [] : kbPeriksa(f);
  f.kurang = kurang;
  kotak.hidden = !kurang.length;
  if (kurang.length) {
    kotak.querySelector("summary").textContent = tt(`${kurang.length} isian belum lengkap`, `${kurang.length} thing(s) still missing`);
    kotak.querySelector("ul").innerHTML = kurang.map((x, i) => `<li><button type="button" data-kb="kekurang" data-i="${i}">${escapeHtml(x.teks)}</button></li>`).join("");
  }
  document.querySelectorAll("#kbFormTabs [data-kb-form-tab]").forEach((b) => b.classList.toggle("is-kurang", kurang.some((x) => x.tab === b.dataset.kbFormTab)));
  kbGambarKeadaan();
}
function kbGambarKeadaan() {
  const el = kbEl("kbKeadaan");
  if (!el) return;
  const f = kbForm;
  const [ikon, teks, kelas] = f.status === "batal" ? ["bi-slash-circle", tt("Dibatalkan", "Cancelled"), ""]
    : kbTerkunci(f) ? ["bi-lock", tt("Sudah dikirim", "Already sent"), ""]
    : f.kotor ? ["bi-circle-fill", tt("Belum disimpan", "Not saved yet"), " form-validity--warn"]
    : f.kurang && f.kurang.length ? ["bi-exclamation-circle", tt(`${f.kurang.length} isian belum lengkap`, `${f.kurang.length} thing(s) still missing`), " form-validity--warn"]
    : ["bi-check-circle", tt("Siap diajukan", "Ready to submit"), " form-validity--ok"];
  el.className = `form-validity${kelas}`;
  el.innerHTML = `<i class="bi ${ikon}" aria-hidden="true"></i> ${escapeHtml(teks)}`;
}
function kbGambarBilah() {
  const wadah = kbEl("kbTombolForm");
  if (!wadah) return;
  const f = kbForm;
  const h2h = kbJalur() === "h2h";
  const kunci = kbTerkunci(f);
  const tombol = [f.id && ["statusdok", "bi-flag", tt("Catat Status", "Record Status")]];
  if (h2h && !kunci) tombol.push(["kirimdok", "bi-send", tt("Kirim ke CEISA", "Send to CEISA")]);
  else if (h2h && ["terkirim", "terdaftar", "sppb"].includes(f.status)) tombol.push(["cekstatus", "bi-arrow-repeat", tt("Cek Status", "Check Status")]);
  else if (!kunci) tombol.push(["unduhexcel", "bi-file-earmark-excel", tt("Unduh Excel", "Download Excel")]);
  const keluarMasuk = ["sppb", "selesai"].includes(f.status);
  if (keluarMasuk && f.tercatat == null) kbPeriksaTercatat(f);
  const utama = !kunci ? ["simpandok", "bi-check2", tt("Simpan", "Save")]
    : !keluarMasuk || f.tercatat == null ? null
    : f.tercatat ? ["lihatmutasi", "bi-arrow-left-right", tt("Lihat Mutasinya", "View Its Movements")]
    : ["catatinventory", "bi-journal-plus", tt("Catat ke IT Inventory", "Record in IT Inventory")];
  wadah.innerHTML = tombol.filter(Boolean).map(([a, i, x]) => kbTombol(a, i, x, "btn btn-form-cancel")).join("") + (utama ? kbTombol(...utama, "btn-primary-navy btn-save-primary") : "");
  const simpan = wadah.querySelector('[data-kb="simpandok"]');
  if (simpan) simpan.dataset.pintasan = "Mod+S";
}

// Barangnya sudah masuk buku mutasi? Menentukan tombol utama dokumen yang sudah SPPB
async function kbPeriksaTercatat(f) {
  try {
    const mutasi = await kbMuatMutasi({ dokumen: f.id });
    f.tercatat = mutasi.some((m) => !m.dibatalkan && !m.batal_untuk);
    f.tanggalMutasi = mutasi.length ? mutasi[0].tanggal : "";
    if (kbForm === f) kbGambarBilah();
  } catch (e) {
    console.error(e);
  }
}

// Menuju kotak yang masih kurang
function kbKeKurang(el) {
  const x = kbForm.kurang[Number(el.dataset.i)];
  kbForm.tab = x.tab;
  kbGambarTabForm();
  const barang = /^barang\.(\d+)$/.exec(x.sel);
  if (barang) return kbUbahBarang(Number(barang[1]));
  const kotak = x.sel === "aju" ? kbEl("kbfAju") : document.querySelector(`#kbFormIsi [data-kbf="${x.sel}"]`) || [...document.querySelectorAll(`#kbFormIsi [data-kbf^="${x.sel}."]`)].find((k) => !k.value) || document.querySelector("#kbFormIsi .kb-tambah");
  if (kotak) fokuskan(kotak);
}

function kbUbah(alamat, nilai) {
  const jalur = alamat.split(".");
  const kunci = jalur.pop();
  const wadah = jalur.reduce((x, k) => (x[k] = x[k] || {}), kbForm.isi);
  if (nilai === "" || nilai == null) delete wadah[kunci];
  else wadah[kunci] = nilai;
  kbKotor();
}
function kbKotor() {
  kbForm.kotor = true;
  kbGambarKeadaan();
}

/* ---------- barang & bahan baku: kotak isian ---------- */

/* Kotak isian dari daftar isian (KB_BARANG, KB_BAHAN, daftar barang IT
   Inventory). simpan(nilai) menerima objek yang sudah bersih; kembalikan
   kalimat galat untuk menahannya. */
function kbBukaIsian(o) {
  const nilaiKotak = (f) => {
    const v = o.nilai[f.k];
    return f.opsi ? v || f.opsi[0][0] : f.angka ? dpbAngkaKotak(v) : f.pilihan && !kbPendek(f) ? dpNamaPilihan(f.pilihan, v) : v == null ? "" : String(v);
  };
  const isian = [];
  o.isian.forEach((f) => {
    if (f.asal && !isian.some((x) => x.type === "judul")) isian.push({ key: "judulAsal", type: "judul", label: tt("Dokumen Asal", "Source Document") });
    const dasar = { key: f.k, label: tt(...f.label), lebar: f.lebar, value: nilaiKotak(f) };
    if (f.opsi) isian.push({ ...dasar, type: "select", options: f.opsi.map(([k, n]) => ({ value: k, label: tt(...n) })) });
    else if (f.pilihan && kbPendek(f)) isian.push({ ...dasar, type: "select", options: [{ value: "", label: "—" }].concat(DP_PILIHAN[f.pilihan].map(([k, n]) => ({ value: k, label: dpbTeksPilihan(k, n) }))) });
    else if (f.pilihan) isian.push({ ...dasar, list: dpbDaftarPilihan(f.pilihan), placeholder: tt("Ketik kode atau nama", "Type a code or name") });
    else if (f.angka) isian.push({ ...dasar, inputmode: "decimal", filter: formatNumberTyping });
    else isian.push({ ...dasar, type: f.jenis === "tanggal" ? "date" : "text", list: f.list ? f.list() : null });
  });
  showPrompt({
    title: o.judul, icon: o.ikon || "bi-box-seam", ck: o.ck, fields: isian, okText: o.okText,
    onSubmit: (v) => {
      const hasil = {};
      o.isian.forEach((f) => {
        const x = f.angka ? (kbTeks(v[f.k]) === "" ? "" : parseInputNumber(v[f.k])) : f.pilihan ? dpKodePilihan(f.pilihan, v[f.k]) : kbTeks(v[f.k]);
        if (x !== "") hasil[f.k] = x;
      });
      const kurang = o.isian.find((f) => f.wajib && kbKosong(hasil[f.k]));
      if (o.wajib && kurang) return { galat: tt(`${tt(...kurang.label)} harus diisi.`, `${tt(...kurang.label)} is required.`), isian: kurang.k };
      return o.simpan(hasil);
    },
  });
  // Kode barang yang dikenal mengisi nama, satuan & HS Code-nya
  const kode = $("#prompt_kode");
  if (kode && o.isiDariKode) kode.addEventListener("change", () => {
    const b = kbBarangDari(kode.value.trim().toUpperCase());
    if (!b) return;
    [["uraian", b.nama], ["satuan", b.satuan], ["hs", b.hs_code]].forEach(([k, v]) => {
      const el = $(`#prompt_${k}`);
      if (el && !el.value && v) el.value = v;
    });
  });
}
const kbPendek = (f) => f.pilihan !== "negara" && (DP_PILIHAN[f.pilihan] || []).length <= DPB_PILIHAN_PENDEK;
// Saran kode barang IT Inventory (digambar ulang tiap dipakai: daftarnya bertambah)
function kbDatalistBarang() {
  let dl = document.getElementById("kbSaranBarang");
  if (!dl) {
    dl = document.createElement("datalist");
    dl.id = "kbSaranBarang";
    document.body.appendChild(dl);
  }
  dl.innerHTML = (kbData.barang || []).slice(0, 2000).map((b) => `<option value="${escapeAttr(b.kode)}">${escapeHtml(b.nama)}</option>`).join("");
  return dl.id;
}
const kbIsianBarang = (daftar) => daftar.filter((f) => kbBarangBerlaku(f, kbForm.jenis)).map((f) => (f.k === "kode" ? { ...f, list: kbDatalistBarang } : f));
function kbUbahBarang(i) {
  const barang = kbForm.isi.barang;
  const lama = barang[i];
  kbBukaIsian({
    judul: lama ? tt(`Barang ${i + 1}`, `Item ${i + 1}`) : tt("Tambah Barang", "Add Item"), nilai: lama || { kondisi: "1" }, isian: kbIsianBarang(KB_BARANG), isiDariKode: true,
    okText: tt("Pakai", "Apply"),
    simpan: (b) => {
      if (b.kode) b.kode = b.kode.toUpperCase();
      if (b.hs) b.hs = b.hs.replace(/\D/g, "");
      if (b.satuan) b.satuan = b.satuan.toUpperCase();
      if (lama && lama.bahan) b.bahan = lama.bahan;
      barang[lama ? i : barang.length] = b;
      kbKotor();
      kbGambarTabForm();
    },
  });
}
function kbUbahBahan(i, j) {
  const b = kbForm.isi.barang[i];
  const lama = (b.bahan || [])[j];
  kbBukaIsian({
    judul: tt(`Bahan Baku Barang ${i + 1}`, `Material of Item ${i + 1}`), ikon: "bi-diagram-3", isian: kbIsianBarang(KB_BAHAN), wajib: true, isiDariKode: true, okText: tt("Pakai", "Apply"),
    nilai: lama ? { ...lama, impor: lama.impor ? "ya" : "tidak" } : { impor: "ya" },
    simpan: (x) => {
      x.impor = x.impor === "ya";
      x.kode = x.kode.toUpperCase();
      b.bahan = b.bahan || [];
      b.bahan[lama ? j : b.bahan.length] = x;
      kbKotor();
      kbGambarTabForm();
    },
  });
}
// Bahan baku semua barang jadi dari konversi & pemasukannya (FIFO)
async function kbIsiKonversi(tombol) {
  tombol.disabled = true;
  try {
    await Promise.all([kbMuatKonversi(true), kbMuatBarang()]);
    const barang = kbForm.isi.barang;
    const milik = (kode) => kbData.konversi.filter((k) => k.kode_jadi === kode);
    const dipakai = [...new Set(barang.flatMap((b) => milik(b.kode).map((k) => k.kode_bahan)))];
    if (!dipakai.length) {
      showToast(tt("Konversi barang-barang ini belum ada. Isi dulu di IT Inventory > Konversi.", "These items have no conversion yet. Fill it in under IT Inventory > Conversions."), "warning");
      return;
    }
    const mutasi = new Map(await Promise.all(dipakai.map(async (kode) => [kode, await kbMuatMutasi({ kode })])));
    const kurang = new Map();
    barang.forEach((b) => {
      const kv = milik(b.kode);
      if (!kv.length) return;
      const hasil = kbAlokasiBahan(kbAngka(b.jumlah), kv, mutasi, kbBarangDari);
      b.bahan = hasil.bahan;
      hasil.kurang.forEach((x) => kurang.set(x.kode, kbBulat((kurang.get(x.kode) || 0) + x.jumlah, 4)));
      // Yang sudah terambil barang ini tidak ditawarkan lagi ke barang berikutnya
      hasil.bahan.forEach((x) => mutasi.get(x.kode).push({ jumlah: -x.jumlah, tanggal: todayISO(), nomor: Infinity }));
    });
    kbKotor();
    kbGambarTabForm();
    if (kurang.size) showToast(tt("Stok bahannya kurang: ", "Not enough material in stock: ") + [...kurang].map(([k, n]) => `${k} ${formatNumberValue(n)}`).join(", "), "warning", { tetap: true });
    else showToast(tt("Bahan bakunya terisi dari konversi.", "The materials were filled in from the conversions."), "success");
  } catch (e) {
    showToast(kbGalat(e), "danger");
  } finally {
    tombol.disabled = false;
  }
}

/* ---------- menyimpan ---------- */

async function kbSimpanForm(diam) {
  const f = kbForm;
  const aju = kbTeks(f.nomor_aju).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const lawan = f.isi.pihak[KB_DOK[f.jenis].lawan] || {};
  const kolom = { jenis: f.jenis, arah: f.arah, nomor_aju: aju || null, tanggal_aju: f.tanggal_aju || null, pihak: kbTeks(lawan.nama), shipment_id: f.shipment_id, asal_id: f.asal_id, isi: f.isi };
  let baris;
  try {
    baris = await kbSimpanDokumen(f.id, kolom, f.versi);
  } catch (e) {
    showToast(kbGalat(e), "danger");
    return false;
  }
  if (!baris) {
    showConfirm(
      { teks: tt("Dokumen ini baru saja diubah pengguna lain.", "Another user has just changed this document."), catatan: tt("Muat ulang untuk melihat isi terbarunya. Yang Anda ketik di sini hilang.", "Reload to see the latest contents. What you typed here is lost.") },
      () => {
        kbForm = null;
        kbGambarIsi();
      },
      { title: tt("Muat Isi Terbaru?", "Load the Latest Contents?"), confirmText: tt("Muat Ulang", "Reload"), tone: "warning", icon: "bi-arrow-clockwise" },
    );
    return false;
  }
  const baru = !f.id;
  Object.assign(f, baris, { kotor: false });
  if (baru) {
    f.rute = f.id;
    gantiHalaman(`#/kb/dokumen/${f.id}`); // dibuka lagi dari alamatnya: dokumen yang sama
  } else {
    kbGambarTabForm();
    kbGambarBilah();
  }
  if (!diam) showToast(tt("Dokumennya tersimpan.", "Document saved."), "success");
  return true;
}
// Status & nomor dari Bea Cukai: disimpan, lalu diteruskan ke jadwalnya
async function kbSimpanStatus(ubah) {
  const f = kbForm;
  try {
    const baris = await kbSimpanDokumen(f.id, ubah, f.versi);
    if (!baris) return tt("Dokumen ini baru diubah pengguna lain. Buka lagi, lalu ulangi.", "Another user has just changed this document. Open it again, then retry.");
    Object.assign(f, baris);
    kbGambarForm();
    const jadwal = await kbKeJadwal(f);
    showToast(tt("Statusnya tercatat.", "Status recorded.") + (jadwal ? " " + tt("Jadwalnya ikut diperbarui.", "Its schedule was updated too.") : ""), "success");
  } catch (e) {
    return kbGalat(e);
  }
}
/* Hasil dokumen -> jadwalnya: No. Aju, No. & Tanggal SPPB, dan tahap
   dokumennya. Yang sudah diisi sendiri di jadwal tidak diturunkan. */
async function kbKeJadwal(d) {
  const s = kbJadwalDok(d);
  if (!s || !BC_BUKU[bukuJadwal(s)].includes(d.jenis)) return false;
  const patch = {};
  if (d.nomor_aju && s.noAju !== d.nomor_aju) patch.noAju = d.nomor_aju;
  if (d.nomor_sppb && s.docNo !== d.nomor_sppb) patch.docNo = d.nomor_sppb;
  if (d.tanggal_sppb && s.docDate !== d.tanggal_sppb) patch.docDate = d.tanggal_sppb;
  if (bcJadwal(Object.assign({}, s, patch)) !== d.jenis) patch.dataPabean = Object.assign({}, s.dataPabean, { jenisBc: d.jenis });
  const impor = d.jenis === "23";
  const tahap = {};
  if (d.nomor_daftar && d.tanggal_daftar) tahap[impor ? "pib" : "bc40"] = Object.assign({ date: d.tanggal_daftar }, d.jalur ? { jalur: d.jalur } : {});
  else if (["terkirim", "terdaftar"].includes(d.status) && d.tanggal_aju) tahap[impor ? "pib" : "bc40"] = { date: d.tanggal_aju, draft: true };
  if (d.tanggal_sppb && (impor || d.jalur === "merah")) tahap.sppb = { date: d.tanggal_sppb };
  if (impor && d.tanggal_selesai) tahap.sppd = { date: d.tanggal_selesai };
  const { progres, berubah } = gabungProgresImpor(docProgressOf(s), tahap);
  if (berubah.length) patch.docProgress = progres;
  if (!Object.keys(patch).length) return false;
  Object.assign(s, patch);
  await persistFields(s.id, patch);
  await refreshShipmentPrediction(s);
  render();
  return true;
}
function kbCatatStatus() {
  const f = kbForm;
  if (f.kotor) return showToast(tt("Simpan dulu dokumennya.", "Save the document first."), "warning");
  const tanggal = (key, id, en) => ({ key, label: tt(id, en), type: "date", value: f[key] || "", lebar: "setengah" });
  showPrompt({
    title: tt("Catat Status", "Record Status"), icon: "bi-flag",
    ck: [tt("Diisi dari respon Bea Cukai di portal CEISA 4.0.", "Filled in from the customs response on the CEISA 4.0 portal."), tt("Jadwalnya ikut diperbarui: No. Aju, No. SPPB, dan tahap dokumennya.", "Its schedule is updated too: AJU number, SPPB number and document steps.")],
    fields: [
      { key: "status", label: "Status", type: "select", value: f.status, options: Object.keys(KB_STATUS).filter((k) => k !== "batal").map((k) => ({ value: k, label: tt(...KB_STATUS[k].nama) })), lebar: "setengah" },
      { key: "jalur", label: tt("Jalur", "Lane"), type: "select", value: f.jalur || "", options: [{ value: "", label: "—" }, { value: "hijau", label: tt("Hijau", "Green") }, { value: "merah", label: tt("Merah", "Red") }], lebar: "setengah" },
      { key: "nomor_daftar", label: tt("Nomor Daftar", "Registration No."), value: f.nomor_daftar || "", lebar: "setengah" }, tanggal("tanggal_daftar", "Tanggal Daftar", "Registration Date"),
      { key: "nomor_sppb", label: tt("Nomor SPPB", "SPPB No."), value: f.nomor_sppb || "", lebar: "setengah" }, tanggal("tanggal_sppb", "Tanggal SPPB", "SPPB Date"),
      tanggal("tanggal_selesai", "Tanggal Selesai", "Completion Date"),
    ],
    onSubmit: (v) => {
      if (["terdaftar", "sppb", "selesai"].includes(v.status) && (!kbTeks(v.nomor_daftar) || !v.tanggal_daftar)) return { galat: tt("Isi nomor dan tanggal daftarnya.", "Enter the registration number and date."), isian: kbTeks(v.nomor_daftar) ? "tanggal_daftar" : "nomor_daftar" };
      if (v.status === "sppb" && !v.tanggal_sppb) return { galat: tt("Isi tanggal SPPB-nya.", "Enter the SPPB date."), isian: "tanggal_sppb" };
      if (v.status === "selesai" && !v.tanggal_selesai) return { galat: tt("Isi tanggal selesainya.", "Enter the completion date."), isian: "tanggal_selesai" };
      return kbSimpanStatus({ status: v.status, jalur: v.jalur || null, nomor_daftar: kbTeks(v.nomor_daftar) || null, tanggal_daftar: v.tanggal_daftar || null, nomor_sppb: kbTeks(v.nomor_sppb) || null, tanggal_sppb: v.tanggal_sppb || null, tanggal_selesai: v.tanggal_selesai || null });
    },
  });
}

/* ---------- ke & dari CEISA ---------- */

// Yang kurang ditanyakan dulu; mengunduh boleh tetap jalan, mengirim tidak
function kbPastikanLengkap(lanjut, wajib) {
  const kurang = kbPeriksa(kbForm);
  if (!kurang.length) return lanjut();
  const daftar = kurang.slice(0, 6).map((x) => x.teks).join("\n") + (kurang.length > 6 ? `\n${tt(`dan ${kurang.length - 6} lainnya`, `and ${kurang.length - 6} more`)}` : "");
  if (wajib) {
    kbEl("kbKurang").open = true;
    kbEl("kbKurang").scrollIntoView({ block: "center", behavior: "smooth" });
    return showToast(tt(`Masih ada ${kurang.length} isian yang belum lengkap.`, `${kurang.length} thing(s) are still missing.`), "warning");
  }
  showConfirm({ teks: daftar }, lanjut, { title: tt("Belum Lengkap, Tetap Unduh?", "Incomplete, Download Anyway?"), confirmText: tt("Tetap Unduh", "Download Anyway"), tone: "warning", icon: "bi-exclamation-circle" });
}
function kbUnduhDok() {
  kbPastikanLengkap(async () => {
    try {
      await kbUnduhExcel(kbForm);
      showToast((kbSetelan.ceisa || {}).contoh ? tt("Excel-nya diunduh. Unggah di portal CEISA 4.0.", "The Excel file was downloaded. Upload it on the CEISA 4.0 portal.") : tt("Excel-nya diunduh, tetapi susunannya belum dicocokkan dengan contoh dari CEISA. Cocokkan di tab Koneksi CEISA.", "The Excel file was downloaded, but its layout has not been matched with a CEISA sample. Match it on the CEISA Connection tab."), (kbSetelan.ceisa || {}).contoh ? "success" : "warning");
    } catch (e) {
      console.error(e);
      showToast(tt("Berkas Excel gagal dibuat. Coba lagi.", "The Excel file could not be created. Try again."), "danger");
    }
  });
}
async function kbSalinJson() {
  try {
    await navigator.clipboard.writeText(JSON.stringify(kbJsonCeisa(kbForm), null, 2));
    showToast(tt("JSON-nya tersalin.", "JSON copied."), "success");
  } catch (e) {
    console.error(e);
    showToast(tt("JSON-nya belum tersalin. Coba lagi.", "The JSON was not copied. Try again."), "danger");
  }
}
function kbKirim() {
  kbPastikanLengkap(async () => {
    if ((kbForm.kotor || !kbForm.id) && !(await kbSimpanForm(true))) return;
    showPrompt({
      title: tt("Kirim ke CEISA", "Send to CEISA"), icon: "bi-send", okText: tt("Kirim", "Send"), busyText: tt("Mengirim…", "Sending…"), tanpaPintasan: true,
      rincian: [[tt("Dokumen", "Document"), namaBc(kbForm.jenis)], [tt("Nomor Aju", "AJU No."), kbForm.nomor_aju]],
      fields: [{ key: "final", type: "select", label: tt("Dikirim sebagai", "Send as"), value: "draft", options: [{ value: "draft", label: tt("Draft, diperiksa lagi di portal", "Draft, checked again on the portal") }, { value: "final", label: tt("Final, langsung diajukan ke Bea Cukai", "Final, submitted to customs straight away") }] }],
      onSubmit: async (v) => {
        try {
          const j = await kbPanggilCeisa("kirim", { dokumen_id: kbForm.id, muatan: kbJsonCeisa(kbForm), final: v.final === "final" });
          const baris = await kbBukaDokumen(kbForm.id);
          Object.assign(kbForm, baris);
          kbPasangDokumen(baris);
          kbGambarForm();
          showToast(j.lingkungan === "produksi" ? tt("Dokumennya diterima CEISA.", "CEISA accepted the document.") : tt("Dokumennya diterima lingkungan uji coba CEISA.", "The CEISA trial environment accepted the document."), "success");
        } catch (e) {
          const rincian = kbRincianTolakan(e.rincian);
          return [e.message].concat(rincian.filter((x) => x !== e.message).slice(0, 8)).join(" · ");
        }
      },
    });
  }, true);
}
async function kbCekStatus(tombol) {
  tombol.disabled = true;
  try {
    const { jawaban } = await kbPanggilCeisa("status", { nomor_aju: kbForm.nomor_aju });
    const { ubah, riwayat } = kbBacaStatus(jawaban);
    const beda = Object.fromEntries(Object.entries(ubah).filter(([k, v]) => (kbForm[k] || null) !== (v || null)));
    if (!riwayat.length) showToast(tt("Belum ada respon dari Bea Cukai.", "No response from customs yet."), "info");
    else if (!Object.keys(beda).length) showToast(tt(`Belum ada perubahan. Respon terakhir: ${riwayat[riwayat.length - 1].teks || riwayat[riwayat.length - 1].kode}`, `No change yet. Latest response: ${riwayat[riwayat.length - 1].teks || riwayat[riwayat.length - 1].kode}`), "info");
    else {
      const galat = await kbSimpanStatus(Object.assign(beda, { respon: Object.assign({}, kbForm.respon, { status: jawaban }) }));
      if (galat) showToast(galat, "danger");
    }
  } catch (e) {
    showToast(e.message, "danger");
  } finally {
    tombol.disabled = false;
  }
}
// Excel dokumen yang dibuat di portal -> dokumen di aplikasi
async function kbImporDok(berkas) {
  try {
    const [buf] = await Promise.all([berkas.arrayBuffer(), ensureXLSX()]);
    const d = kbDariExcel(bacaExcel(buf, { type: "array", cellDates: true }));
    const ada = d.nomor_aju && kbData.dokumen.find((x) => x.nomor_aju === d.nomor_aju);
    if (ada) {
      showToast(tt("Dokumen ini sudah ada di daftar.", "This document is already on the list."), "info");
      return void (location.hash = `#/kb/dokumen/${ada.id}`);
    }
    const s = semuaKiriman().find((x) => d.nomor_aju && kunciAlnum(x.noAju) === d.nomor_aju);
    const baris = await kbSimpanDokumen(null, {
      jenis: d.jenis, arah: KB_DOK[d.jenis].arah, nomor_aju: d.nomor_aju || null, tanggal_aju: tanggalDariAju(d.nomor_aju) || null, pihak: kbTeks((d.isi.pihak[KB_DOK[d.jenis].lawan] || {}).nama),
      isi: d.isi, shipment_id: s ? String(s.id) : null, status: d.nomor_daftar ? "terdaftar" : "draft", nomor_daftar: d.nomor_daftar || null, tanggal_daftar: d.tanggal_daftar || null,
    });
    showToast(tt(`${namaBc(d.jenis)} diambil: ${d.isi.barang.length} barang.`, `${namaBc(d.jenis)} imported: ${d.isi.barang.length} item(s).`), "success");
    location.hash = `#/kb/dokumen/${baris.id}`;
  } catch (e) {
    showToast(e.code ? kbGalat(e) : e.message || tt("Berkasnya tidak bisa dibaca.", "The file could not be read."), "danger");
  }
}

function kbHapusDok() {
  showConfirm({ teks: tt("Draft ini dihapus dan tidak bisa dikembalikan.", "This draft is deleted and cannot be restored.") }, async () => {
    try {
      await kbHapusDokumen(kbForm.id);
      kbForm = null;
      showToast(tt("Draftnya dihapus.", "Draft deleted."), "success");
      gantiHalaman("#/kb/dokumen");
    } catch (e) {
      showToast(kbGalat(e), "danger");
    }
  }, { title: tt("Hapus Dokumen?", "Delete Document?"), confirmText: tt("Hapus", "Delete"), tone: "danger", icon: "bi-trash" });
}
function kbBatalDok() {
  showConfirm({ teks: tt("Dipakai kalau dokumennya dibatalkan di CEISA.", "Use this when the document was cancelled in CEISA."), catatan: tt("Mutasi yang sudah tercatat di IT Inventory dibatalkan terpisah.", "Movements already recorded in IT Inventory are cancelled separately.") }, async () => {
    const galat = await kbSimpanStatus({ status: "batal" });
    if (galat) showToast(galat, "danger");
  }, { title: tt("Tandai Batal?", "Mark as Cancelled?"), confirmText: tt("Tandai Batal", "Mark as Cancelled"), tone: "warning", icon: "bi-slash-circle" });
}
async function kbAmbilAju(tombol) {
  const kode = kbPerusahaan().kodeAju || kbKodeAjuJadwal();
  if (!kode) {
    showToast(tt("Isi dulu Kode Perusahaan di Kesiapan > Data Perusahaan.", "First fill in the Company Code under Readiness > Company Data."), "warning");
    return;
  }
  tombol.disabled = true;
  try {
    kbForm.tanggal_aju = kbForm.tanggal_aju || todayISO();
    kbForm.nomor_aju = await kbNomorAju(kbForm.jenis, kode, kbForm.tanggal_aju);
    kbKotor();
    kbGambarTabForm();
  } catch (e) {
    tombol.disabled = false;
    showToast(kbGalat(e), "danger");
  }
}

// Isian yang belum disimpan ditanyakan sebelum pindah (jejak.js)
function kbPenjaga() {
  if (!kbForm || !kbForm.kotor || kbTerkunci(kbForm)) return null;
  return {
    teks: { teks: tt("Dokumen ini belum disimpan.", "This document is not saved yet.") },
    lepas: () => (kbForm = null),
    opsi: { title: tt("Tinggalkan Tanpa Menyimpan?", "Leave Without Saving?"), confirmText: tt("Tinggalkan", "Leave"), cancelText: tt("Tetap di Sini", "Stay Here"), tone: "warning", icon: "bi-exclamation-circle" },
  };
}

/* ---------- kejadian ---------- */

const kbDari = (el) => Number(el.dataset.i);
Object.assign(KB_AKSI, {
  buatdok: kbBuatDokumen,
  impordok: () => kbEl("kbDokBerkas").click(),
  ambilaju: kbAmbilAju,
  kekurang: kbKeKurang,
  tambahbaris: (el) => {
    const daftar = kbForm.isi[el.dataset.daftar];
    daftar.push({});
    kbKotor();
    kbGambarTabForm();
    const kotak = document.querySelector(`#kbFormIsi [data-kbf^="${el.dataset.daftar}.${daftar.length - 1}."]`);
    if (kotak) kotak.focus();
  },
  buangbaris: (el) => {
    kbForm.isi[el.dataset.daftar].splice(kbDari(el), 1);
    kbKotor();
    kbGambarTabForm();
  },
  tambahbarang: () => kbUbahBarang(kbForm.isi.barang.length),
  ubahbarang: (el) => kbUbahBarang(kbDari(el)),
  buangbarang: (el) => {
    kbForm.isi.barang.splice(kbDari(el), 1);
    kbKotor();
    kbGambarTabForm();
  },
  bahan: (el) => kbUbahBahan(kbDari(el), Infinity),
  ubahbahan: (el) => kbUbahBahan(kbDari(el), Number(el.dataset.j)),
  buangbahan: (el) => {
    kbForm.isi.barang[kbDari(el)].bahan.splice(Number(el.dataset.j), 1);
    kbKotor();
    kbGambarTabForm();
  },
  konversibahan: kbIsiKonversi,
  simpandok: () => kbSimpanForm(),
  statusdok: kbCatatStatus,
  unduhexcel: kbUnduhDok,
  salinjson: kbSalinJson,
  kirimdok: kbKirim,
  cekstatus: kbCekStatus,
  hapusdok: kbHapusDok,
  bataldok: kbBatalDok,
  catatinventory: () => kbCatatDokumen({ kunci: kbForm.id, kode: kbForm.jenis, arah: kbForm.arah }),
  lihatmutasi: () => kbBukaMutasi(kbForm.nomor_daftar || kbForm.nomor_aju, kbForm.tanggalMutasi),
});
kbEl("viewKb").addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "kbDokCari") {
    Object.assign(kbDaftarDok, { cari: el.value, hal: 1 });
    return kbGambarDaftarDok();
  }
  if (el.dataset.kbf) {
    kbUbah(el.dataset.kbf, dpbBacaKotak(el));
    if (kbEl("kbHitungan")) kbEl("kbHitungan").innerHTML = kbHitunganHtml();
  } else if (el.dataset.kbfDok) {
    kbForm[el.dataset.kbfDok] = el.value;
    kbKotor();
  }
});
kbEl("viewKb").addEventListener("change", (e) => {
  const el = e.target;
  if (el.id === "kbDokJenis" || el.id === "kbDokStatus") {
    Object.assign(kbDaftarDok, { [el.id === "kbDokJenis" ? "jenis" : "status"]: el.value, hal: 1 });
    return kbGambarDaftarDok();
  }
  if (el.id === "kbdokPageSize") {
    Object.assign(kbDaftarDok, { per: Number(el.value), hal: 1 });
    return kbGambarDaftarDok();
  }
  if (el.id === "kbDokBerkas" && el.files[0]) {
    kbImporDok(el.files[0]);
    el.value = "";
    return;
  }
  if (el.dataset.dpbPilihan) dpbRapikanPilihan(el);
  if (el.dataset.kbfDok === "nomor_aju") {
    // Ditempel dengan tanda pisah ("000023-ABC123-..."): dirapikan, dan tanggalnya ikut
    el.value = kbForm.nomor_aju = el.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const tanggal = tanggalDariAju(el.value);
    if (tanggal) kbForm.tanggal_aju = kbEl("kbfAjuTgl").value = tanggal;
  }
  if (el.dataset.kbf || el.dataset.kbfDok) kbGambarKurang();
});
kbEl("viewKb").addEventListener("click", (e) => {
  const tab = e.target.closest("[data-kb-form-tab]");
  if (tab) {
    kbForm.tab = tab.dataset.kbFormTab;
    return kbGambarTabForm(e.detail === 0 && document.activeElement !== tab ? "isian" : "tab");
  }
  // Barisnya ditekan di mana pun = tautannya; menyorot teksnya untuk disalin tidak membukanya
  const baris = e.target.closest("#kbDokDaftar tbody tr");
  if (baris && !e.target.closest("a") && !String(getSelection())) return baris.querySelector("a").click();
  const hal = e.target.closest("[data-kbdokpage], [data-kbdoknav]");
  if (!hal) return;
  kbDaftarDok.hal = hal.dataset.kbdokpage ? Number(hal.dataset.kbdokpage) : kbDaftarDok.hal + (hal.dataset.kbdoknav === "next" ? 1 : -1);
  kbGambarDaftarDok();
});
kbEl("viewKb").addEventListener("keydown", (e) => {
  const tab = e.target.closest && e.target.closest("[data-kb-form-tab]");
  if (!tab) return;
  const semua = [...document.querySelectorAll("#kbFormTabs [data-kb-form-tab]")];
  const i = semua.indexOf(tab);
  const ke = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: semua.length - 1 }[e.key];
  if (ke == null) return;
  e.preventDefault();
  kbForm.tab = semua[(ke + semua.length) % semua.length].dataset.kbFormTab;
  kbGambarTabForm("tab");
});
/* Dokumennya berubah di tempat lain: daftarnya digambar ulang, dan dokumen
   yang sedang dibuka ikut selama belum disentuh (yang sudah disentuh ditanya
   saat disimpan, kbSimpanForm). */
kbSaatData.push((tabel, id) => {
  if (tabel !== "kb_dokumen" || !kbTampil() || kbHal.tab !== "dokumen") return;
  if (!kbForm) return kbEl("kbDokDaftar") && kbGambarDaftarDok();
  if (kbForm.kotor || !id.includes(kbForm.id) || promptModalEl.classList.contains("show")) return;
  kbForm = null;
  kbGambarIsi();
});
