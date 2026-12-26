"use strict";

/* ==================================================================
   TITLE CASE DI SELURUH ANTARMUKA (desain Peta Laut)

   Permintaan pengguna: semua teks antarmuka yang belum berhuruf kapital
   ditulis Title Case, di setiap halaman. Tiap kata berhuruf besar di
   depan KECUALI kata tugas di tengah ruas (di, ke, dari, dan, yang,
   untuk, atau, ... ; of, and, the, to, ...) -- kaidah judul PUEBI.

   Diterapkan saat DITAMPILKAN, bukan di sumber teksnya. Ribuan teks
   antarmuka (tt(), kamus i18n, HTML) tetap ditulis biasa -- dan teruji
   apa adanya -- lalu modul ini mengubah tampilannya: seluruh teks
   halaman, plus atribut title (tooltip) & placeholder.
   Yang TIDAK disentuh (JK_LEWATI): isian yang sedang diketik (input,
   textarea), kode & nomor monospace, kronologi tulisan pengguna, nomor
   dokumen yang baru terbit, ikon, serta isi panel "Cara kerja" & kalimat
   di kotak dialog / konfirmasi (paragraf ber-Title Case sulit dibaca;
   13 & 23 Des 2026). Label PILIHAN dropdown ikut ("Semua
   baris" -> "Semua Baris"); <option> tanpa atribut value dikunci dulu
   nilainya (jkJagaNilaiOpsi) supaya nilai yang tersimpan tidak berubah.

   Kata yang dibiarkan apa adanya: singkatan berkapital (PIB, CI/PL),
   kapital di tengah (eCOO), menempel angka (40HC, 2x, m3), alamat surel,
   tautan, nama berkas (termasuk migration-*.sql yang disebut pesan
   "Database perlu diperbarui"), dan format tanggal (dd-mm-yyyy). Kata tugas yang
   SUDAH berhuruf besar tidak dikecilkan (bisa jadi nama).

   Ringan: hanya yang TAMPIL yang diproses seketika. Halaman & kotak
   dialog yang tersembunyi dikerjakan sedikit-sedikit saat peramban
   senggang, atau sekaligus tepat sebelum tergambar bila keburu dibuka
   (JK_TUNDA, jkPasang). Sesudah itu hanya simpul yang BARU ditambahkan /
   diubah (MutationObserver). Teks yang sudah Title
   Case tidak ditulis ulang, dan perubahan yang ditulis modul ini sendiri
   dibuang dari antrean pengamatnya (takeRecords) -- tidak diproses dua
   kali. Hasil judulKata() diingat per teks (JK_INGAT): label yang sama di
   tiap kartu / baris ("Ubah", "Hapus", tooltip tombol) cukup dihitung
   sekali. jkLanjutan() -- menelusuri saudara & induk -- hanya dipanggil
   bila kata pertamanya memang kata tugas (satu-satunya yang terpengaruh).
   Di jsdom (tes otomatis) tidak dipasang sendiri: teks sumber diuji apa
   adanya; judulKata() & jkPasang() diuji terpisah.
   ================================================================== */

const JK_TUGAS = new Set([
  // Indonesia (PUEBI: kata tugas yang tidak di posisi awal)
  "di", "ke", "dari", "dan", "yang", "untuk", "atau", "pada", "dengan", "oleh", "bagi",
  "dalam", "tentang", "kepada", "terhadap", "sebagai", "daripada", "serta", "per",
  "karena", "supaya", "agar", "tetapi",
  // Inggris
  "a", "an", "the", "and", "or", "nor", "of", "to", "in", "on", "at", "for", "by",
  "with", "from", "as", "vs", "via", "into", "than", "but",
]);

/* Akhiran yang ditulis dengan tanda hubung sesudah kata asing / singkatan
   ("supplier-nya", "PO-nya", "invoice-ku") tetap kecil: bukan kata
   sendiri. Kata ulang ("Barang-Barang") tetap berhuruf besar dua-duanya. */
const JK_KLITIK = new Set(["nya", "ku", "mu", "lah", "kah", "pun", "tah"]);
/* Satuan ukur sesudah angka ("482 mm", "12 kg", "1.5 m") tetap kecil --
   "Mm" / "Kg" salah tulis. Yang menempel angka (40HC, m3) sudah dijaga. */
const JK_SATUAN = new Set(["mm", "cm", "m", "km", "kg", "g", "gr", "mg", "ml", "l", "lt", "cc", "kgs", "mt", "cbm"]);
const JK_ANGKA = /^[(\[]?[\p{N}][\p{N}.,]*$/u;

/* Potongan (dipisah spasi) yang dibiarkan utuh: surel, tautan, nama
   berkas, format tanggal / jam. */
const JK_POTONGAN_UTUH =
  /@|:\/\/|^www\.|^\(?(?:e\.g|i\.e)\.[,:]?$|^\(mis\.$|\.(?:xlsx?|xlsm|pdf|csv|docx?|png|jpe?g|json|txt|zip|sql|md|js)\b|^\(?(?:dd|mm|yyyy|yy|hh)(?:[-\/.:](?:dd|mm|yyyy|yy|hh|ss))+\)?[.,;:]?$/i;
// Sesudah tanda ini ruas baru dimulai: kata tugas pertamanya ikut berhuruf besar
const JK_AKHIR_RUAS = /[.!?:·•—–|]$/;
const JK_BUKA_RUAS = /[(\[“"‘']/;
// Singkatan bertitik ("No.", "Tgl.", "PT.", "dll.", "e.g.") bukan akhir ruas
const JK_SINGKATAN = /^\(?(?:e\.g|i\.e|no|tgl|jl|pt|cv|kg|dll|dsb|dst|mis|vs|etc|inc|ltd|co|mr|mrs|ms|dr|ir|hlm|[a-z])\.$/i;
const jkAkhirRuas = (potong) => JK_AKHIR_RUAS.test(potong) && !JK_SINGKATAN.test(potong);

/* `lanjutan` = teksnya menyambung kalimat sebelumnya (simpul teks sesudah
   <b>/<a>/<span> sebaris): kata tugas pertamanya tetap kecil --
   "Dipakai sebagai <b>Subject</b> pada form". Boleh berupa fungsi: baru
   dipanggil bila kata pertamanya kata tugas (jkLanjutan menelusuri DOM). */
const JK_INGAT = new Map(); // "<0|1><teks>" -> hasil
const JK_INGAT_MAKS = 4000;
// Kata pertama teks ini kata tugas kecil? Hanya itu yang hasilnya bergantung pada `lanjutan`.
const jkAwalKataTugas = (teks) => {
  const m = /\p{L}[\p{L}'’]*/u.exec(teks);
  return !!m && JK_TUGAS.has(m[0]);
};
function judulKata(teks, lanjutan) {
  if (typeof teks !== "string" || !/[a-zà-ÿ]/.test(teks)) return teks;
  const sambung = typeof lanjutan === "function" ? jkAwalKataTugas(teks) && lanjutan() : !!lanjutan && jkAwalKataTugas(teks);
  const kunci = (sambung ? "1" : "0") + teks;
  const ingat = JK_INGAT.get(kunci);
  if (ingat !== undefined) return ingat;
  const hasil = jkJudulKata(teks, sambung);
  if (JK_INGAT.size >= JK_INGAT_MAKS) JK_INGAT.clear();
  JK_INGAT.set(kunci, hasil);
  return hasil;
}
function jkJudulKata(teks, lanjutan) {
  let mulai = !lanjutan;
  let sesudahAngka = false; // potongan sebelumnya angka saja ("482")
  return teks.replace(/\S+/g, (potong) => {
    const satuan = sesudahAngka;
    sesudahAngka = JK_ANGKA.test(potong);
    if (JK_POTONGAN_UTUH.test(potong)) {
      mulai = jkAkhirRuas(potong);
      return potong;
    }
    const baru = potong.replace(/\p{L}[\p{L}'’]*/gu, (kata, pos) => {
      const pertama = mulai || JK_BUKA_RUAS.test(potong[pos - 1] || "");
      mulai = false;
      const sebelum = potong[pos - 1] || "";
      const sesudah = potong[pos + kata.length] || "";
      if (/\p{N}/u.test(sebelum) || /\p{N}/u.test(sesudah)) return kata; // 40HC, 2x, m3
      if (sebelum === "-" && pos > 0 && kata === kata.toLowerCase() && JK_KLITIK.has(kata)) return kata; // supplier-nya
      if (sebelum === "(" && /\p{L}/u.test(potong[pos - 2] || "")) return kata; // shipment(s)
      if (satuan && pos === 0 && JK_SATUAN.has(kata)) return kata; // 482 mm
      if (kata.length > 1 && kata === kata.toUpperCase()) return kata; // singkatan
      if (/\p{Lu}/u.test(kata.slice(1))) return kata; // eCOO, iPhone
      if (kata === "x") return kata; // 2 x 40HC
      if (!pertama && kata === kata.toLowerCase() && (JK_TUGAS.has(kata) || (kata === "mis" && sesudah === "."))) return kata;
      return kata.charAt(0).toUpperCase() + kata.slice(1);
    });
    mulai = jkAkhirRuas(potong);
    return baru;
  });
}

/* Simpul teks ini menyambung teks sebaris sebelumnya? Dilihat saudara
   sebelumnya (melewati spasi), naik lewat induk sebaris (<b>, <a>, ...).
   Elemen blok, <br> & ikon (<i> tanpa teks) = awal ruas. */
const JK_SEBARIS = new Set(["B", "STRONG", "I", "EM", "SPAN", "A", "SMALL", "ABBR", "MARK", "SUB", "SUP", "U", "S", "TIME", "Q", "CITE", "DFN", "VAR"]);
function jkLanjutan(simpul) {
  for (let n = simpul; n; ) {
    let prev = n.previousSibling;
    while (prev && prev.nodeType === 3 && !prev.data.trim()) prev = prev.previousSibling;
    if (prev) {
      const sebelum = prev.nodeType === 3 ? prev.data.trim() : prev.nodeType === 1 && JK_SEBARIS.has(prev.tagName) ? prev.textContent.trim() : "";
      return !!sebelum && !jkAkhirRuas(sebelum.split(/\s+/).pop());
    }
    const induk = n.parentNode;
    if (!induk || induk.nodeType !== 1 || !JK_SEBARIS.has(induk.tagName)) return false;
    n = induk;
  }
  return false;
}

/* Yang TIDAK diubah: isian yang sedang diketik, kode & nomor bertanda
   monospace, kronologi tulisan pengguna, nomor dokumen yang baru terbit,
   ikon. Seluruh isi elemen ini dilewati. */
const JK_LEWATI = [
  "input", "textarea", "script", "style", "noscript", "code", "kbd", "samp",
  "pre", "svg", "iframe", "[contenteditable]", ".mono", ".font-monospace", ".card-note-text", ".note-text",
  ".docnum-result-number", ".dn-tiket-nomor", ".tanpa-judul", "[data-tanpa-judul]", ".notranslate",
  // Panel "Cara kerja" & kalimat di kotak dialog: dibaca sebagai kalimat (subjudulnya sudah Title Case di
  // sumbernya); begitu juga uraian langkah di pop-up Cara kerja name plate (judul langkahnya, <b>, tetap Title Case)
  ".ck-isi", ".ck-panel-isi", ".dialog-text", ".np-langkah > li > span",
].join(",");

/* <option> tanpa atribut value: nilainya = teksnya. Dikunci ke nilai
   aslinya sebelum labelnya ditulis ulang -- yang terpilih & tersimpan
   tetap sama ("Ahmad Riyan", "1 Set"). */
function jkJagaNilaiOpsi(el) {
  if (el && el.tagName === "OPTION" && !el.hasAttribute("value")) el.setAttribute("value", el.value);
}

/* Yang tidak boleh terpisah ganti baris: angka & satuannya ("12 Hari", "3
   Barang", "5.72 Bn"), mata uang & angkanya ("USD 1,500"), dan tanda "·"
   dengan kata di depannya (baris tidak diawali "·"). */
const JK_RAPAT = /(\d) (?=(?:kg|cbm|m|bn|mm|cm|usd|idr|hari|kali|jam|menit|detik|barang|baris|berkas|box|unit|kiriman|pengiriman|jadwal|pengajuan|invoice|dokumen|vendor|lembar|kemasan|kontainer|surat|catatan|orang|days?|hours?|minutes?|seconds?|items?|rows?|lines?|files?|units?|shipments?|schedules?|requests?|invoices?|documents?|vendors?|sheets?|packages?|containers?|letters?|records?)\b)|\b(idr|usd|krw|eur|jpy|rp\.?) (?=[-\d])| (?=· )/gi;
const jkRapatkan = (teks) => (/\d | · | [-\d]/.test(teks) ? teks.replace(JK_RAPAT, (_, angka, uang) => (angka || uang || "") + "\u00a0") : teks);
// Teks yang tampil untuk sebuah simpul: Title Case, lalu dirapatkan
const jkTeksBaru = (simpul) => jkRapatkan(judulKata(simpul.data, () => jkLanjutan(simpul)));

function jkUbahTeks(simpul) {
  const induk = simpul.parentElement;
  const lama = simpul.data;
  if (!induk || !/[a-z\u00e0-\u00ff]/.test(lama) || induk.closest(JK_LEWATI)) return;
  const baru = jkTeksBaru(simpul);
  if (baru === lama) return;
  jkJagaNilaiOpsi(induk);
  simpul.data = baru;
}

const JK_TANPA_JUDUL = ".tanpa-judul,[data-tanpa-judul]";
// `periksa` = false: pemanggil sudah tahu elemen ini tidak berada di dalam .tanpa-judul
function jkUbahAtribut(el, nama, periksa) {
  const lama = el.getAttribute(nama);
  if (!lama || (periksa !== false && el.closest(JK_TANPA_JUDUL))) return;
  // Placeholder kotak tanggal ("dd-mm-yyyy") dsb. dijaga JK_POTONGAN_UTUH
  const baru = judulKata(lama);
  if (baru !== lama) el.setAttribute(nama, baru);
}

function jkAtribut(el, periksa) {
  if (el.hasAttribute("title")) jkUbahAtribut(el, "title", periksa);
  if (el.hasAttribute("placeholder")) jkUbahAtribut(el, "placeholder", periksa);
}
// Elemen yang isinya dilewati (JK_LEWATI): tooltip & placeholder-nya tetap Title Case
function jkAtributSaja(el) {
  if (el.matches(JK_TANPA_JUDUL)) return;
  jkAtribut(el, false);
  if (el.firstElementChild) el.querySelectorAll("[title],[placeholder]").forEach((x) => jkAtribut(x));
}

// Yang ditunda sampai tampil / senggang: halaman tersembunyi & kotak dialog tertutup
const JK_TUNDA = '[id^="view"].d-none, .modal:not(.show)';
// (wadah, simpulBaru): dipasang jkPasang(); sebelum itu tidak ada yang ditunda
let jkTunda = null;

/* Seluruh teks & atribut di bawah `akar`. Elemen yang dilewati (JK_LEWATI)
   dan yang ditunda dikumpulkan sekali dengan querySelectorAll, lalu isinya
   dilompati di penelusuran -- tanpa penyaring JS yang dipanggil untuk tiap
   simpul (dulu bagian terberat modul ini saat papan / daftar besar digambar). */
function jkProsesElemen(akar) {
  if (!akar || akar.nodeType !== 1 || akar.closest(JK_LEWATI)) return;
  const lewati = new Set(akar.querySelectorAll(JK_LEWATI));
  const tunda = new Set(jkTunda ? akar.querySelectorAll(JK_TUNDA) : []);
  tunda.forEach((w) => jkTunda(w));
  jkAtribut(akar, false);
  const jalan = document.createTreeWalker(akar, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let n = jalan.nextNode();
  while (n) {
    if (n.nodeType === 1) {
      const dilewati = lewati.has(n);
      if (dilewati || tunda.has(n)) {
        if (dilewati) jkAtributSaja(n);
        // lompat ke simpul sesudah seluruh isi elemen ini
        n = null;
        while (!n) {
          n = jalan.nextSibling();
          if (n) break;
          const induk = jalan.parentNode();
          if (!induk || induk === akar) break;
        }
        continue;
      }
      jkAtribut(n, false);
    } else {
      const lama = n.data;
      if (/[a-z\u00e0-\u00ff]/.test(lama)) {
        const baru = jkTeksBaru(n);
        if (baru !== lama) {
          jkJagaNilaiOpsi(n.parentElement);
          n.data = baru;
        }
      }
    }
    n = jalan.nextNode();
  }
}
function jkProsesSimpul(n) {
  if (!n.isConnected) return;
  if (n.nodeType === 1) jkProsesElemen(n);
  else if (n.nodeType === 3) jkUbahTeks(n);
}

/* Isi wadah besar dibagi jadi potongan <= JK_POTONGAN elemen, supaya
   pengerjaan saat senggang tidak pernah menahan layar lama. */
const JK_POTONGAN = 200;
function jkPecah(akar, hasil) {
  akar.childNodes.forEach((n) => {
    if (n.nodeType === 3) return void hasil.add(n);
    if (n.nodeType !== 1) return;
    if (n.matches(JK_LEWATI)) return jkAtributSaja(n);
    if (n.matches(JK_TUNDA)) return jkTunda(n);
    if (n.getElementsByTagName("*").length <= JK_POTONGAN) return void hasil.add(n);
    jkAtribut(n, false);
    jkPecah(n, hasil);
  });
  return hasil;
}

/* Memproses yang sudah ada di `badan`, lalu mengamati perubahannya. */
function jkPasang(badan) {
  // Wadah yang ditunda -> simpul yang belum diproses di dalamnya (Set), atau null = seluruh isinya
  const menunggu = new Map();
  const senggang = typeof requestIdleCallback === "function" ? (fn) => requestIdleCallback(fn, { timeout: 3000 }) : (fn) => setTimeout(() => fn({ timeRemaining: () => 5 }), 200);
  let terjadwal = false;

  const pengamat = new MutationObserver((daftar) => {
    /* Simpul yang ditambahkan lalu langsung dilepas lagi (digambar ulang
       dalam satu tugas) tidak perlu diproses; yang sama tidak dua kali. */
    const sudah = new Set();
    for (const m of daftar) {
      if (m.type === "childList") {
        m.addedNodes.forEach((n) => {
          if (sudah.has(n) || !n.isConnected) return;
          sudah.add(n);
          const wadah = n.nodeType === 1 && n.parentElement && n.parentElement.closest(JK_TUNDA);
          if (wadah) jkTunda(wadah, n);
          else jkProsesSimpul(n);
        });
      } else if (m.type === "characterData") jkUbahTeks(m.target);
      else if (m.type === "attributes") jkUbahAtribut(m.target, m.attributeName);
    }
    // Yang baru saja ditulis modul ini sendiri tidak diantrekan lagi
    pengamat.takeRecords();
  });
  // Kelas wadahnya berubah (d-none dilepas, .show dipasang) -> isinya diproses sebelum layar digambar
  const tampil = new MutationObserver((daftar) => {
    daftar.forEach(({ target: wadah }) => {
      if (!menunggu.has(wadah) || wadah.matches(JK_TUNDA)) return;
      const isi = menunggu.get(wadah);
      menunggu.delete(wadah);
      if (isi) isi.forEach(jkProsesSimpul);
      else jkProsesElemen(wadah);
    });
    pengamat.takeRecords();
  });
  const kerjakan = (tenggat) => {
    terjadwal = false;
    selesai: for (let [wadah, isi] of menunggu) {
      if (!isi) menunggu.set(wadah, (isi = jkPecah(wadah, new Set())));
      for (const n of isi) {
        isi.delete(n);
        jkProsesSimpul(n);
        if (tenggat.timeRemaining() < 2) break selesai;
      }
      menunggu.delete(wadah);
    }
    pengamat.takeRecords();
    jadwalkan();
  };
  const jadwalkan = () => {
    if (terjadwal || !menunggu.size) return;
    terjadwal = true;
    senggang(kerjakan);
  };
  jkTunda = (wadah, simpul) => {
    if (!menunggu.has(wadah)) {
      menunggu.set(wadah, simpul ? new Set([simpul]) : null);
      tampil.observe(wadah, { attributes: true, attributeFilter: ["class"] });
    } else if (!simpul) menunggu.set(wadah, null);
    else if (menunggu.get(wadah)) menunggu.get(wadah).add(simpul);
    jadwalkan();
  };

  jkProsesElemen(badan);
  pengamat.observe(badan, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["title", "placeholder"],
  });
}

if (typeof document !== "undefined" && typeof MutationObserver === "function" && !/jsdom/i.test((typeof navigator !== "undefined" && navigator.userAgent) || "")) {
  if (document.body) jkPasang(document.body);
  else document.addEventListener("DOMContentLoaded", () => jkPasang(document.body));
}
