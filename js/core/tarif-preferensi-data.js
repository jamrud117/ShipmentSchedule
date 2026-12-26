"use strict";

/* ==================================================================
   TARIF PREFERENSI BAWAAN -- DIBACA DARI INSW, 24 DES 2026

   insw.go.id/intr -> Detail Komoditas -> Tarif Preferensi: tarif BM tiap
   jenis COO untuk HS Code yang dipakai perusahaan. Dipakai begitu saja
   tanpa mengisi apa pun; baris Tabel Tarif Preferensi (database, diisi
   di halaman HS Code / dari draft CEISA) selalu menang atas yang di sini
   (petaTarifPreferensi, features/tarif-hs.js).

   Satu HS = [BM umum (MFN), "tarif per skema"], tarifnya urut `skema`:
     0        tarif yang sama tahun ini & berikutnya
     4.6/4.3  tarif sebelum / sejak `ganti` (tahun tarif 2027): 1 Januari,
              RCEP 1 April
     ?        INSW menulis "Baca Peraturan" (tarifnya di lampiran PMK)
     -        INSW tidak menampilkan skema itu untuk HS ini
   Sesudah tahun tarif terakhir, tarif terakhirnya tetap dipakai sampai
   berkas ini / tabelnya diperbarui: kosong dihitung 0% dan itu lebih
   salah daripada tarif tahun lalu.

   HS ber-BM umum 0%: semua skemanya 0 (tidak ada yang bisa lebih rendah).

   MENAMBAH HS: salin angka dari INSW menurut urutan `skema`, atau tempel
   halamannya di tab Tarif COO kotak HS Code (tersimpan di database).
================================================================== */
const INSW_ACUAN = {
  dibaca: "2026-12-24",
  ganti: { umum: "2027-01-01", rcep: "2027-04-01" },
  skema: ["AANZFTA", "ACFTA", "AHKFTA", "AIFTA", "AJCEP", "AKFTA", "ATIGA", "IA-CEPA", "ICA-CEPA", "IC-CEPA", "IE-CEPA", "IJEPA", "IK-CEPA", "IUAE-CEPA",
    "RCEP-ASEAN", "RCEP-AU", "RCEP-CN", "RCEP-JP", "RCEP-KR", "RCEP-NZ", "IP-PTA"],
  hs: {
    27101990: [0, "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -"],
    34039990: [5, "0 0 0 5 0 0 0 0 4.5/4 0 0 0 0 2.1/1.4 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 -"],
    34070010: [5, "0 0 0 0 0 0 0 0 4/3 0 0 0 0 1/0 0 0 0 0 0 0 -"],
    38160090: [5, "0 0 0 4 0 0 0 0 4/3 0 0 0 0 2.1/1.4 0 0 0 0 0 0 -"],
    38231100: [5, "0 0 0 0 0 ? 0 0 0 0 0 0 0 0 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 -"],
    38241000: [5, "0 0 0 4 0 0 0 0 4/3 0 0 0 0 1/0 0 0 0 0 0 0 -"],
    39071000: [0, "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -"],
    39211399: [15, "0 5 15/15 5 0 5 0 0 14/13 3/1.5 0 0 15/15 6.4/4.3 9/8 9/8 15/15 9/8 15/15 9/8 -"],
    39269099: [20, "0 5 20/20 12 0 5 0 0 18.6/17.3 17/16 10/8.3 0 20/20 20/20 9/8 9/8 20/20 9/8 15/15 9/8 -"],
    40051090: [5, "0 0 0 4 0 0 0 0 4.5/4 0 0 0 0 1/0 3/2.6 3/2.6 3/2.6 3/2.6 3/2.64 3/2.6 -"],
    40169390: [5, "0 0 5/5 4 0 0 0 0 4/3 0 0 0 0 2.1/1.4 3/2.6 3/2.6 5/5 3/2.6 5/5 3/2.6 -"],
    68042200: [10, "0 0 2/1.5 4 0 0 0 0 9/8 0 4/2 0 0 2/0 3/2.6 3/2.6 3/2.6 3/2.6 3/2.64 3/2.6 -"],
    68151990: [10, "0 0 2/1.5 5 0 0 0 0 8/6 0 4/2 0 0 2/0 5/4 5/4 5/4 5/4 5/4 5/4 -"],
    69031000: [5, "0 0 0 4 0 0 0 0 0 0 0 0 0 2.1/1.4 3/2.6 3/2.6 3/2.6 3/2.6 3/2.64 3/2.6 -"],
    69039000: [5, "0 0 0 4 0 0 0 0 4/3 0 0 0 0 2.1/1.4 3/2.6 3/2.6 3/2.6 3/2.6 3/2.64 3/2.6 -"],
    70191900: [5, "0 0 0 0 0 0 0 0 0 0 0 0 0 1/0 3/2.6 3/2.6 3/2.6 3/2.6 3/2.64 3/2.6 -"],
    72085100: [15, "5 0 15/15 15 15 3.2 0 0 15/15 3/1.5 15/15 ? 15/15 15/15 5/5 5/5 15/15 15/15 15/15 5/5 -"],
    73269099: [7.5, "0 0 1.5/1 5 10 5 0 0 7.5/7.5 0 3/1.5 ? 0 4.5/3.8 3.3/2.5 3.3/2.5 3.3/2.5 3.3/2.5 3.3/2.46 3.3/2.5 3.75"],
    76011000: [0, "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -"],
    76012000: [0, "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -"],
    82073000: [0, "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -"],
    82077000: [0, "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -"],
    82089000: [5, "0 0 0 4 0 0 0 0 4/3 0 0 0 0 3/2.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 0"],
    82090000: [5, "0 0 0 4 0 0 0 0 4.5/4 0 0 0 0 3/2.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 -"],
    84136090: [5, "0 0 0 4 0 0 0 0 4/3 0 0 0 0 3/2.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 -"],
    84198920: [5, "0 0 0 0 0 0 0 0 4/3 0 0 0 0 1/0 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 -"],
    84212990: [5, "0 0 5/5 4 0 0 0 0 4.6/4.3 0 0 0 0 1/0 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 -"],
    84571010: [10, "0 0 5/5 0 0 0 0 0 9.3/8.6 0 0 0 0 4.3/2.9 0 0 0 0 0 0 -"],
    84571090: [10, "0 0 5/5 0 0 0 0 0 9.3/8.6 0 0 0 0 4.3/2.9 0 0 0 0 0 0 -"],
    84589100: [5, "0 0 5/5 0 0 0 0 0 4/3 0 0 0 0 2.1/1.4 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 -"],
    84592100: [5, "0 0 5/5 0 0 0 0 0 4.5/4 0 0 0 0 2.1/1.4 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 -"],
    84626199: [15, "0 0 5/5 0 0 0 0 0 14/13 ? ? 0 0 ? ? ? ? ? ? ? -"],
    84662090: [5, "0 0 0 0 0 0 0 0 4/3 0 0 0 0 0 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 -"],
    84669330: [5, "0 0 0 0 0 0 0 0 4/3 0 0 0 0 0 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 -"],
    84669390: [5, "0 0 0 0 0 0 0 0 4/3 0 0 0 0 0 ? ? ? ? ? ? -"],
    84671100: [5, "0 0 5/5 0 0 0 0 0 5/5 0 0 0 0 0 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 2/1.5 -"],
    84775100: [0, "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -"],
    84778010: [0, "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -"],
    84779010: [0, "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -"],
    84779039: [0, "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -"],
    84779040: [5, "0 0 0 0 0 0 0 0 4/3 0 0 0 0 0 0 0 0 0 0 0 -"],
    84803090: [5, "0 0 5/5 0 0 0 0 0 4/3 0 0 0 0 2.1/1.4 0 0 0 0 0 0 -"],
    84806000: [5, "0 0 5/5 0 0 0 0 0 4/3 0 0 0 0 2.1/1.4 0 0 0 0 0 0 -"],
    84807110: [5, "0 0 5/5 0 0 0 0 0 4/3 0 0 0 0 2.1/1.4 0 0 0 0 0 0 -"],
    84807190: [5, "0 0 5/5 0 0 0 0 0 4.6/4.3 0 0 0 0 2.1/1.4 0 0 0 0 0 0 -"],
    84807990: [5, "0 0 5/5 0 0 0 0 0 4.6/4.3 0 0 0 0 2.1/1.4 0 0 0 0 0 0 -"],
    84814090: [5, "0 0 5/5 0 0 0 0 0 4.6/4.3 0 ? 0 0 1/0 0 0 0 0 0 0 -"],
    84834090: [5, "0 0 5/5 4 0 0 0 0 4.6/4.3 0 0 0 0 0 0 0 0 0 0 0 -"],
    85015119: [10, "0 0 2/1.5 5 0 0 0 0 8/6 0 4/2 0 0 4.3/2.9 0 0 0 0 0 0 -"],
    85044040: [10, "0 0 9.5/9.5 5 0 0 0 0 8/6 0 0 0 0 6/5 5/4 5/4 5/4 5/4 5/4 5/4 -"],
    90138090: [5, "0 0 5/5 0 0 0 0 0 4.5/4 0 0 0 0 2.1/1.4 0 0 0 0 0 0 -"],
    90173000: [5, "0 0 5/5 4 0 0 0 0 4/3 0 0 0 0 3/2.5 0 0 0 0 0 0 -"],
    90251920: [5, "0 0 5/5 0 0 0 0 0 4/3 0 0 0 0 1/0 0 0 0 0 0 0 -"],
    90318090: [5, "0 0 5/5 4 0 0 0 0 4.6/4.3 0 0 0 0 3/2.5 0 0 0 0 0 0 -"],
    90319090: [5, "0 0 5/5 4 0 0 0 0 4.6/4.3 0 0 0 0 3/2.5 0 0 0 0 0 0 -"],
    94054210: [10, "0 0 10/10 5 0 0 0 0 9.3/8.6 0 4/2 0 0 6/5 5/4 5/4 5/4 5/4 5/4 5/4 -"],
  },
};

const hsAcuan = (hs) => INSW_ACUAN.hs[String(hs == null ? "" : hs).replace(/\D/g, "")] || null;

// BM umum (MFN) sebuah HS menurut INSW; null = HS-nya tidak ada di sini
const bmUmumAcuan = (hs) => (hsAcuan(hs) ? hsAcuan(hs)[0] : null);

/* Tarif satu jenis COO pada `tanggal` (yyyy-mm-dd): { tarif } | { ket:
   "peraturan" (tarifnya di lampiran PMK) | "tidak-ada" (skema itu tidak
   punya tarif untuk HS ini) } | null = HS-nya tidak ada di sini. */
function tarifAcuanInsw(hs, skema, tanggal) {
  const baris = hsAcuan(hs);
  if (!baris) return null;
  const nilai = baris[1].split(" ")[INSW_ACUAN.skema.indexOf(skema)];
  if (nilai == null || nilai === "-") return { ket: "tidak-ada" };
  if (nilai === "?") return { ket: "peraturan" };
  const [kini, nanti] = nilai.split("/").map(Number);
  const ganti = /^RCEP/.test(skema) ? INSW_ACUAN.ganti.rcep : INSW_ACUAN.ganti.umum;
  return { tarif: nanti != null && String(tanggal || "") >= ganti ? nanti : kini };
}
