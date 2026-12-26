"use strict";

/* ==================================================================
   SARAN JADWAL TERKAIT -- kotak "Jadwal Export Ditautkan" (Invoice /
   CIPL) & "Jadwal Terkait" (Surat Jalan Export), halaman Nomor Dokumen

   Dulu <datalist>: daftar bawaan peramban berisi SEMUA jadwal Export
   (puluhan baris, yang terlama di atas, bergaya gelap peramban). Kini
   cara kerja & gayanya sama dengan saran BL/AWB di Pengajuan Dana
   (fund-saran-awb.js):
   - kotak DIFOKUS (klik, Tab, Enter dari isian sebelumnya) -> 5 jadwal
     Export TERBARU, yang paling baru paling atas; jadwal yang sedang
     tertaut (berapa pun umurnya) paling atas dengan centang;
   - MENGETIK -> 5 jadwal terbaru yang cocok: setiap kata ketikan ada di
     No. Invoice ATAU nama Buyer (spasi, strip, titik & besar-kecil huruf
     tidak dihitung -- "082 kumho" cocok dengan "DDI - CRBM - XII - 082"
     milik KUMHO TIRE ...); bagian yang cocok ditebalkan; jadwal yang
     nomornya PERSIS ketikannya paling atas;
   - baris atas No. Invoice, baris bawah "Sea Export · ETD 10-12-2026 ·
     Buyer"; jadwal yang sedang tertaut bertanda centang.
   TERBARU = ETD berlaku (revisi delay bila ada) paling akhir; yang
   setara / tanpa ETD menurut urutan dibuat (data.export diurut
   created_at, jadwal baru di belakang).

   Dipilih dengan klik, atau panah lalu Enter; Esc / Tab menutup. Yang
   dipilih menulis label unik jadwalnya (dnLabelUntuk, docnum-view.js) ke
   kotak lalu memicu input + change -- id jadwal di kotak tersembunyi
   terisi lewat pendengar yang sudah ada (dnPasangPemilihJadwal), begitu
   pula isian otomatis dari jadwal. Selagi diketik TIDAK ADA yang
   ditautkan, walau nomornya sudah lengkap: jadwalnya tampil di daftar
   untuk dipilih. Kotak yang ditinggalkan dengan nomor milik tepat satu
   jadwal ikut menautkannya (saranJadwalId); selain itu ditandai merah.

   JADWAL IMPOR (Des 2026): kotak "Jadwal Impor" di form Surat bea cukai
   (surat-bc.js) memakai saran yang sama untuk jadwal IMPORT (mode
   pasangannya di DN_PEMILIH_JADWAL): "Air Import · ETA ... · Supplier",
   dan ketikan juga dicocokkan dengan nomor AWB/BL (master & house) serta
   nomor aju -- yang biasanya dipegang saat membuat surat ke bea cukai.
================================================================== */

const SARAN_JADWAL_MAKS = 5; // baris saran paling banyak
// px yang dibutuhkan daftar penuh (5 baris dua tingkat + bingkai + jarak 4px dari kotak), sedikit longgar
const SARAN_JADWAL_RUANG = 290;
/* Kotak Invoice & Surat Jalan bermode "export" atau "lokal" (24 Des 2026):
   jadwal Export dan jadwal Local Sale tidak pernah ditawarkan bersama. */
const SELEKTOR_JADWAL_CARI = "#dnShipmentSearch, #dnInvoiceShipmentSearch, #dnSuratShipmentSearch, #dnSuratEksporSearch";
// Kotak jadwal di form Surat (impor & export Temporary Export) berjudul AWB / B/L, bukan No. Invoice
const saranModeAwb = (mode) => mode === "import" || mode === "export-awb";

// Mode kotak ini ("export" / "import") dari pasangannya di DN_PEMILIH_JADWAL
function modeSaranJadwal(el) {
  const pasangan = typeof DN_PEMILIH_JADWAL !== "undefined" ? DN_PEMILIH_JADWAL : [];
  const pas = el ? pasangan.find((p) => el.matches(p.cari)) : null;
  return (pas && pas.mode) || "export";
}

/* Semua jadwal Export, TERBARU dulu.
     [{ id, label, invoice, party, tgl, jenis, urut }]
   label = label unik di kotak (dnLabelPerId); jadwal tanpa label belum
   masuk peta (isiPilihanJadwal belum jalan) dan dilewati. */
function saranJadwalDaftar(mode) {
  const impor = mode === "import";
  const awbMode = saranModeAwb(mode);
  const buku = (typeof data !== "undefined" && data && (impor ? data.import : data.export)) || [];
  const daftar = impor ? buku : buku.filter((s) => jadwalLokal(s) === (mode === "lokal"));
  const labelPerId = dnLabelUntuk(mode);
  return daftar
    .map((s, urut) => {
      if (!s) return null;
      // Form Surat: nomornya AWB / B/L (House, lalu Master), bukan No. Invoice
      const awb = awbMode ? (typeof dnAwbJadwal === "function" ? dnAwbJadwal(s) : teksIsi(s.houseBL) || teksIsi(s.masterBL)) : "";
      const master = teksIsi(s.masterBL);
      return {
        id: s.id,
        urut,
        label: labelPerId.get(String(s.id)) || "",
        invoice: awbMode ? awb : teksIsi(s.invoice),
        party: teksIsi(s.party),
        // Import: Master di keterangan bila nomornya House
        tambahan: awbMode && master && kunciAlnum(master) !== kunciAlnum(awb) ? `${s.transport === "udara" ? "MAWB" : "MBL"} ${master}` : "",
        // Import: tanggal TIBA (yang dipegang saat mengurus PIB); Export: berangkat
        tgl: String(impor ? effectiveEta(s) || effectiveEtd(s) || "" : effectiveEtd(s) || effectiveEta(s) || ""),
        labelTgl: impor ? "ETA" : "ETD",
        jenis: jadwalLokal(s) ? "Local Sale" : `${s.transport === "udara" ? "Air" : "Sea"} ${impor ? "Import" : "Export"}`,
        // Form Surat: ketikan juga dicocokkan dengan Master / House AWB-BL & nomor aju; export juga invoice
        lain: awbMode ? [s.masterBL, s.houseBL, s.noAju, impor ? "" : s.invoice].map(teksIsi).filter(Boolean).map(kunciAlnum) : [],
        // Nomor-nomornya satu per satu (kotak B/L & invoice boleh memuat beberapa): dicocokkan UTUH
        nomor: (awbMode ? [s.houseBL, s.masterBL].flatMap((x) => fundDaftarAwb(teksIsi(x)).map((a) => a.kunci)).concat(kunciAlnum(teksIsi(s.noAju))) : [])
          .concat(impor ? [] : [kunciAlnum(teksIsi(s.invoice)), ...dokInvoiceJadwal(s).map((d) => kunciAlnum(d.nomor))])
          .filter(Boolean),
      };
    })
    .filter((n) => n && n.label)
    .sort((a, b) => (a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : 0) || b.urut - a.urut);
}

// Kata-kata ketikan -> kunci huruf & angka ("DDI - CRBM 082" -> ["DDI", "CRBM", "082"])
const saranJadwalKata = (teks) => String(teks == null ? "" : teks).split(/[\s·,;|]+/).map(kunciAlnum).filter(Boolean);

/* Id jadwal untuk isi kotak yang SELESAI diketik: label persis (ditulis
   pilihan daftar), atau nomor milik tepat satu jadwal -- "sre454819",
   Master AWB-nya, atau nomor ajunya. Nomor milik beberapa jadwal tidak
   ditebak (""): dipilih dari daftarnya. */
function saranJadwalId(mode, teks) {
  const daftar = saranJadwalDaftar(mode);
  const persis = daftar.find((n) => n.label === teks);
  if (persis) return persis.id;
  const k = kunciAlnum(teks);
  const cocok = k ? daftar.filter((n) => n.nomor.includes(k)) : [];
  return cocok.length === 1 ? cocok[0].id : "";
}

/* Saran untuk isi kotak `teks`. `idTertaut` = id jadwal di kotak
   tersembunyinya. Kotak kosong, atau masih berisi label jadwal yang
   tertaut, = TANPA saringan: jadwal yang tertaut, lalu yang terbaru.
     { kata, semua, saran: [...] } */
function saranJadwal(teks, daftar, idTertaut) {
  const isi = String(teks == null ? "" : teks).trim();
  const tertaut = idTertaut ? daftar.find((n) => String(n.id) === String(idTertaut)) : null;
  const semua = !isi || !!(tertaut && isi === tertaut.label);
  const kata = semua ? [] : saranJadwalKata(isi);
  const cocok = (n) => {
    const ki = kunciAlnum(n.invoice);
    const kp = kunciAlnum(n.party);
    return kata.every((k) => ki.includes(k) || kp.includes(k) || (n.lain || []).some((x) => x.includes(k)));
  };
  // Paling atas: jadwal yang tertaut, atau yang nomornya persis ketikannya; selebihnya tetap terbaru dulu
  const utuh = kunciAlnum(isi);
  const atas = (n) => (semua ? n === tertaut : n.nomor.includes(utuh));
  const hasil = kata.length ? daftar.filter(cocok) : daftar;
  return { kata, semua, saran: hasil.filter(atas).concat(hasil.filter((n) => !atas(n))).slice(0, SARAN_JADWAL_MAKS) };
}

/* Teks dengan bagian yang cocok dengan kata-kata ketikan ditebalkan.
   Pencocokan memakai kunci huruf & angka, jadi posisinya dipetakan
   kembali ke tulisan aslinya ("DDI - CRBM - XII - 082" + "082" ->
   "DDI - CRBM - XII - <mark>082</mark>"). */
function saranJadwalSorot(teks, kata) {
  const asli = String(teks == null ? "" : teks);
  if (!kata || !kata.length) return escapeHtml(asli);
  // posisi[n] = letak huruf / angka ke-n di tulisan aslinya (disaring sama dengan kunciAlnum)
  const posisi = [];
  for (let i = 0; i < asli.length; i++) for (let m = kunciAlnum(asli[i]).length; m > 0; m--) posisi.push(i);
  const kunci = kunciAlnum(asli);
  const tanda = new Array(asli.length).fill(false);
  kata.forEach((k) => {
    const mulai = kunci.indexOf(k);
    if (mulai < 0) return;
    for (let j = posisi[mulai]; j <= posisi[mulai + k.length - 1]; j++) tanda[j] = true;
  });
  let html = "";
  let buka = false;
  for (let i = 0; i < asli.length; i++) {
    if (tanda[i] !== buka) {
      html += buka ? "</mark>" : "<mark>";
      buka = tanda[i];
    }
    html += escapeHtml(asli[i]);
  }
  return buka ? html + "</mark>" : html;
}

/* ------------------------------------------------------------------
   TAMPILAN -- dropdown di bawah kotak, gaya .saran-awb (form.css).
   Satu kotak saja yang aktif pada satu waktu.
------------------------------------------------------------------ */
const saranJadwalSesi = {
  daftar: null, // saranJadwalDaftar(), disusun sekali per giliran fokus
  mode: "", // mode daftar di atas (kotak Export / Impor)
  hasil: null, // hasil saranJadwal terakhir
  aktif: -1, // saran yang disorot (-1 = tidak ada: Enter tidak memilih apa pun)
  memilih: false, // pilihSaranJadwal sedang mengabarkan isian barunya
};

const wadahSaranJadwal = (el) => (el && el.closest ? el.closest(".saran-jadwal") : null);
const daftarSaranJadwal = (el) => {
  const wadah = wadahSaranJadwal(el);
  return wadah ? wadah.querySelector(".saran-awb-daftar") : null;
};
const saranJadwalTerbuka = (el) => {
  const dl = daftarSaranJadwal(el);
  return !!dl && !dl.classList.contains("d-none");
};
// Id jadwal yang sedang tertaut ke kotak ini (kotak tersembunyi pasangannya, DN_PEMILIH_JADWAL)
function idTertautJadwal(el) {
  const pasangan = typeof DN_PEMILIH_JADWAL !== "undefined" ? DN_PEMILIH_JADWAL : [];
  const pas = pasangan.find((p) => el.matches(p.cari));
  const elId = pas ? document.querySelector(pas.id) : null;
  return elId ? String(elId.value || "") : "";
}

function tutupSaranJadwal(el) {
  const dl = daftarSaranJadwal(el);
  if (!dl) return;
  dl.classList.add("d-none");
  dl.innerHTML = "";
  wadahSaranJadwal(el).classList.remove("is-buka", "is-atas");
  el.setAttribute("aria-expanded", "false");
  el.removeAttribute("aria-activedescendant");
  saranJadwalSesi.aktif = -1;
  saranJadwalSesi.hasil = null;
}

// i < 0 = tanpa sorotan
function sorotSaranJadwal(el, i) {
  const dl = daftarSaranJadwal(el);
  const hasil = saranJadwalSesi.hasil;
  if (!dl || !hasil) return;
  saranJadwalSesi.aktif = i < 0 || !hasil.saran.length ? -1 : Math.min(i, hasil.saran.length - 1);
  dl.querySelectorAll(".saran-jadwal-opsi").forEach((opsi) => opsi.classList.toggle("is-aktif", Number(opsi.dataset.i) === saranJadwalSesi.aktif));
  const opsi = saranJadwalSesi.aktif >= 0 ? dl.querySelector(`[data-i="${saranJadwalSesi.aktif}"]`) : null;
  if (opsi) el.setAttribute("aria-activedescendant", opsi.id);
  else el.removeAttribute("aria-activedescendant");
}

/* Gambar ulang daftar sesuai isi kotak sekarang. Dipanggil saat kotak
   difokus, tiap ketikan, panah bawah (membuka lagi daftar yang ditutup
   Esc), dan saat daftar jadwal berubah selagi terbuka (realtime). */
function segarkanSaranJadwal(el) {
  const dl = daftarSaranJadwal(el);
  if (!dl) return;
  const mode = modeSaranJadwal(el);
  if (!saranJadwalSesi.daftar || saranJadwalSesi.mode !== mode) {
    saranJadwalSesi.daftar = saranJadwalDaftar(mode);
    saranJadwalSesi.mode = mode;
  }
  const idTertaut = idTertautJadwal(el);
  const hasil = saranJadwal(el.value, saranJadwalSesi.daftar, idTertaut);
  // Belum ada jadwal sama sekali: tak ada yang ditawarkan -- kecuali Local Sale, disebut cara membuatnya
  if (!hasil.saran.length && hasil.semua && mode !== "lokal") {
    tutupSaranJadwal(el);
    return;
  }
  const lama = saranJadwalSesi.hasil && saranJadwalSesi.hasil.saran[saranJadwalSesi.aktif];
  saranJadwalSesi.hasil = hasil;
  const awalan = `${el.id}-opsi`;
  const isiKotak = String(el.value || "").trim();
  dl.innerHTML = hasil.saran.length
    ? hasil.saran
        .map((n, i) => {
          const tertaut = String(n.id) === idTertaut && isiKotak === n.label;
          const nomor = n.invoice
            ? saranJadwalSorot(n.invoice, hasil.kata)
            : `<span class="saran-jadwal-tanpa">${escapeHtml(saranModeAwb(mode) ? tt("(tanpa AWB / B/L)", "(no AWB / B/L)") : tt("(tanpa nomor)", "(no number)"))}</span>`;
          const bagian = [n.jenis, n.tgl ? `${n.labelTgl || "ETD"} ${fmtDate(n.tgl)}` : "", n.party, n.tambahan];
          const ket = [escapeHtml(bagian[0]), escapeHtml(bagian[1]), n.party ? saranJadwalSorot(n.party, hasil.kata) : "", n.tambahan ? saranJadwalSorot(n.tambahan, hasil.kata) : ""].filter(Boolean).join(" · ");
          // Nama Buyer panjang terpotong "…" di kotak sempit (Surat Jalan): utuhnya di tooltip
          const utuh = bagian.filter(Boolean).join(" · ");
          // Spasi di antara nomor dan keterangan: dibaca / disalin sebagai "NOMOR Sea Export · …", bukan "NOMORSea Export…"
          return `<div class="saran-awb-opsi saran-jadwal-opsi" id="${awalan}${i}" role="option" data-i="${i}" aria-selected="${tertaut}"><span class="saran-awb-isi"><span class="saran-awb-nomor">${nomor}</span> <span class="saran-awb-ket" title="${escapeAttr(utuh)}">${ket}</span></span>${tertaut ? '<i class="bi bi-check2" aria-hidden="true"></i>' : ""}</div>`;
        })
        .join("")
    : `<div class="saran-jadwal-kosong" role="presentation">${escapeHtml(
        mode === "import"
          ? tt("Tidak ada jadwal Import yang cocok dengan ketikan ini.", "No Import schedule matches what you typed.")
          : mode !== "lokal"
          ? tt("Tidak ada jadwal Export yang cocok dengan ketikan ini.", "No Export schedule matches what you typed.")
          : hasil.semua
          ? tt("Belum ada jadwal Local Sale. Buat dulu di halaman Jadwal: Tambah Jadwal Export, lalu pilih Local Sale.",
              "There is no Local Sale schedule yet. Create one on the Schedule page: Add Export Schedule, then choose Local Sale.")
          : tt("Tidak ada jadwal Local Sale yang cocok dengan ketikan ini.", "No Local Sale schedule matches what you typed."),
      )}</div>`;
  dl.classList.remove("d-none");
  /* Dibuka ke atas bila ruang di bawah kotak tak cukup untuk lima baris
     (dekat tepi bawah layar, papan ketik ponsel, pop-up Ubah Isian) dan
     di atasnya muat -- aturannya sama dengan saran BL/AWB. */
  const wadah = wadahSaranJadwal(el);
  let naik = false;
  if (typeof fundRuangSaranAwb === "function") {
    const ruang = fundRuangSaranAwb(el);
    naik = ruang.bawah < SARAN_JADWAL_RUANG && ruang.atas >= SARAN_JADWAL_RUANG;
    if (!naik && ruang.bawah < SARAN_JADWAL_RUANG && typeof dl.scrollIntoView === "function") dl.scrollIntoView({ block: "nearest" });
  }
  wadah.classList.toggle("is-atas", naik);
  wadah.classList.add("is-buka");
  el.setAttribute("aria-expanded", "true");
  // Sorotan dipertahankan di jadwal yang sama bila masih ada; selain itu tanpa sorotan
  sorotSaranJadwal(el, lama ? hasil.saran.findIndex((n) => String(n.id) === String(lama.id)) : -1);
}

function pilihSaranJadwal(el, i) {
  const n = saranJadwalSesi.hasil && saranJadwalSesi.hasil.saran[i];
  if (!n) return;
  tutupSaranJadwal(el);
  el.value = n.label;
  try {
    el.setSelectionRange(n.label.length, n.label.length);
  } catch (err) {
    /* kursor tak bisa dipindah di kotak ini -- isinya tetap terpasang */
  }
  // Seperti diketik lalu ditinggalkan: id jadwal & isian otomatis dari jadwal ikut
  saranJadwalSesi.memilih = true;
  try {
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  } finally {
    saranJadwalSesi.memilih = false;
  }
}

/* Daftar jadwal berubah (realtime / muat ulang -- isiPilihanJadwal):
   daftar yang sedang terbuka digambar ulang dari data baru. */
function saranJadwalDataBerubah() {
  saranJadwalSesi.daftar = null;
  const el = document.activeElement;
  if (el && el.matches && el.matches(SELEKTOR_JADWAL_CARI) && saranJadwalTerbuka(el)) segarkanSaranJadwal(el);
}

// Difokus: giliran baru -- daftar disusun ulang, 5 jadwal terbaru langsung tampil
document.addEventListener("focusin", (e) => {
  const el = e.target.closest && e.target.closest(SELEKTOR_JADWAL_CARI);
  if (!el) return;
  saranJadwalSesi.daftar = null;
  segarkanSaranJadwal(el);
});

// Kotak yang sudah berfokus diklik lagi (daftar ditutup Esc / sesudah memilih): dibuka lagi
document.addEventListener("click", (e) => {
  const el = e.target.closest && e.target.closest(SELEKTOR_JADWAL_CARI);
  if (el && document.activeElement === el && !saranJadwalTerbuka(el)) segarkanSaranJadwal(el);
});

document.addEventListener("input", (e) => {
  const el = e.target.closest && e.target.closest(SELEKTOR_JADWAL_CARI);
  if (!el || saranJadwalSesi.memilih || e.isComposing) return;
  // Hanya saat kotaknya sedang dipakai: draf yang dipulihkan juga mengirim `input`, tanpa fokus
  if (document.activeElement !== el) return;
  segarkanSaranJadwal(el);
});

/* Fase TANGKAP: harus jalan sebelum pendengar Enter di ui/fokus.js yang
   memindahkan kursor ke isian berikutnya -- begitu kursor pindah, daftar
   ini ikut tertutup (focusout) dan saran yang disorot tak sempat terpilih. */
document.addEventListener("keydown", (e) => {
  const el = e.target.closest && e.target.closest(SELEKTOR_JADWAL_CARI);
  if (!el || e.isComposing) return;
  const buka = saranJadwalTerbuka(el);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!buka) {
      if (e.key !== "ArrowDown") return;
      segarkanSaranJadwal(el);
      if (!saranJadwalTerbuka(el)) return;
      e.preventDefault();
      sorotSaranJadwal(el, 0);
      return;
    }
    e.preventDefault();
    // Panah atas dari saran pertama = kembali tanpa sorotan
    sorotSaranJadwal(el, e.key === "ArrowDown" ? saranJadwalSesi.aktif + 1 : saranJadwalSesi.aktif - 1);
  } else if (e.key === "Enter" && buka) {
    /* Hanya saran yang SENGAJA disorot yang dipilih. Enter yang sama tetap
       memindahkan kursor ke isian berikutnya (ui/fokus.js). */
    if (saranJadwalSesi.aktif >= 0) pilihSaranJadwal(el, saranJadwalSesi.aktif);
    else tutupSaranJadwal(el);
  } else if (e.key === "Escape" && buka) {
    e.preventDefault();
    e.stopPropagation(); // tidak ikut menutup pop-up Ubah Isian di belakangnya
    tutupSaranJadwal(el);
  } else if (e.key === "Tab" && buka) {
    tutupSaranJadwal(el);
  }
}, true);

// Klik di daftar tidak memindahkan fokus dari kotaknya (mousedown .saran-awb-daftar dicegah di fund-saran-awb.js juga)
document.addEventListener("mousedown", (e) => {
  if (e.target.closest && e.target.closest(".saran-jadwal .saran-awb-daftar")) e.preventDefault();
});
document.addEventListener("click", (e) => {
  const opsi = e.target.closest && e.target.closest(".saran-jadwal-opsi");
  if (!opsi) return;
  const el = wadahSaranJadwal(opsi).querySelector(SELEKTOR_JADWAL_CARI);
  if (el) pilihSaranJadwal(el, Number(opsi.dataset.i));
});

// Fokus pindah ke luar kotak & daftarnya (Tab, klik di tempat lain): daftar ditutup
document.addEventListener("focusout", (e) => {
  const el = e.target.closest && e.target.closest(SELEKTOR_JADWAL_CARI);
  if (!el) return;
  const wadah = wadahSaranJadwal(el);
  if (wadah && wadah.contains(e.relatedTarget)) return;
  tutupSaranJadwal(el);
});
