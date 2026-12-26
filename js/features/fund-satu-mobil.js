"use strict";

/* ==================================================================
   SATU MOBIL — tab di riwayat Pengajuan Dana (25 Des 2026)

   Beberapa kiriman yang diantar di hari yang sama dengan nomor mobil yang
   sama biasanya ditagih SATU mobil, bukan per BL/AWB: ongkos trucking /
   inland trucking-nya cukup ada di satu invoice. Tab ini mengumpulkan
   pengajuan yang satu mobil supaya tagihan yang dobel langsung terlihat:

     jadwal: No. Kendaraan + tanggal antar  -> kiriman satu mobil
     BL/AWB jadwal itu                      -> Pengajuan Dana yang menyebutnya
     baris rincian berkelompok Trucking     -> ongkos truckingnya
       (bqKelompokBaris, banding-quotation.js: Trucking, Inland, Delivery,
       Transport, ... termasuk diskonnya)

   Tanggal antar: Import = In Factory (belum diisi: Est. Delivery), Export
   = Stuffing. Import & Export tidak dicampur: mobil yang mengantar lalu
   menjemput menjalani dua perjalanan.

   Lebih dari satu tagihan trucking = PERLU DICEK. Yang memang benar (mis.
   mobilnya jalan dua kali) ditandai "Sudah Dicek" oleh EXIM -- tersimpan
   untuk semua pengguna (report_settings), dan gugur sendiri bila ada
   tagihan trucking baru di mobil itu.

   Selagi mengisi Pengajuan Dana, trucking yang mobilnya sudah ditagih di
   pengajuan lain langsung disebut di bawah rinciannya (smPeriksaForm).
================================================================== */

const SM_TAB = "__satu-mobil__";
const SM_KUNCI_DICEK = "fund-satu-mobil";
const SM_SEKALI = 20; // kelompok yang digambar per "Tampilkan lagi"
const SM_DICEK_MAKS = 500;

let smDicek = {}; // tanda kelompok -> tanggal ditandai
let smHanyaCek = false;
let smBanyak = SM_SEKALI;

/* ---------------- kiriman satu mobil ---------------- */

/* Nomor mobil di isian No. Kendaraan, boleh beberapa ("B 9123 KXT / E 8812
   AB"): [{ kunci, teks }]. Spasi, titik & tanda hubung tidak membedakan. */
function smNopol(isian) {
  const teks = String(isian == null ? "" : isian).toUpperCase().replace(/\([^)]*\)/g, " ");
  const plat = [...teks.matchAll(/\b([A-Z]{1,2})[\s.-]*(\d{1,4})[\s.-]*([A-Z]{1,3})\b/g)].map((m) => m.slice(1, 4).join(" "));
  // Bukan bentuk plat biasa: dipisah tanda bacanya
  const daftar = plat.length ? plat : teks.split(/[/,;|&+\r\n]+/).map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => /\d/.test(x) && kunciAlnum(x).length >= 4);
  return [...new Map(daftar.map((x) => [kunciAlnum(x), { kunci: kunciAlnum(x), teks: x }])).values()];
}
const smTanggal = (s) => (s.mode === "export" ? s.actual : s.factoryDate || s.actual) || "";

// [{ kunci, buku, tanggal, teks, jadwal }]: dua kiriman atau lebih, satu mobil, satu tanggal
function smPerjalanan() {
  const semua = new Map();
  semuaKiriman().forEach((s) => {
    const tanggal = smTanggal(s);
    if (!tanggal || !bkKunciKiriman(s).length) return;
    smNopol(s.vehicleNo).forEach((n) => {
      const kunci = `${s.mode}|${tanggal}|${n.kunci}`;
      if (!semua.has(kunci)) semua.set(kunci, { kunci, buku: s.mode, tanggal, teks: n.teks, jadwal: [] });
      semua.get(kunci).jadwal.push(s);
    });
  });
  return [...semua.values()].filter((x) => x.jadwal.length > 1);
}

/* Ongkos trucking sebuah pengajuan untuk BL/AWB `kunci`, sebelum PPN: satu
   angka per BL/AWB yang ditautkan di rinciannya ("" = tanpa tautan). */
function smTrucking(p, kunci) {
  if (!Array.isArray(p.lines) || !p.lines.length) return [];
  const nilai = fundLineValues(p.lines);
  const per = new Map();
  bqKelompokBaris(p.lines, nilai, fundTanpaPecahAwb(p), p.payee).forEach((b, i) => {
    if (b.id !== "trucking" && !b.id.startsWith(BQ_TRUK)) return;
    if (b.awb && !kunci.has(b.awb)) return; // milik kiriman lain di pengajuan yang sama
    per.set(b.awb, (per.get(b.awb) || 0) + nilai[i]);
  });
  return [...per.values()].filter((n) => n > 0);
}

/* Kelompok satu mobil beserta pengajuannya, tanggal terbaru dulu. `hanya` =
   saringan kelompok (form: yang memuat BL/AWB-nya saja). Tambahan:
     pengajuan [{ r, p, jadwal, trucking: [nilai] }], tagihan = banyaknya
     tagihan trucking, tanda = kunci "Sudah Dicek", belum = jadwal yang
     belum diajukan */
function smSusun(rows, hanya) {
  const perjalanan = smPerjalanan().filter((x) => !hanya || hanya(x));
  if (!perjalanan.length) return [];
  const perBl = new Map();
  (rows || []).forEach((r) => {
    const p = r.payload || {};
    if (BK_JENIS_PAJAK.includes(p.expenseType)) return;
    bkKunciDana(p).forEach((k) => perBl.set(k, (perBl.get(k) || []).concat(r)));
  });
  perjalanan.forEach((x) => {
    const milik = x.jadwal.map((s) => [s, bkKunciKiriman(s)]);
    const kunci = new Set(milik.flatMap(([, k]) => k));
    x.pengajuan = [...new Set([...kunci].flatMap((k) => perBl.get(k) || []))]
      .map((r) => {
        const nomor = new Set(bkKunciDana(r.payload));
        return { r, p: r.payload, jadwal: milik.filter(([, k]) => k.some((n) => nomor.has(n))).map(([s]) => s), trucking: smTrucking(r.payload, kunci) };
      })
      .filter((d) => d.trucking.length || d.p.expenseType === "Freight")
      .sort((a, b) => x.jadwal.indexOf(a.jadwal[0]) - x.jadwal.indexOf(b.jadwal[0]) || String(a.r.doc_number).localeCompare(String(b.r.doc_number)));
    const berongkos = x.pengajuan.filter((d) => d.trucking.length);
    x.tagihan = berongkos.reduce((n, d) => n + d.trucking.length, 0);
    x.tanda = `${x.kunci}|${berongkos.map((d) => d.r.id).sort().join(",")}`;
    x.belum = x.jadwal.filter((s) => !x.pengajuan.some((d) => d.jadwal.includes(s)));
  });
  return perjalanan.sort((a, b) => b.tanggal.localeCompare(a.tanggal) || a.teks.localeCompare(b.teks));
}
const smPerluCek = (x) => x.tagihan > 1 && !smDicek[x.tanda];
const smJumlah = (d) => d.trucking.reduce((n, v) => n + v, 0);
// Total trucking kelompok ini, per mata uang: "Rp. 3,000,000" / "Rp. 1,500,000 + USD 90.00"
function smTotalTeks(x) {
  const per = new Map();
  x.pengajuan.forEach((d) => smJumlah(d) && per.set(d.p.currency || "IDR", (per.get(d.p.currency || "IDR") || 0) + smJumlah(d)));
  return [...per].map(([mata, n]) => frNilai(n, mata)).join(" + ");
}

/* ---------------- tampilan ---------------- */

const smNomorBl = (s) => s.houseBL || s.masterBL || "";
const smTampil = () => docNumActiveTab === "fund" && docNumHistorySub === SM_TAB;

function smKirimanHtml(jadwal) {
  return jadwal
    .map((s) => `<span class="sm-kiriman"><button type="button" class="sm-bl" data-sm-jadwal="${escapeAttr(s.id)}" title="${escapeAttr(tt("Lihat jadwalnya", "View the schedule"))}">${escapeHtml(smNomorBl(s))}</button><small data-tanpa-judul>${escapeHtml(dispVal(s.party))}</small></span>`)
    .join("");
}
function smBarisHtml(d, dobel, kepala) {
  const p = d.p;
  const nomor = fundSemuaNomor(p).map((x) => String(x || "").trim()).filter(Boolean).join(" / ");
  const sel = (i, isi, kelas) => `<td data-label="${escapeAttr(kepala[i])}"${kelas ? ` class="${kelas}"` : ""}>${isi}</td>`;
  return `<tr>
      ${sel(0, smKirimanHtml(d.jadwal))}
      ${sel(1, `<b>${escapeHtml(d.r.doc_number)}</b>`)}
      ${sel(2, escapeHtml(p.payee || "—"))}
      ${sel(3, `<span data-tanpa-judul>${escapeHtml(nomor || "—")}</span>`)}
      ${sel(4, d.trucking.length ? escapeHtml(frNilai(smJumlah(d), p.currency)) + (d.trucking.length > 1 ? ` <small>(${d.trucking.length}×)</small>` : "") : "—", `sm-angka${dobel && d.trucking.length ? " sm-dobel" : ""}`)}
      ${sel(5, escapeHtml(frNilai(frTotalPengajuan(p), p.currency || "IDR")), "sm-angka")}
      ${sel(6, p.paidAt
        ? `<span class="dn-bayar dn-bayar--lunas"><i class="bi bi-check-circle-fill" aria-hidden="true"></i> ${escapeHtml(tt("Lunas", "Paid"))}</span>`
        : `<span class="dn-bayar dn-bayar--belum"><i class="bi bi-hourglass-split" aria-hidden="true"></i> ${escapeHtml(tt("Belum Lunas", "Unpaid"))}</span>`)}
      <td class="sm-aksi"><button type="button" class="icon-btn" data-sm-detail="${escapeAttr(d.r.id)}" title="${escapeAttr(tt("Lihat seluruh isian", "View all fields"))}" aria-label="Detail ${escapeAttr(d.r.doc_number)}"><i class="bi bi-list-ul" aria-hidden="true"></i></button></td>
    </tr>`;
}
function smMobilHtml(x) {
  const kepala = ["BL/AWB", tt("No. Pengajuan", "Request No."), "Vendor", tt("No. Invoice", "Invoice No."), "Trucking", tt("Total Pengajuan", "Request Total"), tt("Status Bayar", "Payment"), tt("Aksi", "Action")];
  const cek = smPerluCek(x), dicek = x.tagihan > 1 && !cek;
  const status = !x.tagihan
    ? ["", tt("Belum ada trucking", "No trucking yet")]
    : [cek ? "sm-status--cek" : "sm-status--aman", `${tt(`Trucking ditagih ${x.tagihan} kali`, `Trucking billed ${x.tagihan} time${x.tagihan === 1 ? "" : "s"}`)}: ${smTotalTeks(x)}`];
  return `<section class="sm-mobil${cek ? " is-cek" : ""}" aria-label="${escapeAttr(x.teks)}">
      <header class="sm-kepala">
        <h3 class="sm-nopol"><i class="bi bi-truck" aria-hidden="true"></i> <span data-tanpa-judul>${escapeHtml(x.teks)}</span></h3>
        <span class="sm-ket"><span>${escapeHtml(hariTanggalKartu(x.tanggal))}, ${escapeHtml(fmtDate(x.tanggal))}</span><span>${x.buku === "export" ? "Export" : "Import"}, ${escapeHtml(tt(`${x.jadwal.length} kiriman`, `${x.jadwal.length} shipments`))}</span></span>
        <span class="sm-status ${status[0]}">${cek ? '<i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i> ' : ""}${escapeHtml(status[1])}${dicek ? ` · ${escapeHtml(tt("sudah dicek", "checked"))}` : ""}</span>
        ${x.tagihan > 1 && canEdit() ? `<button type="button" class="btn-quiet sm-tandai" data-sm-tanda="${escapeAttr(x.tanda)}">${cek ? `<i class="bi bi-check2" aria-hidden="true"></i> ${escapeHtml(tt("Sudah dicek", "Mark as checked"))}` : escapeHtml(tt("Batalkan", "Undo"))}</button>` : ""}
      </header>
      <table class="sm-tabel">
        <thead><tr>${kepala.map((k, i) => `<th${i === 4 || i === 5 ? ' class="sm-angka"' : ""}>${escapeHtml(k)}</th>`).join("")}</tr></thead>
        <tbody>${x.pengajuan.map((d) => smBarisHtml(d, x.tagihan > 1, kepala)).join("")}${x.belum
          .map((s) => `<tr class="sm-belum"><td data-label="BL/AWB">${smKirimanHtml([s])}</td><td colspan="${kepala.length - 1}">${escapeHtml(tt("Belum ada Pengajuan Dana freight", "No freight Fund Request yet"))}</td></tr>`)
          .join("")}</tbody>
      </table>
    </section>`;
}
// Kotak cari riwayat: nomor mobil, tanggal, BL/AWB, shipper, vendor, nomor pengajuan & invoice
function smCocok(x, cari) {
  const isi = [x.teks, x.kunci, fmtDate(x.tanggal)]
    .concat(x.jadwal.flatMap((s) => [s.masterBL, s.houseBL, s.party]), x.pengajuan.flatMap((d) => [d.r.doc_number, d.p.payee].concat(fundSemuaNomor(d.p))))
    .join(" ").toLowerCase();
  return isi.includes(cari.toLowerCase());
}
function smPanelHtml() {
  const semua = smSusun(fsumBaris).filter((x) => !docNumCari || smCocok(x, docNumCari));
  const cek = semua.filter(smPerluCek);
  const daftar = smHanyaCek ? cek : semua;
  const pil = (aktif, nilai, teks, n) => `<button type="button" class="sm-pil${aktif ? " is-aktif" : ""}" aria-pressed="${aktif}" data-sm-saring="${nilai}">${escapeHtml(teks)} <b>${n}</b></button>`;
  const kosong = smHanyaCek
    ? tt("Tidak ada yang perlu dicek.", "Nothing to check.")
    : docNumCari
      ? tt("Tidak ada yang cocok.", "No matches.")
      : tt("Belum ada kiriman yang satu mobil. Isi No. Kendaraan di jadwalnya.", "No shipments share a truck yet. Fill in the Vehicle No. on the schedules.");
  return `<div class="sm-alat">
      <div class="sm-saring" role="group" aria-label="${escapeAttr(tt("Saring", "Filter"))}">${pil(!smHanyaCek, "", tt("Semua", "All"), semua.length)}${pil(smHanyaCek, "cek", tt("Perlu dicek", "To check"), cek.length)}</div>
      ${caraKerjaHtml([
        tt("Kiriman yang diantar di tanggal dan mobil yang sama biasanya ditagih satu mobil. Ongkos truckingnya cukup ada di satu invoice.", "Shipments delivered on the same date by the same truck are usually billed as one truck. The trucking cost belongs on just one invoice."),
        ckDaftar([
          tt("<b>Tanggal dan nomor mobil</b> dari jadwalnya: In Factory atau Est. Delivery (Import), Stuffing (Export), dan No. Kendaraan.", "<b>Date and truck number</b> come from the schedules: In Factory or Est. Delivery (Import), Stuffing (Export), and Vehicle No."),
          tt("<b>Pengajuannya</b> dicocokkan lewat BL/AWB.", "<b>Requests</b> are matched by BL/AWB."),
          tt("<b>Trucking</b>: nilai sebelum PPN dari baris Trucking, Inland, Delivery, atau Transport.", "<b>Trucking</b>: the amount before VAT of the Trucking, Inland, Delivery or Transport lines."),
          tt("<b>Sudah Dicek</b>: tekan kalau tagihannya memang benar, mis. mobilnya jalan dua kali.", "<b>Mark as Checked</b>: press it when the billing is right, e.g. the truck made two trips."),
        ]),
      ])}
    </div>
    ${daftar.length ? daftar.slice(0, smBanyak).map(smMobilHtml).join("") : `<div class="docnum-empty">${escapeHtml(kosong)}</div>`}
    ${daftar.length > smBanyak ? `<button type="button" class="btn-quiet sm-lagi" data-sm-lagi>${escapeHtml(tt(`Tampilkan ${Math.min(SM_SEKALI, daftar.length - smBanyak)} lagi`, `Show ${Math.min(SM_SEKALI, daftar.length - smBanyak)} more`))}</button>` : ""}`;
}
// false = belum pernah dimuat / panelnya tidak ada: muat penuh seperti biasa
function smGambarUlang() {
  const panel = document.getElementById("smPanel");
  if (!panel || !fsumBaris) return false;
  panel.innerHTML = smPanelHtml();
  return true;
}
// Dipanggil renderDocNumHistory(): seketika dari salinan yang ada, lalu disegarkan
async function renderSatuMobil(box, bar) {
  bar.innerHTML = "";
  const gambar = () => {
    if (!document.getElementById("smPanel")) box.innerHTML = '<div class="sm-panel" id="smPanel"></div>';
    smGambarUlang();
  };
  const ada = fsumBaris;
  if (ada) gambar();
  else box.innerHTML = `<div class="docnum-empty">${escapeHtml(tt("Memuat…", "Loading…"))}</div>`;
  try {
    await Promise.all([fsumBaca(), smMuatDicek()]);
  } catch (e) {
    console.error(e);
    if (!ada && smTampil()) box.innerHTML = `<div class="docnum-empty">${escapeHtml(tt("Gagal dimuat. Coba lagi.", "Could not be loaded. Try again."))}</div>`;
    return;
  }
  if (smTampil()) gambar();
}
DN_TAB_KHUSUS.set(SM_TAB, { ikon: "bi-truck", nama: () => tt("Satu mobil", "Same truck"), gambar: renderSatuMobil, gambarUlang: smGambarUlang });

/* ---------------- "Sudah Dicek" ---------------- */

async function smMuatDicek() {
  try {
    smDicek = ((await setelanBaca(SM_KUNCI_DICEK)) || {}).dicek || {};
  } catch (e) {
    console.error(e); // tanpa tanda: semua yang dobel tampil sebagai perlu dicek
  }
}
async function smTandai(tanda) {
  if (!requireEdit()) return;
  const lama = smDicek;
  const baru = Object.assign({}, lama);
  if (baru[tanda]) delete baru[tanda];
  else baru[tanda] = todayISO();
  const urut = Object.entries(baru).sort((a, b) => b[1].localeCompare(a[1])).slice(0, SM_DICEK_MAKS);
  smDicek = Object.fromEntries(urut);
  smGambarUlang();
  try {
    await setelanSimpan(SM_KUNCI_DICEK, { dicek: smDicek });
  } catch (e) {
    console.error(e);
    smDicek = lama;
    smGambarUlang();
    showToast(tt("Gagal disimpan. Coba lagi.", "Could not be saved. Try again."), "danger");
  }
}
// Ditandai pengguna lain (realtime.js)
const smDicekBerubah = () => smTampil() && smMuatDicek().then(smGambarUlang);

/* ---------------- form Pengajuan Dana ---------------- */

/* Trucking yang diisi, padahal mobilnya sudah ditagih di pengajuan lain (atau
   ditagih dua kali di pengajuan ini). Teks HTML, "" = tidak ada. */
function smCatatanForm(p, rows) {
  const awb = new Set(bkKunciDana(p));
  if (!awb.size || BK_JENIS_PAJAK.includes(p.expenseType) || !smTrucking(p, awb).length) return "";
  return smSusun(rows, (x) => x.jadwal.some((s) => bkKunciKiriman(s).some((k) => awb.has(k))))
    .map((x) => {
      const mobil = `<b data-tanpa-judul>${escapeHtml(x.teks)}</b> (${escapeHtml(fmtDate(x.tanggal))})`;
      const lain = x.pengajuan.filter((d) => d.trucking.length);
      if (lain.length) {
        const daftar = lain
          .map((d) => `<span class="utuh"><button type="button" class="sm-bl" data-sm-detail="${escapeAttr(d.r.id)}">${escapeHtml(d.r.doc_number)}</button> (${escapeHtml(frNilai(smJumlah(d), d.p.currency))})</span>`)
          .join(tt(" dan ", " and "));
        return tt(`Trucking mobil ${mobil} sudah ditagih di ${daftar}.`, `Trucking for truck ${mobil} is already billed in ${daftar}.`);
      }
      const kali = smTrucking(p, new Set(x.jadwal.flatMap(bkKunciKiriman))).length;
      return kali > 1 ? tt(`BL/AWB ini satu mobil, ${mobil}, tetapi truckingnya ditagih ${kali} kali.`, `These BL/AWBs share one truck, ${mobil}, but trucking is billed ${kali} times.`) : "";
    })
    .filter(Boolean)
    .join("<br>");
}
let smJeda = null;
let smBarisForm = []; // pengajuan yang disebut catatannya, untuk Detail
// Dipanggil tiap rincian digambar ulang (gambarKakiRincian) & isian BL/AWB berubah
function smPeriksaForm() {
  clearTimeout(smJeda);
  smJeda = setTimeout(async () => {
    const kotak = document.getElementById("fundSatuMobil");
    const panel = docNumPanelEl("fund");
    if (!kotak || !panel) return;
    const isi = () => {
      const nilai = (k) => (panel.querySelector(`[data-dn="${k}"]`) || {}).value || "";
      return { blAwb: nilai("blAwb"), payee: nilai("payee"), expenseType: nilai("expenseType"), transactionType: fundTransaksiForm(), lines: fundLines };
    };
    const tulis = (html) => {
      kotak.hidden = !html;
      kotak.innerHTML = html && `<i class="bi bi-truck" aria-hidden="true"></i><span>${html}</span>`;
    };
    const awal = isi();
    const awb = new Set(bkKunciDana(awal));
    if (!awb.size || !smTrucking(awal, awb).length) return tulis("");
    try {
      smBarisForm = (await bkAmbilDana()).filter((r) => String(r.id) !== String(dnEditingId));
      tulis(smCatatanForm(isi(), smBarisForm));
    } catch (e) {
      console.error(e);
      tulis("");
    }
  }, 300);
}

document.addEventListener("click", (e) => {
  const cari = (nama) => e.target.closest && e.target.closest(`[data-sm-${nama}]`);
  const saring = cari("saring"), lagi = cari("lagi"), tanda = cari("tanda"), detail = cari("detail"), jadwal = cari("jadwal");
  if (saring) smHanyaCek = !!saring.dataset.smSaring;
  if (saring || lagi) {
    smBanyak = lagi ? smBanyak + SM_SEKALI : SM_SEKALI;
    smGambarUlang();
    const pil = saring && document.querySelector('#smPanel .sm-pil[aria-pressed="true"]');
    if (pil) pil.focus();
  } else if (tanda) smTandai(tanda.dataset.smTanda);
  else if (jadwal) openDetailView(jadwal.dataset.smJadwal);
  else if (detail) {
    const r = (detail.closest("#fundSatuMobil") ? smBarisForm : fsumBaris || []).find((x) => String(x.id) === detail.dataset.smDetail);
    if (r) tampilkanDetailNomor(r.id, Object.assign({ doc_type: "fund" }, r));
  }
});
document.addEventListener("input", (e) => {
  if (e.target.closest && e.target.closest('[data-docnum-panel="fund"] [data-dn="blAwb"]')) smPeriksaForm();
});
