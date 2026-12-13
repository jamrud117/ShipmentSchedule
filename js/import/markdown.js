"use strict";

/* ==================================================================
   MARKDOWN -> BARIS TEKS (impor dari teks hasil konversi)

   Dokumen yang sudah diubah ke Markdown oleh alat lain (pengubah PDF /
   OCR / AI) dibaca sebagai BARIS TEKS yang bentuknya sama dengan lapisan
   teks PDF (extractPdfText) & hasil OCR -- jadi pembaca yang sudah ada
   (invoice vendor, dsb.) dipakai apa adanya:

     | FREIGHT CHARGE |  | IDR 898,973.00 | 898,973.00 | 9,888.70 |
       -> "FREIGHT CHARGE IDR 898,973.00 898,973.00 9,888.70"
     ### **INVOICE**                        -> "INVOICE"
     | --- | --- |                          -> (dibuang: garis pemisah tabel)

   - Tanda Markdown dibuang: judul (#), tebal / miring, kode, tautan,
     kutipan (>), butir daftar, tag HTML (<br> = spasi), entitas HTML, dan
     karakter yang di-escape (\|).
   - Sel tabel yang kosong dibuang; sel berisi digabung satu spasi, urutan
     tetap. Kolom yang bergeser karena OCR (CUR masuk ke kolom RATE) tidak
     mengubah hasil: pembaca membaca URUTAN angkanya.
   - Tanda baca lebar penuh hasil OCR ("（OCEAN INBOUND)", "：") diubah ke
     tanda baca biasa.
   - Garis mendatar (---, ***) = pemisah halaman.
   - Bagian "Repeated content (headers / footers / watermarks)" yang
     ditaruh beberapa pengubah di akhir berkas (kop & kaki halaman yang
     DIPINDAHKAN dari badan teks, mis. nama vendor) dikembalikan sebagai
     `ulangan`: pemakainya menempelkannya ke tiap dokumen.
================================================================== */

const MD_ENTITAS = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#124": "|", "#39": "'", "#34": '"' };

/* Tanda baca lebar penuh / khas OCR Asia -> ASCII */
const MD_LEBAR_PENUH = { "（": "(", "）": ")", "：": ":", "，": ",", "；": ";", "．": ".", "／": "/", "－": "-", "＃": "#", "　": " " };

/* Teks satu baris / satu sel tanpa tanda Markdown & HTML */
function mdTeksPolos(teks) {
  return String(teks == null ? "" : teks)
    .replace(/[（）：，；．／－＃　]/g, (c) => MD_LEBAR_PENUH[c])
    .replace(/ /g, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?[A-Za-z][^>]*>/g, "")
    .replace(/&(#?[A-Za-z0-9]+);/g, (x, k) => (MD_ENTITAS[k.toLowerCase()] != null ? MD_ENTITAS[k.toLowerCase()] : x))
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`+/g, "")
    .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, "$2")
    .replace(/\*\*|__/g, "")
    // *miring* / _miring_ -- hanya yang membungkus kata utuh ("C_D" tetap)
    .replace(/(^|[\s(])[*_](?=\S)([^*_]*?\S)[*_](?=[\s).,:;]|$)/g, "$1$2")
    .replace(/\\([\\`*_{}\[\]()#+\-.!|>~])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/* Sel sebuah baris tabel ("| a | b |"), atau null bila bukan baris tabel. Pipa yang
   di-escape (\|) bukan pemisah. */
function mdSelTabel(baris) {
  const l = String(baris || "").trim();
  if (!/^\|/.test(l) && (l.match(/(?<!\\)\|/g) || []).length < 2) return null;
  const isi = l.replace(/^\|/, "").replace(/(?<!\\)\|\s*$/, "");
  return isi.split(/(?<!\\)\|/).map((s) => s.trim());
}

const mdBarisPemisahTabel = (sel) => sel.length > 0 && sel.every((s) => /^:?-{2,}:?$/.test(s) || s === "") && sel.some((s) => s !== "");

/* "- PT. PRIME FREIGHT INDONESIA  *(pp.1, 2, 4, 5, 6)*" -> "PT. PRIME FREIGHT INDONESIA" */
const mdTanpaRujukanHalaman = (teks) => String(teks || "").replace(/\s*\(?\s*\b(?:pp?|pages?|hal(?:aman)?)\.?\s*\d[\d\s,–—-]*\)?\s*$/i, "").trim();

/* Markdown -> { baris: ["teks", ...], putus: [indeks baris sesudah garis pemisah halaman],
   ulangan: ["kop / kaki yang dipindahkan pengubahnya", ...] } */
function markdownKeBaris(md) {
  const asal = String(md || "").replace(/\r\n?/g, "\n").split("\n");
  const baris = [];
  const putus = [];
  const ulangan = [];
  let diUlangan = false;
  let pagar = false;
  for (const mentah of asal) {
    // Pagar kode (```): isinya teks biasa
    if (/^\s*(```|~~~)/.test(mentah)) {
      pagar = !pagar;
      continue;
    }
    const judul = !pagar && mentah.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    // "## Repeated content (headers / footers / watermarks)": kop & kaki yang dipindahkan pengubahnya
    if (judul && /repeated\s+content|headers?\s*\/\s*footers?/i.test(judul[2])) {
      diUlangan = true;
      continue;
    }
    if (diUlangan) {
      if (judul) diUlangan = false;
      else {
        const butir = mentah.match(/^\s*(?:[-*+]|\d+[.)])\s+(.*)$/);
        if (butir) {
          const isi = mdTanpaRujukanHalaman(mdTeksPolos(butir[1]));
          if (isi) ulangan.push(isi);
        }
        continue;
      }
    }
    if (!pagar && /^\s{0,3}(?:-\s*){3,}$|^\s{0,3}(?:\*\s*){3,}$|^\s{0,3}(?:_\s*){3,}$/.test(mentah)) {
      if (baris.length && putus[putus.length - 1] !== baris.length) putus.push(baris.length);
      continue;
    }
    let l = pagar ? mentah : mentah.replace(/^\s{0,3}#{1,6}\s+/, "").replace(/\s+#+\s*$/, "");
    if (!pagar) l = l.replace(/^\s*(?:>\s*)+/, "");
    const sel = pagar ? null : mdSelTabel(l);
    if (sel) {
      if (mdBarisPemisahTabel(sel)) continue;
      baris.push(sel.map(mdTeksPolos).filter(Boolean).join(" "));
      continue;
    }
    if (!pagar) l = l.replace(/^\s*(?:[-*+]|\d+[.)])\s+(?=\S)/, "");
    baris.push(pagar ? l.trim() : mdTeksPolos(l));
  }
  return { baris, putus, ulangan };
}

/* Berkas teks yang dibaca sebagai Markdown: .md / .markdown / .txt (teks polos = Markdown tanpa tanda) */
const mdAdalahBerkasTeks = (f) => !!f && (/\.(?:md|markdown|mdown|mkd|txt)$/i.test(f.name || "") || /^text\/(?:markdown|x-markdown|plain)$/i.test(f.type || ""));
