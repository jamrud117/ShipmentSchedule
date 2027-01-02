"use strict";

/* ------------------------------------------------------------------
   BARANG SURAT JALAN: DARI JADWAL TERTAUT, ATAU DIKETIK

   No. Invoice & barang surat jalan ditarik dari jadwal yang ditautkan --
   DO Export dari jadwal Export, DO Lokal & Lokal Retur dari jadwal Local
   Sale (sejak 24 Des 2026; sebelumnya DO Lokal selalu diketik). Tanpa jadwal: tombol
   "Input Manual" (isian tersembunyi itemManual = "ya"), No. Invoice
   diketik (payload.reference) dan barangnya diisi di tabel ini. Bawaan
   bagi peran selain EXIM, yang tidak bisa membuat jadwal.
   Berpindah ke Input Manual saat jadwalnya sudah dipilih menyalin No.
   Invoice & barang jadwal itu, supaya tinggal disesuaikan.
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
const doEkspor = () => !sjLokal((doIsian("doKind") || {}).value);
// No. Invoice & barang diketik sendiri
const doManual = () => (doIsian("itemManual") || {}).value === "ya";

/* Dipanggil syncDocNumConditional sesudah isian bersyarat (data-dn-when)
   diatur: kotak jadwal, ATAU No. Invoice yang diketik & tabel barang. */
const doTinggiInvoice = () => {
  const nomor = doIsian("reference");
  if (nomor) autoGrowTextarea(nomor);
};
document.addEventListener("input", (e) => {
  if (e.target && e.target.id === "dn-do-reference") doTinggiInvoice();
});
function doSelaraskan(panel) {
  const ketik = doManual();
  panel.querySelectorAll("[data-do-manual]").forEach((el) => {
    const tampil = el.dataset.doManual === (ketik ? "ya" : "tidak");
    el.classList.toggle("d-none", !tampil);
    if (el.matches("input, textarea")) el.disabled = !tampil;
    el.querySelectorAll("input, textarea").forEach((x) => (x.disabled = !tampil));
  });
  doTinggiInvoice();
  const pilih = panel.querySelector("#dnShipmentPick");
  if (pilih) pilih.disabled = ketik;
  const kotak = panel.querySelector("#doLinesKotak");
  if (kotak) {
    kotak.classList.toggle("d-none", !ketik);
    // Pembagian per mobil: di bawah nomor mobilnya, atau -- barangnya diketik -- di bawah daftar barangnya
    const muatan = panel.querySelector("#doMuatan");
    if (ketik !== kotak.contains(muatan)) {
      if (ketik) kotak.append(muatan);
      else panel.querySelector(".dn-do-kendaraan").after(muatan);
    }
  }
  muatSegarkan();
}
document.addEventListener("click", (e) => {
  const tombol = e.target.closest && e.target.closest("[data-do-ganti]");
  if (!tombol) return;
  const isian = doIsian("itemManual");
  if (!isian) return;
  isian.value = isian.value === "ya" ? "" : "ya";
  if (isian.value === "ya") doSalinDariJadwal();
  syncDocNumConditional(doPanel());
  fokuskan(isian.value === "ya" ? doIsian("reference") : document.getElementById("dnShipmentSearch"));
});

const doJadwal = () => sjCariShipment((document.getElementById("dnShipmentPick") || {}).value);
/* Jenis DO diganti: jadwal buku lain (Export / Local Sale) dilepas berikut
   isian yang datang darinya; Lokal <-> Retur memakai jadwal yang sama. */
function doGantiJenis() {
  dnLepasJadwalLain("#dnShipmentPick", ["receiver", "address", "vehicle", "totalNote", "poNo"]);
  doIsiMobil((!doEkspor() && doJadwal()) || {});
}
// Ke Input Manual: isian yang masih kosong dimulai dari jadwal yang tadi dipilih
function doSalinDariJadwal() {
  const s = doJadwal();
  if (!s) return;
  const nomor = doIsian("reference");
  if (nomor && !nomor.value.trim()) nomor.value = dnInvoiceDoDaftar({ shipmentId: s.id }).join("\n");
  if (!doLinesBersih(doLines).length) setDoLines(sjBarisKetik(s));
}
/* DO LOKAL DITAUTKAN KE JADWAL: penerima, alamatnya (yang sudah dikenal,
   invoice-pihak.js), nomor mobil & Total Kemasan (Total Package) terisi --
   hanya yang kosong atau masih isian mesin -- lalu PO No. & alamat dari
   CIPL jadwal itu bila nomornya sudah terbit. DO Export: penerimanya kerap
   gudang / forwarder, jadi tetap diketik. */
/* No. Kendaraan jadwalnya, satu mobil satu baris. Baris yang sudah diubah
   pengguna dibiarkan. Retur: kosong -- itu mobil pengiriman pertamanya. */
function doIsiMobil(s) {
  const isi = doIsian("doKind").value === "Retur" ? "" : teksIsi(s.vehicleNo);
  const nomor = nopolDari(isi).map((x) => x.teks);
  const [utama, ...lain] = nomor.length > 1 ? nomor : [isi];
  dnIsiOtomatis(doPanel(), "vehicle", utama);
  const kini = kendaraanKotakTambahan().map((el) => el.value.trim());
  if (kini.some(Boolean) && kini.join() !== dnIsianOtomatis.vehicleExtra) return;
  const baru = doIsian("vehicle").value === utama ? lain : [];
  dnIsianOtomatis.vehicleExtra = baru.join();
  if (baru.join() !== kini.join()) setKendaraanExtra(baru);
}
async function doIsiDariCipl(s) {
  const { data: baris, error } = await supabaseClient
    .from("document_numbers")
    .select("payload")
    .in("doc_type", dnSemuaDeret("invoice"))
    .filter("payload->>shipmentId", "eq", String(s.id))
    .order("created_at", { ascending: false })
    .limit(1);
  const p = !error && baris && baris[0] && baris[0].payload;
  // Jenis DO atau jadwalnya sudah diganti selama menunggu
  if (!p || doEkspor() || String((doJadwal() || {}).id) !== String(s.id)) return;
  const isi = { poNo: ciplPoPasangan(p).map((x) => x.no).join(", "), address: p.consigneeAddress };
  Object.keys(isi).forEach((k) => isi[k] && dnIsiOtomatis(doPanel(), k, isi[k]));
}
function doIsiDariJadwal(s) {
  const pihak = invPihakDikenal(s.party) || {};
  const isi = { receiver: teksIsi(s.party), address: pihak.alamat, totalNote: teksIsi(s.package) };
  Object.keys(isi).forEach((k) => dnIsiOtomatis(doPanel(), k, isi[k]));
  doIsiMobil(s);
  doIsiDariCipl(s).catch((err) => console.warn("CIPL jadwal ini tidak terbaca:", err));
}
document.addEventListener("change", (e) => {
  if (!e.target || e.target.id !== "dnShipmentPick") return;
  const s = !doEkspor() && doJadwal();
  if (s) doIsiDariJadwal(s);
  muatSegarkan(); // barang yang dibagi ke mobilnya = barang jadwal ini
});

/* PENERIMA: dropdown customer Master Data -- DO Lokal & Lokal Retur customer
   Local, DO Export customer Export. Alamat Tujuan terisi begitu namanya
   dipilih / selesai diketik; dipilih dari daftarnya: alamat yang diketik
   sendiri pun diganti. */
(function doPasangPenerima() {
  const nama = doIsian("receiver");
  if (!nama) return;
  const isiAlamat = () => {
    const pihak = invPihakDikenal(nama.value);
    if (pihak) dnIsiOtomatis(doPanel(), "address", pihak.alamat);
  };
  pasangPilihPihak(nama, {
    daftar: () => masterNama("customer", doEkspor() ? "Export" : "Lokal"),
    ejaan: (v) => masterEjaanNama("customer", v),
    dipilih: () => {
      if (!invPihakDikenal(nama.value)) return;
      doIsian("address").value = "";
      isiAlamat();
    },
  });
  nama.addEventListener("change", isiAlamat);
})();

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
/* Dipanggil saat tab dibuka & form dikosongkan. Peran selain EXIM: langsung
   Input Manual, kecuali jadwalnya sudah dipilih. */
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

  // item.ket = kolom Package (Export) / PACKAGES (Lokal) cetakannya
  const lKet = tt("Kemasan", "Packages");
  body.innerHTML = doLines
    .map(
      (b, i) => `
      <tr data-dl="${i}">
        <td class="fl-no">${i + 1}</td>
        <td class="fl-desc"><input type="text" data-dl-f="nama" value="${escapeAttr(b.nama || "")}" placeholder="${escapeAttr(t("f.nama.barang"))}" aria-label="${escapeAttr(t("f.nama.barang"))}"></td>
        <td class="fl-rate fl-qty" data-label="${escapeAttr(t("f.qty"))}"><input type="text" data-dl-f="qty" inputmode="decimal" value="${escapeAttr(b.qty || "")}" placeholder="0" aria-label="${escapeAttr(t("f.qty"))}"></td>
        <td class="fl-rate fl-sat" data-label="${escapeAttr(t("f.satuan"))}"><input type="text" data-dl-f="satuan" value="${escapeAttr(b.satuan || "")}" placeholder="PCS" aria-label="${escapeAttr(t("f.satuan"))}"></td>
        <td class="fl-ket" data-label="${escapeAttr(lKet)}"><input type="text" data-dl-f="ket" value="${escapeAttr(b.ket || "")}" placeholder="1 BOX" aria-label="${escapeAttr(lKet)}"></td>
        <td class="fl-act">
          <button type="button" class="rm-row" data-dl-del="${i}" title="${escapeAttr(t("f.hapus.baris"))}">
            <i class="bi bi-x-lg"></i>
          </button>
        </td>
      </tr>`,
    )
    .join("");
  muatSegarkan(); // pembagian per mobil ikut daftar barangnya (do-muatan.js)
}

function setDoLines(lines) {
  // item.inv (No. Invoice per barang, DO lama) tidak ikut: nomornya di kepala surat (doMuatPayload)
  doLines = Array.isArray(lines) && lines.length ? lines.map(({ inv, ...b }) => b) : [doLineBaru()];
  renderDoLines();
}

/* Surat jalan tersimpan dibuka untuk diubah (mulaiUbahDocNum). DO Lokal
   lama (sebelum bisa ditautkan) selalu diketik; No. Invoice semua barangnya
   disatukan ke isian di kepala surat. */
function doMuatPayload(p) {
  if (sjLokal(p.doKind) && !p.shipmentId) {
    doIsian("itemManual").value = "ya";
    doIsian("reference").value = dnInvoiceDoDaftar(p).join("\n");
  }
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
    if (f !== "ket") muatSegarkan();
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
