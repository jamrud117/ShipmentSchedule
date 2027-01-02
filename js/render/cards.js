"use strict";

/* CARD RENDERING */
function renderCard(s, lipat) {
  return isArrived(s) ? renderCollapsedCard(s, lipat) : renderExpandedCard(s, lipat);
}

function hasMeaningfulValue(v) {
  const teks = (v || "").toString().trim();
  return teks !== "" && teks !== "-";
}

// Display fallback for free-text fields: treats "-" the same as empty
function dispVal(v) {
  return hasMeaningfulValue(v) ? v : "—";
}

// Ringkasan fasilitas lintas-barang untuk badge kartu
const SKB_JENIS_WITH_COUNT = new Set(["E-COO", "Masterlist"]);

function skbCountByJenis(s) {
  const counts = {};
  (s.items || []).forEach((it) => {
    (it.skb || []).forEach((sk) => {
      const j = SKB_TYPE_OPTIONS.includes(sk.jenis) ? sk.jenis : "Lainnya";
      counts[j] = (counts[j] || 0) + 1;
    });
  });
  return counts;
}

function skbTagsHtml(s) {
  const lbl = ML();
  const counts = skbCountByJenis(s);
  return SKB_TYPE_OPTIONS.map((jenis) => {
    const n = counts[jenis] || 0;
    if (!n) return "";
    // PPH/BM/PPN/Masterlist/Lainnya = fasilitas bea impor, cuma relevan di mode import (showDuty)
    if (jenis !== "E-COO" && !lbl.showDuty) return "";
    const isEcoo = jenis === "E-COO";
    const cls = isEcoo ? "tag-ecoo" : "tag-skb";
    const icon = isEcoo ? "bi-patch-check" : "bi-shield-check";
    // Nama tampil, bukan nilai tersimpan: "E-COO" -> COO, "Lainnya" diterjemahkan.
    const nama = skbJenisLabel(jenis);
    const label = SKB_JENIS_WITH_COUNT.has(jenis) ? `${nama} × ${n}` : nama;
    return `<span class="tag ${cls}"><i class="bi ${icon}"></i> ${escapeHtml(label)}</span>`;
  }).join("");
}

// Daftar nama barang buat kartu depan (info-grid) — 1 barang 1 baris
function itemNamesSummary(s, maxShown = 4) {
  /* itemDisplayName: kolom barang CEISA kiri ke kanan, tanda kosong
     dilewati. Dipakai bersama copy template -- lihat helpers.js. */
  const names = (s.items || [])
    .map((it) => itemDisplayName(it))
    .filter(Boolean);
  if (!names.length) return ["—"];
  if (names.length <= maxShown) return names;
  return [...names.slice(0, maxShown), tt(`+${names.length - maxShown} lainnya`, `+${names.length - maxShown} more`)];
}

/* STRIP TANGGAL UPDATE DELAY (hanya saat status DELAY) */
function delayDeltaText(baseline, update, basis) {
  const d = delayDaysBetween(baseline, update);
  if (d == null) return "";
  const teks = delayDeltaLabel(baseline, update, basis);
  const kelas =
    d > 0 ? " delay-delta--late" : d < 0 ? " delay-delta--early" : "";
  return `<span class="delay-delta${kelas}">${teks}</span>`;
}

/* Tampil saat status DELAY, dan juga selama tanggal revisinya masih
   terisi walau statusnya sudah bukan Delay: tanggal itulah yang
   berlaku, jadi tidak boleh tersembunyi (aturan 1 di core/status.js). */
/* Isinya sebaris dengan baris tanggal di atasnya (kisi kolom yang sama,
   css/card.css): Update ETD tepat di bawah ETD, Update ETA di bawah ETA.
   Selisihnya terhadap rencana ditulis di bawah tanggalnya, seperti
   keterangan tanggal lain di kartu. */
function delayStripHtml(s) {
  const delay = s.status === "delayed";
  if (!delay && !adaRevisiJadwal(s)) return "";
  const kotak = (kolom, label, rencana, basis) => `
        <div class="date-field">
          <label for="${idTglKartu(s, kolom)}">${label}</label>
          <input ${atributKotakTanggal(s[kolom])} class="kt-nilai" id="${idTglKartu(s, kolom)}" data-action="date" data-field="${kolom}" data-id="${s.id}"${atributKendaliKartu("readonly")}>
          <div class="date-caption">${delayDeltaText(rencana, s[kolom], basis)}</div>
        </div>`;
  return `
    <div class="delay-strip${delay ? "" : " delay-strip--sisa"}">
      <div class="delay-strip-head">
        <i class="bi bi-clock-history" aria-hidden="true"></i> ${
          delay
            ? tt("Tanggal Update Delay", "Delay Update Dates")
            : tt("Tanggal revisi yang berlaku sekarang. Mengubah ETD/ETA di atas akan menggantikannya", "The revised date in use now. Changing the ETD/ETA above replaces it")
        }
      </div>
      <div class="delay-strip-fields">${kotak("etdUpdate", tt("Update ETD", "Updated ETD"), s.etd, "ETD")}${kotak("etaUpdate", tt("Update ETA", "Updated ETA"), s.eta, "ETA")}
      </div>
    </div>`;
}

/* ANIMASI KEBERANGKATAN (requirement: ETD == hari ini) */
function isDepartingToday(s) {
  // Pakai ETD EFEKTIF — kalau keberangkatan sudah dimundurkan
  const etd = effectiveEtd(s);
  if (!etd) return false;
  return etd === todayISO();
}

function departingTodayHtml(s) {
  if (!isDepartingToday(s)) return "";
  const air = s.transport === "udara";
  const ikon = jadwalLokal(s) ? ICON_MOBIL : air ? ICON_PESAWAT : ICON_KAPAL;
  return `
    <div class="depart-strip depart-strip--${air ? "air" : "sea"}">
      <span class="depart-label">
        <i class="bi bi-broadcast"></i> ${tt("Berangkat hari ini", "Departs today")}
      </span>
      <span class="depart-track" aria-hidden="true">
        <span class="depart-mover">${ikon}</span>
      </span>
    </div>`;
}

// Tag PI kartu: "PI", atau "PI × 2" untuk lebih dari satu dokumen PI
/* DIBUTUHKAN DI PABRIK (prediction-mundur.js): Estimated Delivery
   dibandingkan tanggal yang dibutuhkan produksi -- telat (merah), mepet
   (cadangan <= 2 hari, kuning), aman (netral). */
function tagKebutuhanHtml(s) {
  const k = typeof statusKebutuhan === "function" ? statusKebutuhan(s) : null;
  if (!k || k.fakta) return "";
  const tgl = fmtDate(k.butuh);
  const judul = escapeAttr(
    k.sampai
      ? tt(`Dibutuhkan di pabrik ${tgl} · Est. Delivery ${fmtDate(k.sampai)}`, `Needed at the factory ${tgl} · Est. Delivery ${fmtDate(k.sampai)}`)
      : tt(`Dibutuhkan di pabrik ${tgl} · Est. Delivery belum bisa dihitung`, `Needed at the factory ${tgl} · Est. Delivery not available yet`),
  );
  if (k.kind === "telat")
    return `<span class="tag tag-butuh tag-butuh--telat" title="${judul}"><i class="bi bi-alarm"></i> ${tt(`Telat ${-k.selisih} hari dari kebutuhan ${tgl}`, `${-k.selisih} day${k.selisih === -1 ? "" : "s"} past the need date ${tgl}`)}</span>`;
  if (k.kind === "mepet")
    return `<span class="tag tag-butuh tag-butuh--mepet" title="${judul}"><i class="bi bi-alarm"></i> ${tt(`Mepet: butuh ${tgl}, cadangan ${k.selisih} hari`, `Tight: needed ${tgl}, ${k.selisih}-day margin`)}</span>`;
  return `<span class="tag tag-butuh" title="${judul}"><i class="bi bi-alarm"></i> ${tt(`Butuh ${tgl}`, `Needed ${tgl}`)}${k.kind === "aman" ? tt(` · cadangan ${k.selisih} hari`, ` · ${k.selisih}-day margin`) : ""}</span>`;
}

/* LENCANA DOKUMEN PELENGKAP (Des 2026, permintaan pengguna): setiap
   dokumen pelengkap yang sudah bernomor tampil sebaris dengan lencana
   fasilitas (PPH, COO, ...) -- dulu hanya PI. PI, LS & Polis Asuransi
   (buku Import, sama dengan kartu Dokumen Pelengkap Pabean di form) dan
   Dokumen Lain ber-kode CEISA (kedua buku). Lebih dari satu dokumen
   sejenis: "LS × 2", seperti "PI × 2" & "COO × 3"; nomor & tanggalnya di
   tooltip. */
const TAG_DOK_PELENGKAP = {
  pi: { kelas: "tag-pi", ikon: "bi-file-earmark-check" },
  ls: { kelas: "tag-ls", ikon: "bi-clipboard2-check" },
  polis: { kelas: "tag-polis", ikon: "bi-umbrella" },
  lain: { kelas: "tag-doklain", ikon: "bi-files" },
};
function tagDokPelengkapHtml(s, daftarJenis) {
  const dok = dokPelengkapJadwal(s);
  return daftarJenis
    .map((j) => {
      const ada = (dok[j] || []).filter((d) => hasMeaningfulValue(d.nomor));
      const g = TAG_DOK_PELENGKAP[j];
      if (!ada.length || !g) return "";
      const lain = j === "lain";
      const nama = lain ? tt("Dok. Lain", "Other Docs") : DOK_PENGIRIMAN[j].singkat;
      const judul = `${lain ? tt("Dokumen Lain", "Other Documents") : DOK_PENGIRIMAN[j].label}: ${ada
        .map((d) => d.nomor + (d.tanggal ? ` (${fmtDate(d.tanggal)})` : ""))
        .join(", ")}`;
      return `<span class="tag ${g.kelas}" title="${escapeAttr(judul)}"><i class="bi ${g.ikon}"></i> ${escapeHtml(nama)}${ada.length > 1 ? ` × ${ada.length}` : ""}</span>`;
    })
    .join("");
}
/* Lencana FASILITAS & DOKUMEN: rute transit, dokumen pelengkap (PI, LS,
   Polis -- buku Import), SKB/COO, lalu Dokumen Lain.

   Incoterm & nilai invoice tidak lagi lencana lepas: keduanya keterangan
   invoice, jadi ditulis di bawah nomor invoice (cardBodySplitHtml) --
   "CIF · $34,740" terbaca sebagai nilai invoice itu, bukan dua tanda
   yang harus ditebak artinya. Jenis muatan (FCL/LCL) begitu pula, di sel
   kontainer. */
function buildTags(s) {
  const lbl = ML();
  const stopCount = routeStopList(s).length;
  return [
    isTransitRoute(s)
      ? `<span class="tag tag-transit"><i class="bi bi-signpost-split"></i> Transit · ${stopCount} Stop</span>`
      : "",
    lbl.showDuty ? tagDokPelengkapHtml(s, JENIS_DOK_PENGIRIMAN) : "",
    skbTagsHtml(s),
    tagDokPelengkapHtml(s, ["lain"]),
  ]
    .filter(Boolean)
    .join("");
}

/* Id kotak tanggal di kartu -- supaya <label>-nya benar-benar terhubung
   (diklik membuka isiannya, dibacakan pembaca layar). Id jadwal unik,
   dan tiap jadwal hanya punya satu kartu di halaman. */
const idTglKartu = (s, kolom) => "tgl-" + String(s.id).replace(/[^\w-]/g, "") + "-" + String(kolom).replace(/[^\w-]/g, "");

/* KONTROL KARTU BAGI PERAN BACA-SAJA (viewer, marketing, finance): tanggal
   readonly & status disabled SEJAK DIGAMBAR -- tiap penggambaran ulang
   membawanya lagi. Dulu hanya disamarkan CSS (pointer-events: none):
   kotaknya tetap bisa difokus lewat labelnya atau Tab, lalu ikon kalender
   tergambar berulang memenuhi kotak, tanggal bisa diketik, dan status
   bisa diganti dengan panah papan ketik -- ditolak requireEdit(), tapi
   pilihan yang salah tetap tampil sampai penggambaran berikutnya.
   Tanggal hanya-baca dilewati Tab (tabindex -1): nilai, bukan isian. */
const atributKendaliKartu = (atribut) => (canEdit() ? "" : atribut === "readonly" ? ' readonly tabindex="-1"' : " " + atribut);

// Dropdown status di kartu: pilihannya mengikuti section aktif (requirement D)
function statusSelectHtml(s) {
  /* Yang ditampilkan status EFEKTIF: begitu tanggal Actual Delivery
     terlewati, dropdown-nya sudah menunjukkan Arrived walau kolom di
     database belum sempat diperbarui */
  const st = effectiveStatus(s);

  return `<select class="status-select ${statusClass(st)}" data-action="status" data-id="${s.id}" aria-label="${escapeAttr(tt("Status pengiriman", "Shipment status"))}"${atributKendaliKartu("disabled")}>
      ${statusOptionsHtml(activeMode, st)}
    </select>`;
}

// Satu rincian kartu: ikon + label di atas nilainya (nilaiHtml sudah di-escape)
function infoItemHtml(ikon, label, nilaiHtml) {
  return `<div class="info-item"><div class="info-label"><i class="bi ${ikon}"></i> ${label}</div><div class="info-value">${nilaiHtml}</div></div>`;
}

/* Sel peti kemas: laut = No. Kontainer + jenis muatannya (bila belum
   tertulis di nomornya, "FFAU8190213 / 40 / FCL"), di bawahnya -- redup,
   seperti PIC di bawah Forwarder -- tipe peti kemas & No. Seal; udara
   tidak berkontainer, selnya diisi Master AWB (House AWB di sel lain). */
function infoKontainerHtml(s) {
  if (s.transport === "udara") return infoItemHtml("bi-file-earmark-text", "Master AWB", escapeHtml(dispVal(s.masterBL)));
  const kontainer = kontainerKiriman(s).trim();
  const muatan = muatanKiriman(s);
  const muatanTertulis = muatan && new RegExp(`(^|[^A-Z])${muatan}([^A-Z]|$)`, "i").test(kontainer);
  const atas = [kontainer, muatanTertulis ? "" : muatan].filter(Boolean).join(" · ");
  const tipe = tipeKontainerKiriman(s);
  const seal = segelKiriman(s).trim();
  const bawah = [tipe ? labelTipeKontainer(tipe) : "", seal ? `Seal ${seal}` : ""].filter(Boolean);
  /* Tiap keterangan satu blok sebaris: yang tidak muat turun UTUH ("Seal KSC885714" tidak
     terbelah); titik pemisahnya di CSS, jadi tidak menggantung di ujung baris */
  return infoItemHtml("bi-upc-scan", t("f.kontainer"), escapeHtml(atas || "—") + (bawah.length ? `<br><span class="muted-value info-kontainer-ket">${bawah.map((x) => `<span>${escapeHtml(x)}</span>`).join("")}</span>` : ""));
}

/* BADAN KARTU — rincian di kiri, nama barang di kanan.

   SATU fungsi untuk kartu berjalan MAUPUN kartu yang sudah tiba.
   Kiriman yang sudah selesai justru paling sering dibuka lagi untuk
   mencari nomor B/L, forwarder, atau rutenya; menyusun ulang blok ini
   khusus untuk kartu tiba membuat keduanya perlahan berbeda isi tanpa
   ada yang berniat membedakannya. */
function cardBodySplitHtml(s, totals) {
  const lbl = ML();
  // Local Sale diangkut truk: No. Kendaraan (& bruto) di tempat kapal, tanpa kontainer & B/L
  const lokal = jadwalLokal(s);
  const bruto = `${fmtNum(totals.totalBruto)} Kg`;
  const kendaraan = infoItemHtml("bi-truck-front", escapeHtml(tt("No. Kendaraan", "Vehicle No.")),
    escapeHtml(dispVal(nopolJadwal(s))) + (lokal ? `<br><span class="muted-value">${t("f.total.bruto")}: ${bruto}</span>` : ""));
  return `
    <div class="ship-body-split">
    <div class="info-grid">
      <div class="info-item"><div class="info-label"><i class="bi bi-geo-alt"></i> ${t("f.rute")}</div><div class="info-value">${escapeHtml(routeChainText(s))}</div></div>
      <div class="info-item"><div class="info-label"><i class="bi bi-person-badge"></i> Forwarder</div><div class="info-value">${escapeHtml(dispVal(s.forwarder))}<br><span class="muted-value">PIC: ${escapeHtml(dispVal(s.forwarderPic))}</span></div></div>
      ${
        /* Nama + nomor sarana angkut dalam satu teks, sama dengan templat
           salin & CIPL (carrierNameFromShipment). */
        lokal
          ? kendaraan
          : infoItemHtml(s.transport === "udara" ? "bi-airplane" : "bi-water", vesselNoun(s.transport), escapeHtml(dispVal(carrierNameFromShipment(s)))) + infoKontainerHtml(s)
      }
      <div class="info-item"><div class="info-label"><i class="bi bi-receipt-cutoff"></i> Invoice</div><div class="info-value">${escapeHtml(dispVal(s.invoice))}${
        /* Incoterm & nilai invoice di bawah nomornya: "CIF · $34,740". */
        (() => {
          const ket = [s.incoterm ? escapeHtml(s.incoterm) : "", totals.totalUSD ? fmtMata(totals.totalUSD, mataJadwal(s)) : ""].filter(Boolean).join(" · ");
          return ket ? `<br><span class="muted-value info-nilai-invoice">${ket}</span>` : "";
        })()
      }</div></div>
      ${lokal ? "" : infoItemHtml("bi-file-earmark-text", s.transport === "udara" ? "House AWB" : "House B/L", escapeHtml(dispVal(s.houseBL)))}
      ${
        /* Import: No. Kendaraan menumpang di sel In Factory (truk yang
           mengantar barang ke pabrik), seperti PIC di bawah Forwarder --
           delapan rincian pas dua baris empat kolom, tanpa satu sel
           yatim di baris ketiga. Export tidak punya sel In Factory, jadi
           No. Kendaraan tetap sel sendiri. */
        activeMode === "export"
          ? ""
          : `<div class="info-item"><div class="info-label"><i class="bi bi-truck"></i> ${lbl.factoryDate}</div><div class="info-value">${s.factoryDate ? fmtDate(s.factoryDate) : "—"}${s.factoryTime ? " · " + escapeHtml(s.factoryTime) : ""}${
              // Baris kendaraan hanya kalau terisi: baru relevan saat barang diantar ke pabrik.
              hasMeaningfulValue(s.vehicleNo) ? `<br><span class="muted-value">${escapeHtml(tt("Kendaraan", "Vehicle"))}: ${escapeHtml(s.vehicleNo)}</span>` : ""
            }</div></div>`
      }
      ${lokal ? "" : infoItemHtml("bi-box-seam", t("f.total.bruto"), bruto)}
      ${
        activeMode === "export" && !lokal ? kendaraan : ""
      }
    </div>
    ${namaBarangInfoHtml(s)}
    </div>`;
}

/* Kolom NAMA BARANG di kanan rincian (bergaris kiri): selama baris papan
   terbuka, inilah tempat nama barang -- sel pertama baris ringkas
   menyembunyikannya (papanBarangHtml) supaya tidak tertulis dua kali.
   Paling banyak empat nama; sisanya "+2 Lainnya", tombol yang membuka
   Lihat Detail (daftar barang lengkap) dan tooltip-nya menyebut sisanya. */
const NAMA_INFO_MAKS = 4;
function namaBarangInfoHtml(s) {
  const semua = namaBarangUnik(s);
  const sisa = semua.length - NAMA_INFO_MAKS;
  const isi = semua.length
    ? semua.slice(0, NAMA_INFO_MAKS).map((n) => `<div>${escapeHtml(n)}</div>`).join("") +
      (sisa > 0
        ? `<button type="button" class="info-names-lagi" data-action="viewDetail" data-id="${s.id}" title="${escapeAttr(semua.slice(NAMA_INFO_MAKS).join("\n"))}">${escapeHtml(tt(`+${sisa} Lainnya`, `+${sisa} More`))}</button>`
        : "")
    : "<div>—</div>";
  return `<div class="info-item info-names"><div class="info-label"><i class="bi bi-boxes"></i> ${t("f.nama.barang")}</div><div class="info-value info-value--list">${isi}</div></div>`;
}

/* ------------------------------------------------------------------
   TANGGAL KUNCI DI KARTU — ETD, ETA, Estimated Delivery / Stuffing

   Tampil sebagai NILAI, bukan kotak isian (kelas kt-nilai, css/date-
   input.css): tanpa bingkai, latar tipis saat disorot, bingkai fokus
   saat diketik. Tetap bisa diketik dalam format apa pun dan tetap punya
   kalender (js/ui/date-input.js).

   Tiap kotak tanggal TIGA baris, sama di semua lebar panel:

     ETA [Auto]                  <- judul + lencana mode (akun penyunting)
     [20-11-2026 📅]             <- tanggal
     Jumat · ETD + 10 hari       <- hari (& jam) · rinciannya

   Lencana Auto / Manual menumpang di BARIS JUDUL, yang memang sudah ada
   dan hampir kosong ("ETA" cuma tiga huruf), bukan menambah baris di
   bawah tanggal. Keterangannya SATU baris butir dipisah titik tengah:
   ETA "ETD + 10 hari"; Estimated Delivery "dari PIB · ▮▮▮▮▯ 85% ·
   Tinggi" (Manual tanpa "dari", perkiraan yang terlewat "◷ Telat 36
   hari"). Di panel yang lebih sempit teksnya dipadatkan ("+10 hari",
   tanpa kata "Tinggi") supaya tetap sebaris; butir yang tetap tidak muat
   turun UTUH tanpa titik menggantung (css/card.css).
   Riwayat: lencana AUTO ETA / MANUAL berwarna dulu di label (labelnya
   patah dua baris), lalu berderet di satu baris keterangan yang patah di
   sembarang tempat, lalu bertumpuk tiga baris (hari / lencana + sumber /
   keyakinan) di kolom sempit. Kini lencananya di judul berukuran sebaris
   label, jadi ketiga tanggal tetap mulai di garis yang sama.
------------------------------------------------------------------ */

/* "Selasa" / "Tuesday" -- nama hari utuh, bukan "Sel" / "Tue" yang harus
   ditebak -- dengan jam kalau terisi: "Selasa · 09:15". Hari penting bagi
   orang yang merencanakan: ETA hari Sabtu berarti clearance Senin. */
function hariTanggalKartu(iso, jam) {
  const d = iso ? parseLocalDate(iso) : null;
  if (!d) return "";
  const hari = tanggalLokal(d, activeLang === "en" ? "en-GB" : "id-ID", { weekday: "long" });
  return jam ? `${hari} · ${jam}` : hari;
}

/* Di kartu hari & jam dua butir ("Selasa · 09:15"): titik di antaranya
   sama dengan titik pemisah butir lain di baris itu. */
function hariKartuHtml(iso, jam) {
  const hari = hariTanggalKartu(iso);
  if (!hari) return "";
  return butirKeteranganHtml(escapeHtml(hari), "date-hari") + (jam ? butirKeteranganHtml(escapeHtml(jam), "date-hari date-jam") : "");
}

/* ETA: lencana untuk baris judulnya + butir keterangannya. Auto = ETD +
   lama transit dari mesin; Manual = angka yang diketik (biasanya dari
   forwarder). Rencana awal yang sudah diganti Update ETA (dicoret, "·
   rencana awal") tidak diberi keduanya -- yang berlaku tanggal di strip
   delay, dan judulnya sudah cukup panjang. */
function etaKartuHtml(s, diganti) {
  const kosong = { lencana: "", keterangan: "" };
  if (diganti || !etaPredictionAppliesTo(s) || !tampilkanMekanikaPrediksi()) return kosong;
  const mode = etaModeOf(s);
  const lencana = lencanaJudulTanggalHtml(etaModeChipHtml(mode), judulModeEta(mode));
  if (mode === "manual") return { lencana, keterangan: "" };
  const e = predictEta(s);
  if (!e.ok) return { lencana, keterangan: butirKeteranganHtml(escapeHtml(e.reason), "date-butir--alasan") };
  if (jadwalLokal(s)) return { lencana, keterangan: butirKeteranganHtml(escapeHtml(tt("sama dengan ETD", "same as ETD"))) };
  /* ETA ikut kiriman lain di kapal yang sama (etaSekapal): disebut, dan
     dari kiriman mana, supaya angka yang "beda dari tabel" bisa
     ditelusuri. */
  if (e.sekapal) {
    const asal = e.sekapal.sumber || {};
    const judul = `${e.ruleLabel}: ${[asal.party, carrierNameFromShipment(asal)].filter(Boolean).join(" · ")}`;
    return { lencana, keterangan: butirKeteranganHtml(escapeHtml(tt("ikut kapal yang sama", "same vessel")), "", judul) };
  }
  /* "ETD + 10 hari"; di panel < 700px cukup "+10 hari" (css/card.css)
     supaya tetap sebaris dengan harinya. Hanya satu yang tampil, jadi
     pembaca layar pun membaca yang tampil itu saja. */
  const n = e.hasRange ? `${e.daysMin}–${e.daysMax}` : `${e.days}`;
  const satuan = e.days === 1 && !e.hasRange ? tt("hari", "day") : tt("hari", "days");
  const judul = tt(`ETA = ETD + ${n} hari perjalanan`, `ETA = ETD + ${n} ${satuan} in transit`);
  return {
    lencana,
    keterangan: butirKeteranganHtml(
      `<span class="date-ket-lengkap">ETD + ${n} ${satuan}</span><span class="date-ket-ringkas">+${n} ${satuan}</span>`,
      "",
      judul,
    ),
  };
}

/* opsi.diganti = { tanggal, label }: RENCANA AWAL yang sudah diganti
   tanggal update delay (strip delay di bawahnya). Dicoret & berlabel
   "rencana awal" -- yang berlaku tanggal di strip itu. Dulu keduanya
   bergaya sama persis, dan jadwal yang mundur tidak terbedakan dari
   jadwal biasa (tanggal lama terbaca seperti tanggal yang berlaku). */
function kotakTanggalKartu(s, kolom, label, opsi) {
  const o = opsi || {};
  const ganti = o.diganti;
  const kelas = ["date-field", o.kelas || "", ganti ? "date-field--diganti" : ""].filter(Boolean).join(" ");
  const ket = ganti ? ` <span class="date-diganti-ket">· ${tt("rencana awal", "original plan")}</span>` : "";
  const judul = ganti
    ? ` title="${escapeAttr(tt(`Rencana awal, diganti ${ganti.label} ${fmtDate(ganti.tanggal)}`, `Original plan, replaced by ${ganti.label} ${fmtDate(ganti.tanggal)}`))}"`
    : "";
  /* Judul + lencana mode sebaris (.date-kepala); keterangan satu baris
     butir (.date-caption-isi) -- hanya digambar kalau ada isinya. */
  const butir = `${hariKartuHtml(s[kolom], o.jam)}${o.keterangan || ""}`;
  return `<div class="${kelas}">
        <div class="date-kepala"><label for="${idTglKartu(s, kolom)}">${label}${ket}</label>${o.lencana || ""}</div>
        <input ${atributKotakTanggal(s[kolom])} class="kt-nilai" id="${idTglKartu(s, kolom)}" data-action="date" data-field="${kolom}" data-id="${s.id}"${judul}${atributKendaliKartu("readonly")}>
        ${butir ? `<div class="date-caption"><div class="date-caption-isi">${butir}</div></div>` : ""}
      </div>`;
}

function dateStripHtml(s, dSiap) {
  const lbl = ML();
  const etaAuto = etaPredictionAppliesTo(s) && etaModeOf(s) === "auto";
  const prediksiDelivery = deliveryPredictionAppliesTo(s);
  const deliveryManual = prediksiDelivery && deliveryModeOf(s) === "manual";
  // Rencana awal yang sudah diganti Update ETD / Update ETA (delayStripHtml)
  const diganti = (kolom, revisi, label) => (s[kolom] && s[revisi] && s[revisi] !== s[kolom] ? { tanggal: s[revisi], label } : null);
  const etaDiganti = diganti("eta", "etaUpdate", tt("Update ETA", "Updated ETA"));
  const eta = etaKartuHtml(s, etaDiganti);
  const delivery = prediksiDelivery ? deliveryKartuHtml(s, dSiap) : { lencana: "", keterangan: "" };
  return `
    <div class="date-strip">
      ${kotakTanggalKartu(s, "etd", "ETD", { jam: s.etdTime, diganti: diganti("etd", "etdUpdate", tt("Update ETD", "Updated ETD")) })}
      ${kotakTanggalKartu(s, "eta", "ETA", {
        jam: s.etaTime,
        lencana: eta.lencana,
        keterangan: eta.keterangan,
        kelas: etaAuto ? "date-field--auto" : "",
        diganti: etaDiganti,
      })}
      ${
        /* Estimated Delivery sengaja tetap BISA DIKETIK; mengetik di
           sini mengunci tanggalnya ke mode Manual. Kalau terpikir
           menguncinya supaya tidak ada dua sumber kebenaran: laporan
           butuh tanggal yang bisa dipatok, dan mode Manual itulah
           jawabannya. Di Export kolom ini Stuffing -- fakta milik
           pengguna, tanpa keterangan mesin. */
        kotakTanggalKartu(s, "actual", lbl.actual, {
          lencana: delivery.lencana,
          keterangan: delivery.keterangan,
          kelas: deliveryManual ? "date-field--pinned" : prediksiDelivery ? "date-field--auto" : "",
        })
      }
    </div>`;
}

/* PERJALANAN — jalur, tanggal kunci, keberangkatan hari ini, revisi
   delay dalam SATU panel: semuanya menjawab "kapan & di mana". */
function shipJourneyHtml(s, dSiap) {
  return `
    <div class="ship-journey">
      <div class="lane">
        ${buildLaneHtml(s)}
      </div>
      ${dateStripHtml(s, dSiap)}
      ${departingTodayHtml(s)}
      ${delayStripHtml(s)}
    </div>`;
}

/* Kebutuhan pabrik yang masih aman ("Butuh 25-12-2026 · cadangan 5 hari"):
   keterangan di kepala rincian. Yang telat / mepet, mundur & lartas adalah
   TANDA BARISNYA (papanTandaHtml), terlihat tertutup maupun dibuka. */
function cardAlertsHtml(s) {
  const k = statusKebutuhan(s);
  const isi = k && k.kind !== "telat" && k.kind !== "mepet" ? tagKebutuhanHtml(s) : "";
  return isi ? `<div class="ship-alerts">${isi}</div>` : "";
}

/* LENCANA + PROGRES DOKUMEN dalam satu wadah (.ship-dokumen): lencana,
   lalu progres bergaris atas. */
function cardDokumenHtml(s, lencana, kelasLencana) {
  // bilah: balok progres dokumen di kepala stepper (sel Dokumen baris ringkas tersembunyi selama dibuka)
  const progres = docStepHtml(s, { bilah: true });
  if (!lencana && !progres) return "";
  return `<div class="ship-dokumen">${lencana ? `<div class="${kelasLencana}">${lencana}</div>` : ""}${progres}</div>`;
}

/* No. SPPB (Import, BC 4.0 Local Sale) / No. PEB & No. Aju: label huruf biasa, nomornya monospace. */
function cardRefsHtml(s) {
  return `<div class="po-code"><span class="po-ref"><span class="po-ref-label">${labelJadwal(s).docNo}:</span> ${escapeHtml(dispVal(s.docNo))}</span><span class="po-ref"><span class="po-ref-label">No. Aju:</span> ${escapeHtml(dispVal(s.noAju))}</span></div>`;
}

/* ==================================================================
   PAPAN JADWAL (desain Peta Laut) -- satu jadwal = satu baris

   Baris ringkas selalu tampil dan dibaca dari kiri: NAMA BARANG dulu --
   orang mencari "SBR 1502 tiba kapan", bukan "yang KUMHO" -- lalu rute &
   kapal, Est. Delivery / Stuffing, progres dokumen, status.
   Garis rute berwarna menurut keadaannya: biru = sesuai jadwal, merah =
   delay, hijau = sudah tiba.

   Rincian (perjalanan dengan kotak tanggal yang bisa diketik, tahap
   dokumen, rincian kiriman, kronologi, tombol aksi) dilipat di bawahnya,
   dibuka dengan tombol panah atau klik di mana saja pada baris ringkas
   (card-events.js). Selama terlipat rinciannya TIDAK digambar (`lipat`):
   itu empat perlima isi tiap baris, dan sebagian besar tidak pernah
   dibuka. Dibuka -> isiRincianPapan() merakitnya sekali; ditutup lagi,
   isinya tetap di tempatnya sampai papan digambar ulang.
   ================================================================== */

/* Baris yang sedang terbuka, per id: tetap terbuka setelah render()
   menggambar ulang (ubah status, simpan tanggal, pindah halaman). */
const papanTerbuka = new Set();

/* KEPALA KOLOM PAPAN (Supplier & Barang, Rute, Est. Delivery, Dokumen,
   Status) DISEMBUNYIKAN selama ada baris yang dibuka: baris
   yang dibuka tidak memakai kolom-kolom itu -- rute, tanggal & dokumennya
   ada di rinciannya sendiri -- jadi kepalanya hanya membingungkan.
   Semua baris tertutup lagi -> kepalanya kembali (.ada-buka,
   peta-laut.css). Dipanggil sesudah daftar digambar (render) & tiap
   baris dibuka / ditutup (card-events.js).

   Tombol #btnBukaSemua ikut: semua baris di halaman ini terbuka ->
   menutup semuanya, selain itu -> membuka semuanya. */
const papanSemuaTerbuka = () => !cardContainer.querySelector(".papan-baris:not(.is-buka)");
function papanSegarkanKepala() {
  const papan = document.getElementById("papan");
  if (!papan) return;
  papan.classList.toggle("ada-buka", !!papan.querySelector(".papan-baris.is-buka"));
  const tombol = document.getElementById("btnBukaSemua");
  const tutup = papanSemuaTerbuka();
  tombol.classList.toggle("d-none", !papan.querySelector(".papan-baris"));
  tombol.firstElementChild.className = `bi ${tutup ? "bi-arrows-collapse" : "bi-arrows-expand"}`;
  tombol.title = tutup ? tt("Tutup Semua Rincian", "Collapse All") : tt("Buka Semua Rincian", "Expand All");
  tombol.setAttribute("aria-label", tombol.title);
}

const idRincianPapan = (s) => "rincian-" + String(s.id).replace(/[^\w-]/g, "");

/* "18 Nov"; tahun hanya ditulis kalau bukan tahun ini ("18 Nov 2025").
   Nama bulan pendek bahasa aktif, tanpa titik singkatan. */
function tglPapan(iso) {
  const d = iso ? parseLocalDate(iso) : null;
  if (!d) return "";
  const opsi = { day: "numeric", month: "short" };
  if (String(d.getFullYear()) !== todayISO().slice(0, 4)) opsi.year = "numeric";
  return tanggalLokal(d, activeLang === "en" ? "en-GB" : "id-ID", opsi).replace(/\./g, "");
}

/* Jarak dari hari ini, seperti orang menyebutnya. */
function hariRelatifPapan(iso) {
  const n = iso ? delayDaysBetween(todayISO(), iso) : null;
  if (n == null) return "";
  if (n === 0) return tt("Hari Ini", "Today");
  if (n === 1) return tt("Besok", "Tomorrow");
  if (n === -1) return tt("Kemarin", "Yesterday");
  return n > 1 ? tt(`${n} Hari Lagi`, `In ${n} Days`) : tt(`${-n} Hari Lalu`, `${-n} Days Ago`);
}

/* Keterangan di bawah tanggal: yang masih akan terjadi ditulis jaraknya
   ("2 Hari Lagi"), yang sudah lewat -- atau jadwal yang sudah selesai --
   nama harinya ("Jumat"). */
function ketTanggalPapan(s, iso) {
  if (!iso) return "";
  const n = delayDaysBetween(todayISO(), iso);
  if (!isArrived(s) && n != null && n >= 0) return hariRelatifPapan(iso);
  return hariTanggalKartu(iso);
}

/* Est. Delivery (Import) / Stuffing (Export) -- satu-satunya tanggal di baris
   tertutup (24 Des 2026); ETD & ETA di rincian yang dibuka, dan di judul
   mengambang rutenya. Labelnya hanya terlihat di kartu ponsel; di layar
   lebar kepala kolom yang menyebutnya. Di bawah tanggalnya NAMA
   HARI ("Kamis") -- asal angkanya (Auto · 68% keyakinan mesin prediksi /
   Manual) cukup di tooltip tanggalnya. Perkiraan yang sudah terlewat tetap
   "Telat 3 Hari" (merah). Yang sudah tiba menyebut In Factory. */
function selActualPapan(s, d) {
  const lbl = ML();
  let ket;
  let kelas = "";
  let judul = "";
  if (s.mode !== "export" && isArrived(s)) {
    // Spasi tak terputus: tanggalnya tidak patah saat keterangannya dua baris (papan sedang)
    ket = "In Factory" + (s.factoryDate && s.factoryDate !== s.actual ? " " + tglPapan(s.factoryDate).replace(/ /g, "\u00a0") : "");
  } else if (d) {
    if (d.ok && d.shifted) {
      ket = tt(`Telat ${d.overdueDays} Hari`, `${d.overdueDays} Day(s) Late`);
      kelas = "pr-ket--merah";
    } else ket = hariTanggalKartu(s.actual);
    judul = !d.ok || d.source !== "manual"
      ? `Auto${d.ok && d.confidence && d.confidence.percent != null ? ` · ${d.confidence.percent}%` : ""}`
      : "Manual";
  } else ket = ketTanggalPapan(s, s.actual);
  return `<div class="pr-actual">
        <span class="pr-label">${lbl.actual}</span>
        <b class="pr-tgl-nilai"${judul ? ` title="${escapeAttr(judul)}"` : ""}>${s.actual ? escapeHtml(tglPapan(s.actual)) : "—"}</b>${
          ket ? `<span class="pr-ket${kelas ? " " + kelas : ""}">${escapeHtml(ket)}</span>` : ""
        }
      </div>`;
}

/* Nama pelabuhan pendek untuk ujung garis rute: "Busan", "Tanjung
   Priok" -- bagian sebelum koma, tanpa "Intl Airport". Kode dokumennya
   (KRPUS) di tooltip; kalau namanya tidak dikenal, kodenya yang tampil. */
function pelabuhanPapan(raw, moda) {
  const kode = portCodeLabel(raw) || String(raw || "").trim();
  const e = typeof resolvePortEntryMode === "function" ? resolvePortEntryMode(raw, moda) : null;
  /* Di luar daftar (kota tujuan Local Sale, mis. "TANGERANG"): ditulis seperti
     nama di ujung satunya, bukan huruf besar semua. Kode pendek dibiarkan. */
  const nama = e && e.name
    ? e.name.split(",")[0].replace(/\s+(Intl\.?|International)?\s*Airport$/i, "").trim()
    : /^[A-Z][A-Z '-]{5,}$/.test(kode) ? judulKata(kode.toLowerCase()) : "";
  return { teks: nama || kode || "—", judul: [kode, e && e.name].filter(Boolean).join(" · ") };
}

function papanRuteHtml(s) {
  const asal = pelabuhanPapan(s.origin, s.transport);
  const tujuan = pelabuhanPapan(s.destination, s.transport);
  const maju = Math.round(Math.max(0, Math.min(1, laneProgress(s))) * 1000) / 10;
  const keadaan = isArrived(s) ? "tiba" : effectiveStatus(s) === "delayed" ? "delay" : "tepat";
  const transit = isTransitRoute(s) ? routeStopList(s).length : 0;
  const kapal = jadwalLokal(s) ? nopolJadwal(s) : carrierNameFromShipment(s);
  const ketGaris = isArrived(s)
    ? tt("Sudah tiba", "Arrived")
    : tt(`Perjalanan ${Math.round(maju)}%`, `Journey ${Math.round(maju)}%`);
  const tanggal = [["ETD", effectiveEtd(s)], ["ETA", effectiveEta(s)]].filter(([, iso]) => iso).map(([nama, iso]) => `${nama} ${fmtDate(iso)}`).join(" · ");
  return `<div class="pr-rute pr-rute--${keadaan}" style="--maju:${maju}%;--maju-n:${maju / 100}"${tanggal ? ` title="${tanggal}"` : ""}>
        <div class="pr-rute-ujung"><span title="${escapeAttr(asal.judul)}">${escapeHtml(asal.teks)}</span><span title="${escapeAttr(tujuan.judul)}">${escapeHtml(tujuan.teks)}</span></div>
        <div class="pr-rute-garis" role="img" aria-label="${escapeAttr(ketGaris)}"><span class="pr-rute-isi"></span><span class="pr-rute-penanda"><span class="pr-rute-titik"></span></span></div>
        <div class="pr-sub">${transit ? `<span class="pr-transit">Transit ${transit} Stop</span>` : ""}${
          hasMeaningfulValue(kapal) ? `<span class="pr-kapal">${escapeHtml(kapal)}</span>` : ""
        }</div>
      </div>`;
}

/* TANDA BARIS PAPAN, di bawah nomor invoice: Local Sale, mundur dari jadwalnya, telat
   atau mepet dari kebutuhan pabrik, PI / LS lartas yang belum ada.
   SATU TEMPAT, baris tertutup maupun dibuka (24 Des 2026): dulu tanda ini
   disembunyikan begitu baris dibuka dan digambar lagi sebagai lencana lain
   di kepala rincian -- tampak seperti hilang --, dan "Mundur" hanya ada di
   rincian. Alasan lengkapnya di judul mengambang; tanggal kebutuhannya
   ikut tertulis selama baris dibuka (.pr-tanda-ket). */
function papanTandaHtml(s) {
  const tanda = (jenis, warna, ikon, teks, judul, ket) =>
    `<span class="pr-tanda pr-tanda--${warna}" data-tanda="${jenis}" title="${escapeAttr(judul)}"><i class="bi ${ikon}" aria-hidden="true"></i>${escapeHtml(teks)}${ket ? `<span class="pr-tanda-ket">${escapeHtml(ket)}</span>` : ""}</span>`;
  const isi = [];
  if (jadwalLokal(s)) isi.push(tanda("lokal", "biru", "bi-truck", "Local Sale", tt("Dijual di Indonesia", "Sold within Indonesia")));
  const mundur = s.status === "delayed" ? shipmentDelayInfo(s) : null;
  if (mundur && mundur.days > 0)
    isi.push(tanda("mundur", "merah", "bi-clock-history", tt(`Mundur ${mundur.days} hari dari ${mundur.basis}`, `Delayed ${mundur.days} day(s) from ${mundur.basis}`), `${mundur.basis} ${fmtDate(mundur.from)} → ${fmtDate(mundur.to)}`));
  const k = statusKebutuhan(s);
  if (k && !k.fakta && (k.kind === "telat" || k.kind === "mepet")) {
    const butuh = fmtDate(k.butuh);
    const judul = tt(`Dibutuhkan di pabrik ${butuh} · Est. Delivery ${fmtDate(k.sampai)}`, `Needed at the factory ${butuh} · Est. Delivery ${fmtDate(k.sampai)}`);
    isi.push(k.kind === "telat"
      ? tanda("butuh", "merah", "bi-alarm", tt(`Telat ${-k.selisih} hari dari kebutuhan`, `${-k.selisih} day(s) past the need date`), judul, butuh)
      : tanda("butuh", "kuning", "bi-alarm", tt("Mepet kebutuhan", "Tight for the need date"), judul, butuh));
  }
  const kurang = lartasKurang(s);
  if (kurang.length) {
    const perlu = kebutuhanLartas(s);
    const sebab = kurang.map((j) => {
      const hs = [...new Set(perlu[j].map((a) => a.hs).filter(Boolean))];
      return `${j}: ${[hs.length ? "HS " + hs.join(", ") : "", perlu[j].some((a) => a.bekas) ? tt("barang bukan baru", "goods not new") : ""].filter(Boolean).join(" · ")}`;
    }).join("; ");
    isi.push(tanda("lartas", "merah", "bi-shield-exclamation", tt(`${kurang.join(" & ")} belum ada`, `${kurang.join(" & ")} missing`), tt(`Lartas: wajib ${sebab}`, `Restricted: needs ${sebab}`)));
  }
  return isi.length ? `<div class="pr-tandaan">${isi.join("")}</div>` : "";
}

/* Sel pertama: PEMASOK / PEMBELI paling atas (sorotan oranye khas logo
   DDI), lalu nama barang (paling banyak dua, "+3 Lainnya") dan nomor
   invoice. Dibuka: nama barang pindah ke kolom Nama Barang rincian. */
const NAMA_PAPAN_MAKS = 2;
/* Nama barang tanpa kembar (huruf besar-kecil & spasi diabaikan): dua
   baris barang bernama sama ditulis sekali. */
function namaBarangUnik(s) {
  const lihat = new Set();
  return (s.items || []).map((it) => itemDisplayName(it)).filter((n) => {
    const k = String(n || "").replace(/\s+/g, " ").trim().toUpperCase();
    if (!k || lihat.has(k)) return false;
    lihat.add(k);
    return true;
  });
}

/* Sel pertama baris papan:
     1. PEMASOK (Import) / PEMBELI (Export) PALING ATAS -- disorot warna
        oranye khas logo Dynamic Design Indonesia, ikon gedung. Itulah
        yang pertama dicari di papan ("kiriman Sheng Guang yang mana?").
     2. NAMA BARANG: dua pertama + "+N Lainnya" -- HANYA selama baris
        tertutup. Dibuka: daftarnya pindah ke kolom Nama Barang di kanan
        rincian (namaBarangInfoHtml), jadi sel ini tinggal pemasok &
        invoice dan sorotannya tidak terhalang.
     3. Nomor invoice (redup) & tanda kebutuhan / lartas.
     4. Selama mencari: di mana yang dicari ketemu, bila tidak terbaca di
        baris ini ("Polis Asuransi EKD2273805", core/cari-jadwal.js).
   Tanpa pemasok: nama barang yang jadi judul; tanpa keduanya: "—". */
function papanBarangHtml(s) {
  const semua = namaBarangUnik(s);
  const sisa = semua.length - NAMA_PAPAN_MAKS;
  const adaPihak = hasMeaningfulValue(s.party);
  const pihak = adaPihak
    ? `<div class="pr-pihak"><i class="bi bi-buildings" aria-hidden="true"></i><span class="pr-pihak-nama">${escapeHtml(s.party)}</span></div>`
    : "";
  const nama = semua.length
    ? semua.slice(0, NAMA_PAPAN_MAKS).map((n) => `<span class="pr-nama">${escapeHtml(n)}</span>`).join("") +
      (sisa > 0 ? `<span class="pr-lagi">${escapeHtml(tt(`+${sisa} Lainnya`, `+${sisa} More`))}</span>` : "")
    : adaPihak
      ? ""
      : `<span class="pr-nama">${escapeHtml(dispVal(s.party))}</span>`;
  // No. Invoice yang juga dipakai jadwal lain dengan pihak yang sama (cek-duplikat.js)
  const dobel = invoiceDobelBuku().has(s)
    ? `<span class="pr-tanda pr-tanda--merah" data-invoice-dobel title="${escapeAttr(tt("Jadwal lain dengan perusahaan yang sama juga memakai No. Invoice ini", "Another schedule for the same company uses this Invoice No."))}">${escapeHtml(tt("Dobel", "Duplicate"))}</span>`
    : "";
  const inv = hasMeaningfulValue(s.invoice) ? `<div class="pr-sub"><span class="pr-inv">${escapeHtml(s.invoice)}</span>${dobel}</div>` : "";
  return `<div class="pr-barang${adaPihak ? "" : " pr-barang--tanpa-pihak"}"${sisa > 0 ? ` title="${escapeAttr(semua.join("\n"))}"` : ""}>
        ${pihak}
        <div class="pr-isi">${nama ? `<div class="pr-nama-wadah">${nama}</div>` : ""}${inv}${papanCocokHtml(s, semua.slice(0, NAMA_PAPAN_MAKS))}</div>
        ${papanTandaHtml(s)}
      </div>`;
}
function papanCocokHtml(s, namaTampil) {
  const kata = kataCariPapan();
  const letak = kata && cariLetak(s, kata, [
    s.party, s.invoice, ...namaTampil, pelabuhanPapan(s.origin, s.transport).teks, pelabuhanPapan(s.destination, s.transport).teks,
    jadwalLokal(s) ? nopolJadwal(s) : carrierNameFromShipment(s), jadwalLokal(s) && "Local Sale", statusLabel(effectiveStatus(s), s.mode),
  ]);
  return letak ? `<div class="pr-cocok"><i class="bi bi-search" aria-hidden="true"></i><span>${cariLetakHtml(letak)}</span></div>` : "";
}

/* Progres dokumen sebagai balok: satu balok per tahap yang berlaku
   (navy = terkumpul, kuning = baru draft), "4/10", dan tahap berikutnya. */
function papanDokHtml(s) {
  if (isKurirNilaiRendah(s)) return `<div class="pr-dok"><span class="pr-ket">${escapeHtml(tt("Kurir, Tanpa PIB", "Courier, No PIB"))}</span></div>`;
  const langkah = docStepsFor(s);
  const balok = docBalok(s);
  if (!balok.total) return '<div class="pr-dok"></div>';
  const selesai = balok.selesai;
  const idx = docNextIndex(s);
  const berikut = idx >= 0 ? stepText(langkah[idx].label, s) : "";
  const lengkap = selesai === balok.total;
  return `<div class="pr-dok">
        <span class="pr-label">${escapeHtml(tt("Dokumen", "Documents"))}</span>
        <div class="pr-dok-baris"><span class="pr-blok" aria-hidden="true">${balok.html}</span><b class="pr-dok-n">${selesai}/${balok.total}</b></div>
        <span class="pr-ket${lengkap ? " pr-ket--hijau" : ""}">${
          lengkap ? escapeHtml(tt("Lengkap", "Complete")) : berikut ? escapeHtml(tt(`Berikutnya: ${berikut}`, `Next: ${berikut}`)) : ""
        }</span>
      </div>`;
}

/* Baris ringkas: selalu tampil. */
function papanRingkasHtml(s, d) {
  const terbuka = papanTerbuka.has(String(s.id));
  const namaUtama = itemNamesSummary(s, 1)[0];
  const buka = terbuka ? tt("Tutup Rincian", "Hide Details") : tt("Buka Rincian", "Show Details");
  return `<div class="papan-ringkas">
      ${papanBarangHtml(s)}
      ${papanRuteHtml(s)}
      ${selActualPapan(s, d)}
      ${papanDokHtml(s)}
      <div class="pr-status pr-status--${effectiveStatus(s)}">${statusSelectHtml(s)}
        ${papanMenuHtml(s, namaUtama)}
        <button type="button" class="pr-tombol pr-buka" data-papan-buka aria-expanded="${terbuka}" aria-controls="${idRincianPapan(s)}" title="${buka}" aria-label="${escapeAttr(`${buka}: ${namaUtama}`)}"><i class="bi bi-chevron-down" aria-hidden="true"></i></button>
      </div>
    </div>`;
}

/* AKSI BARIS DALAM SATU TOMBOL "..." di samping kapsul status: Lihat, Ubah,
   Salin (templat Excel), Hapus. Dulu empat tombol ikon berderet di bawah
   kapsulnya -- bersama panah buka, lima kotak di tiap baris papan.
   Peran baca-saja hanya punya satu aksi: langsung ikon mata, tanpa menu.

   Isinya dirakit SAAT DIBUKA (papanMenuIsiHtml, lewat show.bs.dropdown di
   card-events.js), bukan ikut tiap baris yang digambar. Posisi menunya
   fixed: menu yang membalik ke atas (dekat dasar layar) tidak terpotong
   kartunya. */
function papanMenuHtml(s, namaUtama) {
  const nama = (teks) => `title="${escapeAttr(teks)}" aria-label="${escapeAttr(namaUtama ? `${teks}: ${namaUtama}` : teks)}"`;
  if (!canEdit())
    return `<button type="button" class="pr-tombol" data-action="viewDetail" data-id="${s.id}" ${nama(tt("Lihat Detail", "View Details"))}><i class="bi bi-eye" aria-hidden="true"></i></button>`;
  return `<div class="dropdown pr-menu">
          <button type="button" class="pr-tombol" data-bs-toggle="dropdown" data-bs-popper-config='{"strategy":"fixed"}' aria-expanded="false" ${nama(tt("Aksi: Lihat, Ubah, Salin, Hapus", "Actions: View, Edit, Copy, Delete"))}><i class="bi bi-three-dots" aria-hidden="true"></i></button>
          <ul class="dropdown-menu dropdown-menu-end copy-template-menu" data-menu-baris="${s.id}"></ul>
        </div>`;
}

function papanMenuIsiHtml(id) {
  const butir = (aksi, ikon, teks, kelas) =>
    `<li><button type="button" class="dropdown-item${kelas ? " " + kelas : ""}" data-action="${aksi}" data-id="${escapeAttr(id)}"><i class="bi ${ikon}" aria-hidden="true"></i> ${escapeHtml(teks)}</button></li>`;
  const garis = '<li><hr class="dropdown-divider"></li>';
  return `${butir("viewDetail", "bi-eye", tt("Lihat Detail", "View Details"))}
    ${butir("edit", "bi-pencil", tt("Ubah Jadwal", "Edit Schedule"))}
    ${garis}
    <li><h6 class="dropdown-header">${escapeHtml(t("v.salin.ke.excel"))}</h6></li>
    ${copyTemplateMenuHtml(escapeAttr(id))}
    ${garis}
    ${butir("delete", "bi-trash3", tt("Hapus Jadwal", "Delete Schedule"), "is-hapus")}`;
}

/* Baris yang baru diubah dari papan (status, tanggal, tahap dokumen):
   disorot sekejap pada penggambaran berikutnya (css/peta-laut.css,
   .baru-berubah) supaya mudah ditemukan lagi kalau urutannya berpindah.
   Hanya selama 1,2 detik -- penggambaran sesudahnya tidak menyorot. */
let papanBerubah = null;
function tandaiBarisBerubah(id) {
  papanBerubah = { id: String(id), sampai: Date.now() + 1200 };
}
const barisBaruBerubah = (s) => !!papanBerubah && papanBerubah.id === String(s.id) && Date.now() < papanBerubah.sampai;

/* Kerangka satu baris: ringkas + rincian.

   Rincian MENGALIR dari atas ke bawah, seperti kartu jadwal sebelum
   papan -- bukan tiga panel berdampingan:
     kepala   No. dokumen · No. Aju · peringatan
     perjalanan (judul keadaan, jalur selebar baris), ETD / ETA / Est.
     ────────
     rincian (Rute, Forwarder, ...)                  | Nama Barang
     lencana (PPH, COO, ...)
     ────────
     Progres Dokumen  ①──②──③──...                              9 / 9
     ────────
     Kronologi & Catatan
   Aksinya (menu "..." -- Lihat, Ubah, Salin, Hapus) di baris ringkas, bukan di sini.
   `meta` = keterangan tambahan di depan nomor dokumen (tanggal tiba
   jadwal selesai). `rincian` & `meta`: fungsi, hanya dipanggil bila
   rinciannya digambar. */
function papanBarisHtml(s, kelasKartu, lipat, isi) {
  const terbuka = papanTerbuka.has(String(s.id));
  const d = prediksiPapan(s);
  return `
  <div class="ship-card ${kelasKartu} papan-baris${terbuka ? " is-buka" : ""}${barisBaruBerubah(s) ? " baru-berubah" : ""}" data-id="${s.id}">
    ${papanRingkasHtml(s, d)}
    <div class="papan-rincian" id="${idRincianPapan(s)}">${lipat && !terbuka ? "" : isiRincianHtml(s, isi(d))}</div>
  </div>`;
}
function isiRincianHtml(s, { meta, rincian }) {
  return `
      <div class="papan-rincian-isi">
      <div class="pr-rincian-kepala">
        <div class="pr-rincian-ref">${meta || ""}${cardRefsHtml(s)}${cardAlertsHtml(s)}</div>
      </div>
      ${rincian}
      ${cardNotesHtml(s)}
      </div>`;
}
// Rincian baris yang baru dibuka (bukaTutupBarisPapan, card-events.js)
function isiRincianPapan(baris) {
  const wadah = baris.querySelector(".papan-rincian");
  const s = wadah && !wadah.firstElementChild && currentList().find((x) => String(x.id) === baris.dataset.id);
  if (!s) return;
  wadah.innerHTML = isiRincianHtml(s, (isArrived(s) ? isiRincianSelesai : isiRincianBerjalan)(s, prediksiPapan(s)));
  if (typeof pasangSemuaKotakTanggal === "function") pasangSemuaKotakTanggal(wadah);
}

/* Prediksi Est. Delivery dihitung SEKALI per baris: sel ringkas ("Auto
   · 68%") dan keterangan kotak tanggal di rincian membaca hasil yang
   sama. */
const prediksiPapan = (s) =>
  deliveryPredictionAppliesTo(s) && tampilkanMekanikaPrediksi() ? predictDelivery(s) : null;

const isiRincianBerjalan = (s, d) => ({
  rincian: `
      ${shipJourneyHtml(s, d)}
      ${cardBodySplitHtml(s, itemTotals(s))}
      ${cardDokumenHtml(s, buildTags(s), "tag-row")}`,
});
function renderExpandedCard(s, lipat) {
  return papanBarisHtml(s, `ship-card--${effectiveStatus(s)}`, lipat, (d) => isiRincianBerjalan(s, d));
}

/* ETD & ETA pada kartu yang sudah Arrived / Delivered.

   Tetap ditampilkan karena keduanya masih dirujuk: Delivered di buku
   Export berarti kapalnya sudah berangkat, bukan urusannya selesai,
   dan di buku Import jadwal berangkat-tiba tetap jadi acuan saat
   menelusuri kiriman lama.

   HANYA BISA DIBACA. Kartu terkuncup adalah ringkasan; mengubah
   tanggal di sini terlalu mudah dilakukan tanpa sengaja pada kiriman
   yang sudah dianggap beres. Yang mau membetulkan masuk lewat Ubah
   Jadwal, dan di sana perubahannya disengaja.

   Yang ditampilkan tanggal TERBARU (effectiveEtd/Eta): kalau jadwalnya
   pernah dimundurkan, angka yang berlaku adalah tanggal update delay,
   bukan rencana awal yang sudah diketahui meleset. Rencana awalnya
   tetap bisa dilihat lewat Ubah Jadwal (menu ⋯). */
function collapsedDatesHtml(s) {
  const mundur =
    (s.etdUpdate && s.etdUpdate !== s.etd) || (s.etaUpdate && s.etaUpdate !== s.eta);
  const catatan = mundur
    ? tt(" Jadwal ini pernah diundur. Tanggal Update Delay ada di sana.",
        " This schedule was postponed. The Delay Update Dates are there.")
    : "";
  /* Nilai biasa (kt-nilai), bukan kotak isian: tanpa bingkai & tanpa
     ikon kalender -- tidak ada yang bisa diubah di sini. */
  const kotak = (label, nilai) => `
      <div class="date-field date-field--locked">
        <label for="${idTglKartu(s, "kunci-" + label)}">${label}</label>
        <input ${atributKotakTanggal(nilai)} class="kt-nilai" id="${idTglKartu(s, "kunci-" + label)}" readonly tabindex="-1"
               title="${tt("Hanya bisa dilihat. Ubah lewat menu ⋯, Ubah Jadwal.", "View only. Change it from the ⋯ menu, Edit Schedule.")}${catatan}">
      </div>`;

  return `
    <div class="collapsed-dates">
      ${kotak("ETD", effectiveEtd(s))}
      ${kotak("ETA", effectiveEta(s))}
      ${
        /* Estimated Delivery ikut ditampilkan: itu tanggal barang
           benar-benar sampai di pabrik, dan justru itu yang dicari
           saat menelusuri kiriman lama. */
        kotak(ML().actual, s.actual)
      }
      ${mundur ? `<div class="collapsed-dates-note"><i class="bi bi-clock-history"></i> ${tt("Pernah dimundurkan", "Previously postponed")}</div>` : ""}
    </div>`;
}

/* Jadwal yang sudah Arrived / Delivered: baris ringkas yang sama; di
   rinciannya tanggal HANYA BISA DIBACA (collapsedDatesHtml) -- mengubah
   tanggal kiriman yang sudah beres harus disengaja, lewat Ubah Jadwal. */
function isiRincianSelesai(s) {
  /* Tanggal yang MEMBUATNYA selesai (kolomPenyebabTiba): Export = ETD
     yang berlaku (kapal berangkat), bukan Stuffing; Import = In Factory. */
  const meta = `<div class="collapsed-meta"><span class="po-ref"><span class="po-ref-label">${ML().arrivedStat}:</span> <b>${fmtDate(
    s.mode === "export" ? effectiveEtd(s) : s.factoryDate,
  )}</b></span></div>`;
  const rincian = `
      <div class="ship-journey"><div class="lane">${buildLaneHtml(s)}</div>${collapsedDatesHtml(s)}</div>
      ${cardBodySplitHtml(s, itemTotals(s))}
      ${cardDokumenHtml(s, buildTags(s), "tag-row tag-row--collapsed")}`;
  return { meta, rincian };
}
function renderCollapsedCard(s, lipat) {
  return papanBarisHtml(s, "ship-card--arrived ship-card--collapsed", lipat, () => isiRincianSelesai(s));
}
