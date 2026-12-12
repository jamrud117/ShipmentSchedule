"use strict";

/* ==================================================================
   ATURAN CEK DOKUMEN PENGIRIMAN -- tab Cek BL/AWB, Cek Manifest, Cek
   COO & Cek Asuransi di halaman Cek PIB/PEB (cek-dokumen-view.js).

   Acuan tiap pemeriksaan:
     BL / AWB  <- CIPL
     Manifest  <- BL / AWB
     COO       <- BL / AWB + CIPL (yang paling dekat untuk tiap isian)
     Asuransi  <- BL / AWB + CIPL (nomor invoice & nilai dari CIPL)

   Status tiap baris (selalu ditemani tulisan, tidak warna saja):
     cocok       -- sama;
     beda        -- berbeda, perlu dibetulkan;
     konfirmasi  -- bisa benar, bisa salah: ditulis lain (BOX vs CASE),
                    tanggal perkiraan, satu tanggal AWB untuk master &
                    house, nilai turunan (volume dari dimensi), ...;
     kurang      -- dokumen yang diperiksa tidak mencantumkan isian
                    yang semestinya ada;
     na          -- tidak berlaku / tidak bisa dibandingkan (acuannya
                    tidak mencantumkan, atau hanya informasi).
   Tiap baris membawa asal nilainya (dokumen · kotak · halaman) dan
   alasan statusnya. Nilai yang dibetulkan pengguna (koreksi) dipakai
   menggantikan hasil baca, ditandai "Diubah Manual".
================================================================== */

const CD_ST = { COCOK: "cocok", BEDA: "beda", KONFIRMASI: "konfirmasi", KURANG: "kurang", NA: "na" };
const CD_URUT_STATUS = ["beda", "kurang", "konfirmasi", "cocok", "na"];
function cdLabelStatus(st) {
  return (
    {
      cocok: tt("Cocok", "Match"),
      beda: tt("Tidak Cocok", "Mismatch"),
      konfirmasi: tt("Perlu Konfirmasi", "To Confirm"),
      kurang: tt("Belum Lengkap", "Incomplete"),
      na: tt("Tidak Berlaku", "N/A"),
    }[st] || st
  );
}
const CD_SEKSI = ["DOKUMEN", "PIHAK", "ANGKUT", "KEMASAN", "NILAI", "BARANG", "INFO"];
function cdLabelSeksi(k) {
  return (
    {
      DOKUMEN: tt("Dokumen", "Documents"),
      PIHAK: tt("Pihak", "Parties"),
      ANGKUT: tt("Pengangkutan", "Transport"),
      KEMASAN: tt("Kemasan & Berat", "Packages & Weight"),
      NILAI: tt("Nilai Pertanggungan", "Insured Value"),
      BARANG: tt("Barang", "Goods"),
      INFO: tt("Informasi", "Information"),
    }[k] || k
  );
}

/* ---------------- penyeragaman ---------------- */

const cdTeks = (v) => (v == null ? "" : String(v).replace(/\s+/g, " ").trim());
const cdAda = (v) => v != null && v !== "" && !(Array.isArray(v) && !v.length) && !(typeof v === "number" && !Number.isFinite(v));
const cdAlnum = (v) => cdTeks(v).toUpperCase().replace(/[^A-Z0-9]/g, "");
const cdAngkaTeks = (n, desimal) => (n == null || !Number.isFinite(Number(n)) ? "" : angkaLokal(Number(n), "en-US", { maximumFractionDigits: desimal == null ? 3 : desimal }));
const cdTgl = (iso) => (iso ? (typeof fmtDate === "function" ? fmtDate(iso) : iso) : "");
// Nama di akhir kalimat: "CO., LTD." + "." tidak jadi titik dobel
const cdAkhir = (v) => cdTeks(v).replace(/[.\s]+$/, "");

/* Nama badan usaha: "PT. ABC", "ABC CO.,LTD", "ABC Company Limited" -> kunci yang sama */
function cdKunciNama(s) {
  return cdTeks(s)
    .toUpperCase()
    .replace(/&/g, " AND ")
    .replace(/\bP\s*\.?\s*T\s*\.?(?=\s)/, "PT")
    .replace(/[.,()'"`´]/g, " ")
    .replace(/\bCOMPANY\b/g, "CO")
    .replace(/\bLIMITED\b/g, "LTD")
    .replace(/\bCORPORATION\b/g, "CORP")
    .replace(/\bINCORPORATED\b/g, "INC")
    .replace(/\bTHE\b/g, " ")
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const CD_RE_ATAS_NAMA = /\s+(?:O\s*\/\s*B|OBO|ON\s+BEHALF\s+OF|C\s*\/\s*O|A\s*\/\s*C\s+OF|AS\s+AGENT\s+FOR)\s+/i;
// "PT ABC O/B XYZ CO., LTD." -> { utama: "PT ABC", atasNama: "XYZ CO., LTD." }
function cdBagiNama(s) {
  const nama = cdTeks(s);
  const m = CD_RE_ATAS_NAMA.exec(nama);
  return m ? { utama: nama.slice(0, m.index).trim(), atasNama: nama.slice(m.index + m[0].length).trim(), kata: m[0].trim() } : { utama: nama, atasNama: "", kata: "" };
}
/* Bentuk badan usaha: PT (Indonesia) dan CO./LTD./INC. (luar negeri) adalah
   badan hukum yang berbeda walau namanya mirip (PT Dynamic Design Indonesia
   vs Dynamic Design Co., Ltd.). */
const CD_BENTUK = { PT: "PT", TBK: "PT", PERSERO: "PT", CV: "CV", CO: "LN", LTD: "LN", INC: "LN", CORP: "LN", LLC: "LN", GMBH: "LN", JSC: "LN", PTE: "LN", PLC: "LN", BV: "LN", SA: "LN", AG: "LN", KK: "LN", SDN: "LN", BHD: "LN" };
const cdBentuk = (k) => new Set(k.split(" ").map((x) => CD_BENTUK[x]).filter(Boolean));
function cdSamaNama(a, b) {
  const ka = cdKunciNama(a);
  const kb = cdKunciNama(b);
  if (!ka || !kb) return null;
  if (ka === kb || ka.replace(/ /g, "") === kb.replace(/ /g, "")) return CD_ST.COCOK;
  const ba = cdBentuk(ka);
  const bb = cdBentuk(kb);
  if (ba.size && bb.size && ![...ba].some((x) => bb.has(x))) return CD_ST.BEDA;
  const ta = ka.split(" ").filter((x) => x.length > 1 && !CD_BENTUK[x]);
  const tb = kb.split(" ").filter((x) => x.length > 1 && !CD_BENTUK[x]);
  if (!ta.length || !tb.length) return CD_ST.BEDA;
  const sama = ta.filter((x) => tb.includes(x)).length;
  const r = sama / Math.min(ta.length, tb.length);
  if (r === 1 && ta.length === tb.length) return CD_ST.COCOK;
  return r >= 0.75 ? CD_ST.KONFIRMASI : CD_ST.BEDA;
}

/* Alamat: kata-kata berarti, JALAN = JL, "NO. 01" = "NO 1"; dicari sebagai
   potongan teks supaya kata yang tercetak tersambung ("DESA/KELURAHANPABEDILAN")
   tetap terhitung. */
const CD_ALAMAT_ABAI = new Set(["JL", "JLN", "JALAN", "NO", "NOMOR", "DESA", "KELURAHAN", "KEL", "KEC", "KECAMATAN", "KAB", "KABUPATEN", "PROVINSI", "PROV", "RT", "RW", "THE", "AND", "OF", "ATTN", "BLOK", "BLOCK"]);
function cdKataAlamat(s) {
  return cdTeks(s)
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .split(/\s+/)
    .map((x) => x.replace(/^0+(?=\d)/, ""))
    .filter((x) => x && (x.length > 2 || /\d/.test(x)) && !CD_ALAMAT_ABAI.has(x));
}
/* Jarak edit (Levenshtein) sampai batas tertentu -- untuk salah ketik */
function cdJarak(a, b, batas) {
  if (Math.abs(a.length - b.length) > batas) return batas + 1;
  let pr = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const kini = [i];
    let min = i;
    for (let j = 1; j <= b.length; j++) {
      kini[j] = Math.min(pr[j] + 1, kini[j - 1] + 1, pr[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      min = Math.min(min, kini[j]);
    }
    if (min > batas) return batas + 1;
    pr = kini;
  }
  return pr[b.length];
}
/* Alamat: kata yang sama, kata yang salah ketik (beda 1-2 huruf), kata yang tidak ada.
   Kata-kata alamat yang lebih pendek dicari di alamat yang lebih panjang, jadi alamat
   yang disingkat (tanpa provinsi) tidak dianggap salah. */
function cdSamaAlamat(a, b) {
  const ka = cdKataAlamat(a);
  const kb = cdKataAlamat(b);
  if (!ka.length || !kb.length) return null;
  const [pendek, panjang, pendekKiri] = ka.length <= kb.length ? [ka, kb, true] : [kb, ka, false];
  const gabung = panjang.join("");
  let ketemu = 0;
  const ketik = [];
  pendek.forEach((x) => {
    if (panjang.includes(x) || gabung.includes(x)) return ketemu++;
    if (x.length >= 5 && !/^\d+$/.test(x)) {
      const batas = x.length >= 9 ? 2 : 1;
      const mirip = panjang.find((y) => !/^\d+$/.test(y) && cdJarak(x, y, batas) <= batas);
      if (mirip) return ketik.push(pendekKiri ? [x, mirip] : [mirip, x]);
    }
  });
  const r = ketemu / pendek.length;
  const rTutup = (ketemu + ketik.length) / pendek.length;
  let status = r >= 0.85 ? CD_ST.COCOK : r >= 0.6 ? CD_ST.KONFIRMASI : CD_ST.BEDA;
  if (ketik.length && status !== CD_ST.BEDA) status = CD_ST.KONFIRMASI;
  else if (ketik.length && rTutup >= 0.85) status = CD_ST.KONFIRMASI;
  return { status, rasio: r, ketik };
}

/* Tempat: kode sama, terminal sekota (metro), atau kota & negara sama */
function cdTempat(v, moda) {
  if (!v) return null;
  if (typeof v === "object" && (v.kode || v.teks)) return v;
  return (typeof dkTempat === "function" && dkTempat(String(v), moda)) || { teks: cdTeks(v), kode: "", nama: cdTeks(v), negara: "" };
}
function cdKotaTempat(e) {
  if (!e || !e.kode || typeof resolvePortEntry !== "function") return "";
  const x = resolvePortEntry(e.kode);
  return x && typeof kotaDokumen === "function" ? kotaDokumen(x) : "";
}
function cdSamaTempat(a, b) {
  if (!a || !b) return null;
  if (a.kode && b.kode) {
    if (a.kode === b.kode || (a.metro && b.metro && a.metro === b.metro)) return CD_ST.COCOK;
    if (a.negara && b.negara && a.negara === b.negara) {
      const ka = cdKotaTempat(a);
      const kb = cdKotaTempat(b);
      if (ka && kb && (ka === kb || ka.includes(kb) || kb.includes(ka))) return CD_ST.COCOK;
      if (typeof EximEngine !== "undefined" && EximEngine.portEquivalent && EximEngine.portEquivalent(a.teks || a.kode, b.teks || b.kode)) return CD_ST.COCOK;
    }
    return CD_ST.BEDA;
  }
  const ka = cdKunciNama(a.teks);
  const kb = cdKunciNama(b.teks);
  if (ka && kb && (ka === kb || ka.includes(kb) || kb.includes(ka))) return CD_ST.COCOK;
  return CD_ST.KONFIRMASI;
}
const cdTampilTempat = (e) => (!e ? "" : e.kode && e.teks && cdAlnum(e.teks) !== e.kode ? `${cdTeks(e.teks)} (${e.kode})` : cdTeks(e.teks || e.kode));

/* Kapal: nama tanpa spasi & tanda baca, voyage tanpa nol di depan */
function cdKapal(v) {
  if (!v) return null;
  if (typeof v === "object") return v.nama || v.voyage ? v : null;
  return (typeof dkKapal === "function" && dkKapal(String(v))) || { nama: cdTeks(v), voyage: "", teks: cdTeks(v) };
}
const cdKunciKapal = (s) => cdAlnum(s).replace(/^MV|^MV\./, "");
const cdKunciVoy = (s) => cdAlnum(s).replace(/^([A-Z]*)0+(?=\d)/, "$1");
const cdTampilKapal = (k) => (!k ? "" : [k.nama, k.voyage].filter(Boolean).join(" / "));

/* HS: digit; cocok pada awalan sepanjang kode terpendek (min. 4 digit) */
const cdHsDigit = (s) => String(s || "").replace(/\D/g, "");
function cdDaftarHs(v) {
  const a = Array.isArray(v) ? v : String(v || "").split(/[,;/\s]+/);
  return [...new Set(a.map(cdHsDigit).filter((x) => x.length >= 4))];
}
function cdSamaHs(a, b, digit) {
  const n = digit || Math.min(a.length, b.length);
  return n >= 4 && a.slice(0, n) === b.slice(0, n);
}

/* Barang: kata khas (ukuran, kode, nama) yang dicari di teks dokumen */
const CD_BARANG_ABAI = new Set(["SET", "SETS", "PCS", "PC", "EA", "UNIT", "UNITS", "THE", "AND", "FOR", "OF", "WITH", "FULL", "ONLY", "TYPE", "ITEM", "HS", "CODE", "NO", "PART", "NAME", "MADE", "IN", "PKG", "PKGS", "PACKAGE", "PACKAGES", "CONSIST", "SAID", "CONTAIN", "TO"]);
function cdKataBarang(s) {
  return cdTeks(s)
    .toUpperCase()
    .replace(/\bTYRES?\b/g, "TIRE")
    .replace(/\bTIRES\b/g, "TIRE")
    .replace(/\bMOULDS?\b/g, "MOLD")
    .replace(/\/\s*HS[\s-]*CODE.*$/i, "")
    .replace(/[_,;:()"']/g, " ")
    .split(/\s+/)
    .map((x) => x.replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, ""))
    .filter((x) => x && (x.length >= 3 || /\d/.test(x)) && !CD_BARANG_ABAI.has(x) && !/^\d{1,2}$/.test(x));
}
function cdTeksCari(s) {
  return cdTeks(s).toUpperCase().replace(/\bTYRES?\b/g, "TIRE").replace(/\bMOULDS?\b/g, "MOLD").replace(/[_,;:()"']/g, " ").replace(/\s+/g, " ");
}
/* Baris uraian yang membuka satu barang: jumlah + satuan ("1 SET ...", "14 PACKAGES ...") */
const CD_AWAL_BARANG = /^\s*\d+(?:[.,]\d+)?\s*(?:SETS?|PCS?|PIECES?|EA|UNITS?|BOX(?:ES)?|PKGS?|PACKAGES?|CTNS?|CARTONS?|ROLLS?|BAGS?|DRUMS?|PALLETS?|CASES?|NOS?|LOTS?)\b/i;
/* Satu barang acuan di teks dokumen -> { rasio, baris, kata, hilang } */
function cdCariBarang(teksAcuan, barisDok) {
  const kata = [...new Set(cdKataBarang(teksAcuan))];
  if (!kata.length) return { rasio: null, baris: "" };
  const semua = cdTeksCari((barisDok || []).join(" "));
  const tanpaSpasi = semua.replace(/\s+/g, "");
  const ada = (k) => semua.includes(k) || tanpaSpasi.includes(k);
  const rasio = kata.filter(ada).length / kata.length;
  // Baris dokumen yang paling mirip (untuk ditampilkan): baris itu sendiri
  // lebih dulu; baris berikutnya ikut ditampilkan bila menambah kata yang cocok.
  const hitung = (v) => {
    const u = cdTeksCari(v);
    const r = u.replace(/\s+/g, "");
    return kata.filter((k) => u.includes(k) || r.includes(k)).length;
  };
  let terbaik = { skor: -1, teks: "" };
  (barisDok || []).forEach((b, i) => {
    const lanjut = (barisDok || [])[i + 1] || "";
    const sendiri = hitung(b);
    const berdua = lanjut ? hitung(b + " " + lanjut) : sendiri;
    const skor = sendiri * 100 + berdua;
    if (sendiri && skor > terbaik.skor) terbaik = { skor, teks: berdua > sendiri ? `${b} ${lanjut}` : b };
  });
  return { rasio, baris: terbaik.teks, kata, hilang: kata.filter((k) => !ada(k)) };
}

/* ---------------- baris hasil ---------------- */

function cdSumber(s) {
  if (!s) return "";
  if (typeof s === "string") return s;
  return [s.dok, s.kotak, s.hal > 1 ? tt(`Hal. ${s.hal}`, `Page ${s.hal}`) : ""].filter(Boolean).join(" · ");
}

/* ctx.koreksi[kunci] = { kiri, kanan } (teks dari pengguna) */
function cdKoreksi(ctx, kunci, sisi) {
  const k = ctx && ctx.koreksi && ctx.koreksi[kunci];
  return k && k[sisi] != null && String(k[sisi]).trim() !== "" ? String(k[sisi]).trim() : null;
}

/* Satu baris: { seksi, grup, kunci, label, kiri:{v,s,manual}, kanan:{...}, status, catatan, angka, selisih } */
function cdBaris(ctx, d) {
  const urai = d.urai || ((x) => x);
  const kiriTeks = cdKoreksi(ctx, d.kunci, "kiri");
  const kananTeks = cdKoreksi(ctx, d.kunci, "kanan");
  const kiriV = kiriTeks != null ? urai(kiriTeks, "kiri") : d.kiri ? d.kiri.v : null;
  const kananV = kananTeks != null ? urai(kananTeks, "kanan") : d.kanan ? d.kanan.v : null;
  const tampil = d.tampil || ((v) => (Array.isArray(v) ? v.join(", ") : v == null ? "" : String(v)));
  const baris = {
    seksi: d.seksi,
    grup: d.grup || d.seksi,
    kunci: d.kunci,
    label: d.label,
    kiri: { v: cdAda(kiriV) ? tampil(kiriV, "kiri") : "", s: kiriTeks != null ? tt("Diubah Manual", "Edited Manually") : cdSumber(d.kiri && d.kiri.s), manual: kiriTeks != null, mentah: kiriTeks != null ? kiriTeks : cdAda(kiriV) ? tampil(kiriV, "kiri") : "" },
    kanan: { v: cdAda(kananV) ? tampil(kananV, "kanan") : "", s: kananTeks != null ? tt("Diubah Manual", "Edited Manually") : cdSumber(d.kanan && d.kanan.s), manual: kananTeks != null, mentah: kananTeks != null ? kananTeks : cdAda(kananV) ? tampil(kananV, "kanan") : "" },
    angka: !!d.angka,
    daftar: Array.isArray(kiriV) || Array.isArray(kananV),
    bisaUbah: d.bisaUbah !== false,
  };
  let hasil;
  const adaKiri = cdAda(kiriV);
  const adaKanan = cdAda(kananV);
  if (d.status) hasil = d.status(kiriV, kananV, adaKiri, adaKanan);
  if (!hasil) {
    if (!adaKiri && !adaKanan) hasil = { status: CD_ST.NA, catatan: d.kosongDua || tt("Tidak tercantum di kedua dokumen.", "Not stated on either document.") };
    else if (!adaKiri) hasil = { status: d.kiriWajib ? CD_ST.KURANG : CD_ST.NA, catatan: d.kosongKiri || tt(`Tidak tercantum di ${ctx.namaAcuan}; tidak bisa dibandingkan.`, `Not stated on the ${ctx.namaAcuan}; cannot be compared.`) };
    else if (!adaKanan) hasil = { status: d.kananWajib === false ? CD_ST.NA : CD_ST.KURANG, catatan: d.kosongKanan || tt(`Tidak tercantum di ${ctx.namaDok}.`, `Not stated on the ${ctx.namaDok}.`) };
    else hasil = d.banding(kiriV, kananV);
  }
  baris.status = hasil.status;
  baris.catatan = [hasil.catatan, d.catatan].filter(Boolean).join(" ");
  if (hasil.selisih != null) baris.selisih = hasil.selisih;
  if (baris.kiri.manual || baris.kanan.manual) baris.manual = true;
  return baris;
}

/* Pembanding siap pakai */
const CD_BANDING = {
  nama: (a, b) => {
    const st = cdSamaNama(a, b);
    return { status: st || CD_ST.KONFIRMASI, catatan: st === CD_ST.KONFIRMASI ? tt("Nama mirip tetapi tidak sama persis.", "The names are similar but not identical.") : "" };
  },
  alamat: (a, b) => {
    const r = cdSamaAlamat(a, b);
    if (!r) return { status: CD_ST.KONFIRMASI, catatan: "" };
    const persen = Math.round(r.rasio * 100);
    const ketik = r.ketik.length ? tt(`Ejaan berbeda: ${r.ketik.map(([x, y]) => `${x} ↔ ${y}`).join(", ")}.`, `Spelled differently: ${r.ketik.map(([x, y]) => `${x} ↔ ${y}`).join(", ")}.`) : "";
    if (r.status === CD_ST.COCOK) return { status: r.status, catatan: persen < 100 ? tt(`${persen}% kata alamat sama.`, `${persen}% of the address words match.`) : "" };
    if (r.ketik.length && r.status === CD_ST.KONFIRMASI) return { status: r.status, catatan: r.rasio < 0.85 ? `${ketik} ${tt(`Hanya ${persen}% kata alamat yang sama persis.`, `Only ${persen}% of the address words match exactly.`)}` : ketik };
    return { status: r.status, catatan: [tt(`Hanya ${persen}% kata alamat yang sama.`, `Only ${persen}% of the address words match.`), ketik].filter(Boolean).join(" ") };
  },
  nomor: (a, b) => {
    const A = [].concat(a).map(cdAlnum).filter(Boolean);
    const B = [].concat(b).map(cdAlnum).filter(Boolean);
    const ketemu = A.filter((x) => B.includes(x));
    if (ketemu.length === A.length && A.length) return { status: CD_ST.COCOK, catatan: B.length > A.length ? tt("Dokumen mencantumkan nomor lain juga.", "The document also states other numbers.") : "" };
    if (ketemu.length) return { status: CD_ST.KONFIRMASI, catatan: tt(`${ketemu.length} dari ${A.length} nomor ditemukan.`, `${ketemu.length} of ${A.length} numbers found.`) };
    return { status: CD_ST.BEDA, catatan: "" };
  },
  kode: (a, b) => ({ status: cdAlnum(a) === cdAlnum(b) ? CD_ST.COCOK : CD_ST.BEDA, catatan: "" }),
  tanggal: (a, b) => ({ status: a === b ? CD_ST.COCOK : CD_ST.BEDA, catatan: a === b ? "" : tt(`Selisih ${Math.round(Math.abs(new Date(a) - new Date(b)) / 864e5)} hari.`, `${Math.round(Math.abs(new Date(a) - new Date(b)) / 864e5)} days apart.`) }),
  tempat: (a, b) => {
    const st = cdSamaTempat(a, b);
    // Dikenali lewat pembetulan satu huruf ("INCEHON" = Incheon): tetap sama tempatnya, ejaannya disebut
    const ejaan = [a, b].map((x) => x && x.salahKetik).filter(Boolean).map((x) => tt(`"${x.salah}" dibaca sebagai ${x.betul}`, `"${x.salah}" read as ${x.betul}`));
    const catatanEjaan = ejaan.length ? tt(`Salah ketik: ${ejaan.join("; ")}.`, `Typo: ${ejaan.join("; ")}.`) : "";
    return { status: st || CD_ST.KONFIRMASI, catatan: st === CD_ST.KONFIRMASI ? tt("Nama tempat tidak dikenali daftar UN/LOCODE; periksa sendiri.", "The place is not in the UN/LOCODE list; check it yourself.") : catatanEjaan };
  },
  angka: (tol) => (a, b) => {
    const d = Math.round((Number(a) - Number(b)) * 1000) / 1000;
    return { status: Math.abs(d) <= (tol == null ? 0.0001 : tol) ? CD_ST.COCOK : CD_ST.BEDA, selisih: d };
  },
};
const cdUraiAngka = (v) => dkAngka(v);
const cdUraiTanggal = (v) => {
  const d = dkTanggal(v);
  return d ? d.iso : "";
};

/* Hasil satu pemeriksaan -> ringkasan */
function cdRingkas(rows) {
  const n = (st) => rows.filter((x) => x.status === st).length;
  const s = { total: rows.length, cocok: n(CD_ST.COCOK), beda: n(CD_ST.BEDA), konfirmasi: n(CD_ST.KONFIRMASI), kurang: n(CD_ST.KURANG), na: n(CD_ST.NA) };
  s.vonis = s.beda ? CD_ST.BEDA : s.kurang || s.konfirmasi ? CD_ST.KONFIRMASI : CD_ST.COCOK;
  return s;
}

/* ---------------- data acuan bersama ---------------- */

/* CIPL (mesin EXIM + isian tambahan dkCiplDetail) -> bentuk acuan */
function cdAcuanCipl(cipl, detail) {
  if (!cipl) return null;
  const d = detail || { pihak: {} };
  const s = (kotak) => ({ dok: "CIPL", kotak });
  const sumberPihak = (p, label) => s(p && p.lembar ? `${label} · ${p.lembar}` : label);
  const grup = cipl._grup || [cipl];
  const pihak = d.pihak || {};
  // Shipper: kotak Shipper/Exporter; bila CIPL hanya punya kotak Seller dan
  // namanya sama dengan eksportir, kotak Seller itulah shipper-nya.
  let shipper = pihak.shipper || null;
  let labelShipper = "Shipper";
  if (!shipper && pihak.penjual && (!cipl.exporter || cdSamaNama(cipl.exporter, pihak.penjual.nama) === CD_ST.COCOK)) {
    shipper = pihak.penjual;
    labelShipper = "Seller";
  }
  if (!shipper && cipl.exporter) shipper = { nama: cipl.exporter };
  if (!shipper && pihak.penjual) {
    shipper = pihak.penjual;
    labelShipper = "Seller";
  }
  if (!shipper && cipl.seller) shipper = { nama: cipl.seller };
  const consignee = pihak.consignee || (cipl.buyer ? { nama: cipl.buyer } : null);
  const brutoTercetak = cipl.total_gross_printed != null ? cipl.total_gross_printed : null;
  const netoTercetak = cipl.total_net_printed != null ? cipl.total_net_printed : null;
  return {
    invoice: grup.map((g) => g.invoice_no).filter(Boolean),
    tglInvoice: cipl.invoice_date || "",
    nomorAngkut: [cipl.house_bl, cipl.master_bl, cipl.bl_no].filter(Boolean),
    etd: cipl.etd || "",
    shipper,
    sShipper: sumberPihak(shipper, labelShipper),
    penjual: pihak.penjual || (cipl.seller ? { nama: cipl.seller } : null),
    sPenjual: sumberPihak(pihak.penjual, "Seller"),
    consignee,
    sConsignee: sumberPihak(pihak.consignee, "Consignee"),
    notify: pihak.notify || null,
    sNotify: sumberPihak(pihak.notify, "Notify Party"),
    taxConsignee: (cipl.tax_id && cipl.tax_id.buyer) || (consignee && consignee.taxId) || "",
    taxShipper: (cipl.tax_id && (cipl.tax_id.exporter || cipl.tax_id.seller)) || (shipper && shipper.taxId) || "",
    // Tagihan pihak ketiga: penjual (Seller) bukan pengirim (Shipper / Exporter)
    pihakKetiga: (() => {
      const penjual = (pihak.penjual && pihak.penjual.nama) || cipl.seller || "";
      const pengirim = (pihak.shipper && pihak.shipper.nama) || cipl.exporter || "";
      return !!(penjual && pengirim && cdSamaNama(penjual, pengirim) !== CD_ST.COCOK);
    })(),
    pol: cipl.port_loading || "",
    pod: cipl.port_destination || "",
    tujuanAkhir: cipl.final_destination || "",
    kapal: cipl.vessel || "",
    incoterm: String(cipl.incoterm || "").toUpperCase(),
    mataUang: cipl.currency || "",
    nilai: cipl.total_amount,
    kemasan: cipl.packages != null ? { jumlah: cipl.packages, kode: ((typeof dkJenisKemasan === "function" && dkJenisKemasan(cipl.package_unit)) || {}).kode || "", nama: cipl.package_unit || "" } : null,
    kemasanTeks: d.kemasanTeks || "",
    bruto: brutoTercetak != null ? brutoTercetak : cipl.total_gross,
    brutoJumlah: cipl.total_gross,
    neto: netoTercetak != null ? netoTercetak : cipl.total_net,
    netoJumlah: cipl.total_net,
    // Volume yang TERCETAK di CIPL ("MEASUREMENT : 6.304 M³") didahulukan; tanpa itu dihitung dari dimensinya
    volume: d.volumeTercetak != null ? d.volumeTercetak : d.volume,
    volumeTeks: d.volumeTercetak != null ? d.volumeTeks || "" : "",
    dimensi: d.dimensi || [],
    marks: d.marks || [],
    sMarks: s(d.marksAsal ? tt(`Lembar ${String(d.marksAsal).split(" · ").pop()}`, `Sheet ${String(d.marksAsal).split(" · ").pop()}`) : "Marks"),
    negaraAsal: cipl.country_origin || "",
    barang: (cipl.items || []).map((it) => ({
      brutoTercetak: it.gross_printed != null ? it.gross_printed : null,
      no: it.no,
      nama: cdTeks([it.description, it.type, it.mold].filter(Boolean).join(" ")).replace(/\/\s*HS[\s-]*CODE.*$/i, "").trim(),
      // Uraian dasar ("TYRE MOLD FULL SET") & rinciannya (pola, ukuran, mold) -- B/L ekspor sering hanya menulis yang dasar
      dasar: cdTeks(it.description).replace(/\/\s*HS[\s-]*CODE.*$/i, "").trim(),
      rinci: cdTeks([it.type, it.mold].filter(Boolean).join(" ")),
      hs: cdHsDigit(it.hs),
      qty: it.qty,
      satuan: it.unit,
      bruto: it.gross,
      neto: it.net,
    })),
  };
}

/* Alamat acuan untuk shipper dokumen angkut. Bila dokumen menulis
   "PT A O/B B" dan alamatnya lebih cocok dengan pihak B di CIPL (mis. Seller),
   alamat B yang dipakai sebagai acuan, dengan catatan. */
function cdAlamatAtasNama(C, pihakDok, namaDok) {
  const dasar = { alamat: C.shipper && C.shipper.alamat, s: C.sShipper, catatan: "" };
  if (!pihakDok || !pihakDok.alamat) return dasar;
  const bagi = cdBagiNama(pihakDok.nama);
  if (!bagi.atasNama) return dasar;
  const calon = [[C.penjual, C.sPenjual], [C.consignee, C.sConsignee]].find(([p]) => p && p.alamat && p !== C.shipper && cdSamaNama(p.nama, bagi.atasNama) === CD_ST.COCOK);
  if (!calon) return dasar;
  const r1 = dasar.alamat ? cdSamaAlamat(dasar.alamat, pihakDok.alamat) : null;
  const r2 = cdSamaAlamat(calon[0].alamat, pihakDok.alamat);
  if (!r2 || (r1 && r1.rasio >= r2.rasio)) return dasar;
  return {
    alamat: calon[0].alamat,
    s: calon[1],
    catatan: tt(`${namaDok} mencetak alamat pihak atas nama (${bagi.kata}) ${bagi.atasNama}, jadi dibandingkan dengan alamat ${calon[0].nama} di CIPL.`, `The ${namaDok} prints the address of the party shipped on behalf of (${bagi.kata}) ${bagi.atasNama}, so it is compared with the address of ${calon[0].nama} on the CIPL.`),
  };
}

const CD_TERM_PREPAID = /^(CIF|CFR|CNF|C&F|CIP|CPT|DAP|DPU|DDP|DAT|DDU)$/;
const CD_TERM_COLLECT = /^(EXW|FCA|FAS|FOB)$/;

/* ---------------- 1. BL / AWB <- CIPL ---------------- */
function cdCekAngkut(ctx) {
  const A = (ctx.angkut && ctx.angkut.f) || {};
  const C = cdAcuanCipl(ctx.cipl, ctx.ciplDetail) || {};
  const awb = ctx.angkut && ctx.angkut.jenis === "AWB";
  const namaDok = awb ? "AWB" : "B/L";
  Object.assign(ctx, { namaAcuan: "CIPL", namaDok });
  const rows = [];
  const tambah = (d) => rows.push(cdBaris(ctx, d));
  const sC = (kotak) => ({ dok: "CIPL", kotak });

  // DOKUMEN
  tambah({ seksi: "DOKUMEN", kunci: "nomor", label: awb ? tt("No. AWB (House)", "AWB No. (House)") : tt("No. B/L", "B/L No."), kiri: { v: C.nomorAngkut, s: sC("B/L-AWB No.") }, kanan: A.nomor, banding: CD_BANDING.nomor,
    kosongKiri: tt("CIPL tidak mencantumkan nomor B/L / AWB; nomor dokumen hanya dicatat.", "The CIPL states no B/L / AWB number; the document number is only recorded.") });
  if (awb) tambah({ seksi: "DOKUMEN", kunci: "mawb", label: "MAWB", kiri: { v: C.nomorAngkut, s: sC("B/L-AWB No.") }, kanan: A.mawb, banding: CD_BANDING.nomor, kananWajib: false,
    kosongKiri: tt("CIPL tidak mencantumkan nomor MAWB.", "The CIPL states no MAWB number.") });
  tambah({ seksi: "DOKUMEN", kunci: "invoice", label: tt("No. Invoice", "Invoice No."), kiri: { v: C.invoice, s: sC("Invoice No.") }, kanan: A.invoice, banding: CD_BANDING.nomor, kananWajib: false,
    kosongKanan: tt(`${namaDok} tidak mencantumkan nomor invoice.`, `The ${namaDok} states no invoice number.`) });
  const tglDok = awb ? (A.penerbangan && A.penerbangan.v.iso ? { v: A.penerbangan.v.iso, s: A.penerbangan.s } : A.tanggal) : A.tanggalOnBoard || A.tanggalTerbit;
  tambah({ seksi: "DOKUMEN", kunci: "tanggal", label: awb ? tt("Tanggal Berangkat (Flight)", "Departure Date (Flight)") : tt("Tanggal On Board", "On Board Date"), kiri: { v: C.etd, s: sC("Departure Date") }, kanan: tglDok, urai: cdUraiTanggal, tampil: cdTgl,
    banding: (a, b) => (a === b ? { status: CD_ST.COCOK } : { status: CD_ST.KONFIRMASI, catatan: tt("Tanggal berangkat di CIPL hanya perkiraan; yang berlaku tanggal di dokumen angkut.", "The CIPL's departure date is only an estimate; the transport document's date is what counts.") }) });

  // PIHAK
  const shipperDok = A.shipper && A.shipper.v;
  tambah({ seksi: "PIHAK", kunci: "shipper", label: "Shipper", kiri: { v: C.shipper && C.shipper.nama, s: C.sShipper }, kanan: { v: shipperDok && shipperDok.nama, s: A.shipper && A.shipper.s },
    banding: (a, b) => {
      const bagi = cdBagiNama(b);
      let st = cdSamaNama(a, bagi.utama);
      if (st === CD_ST.COCOK) return { status: st, catatan: bagi.atasNama ? tt(`Dikirim atas nama (${bagi.kata}) ${cdAkhir(bagi.atasNama)}.`, `Shipped on behalf of (${bagi.kata}) ${cdAkhir(bagi.atasNama)}.`) : "" };
      if (bagi.atasNama && cdSamaNama(a, bagi.atasNama) === CD_ST.COCOK) return { status: CD_ST.KONFIRMASI, catatan: tt(`Nama CIPL sama dengan pihak atas nama (${bagi.kata}) di ${namaDok}; shipper utamanya ${cdAkhir(bagi.utama)}.`, `The CIPL name matches the party shipped on behalf of (${bagi.kata}) on the ${namaDok}; the main shipper is ${cdAkhir(bagi.utama)}.`) };
      return CD_BANDING.nama(a, bagi.utama);
    } });
  // B/L "PT A O/B B CO., LTD." mencetak alamat milik B: bandingkan dengan pihak
  // CIPL yang bernama B (biasanya Seller) bila alamat itu yang lebih cocok.
  const alamatShipper = cdAlamatAtasNama(C, shipperDok, namaDok);
  tambah({ seksi: "PIHAK", kunci: "shipperAlamat", label: tt("Alamat Shipper", "Shipper Address"), kiri: { v: alamatShipper.alamat, s: alamatShipper.s }, kanan: { v: shipperDok && shipperDok.alamat, s: A.shipper && A.shipper.s }, banding: CD_BANDING.alamat, catatan: alamatShipper.catatan });
  const consDok = A.consignee && A.consignee.v;
  tambah({ seksi: "PIHAK", kunci: "consignee", label: "Consignee", kiri: { v: C.consignee && C.consignee.nama, s: C.sConsignee }, kanan: { v: consDok && consDok.nama, s: A.consignee && A.consignee.s },
    banding: (a, b) => (/\bTO\s+(?:THE\s+)?ORDER\b/i.test(b) ? { status: CD_ST.KONFIRMASI, catatan: tt("Consignee berbentuk TO ORDER; pastikan sesuai L/C atau instruksi bank.", "The consignee is TO ORDER; make sure it follows the L/C or bank instruction.") } : CD_BANDING.nama(a, b)) });
  tambah({ seksi: "PIHAK", kunci: "consigneeAlamat", label: tt("Alamat Consignee", "Consignee Address"), kiri: { v: C.consignee && C.consignee.alamat, s: C.sConsignee }, kanan: { v: consDok && consDok.alamat, s: A.consignee && A.consignee.s }, banding: CD_BANDING.alamat });
  if (C.taxConsignee || (consDok && consDok.taxId)) {
    tambah({ seksi: "PIHAK", kunci: "consigneeTax", label: tt("TAX ID Consignee", "Consignee Tax ID"), kiri: { v: C.taxConsignee, s: C.sConsignee }, kanan: { v: consDok && consDok.taxId, s: A.consignee && A.consignee.s }, kananWajib: false,
      banding: (a, b) => ({ status: (EximEngine.taxIdEquivalent ? EximEngine.taxIdEquivalent(cdHsDigit(a), cdHsDigit(b)) : cdHsDigit(a) === cdHsDigit(b)) ? CD_ST.COCOK : CD_ST.BEDA }) });
  }
  const notifyDok = A.notify && A.notify.v;
  tambah({ seksi: "PIHAK", kunci: "notify", label: "Notify Party", kiri: { v: C.notify && C.notify.nama, s: C.sNotify }, kanan: { v: notifyDok && notifyDok.nama, s: A.notify && A.notify.s }, kananWajib: false,
    banding: (a, b) => {
      const samaA = /SAME\s+AS\s+(?:THE\s+)?CONSIGNEE/i.test(a);
      const samaB = /SAME\s+AS\s+(?:THE\s+)?CONSIGNEE/i.test(b);
      if (samaA && samaB) return { status: CD_ST.COCOK };
      if (samaA && C.consignee && cdSamaNama(C.consignee.nama, b) === CD_ST.COCOK) return { status: CD_ST.COCOK, catatan: tt("CIPL: sama dengan consignee.", "CIPL: same as the consignee.") };
      if (samaB && consDok && cdSamaNama(a, consDok.nama) === CD_ST.COCOK) return { status: CD_ST.COCOK, catatan: tt(`${namaDok}: sama dengan consignee.`, `${namaDok}: same as the consignee.`) };
      return CD_BANDING.nama(a, b);
    } });

  // PENGANGKUTAN
  if (awb) {
    tambah({ seksi: "ANGKUT", kunci: "penerbangan", label: tt("Penerbangan", "Flight"), kiri: { v: C.kapal, s: sC("Vessel/Flight") }, kanan: A.penerbangan ? { v: A.penerbangan.v.no, s: A.penerbangan.s } : null,
      banding: (a, b) => ({ status: cdKunciVoy(a).includes(cdKunciVoy(b)) || cdKunciVoy(b).includes(cdKunciVoy(a)) ? CD_ST.COCOK : CD_ST.BEDA }),
      kosongKiri: tt("CIPL tidak mencantumkan nomor penerbangan.", "The CIPL states no flight number.") });
  } else {
    tambah({ seksi: "ANGKUT", kunci: "kapal", label: tt("Kapal / Voyage", "Vessel / Voyage"), kiri: { v: cdKapal(C.kapal), s: sC("Vessel/Flight") }, kanan: A.kapal, urai: (v) => cdKapal(v), tampil: cdTampilKapal,
      banding: (a, b) => {
        const nama = cdKunciKapal(a.nama) === cdKunciKapal(b.nama);
        const voy = !a.voyage || !b.voyage || cdKunciVoy(a.voyage) === cdKunciVoy(b.voyage);
        if (nama && voy) return { status: CD_ST.COCOK };
        if (!nama && !voy) return { status: CD_ST.BEDA, catatan: tt("Nama kapal dan voyage berbeda.", "Both the vessel name and the voyage differ.") };
        return { status: CD_ST.BEDA, catatan: nama ? tt("Nama kapal sama, voyage berbeda.", "Same vessel, different voyage.") : tt("Voyage sama, nama kapal berbeda.", "Same voyage, different vessel name.") };
      },
      kosongKiri: tt("CIPL tidak mencantumkan kapal.", "The CIPL states no vessel.") });
  }
  const moda = awb ? "udara" : "laut";
  tambah({ seksi: "ANGKUT", kunci: "pol", label: awb ? tt("Bandara Asal", "Airport of Departure") : tt("Pelabuhan Muat", "Port of Loading"), kiri: { v: cdTempat(C.pol, moda), s: sC("Port of Loading") }, kanan: awb ? A.asal : A.pol, urai: (v) => cdTempat(v, moda), tampil: cdTampilTempat, banding: CD_BANDING.tempat });
  tambah({ seksi: "ANGKUT", kunci: "pod", label: awb ? tt("Bandara Tujuan", "Airport of Destination") : tt("Pelabuhan Bongkar", "Port of Discharge"), kiri: { v: cdTempat(C.pod, moda), s: sC("Port of Discharge") }, kanan: awb ? A.tujuan : A.pod, urai: (v) => cdTempat(v, moda), tampil: cdTampilTempat, banding: CD_BANDING.tempat });
  if (!awb) tambah({ seksi: "ANGKUT", kunci: "akhir", label: tt("Tempat Penyerahan / Tujuan Akhir", "Place of Delivery / Final Destination"), kiri: { v: cdTempat(C.tujuanAkhir, moda), s: sC("Final Destination") }, kanan: A.tempatSerah || A.tujuanAkhir, urai: (v) => cdTempat(v, moda), tampil: cdTampilTempat, banding: CD_BANDING.tempat, kananWajib: false });
  tambah({ seksi: "ANGKUT", kunci: "incoterm", label: "Incoterm", kiri: { v: C.incoterm, s: sC("Terms of Delivery") }, kanan: A.incoterm, banding: CD_BANDING.kode, kananWajib: false,
    kosongKanan: tt(`${namaDok} tidak mencantumkan incoterm (lazim).`, `The ${namaDok} states no incoterm (common).`) });
  const harapOngkos = CD_TERM_PREPAID.test(C.incoterm) ? "PREPAID" : CD_TERM_COLLECT.test(C.incoterm) ? "COLLECT" : "";
  tambah({ seksi: "ANGKUT", kunci: "ongkos", label: tt("Freight Prepaid / Collect", "Freight Prepaid / Collect"), kiri: { v: harapOngkos, s: sC(`Incoterm ${C.incoterm || "-"}`) }, kanan: A.ongkos, tampil: (v) => `FREIGHT ${v}`,
    banding: (a, b) => (a === b ? { status: CD_ST.COCOK, catatan: tt(`Incoterm ${C.incoterm}: ongkos angkut ${a === "PREPAID" ? "dibayar penjual" : "dibayar pembeli"}.`, `Incoterm ${C.incoterm}: freight paid by the ${a === "PREPAID" ? "seller" : "buyer"}.`) } : { status: CD_ST.KONFIRMASI, catatan: tt(`Incoterm ${C.incoterm} lazimnya FREIGHT ${a}, tetapi ${namaDok} tertulis FREIGHT ${b}. Pastikan memang diatur begitu.`, `Incoterm ${C.incoterm} usually means FREIGHT ${a}, but the ${namaDok} says FREIGHT ${b}. Make sure it was arranged that way.`) }),
    kosongKiri: tt("Incoterm CIPL tidak terbaca, jadi prepaid / collect tidak bisa dinilai.", "The CIPL incoterm was not read, so prepaid / collect cannot be judged.") });

  // KEMASAN & BERAT
  const kemasDok = awb ? (A.koli ? { v: { jumlah: A.koli.v, kode: "", nama: "" }, s: A.koli.s } : null) : A.kemasan;
  tambah({ seksi: "KEMASAN", kunci: "jumlahKemasan", label: tt("Jumlah Kemasan", "Number of Packages"), kiri: { v: C.kemasan && C.kemasan.jumlah, s: sC(C.kemasanTeks || "Total Packages") }, kanan: kemasDok ? { v: kemasDok.v.jumlah, s: kemasDok.s } : null, urai: cdUraiAngka, angka: true, tampil: (v) => cdAngkaTeks(v, 0), banding: CD_BANDING.angka(0) });
  tambah({ seksi: "KEMASAN", kunci: "jenisKemasan", label: tt("Jenis Kemasan", "Package Type"), kiri: { v: C.kemasan && (C.kemasan.nama || C.kemasan.kode), s: sC(C.kemasanTeks || "Package Unit") }, kanan: kemasDok && kemasDok.v.nama ? { v: kemasDok.v.nama, s: kemasDok.s } : null,
    status: (a, b, adaA, adaB) => (awb && adaA && !adaB ? { status: CD_ST.KONFIRMASI, catatan: tt("AWB tidak mencantumkan jenis kemasan (hanya jumlah pieces); pastikan sesuai CIPL.", "The AWB states no package type (pieces only); make sure it follows the CIPL.") } : null),
    banding: (a, b) => {
      const ka = (dkJenisKemasan(a) || {}).kode || cdAlnum(a);
      const kb = (dkJenisKemasan(b) || {}).kode || cdAlnum(b);
      return ka === kb ? { status: CD_ST.COCOK } : { status: CD_ST.KONFIRMASI, catatan: tt(`Penyebutan jenis kemasan berbeda (${a} vs ${b}).`, `The package type is worded differently (${a} vs ${b}).`) };
    } });
  const catBruto = C.bruto != null && C.brutoJumlah != null && Math.abs(C.bruto - C.brutoJumlah) > 0.01 ? tt(`Total tercetak di CIPL; jumlah per barangnya ${cdAngkaTeks(C.brutoJumlah)} KG.`, `Printed total on the CIPL; its items add up to ${cdAngkaTeks(C.brutoJumlah)} KG.`) : "";
  tambah({ seksi: "KEMASAN", kunci: "bruto", label: tt("Berat Kotor (KG)", "Gross Weight (KG)"), kiri: { v: C.bruto, s: sC("Gross Wt. Total") }, kanan: A.bruto, urai: cdUraiAngka, angka: true, tampil: (v) => `${cdAngkaTeks(v)} KG`, banding: CD_BANDING.angka(0.01), catatan: catBruto });
  tambah({ seksi: "KEMASAN", kunci: "neto", label: tt("Berat Bersih (KG)", "Net Weight (KG)"), kiri: { v: C.neto, s: sC("Net Wt. Total") }, kanan: A.neto, urai: cdUraiAngka, angka: true, tampil: (v) => `${cdAngkaTeks(v)} KG`, banding: CD_BANDING.angka(0.01), kananWajib: false,
    kosongKanan: tt(`${namaDok} tidak mencantumkan berat bersih (lazim).`, `The ${namaDok} states no net weight (common).`) });
  if (awb) {
    const dimTeks = (a) => (a || []).map((d) => `${d.p} × ${d.l} × ${d.t} ${String(d.satuan || "CM").toLowerCase()} × ${d.n}`).join("; ");
    const keCm = (d) => ({ MM: 0.1, CM: 1, M: 100, INCH: 2.54, IN: 2.54 }[String(d.satuan || "CM").toUpperCase()] || 1);
    tambah({ seksi: "KEMASAN", kunci: "dimensi", label: tt("Dimensi", "Dimensions"), kiri: { v: C.dimensi && C.dimensi.length ? C.dimensi : null, s: sC((C.dimensi[0] || {}).teks || "Size") }, kanan: A.dimensi, bisaUbah: false, tampil: dimTeks,
      banding: (a, b) => {
        const kunci = (x) => x.map((d) => `${[d.p, d.l, d.t].map((v) => Math.round(v * keCm(d))).sort((p, q) => p - q).join("x")}*${d.n}`).sort().join("|");
        return kunci(a) === kunci(b) ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA };
      }, kananWajib: false });
    if (A.dimensi && A.beratKena) {
      const vol = A.dimensi.v.reduce((s, d) => s + d.p * keCm(d) * d.l * keCm(d) * d.t * keCm(d) * (d.n || 1), 0) / 6000;
      tambah({ seksi: "KEMASAN", kunci: "beratKena", label: tt("Berat Dikenakan (Chargeable)", "Chargeable Weight"), kiri: { v: Math.round(Math.max(vol, A.bruto ? A.bruto.v : 0) * 10) / 10, s: tt("Dihitung: Dimensi ÷ 6000 atau Berat Kotor", "Computed: Dimensions ÷ 6000 or Gross Weight") }, kanan: A.beratKena, angka: true, bisaUbah: false, tampil: (v) => `${cdAngkaTeks(v, 1)} KG`,
        banding: (a, b) => (Number(b) + 0.51 >= Number(a) ? { status: CD_ST.COCOK, catatan: tt(`Berat volume ${cdAngkaTeks(vol, 2)} KG.`, `Volumetric weight ${cdAngkaTeks(vol, 2)} KG.`) } : { status: CD_ST.KONFIRMASI, catatan: tt(`Berat volume ${cdAngkaTeks(vol, 2)} KG lebih besar dari yang dikenakan.`, `The volumetric weight ${cdAngkaTeks(vol, 2)} KG exceeds the chargeable weight.`) }) });
    }
  } else {
    tambah({ seksi: "KEMASAN", kunci: "volume", label: tt("Volume (CBM)", "Measurement (CBM)"), kiri: { v: C.volume, s: sC(C.volumeTeks || ((C.dimensi || [])[0] || {}).teks || "Dimension") }, kanan: A.volume, urai: cdUraiAngka, angka: true, tampil: (v) => `${cdAngkaTeks(v)} CBM`,
      banding: (a, b) => {
        const d = Math.round((a - b) * 1000) / 1000;
        if (Math.abs(d) <= Math.max(0.01, b * 0.01)) return { status: CD_ST.COCOK, selisih: d };
        return { status: CD_ST.KONFIRMASI, selisih: d, catatan: C.volumeTeks ? tt("Volume tercetak di CIPL berbeda dengan B/L.", "The volume printed on the CIPL differs from the B/L.") : tt("Volume CIPL dihitung dari dimensinya (panjang × lebar × tinggi × jumlah); dimensi tiap kemasan bisa berbeda.", "The CIPL volume is computed from its dimensions (length × width × height × count); package sizes may differ.") };
      },
      kosongKiri: tt("CIPL tidak mencantumkan dimensi / volume.", "The CIPL states no dimensions / volume.") });
  }
  tambah({ seksi: "KEMASAN", kunci: "marks", label: tt("Merek Kemasan (Marks)", "Shipping Marks"), kiri: { v: C.marks && C.marks.length ? C.marks : null, s: C.sMarks }, kanan: A.marks, bisaUbah: false, tampil: (v) => (Array.isArray(v) ? v.join(" / ") : v),
    status: (a, b, adaA, adaB) => (!adaA && !adaB ? { status: CD_ST.NA, catatan: tt("Tidak ada merek kemasan di kedua dokumen.", "No shipping marks on either document.") } : adaA !== adaB ? { status: CD_ST.KONFIRMASI, catatan: adaA ? tt(`CIPL mencantumkan merek kemasan, ${namaDok} tidak.`, `The CIPL states shipping marks, the ${namaDok} does not.`) : tt(`${namaDok} mencantumkan merek kemasan, CIPL tidak.`, `The ${namaDok} states shipping marks, the CIPL does not.`) } : null),
    banding: (a, b) => {
      const r = cdCariBarang(a.join(" "), b);
      const invMerek = a.join(" ").match(/INV(?:OICE)?\s*(?:NO)?\.?\s*[:.]?\s*([A-Z0-9][A-Z0-9-]{5,})/i);
      const catInv = invMerek && C.invoice.length && !C.invoice.some((x) => cdAlnum(x) === cdAlnum(invMerek[1])) ? tt(` Merek kemasan CIPL menyebut invoice ${invMerek[1]}, padahal invoice CIPL ${C.invoice.join(", ")}.`, ` The CIPL's shipping marks mention invoice ${invMerek[1]}, while the CIPL invoice is ${C.invoice.join(", ")}.`) : "";
      if (r.rasio != null && r.rasio >= 0.6 && !catInv) return { status: CD_ST.COCOK };
      return { status: CD_ST.KONFIRMASI, catatan: tt(`Hanya ${Math.round((r.rasio || 0) * 100)}% isi merek CIPL yang ada di ${namaDok}.`, `Only ${Math.round((r.rasio || 0) * 100)}% of the CIPL marks appear on the ${namaDok}.`) + catInv };
    } });
  if (!awb && A.kontainer) tambah({ seksi: "INFO", kunci: "kontainer", label: tt("Peti Kemas / Segel", "Container / Seal"), kiri: null, kanan: { v: A.kontainer.v.map((k) => [k.no, k.ukuran ? `${k.ukuran}'` : "", k.segel ? `SEAL ${k.segel}` : ""].filter(Boolean).join(" ")), s: A.kontainer.s }, bisaUbah: false, kosongKiri: tt("Hanya di B/L; dicek di tab Cek Manifest.", "Only on the B/L; checked on the Manifest Check tab.") });
  if (!awb && A.layanan) tambah({ seksi: "INFO", kunci: "layanan", label: tt("Layanan (FCL / LCL)", "Service (FCL / LCL)"), kiri: null, kanan: { v: `${A.layanan.v} (${/CFS/.test(A.layanan.v) ? "LCL" : "FCL"})`, s: A.layanan.s }, bisaUbah: false, kosongKiri: tt("Hanya di B/L.", "Only on the B/L.") });

  // BARANG -- CIPL tanpa HS per barang: HS barang jadwal terkait (bila ada) yang jadi acuan
  const hsJadwal = [...new Set(((ctx.jadwal && ctx.jadwal.items) || []).map((it) => cdHsDigit(it.hsCode)).filter((x) => x.length >= 4))];
  cdBarisBarang(ctx, rows, C, A, namaDok, hsJadwal.length ? { hsCadangan: { v: hsJadwal, s: { dok: tt("Jadwal", "Schedule"), kotak: "HS Code" } } } : undefined);
  return { rows, ringkas: cdRingkas(rows), namaAcuan: "CIPL", namaDok };
}

/* HS & uraian: tiap barang acuan dicari di uraian dokumen */
function cdBarisBarang(ctx, rows, C, A, namaDok, opsi) {
  const o = opsi || {};
  const tambah = (d) => rows.push(cdBaris(ctx, d));
  let hsAcuan = [...new Set((C.barang || []).map((b) => b.hs).filter((x) => x && x.length >= 4))];
  let sHs = { dok: o.acuan || "CIPL", kotak: "HS Code" };
  // Acuan tidak mencantumkan HS per barang: HS di dokumen angkut (bila diberikan) yang dipakai
  if (!hsAcuan.length && o.hsCadangan && o.hsCadangan.v) {
    hsAcuan = cdDaftarHs(o.hsCadangan.v);
    sHs = o.hsCadangan.s;
  }
  const hsDok = A.hs ? cdDaftarHs(A.hs.v) : [];
  tambah({ seksi: "BARANG", kunci: "hs", label: "HS Code", kiri: { v: hsAcuan.length ? hsAcuan : null, s: sHs }, kanan: A.hs ? { v: hsDok, s: A.hs.s } : null, urai: (v) => cdDaftarHs(v), bisaUbah: true,
    tampil: (v) => v.map((x) => (typeof EximEngine !== "undefined" && EximEngine.fmtHs ? EximEngine.fmtHs(x) : x)).join(", "),
    kosongKiri: tt(`${o.acuan || "CIPL"} tidak mencantumkan HS Code per barang.`, `The ${o.acuan || "CIPL"} states no HS Code per item.`),
    kananWajib: o.hsWajib !== undefined ? o.hsWajib : false,
    banding: (a, b) => {
      const digit = o.hsDigit || null;
      const dokTanpaAcuan = b.filter((x) => !a.some((y) => cdSamaHs(x, y, digit)));
      const acuanTanpaDok = a.filter((y) => !b.some((x) => cdSamaHs(x, y, digit)));
      if (!dokTanpaAcuan.length && !acuanTanpaDok.length) return { status: CD_ST.COCOK, catatan: digit ? tt(`Dibandingkan ${digit} digit pertama.`, `Compared on the first ${digit} digits.`) : tt("Dibandingkan sepanjang kode terpendek.", "Compared on the length of the shorter code.") };
      if (dokTanpaAcuan.length) return { status: CD_ST.BEDA, catatan: tt(`${dokTanpaAcuan.join(", ")} di ${namaDok} tidak ada di acuan.`, `${dokTanpaAcuan.join(", ")} on the ${namaDok} is not in the reference.`) };
      return { status: CD_ST.KONFIRMASI, catatan: tt(`${acuanTanpaDok.join(", ")} tidak disebut di ${namaDok}.`, `${acuanTanpaDok.join(", ")} is not mentioned on the ${namaDok}.`) };
    } });
  const barisDok = A.uraian ? A.uraian.v : [];
  const barang = C.barang || [];
  /* URAIAN UMUM. B/L ekspor lazim hanya menulis uraian dasar ("8 PACKAGES
     TYRE MOLD FULL SET") tanpa pola / ukuran / mold tiap barang. Bila tak
     satu pun kata khas bernomor milik barang CIPL -- maupun kata lain yang
     BENTUKNYA sama (ukuran ban lain, mold lain) -- ada di uraian dokumen,
     barang dinilai dari uraian dasarnya. Begitu dokumen merinci barang,
     semua barang dinilai rinci seperti biasa (ukuran yang salah tetap
     ketahuan). */
  const kataRinci = (b) => cdKataBarang(b.rinci || "").filter((k) => /\d/.test(k));
  // Bentuk kata ukuran ("245/45R18" -> "9/9A9"): hanya kata bertanda pemisah, kode pendek seperti S03 terlalu umum
  const bentukDari = (k) => k.replace(/\d+/g, "9").replace(/[A-Z]+/g, "A");
  const bentuk = new Set([].concat(...barang.map(kataRinci)).filter((k) => /[/.-]/.test(k)).map(bentukDari));
  const teksDok = cdTeksCari(barisDok.join(" "));
  const adaDiDok = (k) => teksDok.includes(k) || teksDok.replace(/\s+/g, "").includes(k);
  const kataDok = cdKataBarang(barisDok.join(" "));
  const umum = barisDok.length > 0 && barang.some((b) => kataRinci(b).length) && !barang.some((b) => kataRinci(b).some(adaDiDok)) &&
    !kataDok.some((k) => /\d/.test(k) && /[/.-]/.test(k) && bentuk.has(bentukDari(k)));
  /* URAIAN BERBARIS (satu barang satu baris, "1 SET TYRE MOLD ..."): kata
     khas satu barang harus ada di SATU baris (atau baris lanjutannya), bukan
     dikumpulkan dari baris barang lain -- kalau tidak, ukuran yang salah di
     satu baris tertutupi ukuran yang sama di baris barang lain. Barang yang
     semua katanya ada di satu baris dinilai di baris itu; sisanya dipasangkan
     dengan baris terbaik yang belum dipakai (satu baris satu barang). */
  const perBaris = !umum && barisDok.filter((x) => CD_AWAL_BARANG.test(x)).length >= 2;
  const tugas = new Map();
  if (perBaris) {
    const calon = barisDok.map((x, i) => {
      const lanjut = barisDok[i + 1] || "";
      // Baris lanjutan = sambungan uraian, bukan barang berikutnya atau keterangan (HS, invoice, total)
      const sambung = lanjut && !CD_AWAL_BARANG.test(lanjut) && !/^\s*(?:HS\b|H\.S\.|INV|INVOICE|P\/?O\b|TOTAL|NET|GROSS|SAY\b|FREIGHT|SHIPPER|\*)/i.test(lanjut);
      return { i, teks: sambung ? `${x} ${lanjut}` : x };
    });
    const nilai = barang.map((b) => {
      const kata = [...new Set(cdKataBarang(b.nama))];
      return calon.map((c) => {
        const u = cdTeksCari(c.teks);
        const r2 = u.replace(/\s+/g, "");
        const ada = kata.filter((k) => u.includes(k) || r2.includes(k));
        return { c, ada, kata, n: kata.length ? ada.length / kata.length : 0 };
      });
    });
    const dipakai = new Set();
    nilai.forEach((daftar, bi) => {
      const penuh = daftar.filter((x) => x.kata.length && x.n === 1).sort((p, q) => dipakai.has(p.c.i) - dipakai.has(q.c.i))[0];
      if (penuh) {
        tugas.set(bi, penuh);
        dipakai.add(penuh.c.i);
      }
    });
    const pasangan = [];
    nilai.forEach((daftar, bi) => {
      if (!tugas.has(bi)) daftar.forEach((x) => x.ada.length && pasangan.push({ bi, x }));
    });
    pasangan.sort((p, q) => q.x.n - p.x.n || p.x.c.i - q.x.c.i);
    pasangan.forEach((p) => {
      if (tugas.has(p.bi) || dipakai.has(p.x.c.i)) return;
      tugas.set(p.bi, p.x);
      dipakai.add(p.x.c.i);
    });
  }
  let ketemu = 0;
  barang.forEach((b, i) => {
    let r = cdCariBarang(b.nama, barisDok);
    if (perBaris && r.rasio != null) {
      const x = tugas.get(i);
      r = x ? { rasio: x.n, baris: x.c.teks, kata: x.kata, hilang: x.kata.filter((k) => !x.ada.includes(k)) } : { rasio: 0, baris: "", kata: r.kata, hilang: r.kata || [] };
    }
    let dasar = false;
    if (umum && b.dasar && (r.rasio == null || r.rasio < 0.8)) {
      const rd = cdCariBarang(b.dasar, barisDok);
      if (rd.rasio != null && rd.rasio >= 0.8) {
        r = rd;
        dasar = true;
      }
    }
    if (r.rasio != null && r.rasio >= 0.8) ketemu++;
    tambah({
      seksi: "BARANG",
      grup: "BARANG",
      kunci: `barang-${i + 1}`,
      label: tt(`Barang ${b.no || i + 1}`, `Item ${b.no || i + 1}`),
      kiri: { v: b.nama, s: { dok: o.acuan || "CIPL", kotak: tt(`Barang ${b.no || i + 1}`, `Item ${b.no || i + 1}`) } },
      kanan: barisDok.length ? { v: r.rasio > 0 ? r.baris : "", s: A.uraian.s } : null,
      bisaUbah: false,
      kosongKanan: barisDok.length ? tt(`Tidak ditemukan di uraian ${namaDok}.`, `Not found in the ${namaDok} description.`) : tt(`Uraian barang ${namaDok} tidak terbaca.`, `The ${namaDok} goods description was not read.`),
      status: (a, x, adaA, adaB) => {
        if (!barisDok.length) return { status: CD_ST.KURANG, catatan: tt(`Uraian barang ${namaDok} tidak terbaca.`, `The ${namaDok} goods description was not read.`) };
        if (r.rasio == null) return { status: CD_ST.NA, catatan: tt("Nama barang CIPL terlalu umum untuk dicari.", "The CIPL item name is too generic to look up.") };
        if (dasar) return { status: CD_ST.COCOK, catatan: tt(`${namaDok} hanya menulis uraian umum (tanpa ${b.rinci} per barang); cocok pada "${b.dasar}".`, `The ${namaDok} only gives a general description (no ${b.rinci} per item); matches "${b.dasar}".`) };
        const persen = Math.round(r.rasio * 100);
        /* Hampir semua kata ada, tetapi yang hilang kode bernomor: ukuran
           ("245/45R18") = BEDA, kode lain (mold, model) = KONFIRMASI. */
        const hilangKode = (r.hilang || []).filter((k) => /\d/.test(k));
        if (r.rasio >= 0.5 && hilangKode.length) {
          const ukuran = hilangKode.filter((k) => /\d\/\d|\d[X×*]\d/.test(k));
          const daftar = hilangKode.join(", ");
          return ukuran.length
            ? { status: CD_ST.BEDA, catatan: tt(`${daftar} tidak ada di baris ${namaDok} yang paling mirip.`, `${daftar} is not on the closest ${namaDok} line.`) }
            : { status: CD_ST.KONFIRMASI, catatan: tt(`${daftar} tidak ditemukan di baris ${namaDok} yang paling mirip (${persen}% kata khas).`, `${daftar} was not found on the closest ${namaDok} line (${persen}% of key words).`) };
        }
        if (r.rasio >= 0.8) return { status: CD_ST.COCOK, catatan: persen < 100 ? tt(`${persen}% kata khasnya ditemukan.`, `${persen}% of its key words found.`) : "" };
        if (r.rasio >= 0.5) return { status: CD_ST.KONFIRMASI, catatan: tt(`Hanya ${persen}% kata khasnya ditemukan di ${namaDok}.`, `Only ${persen}% of its key words were found on the ${namaDok}.`) };
        return { status: CD_ST.BEDA, catatan: tt(`Tidak ditemukan di uraian ${namaDok} (${persen}% kata khas).`, `Not found in the ${namaDok} description (${persen}% of key words).`) };
      },
    });
  });
  if (barang.length) {
    const r = rows[rows.length - barang.length - 1];
    r.catatan = [r.catatan, tt(`${ketemu} dari ${barang.length} barang ${o.acuan || "CIPL"} ditemukan di uraian ${namaDok}.`, `${ketemu} of ${barang.length} ${o.acuan || "CIPL"} items found in the ${namaDok} description.`)].filter(Boolean).join(" ");
  }
}

/* ---------------- 2. MANIFEST <- BL / AWB ---------------- */
function cdCekManifest(ctx) {
  const M = (ctx.manifest && ctx.manifest.f) || {};
  const A = (ctx.angkut && ctx.angkut.f) || {};
  const awb = ctx.angkut && ctx.angkut.jenis === "AWB";
  const namaAcuan = awb ? "AWB" : "B/L";
  // CIPL (bila dimuat) hanya pelengkap: TAX ID & alamat yang tidak ada di B/L / AWB
  const C = ctx.cipl ? cdAcuanCipl(ctx.cipl, ctx.ciplDetail) : null;
  Object.assign(ctx, { namaAcuan, namaDok: tt("Manifes", "Manifest") });
  const rows = [];
  const tambah = (d) => rows.push(cdBaris(ctx, d));
  const moda = awb ? "udara" : "laut";

  // DOKUMEN
  const asalA = awb ? A.asal : A.pol;
  const tujuanA = awb ? A.tujuan : A.pod;
  const arahHarap = tujuanA && tujuanA.v.negara === "ID" ? "INWARD" : asalA && asalA.v.negara === "ID" ? "OUTWARD" : "";
  tambah({ seksi: "DOKUMEN", kunci: "arah", label: tt("Jenis Manifes", "Manifest Type"), kiri: { v: arahHarap, s: { dok: namaAcuan, kotak: tt("Dari Pelabuhan Asal / Tujuan", "From the Ports") } }, kanan: M.arah, bisaUbah: false, tampil: (v) => `${v} MANIFES BC 1.1`,
    banding: (a, b) => (a === b ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA, catatan: tt(`${namaAcuan} ${a === "INWARD" ? "masuk ke Indonesia" : "keluar dari Indonesia"}, manifesnya ${b}.`, `The ${namaAcuan} ${a === "INWARD" ? "enters Indonesia" : "leaves Indonesia"}, the manifest is ${b}.`) }) });
  const masterA = awb ? A.mawb : null;
  tambah({ seksi: "DOKUMEN", kunci: "master", label: tt("No. Master", "Master No."), kiri: masterA, kanan: M.master || M.masterKepala, banding: CD_BANDING.nomor,
    kosongKiri: awb ? tt("Nomor MAWB tidak terbaca dari AWB.", "The MAWB number was not read from the AWB.") : tt("B/L ini house B/L; nomor master B/L tidak tercantum, jadi dicek sendiri dengan master B/L dari pelayaran.", "This is a house B/L; the master B/L number is not stated, so check it against the carrier's master B/L.") });
  const tglAwb = awb ? (A.tanggal || (A.penerbangan && A.penerbangan.v.iso ? { v: A.penerbangan.v.iso, s: A.penerbangan.s } : null)) : null;
  tambah({ seksi: "DOKUMEN", kunci: "tglMaster", label: tt("Tgl. Master", "Master Date"), kiri: tglAwb, kanan: M.tglMaster || M.tglMasterKepala, urai: cdUraiTanggal, tampil: cdTgl,
    banding: (a, b) => (a === b ? (awb ? { status: CD_ST.KONFIRMASI, catatan: tt("AWB hanya mencantumkan satu tanggal; dipakai untuk master & house. Pastikan tanggal MAWB-nya sama.", "The AWB states one date only; it is used for both master & house. Make sure the MAWB date is the same.") } : { status: CD_ST.COCOK }) : CD_BANDING.tanggal(a, b)),
    kosongKiri: tt("Tanggal master tidak tercantum di house B/L.", "The master date is not stated on the house B/L.") });
  tambah({ seksi: "DOKUMEN", kunci: "house", label: tt("No. House", "House No."), kiri: A.nomor, kanan: M.house, banding: CD_BANDING.nomor });
  const tglHouseA = awb ? tglAwb : A.tanggalTerbit || A.tanggalOnBoard;
  tambah({ seksi: "DOKUMEN", kunci: "tglHouse", label: tt("Tgl. House", "House Date"), kiri: tglHouseA, kanan: M.tglHouse, urai: cdUraiTanggal, tampil: cdTgl,
    banding: (a, b) => {
      if (a === b) return { status: CD_ST.COCOK };
      const ob = A.tanggalOnBoard && A.tanggalOnBoard.v;
      if (!awb && ob && ob === b) return { status: CD_ST.COCOK, catatan: tt("Sama dengan tanggal on board B/L.", "Same as the B/L on board date.") };
      return CD_BANDING.tanggal(a, b);
    } });
  if (M.dokumen) tambah({ seksi: "INFO", kunci: "dokPeb", label: tt(`Dokumen ${M.dokumen.v.kode || ""} (PEB)`, `Document ${M.dokumen.v.kode || ""} (PEB)`), kiri: null, kanan: { v: [M.dokumen.v.no, cdTgl(M.dokumen.v.iso), M.dokumen.v.kantor].filter(Boolean).join(" · "), s: M.dokumen.s }, bisaUbah: false, kosongKiri: tt("Hanya di manifes.", "Only on the manifest.") });
  /* Isian yang hanya ada di manifes -- tetap ditampilkan supaya terlihat
     terbaca: No. Pos dipecah Pos / Sub Pos / Sub-sub Pos, BC 1.1 dengan
     tanggalnya, pengangkut dengan NPWP & alamatnya. */
  const posTampil = (v) => (/^\d{12}$/.test(String(v)) ? `${String(v).slice(0, 4)} / ${String(v).slice(4, 8)} / ${String(v).slice(8)} (Pos / Sub Pos / Sub-sub Pos)` : v);
  const gabung = (utama, ...lain) => (utama ? { v: [utama.v].concat(lain.filter(Boolean).map((x) => x.v)).join(" · "), s: utama.s } : null);
  const info = [
    ["aju", tt("No. Pengajuan", "Submission No."), M.aju],
    ["bc11", tt("No. & Tgl. BC 1.1", "BC 1.1 No. & Date"), M.bc11 ? gabung(M.bc11, M.tglBc11 ? { v: cdTgl(M.tglBc11.v) } : null) : null],
    ["noPos", tt("No. Pos", "Pos No."), M.noPos ? { v: posTampil(M.noPos.v), s: M.noPos.s } : null],
    ["kantor", tt("Kantor Pabean", "Customs Office"), M.kantor],
    ["kelompok", tt("Kelompok", "Group"), M.kelompok],
    ["pengangkut", tt("Pengangkut / PPJK", "Carrier / Agent"), gabung(M.pengangkut, M.npwpPengangkut ? { v: `NPWP ${M.npwpPengangkut.v}` } : null, M.alamatPengangkut)],
  ];
  info.forEach(([k, label, nilai]) => {
    if (nilai) tambah({ seksi: "INFO", kunci: k, label, kiri: null, kanan: nilai, bisaUbah: false, kosongKiri: tt("Hanya di manifes.", "Only on the manifest.") });
  });

  // PENGANGKUTAN
  if (awb) {
    const m = A.maskapai ? A.maskapai.v : null;
    tambah({ seksi: "ANGKUT", kunci: "sarana", label: tt("Sarana Pengangkut (Maskapai)", "Carrier (Airline)"), kiri: m ? { v: [m.nama, m.kode ? `(${m.kode})` : ""].filter(Boolean).join(" "), s: A.maskapai.s } : null, kanan: M.sarana,
      banding: (a, b) => {
        const kodeM = (/^([A-Z0-9]{2})/.exec(cdAlnum(M.voyage ? M.voyage.v : "")) || [])[1] || "";
        if (m && m.kode && kodeM && m.kode === kodeM) return { status: CD_ST.COCOK, catatan: tt(`Kode maskapai sama: ${m.kode} (${dkMaskapai(m.kode) || m.nama}).`, `Same airline code: ${m.kode} (${dkMaskapai(m.kode) || m.nama}).`) };
        return CD_BANDING.nama(a.replace(/\(.*\)/, ""), b);
      } });
    tambah({ seksi: "ANGKUT", kunci: "voyage", label: tt("No. Penerbangan", "Flight No."), kiri: A.penerbangan ? { v: A.penerbangan.v.no, s: A.penerbangan.s } : null, kanan: M.voyage,
      banding: (a, b) => {
        if (cdKunciVoy(a) === cdKunciVoy(b)) return { status: CD_ST.COCOK };
        if (/^[A-Z0-9]{2}$/.test(cdAlnum(b)) && cdAlnum(a).startsWith(cdAlnum(b))) return { status: CD_ST.KONFIRMASI, catatan: tt(`Manifes hanya mencantumkan kode maskapai ${b}; nomor penerbangan AWB ${a}.`, `The manifest states only the airline code ${b}; the AWB flight is ${a}.`) };
        return { status: CD_ST.BEDA };
      } });
  } else {
    tambah({ seksi: "ANGKUT", kunci: "sarana", label: tt("Nama Kapal", "Vessel Name"), kiri: A.kapal ? { v: A.kapal.v.nama, s: A.kapal.s } : null, kanan: M.sarana,
      banding: (a, b) => ({ status: cdKunciKapal(a) === cdKunciKapal(b) ? CD_ST.COCOK : CD_ST.BEDA }) });
    tambah({ seksi: "ANGKUT", kunci: "voyage", label: "Voyage", kiri: A.kapal ? { v: A.kapal.v.voyage, s: A.kapal.s } : null, kanan: M.voyage,
      banding: (a, b) => (cdKunciVoy(a) === cdKunciVoy(b) ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA, catatan: tt("Voyage manifes berbeda dengan B/L.", "The manifest voyage differs from the B/L.") }) });
  }
  if (M.motherVessel && M.sarana && cdKunciKapal(M.motherVessel.v.nama) !== cdKunciKapal(M.sarana.v)) {
    tambah({ seksi: "INFO", kunci: "motherVessel", label: "Mother Vessel", kiri: null, kanan: { v: cdTampilKapal(M.motherVessel.v), s: M.motherVessel.s }, bisaUbah: false, kosongKiri: tt("Hanya di manifes.", "Only on the manifest.") });
  }
  const tglAngkut = awb ? (A.penerbangan && A.penerbangan.v.iso ? { v: A.penerbangan.v.iso, s: A.penerbangan.s } : A.tanggal) : A.tanggalOnBoard;
  tambah({ seksi: "ANGKUT", kunci: "tanggalTiba", label: M.arah && M.arah.v === "OUTWARD" ? tt("Tanggal Berangkat", "Departure Date") : tt("Tanggal Tiba / Berangkat", "Arrival / Departure Date"), kiri: tglAngkut, kanan: M.tanggalTiba, urai: cdUraiTanggal, tampil: cdTgl, kananWajib: false,
    banding: (a, b) => (a === b ? { status: CD_ST.COCOK } : M.arah && M.arah.v === "INWARD" && b > a ? { status: CD_ST.NA, catatan: tt("Manifes inward mencatat tanggal TIBA; dokumen angkut tanggal berangkat. Hanya informasi.", "An inward manifest records the ARRIVAL date; the transport document the departure date. Information only.") } : { status: CD_ST.KONFIRMASI, catatan: tt("Tanggal manifes berbeda dengan tanggal di dokumen angkut.", "The manifest date differs from the transport document date.") }) });
  tambah({ seksi: "ANGKUT", kunci: "pelAsal", label: tt("Pelabuhan Asal", "Port of Origin"), kiri: asalA, kanan: M.pelAsal, urai: (v) => cdTempat(v, moda), tampil: cdTampilTempat, banding: CD_BANDING.tempat });
  if (M.jamTiba) tambah({ seksi: "INFO", kunci: "jamTiba", label: tt("Jam Tiba / Berangkat", "Arrival / Departure Time"), kiri: null, kanan: M.jamTiba, bisaUbah: false, kosongKiri: tt("Hanya di manifes.", "Only on the manifest.") });
  if (M.pelTransit) tambah({ seksi: "INFO", kunci: "pelTransit", label: tt("Pelabuhan Transit", "Transit Port"), kiri: null, kanan: M.pelTransit, bisaUbah: false, tampil: cdTampilTempat, kosongKiri: tt("Hanya di manifes.", "Only on the manifest.") });
  tambah({ seksi: "ANGKUT", kunci: "pelBongkar", label: tt("Pelabuhan Bongkar", "Port of Discharge"), kiri: tujuanA, kanan: M.pelBongkar, urai: (v) => cdTempat(v, moda), tampil: cdTampilTempat, banding: CD_BANDING.tempat });
  tambah({ seksi: "ANGKUT", kunci: "pelAkhir", label: tt("Pelabuhan Akhir", "Final Port"), kiri: (!awb && (A.tempatSerah || A.tujuanAkhir)) || tujuanA, kanan: M.pelAkhir, urai: (v) => cdTempat(v, moda), tampil: cdTampilTempat, banding: CD_BANDING.tempat, kananWajib: false });
  if (M.pelTransit && M.pelAsal && M.pelBongkar && ![M.pelAsal.v.kode, M.pelBongkar.v.kode].includes(M.pelTransit.v.kode)) {
    tambah({ seksi: "INFO", kunci: "pelTransit", label: tt("Pelabuhan Transit", "Transit Port"), kiri: null, kanan: { v: cdTampilTempat(M.pelTransit.v), s: M.pelTransit.s }, bisaUbah: false, kosongKiri: tt(`Transit tidak tercantum di ${namaAcuan}.`, `No transit is stated on the ${namaAcuan}.`) });
  }

  // PIHAK
  [["shipper", "Shipper"], ["consignee", "Consignee"]].forEach(([k, label]) => {
    const pa = A[k] && A[k].v;
    const pm = M[k] && M[k].v;
    tambah({ seksi: "PIHAK", kunci: k, label, kiri: { v: pa && cdBagiNama(pa.nama).utama, s: A[k] && A[k].s }, kanan: { v: pm && pm.nama, s: M[k] && M[k].s }, banding: CD_BANDING.nama,
      catatan: pa && cdBagiNama(pa.nama).atasNama ? tt(`${namaAcuan}: atas nama (${cdBagiNama(pa.nama).kata}) ${cdAkhir(cdBagiNama(pa.nama).atasNama)}.`, `${namaAcuan}: on behalf of (${cdBagiNama(pa.nama).kata}) ${cdAkhir(cdBagiNama(pa.nama).atasNama)}.`) : "" });
    // B/L "PT A O/B B": alamat yang tercetak milik B, sedangkan manifes memakai
    // alamat A. Dengan CIPL, alamat A di CIPL yang jadi acuan; tanpa CIPL, konfirmasi.
    let kiriAlamat = { v: pa && pa.alamat, s: A[k] && A[k].s };
    let bandingAlamat = CD_BANDING.alamat;
    let catAlamat = "";
    const bagiNama = pa ? cdBagiNama(pa.nama) : null;
    const rAlamat = pa && pm && pa.alamat && pm.alamat ? cdSamaAlamat(pa.alamat, pm.alamat) : null;
    if (bagiNama && bagiNama.atasNama && rAlamat && rAlamat.status === CD_ST.BEDA) {
      const pc = k === "shipper" ? C && C.shipper : C && C.consignee;
      if (pc && pc.alamat && cdSamaNama(pc.nama, bagiNama.utama) === CD_ST.COCOK) {
        kiriAlamat = { v: pc.alamat, s: k === "shipper" ? C.sShipper : C.sConsignee };
        catAlamat = tt(`${namaAcuan} mencetak alamat pihak atas nama (${bagiNama.kata}) ${bagiNama.atasNama}; alamat manifes dibandingkan dengan alamat ${pc.nama} di CIPL.`, `The ${namaAcuan} prints the address of the party shipped on behalf of (${bagiNama.kata}) ${bagiNama.atasNama}; the manifest address is compared with the address of ${pc.nama} on the CIPL.`);
      } else {
        bandingAlamat = () => ({ status: CD_ST.KONFIRMASI, catatan: tt(`${namaAcuan} menulis ${label.toLowerCase()} atas nama (${bagiNama.kata}) ${bagiNama.atasNama}; alamat di ${namaAcuan} kemungkinan milik ${bagiNama.atasNama}, manifes memakai alamat ${cdAkhir(bagiNama.utama)}. Muat CIPL untuk memastikan.`, `The ${namaAcuan} names the ${label.toLowerCase()} on behalf of (${bagiNama.kata}) ${bagiNama.atasNama}; its address is probably that of ${bagiNama.atasNama}, while the manifest uses the address of ${cdAkhir(bagiNama.utama)}. Load the CIPL to make sure.`) });
      }
    }
    tambah({ seksi: "PIHAK", kunci: `${k}Alamat`, label: tt(`Alamat ${label}`, `${label} Address`), kiri: kiriAlamat, kanan: { v: pm && pm.alamat, s: M[k] && M[k].s }, banding: bandingAlamat, kananWajib: false, catatan: catAlamat });
    // TAX ID: dari dokumen angkut; bila tidak tercantum, dari CIPL (pihak yang namanya sama)
    let taxA = pa && pa.taxId ? { v: pa.taxId, s: A[k] && A[k].s } : null;
    if (!taxA && C) {
      const pc = k === "shipper" ? C.shipper : C.consignee;
      const tc = k === "shipper" ? C.taxShipper : C.taxConsignee;
      if (tc && pc && pm && cdSamaNama(pc.nama, pm.nama) === CD_ST.COCOK) taxA = { v: tc, s: k === "shipper" ? C.sShipper : C.sConsignee };
    }
    if (taxA || (pm && pm.npwp)) {
      tambah({ seksi: "PIHAK", kunci: `${k}Npwp`, label: tt(`NPWP / TAX ID ${label}`, `${label} Tax ID`), kiri: taxA, kanan: { v: pm && pm.npwp, s: M[k] && M[k].s }, kananWajib: false,
        banding: (a, b) => ({ status: (EximEngine.taxIdEquivalent ? EximEngine.taxIdEquivalent(cdHsDigit(a), cdHsDigit(b)) : cdHsDigit(a) === cdHsDigit(b)) ? CD_ST.COCOK : CD_ST.BEDA }),
        kosongKiri: tt(`TAX ID tidak tercantum di ${namaAcuan}${C ? " maupun CIPL" : ""}.`, `No tax ID on the ${namaAcuan}${C ? " or the CIPL" : ""}.`) });
    }
  });
  const na = A.notify && A.notify.v;
  const nm = M.notify && M.notify.v;
  tambah({ seksi: "PIHAK", kunci: "notify", label: "Notify Party", kiri: { v: na && na.nama, s: A.notify && A.notify.s }, kanan: { v: nm && nm.nama, s: M.notify && M.notify.s }, kananWajib: false,
    banding: (a, b) => (/SAME\s+AS/i.test(a) && /SAME\s+AS/i.test(b) ? { status: CD_ST.COCOK } : CD_BANDING.nama(a, b)) });

  // KEMASAN & BERAT
  const marksA = A.marks ? A.marks.v : [];
  const marksM = M.marks ? M.marks.v : M.kemasan ? [] : null;
  tambah({ seksi: "KEMASAN", kunci: "marks", label: tt("Merek Kemasan (Marks)", "Shipping Marks"), kiri: { v: marksA.length ? marksA : null, s: A.marks && A.marks.s }, kanan: { v: marksM && marksM.length ? marksM : null, s: M.marks ? M.marks.s : M.kemasan && M.kemasan.s }, bisaUbah: false, tampil: (v) => v.join(" / "),
    status: (a, b, adaA, adaB) => (!adaA && !adaB ? { status: CD_ST.NA, catatan: tt("Tidak ada merek kemasan di kedua dokumen (N/M).", "No shipping marks on either document (N/M).") } : adaA !== adaB ? { status: CD_ST.KONFIRMASI, catatan: adaA ? tt(`${namaAcuan} mencantumkan merek kemasan, manifes tidak (N/M).`, `The ${namaAcuan} states shipping marks, the manifest does not (N/M).`) : tt(`Manifes mencantumkan merek kemasan, ${namaAcuan} tidak.`, `The manifest states shipping marks, the ${namaAcuan} does not.`) } : null),
    banding: (a, b) => {
      const r = cdCariBarang(a.join(" "), b);
      return r.rasio >= 0.8 ? { status: CD_ST.COCOK } : r.rasio >= 0.5 ? { status: CD_ST.KONFIRMASI, catatan: tt(`${Math.round(r.rasio * 100)}% isi merek sama.`, `${Math.round(r.rasio * 100)}% of the marks match.`) } : { status: CD_ST.BEDA, catatan: tt("Merek kemasan manifes berbeda dengan dokumen angkut.", "The manifest marks differ from the transport document.") };
    } });
  const kemasA = awb ? (A.koli ? { v: { jumlah: A.koli.v, kode: "", nama: "" }, s: A.koli.s } : null) : A.kemasan;
  tambah({ seksi: "KEMASAN", kunci: "jumlahKemasan", label: tt("Jumlah Kemasan", "Number of Packages"), kiri: kemasA ? { v: kemasA.v.jumlah, s: kemasA.s } : null, kanan: M.kemasan ? { v: M.kemasan.v.jumlah, s: M.kemasan.s } : null, urai: cdUraiAngka, angka: true, tampil: (v) => cdAngkaTeks(v, 0), banding: CD_BANDING.angka(0),
    catatan: M.kemasan && M.kemasan.v.total != null && M.kemasan.v.total !== M.kemasan.v.jumlah ? tt(`Manifes: ${M.kemasan.v.jumlah} dari total ${M.kemasan.v.total} (partial).`, `Manifest: ${M.kemasan.v.jumlah} of ${M.kemasan.v.total} in total (partial).`) : "" });
  tambah({ seksi: "KEMASAN", kunci: "jenisKemasan", label: tt("Jenis Kemasan", "Package Type"), kiri: kemasA && kemasA.v.kode ? { v: kemasA.v.kode, s: kemasA.s } : null, kanan: M.kemasan ? { v: M.kemasan.v.kode, s: M.kemasan.s } : null, tampil: (v) => `${v}${(DK_KEMASAN.find((x) => x[1] === v) || [])[2] ? ` (${(DK_KEMASAN.find((x) => x[1] === v) || [])[2]})` : ""}`,
    status: (a, b, adaA, adaB) => (!adaA && adaB ? { status: CD_ST.KONFIRMASI, catatan: awb ? tt("AWB tidak mencantumkan jenis kemasan; pastikan jenis di manifes benar.", "The AWB states no package type; make sure the manifest type is right.") : tt(`Jenis kemasan tidak terbaca dari ${namaAcuan}.`, `The package type was not read from the ${namaAcuan}.`) } : null),
    banding: (a, b) => ({ status: cdAlnum(a) === cdAlnum(b) ? CD_ST.COCOK : CD_ST.BEDA }) });
  tambah({ seksi: "KEMASAN", kunci: "bruto", label: tt("Bruto (KG)", "Gross Weight (KG)"), kiri: A.bruto, kanan: M.bruto, urai: cdUraiAngka, angka: true, tampil: (v) => `${cdAngkaTeks(v, 4)} KG`, banding: CD_BANDING.angka(0.01) });
  tambah({ seksi: "KEMASAN", kunci: "volume", label: tt("Volume (M3)", "Volume (M3)"), kiri: A.volume, kanan: M.volume, urai: cdUraiAngka, angka: true, tampil: (v) => `${cdAngkaTeks(v, 4)} M3`, kananWajib: false,
    status: (a, b, adaA, adaB) => (!adaA && (!adaB || Number(b) === 0) ? { status: CD_ST.NA, catatan: awb ? tt("AWB tidak mencantumkan volume; manifes udara lazim 0.", "The AWB states no volume; an air manifest is usually 0.") : tt("Volume tidak tercantum.", "No volume stated.") } : null),
    banding: CD_BANDING.angka(0.001) });
  if (!awb) {
    const kontA = A.kontainer ? A.kontainer.v : [];
    const kontM = M.kontainer ? M.kontainer.v : [];
    const lcl = A.layanan && /CFS/.test(A.layanan.v);
    tambah({ seksi: "KEMASAN", kunci: "kontainer", label: tt("No. Peti Kemas", "Container No."), kiri: { v: kontA.length ? kontA.map((k) => k.no) : null, s: A.kontainer && A.kontainer.s }, kanan: { v: kontM.length ? kontM.map((k) => k.no) : null, s: M.kontainer && M.kontainer.s }, urai: (v) => String(v).toUpperCase().match(/[A-Z]{4}\d{7}/g) || [],
      status: (a, b, adaA, adaB) => (!adaA && adaB && lcl ? { status: CD_ST.NA, catatan: tt("B/L LCL (CFS/CFS) lazim tanpa nomor peti kemas; manifes mencatat peti kemas konsolidasinya.", "An LCL B/L (CFS/CFS) usually has no container number; the manifest records the consolidation container.") } : null),
      banding: CD_BANDING.nomor });
    const segelA = kontA.map((k) => k.segel).filter(Boolean);
    const segelM = kontM.map((k) => k.segel).filter(Boolean);
    if (segelA.length || segelM.length) tambah({ seksi: "KEMASAN", kunci: "segel", label: tt("No. Segel", "Seal No."), kiri: { v: segelA.length ? segelA : null, s: A.kontainer && A.kontainer.s }, kanan: { v: segelM.length ? segelM : null, s: M.kontainer && M.kontainer.s }, banding: CD_BANDING.nomor, kananWajib: false,
      status: (a, b, adaA, adaB) => (!adaA && adaB && lcl ? { status: CD_ST.NA, catatan: tt("Segel peti kemas konsolidasi (LCL).", "Seal of the consolidation container (LCL).") } : null) });
    if (kontM.length) {
      const muatanM = [...new Set(kontM.map((k) => [k.ukuran ? `${k.ukuran}'` : "", k.muatan].filter(Boolean).join(" ")).filter(Boolean))].join(", ");
      const muatanA = [A.kontainer && A.kontainer.v[0] && A.kontainer.v[0].ukuran ? `${A.kontainer.v[0].ukuran}'` : "", A.layanan ? (/CFS/.test(A.layanan.v) ? "LCL" : "FCL") : ""].filter(Boolean).join(" ");
      tambah({ seksi: "KEMASAN", kunci: "ukuranKontainer", label: tt("Ukuran & Jenis Muatan", "Size & Load Type"), kiri: { v: muatanA, s: A.layanan ? A.layanan.s : A.kontainer && A.kontainer.s }, kanan: { v: muatanM, s: M.kontainer.s }, bisaUbah: false, kananWajib: false,
        banding: (a, b) => {
          const ua = (/(\d{2})'/.exec(a) || [])[1];
          const ub = (/(\d{2})'/.exec(b) || [])[1];
          const ma = (/(FCL|LCL)/.exec(a) || [])[1];
          const mb = (/(FCL|LCL)/.exec(b) || [])[1];
          const beda = (ua && ub && ua !== ub) || (ma && mb && ma !== mb);
          if (beda) return { status: CD_ST.BEDA, catatan: ma && mb && ma !== mb ? tt(`Jenis muatan berbeda: ${namaAcuan} ${ma}, manifes ${mb}.`, `Different load type: ${namaAcuan} ${ma}, manifest ${mb}.`) : tt("Ukuran peti kemas berbeda.", "Different container size.") };
          if (ma && mb && ua && ub) return { status: CD_ST.COCOK };
          // LCL: B/L tidak menyebut peti kemas; ukurannya hanya ada di manifes (peti kemas konsolidasi)
          if (ma && mb && ma === "LCL" && !ua) return { status: CD_ST.COCOK, catatan: tt("Ukuran peti kemas konsolidasi hanya tercatat di manifes.", "The consolidation container size is recorded on the manifest only.") };
          return { status: CD_ST.KONFIRMASI, catatan: tt(`Tidak semua keterangan tercantum di ${namaAcuan}.`, `Not every detail is stated on the ${namaAcuan}.`) };
        } });
    }
  }

  // BARANG: HS 4 digit, uraian & invoice
  const acuanBarang = { barang: cdBarisJadiBarang(A.uraian ? A.uraian.v : []), };
  acuanBarang.barang.forEach((b) => (b.hs = ""));
  const hsA = A.hs ? cdDaftarHs(A.hs.v).map((x) => x.slice(0, 4)) : [];
  tambah({ seksi: "BARANG", kunci: "hs", label: tt("Pos Tarif (HS 4 Digit)", "Tariff Heading (HS 4-Digit)"), kiri: A.hs ? { v: [...new Set(hsA)], s: A.hs.s } : null, kanan: M.posTarif, urai: (v) => cdDaftarHs(v).map((x) => x.slice(0, 4)),
    banding: (a, b) => {
      const A4 = [...new Set([].concat(a).map((x) => cdHsDigit(x).slice(0, 4)))];
      const B4 = [...new Set([].concat(b).map((x) => cdHsDigit(x).slice(0, 4)))];
      const lebih = B4.filter((x) => !A4.includes(x));
      const kurang = A4.filter((x) => !B4.includes(x));
      if (!lebih.length && !kurang.length) return { status: CD_ST.COCOK };
      return { status: CD_ST.BEDA, catatan: [lebih.length ? tt(`Di manifes saja: ${lebih.join(", ")}.`, `Only on the manifest: ${lebih.join(", ")}.`) : "", kurang.length ? tt(`Di ${namaAcuan} saja: ${kurang.join(", ")}.`, `Only on the ${namaAcuan}: ${kurang.join(", ")}.`) : ""].filter(Boolean).join(" ") };
    },
    kosongKiri: tt(`${namaAcuan} tidak mencantumkan HS Code.`, `The ${namaAcuan} states no HS Code.`) });
  if (A.invoice || M.invoice) tambah({ seksi: "BARANG", kunci: "invoice", label: tt("No. Invoice di Uraian", "Invoice No. in Description"), kiri: A.invoice, kanan: M.invoice, banding: CD_BANDING.nomor, kananWajib: false, kosongKanan: tt("Manifes tidak mencantumkan nomor invoice.", "The manifest states no invoice number.") });
  const barisM = M.uraian ? M.uraian.v : [];
  let ketemu = 0;
  acuanBarang.barang.forEach((b, i) => {
    const r = cdCariBarang(b.nama, barisM);
    if (r.rasio != null && r.rasio >= 0.8) ketemu++;
    tambah({ seksi: "BARANG", kunci: `barang-${i + 1}`, label: tt(`Uraian ${i + 1}`, `Description ${i + 1}`), kiri: { v: b.nama, s: A.uraian.s }, kanan: barisM.length ? { v: r.rasio > 0 ? r.baris : "", s: M.uraian.s } : null, bisaUbah: false,
      status: () => {
        if (!barisM.length) return { status: CD_ST.KURANG, catatan: tt("Uraian barang manifes tidak terbaca.", "The manifest goods description was not read.") };
        if (r.rasio == null) return { status: CD_ST.NA, catatan: tt("Baris terlalu umum untuk dicari.", "The line is too generic to look up.") };
        const p = Math.round(r.rasio * 100);
        return r.rasio >= 0.8 ? { status: CD_ST.COCOK } : r.rasio >= 0.5 ? { status: CD_ST.KONFIRMASI, catatan: tt(`${p}% kata khasnya ditemukan.`, `${p}% of its key words found.`) } : { status: CD_ST.BEDA, catatan: tt(`Tidak ditemukan di uraian manifes (${p}% kata khas).`, `Not found in the manifest description (${p}% of key words).`) };
      } });
  });
  if (acuanBarang.barang.length) {
    const r = rows.find((x) => x.kunci === "hs");
    if (r) r.catatan = [r.catatan, tt(`${ketemu} dari ${acuanBarang.barang.length} baris uraian ${namaAcuan} ditemukan di manifes.`, `${ketemu} of ${acuanBarang.barang.length} ${namaAcuan} description lines found on the manifest.`)].filter(Boolean).join(" ");
  }
  return { rows, ringkas: cdRingkas(rows), namaAcuan, namaDok: tt("Manifes", "Manifest") };
}

/* Baris uraian dokumen angkut -> barang yang bisa dicari: baris lanjutan
   pendek ("S03", "(MEGA)") disambung ke baris sebelumnya; judul umum
   ("14 PACKAGES CONSIST OF", "TIRE MOLD") yang hanya satu-dua kata
   dilewati. */
function cdBarisJadiBarang(baris) {
  const hasil = [];
  (baris || []).forEach((b) => {
    const isi = cdTeks(b);
    if (!isi || /^(\d+\s+)?(PACKAGES?|CASES?|PKGS?)\s+CONSIST|^SAID TO CONTAIN|^HS[\s-]*CODE|^INV(OICE)?\b/i.test(isi)) return;
    // Baris lanjutan: pendek, diawali "(", atau tanpa kata (hanya ukuran / kode: "3.1*0.8*12(PD-144)", "MV 22 3.0*0.7*20")
    if (hasil.length && (isi.length <= 6 || /^\(/.test(isi) || !/[A-Z]{3,}/i.test(isi))) {
      hasil[hasil.length - 1] += " " + isi;
      return;
    }
    hasil.push(isi);
  });
  return hasil.filter((v) => cdKataBarang(v).length >= 2).map((nama, i) => ({ no: i + 1, nama }));
}

/* ---------------- 3. COO <- BL / AWB + CIPL ---------------- */
function cdCekCoo(ctx) {
  const K = (ctx.coo && ctx.coo.f) || {};
  const A = (ctx.angkut && ctx.angkut.f) || {};
  const C = cdAcuanCipl(ctx.cipl, ctx.ciplDetail) || { barang: [], invoice: [] };
  const awb = ctx.angkut && ctx.angkut.jenis === "AWB";
  const namaAngkut = ctx.angkut ? (awb ? "AWB" : "B/L") : "";
  Object.assign(ctx, { namaAcuan: [namaAngkut, ctx.cipl ? "CIPL" : ""].filter(Boolean).join(" + ") || "B/L + CIPL", namaDok: "COO" });
  const rows = [];
  const tambah = (d) => rows.push(cdBaris(ctx, d));
  const sC = (kotak) => ({ dok: "CIPL", kotak });
  const barangK = K.barang ? K.barang.v : [];

  // DOKUMEN
  if (K.form) tambah({ seksi: "INFO", kunci: "form", label: tt("Jenis Form", "Form Type"), kiri: null, kanan: { v: [K.form.v, K.perjanjian ? K.perjanjian.v : ""].filter(Boolean).join(" · "), s: K.form.s }, bisaUbah: false, kosongKiri: tt("Hanya di COO.", "Only on the COO.") });
  if (K.referensi || K.tanggal) tambah({ seksi: "INFO", kunci: "nomorCoo", label: tt("No. & Tanggal COO", "COO No. & Date"), kiri: null, kanan: { v: [K.referensi ? K.referensi.v : "", K.tanggal ? cdTgl(K.tanggal.v) : ""].filter(Boolean).join(" · "), s: (K.referensi || K.tanggal).s }, bisaUbah: false, kosongKiri: tt("Hanya di COO.", "Only on the COO.") });
  const invK = [...new Set(barangK.map((b) => b.invoice).filter(Boolean))];
  const invAcuan = C.invoice && C.invoice.length ? { v: C.invoice, s: sC("Invoice No.") } : A.invoice ? { v: A.invoice.v, s: A.invoice.s } : { v: C.invoice, s: sC("Invoice No.") };
  tambah({ seksi: "DOKUMEN", kunci: "invoice", label: tt("No. Invoice (Kotak 10)", "Invoice No. (Box 10)"), kiri: invAcuan, kanan: invK.length ? { v: invK, s: { dok: "COO", kotak: "10. Number and date of invoices" } } : null, banding: CD_BANDING.nomor });
  const tglK = [...new Set(barangK.map((b) => b.tglInvoice).filter(Boolean))];
  tambah({ seksi: "DOKUMEN", kunci: "tglInvoice", label: tt("Tanggal Invoice (Kotak 10)", "Invoice Date (Box 10)"), kiri: { v: C.tglInvoice, s: sC("Invoice Date") }, kanan: tglK.length ? { v: tglK.length === 1 ? tglK[0] : tglK.join(", "), s: { dok: "COO", kotak: "10. Number and date of invoices" } } : null, urai: cdUraiTanggal, tampil: (v) => String(v).split(", ").map(cdTgl).join(", "),
    banding: (a, b) => (String(b).split(", ").every((x) => x === a) ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA }) });

  // PIHAK
  const ek = K.eksportir && K.eksportir.v;
  const shipA = A.shipper && cdBagiNama(A.shipper.v.nama);
  tambah({ seksi: "PIHAK", kunci: "eksportir", label: tt("Eksportir (Kotak 1)", "Exporter (Box 1)"), kiri: { v: (C.shipper && C.shipper.nama) || (shipA && shipA.utama), s: C.shipper ? C.sShipper : A.shipper && A.shipper.s }, kanan: { v: ek && ek.nama, s: K.eksportir && K.eksportir.s }, banding: CD_BANDING.nama,
    catatan: shipA && C.shipper && cdSamaNama(shipA.utama, C.shipper.nama) === CD_ST.BEDA ? tt(`Shipper di ${namaAngkut}: ${cdAkhir(shipA.utama)}.`, `Shipper on the ${namaAngkut}: ${cdAkhir(shipA.utama)}.`) : "" });
  tambah({ seksi: "PIHAK", kunci: "eksportirAlamat", label: tt("Alamat Eksportir", "Exporter Address"), kiri: C.shipper && C.shipper.alamat ? { v: C.shipper.alamat, s: C.sShipper } : A.shipper && A.shipper.v.alamat ? { v: A.shipper.v.alamat, s: A.shipper.s } : { v: null, s: C.sShipper }, kanan: { v: ek && ek.alamat, s: K.eksportir && K.eksportir.s }, banding: CD_BANDING.alamat });
  if (C.taxShipper || (ek && ek.taxId)) tambah({ seksi: "PIHAK", kunci: "eksportirTax", label: tt("TAX ID Eksportir", "Exporter Tax ID"), kiri: { v: C.taxShipper, s: C.sShipper }, kanan: { v: ek && ek.taxId, s: K.eksportir && K.eksportir.s }, kananWajib: false,
    banding: (a, b) => ({ status: (EximEngine.taxIdEquivalent ? EximEngine.taxIdEquivalent(cdHsDigit(a), cdHsDigit(b)) : cdHsDigit(a) === cdHsDigit(b)) ? CD_ST.COCOK : CD_ST.BEDA }) });
  const ko = K.consignee && K.consignee.v;
  const consA = A.consignee && A.consignee.v;
  tambah({ seksi: "PIHAK", kunci: "consignee", label: tt("Consignee (Kotak 2)", "Consignee (Box 2)"), kiri: { v: (C.consignee && C.consignee.nama) || (consA && consA.nama), s: C.consignee ? C.sConsignee : A.consignee && A.consignee.s }, kanan: { v: ko && ko.nama, s: K.consignee && K.consignee.s }, banding: CD_BANDING.nama });
  tambah({ seksi: "PIHAK", kunci: "consigneeAlamat", label: tt("Alamat Consignee", "Consignee Address"), kiri: { v: (C.consignee && C.consignee.alamat) || (consA && consA.alamat), s: C.consignee ? C.sConsignee : A.consignee && A.consignee.s }, kanan: { v: ko && ko.alamat, s: K.consignee && K.consignee.s }, banding: CD_BANDING.alamat });
  const k13 = K.kotak13 ? K.kotak13.v : [];
  const tci = k13.some((x) => /Third Country Invoicing/i.test(x));
  const operator = K.pihakKetiga && K.pihakKetiga.v;
  tambah({ seksi: "PIHAK", kunci: "pihakKetiga", label: tt("Third Country Invoicing (Kotak 13)", "Third Country Invoicing (Box 13)"), kiri: { v: C.pihakKetiga ? `${tt("Ya", "Yes")} · ${C.penjual ? C.penjual.nama : ""}` : tt("Tidak", "No"), s: sC("Seller vs Shipper") }, kanan: { v: `${tci ? tt("Dicentang", "Ticked") : tt("Tidak Dicentang", "Not Ticked")}${operator ? ` · ${operator.nama}` : ""}`, s: K.kotak13 ? K.kotak13.s : { dok: "COO", kotak: "13." } }, bisaUbah: false,
    status: () => {
      if (!ctx.cipl) return { status: CD_ST.NA, catatan: tt("Butuh CIPL untuk menilai invoice pihak ketiga.", "A CIPL is needed to judge third-party invoicing.") };
      if (C.pihakKetiga && tci) {
        if (operator && C.penjual && cdSamaNama(operator.nama, C.penjual.nama) !== CD_ST.COCOK) return { status: CD_ST.BEDA, catatan: tt(`Operator pihak ketiga di COO (${operator.nama}) berbeda dengan Seller CIPL (${C.penjual.nama}).`, `The third-party operator on the COO (${operator.nama}) differs from the CIPL Seller (${C.penjual.nama}).`) };
        return { status: CD_ST.COCOK, catatan: tt("CIPL bertagihan pihak ketiga (Seller ≠ Shipper) dan kotak 13 dicentang.", "The CIPL is third-party invoiced (Seller ≠ Shipper) and box 13 is ticked.") };
      }
      if (C.pihakKetiga && !tci) return { status: CD_ST.BEDA, catatan: tt(`CIPL bertagihan pihak ketiga (Seller ${C.penjual ? C.penjual.nama : ""}), tetapi Third Country Invoicing di COO tidak dicentang.`, `The CIPL is third-party invoiced (Seller ${C.penjual ? C.penjual.nama : ""}), but Third Country Invoicing on the COO is not ticked.`) };
      if (!C.pihakKetiga && tci) return { status: CD_ST.KONFIRMASI, catatan: tt("Kotak 13 dicentang, padahal Seller CIPL sama dengan Shipper.", "Box 13 is ticked, but the CIPL Seller is the Shipper.") };
      return { status: CD_ST.COCOK, catatan: tt("Bukan tagihan pihak ketiga, kotak 13 tidak dicentang.", "Not third-party invoiced, box 13 not ticked.") };
    } });

  // PENGANGKUTAN
  const tglA = awb ? (A.penerbangan && A.penerbangan.v.iso ? { v: A.penerbangan.v.iso, s: A.penerbangan.s } : A.tanggal) : A.tanggalOnBoard || A.tanggalTerbit;
  tambah({ seksi: "ANGKUT", kunci: "berangkat", label: tt("Tanggal Berangkat (Kotak 3)", "Departure Date (Box 3)"), kiri: tglA || (C.etd ? { v: C.etd, s: sC("Departure Date") } : null), kanan: K.berangkat, urai: cdUraiTanggal, tampil: cdTgl,
    banding: (a, b) => (a === b ? { status: CD_ST.COCOK } : tglA ? CD_BANDING.tanggal(a, b) : { status: CD_ST.KONFIRMASI, catatan: tt("Dibandingkan dengan tanggal berangkat CIPL (perkiraan); periksa dengan B/L.", "Compared with the CIPL departure date (an estimate); check against the B/L.") }) });
  tambah({ seksi: "ANGKUT", kunci: "kapal", label: tt("Kapal / Pesawat (Kotak 3)", "Vessel / Aircraft (Box 3)"), kiri: awb ? (A.penerbangan ? { v: { nama: (A.maskapai && A.maskapai.v.nama) || "", voyage: A.penerbangan.v.no }, s: A.penerbangan.s } : null) : A.kapal || (C.kapal ? { v: cdKapal(C.kapal), s: sC("Vessel/Flight") } : null), kanan: K.kapal, urai: (v) => cdKapal(v), tampil: cdTampilKapal,
    banding: (a, b) => {
      const nama = cdKunciKapal(a.nama) === cdKunciKapal(b.nama) || (awb && cdKunciVoy(b.teks || b.nama || "").includes(cdKunciVoy(a.voyage)));
      const voy = !a.voyage || !b.voyage || cdKunciVoy(a.voyage) === cdKunciVoy(b.voyage);
      return nama && voy ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA, catatan: nama ? tt("Voyage berbeda.", "Different voyage.") : tt("Nama kapal berbeda.", "Different vessel name.") };
    } });
  const podA = awb ? A.tujuan : A.pod;
  tambah({ seksi: "ANGKUT", kunci: "pod", label: tt("Pelabuhan Bongkar (Kotak 3)", "Port of Discharge (Box 3)"), kiri: podA || (C.pod ? { v: cdTempat(C.pod), s: sC("Port of Discharge") } : null), kanan: K.pod, urai: (v) => cdTempat(v), tampil: cdTampilTempat, banding: CD_BANDING.tempat });
  const negaraHarap = (podA && podA.v.negara) || (C.tujuanAkhir && (cdTempat(C.tujuanAkhir) || {}).negara) || "";
  tambah({ seksi: "ANGKUT", kunci: "negaraTujuan", label: tt("Negara Tujuan (Importing Country)", "Importing Country"), kiri: negaraHarap ? { v: negaraHarap, s: podA ? podA.s : sC("Final Destination") } : null, kanan: K.negaraTujuan,
    tampil: (v) => (/^[A-Z]{2}$/.test(v) && typeof namaNegara === "function" ? `${namaNegara(v).toUpperCase()} (${v})` : v),
    banding: (a, b) => {
      const kb = /^[A-Z]{2}$/.test(b) ? b : typeof kodeNegara === "function" ? kodeNegara(b) : "";
      return { status: kb && kb === a ? CD_ST.COCOK : CD_ST.BEDA };
    } });
  if (C.negaraAsal || K.negaraAsal) tambah({ seksi: "ANGKUT", kunci: "negaraAsal", label: tt("Negara Asal Barang", "Country of Origin"), kiri: { v: C.negaraAsal, s: sC("Country of Origin") }, kanan: K.negaraAsal || K.diterbitkan,
    banding: (a, b) => {
      const ka = typeof kodeNegara === "function" ? kodeNegara(a) : a;
      const kb = typeof kodeNegara === "function" ? kodeNegara(b) : b;
      return { status: ka && kb && ka === kb ? CD_ST.COCOK : cdAlnum(a) === cdAlnum(b) ? CD_ST.COCOK : CD_ST.BEDA };
    } });

  // KEMASAN & BERAT
  const kemasA = awb ? (A.koli ? { v: { jumlah: A.koli.v }, s: A.koli.s } : null) : A.kemasan;
  tambah({ seksi: "KEMASAN", kunci: "jumlahKemasan", label: tt("Jumlah Kemasan (Kotak 7)", "Number of Packages (Box 7)"), kiri: kemasA ? { v: kemasA.v.jumlah, s: kemasA.s } : C.kemasan ? { v: C.kemasan.jumlah, s: sC("Total Packages") } : null, kanan: K.kemasan ? { v: K.kemasan.v.jumlah, s: K.kemasan.s } : null, urai: cdUraiAngka, angka: true, tampil: (v) => cdAngkaTeks(v, 0), banding: CD_BANDING.angka(0), kananWajib: false });
  if (K.kemasan && kemasA && kemasA.v.kode) tambah({ seksi: "KEMASAN", kunci: "jenisKemasan", label: tt("Jenis Kemasan", "Package Type"), kiri: { v: kemasA.v.nama || kemasA.v.kode, s: kemasA.s }, kanan: { v: K.kemasan.v.nama || K.kemasan.v.kode, s: K.kemasan.s },
    banding: (a, b) => ((dkJenisKemasan(a) || {}).kode === (dkJenisKemasan(b) || {}).kode ? { status: CD_ST.COCOK } : { status: CD_ST.KONFIRMASI, catatan: tt("Penyebutan jenis kemasan berbeda.", "The package type is worded differently.") }) });
  const brutoK = barangK.length && barangK.every((b) => b.bruto != null) ? Math.round(barangK.reduce((s, b) => s + b.bruto, 0) * 1000) / 1000 : null;
  tambah({ seksi: "KEMASAN", kunci: "bruto", label: tt("Total Berat Kotor (Kotak 9)", "Total Gross Weight (Box 9)"), kiri: A.bruto || (C.bruto != null ? { v: C.bruto, s: sC("Gross Wt. Total") } : null), kanan: brutoK != null ? { v: brutoK, s: { dok: "COO", kotak: tt("9. Jumlah GW Semua Barang", "9. Sum of All Items' GW") } } : null, urai: cdUraiAngka, angka: true, tampil: (v) => `${cdAngkaTeks(v)} KG`, banding: CD_BANDING.angka(0.01) });

  // BARANG: tiap barang COO dengan barang CIPL yang sama urutannya
  tambah({ seksi: "BARANG", kunci: "jumlahBarang", label: tt("Jumlah Barang", "Number of Items"), kiri: { v: C.barang.length || null, s: sC("Items") }, kanan: { v: barangK.length || null, s: { dok: "COO", kotak: "5. Item number" } }, bisaUbah: false, angka: true, banding: CD_BANDING.angka(0) });
  const hsAngkut = A.hs ? cdDaftarHs(A.hs.v) : [];
  barangK.forEach((b, i) => {
    const c = C.barang[i];
    const grup = `BARANG-${b.no}`;
    const label = (id, en) => tt(id, en);
    const r = c ? cdCariBarang(c.nama, [b.uraian]) : { rasio: null };
    tambah({ seksi: "BARANG", grup, kunci: `b${b.no}-uraian`, label: label("Uraian", "Description"), kiri: c ? { v: c.nama, s: sC(tt(`Barang ${c.no}`, `Item ${c.no}`)) } : null, kanan: { v: b.uraian, s: { dok: "COO", kotak: "7.", hal: b.hal } }, bisaUbah: false,
      kosongKiri: tt("Barang ini tidak ada di CIPL (urutan ke-" + (i + 1) + ").", "This item is not in the CIPL (position " + (i + 1) + ")."),
      status: (x, y, adaA) => (!adaA ? { status: ctx.cipl ? CD_ST.BEDA : CD_ST.NA, catatan: ctx.cipl ? tt(`CIPL hanya memuat ${C.barang.length} barang.`, `The CIPL has only ${C.barang.length} items.`) : tt("Butuh CIPL untuk membandingkan barang.", "A CIPL is needed to compare items.") } : null),
      banding: () => (r.rasio >= 0.8 ? { status: CD_ST.COCOK } : r.rasio >= 0.5 ? { status: CD_ST.KONFIRMASI, catatan: tt(`${Math.round(r.rasio * 100)}% kata khas sama.`, `${Math.round(r.rasio * 100)}% of key words match.`) } : { status: CD_ST.BEDA, catatan: tt("Uraian COO berbeda dengan barang CIPL di urutan yang sama.", "The COO description differs from the CIPL item in the same position.") }) });
    const qtyK = b.kemasan ? b.kemasan : /^\s*(\d[\d,.]*)\s+([A-Z]+)/i.exec(b.uraian) ? { jumlah: dkAngka(/^\s*(\d[\d,.]*)/.exec(b.uraian)[1]), nama: /^\s*\d[\d,.]*\s+([A-Z]+)/i.exec(b.uraian)[1].toUpperCase() } : null;
    if (c && qtyK) tambah({ seksi: "BARANG", grup, kunci: `b${b.no}-qty`, label: label("Jumlah", "Quantity"), kiri: { v: `${cdAngkaTeks(c.qty)} ${c.satuan || ""}`.trim(), s: sC(tt(`Barang ${c.no}`, `Item ${c.no}`)) }, kanan: { v: `${cdAngkaTeks(qtyK.jumlah)} ${qtyK.nama || qtyK.kode || ""}`.trim(), s: { dok: "COO", kotak: "7.", hal: b.hal } }, bisaUbah: false,
      banding: (x, y) => {
        const na = dkAngka(x);
        const nb = dkAngka(y);
        const ua = cdAlnum(x.replace(/^[\d.,\s]+/, "")).replace(/S$/, "");
        const ub = cdAlnum(y.replace(/^[\d.,\s]+/, "")).replace(/S$/, "");
        if (na !== nb) return { status: CD_ST.BEDA };
        return ua === ub || !ua || !ub ? { status: CD_ST.COCOK } : { status: CD_ST.KONFIRMASI, catatan: tt("Satuan ditulis berbeda.", "The unit is written differently.") };
      } });
    const hsAcuan = (c && c.hs) || (hsAngkut.length === 1 ? hsAngkut[0] : "");
    tambah({ seksi: "BARANG", grup, kunci: `b${b.no}-hs`, label: "HS Code", kiri: hsAcuan ? { v: hsAcuan, s: c && c.hs ? sC(tt(`Barang ${c.no}`, `Item ${c.no}`)) : A.hs.s } : null, kanan: b.hs ? { v: b.hs, s: { dok: "COO", kotak: "7.", hal: b.hal } } : null, urai: (v) => v, tampil: (v) => v, kananWajib: true,
      kosongKiri: tt("HS Code tidak tercantum di CIPL maupun B/L.", "No HS Code on the CIPL or the B/L."),
      banding: (x, y) => {
        const a = cdHsDigit(x);
        const bb = cdHsDigit(y);
        const n = Math.min(a.length, bb.length, 8);
        if (cdSamaHs(a, bb, n)) return { status: CD_ST.COCOK, catatan: tt(`Sama sampai ${n} digit.`, `Same up to ${n} digits.`) };
        if (cdSamaHs(a, bb, 6)) return { status: CD_ST.KONFIRMASI, catatan: tt("Sama sampai 6 digit (HS internasional); digit nasional negara tujuan bisa berbeda.", "Same up to 6 digits (international HS); the importing country's national digits may differ.") };
        return { status: CD_ST.BEDA };
      } });
    // Berat per barang: yang tercetak di PL (dibulatkan) bila ada -- itu yang disalin ke COO
    const brutoC = c ? (c.brutoTercetak != null ? c.brutoTercetak : c.bruto) : null;
    if (c && (brutoC != null || b.bruto != null)) tambah({ seksi: "BARANG", grup, kunci: `b${b.no}-bruto`, label: label("Berat Kotor (KG)", "Gross Weight (KG)"), kiri: { v: brutoC, s: sC(c.brutoTercetak != null && c.bruto != null && c.bruto !== c.brutoTercetak ? tt(`Barang ${c.no} · Tercetak (Tepatnya ${cdAngkaTeks(c.bruto, 2)})`, `Item ${c.no} · Printed (Exactly ${cdAngkaTeks(c.bruto, 2)})`) : tt(`Barang ${c.no}`, `Item ${c.no}`)) }, kanan: { v: b.bruto, s: { dok: "COO", kotak: "9.", hal: b.hal } }, urai: cdUraiAngka, angka: true, tampil: (v) => `${cdAngkaTeks(v)} KG`, banding: CD_BANDING.angka(0.5),
      kosongKiri: tt("Berat kotor per barang tidak tercantum di CIPL.", "No per-item gross weight on the CIPL.") });
    if (b.kriteria) tambah({ seksi: "BARANG", grup, kunci: `b${b.no}-kriteria`, label: label("Kriteria Asal (Kotak 8)", "Origin Criterion (Box 8)"), kiri: null, kanan: { v: b.kriteria, s: { dok: "COO", kotak: "8.", hal: b.hal } }, bisaUbah: false, kosongKiri: tt("Hanya di COO.", "Only on the COO.") });
  });
  return { rows, ringkas: cdRingkas(rows), namaAcuan: ctx.namaAcuan, namaDok: "COO" };
}

/* ---------------- 4. ASURANSI <- BL / AWB + CIPL ---------------- */
function cdCekAsuransi(ctx) {
  const P = (ctx.polis && ctx.polis.f) || {};
  const A = (ctx.angkut && ctx.angkut.f) || {};
  const C = cdAcuanCipl(ctx.cipl, ctx.ciplDetail) || { barang: [], invoice: [] };
  const awb = ctx.angkut && ctx.angkut.jenis === "AWB";
  const namaAngkut = ctx.angkut ? (awb ? "AWB" : "B/L") : "";
  const namaDok = tt("Polis Asuransi", "Insurance Policy");
  Object.assign(ctx, { namaAcuan: [namaAngkut, ctx.cipl ? "CIPL" : ""].filter(Boolean).join(" + ") || "B/L + CIPL", namaDok });
  const rows = [];
  const tambah = (d) => rows.push(cdBaris(ctx, d));
  const sC = (kotak) => ({ dok: "CIPL", kotak });

  // DOKUMEN
  tambah({ seksi: "DOKUMEN", kunci: "invoice", label: tt("No. Invoice", "Invoice No."), kiri: { v: C.invoice, s: sC("Invoice No.") }, kanan: P.invoice, banding: CD_BANDING.nomor });
  tambah({ seksi: "DOKUMEN", kunci: "nomorAngkut", label: awb ? tt("No. AWB", "AWB No.") : tt("No. B/L", "B/L No."), kiri: A.nomor, kanan: P.nomorAngkut, banding: CD_BANDING.nomor, kananWajib: false });
  if (P.polis) tambah({ seksi: "INFO", kunci: "polis", label: tt("No. Polis", "Policy No."), kiri: null, kanan: { v: [P.polis.v, P.penanggung ? P.penanggung.v : ""].filter(Boolean).join(" · "), s: P.polis.s }, bisaUbah: false, kosongKiri: tt("Hanya di polis.", "Only on the policy.") });

  // PIHAK: tertanggung -- CIF/CIP diasuransikan penjual (shipper), selain itu pembeli
  const tg = P.tertanggung && P.tertanggung.v;
  const olehPenjual = CD_TERM_PREPAID.test(C.incoterm) && /^(CIF|CIP)$/.test(C.incoterm);
  const harap = olehPenjual ? C.shipper : C.consignee || C.shipper;
  tambah({ seksi: "PIHAK", kunci: "tertanggung", label: tt("Tertanggung", "Assured"), kiri: { v: harap && harap.nama, s: olehPenjual ? C.sShipper : C.sConsignee }, kanan: { v: tg && tg.nama, s: P.tertanggung && P.tertanggung.s },
    banding: (a, b) => {
      const bagi = cdBagiNama(b);
      if (cdSamaNama(a, bagi.utama) === CD_ST.COCOK) return { status: CD_ST.COCOK };
      if (bagi.atasNama && cdSamaNama(a, bagi.atasNama) === CD_ST.COCOK) return { status: CD_ST.COCOK, catatan: tt(`${bagi.utama} atas nama (${bagi.kata}) ${cdAkhir(bagi.atasNama)}.`, `${bagi.utama} on behalf of (${bagi.kata}) ${cdAkhir(bagi.atasNama)}.`) };
      const lain = olehPenjual ? C.consignee : C.shipper;
      if (lain && (cdSamaNama(lain.nama, bagi.utama) === CD_ST.COCOK || (bagi.atasNama && cdSamaNama(lain.nama, bagi.atasNama) === CD_ST.COCOK))) return { status: CD_ST.KONFIRMASI, catatan: tt(`Tertanggungnya ${olehPenjual ? "pembeli" : "penjual"}; dengan incoterm ${C.incoterm || "-"} lazimnya ${olehPenjual ? "penjual" : "pembeli"}.`, `The assured is the ${olehPenjual ? "buyer" : "seller"}; with incoterm ${C.incoterm || "-"} it is usually the ${olehPenjual ? "seller" : "buyer"}.`) };
      return CD_BANDING.nama(a, bagi.atasNama || bagi.utama);
    },
    catatan: C.incoterm ? tt(`Incoterm ${C.incoterm}: asuransi lazimnya diurus ${olehPenjual ? "penjual / shipper" : "pembeli / consignee"}.`, `Incoterm ${C.incoterm}: insurance is usually arranged by the ${olehPenjual ? "seller / shipper" : "buyer / consignee"}.`) : "" });
  tambah({ seksi: "PIHAK", kunci: "tertanggungAlamat", label: tt("Alamat Tertanggung", "Assured Address"), kiri: { v: harap && harap.alamat, s: olehPenjual ? C.sShipper : C.sConsignee }, kanan: { v: tg && tg.alamat, s: P.tertanggung && P.tertanggung.s }, banding: CD_BANDING.alamat, kananWajib: false });

  // NILAI
  tambah({ seksi: "NILAI", kunci: "mataUang", label: tt("Mata Uang", "Currency"), kiri: { v: C.mataUang, s: sC("Currency") }, kanan: P.nilai ? { v: P.nilai.v.mataUang, s: P.nilai.s } : null, banding: CD_BANDING.kode });
  const nilaiHarap = C.nilai != null ? Math.round(C.nilai * 1.1 * 100) / 100 : null;
  tambah({ seksi: "NILAI", kunci: "nilai", label: tt("Nilai Pertanggungan", "Amount Insured"), kiri: { v: nilaiHarap, s: sC(tt(`110% × Nilai Invoice ${cdAngkaTeks(C.nilai, 2)}`, `110% × Invoice Value ${cdAngkaTeks(C.nilai, 2)}`)) }, kanan: P.nilai ? { v: P.nilai.v.jumlah, s: P.nilai.s } : null, urai: cdUraiAngka, angka: true, tampil: (v) => `${(P.nilai && P.nilai.v.mataUang) || C.mataUang || ""} ${cdAngkaTeks(v, 2)}`.trim(),
    banding: (a, b) => {
      const d = Math.round((a - b) * 100) / 100;
      if (Math.abs(d) <= 0.05) return { status: CD_ST.COCOK, selisih: d, catatan: tt("Sama dengan 110% nilai invoice CIPL (CIF + 10%, kebiasaan ICC).", "Equals 110% of the CIPL invoice value (CIF + 10%, ICC practice).") };
      const persen = C.nilai ? Math.round((b / C.nilai) * 1000) / 10 : null;
      if (persen != null && persen < 100) return { status: CD_ST.BEDA, selisih: d, catatan: tt(`Hanya ${persen}% nilai invoice — di bawah nilai barang (underinsured).`, `Only ${persen}% of the invoice value — below the goods value (underinsured).`) };
      return { status: CD_ST.KONFIRMASI, selisih: d, catatan: tt(`${persen}% dari nilai invoice CIPL; lazimnya 110%.`, `${persen}% of the CIPL invoice value; usually 110%.`) };
    } });

  // PENGANGKUTAN
  if (!awb) tambah({ seksi: "ANGKUT", kunci: "kapal", label: tt("Kapal / Voyage", "Vessel / Voyage"), kiri: A.kapal, kanan: P.kapal, urai: (v) => cdKapal(v), tampil: cdTampilKapal,
    banding: (a, b) => {
      const nama = cdKunciKapal(a.nama) === cdKunciKapal(b.nama);
      const voy = !a.voyage || !b.voyage || cdKunciVoy(a.voyage) === cdKunciVoy(b.voyage);
      return nama && voy ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA, catatan: nama ? tt("Voyage berbeda.", "Different voyage.") : tt("Nama kapal berbeda.", "Different vessel name.") };
    } });
  else tambah({ seksi: "ANGKUT", kunci: "kapal", label: tt("Pesawat / Penerbangan", "Aircraft / Flight"), kiri: A.penerbangan ? { v: A.penerbangan.v.no, s: A.penerbangan.s } : null, kanan: P.kapal ? { v: P.kapal.v.teks || P.kapal.v.nama, s: P.kapal.s } : null,
    banding: (a, b) => ({ status: cdAlnum(b).includes(cdKunciVoy(a)) || cdKunciVoy(b) === cdKunciVoy(a) ? CD_ST.COCOK : CD_ST.KONFIRMASI }) });
  const tglA = awb ? (A.penerbangan && A.penerbangan.v.iso ? { v: A.penerbangan.v.iso, s: A.penerbangan.s } : A.tanggal) : A.tanggalOnBoard || A.tanggalTerbit;
  tambah({ seksi: "ANGKUT", kunci: "berangkat", label: tt("Berangkat Pada / Sekitar", "Sailing on or About"), kiri: tglA, kanan: P.berangkat, urai: cdUraiTanggal, tampil: cdTgl,
    banding: (a, b) => (a === b ? { status: CD_ST.COCOK } : { status: CD_ST.KONFIRMASI, catatan: tt(`Polis "on or about"; selisih ${Math.round(Math.abs(new Date(a) - new Date(b)) / 864e5)} hari dari tanggal dokumen angkut.`, `The policy says "on or about"; ${Math.round(Math.abs(new Date(a) - new Date(b)) / 864e5)} days from the transport document date.`) }) });
  const moda = awb ? "udara" : "laut";
  tambah({ seksi: "ANGKUT", kunci: "dari", label: tt("Dari (At and From)", "At and From"), kiri: awb ? A.asal : A.pol, kanan: P.dari, urai: (v) => cdTempat(v, moda), tampil: cdTampilTempat, banding: CD_BANDING.tempat });
  tambah({ seksi: "ANGKUT", kunci: "ke", label: tt("Tujuan (Voyage To)", "Voyage To"), kiri: awb ? A.tujuan : A.pod, kanan: P.ke, urai: (v) => cdTempat(v, moda), tampil: cdTampilTempat, banding: CD_BANDING.tempat });
  if (P.lanjut) tambah({ seksi: "ANGKUT", kunci: "lanjut", label: tt("Lanjut Ke (Thence To)", "Thence To"), kiri: (!awb && (A.tempatSerah || A.tujuanAkhir)) || (C.tujuanAkhir ? { v: cdTempat(C.tujuanAkhir, moda), s: sC("Final Destination") } : null), kanan: P.lanjut, urai: (v) => cdTempat(v, moda), tampil: cdTampilTempat, banding: CD_BANDING.tempat, kananWajib: false });

  // KEMASAN & BERAT
  const kemasA = awb ? (A.koli ? { v: { jumlah: A.koli.v }, s: A.koli.s } : null) : A.kemasan;
  tambah({ seksi: "KEMASAN", kunci: "jumlahKemasan", label: tt("Jumlah Kemasan (QTY)", "Number of Packages (QTY)"), kiri: kemasA ? { v: kemasA.v.jumlah, s: kemasA.s } : C.kemasan ? { v: C.kemasan.jumlah, s: sC("Total Packages") } : null, kanan: P.kemasan ? { v: P.kemasan.v.jumlah, s: P.kemasan.s } : null, urai: cdUraiAngka, angka: true, tampil: (v) => cdAngkaTeks(v, 0), banding: CD_BANDING.angka(0), kananWajib: false });
  tambah({ seksi: "KEMASAN", kunci: "bruto", label: tt("Berat Kotor / G.W (KG)", "Gross Weight / G.W (KG)"), kiri: A.bruto || (C.bruto != null ? { v: C.bruto, s: sC("Gross Wt. Total") } : null), kanan: P.bruto, urai: cdUraiAngka, angka: true, tampil: (v) => `${cdAngkaTeks(v)} KG`, banding: CD_BANDING.angka(0.01), kananWajib: false });
  tambah({ seksi: "KEMASAN", kunci: "neto", label: tt("Berat Bersih / N.W (KG)", "Net Weight / N.W (KG)"), kiri: A.neto || (C.neto != null ? { v: C.neto, s: sC("Net Wt. Total") } : null), kanan: P.neto, urai: cdUraiAngka, angka: true, tampil: (v) => `${cdAngkaTeks(v)} KG`, banding: CD_BANDING.angka(0.01), kananWajib: false });
  tambah({ seksi: "KEMASAN", kunci: "volume", label: tt("Volume / MEAS (CBM)", "Measurement / MEAS (CBM)"), kiri: A.volume || (C.volume != null ? { v: C.volume, s: sC("Dimension") } : null), kanan: P.volume, urai: cdUraiAngka, angka: true, tampil: (v) => `${cdAngkaTeks(v)} CBM`, banding: CD_BANDING.angka(0.001), kananWajib: false });

  // BARANG
  const acuan = C.barang && C.barang.length ? C : { barang: cdBarisJadiBarang(A.uraian ? A.uraian.v : []) };
  const adaHsCipl = (C.barang || []).some((b) => b.hs && b.hs.length >= 4);
  cdBarisBarang(ctx, rows, Object.assign({}, acuan, { barang: (acuan.barang || []).map((b) => Object.assign({}, b, { hs: b.hs || "" })) }), { hs: P.hs, uraian: P.uraian }, namaDok, { acuan: C.barang && C.barang.length ? "CIPL" : namaAngkut, hsCadangan: A.hs });
  // HS polis vs HS B/L (yang biasanya sama persis), bila acuannya HS CIPL
  if (adaHsCipl && A.hs && P.hs) {
    const r = rows.find((x) => x.kunci === "hs");
    const hsA = cdDaftarHs(A.hs.v);
    const hsP = cdDaftarHs(P.hs.v);
    const sama = hsP.every((x) => hsA.some((y) => cdSamaHs(x, y)));
    if (r && r.status !== CD_ST.BEDA) r.catatan = [r.catatan, sama ? tt(`Sama dengan HS di ${namaAngkut}.`, `Same as the HS on the ${namaAngkut}.`) : tt(`Berbeda dengan HS di ${namaAngkut} (${hsA.join(", ")}).`, `Differs from the HS on the ${namaAngkut} (${hsA.join(", ")}).`)].join(" ");
  }
  if (P.klausul) tambah({ seksi: "INFO", kunci: "klausul", label: tt("Klausul / Ketentuan", "Clauses / Conditions"), kiri: null, kanan: { v: P.klausul.v.filter((x) => /CARGO CLAUSES|WAR|STRIKES/i.test(x)).map((x) => x.replace(/^[A-Z]{3}\d{3}\s+/, "")), s: P.klausul.s }, bisaUbah: false,
    status: () => {
      const icc = P.klausul.v.find((x) => /CARGO CLAUSES\s*\(([ABC])\)/i.test(x));
      return { status: CD_ST.NA, catatan: icc ? tt(`Jaminan ICC (${/\(([ABC])\)/.exec(icc)[1]})${/\(A\)/.test(icc) ? " — all risks" : ""}.`, `ICC (${/\(([ABC])\)/.exec(icc)[1]}) cover${/\(A\)/.test(icc) ? " — all risks" : ""}.`) : "" };
    } });
  return { rows, ringkas: cdRingkas(rows), namaAcuan: ctx.namaAcuan, namaDok };
}
