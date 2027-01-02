"use strict";

/* DETAIL VIEW (read-only)

   Tiap bagian = daftar label-nilai dalam satu kotak, dua lajur (satu
   lajur di panel sempit): label di kiri, nilainya rata kanan di baris
   yang sama. Nilai yang tidak muat di samping labelnya turun UTUH ke
   baris sendiri -- tidak dipotong di tengah nomor / tanggal
   (.detail-kv, panel.css). */
function detailBaris(label, nilai) {
  return `<div class="detail-kv-baris"><dt>${escapeHtml(label)}</dt><dd>${nilai || "—"}</dd></div>`;
}
// satuLajur: daftar dokumen -- satu baris selebar kotak per dokumen
const detailDaftar = (baris, satuLajur) => `<dl class="detail-kv${satuLajur ? " detail-kv--satu" : ""}">${baris.filter(Boolean).join("")}</dl>`;

/* Satu baris fasilitas. Kolomnya yang mengalah di tabel (isinya turun baris):
   nomor & tanggalnya tetap utuh, tidak terpotong di tanda hubung, dan
   titik pemisahnya ikut bagian di depannya -- tidak berdiri sebaris sendiri. */
const barisFasilitasHtml = (ikon, bagian) =>
  `<div class="detail-fac-line"><i class="bi ${ikon}"></i> <span>${bagian.map((x, i) => `<span class="text-nowrap">${escapeHtml(x)}${i < bagian.length - 1 ? " ·" : ""}</span>`).join(" ")}</span></div>`;
// Ringkasan fasilitas 1 barang: PI barang ini (buku Import), lalu SKB & COO (bisa banyak)
function itemFacilitiesCellHtml(it, mode) {
  const pi = mode !== "export" && String(it.piNomor || "").trim()
    ? barisFasilitasHtml("bi-file-earmark-check", ["PI", it.piNomor.trim(), it.piNoItem ? tt(`No. item ${it.piNoItem}`, `Item no. ${it.piNoItem}`) : ""].filter(Boolean))
    : "";
  const lines = (it.skb || []).map((sk) => {
    const isEcoo = sk.jenis === "E-COO";
    const bits = [skbEntryLabel(sk)];
    // COO: jenisnya (Form E · ACFTA, ...) & tarif preferensi BM-nya (buku Import)
    if (isEcoo && typeof labelSkemaCoo === "function" && labelSkemaCoo(sk.skema)) bits.push(labelSkemaCoo(sk.skema));
    if (hasMeaningfulValue(sk.nomor)) bits.push(sk.nomor);
    if (sk.tanggal) bits.push(fmtDate(sk.tanggal));
    if (isEcoo && mode !== "export" && typeof angkaTarifPersen === "function" && angkaTarifPersen(sk.tarif) != null)
      bits.push(`BM ${formatNumberValue(angkaTarifPersen(sk.tarif)) || "0"}%`);
    return barisFasilitasHtml(isEcoo ? "bi-patch-check-fill" : "bi-shield-check", bits);
  });
  return pi + lines.join("") || `<span class="text-muted">—</span>`;
}

/* Satu dokumen "nomor · tanggal" (+ lampirannya, PI & LS bisa langsung
   dibuka); beberapa dokumen sejenis (PI, LS, Polis) satu baris masing-
   masing. */
const dokumenHtml = (d) => `<div>${detailNomorTanggal(d.nomor, d.tanggal)}${tautanLampiranHtml(d.berkas)}</div>`;
const daftarDokumenHtml = (daftar) => (daftar || []).map(dokumenHtml).join("") || "—";

/* Nomor dokumen + tanggalnya dalam satu isian: "DD-INV-01 · 16-09-2026".
   Tanggalnya tidak terpotong di tanda pisah: pindah baris utuh. */
const detailNomorTanggal = (nomor, tanggal) =>
  escapeHtml(dispVal(nomor)) + (tanggal ? ` <span class="text-muted text-nowrap">· ${fmtDate(tanggal)}</span>` : "");

/* No. Invoice & No. Packing List. Satu invoice: dua baris seperti dulu.
   Beberapa invoice (dokInvoiceJadwal, helpers.js): tiap invoice satu
   baris -- nomor · tanggal, Packing List-nya di bawahnya bila nomor /
   tanggalnya tidak sama dengan invoicenya -- beserta barang miliknya. */
function detailBarisInvoice(s) {
  const daftar = dokInvoiceJadwal(s);
  if (daftar.filter((d) => d.nomor).length < 2) {
    const d = daftar[0] || {};
    return [detailBaris("No. Invoice", detailNomorTanggal(d.nomor, d.tanggal)), detailBaris("No. Packing List", detailNomorTanggal(d.pl, d.plTanggal))];
  }
  const tanda = kunciInvoiceBarang(s.items || [], daftar);
  const rentang = (k) => {
    const no = tanda.map((x, i) => (x === k ? i + 1 : 0)).filter(Boolean);
    if (!no.length) return "";
    const potong = [];
    no.forEach((n, i) => (i && n === no[i - 1] + 1 ? (potong[potong.length - 1][1] = n) : potong.push([n, n])));
    return tt("Barang ", "Items ") + potong.map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(", ");
  };
  return daftar.map((d, i) => {
    const plSendiri = d.pl && (kunciInvoice(d.pl) !== kunciInvoice(d.nomor) || (d.plTanggal && d.plTanggal !== d.tanggal));
    const isi = [
      `<div>${detailNomorTanggal(d.nomor, d.tanggal)}</div>`,
      plSendiri ? `<div class="text-muted">PL ${detailNomorTanggal(d.pl, d.plTanggal)}</div>` : "",
      rentang(kunciInvoice(d.nomor)) ? `<div class="text-muted">${escapeHtml(rentang(kunciInvoice(d.nomor)))}</div>` : "",
    ].join("");
    return detailBaris(`Invoice ${i + 1} & Packing List`, isi);
  });
}

/* PROGRES DOKUMEN, HANYA BACA. Stepper di kartu disembunyikan dari akun
   yang tidak boleh mengubah (doc-steps.js) -- di panel ini semua akun
   bisa membaca tahap yang sudah dicatat, statusnya (draft menunggu asli
   / asli / tidak dipakai) dan membuka lampirannya. */
function detailProgresDokumenHtml(s) {
  if (typeof docStepsFor !== "function" || isKurirNilaiRendah(s)) return "";
  const baris = docStepsFor(s)
    .map((st) => ({ st, e: docStepEntri(s, st) }))
    .filter((x) => x.e && !x.e.ikutInduk)
    .map(({ st, e }) => {
      // Billing (belum dibayar) & Berths (estimasi): kosakata keadaannya sendiri
      const kata = kataTahap(st, s);
      const status = e.skipped
        ? `<span class="text-muted">${escapeHtml(tt("tidak dipakai", "not used"))}</span>`
        : e.draft
          ? `<span class="detail-draft"><i class="bi bi-hourglass-split"></i> ${escapeHtml(kata ? kata.detail : tt("draft, menunggu asli", "draft, awaiting original"))}</span>`
          : "";
      const tgl = e.date && !e.skipped ? `<span class="text-nowrap">${fmtDate(e.date)}</span>` : "";
      const draftLama = e.tglDraft ? ` <span class="text-muted text-nowrap">(${escapeHtml(kata ? kata.draftSaat : "draft")} ${fmtDate(e.tglDraft)})</span>` : "";
      const jalur = e.jalur && jalurInfo(e.jalur) ? ` <span class="text-muted">· ${escapeHtml(tt("jalur", "lane"))} ${escapeHtml(jalurInfo(e.jalur).label)}</span>` : "";
      return `<div class="detail-progres-baris"><b>${escapeHtml(stepText(st.label, s))}</b> ${[tgl + draftLama + jalur, status].filter(Boolean).join(" · ")}${tautanLampiranHtml(e.berkas)}</div>`;
    });
  if (!baris.length) return "";
  const c = docStepCount(s);
  return `
    <div class="subsection-title"><i class="bi bi-files"></i> ${tt("Progres Dokumen", "Document Progress")} <span class="text-muted fw-normal">${c.selesai}/${c.berlaku}</span></div>
    <div class="detail-progres mb-3">${baris.join("")}</div>`;
}

// Daftar terminal transit (read-only) untuk detail view
function buildDetailStopsHtml(s) {
  const stops = routeStopList(s);
  if (!isTransitRoute(s)) return "";
  const rows = stops
    .map((st, i) => {
      const air = st.transport === "udara";
      return `
      <div class="detail-stop-row">
        <span class="detail-stop-badge">${i + 1}</span>
        <div>
          <div class="detail-stop-name">${escapeHtml(dispVal(st.terminal))}</div>
          <div class="detail-stop-meta">
            <i class="bi ${air ? "bi-airplane" : "bi-water"}"></i> ${escapeHtml(dispVal(carrierNameFromShipment(st)))}
            &nbsp;•&nbsp; ${tt("Tiba", "Arrives")}: <b>${fmtDate(st.arrivalDate)}</b>
            &nbsp;·&nbsp; ${tt("Berangkat", "Departs")}: <b>${fmtDate(st.departureDate)}</b>
          </div>
        </div>
      </div>`;
    })
    .join("");
  return `
    <div class="subsection-title mt-2"><i class="bi bi-signpost-split"></i> Terminal Transit</div>
    <div class="detail-stop-list mb-2">${rows}</div>`;
}

function buildDetailHtml(s) {
  /* Buku JADWALNYA SENDIRI, bukan buku yang sedang dibuka: panel ini
     juga dibuka dari notifikasi & penanda nomor ganda, yang bisa
     menunjuk jadwal di buku lain. */
  const mode = s.mode === "export" ? "export" : s.mode === "import" ? "import" : activeMode;
  const lokal = jadwalLokal(s);
  const lbl = MODE_LABELS[lokal ? "lokal" : mode];
  const uang = (n) => fmtMata(n, mataJadwal(s));
  // Baris khusus export di jadwal Local Sale: hanya bila terisi
  const barisEkspor = (nilai, label, isi) => (!lokal || hasMeaningfulValue(nilai)) && detailBaris(label, isi || escapeHtml(dispVal(nilai)));
  const alias = ["vessel", "voyage"].map((k) => aliasKapal(s, k).join(", ")).filter(Boolean).join(" / ");
  const calc = computeCustoms(s);
  const dok = dokPelengkapJadwal(s);
  /* Status yang BERLAKU, dengan nama per buku (Export: Delivered), sama
     dengan dropdown di kartunya. Dulu yang tampil kolom status mentah
     dengan label tetap "ARRIVED", sehingga kartu & panel ini bisa
     menyebut dua status berbeda untuk jadwal yang sama. */
  const statusBerlaku = effectiveStatus(s);
  /* Jadwal yang pernah diubah (kotak Tanggal Update Delay): rencana
     awal di atas, jadwal BARU di bawahnya ditandai panah ke bawah --
     dibaca "berubah menjadi". Tanpa revisi: satu tanggal saja. Jam
     (kalau ada) milik tanggal yang berlaku. */
  const tanggalBerlaku = (rencana, revisi, jam) => {
    const tglJam = (tgl) => fmtDate(tgl) + (jam ? " · " + escapeHtml(jam) : "");
    if (!(revisi && rencana && revisi !== rencana)) return tglJam(revisi || rencana);
    return `<span class="tgl-rencana">${fmtDate(rencana)}</span><span class="tgl-revisi"><i class="bi bi-arrow-down" aria-hidden="true"></i><span class="visually-hidden">${escapeHtml(
      tt("diubah menjadi", "changed to"),
    )} </span>${tglJam(revisi)}</span>`;
  };

  /* Kolom Daftar Barang: judulnya dipakai <th> sekaligus label tiap sel
     (data-label) saat panelnya sempit dan tiap barang jadi kartu. HS Code
     PALING KIRI, lalu Nama Barang -- urutan dokumen pabean (PIB/PEB per
     pos tarif); di kartu (panel sempit) nama barang tetap judulnya
     (form.css, order). */
  const kolomBarang = [
    { judul: "HS Code", kelas: "db-hs", isi: (it) => escapeHtml(it.hsCode || "—") },
    { judul: tt("Nama Barang", "Item Name"), kelas: "db-nama", isi: (it) => {
      const nama = itemDisplayName(it);
      return nama.length > 60 ? `<span class="db-nama-panjang">${escapeHtml(nama)}</span>` : escapeHtml(nama);
    } },
    { judul: tt("Jenis Barang", "Goods Category"), isi: (it) => escapeHtml(it.jenisBarang ? labelJenisBarang(normalisasiJenisBarang(it.jenisBarang)) : "—") },
    // Local Sale: tanpa fasilitas kepabeanan (sama dengan form-nya, item-table.js)
    (!lokal || (s.items || []).some((it) => (it.skb || []).length)) && { judul: tt("Fasilitas", "Facility"), kelas: "db-fasilitas", isi: (it) => itemFacilitiesCellHtml(it, mode) },
    { judul: "Qty", isi: (it) => fmtNum(it.qty) },
    { judul: tt("Satuan", "Unit"), isi: (it) => escapeHtml(it.satuan || "—") },
    { judul: tt("Harga/Unit", "Unit Price"), isi: (it) => uang(it.harga) },
    { judul: tt("Netto", "Net Wt."), isi: (it) => `${fmtNum(it.netto)} Kg` },
    { judul: tt("Bruto", "Gross Wt."), isi: (it) => `${fmtNum(it.bruto)} Kg` },
    { judul: tt("Kemasan", "Packaging"), isi: (it) => escapeHtml(dispVal(it.package)) },
    mode === "export" && { judul: "CBM (m³)", isi: (it) => computeItemCbm(it) },
    { judul: "Subtotal", kelas: "db-subtotal", isi: (it) => uang((Number(it.qty) || 0) * (Number(it.harga) || 0)) },
  ].filter(Boolean);
  const kelasKolom = (k) => (k.kelas ? ` class="${k.kelas}"` : "");
  const itemRows = (s.items || [])
    .map((it) => `<tr>${kolomBarang.map((k) => `<td${kelasKolom(k)} data-label="${escapeAttr(k.judul)}">${k.isi(it)}</td>`).join("")}</tr>`)
    .join("");

  const cif = s.incoterm === "CIF";
  const fob = s.incoterm === "FOB";
  let customsHtml = `
    <div class="subsection-title"><i class="bi bi-cash-coin"></i> ${tt("Incoterm &amp; Nilai Barang", "Incoterm &amp; Goods Value")}</div>
    ${detailDaftar([
      detailBaris("Incoterms", escapeHtml(s.incoterm || "—")),
      ...(lokal
        ? [detailBaris(tt("Total Nilai Barang", "Total Goods Value"), uang(calc.totalUSD))]
        : [
            detailBaris("Freight (USD)", fmtUSD(s.freight)),
            detailBaris("Insurance (USD)", fmtUSD(s.insurance)),
            detailBaris("NDPBM", fmtRp(s.ndpbm)),
            detailBaris(tt("Total Nilai Barang (USD)", "Total Goods Value (USD)"), fmtUSD(calc.totalUSD)),
            cif && detailBaris("CIF (USD)", fmtUSD(calc.cifUsd)),
            cif && detailBaris(tt("CIF Rupiah", "CIF (IDR)"), fmtRp(calc.cifRupiah)),
            fob && detailBaris(tt("FOB Rupiah", "FOB (IDR)"), fmtRp(calc.fobRupiah)),
          ]),
    ])}`;

  if (!cif && !fob && !lokal) {
    customsHtml += `<div class="form-text-note detail-kv-catatan">${tt("Incoterm ini bukan CIF maupun FOB, jadi nilai CIF, CIF Rupiah, dan FOB Rupiah dianggap 0.", "This incoterm is neither CIF nor FOB, so CIF, CIF Rupiah and FOB Rupiah count as 0.")}</div>`;
  }

  if (lbl.showDuty) {
    customsHtml += `
      <div class="subsection-title"><i class="bi bi-receipt"></i> ${tt("Bea &amp; Pajak Impor", "Import Duties &amp; Taxes")}</div>
      ${detailDaftar([
        // Tarif BM kini per barang (tarif-hs.js): "5%", atau "5% · 10% (per barang)"
        detailBaris(tt("Tarif", "Tariff"), escapeHtml(ringkasTarifBm(s))),
        detailBaris(tt("Bea Masuk", "Import Duty"), fmtRp(s.bm)),
        detailBaris("PPN", fmtRp(s.ppn)),
        detailBaris("PPH", fmtRp(s.pph)),
        detailBaris("PDRI", fmtRp(calc.bmPdri)),
      ])}`;
  }
  /* Dokumen Pelengkap Pabean, seperti kartunya di form: PI, LS & Polis
     (buku Import), lalu tiap dokumen lain dengan nama dokumennya. */
  const barisDokumen = [
    ...(lbl.showDuty ? JENIS_DOK_PENGIRIMAN.map((j) => detailBaris(DOK_PENGIRIMAN[j].label, daftarDokumenHtml(dok[j]))) : []),
    ...(dok.lain || []).map((d) => detailBaris(namaDokumenCeisa(d.kode), dokumenHtml(d))),
  ];
  if (barisDokumen.length) {
    customsHtml += `
      <div class="subsection-title"><i class="bi bi-files"></i> ${tt("Dokumen Pelengkap Pabean", "Supporting Customs Documents")}</div>
      ${detailDaftar(barisDokumen, true)}`;
  }

  const udara = s.transport === "udara";
  const jumlahSinggah = routeStopList(s).length;
  const tagButuh = s.mode !== "export" && s.neededDate ? tagKebutuhanHtml(s) : "";
  // Viewer (orang produksi) & EXIM mengatur Tanggal Dibutuhkan di Pabrik dari sini -- barisnya tampil walau masih kosong
  const aturButuh = s.mode !== "export" && typeof bolehAturTanggalPabrik === "function" && bolehAturTanggalPabrik();

  /* PITA ATAS: buku, status & nomor dokumen pabean, lalu empat angka yang
     paling sering dicari -- ETD, ETA, Est. Delivery / Stuffing, progres
     dokumen -- dalam petak besar. Nama pihak ada di kepala pop-up
     (#detailSheetTitle), tidak diulang di sini. Tanggal yang pernah
     diubah menyebut asalnya ("Dari 9 Nov"), merah bila dimundurkan --
     seperti di papan. */
  const petak = (label, nilai, ket, kelas) =>
    `<div class="dv-petak${kelas ? " " + kelas : ""}"><span class="dv-petak-label">${escapeHtml(label)}</span><b class="dv-petak-nilai">${nilai}</b>${
      ket ? `<span class="dv-petak-ket">${ket}</span>` : ""
    }</div>`;
  const petakTanggal = (label, rencana, revisi, jam) => {
    const berlaku = revisi || rencana;
    if (!berlaku) return petak(label, "—", "");
    // Pernah diubah: "Dari 9 Nov" seperti di papan -- merah bila MUNDUR (lebih lambat dari rencana)
    const diubah = !!(revisi && rencana && revisi !== rencana);
    const ket = diubah ? escapeHtml(tt(`Dari ${tglPapan(rencana)}`, `From ${tglPapan(rencana)}`)) : escapeHtml(ketTanggalPapan(s, berlaku));
    return petak(label, escapeHtml(tglPapan(berlaku)) + (jam ? ` <small>${escapeHtml(jam)}</small>` : ""), ket, diubah && revisi > rencana ? "dv-petak--mundur" : "");
  };
  const hitungDok = typeof docStepCount === "function" && !isKurirNilaiRendah(s) ? docStepCount(s) : null;
  const langkahDok = hitungDok && typeof docStepsFor === "function" ? docStepsFor(s) : [];
  const idxDok = hitungDok && typeof docNextIndex === "function" ? docNextIndex(s) : -1;
  const ketDok = !hitungDok
    ? ""
    : hitungDok.berlaku && hitungDok.selesai >= hitungDok.berlaku
      ? escapeHtml(tt("Lengkap", "Complete"))
      : idxDok >= 0 && langkahDok[idxDok]
        ? escapeHtml(tt(`Berikutnya: ${stepText(langkahDok[idxDok].label, s)}`, `Next: ${stepText(langkahDok[idxDok].label, s)}`))
        : "";
  const pita = `
    <div class="detail-header">
      <div class="dv-pita-tanda">
        <span class="detail-badge-mode">${mode === "import" ? "Import" : lokal ? "Local Sale" : "Export"}</span>
        <span class="status-select ${statusClass(statusBerlaku)} detail-status">${escapeHtml(statusLabel(statusBerlaku, s.mode))}</span>
        <span class="po-code"><span class="po-ref">${lbl.docNo}: ${escapeHtml(dispVal(s.docNo))}</span><span class="po-ref">${lbl.docDate}: ${fmtDate(s.docDate)}</span></span>
      </div>
      <div class="dv-petak-baris">
        ${petakTanggal("ETD", s.etd, s.etdUpdate, s.etdTime)}
        ${petakTanggal("ETA", s.eta, s.etaUpdate, s.etaTime)}
        ${petakTanggal(lbl.actual, s.actual, "", "")}
        ${hitungDok ? petak(tt("Dokumen", "Documents"), `${hitungDok.selesai}<small>/${hitungDok.berlaku}</small>`, ketDok, hitungDok.berlaku && hitungDok.selesai >= hitungDok.berlaku ? "dv-petak--lengkap" : "") : ""}
      </div>
    </div>`;

  /* Satu kartu bagian: judul berikon + isi; kartu kosong tidak digambar.
     Hanya Dokumen & Umum dan Transportasi & Rute yang berdampingan
     (tingginya mirip); yang lain selebar isi -- daftar label-nilainya
     dua lajur, tanpa ruang kosong di samping kartu yang panjang. */
  const kartu = (isi, lebar) => (isi && isi.trim() ? `<section class="dv-kartu${lebar ? " dv-kartu--lebar" : ""}">${isi}</section>` : "");
  const log = normalizeNotesLog(s.notesLog, s.notes);
  const catatanHtml = log.length
    ? `<div class="subsection-title"><i class="bi bi-chat-left-text"></i> ${tt("Kronologi &amp; Catatan", "Timeline &amp; Notes")} <span class="text-muted fw-normal">${log.length}</span></div>
      <div class="detail-notes">
        ${[...log]
          .reverse()
          .map((e) => `<div class="card-note"><div class="card-note-stamp">${escapeHtml(fmtNoteStamp(e.ts))}</div><div class="card-note-text">${escapeHtml(e.text)}</div></div>`)
          .join("")}
      </div>`
    : "";
  const jumlahBarang = (s.items || []).length;
  return `
    ${pita}
    <div class="dv-kisi">
    ${kartu(`
    <div class="subsection-title"><i class="bi bi-boxes"></i> ${tt("Daftar Barang", "Item List")} <span class="text-muted fw-normal">${jumlahBarang}</span></div>
    <div class="detail-barang"><div class="item-table-wrap mb-2">
      <table class="item-table item-table--detail">
        <thead><tr>${kolomBarang.map((k) => `<th${kelasKolom(k)}>${escapeHtml(k.judul)}</th>`).join("")}</tr></thead>
        <tbody>${itemRows}</tbody>
      </table>
    </div></div>
    <div class="item-table-foot item-table-foot--split">
      <div class="foot-package">${hasMeaningfulValue(s.package) ? `<i class="bi bi-box-seam"></i> Total Package: <b>${escapeHtml(s.package)}</b>` : ""}</div>
      <div class="foot-totals">
        <div>Total Qty: <b>${escapeHtml(fmtQtyBySatuan(calc.qtyBySatuan))}</b></div>
        <div>${t("f.total.netto")}: <b>${fmtNum(calc.totalNetto)}</b> Kg</div>
        <div>${t("f.total.bruto")}: <b>${fmtNum(calc.totalBruto)}</b> Kg</div>
        <div>${tt("Total Nilai", "Total Value")}: <b>${uang(calc.totalUSD)}</b></div>
        ${mode === "export" ? `<div>Total CBM: <b>${fmtNum(calc.totalCbm)}</b> m³</div>` : ""}
      </div>
    </div>`, true)}
    ${kartu(`
    <div class="subsection-title"><i class="bi bi-file-earmark-text"></i> ${tt("Dokumen &amp; Umum", "Documents &amp; General")}</div>
    ${detailDaftar([
      detailBaris("No. Aju", escapeHtml(dispVal(s.noAju))),
      // Kawasan Berikat: dokumennya dibuka, atau dibuat dari jadwal ini bila belum ada
      canEdit() && bcDibuat(s) && detailBaris(tt("Dokumen BC", "BC Document"), `<a href="#/kb/dokumen/baru-${bcDibuat(s)}-${encodeURIComponent(s.id)}">${escapeHtml(tt(`Buka ${namaBc(bcDibuat(s))}`, `Open ${namaBc(bcDibuat(s))}`))}</a>`),
      ...detailBarisInvoice(s),
      barisEkspor(s.masterBL, udara ? "Master AWB" : "Master B/L", detailNomorTanggal(s.masterBL, s.masterBLDate)),
      barisEkspor(s.houseBL, udara ? "House AWB" : "House B/L", detailNomorTanggal(s.houseBL, s.houseBLDate)),
      /* Hanya Import. Di Export kolom ini tidak dipakai lagi — muatan
         dicatat lewat kolom Stuffing (s.actual), dan menampilkan
         keduanya membuat orang menebak-nebak mana yang berlaku. */
      s.mode !== "export" &&
        detailBaris(lbl.factoryDate, s.factoryDate ? fmtDate(s.factoryDate) + (s.factoryTime ? " · " + escapeHtml(s.factoryTime) : "") : "—"),
      detailBaris(tt("Nama Forwarder", "Forwarder Name"), escapeHtml(dispVal(s.forwarder))),
      detailBaris("PIC Forwarder", escapeHtml(dispVal(s.forwarderPic))),
    ])}
    ${detailProgresDokumenHtml(s)}`)}
    ${kartu(`
    <div class="subsection-title"><i class="bi bi-compass"></i> ${tt("Transportasi &amp; Rute", "Transport &amp; Route")}</div>
    ${detailDaftar([
      !lokal && detailBaris(tt("Moda Transportasi", "Transport Mode"), udara ? tt("Udara", "Air") : tt("Laut", "Sea")),
      barisEkspor(carrierNameFromShipment(s), vesselNoun(s.transport) + (isTransitRoute(s) ? tt(" (Leg Terakhir)", " (Last Leg)") : "")),
      alias && detailBaris("Alias", escapeHtml(alias)),
      // Peti kemas, segel, tipe & jenis muatan hanya kiriman laut
      !udara && barisEkspor(s.container, tt("No. Kontainer", "Container No.")),
      !udara && barisEkspor(s.seal, tt("No. Seal", "Seal No.")),
      !udara && barisEkspor(teksTipeKontainer(s.containerType), tt("Tipe Kontainer", "Container Type")),
      !udara && barisEkspor(s.muatan === "EMPTY" ? "Empty" : s.muatan, tt("Jenis Muatan", "Load Type")),
      detailBaris(tt("No. Kendaraan", "Vehicle No."), escapeHtml(dispVal(nopolJadwal(s)))),
      !lokal && detailBaris(tt("Tipe Rute", "Route Type"), isTransitRoute(s)
        ? tt(`Transit (${jumlahSinggah} Terminal Singgah)`, `Transit (${jumlahSinggah} stopover terminal${jumlahSinggah === 1 ? "" : "s"})`)
        : "Direct"),
      detailBaris(lokal ? tt("Kota Asal", "Origin City") : portNoun("origin", s.transport, mode), escapeHtml(dispVal(portCodeLabel(s.origin)))),
      detailBaris(lokal ? tt("Kota Tujuan", "Destination City") : portNoun("destination", s.transport, mode), escapeHtml(dispVal(portCodeLabel(s.destination)))),
      detailBaris("ETD", tanggalBerlaku(s.etd, s.etdUpdate, s.etdTime)),
      detailBaris("ETA", tanggalBerlaku(s.eta, s.etaUpdate, s.etaTime)),
      detailBaris(lbl.actual, fmtDate(s.actual)),
      // Tanda kebutuhannya (cadangan / mepet / telat) di bawah tanggalnya
      s.mode !== "export" && (s.neededDate || aturButuh) &&
        detailBaris(
          tt("Dibutuhkan di Pabrik", "Needed at Factory"),
          (s.neededDate ? fmtDate(s.neededDate) : "—") +
            (aturButuh
              ? ` <button type="button" class="btn-quiet detail-atur-butuh" data-atur-butuh="${escapeAttr(String(s.id))}"><i class="bi bi-pencil" aria-hidden="true"></i> ${s.neededDate ? tt("Ubah", "Change") : tt("Atur", "Set")}</button>`
              : "") +
            (tagButuh ? `<div class="detail-kv-tag">${tagButuh}</div>` : ""),
        ),
    ])}
    ${buildDetailStopsHtml(s)}`)}
    ${kartu(predictionDetailHtml(s), true)}
    ${kartu(customsHtml, true)}
    ${kartu(catatanHtml, true)}
    ${kartu(typeof biayaKirimanKerangka === "function" ? biayaKirimanKerangka(s) : "", true)}
    ${kartu(riwayatJadwalKerangka(s), true)}
    </div>
  `;
}

/* RIWAYAT PERUBAHAN (migration-riwayat-jadwal.sql; isinya oleh
   features/riwayat-jadwal.js, modul tunda) -- dilipat, baru dimuat dari
   database saat dibuka: kebanyakan panel dibuka tanpa melihat riwayat.
   Tetap terbuka saat panelnya digambar ulang (realtime) untuk jadwal yang
   sama. */
let riwayatJadwalDibuka = null;
function riwayatJadwalKerangka(s) {
  const buka = riwayatJadwalDibuka != null && String(riwayatJadwalDibuka) === String(s.id);
  return `<details class="dv-riwayat" data-riwayat-id="${escapeAttr(String(s.id))}"${buka ? " open" : ""}>
      <summary class="subsection-title"><i class="bi bi-clock-history" aria-hidden="true"></i> <span>${escapeHtml(tt("Riwayat Perubahan", "Change History"))}</span><i class="bi bi-chevron-down dv-riwayat-panah" aria-hidden="true"></i></summary>
      <div class="dv-riwayat-isi"><div class="form-text-note">${escapeHtml(tt("Memuat riwayat…", "Loading history…"))}</div></div>
    </details>`;
}
function muatRiwayatJadwal(el) {
  if (!el) return;
  const gagal = () => {
    const isi = el.querySelector(".dv-riwayat-isi");
    if (isi) isi.innerHTML = `<div class="form-text-note">${escapeHtml(tt("Riwayatnya tidak bisa dimuat, mungkin koneksinya terputus.", "The history could not be loaded, perhaps the connection dropped."))}</div>`;
  };
  muatModulTunda().then(() => (typeof isiRiwayatJadwal === "function" ? isiRiwayatJadwal(el) : gagal()), gagal);
}
// Panel digambar ulang dengan riwayat terbuka: isinya dimuat lagi
function muatRiwayatJadwalTerbuka(badan) {
  muatRiwayatJadwal(badan && badan.querySelector(".dv-riwayat[open]"));
}
// "toggle" tidak menggelembung: ditangkap di fase capture
document.addEventListener(
  "toggle",
  (e) => {
    const el = e.target;
    if (!el || !el.classList || !el.classList.contains("dv-riwayat")) return;
    riwayatJadwalDibuka = el.open ? el.dataset.riwayatId : null;
    if (el.open) muatRiwayatJadwal(el);
  },
  true,
);

/* PANEL GESER — pengendali */
const detailScrimEl = $("#detailScrim");
const detailSheetEl = $("#detailSheet");

// Urutan telusur = urutan yang BENAR-BENAR tampil di daftar (sudah disaring
function detailNavList() {
  return orderedFiltered();
}

/* Jadwal dengan id ini dari buku MANA PUN -- notifikasi & penanda nomor
   ganda bisa menunjuk jadwal di buku yang sedang tidak dibuka. */
function kirimanDenganId(id) {
  const cari = (arr) => (arr || []).find((x) => String(x.id) === String(id));
  return cari(currentList()) || (typeof data !== "undefined" && data ? cari(data.import) || cari(data.export) : null) || null;
}

/* Tombol yang membuka panel (mata di kartu, notifikasi, palet): fokus
   kembali ke sana saat panel ditutup -- bukan ke awal halaman. Dicatat
   hanya saat panel BARU dibuka, bukan saat berpindah kiriman di dalamnya. */
let detailPemicu = null;
/* Baris kedua kepala pop-up: rute (kota, seperti di papan), kapal /
   penerbangan, nomor invoice -- cukup untuk mengenali kiriman tanpa
   menggulir. Di ponsel tiap bagiannya turun baris utuh (.sheet-sub > span). */
function detailSubJudul(s) {
  const kota = (kode) => (typeof pelabuhanPapan === "function" ? pelabuhanPapan(kode, s.transport).teks : dispVal(portCodeLabel(kode)));
  const kapal = carrierNameFromShipment(s);
  return [
    `${kota(s.origin)} → ${kota(s.destination)}`,
    hasMeaningfulValue(kapal) ? kapal : "",
    hasMeaningfulValue(s.invoice) ? `Inv ${s.invoice}` : "",
  ].filter(Boolean).map((x, i, semua) => `<span>${escapeHtml(x)}${i < semua.length - 1 ? " ·" : ""}</span>`).join(" ");
}
// Kepala pop-up: pihak, baris kedua, posisi & tombol pindah
function detailIsiKepala(s) {
  $("#detailSheetTitle").textContent = dispVal(s.party);
  const sub = $("#detailSheetSub");
  if (sub) sub.innerHTML = detailSubJudul(s);
  const list = detailNavList();
  const idx = list.findIndex((x) => x.id === s.id);
  $("#detailSheetPos").textContent = idx >= 0 ? `${idx + 1} / ${list.length}` : "";
  $("#btnDetailPrev").disabled = idx <= 0;
  $("#btnDetailNext").disabled = idx < 0 || idx >= list.length - 1;
}
function openDetailView(id, arah) {
  const s = kirimanDenganId(id);
  if (!s) return;
  const aktif = document.activeElement;
  if (!isDetailOpen() && aktif && aktif !== document.body && !detailSheetEl.contains(aktif))
    detailPemicu = { el: aktif, kunci: kunciFokus(aktif) };
  // Pop-up sudah tampil (hidden dilepas seketika; kelas is-open menyusul sebingkai kemudian)
  const pindah = !detailSheetEl.hidden && currentDetailId != null && String(currentDetailId) !== String(id);
  currentDetailId = id;

  const badan = $("#detailViewBody");
  // Jadwal lain: riwayatnya mulai terlipat
  if (riwayatJadwalDibuka != null && String(riwayatJadwalDibuka) !== String(id)) riwayatJadwalDibuka = null;
  badan.innerHTML = buildDetailHtml(s);
  // Biaya per kiriman dari Pengajuan Dana -- dimuat menyusul (database)
  if (typeof isiBiayaKiriman === "function") isiBiayaKiriman(s);
  muatRiwayatJadwalTerbuka(badan);
  detailIsiKepala(s);
  /* Pindah pengiriman di dalam pop-up: isinya mulai dari atas lagi dan
     bergeser masuk dari arah tombolnya (→ dari kanan, ← dari kiri) --
     terlihat bahwa isinya berganti, bukan halaman yang sama. */
  if (pindah) {
    badan.scrollTop = 0;
    badan.classList.remove("dv-masuk-kanan", "dv-masuk-kiri");
    void badan.offsetWidth;
    badan.classList.add(arah < 0 ? "dv-masuk-kiri" : "dv-masuk-kanan");
  }

  detailScrimEl.hidden = false;
  detailSheetEl.hidden = false;
  // Dua putaran gambar dipisah supaya transisi CSS-nya benar-benar berjalan
  requestAnimationFrame(() => {
    detailScrimEl.classList.add("is-open");
    detailSheetEl.classList.add("is-open");
  });
  $("#btnDetailClose").focus();
}

/* PEMBARUAN REALTIME (js/data/realtime.js): panel yang sedang terbuka
   digambar ulang dari data terbaru -- posisi gulir & fokus tetap, tanpa
   transisi buka lagi. Jadwal yang baru dihapus pengguna lain menutup
   panelnya dengan pemberitahuan. */
function segarkanDetailView() {
  if (!isDetailOpen() || currentDetailId == null) return;
  const s = kirimanDenganId(currentDetailId);
  if (!s) {
    closeDetailView();
    showToast(tt("Jadwal yang sedang Anda buka baru saja dihapus pengguna lain.", "Another user just deleted the schedule you had open."), "warning");
    return;
  }
  const badan = $("#detailViewBody");
  if (!badan) return;
  const aktif = document.activeElement;
  const kunci = aktif && badan.contains(aktif) && typeof kunciFokus === "function" ? kunciFokus(aktif) : null;
  const gulir = badan.scrollTop;
  badan.innerHTML = buildDetailHtml(s);
  if (typeof isiBiayaKiriman === "function") isiBiayaKiriman(s);
  muatRiwayatJadwalTerbuka(badan);
  detailIsiKepala(s);
  badan.scrollTop = gulir;
  const kembali = kunci ? badan.querySelector(kunci) : null;
  if (kembali) fokuskan(kembali, { tanpaGulir: true });
}

function closeDetailView() {
  detailScrimEl.classList.remove("is-open");
  detailSheetEl.classList.remove("is-open");
  const asal = detailPemicu;
  detailPemicu = null;
  if (asal) {
    const el = asal.el.isConnected ? asal.el : asal.kunci ? document.querySelector(asal.kunci) : null;
    if (el && tampilDiLayar(el)) fokuskan(el, { tanpaGulir: true });
  }
  const sembunyikan = () => {
    detailScrimEl.hidden = true;
    detailSheetEl.hidden = true;
  };
  // Tunggu transisinya selesai dulu
  setTimeout(sembunyikan, 300);
  currentDetailId = null;
}

function stepDetailView(delta) {
  const list = detailNavList();
  const idx = list.findIndex((x) => x.id === currentDetailId);
  // Dibuka dari luar daftar (notifikasi, buku lain): tidak ada urutan telusur
  if (idx < 0) return;
  const next = list[idx + delta];
  if (next) openDetailView(next.id, delta);
}

function isDetailOpen() {
  return detailSheetEl && detailSheetEl.classList.contains("is-open");
}

/* ATUR TANGGAL DIBUTUHKAN DI PABRIK dari panel Detail -- viewer (orang
   produksi yang tahu timeline produksinya) & EXIM; jadwal Import saja.
   Disimpan lewat simpanTanggalPabrik (api.js -> fungsi database
   set_needed_date). Kotak dikosongkan = tanggalnya dihapus. Daftar kartu
   (tanda Butuh / Mepet / Telat) & panelnya digambar ulang sesudahnya. */
function aturTanggalPabrik(id) {
  const s = kirimanDenganId(id);
  if (!s || s.mode === "export" || typeof bolehAturTanggalPabrik !== "function" || !bolehAturTanggalPabrik()) return;
  const barang = (s.items || []).map((it) => itemDisplayName(it)).filter(Boolean);
  showPrompt({
    title: tt("Dibutuhkan di Pabrik", "Needed at Factory"),
    rincian: [
      [tt("Shipper", "Shipper"), s.party],
      [tt("Barang", "Item"), barang.length ? barang[0] + (barang.length > 1 ? tt(` +${barang.length - 1} lainnya`, ` +${barang.length - 1} more`) : "") : ""],
    ],
    icon: "bi-alarm",
    fields: [
      {
        key: "tgl",
        label: tt("Tanggal barang dibutuhkan di pabrik", "Date the goods are needed at the factory"),
        type: "date",
        value: s.neededDate || "",
        hint: tt("Kosongkan untuk menghapus tanggalnya.", "Leave it empty to remove the date."),
      },
    ],
    okText: tt("Simpan", "Save"),
    busyText: tt("Menyimpan…", "Saving…"),
    onSubmit: (v) =>
      (async () => {
        const baru = String(v.tgl || "").slice(0, 10);
        if (baru === String(s.neededDate || "").slice(0, 10)) return true;
        try {
          s.neededDate = await simpanTanggalPabrik(s.id, baru);
        } catch (err) {
          console.error(err);
          return t("x.gagal.menyimpan.perubahan.err", { err: sebabGalat(err) });
        }
        if (typeof render === "function") render();
        segarkanDetailView();
        showToast(
          s.neededDate
            ? tt(`Dibutuhkan di pabrik ${fmtDate(s.neededDate)} tersimpan.`, `Needed at the factory ${fmtDate(s.neededDate)} saved.`)
            : tt("Tanggal dibutuhkan di pabrik dihapus.", "The needed-at-factory date was removed."),
          "success",
        );
        return true;
      })(),
  });
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest && e.target.closest("[data-atur-butuh]");
  if (btn) aturTanggalPabrik(btn.dataset.aturButuh);
});

// Tautan ke halaman lain di dalam panel (mis. dokumen BC-nya): panelnya ditutup
$("#detailViewBody").addEventListener("click", (e) => {
  if (e.target.closest('a[href^="#/"]') && !e.ctrlKey && !e.metaKey) closeDetailView();
});
$("#btnDetailClose").addEventListener("click", closeDetailView);
$("#btnDetailCloseFoot").addEventListener("click", closeDetailView);
detailScrimEl.addEventListener("click", closeDetailView);
$("#btnDetailPrev").addEventListener("click", () => stepDetailView(-1));
$("#btnDetailNext").addEventListener("click", () => stepDetailView(1));

document.addEventListener("keydown", (e) => {
  /* Kotak yang dibuka dari panel ini (Dibutuhkan di Pabrik) di atasnya: Tab,
     panah & Esc miliknya. Dikenali dari kotak yang menerima tombolnya: saat
     Esc sampai di sini, kotaknya sudah mulai menutup. */
  if (!isDetailOpen() || (e.target.closest && e.target.closest(".modal"))) return;
  /* Tab berputar DI DALAM pop-up (aria-modal): tidak tersesat ke halaman
     di belakang selubungnya. */
  if (e.key === "Tab") {
    const bisa = [...detailSheetEl.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')].filter(
      (el) => el.getClientRects().length > 0,
    );
    if (!bisa.length) return;
    const aktif = document.activeElement;
    const di = detailSheetEl.contains(aktif);
    if (e.shiftKey && (!di || aktif === bisa[0])) {
      e.preventDefault();
      bisa[bisa.length - 1].focus();
    } else if (!e.shiftKey && (!di || aktif === bisa[bisa.length - 1])) {
      e.preventDefault();
      bisa[0].focus();
    }
    return;
  }
  if (e.key === "Escape") {
    e.preventDefault();
    closeDetailView();
  } else if (e.key === "ArrowLeft") {
    stepDetailView(-1);
  } else if (e.key === "ArrowRight") {
    stepDetailView(1);
  }
});

$("#btnGotoEdit").addEventListener("click", () => {
  const id = currentDetailId;
  closeDetailView();
  location.hash = "#/edit/" + encodeURIComponent(id);
});
