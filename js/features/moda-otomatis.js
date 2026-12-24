"use strict";

/* ==================================================================
   MODA TRANSPORTASI OTOMATIS (form jadwal, Des 2026)

   Begitu Nama Vessel / Pesawat atau No. Voyage / Flight diisi, modanya
   dikenali dan kotak Moda Transportasi ikut berganti -- tidak perlu
   memilih "Udara" dulu sebelum mengetik "GA879":

     UDARA  No. Flight berbentuk kode maskapai + angka ("GA879",
            "KE 627", "OZ0761", "GA880/04JUL") yang maskapainya dikenal,
            atau nama yang jelas pesawat: nama maskapai ("GARUDA CARGO"),
            "FLIGHT", "AIRLINES", tipe pesawat (B777, A330F).
     LAUT   nama kapal yang dikenal milik sebuah pelayaran
            (detectShippingLine), awalan kapal ("MV", "KM", "MT", ...),
            atau No. Voyage gaya kapal ("2646N", "V.126S", "0XB4KN1MA").

   Hanya berganti selama Moda BELUM DIPILIH SENDIRI di form yang sedang
   dibuka (kotak Moda yang diubah tangan tidak ditimpa lagi), dan hanya
   bila tandanya jelas -- teks yang bisa keduanya dibiarkan. Gantinya
   dikabarkan di toast beserta alasannya, lewat jalur yang sama dengan
   pilihan tangan (label Vessel / Flight, Master B/L / AWB, kontainer).
================================================================== */

const MODA_PESAWAT_KATA = /\b(?:FLIGHT|FLT|AIRLINES?|AIRWAYS|AIR\s*CARGO|CARGO\s*AIR|AIRCRAFT|PESAWAT|B7[0-9]7F?|A3[0-9]{2}F?|ATR\s?72)\b/i;
const MODA_KAPAL_AWALAN = /^\s*(?:M\.?V\.?|K\.?M\.?|M\.?T\.?|M\.?S\.?|S\.?S\.?|KMP|KAPAL|VESSEL|TB|TK)\s+\S/i;
// Nomor penerbangan: kode IATA 2 huruf/angka (bukan dua angka) + 1-4 angka (+ huruf), boleh diikuti "/04JUL"
const MODA_POLA_FLIGHT = /^\s*([A-Z][A-Z0-9]|[0-9][A-Z])\s?-?\s?(\d{1,4})[A-Z]?\s*(?:\/\s*\d{1,2}\s*[A-Z]{3}\b.*)?$/i;
// Voyage kapal: angka + arah (2646N, 126S), "V.126S", "VOY 23", kode campuran panjang (0XB4KN1MA)
const MODA_POLA_VOYAGE = /^\s*(?:V(?:OY)?\.?\s*)?\d{2,5}\s?[NSEW]\s*$|^\s*V(?:OY)?\.?\s*\d{2,5}[A-Z]?\s*$|^\s*(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{7,10}\s*$/i;

/* { moda: "udara" | "laut", alasan } dari Nama Vessel / Pesawat & No.
   Voyage / Flight, atau null bila tidak jelas. */
function tebakModaAngkut(nama, nomor) {
  const n = String(nama || "").trim();
  const v = String(nomor || "").trim();
  if (!n && !v) return null;
  const maskapai = (teks) => (typeof detectAirline === "function" && teks ? detectAirline(teks) : null);
  const pelayaran = (teks) => (typeof detectShippingLine === "function" && teks ? detectShippingLine(teks) : null);
  // No. Flight yang maskapainya dikenal -- tanda paling kuat
  if (v && MODA_POLA_FLIGHT.test(v) && !MODA_POLA_VOYAGE.test(v)) {
    const m = maskapai(v);
    if (m) return { moda: "udara", alasan: tt(`No. Flight ${v} (${m.name})`, `Flight No. ${v} (${m.name})`) };
  }
  if (n && MODA_KAPAL_AWALAN.test(n)) return { moda: "laut", alasan: tt(`nama kapal ${n}`, `vessel name ${n}`) };
  if (n && MODA_PESAWAT_KATA.test(n)) return { moda: "udara", alasan: tt(`nama pesawat ${n}`, `aircraft name ${n}`) };
  const kapal = pelayaran(n);
  if (kapal) return { moda: "laut", alasan: tt(`kapal ${n} (${kapal.name})`, `vessel ${n} (${kapal.name})`) };
  const m = n && !/\d{3,}/.test(n) ? maskapai(n) : null;
  if (m && m.via === "nama maskapai") return { moda: "udara", alasan: tt(`maskapai ${m.name}`, `airline ${m.name}`) };
  if (v && MODA_POLA_VOYAGE.test(v)) return { moda: "laut", alasan: tt(`No. Voyage ${v}`, `Voyage No. ${v}`) };
  return null;
}

/* Form jadwal: Moda dipilih sendiri di form yang sedang dibuka? (ditandai
   saat kotaknya diubah tangan; dilepas saat form diisi ulang). */
const modaPilihanTangan = () => $("#fTransport") && $("#fTransport").dataset.modaTangan === "1";

function modaOtomatisDariAngkut() {
  const kotak = $("#fTransport");
  if (!kotak || modaPilihanTangan()) return false;
  const tebak = tebakModaAngkut($("#fVessel").value, $("#fVoyage").value);
  if (!tebak || kotak.value === tebak.moda) return false;
  kotak.value = tebak.moda;
  kotak.dataset.modaOtomatis = tebak.moda;
  // Jalur yang sama dengan pilihan tangan: label, saran carrier, kontainer, Data PIB/PEB (kantor, pelabuhan)
  kotak.dispatchEvent(new Event("change", { bubbles: true }));
  showToast(
    tt(
      `Moda diubah ke ${tebak.moda === "udara" ? "Udara (Pesawat)" : "Laut (Vessel)"}, dikenali dari ${tebak.alasan}. Kalau keliru, pilih sendiri di Moda Transportasi.`,
      `Mode changed to ${tebak.moda === "udara" ? "Air (Aircraft)" : "Sea (Vessel)"}, recognised from the ${tebak.alasan}. If that is wrong, choose it yourself under Transport Mode.`,
    ),
    "info",
    { judul: tt("Moda Dikenali Otomatis", "Mode Recognised Automatically") },
  );
  return true;
}

(function pasangModaOtomatis() {
  const kotak = $("#fTransport");
  if (!kotak) return;
  // Diubah tangan -> tidak ditimpa lagi selama form ini terbuka
  kotak.addEventListener("change", (e) => {
    if (e.isTrusted) kotak.dataset.modaTangan = "1";
  });
  ["#fVessel", "#fVoyage"].forEach((sel) => {
    const el = $(sel);
    if (!el) return;
    // Saat ditinggalkan / dipilih dari saran -- bukan tiap huruf (GA8 belum tentu flight)
    el.addEventListener("change", modaOtomatisDariAngkut);
  });
})();

// Form diisi ulang (jadwal dibuka / form baru): pilihan tangan sebelumnya tidak berlaku lagi
function modaOtomatisMulai() {
  const kotak = $("#fTransport");
  if (!kotak) return;
  delete kotak.dataset.modaTangan;
  delete kotak.dataset.modaOtomatis;
}
