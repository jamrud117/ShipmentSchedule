"use strict";

/* ==================================================================
   MEMBACA BERKAS WORD (.doc & .docx) DI PERAMBAN

   Dipakai Cek ISPM & Cek Fumigasi (import/dok-fumigasi.js): draft
   sertifikatnya dikirim sebagai Word atau Excel. Berkas tidak diunggah;
   wadahnya (CFB untuk .doc, ZIP untuk .docx) dibuka XLSX.CFB dari
   SheetJS, pustaka yang juga membaca berkas Excel.

   Yang diambil bukan hanya teksnya tetapi juga SUSUNANNYA, karena isian
   formulir dikenali dari letaknya terhadap labelnya. Hasil bacaWord:
     [{ tabel, sel: [{ teks, x0, x1, dari }] }, ...]
   Satu baris tabel = satu baris dengan beberapa sel (tabel = penanda
   tabelnya; dari = sel di atasnya bila digabung ke bawah); satu paragraf =
   satu baris yang selnya dipisah tab atau deretan spasi. Letaknya dalam twip.

     .doc   Word 97-2003: teks dari piece table, batas baris & lebar sel
            tabel dari PAPX, teks tersembunyi, huruf naik, simbol & kotak
            centang formulir dari CHPX.
     .docx  word/document.xml, lalu kop & kaki halamannya.

   Kotak centang ditulis sebagai ☒ / ☐, baik kotak formulir maupun simbol
   Wingdings. Kode field (HYPERLINK, PAGE), teks tersembunyi & teks yang
   dihapus lewat Track Changes tidak ikut.
================================================================== */

const BW_KOSONG = "\u2610";
const BW_CENTANG = "\u2612";
/* Huruf Wingdings yang lazim dipakai sebagai kotak centang: persegi kosong,
   persegi bersilang / bercentang, dan tanda centang lepas */
const BW_SIMBOL = { 0x6f: BW_KOSONG, 0x70: BW_KOSONG, 0x71: BW_KOSONG, 0x72: BW_KOSONG, 0xa8: BW_KOSONG, 0x78: BW_CENTANG, 0xfc: BW_CENTANG, 0xfd: BW_CENTANG, 0xfe: BW_CENTANG };
const bwSimbol = (kode) => BW_SIMBOL[kode & 0xff] || "";
// Huruf naik "0" / "o" di depan C / F adalah tanda derajat ("25⁰C" diketik dengan nol yang dinaikkan)
const bwNaik = (teks) => teks.replace(/[0oO]/g, "\u00b0");
const BW_LEBAR_HURUF = 105; // perkiraan lebar satu huruf 11 pt, dalam twip
const BW_TAB = 720; // jarak tab bawaan Word

/* Satu paragraf di luar tabel -> baris-baris bersel. Tab dan deretan spasi
   memisahkan sel, karena begitulah formulir tanpa tabel diratakan. */
function bwParagraf(teks, inden) {
  return teks.split("\n").map((isi, i) => {
    const sel = [];
    let x = i ? 0 : inden || 0;
    isi.split(/(\t|[ \u00a0]{3,})/).forEach((b) => {
      if (b === "\t") x = (Math.floor(x / BW_TAB + 0.02) + 1) * BW_TAB;
      else if (!b.trim()) x += b.length * 55;
      else {
        sel.push({ teks: b.trim(), x0: x, x1: x + b.length * BW_LEBAR_HURUF });
        x += b.length * BW_LEBAR_HURUF;
      }
    });
    return { sel };
  });
}

/* Berkas .doc / .docx (ArrayBuffer) -> baris bersel */
function bacaWord(buf) {
  let wadah;
  try {
    wadah = XLSX.CFB.read(new Uint8Array(buf), { type: "array" });
  } catch (e) {
    throw galatWord(e);
  }
  const isi = (jalur) => {
    const f = XLSX.CFB.find(wadah, jalur);
    return f && f.content && f.content.length ? Uint8Array.from(f.content) : null;
  };
  const xml = isi("/word/document.xml");
  try {
    if (xml) return bwDocx(xml, wadah);
    const word = isi("WordDocument");
    if (word) return bwDoc(word, isi);
  } catch (e) {
    throw e && e.berkasRusak ? e : galatWord(e);
  }
  // Word berkata sandi disimpan sebagai wadah CFB berisi EncryptedPackage
  throw isi("EncryptedPackage") ? galatWordSandi() : galatWord();
}
const galatWord = (asal) => galatBerkas(tt("Berkas Word ini tidak bisa dibuka. Buka di Word, simpan ulang sebagai .docx, lalu pilih lagi.", "This Word file can't be opened. Open it in Word, save it again as .docx, then choose it again."), asal);
const galatWordSandi = () => galatBerkas(tt("Berkas Word ini terkunci kata sandi. Simpan salinan tanpa kata sandi, lalu pilih lagi.", "This Word file is password-protected. Save a copy without the password, then choose it again."));

/* ---------------- .docx ---------------- */

const bwAnak = (el, nama) => [...el.children].filter((x) => x.localName === nama);
const bwAttr = (el, nama) => (el ? [...el.attributes].find((a) => a.localName === nama) || { value: "" } : { value: "" }).value;
const bwNyala = (el) => !!el && !/^(0|false|off|none)$/i.test(bwAttr(el, "val"));

function bwDocx(utama, wadah) {
  const urai = (b) => new DOMParser().parseFromString(new TextDecoder("utf-8").decode(b), "application/xml").documentElement;
  const baris = [];
  const badan = bwAnak(urai(utama), "body")[0];
  if (!badan) throw galatWord();
  bwDocxBlok(badan, baris);
  // Nomor sertifikat & nama penerbit kadang ditulis di kop halaman
  wadah.FullPaths.forEach((jalur, i) => {
    if (/\/word\/(?:header|footer)\d*\.xml$/i.test(jalur)) bwDocxBlok(urai(Uint8Array.from(wadah.FileIndex[i].content)), baris);
  });
  return baris;
}

// Isi blok (body, sel, kotak teks): paragraf & tabel berurutan
function bwDocxBlok(induk, baris) {
  [...induk.children].forEach((el) => {
    if (el.localName === "p") baris.push(...bwDocxParagraf(el));
    else if (el.localName === "tbl") bwDocxTabel(el, baris);
    else if (/^(sdt|sdtContent|customXml|ins|moveTo)$/.test(el.localName)) bwDocxBlok(el, baris);
  });
}

/* Teks satu paragraf. Isi kotak teks (textbox) di dalamnya dikumpulkan di
   `kotak`: dibaca sesudah paragrafnya, satu kali saja. */
function bwDocxTeks(p, kotak) {
  let teks = "";
  const field = []; // kode field yang sedang dibuka: { kode: masih kodenya, bukan hasilnya }
  const jalan = (el) => {
    const n = el.localName;
    if (n === "t") teks += el.textContent;
    else if (n === "tab" || n === "ptab") teks += "\t";
    else if (n === "br" || n === "cr") teks += "\n";
    else if (n === "noBreakHyphen") teks += "-";
    else if (n === "sym") teks += bwSimbol(parseInt(bwAttr(el, "char"), 16));
    else if (n === "fldChar") {
      const jenis = bwAttr(el, "fldCharType");
      if (jenis === "begin") {
        field.push({ kode: true });
        const centang = el.querySelector ? [...el.getElementsByTagName("*")].find((x) => x.localName === "checkBox") : null;
        if (centang) {
          const pilih = bwAnak(centang, "checked")[0] || bwAnak(centang, "default")[0];
          teks += bwNyala(pilih) ? BW_CENTANG : BW_KOSONG;
        }
      } else if (jenis === "separate" && field.length) field[field.length - 1].kode = false;
      else if (jenis === "end") field.pop();
    } else if (n === "txbxContent") kotak.push(el);
    else if (n === "AlternateContent") {
      const pilih = bwAnak(el, "Choice")[0] || bwAnak(el, "Fallback")[0];
      if (pilih) [...pilih.children].forEach(jalan);
    } else if (n === "r") {
      const sifat = bwAnak(el, "rPr")[0];
      if (sifat && bwNyala(bwAnak(sifat, "vanish")[0])) return;
      if (field.some((x) => x.kode) && !bwAnak(el, "fldChar").length) return;
      const awal = teks.length;
      [...el.children].forEach(jalan);
      if (sifat && bwAttr(bwAnak(sifat, "vertAlign")[0], "val") === "superscript") teks = teks.slice(0, awal) + bwNaik(teks.slice(awal));
    } else if (!/^(instrText|delText|del|moveFrom|rPr|pPr|sdtPr|sdtEndPr|commentReference)$/.test(n)) [...el.children].forEach(jalan);
  };
  [...p.children].forEach(jalan);
  return teks;
}
function bwDocxParagraf(p) {
  const kotak = [];
  const teks = bwDocxTeks(p, kotak);
  const sifat = bwAnak(p, "pPr")[0];
  const inden = sifat && bwAnak(sifat, "ind")[0];
  const kiri = Number(bwAttr(inden, "left") || bwAttr(inden, "start")) || 0;
  const baris = bwParagraf(teks, Math.max(0, kiri + (Number(bwAttr(inden, "firstLine")) || 0) - (Number(bwAttr(inden, "hanging")) || 0)));
  kotak.forEach((k) => bwDocxBlok(k, baris));
  return baris;
}
// Teks satu sel tabel. Kotak teks & tabel di dalam selnya: baris tersendiri di `lepas`
function bwDocxSel(tc, lepas) {
  const kotak = [];
  const isi = [];
  const blok = (induk) => [...induk.children].forEach((el) => {
    if (el.localName === "p") isi.push(bwDocxTeks(el, kotak));
    else if (el.localName === "tbl") bwDocxTabel(el, lepas);
    else if (/^(sdt|sdtContent|customXml|ins)$/.test(el.localName)) blok(el);
  });
  blok(tc);
  kotak.forEach((k) => bwDocxBlok(k, lepas));
  return isi.join("\n");
}
function bwDocxTabel(tbl, baris) {
  const lebar = bwAnak(bwAnak(tbl, "tblGrid")[0] || tbl, "gridCol").map((g) => Number(bwAttr(g, "w")) || 1000);
  const x = (k) => lebar.slice(0, k).reduce((a, b) => a + b, 0) + Math.max(0, k - lebar.length) * 1000;
  const turun = {}; // kolom kisi -> sel di atasnya yang digabung ke bawah
  const lepas = []; // kotak teks & tabel di dalam sel: sesudah tabelnya
  const kumpul = (induk) => [...induk.children].flatMap((el) => (el.localName === "tr" ? [el] : /^(sdt|sdtContent|ins)$/.test(el.localName) ? kumpul(el) : []));
  kumpul(tbl).forEach((tr) => {
    const sifatBaris = bwAnak(tr, "trPr")[0];
    let k = Number(bwAttr(sifatBaris && bwAnak(sifatBaris, "gridBefore")[0], "val")) || 0;
    const sel = [];
    const kumpulSel = (induk) => [...induk.children].flatMap((el) => (el.localName === "tc" ? [el] : /^(sdt|sdtContent)$/.test(el.localName) ? kumpulSel(el) : []));
    kumpulSel(tr).forEach((tc) => {
      const sifat = bwAnak(tc, "tcPr")[0];
      const rentang = Number(bwAttr(sifat && bwAnak(sifat, "gridSpan")[0], "val")) || 1;
      const gabung = sifat && bwAnak(sifat, "vMerge")[0];
      const c = { teks: bwDocxSel(tc, lepas), x0: x(k), x1: x(k + rentang) };
      if (gabung && bwAttr(gabung, "val") !== "restart" && turun[k]) Object.assign(c, { teks: "", dari: turun[k] });
      else turun[k] = gabung ? c : null;
      sel.push(c);
      k += rentang;
    });
    baris.push({ tabel: tbl, sel });
  });
  baris.push(...lepas);
}

/* ---------------- .doc (Word 97-2003) ---------------- */

const bwPandang = (b) => {
  const v = new DataView(b.buffer, b.byteOffset, b.length);
  return { n: b.length, b, u8: (o) => b[o], u16: (o) => v.getUint16(o, true), i16: (o) => v.getInt16(o, true), u32: (o) => v.getUint32(o, true) };
};
// Satu grpprl: pakai(kode sprm, letak isinya) untuk tiap sprm
function bwSprm(v, awal, akhir, pakai) {
  let p = awal;
  while (p + 2 <= akhir) {
    const kode = v.u16(p);
    p += 2;
    const jenis = kode >> 13;
    // sprmTDefTable berpanjang 2 bita, sprm berpanjang lain 1 bita, sisanya tetap menurut jenisnya
    const n = kode === 0xd608 ? v.u16(p) + 1 : jenis === 6 ? v.u8(p) + 1 : [1, 1, 2, 4, 2, 2, 0, 3][jenis];
    pakai(kode, p);
    p += n;
  }
}

function bwDoc(isiWord, isi) {
  const W = bwPandang(isiWord);
  const bendera = W.u16(0x0a);
  if (W.u16(0) !== 0xa5ec || W.u16(2) < 0xc0) throw galatWord();
  if (bendera & 0x0100) throw galatWordSandi();
  const T = bwPandang(isi(bendera & 0x0200 ? "1Table" : "0Table"));
  const isiData = isi("Data");
  const D = isiData && bwPandang(isiData);
  // Letak ketiga bagian FIB dihitung dari panjang bagian sebelumnya
  const lw = 0x22 + W.u16(0x20) * 2 + 2;
  const awalFc = lw + W.u16(lw - 2) * 4 + 2;
  const bagian = (i) => [W.u32(awalFc + i * 8), W.u32(awalFc + i * 8 + 4)];

  // Piece table -> tiap huruf beserta letaknya di berkas (FC)
  const [fcClx, lcbClx] = bagian(33);
  let p = fcClx;
  while (p < fcClx + lcbClx && T.u8(p) === 1) p += 3 + T.u16(p + 1);
  const awalPcd = p + 5;
  const nPotong = (T.u32(p + 1) - 4) / 12;
  const huruf = [];
  const fc = [];
  const ansi = new TextDecoder("windows-1252");
  for (let i = 0; i < nPotong; i++) {
    const panjang = T.u32(awalPcd + i * 4 + 4) - T.u32(awalPcd + i * 4);
    const letak = T.u32(awalPcd + (nPotong + 1) * 4 + i * 8 + 2);
    const rapat = !!(letak & 0x40000000);
    const a = rapat ? (letak & 0x3fffffff) / 2 : letak & 0x3fffffff;
    const teks = (rapat ? ansi : new TextDecoder("utf-16le")).decode(isiWord.subarray(a, a + panjang * (rapat ? 1 : 2)));
    for (let j = 0; j < panjang; j++) {
      huruf.push(teks[j] || "");
      fc.push(a + j * (rapat ? 1 : 2));
    }
  }

  // Halaman FKP: rentang FC -> grpprl-nya. lebar 13 = paragraf (PAPX), 1 = huruf (CHPX)
  const fkp = (i, lebar) => {
    const [awal, lcb] = bagian(i);
    const n = (lcb - 4) / 8;
    const hasil = [];
    for (let k = 0; k < n; k++) {
      const hal = (T.u32(awal + (n + 1) * 4 + k * 4) & 0x3fffff) * 512;
      const jumlah = W.u8(hal + 511);
      for (let j = 0; j < jumlah; j++) {
        let q = W.u8(hal + (jumlah + 1) * 4 + j * lebar) * 2;
        const r = { a: W.u32(hal + j * 4), b: W.u32(hal + j * 4 + 4), awal: 0, akhir: 0 };
        if (q) {
          q += hal;
          if (lebar === 1) Object.assign(r, { awal: q + 1, akhir: q + 1 + W.u8(q) });
          else {
            const cb = W.u8(q);
            const mulai = cb ? q + 1 : q + 2;
            // Dua bita pertama PAPX = nomor gaya
            Object.assign(r, { awal: mulai + 2, akhir: mulai + (cb ? cb * 2 - 1 : W.u8(q + 1) * 2) });
          }
        }
        hasil.push(r);
      }
    }
    return hasil.sort((x, y) => x.a - y.a);
  };
  const cari = (daftar, letak) => {
    let a = 0;
    let b = daftar.length - 1;
    while (a <= b) {
      const m = (a + b) >> 1;
      if (letak < daftar[m].a) b = m - 1;
      else if (letak >= daftar[m].b) a = m + 1;
      else return daftar[m];
    }
    return null;
  };
  const PAP = fkp(13, 13);
  const CHP = fkp(12, 1);

  const sifatHuruf = new Map();
  const huruf1 = (cp) => {
    const r = cari(CHP, fc[cp]);
    if (!r || !r.awal) return {};
    if (!sifatHuruf.has(r)) {
      const s = {};
      bwSprm(W, r.awal, r.akhir, (kode, o) => {
        if (kode === 0x083c) s.hilang = (W.u8(o) & 1) === 1;
        else if (kode === 0x2a48) s.naik = W.u8(o) === 1;
        else if (kode === 0x6a03) s.data = W.u32(o);
        else if (kode === 0x6a09) s.simbol = W.u16(o + 2);
      });
      sifatHuruf.set(r, s);
    }
    return sifatHuruf.get(r);
  };
  const sifatParagraf = (cp) => {
    const s = { tabel: false, akhirBaris: false, inden: 0, pertama: 0, tepi: null, turun: null };
    const catat = (v) => (kode, o) => {
      if (kode === 0x2416) s.tabel = v.u8(o) === 1;
      else if (kode === 0x2417) s.akhirBaris = v.u8(o) === 1;
      else if (kode === 0x840f || kode === 0x845e) s.inden = v.i16(o);
      else if (kode === 0x8411 || kode === 0x8460) s.pertama = v.i16(o);
      else if (kode === 0xd608) {
        const n = v.u8(o + 2);
        s.tepi = Array.from({ length: n + 1 }, (_, i) => v.i16(o + 3 + i * 2));
        const tc = o + 3 + (n + 1) * 2;
        // vertMerge: 1 = sambungan sel di atasnya
        s.turun = Array.from({ length: n }, (_, i) => (tc + i * 20 + 2 <= o + 1 + v.u16(o) ? ((v.u16(tc + i * 20) >> 5) & 3) === 1 : false));
      } else if ((kode === 0x6646 || kode === 0x6645 || kode === 0x646b) && D) {
        // Sifat yang terlalu panjang disimpan di aliran Data
        const q = v.u32(o);
        if (q + 2 <= D.n) bwSprm(D, q + 2, Math.min(D.n, q + 2 + D.u16(q)), catat(D));
      }
    };
    const r = cari(PAP, fc[cp]);
    if (r && r.awal) bwSprm(W, r.awal, r.akhir, catat(W));
    return s;
  };
  /* Kotak centang formulir: FFData di aliran Data, sesudah kepala gambarnya.
     Hasil 25 = belum pernah ditekan, jadi memakai nilai bawaannya. */
  const kotakFormulir = (letak) => {
    if (!D || letak == null || letak + 0x4e > D.n) return BW_KOSONG;
    const o = letak + D.u16(letak + 4);
    const hasil = (D.u16(o + 4) >> 2) & 0x1f;
    const nama = D.u16(o + 10);
    return (hasil === 25 ? D.u16(o + 12 + nama * 2 + 2) : hasil) === 1 ? BW_CENTANG : BW_KOSONG;
  };

  const baris = [];
  let sel = [];
  let isiSel = [];
  let atas = {}; // tepi kiri sel -> sel di atasnya
  let tabel = 1; // nomor tabel yang sedang dibaca
  const bagianTeks = (dari, sampai) => {
    const field = [];
    let teks = "";
    for (let cp = dari; cp < sampai; cp++) {
      const c = huruf[cp];
      const k = c.charCodeAt(0);
      if (k === 0x13) field.push({ kode: true, teks: "", data: null });
      else if (k === 0x14) field.length && (field[field.length - 1].kode = false);
      else if (k === 0x15) {
        const f = field.pop();
        if (f && /^\s*FORMCHECKBOX/.test(f.teks)) teks += kotakFormulir(f.data);
      } else if (field.some((f) => f.kode)) {
        const f = field[field.length - 1];
        if (k === 1) f.data = huruf1(cp).data;
        else f.teks += c;
      } else if (k === 0x0d || k === 0x07 || k === 0x0c) {
        const s = sifatParagraf(cp);
        if (k === 0x07 && s.akhirBaris) {
          // Akhir baris tabel: lebar sel dari definisi barisnya
          const tepi = s.tepi || [];
          sel.forEach((x, i) => Object.assign(x, { x0: tepi[i] != null ? tepi[i] : i * 1500, x1: tepi[i + 1] != null ? tepi[i + 1] : (i + 1) * 1500 }));
          const kini = {};
          sel.forEach((x, i) => {
            if (s.turun && s.turun[i] && atas[x.x0]) Object.assign(x, { teks: "", dari: atas[x.x0] });
            kini[x.x0] = x.dari || x;
          });
          atas = kini;
          baris.push({ tabel, sel });
          sel = [];
        } else if (k === 0x07) {
          sel.push({ teks: isiSel.concat(teks).join("\n") });
          isiSel = [];
        } else if (s.tabel) isiSel.push(teks);
        else {
          atas = {};
          tabel++;
          baris.push(...bwParagraf(teks, Math.max(0, s.inden + s.pertama)));
        }
        teks = "";
      } else {
        const s = huruf1(cp);
        if (s.hilang) continue;
        if (s.simbol != null && (c === "(" || k === 1)) teks += bwSimbol(s.simbol);
        else if (k === 0x0b) teks += "\n";
        else if (k === 0x1e) teks += "-";
        else if (k === 9 || k >= 0x20) teks += s.naik ? bwNaik(c) : c;
      }
    }
    if (teks.trim()) baris.push(...bwParagraf(teks, 0));
  };
  // Naskah utama, lalu kotak teks, lalu kop & kaki halaman
  const cc = (i) => W.u32(lw + i * 4);
  const utama = cc(3);
  const kop = utama + cc(4);
  const kotakTeks = kop + cc(5) + cc(6) + cc(7) + cc(8);
  bagianTeks(0, utama);
  bagianTeks(kotakTeks, kotakTeks + cc(9));
  bagianTeks(kop, kop + cc(5));
  return baris;
}
