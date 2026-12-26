"use strict";

/* ITEM TABLE (draft, inside modal) */

/* Hitungan fasilitas: COO tersendiri, semua jenis lain dihitung SKB. */
function hitungFasilitas(daftar) {
  const semua = daftar || [];
  const coo = semua.filter((sk) => sk.jenis === "E-COO").length;
  return { skb: semua.length - coo, coo };
}

// PI barang ini hanya di buku Import (Persetujuan Impor)
function piBarangBerlaku(it) {
  return ML().showDuty && !!String((it && it.piNomor) || "").trim();
}

/* Tombol kolom Fasilitas: "PI #5 · SKB 1 · COO 1" -- PI barang ini (buku
   Import) beserta No. item-nya, lalu SKB & COO berhitungan. */
function facilitiesButtonLabel(it) {
  const h = hitungFasilitas(it.skb);
  const parts = [];
  if (piBarangBerlaku(it)) parts.push(it.piNoItem ? `PI #${String(it.piNoItem).trim()}` : "PI");
  if (h.skb) parts.push(`SKB ${h.skb}`);
  if (h.coo) parts.push(`COO ${h.coo}`);
  return parts.join(" · ") || tt("Fasilitas", "Facility");
}

/* HS Code dari Database HS Code menurut nama barangnya (hscode-lookup.js):
   kotak yang diisi otomatis & tombol cari untuk nama yang cocok dengan
   beberapa kode. */
function judulHsOtomatis(nama) {
  return tt(`Terisi dari Database HS Code ("${nama}"). Ketik untuk mengganti.`, `Filled in from the HS Code Database ("${nama}"). Type to replace it.`);
}
function judulTombolCariHs(it) {
  return it._hsSaran
    ? tt(`Ada beberapa HS Code untuk "${it._hsSaran}". Pilih salah satu.`, `Several HS Codes match "${it._hsSaran}". Choose one.`)
    : t("s.cari.hs.code.dari.database.berdasarkan.nama.ba");
}

// Pilihan PI kosong: barang BARU memang tidak memakai PI
function labelTanpaPi(it) {
  return kodeKondisiBarang(it.kondisiBarang) === "1" ? tt("Tidak Menggunakan PI", "No PI Used") : tt("Pilih PI…", "Select PI…");
}

/* PI BARANG INI (buku Import): dipilih dari daftar PI jadwal (kartu
   Dokumen Pelengkap Pabean, dok-pelengkap.js); No. item = nomor urut
   barang ini di dokumen PI-nya. Barang BARU (kode kondisi 1) tidak
   memakai PI -- pilihan kosongnya berbunyi begitu. Nomor yang tidak ada
   lagi di daftar tetap tampil, tidak diam-diam dilepas. */
function piBarangHtml(it, idx) {
  if (!ML().showDuty) return "";
  const daftar = draftDokPelengkap.pi.filter((d) => String(d.nomor || "").trim());
  const kini = String(it.piNomor || "").trim();
  const opsi = [["", labelTanpaPi(it)]].concat(daftar.map((d) => [d.nomor.trim(), d.tanggal ? `${d.nomor.trim()} · ${fmtDate(d.tanggal)}` : d.nomor.trim()]));
  if (kini && !opsi.some((o) => o[0] === kini)) opsi.push([kini, tt(`${kini} (tidak ada di daftar PI)`, `${kini} (not in the PI list)`)]);
  return `
          <div class="item-fac-pi">
            <label>${tt("PI (Persetujuan Impor)", "PI (Import Approval)")}
              <select data-fac="piNomor" data-idx="${idx}">${opsi
                .map(([v, label]) => `<option value="${escapeAttr(v)}"${v === kini ? " selected" : ""}>${escapeHtml(label)}</option>`)
                .join("")}</select>
            </label>
            <label>${tt("No. item di PI", "Item no. in PI")}
              <input type="text" data-fac="piNoItem" data-idx="${idx}" value="${escapeAttr(it.piNoItem || "")}" inputmode="numeric" placeholder="${escapeAttr(tt("mis. 5", "e.g. 5"))}"${kini ? "" : " disabled"}>
            </label>
            ${daftar.length ? "" : `<span class="item-fac-pi-catatan">${tt("Nomor PI diisi di tab 3, kartu Dokumen Pelengkap Pabean.", "Enter PI numbers on tab 3, in the Supporting Customs Documents card.")}</span>`}
          </div>`;
}

/* SERI BARANG — nomor urut barang, dari POSISI baris (idx+1), BUKAN
   field tersimpan sendiri. Sengaja begitu: kalau field-nya sendiri
   disimpan lalu barisnya diurutkan ulang atau satu barang dihapus di
   tengah, nomor yang tersimpan langsung tidak lagi mewakili urutan
   yang sebenarnya. Dihitung ulang setiap
   renderItemTable() dipanggil, jadi SELALU 1, 2, 3, ... berurutan
   mengikuti apa yang benar-benar tampil saat itu — termasuk sesudah
   Import CEISA yang baris BARANG-nya sudah diurutkan numerik menurut
   Seri Barang aslinya (lihat excel-bc.js). */
/* JENIS COO (fasilitas "E-COO"): skema tarif preferensinya -- Form D /
   ATIGA, Form E / ACFTA, ... (SKEMA_COO, lartas.js). Menentukan tarif BM
   barang ini bersama HS Code-nya (tarif-hs.js). Kode yang tidak dikenal
   lagi tetap tampil sebagai pilihan sendiri, tidak diam-diam dilepas. */
function pilihanSkemaCooHtml(it, sk, idx, skIdx) {
  const kini = String(sk.skema || "").trim();
  const opsi = (daftar) => daftar.map((kode) => `<option value="${escapeAttr(kode)}"${kode === kini ? " selected" : ""}>${escapeHtml(labelSkemaCoo(kode, true) || kode)}</option>`).join("");
  // Jenis COO untuk negara asal barang ini di atas (skemaCooNegara), sisanya di bawah
  const negara = kodeNegara(it && it.negaraAsal) || "";
  const cocok = negara && negara !== "ID" ? skemaCooNegara(negara) : [];
  const lain = SKEMA_COO.map((s) => s.kode).filter((k) => cocok.indexOf(k) < 0);
  if (kini && !SKEMA_COO_PER_KODE.has(kini)) lain.push(kini);
  const isi = cocok.length
    ? `<optgroup label="${escapeAttr(tt(`Negara asal ${negara}`, `Origin ${negara}`))}">${opsi(cocok)}</optgroup><optgroup label="${escapeAttr(tt("Lainnya", "Others"))}">${opsi(lain)}</optgroup>`
    : opsi(lain);
  return `<select class="skb-skema-coo" data-fac="skema" data-idx="${idx}" data-skidx="${skIdx}" aria-label="${escapeAttr(tt("Jenis COO (skema tarif preferensi)", "COO type (preferential tariff scheme)"))}" title="${escapeAttr(tt("Jenis COO dan HS Code menentukan tarif bea masuk barang ini.", "The COO type and the HS Code set this item's import duty rate."))}"><option value=""${kini ? "" : " selected"}>${escapeHtml(tt("Pilih jenis COO", "Select COO type"))}</option>${isi}</select>`;
}

/* COO YANG JENISNYA TERPILIH SENDIRI (ditambah manual, buku Import): menurut
   negara asal barangnya -- Korea AKFTA, China ACFTA (skemaCooBawaan,
   lartas.js) -- dan ikut berganti bersama negaranya, sampai jenisnya dipilih
   sendiri. Hasil: jenisnya berganti. */
function isiSkemaCooOtomatis(it) {
  const c = activeMode === "export" ? null : cooBarang(it);
  if (!c || !c._skemaOtomatis) return false;
  const lama = c.skema || "";
  c.skema = skemaCooBawaan(it.negaraAsal);
  return c.skema !== lama;
}

function facilitiesPanelHtml(it, idx) {
  const skbList = it.skb || [];
  const skbRowsHtml = skbList.length
    ? skbList
        .map(
          (sk, skIdx) => `
        <div class="item-fac-skb-row">
          <select data-fac="jenis" data-idx="${idx}" data-skidx="${skIdx}">
            ${SKB_TYPE_OPTIONS.map((o) => `<option value="${o}" ${o === sk.jenis ? "selected" : ""}>${escapeHtml(skbJenisLabel(o))}</option>`).join("")}
          </select>
          ${
            sk.jenis === "Lainnya"
              ? `<input type="text" class="skb-lainnya" data-fac="jenisLainnya" data-idx="${idx}" data-skidx="${skIdx}" value="${escapeAttr(sk.jenisLainnya)}" placeholder="${tt("Sebutkan jenisnya", "Specify the type")}">`
              : sk.jenis === "E-COO" && activeMode !== "export"
                ? pilihanSkemaCooHtml(it, sk, idx, skIdx)
                : ""
          }
          <input type="text" data-fac="nomor" data-idx="${idx}" data-skidx="${skIdx}" value="${escapeAttr(sk.nomor)}" placeholder="${sk.jenis === "E-COO" ? tt("Nomor COO", "COO number") : tt("Nomor SKB", "SKB number")}">
          <input type="date" data-fac="tanggal" data-idx="${idx}" data-skidx="${skIdx}" value="${escapeAttr(sk.tanggal)}">
          <button type="button" class="rm-skb" data-idx="${idx}" data-skidx="${skIdx}" title="${tt("Hapus fasilitas ini", "Remove this facility")}"><i class="bi bi-x-lg"></i></button>
        </div>`,
        )
        .join("")
    : `<div class="item-fac-empty">${t("c.belum.ada.fasilitas.untuk.barang.ini")}</div>`;

  return `
    <tr class="item-fac-row" data-idx="${idx}">
      <td colspan="25">
        <div class="item-fac-panel">
          ${piBarangHtml(it, idx)}
          <div class="item-fac-skb-head">
            <b>${tt("Fasilitas (SKB &amp; COO)", "Facilities (SKB &amp; COO)")}</b>
            <button type="button" class="btn-add-skb" data-idx="${idx}"><i class="bi bi-plus-lg"></i> ${tt("Tambah Fasilitas", "Add Facility")}</button>
          </div>
          ${skbRowsHtml}
        </div>
      </td>
    </tr>`;
}

// Hint kecil di bawah input Kemasan (kolom per barang)
function packageWarnTitle(it) {
  const raw = String(it.package || "").trim();
  if (!raw) return "";
  if (activeMode === "import") {
    return extractLeadingNumber(raw) == null
      ? t("w.jumlah.kemasan.tidak.terbaca")
      : "";
  }
  return parsePackageDims(raw)
    ? ""
    : tt("Format dimensi: P*L*T, mis. 82*82*75.", "Dimension format: L*W*H, e.g. 82*82*75.");
}

/* Isian kolom barang CEISA (Kode Barang s.d. Spesifikasi Lain, juga
   Marks) adalah textarea yang tumbuh otomatis mengikuti isinya --
   lebarnya seragam, teks panjang membungkus ke baris berikutnya.

   TIDAK BISA DIUKUR SAAT TERSEMBUNYI. Tabel ini tinggal di dalam
   tab-pane "barang", dan tab yang tidak aktif memakai `d-none` —
   yaitu display:none. Elemen tanpa tata letak mengembalikan
   scrollHeight 0.

   Menulis tingginya walau nol justru MERUSAK: "0px" menimpa tinggi
   benar yang sudah dihitung. Impor
   PDF/Excel biasanya berjalan saat tab Umum yang terbuka, jadi seluruh
   kolom nama diukur dalam keadaan tersembunyi, dapat nol, lalu
   dikunci di situ. Begitu tab Data Barang dibuka, kotaknya sudah
   terlanjur pendek — dan baru betul setelah diketik, karena mengetik
   memicu perhitungan ulang saat elemennya sudah kelihatan.

   Sekarang pengukuran dilewati kalau elemennya belum tergambar, dan
   dihitung ulang begitu tabnya benar-benar terbuka. */
function terlihat(el) {
  /* getClientRects kosong = tidak tergambar sama sekali. Lebih jujur
     daripada memeriksa offsetParent, yang juga null untuk elemen
     position:fixed padahal elemen itu terlihat. */
  return !!(el && el.getClientRects && el.getClientRects().length);
}

/* Peramban yang menumbuhkan textarea sendiri (field-sizing: content,
   form.css) tidak perlu diukur sama sekali. `let`, bukan const: uji jalur
   cadangan (peramban tanpa field-sizing) mematikannya sementara. */
let TINGGI_ISIAN_OLEH_CSS = typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("field-sizing", "content");

/* scrollHeight = isi + padding, TANPA garis tepi; dengan box-sizing
   border-box garis tepinya harus ditambahkan, kalau tidak 2px terbawah
   terpotong -- dan tingginya beda dengan peramban ber-field-sizing. */
function tepiTegakIsian(el) {
  const cs = getComputedStyle(el);
  return cs.boxSizing === "border-box" ? (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0) : 0;
}

function autoGrowTextarea(el) {
  if (TINGGI_ISIAN_OLEH_CSS || !terlihat(el)) return;
  el.style.height = "auto";
  // TANPA batas atas: nama barang bisa sangat panjang
  el.style.height = `${el.scrollHeight + tepiTegakIsian(el)}px`;
}

/* Menyesuaikan SELURUH kolom nama barang.

   Harus dipanggil setiap kali tabel digambar ulang, TERMASUK setelah
   data hasil impor masuk. Kalau hanya dipanggil saat pengguna
   mengetik, nama panjang dari PDF/Excel akan terpotong sampai
   kolomnya kebetulan disentuh.

   DIKERJAKAN BERKELOMPOK, bukan satu-satu. Memanggil autoGrowTextarea
   berulang kali menyelang-nyeling TULIS dan BACA: menyetel height
   membatalkan tata letak, lalu membaca scrollHeight memaksa peramban
   menghitungnya ulang saat itu juga. Satu kiriman berisi 60 barang
   berarti 60 perhitungan paksa berturut-turut — dan itu terasa
   sebagai jeda saat tab Data Barang dibuka.

   Di sini semuanya ditulis dulu, baru semuanya dibaca, baru semuanya
   ditulis lagi. Peramban cukup menghitung sekali. */
function autoGrowAllItemNames() {
  if (TINGGI_ISIAN_OLEH_CSS) return;
  const kotak = [];
  document
    .querySelectorAll("textarea.isian-barang")
    .forEach((el) => { if (terlihat(el)) kotak.push(el); });
  if (!kotak.length) return;

  kotak.forEach((el) => (el.style.height = "auto"));       // tulis semua
  const tepi = tepiTegakIsian(kotak[0]);                    // semua kotak bergaya sama
  const tinggi = kotak.map((el) => el.scrollHeight + tepi); // baca semua
  kotak.forEach((el, i) => (el.style.height = `${tinggi[i]}px`));
}

/* Lebar kolom berubah saat jendela diubah ukurannya; teks yang tadinya
   dua baris bisa jadi tiga. */
window.addEventListener("resize", () => {
  clearTimeout(window.__growTimer);
  window.__growTimer = setTimeout(autoGrowAllItemNames, 150);
});

/* Menempel teks (Ctrl+V).

   Kejadian `paste` menyala SEBELUM isinya masuk ke kotak, jadi tingginya
   harus dihitung pada putaran gambar berikutnya — kalau tidak, yang
   terukur masih isi yang lama. */
document.addEventListener("paste", (e) => {
  const el = e.target;
  if (el && el.matches && el.matches("textarea.isian-barang")) {
    setTimeout(() => autoGrowTextarea(el), 0);
  }
});

/* Perubahan yang datang dari KODE, bukan dari mengetik.

   Impor PDF/Excel dan tempel-massal mengisi kotak lewat `.value`, dan
   itu tidak memicu kejadian apa pun. Pengamat ini menangkap saat
   baris-baris baru masuk ke tabel, lalu menghitung ulang tingginya.

   requestAnimationFrame dipakai supaya pengukuran terjadi setelah
   peramban selesai menata letaknya; scrollHeight yang dibaca terlalu
   dini akan mengembalikan tinggi satu baris. */
function amatiTabelBarang() {
  const tbody = document.getElementById("itemTableBody");
  if (!tbody || tbody.dataset.grownObserved) return;
  tbody.dataset.grownObserved = "1";
  new MutationObserver(() => {
    requestAnimationFrame(autoGrowAllItemNames);
  }).observe(tbody, { childList: true, subtree: true });
}
document.addEventListener("DOMContentLoaded", amatiTabelBarang);
amatiTabelBarang();

/* SAAT TABNYA DIBUKA.

   Inilah pasangan dari penjagaan di autoGrowTextarea. Selama tabnya
   tertutup tidak ada yang bisa diukur, jadi perhitungannya ditunda
   sampai di sini — momen pertama kotak-kotak itu punya ukuran.

   Yang diamati atribut `class` pada pane-nya, bukan klik tombol tab.
   Klik hanyalah SALAH SATU jalan menuju terbuka; berpindah lewat kode
   atau apa pun yang mencabut `d-none` nanti akan ikut tertangkap tanpa
   perlu diingat-ingat. */
function amatiPaneBarang() {
  const pane = document.querySelector('.tab-pane[data-tabpane="barang"]');
  if (!pane || pane.dataset.growPaneObserved) return;
  pane.dataset.growPaneObserved = "1";
  new MutationObserver(() => {
    if (!pane.classList.contains("d-none")) {
      requestAnimationFrame(autoGrowAllItemNames);
    }
  }).observe(pane, { attributes: true, attributeFilter: ["class"] });
}
document.addEventListener("DOMContentLoaded", amatiPaneBarang);
amatiPaneBarang();

// Font body (Inter) dimuat dengan `display=swap` (lihat index.html)
if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
  document.fonts.ready.then(autoGrowAllItemNames);
}

/* Kolom barang CEISA di tabel isian, kiri ke kanan -- sesudah HS Code
   (KOLOM_NAMA_BARANG, helpers.js). Label dibaca saat digambar, supaya
   ikut bahasa aktif. */
function kolomIsianBarang() {
  return [
    ["kodeBarang", tt("Kode Barang", "Item Code")],
    ["namaBarang", tt("Uraian", "Description")],
    ["merek", tt("Merek", "Brand")],
    ["tipe", tt("Tipe", "Type")],
    ["ukuran", tt("Ukuran", "Size")],
    ["spesifikasiLain", tt("Spesifikasi Lain", "Other Specification")],
  ];
}

/* Kelas sel untuk tata letak kartu (form.css, @container barang-isi):
   Uraian dua kolom. */
const KELAS_KARTU_BARANG = { namaBarang: "uraian-col" };

// Isian yang selalu HURUF BESAR (kolom CEISA ditulis kapital; "Tyre Mold" & "TYRE MOLD" bukan dua barang)
const ISIAN_BARANG_KAPITAL = new Set(KOLOM_NAMA_BARANG.concat(["marks", "satuan", "packingUnit"]));

function isianBarangHtml(it, field, label, placeholder, kelas) {
  return `<td class="kolom-ceisa${kelas ? " " + kelas : ""}" data-k="${field}" data-label="${escapeAttr(label)}"><textarea rows="1" class="isian-barang" data-f="${field}" placeholder="${escapeAttr(placeholder || label)}" aria-label="${escapeAttr(label)}">${escapeHtml(it[field] || "")}</textarea></td>`;
}

/* KODE KONDISI BARANG (buku Import; kolomnya disembunyikan di Export,
   .import-col): pilihan 1 / 2 (KONDISI_BARANG, helpers.js). Nilai lain
   yang terlanjur tersimpan tetap tampil sebagai pilihan sendiri, tidak
   diam-diam diganti. */
function isianKondisiHtml(it) {
  const kini = kodeKondisiBarang(it.kondisiBarang);
  const opsi = [["", "—"]].concat(KONDISI_BARANG.map((k) => [k[0], labelKondisiBarang(k[0])]));
  if (kini && !opsi.some((o) => o[0] === kini)) opsi.push([kini, kini]);
  return `<td class="kolom-kode import-col" data-k="kondisiBarang" data-label="${escapeAttr(tt("Kondisi Barang", "Goods Condition"))}"><select data-f="kondisiBarang" aria-label="${escapeAttr(tt("Kondisi Barang", "Goods Condition"))}">${opsi
    .map(([v, label]) => `<option value="${escapeAttr(v)}"${v === kini ? " selected" : ""}>${escapeHtml(label)}</option>`)
    .join("")}</select></td>`;
}

/* KODE NEGARA ASAL BARANG: kotak ketik + saran #negaraList (negara.js)
   -- mengetik kode, nama Indonesia, atau nama Inggris menemukannya.
   Yang tersimpan KODENYA: dibakukan begitu kotaknya ditinggalkan atau
   Enter (bakukanIsianNegara). Nama negaranya redup di dalam kotak,
   sesudah kodenya (form.css); kode yang tidak dikenal dibiarkan (huruf
   besar), ditandai merah, keterangannya di tooltip. */
function keteranganNegara(kode) {
  const nama = namaNegara(kode);
  const salah = !!kode && !nama;
  return {
    salah,
    teks: salah ? "" : nama,
    judul: salah ? tt("Kode negaranya tidak dikenal. Pilih dari daftar.", "The country code is not recognised. Choose it from the list.") : nama ? `${kode} — ${nama}` : "",
  };
}

function isianNegaraHtml(it) {
  const kode = String(it.negaraAsal || "").trim().toUpperCase();
  const ket = keteranganNegara(kode);
  return `<td class="kolom-kode" data-k="negaraAsal" data-label="${escapeAttr(tt("Negara Asal", "Country of Origin"))}"><div class="negara-isian"><input type="text" data-f="negaraAsal" list="negaraList" value="${escapeAttr(kode)}" placeholder="${escapeAttr(tt("Kode / nama", "Code / name"))}" autocomplete="off" spellcheck="false" aria-label="${escapeAttr(tt("Negara Asal", "Country of Origin"))}" title="${escapeAttr(ket.judul)}"${ket.salah ? ' class="negara-salah"' : ""}><span class="negara-nama" aria-hidden="true">${escapeHtml(ket.teks)}</span></div></td>`;
}

// Keterangan di bawah kotak negara mengikuti isinya: `kode` = yang sudah dibakukan, atau tebakan dari ketikan
function tulisKeteranganNegara(el, kode) {
  const ket = keteranganNegara(kode);
  el.classList.toggle("negara-salah", ket.salah);
  el.title = ket.judul;
  const kecil = el.parentElement && el.parentElement.querySelector(".negara-nama");
  if (kecil) kecil.textContent = ket.teks;
}

/* ------------------------------------------------------------------
   NEGARA ASAL BARANG IKUT NEGARA TAB DOKUMEN (Import, Des 2026)

   Kotak Negara di samping Nama Shipper (tab Dokumen & Umum, = Negara
   Pengirim Data PIB, data-pabean-form.js) menjadi Negara Asal SEMUA
   barang: begitu negaranya terisi / berganti, barang yang Negara
   Asal-nya masih kosong atau masih negara dokumen sebelumnya ikut
   berganti; barang baru (Tambah, tempel, impor) langsung terisi.
   Negara Asal yang DITIMPA sendiri di satu barang (it._negaraTangan)
   tidak pernah ditimpa otomatisasi ini lagi -- begitu juga yang sejak
   awal sudah berisi negara lain (hasil impor dokumen, jadwal lama).
   Buku Export dilewati: barang yang diekspor berasal dari Indonesia,
   bukan negara Buyer. Penanda _negaraTangan hanya penanda layar
   (awalan _ tidak disimpan); jadwal lama yang dibuka ulang memakai
   aturan "masih sama dengan negara dokumen". */
let negaraDokumenTerakhir = null; // negara tab Dokumen yang terakhir diikuti; null = form baru dibuka

function negaraBarangIkutDokumen(kode) {
  if (activeMode === "export") return 0;
  const baru = String(kode || "").trim().toUpperCase();
  const lama = negaraDokumenTerakhir;
  negaraDokumenTerakhir = baru;
  if (!baru || !Array.isArray(draftItems)) return 0;
  let n = 0;
  draftItems.forEach((it) => {
    if (!it || it._negaraTangan) return;
    const kini = String(it.negaraAsal || "").trim().toUpperCase();
    if (kini === baru) return;
    if (!kini || (lama && kini === lama)) {
      it.negaraAsal = baru;
      n++;
    }
  });
  if (n) renderItemTable();
  return n;
}

// Form dibuka / diisi ulang: negara dokumen sebelumnya tidak berlaku lagi
function negaraDokumenMulai() {
  negaraDokumenTerakhir = null;
}

// Barang baru / yang Negara Asal-nya masih kosong: negara dokumen (dipanggil renderItemTable)
function isiNegaraKosongDariDokumen() {
  const doc = negaraDokumenTerakhir;
  if (activeMode === "export" || !doc) return;
  draftItems.forEach((it) => {
    if (it && !it._negaraTangan && !String(it.negaraAsal || "").trim()) it.negaraAsal = doc;
  });
}

function bakukanIsianNegara(el, idx) {
  const teks = el.value.trim();
  const nilai = kodeNegara(teks) || teks.toUpperCase();
  if (el.value !== nilai) el.value = nilai;
  tulisKeteranganNegara(el, nilai);
  const it = draftItems[idx];
  if (!it) return;
  it.negaraAsal = nilai;
  if (!isiSkemaCooOtomatis(it)) return;
  // Hanya pilihannya & tarifnya yang ditulis ulang: kursor sedang berpindah kotak
  const c = cooBarang(it);
  const skIdx = it.skb.indexOf(c);
  const pilihan = $(`select[data-fac="skema"][data-idx="${idx}"][data-skidx="${skIdx}"]`);
  if (pilihan) pilihan.outerHTML = pilihanSkemaCooHtml(it, c, idx, skIdx);
  tarifPrefSiap().then(segarkanTarifPreferensiForm);
}

/* JUDUL BAGIAN KARTU BARANG. Kartu (form.css + desain.css, @container
   barang-isi) membagi isian satu barang jadi tiga bagian: identitas
   (HS Code, Tarif BM, kolom barang CEISA), klasifikasi & fasilitas, lalu
   jumlah, nilai & kemasan. Judulnya sel <td> tersendiri -- elemen lain di
   dalam <tr> dipindahkan pengurai HTML ke luar tabel -- yang di mode
   Tabel disembunyikan (tidak ada kolomnya di kepala tabel). Tulisannya
   digambar CSS dari data-label, di luar jangkauan judul-kata.js: ditulis
   Title Case di sini. */
function grupKartuHtml(k, tanpaFasilitas) {
  const judul = {
    identitas: tt("Identitas Barang", "Item Identity"),
    klasifikasi: tanpaFasilitas ? tt("Klasifikasi", "Classification") : tt("Klasifikasi & Fasilitas", "Classification & Facilities"),
    jumlah: tt("Jumlah, Nilai & Kemasan", "Quantity, Value & Packaging"),
  }[k];
  return `<td class="kartu-grup kartu-grup--${k}" data-k="grup-${k}" data-label="${escapeAttr(judul)}" aria-hidden="true"></td>`;
}

function renderItemTable() {
  // Penanda kelengkapan & tinggi isian barang ikut diperbarui tiap tabel
  // digambar ulang — termasuk setelah data hasil impor masuk.
  // (tingginya diukur di ujung fungsi ini, berkelompok; pengamat tbody menangkap isian dari kode sesudahnya)
  setTimeout(() => {
    if (typeof syncFormValidity === "function") syncFormValidity();
    amatiTabelBarang();
  }, 0);
  // Negara Asal yang masih kosong = negara tab Dokumen (Import; barang baru, tempelan, impor)
  isiNegaraKosongDariDokumen();
  // Tarif BM per barang mengikuti HS Code-nya (tarif-hs.js): hasil impor, pilihan pencarian, penyamaan
  const idJadwal = idJadwalForm();
  draftItems.forEach((it) => {
    isiSkemaCooOtomatis(it);
    segarkanTarifOtomatis(it, idJadwal);
    // Barang ber-COO: tarif preferensi menurut HS Code + jenis COO-nya
    segarkanTarifPreferensi(it, idJadwal);
  });
  // Tabel Tarif Preferensi dimuat sekali begitu ada barang ber-COO berjenis (lalu dicari ulang)
  muatTarifPrefUntukForm();
  const kolom = kolomIsianBarang();
  /* Local Sale tidak memakai fasilitas kepabeanan (SKB, COO): kolomnya
     hilang -- kecuali masih berisi (jadwal Export yang diganti jadi Local
     Sale), supaya bisa dilihat & dikosongkan. */
  const tanpaFasilitas = formLokal() && !draftItems.some((it) => (it.skb || []).length);
  $(".item-table--form").classList.toggle("tanpa-fasilitas", tanpaFasilitas);
  const tbody = $("#itemTableBody");
  tbody.innerHTML = draftItems
    .map((it, idx) => {
      const mainRow = `
    <tr data-idx="${idx}">
      <td class="seri-col" data-k="seri" data-label="${escapeAttr(t("f.seri"))}" title="${tt("Nomor urut barang, mengikuti urutan baris", "Item sequence number, follows the row order")}">${idx + 1}</td>
      ${grupKartuHtml("identitas")}
      <td data-k="hsCode" data-label="HS Code">
        <div class="hscode-cell">
          <input type="text" data-f="hsCode" value="${escapeAttr(it.hsCode)}" placeholder="00000000" inputmode="numeric" aria-label="HS Code"${
            it._hsOtomatis ? ` class="hs-otomatis" title="${escapeAttr(judulHsOtomatis(it._hsOtomatis))}"` : ""
          }>
          <button type="button" class="hscode-lookup-btn${it._hsSaran ? " is-saran" : ""}" data-hscode-lookup="${idx}" title="${escapeAttr(judulTombolCariHs(it))}" aria-label="${escapeAttr(judulTombolCariHs(it))}">
            <i class="bi bi-search" aria-hidden="true"></i>
          </button>
        </div>
      </td>
      ${isianTarifBmHtml(it)}
      ${kolom.map(([field, label]) => isianBarangHtml(it, field, label, "", KELAS_KARTU_BARANG[field])).join("")}
      ${grupKartuHtml("klasifikasi", tanpaFasilitas)}
      ${isianKondisiHtml(it)}
      ${isianNegaraHtml(it)}
      ${isianBarangHtml(it, "marks", "Marks", tt("otomatis", "auto"), "export-col")}
      <td class="jenis-col" data-k="jenisBarang" data-label="${escapeAttr(t("f.jenis.barang"))}">
        <select data-f="jenisBarang" aria-label="${escapeAttr(t("f.jenis.barang"))}"${
          typeof judulJenisOtomatis === "function" && judulJenisOtomatis(it) ? ` class="hs-otomatis" title="${escapeAttr(judulJenisOtomatis(it))}"` : ""
        }>
          ${jenisOptionsUntuk(it.jenisBarang).map((o) => `<option value="${escapeAttr(o)}" ${o === normalisasiJenisBarang(it.jenisBarang) ? "selected" : ""}>${escapeHtml(labelJenisBarang(o))}</option>`).join("")}
        </select>
      </td>
      <td data-k="fasilitas" data-label="${escapeAttr(t("f.fasilitas"))}">
        <button type="button" class="btn-facilities ${(it.skb || []).length || piBarangBerlaku(it) ? "has-value" : ""}" data-act="toggle-fac" data-idx="${idx}">
          <span>${escapeHtml(facilitiesButtonLabel(it))}</span> <i class="bi bi-chevron-${it._facOpen ? "up" : "down"}"></i>
        </button>
      </td>
      ${grupKartuHtml("jumlah")}
      <td data-k="qty" data-label="Qty"><input type="text" data-f="qty" value="${formatNumberValue(it.qty)}" inputmode="decimal" aria-label="Qty"></td>
      <td data-k="satuan" data-label="${escapeAttr(t("f.satuan"))}"><input type="text" data-f="satuan" value="${escapeAttr(it.satuan)}" placeholder="${tt("Satuan", "Unit")}" list="satuanList" aria-label="${escapeAttr(t("f.satuan"))}"></td>
      <td data-k="harga" data-label="${escapeAttr(judulHargaBarang("f.harga.unit.usd"))}"><div class="input-affix input-affix--tight" data-affix="${{ USD: "$", IDR: "Rp" }[mataForm()] || mataForm()}"><input type="text" data-f="harga" value="${formatNumberValue(it.harga)}" inputmode="decimal" aria-label="${escapeAttr(judulHargaBarang("f.harga.unit.usd"))}"></div></td>
      <td data-k="netto" data-label="${escapeAttr(t("f.netto.kg"))}"><input type="text" data-f="netto" value="${formatNumberValue(it.netto)}" inputmode="decimal" aria-label="${escapeAttr(t("f.netto.kg"))}"></td>
      <td data-k="bruto" data-label="${escapeAttr(t("f.bruto.kg"))}"><input type="text" data-f="bruto" value="${formatNumberValue(it.bruto)}" inputmode="decimal" aria-label="${escapeAttr(t("f.bruto.kg"))}"></td>
      <td class="pkg-cell dim-col" data-k="package" data-label="${escapeAttr(t("f.dimensi"))}">
        <input type="text" data-f="package" value="${escapeAttr(it.package)}" placeholder="P*L*T (cm)" aria-label="${escapeAttr(t("f.dimensi"))}">

      </td>
      <td data-k="packing" data-label="${escapeAttr(t("f.kemasan"))}">
        <input type="text" data-f="packing" value="${escapeAttr(it.packing || "")}" aria-label="${escapeAttr(t("f.kemasan"))}"
               placeholder="${idx === 0 ? "1" : tt("↳ ikut", "↳ same")}"
               title="${
                 idx === 0
                   ? t("s.jumlah.kemasan.untuk.barang.ini")
                   : t("s.kosongkan.kalau.barang.ini.masih.satu.kemasan.")
               }"
               class="${idx > 0 && !(it.packing || "").trim() ? "is-ikut" : ""}">
      </td>
      <td data-k="packingUnit" data-label="${escapeAttr(t("f.jenis.kemasan"))}">
        <input type="text" data-f="packingUnit" value="${escapeAttr(it.packingUnit || "")}" aria-label="${escapeAttr(t("f.jenis.kemasan"))}"
               list="packageUnitList" placeholder="${idx === 0 ? "BOX" : tt("↳ ikut", "↳ same")}"
               class="${idx > 0 && !(it.packing || "").trim() ? "is-ikut" : ""}">
      </td>
      <td data-k="cbm" class="cbm-col${activeMode === "import" ? " d-none" : ""}" data-label="CBM (m³)">
        <input type="text" class="cbm-readonly" readonly value="${computeItemCbm(it)}" aria-label="CBM (m³)">
      </td>
      <td class="subtotal-col" data-k="subtotal" data-label="${escapeAttr(judulHargaBarang("f.subtotal.usd"))}"><input type="text" class="subtotal" readonly value="${fmtMata(parseLooseNumber(it.qty) * parseLooseNumber(it.harga), mataForm())}" aria-label="${escapeAttr(judulHargaBarang("f.subtotal.usd"))}"></td>
      <td class="hapus-col" data-k="hapus"><button type="button" class="rm-row" data-idx="${idx}" title="${tt("Hapus barang ini", "Remove this item")}" aria-label="${tt("Hapus barang ini", "Remove this item")}"><i class="bi bi-x-lg" aria-hidden="true"></i></button></td>
    </tr>`;
      return mainRow + (it._facOpen && !tanpaFasilitas ? facilitiesPanelHtml(it, idx) : "");
    })
    .join("");
  // Berkelompok (satu kali tata letak), bukan autoGrowTextarea per kotak: 60 barang x 6 kotak
  // = 360 tata letak paksa berselang-seling -- ±250 ms tiap tabel digambar ulang.
  autoGrowAllItemNames();
  // Kotak Dimensi hanya ada di buku Export (.dim-col); di Import kolomnya tersembunyi -- tidak perlu diukur
  if (activeMode === "export") {
    tbody
      .querySelectorAll('.pkg-cell input[data-f="package"]')
      .forEach((el) => autoSizeInput(el, 96, 210));
  }
  recalcCustoms();
  // Tawaran "Samakan … ke baris 2–N?" & Urungkan (item-samakan.js) mengikuti isi tabel
  if (typeof perbaruiTawaranSamakan === "function") perbaruiTawaranSamakan();
  // Bilah SKB PPh bawaan: tombol "Pasang ke semua barang" mengikuti isi daftar (skb-bawaan.js)
  if (typeof skbBawaanGambar === "function") skbBawaanGambar();
  // Barang tiap invoice di tab Dokumen & Umum (invoice-form.js) mengikuti isi tabel
  if (typeof segarkanRentangInvoice === "function") segarkanRentangInvoice();
}
$("#itemTableBody").addEventListener("input", (e) => {
  const tr = e.target.closest("tr");
  if (!tr) return;
  const idx = Number(tr.dataset.idx);
  const field = e.target.dataset.f;
  /* DIRAPIKAN DULU, BARU DIBACA.

     Kotak angka di tabel ini dirapikan oleh pendengar di `document`
     (number-input.js), sementara pendengar ini menempel di
     #itemTableBody. Pendengar elemen SELALU berjalan lebih dulu
     daripada pendengar document, jadi yang terbaca di sini adalah teks
     yang BELUM dirapikan — lalu kotaknya berubah sesaat kemudian.

     Selama keduanya terbaca sama, tidak ada yang terasa. Tapi tidak
     selalu sama:

       ketik "11319"
         setelah 4 huruf kotak jadi "1,131"
         huruf ke-5 membuat teks mentahnya "1,1319"
         yang TERSIMPAN  : parseLooseNumber("1,1319") = 1,1319
         yang TERTULIS   : "11,319"                   = 11.319

     Selisihnya sepuluh ribu kali. Kotaknya menulis 11.319, Subtotal
     menghitung dari 1,1319 — dan yang ikut ke Invoice, PIB, serta
     perhitungan bea masuk adalah angka yang tersimpan, bukan yang
     terbaca di layar.

     Merapikan lebih dulu di sini membuat keduanya PASTI angka yang
     sama. applyLiveNumberFormat aman dipanggil dua kali: kalau tidak
     ada yang berubah ia langsung keluar. */
  if (["qty", "harga", "netto", "bruto"].includes(field) &&
      typeof applyLiveNumberFormat === "function") {
    applyLiveNumberFormat(e.target);
  }
  /* ISIAN BARANG SELALU HURUF BESAR (ISIAN_BARANG_KAPITAL).

     Dirapikan SEBELUM dibaca, dengan alasan yang sama seperti angka di
     atas: kalau diubah sesudahnya, yang tersimpan huruf kecil sementara
     yang tertulis huruf besar.

     Berlaku untuk ketikan MAUPUN tempelan — kejadian `input` menyala
     untuk keduanya, jadi tidak perlu penangan `paste` tersendiri.
     Justru tempelan yang paling butuh: nama yang disalin dari invoice
     pemasok datang dengan huruf campur, dan "Tyre Mold" dengan "TYRE
     MOLD" terhitung dua barang berbeda saat dikelompokkan di laporan. */
  if (ISIAN_BARANG_KAPITAL.has(field) && typeof jadikanHurufBesar === "function") {
    jadikanHurufBesar(e.target);
  }
  if (field) {
    if (field === "hsCode") {
      // Requirement A: HS Code disimpan sebagai ANGKA saja
      const cleaned = normalizeHsCodeInput(e.target.value);
      if (e.target.value !== cleaned) e.target.value = cleaned;
      draftItems[idx][field] = cleaned;
      // Tarif BM otomatis mengikuti HS Code (tarif-hs.js); tarif yang diketik sendiri tidak disentuh
      segarkanTarifBaris(tr, draftItems[idx]);
    } else if (field === "tarifBm") {
      ketikTarifBm(e.target, draftItems[idx]);
    } else {
      /* parseInputNumber, BUKAN parseLooseNumber.

         Isi kotak ini bentuknya ditulis aplikasi sendiri (koma =
         ribuan, titik = desimal), jadi tidak ada yang perlu ditebak.
         parseLooseNumber menebak, dan tebakannya salah seribu kali
         lipat untuk "1.050" — berat 1,05 kg tersimpan jadi 1.050 kg. */
      if (["qty", "harga", "netto", "bruto"].includes(field)) {
        /* Rumus "=" (Unit Price, Neto, Bruto) yang sedang diketik belum
           mengubah apa pun: angka barang tetap yang lama sampai rumusnya
           dihitung saat kotaknya ditinggalkan / Enter / Simpan
           (terapkanRumusBarang). Potongan rumus yang kebetulan sah di
           tengah ketikan ("=1" dalam "=1250*4") tidak ikut tersimpan,
           dan rumus yang akhirnya salah tidak meninggalkan angka setengah
           jadi. */
        if (adalahRumus(e.target.value) && RUMUS_BARANG.includes(field)) {
          // dibiarkan -- dihitung saat ditinggalkan
        } else {
          e.target.classList.remove("fl-rumus-salah");
          e.target.removeAttribute("title");
          draftItems[idx][field] = parseInputNumber(e.target.value);
        }
      } else {
        draftItems[idx][field] = e.target.value;
      }
    }
    if (e.target.tagName === "TEXTAREA") autoGrowTextarea(e.target);
    // Saran yang dipilih / kode yang diketik langsung bernama; ketikan lain dibakukan saat ditinggalkan
    if (field === "negaraAsal") {
      tulisKeteranganNegara(e.target, kodeNegara(e.target.value));
      // Ditimpa sendiri: tidak lagi mengikuti negara tab Dokumen
      if (draftItems[idx]) draftItems[idx]._negaraTangan = true;
    }
    if (field === "package") {
      autoSizeInput(e.target, 96, 210);
      // Peringatan format ditaruh di tooltip + kelas penanda
      const warn = packageWarnTitle(draftItems[idx]);
      e.target.title = warn;
      e.target.classList.toggle("pkg-invalid", !!warn);
    }
    const subtotalInput = tr.querySelector(".subtotal");
    subtotalInput.value = fmtMata(parseInputNumber(draftItems[idx].qty) * parseInputNumber(draftItems[idx].harga), mataForm());
    // CBM dipengaruhi package (dimensi) MAUPUN qty
    const cbmInput = tr.querySelector(".cbm-readonly");
    if (cbmInput) cbmInput.value = computeItemCbm(draftItems[idx]);
    recalcCustoms();
    return;
  }
  // Field fasilitas (nomor/tanggal/jenisLainnya per entri SKB/COO) & No. item di PI
  const fac = e.target.dataset.fac;
  if (!fac) return;
  if (fac === "piNoItem") {
    draftItems[idx].piNoItem = e.target.value.trim();
    const label = tr.parentElement.querySelector(`tr[data-idx="${idx}"]:not(.item-fac-row) [data-act="toggle-fac"] span`);
    if (label) label.textContent = facilitiesButtonLabel(draftItems[idx]);
    return;
  }
  const skIdxAttr = e.target.dataset.skidx;
  if (skIdxAttr !== undefined) {
    const entry = draftItems[idx].skb[Number(skIdxAttr)];
    if (
      entry &&
      (fac === "nomor" || fac === "tanggal" || fac === "jenisLainnya")
    ) {
      entry[fac] = e.target.value;
    }
  }
});

// Enter di kotak isian (bukan tombol) -> pindah ke field YANG SAMA di baris BERIKUTNYA
$("#itemTableBody").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.shiftKey) return;
  const field = e.target.closest("[data-f]");
  if (!field) return;
  const idx = Number(field.closest("tr").dataset.idx);
  /* Kotak bersaran (datalist: Kode Negara Asal, Satuan, Jenis
     Kemasan): Enter yang sama memasang saran yang dipilih -- bawaannya
     tidak dicegah dan pindahnya ditunda sesaat, sesudah sarannya
     terpasang (sama dengan fokus.js). */
  if (field.list) {
    setTimeout(() => keBarisBerikutnya(field, idx), 0);
    return;
  }
  e.preventDefault();
  /* Rumus "=" dihitung di tempat dulu -- juga di baris terakhir, yang
     tidak punya baris berikutnya untuk dituju. Rumus yang tidak valid:
     kursor tetap di kotaknya supaya bisa langsung diperbaiki. */
  /* Rumus (dengan / tanpa "="): Enter pertama menghitungnya di tempat
     (biasanya sudah ditangani number-input.js lebih dulu); Enter kedua
     baru pindah baris. Rumus yang tidak valid: kursor tetap di kotaknya. */
  if (RUMUS_BARANG.includes(field.dataset.f) && adalahRumus(field.value)) {
    if (terapkanRumusBarang(field) && typeof field.select === "function") field.select();
    return;
  }
  keBarisBerikutnya(field, idx);
});

function keBarisBerikutnya(field, idx) {
  if (field.dataset.f === "negaraAsal") bakukanIsianNegara(field, idx);

  /* DI BARIS TERAKHIR, Enter MENAMBAH barang baru.

     Mengisi daftar barang berarti menyalin pos demi pos dari dokumen;
     berhenti di baris terakhir memaksa meraih tetikus untuk menekan
     "Tambah Barang" lalu kembali mengetik. Kalau masih ada baris di
     bawahnya, Enter tetap sekadar berpindah -- menyisipkan baris baru
     di tengah daftar bukan yang dimaksud. */
  if (idx === draftItems.length - 1) {
    draftItems.push(newItem());
    /* Chrome menembakkan `change` dari kotak yang dilepas selagi tabel
       digambar ulang; itu tidak boleh menawarkan "samakan" ke baris
       yang justru lahir dari Enter ini (item-samakan.js). */
    if (typeof tanpaTawaranSamakan === "function") tanpaTawaranSamakan(renderItemTable);
    else renderItemTable();
  }

  const nextRow = $(
    `#itemTableBody tr[data-idx="${idx + 1}"]:not(.item-fac-row)`,
  );
  if (!nextRow) return;
  const nextField = nextRow.querySelector(`[data-f="${field.dataset.f}"]`);
  if (!nextField) return;
  nextField.focus();
  if (typeof nextField.select === "function") nextField.select();
}

/* ------------------------------------------------------------------
   RUMUS DI QTY, UNIT PRICE, NETO & BRUTO (dengan atau tanpa "=")

   Seperti sel spreadsheet: "1+1", "=1250*4", "(12.5+3)/2", "1,000-15%" --
   pengurai bersama hitungRumus (ui/number-input.js; + - * / x : ÷,
   kurung, % = dibagi 100; koma ribuan, titik desimal), BUKAN eval().
   Enter PERTAMA menghitungnya di tempat (kursor tetap, hasil tersorot),
   Enter KEDUA baru pindah ke baris berikutnya; meninggalkan kotak juga
   menghitungnya, dan sekali lagi saat Simpan.
   Hasilnya dibulatkan ke 4 desimal -- batas desimal berat & harga
   satuan di dokumen pabean -- lalu ditulis sebagai angka biasa. Rumus
   yang tidak bisa dihitung ditandai merah, teksnya dibiarkan untuk
   diperbaiki, dan Simpan ditolak sampai diperbaiki.
------------------------------------------------------------------ */
const RUMUS_BARANG = ["qty", "harga", "netto", "bruto"];

/* true = kotaknya kini angka biasa (atau memang bukan rumus);
   false = rumusnya tidak valid. */
function terapkanRumusBarang(el) {
  // Pengurai & penanda bersama (ui/number-input.js) -- 4 desimal, input dipicu (Subtotal, CBM, total pabean)
  return terapkanRumusAngka(el);
}

/* Semua rumus di tabel barang dihitung (dipanggil Simpan). Kotak pertama
   yang rumusnya tidak valid, atau null. */
function terapkanRumusBarangSemua() {
  let salah = null;
  document.querySelectorAll(NUMBER_INPUT_RUMUS).forEach((el) => {
    if (!terapkanRumusBarang(el) && !salah) salah = el;
  });
  return salah;
}

$("#itemTableBody").addEventListener("change", (e) => {
  const tr = e.target.closest("tr");
  if (!tr) return;
  const idx = Number(tr.dataset.idx);
  // Rumus di Unit Price / Neto / Bruto: dihitung begitu kotaknya ditinggalkan
  if (RUMUS_BARANG.includes(e.target.dataset.f) && !terapkanRumusBarang(e.target)) return;
  /* Isian BARIS PERTAMA selesai diisi -> tawarkan menyamakannya ke baris
     di bawahnya (item-samakan.js; baris lain & kolom lain diabaikan di
     sana). Untuk negara, SESUDAH dibakukan ke kodenya. */
  const f = e.target.dataset.f;
  if (f === "negaraAsal") {
    bakukanIsianNegara(e.target, idx);
    if (typeof tawarkanSamakan === "function") tawarkanSamakan(f, idx);
    return;
  }
  if (f) {
    if (f === "kondisiBarang") {
      const tanpaPi = $(`select[data-fac="piNomor"][data-idx="${idx}"] option[value=""]`);
      if (tanpaPi) tanpaPi.textContent = labelTanpaPi(draftItems[idx]);
    }
    if (typeof tawarkanSamakan === "function") tawarkanSamakan(f, idx);
    return;
  }
  const fac = e.target.dataset.fac;
  if (fac === "piNomor") {
    const it = draftItems[idx];
    if (it.piNomor !== e.target.value) it.piNoItem = "";
    it.piNomor = e.target.value;
    renderItemTable();
    if (it.piNomor) fokuskan($(`input[data-fac="piNoItem"][data-idx="${idx}"]`));
    // PI baris 1 -> tawarkan ke barang lain yang belum ber-PI (item-samakan.js)
    if (typeof tawarkanSamakan === "function") tawarkanSamakan("piNomor", idx);
    return;
  }
  /* Jenis COO dipilih: tarif preferensinya dicari ulang (HS Code + skema,
     tarif-hs.js) -- tarif yang terisi otomatis untuk jenis lama dilepas,
     yang diketik sendiri tetap. Tabel barang digambar ulang (kotak Tarif BM
     & pungutan ikut). */
  if (fac === "skema") {
    const it = draftItems[idx];
    const entry = it && it.skb[Number(e.target.dataset.skidx)];
    if (!entry) return;
    entry.skema = skemaCooBaku(e.target.value);
    delete entry._skemaOtomatis;
    renderItemTable();
    if (entry.skema && typeof tarifPrefSiap === "function") tarifPrefSiap().then((ok) => ok && segarkanTarifPreferensiForm());
    return;
  }
  if (fac === "jenis") {
    const skIdx = Number(e.target.dataset.skidx);
    const entry = draftItems[idx].skb[skIdx];
    if (!entry) return;
    entry.jenis = e.target.value;
    // Bukan COO lagi: jenis & tarif preferensinya tidak ikut tersimpan
    if (entry.jenis !== "E-COO") {
      delete entry.skema;
      delete entry.tarif;
      delete entry._skemaOtomatis;
    } else if (!entry.skema && activeMode !== "export") entry._skemaOtomatis = true; // isiSkemaCooOtomatis
    renderItemTable();
    if (entry.jenis === "Lainnya" || entry.jenis === "E-COO") {
      const focusField = entry.jenis === "Lainnya" ? "jenisLainnya" : "nomor";
      const target = $(
        `input[data-fac="${focusField}"][data-idx="${idx}"][data-skidx="${skIdx}"]`,
      );
      if (target) target.focus();
    }
  }
});

$("#itemTableBody").addEventListener("click", (e) => {
  const rmRow = e.target.closest(".rm-row");
  if (rmRow) {
    if (draftItems.length <= 1) {
      showToast(t("m.minimal.harus.ada.1.barang.dalam.pengiriman.in"), "danger");
      return;
    }
    draftItems.splice(Number(rmRow.dataset.idx), 1);
    renderItemTable();
    return;
  }
  const toggleBtn = e.target.closest("[data-act='toggle-fac']");
  if (toggleBtn) {
    const idx = Number(toggleBtn.dataset.idx);
    draftItems[idx]._facOpen = !draftItems[idx]._facOpen;
    renderItemTable();
    return;
  }
  const addSkbBtn = e.target.closest(".btn-add-skb");
  if (addSkbBtn) {
    const idx = Number(addSkbBtn.dataset.idx);
    draftItems[idx].skb.push(newSkbEntry());
    renderItemTable();
    const newSkIdx = draftItems[idx].skb.length - 1;
    const target = $(
      `input[data-fac="nomor"][data-idx="${idx}"][data-skidx="${newSkIdx}"]`,
    );
    if (target) target.focus();
    return;
  }
  const rmSkbBtn = e.target.closest(".rm-skb");
  if (rmSkbBtn) {
    const idx = Number(rmSkbBtn.dataset.idx);
    const skIdx = Number(rmSkbBtn.dataset.skidx);
    draftItems[idx].skb.splice(skIdx, 1);
    renderItemTable();
  }
});

$("#btnAddItem").addEventListener("click", () => {
  draftItems.push(newItem());
  renderItemTable();
  // Baris baru langsung siap diisi nama barangnya
  fokuskan($(`#itemTableBody tr[data-idx="${draftItems.length - 1}"]:not(.item-fac-row) [data-f="namaBarang"]`));
});
