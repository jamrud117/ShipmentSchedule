"use strict";

/* ==================================================================
   IT INVENTORY (#/kb/inventory) -- MODUL_KB

     /laporan    tujuh laporan wajib: satu dilihat, satu / semuanya diunduh
     /mutasi     yang belum dicatat, buku mutasi, dan tombol Catat
     /barang     daftar barang & saldonya, saldo awal & stock opname (Excel)
     /konversi   bahan baku per satu barang jadi
     /riwayat    siapa mengubah apa dan kapan (ditulis database)

   Exim & PPIC mencatat; role lain & petugas Bea Cukai melihat dan mengunduh.
   Mutasi yang salah dibatalkan, tidak pernah diubah atau dihapus.
   Hitungannya features/kb-inventory.js.
================================================================== */

const KB_SUB = {
  laporan: { nama: ["Laporan", "Reports"], ikon: "bi-file-earmark-bar-graph", gambar: kbSubLaporan },
  mutasi: { nama: ["Mutasi", "Movements"], ikon: "bi-arrow-left-right", gambar: kbSubMutasi },
  barang: { nama: ["Barang", "Items"], ikon: "bi-box-seam", gambar: kbSubBarang },
  konversi: { nama: ["Konversi", "Conversions"], ikon: "bi-diagram-3", gambar: kbSubKonversi },
  riwayat: { nama: ["Riwayat", "History"], ikon: "bi-clock-history", gambar: kbSubRiwayat },
};
const kbInv = {
  sub: "laporan", rentang: {}, // rentang tanggal tiap sub-tab: [dari, sampai]
  laporan: "masuk", baris: null, // laporan
  jenis: "", kode: "", mutasi: null, belum: null, // mutasi
  cari: "", kelompok: "", saldo: null, // barang
  log: null,
  hal: 1, per: 20,
  siap: false, muatan: 0, // isinya sudah terpasang; nomor permintaan terakhir (kbMuatSub)
};
// Rentang sub-tab yang sedang dibuka; bawaannya bulan ini
const kbRentang = () => (kbInv.rentang[kbInv.sub] = kbInv.rentang[kbInv.sub] || RENTANG_PINTAS.bulanIni());
const kbJumlah = (n) => (n == null || n === "" ? "—" : angkaLokal(Number(n), "en-US", { maximumFractionDigits: 4 }).replace("-", "−"));
const kbNamaKelompok = (k) => (KB_KELOMPOK[k] ? tt(...KB_KELOMPOK[k]) : k);
const kbOpsiKelompok = () => Object.keys(KB_KELOMPOK).map((k) => [k, kbNamaKelompok(k)]);

/* ---------- kerangka ---------- */

function kbGambarInventory(sub) {
  const pindah = KB_SUB[sub] && sub !== kbInv.sub;
  if (pindah) Object.assign(kbInv, { sub, hal: 1 });
  kbInv.siap = false;
  kbEl("kbIsi").innerHTML = `<nav class="mode-tabs kb-sub" role="tablist" aria-label="IT Inventory">${Object.entries(KB_SUB).map(([k, x]) => `<button type="button" class="${k === kbInv.sub ? "active" : ""}" role="tab" id="kbSub-${k}" data-kb-sub="${k}" aria-selected="${k === kbInv.sub}" aria-controls="kbSubIsi" tabindex="${k === kbInv.sub ? 0 : -1}"><i class="bi ${x.ikon}" aria-hidden="true"></i><span>${kbT(x.nama)}</span></button>`).join("")}</nav>
    <div id="kbSubIsi" role="tabpanel" aria-labelledby="kbSub-${kbInv.sub}"></div>`;
  kbGeserKe(kbEl("kbIsi").querySelector(".kb-sub"), kbEl(`kbSub-${kbInv.sub}`));
  KB_SUB[kbInv.sub].gambar();
}
KB_TAB.inventory.gambar = kbGambarInventory;
KB_TAB.inventory.bahasa = () => kbGambarInventory();

const kbSubKini = (sub) => kbTampil() && kbHal.tab === "inventory" && kbInv.sub === sub;
/* Memuat isi sub-tab. muat() mengembalikan pemasang datanya: hanya dipakai
   bila belum ada permintaan yang lebih baru (rentangnya diganti lagi) dan
   sub-tabnya masih terbuka. Isi lama tetap tampil, diredupkan, sampai yang
   baru datang. */
async function kbMuatSub(sub, wadah, muat, gambar) {
  const ke = ++kbInv.muatan;
  if (kbInv.siap) kbEl(wadah).setAttribute("aria-busy", "true");
  else kbEl(wadah).innerHTML = kbKosongHtml("bi-hourglass-split", tt("Memuat…", "Loading…"));
  let pasang, galat;
  try {
    pasang = await muat();
  } catch (e) {
    galat = e;
  }
  if (ke !== kbInv.muatan || !kbSubKini(sub)) return;
  kbEl(wadah).removeAttribute("aria-busy");
  kbInv.siap = !galat;
  if (galat) kbEl(wadah).innerHTML = kbKosongHtml("bi-wifi-off", tt("Datanya belum bisa dimuat.", "The data could not be loaded."), kbGalat(galat), kbTombol("ulanginv", "bi-arrow-clockwise", tt("Coba Lagi", "Try Again")));
  else {
    pasang();
    gambar();
  }
}
// Saringan, pencarian & paginasi: digambar lagi dari data yang sudah ada
const kbSaringLagi = (ubah) => {
  Object.assign(kbInv, ubah);
  if (kbInv.siap) kbInv.gambarUlang();
};
/* Tabel umum: kolom [[kunci, [id, en], jenis]] -- "n" rata kanan, "d"
   tanggal; `sel(baris, kunci)` HTML sendiri untuk kolom tertentu. */
function kbTabelHtml(kolom, baris, o = {}) {
  const sel = (b, [k, label, jenis], i) => {
    const sendiri = o.sel && o.sel(b, k);
    const teks = sendiri != null ? sendiri : jenis === "d" ? (b[k] ? fmtDate(b[k]) : "—") : jenis === "n" ? kbJumlah(b[k]) : escapeHtml(b[k] == null || b[k] === "" ? "—" : b[k]);
    const kosong = teks === "—";
    return `<td class="${[i === (o.utama || 0) ? "kb-utama" : "", jenis === "n" ? "kb-angka" : jenis === "d" ? "kb-utuh" : "", kosong ? "is-kosong" : ""].filter(Boolean).join(" ")}" data-label="${escapeAttr(tt(...label))}">${teks}</td>`;
  };
  return `<div class="kb-tabel-wrap"><table class="kb-tabel"><thead><tr>${kolom.map(([, label, jenis]) => `<th scope="col"${jenis === "n" ? ' class="kb-angka"' : ""}>${kbT(label)}</th>`).join("")}</tr></thead><tbody data-tanpa-judul>${baris.map((b) => `<tr${o.kelas ? ` class="${o.kelas(b)}"` : ""}>${kolom.map((k, i) => sel(b, k, i)).join("")}</tr>`).join("")}</tbody></table></div>`;
}
// Tabel + paginasinya ke sebuah wadah
function kbTulisTabel(wadah, kolom, baris, o) {
  const akhir = Math.max(1, Math.ceil(baris.length / kbInv.per));
  kbInv.hal = Math.min(kbInv.hal, akhir);
  const awal = (kbInv.hal - 1) * kbInv.per;
  kbEl(wadah).innerHTML = baris.length ? kbTabelHtml(kolom, baris.slice(awal, awal + kbInv.per), o) : o.kosong;
  gambarPaginasi(kbEl("kbInvHalaman"), { total: baris.length, hal: kbInv.hal, per: kbInv.per, awalan: "kbinv", sebutan: o.sebutan });
}
const kbOpsi = (daftar, nilai) => daftar.map(([k, n]) => `<option value="${k}"${k === nilai ? " selected" : ""}>${escapeHtml(n)}</option>`).join("");
const kbMenu = (butir) => `<div class="dropdown hs-lain"><button type="button" class="btn-more" data-bs-toggle="dropdown" aria-expanded="false" title="${escapeAttr(tt("Aksi lainnya", "More actions"))}" aria-label="${escapeAttr(tt("Aksi lainnya", "More actions"))}"><i class="bi bi-three-dots-vertical" aria-hidden="true"></i></button><ul class="dropdown-menu dropdown-menu-end copy-template-menu">${butir.map(([aksi, ikon, teks]) => `<li><button type="button" class="dropdown-item" data-kb="${aksi}"><i class="bi ${ikon}" aria-hidden="true"></i> <span>${escapeHtml(teks)}</span></button></li>`).join("")}</ul></div>`;
function kbPasangRentang(saatGanti) {
  const pemilih = buatRentangTanggal(kbEl("kbRentang"), {
    pintas: [{ label: () => t("u.bulan.ini"), rentang: RENTANG_PINTAS.bulanIni }, { label: () => t("u.bulan.lalu"), rentang: RENTANG_PINTAS.bulanLalu }, { label: () => t("u.tahun.ini"), rentang: RENTANG_PINTAS.tahunIni }],
    awal: kbRentang(),
    onApply: (dari, sampai) => {
      // Selalu berperiode: dikosongkan = kembali ke bulan ini
      kbInv.rentang[kbInv.sub] = dari ? [dari, sampai] : null;
      kbInv.hal = 1;
      if (!dari) pemilih.setel(...kbRentang());
      saatGanti();
    },
  });
}

/* ---------- laporan ---------- */

function kbSubLaporan() {
  kbEl("kbSubIsi").innerHTML = `<section class="panel"><div class="panel-head kb-kepala"><h2><span>${tt("Laporan IT Inventory", "IT Inventory Reports")}</span><span class="ck-wadah">${caraKerjaHtml([tt("Tujuh laporan yang wajib bisa dibuka Bea Cukai kapan saja. Isinya selalu dihitung dari buku mutasi.", "Seven reports customs must be able to open at any time. They are always worked out from the movement ledger."), tt("<b>Selisih</b>: stock opname dikurangi saldo pada tanggal itu.", "<b>Difference</b>: the stock-take minus the balance on that date.")])}</span></h2>
      <div class="mst-aksi">${kbTombol("unduhlaporan", "bi-file-earmark-excel", tt("Unduh", "Download"))}${kbTombol("unduhsemua", "bi-files", tt("Unduh Semua", "Download All"))}</div></div>
    <div class="hs-saring"><select class="control-select kb-pilih-laporan" id="kbLaporan" aria-label="${escapeAttr(tt("Laporan", "Report"))}">${kbOpsi(KB_LAPORAN.map((x, i) => [x.k, `${i + 1}. ${tt(...x.judul)}`]), kbInv.laporan)}</select><div id="kbRentang"></div></div>
    <div id="kbLaporanIsi"></div><div id="kbInvHalaman" class="hs-halaman"></div></section>`;
  const gambar = () => {
    const def = KB_LAPORAN.find((x) => x.k === kbInv.laporan);
    kbTulisTabel("kbLaporanIsi", KB_KOLOM_LAPORAN[def.jenis].map(([k, label, , jenis]) => [k, label, jenis]), kbInv.baris, {
      sebutan: tt("baris", "rows"), utama: def.jenis === "dokumen" ? 7 : 1,
      kosong: kbKosongHtml("bi-file-earmark-bar-graph", tt("Nihil di periode ini.", "Nothing in this period.")),
      sel: (b, k) => (k === "selisih" && Number(b.selisih) ? `<b class="kb-selisih">${kbJumlah(b.selisih)}</b>` : null),
    });
  };
  const muat = () => kbMuatSub("laporan", "kbLaporanIsi", async () => {
    const baris = await kbLaporan(kbInv.laporan, ...kbRentang());
    return () => (kbInv.baris = baris);
  }, gambar);
  kbInv.segarkan = muat;
  kbInv.gambarUlang = gambar;
  kbPasangRentang(muat);
  muat();
}
async function kbUnduhLap(tombol, kunci) {
  tombol.disabled = true;
  try {
    await kbUnduhLaporan(kunci, ...kbRentang());
  } catch (e) {
    showToast(e.code ? kbGalat(e) : tt("Laporannya gagal diunduh. Coba lagi.", "The report could not be downloaded. Try again."), "danger");
    console.error(e);
  }
  tombol.disabled = false;
}

/* ---------- mutasi ---------- */

const KB_KOLOM_MUTASI = [["tanggal", ["Tanggal", "Date"], "d"], ["jenis", ["Jenis", "Type"]], ["dok", ["Dokumen / Bukti", "Document / Receipt"]], ["kode_barang", ["Barang", "Item"]], ["jumlah", ["Jumlah", "Quantity"], "n"], ["pihak", ["Pihak / Keterangan", "Party / Notes"]], ["created_nama", ["Dicatat", "Recorded by"]]];
function kbSelMutasi(m, k) {
  if (k === "jenis") return `<span class="kb-pil kb-pil--${Number(m.jumlah) > 0 ? "baik" : "netral"}">${kbT(KB_JENIS_MUTASI[m.jenis])}</span>${m.batal_untuk ? `<small>${tt("Pembatalan", "Reversal")}</small>` : m.dibatalkan ? `<small>${tt("Dibatalkan", "Cancelled")}</small>` : ""}`;
  if (k === "dok") {
    const dok = m.dok_kode ? `${namaBc(m.dok_kode)} ${m.dok_nomor || ""}`.trim() : "";
    return dok || m.bukti_nomor ? `${escapeHtml(dok || m.bukti_nomor)}${dok && m.bukti_nomor ? `<small>${escapeHtml(m.bukti_nomor)}</small>` : ""}` : "—";
  }
  if (k === "kode_barang") {
    const b = kbBarangDari(m.kode_barang);
    return `<b>${escapeHtml(m.kode_barang)}</b>${b ? `<small>${escapeHtml(b.nama)}</small>` : ""}`;
  }
  if (k === "jumlah") {
    const b = kbBarangDari(m.kode_barang);
    return `<span>${Number(m.jumlah) > 0 ? "+" : "−"}${kbJumlah(Math.abs(Number(m.jumlah)))}${b ? ` <small>${escapeHtml(b.satuan)}</small>` : ""}</span>`;
  }
  if (k === "pihak") return [m.pihak, m.keterangan].filter(Boolean).map((x, i) => (i ? `<small>${escapeHtml(x)}</small>` : escapeHtml(x))).join("") || "—";
  if (k === "created_nama")
    return `<span class="kb-utuh">${escapeHtml(m.created_nama || "—")}</span>${kbBolehStok() && !m.dibatalkan && !m.batal_untuk ? ` <button type="button" class="kb-batal" data-kb="batalmutasi" data-transaksi="${m.transaksi}">${tt("Batalkan", "Cancel")}</button>` : ""}`;
  return null;
}
function kbSubMutasi() {
  const catat = kbBolehStok()
    ? `<div class="dropdown"><button type="button" class="btn-teal hs-tambah" data-bs-toggle="dropdown" aria-expanded="false"><i class="bi bi-plus-lg" aria-hidden="true"></i> <span>${tt("Catat", "Record")}</span></button><ul class="dropdown-menu dropdown-menu-end copy-template-menu">${Object.entries(KB_CATAT).map(([k, c]) => `<li><button type="button" class="dropdown-item" data-kb="catat" data-jenis="${k}"><i class="bi ${c.ikon}" aria-hidden="true"></i> <span>${kbT(c.judul)}</span></button></li>`).join("")}</ul></div>`
    : "";
  kbEl("kbSubIsi").innerHTML = `<div id="kbBelum"></div><section class="panel"><div class="panel-head hs-bar"><div class="hs-bar-judul"><h2><span>${tt("Buku Mutasi", "Movement Ledger")}</span><span class="ck-wadah">${caraKerjaHtml([tt("Setiap barang yang masuk, keluar, dipakai, atau dihasilkan tercatat di sini. Saldonya selalu jumlah seluruh mutasinya.", "Every item that comes in, goes out, is used or is produced is recorded here. Its balance is always the sum of its movements."), tt("Yang salah dibatalkan, bukan dihapus, supaya riwayatnya tetap terbaca.", "Mistakes are cancelled, not deleted, so the history stays readable.")])}</span></h2></div>
      <div class="hs-bar-aksi"><div class="search-box hs-cari"><i class="bi bi-search" aria-hidden="true"></i><input type="text" id="kbInvCari" autocomplete="off" placeholder="${escapeAttr(t("ph.cari"))}" value="${escapeAttr(kbInv.cari)}" aria-label="${escapeAttr(tt("Cari barang, nomor, atau pihak", "Search an item, number or party"))}"><button type="button" class="search-clear" data-cari-hapus title="${escapeAttr(tt("Kosongkan Pencarian", "Clear search"))}" aria-label="${escapeAttr(tt("Kosongkan pencarian", "Clear search"))}"><i class="bi bi-x-lg"></i></button></div>${catat}</div></div>
    <div class="hs-saring"><select class="control-select" id="kbMutasiJenis" aria-label="${escapeAttr(tt("Jenis mutasi", "Movement type"))}"><option value="">${tt("Semua Jenis", "All Types")}</option>${kbOpsi(Object.entries(KB_JENIS_MUTASI).map(([k, n]) => [k, tt(...n)]), kbInv.jenis)}</select><div id="kbRentang"></div></div>
    <div id="kbMutasiIsi"></div><div id="kbInvHalaman" class="hs-halaman"></div></section>`;
  const gambar = () => {
    const kata = kbInv.cari.toUpperCase().split(/\s+/).filter(Boolean);
    const baris = kbInv.mutasi.filter((m) => {
      if (kbInv.jenis && m.jenis !== kbInv.jenis) return false;
      const teks = [m.kode_barang, (kbBarangDari(m.kode_barang) || {}).nama, m.dok_kode && namaBc(m.dok_kode), m.dok_nomor, m.dok_aju, m.bukti_nomor, m.pihak, m.keterangan, m.created_nama].join(" ").toUpperCase();
      return kata.every((k) => teks.includes(k));
    });
    kbTulisTabel("kbMutasiIsi", KB_KOLOM_MUTASI, baris, { sebutan: tt("mutasi", "movements"), utama: 3, sel: kbSelMutasi, kelas: (m) => (m.dibatalkan || m.batal_untuk ? "is-batal" : ""), kosong: kbKosongHtml("bi-arrow-left-right", tt("Belum ada mutasi di periode ini.", "No movements in this period.")) });
  };
  const muat = () => kbMuatSub("mutasi", "kbMutasiIsi", async () => {
    const [dari, sampai] = kbRentang();
    const [mutasi] = await Promise.all([kbMuatMutasi({ dari, sampai }), kbMuatBarang()]);
    return () => (kbInv.mutasi = mutasi);
  }, gambar);
  kbInv.segarkan = () => {
    muat();
    kbGambarBelum();
  };
  kbInv.gambarUlang = gambar;
  kbPasangRentang(muat);
  kbInv.segarkan();
}
// Dokumen & PEB yang barangnya sudah bergerak tetapi belum dicatat
async function kbGambarBelum() {
  if (!kbBolehStok()) return;
  try {
    kbInv.belum = await kbBelumDicatat();
  } catch (e) {
    console.error(e); // buku mutasinya sendiri tetap tampil
    return;
  }
  if (!kbSubKini("mutasi")) return;
  kbEl("kbBelum").innerHTML = kbInv.belum.length
    ? kbPanel(tt(`Belum Dicatat (${kbInv.belum.length})`, `Not Recorded Yet (${kbInv.belum.length})`), `<ul class="kb-belum">${kbInv.belum.slice(0, 8).map((d, i) => `<li><span class="kb-belum-teks"><b>${escapeHtml(`${namaBc(d.kode)} ${d.nomor || d.aju || ""}`.trim())}</b><small>${teksUtuhHtml([d.pihak, d.tanggal && fmtDate(d.tanggal)].filter(Boolean).join(" · "))}</small></span><span class="kb-pil">${d.arah === "masuk" ? tt("Pemasukan", "Received") : tt("Pengeluaran", "Released")}</span>${kbTombol("catatbelum", "bi-journal-plus", tt("Catat", "Record"), "btn btn-form-cancel mst-tombol").replace("data-kb=", `data-i="${i}" data-kb=`)}</li>`).join("")}</ul>`)
    : "";
}

/* ---------- mencatat ---------- */

/* Baris barang di dalam kotak isian: kode, jumlah, dan (bila perlu) nilai.
   Kode yang belum terdaftar meminta nama, kelompok & satuannya. */
function kbEditorBaris(o) {
  const baris = o.baris.length ? o.baris : [{}];
  let wadah;
  const ketHtml = (b) => {
    const ada = kbBarangDari(b.kode);
    if (ada) return `<small class="kb-er-ket">${escapeHtml([ada.nama, kbNamaKelompok(ada.kelompok), ada.satuan].join(" · "))}</small>`;
    if (!b.kode) return b.nama ? `<small class="kb-er-ket">${escapeHtml(b.nama)}</small>` : "";
    return `<div class="kb-er-baru"><small data-tanpa-judul>${tt("Kode baru, didaftarkan saat disimpan:", "New code, registered when you save:")}</small>
      <input class="login-input" data-er="nama" value="${escapeAttr(b.nama || "")}" placeholder="${escapeAttr(tt("Nama barang", "Item name"))}" aria-label="${escapeAttr(tt("Nama barang", "Item name"))}">
      <select class="login-input" data-er="kelompok" aria-label="${escapeAttr(tt("Kelompok", "Group"))}">${kbOpsi(kbOpsiKelompok(), b.kelompok || "bahan_baku")}</select>
      <input class="login-input" data-er="satuan" value="${escapeAttr(b.satuan || "")}" placeholder="${escapeAttr(tt("Satuan", "Unit"))}" aria-label="${escapeAttr(tt("Satuan", "Unit"))}" list="${dpbDatalist("kbSaranSatuan", () => ["PCE", "KGM", "SET", "MTR", "LTR", "TNE", "MTK", "ROL", "UNIT"])}"></div>`;
  };
  const gambar = () => {
    wadah.innerHTML = `<span class="prompt-label">${escapeHtml(o.label || tt("Barang", "Items"))}</span><div class="kb-er${o.nilai ? " kb-er--nilai" : ""}"><div class="kb-er-baris kb-er-kepala" aria-hidden="true"><span>${tt("Kode Barang", "Item Code")}</span><span class="kb-angka">${escapeHtml(o.sebutJumlah || tt("Jumlah", "Quantity"))}</span>${o.nilai ? `<span class="kb-angka">${escapeHtml(o.nilai)}</span>` : ""}</div>${baris.map((b, i) => `<div class="kb-er-baris" data-i="${i}">
        <input class="login-input" data-er="kode" value="${escapeAttr(b.kode || "")}" list="${kbDatalistBarang()}" autocomplete="off" spellcheck="false" aria-label="${escapeAttr(tt(`Kode barang baris ${i + 1}`, `Item code, row ${i + 1}`))}">
        <input class="login-input kb-angka" data-er="jumlah" value="${escapeAttr(dpbAngkaKotak(b.jumlah))}" inputmode="decimal" aria-label="${escapeAttr(tt(`Jumlah baris ${i + 1}`, `Quantity, row ${i + 1}`))}">
        ${o.nilai ? `<input class="login-input kb-angka" data-er="nilai" value="${escapeAttr(dpbAngkaKotak(b.nilai))}" inputmode="decimal" aria-label="${escapeAttr(`${o.nilai} ${i + 1}`)}">` : ""}
        <button type="button" class="icon-btn danger" data-er-buang aria-label="${escapeAttr(tt(`Hapus baris ${i + 1}`, `Delete row ${i + 1}`))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        <div class="kb-er-bawah">${ketHtml(b)}</div></div>`).join("")}</div>
      <button type="button" class="btn-quiet kb-tambah" data-er-tambah><i class="bi bi-plus-lg" aria-hidden="true"></i> ${tt("Tambah Baris", "Add Row")}</button>`;
  };
  return {
    pasang(el) {
      wadah = el;
      gambar();
      wadah.addEventListener("input", (e) => {
        const k = e.target.dataset.er;
        if (!k) return;
        const b = baris[Number(e.target.closest("[data-i]").dataset.i)];
        if (k === "jumlah" || k === "nilai") {
          const rapi = formatNumberTyping(e.target.value);
          if (rapi !== e.target.value) e.target.value = rapi;
          b[k] = parseInputNumber(rapi);
        } else b[k] = k === "kode" ? e.target.value.trim().toUpperCase() : e.target.value.trim();
      });
      wadah.addEventListener("change", (e) => {
        const grup = e.target.closest("[data-i]");
        if (e.target.dataset.er === "kode") grup.querySelector(".kb-er-bawah").innerHTML = ketHtml(baris[Number(grup.dataset.i)]);
      });
      wadah.addEventListener("click", (e) => {
        if (e.target.closest("[data-er-tambah]")) baris.push({});
        else if (e.target.closest("[data-er-buang]")) {
          baris.splice(Number(e.target.closest("[data-i]").dataset.i), 1);
          if (!baris.length) baris.push({});
        } else return;
        gambar();
        const akhir = wadah.querySelectorAll('[data-er="kode"]');
        akhir[akhir.length - 1].focus();
      });
    },
    ganti(daftar) {
      baris.splice(0, baris.length, ...(daftar.length ? daftar : [{}]));
      gambar();
    },
    nilai: () => baris.filter((b) => b.kode || b.jumlah),
  };
}
// Baris yang siap dicatat, atau kalimat kekurangannya
function kbPeriksaBaris(baris, o = {}) {
  if (!baris.length) return tt("Isi minimal satu barang.", "Enter at least one item.");
  const salah = baris.findIndex((b) => !b.kode || b.jumlah == null || !isFinite(b.jumlah) || (o.nolBoleh ? b.jumlah < 0 : o.minusBoleh ? !b.jumlah : b.jumlah <= 0));
  if (salah >= 0) return tt(`Baris ${salah + 1}: isi kode dan jumlahnya.`, `Row ${salah + 1}: enter the code and quantity.`);
  const baru = baris.find((b) => !kbBarangDari(b.kode) && (!b.nama || !b.satuan));
  if (baru) return tt(`${baru.kode}: isi nama dan satuannya.`, `${baru.kode}: enter its name and unit.`);
  const ganda = baris.find((b, i) => o.unik && baris.findIndex((x) => x.kode === b.kode) !== i);
  return ganda ? tt(`${ganda.kode} tertulis dua kali.`, `${ganda.kode} appears twice.`) : "";
}
// Yang membuat saldo sebuah barang minus ditanyakan sebelum dicatat
async function kbPastikanStok(baris) {
  const keluar = new Map();
  baris.forEach((b) => ["keluar", "pakai", "musnah", "sesuai"].includes(b.jenis) && keluar.set(b.kode, (keluar.get(b.kode) || 0) - kbTandaJumlah(b.jenis, kbAngka(b.jumlah))));
  if (![...keluar.values()].some((n) => n > 0)) return "";
  const saldo = await kbSaldo();
  const kurang = [...keluar].filter(([kode, n]) => kbBulat((saldo.get(kode) || 0) - n, 4) < 0);
  return kurang.length ? tt("Stoknya tidak cukup: ", "Not enough in stock: ") + kurang.map(([kode, n]) => tt(`${kode} tinggal ${kbJumlah(saldo.get(kode) || 0)}, dicatat ${kbJumlah(n)}`, `${kode} has ${kbJumlah(saldo.get(kode) || 0)} left, ${kbJumlah(n)} entered`)).join("; ") : "";
}
async function kbSimpanCatatan(o, pesan) {
  try {
    const kurang = await kbPastikanStok(o.baris.map((b) => ({ ...b, jenis: b.jenis || o.jenis })));
    if (kurang) return kurang;
    await kbCatat(o);
    kbHal.hitung = null;
    showToast(pesan || tt("Tercatat di IT Inventory.", "Recorded in IT Inventory."), "success");
    if (kbTampil() && kbHal.tab === "inventory" && kbInv.segarkan) kbInv.segarkan();
    if (kbForm && o.dok && o.dok.id === kbForm.id) {
      kbForm.tercatat = null;
      kbGambarBilah();
    }
  } catch (e) {
    return kbGalat(e);
  }
}
const kbIsianTanggal = (key, id, en, nilai) => ({ key, label: tt(id, en), type: "date", value: nilai || "", lebar: "sepertiga" });

/* Dokumen BC atau PEB -> buku mutasi. Kode & jumlahnya bisa dibetulkan
   menurut barang yang benar-benar diterima / dikirim. */
async function kbCatatDokumen(d) {
  try {
    await kbMuatBarang();
    let dok, baris, valuta, pihak;
    if (d.jadwal) {
      dok = { kode: "30", nomor: d.nomor, tanggal: d.tanggal, aju: d.aju };
      baris = kbBarisJadwal(d.jadwal);
      valuta = mataJadwal(d.jadwal);
      pihak = d.pihak;
    } else {
      const x = await kbBukaDokumen(d.kunci);
      dok = { kode: x.jenis, nomor: x.nomor_daftar, tanggal: x.tanggal_daftar, aju: x.nomor_aju, id: x.id };
      baris = kbBarisDokumen(x.jenis, x.isi);
      valuta = KB_DOK[x.jenis].impor ? x.isi.kepala.kodeValuta : "IDR";
      pihak = x.pihak;
      d = { ...d, arah: x.arah, tanggal: x.tanggal_selesai || x.tanggal_sppb || x.tanggal_daftar };
    }
    const masuk = d.arah === "masuk";
    const editor = kbEditorBaris({ baris, nilai: tt(`Nilai ${valuta || ""}`.trim(), `Value ${valuta || ""}`.trim()) });
    showPrompt({
      title: tt(`Catat ${namaBc(dok.kode)}`, `Record ${namaBc(dok.kode)}`), icon: "bi-journal-plus",
      rincian: [[tt("No. Daftar", "Reg. No."), dok.nomor], [masuk ? tt("Pemasok / Pengirim", "Supplier / Sender") : tt("Penerima", "Consignee"), pihak]],
      fields: [
        kbIsianTanggal("tanggal", masuk ? "Tanggal Diterima" : "Tanggal Keluar", masuk ? "Date Received" : "Date Released", d.tanggal || todayISO()),
        { key: "bukti", label: masuk ? tt("No. Bukti Terima", "Receipt No.") : tt("No. Surat Jalan", "Delivery Order No."), lebar: "sepertiga" },
        kbIsianTanggal("buktiTanggal", "Tanggal Bukti", "Receipt Date", d.tanggal || todayISO()),
        { key: "baris", type: "isi", label: tt("Barang", "Items"), pengelola: editor },
      ],
      onSubmit: (v) => {
        const galat = !v.tanggal ? tt("Isi tanggalnya.", "Enter the date.") : kbPeriksaBaris(v.baris);
        if (galat) return galat;
        // Seri tetap milik barang dokumennya; baris tambahan meneruskan nomornya
        let seri = Math.max(0, ...v.baris.map((b) => b.seri || 0));
        v.baris.forEach((b) => (b.seri = b.seri || ++seri));
        return kbSimpanCatatan({ jenis: masuk ? "masuk" : "keluar", tanggal: v.tanggal, dok, bukti: { nomor: kbTeks(v.bukti), tanggal: v.buktiTanggal }, pihak, valuta, baris: v.baris });
      },
    });
  } catch (e) {
    showToast(kbGalat(e), "danger");
  }
}

// Kejadian yang dicatat tanpa dokumen di aplikasi
const KB_CATAT = {
  produksi: { judul: ["Produksi", "Production"], ikon: "bi-gear" },
  masuk: { judul: ["Pemasukan Lain", "Other Receipt"], ikon: "bi-box-arrow-in-down" },
  keluar: { judul: ["Pengeluaran Lain", "Other Release"], ikon: "bi-box-arrow-up-right" },
  sesuai: { judul: ["Penyesuaian", "Adjustment"], ikon: "bi-plus-slash-minus" },
  musnah: { judul: ["Pemusnahan", "Destruction"], ikon: "bi-fire" },
  awal: { judul: ["Saldo Awal", "Opening Balance"], ikon: "bi-flag" },
  opname: { judul: ["Stock Opname", "Stock-take"], ikon: "bi-clipboard-check" },
};
async function kbBukaCatat(jenis) {
  try {
    await Promise.all([kbMuatBarang(), jenis === "produksi" && kbMuatKonversi()]);
  } catch (e) {
    return showToast(kbGalat(e), "danger");
  }
  if (jenis === "produksi") return kbCatatProduksi();
  const c = KB_CATAT[jenis];
  const dok = jenis === "masuk" || jenis === "keluar";
  const editor = kbEditorBaris({ baris: [], nilai: dok ? tt("Nilai", "Value") : "", sebutJumlah: jenis === "sesuai" ? tt("Jumlah (+ / −)", "Quantity (+ / −)") : "" });
  const KET = {
    masuk: tt("Untuk dokumen yang tidak dibuat di aplikasi, misalnya BC 2.7 dari Kawasan Berikat lain.", "For documents not made in this app, such as a BC 2.7 from another bonded zone."),
    keluar: tt("Untuk dokumen yang tidak dibuat di aplikasi.", "For documents not made in this app."),
    sesuai: tt("Tulis minus untuk mengurangi. Alasannya wajib diisi.", "Use a minus sign to reduce. A reason is required."),
    musnah: tt("Sesuai Berita Acara Pemusnahan yang disaksikan Bea Cukai.", "According to the destruction report witnessed by customs."),
    awal: tt("Dari stock opname bersama Bea Cukai saat izinnya terbit. Banyak barang lebih cepat lewat Excel di tab Barang.", "From the stock-take with customs when the permit was issued. For many items, Excel on the Items tab is faster."),
    opname: tt("Hasil hitung fisiknya. Selisihnya tampil di laporan mutasi, saldonya tidak berubah.", "The physical count. The difference shows in the movement reports; the balance does not change."),
  };
  showPrompt({
    title: tt(...c.judul), icon: c.ikon, ck: [KET[jenis]],
    fields: [
      kbIsianTanggal("tanggal", "Tanggal", "Date", jenis === "awal" ? kbSetelan.mulai || todayISO() : todayISO()),
      ...(dok ? [
        { key: "dokKode", label: tt("Dokumen", "Document"), type: "select", lebar: "sepertiga", value: jenis === "masuk" ? "27" : "30", options: Object.keys(BC_DOK).map((k) => ({ value: k, label: namaBc(k) })) },
        { key: "dokNomor", label: tt("No. Daftar", "Reg. No."), lebar: "sepertiga" }, kbIsianTanggal("dokTanggal", "Tanggal Daftar", "Reg. Date", todayISO()),
        { key: "pihak", label: jenis === "masuk" ? tt("Pengirim", "Sender") : tt("Penerima", "Consignee"), lebar: "sepertiga" },
      ] : []),
      ...(jenis === "awal" || jenis === "opname" ? [] : [{ key: "bukti", label: jenis === "musnah" ? tt("No. Berita Acara", "Report No.") : tt("No. Bukti", "Receipt No."), lebar: "sepertiga" }]),
      { key: "keterangan", label: jenis === "sesuai" ? tt("Alasan", "Reason") : tt("Keterangan", "Notes"), lebar: dok ? null : "sepertiga" },
      { key: "baris", type: "isi", label: tt("Barang", "Items"), pengelola: editor },
    ],
    onSubmit: async (v) => {
      if (!v.tanggal) return { galat: tt("Isi tanggalnya.", "Enter the date."), isian: "tanggal" };
      if (jenis === "sesuai" && !kbTeks(v.keterangan)) return { galat: tt("Isi alasan penyesuaiannya.", "Enter the reason for the adjustment."), isian: "keterangan" };
      if (dok && !kbTeks(v.dokNomor)) return { galat: tt("Isi nomor daftarnya.", "Enter the registration number."), isian: "dokNomor" };
      const galat = kbPeriksaBaris(v.baris, { minusBoleh: jenis === "sesuai", nolBoleh: jenis === "opname", unik: jenis === "opname" || jenis === "awal" });
      if (galat) return galat;
      if (jenis === "opname") return kbSimpanHasilOpname(v.tanggal, v.baris, v.keterangan);
      v.baris.forEach((b, i) => (b.seri = i + 1));
      return kbSimpanCatatan({
        jenis, tanggal: v.tanggal, keterangan: kbTeks(v.keterangan), pihak: kbTeks(v.pihak), baris: v.baris, bukti: { nomor: kbTeks(v.bukti), tanggal: v.bukti ? v.tanggal : "" },
        dok: dok ? { kode: v.dokKode, nomor: kbTeks(v.dokNomor), tanggal: v.dokTanggal } : null,
      });
    },
  });
}
// Produksi: bahan bakunya terisi dari konversi begitu barang jadi & jumlahnya diketik
function kbCatatProduksi() {
  const editor = kbEditorBaris({ baris: [], label: tt("Bahan Baku yang Dipakai", "Materials Used") });
  showPrompt({
    title: tt("Produksi", "Production"), icon: "bi-gear", ck: [tt("Bahannya terisi sendiri dari konversi. Betulkan jumlahnya kalau pemakaian nyatanya berbeda.", "The materials fill in from the conversion. Correct the quantities if the actual use differs.")],
    fields: [
      kbIsianTanggal("tanggal", "Tanggal", "Date", todayISO()),
      { key: "jadi", label: tt("Barang Jadi", "Finished Item"), lebar: "sepertiga", list: kbDatalistBarang() },
      { key: "jumlah", label: tt("Jumlah Jadi", "Quantity Made"), lebar: "sepertiga", inputmode: "decimal", filter: formatNumberTyping },
      { key: "bukti", label: tt("No. Perintah Kerja", "Work Order No."), lebar: "setengah" },
      { key: "keterangan", label: tt("Keterangan", "Notes"), lebar: "setengah" },
      { key: "baris", type: "isi", label: tt("Bahan Baku yang Dipakai", "Materials Used"), pengelola: editor },
    ],
    onSubmit: (v) => {
      const kode = v.jadi.trim().toUpperCase();
      const jumlah = parseInputNumber(v.jumlah);
      if (!v.tanggal) return { galat: tt("Isi tanggalnya.", "Enter the date."), isian: "tanggal" };
      if (!kbBarangDari(kode)) return { galat: tt("Barang jadinya belum terdaftar di tab Barang.", "The finished item is not registered on the Items tab yet."), isian: "jadi" };
      if (!(jumlah > 0)) return { galat: tt("Isi jumlah jadinya.", "Enter the quantity made."), isian: "jumlah" };
      const galat = v.baris.length ? kbPeriksaBaris(v.baris) : "";
      if (galat) return galat;
      return kbSimpanCatatan({ tanggal: v.tanggal, bukti: { nomor: kbTeks(v.bukti), tanggal: v.bukti ? v.tanggal : "" }, keterangan: kbTeks(v.keterangan), baris: [{ jenis: "hasil", kode, jumlah }].concat(v.baris.map((b) => ({ ...b, jenis: "pakai" }))) });
    },
  });
  const isi = () => {
    const kode = $("#prompt_jadi").value.trim().toUpperCase();
    const jumlah = parseInputNumber($("#prompt_jumlah").value);
    if (kbBarangDari(kode) && jumlah > 0) editor.ganti(kbBarisProduksi(kode, jumlah).slice(1));
  };
  ["jadi", "jumlah"].forEach((k) => $(`#prompt_${k}`).addEventListener("change", isi));
}
async function kbSimpanHasilOpname(tanggal, baris, keterangan) {
  try {
    await kbSimpanOpname(baris.map((b) => ({ tanggal, kode_barang: b.kode, jumlah: b.jumlah, keterangan: kbTeks(b.keterangan || keterangan) || null })));
    const saldo = await kbSaldo(tanggal);
    const beda = baris.filter((b) => kbBulat(b.jumlah - (saldo.get(b.kode) || 0), 4) !== 0);
    showToast(beda.length ? tt(`Stock opname tersimpan. ${beda.length} dari ${baris.length} barang berselisih.`, `Stock-take saved. ${beda.length} of ${baris.length} item(s) differ.`) : tt(`Stock opname tersimpan. ${baris.length} barang cocok semua.`, `Stock-take saved. All ${baris.length} item(s) match.`), beda.length ? "warning" : "success");
    if (kbInv.segarkan && kbTampil()) kbInv.segarkan();
  } catch (e) {
    return kbGalat(e);
  }
}
function kbBatalMutasi(el) {
  const transaksi = el.dataset.transaksi;
  const ikut = kbInv.mutasi.filter((m) => m.transaksi === transaksi && !m.batal_untuk);
  showPrompt({
    title: tt("Batalkan Mutasi", "Cancel Movement"), icon: "bi-arrow-counterclockwise", okText: tt("Batalkan Mutasi", "Cancel Movement"), cancelText: tt("Tutup", "Close"), tanpaPintasan: true,
    rincian: [[tt("Jenis", "Type"), tt(...KB_JENIS_MUTASI[ikut[0].jenis])], [tt("Barang", "Items"), ikut.map((m) => m.kode_barang).join(", ")]],
    fields: [{ key: "alasan", label: tt("Alasan", "Reason"), hint: ikut.length > 1 ? tt(`${ikut.length} baris yang dicatat bersama ikut dibatalkan.`, `The ${ikut.length} rows recorded together are all cancelled.`) : "" }],
    onSubmit: async (v) => {
      if (!kbTeks(v.alasan)) return { galat: tt("Isi alasannya.", "Enter the reason."), isian: "alasan" };
      try {
        await kbBatalkanMutasi(transaksi, kbTeks(v.alasan));
        showToast(tt("Mutasinya dibatalkan dan saldonya kembali.", "The movement was cancelled and the balance restored."), "success");
        kbInv.segarkan();
      } catch (e) {
        return kbGalat(e);
      }
    },
  });
}

/* ---------- barang ---------- */

const KB_ISIAN_BARANG_INV = [
  { k: "kode", label: ["Kode Barang", "Item Code"], wajib: true, lebar: "setengah" },
  { k: "satuan", label: ["Satuan", "Unit"], wajib: true, lebar: "setengah" },
  { k: "nama", label: ["Nama Barang", "Item Name"], wajib: true },
  { k: "kelompok", label: ["Kelompok", "Group"], lebar: "setengah", opsi: Object.entries(KB_KELOMPOK) },
  { k: "hs_code", label: ["HS Code", "HS Code"], lebar: "setengah" },
  { k: "keterangan", label: ["Keterangan", "Notes"] },
];
function kbSubBarang() {
  kbEl("kbSubIsi").innerHTML = `<section class="panel"><div class="panel-head hs-bar"><div class="hs-bar-judul"><h2><span>${tt("Daftar Barang", "Item List")}</span></h2></div>
      <div class="hs-bar-aksi"><div class="search-box hs-cari"><i class="bi bi-search" aria-hidden="true"></i><input type="text" id="kbInvCari" autocomplete="off" placeholder="${escapeAttr(t("ph.cari"))}" value="${escapeAttr(kbInv.cari)}" aria-label="${escapeAttr(tt("Cari kode atau nama barang", "Search an item code or name"))}"><button type="button" class="search-clear" data-cari-hapus title="${escapeAttr(tt("Kosongkan Pencarian", "Clear search"))}" aria-label="${escapeAttr(tt("Kosongkan pencarian", "Clear search"))}"><i class="bi bi-x-lg"></i></button></div>
        ${kbBolehStok() ? `<button type="button" class="btn-teal hs-tambah" data-kb="tambahinv"><i class="bi bi-plus-lg" aria-hidden="true"></i> <span>${tt("Tambah Barang", "Add Item")}</span></button>${kbMenu([["templatbarang", "bi-file-earmark-arrow-down", tt("Unduh Templat Excel", "Download Excel Template")], ["unggahawal", "bi-flag", tt("Unggah Barang & Saldo Awal", "Upload Items & Opening Balances")], ["unggahopname", "bi-clipboard-check", tt("Unggah Stock Opname", "Upload Stock-take")]])}<input type="file" id="kbBarangBerkas" accept=".xlsx,.xls" hidden>` : ""}</div></div>
    <div class="hs-saring"><select class="control-select" id="kbKelompok" aria-label="${escapeAttr(tt("Kelompok", "Group"))}"><option value="">${tt("Semua Kelompok", "All Groups")}</option>${kbOpsi(kbOpsiKelompok(), kbInv.kelompok)}</select></div>
    <div id="kbBarangIsi"></div><div id="kbInvHalaman" class="hs-halaman"></div></section>`;
  const aksi = kbBolehStok();
  const gambar = () => {
    const kata = kbInv.cari.toUpperCase().split(/\s+/).filter(Boolean);
    const baris = kbData.barang.filter((b) => (!kbInv.kelompok || b.kelompok === kbInv.kelompok) && kata.every((k) => `${b.kode} ${b.nama} ${b.hs_code || ""}`.toUpperCase().includes(k)));
    kbTulisTabel("kbBarangIsi", [["kode", ["Kode Barang", "Item Code"]], ["nama", ["Nama Barang", "Item Name"]], ["kelompok", ["Kelompok", "Group"]], ["saldo", ["Saldo", "Balance"], "n"], ["satuan", ["Satuan", "Unit"]], ["hs_code", ["HS Code", "HS Code"]], ...(aksi ? [["aksi", ["", ""]]] : [])], baris, {
      sebutan: tt("barang", "items"),
      kosong: kbKosongHtml("bi-box-seam", kata.length || kbInv.kelompok ? tt("Tidak ada barang yang cocok.", "No items match.") : tt("Belum ada barang.", "No items yet."), !kata.length && aksi ? tt("Banyak barang? Unduh templatnya di menu titik tiga, isi, lalu unggah.", "Many items? Download the template from the three-dot menu, fill it in, then upload it.") : ""),
      sel: (b, k) => {
        if (k === "kelompok") return escapeHtml(kbNamaKelompok(b.kelompok));
        if (k === "saldo") {
          const n = kbInv.saldo.get(b.kode) || 0;
          return `<b class="${n < 0 ? "kb-selisih" : ""}">${kbJumlah(n)}</b>`;
        }
        if (k !== "aksi") return null;
        return `<div class="kb-aksi"><button type="button" class="icon-btn" data-kb="kartustok" data-kode="${escapeAttr(b.kode)}" title="${escapeAttr(tt("Lihat mutasinya", "View its movements"))}" aria-label="${escapeAttr(tt(`Lihat mutasi ${b.kode}`, `View movements of ${b.kode}`))}"><i class="bi bi-arrow-left-right" aria-hidden="true"></i></button><button type="button" class="icon-btn" data-kb="ubahinv" data-kode="${escapeAttr(b.kode)}" title="${escapeAttr(tt("Ubah", "Edit"))}" aria-label="${escapeAttr(tt(`Ubah ${b.kode}`, `Edit ${b.kode}`))}"><i class="bi bi-pencil" aria-hidden="true"></i></button><button type="button" class="icon-btn danger" data-kb="hapusinv" data-kode="${escapeAttr(b.kode)}" title="${escapeAttr(tt("Hapus", "Delete"))}" aria-label="${escapeAttr(tt(`Hapus ${b.kode}`, `Delete ${b.kode}`))}"><i class="bi bi-trash" aria-hidden="true"></i></button></div>`;
      },
    });
  };
  kbInv.segarkan = () => kbMuatSub("barang", "kbBarangIsi", async () => {
    const [saldo] = await Promise.all([kbSaldo(), kbMuatBarang()]);
    return () => (kbInv.saldo = saldo);
  }, gambar);
  kbInv.gambarUlang = gambar;
  kbInv.segarkan();
}
function kbUbahInv(kode) {
  const lama = kode ? kbBarangDari(kode) : null;
  kbBukaIsian({
    judul: lama ? tt("Ubah Barang", "Edit Item") : tt("Tambah Barang", "Add Item"), isian: KB_ISIAN_BARANG_INV, nilai: lama || {}, wajib: true,
    simpan: async (b) => {
      b.kode = b.kode.toUpperCase();
      b.satuan = b.satuan.toUpperCase();
      b.hs_code = (b.hs_code || "").replace(/\D/g, "") || null;
      b.keterangan = b.keterangan || null;
      if (!lama && kbBarangDari(b.kode)) return { galat: tt("Kode ini sudah terdaftar.", "This code is already registered."), isian: "kode" };
      try {
        await kbSimpanBarang(lama && lama.kode, b);
        kbHal.hitung = null;
        showToast(tt("Barangnya tersimpan.", "Item saved."), "success");
        kbInv.gambarUlang();
      } catch (e) {
        return kbGalat(e);
      }
    },
  });
}
function kbHapusInv(kode) {
  showConfirm({ teks: tt("Barang ini dihapus dari daftar.", "This item is removed from the list."), rincian: [[tt("Kode", "Code"), kode], [tt("Nama", "Name"), kbBarangDari(kode).nama]] }, async () => {
    try {
      await kbHapusBarang(kode);
      showToast(tt("Barangnya dihapus.", "Item deleted."), "success");
      kbInv.gambarUlang();
    } catch (e) {
      showToast(kbGalat(e), "danger");
    }
  }, { title: tt("Hapus Barang?", "Delete Item?"), confirmText: tt("Hapus Barang", "Delete Item"), tone: "danger", icon: "bi-trash" });
}
// Excel daftar barang: "awal" = barang baru & saldo awalnya, "opname" = hasil hitung fisik
async function kbUnggahBarang(berkas, guna) {
  try {
    const [buf] = await Promise.all([berkas.arrayBuffer(), ensureXLSX(), kbMuatBarang()]);
    const wb = bacaExcel(buf, { type: "array" });
    const hasil = kbBacaDaftarExcel(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: null }));
    if (!hasil) return showToast(tt("Kolom Kode Barang tidak ditemukan. Pakai templat dari menu titik tiga.", "No Item Code column was found. Use the template from the three-dot menu."), "warning");
    const berisi = hasil.baris.filter((b) => b.jumlah != null && (guna === "opname" || b.jumlah > 0));
    const baru = hasil.baris.filter((b) => !kbBarangDari(b.kode));
    if (!baru.length && !berisi.length) return showToast(tt("Tidak ada yang perlu disimpan di berkas itu.", "There is nothing to save in that file."), "info");
    const sudah = guna === "awal" && berisi.length ? new Set((await kbMuatMutasi({ jenis: ["awal"] })).filter((m) => !m.dibatalkan && !m.batal_untuk).map((m) => m.kode_barang)) : new Set();
    const awal = berisi.filter((b) => !sudah.has(b.kode));
    showPrompt({
      title: guna === "awal" ? tt("Simpan Barang & Saldo Awal", "Save Items & Opening Balances") : tt("Simpan Stock Opname", "Save Stock-take"), icon: guna === "awal" ? "bi-flag" : "bi-clipboard-check",
      rincian: [
        [tt("Berkas", "File"), berkas.name], [tt("Barang baru", "New items"), baru.length ? String(baru.length) : ""],
        [guna === "awal" ? tt("Saldo awal", "Opening balances") : tt("Barang dihitung", "Items counted"), String(guna === "awal" ? awal.length : berisi.length)],
        [tt("Dilewati", "Skipped"), [guna === "awal" && berisi.length > awal.length && tt(`${berisi.length - awal.length} barang sudah bersaldo awal`, `${berisi.length - awal.length} item(s) already have an opening balance`), ...hasil.tolak.slice(0, 5), hasil.tolak.length > 5 && tt(`dan ${hasil.tolak.length - 5} baris lain`, `and ${hasil.tolak.length - 5} more row(s)`)].filter(Boolean).join("; ")],
      ],
      fields: [{ key: "tanggal", label: guna === "awal" ? tt("Tanggal Saldo Awal", "Opening Balance Date") : tt("Tanggal Stock Opname", "Stock-take Date"), type: "date", value: guna === "awal" ? kbSetelan.mulai || todayISO() : todayISO(), lebar: "setengah" }],
      onSubmit: async (v) => {
        if (!v.tanggal) return { galat: tt("Isi tanggalnya.", "Enter the date."), isian: "tanggal" };
        try {
          if (baru.length) {
            await kbJalankan(supabaseClient.from("kb_barang").insert(baru.map(({ jumlah, ...b }) => b)));
            await kbMuatBarang(true);
          }
          kbHal.hitung = null;
          if (guna === "opname") return kbSimpanHasilOpname(v.tanggal, berisi, "");
          if (awal.length) return kbSimpanCatatan({ jenis: "awal", tanggal: v.tanggal, baris: awal }, tt(`${awal.length} saldo awal tersimpan.`, `${awal.length} opening balance(s) saved.`));
          showToast(tt(`${baru.length} barang tersimpan.`, `${baru.length} item(s) saved.`), "success");
          kbInv.segarkan();
        } catch (e) {
          return kbGalat(e);
        }
      },
    });
  } catch (e) {
    showToast(e.code ? kbGalat(e) : e.message || tt("Berkasnya tidak bisa dibaca.", "The file could not be read."), "danger");
  }
}

/* ---------- konversi ---------- */

function kbSubKonversi() {
  kbEl("kbSubIsi").innerHTML = `<section class="panel"><div class="panel-head kb-kepala"><h2><span>${tt("Konversi Bahan Baku", "Material Conversions")}</span><span class="ck-wadah">${caraKerjaHtml([tt("Bahan baku yang dibutuhkan untuk membuat satu barang jadi.", "The materials needed to make one finished item."), tt("Dipakai saat mencatat produksi dan mengisi bahan baku BC 2.5 dan BC 2.7.", "Used when recording production and filling in the materials of BC 2.5 and BC 2.7.")])}</span></h2>${kbBolehStok() ? `<div class="mst-aksi"><button type="button" class="btn-teal" data-kb="ubahkonversi"><i class="bi bi-plus-lg" aria-hidden="true"></i> <span>${tt("Tambah Konversi", "Add Conversion")}</span></button></div>` : ""}</div>
    <div id="kbKonversiIsi"></div><div id="kbInvHalaman" class="hs-halaman"></div></section>`;
  const gambar = () => {
    const jadi = [...new Set(kbData.konversi.map((k) => k.kode_jadi))].map((kode) => ({ kode, nama: (kbBarangDari(kode) || {}).nama || "", bahan: kbData.konversi.filter((k) => k.kode_jadi === kode) }));
    kbTulisTabel("kbKonversiIsi", [["kode", ["Barang Jadi", "Finished Item"]], ["bahan", ["Bahan Baku per 1 Satuan", "Materials per Unit"]], ...(kbBolehStok() ? [["aksi", ["", ""]]] : [])], jadi, {
      sebutan: tt("barang jadi", "finished items"), kosong: kbKosongHtml("bi-diagram-3", tt("Belum ada konversi.", "No conversions yet.")),
      sel: (b, k) => k === "kode" ? `<b>${escapeHtml(b.kode)}</b><small>${escapeHtml(b.nama)}</small>`
        : k === "bahan" ? `<ul class="kb-bahan">${b.bahan.map((x) => `<li><b>${escapeHtml(x.kode_bahan)}</b> ${kbJumlah(x.pakai)} ${escapeHtml((kbBarangDari(x.kode_bahan) || {}).satuan || "")}${Number(x.sisa_persen) ? ` <small>${tt(`+ ${kbJumlah(x.sisa_persen)}% terbuang`, `+ ${kbJumlah(x.sisa_persen)}% waste`)}</small>` : ""}</li>`).join("")}</ul>`
        : `<div class="kb-aksi"><button type="button" class="icon-btn" data-kb="ubahkonversi" data-kode="${escapeAttr(b.kode)}" title="${escapeAttr(tt("Ubah", "Edit"))}" aria-label="${escapeAttr(tt(`Ubah konversi ${b.kode}`, `Edit conversion of ${b.kode}`))}"><i class="bi bi-pencil" aria-hidden="true"></i></button><button type="button" class="icon-btn danger" data-kb="hapuskonversi" data-kode="${escapeAttr(b.kode)}" title="${escapeAttr(tt("Hapus", "Delete"))}" aria-label="${escapeAttr(tt(`Hapus konversi ${b.kode}`, `Delete conversion of ${b.kode}`))}"><i class="bi bi-trash" aria-hidden="true"></i></button></div>`,
    });
  };
  kbInv.segarkan = () => kbMuatSub("konversi", "kbKonversiIsi", async () => {
    await Promise.all([kbMuatKonversi(true), kbMuatBarang()]);
    return () => {};
  }, gambar);
  kbInv.gambarUlang = gambar;
  kbInv.segarkan();
}
function kbUbahKonversi(kode) {
  const lama = kode ? kbData.konversi.filter((k) => k.kode_jadi === kode) : [];
  const editor = kbEditorBaris({ baris: lama.map((k) => ({ kode: k.kode_bahan, jumlah: Number(k.pakai), nilai: Number(k.sisa_persen) || null })), label: tt("Bahan Baku per 1 Satuan", "Materials per Unit"), sebutJumlah: tt("Kebutuhan", "Needed"), nilai: tt("% terbuang", "% waste") });
  showPrompt({
    title: lama.length ? tt("Ubah Konversi", "Edit Conversion") : tt("Tambah Konversi", "Add Conversion"), icon: "bi-diagram-3",
    fields: [{ key: "jadi", label: tt("Barang Jadi", "Finished Item"), value: kode || "", list: kbDatalistBarang() }, { key: "baris", type: "isi", label: tt("Bahan Baku", "Materials"), pengelola: editor }],
    onSubmit: async (v) => {
      const jadi = v.jadi.trim().toUpperCase();
      if (!kbBarangDari(jadi)) return { galat: tt("Barang jadinya belum terdaftar di tab Barang.", "The finished item is not registered on the Items tab yet."), isian: "jadi" };
      const galat = kbPeriksaBaris(v.baris, { unik: true });
      if (galat) return galat;
      const asing = v.baris.find((b) => !kbBarangDari(b.kode) || b.kode === jadi || (b.nilai || 0) < 0 || (b.nilai || 0) >= 100);
      if (asing) return tt(`${asing.kode}: bahannya harus terdaftar, bukan barang jadinya sendiri, dan yang terbuang di bawah 100%.`, `${asing.kode}: the material must be registered, must not be the finished item itself, and its waste must be under 100%.`);
      try {
        await kbSimpanKonversi(jadi, v.baris.map((b) => ({ kode_bahan: b.kode, pakai: b.jumlah, sisa_persen: b.nilai || 0 })));
        showToast(tt("Konversinya tersimpan.", "Conversion saved."), "success");
        kbInv.gambarUlang();
      } catch (e) {
        return kbGalat(e);
      }
    },
  });
}
function kbHapusKonversi(kode) {
  showConfirm({ teks: tt("Konversi barang ini dihapus. Produksi yang sudah dicatat tidak berubah.", "This item's conversion is deleted. Production already recorded does not change."), rincian: [[tt("Barang jadi", "Finished item"), kode]] }, async () => {
    try {
      await kbSimpanKonversi(kode, []);
      showToast(tt("Konversinya dihapus.", "Conversion deleted."), "success");
      kbInv.gambarUlang();
    } catch (e) {
      showToast(kbGalat(e), "danger");
    }
  }, { title: tt("Hapus Konversi?", "Delete Conversion?"), confirmText: tt("Hapus Konversi", "Delete Conversion"), tone: "danger", icon: "bi-trash" });
}

/* ---------- riwayat perubahan ---------- */

const KB_LOG_TABEL = { kb_dokumen: ["Dokumen BC", "BC Document"], kb_barang: ["Barang", "Item"], kb_mutasi: ["Mutasi", "Movement"], kb_opname: ["Stock Opname", "Stock-take"], kb_konversi: ["Konversi", "Conversion"] };
const KB_LOG_AKSI = { tambah: ["Menambah", "Added"], ubah: ["Mengubah", "Changed"], hapus: ["Menghapus", "Deleted"], kirim: ["Mengirim ke CEISA", "Sent to CEISA"] };
function kbSubRiwayat() {
  kbEl("kbSubIsi").innerHTML = `<section class="panel"><div class="panel-head kb-kepala"><h2><span>${tt("Riwayat Perubahan", "Change History")}</span><span class="ck-wadah">${caraKerjaHtml([tt("Ditulis database sendiri, jadi tidak bisa diubah atau dihapus siapa pun. Yang tampil 300 perubahan terakhir.", "Written by the database itself, so nobody can edit or delete it. The latest 300 changes are shown.")])}</span></h2></div><div id="kbRiwayatIsi"></div><div id="kbInvHalaman" class="hs-halaman"></div></section>`;
  const nilai = (v) => (v == null || v === "" ? "—" : typeof v === "object" ? "…" : String(v));
  const gambar = () => kbTulisTabel("kbRiwayatIsi", [["pada", ["Waktu", "Time"]], ["nama", ["Nama", "Name"]], ["aksi", ["Kejadian", "Event"]], ["ubahan", ["Perubahan", "Changes"]]], kbInv.log, {
    sebutan: tt("perubahan", "changes"), utama: 2, kosong: kbKosongHtml("bi-clock-history", tt("Belum ada perubahan.", "No changes yet.")),
    sel: (b, k) => {
      if (k === "pada") return fmtWaktuJadwal(b.pada);
      if (k === "aksi") return `<b>${kbT(KB_LOG_AKSI[b.aksi])}</b><small>${kbT(KB_LOG_TABEL[b.tabel] || [b.tabel, b.tabel])} ${escapeHtml(b.kunci)}</small>`;
      if (k !== "ubahan") return null;
      // Yang diubah: lama -> baru; yang ditambah / dihapus cukup disebut kejadiannya
      if (b.aksi !== "ubah" && b.aksi !== "kirim") return "—";
      const ubahan = Object.entries(b.ubahan || {}).slice(0, 5).map(([kolom, v]) => `<span>${escapeHtml(kolom.replace(/_/g, " "))}: ${Array.isArray(v) ? `${escapeHtml(nilai(v[0]))} → ${escapeHtml(nilai(v[1]))}` : escapeHtml(nilai(v))}</span>`);
      return ubahan.length ? `<div class="kb-ubahan">${ubahan.join("")}</div>` : "—";
    },
  });
  kbInv.segarkan = () => kbMuatSub("riwayat", "kbRiwayatIsi", async () => {
    const log = await kbMuatLog();
    return () => (kbInv.log = log);
  }, gambar);
  kbInv.gambarUlang = gambar;
  kbInv.segarkan();
}

/* ---------- kejadian ---------- */

// Buku mutasi tersaring kata kunci ini, setahun (tahun tanggalnya, bawaan tahun ini)
function kbBukaMutasi(cari, tanggal) {
  const tahun = (tanggal || todayISO()).slice(0, 4);
  kbInv.rentang.mutasi = [`${tahun}-01-01`, `${tahun}-12-31`];
  Object.assign(kbInv, { cari, jenis: "", hal: 1 });
  location.hash = "#/kb/inventory/mutasi";
}

Object.assign(KB_AKSI, {
  ulanginv: () => kbInv.segarkan(),
  unduhlaporan: (el) => kbUnduhLap(el, kbInv.laporan),
  unduhsemua: (el) => kbUnduhLap(el, ""),
  catat: (el) => kbBukaCatat(el.dataset.jenis),
  catatbelum: (el) => kbCatatDokumen(kbInv.belum[Number(el.dataset.i)]),
  batalmutasi: kbBatalMutasi,
  tambahinv: () => kbUbahInv(""),
  ubahinv: (el) => kbUbahInv(el.dataset.kode),
  hapusinv: (el) => kbHapusInv(el.dataset.kode),
  kartustok: (el) => kbBukaMutasi(el.dataset.kode),
  templatbarang: () => kbUnduhDaftar("IT INVENTORY").catch((e) => showToast(e.code ? kbGalat(e) : e.message, "danger")),
  unggahawal: () => kbPilihBerkasBarang("awal"),
  unggahopname: () => kbPilihBerkasBarang("opname"),
  ubahkonversi: (el) => kbUbahKonversi(el.dataset.kode),
  hapuskonversi: (el) => kbHapusKonversi(el.dataset.kode),
});
function kbPilihBerkasBarang(guna) {
  const el = kbEl("kbBarangBerkas");
  el.dataset.guna = guna;
  el.click();
}
kbEl("viewKb").addEventListener("click", (e) => {
  const sub = e.target.closest("[data-kb-sub]");
  if (sub) return void (kbInv.cari = "", (location.hash = `#/kb/inventory/${sub.dataset.kbSub}`));
  const hal = e.target.closest("[data-kbinvpage], [data-kbinvnav]");
  if (!hal) return;
  kbSaringLagi({ hal: hal.dataset.kbinvpage ? Number(hal.dataset.kbinvpage) : kbInv.hal + (hal.dataset.kbinvnav === "next" ? 1 : -1) });
});
kbEl("viewKb").addEventListener("keydown", (e) => {
  const sub = e.target.closest && e.target.closest("[data-kb-sub]");
  const arah = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!sub || !arah) return;
  e.preventDefault();
  const semua = Object.keys(KB_SUB);
  const ke = semua[(semua.indexOf(sub.dataset.kbSub) + arah + semua.length) % semua.length];
  location.hash = `#/kb/inventory/${ke}`;
  setTimeout(() => kbEl(`kbSub-${ke}`).focus());
});
kbEl("viewKb").addEventListener("input", (e) => {
  if (e.target.id === "kbInvCari") kbSaringLagi({ cari: e.target.value, hal: 1 });
});
kbEl("viewKb").addEventListener("change", (e) => {
  const el = e.target;
  if (el.id === "kbLaporan") {
    Object.assign(kbInv, { laporan: el.value, hal: 1, siap: false }); // kolomnya berbeda: isi lama tidak dipakai lagi
    kbInv.segarkan();
  } else if (el.id === "kbMutasiJenis" || el.id === "kbKelompok") kbSaringLagi({ [el.id === "kbKelompok" ? "kelompok" : "jenis"]: el.value, hal: 1 });
  else if (el.id === "kbinvPageSize") kbSaringLagi({ per: Number(el.value), hal: 1 });
  else if (el.id === "kbBarangBerkas" && el.files[0]) {
    kbUnggahBarang(el.files[0], el.dataset.guna);
    el.value = "";
  }
});
// Dicatat pengguna lain
kbSaatData.push((tabel) => {
  if (kbTampil() && kbHal.tab === "inventory" && kbInv.segarkan && !promptModalEl.classList.contains("show") && tabel !== "kb_dokumen") kbInv.segarkan();
});
