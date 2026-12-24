"use strict";

/* ------------------------------------------------------------------
   DAFTAR BARANG SURAT JALAN: LOKAL, DAN EXPORT YANG DIISI MANUAL

   Kiriman lokal tidak punya CIPL, jadi tidak ada dokumen yang bisa
   ditarik daftar barangnya. Barangnya diketik langsung di sini supaya
   surat jalannya tetap bisa dicetak lengkap. No. Invoice-nya satu isian
   di kepala surat (payload.reference, sama dengan Export manual) -- sejak
   23 Des 2026 bukan lagi kolom per barang (item.inv, DO lama).

   Surat jalan EXPORT menarik barangnya dari jadwal yang ditautkan --
   atau, sejak 23 Des 2026, dari tabel ini bila tombol "Input Manual"
   dipakai (isian tersembunyi itemManual = "ya"): No. Invoice diketik
   (payload.reference = REF di cetakannya) dan barangnya diisi di sini.
   Bawaan bagi peran selain EXIM, yang tidak bisa membuat jadwal.
------------------------------------------------------------------ */

function doLineBaru() {
  return { nama: "", qty: "", satuan: "", ket: "" };
}

/* ---------- jenis, input manual & seri nomor ---------- */

const doPanel = () => document.querySelector('[data-docnum-panel="do"]');
const doIsian = (nama) => {
  const p = doPanel();
  return p && p.querySelector(`[data-dn="${nama}"]`);
};
const doEkspor = () => (doIsian("doKind") || {}).value !== "Lokal";
// Export dengan No. Invoice & barang yang diketik sendiri
const doManual = () => doEkspor() && (doIsian("itemManual") || {}).value === "ya";

/* Dipanggil syncDocNumConditional sesudah isian bersyarat (data-dn-when)
   diatur: kotak jadwal (Export), ATAU No. Invoice yang diketik & tabel
   barang (Lokal & Export manual). */
const doTinggiInvoice = () => {
  const nomor = doIsian("reference");
  if (nomor) autoGrowTextarea(nomor);
};
document.addEventListener("input", (e) => {
  if (e.target && e.target.id === "dn-do-reference") doTinggiInvoice();
});
let doTabelEkspor = null;
function doSelaraskan(panel) {
  const ekspor = doEkspor();
  const ketik = !ekspor || doManual();
  panel.querySelectorAll("[data-do-manual]").forEach((el) => {
    const tampil = el.dataset.doManual === (ketik ? "ya" : "tidak");
    el.classList.toggle("d-none", !tampil);
    if (el.matches("input, textarea")) el.disabled = !tampil;
    el.querySelectorAll("input, textarea").forEach((x) => (x.disabled = !tampil));
  });
  doTinggiInvoice();
  const pilih = panel.querySelector("#dnShipmentPick");
  if (pilih) pilih.disabled = ketik;
  const manual = panel.querySelector('[data-dn="itemManual"]');
  if (manual) manual.disabled = !ekspor;
  const kotak = panel.querySelector("#doLinesKotak");
  if (kotak) kotak.classList.toggle("d-none", !ketik);
  const tabel = document.getElementById("doLinesTable");
  if (tabel) tabel.classList.toggle("is-ekspor", ekspor);
  if (doTabelEkspor !== ekspor) {
    doTabelEkspor = ekspor;
    renderDoLines();
  }
}
document.addEventListener("click", (e) => {
  const tombol = e.target.closest && e.target.closest("[data-do-ganti]");
  if (!tombol) return;
  const isian = doIsian("itemManual");
  if (!isian) return;
  isian.value = isian.value === "ya" ? "" : "ya";
  syncDocNumConditional(doPanel());
  fokuskan(isian.value === "ya" ? doIsian("reference") : document.getElementById("dnShipmentSearch"));
});

/* SERI NOMOR: EXIM memilih (bawaan EXIM = deret Export / Lokal); peran
   lain terkunci ke deretnya sendiri (kotaknya disembunyikan, auth.css). */
const doSeriPeran = () => {
  const subs = DOCNUM_SUBTYPES.do;
  return Object.keys(subs).find((k) => subs[k].peran && subs[k].peran === peranSaya()) || "";
};
function doSeriTerpilih() {
  if (typeof canEdit === "function" && !canEdit()) return doSeriPeran();
  const sel = document.getElementById("dnDoSeri");
  return sel && sel.value !== "EXIM" ? sel.value : "";
}
// Tab deret di riwayat memindahkan Seri Nomor form; benar bila memang berganti
function doPilihSeri(label) {
  const sel = document.getElementById("dnDoSeri");
  if (!sel || sel.value === label) return false;
  sel.value = label;
  return true;
}
/* Dipanggil saat tab dibuka & form dikosongkan. Peran selain EXIM: Export
   langsung Input Manual, kecuali jadwalnya sudah dipilih. */
let doPernahDibuka = false;
function doTerapkanSeri(reset) {
  if (typeof canEdit !== "function" || canEdit()) return;
  const isian = doIsian("itemManual");
  if (isian && (reset || !doPernahDibuka)) isian.value = "ya";
  doPernahDibuka = true;
}
document.addEventListener("change", (e) => {
  if (e.target && e.target.id === "dnDoSeri") {
    docNumHistorySub = null;
    refreshDocNumPreview("do");
    renderDocNumHistory();
  }
});

let doLines = [doLineBaru()];

function doLinesBersih(lines) {
  return (Array.isArray(lines) ? lines : []).filter(
    (b) => String(b.nama || "").trim() !== "",
  );
}

function renderDoLines() {
  const body = document.getElementById("doLinesBody");
  if (!body) return;
  if (!doLines.length) doLines = [doLineBaru()];

  // Export (manual): keterangannya = kolom Package cetakannya
  const ekspor = typeof DOCNUM_SUBTYPES !== "undefined" && doEkspor();
  const lKet = ekspor ? tt("Kemasan", "Package") : t("f.keterangan");
  body.innerHTML = doLines
    .map(
      (b, i) => `
      <tr data-dl="${i}">
        <td class="fl-no">${i + 1}</td>
        <td class="fl-desc"><input type="text" data-dl-f="nama" value="${escapeAttr(b.nama || "")}" placeholder="${escapeAttr(t("f.nama.barang"))}" aria-label="${escapeAttr(t("f.nama.barang"))}"></td>
        <td class="fl-rate fl-qty" data-label="${escapeAttr(t("f.qty"))}"><input type="text" data-dl-f="qty" inputmode="decimal" value="${escapeAttr(b.qty || "")}" placeholder="0" aria-label="${escapeAttr(t("f.qty"))}"></td>
        <td class="fl-rate fl-sat" data-label="${escapeAttr(t("f.satuan"))}"><input type="text" data-dl-f="satuan" value="${escapeAttr(b.satuan || "")}" placeholder="PCS" aria-label="${escapeAttr(t("f.satuan"))}"></td>
        <td class="fl-ket" data-label="${escapeAttr(lKet)}"><input type="text" data-dl-f="ket" value="${escapeAttr(b.ket || "")}"${ekspor ? ' placeholder="1 BOX"' : ""} aria-label="${escapeAttr(lKet)}"></td>
        <td class="fl-act">
          <button type="button" class="rm-row" data-dl-del="${i}" title="${escapeAttr(t("f.hapus.baris"))}">
            <i class="bi bi-x-lg"></i>
          </button>
        </td>
      </tr>`,
    )
    .join("");
}

function setDoLines(lines) {
  // item.inv (No. Invoice per barang, DO lama) tidak ikut: nomornya di kepala surat (doMuatPayload)
  doLines = Array.isArray(lines) && lines.length ? lines.map(({ inv, ...b }) => b) : [doLineBaru()];
  renderDoLines();
}

/* Surat jalan tersimpan dibuka untuk diubah (mulaiUbahDocNum). DO Lokal
   lama: No. Invoice semua barangnya disatukan ke isian di kepala surat. */
function doMuatPayload(p) {
  const nomor = doIsian("reference");
  if (nomor && p.doKind === "Lokal") nomor.value = dnInvoiceDoDaftar(p).join("\n");
  setDoLines(p.items || []);
}

const doLinesBodyEl = document.getElementById("doLinesBody");
if (doLinesBodyEl) {
  doLinesBodyEl.addEventListener("input", (e) => {
    const tr = e.target.closest("[data-dl]");
    const f = e.target.dataset.dlF;
    if (!tr || !f) return;
    /* Nilainya dicatat TANPA menggambar ulang: menggambar ulang pada
       tiap ketukan merebut fokus dari kotak yang sedang diketik. */
    doLines[Number(tr.dataset.dl)][f] = e.target.value;
  });

  /* Enter = turun satu baris di kolom yang sama, dan menambah baris
     baru kalau sudah di baris terakhir. Dicegah mengirim form:
     kotak-kotak ini ada di dalam form penerbitan nomor. */
  doLinesBodyEl.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const tr = e.target.closest("[data-dl]");
    const f = e.target.dataset.dlF;
    if (!tr || !f) return;
    e.preventDefault();
    const idx = Number(tr.dataset.dl);
    if (idx === doLines.length - 1) {
      doLines.push(doLineBaru());
      renderDoLines();
    }
    const berikut = doLinesBodyEl.querySelector(
      `[data-dl="${idx + 1}"] [data-dl-f="${f}"]`,
    );
    if (berikut) {
      berikut.focus();
      if (typeof berikut.select === "function") berikut.select();
    }
  });

  doLinesBodyEl.addEventListener("click", (e) => {
    const del = e.target.closest("[data-dl-del]");
    if (!del) return;
    doLines.splice(Number(del.dataset.dlDel), 1);
    renderDoLines();
  });
}

const btnDoLineAddEl = document.getElementById("btnDoLineAdd");
if (btnDoLineAddEl) {
  btnDoLineAddEl.addEventListener("click", () => {
    doLines.push(doLineBaru());
    renderDoLines();
    const kotak = doLinesBodyEl.querySelector("tr:last-child [data-dl-f='nama']");
    if (kotak) kotak.focus();
  });
}

renderDoLines();
