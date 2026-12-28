"use strict";

/* ------------------------------------------------------------------
   FORMAT NOMOR DOKUMEN -- BISA DIATUR

   Bentuk nomor tiap jenis dokumen (Commercial / Non-Commercial Invoice,
   Surat Jalan Export / Lokal, Pengajuan Dana, Surat Keluar) tidak lagi
   tertanam di kode: baris "Format nomor" di kotak Atur Nomor Urut (halaman
   Nomor Dokumen, khusus EXIM) membuka kotak Ubah untuk jenis yang sedang
   aktif. Invoice Export & Local Sale punya format sendiri-sendiri (kunci
   "invoice" / "invoice_lokal"; mengubah yang satu tidak mengubah yang
   lain); selama sama, nomor urutnya satu deret (resolveDocNumType,
   docnum-view.js). Invoice Export berbaris dua: Export, dan THIRD PARTY
   (kunci "invoice@pihak-ketiga") yang dipakai form ber-Skema Invoice
   Third Party -- nomor urutnya selalu melanjutkan Export.

   Yang diketik boleh berupa KODE ({SEQ}/EXIM/DDI/{ROM}/{YYYY}) atau
   CONTOH NOMOR HARI INI apa adanya ("346/EXIM/DDI/XI/2026",
   "INV-20261120-0001") -- sistem mengenali bagian tanggalnya (tanggal
   hari ini dalam bentuk YYYYMMDD, YYMMDD, YYYYMM, YYMM, YYYY, bulan
   romawi, bulan 2 angka di samping tahun) dan menjadikan kelompok angka
   TERAKHIR yang tersisa nomor urutnya; banyak digitnya = panjang angka
   itu ("0001" = 4 digit). Pratinjau bulan ini & bulan depan tampil
   selagi mengetik.

   Kode: {SEQ} nomor urut · {YYYY} {YY} tahun · {MM} bulan 01-12 · {ROM}
   bulan romawi I-XII · {DD} tanggal · {YYYYMMDD} {YYMMDD} {YYYYMM} {YYMM}
   gabungan. (Pola bawaan lama menulis bulan romawi sebagai {MM}; kini
   {ROM}, dan {MM} = bulan dua angka seperti di Doc No bawaan.)

   Nomor urut TIDAK dimulai ulang karena formatnya berganti: seri yang
   berjalan melanjutkan (Atur Nomor Urut -> Reset untuk memulai ulang).
   Tanggal di nomor = Tanggal dokumen di form (docNumTemplate).

   Tersimpan di report_settings kunci "format-nomor-dokumen" -- sama
   untuk semua pengguna, hanya EXIM yang menulis (RLS), diperbarui lewat
   realtime -- dengan salinan di peramban supaya nomor yang diajukan
   sebelum pengaturannya termuat sudah memakai format terakhir.
------------------------------------------------------------------ */
const FORMAT_NOMOR_KUNCI = "format-nomor-dokumen";
const FORMAT_NOMOR_SIMPANAN = "exim.formatNomor";
const FORMAT_NOMOR_MAKS = 60; // huruf
const FORMAT_NOMOR_DIGIT = [1, 8];
const FN_ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const FN_KODE = {
  YYYYMMDD: (iso) => iso.slice(0, 4) + iso.slice(5, 7) + iso.slice(8, 10),
  YYMMDD: (iso) => iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10),
  YYYYMM: (iso) => iso.slice(0, 4) + iso.slice(5, 7),
  YYMM: (iso) => iso.slice(2, 4) + iso.slice(5, 7),
  YYYY: (iso) => iso.slice(0, 4),
  YY: (iso) => iso.slice(2, 4),
  MM: (iso) => iso.slice(5, 7),
  DD: (iso) => iso.slice(8, 10),
  ROM: (iso) => FN_ROMAWI[Number(iso.slice(5, 7)) - 1] || "",
};
const FN_KODE_RE = /\{(YYYYMMDD|YYMMDD|YYYYMM|YYMM|YYYY|YY|MM|DD|ROM|SEQ)\}/gi;

// { [kunci jenis]: { pola, digit } } -- hanya yang diubah dari bawaan kode
let formatNomorAtur = {};
let formatNomorJanji = null;
let formatNomorSibuk = false;
let formatNomorUbahan = 0; // hasil muat yang dimulai sebelum penyimpanan = basi

const fnIso = (tanggal) => (/^\d{4}-\d{2}-\d{2}/.test(String(tanggal || "")) ? String(tanggal).slice(0, 10) : todayISO());

// Satu bentuk: tanpa karakter kendali & spasi di ujung, kode berhuruf besar
function fnRapikan(pola) {
  return String(pola == null ? "" : pola)
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .replace(FN_KODE_RE, (_, k) => `{${k.toUpperCase()}}`);
}

/* Kode tanggal diisi (nomor urut dibiarkan {SEQ} -- diisi database saat
   nomor terbit, next_document_number). */
function fnIsiTanggal(pola, tanggal) {
  const iso = fnIso(tanggal);
  return String(pola || "").replace(FN_KODE_RE, (cocok, k) => {
    const kode = k.toUpperCase();
    return kode === "SEQ" ? "{SEQ}" : FN_KODE[kode](iso);
  });
}

// Nomor lengkap untuk pratinjau
function fnContoh(pola, digit, seq, tanggal) {
  return fnIsiTanggal(pola, tanggal).replace(/\{SEQ\}/g, String(seq).padStart(digit || 3, "0"));
}

/* CONTOH NOMOR -> FORMAT. "346/EXIM/DDI/XI/2026" -> { pola:
   "{SEQ}/EXIM/DDI/{ROM}/{YYYY}", digit: 3 }. Yang sudah berkode
   dibiarkan (digit: null = ikut isian digit). Kelompok angka dicocokkan
   UTUH (tidak menempel ke angka lain) dengan tanggal `tanggal`; bulan 2
   angka hanya bila formatnya juga memuat tahun (11 saja bisa nomor
   urut). Tanggal bergabung yang menempel di depan nomor urut
   ("20261120001") dipisah: {YYYYMMDD}{SEQ}. Nomor lama yang memuat tanggal
   utuh ("DDI - CRBM - XI - 052 - 20261120") dibaca menurut tanggal itu. */
function fnDariContoh(teks, tanggal) {
  const awal = fnRapikan(teks);
  if (!awal || awal.search(FN_KODE_RE) >= 0) return { pola: awal, digit: null, dariContoh: false };
  const utuh = /(?:^|\D)(20\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/.exec(awal);
  const iso = utuh ? utuh.slice(1).join("-") : fnIso(tanggal);
  const bagian = awal.match(/\d+|[A-Za-z]+|[^\dA-Za-z]+/g) || [];
  const kode = bagian.map(() => null);
  const ADA_TAHUN = ["YYYYMMDD", "YYMMDD", "YYYYMM", "YYMM", "YYYY", "YY"];
  const angka = (i) => /^\d+$/.test(bagian[i]);
  // 1. Tanggal utuh & gabungan, tahun
  bagian.forEach((b, i) => {
    if (!angka(i)) return;
    const k = ["YYYYMMDD", "YYMMDD", "YYYYMM", "YYMM", "YYYY"].find((x) => FN_KODE[x](iso) === b);
    if (k) kode[i] = `{${k}}`;
  });
  // 2. Bulan romawi (kata utuh, huruf besar)
  bagian.forEach((b, i) => {
    if (!kode[i] && /^[IVX]+$/.test(b) && b === FN_KODE.ROM(iso)) kode[i] = "{ROM}";
  });
  const adaTahun = kode.some((k) => k && ADA_TAHUN.some((x) => k === `{${x}}`));
  // 3. Bulan 2 angka -- hanya di samping tahun ("2026/11", "11-2026")
  if (adaTahun) {
    bagian.forEach((b, i) => {
      if (kode[i] || !angka(i) || b !== FN_KODE.MM(iso)) return;
      const dekat = [i - 2, i + 2].some((j) => kode[j] && /Y/.test(kode[j]));
      if (dekat) kode[i] = "{MM}";
    });
  }
  // 4. Nomor urut: kelompok angka TERAKHIR yang tersisa -- tanggal yang menempel di depannya dipisah
  let digit = null;
  for (let i = bagian.length - 1; i >= 0; i--) {
    if (!angka(i) || kode[i]) continue;
    const k = ["YYYYMMDD", "YYMMDD", "YYYYMM", "YYMM"].find((x) => bagian[i].length > FN_KODE[x](iso).length && bagian[i].startsWith(FN_KODE[x](iso)));
    digit = bagian[i].length - (k ? FN_KODE[k](iso).length : 0);
    kode[i] = k ? `{${k}}{SEQ}` : "{SEQ}";
    break;
  }
  return { pola: bagian.map((b, i) => kode[i] || b).join(""), digit, dariContoh: true };
}

/* Pesan galat, atau "" bila format boleh dipakai. */
function fnPeriksa(pola, digit) {
  const p = fnRapikan(pola);
  if (!p) return tt("Format nomor harus diisi.", "The number format is required.");
  if (p.length > FORMAT_NOMOR_MAKS)
    return tt(`Format nomor paling panjang ${FORMAT_NOMOR_MAKS} huruf.`, `The number format can have at most ${FORMAT_NOMOR_MAKS} characters.`);
  const asing = p.replace(FN_KODE_RE, "").match(/\{[^{}]*\}/);
  if (asing)
    return tt(
      `Kode ${asing[0]} tidak dikenal. Kode yang bisa dipakai: {SEQ}, {YYYY}, {YY}, {MM}, {ROM}, {DD}, {YYYYMMDD}, {YYMMDD}, {YYYYMM}, dan {YYMM}.`,
      `Code ${asing[0]} is not recognised. Available codes: {SEQ}, {YYYY}, {YY}, {MM}, {ROM}, {DD}, {YYYYMMDD}, {YYMMDD}, {YYYYMM} and {YYMM}.`,
    );
  const seq = (p.match(/\{SEQ\}/g) || []).length;
  if (seq !== 1)
    return seq
      ? tt("Nomor urut {SEQ} hanya boleh sekali.", "The sequence {SEQ} may appear only once.")
      : tt("Nomor urutnya belum ada. Tulis {SEQ}, atau sertakan angkanya di contoh, mis. 001.", "The sequence number is missing. Write {SEQ}, or include its digits in the example, e.g. 001.");
  const d = Number(digit);
  if (!Number.isInteger(d) || d < FORMAT_NOMOR_DIGIT[0] || d > FORMAT_NOMOR_DIGIT[1])
    return tt(`Digit nomor urut harus ${FORMAT_NOMOR_DIGIT[0]}–${FORMAT_NOMOR_DIGIT[1]}.`, `The sequence digits must be ${FORMAT_NOMOR_DIGIT[0]}–${FORMAT_NOMOR_DIGIT[1]}.`);
  return "";
}

/* Pengaturan tersimpan dirapikan; entri yang tidak sah (diubah di luar
   aplikasi) dibuang -- jenis itu kembali ke bawaan kode. Sebelum 28 Des 2026
   format Third Party milik satu customer ("invoice@kumho-vn"): dibaca
   sebagai format Third Party, kecuali yang baru sudah ada. */
function fnNilai(v) {
  const hasil = {};
  const daftar = v && typeof v === "object" && v.format && typeof v.format === "object" ? v.format : {};
  Object.keys(daftar).forEach((k) => {
    const x = daftar[k] || {};
    const pola = fnRapikan(x.pola);
    const digit = Number(x.digit);
    const kunci = k.replace("@kumho-vn", "@pihak-ketiga");
    if (kunci !== k && daftar[kunci]) return;
    if (/^[\w@-]{1,60}$/.test(kunci) && !fnPeriksa(pola, digit)) hasil[kunci] = { pola, digit };
  });
  return hasil;
}

(function fnBacaSimpanan() {
  try {
    formatNomorAtur = fnNilai(JSON.parse(localStorage.getItem(FORMAT_NOMOR_SIMPANAN) || "null"));
  } catch (e) {
    formatNomorAtur = {};
  }
})();

// Format yang diatur untuk satu kunci jenis ("fund", "invoice", "invoice@pihak-ketiga"), atau null = bawaan kode
function formatNomorUntuk(kunci) {
  return formatNomorAtur[kunci] || null;
}

/* ---------- muat & simpan ---------- */

function formatNomorTerapkan(nilai) {
  formatNomorAtur = nilai || {};
  try {
    localStorage.setItem(FORMAT_NOMOR_SIMPANAN, JSON.stringify({ format: formatNomorAtur }));
  } catch (e) {
    /* penyimpanan peramban diblokir: tetap berlaku selama halaman terbuka */
  }
  // Pratinjau nomor & baris format di kotak Atur Nomor Urut ikut berganti
  if (typeof refreshDocNumPreview === "function" && typeof docNumActiveTab !== "undefined" && document.documentElement.dataset.halaman === "docnum")
    refreshDocNumPreview(docNumActiveTab, { diam: true });
}

function formatNomorMuat() {
  const ubahanAwal = formatNomorUbahan;
  formatNomorJanji = (async () => {
    try {
      const nilai = await setelanBaca(FORMAT_NOMOR_KUNCI);
      if (formatNomorSibuk || ubahanAwal !== formatNomorUbahan) return;
      formatNomorTerapkan(fnNilai(nilai));
    } catch (e) {
      console.error(e); // tidak terbaca: salinan di peramban / bawaan kode tetap dipakai
    }
  })();
  return formatNomorJanji;
}

/* Sebelum nomor terbit: pengaturan yang sedang dimuat ditunggu, paling
   lama 1,5 detik (jaringan yang menggantung tidak boleh menahan
   penerbitan; saat itu yang berlaku dipakai). */
function formatNomorSiap() {
  if (!formatNomorJanji) return Promise.resolve();
  return Promise.race([formatNomorJanji, new Promise((selesai) => setTimeout(selesai, 1500))]);
}

async function formatNomorSimpan(kunci, nilaiBaru) {
  if (!requireEdit() || formatNomorSibuk) return false;
  const sebelum = formatNomorAtur;
  const baru = Object.assign({}, formatNomorAtur);
  // Format Export diubah: Local Sale yang belum punya format sendiri tetap di format yang dipakainya sekarang
  const ekspor = Object.values(DOCNUM_SUBTYPES.invoice).find((s) => s.key === kunci);
  if (ekspor && !baru[ekspor.lokal]) baru[ekspor.lokal] = dnFormatLokal(ekspor) || { pola: ekspor.pattern, digit: DOCNUM_TYPES.invoice.pad };
  if (nilaiBaru) baru[kunci] = nilaiBaru;
  else delete baru[kunci];
  formatNomorSibuk = true;
  formatNomorUbahan++;
  formatNomorTerapkan(baru); // langsung terlihat; dibatalkan kalau gagal disimpan
  let galat = null;
  try {
    await setelanSimpan(FORMAT_NOMOR_KUNCI, { format: baru });
  } catch (e) {
    galat = e;
  }
  formatNomorSibuk = false;
  if (galat) {
    console.error(galat);
    formatNomorTerapkan(sebelum);
    showToast(
      tt("Format nomor gagal disimpan. Periksa koneksi, lalu coba lagi.", "The number format could not be saved. Check your connection, then try again."),
      "danger",
    );
    return false;
  }
  return true;
}

/* ---------- baris "Format nomor" di kotak Atur Nomor Urut ---------- */

/* Format jenis yang sedang aktif: kunci pengaturan, nama, format berlaku &
   bawaannya. Invoice Export dua -- yang kedua Third Party, selalu tampil
   supaya bisa diatur tanpa mengisi formnya dulu. */
function formatNomorDaftar() {
  const jenis = resolveDocNumType(docNumActiveTab);
  const utama = {
    kunci: jenis.format, nama: jenis.label, sebut: jenis.sebutFormat, pola: jenis.pattern, digit: jenis.pad,
    bawaan: jenis.patternBawaan, diatur: !!formatNomorUntuk(jenis.format), deret: jenis.deret, sederet: jenis.sederet,
  };
  return jenis.pihakKetiga ? [utama, jenis.pihakKetiga] : [utama];
}
// Invoice: satu deret nomor urut untuk semuanya, atau Local Sale sudah terpisah
const fnKetDeret = (sederet) =>
  sederet
    ? tt("Satu deret untuk Export, Third Party, dan Local Sale", "Shared by Export, Third Party and Local Sale")
    : tt("Satu deret untuk Export dan Third Party. Local Sale terpisah", "Shared by Export and Third Party. Local Sale has its own");

function formatNomorGambar(seqBerikut) {
  const wadah = $("#formatNomorBaris");
  const daftar = formatNomorDaftar();
  const tanggal = readDocNumForm(docNumActiveTab).docDate || todayISO();
  // Barisnya dipakai ulang, jadi fokus di tombol Ubah tidak hilang saat digambar lagi
  while (wadah.children.length < daftar.length) wadah.append(wadah.firstElementChild.cloneNode(true));
  [...wadah.children].forEach((baris, i) => {
    const k = daftar[i];
    baris.classList.toggle("d-none", !k);
    if (!k) return;
    const el = (nama) => baris.querySelector(`[data-fn="${nama}"]`);
    baris.classList.toggle("is-diatur", k.diatur);
    // Format yang mana: invoice Export / Third Party / Local Sale, retur di deret peran
    el("label").textContent = k.sebut ? tt(`Format nomor ${k.sebut}`, `${k.sebut} number format`) : tt("Format nomor", "Number format");
    el("pola").textContent = k.pola;
    el("pola").title = k.diatur ? tt(`Diatur · bawaan: ${k.bawaan}`, `Customised · default: ${k.bawaan}`) : tt("Bawaan", "Default");
    el("contoh").textContent = fnContoh(k.pola, k.digit, seqBerikut || 1, tanggal);
    el("ubah").dataset.formatNomor = k.kunci;
    el("ubah").setAttribute("aria-label", tt(`Ubah format nomor ${k.nama}`, `Change the ${k.nama} number format`));
  });
  const { sederet } = daftar[0];
  $("#formatNomorKet").textContent = sederet == null ? "" : `${tt("Nomor urut", "Sequence")}: ${fnKetDeret(sederet)}`;
}

/* Hasil format yang sedang diketik: { galat } atau { baris: [[label, nilai],
   ...] } -- bulan ini & bulan depan. `urutan(pola)` = { berikut, sederet } bila
   format itu yang dipakai (dnUrutanCoba). */
function fnPratinjau(teks, digitIsian, urutan) {
  const tafsir = fnDariContoh(teks);
  const digit = tafsir.digit || Number(digitIsian);
  const galat = fnPeriksa(tafsir.pola, digit);
  if (galat) return { galat, tafsir, digit };
  const { berikut: seq, sederet } = urutan(tafsir.pola);
  const iso = todayISO();
  const baris = [
    [tt("Dibaca sebagai", "Read as"), tafsir.dariContoh ? tafsir.pola : ""],
    [tt("Nomor berikutnya", "Next number"), fnContoh(tafsir.pola, digit, seq, iso)],
    [tt("Bulan depan", "Next month"), fnContoh(tafsir.pola, digit, seq + 1, fundDocNoBulanDepan(iso))],
    [tt("Nomor urut", "Sequence"), sederet == null ? "" : fnKetDeret(sederet)],
  ];
  return { baris, tafsir, digit };
}

const FN_KODE_SISIP = () => [
  { value: "{SEQ}", label: tt("nomor urut", "sequence") },
  { value: "{YYYY}", label: tt("tahun", "year") },
  { value: "{YY}", label: tt("tahun 2 angka", "2-digit year") },
  { value: "{MM}", label: tt("bulan 01–12", "month 01–12") },
  { value: "{ROM}", label: tt("bulan romawi", "Roman month") },
  { value: "{DD}", label: tt("tanggal", "day") },
  { value: "{YYYYMMDD}", label: tt("tanggal lengkap", "full date") },
];

function formatNomorBukaUbah(kunci) {
  if (!requireEdit()) return;
  const daftar = formatNomorDaftar();
  const k = daftar.find((x) => x.kunci === kunci);
  if (!k) return;
  const { sederet } = daftar[0];
  const pihakKetiga = k !== daftar[0];
  const seq = (counterCtx.lastSeq || 0) + 1;
  // Format Third Party tidak menentukan deretnya: selalu melanjutkan Export
  const urutan = (pola) => (sederet == null || pihakKetiga ? { berikut: seq, sederet } : dnUrutanCoba(pola));
  const simpan = (nilai) => formatNomorSimpan(k.kunci, nilai).then((ok) => (ok ? true : tt("Gagal disimpan. Coba lagi.", "Could not be saved. Try again.")));
  showPrompt({
    title: tt(`Format Nomor: ${k.nama}`, `Number Format: ${k.nama}`),
    ck: [
      ckDaftar([
        pihakKetiga && tt("<b>Dipakai</b> untuk invoice Export yang Skema Invoice-nya Third Party.", "<b>Used</b> for Export invoices whose Invoice Scheme is Third Party."),
        tt(`<b>Paling mudah</b>: ketik nomor hari ini apa adanya, mis. ${escapeHtml(fnContoh(k.bawaan, k.digit, seq))}. Tanggal dan nomor urutnya dikenali sendiri.`,
          `<b>Easiest</b>: type today's number as it is, e.g. ${escapeHtml(fnContoh(k.bawaan, k.digit, seq))}. Its date and sequence are recognised.`),
        tt("<b>Atau pakai kode</b>: tekan kodenya untuk menyisipkannya ke format.", "<b>Or use codes</b>: press a code to insert it into the format."),
        tt("<b>Tanggal gabungan</b>: {YYYYMMDD}, {YYMMDD}, {YYYYMM}, dan {YYMM}.", "<b>Combined dates</b>: {YYYYMMDD}, {YYMMDD}, {YYYYMM} and {YYMM}."),
      ]),
      ckCatatan(tt("Mengganti format tidak memulai ulang nomor urutnya.", "Changing the format does not restart the sequence.")),
    ],
    icon: "bi-hash",
    okText: tt("Simpan", "Save"),
    fields: [
      { key: "pola", label: tt("Format", "Format"), value: k.pola, placeholder: k.bawaan, lebar: "duapertiga" },
      /* Bukan isian angka bawaan peramban (roda gulir mengubah nilainya diam-diam):
         kotak teks berpapan angka, selain angka dibuang saat diketik. */
      { key: "digit", label: tt("Digit nomor urut", "Sequence digits"), inputmode: "numeric", value: String(k.digit || 3), lebar: "sepertiga",
        placeholder: `${FORMAT_NOMOR_DIGIT[0]}–${FORMAT_NOMOR_DIGIT[1]}` },
      { key: "kode", type: "sisip", ke: "pola", label: tt("Sisipkan kode", "Insert a code"), options: FN_KODE_SISIP() },
      { key: "hasil", type: "luaran", label: tt("Hasilnya", "Result") },
    ],
    // Sudah diubah dari bawaannya: sekali tekan untuk kembali
    aksiKiri: k.diatur ? { label: tt("Pakai format bawaan", "Use the default format"), icon: "bi-arrow-counterclockwise", onClick: () => simpan(null) } : null,
    onSubmit: (v) => {
      const teks = String(v.pola || "").trim();
      if (!teks) return k.diatur ? simpan(null) : true;
      const p = fnPratinjau(teks, v.digit, urutan);
      if (p.galat) return { galat: p.galat, isian: "pola" };
      if (!k.diatur && p.tafsir.pola === k.pola && p.digit === k.digit) return true; // tidak diubah
      return simpan({ pola: p.tafsir.pola, digit: p.digit });
    },
  });
  // Hasilnya langsung terlihat selagi format & digitnya diketik
  const isian = $("#prompt_pola");
  const digit = $("#prompt_digit");
  const segarkan = () => {
    const p = fnPratinjau(isian.value.trim() || k.bawaan, digit.value, urutan);
    isiLuaranPrompt("hasil", p.galat ? [[tt("Belum bisa dipakai", "Not usable yet"), p.galat]] : p.baris);
    // Contoh yang menyebut banyak digit: isian digit ikut
    if (p.tafsir.dariContoh && p.tafsir.digit && document.activeElement !== digit) digit.value = String(p.tafsir.digit);
  };
  segarkan();
  isian.addEventListener("input", segarkan);
  // Local Sale yang masih sederet dengan Export: nomor urut deretnya sendiri, untuk pratinjau format yang berbeda
  if (k.sederet && k.kunci !== k.deret) dnBacaUrutan(k.kunci).then((x) => (dnNomorUrutTahu[k.kunci] = x)).catch((e) => console.warn(e));
  digit.maxLength = 1;
  digit.addEventListener("input", () => {
    const angka = digit.value.replace(/\D/g, "");
    if (angka !== digit.value) digit.value = angka;
    segarkan();
  });
}

$("#formatNomorBaris").addEventListener("click", (e) => {
  const tombol = e.target.closest("[data-format-nomor]");
  if (tombol) formatNomorBukaUbah(tombol.dataset.formatNomor);
});
