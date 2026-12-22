"use strict";

/* HALAMAN DATABASE HS CODE — semua peran boleh MEMBACA (dipakai fitur
   cari HS Code di Daftar Barang), hanya exim yang boleh menambah/
   mengubah/menghapus (lihat RLS di migration-hs-code-database.sql). */

/* HS CODE INDONESIA (BTKI) PANJANGNYA 8 ANGKA.

   Titik hanya pemisah baca ("6404.19.00"), jadi yang dihitung
   ANGKANYA saja. Ketikan yang melebihi 8 angka dipotong saat itu juga
   -- bukan ditolak saat Simpan, supaya kelebihannya ketahuan sebelum
   seluruh kodenya terlanjur diketik. */
const HSCODE_MAKS_ANGKA = 8;

function batasiHsCode(teks) {
  let angka = 0;
  let hasil = "";
  for (const c of String(teks == null ? "" : teks)) {
    if (c >= "0" && c <= "9") {
      if (angka >= HSCODE_MAKS_ANGKA) continue;
      angka++;
      hasil += c;
    } else if (c === "." && hasil) {
      // Titik ganda tidak menambah keterbacaan apa pun.
      if (!hasil.endsWith(".")) hasil += c;
    }
    // Huruf & tanda lain dibuang: HS Code tidak pernah memuatnya.
  }
  return hasil;
}

function periksaHsCode(kode) {
  const angka = (String(kode || "").match(/\d/g) || []).length;
  if (!angka) return tt("HS Code harus diisi.", "HS Code is required.");
  if (angka > HSCODE_MAKS_ANGKA) return tt("HS Code paling banyak 8 angka.", "HS Code can have at most 8 digits.");
  return null;
}

let hsCodeRows = [];
/* Naik tiap isi database berubah (dimuat, ditambah, diubah, dihapus) --
   peta lartas per HS (core/lartas.js) disusun ulang hanya saat itu. */
let versiHsCode = 0;

/* ------------------------------------------------------------------
   PEMBERITAHUAN ANTAR-TAB

   HS Code kerap diisi sambil mengisi jadwal: satu tab untuk jadwal,
   satu tab untuk menambah kodenya. Dua tab itu TIDAK berbagi memori --
   `hsCodeRows` milik masing-masing halaman -- jadi kode yang baru
   ditambah di tab sebelah tidak akan pernah muncul di tombol cari HS
   Code sampai halamannya dimuat ulang.

   localStorage adalah satu-satunya kabar yang lewat antar tab tanpa
   tambahan apa pun: penulisnya menyetel penanda, tab lain menerima
   event `storage`. Yang dikirim cuma cap waktu -- isi datanya tetap
   diambil dari database, supaya tab penerima tidak pernah menampilkan
   salinan yang sudah basi.
------------------------------------------------------------------ */
const HSCODE_SINYAL = "exim.hscodeBerubah";

function siarkanHsCodeBerubah() {
  try {
    localStorage.setItem(HSCODE_SINYAL, String(Date.now()));
  } catch (e) {
    /* Penyimpanan bisa dimatikan peramban. Tab ini tetap benar;
       yang hilang cuma kabar ke tab sebelah. */
  }
}

/* Seluruh kolom ("*"), bukan daftar tetap: kolom lartas baru ada
   sesudah migration-lampiran-lartas-kebutuhan.sql, dan meminta kolom
   yang belum ada menggagalkan seluruh muatnya. */
async function ambilHsCodes() {
  // Per halaman: lewat dari 1000 HS Code tidak terpotong diam-diam (ambilSemuaBaris, api.js)
  const { data, error } = await ambilSemuaBaris((opsi) =>
    supabaseClient.from("hs_code_master").select("*", opsi).order("item_name", { ascending: true }).order("id", { ascending: true }),
  );
  if (error) throw error;
  hsCodeRows = data || [];
  versiHsCode++;
  return hsCodeRows;
}

/* LARTAS PER HS CODE (core/lartas.js): PI / LS / SNI yang wajib untuk
   HS ini. Kolom `lartas` (text[]) dari migration-lampiran-lartas-kebutuhan.sql;
   database yang belum dimigrasi menolak kolomnya -> disimpan tanpa
   lartas, pengguna diberi tahu berkas migrasinya. */
function isianLartasHs(nilai) {
  return {
    key: "lartas",
    label: tt("Lartas — dokumen wajib untuk HS ini", "Restrictions — documents required for this HS"),
    type: "checks",
    value: rapikanLartas(nilai),
    options: LARTAS_KODE.map((k) => ({ value: k, label: LARTAS_INFO[k].nama, hint: LARTAS_INFO[k].singkat })),
    hint: tt("Jadwal Import yang barangnya ber-HS ini diingatkan bila dokumennya belum ada.", "Import schedules with items under this HS are reminded when the document is missing."),
  };
}
/* Kolom opsional hs_code_master yang mungkin belum dimigrasi: lartas
   (migration-lampiran-lartas-kebutuhan.sql), tarif_bm
   (migration-hs-tarif-bm.sql, tarif-hs.js) & coo (migration-hs-coo.sql). Ditolak karena kolomnya
   belum ada -> disimpan ulang tanpa kolom itu, dan pengguna diberi tahu
   berkas migrasinya. Hasil: { data, error, lartasDitinggal, tarifDitinggal, cooDitinggal }. */
async function simpanHsDenganLartas(kirim, row) {
  let hasil = await kirim(row);
  const ditinggal = {};
  for (let i = 0; i < 3 && hasil.error; i++) {
    const kolom = kolomBelumDikenal(hasil.error, ["lartas", "tarif_bm", "coo"].filter((k) => k in row));
    if (!kolom) break;
    ditinggal[kolom] = row[kolom];
    delete row[kolom];
    hasil = await kirim(row);
  }
  if (hasil.error) return hasil;
  if ("lartas" in ditinggal && (ditinggal.lartas || []).length) {
    showToast(
      tt(`HS Code tersimpan, tetapi tanda lartas belum: database belum mengenal kolomnya. Jalankan ${BERKAS_MIGRASI_LAMPIRAN} di Supabase.`,
        `HS Code saved, but the restriction flags were not: the database does not know the column yet. Run ${BERKAS_MIGRASI_LAMPIRAN} in Supabase.`),
      "warning",
    );
    hasil.lartasDitinggal = true;
  }
  if ("tarif_bm" in ditinggal && ditinggal.tarif_bm != null) {
    showToast(
      tt(`HS Code tersimpan, tetapi Tarif BM belum: database belum mengenal kolomnya. Jalankan ${BERKAS_MIGRASI_TARIF_HS} di Supabase.`,
        `HS Code saved, but the duty rate was not: the database does not know the column yet. Run ${BERKAS_MIGRASI_TARIF_HS} in Supabase.`),
      "warning",
    );
    hasil.tarifDitinggal = true;
  }
  if ("coo" in ditinggal && ditinggal.coo) {
    showToast(
      tt(`HS Code tersimpan, tetapi COO belum: database belum mengenal kolomnya. Jalankan ${BERKAS_MIGRASI_COO_HS} di Supabase.`,
        `HS Code saved, but the COO was not: the database does not know the column yet. Run ${BERKAS_MIGRASI_COO_HS} in Supabase.`),
      "warning",
    );
    hasil.cooDitinggal = true;
  }
  return hasil;
}

// Isian Tarif BM (%) di kotak Tambah / Ubah HS Code
function isianTarifHs(nilai) {
  const n = angkaTarifBm(nilai);
  return {
    key: "tarif",
    label: tt("Tarif BM (%) — opsional", "Duty rate (%) — optional"),
    placeholder: tt("Cth: 5", "e.g. 5"),
    value: n == null ? "" : String(n),
    inputmode: "decimal",
    lebar: "setengah",
    hint: tt("Mengisi kolom Tarif BM barang ber-HS ini di Daftar Barang secara otomatis.", "Fills the Duty Rate of items with this HS in the Item List automatically."),
  };
}
// Kosong = null; selain angka 0-100 = pesan galat
function bacaTarifHs(teks) {
  const t2 = String(teks == null ? "" : teks).trim();
  if (!t2) return { nilai: null };
  const n = angkaTarifBm(t2);
  return n == null ? { galat: tt("Tarif BM harus angka 0–100.", "The duty rate must be a number from 0–100.") } : { nilai: n };
}
const teksTarifHs = (v) => {
  const n = angkaTarifBm(v);
  return n == null ? "\u2014" : `${formatNumberValue(n) || "0"}%`;
};
/* COO PER HS CODE -- apakah Certificate of Origin (SKA / form FTA) bisa
   terbit untuk barang ber-HS ini: "bisa" = Bisa terbit, "na" = N/A (Not
   Applicable); kosong = belum diisi. Kolom `coo` dari migration-hs-coo.sql
   -- database yang belum dimigrasi menyimpan HS Code-nya tanpa COO dan
   pengguna diberi tahu berkas migrasinya (simpanHsDenganLartas). Ikut
   dicetak & diunduh (hscode-print.js). */
const BERKAS_MIGRASI_COO_HS = "migration-hs-coo.sql";
const HS_COO = { bisa: ["Bisa terbit", "Can be issued"], na: ["N/A (Not Applicable)", "N/A (Not Applicable)"] };
const cooHs = (v) => {
  const k = String(v == null ? "" : v).trim().toLowerCase();
  return HS_COO[k] ? k : "";
};
// Teks lengkap ("Bisa terbit", "N/A (Not Applicable)"); id = teks cetak & Excel (bahasa dokumen)
const labelCooHs = (v, bahasa) => {
  const k = cooHs(v);
  if (!k) return "";
  return bahasa === "id" ? HS_COO[k][0] : tt(HS_COO[k][0], HS_COO[k][1]);
};
function isianCooHs(nilai) {
  return {
    key: "coo",
    label: "COO",
    type: "select",
    value: cooHs(nilai),
    lebar: "setengah",
    options: [{ value: "", label: tt("— Belum diisi", "— Not set") }].concat(Object.keys(HS_COO).map((k) => ({ value: k, label: labelCooHs(k) }))),
    hint: tt("Certificate of Origin untuk barang ber-HS ini.", "Certificate of Origin for items under this HS."),
  };
}
function chipCooHs(v) {
  const k = cooHs(v);
  if (!k) return "\u2014";
  return `<span class="hs-coo hs-coo--${k}" title="${escapeAttr(labelCooHs(k))}">${escapeHtml(k === "na" ? "N/A" : labelCooHs(k))}</span>`;
}

/* TARIF PREFERENSI PER JENIS COO (Tabel Tarif Preferensi, tarif-hs.js) di
   kolom COO: ringkasannya ("ACFTA 5% · AKFTA 0%") di bawah chip COO.
   Yang boleh mengubah data: ringkasan itu tombol yang membuka kotak
   Tarif Preferensi HS ini (belum ada tarif: tombol ikon % saja). */
function tarifPrefHsHtml(r) {
  const ringkas = typeof ringkasTarifPreferensiHs === "function" ? ringkasTarifPreferensiHs(r.hs_code) : "";
  if (typeof canEdit !== "function" || !canEdit()) return ringkas ? `<span class="hs-pref">${escapeHtml(ringkas)}</span>` : "";
  const judul = tt("Tarif preferensi BM per jenis COO untuk HS ini", "Preferential duty rate per COO type for this HS");
  return `<button type="button" class="hs-pref hs-pref-btn${ringkas ? "" : " is-kosong"}" data-tarif-pref-hs="${escapeAttr(r.hs_code)}" data-tarif-pref-nama="${escapeAttr(r.item_name || "")}" title="${escapeAttr(judul)}" aria-label="${escapeAttr(ringkas ? `${judul}: ${ringkas}` : judul)}"><i class="bi bi-percent" aria-hidden="true"></i>${ringkas ? `<span>${escapeHtml(ringkas)}</span>` : ""}</button>`;
}

function chipLartasHtml(lartas) {
  const daftar = rapikanLartas(lartas);
  return daftar.length
    ? daftar.map((k) => `<span class="lartas-chip lartas-chip--${k.toLowerCase()}" title="${escapeAttr(LARTAS_INFO[k].nama)}">${k}</span>`).join("")
    : "\u2014";
}

async function loadHsCodes() {
  const box = $("#hsCodeList");
  if (box) {
    box.innerHTML = `<div class="panel-empty"><i class="bi bi-hourglass"></i> ${t("hscode.loading")}</div>`;
  }

  try {
    await ambilHsCodes();
  } catch (error) {
    console.error(error);
    if (box) {
      box.innerHTML = `
        <div class="panel-empty">
          <i class="bi bi-exclamation-triangle"></i>
          ${t("hscode.loadFail")}
        </div>`;
    }
    return;
  }
  renderHsCodes();
  // Tarif preferensi per jenis COO (kolom COO) -- tabelnya dimuat sekali, lalu digambar ulang
  if (typeof tarifPrefSiap === "function" && tarifPrefKeadaan !== "siap")
    tarifPrefSiap().then((ok) => {
      if (ok && $("#hsCodeList")) renderHsCodes();
    });
}

/* Memuat ulang TANPA mengosongkan layar dulu.

   Dipakai saat daftarnya disegarkan di latar (tombol cari HS Code
   dibuka, atau tab sebelah memberi kabar). Memanggil loadHsCodes() di
   situ akan menampilkan "Memuat…" menggantikan daftar yang sebenarnya
   masih benar -- berkedip tanpa alasan. */
async function segarkanHsCodeDiam() {
  try {
    await ambilHsCodes();
  } catch (e) {
    console.error(e);
    return false;
  }
  if ($("#hsCodeList")) renderHsCodes();
  return true;
}

/* Database HS Code berubah di luar tab ini -- tab sebelah (storage) atau
   pengguna lain (pembaruan realtime, js/data/realtime.js). Daftar yang
   pernah dimuat disegarkan diam-diam; popover cari HS Code yang sedang
   terbuka ikut, dan tanda lartas di papan dihitung ulang. Tab yang belum
   pernah memuatnya tidak perlu apa-apa: memuatnya nanti sudah terbaru. */
function segarkanHsCodeDariLuar() {
  if (!versiHsCode) return Promise.resolve(false);
  return segarkanHsCodeDiam().then((ok) => {
    if (!ok) return false;
    if (typeof saringHscodeLookup === "function") {
      const pop = $("#hscodeLookupPop");
      if (pop && !pop.classList.contains("d-none")) saringHscodeLookup();
    }
    if (document.documentElement.dataset.halaman === "schedule" && typeof render === "function") render();
    return true;
  });
}
window.addEventListener("storage", (e) => {
  if (e.key !== HSCODE_SINYAL) return;
  segarkanHsCodeDariLuar();
});
let hsRtTunda = null;
if (typeof realtimeDaftar === "function") {
  realtimeDaftar("hs_code_master", () => {
    clearTimeout(hsRtTunda);
    hsRtTunda = setTimeout(segarkanHsCodeDariLuar, RT_JEDA.umum);
  });
}

/* Halaman yang sedang dilihat. Dijepit ke jumlah halaman yang benar
   di setiap render -- menghapus baris terakhir di halaman terakhir
   mengurangi jumlah halaman, dan tanpa penjepitan layarnya jadi kosong
   padahal datanya masih ada. */
let hsCodePage = 1;
let hsCodePageSize = 10;

/* PENCARIAN HS CODE -- satu aturan untuk halaman ini dan tombol cari di
   Daftar Barang (hscode-lookup.js).

   ANGKA dicari di HS Code dengan tanda baca diabaikan: "84", "8471",
   "8471.30", "8471 30 20" semua menemukan 8471.30.20, tersimpan bertitik
   maupun tidak. Yang AWALNYA sama didahulukan -- HS Code berjenjang (84
   bab, 8471 pos, 8471.30 subpos); mulai 4 angka, potongan di tengah kode
   ikut ditemukan. Angka di nama barang ("225/45R17") juga.
   Ketikan berhuruf dicari di nama barang per kata ("side plate 225");
   kata berupa angka boleh cocok dengan HS Code-nya ("plate 8708").

   Hasil: 0 = tidak cocok; makin besar makin cocok. */
const angkaHs = (v) => String(v == null ? "" : v).replace(/\D/g, "");
function nilaiCariHs(r, teks) {
  const q = String(teks == null ? "" : teks).trim().toLowerCase();
  if (!q) return 1;
  const nama = String(r.item_name || "").toLowerCase();
  const kode = angkaHs(r.hs_code);
  if (/^[\d\s.\-/]+$/.test(q)) {
    const d = angkaHs(q);
    if (kode.startsWith(d)) return 4;
    if (nama.includes(q)) return 2;
    return d.length >= 4 && kode.includes(d) ? 1 : 0;
  }
  const kata = q.split(/\s+/);
  const cocok = kata.every((k) => nama.includes(k) || (/^[\d.\-/]+$/.test(k) && kode.startsWith(angkaHs(k))));
  if (!cocok) return 0;
  return nama.startsWith(q) ? 3 : 2;
}

/* Baris yang tampil menurut kotak cari, selalu A-Z menurut Nama Barang.
   Tidak ada pilihan urutan: daftar ini dipakai untuk MENCARI satu
   barang, dan abjad satu-satunya urutan yang bisa ditebak tanpa
   membacanya dulu. Tabel, cetak & Excel (hscode-print.js) memakai daftar
   yang sama. */
function hsCodeTampil() {
  const q = ($("#hsCodeSearch") || {}).value || "";
  return hsCodeRows
    .filter((r) => nilaiCariHs(r, q) > 0)
    .sort((a, b) => String(a.item_name || "").localeCompare(String(b.item_name || ""), "id", { sensitivity: "base" }));
}

function renderHsCodes() {
  const box = $("#hsCodeList");
  if (!box) return;
  const terurut = hsCodeTampil();

  const totalEl = $("#hsCodeCount");
  if (totalEl) totalEl.textContent = hsCodeRows.length;

  if (!terurut.length) {
    box.innerHTML = hsCodeRows.length
      ? `<div class="panel-empty"><i class="bi bi-search"></i> ${t("hscode.empty.search")}</div>`
      : `<div class="panel-empty"><i class="bi bi-upc-scan"></i> ${t("hscode.empty.none")}</div>`;
    renderHsCodePagination(0);
    return;
  }

  const totalHalaman = Math.max(1, Math.ceil(terurut.length / hsCodePageSize));
  hsCodePage = Math.min(Math.max(1, hsCodePage), totalHalaman);
  const mulai = (hsCodePage - 1) * hsCodePageSize;
  const rows = terurut.slice(mulai, mulai + hsCodePageSize);

  renderHsCodePagination(terurut.length);

  /* TABEL selebar halaman: nama barang, HS Code, Tarif BM, COO, lartas, catatan, aksi. Di
     ponsel tiap baris jadi kartu ringkas (hs-panel di auth.css). HS Code
     berupa tombol: sekali klik tersalin, siap ditempel ke CEISA atau
     Daftar Barang tanpa memilih teksnya dulu. */
  const salinJudul = escapeAttr(tt("Salin HS Code", "Copy HS Code"));
  box.innerHTML = `
    <div class="hs-tabel-wrap">
      <table class="hs-tabel">
        <thead><tr>
          <th class="hs-kol-nama">${tt("Nama Barang", "Item Name")}</th>
          <th class="hs-kol-kode">HS Code</th>
          <th class="hs-kol-tarif">${tt("Tarif BM", "Duty Rate")}</th>
          <th class="hs-kol-coo">COO</th>
          <th class="hs-kol-lartas">${tt("Lartas", "Restrictions")}</th>
          <th class="hs-kol-catatan">${tt("Catatan", "Notes")}</th>
          <th class="hs-kol-aksi"></th>
        </tr></thead>
        <tbody>${rows
          .map(
            (r) => `
          <tr data-hscode="${r.id}">
            <td class="hs-kol-nama"><span class="hscode-name">${escapeHtml(r.item_name)}</span></td>
            <td class="hs-kol-kode">
              <button type="button" class="hscode-code" data-salin-hs="${escapeAttr(r.hs_code)}" title="${salinJudul}"
                aria-label="${escapeAttr(tt(`Salin HS Code ${r.hs_code}`, `Copy HS Code ${r.hs_code}`))}">
                <span class="hscode-kode">${escapeHtml(r.hs_code)}</span>
                <i class="bi bi-clipboard" aria-hidden="true"></i>
              </button>
            </td>
            <td class="hs-kol-tarif${angkaTarifBm(r.tarif_bm) == null ? " hs-tanpa-tarif" : ""}" data-label="${escapeAttr(tt("Tarif BM", "Duty Rate"))}">${teksTarifHs(r.tarif_bm)}</td>
            <td class="hs-kol-coo${cooHs(r.coo) || ringkasTarifPreferensiHs(r.hs_code) ? "" : " hs-tanpa-coo"}" data-label="COO"><div class="hs-coo-isi">${chipCooHs(r.coo)}${tarifPrefHsHtml(r)}</div></td>
            <td class="hs-kol-lartas${rapikanLartas(r.lartas).length ? "" : " hs-tanpa-lartas"}" data-label="${escapeAttr(tt("Lartas", "Restrictions"))}">${chipLartasHtml(r.lartas)}</td>
            <td class="hs-kol-catatan${r.notes ? "" : " hs-tanpa-catatan"}">${r.notes ? escapeHtml(r.notes) : "\u2014"}</td>
            <td class="hs-kol-aksi">
              <div class="hscode-actions">
                <button type="button" class="icon-btn" data-edit-hscode="${r.id}" title="${tt("Ubah", "Edit")}" aria-label="${tt("Ubah", "Edit")}">
                  <i class="bi bi-pencil"></i>
                </button>
                <button type="button" class="icon-btn danger" data-del-hscode="${r.id}" title="${tt("Hapus", "Delete")}" aria-label="${tt("Hapus", "Delete")}">
                  <i class="bi bi-trash3"></i>
                </button>
              </div>
            </td>
          </tr>`,
          )
          .join("")}</tbody>
      </table>
    </div>`;
}

/* Salin HS Code sekali klik. Cadangan execCommand untuk peramban tanpa
   Clipboard API (atau halaman yang dibuka bukan lewat https).

   Tanda berhasil di TOMBOLNYA SENDIRI -- ikon papan klip jadi centang,
   pil sesaat hijau -- bukan hanya pesan di pojok layar: mata sedang
   melihat tombol yang baru diklik, dan di ponsel pesannya mudah
   tertutup jari. */
async function salinHsCode(kode, tombol) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(kode);
    else {
      const ta = document.createElement("textarea");
      ta.value = kode;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    showToast(tt(`HS Code ${kode} disalin.`, `HS Code ${kode} copied.`), "success");
    if (tombol) {
      const ikon = tombol.querySelector("i");
      tombol.classList.add("is-tersalin");
      if (ikon) ikon.className = "bi bi-clipboard-check";
      clearTimeout(tombol._tundaSalin);
      tombol._tundaSalin = setTimeout(() => {
        tombol.classList.remove("is-tersalin");
        if (ikon) ikon.className = "bi bi-clipboard";
      }, 1500);
    }
  } catch (err) {
    showToast(tt("Gagal menyalin HS Code.", "Failed to copy the HS Code."), "danger");
  }
}
document.addEventListener("click", (e) => {
  const tombol = e.target.closest && e.target.closest("[data-salin-hs]");
  if (tombol) salinHsCode(tombol.dataset.salinHs, tombol);
});

/* ------------------------------------------------------------------
   HS CODE MENURUT NAMA BARANG

   CIPL biasanya hanya benar sampai 6 digit (kode internasional), atau
   menulis kode 10 digit negara asalnya; BTKI butuh 8 digit. Pasangan
   nama & kode yang disimpan EXIM di database ini yang melengkapinya --
   dipakai impor CIPL di form jadwal (import/dispatch.js) dan halaman
   Cek PIB/PEB (views/checker-view.js), aturan yang sama di keduanya.
------------------------------------------------------------------ */
const kunciNamaHs = (v) =>
  String(v == null ? "" : v)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();

/* Teks barang -> entri terbaik di sebuah daftar {kunci, kunciNama, kode, label}.
   `teks` = [uraian + tipe, uraian] dalam bentuk kunciNamaHs.
     3  sama persis (uraian + tipe, atau uraian saja)
     2  nama di daftar terkandung utuh di teks barang ("TYRE MOLD" di
        "TYRE MOLD TREAD ONLY ...") -- yang terpanjang menang
     1  uraian barang terkandung utuh di nama daftar (minimal dua kata)
   Beberapa entri setara dengan kode berbeda = belum pasti: dikembalikan
   sebagai kandidat, kecuali satu kode jelas paling sering. */
function cariHsMenurutNama(daftar, teks) {
  const lengkap = " " + teks[0] + " ";
  const uraian = teks[teks.length - 1];
  const uraianCukup = uraian.split(" ").length >= 2 && uraian.length >= 6;
  let terbaik = [];
  let nilai = 0;
  let panjang = 0;
  daftar.forEach((x) => {
    let n = 0;
    if (teks.includes(x.kunci) || (x.kunciNama && teks.includes(x.kunciNama))) n = 3;
    else if (x.kunci.length >= 3 && lengkap.includes(" " + x.kunci + " ")) n = 2;
    else if (uraianCukup && (" " + x.kunci + " ").includes(" " + uraian + " ")) n = 1;
    if (!n) return;
    const p = n === 2 ? x.kunci.length : 0;
    if (n > nilai || (n === nilai && p > panjang)) {
      terbaik = [x];
      nilai = n;
      panjang = p;
    } else if (n === nilai && p === panjang) terbaik.push(x);
  });
  if (!terbaik.length) return null;
  const hitung = new Map();
  terbaik.forEach((x) => hitung.set(x.kode, (hitung.get(x.kode) || 0) + 1));
  const urut = [...hitung.entries()].sort((a, b) => b[1] - a[1]);
  if (urut.length === 1 || urut[0][1] > urut[1][1] * 2) {
    const x = terbaik.find((y) => y.kode === urut[0][0]);
    return { kode: x.kode, label: x.label };
  }
  // cari: nama yang cocok -- untuk membuka pencarian HS Code dengan kata itu
  return { kandidat: urut.map((u) => u[0]).sort(), cari: terbaik[0].label };
}

/* Kata jamak sama dengan tunggalnya: SIPES = SIPE, MOLDS = MOLD -- tanpa
   menyentuh kata yang memang berakhiran SS (PRESS, GLASS). */
const lipatJamakHs = (kunci) =>
  kunci
    .split(" ")
    .map((k) => (k.length >= 4 && /[^S]S$/.test(k) ? k.slice(0, -1) : k))
    .join(" ");

/* Isi database sebagai daftar pencarian -- hanya kode 8 digit (BTKI).
   `lipat`: kunci namanya dengan kata jamak dilipat (lipatJamakHs) --
   pasangan teks barangnya harus dilipat juga. */
function daftarHsDatabase(lipat) {
  return hsCodeRows
    .map((r) => {
      const kunci = kunciNamaHs(r.item_name);
      return { kunci: lipat ? lipatJamakHs(kunci) : kunci, kunciNama: "", kode: String(r.hs_code || "").replace(/\D/g, "").slice(0, 8), label: r.item_name };
    })
    .filter((x) => x.kunci && x.kode.length === 8);
}

/* Kode 8 digit sebuah barang menurut database: {kode, label},
   {kandidat: [...], cari} bila beberapa nama setara berbeda kode, atau
   null. Dipakai impor CIPL dan HS Code otomatis saat nama barang
   diketik (hscode-lookup.js): nama di database yang termuat utuh di
   Uraian + Tipe -- "SIPE" di "SIPES BLADE 0.4T", "MASTER MODEL" di
   "MASTER MODEL 225/45R17" -- yang terpanjang menang. */
function hsDatabaseUntukBarang(uraian, tipe) {
  const teks = [kunciNamaHs(`${uraian || ""} ${tipe || ""}`), kunciNamaHs(uraian)].filter(Boolean).map(lipatJamakHs);
  if (!teks.length || !hsCodeRows.length) return null;
  return cariHsMenurutNama(daftarHsDatabase(true), teks);
}

/* Database dimuat sekali kalau belum -- tanpa menggambar halaman HS Code. */
async function hsCodeSiap() {
  if (hsCodeRows.length) return true;
  try {
    await ambilHsCodes();
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
}

/* Dipakai juga dari luar halaman ini -- tombol cari HS Code di Daftar
   Barang (item-table.js) mencari lewat array yang sama, tanpa perlu
   muat ulang dari Supabase tiap kali dibuka. Memuat sendiri kalau
   belum pernah (mis. pengguna langsung buka form tanpa pernah mampir
   ke halaman HS Code). */
async function pastikanHsCodeTermuat() {
  if (!hsCodeRows.length) await loadHsCodes();
}

function tambahHsCodeBaru() {
  if (!requireEdit()) return;
  showPrompt({
    title: tt("Tambah HS Code", "Add HS Code"),
    desc: t("s.nama.barang.hs.code.yang.sudah.pernah.dipakai."),
    icon: "bi-upc-scan",
    okText: tt("Simpan", "Save"),
    fields: [
      { key: "nama", label: tt("Nama barang", "Item name"), placeholder: tt("Cth: Sole Material", "e.g. Sole Material") },
      {
        key: "kode",
        label: "HS Code",
        placeholder: tt("Cth: 6404.19.00", "e.g. 6404.19.00"),
        hint: tt("Maksimal 8 angka (titik hanya pemisah).", "At most 8 digits (dots are only separators)."),
        inputmode: "numeric",
        filter: batasiHsCode,
      },
      isianTarifHs(null),
      isianCooHs(""),
      { key: "catatan", label: tt("Catatan (opsional)", "Notes (optional)"), placeholder: tt("Cth: EVA Sole", "e.g. EVA Sole") },
      isianLartasHs([]),
    ],
    onSubmit: (v) => {
      if (!(v.nama || "").trim()) return tt("Nama barang harus diisi.", "Item name is required.");
      const galat = periksaHsCode(v.kode);
      if (galat) return galat;
      const tarif = bacaTarifHs(v.tarif);
      if (tarif.galat) return tarif.galat;
      simpanHsCodeBaru(v.nama.trim(), batasiHsCode(v.kode), (v.catatan || "").trim(), rapikanLartas(v.lartas), tarif.nilai, cooHs(v.coo));
      return true;
    },
  });
}

async function simpanHsCodeBaru(nama, kode, catatan, lartas, tarif, coo) {
  const { data, error, lartasDitinggal, tarifDitinggal, cooDitinggal } = await simpanHsDenganLartas(
    (row) => supabaseClient.from("hs_code_master").insert(row).select().single(),
    {
      item_name: nama,
      hs_code: kode,
      notes: catatan || null,
      created_by: authState.user ? authState.user.id : null,
      lartas: lartas || [],
      ...(tarif != null ? { tarif_bm: tarif } : {}),
      ...(coo ? { coo } : {}),
    },
  );
  if (error) {
    console.error(error);
    showToast(t("m.gagal.menyimpan.hs.code.baru"), "danger");
    return;
  }
  hsCodeRows.push(data);
  versiHsCode++;
  renderHsCodes();
  siarkanHsCodeBerubah();
  if (!lartasDitinggal && !tarifDitinggal && !cooDitinggal) showToast(t("w.hs.code.untuk.tersimpan", { x: nama }), "dark");
}

function editHsCode(id) {
  if (!requireEdit()) return;
  const r = hsCodeRows.find((x) => x.id === id);
  if (!r) return;
  showPrompt({
    title: tt("Ubah HS Code", "Edit HS Code"),
    icon: "bi-pencil-square",
    okText: tt("Simpan", "Save"),
    fields: [
      { key: "nama", label: tt("Nama barang", "Item name"), value: r.item_name || "" },
      {
        key: "kode",
        label: "HS Code",
        value: r.hs_code || "",
        hint: tt("Maksimal 8 angka (titik hanya pemisah).", "At most 8 digits (dots are only separators)."),
        inputmode: "numeric",
        filter: batasiHsCode,
      },
      isianTarifHs(r.tarif_bm),
      isianCooHs(r.coo),
      { key: "catatan", label: tt("Catatan (opsional)", "Notes (optional)"), value: r.notes || "" },
      isianLartasHs(r.lartas),
    ],
    onSubmit: (v) => {
      if (!(v.nama || "").trim()) return tt("Nama barang harus diisi.", "Item name is required.");
      const galat = periksaHsCode(v.kode);
      if (galat) return galat;
      const tarif = bacaTarifHs(v.tarif);
      if (tarif.galat) return tarif.galat;
      simpanUbahHsCode(id, v.nama.trim(), batasiHsCode(v.kode), (v.catatan || "").trim(), rapikanLartas(v.lartas), tarif.nilai, cooHs(v.coo));
      return true;
    },
  });
}

async function simpanUbahHsCode(id, nama, kode, catatan, lartas, tarif, coo) {
  const awal = hsCodeRows.find((x) => x.id === id);
  // Tarif & COO dikirim bila diisi, atau bila dikosongkan dari nilai yang ada (database lama tanpa kolomnya tidak ikut ditanya)
  const kirimTarif = tarif != null || (awal && angkaTarifBm(awal.tarif_bm) != null);
  const kirimCoo = !!coo || !!(awal && cooHs(awal.coo));
  const { error, lartasDitinggal, tarifDitinggal, cooDitinggal } = await simpanHsDenganLartas(
    (row) => supabaseClient.from("hs_code_master").update(row).eq("id", id),
    {
      item_name: nama,
      hs_code: kode,
      notes: catatan || null,
      lartas: lartas || [],
      ...(kirimTarif ? { tarif_bm: tarif == null ? null : tarif } : {}),
      ...(kirimCoo ? { coo: coo || null } : {}),
    },
  );
  if (error) {
    console.error(error);
    showToast(t("m.gagal.menyimpan.perubahan"), "danger");
    return;
  }
  const r = hsCodeRows.find((x) => x.id === id);
  if (r) {
    r.item_name = nama;
    r.hs_code = kode;
    r.notes = catatan || null;
    if (!lartasDitinggal) r.lartas = lartas || [];
    if (!tarifDitinggal && kirimTarif) r.tarif_bm = tarif;
    if (!cooDitinggal && kirimCoo) r.coo = coo || null;
  }
  versiHsCode++;
  renderHsCodes();
  siarkanHsCodeBerubah();
  if (!lartasDitinggal && !tarifDitinggal && !cooDitinggal) showToast(t("m.perubahan.tersimpan"), "dark");
}

function deleteHsCode(id) {
  if (!requireEdit()) return;
  const r = hsCodeRows.find((x) => x.id === id);
  if (!r) return;
  showConfirm(
    t("w.hapus.hs.code.untuk", { n: r.item_name, k: r.hs_code }),
    async () => {
      const { error } = await supabaseClient
        .from("hs_code_master")
        .delete()
        .eq("id", id);
      if (error) {
        console.error(error);
        showToast(t("m.gagal.menghapus"), "danger");
        return;
      }
      hsCodeRows = hsCodeRows.filter((x) => x.id !== id);
      versiHsCode++;
      renderHsCodes();
      siarkanHsCodeBerubah();
      showToast(t("w.hs.code.untuk.dihapus", { x: r.item_name }), "dark");
    },
    { title: tt("Hapus HS Code?", "Delete HS Code?"), confirmText: tt("Hapus HS Code", "Delete HS Code"), icon: "bi-trash3" },
  );
}

function showHsCodeView() {
  showPage("hscode");
  window.scrollTo(0, 0);
  loadHsCodes();
  /* Halaman ini dibuka untuk MENCARI HS Code: kotak carinya langsung
     siap diketik (tidak di layar sentuh -- papan ketiknya menutupi
     daftar yang mau dibaca). */
  if (!layarSentuh() && hsCodeSearchEl) fokuskan(hsCodeSearchEl, { tanpaGulir: true });
}

const btnHsCodeAdd = $("#btnHsCodeAdd");
if (btnHsCodeAdd) btnHsCodeAdd.addEventListener("click", tambahHsCodeBaru);
const btnHsCodeRefresh = $("#btnHsCodeRefresh");
if (btnHsCodeRefresh) btnHsCodeRefresh.addEventListener("click", loadHsCodes);
/* Cetak & Unduh Excel ada di modul tunda (hscode-print.js) -- ditunggu
   dulu; biasanya sudah termuat di latar sejak aplikasi dibuka. */
function hsAlatTunda(nama) {
  return () =>
    muatModulTunda().then(
      () => window[nama](),
      () => showToast(tt("Bagian aplikasi ini gagal dimuat (koneksi terputus?). Muat ulang halaman untuk mencoba lagi.", "This part of the app failed to load (connection lost?). Reload the page to try again."), "danger", { tetap: true, aksi: aksiMuatUlangHalaman() }),
    );
}
[["#btnHsCodeCetak", "cetakHsCode"], ["#btnHsCodeExcel", "unduhExcelHsCode"]].forEach(([sel, nama]) => {
  const el = $(sel);
  if (el) el.addEventListener("click", hsAlatTunda(nama));
});
const hsCodeSearchEl = $("#hsCodeSearch");
if (hsCodeSearchEl) {
  hsCodeSearchEl.addEventListener("input", () => {
    hsCodePage = 1;
    renderHsCodes();
  });
}
/* Paginasi bentuk yang SAMA dengan daftar jadwal (renderPaginationBar
   di render/list.js): keterangan jumlah di kiri, nomor halaman di
   tengah, pemilih "per halaman" di kanan. Ditulis ulang di sini, bukan
   dipakai bersama, karena yang di sana terikat pada currentPage &
   pageSize milik daftar jadwal. */
function renderHsCodePagination(totalItems) {
  const bar = $("#hsCodePagination");
  if (!bar) return;
  /* Kelas hs-halaman DIPERTAHANKAN: ia yang memberi jarak kiri-kanan
     (panel HS Code tidak berpadding). Dulu className ditimpa jadi
     "pagination-bar" saja, dan teks "Showing ..." / "Per page" menempel
     ke tepi panel. */
  if (!totalItems) {
    bar.className = "hs-halaman";
    bar.innerHTML = "";
    return;
  }
  const totalPages = Math.max(1, Math.ceil(totalItems / hsCodePageSize));
  const awal = (hsCodePage - 1) * hsCodePageSize + 1;
  const akhir = Math.min(hsCodePage * hsCodePageSize, totalItems);
  const tombol = paginationRange(hsCodePage, totalPages)
    .map((p) =>
      p === "..."
        ? `<span class="page-ellipsis">\u2026</span>`
        : `<button type="button" class="page-btn ${p === hsCodePage ? "active" : ""}" data-hspage="${p}">${p}</button>`,
    )
    .join("");

  bar.className = "pagination-bar hs-halaman";
  bar.innerHTML = `
    <div class="pagination-info">${t("hscode.pager.showing", {
      awal: `<b>${awal}\u2013${akhir}</b>`,
      total: `<b>${totalItems}</b>`,
    })}</div>
    <div class="pagination-controls">
      <button type="button" class="page-nav" data-hsnav="prev" ${hsCodePage <= 1 ? "disabled" : ""} title="${tt("Halaman sebelumnya", "Previous page")}" aria-label="${tt("Halaman sebelumnya", "Previous page")}"><i class="bi bi-chevron-left" aria-hidden="true"></i></button>
      <div class="page-numbers">${tombol}</div>
      <button type="button" class="page-nav" data-hsnav="next" ${hsCodePage >= totalPages ? "disabled" : ""} title="${tt("Halaman berikutnya", "Next page")}" aria-label="${tt("Halaman berikutnya", "Next page")}"><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
    </div>
    <div class="pagination-size">
      <label for="hsCodePageSize">${t("hscode.pager.perPage")}</label>
      <select id="hsCodePageSize">
        ${[5, 10, 20, 50]
          .map((n) => `<option value="${n}" ${n === hsCodePageSize ? "selected" : ""}>${n}</option>`)
          .join("")}
      </select>
    </div>`;
}

const hsCodePagerEl = $("#hsCodePagination");
if (hsCodePagerEl) {
  hsCodePagerEl.addEventListener("click", (e) => {
    const nomor = e.target.closest("[data-hspage]");
    if (nomor) {
      hsCodePage = Number(nomor.dataset.hspage);
      renderHsCodes();
      return;
    }
    const nav = e.target.closest("[data-hsnav]");
    if (nav) {
      hsCodePage += nav.dataset.hsnav === "next" ? 1 : -1;
      renderHsCodes();
    }
  });
  hsCodePagerEl.addEventListener("change", (e) => {
    if (e.target.id !== "hsCodePageSize") return;
    hsCodePageSize = Number(e.target.value);
    hsCodePage = 1;
    renderHsCodes();
  });
}

const hsCodeListEl = $("#hsCodeList");
if (hsCodeListEl) {
  hsCodeListEl.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-edit-hscode]");
    if (editBtn) return editHsCode(editBtn.dataset.editHscode);
    const delBtn = e.target.closest("[data-del-hscode]");
    if (delBtn) return deleteHsCode(delBtn.dataset.delHscode);
    const prefBtn = e.target.closest("[data-tarif-pref-hs]");
    if (prefBtn && typeof bukaTarifPreferensiHs === "function") return bukaTarifPreferensiHs(prefBtn.dataset.tarifPrefHs, prefBtn.dataset.tarifPrefNama);
  });
}
