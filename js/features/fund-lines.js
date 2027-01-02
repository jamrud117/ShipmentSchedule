"use strict";

/* ------------------------------------------------------------------
   RINCIAN BIAYA PENGAJUAN DANA (format rinci)

   Dipakai untuk jenis pengeluaran SELAIN Billing. Bentuknya tabel:
   tiap baris punya uraian, nilai, dan tarif PPN sendiri — karena dalam
   satu tagihan forwarder biasanya ada pos yang dipungut PPN
   (freight, handling) dan ada yang tidak (storage).

   Untuk jenis Billing, formatnya tetap yang lama (Bea Masuk / PPN /
   PPH sebagai tiga kotak), karena tagihan bea cukai memang cuma tiga
   pos itu.
------------------------------------------------------------------ */

/* Tarif PPN yang dipakai di lapangan. 1,1% berlaku untuk jasa
   pengurusan transportasi (nilai lain 11% x 10% dari peredaran),
   11% untuk jasa biasa. 0 berarti pos itu memang tidak dipungut. */
const FUND_PPN_RATES = [0, 1.1, 11];

/* Potongan PPH 23 atas jasa. Tarifnya tetap 2%.

   DASARNYA NILAI BARIS, BUKAN PPN-nya. Untuk Agency Fee 150.000
   dengan PPN 1.1% (1.650), PPH dihitung dari 150.000 — bukan dari
   1.650. Dan hanya baris yang DIPUNGUT PPN yang ikut dihitung:
   pos tanpa PPN (storage) di luar objek PPH 23 ini.

   PPH 23 YANG TERTULIS dibulatkan biasa ke rupiah penuh: 9.077.683 x 2%
   = 181.553,66 -> 181.554, persis angka di invoice forwarder.

   TOTAL (IDR, fundLineTotals) TIDAK dijumlah dari angka-angka bulat itu,
   tetapi dari hitungan TEPAT -- Total Nilai + PPN + PPH 23 apa adanya --
   lalu dibulatkan KE ATAS sekali: 10.518.322 + 99.855 - 181.553,66 =
   10.436.623,34 -> 10.436.624. Karena itu TOTAL bisa 1 rupiah di atas
   Total Nilai + Total PPN - PPH 23 yang tertulis (10.436.623), sama
   seperti invoice-nya. Cara akunting ini menghasilkan TOTAL invoice
   forwarder sungguhan (10.436.624, WIDE 13.508.592, PRIME 8.758.012,
   23.592.861) -- lihat pengujian. */
const FUND_PPH23_RATE = 2;

/* STATUS PAJAK PENAGIH (PKP / PTKP) & TARIF PPH 23 PER BARIS.

   Tiap baris rincian punya status pajak penagihnya (`pkp`, kolom PKP):
     - PKP (bawaan; data lama tanpa isian ini = PKP): PPN menurut kolom PPN
       (%), dan PPH 23 dipotong hanya bila baris itu DIPUNGUT PPN -- pos
       tanpa PPN (storage, talangan) di luar objek PPH 23, seperti dulu.
     - PTKP, Perusahaan Tidak Kena Pajak (`pkp: "nonpkp"` -- nilai
       tersimpannya tetap, yang berganti hanya labelnya; dulu "Non PKP"):
       TANPA PPN, tetapi PPH 23-nya TETAP
       dipotong -- mis. ISPM Charge yang ditagihkan pihak bukan PKP. Kolom
       PPN (%)-nya terkunci "—".
   Tarif PPH 23 juga per baris (`pphRate`, kolom PPH (%)): 2% (bawaan,
   data lama tanpa isian ini) atau 2,5%. PPH per baris = nilai baris x
   tarifnya; diskon ikut mengurangi dasarnya dengan tarif diskon itu. */
const FUND_PPH_RATES = [2, 2.5];
const FUND_NON_PKP = "nonpkp";
const fundLineNonPkp = (b) => !!b && String(b.pkp || "").toLowerCase() === FUND_NON_PKP;
function fundLinePphRate(b) {
  const r = parseLooseNumber(b && b.pphRate);
  return FUND_PPH_RATES.includes(r) ? r : FUND_PPH23_RATE;
}
// Baris yang dipotong PPH 23: PTKP, atau PKP yang dipungut PPN
const fundLineKenaPph = (b) => fundLineNonPkp(b) || fundLineRate(b) > 0;
/* Label tarif PPH 23 sebuah pengajuan: "2%", "2.5%", atau "2% / 2.5%" bila
   barisnya bertarif campuran (totals.tarifPph). */
function fundLabelTarifPph(tarif) {
  const daftar = (Array.isArray(tarif) && tarif.length ? tarif : [FUND_PPH23_RATE]).slice().sort((a, b) => a - b);
  return daftar.map((r) => `${r}%`).join(" / ");
}

/* PPN PER BARIS MENGIKUTI VENDORNYA (fund-vendor-aturan.js):
     - PRIME (dan mata uang selain IDR): sampai 2 desimal (sen) --
       16.873.095,68 x 1,1% = 185.604,05248 -> 185.604,05. Angka bulat
       tetap tampil tanpa ".00" (formatNilai).
     - WIDE dan vendor lain (IDR): RUPIAH PENUH per baris, ke rupiah
       terdekat -- 1.291.512 x 1,1% = 14.206,632 -> 14.207.
   Total PPN dan TOTAL sesudahnya dibulatkan ke rupiah penuh (fundLineTotals).

   Pembulatannya memakai BILANGAN BULAT (nilai dalam sen x tarif), bukan
   pecahan biner: 2.902,50 x 11% = 319,275 tepat setengah sen dan harus
   naik ke 319,28, tetapi hitungan pecahan biner menurunkannya ke 319,27.
   Setengah dibulatkan menjauhi nol, jadi baris diskon seukuran pos yang
   didiskon membatalkan PPN pos itu sampai satuan terakhir. Penjumlahan PPN
   juga dalam sen (fundBulatSen) supaya total tidak membawa derau biner
   seperti 0.30000000000000004. */
const FUND_SEN = 100;
const fundSen = (v) => Math.round((Number(v) || 0) * FUND_SEN); // rupiah -> sen (bilangan bulat)
const fundBulatSen = (v) => fundSen(v) / FUND_SEN || 0; // 2 desimal, tanpa derau biner dan tanpa -0

/* ANGKA TOTAL DALAM RUPIAH PENUH, DIBULATKAN KE ATAS. PPN per baris boleh
   2 desimal (di atas), tetapi Total PPN dan TOTAL yang dibayar -- yang
   tertulis di kaki form, surat cetak, dan Terbilang -- dibulatkan ke rupiah
   penuh sesuai hitungan akunting: 8.758.011,35 -> 8.758.012, berapa pun
   pecahannya. TOTAL dihitung dari nilai TEPAT-nya lalu dibulatkan ke atas
   sekali (fundLineTotals, lihat FUND_PPH23_RATE), dan Terbilang selalu
   sama dengan TOTAL.

   Hanya untuk IDR. Pengajuan dalam mata uang lain (USD) tetap memakai sen:
   1.213,71 dolar tidak boleh menjadi 1.214. Mata uang kosong = IDR, seperti
   di seluruh aplikasi (p.currency || "IDR"). */
const fundRupiahPenuh = (mata) => {
  const kode = String(mata == null ? "" : mata).trim().toUpperCase();
  return kode === "" || kode === "IDR";
};
// Sen (bilangan bulat) -> rupiah penuh, ke atas; `|| 0` supaya tanpa -0
const fundNaikRupiah = (sen) => Math.ceil(sen / FUND_SEN) || 0;

/* PPN PER BARIS sampai 2 desimal (true) atau rupiah penuh (false) untuk
   pengajuan ini. Mata uang selain IDR: selalu sen (1.213,71 dolar tidak
   boleh jadi 1.214). IDR: ikut vendornya -- hanya vendor yang menulis PPN
   per barisnya dengan desimal (PRIME) yang 2 desimal; WIDE dan vendor lain
   rupiah penuh. Lihat fund-vendor-aturan.js. */
const fundPpnSen = (mata, payee) => !fundRupiahPenuh(mata) || fundVendorPpnDesimal(payee);

/* NILAI RUPIAH TERSIMPAN -- dua bentuk:
     - ANGKA (payload.lines[].amount = 16873095.68): pengajuan yang
       disimpan sejak kotak nilai memakai gaya ketik aplikasi;
     - TEKS: pengajuan lama, yang menyimpan ketikan gaya Indonesia
       ("16.873.095,68": titik ribuan, koma desimal), dan angka polos
       hasil impor invoice ("8153951").
   Teks SELALU dibaca dengan aturan Indonesia -- teks gaya baru tidak
   pernah tersimpan (fundBarisDariSimpanan mengubahnya jadi angka). */
function parseRupiah(v) {
  if (v == null || v === "") return 0;
  if (typeof v === "number") return isFinite(v) ? v : 0;
  // Rumus yang belum dihitung ("=1000+") bukan angka -- jangan dibaca
  // sebagian ("1000") seolah-olah nilainya.
  if (/^\s*=/.test(String(v))) return 0;
  const bersih = String(v)
    .replace(/[^\d.,-]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const n = Number(bersih);
  return isFinite(n) ? n : 0;
}

/* NILAI RUPIAH -- di layar DAN di surat cetak: koma ribuan, titik
   desimal ("16,873,095.68"), sama dengan kotak angka yang diketik.
   Desimal ditulis hanya kalau memang ada -- angka bulat tidak diberi
   ".00" supaya tabelnya tidak penuh nol yang tidak berarti. Berawalan
   mata uang: frNilai (fund-request-print.js). */
function formatNilai(n) {
  const x = Number(n) || 0;
  const desimal = Math.round(x * 100) % 100 !== 0;
  return angkaLokal(x, "en-US", {
    minimumFractionDigits: desimal ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

/* FORMAT KETIKAN NOMINAL: koma ribuan, titik desimal -- titik di papan
   angka langsung jadi desimal.
     "133434343" -> "133,434,343"     "420.5" -> "420.5"
   Koma yang diketik dibuang lalu disusun ulang (koma hanya pemisah
   ribuan); desimal dibatasi dua angka (sen). Tempelan bergaya Indonesia
   -- titik ribuan berulang ("1.000.000") atau koma desimal sesudah
   titik ribuan ("59.883.994,65") -- dikenali lalu ditulis ulang. */
function formatRupiahKetik(mentah) {
  if (typeof mentah === "number") {
    return isFinite(mentah) && mentah !== 0 ? formatNilai(mentah) : "";
  }
  const teks = String(mentah == null ? "" : mentah);
  const negatif = /^\s*-/.test(teks);
  let s = teks.replace(/[^\d.,]/g, "");
  if (/^\d{1,3}(\.\d{3}){2,}(,\d*)?$/.test(s) || /^\d{1,3}(\.\d{3})+,\d*$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  s = s.replace(/,/g, "");
  if (!s) return negatif ? "-" : "";
  const titik = s.indexOf(".");
  const bulat = (titik >= 0 ? s.slice(0, titik) : s).replace(/^0+(?=\d)/, "");
  const berkelompok = bulat.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const hasil = titik >= 0
    ? `${berkelompok || "0"}.${s.slice(titik + 1).replace(/\./g, "").slice(0, 2)}`
    : berkelompok;
  return (negatif ? "-" : "") + hasil;
}

/* formatRumusKetik(): koma ribuan di dalam rumus yang sedang diketik --
   kini di ui/number-input.js, dipakai juga kotak angka tabel barang. */

/* Kursor tetap di antara karakter yang sama setelah koma ribuan
   disisipkan atau dipindah -- dihitung dari jumlah karakter BUKAN koma
   di kirinya (angka & titik desimal; untuk rumus juga operatornya),
   bukan dari posisi karakter yang bergeser tiap kali koma bertambah. */
function formatKotakRupiah(el) {
  const sebelum = el.value;
  const rumus = adalahRumus(sebelum); // "=1+1" maupun "1+1"
  const berarti = rumus ? /[^,]/ : /[\d.]/;
  const kiri = [...sebelum.slice(0, el.selectionStart || 0)].filter((c) => berarti.test(c)).length;
  const sesudah = rumus ? formatRumusKetik(sebelum) : formatRupiahKetik(sebelum);
  if (sesudah === sebelum) return;
  el.value = sesudah;
  let pos = sesudah.length;
  if (kiri === 0) pos = !rumus && /^-/.test(sesudah) ? 1 : 0;
  else {
    for (let i = 0, n = 0; i < sesudah.length; i++) {
      if (berarti.test(sesudah[i]) && ++n === kiri) { pos = i + 1; break; }
    }
  }
  try { el.setSelectionRange(pos, pos); } catch (err) { /* kotak tanpa kursor */ }
}

function fundLineAmount(baris) {
  return parseRupiah(baris && baris.amount);
}

// Tarif PPN baris; PTKP selalu tanpa PPN (fundLineNonPkp)
function fundLineRate(baris) {
  if (fundLineNonPkp(baris)) return 0;
  const r = parseLooseNumber(baris && baris.ppnRate);
  return FUND_PPN_RATES.includes(r) ? r : 0;
}

/* RUMUS DI KOTAK NILAI -- hitungRumus() & adalahRumus() kini di
   ui/number-input.js: pengurai yang sama dipakai kotak Unit Price, Neto &
   Bruto tabel barang. */

/* Menghitung rumus di satu kotak. true = kotaknya kini berisi angka
   (atau memang bukan rumus); false = rumusnya tidak valid -- kotak
   ditandai merah dan teksnya dibiarkan supaya bisa diperbaiki. */
function terapkanRumusKotak(el, persen) {
  if (!adalahRumus(el.value)) {
    el.classList.remove("fl-rumus-salah");
    el.removeAttribute("title");
    return true;
  }
  const hasil = hitungRumus(el.value);
  if (!isFinite(hasil)) {
    el.classList.add("fl-rumus-salah");
    el.title = tt(
      "Rumusnya salah. Contoh: =1,000+500, =2,200,000*10%, =(1,000+500)/2",
      "Invalid formula. Examples: =1,000+500, =2,200,000*10%, =(1,000+500)/2",
    );
    return false;
  }
  el.classList.remove("fl-rumus-salah");
  el.removeAttribute("title");
  const bulat = Math.round(hasil * 100) / 100;
  el.value = persen ? String(bulat) : bulat === 0 ? "0" : formatRupiahKetik(bulat);
  return true;
}

/* Isi kotak nilai -> larik fundLines: ANGKA (rupiah, atau persen untuk
   diskon persen). Kotak kosong / hanya "-" = "", rumus yang belum
   dihitung tetap teks (penyimpanannya ditolak validateDocNumForm). */
function nilaiKotakDana(teks, persen) {
  const v = String(teks == null ? "" : teks);
  if (adalahRumus(v)) return v;
  if (!v.trim() || v.trim() === "-") return "";
  return persen ? parsePersenDiskon(v) : parseInputNumber(v);
}

/* Baris tersimpan -> larik form: SALINAN (mengubah form tidak menyentuh
   data riwayat yang sedang dibuka) dengan nilai berupa angka. Teks =
   data lama gaya Indonesia / angka polos hasil impor (parseRupiah). */
function fundBarisDariSimpanan(b) {
  const salinan = Object.assign({}, b);
  const v = salinan.amount;
  if (typeof v === "string" && v.trim() && !adalahRumus(v)) {
    salinan.amount = barisDiskon(salinan) && salinan.discType === "pct" ? parsePersenDiskon(v) : parseRupiah(v);
  }
  return salinan;
}

/* ------------------------------------------------------------------
   DISKON SEBAGAI BARIS SENDIRI

   Diskon ditulis sebagai baris rincian tersendiri (mis. "Base
   Discount") yang nilainya MENGURANGI, bukan menambah -- persis seperti
   di tagihan forwarder. Nilainya rupiah langsung, atau PERSEN dari pos
   BIAYA terdekat di atasnya (jadi letakkan baris diskon tepat di bawah
   pos yang didiskon).

   Baris diskon punya tarif PPN sendiri, dan tarif itu MENGURANGI PPN:
   diskon 1.987.451 bertarif 1,1% memotong PPN 21.862. Hasilnya sama
   persis dengan PPN yang dihitung dari nilai setelah diskon -- cara
   tagihan berdiskon dihitung. Bawaannya mengikuti tarif pos di atasnya;
   "—" berarti diskon itu tidak mengurangi dasar pajak. Dasar PPH 23
   ikut berkurang dengan cara yang sama.
------------------------------------------------------------------ */
const FUND_JENIS_DISKON = "diskon";
const barisDiskon = (b) => !!b && b.jenis === FUND_JENIS_DISKON;

function parsePersenDiskon(v) {
  if (adalahRumus(v)) return 0;
  const n = parseFloat(String(v == null ? "" : v).replace(",", ".").replace(/[^\d.]/g, ""));
  return isFinite(n) ? Math.min(Math.max(n, 0), 100) : 0;
}

/* Data dengan model diskon LAMA -- kolom diskon di setiap pos, sempat
   dipakai sebentar -- dipecah jadi pos + baris diskon tepat di
   bawahnya. Totalnya tidak berubah: tarif PPN baris diskonnya sama
   dengan posnya, dan diskon persen dihitung dari pos yang sama. */
function normalisasiBarisDana(lines) {
  const hasil = [];
  (Array.isArray(lines) ? lines : []).forEach((b) => {
    if (!b) return;
    if (barisDiskon(b)) {
      hasil.push(b);
      return;
    }
    const { disc, discType, ...pos } = b;
    hasil.push(pos);
    if (String(disc == null ? "" : disc).trim() !== "" && parseRupiah(disc) !== 0) {
      hasil.push({
        jenis: FUND_JENIS_DISKON,
        desc: "Diskon",
        amount: String(disc),
        discType: discType === "rp" ? "rp" : "pct",
        ppnRate: pos.ppnRate,
      });
    }
  });
  return hasil;
}

/* Nilai rupiah BERTANDA setiap baris: pos biaya positif, diskon
   negatif. Diskon persen butuh pos di atasnya, jadi dihitung berurutan
   untuk seluruh tabel, bukan per baris. */
function fundLineValues(lines) {
  let dasar = 0;
  return (Array.isArray(lines) ? lines : []).map((b) => {
    if (!barisDiskon(b)) {
      const v = fundLineAmount(b);
      dasar = v;
      return v;
    }
    const v = b.discType === "pct"
      ? Math.round((dasar * parsePersenDiskon(b.amount)) / 100)
      : Math.abs(parseRupiah(b.amount));
    return v ? -v : 0;
  });
}

/* PPN dari nilai bertanda sebuah baris (negatif untuk diskon).

   `perSen` (bawaan true): dibulatkan ke 2 desimal -- lihat FUND_SEN di atas.
   false: dibulatkan ke RUPIAH PENUH, rupiah terdekat per baris dengan
   setengah menjauhi nol, seperti vendor yang menulis PPN per barisnya dalam
   rupiah (WIDE). Nilai barisnya tetap dibaca sampai sen: 2.902,50 x 11% =
   319,275 -> 319. */
function fundLinePpnNilai(nilai, baris, perSen = true) {
  const sen = fundSen(nilai);
  // Tarif dalam per-sepuluh-ribu supaya bulat: 1,1% = 110, 11% = 1100.
  const tarif = Math.round(fundLineRate(baris) * 100);
  const kali = Math.abs(sen) * tarif; // sen x tarif x 100: bilangan bulat, tepat
  // PPN dalam sen = kali / 10.000; dalam rupiah penuh = kali / 1.000.000
  const pembagi = perSen ? 10000 : 10000 * FUND_SEN;
  const sisa = kali % pembagi;
  const bulat = (kali - sisa) / pembagi + (sisa * 2 >= pembagi ? 1 : 0); // setengah naik, menjauhi nol
  return bulat === 0 ? 0 : (sen < 0 ? -bulat : bulat) / (perSen ? FUND_SEN : 1);
}

/* PPN dibulatkan ke RUPIAH PENUH. Hanya untuk baris ber-grupPpn (impor
   invoice FedEx / DHL), yang meniru vendornya: PPN di invoice mereka
   ditulis dalam rupiah penuh. Lihat fundLinePpnDaftar. */
function fundLinePpnRupiah(nilai, baris) {
  const p = Math.round((nilai * fundLineRate(baris)) / 100);
  return p === 0 ? 0 : p;
}

const fundGrupPpn = (b) => String((b && b.grupPpn) || "").trim();

/* PPN PER BARIS -- dengan KELOMPOK PEMBULATAN.

   Baris biasa: tiap baris dibulatkan sendiri (seperti tagihan forwarder,
   yang menulis PPN per baris) -- ke 2 desimal untuk PRIME dan mata uang
   selain IDR, ke rupiah penuh untuk WIDE dan vendor lain (fundPpnSen) --
   dan PPN total adalah jumlah PPN baris-barisnya.

   Baris ber-grupPpn sama -- komponen satu AWB FedEx: freight, diskon,
   surcharge -- mengikuti vendornya, yang menulis PPN dalam RUPIAH PENUH:
   dibulatkan SEKALI dari jumlahnya, persis cara vendor itu menghitung
   PPN-nya, lalu dibagikan lagi ke tiap baris (sisa pembulatan terbesar
   dulu). Kolom PPN per baris tetap menjumlah tepat ke total, dan
   totalnya sama dengan invoice sampai rupiah terakhir -- karena itu
   baris ber-grupPpn tidak ikut 2 desimal.

   `mata` & `payee` = mata uang dan "Dibayarkan Kepada" pengajuannya; tanpa
   keduanya, IDR tanpa vendor -> rupiah penuh. */
function fundLinePpnDaftar(daftar, nilai, mata, payee) {
  const perSen = fundPpnSen(mata, payee);
  const hasil = daftar.map((b, i) => (fundGrupPpn(b) ? fundLinePpnRupiah(nilai[i], b) : fundLinePpnNilai(nilai[i], b, perSen)));
  const grup = new Map();
  daftar.forEach((b, i) => {
    const g = fundGrupPpn(b);
    if (!g) return;
    const k = g + "|" + fundLineRate(b);
    if (!grup.has(k)) grup.set(k, []);
    grup.get(k).push(i);
  });
  grup.forEach((idx) => {
    if (idx.length < 2) return;
    const tarif = fundLineRate(daftar[idx[0]]);
    const mentah = idx.map((i) => (nilai[i] * tarif) / 100);
    let selisih = Math.round(mentah.reduce((x, y) => x + y, 0)) - idx.reduce((x, i) => x + hasil[i], 0);
    const urut = idx
      .map((i, j) => ({ i, sisa: mentah[j] - hasil[i] }))
      .sort((a, b) => (selisih > 0 ? b.sisa - a.sisa : a.sisa - b.sisa));
    for (let n = 0; selisih !== 0 && n < urut.length * 2; n++) {
      const x = urut[n % urut.length];
      const langkah = selisih > 0 ? 1 : -1;
      hasil[x.i] += langkah;
      selisih -= langkah;
    }
  });
  return hasil.map((v) => (v === 0 ? 0 : v));
}

/* PPH 23 PER BARIS (kolom PPH (Rp) rincian): nilai bertanda baris x tarif
   PPH-nya (fundLinePphRate), hanya baris yang dipotong (fundLineKenaPph);
   dibulatkan seperti PPN barisnya -- 2 desimal untuk vendor ber-PPN bersen
   (PRIME) & mata uang selain IDR, rupiah penuh selain itu. Tampilan saja:
   Total PPH 23 dihitung sekali dari jumlah tepatnya (fundTotalKelompok). */
function fundLinePphDaftar(daftar, nilai, mata, payee) {
  const perSen = fundPpnSen(mata, payee);
  return daftar.map((b, i) => {
    if (!fundLineKenaPph(b)) return 0;
    const sen = fundSen(nilai[i]);
    const kali = Math.abs(sen) * Math.round(fundLinePphRate(b) * 10); // sen x tarif x 10: bilangan bulat
    const pembagi = perSen ? 1000 : 1000 * FUND_SEN;
    const sisa = kali % pembagi;
    const bulat = (kali - sisa) / pembagi + (sisa * 2 >= pembagi ? 1 : 0);
    return bulat === 0 ? 0 : (sen < 0 ? -bulat : bulat) / (perSen ? FUND_SEN : 1);
  });
}

/* Bilangan bulat `x` (dalam 1/`satuan`) -> satuan terdekat, setengah menjauhi nol */
function fundBulatSatuan(x, satuan) {
  const a = Math.abs(x);
  const sisa = a % satuan;
  const n = (a - sisa) / satuan + (sisa * 2 >= satuan ? 1 : 0);
  return (x < 0 ? -n : n) || 0;
}

/* Total yang bisa DIUBAH sendiri per dokumen (payload.totalManual[id].bagian,
   lihat fundTotalKelompok), selain GRAND TOTAL / TOTAL dokumen. */
const FUND_TOTAL_BAGIAN = ["totalNilai", "totalDiskon", "totalPpn", "pph"];

/* Seluruh angka lembar rincian, dihitung dari satu tempat supaya form
   dan surat cetak tidak mungkin menampilkan total yang berbeda.

   `mata` = mata uang pengajuan. IDR (juga kosong): Total PPN dibulatkan ke
   rupiah penuh ke atas, Total Diskon & PPH 23 ke rupiah terdekat, dan TOTAL
   ke atas dari hitungan tepatnya (lihat FUND_PPH23_RATE) -- lihat
   fundRupiahPenuh. Mata uang lain: Total Nilai, Diskon, DPP, PPN dan TOTAL
   sampai sen; PPH 23 ke satuan terdekat, seperti sebelumnya.

   `payee` = "Dibayarkan Kepada": menentukan PPN per baris 2 desimal (PRIME)
   atau rupiah penuh (selain itu) -- fundPpnSen.

   BEBERAPA DOKUMEN (invoice + invoice / debit note, kolom `dok` tiap
   baris): tiap dokumen adalah tagihan sendiri dengan Total PPN, PPH 23
   dan TOTAL-nya sendiri -- dibulatkan sendiri-sendiri dengan aturan di
   atas, persis seperti tertulis di masing-masing dokumen vendor. Total
   pengajuan = JUMLAH total per dokumen, jadi angka per dokumen di form,
   Detail dan surat cetak selalu menjumlah tepat ke TOTAL-nya (membulatkan
   gabungannya sekali bisa selisih 1 rupiah dari jumlah dokumennya).
   Rinciannya ada di `perDokumen`: [{ id, totalNilai, ..., grandTotal }],
   dokumen utama ("") lebih dulu.

   `dokumen` (opsional) = daftar dokumen tambahan pengajuannya
   (payload.dokumen / fundDokumen): baris yang dokumennya sudah tidak ada
   dihitung di dokumen utama -- sama dengan pengelompokan tampilannya --
   dan urutan `perDokumen` mengikuti daftar itu. */
const fundDokBaris = (b, idSah) => {
  const dok = String((b && b.dok) || "");
  return dok && (!idSah || idSah.has(dok)) ? dok : "";
};

/* `manual` (opsional) = TOTAL yang disesuaikan pengguna per dokumen
   (payload.totalManual, lihat fundSesuaikanManual): grandTotal dokumen itu
   memakai angka manualnya selama rinciannya belum berubah. Hasilnya juga
   membawa grandTotalHitung (hitungan rumus) dan `manual` (ada penyesuaian). */
function fundLineTotals(lines, mata, payee, dokumen, manual) {
  const daftar = normalisasiBarisDana(lines);
  const nilai = fundLineValues(daftar);
  const ppnBaris = fundLinePpnDaftar(daftar, nilai, mata, payee);
  const daftarDok = (Array.isArray(dokumen) ? dokumen : []).filter((d) => d && d.id).map((d) => String(d.id));
  const idSah = Array.isArray(dokumen) ? new Set(daftarDok) : null;
  const kelompok = new Map([["", []]]);
  daftar.forEach((b, i) => {
    const k = fundDokBaris(b, idSah);
    if (!kelompok.has(k)) kelompok.set(k, []);
    kelompok.get(k).push(i);
  });
  if (!kelompok.get("").length && kelompok.size > 1) kelompok.delete("");
  const urutan = [...kelompok.keys()].sort((a, b) => (a === "" ? -1 : b === "" ? 1 : 0) || (daftarDok.indexOf(a) - daftarDok.indexOf(b)));
  const perSen = fundPpnSen(mata, payee);
  const bagianManual = (id) => {
    const m = manual && typeof manual === "object" ? manual[id] : null;
    return m && typeof m === "object" && m.bagian && typeof m.bagian === "object" ? m.bagian : null;
  };
  const perDokumen = urutan.map((id) =>
    fundSesuaikanManual(Object.assign({ id }, fundTotalKelompok(daftar, nilai, ppnBaris, kelompok.get(id), mata, perSen, bagianManual(id))), manual, mata));
  if (perDokumen.length === 1) {
    const { id, ...satu } = perDokumen[0];
    return Object.assign(satu, { perDokumen });
  }
  const jumlah = (k) => perDokumen.reduce((x, d) => x + d[k], 0);
  const rupiah = fundRupiahPenuh(mata);
  const rapi = (v) => (rupiah ? v : fundBulatSen(v));
  return {
    totalNilai: rapi(jumlah("totalNilai")),
    totalDiskon: rapi(jumlah("totalDiskon")),
    totalNet: rapi(jumlah("totalNet")),
    totalPpn: rapi(jumlah("totalPpn")),
    dppPpn: rapi(jumlah("dppPpn")),
    dppPph: rapi(jumlah("dppPph")),
    pph: jumlah("pph"),
    grandTotal: rapi(jumlah("grandTotal")),
    grandTotalHitung: rapi(jumlah("grandTotalHitung")),
    tarifPph: [...new Set([].concat(...perDokumen.map((d) => d.tarifPph || [])))].sort((a, b) => a - b),
    manual: perDokumen.some((d) => d.manual),
    adaManual: perDokumen.some((d) => d.adaManual),
    manualBagian: {},
    perDokumen,
  };
}

/* Total seluruh pengajuan dari payload-nya -- rincian, mata uang, vendor,
   dokumen tambahan DAN total manualnya. Pemakai payload (surat cetak, detail,
   ekspor, laporan, biaya kiriman) memanggil ini supaya angka TOTAL-nya sama
   di mana-mana. */
function fundTotalsPengajuan(p) {
  const d = p || {};
  return fundLineTotals(d.lines, d.currency, d.payee, d.dokumen || [], d.totalManual);
}

/* ==================================================================
   TOTAL MANUAL (GRAND TOTAL YANG BISA DIUBAH)

   TOTAL hitungan form kadang berselisih Rp 1 dari TOTAL invoice / hitungan
   finance: vendor membulatkan PPN & PPH 23 per baris, form membulatkan
   sekali dari hitungan tepatnya (lihat FUND_PPH23_RATE). Pengguna boleh
   menyesuaikan TOTAL tiap dokumen -- pengajuan satu dokumen: GRAND TOTAL-nya.
   Disimpan di payload.totalManual:
     { [id dokumen; "" = dokumen utama]: { nilai, hitung } }
   `hitung` = TOTAL hitungan rumus SAAT disesuaikan. Begitu rinciannya
   berubah (hitungan baru != hitung) penyesuaian itu tidak berlaku lagi:
   angka manual untuk rincian lama tidak pernah diam-diam terbawa ke rincian
   yang sudah lain. PPN & PPH 23 tetap hitungan rumus -- yang disesuaikan
   hanya jumlah yang dibayarkan (Terbilang surat, ekspor, laporan).
================================================================== */
function fundSesuaikanManual(d, manual, mata) {
  d.grandTotalHitung = d.grandTotal;
  d.manual = false;
  // Total mana pun yang diubah sendiri (Total Nilai, Diskon, PPN, PPH 23 -- fundTotalKelompok -- atau TOTAL ini)
  d.adaManual = !!(d.manualBagian && Object.keys(d.manualBagian).length);
  const m = manual && typeof manual === "object" ? manual[d.id] : null;
  if (!m || typeof m !== "object" || m.nilai == null || m.nilai === "") return d;
  const nilai = Number(m.nilai);
  if (!isFinite(nilai) || nilai < 0 || fundSen(m.hitung) !== fundSen(d.grandTotal) || fundSen(nilai) === fundSen(d.grandTotal)) return d;
  d.grandTotal = fundRupiahPenuh(mata) ? Math.round(nilai) : fundBulatSen(nilai);
  d.manual = true;
  d.adaManual = true;
  return d;
}

/* Pengajuan ini memakai total manual (TOTAL, PPN, PPH 23, ...) yang masih berlaku? */
const fundTotalAdaManual = (p) => {
  const d = p || {};
  return !!(Array.isArray(d.lines) && d.lines.length && d.totalManual && fundTotalsPengajuan(d).perDokumen.some((x) => x.adaManual));
};

/* Total SATU kelompok baris (seluruh pengajuan, atau satu dokumennya):
   `indeks` = nomor baris di `daftar` yang masuk kelompok ini. Nilai &
   PPN per baris dihitung sekali untuk seluruh tabel (diskon persen
   memakai pos di atasnya), lalu dijumlah di sini.

   TOTAL PPN (IDR):
     - vendor ber-PPN bersen (PRIME): jumlah PPN baris (2 desimal)
       dibulatkan KE ATAS -- 93.978,35 -> 93.979;
     - vendor lain (WIDE, FedEx, DHL, ...): JUMLAH PPN TEPAT (sebelum
       dibulatkan per baris / per AWB) dibulatkan SEKALI ke rupiah
       terdekat -- 59.409.065 x 1,1% = 653.499,715 -> 653.500, seperti
       invoice FedEx 873239376. Dulu yang dijumlah PPN yang sudah
       dibulatkan per AWB (115.851 + 166.130 + 371.518 = 653.499), sehingga
       Total PPN & GRAND TOTAL kurang Rp 1 dari invoice. Kolom PPN per
       baris tetap angka bulat per baris, seperti di invoice vendornya.
   TOTAL PPH 23: jumlah tepat nilai x tarif PPH baris yang dipotong
   (fundLineKenaPph: PTKP, atau dipungut PPN), dibulatkan sekali.
   GRAND TOTAL (IDR): dari hitungan TEPAT, dibulatkan ke atas sekali (lihat
   FUND_PPH23_RATE) -- nilai tepat + Total PPN + PPH 23 tepat.

   `bagian` (opsional) = total yang DIUBAH SENDIRI pengguna untuk kelompok
   ini (payload.totalManual[id].bagian): { totalNilai | totalDiskon |
   totalPpn | pph: { nilai, hitung } }. Seperti GRAND TOTAL manual, angka
   itu berlaku selama hitungan rumusnya masih `hitung` -- rincian berubah =
   penyesuaiannya lepas. Total yang diubah menggantikan hitungannya di
   GRAND TOTAL: PPN 653.499 diubah ke 653.500 -> GRAND TOTAL ikut naik. */
function fundTotalKelompok(daftar, nilai, ppnBaris, indeks, mata, ppnBersen, bagian) {
  let totalNilai = 0;
  let totalDiskon = 0;
  let totalPpnSen = 0; // dijumlah dalam sen: tanpa derau pecahan biner
  let ppnTepat = 0; // PPN belum dibulatkan, dalam 1/1.000.000 rupiah (sen x tarif x 100): bilangan bulat
  let pphTepat = 0; // PPH 23 belum dibulatkan, dalam 1/100.000 rupiah (sen x tarif x 10): bilangan bulat
  let dppPpn = 0;
  let dppPph = 0;
  const tarifPph = new Set();
  indeks.forEach((i) => {
    const b = daftar[i];
    const v = nilai[i];
    if (v >= 0) totalNilai += v;
    else totalDiskon -= v;
    totalPpnSen += fundSen(ppnBaris[i]);
    const tarifPpn = fundLineRate(b);
    ppnTepat += fundSen(v) * Math.round(tarifPpn * 100);
    if (tarifPpn > 0) dppPpn += v;
    /* PPH 23: baris PTKP, atau baris PKP yang dipungut PPN -- dengan
       nilai bertandanya, jadi diskon ikut mengurangi dasarnya. */
    if (fundLineKenaPph(b)) {
      const tarif = fundLinePphRate(b);
      dppPph += v;
      pphTepat += fundSen(v) * Math.round(tarif * 10);
      if (v) tarifPph.add(tarif);
    }
  });
  const rupiah = fundRupiahPenuh(mata);
  /* IDR: rupiah penuh. Mata uang lain tetap bersen -- Total Nilai, Diskon
     dan DPP juga, bukan hanya PPN: 1.213,71 dolar tidak boleh menjadi
     1.214 (fundRupiahPenuh). PPh 23-nya tetap ke satuan terdekat. */
  const rapi = (v) => (rupiah ? Math.round(v) : fundBulatSen(v));
  const SATUAN = 100000; // 1/100.000 rupiah per rupiah
  const hitung = {
    totalNilai: rapi(totalNilai), // pos biaya, SEBELUM diskon
    totalDiskon: rapi(totalDiskon),
    totalPpn: rupiah ? (ppnBersen ? fundNaikRupiah(totalPpnSen) : fundBulatSatuan(ppnTepat, 10 * SATUAN)) : totalPpnSen / FUND_SEN,
    pph: Math.max(0, fundBulatSatuan(pphTepat, SATUAN)),
  };
  // Total yang diubah sendiri (masih berlaku untuk hitungan ini)
  const pakai = Object.assign({}, hitung);
  const manualBagian = {};
  FUND_TOTAL_BAGIAN.forEach((k) => {
    const m = bagian && bagian[k];
    if (!m || typeof m !== "object") return;
    const v = Number(m.nilai);
    if (!isFinite(v) || v < 0 || fundSen(m.hitung) !== fundSen(hitung[k]) || fundSen(v) === fundSen(hitung[k])) return;
    pakai[k] = rapi(v);
    manualBagian[k] = true;
  });
  const totalNet = rupiah ? pakai.totalNilai - pakai.totalDiskon : fundBulatSen(pakai.totalNilai - pakai.totalDiskon);
  let grandTotal;
  if (rupiah) {
    /* TOTAL dari hitungan TEPAT, dibulatkan ke atas sekali (FUND_PPH23_RATE),
       dalam 1/100.000 rupiah -- bilangan bulat tanpa derau pecahan biner.
       Nilai baris yang bersen (Qty x Rate tepat dari invoice, mis. 312,2 kg x
       18.138 = 5.662.683,60 tercetak 5.662.684) ikut TEPAT: WIDE menjumlah TOTAL
       dari nilai tepatnya (IN-WL2611-00037: 9.996.264,6 + 103.540 - 188.253,67 =
       9.911.550,93 -> 9.911.551). Vendor ber-PPN bersen (PRIME) menjumlah dari
       Total Nilai yang sudah dibulatkan & PPN baris bersen (23.592.860,74 ->
       23.592.861). Angka yang diubah sendiri dipakai apa adanya. */
    const netTepat = ppnBersen || manualBagian.totalNilai || manualBagian.totalDiskon
      ? totalNet * SATUAN
      : (fundSen(totalNilai) - fundSen(totalDiskon)) * (SATUAN / FUND_SEN);
    const ppnPakai = ppnBersen && !manualBagian.totalPpn ? totalPpnSen * (SATUAN / FUND_SEN) : pakai.totalPpn * SATUAN;
    const pphPakai = manualBagian.pph ? pakai.pph * SATUAN : Math.max(0, pphTepat);
    grandTotal = Math.ceil((netTepat + ppnPakai - pphPakai) / SATUAN) || 0;
  } else {
    grandTotal = fundBulatSen(totalNet + pakai.totalPpn - pakai.pph);
  }
  return {
    totalNilai: pakai.totalNilai, // pos biaya, SEBELUM diskon
    totalDiskon: pakai.totalDiskon,
    totalNet, // setelah diskon, sebelum pajak
    totalPpn: pakai.totalPpn,
    dppPpn: rapi(dppPpn), // dasar baris yang dipungut PPN
    dppPph: rapi(dppPph), // dasar baris yang dipotong PPH 23
    /* PPH 23 MEMOTONG, bukan menambah: ia dipungut pemberi kerja dan
       disetor atas nama penyedia jasa, jadi yang dibayarkan ke
       forwarder sudah dikurangi angka itu. */
    pph: pakai.pph,
    grandTotal,
    tarifPph: [...tarifPph].sort((a, b) => a - b),
    hitungBagian: hitung, // hitungan rumus tiap total, sebelum diubah sendiri
    manualBagian,
  };
}

/* ==================================================================
   TAGIHAN PER BL/AWB

   Satu invoice forwarder kerap menagih BEBERAPA kiriman sekaligus (dua
   AWB dalam satu invoice). Kalau seluruh nilainya ditautkan ke setiap
   AWB, biaya per kiriman jadi dobel: kiriman A ikut menanggung ongkos
   kiriman B.

   Tiap baris rincian bisa ditautkan ke SATU BL/AWB (`awb`, kolom BL/AWB
   di tabel rincian -- muncul begitu isian BL/AWB memuat dua nomor atau
   lebih). Baris tanpa tautan -- juga pengajuan lama dan jenis Billing --
   DIBAGI RATA ke semua BL/AWB pengajuan itu. Baris diskon tanpa tautan
   mengikuti pos di atasnya, sama seperti diskon persennya.

   Bagian tiap BL/AWB menjumlah TEPAT ke total pengajuan (sisa
   pembulatan ke bagian terbesar), jadi biaya per kiriman tidak pernah
   dobel dan tidak ada rupiah yang hilang.
================================================================== */

/* TRUCKING TIDAK DIPECAH PER BL/AWB. Angkutan darat tidak punya
   BL/AWB -- isiannya diisi nomor DO / Surat Jalan, dan beberapa nomor DO
   bukan beberapa kiriman yang harus berbagi tagihan. Seluruh pengajuan
   dihitung SATU bagian (fundBagiPerAwb), tanpa kolom BL/AWB di rincian.
   Nama lamanya ("Local Sale", "Inland Trucking") ikut, lewat fundJenisTransaksiBaku. */
function fundTanpaPecahAwb(p) {
  const v = p && p.transactionType;
  const jenis = typeof fundJenisTransaksiBaku === "function" ? fundJenisTransaksiBaku(v) : String(v || "");
  return /inland|truck/i.test(jenis);
}

/* TIPE MOBIL TRUCKING. Ongkos truk dihitung per RIT menurut tipe mobilnya,
   dan satu invoice kerap memuat beberapa mobil -- jadi tiap baris rincian
   pengajuan Trucking menyebut tipenya (`mobil`) dan jumlah ritnya (`rit`,
   kosong = 1). Kolomnya memakai lajur BL/AWB, yang tidak dipakai Trucking.
   Tipe yang sudah tertulis di uraiannya ("Trucking CDD Long Cirebon-Gresik")
   terpilih sendiri. Dibandingkan antar vendor di Banding Quotation.
   Tipe lain yang pernah dipakai di pengajuan lama ikut jadi pilihan
   (fundMobilRiwayat, diisi fundVendorMuat). */
const FUND_TIPE_MOBIL = ["GRANDMAX", "CDE ENGKEL", "CDD", "CDD LONG", "FUSO", "TRONTON"];
const FUND_MOBIL_LAIN = "__mobil-lain__";
// Tulisan lain untuk tipe yang sama
const FUND_MOBIL_SEBUTAN = { "GRAND MAX": "GRANDMAX", "GRAN MAX": "GRANDMAX", GRANMAX: "GRANDMAX", ENGKEL: "CDE ENGKEL", CDE: "CDE ENGKEL", CDDL: "CDD LONG", "COLT DIESEL DOUBLE LONG": "CDD LONG", "COLT DIESEL DOUBLE": "CDD", "COLT DIESEL ENGKEL": "CDE ENGKEL" };
let fundMobilRiwayat = [];
const fundMobilRapikan = (teks) => {
  const nama = pilihanRapikan(teks).toUpperCase();
  return FUND_MOBIL_SEBUTAN[nama] || nama;
};
const fundTipeMobil = () => FUND_TIPE_MOBIL.concat(fundMobilRiwayat);
function fundMobilCatat(nama) {
  const n = fundMobilRapikan(nama);
  if (n && !fundTipeMobil().includes(n)) fundMobilRiwayat.push(n);
  return n;
}
// Tipe mobil yang disebut sebuah uraian; yang paling panjang dulu (CDD LONG sebelum CDD)
function fundMobilDariUraian(uraian) {
  const teks = ` ${String(uraian || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ")} `;
  const sebutan = fundTipeMobil().concat(Object.keys(FUND_MOBIL_SEBUTAN)).sort((a, b) => b.length - a.length).find((x) => teks.includes(` ${x} `));
  return sebutan ? fundMobilRapikan(sebutan) : "";
}
// `mobil` belum pernah dipilih = menurut uraiannya; "" = bukan ongkos mobil (tol, bongkar, ...)
const fundMobilBaris = (b) => (barisDiskon(b) ? "" : b.mobil == null ? fundMobilDariUraian(b.desc) : b.mobil);
const fundRitBaris = (b) => parseLooseNumber(b && b.rit) || 1;
function fundPilihanMobilHtml(kini) {
  const daftar = fundTipeMobil().concat(kini && !fundTipeMobil().includes(kini) ? kini : []);
  return `<option value="">—</option>${daftar.map((n) => `<option value="${escapeAttr(n)}"${n === kini ? " selected" : ""}>${escapeHtml(n)}</option>`).join("")}<option value="${FUND_MOBIL_LAIN}">${escapeHtml(tt("+ Tipe lain…", "+ Another type…"))}</option>`;
}
// "+ Tipe lain…": namanya ditanyakan, lalu pakai(nama)
function fundMobilTambah(pakai) {
  showPrompt({
    title: tt("Tipe mobil lain", "Another truck type"),
    icon: "bi-truck",
    okText: tt("Pakai", "Use"),
    fields: [{ key: "nama", label: tt("Tipe mobil", "Truck type"), placeholder: tt("mis. WINGBOX, TRAILER 40", "e.g. WINGBOX, TRAILER 40") }],
    onSubmit: (v) => {
      const nama = fundMobilCatat(v.nama);
      if (!nama) return tt("Tipe mobil harus diisi.", "The truck type is required.");
      pakai(nama);
      return true;
    },
  });
}

/* DESCRIPTION OTOMATIS (23 Des 2026, permintaan pengguna). Jenis Pengeluaran
   Freight + Jenis Transaksi Trucking: uraian ongkos mobil terisi
   "Transportation Cost (GrandMax)" dan ikut berganti bersama tipe mobil
   barisnya. Uraian yang diketik sendiri atau terbaca dari invoice tidak
   pernah ditimpa; jenisnya diganti ke yang lain = yang terisi di sini
   dikosongkan lagi. Baris yang baru berisi uraian ini tanpa nilai masih
   dihitung baris kosong (fundBarisBerisi). */
const FUND_RE_ONGKOS_MOBIL = /^Transportation Cost(?: \([^()]+\))?$/i;
const fundUraianMobil = (mobil) => "Transportation Cost" + (mobil ? ` (${mobil === "GRANDMAX" ? "GrandMax" : fundKataJudul(mobil)})` : "");
const fundUraianOtomatis = (b) => !barisDiskon(b) && FUND_RE_ONGKOS_MOBIL.test(String(b.desc || "").trim());
const fundBarisBerisi = (b) => String(b.amount || "").trim() !== "" || (String(b.desc || "").trim() !== "" && !fundUraianOtomatis(b));
let fundUraianTerisi = false; // form ini sedang memakai uraian otomatis
function fundIsiUraianMobil() {
  const pengeluaran = document.querySelector('[data-docnum-panel="fund"] [data-dn="expenseType"]');
  const pakai = !!pengeluaran && pengeluaran.value === "Freight" && fundTanpaPecahAwb({ transactionType: fundTransaksiForm() });
  fundLines.forEach((b) => {
    if (pakai && !barisDiskon(b) && (!String(b.desc || "").trim() || fundUraianOtomatis(b))) b.desc = fundUraianMobil(fundMobilBaris(b));
    else if (!pakai && fundUraianTerisi && fundUraianOtomatis(b)) b.desc = "";
  });
  fundUraianTerisi = pakai;
}

/* "8771 4421 8723 / 877334611529" -> [{ kunci: "877144218723",
   teks: "8771 4421 8723" }, { ... }]. Pemisahnya "/", koma, titik koma,
   "|" atau baris baru; spasi DI DALAM satu nomor bukan pemisah. Nomor
   yang sama (beda tulisan) dihitung sekali. */
function fundDaftarAwb(teks) {
  const hasil = [];
  const ada = new Set();
  String(teks == null ? "" : teks)
    .split(/[\/,;|\r\n]+/)
    .forEach((x) => {
      const tampil = x.replace(/\s+/g, " ").trim();
      const kunci = kunciAlnum(tampil);
      if (!kunci || ada.has(kunci)) return;
      ada.add(kunci);
      hasil.push({ kunci, teks: tampil });
    });
  return hasil;
}

/* Komponen total satu pengajuan, dalam mata uangnya sendiri. Format
   tanpa rincian per baris (Billing, format lama) tidak punya PPN/PPh
   terpisah: seluruhnya dpp = dibayar. */
function fundTotalKomponen(p) {
  const d = p || {};
  if (Array.isArray(d.lines) && d.lines.length) {
    const jumlah = fundTotalsPengajuan(d);
    return { dpp: jumlah.totalNet, ppn: jumlah.totalPpn, pph: jumlah.pph, dibayar: jumlah.grandTotal, manual: !!(jumlah.manual || jumlah.adaManual) };
  }
  const total = typeof frTotalPengajuan === "function" ? frTotalPengajuan(d) : 0;
  return { dpp: total, ppn: 0, pph: 0, dibayar: total };
}

/* Membulatkan bagian-bagian supaya jumlahnya TEPAT `target` (metode
   sisa terbesar): tiap bagian dibulatkan ke bawah, lalu satuan yang
   tersisa diberikan satu-satu ke bagian dengan pecahan terbesar --
   kalau sama, ke bagian yang lebih besar, lalu ke yang terakhir.
   Pembagian rata 301 / 3 = 100 + 100 + 101.

   `skala` = banyaknya satuan terkecil per rupiah: 1 (bawaan) = rupiah
   penuh; FUND_SEN = sen, dipakai untuk PPN yang punya 2 desimal. */
function fundBulatkanBagian(mentah, target, skala) {
  const s = skala || 1;
  const hitung = mentah.map((v) => v * s);
  // + 1e-6: derau biner (mis. 2.9999999999999996) tidak boleh menurunkan satu satuan
  const bulat = hitung.map((v) => Math.floor(v + 1e-6));
  let sisa = Math.round(target * s) - bulat.reduce((x, v) => x + v, 0);
  if (!bulat.length) return bulat;
  const urut = hitung
    .map((v, i) => ({ i, pecahan: v - bulat[i], v }))
    .sort((a, b) => b.pecahan - a.pecahan || b.v - a.v || b.i - a.i);
  for (let n = 0; sisa > 0; n++, sisa--) bulat[urut[n % urut.length].i] += 1;
  // Total yang lebih kecil dari jumlah pembulatan ke bawah (sen): dikurangi dari pecahan terkecil
  for (let n = 0; sisa < 0; n++, sisa++) bulat[urut[urut.length - 1 - (n % urut.length)].i] -= 1;
  return s === 1 ? bulat : bulat.map((v) => v / s);
}

/* Bagian tiap BL/AWB satu pengajuan:
     [{ kunci, teks, dpp, ppn, pph, dibayar, rata, tautan }]
   rata   = (sebagian) dari baris yang dibagi rata
   tautan = ada baris yang ditautkan langsung ke BL/AWB ini
   Kosong kalau pengajuannya tidak menyebut BL/AWB. */
function fundBagiPerAwb(p) {
  const d = p || {};
  const awb = fundDaftarAwb(d.blAwb);
  if (!awb.length) return [];
  const total = fundTotalKomponen(d);
  if (awb.length === 1) return [Object.assign({}, awb[0], total, { rata: false, tautan: true })];
  // Trucking: semua nomor DO / Surat Jalan = satu bagian utuh
  if (fundTanpaPecahAwb(d)) {
    const teks = awb.map((a) => a.teks).join(" / ");
    return [Object.assign({ kunci: kunciAlnum(teks), teks }, total, { rata: false, tautan: true })];
  }

  const n = awb.length;
  const ada = new Set(awb.map((a) => a.kunci));
  // pph = PPH 23 belum dibulatkan (nilai x tarif PPH baris itu, fundLinePphRate)
  const isi = new Map(awb.map((a) => [a.kunci, { dpp: 0, ppn: 0, pph: 0, tautan: false }]));
  const bersama = { dpp: 0, ppn: 0, pph: 0 };
  const lines = Array.isArray(d.lines) && d.lines.length ? normalisasiBarisDana(d.lines) : [];
  if (lines.length) {
    const nilai = fundLineValues(lines);
    const ppn = fundLinePpnDaftar(lines, nilai, d.currency, d.payee);
    let kunciPos = "";
    lines.forEach((b, i) => {
      let k = kunciAlnum(b.awb);
      if (!ada.has(k)) k = "";
      if (barisDiskon(b)) {
        if (!k) k = kunciPos; // diskon tanpa tautan mengikuti pos di atasnya
      } else {
        kunciPos = k;
      }
      const wadah = k ? isi.get(k) : bersama;
      wadah.dpp += nilai[i];
      wadah.ppn += ppn[i];
      if (fundLineKenaPph(b)) wadah.pph += (nilai[i] * fundLinePphRate(b)) / 100;
      if (k) wadah.tautan = true;
    });
  } else {
    bersama.dpp = total.dpp;
  }
  const adaBersama = bersama.dpp !== 0 || bersama.ppn !== 0;
  const mentah = awb.map((a) => {
    const x = isi.get(a.kunci);
    return {
      dpp: x.dpp + bersama.dpp / n,
      ppn: x.ppn + bersama.ppn / n,
      pph: Math.max(0, x.pph + bersama.pph / n),
    };
  });
  const rupiah = fundRupiahPenuh(d.currency);
  /* IDR: DPP & PPN tiap bagian rupiah penuh, seperti PPH, dan menjumlah
     tepat ke totalnya. Mata uang lain: DPP & PPN sampai sen. */
  const skala = rupiah ? 1 : FUND_SEN;
  const dpp = fundBulatkanBagian(mentah.map((m) => m.dpp), total.dpp, skala);
  const ppnBagian = fundBulatkanBagian(mentah.map((m) => m.ppn), total.ppn, skala);
  const pph = fundBulatkanBagian(mentah.map((m) => m.pph), total.pph);
  const dibayar = awb.map((a, i) => fundBulatSen(dpp[i] + ppnBagian[i] - pph[i]));
  /* IDR: TOTAL dihitung dari nilai tepatnya dan dibulatkan ke atas
     (fundLineTotals), jadi bisa 1 rupiah di atas DPP + PPN - PPH yang
     tertulis. Selisih itu diberikan ke bagian yang paling jauh di bawah
     bagian tepatnya, supaya jumlah bagian tetap TEPAT TOTAL pengajuan. */
  /* TOTAL yang disesuaikan manual (fundSesuaikanManual) juga dibagi habis --
     mata uang lain per sen. */
  const satuanSisa = rupiah ? 1 : FUND_SEN;
  let sisa = rupiah || total.manual ? Math.round(total.dibayar * satuanSisa) - dibayar.reduce((x, v) => x + Math.round(v * satuanSisa), 0) : 0;
  const kurang = mentah
    .map((m, i) => ({ i, v: m.dpp + m.ppn - m.pph - dibayar[i] }))
    .sort((x, y) => y.v - x.v || dibayar[y.i] - dibayar[x.i] || y.i - x.i);
  const geser = (i, arah) => (dibayar[i] = rupiah ? dibayar[i] + arah : fundBulatSen(dibayar[i] + arah / FUND_SEN));
  for (let k = 0; sisa > 0; k++, sisa--) geser(kurang[k % kurang.length].i, 1);
  for (let k = 0; sisa < 0; k++, sisa++) geser(kurang[kurang.length - 1 - (k % kurang.length)].i, -1);
  return awb.map((a, i) => ({
    kunci: a.kunci,
    teks: a.teks,
    dpp: dpp[i],
    ppn: ppnBagian[i],
    pph: pph[i],
    dibayar: dibayar[i],
    rata: adaBersama,
    tautan: isi.get(a.kunci).tautan,
  }));
}

/* Nomor baris (mulai 1, sama dengan kolom No. di tabel) yang ditautkan
   ke BL/AWB yang TIDAK ada di isian BL/AWB -- nomornya dihapus dari
   isian sesudah ditautkan. Baris kosong tidak ikut tersimpan, jadi
   tidak diperiksa. */
function fundTautanAwbHilang(lines, blAwb) {
  const ada = new Set(fundDaftarAwb(blAwb).map((a) => a.kunci));
  const hasil = [];
  (Array.isArray(lines) ? lines : []).forEach((b, i) => {
    const k = kunciAlnum(b && b.awb);
    const berisi = b && (String(b.desc || "").trim() || String(b.amount || "").trim());
    if (k && berisi && !ada.has(k)) hasil.push(i + 1);
  });
  return hasil;
}

/* Tautan BL/AWB baris yang akan disimpan: kunci baku; dibuang kalau
   pengajuannya menagih kurang dari dua BL/AWB (tidak ada yang perlu
   dipisahkan). Tautan ke nomor yang hilang dibiarkan -- ditolak saat
   disimpan, supaya pengguna yang memutuskan. Tipe mobil & rit hanya
   tersimpan di pengajuan Trucking. */
function fundRapikanTautanAwb(lines, blAwb, transaksi) {
  const truk = fundTanpaPecahAwb({ transactionType: transaksi });
  const banyak = fundDaftarAwb(blAwb).length > 1 && !truk;
  return (Array.isArray(lines) ? lines : []).map((b) => {
    const k = kunciAlnum(b && b.awb);
    const salinan = Object.assign({}, b);
    if (k && banyak) salinan.awb = k;
    else delete salinan.awb;
    if (truk && !barisDiskon(b)) salinan.mobil = fundMobilBaris(b);
    else delete salinan.mobil;
    if (!salinan.mobil || !parseLooseNumber(b.rit)) delete salinan.rit;
    return salinan;
  });
}

/* Baris kosong bawaan: satu baris siap isi, bukan tabel kosong yang
   memaksa pengguna menekan "tambah" dulu. */
function fundLineBaru() {
  /* PPN bawaan 1,1%: itu tarif jasa pengurusan transportasi, yang
     dipungut pada hampir semua pos di tagihan forwarder. Pos yang
     memang tidak dipungut (storage) tinggal diubah ke "—". */
  return { desc: "", amount: "", ppnRate: 1.1 };
}

// Baris diskon baru: tarif PPN -- dan status PKP & tarif PPH -- mengikuti pos yang didiskonnya.
function fundLineDiskonBaru(tarif, pos) {
  const b = { jenis: FUND_JENIS_DISKON, desc: "", amount: "", discType: "rp", ppnRate: tarif };
  if (fundLineNonPkp(pos)) b.pkp = FUND_NON_PKP;
  if (pos && fundLinePphRate(pos) !== FUND_PPH23_RATE) b.pphRate = fundLinePphRate(pos);
  return b;
}

/* Baris yang disimpan: yang berisi saja, nilainya angka (fundBarisDariSimpanan).
   Baris PTKP tersimpan bertarif PPN 0 -- pembaca payload mana pun melihatnya
   tanpa PPN (di form tarif lamanya tetap diingat selama diubah). */
function fundLinesBersih(lines) {
  return normalisasiBarisDana(lines)
    .filter(fundBarisBerisi)
    .map(fundBarisDariSimpanan)
    .map((b) => (fundLineNonPkp(b) ? Object.assign(b, { ppnRate: 0 }) : b));
}

// Rumus yang belum valid -- dicegah ikut tersimpan sebagai teks.
function fundLinesRumusGagal(lines) {
  return (Array.isArray(lines) ? lines : []).some((b) => adalahRumus(b && b.amount));
}

/* ------------------------------------------------------------------
   TAMPILAN TABEL RINCIAN

   Data disimpan di satu larik `fundLines`; tabelnya digambar ulang dari
   larik itu, bukan dibaca balik dari DOM. Dengan begitu total di kaki
   tabel tidak mungkin berbeda dari apa yang nanti tersimpan.
------------------------------------------------------------------ */

let fundLines = [fundLineBaru()];

// Nilai di larik -> isi kotak (koma ribuan, titik desimal). Rumus yang belum valid dibiarkan utuh.
const isiKotakNilai = (b) =>
  adalahRumus(b.amount)
    ? b.amount
    : barisDiskon(b) && b.discType === "pct"
      ? (b.amount === "" || b.amount == null ? "" : String(parsePersenDiskon(b.amount)))
      : formatRupiahKetik(typeof b.amount === "number" ? b.amount : parseRupiah(b.amount));

const teksPpnSel = (v) => (v < 0 ? "- " + formatNilai(-v) : formatNilai(v));

function pilihanTarifHtml(b) {
  return FUND_PPN_RATES.map(
    (r) => `<option value="${r}"${fundLineRate(b) === r ? " selected" : ""}>${r === 0 ? "—" : r + "%"}</option>`,
  ).join("");
}

/* Status pajak penagih: PKP (Perusahaan Kena Pajak, bawaan) / PTKP
   (Perusahaan Tidak Kena Pajak) -- PTKP: tanpa PPN, PPH 23 tetap dipotong */
const FUND_PTKP_LABEL = "PTKP";
const fundJudulStatusPajak = () => tt("Status Pajak", "Tax Status");
function pilihanPkpHtml(b) {
  const non = fundLineNonPkp(b);
  return `<option value="pkp"${non ? "" : " selected"}>PKP</option><option value="${FUND_NON_PKP}"${non ? " selected" : ""}>${FUND_PTKP_LABEL}</option>`;
}
/* Tarif PPH 23 (2% bawaan / 2,5%). Baris yang tidak dipotong PPH (PKP tanpa
   PPN: storage, talangan) menampilkan "—", terkunci. */
function pilihanPphHtml(b) {
  if (!fundLineKenaPph(b)) return '<option value="" selected>—</option>';
  const r = fundLinePphRate(b);
  return FUND_PPH_RATES.map((x) => `<option value="${x}"${x === r ? " selected" : ""}>${x}%</option>`).join("");
}
const judulPphTerkunci = () => tt("Tanpa PPH 23, karena baris ini tidak dipungut PPN. Pilih PTKP kalau penagihnya bukan Pengusaha Kena Pajak.",
  "No PPH 23, because this line has no VAT. Choose PTKP if the biller is not VAT-registered.");

/* Nominal diskon dalam rupiah, di KOTAK BACA-SAJA sebaris dengan kotak
   isiannya -- bukan teks di bawahnya, yang membuat baris diskon lebih
   tinggi dari baris lain dan kotak-kotaknya tidak sejajar. Terutama
   untuk diskon persen, yang nilai rupiahnya tidak terlihat dari
   kotaknya sendiri; di mode Rp ia menegaskan tanda minusnya. */
const teksNominalDiskon = (v) => (v ? "- " + formatNilai(-v) : "0");

/* Jenis transaksi yang sedang dipilih di form Pengajuan Dana. */
function fundTransaksiForm() {
  const el = document.querySelector('[data-docnum-panel="fund"] [data-dn="transactionType"]');
  return el ? el.value : "";
}

/* Mata uang yang sedang dipilih di form Pengajuan Dana (kosong = IDR). */
function fundMataForm() {
  const el = document.querySelector('[data-docnum-panel="fund"] [data-dn="currency"]');
  return el ? el.value : "";
}
/* Satuan uang form Pengajuan Dana: "Rp" untuk rupiah, kodenya untuk
   mata uang lain -- judul kolom "Nilai (USD)", jumlah "USD 1,250.00".
   Dulu "(Rp)" & "Rp." tertulis mati walau Mata Uang-nya USD. */
function fundSatuanForm() {
  const kode = String(fundMataForm() || "IDR").toUpperCase();
  return kode === "IDR" ? "Rp" : kode;
}
function fundUangForm(n, minus) {
  const satuan = fundSatuanForm();
  return `${minus ? "- " : ""}${satuan === "Rp" ? "Rp." : satuan} ${formatNilai(n)}`;
}
function segarkanSatuanDana() {
  const satuan = fundSatuanForm();
  document.querySelectorAll("#fundLinesTable [data-mata-dana]").forEach((el) => {
    if (el.textContent !== satuan) el.textContent = satuan;
  });
  // Judul kartu isian di layar sempit (data-label) & label kotak nilai ikut
  const labelNilai = `${t("f.nilai")} (${satuan})`;
  document.querySelectorAll("#fundLinesBody td.fl-ppn").forEach((td) => {
    td.dataset.label = `PPN (${satuan})`;
  });
  document.querySelectorAll("#fundLinesBody td.fl-pph").forEach((td) => {
    td.dataset.label = `PPH (${satuan})`;
  });
  document.querySelectorAll('#fundLinesBody td.fl-amt:not(.fl-ppn):not(.fl-pph)').forEach((td) => {
    if (td.dataset.label) td.dataset.label = labelNilai;
    const kotak = td.querySelector('[data-fl-f="amount"]');
    if (kotak) kotak.setAttribute("aria-label", labelNilai);
  });
}

/* "Dibayarkan Kepada" yang sedang dipilih di form Pengajuan Dana. Pilihan
   "+ Tambah vendor baru…" hanya penanda sesaat (fund-vendor.js) -- bukan nama. */
function fundPayeeForm() {
  const el = document.querySelector('[data-docnum-panel="fund"] [data-dn="payee"]');
  const nama = el ? String(el.value || "") : "";
  return typeof FUND_VENDOR_BARU !== "undefined" && nama === FUND_VENDOR_BARU ? "" : nama;
}

/* BL/AWB yang sedang diketik di isian BL/AWB form Pengajuan Dana --
   kosong untuk Trucking (tidak dipecah, lihat fundTanpaPecahAwb). */
function fundAwbForm() {
  if (fundTanpaPecahAwb({ transactionType: fundTransaksiForm() })) return [];
  const el = document.querySelector('[data-docnum-panel="fund"] [data-dn="blAwb"]');
  return fundDaftarAwb(el ? el.value : "");
}

/* Sel BL/AWB satu baris: pos biaya "Dibagi rata" atau satu BL/AWB;
   diskon "Ikut pos di atas" atau satu BL/AWB. Tautan ke nomor yang
   sudah dihapus dari isian BL/AWB tetap terlihat (bertanda) supaya bisa
   dibetulkan -- menyimpannya ditolak (validateDocNumForm). */
function selAwbHtml(b, daftar) {
  const kini = kunciAlnum(b.awb);
  const ada = daftar.some((a) => a.kunci === kini);
  const pertama = barisDiskon(b) ? tt("Ikut pos di atas", "Same as line above") : tt("Dibagi rata", "Split evenly");
  return `<td class="fl-awb" data-label="BL/AWB"><select data-fl-f="awb" class="${kini && !ada ? "fl-awb-hilang" : ""}" aria-label="BL/AWB">
      <option value="">${escapeHtml(pertama)}</option>
      ${daftar.map((a) => `<option value="${escapeAttr(a.kunci)}"${a.kunci === kini ? " selected" : ""}>${escapeHtml(a.teks)}</option>`).join("")}
      ${kini && !ada ? `<option value="${escapeAttr(kini)}" selected>⚠ ${escapeHtml(kini)} — ${escapeHtml(tt("tidak ada di isian BL/AWB", "not in the BL/AWB field"))}</option>` : ""}
    </select></td>`;
}

// Sel tipe mobil & jumlah rit (Trucking), di lajur BL/AWB; baris diskon mengikuti pos di atasnya
const fundJudulMobil = () => tt("Tipe Mobil × Rit", "Truck Type × Trips");
function selMobilHtml(b) {
  if (barisDiskon(b)) return '<td class="fl-awb"></td>';
  return `<td class="fl-awb" data-label="${escapeAttr(fundJudulMobil())}"><div class="fl-mobil">
      <select data-fl-f="mobil" aria-label="${escapeAttr(tt("Tipe mobil", "Truck type"))}" data-tanpa-judul>${fundPilihanMobilHtml(fundMobilBaris(b))}</select>
      <input type="text" data-fl-f="rit" inputmode="numeric" value="${escapeAttr(b.rit || "")}" placeholder="1" aria-label="${escapeAttr(tt("Jumlah rit", "Number of trips"))}" title="${escapeAttr(tt("Jumlah rit (perjalanan) di baris ini", "Number of trips on this line"))}">
    </div></td>`;
}

// `lajur` = isi lajur BL/AWB: daftar BL/AWB (dua nomor atau lebih), "truk", atau kosong
function barisRincianHtml(b, i, v, ppn, lajur, pph) {
  const kolomAwb = lajur === "truk" ? selMobilHtml(b) : lajur && lajur.length > 1 ? selAwbHtml(b, lajur) : "";
  const tombolHapus = `
        <td class="fl-act">
          <button type="button" class="rm-row" data-fl-del="${i}" title="${escapeAttr(t("f.hapus.baris"))}" aria-label="${escapeAttr(t("f.hapus.baris"))}">
            <i class="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </td>`;
  const labelNilai = escapeAttr(`${t("f.nilai")} (${fundSatuanForm()})`);
  const kotakNilai = `<input type="text" data-fl-f="amount" inputmode="decimal" value="${escapeAttr(isiKotakNilai(b))}" placeholder="0" aria-label="${labelNilai}">`;
  /* data-label: judul kolomnya, tampil di atas isian saat tabel ini jadi
     kartu di layar sempit (docnum.css, @container tabel-isian). */
  /* Status Pajak | PPN (%) | PPN | PPH (%) | PPH. PTKP: PPN terkunci "—" (PPH tetap);
     baris PKP tanpa PPN: PPH terkunci "—". */
  const nonPkp = fundLineNonPkp(b);
  const kenaPph = fundLineKenaPph(b);
  const satuan = escapeAttr(fundSatuanForm());
  const selTarif = `
        <td class="fl-pkp" data-label="${escapeAttr(fundJudulStatusPajak())}"><select data-fl-f="pkp" aria-label="${escapeAttr(tt("Status pajak penagih: PKP / PTKP", "Biller tax status: PKP / PTKP"))}">${pilihanPkpHtml(b)}</select></td>
        <td class="fl-rate" data-label="PPN (%)"><select data-fl-f="ppnRate" aria-label="${escapeAttr(tt("Tarif PPN", "VAT rate"))}"${
          nonPkp ? ` disabled title="${escapeAttr(tt("PTKP: tanpa PPN", "PTKP: no VAT"))}"` : ""}>${pilihanTarifHtml(b)}</select></td>
        <td class="fl-amt fl-ppn" data-label="PPN (${satuan})">${teksPpnSel(ppn)}</td>
        <td class="fl-pph-rate" data-label="PPH (%)"><select data-fl-f="pphRate" aria-label="${escapeAttr(tt("Tarif PPH 23", "PPH 23 rate"))}"${
          kenaPph ? "" : ` disabled title="${escapeAttr(judulPphTerkunci())}"`}>${pilihanPphHtml(b)}</select></td>
        <td class="fl-amt fl-pph" data-label="PPH (${satuan})">${kenaPph ? teksPpnSel(pph || 0) : "—"}</td>${tombolHapus}`;
  if (!barisDiskon(b)) {
    return `
      <tr data-fl="${i}">
        <td class="fl-no">${i + 1}</td>
        <td class="fl-desc" data-label="${escapeAttr(t("f.uraian"))}"><input type="text" data-fl-f="desc" value="${escapeAttr(b.desc || "")}" placeholder="${escapeAttr(t("f.uraian"))}" aria-label="${escapeAttr(t("f.uraian"))}"></td>${kolomAwb}
        <td class="fl-amt" data-label="${labelNilai}">${kotakNilai}</td>${selTarif}
      </tr>`;
  }
  return `
      <tr data-fl="${i}" class="fl-row-diskon">
        <td class="fl-no">${i + 1}</td>
        <td class="fl-desc" data-label="${escapeAttr(t("f.uraian"))}">
          <div class="fl-desc-diskon">
            <span class="fl-tag-diskon">${escapeHtml(tt("Diskon", "Discount"))}</span>
            <input type="text" data-fl-f="desc" value="${escapeAttr(b.desc || "")}" placeholder="${escapeAttr(tt("Keterangan diskon", "Discount description"))}" aria-label="${escapeAttr(tt("Keterangan diskon", "Discount description"))}">
          </div>
        </td>${kolomAwb}
        <td class="fl-amt" data-label="${labelNilai}">
          <div class="fl-disc-in">
            ${kotakNilai}
            <select data-fl-f="discType" aria-label="${escapeAttr(tt("Jenis diskon", "Discount type"))}">
              <option value="rp"${b.discType !== "pct" ? " selected" : ""}>Rp</option>
              <option value="pct"${b.discType === "pct" ? " selected" : ""}>%</option>
            </select>
            <!-- Hasil hitungan: TANPA data-fl-f, jadi tidak pernah dibaca
                 sebagai isian, dan dilewati Tab. -->
            <input type="text" class="fl-disc-nominal" readonly tabindex="-1"
              value="${escapeAttr(teksNominalDiskon(v))}"
              aria-label="${escapeAttr(tt("Nominal diskon", "Discount amount"))}">
          </div>
        </td>${selTarif}
      </tr>`;
}

/* ==================================================================
   DOKUMEN TAGIHAN DALAM SATU PENGAJUAN
   Satu pengajuan bisa membayar beberapa tagihan: dua invoice, atau
   invoice + debit note. Dokumen UTAMA = isian No. Invoice; tambahannya
   di fundDokumen. Tiap baris rincian membawa `dok` (id dokumennya;
   kosong = dokumen utama) dan rincian ditampilkan & dicetak berkelompok
   per dokumen ("Nomor Invoice : AI2602094" lalu pos-posnya).
================================================================== */
let fundDokumen = [];
// TOTAL yang disesuaikan pengguna per dokumen -- lihat fundSesuaikanManual
let fundTotalManual = {};

const fundDokJudul = (jenis) => (jenis === "debit" ? "Nomor Debit Note" : "Nomor Invoice");
const fundDokNama = (jenis) => (jenis === "debit" ? "Debit Note" : "Invoice");

/* Nomor dokumen utama, dibaca langsung dari isian No. Invoice */
function fundDokNomorUtama() {
  const el = document.querySelector('[data-docnum-panel="fund"] [data-dn="invoiceNo"]');
  return el ? String(el.value || "").trim() : "";
}

/* Kelompok berurutan: utama dulu, lalu dokumen tambahan */
function fundDokKelompok() {
  return [{ id: "", jenis: "invoice", nomor: fundDokNomorUtama() }].concat(fundDokumen);
}

/* Baris diurutkan per kelompok (urutan stabil di dalam kelompok) --
   urutan larik = urutan tampil = urutan cetak, jadi diskon persen
   tetap mengacu ke pos di atasnya dalam kelompok yang sama. */
function fundLinesUrutkan() {
  const urut = fundDokKelompok().map((d) => d.id);
  const posisi = (b) => {
    const i = urut.indexOf(String((b && b.dok) || ""));
    return i < 0 ? 0 : i;
  };
  fundLines = fundLines.map((b, i) => ({ b, i })).sort((x, y) => posisi(x.b) - posisi(y.b) || x.i - y.i).map((x) => x.b);
}

/* Kelompok sebuah baris = id dokumennya; "" = dokumen utama. Baris yang
   dokumennya sudah tidak ada tampil di kelompok utama -- sama seperti
   di fundLinesUrutkan() dan renderFundLines(). */
function fundKelompokBaris(b) {
  const dok = String((b && b.dok) || "");
  return dok && fundDokumen.some((d) => d.id === dok) ? dok : "";
}

function setFundDokumen(list) {
  fundDokumen = (Array.isArray(list) ? list : [])
    .filter((d) => d && d.id)
    .map((d) => ({ id: String(d.id), jenis: d.jenis === "debit" ? "debit" : "invoice", nomor: String(d.nomor || ""), tanggal: String(d.tanggal || "") }));
  renderFundDokumen();
}

function fundDokumenBersih() {
  return fundDokumen.map((d) => ({ id: d.id, jenis: d.jenis, nomor: d.nomor.trim(), tanggal: d.tanggal }));
}

/* Semua nomor tagihan sebuah pengajuan (utama + tambahan) */
function fundSemuaNomor(p) {
  return [String((p && p.invoiceNo) || "").trim()]
    .concat(((p && p.dokumen) || []).map((d) => String((d && d.nomor) || "").trim()))
    .filter(Boolean);
}

function tambahFundDokumen(jenis, nomor, tanggal) {
  const id = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  fundDokumen.push({ id, jenis: jenis === "debit" ? "debit" : "invoice", nomor: String(nomor || ""), tanggal: String(tanggal || "") });
  return id;
}

function renderFundDokumen() {
  const wadah = document.getElementById("fundDokList");
  if (!wadah) return;
  wadah.innerHTML = fundDokumen.map((d) => `
    <div class="fd-baris" data-fd="${escapeAttr(d.id)}">
      <span class="fd-jenis fd-jenis--${d.jenis}">${escapeHtml(fundDokNama(d.jenis))}</span>
      <input type="text" class="form-control form-control-sm" data-fd-f="nomor" value="${escapeAttr(d.nomor)}"
        placeholder="${escapeAttr(tt(`Nomor ${fundDokNama(d.jenis)}`, `${fundDokNama(d.jenis)} number`))}"
        aria-label="${escapeAttr(tt(`Nomor ${fundDokNama(d.jenis)}`, `${fundDokNama(d.jenis)} number`))}">
      <input type="date" class="form-control form-control-sm" data-fd-f="tanggal" value="${escapeAttr(d.tanggal)}"
        title="${escapeAttr(tt("Tanggal dokumen", "Document date"))}" aria-label="${escapeAttr(tt(`Tanggal ${fundDokNama(d.jenis)}`, `${fundDokNama(d.jenis)} date`))}">
      <button type="button" class="rm-row" data-fd-del="${escapeAttr(d.id)}" title="${escapeAttr(tt("Hapus dokumen ini", "Remove this document"))}" aria-label="${escapeAttr(tt("Hapus dokumen ini", "Remove this document"))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
    </div>`).join("");
  // Tanda "sudah diajukan" ikut digambar ulang -- dari daftar yang sudah termuat (docnum-view.js)
  if (typeof dnPeriksaTagihanGandaLangsung === "function" && typeof docNumPanelEl === "function") {
    dnPeriksaTagihanGandaLangsung(docNumPanelEl("fund"), false);
  }
}

/* Judul kelompok di tabel rincian -- diperbarui saat nomornya diketik */
function perbaruiJudulKelompok() {
  fundDokKelompok().forEach((d) => {
    const el = document.querySelector(`#fundLinesBody [data-fl-grup="${d.id}"] .fl-grup-nomor`);
    if (el) el.textContent = d.nomor || tt("(nomor belum diisi)", "(number not filled)");
  });
}

// Jumlah kolom tabel rincian (judul kelompok dokumen & baris tawaran Salin ke bawah selebar tabel)
const fundKolomRincian = (pakaiAwb) => (pakaiAwb ? 10 : 9);
// Banyaknya BL/AWB di isian saat tabel terakhir digambar (Trucking: 0)
let fundAwbTergambar = 0;

function renderFundLines() {
  const body = document.getElementById("fundLinesBody");
  if (!body) return;
  fundSelaraskanIsianAwb();
  fundLines = normalisasiBarisDana(fundLines);
  if (!fundLines.length) fundLines = [fundLineBaru()];
  if (fundDokumen.length) fundLinesUrutkan();
  fundIsiUraianMobil();
  const nilai = fundLineValues(fundLines);
  const ppn = fundLinePpnDaftar(fundLines, nilai, fundMataForm(), fundPayeeForm());
  const pph = fundLinePphDaftar(fundLines, nilai, fundMataForm(), fundPayeeForm());
  // Kolom BL/AWB hanya saat pengajuan ini menagih dua BL/AWB atau lebih; Trucking: tipe mobil
  const truk = fundTanpaPecahAwb({ transactionType: fundTransaksiForm() });
  const lajur = truk ? "truk" : fundAwbForm();
  const pakaiAwb = truk || lajur.length > 1;
  fundAwbTergambar = truk ? 0 : lajur.length;
  const tabel = body.closest("table");
  if (tabel) {
    tabel.classList.toggle("fund-lines--awb", pakaiAwb);
    tabel.querySelector("th.fl-awb").textContent = truk ? fundJudulMobil() : "BL/AWB";
    // Kolom Nilai selebar tiga kotak hanya bila ada baris diskon
    tabel.classList.toggle("fund-lines--diskon", fundLines.some(barisDiskon));
  }
  const baris = (b, i) => barisRincianHtml(b, i, nilai[i], ppn[i], lajur, pph[i]);
  if (!fundDokumen.length) {
    body.innerHTML = fundLines.map(baris).join("");
  } else {
    const ada = new Set(fundDokKelompok().map((d) => d.id));
    body.innerHTML = fundDokKelompok().map((d) => `
      <tr class="fl-grup" data-fl-grup="${escapeAttr(d.id)}">
        <td colspan="${fundKolomRincian(pakaiAwb)}">
          <span class="fl-grup-judul">${escapeHtml(fundDokJudul(d.jenis))} :</span>
          <b class="fl-grup-nomor">${escapeHtml(d.nomor || tt("(nomor belum diisi)", "(number not filled)"))}</b>
          <button type="button" class="btn-quiet fl-grup-tambah" data-fl-grup-tambah="${escapeAttr(d.id)}" data-pintasan="Enter" data-pintasan-ket="di baris terakhir" data-pintasan-ket-en="on the last row"><i class="bi bi-plus-lg"></i> ${escapeHtml(tt("Baris", "Row"))}</button>
          <button type="button" class="btn-quiet fl-grup-tambah" data-fl-grup-diskon="${escapeAttr(d.id)}"><i class="bi bi-dash-lg"></i> ${escapeHtml(tt("Diskon", "Discount"))}</button>
        </td>
      </tr>${fundLines.map((b, i) => (String(b.dok || "") === d.id || (!d.id && !ada.has(String(b.dok || ""))) ? baris(b, i) : "")).join("")}`).join("");
  }
  gambarKakiRincian();
}

/* Sel hasil hitungan SEMUA baris diperbarui tanpa menggambar ulang
   kotak isian (yang akan merebut fokus dari kotak yang sedang
   diketik). Semua baris, bukan hanya yang diketik: diskon persen
   bergantung pada pos di atasnya. */
function perbaruiHitunganRincian() {
  const nilai = fundLineValues(fundLines);
  const ppnBaris = fundLinePpnDaftar(fundLines, nilai, fundMataForm(), fundPayeeForm());
  const pphBaris = fundLinePphDaftar(fundLines, nilai, fundMataForm(), fundPayeeForm());
  fundLines.forEach((b, i) => {
    const tr = document.querySelector(`#fundLinesBody [data-fl="${i}"]`);
    if (!tr) return;
    const ppn = tr.querySelector(".fl-ppn");
    if (ppn) ppn.textContent = teksPpnSel(ppnBaris[i]);
    const pph = tr.querySelector(".fl-pph");
    if (pph) pph.textContent = fundLineKenaPph(b) ? teksPpnSel(pphBaris[i] || 0) : "—";
    const nominal = tr.querySelector(".fl-disc-nominal");
    if (nominal) nominal.value = teksNominalDiskon(nilai[i]);
  });
  gambarKakiRincian();
}

/* Kaki tabel digambar ulang UTUH setiap kali -- baris "Total Diskon"
   muncul dan hilang, dan kaki tabel tidak berisi kotak isian yang
   diketik saat tabelnya digambar, jadi menggambarnya ulang tidak merebut
   fokus.

   SETIAP TOTAL BISA DIUBAH (pengajuan satu dokumen di sini; beberapa
   dokumen: per dokumen di blok di bawahnya) -- Total Nilai, Total Diskon,
   Total PPN, Potongan PPH 23 dan GRAND TOTAL. Pembulatan vendor kadang
   berbeda Rp 1 dari hitungan form (PPN 653.499,715 -> 653.500); angka yang
   diketik tersimpan (payload.totalManual) dan dipakai surat cetak, Detail,
   ekspor & laporan. Total yang diubah ikut menghitung ulang GRAND TOTAL. */
const labelPotonganPph = (tarif) => tt(`Potongan PPH 23 (${fundLabelTarifPph(tarif)})`, `PPH 23 deduction (${fundLabelTarifPph(tarif)})`);
const FUND_LABEL_TOTAL = {
  totalNilai: () => t("f.total.nilai"),
  totalDiskon: () => tt("Total Diskon", "Total Discount"),
  totalPpn: () => t("f.total.ppn"),
  pph: (x) => labelPotonganPph(x && x.tarifPph),
};
/* Baris total yang bisa diubah: label | kotak. Diskon & PPH 23 bertanda minus. */
function barisTotalHtml(x, k, kelas) {
  return `<div class="fl-sum fl-sum--ubah${kelas ? " " + kelas : ""}"><span>${escapeHtml(FUND_LABEL_TOTAL[k](x))}</span>${kotakTotalHtml(x, FUND_LABEL_TOTAL[k](x), k)}</div>${catatanTotalHtml(x, k)}`;
}
function gambarKakiRincian() {
  if (typeof smPeriksaForm === "function") smPeriksaForm(); // trucking mobil yang sudah ditagih
  segarkanSatuanDana();
  gambarTotalPdri(); // kaki format Billing: mata uang & bahasanya ikut
  const kaki = document.getElementById("fundLinesFoot");
  if (!kaki) return;
  const r = fundLineTotals(fundLines, fundMataForm(), fundPayeeForm(), fundDokumen, fundTotalManual);
  // Satu dokumen berisi pos: semua total-nya bisa diubah di sini. Beberapa: per dokumen (di bawah).
  const satu = r.perDokumen.length === 1 ? r.perDokumen[0] : null;
  kaki.innerHTML = satu
    ? `
      ${barisTotalHtml(satu, "totalNilai")}
      ${satu.totalDiskon || (satu.manualBagian || {}).totalDiskon ? barisTotalHtml(satu, "totalDiskon", "fl-sum--minus") : ""}
      ${barisTotalHtml(satu, "totalPpn")}
      ${barisTotalHtml(satu, "pph", "fl-sum--minus")}
      <div class="fl-sum fl-sum--total fl-sum--ubah"><span>GRAND TOTAL</span>${kotakTotalHtml(satu, "GRAND TOTAL")}</div>
      ${catatanTotalHtml(satu)}
      ${kakiPerAwbHtml()}`
    : `
      <div class="fl-sum"><span>${escapeHtml(t("f.total.nilai"))}</span><b>${fundUangForm(r.totalNilai)}</b></div>
      ${r.totalDiskon ? `<div class="fl-sum fl-sum--minus"><span>${escapeHtml(tt("Total Diskon", "Total Discount"))}</span><b>${fundUangForm(r.totalDiskon, true)}</b></div>` : ""}
      <div class="fl-sum"><span>${escapeHtml(t("f.total.ppn"))}</span><b>${fundUangForm(r.totalPpn)}</b></div>
      <div class="fl-sum fl-sum--minus"><span>${escapeHtml(labelPotonganPph(r.tarifPph))}</span><b>${fundUangForm(r.pph, true)}</b></div>
      <div class="fl-sum fl-sum--total"><span>GRAND TOTAL</span><b${r.adaManual ? ` title="${escapeAttr(tt("Termasuk total dokumen yang diketik sendiri", "Includes document totals typed by hand"))}"` : ""}>${fundUangForm(r.grandTotal)}</b></div>
      ${kakiPerDokumenHtml(r)}
      ${kakiPerAwbHtml()}`;
}

/* Kotak total yang bisa diubah (lihat fundSesuaikanManual & fundTotalKelompok):
   tampil seperti angka tebal biasa dengan ikon pensil; diklik = kotak isian.
   Nilainya disimpan saat Enter / pindah kotak (fundSimpanTotalManual).
   `k` = totalNilai | totalDiskon | totalPpn | pph; tanpa `k` = GRAND TOTAL /
   TOTAL dokumen (data-fl-total). Total lain: data-fl-bagian + data-fl-bagian-k. */
function kotakTotalHtml(x, label, k) {
  const satuan = fundSatuanForm();
  const nilai = k ? x[k] : x.grandTotal;
  const manual = k ? !!(x.manualBagian && x.manualBagian[k]) : x.manual;
  const minus = k === "totalDiskon" || k === "pph";
  const teks = formatNilai(nilai);
  const judul = tt(`Ubah ${label} kalau pembulatannya berbeda dengan invoice atau hitungan Finance`, `Change the ${label} if its rounding differs from the invoice or Finance`);
  const kunci = k ? `data-fl-bagian="${escapeAttr(x.id)}" data-fl-bagian-k="${k}"` : `data-fl-total="${escapeAttr(x.id)}"`;
  // rapat tanpa spasi di tepi: teks kakinya tetap "GRAND TOTALRp. 1,234" seperti angka tebal dulu
  return `<label class="fl-total-ubah${manual ? " is-manual" : ""}" title="${escapeAttr(judul)}"><span class="fl-total-satuan">${minus ? "- " : ""}${escapeHtml(satuan === "Rp" ? "Rp." : satuan)}</span> `
    + `<input type="text" inputmode="decimal" autocomplete="off" class="fl-total-input" ${kunci} size="${teks.length + 1}" value="${escapeAttr(teks)}" aria-label="${escapeAttr(tt(`${label} (bisa diubah)`, `${label} (editable)`))}">`
    + `<i class="bi bi-pencil fl-total-pensil" aria-hidden="true"></i></label>`;
}

/* Keterangan di bawah total yang disesuaikan: hitungan rumusnya, selisihnya,
   tombol Kembalikan. Penyesuaian yang tidak berlaku lagi karena rinciannya
   berubah juga diberitahukan (lalu tidak ikut tersimpan). `k` seperti di
   kotakTotalHtml; tanpa `k` = GRAND TOTAL / TOTAL dokumen. */
function catatanTotalHtml(x, k) {
  const id = escapeAttr(x.id);
  const manual = k ? !!(x.manualBagian && x.manualBagian[k]) : x.manual;
  const atribut = k ? `data-fl-bagian-catatan="${id}" data-fl-bagian-k="${k}"` : `data-fl-total-catatan="${id}"`;
  const tombol = k ? `data-fl-bagian-kembali="${id}" data-fl-bagian-k="${k}"` : `data-fl-total-kembali="${id}"`;
  if (manual) {
    const sekarang = k ? x[k] : x.grandTotal;
    const sistem = k ? (x.hitungBagian || {})[k] : x.grandTotalHitung;
    const selisih = fundBulatSen(sekarang - sistem);
    const besar = Math.abs(selisih) > (fundRupiahPenuh(fundMataForm()) ? 100 : 1);
    const teksSelisih = `${selisih > 0 ? "+" : "−"}${formatNilai(Math.abs(selisih))}`;
    return `<div class="fl-total-catatan${besar ? " is-besar" : ""}" ${atribut}>
        <span><i class="bi ${besar ? "bi-exclamation-triangle" : "bi-pencil-square"}" aria-hidden="true"></i> ${escapeHtml(tt(`Diketik sendiri · hitungan aplikasi ${fundUangForm(sistem)} (selisih ${teksSelisih})${besar ? ". Selisihnya besar, periksa lagi" : ""}`,
          `Typed by hand · app total ${fundUangForm(sistem)} (difference ${teksSelisih})${besar ? ". That is a large difference, check it" : ""}`))}</span>
        <button type="button" class="btn-quiet fl-total-kembali" ${tombol}><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> ${escapeHtml(tt("Kembalikan", "Reset"))}</button>
      </div>`;
  }
  const entri = fundTotalManual[x.id];
  const lama = k ? entri && entri.bagian && entri.bagian[k] : entri && entri.nilai != null ? entri : null;
  const sistemKini = k ? (x.hitungBagian || {})[k] : x.grandTotalHitung;
  if (lama && fundSen(lama.hitung) !== fundSen(sistemKini)) {
    const nama = k ? FUND_LABEL_TOTAL[k](x) : "TOTAL";
    return `<div class="fl-total-catatan is-lepas" ${atribut}>
        <span><i class="bi bi-info-circle" aria-hidden="true"></i> ${escapeHtml(tt(`${nama} yang Anda ketik (${fundUangForm(lama.nilai)}) dilepas karena rinciannya berubah. Ketik lagi bila perlu.`,
          `The ${nama} you typed (${fundUangForm(lama.nilai)}) was cleared because the lines changed. Type it again if needed.`))}</span>
      </div>`;
  }
  return "";
}

/* Penyesuaian dokumen `id` tanpa angka GRAND TOTAL-nya sendiri (total lain tetap):
   dasar hitungan "sistem" GRAND TOTAL yang sedang diubah. */
function fundManualTanpaTotal(id) {
  const salin = {};
  Object.keys(fundTotalManual).forEach((k) => {
    const e = fundTotalManual[k];
    salin[k] = k === id ? (e && e.bagian ? { bagian: e.bagian } : {}) : e;
  });
  return salin;
}

/* Simpan isi kotak total dokumen `id`: kosong / sama dengan hitungan rumus =
   penyesuaiannya dihapus. `k` = totalNilai | totalDiskon | totalPpn | pph;
   tanpa `k` = GRAND TOTAL / TOTAL dokumen. */
function fundSimpanTotalManual(id, teks, k) {
  const r = fundLineTotals(fundLines, fundMataForm(), fundPayeeForm(), fundDokumen, fundManualTanpaTotal(id));
  const x = r.perDokumen.find((d) => d.id === id);
  if (!x) return;
  // rumus ("=32950915-1") dihitung seperti di kotak Nilai; kosong = kembali ke hitungan
  const v = adalahRumus(teks) ? hitungRumus(teks) : nilaiKotakDana(teks, false);
  const entri = Object.assign({}, fundTotalManual[id]);
  if (k) {
    const bagian = Object.assign({}, entri.bagian);
    const hitung = x.hitungBagian[k];
    if (v === "") delete bagian[k];
    else if (typeof v === "number" && isFinite(v) && v >= 0) {
      const nilai = fundRupiahPenuh(fundMataForm()) ? Math.round(v) : fundBulatSen(v);
      if (fundSen(nilai) === fundSen(hitung)) delete bagian[k];
      else bagian[k] = { nilai, hitung };
    }
    if (Object.keys(bagian).length) entri.bagian = bagian;
    else delete entri.bagian;
  } else if (v === "") {
    delete entri.nilai;
    delete entri.hitung;
  } else if (typeof v === "number" && isFinite(v) && v >= 0) {
    const nilai = fundRupiahPenuh(fundMataForm()) ? Math.round(v) : fundBulatSen(v);
    if (fundSen(nilai) === fundSen(x.grandTotal)) {
      delete entri.nilai;
      delete entri.hitung;
    } else Object.assign(entri, { nilai, hitung: x.grandTotal });
  }
  if (entri.nilai != null || entri.bagian) fundTotalManual[id] = fundRapikanEntriManual(entri);
  else delete fundTotalManual[id];
  gambarKakiRincian(); // isian yang tidak bisa dibaca kembali ke angka yang berlaku
}

/* Bentuk tersimpan satu dokumen: { nilai, hitung } (GRAND TOTAL / TOTAL dokumen,
   bentuk lama) dan/atau bagian: { totalNilai | totalDiskon | totalPpn | pph:
   { nilai, hitung } }. Isian yang bukan angka dibuang; null = kosong. */
function fundRapikanEntriManual(x) {
  if (!x || typeof x !== "object") return null;
  const angka = (v) => v != null && v !== "" && isFinite(Number(v));
  const hasil = {};
  if (angka(x.nilai) && angka(x.hitung)) Object.assign(hasil, { nilai: Number(x.nilai), hitung: Number(x.hitung) });
  if (x.bagian && typeof x.bagian === "object") {
    const bagian = {};
    FUND_TOTAL_BAGIAN.forEach((k) => {
      const b = x.bagian[k];
      if (b && angka(b.nilai) && angka(b.hitung)) bagian[k] = { nilai: Number(b.nilai), hitung: Number(b.hitung) };
    });
    if (Object.keys(bagian).length) hasil.bagian = bagian;
  }
  return Object.keys(hasil).length ? hasil : null;
}

/* Total manual dari payload (memuat pengajuan / draf / impor) */
function setFundTotalManual(m) {
  fundTotalManual = {};
  if (m && typeof m === "object") {
    Object.keys(m).forEach((k) => {
      const x = fundRapikanEntriManual(m[k]);
      if (x) fundTotalManual[k] = x;
    });
  }
  gambarKakiRincian();
}

/* Untuk payload: hanya penyesuaian yang MASIH berlaku pada rincian `lines`
   (null = tidak ada) */
function fundTotalManualBersih(lines) {
  if (!Object.keys(fundTotalManual).length) return null;
  const r = fundLineTotals(lines, fundMataForm(), fundPayeeForm(), fundDokumen, fundTotalManual);
  const hasil = {};
  r.perDokumen.forEach((d) => {
    const entri = {};
    if (d.manual) Object.assign(entri, { nilai: d.grandTotal, hitung: d.grandTotalHitung });
    const bagian = {};
    FUND_TOTAL_BAGIAN.forEach((k) => {
      if (d.manualBagian && d.manualBagian[k]) bagian[k] = { nilai: d[k], hitung: d.hitungBagian[k] };
    });
    if (Object.keys(bagian).length) entri.bagian = bagian;
    if (Object.keys(entri).length) hasil[d.id] = entri;
  });
  return Object.keys(hasil).length ? hasil : null;
}

/* TOTAL PER DOKUMEN di bawah TOTAL -- hanya kalau pengajuan memuat lebih
   dari satu dokumen (invoice + invoice / debit note). Tiap dokumen
   dengan Total Nilai, Diskon, PPN, PPH 23 dan TOTAL-nya sendiri -- semuanya
   bisa diubah -- supaya PPN & PPH 23 masing-masing bisa dicocokkan dengan
   dokumen aslinya. Angkanya dari fundLineTotals().perDokumen: TOTAL di atas
   = jumlah TOTAL tiap dokumen. Dokumen yang belum punya baris tidak
   ditampilkan. */
function kakiPerDokumenHtml(r) {
  if (!fundDokumen.length || !r || !Array.isArray(r.perDokumen)) return "";
  const perDok = new Map(r.perDokumen.map((x) => [x.id, x]));
  const blok = fundDokKelompok()
    .filter((d) => perDok.has(d.id))
    .map((d) => {
      const x = perDok.get(d.id);
      const nomor = String(d.nomor || "").trim();
      return `
        <div class="fl-dok-blok">
          <div class="fl-dok-judul">${escapeHtml(fundDokNama(d.jenis))}${nomor ? ` <b>${escapeHtml(nomor)}</b>` : ""}</div>
          ${barisTotalHtml(x, "totalNilai")}
          ${x.totalDiskon || (x.manualBagian || {}).totalDiskon ? barisTotalHtml(x, "totalDiskon", "fl-sum--minus") : ""}
          ${barisTotalHtml(x, "totalPpn")}
          ${barisTotalHtml(x, "pph", "fl-sum--minus")}
          <div class="fl-sum fl-sum--total fl-sum--ubah"><span>TOTAL</span>${kotakTotalHtml(x, "TOTAL")}</div>
          ${catatanTotalHtml(x)}
        </div>`;
    });
  if (blok.length < 2) return "";
  return `
      <div class="fl-dok-bagian">
        <div class="fl-dok-kepala">${escapeHtml(tt("Total per dokumen", "Totals per document"))}</div>
        <div class="fl-dok-daftar">${blok.join("")}</div>
      </div>`;
}

/* BAGIAN PER BL/AWB di bawah TOTAL -- angka yang sama dengan yang
   dibebankan ke tiap kiriman (Biaya Kiriman Ini di panel detail jadwal). */
function kakiPerAwbHtml() {
  const el = document.querySelector('[data-docnum-panel="fund"] [data-dn="blAwb"]');
  const bagian = fundBagiPerAwb({
    lines: fundLinesBersih(fundLines),
    blAwb: el ? el.value : "",
    transactionType: fundTransaksiForm(),
    currency: fundMataForm(),
    payee: fundPayeeForm(),
  });
  if (bagian.length < 2) return "";
  return `
      <div class="fl-awb-bagian">
        <div class="fl-awb-judul">${escapeHtml(tt("Bagian per BL/AWB", "Share per BL/AWB"))}</div>
        ${bagian.map((b) => `
        <div class="fl-sum fl-sum--awb"><span>${escapeHtml(b.teks)}${b.rata ? ` <i class="fl-awb-rata">${escapeHtml(b.tautan ? tt("+ bagian rata", "+ even share") : tt("dibagi rata", "split evenly"))}</i>` : ""}</span><b>${fundUangForm(b.dibayar)}</b></div>`).join("")}
      </div>`;
}

function setFundLines(lines) {
  fundUraianTerisi = false;
  fundLines = Array.isArray(lines) && lines.length ? lines.map(fundBarisDariSimpanan) : [fundLineBaru()];
  renderFundLines();
}

const kotakPersen = (b, f) => f === "amount" && barisDiskon(b) && b.discType === "pct";

/* Kotak TOTAL di kaki tabel (kotakTotalHtml): koma ribuan saat diketik,
   Enter = simpan, Esc = batal, pindah kotak = simpan. */
const fundKakiEl = document.getElementById("fundLinesFoot");
const FUND_KOTAK_TOTAL = "[data-fl-total], [data-fl-bagian]";
if (fundKakiEl) {
  fundKakiEl.addEventListener("input", (e) => {
    if (e.target.matches(FUND_KOTAK_TOTAL) && !adalahRumus(e.target.value)) formatKotakRupiah(e.target);
  });
  fundKakiEl.addEventListener("keydown", (e) => {
    if (!e.target.matches(FUND_KOTAK_TOTAL)) return;
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      e.target.blur();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation(); // pop-up ubah tidak ikut tertutup
      e.target.dataset.flBatal = "1";
      e.target.blur();
    }
  });
  fundKakiEl.addEventListener("focusin", (e) => {
    if (e.target.matches(FUND_KOTAK_TOTAL)) e.target.select();
  });
  fundKakiEl.addEventListener("focusout", (e) => {
    const el = e.target;
    if (!el.matches(FUND_KOTAK_TOTAL)) return;
    if (el.dataset.flBatal) return gambarKakiRincian();
    if (el.matches("[data-fl-bagian]")) fundSimpanTotalManual(el.dataset.flBagian, el.value, el.dataset.flBagianK);
    else fundSimpanTotalManual(el.dataset.flTotal, el.value);
  });
  fundKakiEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fl-total-kembali]");
    const bagian = e.target.closest("[data-fl-bagian-kembali]");
    if (b) {
      // GRAND TOTAL / TOTAL dokumen kembali ke hitungan; total lain yang diubah tetap
      const entri = fundTotalManual[b.dataset.flTotalKembali];
      if (entri && entri.bagian) fundTotalManual[b.dataset.flTotalKembali] = { bagian: entri.bagian };
      else delete fundTotalManual[b.dataset.flTotalKembali];
    } else if (bagian) {
      const id = bagian.dataset.flBagianKembali;
      const entri = fundTotalManual[id];
      if (entri && entri.bagian) {
        delete entri.bagian[bagian.dataset.flBagianK];
        if (!Object.keys(entri.bagian).length) delete entri.bagian;
        if (entri.nilai == null && !entri.bagian) delete fundTotalManual[id];
      }
    } else return;
    gambarKakiRincian();
  });
}

/* ==================================================================
   TOTAL PDRI -- FORMAT BILLING

   Rincian Pungutan Billing cuma tiga kotak (Bea Masuk, PPN Import, PPH
   Import) -- Billing SPTNP ditambah Penalty; di bawahnya Total PDRI =
   BM + PPN + PPH (+ Penalty). Dibaca dengan
   parseLooseNumber, pembaca yang sama dengan surat cetaknya (frAngka di
   frBarisRincian, fund-request-print.js -- berkas itu dimuat SESUDAH
   berkas ini, jadi tidak dipanggil langsung), sehingga angkanya sama
   dengan TOTAL & Terbilang surat itu. Hanya tampilan: yang tersimpan
   tetap ketiga isiannya.

   Digambar ulang saat salah satu kotak diketik atau diisi pembaca billing
   (peristiwa "input", danaIsiForm), bersama kaki Rincian Biaya
   (gambarKakiRincian: mata uang berganti, ganti bahasa), dan saat form
   diisi tanpa peristiwa -- dipulihkan dari draf, dibuka untuk diubah,
   dikosongkan (syncDocNumConditional).
================================================================== */
/* Penalty (feePenalty) khusus Billing SPTNP: kotaknya ter-disable di jenis
   lain (syncDocNumConditional), jadi tidak ikut dijumlah. */
const FUND_PUNGUTAN = ["feeBm", "feePpn", "feePph", "feePenalty"];

function fundTotalPdriForm() {
  const panel = document.querySelector('[data-docnum-panel="fund"]');
  if (!panel) return 0;
  const jumlah = FUND_PUNGUTAN.reduce((n, k) => {
    const el = panel.querySelector(`[data-dn="${k}"]`);
    return n + (el && !el.disabled ? parseLooseNumber(el.value) : 0);
  }, 0);
  return fundBulatSen(jumlah);
}

function gambarTotalPdri() {
  const kaki = document.getElementById("fundPdriFoot");
  if (!kaki) return;
  const penalty = document.querySelector('[data-docnum-panel="fund"] [data-dn="feePenalty"]');
  const sptnp = !!(penalty && !penalty.disabled);
  const rumus = sptnp ? tt("BM + PPN + PPH + Penalty", "Import Duty + PPN + PPH + Penalty") : tt("BM + PPN + PPH", "Import Duty + PPN + PPH");
  kaki.innerHTML = `<div class="fl-sum fl-sum--total"><span>Total PDRI <small class="fl-pdri-rumus">(${escapeHtml(rumus)})</small></span><b>${escapeHtml(fundUangForm(fundTotalPdriForm()))}</b></div>`;
}

const FUND_PUNGUTAN_KOTAK = FUND_PUNGUTAN.map((k) => `[data-docnum-panel="fund"] [data-dn="${k}"]`).join(", ");
document.addEventListener("input", (e) => {
  if (e.target.closest && e.target.closest(FUND_PUNGUTAN_KOTAK)) gambarTotalPdri();
});

const fundLinesBodyEl = document.getElementById("fundLinesBody");

/* Pilihan sebuah baris berubah (tarif PPN, jenis diskon, BL/AWB): disimpan,
   tabel digambar ulang, lalu -- BL/AWB & PPN -- tawaran menyamakannya ke baris
   di bawahnya dalam invoice yang sama (fundSalinTawarkan). Dipanggil dari
   "input" DAN "change": peramban memicu "input" lebih dulu, dan tabel yang
   digambar ulang di sana membuat "change" jatuh ke <select> yang sudah lepas. */
// Isian <select> baris rincian: disimpan & tabel digambar ulang (fundPilihanBerubah)
const FUND_ISIAN_PILIHAN = ["ppnRate", "discType", "awb", "pkp", "pphRate", "mobil"];
/* Status pajak disimpan hanya bila PTKP; tarif PPH hanya bila bukan 2% (bawaan):
   data lama & baris bawaan tetap tanpa isian ini. */
function fundSetelPilihan(b, f, nilai) {
  if (f === "pkp") {
    if (nilai === FUND_NON_PKP) b.pkp = FUND_NON_PKP;
    else delete b.pkp;
  } else if (f === "pphRate") {
    const r = parseLooseNumber(nilai);
    if (FUND_PPH_RATES.includes(r) && r !== FUND_PPH23_RATE) b.pphRate = r;
    else delete b.pphRate;
  } else b[f] = nilai;
}
/* Banyak isian sekaligus dari baris di atasnya (salin-baris.js):
   ubah = [{ i: nomor baris, k: isian, v: nilai kotaknya }]; tabelnya cukup
   digambar ulang sekali. */
function fundSalinTerapkan(ubah) {
  ubah.forEach(({ i, k, v }) => {
    const b = fundLines[i];
    if (!b) return;
    if (FUND_ISIAN_PILIHAN.includes(k)) fundSetelPilihan(b, k, v);
    else b[k] = k === "amount" ? nilaiKotakDana(v, kotakPersen(b, k)) : v;
  });
  renderFundLines();
}
function fundPilihanBerubah(tr, f, nilai) {
  const idx = Number(tr.dataset.fl);
  if (!fundLines[idx]) return;
  if (nilai === FUND_MOBIL_LAIN) {
    // Dropdown kembali ke pilihannya dulu; batal mengisi = tidak ada yang berubah
    renderFundLines();
    fundMobilTambah((nama) => fundPilihanBerubah(tr, f, nama));
    return;
  }
  fundSetelPilihan(fundLines[idx], f, nilai);
  renderFundLines();
  if (f !== "discType") fundSalinTawarkan(idx, f);
}
if (fundLinesBodyEl) {
  fundLinesBodyEl.addEventListener("input", (e) => {
    const tr = e.target.closest("[data-fl]");
    const f = e.target.dataset.flF;
    if (!tr || !f) return;
    const baris = fundLines[Number(tr.dataset.fl)];
    if (f === "amount") {
      // Rupiah & rumus ikut koma ribuan saat diketik; persen dibiarkan ("2.5").
      // Rumusnya sendiri baru DIHITUNG saat Enter / pindah kotak.
      if (!kotakPersen(baris, f)) formatKotakRupiah(e.target);
      if (!adalahRumus(e.target.value)) {
        e.target.classList.remove("fl-rumus-salah");
        e.target.removeAttribute("title");
      }
    }
    // Tarif / jenis diskon / BL/AWB: digambar ulang (fundPilihanBerubah). Selain itu
    // hanya sel hitungan, supaya fokus tidak direbut dari kotak yang sedang diketik.
    if (FUND_ISIAN_PILIHAN.includes(f)) return fundPilihanBerubah(tr, f, e.target.value);
    baris[f] = f === "amount" ? nilaiKotakDana(e.target.value, kotakPersen(baris, f)) : e.target.value;
    // Tipe mobil yang belum dipilih sendiri mengikuti uraian yang diketik
    const mobil = f === "desc" && tr.querySelector('[data-fl-f="mobil"]');
    if (mobil) {
      if (fundUraianOtomatis(baris) && fundMobilDariUraian(baris.desc)) delete baris.mobil;
      mobil.value = fundMobilBaris(baris);
    }
    if (f === "desc") fundSelaraskanUkuran(); // baris "Storage" menampilkan lama storage-nya
    perbaruiHitunganRincian();
  });
  /* Pilihan (tarif PPN, jenis diskon) DISIMPAN di sini juga sebelum
     tabel digambar ulang -- tidak mengandalkan event "input" yang
     kebetulan ikut terpicu pada <select> di peramban modern. */
  fundLinesBodyEl.addEventListener("change", (e) => {
    const f = e.target.dataset.flF;
    const tr = e.target.closest("[data-fl]");
    // Uraian ongkos mobil yang dikosongkan terisi lagi (tanpa menggambar ulang: fokusnya sudah pindah)
    if (f === "desc" && tr && fundUraianTerisi && !e.target.value.trim()) {
      fundIsiUraianMobil();
      e.target.value = fundLines[Number(tr.dataset.fl)].desc || "";
    }
    if (!FUND_ISIAN_PILIHAN.includes(f)) return;
    if (tr) fundPilihanBerubah(tr, f, e.target.value);
  });
  // Pindah kotak = rumus dihitung, seperti menekan Enter.
  fundLinesBodyEl.addEventListener("focusout", (e) => {
    if (e.target.dataset.flF !== "amount") return;
    const tr = e.target.closest("[data-fl]");
    if (!tr || !adalahRumus(e.target.value)) return;
    const baris = fundLines[Number(tr.dataset.fl)];
    terapkanRumusKotak(e.target, kotakPersen(baris, "amount"));
    baris.amount = nilaiKotakDana(e.target.value, kotakPersen(baris, "amount"));
    perbaruiHitunganRincian();
  });
  fundLinesBodyEl.addEventListener("click", (e) => {
    const del = e.target.closest("[data-fl-del]");
    if (!del) return;
    fundLines.splice(Number(del.dataset.flDel), 1);
    renderFundLines();
  });
}

/* ==================================================================
   SALIN KE BAWAH -- DALAM SATU INVOICE / DEBIT NOTE SAJA

   Seperti "Samakan baris 1" di Daftar Barang jadwal (item-samakan.js),
   tetapi sumbernya BARIS AKTIF dan sasarannya baris-baris DI BAWAHNYA
   SAMPAI AKHIR KELOMPOK DOKUMENNYA -- invoice / debit note lain di bawahnya
   (Merge Invoice) tidak tersentuh. Pengajuan satu invoice: sampai baris
   terakhir.

   Jalannya:
     - memilih BL/AWB atau PPN di sebuah baris memunculkan TAWARAN tepat di
       bawah baris itu (hanya bila ada baris di bawahnya yang berbeda):
         Samakan BL/AWB SRE454292 ke baris 2–8 (Invoice IN-WL2611-00037)?
       [Samakan] menyalinnya, x menutup tawaran;
     - Ctrl/⌘+D di kotak mana pun (Uraian, BL/AWB, Nilai, PPN) langsung
       menyalin isian kotak itu ke bawah -- seperti "isi ke bawah" Excel;
     - sesudah menyalin, keterangan di tempat yang sama + [Urungkan], atau
       Ctrl/⌘+Z (mengembalikan isian lama tiap baris -- kecuali yang sudah
       diubah lagi).
   Tawaran & keterangan hilang begitu tabel digambar ulang.
================================================================== */
const FUND_SALIN_LABEL = {
  awb: () => "BL/AWB",
  ppnRate: () => "PPN",
  pkp: () => fundJudulStatusPajak(),
  pphRate: () => "PPH",
  mobil: () => tt("Tipe Mobil", "Truck Type"),
  rit: () => tt("Jumlah Rit", "Trips"),
  desc: () => tt("Uraian", "Description"),
  amount: () => tt("Nilai", "Amount"),
};
/* Penyalinan terakhir: { perubahan: [{ i, f, lama, baru, desc }] }. Dicatat per
   NOMOR baris + uraiannya, bukan objek barisnya: renderFundLines membuat
   objek baris baru setiap kali (normalisasiBarisDana). */
let fundSalinUrung = null;

// Baris sasaran: di bawah `idx`, sampai baris terakhir kelompok dokumennya
function fundSalinSasaran(idx) {
  const kelompok = fundKelompokBaris(fundLines[idx]);
  const hasil = [];
  for (let i = idx + 1; i < fundLines.length && fundKelompokBaris(fundLines[i]) === kelompok; i++) hasil.push(i);
  return hasil;
}

// Nilai pembanding sebuah isian (sama = tidak perlu disalin)
function fundSalinNilai(b, f) {
  if (f === "awb") return kunciAlnum(b.awb);
  if (f === "ppnRate") return String(fundLineRate(b));
  if (f === "pkp") return fundLineNonPkp(b) ? FUND_NON_PKP : "pkp";
  if (f === "pphRate") return String(fundLinePphRate(b));
  if (f === "mobil") return fundMobilBaris(b);
  return String(b[f] == null ? "" : b[f]).trim();
}

// Nilai sel seperti tampil di tabel -- untuk kalimat tawaran
function fundSalinTeks(b, f) {
  if (f === "awb") {
    const kunci = kunciAlnum(b.awb);
    const a = fundAwbForm().find((x) => x.kunci === kunci);
    return kunci ? (a ? a.teks : kunci) : tt("Dibagi rata", "Split evenly");
  }
  if (f === "ppnRate") return fundLineRate(b) ? `${fundLineRate(b)}%` : tt("tanpa PPN", "no VAT");
  if (f === "pkp") return fundLineNonPkp(b) ? FUND_PTKP_LABEL : "PKP";
  if (f === "pphRate") return `${fundLinePphRate(b)}%`;
  if (f === "amount") return isiKotakNilai(b) || "0";
  return fundSalinNilai(b, f) || tt("(kosong)", "(empty)");
}

// Nama kelompok dokumen baris `idx` ("Invoice IN-WL2611-00037"), "" bila pengajuannya satu dokumen
function fundSalinNamaDokumen(idx) {
  if (!fundDokumen.length) return "";
  const id = fundKelompokBaris(fundLines[idx]);
  const d = fundDokKelompok().find((x) => x.id === id);
  return d ? `${fundDokNama(d.jenis)}${d.nomor ? " " + d.nomor : ""}` : "";
}

const fundSalinRentang = (sasaran) => (sasaran.length === 1 ? `${sasaran[0] + 1}` : `${sasaran[0] + 1}–${sasaran[sasaran.length - 1] + 1}`);

// Baris tawaran / keterangan tepat di bawah baris `idx`
function fundSalinBarisInfo(idx, isi) {
  const body = document.getElementById("fundLinesBody");
  const tr = body && body.querySelector(`[data-fl="${idx}"]`);
  if (!tr) return;
  body.querySelectorAll("tr.fl-salin").forEach((x) => x.remove());
  const kolom = fundKolomRincian(tr.closest("table").classList.contains("fund-lines--awb"));
  tr.insertAdjacentHTML("afterend", `<tr class="fl-salin" role="status"><td colspan="${kolom}"><div class="fl-salin-isi">${isi}</div></td></tr>`);
}

function fundSalinTawarkan(idx, f) {
  const b = fundLines[idx];
  const sasaran = fundSalinSasaran(idx);
  const nilai = fundSalinNilai(b, f);
  if (!sasaran.length || sasaran.every((i) => fundSalinNilai(fundLines[i], f) === nilai)) return;
  const dok = fundSalinNamaDokumen(idx);
  const kalimat = tt(
    `Samakan ${FUND_SALIN_LABEL[f]()} <b>${escapeHtml(fundSalinTeks(b, f))}</b> ke baris ${fundSalinRentang(sasaran)}${dok ? ` (${escapeHtml(dok)})` : ""}?`,
    `Copy ${FUND_SALIN_LABEL[f]()} <b>${escapeHtml(fundSalinTeks(b, f))}</b> down to line${sasaran.length > 1 ? "s" : ""} ${fundSalinRentang(sasaran)}${dok ? ` (${escapeHtml(dok)})` : ""}?`,
  );
  fundSalinBarisInfo(idx, `<span class="fl-salin-teks">${kalimat}</span>
    <button type="button" class="btn-quiet" data-fl-salin="${idx}" data-fl-salin-f="${f}">${escapeHtml(tt("Samakan", "Copy down"))} <kbd>Ctrl+D</kbd></button>
    <button type="button" class="rm-row" data-fl-salin-tutup title="${escapeAttr(tt("Tutup", "Dismiss"))}" aria-label="${escapeAttr(tt("Tutup tawaran", "Dismiss"))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>`);
}

/* Menyalin isian `f` baris `idx` ke baris di bawahnya dalam kelompok yang
   sama. Hasil: jumlah baris yang berubah. */
function fundSalinKeBawah(idx, f) {
  const sumber = fundLines[idx];
  const sasaran = fundSalinSasaran(idx);
  if (!sumber || !FUND_SALIN_LABEL[f]) return 0;
  const perubahan = [];
  sasaran.forEach((i) => {
    const b = fundLines[i];
    if (fundSalinNilai(b, f) === fundSalinNilai(sumber, f) || (f === "mobil" && barisDiskon(b))) return;
    // Uraian & nilai pos biaya tidak menimpa baris diskon di bawahnya (dan sebaliknya); pajak & BL/AWB-nya ikut
    if ((f === "desc" || f === "amount") && barisDiskon(b) !== barisDiskon(sumber)) return;
    const baru = f === "mobil" ? fundMobilBaris(sumber) : sumber[f];
    perubahan.push({ i, f, lama: b[f], baru, desc: String(b.desc || "") });
    if (baru === undefined) delete b[f]; // PKP / PPH 2% bawaan: tanpa isian
    else b[f] = baru;
  });
  renderFundLines();
  if (!perubahan.length) {
    fundSalinBarisInfo(idx, `<i class="bi bi-check2" aria-hidden="true"></i> <span class="fl-salin-teks">${escapeHtml(
      sasaran.length ? tt("Baris di bawahnya sudah sama.", "The lines below already match.") : tt("Tidak ada baris lain di bawahnya di dokumen ini.", "There are no more lines below in this document."),
    )}</span>`);
    return 0;
  }
  fundSalinUrung = { perubahan };
  sembunyikanBilahUrung(); // Urungkan milik penyalinan sebelumnya (item-samakan.js)
  const dok = fundSalinNamaDokumen(idx);
  fundSalinBarisInfo(idx, `<i class="bi bi-check2-circle" aria-hidden="true"></i>
    <span class="fl-salin-teks">${escapeHtml(tt(
      `${FUND_SALIN_LABEL[f]()} disalin ke ${perubahan.length} baris${dok ? ` ${dok}` : ""}.`,
      `${FUND_SALIN_LABEL[f]()} copied to ${perubahan.length} line${perubahan.length === 1 ? "" : "s"}${dok ? ` of ${dok}` : ""}.`,
    ))}</span>
    <button type="button" class="btn-quiet" data-fl-salin-urung><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> ${escapeHtml(tt("Urungkan", "Undo"))}</button>`);
  return perubahan.length;
}

// Urungkan penyalinan terakhir -- baris yang sudah diubah lagi sesudahnya dibiarkan
function fundSalinUrungkan() {
  const u = fundSalinUrung;
  fundSalinUrung = null;
  if (!u) return 0;
  let n = 0;
  u.perubahan.forEach((c) => {
    const b = fundLines[c.i];
    // Barisnya dikenali dari uraiannya -- kecuali yang disalin memang uraiannya
    if (!b || (c.f !== "desc" && String(b.desc || "") !== c.desc) || String(b[c.f]) !== String(c.baru)) return;
    if (c.lama === undefined) delete b[c.f];
    else b[c.f] = c.lama;
    n++;
  });
  renderFundLines();
  return n;
}

if (fundLinesBodyEl) {
  fundLinesBodyEl.addEventListener("click", (e) => {
    const ya = e.target.closest("[data-fl-salin]");
    if (ya) {
      const idx = Number(ya.dataset.flSalin);
      fundSalinKeBawah(idx, ya.dataset.flSalinF);
      const kotak = fundLinesBodyEl.querySelector(`[data-fl="${idx}"] [data-fl-f="${ya.dataset.flSalinF}"]`);
      if (kotak) kotak.focus();
    } else if (e.target.closest("[data-fl-salin-urung]")) fundSalinUrungkan();
    else if (e.target.closest("[data-fl-salin-tutup]")) e.target.closest("tr.fl-salin").remove();
  });
  /* Ctrl/⌘+D di kotak rincian = salin isian kotak itu ke baris di bawahnya
     (invoice ini saja); Ctrl/⌘+Z selagi tombol Urungkan-nya tampil = menekannya. */
  fundLinesBodyEl.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
    const tr = e.target.closest("[data-fl]");
    const f = e.target.dataset.flF;
    const urung = String(e.key).toLowerCase() === "z" && fundLinesBodyEl.querySelector("[data-fl-salin-urung]") && ctrlZUntukSamakan(e.target);
    if (!tr || !(urung || (String(e.key).toLowerCase() === "d" && FUND_SALIN_LABEL[f]))) return;
    e.preventDefault();
    const idx = Number(tr.dataset.fl);
    if (urung) {
      fundSalinUrungkan();
      const asal = fundLinesBodyEl.querySelector(`[data-fl="${idx}"] [data-fl-f="${f}"]`);
      if (asal) asal.focus();
      return;
    }
    // Rumus / ketikan yang belum diterapkan dihitung dulu
    if (f === "amount") {
      if (adalahRumus(e.target.value) && !terapkanRumusKotak(e.target, kotakPersen(fundLines[idx], f))) return;
      fundLines[idx].amount = nilaiKotakDana(e.target.value, kotakPersen(fundLines[idx], f));
    } else if (f === "desc") fundLines[idx].desc = e.target.value;
    else fundSetelPilihan(fundLines[idx], f, e.target.value);
    fundSalinKeBawah(idx, f);
    const kotak = fundLinesBodyEl.querySelector(`[data-fl="${idx}"] [data-fl-f="${f}"]`);
    if (kotak) kotak.focus();
  });
}

/* ENTER = hitung rumus (kalau ada), lalu turun satu baris di kolom yang
   sama -- seperti spreadsheet.

   Mengisi tabel ini berarti menyalin daftar pos dari tagihan dari atas
   ke bawah; berpindah dengan Tab menyeberang kolom dulu, dan mengetik
   lalu meraih tetikus tiap baris jauh lebih lambat. Di baris terakhir
   KELOMPOKNYA -- invoice utama, tiap invoice tambahan, tiap Debit Note --
   Enter menambah baris baru sekalian, di kelompok itu juga. Di baris
   tengah, Enter turun ke baris berikutnya di kelompok yang sama. Rumus
   yang TIDAK valid menahan kursor di kotaknya supaya bisa langsung
   diperbaiki.

   CTRL+ENTER (⌘+Enter di Mac) = SISIPKAN baris kosong TEPAT DI BAWAH baris
   yang sedang aktif -- di baris mana pun, juga di tengah kelompok -- lalu
   kursor ke Uraian baris baru itu. Untuk pos yang terlewat saat menyalin
   tagihan: tidak perlu menambah di ujung lalu memindahkannya. Baris barunya
   ikut dokumen (kelompok) baris aktif, berbentuk sama dengan baris baru
   lain (fundLineBaru). Rumus di kotak Jumlah dihitung dulu; rumus salah
   menahan kursor tanpa menyisipkan apa pun.

   Enter DICEGAH mengirim form: kotak-kotak ini hidup di dalam <form>
   penerbitan nomor, dan tanpa preventDefault satu ketukan Enter akan
   menerbitkan nomor sebelum rinciannya selesai diisi. */
if (fundLinesBodyEl) {
  fundLinesBodyEl.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    const tr = e.target.closest("[data-fl]");
    const f = e.target.dataset.flF;
    if (!tr || !f) return;
    e.preventDefault();

    const idx = Number(tr.dataset.fl);
    const sisip = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
    if (f === "amount" && adalahRumus(e.target.value)) {
      const baris = fundLines[idx];
      const ok = terapkanRumusKotak(e.target, kotakPersen(baris, f));
      baris.amount = nilaiKotakDana(e.target.value, kotakPersen(baris, f));
      perbaruiHitunganRincian();
      /* Enter PERTAMA hanya menghitung (hasilnya tersorot, kursor tetap);
         Enter kedua baru turun / menambah baris. Ctrl+Enter tetap
         menghitung lalu menyisipkan sekaligus. Rumus salah: tertahan. */
      if (!ok || !sisip) {
        if (ok) e.target.select();
        return;
      }
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
      const dok = fundKelompokBaris(fundLines[idx]);
      fundLines.splice(idx + 1, 0, Object.assign(fundLineBaru(), dok ? { dok } : {}));
      renderFundLines();
      const uraian = fundLinesBodyEl.querySelector(`[data-fl="${idx + 1}"] [data-fl-f="desc"]`);
      if (uraian) uraian.focus();
      return;
    }
    /* Baris terakhir KELOMPOKNYA, bukan terakhir seluruh tabel. Dulu yang
       dilihat hanya baris terakhir tabel, dan baris barunya tanpa dokumen
       -- jatuh ke kelompok utama: di Debit Note atau invoice tambahan
       baris baru hanya bisa ditambah lewat tombol "+ Baris". Disisipkan
       tepat di bawah baris ini, jadi larik tetap berurutan per kelompok. */
    const kelompok = fundKelompokBaris(fundLines[idx]);
    const masihAdaDiKelompok = idx + 1 < fundLines.length && fundKelompokBaris(fundLines[idx + 1]) === kelompok;
    if (!masihAdaDiKelompok) {
      fundLines.splice(idx + 1, 0, Object.assign(fundLineBaru(), kelompok ? { dok: kelompok } : {}));
      renderFundLines();
    }
    const berikut = fundLinesBodyEl.querySelector(
      `[data-fl="${idx + 1}"] [data-fl-f="${f}"]`,
    );
    if (berikut) {
      berikut.focus();
      if (typeof berikut.select === "function") berikut.select();
    }
  });
}

const btnFundLineAddEl = document.getElementById("btnFundLineAdd");
if (btnFundLineAddEl) {
  btnFundLineAddEl.addEventListener("click", () => {
    // Dengan beberapa dokumen: baris baru masuk ke kelompok TERAKHIR
    fundLines.push(Object.assign(fundLineBaru(), { dok: fundDokumen.length ? fundDokumen[fundDokumen.length - 1].id : "" }));
    renderFundLines();
    const kotak = fundLinesBodyEl.querySelector("tr:last-child [data-fl-f='desc']");
    if (kotak) kotak.focus();
  });
}

/* Tambah Diskon: baris diskon di ujung tabel, bertarif PPN sama dengan
   pos biaya terakhir -- pos yang hampir selalu sedang didiskon. */
const btnFundDiscAddEl = document.getElementById("btnFundDiscAdd");
if (btnFundDiscAddEl) {
  btnFundDiscAddEl.addEventListener("click", () => {
    const posTerakhir = [...fundLines].reverse().find((b) => !barisDiskon(b));
    fundLines.push(Object.assign(fundLineDiskonBaru(posTerakhir ? fundLineRate(posTerakhir) : 0, posTerakhir),
      { dok: fundDokumen.length ? fundDokumen[fundDokumen.length - 1].id : "" }));
    renderFundLines();
    const kotak = fundLinesBodyEl.querySelector("tr:last-child [data-fl-f='amount']");
    if (kotak) kotak.focus();
  });
}

/* Tombol "+ Baris" / "- Diskon" di judul tiap kelompok dokumen */
if (fundLinesBodyEl) {
  fundLinesBodyEl.addEventListener("click", (e) => {
    const tambah = e.target.closest("[data-fl-grup-tambah]");
    const diskon = e.target.closest("[data-fl-grup-diskon]");
    if (!tambah && !diskon) return;
    const dok = tambah ? tambah.dataset.flGrupTambah : diskon.dataset.flGrupDiskon;
    if (tambah) fundLines.push(Object.assign(fundLineBaru(), { dok }));
    else {
      const pos = [...fundLines].reverse().find((b) => !barisDiskon(b) && String(b.dok || "") === dok);
      fundLines.push(Object.assign(fundLineDiskonBaru(pos ? fundLineRate(pos) : 0, pos), { dok }));
    }
    renderFundLines();
  });
}

/* + Invoice / + Debit Note: dokumen tambahan, langsung dengan satu baris kosongnya */
["invoice", "debit"].forEach((jenis) => {
  const tombol = document.getElementById(jenis === "debit" ? "btnFundTambahDebit" : "btnFundTambahInvoice");
  if (!tombol) return;
  tombol.addEventListener("click", () => {
    const id = tambahFundDokumen(jenis);
    fundLines.push(Object.assign(fundLineBaru(), { dok: id }));
    renderFundDokumen();
    renderFundLines();
    const kotak = document.querySelector(`#fundDokList [data-fd="${id}"] [data-fd-f="nomor"]`);
    if (kotak) kotak.focus();
  });
});

const fundDokListEl = document.getElementById("fundDokList");
if (fundDokListEl) {
  fundDokListEl.addEventListener("input", (e) => {
    const f = e.target.closest("[data-fd-f]");
    if (!f) return;
    const d = fundDokumen.find((x) => x.id === f.closest("[data-fd]").dataset.fd);
    if (d) d[f.dataset.fdF] = f.value;
    perbaruiJudulKelompok();
  });
  fundDokListEl.addEventListener("click", (e) => {
    const del = e.target.closest("[data-fd-del]");
    if (!del) return;
    const id = del.dataset.fdDel;
    const dok = fundDokumen.find((d) => d.id === id);
    const isi = fundLines.filter((b) => String(b.dok || "") === id && fundBarisBerisi(b));
    const hapus = () => {
      fundDokumen = fundDokumen.filter((d) => d.id !== id);
      fundLines = fundLines.filter((b) => String(b.dok || "") !== id);
      renderFundDokumen();
      renderFundLines();
    };
    if (!isi.length || typeof showConfirm !== "function") return hapus();
    showConfirm(
      {
        teks: tt("Dokumen ini dan baris biayanya dihapus dari pengajuan.", "This document and its cost lines are removed from the request."),
        rincian: [[fundDokNama(dok.jenis), dok.nomor || "—"], [tt("Baris Biaya", "Cost Lines"), tt(`${isi.length} baris ikut dihapus`, `${isi.length} line(s) removed too`)]],
        catatan: tt("Dokumen lain di pengajuan ini tidak berubah.", "Other documents in this request do not change."),
      },
      hapus,
      { title: tt(`Hapus ${fundDokNama(dok.jenis)}?`, `Remove ${fundDokNama(dok.jenis)}?`), confirmText: tt(`Hapus ${fundDokNama(dok.jenis)}`, `Remove ${fundDokNama(dok.jenis)}`), icon: "bi-trash3" });
  });
}
// Nomor invoice utama diketik -> judul kelompok utama ikut
document.addEventListener("input", (e) => {
  if (e.target.closest('[data-docnum-panel="fund"] [data-dn="invoiceNo"]') && fundDokumen.length) perbaruiJudulKelompok();
  /* BL/AWB diketik -> kolom & pilihan BL/AWB di rincian, dan bagian per BL/AWB.
     Rinciannya baru menyebut nomor itu bila ada dua atau lebih (sebelum atau
     sesudah ketikan ini); selain itu cukup petunjuk ukurannya yang ikut. */
  if (e.target.closest('[data-docnum-panel="fund"] [data-dn="blAwb"]')) {
    if (fundAwbTergambar > 1 || fundAwbForm().length > 1) renderFundLines();
    else fundSelaraskanIsianAwb();
  }
});

/* Jenis transaksi berganti -> Trucking menyembunyikan pemisahan per
   BL/AWB (dan sebaliknya), dan isian BL/AWB-nya menyebut DO / Surat Jalan:
   labelnya "DO" (18 Des 2026), petunjuknya nomor DO / Surat Jalan. */
function fundSelaraskanIsianAwb() {
  const el = document.querySelector('[data-docnum-panel="fund"] [data-dn="blAwb"]');
  if (!el) return;
  const darat = fundTanpaPecahAwb({ transactionType: fundTransaksiForm() });
  const label = el.id && document.querySelector(`label[for="${el.id}"]`);
  const judul = darat ? "DO" : "BL/AWB";
  if (label && label.textContent !== judul) label.textContent = judul;
  /* Kedua bahasa ditulis ke atribut milik applyI18nSebaris (data-en-ph &
     simpanan teks Indonesianya, data-id-en-ph): ganti bahasa memakai teks
     yang sama, bukan placeholder BL/AWB bawaan. */
  el.dataset.idEnPh = darat ? "No. DO / Surat Jalan" : "No. BL / AWB";
  el.dataset.enPh = darat ? "DO / delivery note number" : "BL / AWB number";
  const teks = activeLang === "en" ? el.dataset.enPh : el.dataset.idEnPh;
  if (el.placeholder !== teks) el.placeholder = teks;
  fundSelaraskanUkuran();
}

/* UKURAN KIRIMAN YANG DITAMPILKAN menurut Jenis Transaksi: dasar ongkosnya
   (udara berat tagih / CW, laut volume / CBM), dan lama storage -- di import
   selalu (2 Jan 2027), di export hanya bila storage-nya ikut ditagih. Tanpa
   ukuran: billing & pajak, dan Trucking (ongkosnya per rit; tipe mobil & rit
   di tiap baris rincian). Dipakai form ini & review Split Invoice (drUkuranHtml). */
function fundUkuranTampil(p) {
  if (danaJenisBilling(p.expenseType) || p.expenseType === "Tax Advance" || fundTanpaPecahAwb(p)) return [];
  const storage = /Import$/.test(p.transactionType) || p.expenseType === "Storage" || (p.lines || []).some((l) => l.desc && bqKelompok(l.desc) === "storage");
  return [/^Air/.test(p.transactionType) && "beratKg", /^Sea/.test(p.transactionType) && "volumeCbm", storage && "storageHari"].filter(Boolean);
}
/* Mengubah isian lain: ukuran tersimpan yang tidak tampil di form (berat kotor
   kiriman laut, volume kiriman udara -- pengajuan lama & isian Banding
   Quotation) ikut dibawa selama kirimannya masih yang sama. */
function fundBawaUkuran(baru, lama) {
  if (baru.transactionType !== lama.transactionType || baru.blAwb !== lama.blAwb) return;
  const tampil = fundUkuranTampil(baru);
  ["beratKg", "volumeCbm", "storageHari"].filter((k) => lama[k] && !tampil.includes(k)).forEach((k) => (baru[k] = lama[k]));
}
function fundSelaraskanUkuran() {
  const ukuran = document.getElementById("fundUkuran");
  if (!ukuran) return;
  const isian = (k) => ukuran.closest("[data-docnum-panel]").querySelector(`[data-dn="${k}"]`);
  const tampil = fundUkuranTampil({ transactionType: isian("transactionType").value, expenseType: isian("expenseType").value, lines: fundLines });
  const kotak = [...ukuran.querySelectorAll("[data-dn]")];
  // Yang tersembunyi dinonaktifkan: tidak ikut tersimpan (readDocNumForm)
  kotak.forEach((el, i) => {
    ukuran.children[i].hidden = el.disabled = !tampil.includes(el.dataset.dn);
  });
  ukuran.hidden = !tampil.length;
  ukuran.dataset.kotak = tampil.length;
  // Volume tiga desimal seperti di B/L, juga pengajuan lama yang tersimpan "0.26"
  const volume = isian("volumeCbm");
  if (volume.value && document.activeElement !== volume) volume.value = bqVolumeRapi(volume.value);
  // Kotak yang kosong menyebut angka jadwalnya; dicari ulang hanya bila BL/AWB / bahasanya berganti
  const awb = isian("blAwb").value.trim();
  const kunci = [activeLang, typeof data === "undefined" || !data ? 0 : (data.import || []).length + (data.export || []).length, awb].join("|");
  if (ukuran.dataset.awb === kunci) return;
  ukuran.dataset.awb = kunci;
  const petunjuk = awb ? bqPetunjukUkuran(awb) : {};
  kotak.forEach((x) => (x.placeholder = petunjuk[x.dataset.dn] || ""));
}
document.addEventListener("change", (e) => {
  if (!e.target.closest('[data-docnum-panel="fund"] :is([data-dn="transactionType"], [data-dn="expenseType"])')) return;
  fundSelaraskanIsianAwb();
  renderFundLines();
});
/* Mata uang atau vendor berganti -> PPN tiap baris dan angka di kaki
   dihitung ulang: IDR dibulatkan ke rupiah penuh, mata uang lain tetap
   sampai sen (fundRupiahPenuh), dan PPN per baris mengikuti vendornya --
   PRIME 2 desimal, selebihnya rupiah penuh (fundPpnSen). Vendor didengarkan
   lewat "input" juga: pilihan "+ Tambah vendor baru…" mengembalikan nilai
   sebelumnya lewat "input" (fund-vendor.js). */
["input", "change"].forEach((jenis) =>
  document.addEventListener(jenis, (e) => {
    if (!e.target.closest) return;
    if (e.target.closest('[data-docnum-panel="fund"] [data-dn="currency"], [data-docnum-panel="fund"] [data-dn="payee"]')) perbaruiHitunganRincian();
  }),
);

renderFundLines();
