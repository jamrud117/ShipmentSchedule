"use strict";

/* ------------------------------------------------------------------
   GAMBAR TABEL PRICE DETAILS (laporan Salin Groupware)

   Bagian 02. Price Details di laporan Groupware (fund-export-groupware.js)
   berupa GAMBAR tabel yang rupanya sama dengan lembar Excel Groupware
   (fexSusunGroupware, contoh pengguna Dummy.xlsx): judul INVOICE SUMMARY
   <vendor> bergaris, kepala kolom biru tua 002060 berhuruf putih, satu
   baris per invoice / debit note (No, tanggal, Terms, Detail Job & Total
   Payment satu sel sepanjang dokumen satu pengajuan), uang gaya akuntansi
   ("Rp" di kiri, angka di kanan), lalu TOTAL (per mata uang bila
   campuran). Ruang di Groupware hanya selebar ±900 px: tabel sepuluh
   kolom sebagai TABEL HTML terlalu lebar dan bergeser; sebagai gambar
   selebar FEX_GB_LEBAR ia selalu muat (img max-width: 100%) dan tampil
   sama persis di peramban mana pun.

   Dua tahap supaya bisa diuji tanpa kanvas sungguhan:
     fexGbTata(baris, ukur)  -- tata letak: kolom, baris, sel, teks yang
                                sudah dibungkus (ukur = lebar teks dalam px
                                untuk huruf tertentu);
     fexGbLukis(ctx, tata)   -- menggambar tata itu ke kanvas 2D.
   fexGbGambar(baris) menyatukannya: kanvas 2x (tajam di layar HiDPI),
   hasilnya { url (data:image/png;base64), lebar, tinggi } atau null bila
   peramban tidak punya kanvas -- laporan lalu memakai tabel HTML.

   Ukurannya diturunkan dari lembar Excel pada zoom 100%: lebar kolom
   FEX_GW_KOLOM (fexGwLebar: kolom uang yang melebar ikut melebar), tinggi
   judul 2 x 15 pt, kepala 15 + 27 pt, baris isi paling sedikit 40,5 pt
   (20,25 pt per baris teks), TOTAL 2 x 15 pt, huruf Abadi 14 pt (TOTAL
   11 pt) -- lalu diperkecil sebanding sampai selebar FEX_GB_LEBAR.
   Tanggal dd/mm/yyyy seperti Excel berpengaturan Indonesia.
------------------------------------------------------------------ */
const FEX_GB_LEBAR = 860; // px CSS: laporan Groupware 900 px dikurangi bingkai & jarak bagiannya
const FEX_GB_SKALA_LAYAR = 2; // piksel kanvas per px CSS
const FEX_GB_HURUF = 'Abadi, Arial, "Helvetica Neue", Helvetica, sans-serif';
const FEX_GB_NAVY = "#002060";
const FEX_GB_PX_PT = 96 / 72;
// Ukuran lembar Excel pada zoom 100% (pt)
const FEX_GB_PT = { judul: 30, kepala: 42, barisMin: 40.5, barisTeks: 20.25, total: 30, huruf: 14, hurufTotal: 11 };
/* Judul kolom yang di GAMBAR dipersingkat. Sejak 18 Des 2026 lembar Excel
   (FEX_GW_KOLOM) juga "Invoice / Debit Note"; nama lamanya tetap dipetakan. */
const FEX_GB_JUDUL = { "Invoice / Debit Note Number": "Invoice / Debit Note" };

// Lebar kolom Excel (satuan lebar) -> piksel pada zoom 100%: Calibri 11, 7 px per angka + 5 px ruang
const fexGbPxKolom = (lebar) => Math.trunc(lebar * 7 + 5);

function fexGbTanggal(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/* Bungkus teks kata demi kata selebar `lebar` px (kata yang lebih panjang
   dari sebaris dipatah per huruf), seperti sel Excel ber-wrap text. */
function fexGbBungkus(teks, lebar, ukur) {
  const hasil = [];
  String(teks == null ? "" : teks)
    .split("\n")
    .forEach((penggal) => {
      let baris = "";
      penggal
        .split(/\s+/)
        .filter(Boolean)
        .forEach((kata) => {
          const coba = baris ? `${baris} ${kata}` : kata;
          if (ukur(coba) <= lebar) {
            baris = coba;
            return;
          }
          if (baris) hasil.push(baris);
          baris = "";
          let sisa = kata;
          while (ukur(sisa) > lebar && sisa.length > 1) {
            let n = sisa.length - 1;
            while (n > 1 && ukur(sisa.slice(0, n)) > lebar) n--;
            hasil.push(sisa.slice(0, n));
            sisa = sisa.slice(n);
          }
          baris = sisa;
        });
      hasil.push(baris);
    });
  return hasil.length ? hasil : [""];
}

/* Tata letak gambar. `ukur(teks, huruf)` = lebar teks (px) untuk deklarasi
   huruf kanvas `huruf`. Hasil:
     { lebar, tinggi, sel: [{ x, y, w, h, teks: [baris] | null, uang, rata,
       huruf, warna, latar }], garis: [[x1, y1, x2, y2]] } -- satuan px CSS. */
function fexGbTata(baris, ukur) {
  const isi = (baris || []).map((b) => {
    const p = (b.asli && b.asli.payload) || {};
    const dok = fexGwDokumen(p);
    return { b, dok: dok.length ? dok : [{ nomor: "", nilai: 0, ppn: 0, pph: 0 }], syarat: fexGwSyarat(p) };
  });
  const px = FEX_GW_KOLOM.map((k) => fexGbPxKolom(fexGwLebar(k, isi)));
  const s = FEX_GB_LEBAR / px.reduce((a, b) => a + b, 0);
  const ptPx = (pt) => pt * FEX_GB_PX_PT * s;
  const huruf = (pt, tebal) => `${tebal ? "700 " : ""}${(pt * FEX_GB_PX_PT * s).toFixed(2)}px ${FEX_GB_HURUF}`;
  const hurufIsi = huruf(FEX_GB_PT.huruf);
  const hurufJudul = huruf(FEX_GB_PT.huruf, true);
  const hurufTotal = huruf(FEX_GB_PT.hurufTotal, true);
  const jarak = 5 * s; // ruang kiri-kanan teks di sel
  const kolom = [];
  px.reduce((x, w) => (kolom.push({ x, w: w * s }), x + w * s), 0);
  const sel = [];
  // langkah = jarak antarbaris teks yang dibungkus (20,25 pt seperti Excel)
  const tambah = (o) => sel.push(Object.assign({ teks: null, uang: null, rata: "center", huruf: hurufIsi, warna: "#000", latar: null, langkah: ptPx(FEX_GB_PT.barisTeks) }, o));
  const lebarKolom = (dari, sampai) => kolom.slice(dari, sampai + 1).reduce((a, k) => a + k.w, 0);
  const bungkus = (teks, c1, c2, h) => fexGbBungkus(teks, lebarKolom(c1, c2 == null ? c1 : c2) - 2 * jarak, (x) => ukur(x, h || hurufIsi));
  const n = kolom.length;
  let y = 0;

  // Judul A1:J2
  tambah({ x: 0, y, w: FEX_GB_LEBAR, h: ptPx(FEX_GB_PT.judul), teks: [fexGwJudul(baris || [])], huruf: hurufJudul });
  y += ptPx(FEX_GB_PT.judul);
  // Kepala kolom A3:J4
  const tinggiKepala = ptPx(FEX_GB_PT.kepala);
  FEX_GW_KOLOM.forEach((k, i) =>
    tambah({ x: kolom[i].x, y, w: kolom[i].w, h: tinggiKepala, teks: bungkus(FEX_GB_JUDUL[k.judul] || k.judul, i), warna: "#fff", latar: FEX_GB_NAVY }),
  );
  y += tinggiKepala;

  // Isi: satu baris per dokumen; kolom `gabung` satu sel sepanjang dokumen satu pengajuan
  const totalPer = new Map();
  isi.forEach(({ b, dok, syarat }, nomor) => {
    const subjek = bungkus(b.subject || "", 4);
    const tinggi = dok.map((d) => Math.max(ptPx(FEX_GB_PT.barisMin), bungkus(d.nomor || "", 5).length * ptPx(FEX_GB_PT.barisTeks) + 2 * jarak));
    const perluSubjek = subjek.length * ptPx(FEX_GB_PT.barisTeks) + 2 * jarak;
    const kurang = perluSubjek - tinggi.reduce((a, v) => a + v, 0);
    if (kurang > 0) tinggi.forEach((v, i) => (tinggi[i] = v + kurang / dok.length));
    const awal = y;
    const total = tinggi.reduce((a, v) => a + v, 0);
    const gabung = (i, o) => tambah(Object.assign({ x: kolom[i].x, y: awal, w: kolom[i].w, h: total }, o));
    gabung(0, { teks: [String(nomor + 1)] });
    gabung(1, { teks: [fexGbTanggal(b.tglInvoice)] });
    gabung(2, { teks: [fexGbTanggal(b.jatuhTempo)] });
    gabung(3, { teks: [syarat || ""] });
    gabung(4, { teks: subjek });
    gabung(9, { uang: { nilai: b.nominal, mata: b.mataUang } });
    dok.forEach((d, i) => {
      const di = (c, o) => tambah(Object.assign({ x: kolom[c].x, y, w: kolom[c].w, h: tinggi[i] }, o));
      di(5, { teks: bungkus(d.nomor || "", 5) });
      di(6, { uang: { nilai: d.nilai, mata: b.mataUang } });
      di(7, { uang: { nilai: d.ppn, mata: b.mataUang } });
      di(8, { uang: { nilai: d.pph, mata: b.mataUang } });
      y += tinggi[i];
    });
    totalPer.set(b.mataUang, (totalPer.get(b.mataUang) || 0) + (Number(b.nominal) || 0));
  });

  // TOTAL: "TOTAL" di A:I rata kanan, jumlah di J; Abadi 11 tebal -- satu per mata uang bila campuran
  const mataUang = fexUrutMataUang([...totalPer.keys()]);
  mataUang.forEach((m) => {
    const h = ptPx(FEX_GB_PT.total);
    tambah({ x: 0, y, w: kolom[n - 1].x, h, teks: [mataUang.length > 1 ? `TOTAL ${m}` : "TOTAL"], rata: "right", huruf: hurufTotal });
    tambah({ x: kolom[n - 1].x, y, w: kolom[n - 1].w, h, uang: { nilai: fexBulat(totalPer.get(m), m), mata: m }, huruf: hurufTotal });
    y += h;
  });
  return { lebar: FEX_GB_LEBAR, tinggi: Math.ceil(y), jarak, sel };
}

// Uang gaya akuntansi Excel: simbol di kiri sel, angka di kanan; nol -> "-"
function fexGbTeksUang(nilai, mata) {
  const v = Number(nilai) || 0;
  const simbol = mata === "IDR" ? "Rp" : mata || "";
  if (!Math.round(v * 100)) return { simbol, angka: "-" };
  const d = mata === "IDR" ? 0 : 2;
  return { simbol, angka: angkaLokal(v, "en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) };
}

/* Gambar tata ke kanvas 2D (`ctx` sudah diskalakan ke px CSS). Latar &
   teks dulu, garis tipis hitam terakhir -- garis tidak tertimpa latar. */
function fexGbLukis(ctx, tata) {
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, tata.lebar, tata.tinggi);
  ctx.textBaseline = "middle";
  tata.sel.forEach((c) => {
    if (c.latar) {
      ctx.fillStyle = c.latar;
      ctx.fillRect(c.x, c.y, c.w, c.h);
    }
    ctx.font = c.huruf;
    ctx.fillStyle = c.warna;
    const tengahY = c.y + c.h / 2;
    if (c.uang) {
      const u = fexGbTeksUang(c.uang.nilai, c.uang.mata);
      ctx.textAlign = "left";
      ctx.fillText(u.simbol, c.x + tata.jarak, tengahY);
      ctx.textAlign = "right";
      ctx.fillText(u.angka, c.x + c.w - tata.jarak * 1.6, tengahY);
      return;
    }
    if (!c.teks) return;
    // Baris-baris teks sebagai satu blok di tengah sel
    const mulaiY = tengahY - (c.langkah * (c.teks.length - 1)) / 2;
    ctx.textAlign = c.rata === "right" ? "right" : "center";
    const x = c.rata === "right" ? c.x + c.w - tata.jarak * 1.6 : c.x + c.w / 2;
    c.teks.forEach((baris, i) => ctx.fillText(baris, x, mulaiY + i * c.langkah));
  });
  // Garis: tiap sel bergaris tipis di keempat sisinya (garis bersama tergambar sekali per sel, tetap 1 px)
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1;
  const bulat = (v) => Math.round(v) + 0.5;
  ctx.beginPath();
  tata.sel.forEach((c) => {
    const x1 = bulat(c.x);
    const y1 = bulat(c.y);
    const x2 = bulat(Math.min(c.x + c.w, tata.lebar - 1));
    const y2 = bulat(Math.min(c.y + c.h, tata.tinggi - 1));
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x1, y2);
    ctx.closePath();
  });
  ctx.stroke();
}

/* Gambar PNG tabel Price Details untuk baris-baris ekspor (fexBaris), atau
   null bila peramban tidak punya kanvas 2D. `kanvas` = untuk uji. */
function fexGbGambar(baris, kanvas) {
  try {
    const cv = kanvas || (typeof document !== "undefined" && document.createElement("canvas"));
    if (!cv || typeof cv.getContext !== "function" || (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent || "") && !kanvas)) return null;
    const ctx = cv.getContext("2d");
    if (!ctx || typeof ctx.measureText !== "function") return null;
    const ukur = (teks, huruf) => {
      ctx.font = huruf;
      return ctx.measureText(teks).width;
    };
    const tata = fexGbTata(baris, ukur);
    const k = FEX_GB_SKALA_LAYAR;
    cv.width = Math.round(tata.lebar * k);
    cv.height = Math.round(tata.tinggi * k);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    fexGbLukis(ctx, tata);
    return { url: cv.toDataURL("image/png"), lebar: tata.lebar, tinggi: tata.tinggi, kanvas: cv };
  } catch (e) {
    console.warn("Gambar Price Details gagal dibuat:", e);
    return null;
  }
}
