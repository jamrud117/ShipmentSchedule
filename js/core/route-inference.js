"use strict";

/* ==================================================================
   TEBAK RUTE — TRANSIT ATAU TIDAK, DARI KAPAL / PESAWAT YANG DIPILIH

   Jadwal kapal dan penerbangan berganti tiap musim, jadi tidak ada
   daftar tetap "kapal X selalu direct" yang bisa dijaga tetap benar.
   Tebakan ini memakai bukti yang memang bisa dipercaya, dari yang
   paling kuat:

     1. TRANSIT YANG DICATAT untuk kapal / no. penerbangan yang sama di
        rute yang sama (pelabuhan induk sama), lengkap dengan tempatnya.
     2. TRANSIT YANG DICATAT untuk carrier yang sama di rute yang sama
        (minimal 2 kiriman).
     3. POLA MASKAPAI (udara) -- maskapai negara ketiga membawa kargo
        lewat hub-nya; maskapai negara asal/tujuan yang berangkat dari
        bandara bukan hub-nya singgah dulu di hub (AIRLINE_NETWORK).
     4. POLA RUTE (laut) -- Rusia <-> Indonesia tidak punya layanan
        langsung yang rutin: transit.

   HANYA PERNAH MENEBAK "TRANSIT". Label Direct di riwayat bukan bukti:
   itu nilai bawaan form, dan di riwayat DDI hampir semua kiriman
   tercatat Direct karena rute aslinya tidak diketahui saat diisi --
   bukan karena kapalnya benar-benar langsung. Kalau Direct dihitung,
   riwayat itu akan "membuktikan" bahwa Korean Air dari Busan terbang
   langsung ke Jakarta, dan menimpa pola hub yang benar. Yang dihitung
   hanya Transit yang terminal transitnya diisi -- itu pasti disengaja.

   Tidak ada bukti transit -> null: kolom Tipe Rute tetap Direct.
================================================================== */

/* Kunci "sarana yang sama": nama kapal tanpa nomor voyage, atau nomor
   penerbangan untuk udara (nama maskapai saja terlalu umum). */
function kunciSarana(s) {
  if ((s.transport || "laut") === "udara") return kunciAlnum(s.voyage) || kunciAlnum(s.vessel);
  // Nomor di ujung nama kapal biasanya nomor voyage yang ikut terketik
  return kunciAlnum(String(s.vessel || "").replace(/\s+\d+[A-Z]?\s*$/i, ""));
}

function terminalTransitPertama(s) {
  const st = (s.routeStops || []).find((x) => String(x.terminal || "").trim());
  return st ? String(st.terminal).trim() : "";
}

// Unlocode bandara dari kode IATA hub (SIN -> SGSIN). Kosong kalau tak dikenal.
function bandaraHub(iata) {
  if (typeof UNLOCODES === "undefined") return "";
  const e = UNLOCODES.find((u) => u.type === "udara" && u.code === iata);
  return e ? e.unlocode : "";
}

/* Tempat transit yang paling sering dicatat, dikelompokkan per
   pelabuhan induk (Shekou & Yantian = satu). */
function transitTerbanyak(daftar, minimal) {
  if (daftar.length < minimal) return null;
  const hitung = new Map();
  daftar.forEach((via) => {
    const k = (typeof resolvePortMetro === "function" && resolvePortMetro(via)) || via.toUpperCase();
    const ada = hitung.get(k) || { via, n: 0 };
    ada.n++;
    hitung.set(k, ada);
  });
  const terbanyak = [...hitung.values()].sort((a, b) => b.n - a.n)[0];
  return { routeType: "transit", via: [terbanyak.via], n: daftar.length };
}

function inferRoute(src, opsi) {
  const o = opsi || {};
  if (!src) return null;
  const ctx = predictionContext(src);
  const dari = ctx.fromMetro || ctx.fromPort;
  const ke = ctx.toMetro || ctx.toPort;
  if (!dari || !ke || dari === ke) return null;
  const udara = ctx.transport === "udara";

  /* 1 & 2 — TRANSIT YANG DICATAT */
  const kunci = kunciSarana(src);
  const sama = [];
  const sejenis = [];
  const riwayat = typeof predictionHistory === "function" ? predictionHistory() : [];
  riwayat.forEach((h) => {
    if (!h || h === src || (o.kecualiId && h.id === o.kecualiId)) return;
    if ((h.transport || "laut") !== ctx.transport) return;
    const via = h.routeType === "transit" ? terminalTransitPertama(h) : "";
    if (!via) return; // Direct / Transit tanpa terminal: bukan bukti
    const c = typeof sampelKiriman === "function" ? sampelKiriman(h).ctx : predictionContext(h);
    if ((c.fromMetro || c.fromPort) !== dari || (c.toMetro || c.toPort) !== ke) return;
    if (kunci && kunciSarana(h) === kunci) sama.push(via);
    else if (ctx.carrier && c.carrier === ctx.carrier) sejenis.push(via);
  });
  let r = transitTerbanyak(sama, 1);
  if (r) {
    return Object.assign(r, {
      source: "sarana",
      reason: tt(
        `${r.n} kiriman dengan ${udara ? "penerbangan" : "kapal"} ini di rute yang sama tercatat transit`,
        `${r.n} shipment(s) on this ${udara ? "flight" : "vessel"} and route were transit`,
      ),
    });
  }
  r = transitTerbanyak(sejenis, 2);
  if (r) {
    return Object.assign(r, {
      source: "carrier",
      reason: tt(
        `${r.n} kiriman ${ctx.carrier} di rute yang sama tercatat transit`,
        `${r.n} ${ctx.carrier} shipment(s) on this route were transit`,
      ),
    });
  }

  /* 3 — POLA MASKAPAI */
  if (udara) {
    const net = typeof airlineNetwork === "function" ? airlineNetwork(ctx.carrier) : null;
    if (!net || !net.hubs.length || !ctx.fromCountry || !ctx.toCountry) return null;
    const hub = net.hubs[0];
    const viaHub = bandaraHub(hub);
    const asing = net.country !== ctx.fromCountry && net.country !== ctx.toCountry;
    if (asing && hub !== ctx.fromPort && hub !== ctx.toPort) {
      return {
        routeType: "transit", via: viaHub ? [viaHub] : [], n: 0, source: "maskapai",
        reason: tt(
          `${ctx.carrier} bukan maskapai negara asal atau tujuan, jadi kargonya biasanya singgah di ${hub}`,
          `${ctx.carrier} is not based in the origin or destination country, so its cargo usually stops at ${hub}`,
        ),
      };
    }
    const ujungRumah = net.country === ctx.fromCountry ? ctx.fromPort : ctx.toPort;
    if (!asing && ujungRumah && net.hubs.indexOf(ujungRumah) < 0) {
      return {
        routeType: "transit", via: viaHub ? [viaHub] : [], n: 0, source: "maskapai",
        reason: tt(
          `${ujungRumah} bukan bandara utama ${ctx.carrier}, yang penerbangan internasionalnya lewat ${hub}`,
          `${ujungRumah} is not ${ctx.carrier}'s main airport; its international flights go through ${hub}`,
        ),
      };
    }
    return null;
  }

  /* 4 — POLA RUTE LAUT */
  const pasangan = [ctx.fromCountry, ctx.toCountry].sort().join("-");
  if (pasangan === "ID-RU") {
    return {
      routeType: "transit", via: [], n: 0, source: "rute",
      reason: tt(
        "Belum ada kapal langsung rutin antara Rusia dan Indonesia. Biasanya transit di Cina atau Korea",
        "No regular direct vessel runs between Russia and Indonesia. Shipments usually transit in China or Korea",
      ),
    };
  }
  return null;
}

/* Kenapa TIDAK ada tebakan -- supaya pengguna tahu rute otomatisnya
   sudah berjalan, bukan diam. Tidak mengubah apa pun. */
function routeInferenceNote(src) {
  if (!src) return "";
  const ctx = predictionContext(src);
  const dari = ctx.fromMetro || ctx.fromPort;
  const ke = ctx.toMetro || ctx.toPort;
  if (!dari || !ke) {
    return tt(
      "Isi Terminal Asal dan Tujuan dulu. Rutenya ditentukan setelah keduanya terisi.",
      "Fill in the Origin and Destination Terminals first. The route is set once both are filled in.",
    );
  }
  if (ctx.transport === "udara") {
    const net = typeof airlineNetwork === "function" ? airlineNetwork(ctx.carrier) : null;
    if (!ctx.carrier) {
      return tt("Maskapainya belum dikenali. Isi nama maskapai atau No. Flight, mis. OZ761.",
        "The airline is not recognised yet. Enter its name or the Flight No., e.g. OZ761.");
    }
    if (net && net.hubs.length) {
      return tt(
        `Tidak ada tanda transit, karena ${ctx.carrier} terbang dari/ke ${net.hubs.join("/")}. Tipe Rute tetap Direct.`,
        `No sign of transit, because ${ctx.carrier} flies from/to ${net.hubs.join("/")}. The Route Type stays Direct.`,
      );
    }
    return tt(`Belum ada data transit untuk ${ctx.carrier}, jadi Tipe Rute tidak diubah.`, `No transit data for ${ctx.carrier} yet, so the Route Type was not changed.`);
  }
  return tt(
    "Belum ada catatan transit untuk kapal atau pelayaran ini, jadi Tipe Rute tidak diubah.",
    "No transit is on record for this vessel or line, so the Route Type was not changed.",
  );
}
