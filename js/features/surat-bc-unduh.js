"use strict";

/* ==================================================================
   PILIH BANYAK SURAT, CETAK & UNDUH SEKALIGUS -- riwayat tab Surat

   Satu nomor surat = satu pengajuan = satu dokumen. Untuk mengunduh
   beberapa pengajuan sekaligus, riwayat Surat punya kolom centang (hanya
   surat bea cukai -- yang punya cetakan) dan bilah "N surat dipilih"
   di atas tabelnya. Pilihan bertahan saat berpindah halaman riwayat,
   dilepas saat pindah ke jenis dokumen lain.

   Cetak = semua surat yang dipilih di satu kotak cetak, tiap surat mulai
   di lembar baru (urutan tanggal lalu nomor) -- sekali Cetak.

   Unduh Word menawarkan dua bentuk:
     - satu berkas Word PER SURAT, dibungkus satu .zip (bawaan --
       tetap satu dokumen per pengajuan);
     - GABUNG jadi satu berkas Word, tiap surat mulai di halaman baru
       (praktis untuk dicetak sekaligus).
   Urutannya menurut tanggal lalu nomor surat. Foto lampiran diambil dari
   Storage sekali untuk semuanya (suratFotoSiapkan).
================================================================== */

const suratPilihan = new Map(); // id -> baris riwayat

/* SESUDAH TERBIT: surat bea cukai yang baru terbit bisa langsung Dicetak
   / diunduh Word dari kotak "Nomor berhasil diterbitkan" -- tidak perlu
   dicari dulu di riwayat (submitDocNumRequest, docnum-view.js). Nomor
   lain menyembunyikan tombolnya. */
let suratBaruTerbit = null;
function suratTawarkanCetak(row) {
  suratBaruTerbit = row && suratPilihBoleh(row) ? row : null;
  const wadah = document.getElementById("dnSuratHasilAksi");
  if (wadah) wadah.hidden = !suratBaruTerbit;
}

const suratPilihBoleh = (r) => typeof suratBcBolehCetak === "function" && suratBcBolehCetak(r);

/* KOTAK CENTANG (.dn-centang, css/docnum.css): 18 px, garis jelas, isi
   navy saat dicentang -- satu bentuk di kepala & baris, tepat di tengah
   kolomnya. Surat lain (tanpa cetakan) mendapat kotak NONAKTIF berketerangan:
   kolomnya tetap rapi dan alasannya terbaca, bukan sel kosong. Baris yang
   dipilih bersorot (`:has(.dn-centang:checked)`). */
function suratPilihKepalaHtml() {
  const label = escapeAttr(tt("Pilih semua surat bea cukai di halaman ini", "Select all customs letters on this page"));
  return `<th class="dn-col-pilih"><input type="checkbox" class="dn-centang" data-surat-pilih-semua aria-label="${label}" title="${label}"></th>`;
}

function suratPilihSelHtml(r) {
  if (!suratPilihBoleh(r)) {
    const ket = escapeAttr(tt("Surat jenis lain hanya punya nomor, jadi tidak ada cetakannya", "Other letters only have a number, so there is nothing to print"));
    return `<td class="dn-col-pilih" data-label=""><input type="checkbox" class="dn-centang" disabled aria-label="${ket}" title="${ket}"></td>`;
  }
  const label = escapeAttr(tt(`Pilih surat ${r.doc_number || ""}`, `Select letter ${r.doc_number || ""}`));
  return `<td class="dn-col-pilih" data-label="${escapeAttr(tt("Pilih", "Select"))}"><input type="checkbox" class="dn-centang" data-surat-pilih="${escapeAttr(String(r.id))}"${suratPilihan.has(String(r.id)) ? " checked" : ""} aria-label="${label}" title="${label}"></td>`;
}

// Centang "pilih semua" mengikuti baris halaman ini; bilah pilihan ikut jumlahnya
function suratPilihSegarkan() {
  const box = document.getElementById("docNumHistory");
  const semua = box && box.querySelector("[data-surat-pilih-semua]");
  if (semua) {
    const kotak = [...box.querySelectorAll("[data-surat-pilih]")];
    const n = kotak.filter((k) => k.checked).length;
    semua.disabled = !kotak.length;
    semua.checked = !!kotak.length && n === kotak.length;
    semua.indeterminate = n > 0 && n < kotak.length;
  }
  suratPilihGambarBar();
}

function suratPilihGambarBar() {
  const bar = document.getElementById("dnSuratPilihBar");
  if (!bar) return;
  const aktif = typeof docNumActiveTab !== "undefined" && docNumActiveTab === "letter";
  const n = suratPilihan.size;
  bar.hidden = !aktif || !n;
  if (bar.hidden) {
    bar.innerHTML = "";
    return;
  }
  // Bilah aksi pilihan: jumlah (angka dalam lingkaran navy), lalu Cetak, Unduh Word & lepas pilihan
  const lepas = escapeAttr(tt("Batal pilih", "Clear selection"));
  bar.innerHTML = `
    <span class="dn-pilih-jumlah" aria-live="polite"><span class="dn-pilih-angka">${n}</span>${escapeHtml(tt(` surat dipilih`, ` letter${n === 1 ? "" : "s"} selected`))}</span>
    <span class="dn-pilih-aksi">
      <button type="button" class="btn btn-teal btn-sm" data-surat-cetak-pilihan><i class="bi bi-printer" aria-hidden="true"></i> ${escapeHtml(tt("Cetak", "Print"))}</button>
      <button type="button" class="btn-quiet btn-sm" data-surat-unduh-pilihan><i class="bi bi-file-earmark-word" aria-hidden="true"></i> ${escapeHtml(tt("Unduh Word", "Download Word"))}</button>
      <button type="button" class="icon-btn dn-pilih-lepas" data-surat-batal-pilih aria-label="${lepas}" title="${lepas}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
    </span>`;
}

// Pindah jenis dokumen: pilihan surat dilepas
function suratPilihLepas(tabAktif) {
  if (tabAktif === "letter") {
    suratPilihGambarBar();
    return;
  }
  suratPilihan.clear();
  suratPilihGambarBar();
}

function suratUrutUnduh(rows) {
  return rows.slice().sort((a, b) => String(a.doc_date || "").localeCompare(String(b.doc_date || "")) || String(a.doc_number || "").localeCompare(String(b.doc_number || ""), "id", { numeric: true }));
}

// Nama berkas di dalam ZIP tidak boleh kembar
function suratNamaUnik(nama, sudah) {
  let n = nama;
  let i = 2;
  while (sudah.has(n.toLowerCase())) n = nama.replace(/(\.docx)$/i, ` (${i++})$1`);
  sudah.add(n.toLowerCase());
  return n;
}

async function suratBuatUnduhan(rows, bentuk) {
  const urut = suratUrutUnduh(rows);
  const n = urut.length;
  showToast(tt(`Menyiapkan ${n} surat…`, `Preparing ${n} letters…`), "info", { tetap: true });
  try {
    const peta = await suratFotoSiapkan(urut);
    const hari = typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10);
    if (bentuk === "gabung") {
      const judul = tt(`Surat EXIM ${n} surat`, `EXIM letters (${n})`);
      suratUnduhBlob(new Blob([suratBcDocxBanyak(urut, peta, judul)], { type: WORD_MIME }), `Surat EXIM ${n} surat ${hari}.docx`);
    } else if (n === 1) {
      suratUnduhBlob(new Blob([suratBcDocx(urut[0], peta)], { type: WORD_MIME }), `${suratNamaBerkas(urut[0]) || "Surat"}.docx`);
    } else {
      const sudah = new Set();
      const berkas = urut.map((r) => ({ nama: suratNamaUnik(`${suratNamaBerkas(r) || "Surat"}.docx`, sudah), data: suratBcDocx(r, peta) }));
      suratUnduhBlob(new Blob([wordZip(berkas)], { type: "application/zip" }), `Surat EXIM ${n} surat ${hari}.zip`);
    }
    const gagal = suratFotoGagal(peta);
    showToast(
      gagal
        ? tt(`${n} surat diunduh. ${gagal} foto lampiran gagal diambil dan ditandai "[Foto tidak ditemukan]".`, `${n} letter(s) downloaded. ${gagal} attachment photo(s) could not be loaded and are marked "[Foto tidak ditemukan]".`)
        : n === 1
          ? tt("Surat diunduh.", "The letter was downloaded.")
          : bentuk === "gabung"
            ? tt(`${n} surat diunduh dalam satu berkas Word.`, `${n} letters downloaded in one Word file.`)
            : tt(`${n} surat diunduh dalam satu ZIP, satu berkas Word per surat.`, `${n} letter(s) downloaded in one ZIP, one Word file each.`),
      gagal ? "warning" : "success",
    );
  } catch (e) {
    console.error(e);
    showToast(tt("Surat gagal diunduh. Coba lagi.", "The letters could not be downloaded. Try again."), "danger");
  }
}

// Surat yang dipilih -- baris yang ada di riwayat yang sedang tampil dipakai versi terbarunya
function suratBarisPilihan() {
  const baru = new Map((docNumHistoryRows || []).map((r) => [String(r.id), r]));
  return [...suratPilihan.keys()].map((id) => baru.get(id) || suratPilihan.get(id)).filter(suratPilihBoleh);
}

/* Cetak surat yang dipilih: satu kotak cetak, tiap surat di lembar baru,
   urut tanggal lalu nomor. Satu surat = cetakan biasa surat itu. */
function suratCetakPilihan() {
  const rows = suratUrutUnduh(suratBarisPilihan());
  if (!rows.length) return;
  if (rows.length === 1) return cetakSuratBc(null, rows[0]);
  const n = rows.length;
  const hari = typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10);
  const nomor = n === 2 ? rows.map((r) => r.doc_number).join(", ") : `${rows[0].doc_number} … ${rows[n - 1].doc_number}`;
  return suratBukaCetak(rows, {
    jenis: tt(`${n} Surat Bea Cukai`, `${n} Customs Letters`),
    nomor,
    judulBerkas: `Surat EXIM ${n} surat ${hari}`,
    judul: tt(`${n} surat`, `${n} letters`),
  });
}

/* Surat yang dipilih: satu -> langsung .docx; lebih dari satu -> tanya
   bentuknya dulu. */
function suratUnduhPilihan() {
  const rows = suratBarisPilihan();
  if (!rows.length) return;
  if (rows.length === 1) {
    suratBuatUnduhan(rows, "satu");
    return;
  }
  showPrompt({
    title: tt(`Unduh ${rows.length} Surat (Ms Word)`, `Download ${rows.length} Letters (Ms Word)`),
    icon: "bi-file-earmark-word",
    desc: tt("Satu nomor surat = satu dokumen. Pilih bentuk unduhannya:", "One letter number = one document. Choose the download format:"),
    okText: tt("Unduh", "Download"),
    fields: [
      {
        key: "bentuk",
        label: tt("Bentuk unduhan", "Download format"),
        type: "select",
        value: "zip",
        options: [
          { value: "zip", label: tt("Satu berkas Word per surat, dalam satu ZIP", "One Word file per letter, in one ZIP") },
          { value: "gabung", label: tt("Gabung jadi satu berkas Word, tiap surat di halaman baru", "Combine into one Word file, each letter on a new page") },
        ],
      },
    ],
    onSubmit: (v) => {
      suratBuatUnduhan(rows, v.bentuk === "gabung" ? "gabung" : "zip");
    },
  });
}

document.addEventListener("change", (e) => {
  const satu = e.target.closest && e.target.closest("[data-surat-pilih]");
  if (satu) {
    const id = satu.dataset.suratPilih;
    const row = (docNumHistoryRows || []).find((r) => String(r.id) === id);
    if (satu.checked && row) suratPilihan.set(id, row);
    else suratPilihan.delete(id);
    suratPilihSegarkan();
    return;
  }
  const semua = e.target.closest && e.target.closest("[data-surat-pilih-semua]");
  if (semua) {
    document.querySelectorAll("#docNumHistory [data-surat-pilih]").forEach((k) => {
      const row = (docNumHistoryRows || []).find((r) => String(r.id) === k.dataset.suratPilih);
      k.checked = semua.checked;
      if (semua.checked && row) suratPilihan.set(k.dataset.suratPilih, row);
      else suratPilihan.delete(k.dataset.suratPilih);
    });
    suratPilihSegarkan();
  }
});

document.addEventListener("click", (e) => {
  if (!e.target.closest) return;
  if (e.target.closest("[data-surat-cetak-pilihan]")) {
    suratCetakPilihan();
    return;
  }
  // Kotak hasil terbit: Cetak / Word surat yang baru terbit
  const hasil = e.target.closest("[data-surat-hasil]");
  if (hasil) {
    if (!suratBaruTerbit) return;
    if (hasil.dataset.suratHasil === "cetak") cetakSuratBc(null, suratBaruTerbit);
    else unduhSuratWord(null, suratBaruTerbit);
    return;
  }
  if (e.target.closest("[data-surat-unduh-pilihan]")) {
    suratUnduhPilihan();
    return;
  }
  if (e.target.closest && e.target.closest("[data-surat-batal-pilih]")) {
    suratPilihan.clear();
    document.querySelectorAll("#docNumHistory [data-surat-pilih]").forEach((k) => (k.checked = false));
    suratPilihSegarkan();
  }
});
