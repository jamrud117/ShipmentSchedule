"use strict";

/* ==================================================================
   HALAMAN CEK DOKUMEN -- menu pemeriksaannya & semua pemeriksaan selain
   PIB/PEB (yang itu milik checker-view.js)

   Tiap pemeriksaan membandingkan satu dokumen dengan acuannya. Aturannya
   features/cek-dokumen.js & features/cek-fumigasi.js; pembaca berkasnya
   import/dok-angkut.js (PDF) & import/dok-fumigasi.js (Word, Excel, PDF):

     BL/AWB    draft B/L / AWB       <- CIPL
     Manifes   manifes BC 1.1        <- B/L / AWB  (CIPL pelengkap TAX ID & alamat)
     COO       COO                   <- B/L / AWB + CIPL
     ISPM #15  sertifikat ISPM#15    <- B/L / AWB + CIPL
     Fumigasi  sertifikat fumigasi   <- B/L / AWB + CIPL
     Asuransi  polis asuransi        <- B/L / AWB + CIPL

   BERKAS BERSAMA. CIPL satu untuk semua pemeriksaan (cekKeadaan.cipl),
   begitu pula B/L-AWB; jadwal terkaitnya dicari tiap pemeriksaan
   (cek-jadwal.js). Berkas yang dilepas di kotak mana pun dikenali dari
   ISINYA (cekJenisBerkas) lalu dipasang di kotaknya sendiri, jadi semua
   berkas satu kiriman boleh diseret sekaligus.

   HASIL. Gaya hasil PIB/PEB (vonis, peta bagian, saringan, tabel per
   bagian) dengan lima status yang selalu bertulisan: Tidak Cocok, Belum
   Lengkap, Perlu Konfirmasi, Cocok, Tidak Berlaku. Tiap nilai menyebut
   asalnya (dokumen · kotak · halaman). Nilai yang salah terbaca bisa
   dibetulkan per baris (ikon pensil); koreksinya dipakai sampai dimulai
   ulang dan ditandai "Diubah Manual".

   Berkas dibaca di peramban ini dan tidak diunggah ke mana pun.
================================================================== */

/* SEMUA PEMERIKSAAN, berurutan & berkelompok seperti di menunya. Menambah
   satu jenis = satu baris di sini, kotak berkasnya (cdvInfoSlot, cdvBaca),
   dan aturannya.
     diperiksa, acuan, pelengkap   kotak berkasnya
     cukupSatuAcuan   tetap diperiksa dengan salah satu acuan (isian yang
                      hanya ada di acuan lainnya tampil Tidak Berlaku)
   JADWAL TERKAIT menggantikan acuan yang belum dimuat dan mengisi isian
   acuan yang kosong -- tidak pernah dokumen yang diperiksa (cdAcuanJadwal,
   cek-dokumen.js; 21 Des 2026). */
const CDV_KELOMPOK = { pabean: ["Kepabeanan", "Customs"], angkut: ["Pengangkutan", "Transport"], sertifikat: ["Sertifikat & Asuransi", "Certificates & Insurance"] };
const CDV_CEK = {
  pabean: { kelompok: "pabean", ikon: "bi-file-earmark-spreadsheet", nama: ["PIB/PEB", "PIB/PEB"], ket: ["Draft CEISA", "CEISA Draft"] },
  angkut: { kelompok: "angkut", ikon: "bi-file-earmark-text", nama: ["BL/AWB", "BL/AWB"], ket: ["Draft B/L, AWB", "B/L, AWB Draft"], judul: ["Cek B/L / AWB", "B/L / AWB Check"], diperiksa: "angkut", acuan: ["cipl"], pelengkap: [], hitung: (ctx) => cdCekAngkut(ctx) },
  manifest: { kelompok: "angkut", ikon: "bi-list-columns-reverse", nama: ["Manifes", "Manifest"], ket: ["BC 1.1", "BC 1.1"], judul: ["Cek Manifes", "Manifest Check"], diperiksa: "manifest", acuan: ["angkut"], pelengkap: ["cipl"], hitung: (ctx) => cdCekManifest(ctx) },
  coo: { kelompok: "sertifikat", ikon: "bi-patch-check", nama: ["COO", "COO"], ket: ["Asal Barang", "Goods Origin"], judul: ["Cek COO", "COO Check"], diperiksa: "coo", acuan: ["angkut", "cipl"], pelengkap: [], cukupSatuAcuan: true, hitung: (ctx) => cdCekCoo(ctx) },
  ispm: { kelompok: "sertifikat", ikon: "bi-box-seam", nama: ["ISPM #15", "ISPM #15"], ket: ["Kemasan Kayu", "Wood Packing"], judul: ["Cek ISPM #15", "ISPM #15 Check"], diperiksa: "ispm", acuan: ["angkut", "cipl"], pelengkap: [], cukupSatuAcuan: true, hitung: (ctx) => cdCekIspm(ctx) },
  fumigasi: { kelompok: "sertifikat", ikon: "bi-cloud-haze2", nama: ["Fumigasi", "Fumigation"], ket: ["Methyl Bromide", "Methyl Bromide"], judul: ["Cek Fumigasi", "Fumigation Check"], diperiksa: "fumigasi", acuan: ["angkut", "cipl"], pelengkap: [], cukupSatuAcuan: true, hitung: (ctx) => cdCekFumigasi(ctx) },
  asuransi: { kelompok: "sertifikat", ikon: "bi-shield-check", nama: ["Asuransi", "Insurance"], ket: ["Polis Kargo", "Cargo Policy"], judul: ["Cek Asuransi", "Insurance Check"], diperiksa: "polis", acuan: ["angkut", "cipl"], pelengkap: [], cukupSatuAcuan: true, hitung: (ctx) => cdCekAsuransi(ctx) },
};
const CDV_DOKUMEN = Object.keys(CDV_CEK).filter((k) => CDV_CEK[k].diperiksa); // pemeriksaan yang digambar berkas ini

// Jenis dokumen hasil dkJenis / dfJenis -> kotak berkasnya (dipakai juga cekJenisBerkas)
const CDV_SLOT_JENIS = { AWB: "angkut", BL: "angkut", MANIFEST: "manifest", COO: "coo", ISPM: "ispm", FUMIGASI: "fumigasi", ASURANSI: "polis" };
const CDV_SLOT_DOK = [...new Set(Object.values(CDV_SLOT_JENIS))];
// Kotak yang menerima Word & Excel, bukan hanya PDF
const CDV_SLOT_BEBAS = { ispm: "ISPM", fumigasi: "FUMIGASI" };

const cdvTiap = (kunci, isi) => Object.fromEntries(kunci.map((k) => [k, isi()]));
const cdvKeadaan = {
  // Pemeriksaan yang terakhir dibuka (diingat per peramban)
  tab: (() => {
    try {
      const simpan = localStorage.getItem("cek.tab");
      return simpan && CDV_CEK[simpan] ? simpan : "pabean";
    } catch (e) {
      return "pabean";
    }
  })(),
  berkas: cdvTiap(CDV_SLOT_DOK, () => null), // File
  dok: cdvTiap(CDV_SLOT_DOK, () => null), // hasil dkUrai / dfUrai: { jenis, nama, f }
  galat: cdvTiap(CDV_SLOT_DOK, () => ""),
  membaca: cdvTiap(CDV_SLOT_DOK, () => false),
  bacaKe: cdvTiap(CDV_SLOT_DOK, () => 0), // jawaban baca yang usang dibuang
  koreksi: cdvTiap(CDV_DOKUMEN, () => ({})), // pemeriksaan -> kunci baris -> { kiri, kanan }
  saring: cdvTiap(CDV_DOKUMEN, () => "semua"),
  ubah: "", // kunci baris yang sedang dibetulkan
  buka: {}, // "<pemeriksaan>|<grup>" -> terbuka? (pilihan pengguna, bertahan saat digambar ulang)
  sorot: "", // kunci baris yang baru dilompati (disorot sesaat)
  hasil: {}, // pemeriksaan -> hasil terakhir (salin & unduh)
};

const cdvAktif = () => cdvKeadaan.tab !== "pabean";
const cdvAda = (slot) => !!(slot === "cipl" ? cekKeadaan.cipl : cdvKeadaan.dok[slot]);
const cdvGalat = (slot) => (slot === "cipl" ? cekKeadaan.galatCipl : cdvKeadaan.galat[slot]);
const cdvMembaca = (slot) => (slot === "cipl" ? cekKeadaan.membaca && cekKeadaan.berkasCipl.length > 0 : cdvKeadaan.membaca[slot]);
const cdvAngkutAwb = () => !!(cdvKeadaan.dok.angkut && cdvKeadaan.dok.angkut.jenis === "AWB");
// Nama jadwal terkait untuk kalimat keadaan
const cdvNamaJadwal = (s) => [s.party, s.invoice].map((x) => String(x == null ? "" : x).trim()).filter((x) => x && x !== "-").join(" · ") || String(s.noAju || "").trim() || "—";

/* Isian CIPL yang tidak dibaca mesin EXIM (alamat pihak, Seller, merek
   kemasan, dimensi) -- dibaca sekali per CIPL dari sumber yang dibawa
   cekBacaCipl. */
const cdvDetailCache = new WeakMap();
function cdvDetailCipl() {
  const c = cekKeadaan.cipl;
  if (!c) return null;
  if (cdvDetailCache.has(c)) return cdvDetailCache.get(c);
  let d = null;
  try {
    d = c._sumber ? dkCiplDetail(c._sumber) : null;
  } catch (e) {
    console.warn("dkCiplDetail:", e);
  }
  cdvDetailCache.set(c, d);
  return d;
}

/* ---------------- kotak berkas ---------------- */

function cdvInfoSlot(slot) {
  return {
    cipl: { judul: "CIPL", nama: "Commercial Invoice & Packing List", ket: tt("Excel atau PDF", "Excel or PDF"), ikon: "bi-receipt", terima: ".xlsx,.xls,.xlsm,.pdf" },
    angkut: { judul: "B/L / AWB", nama: tt("Draft B/L atau AWB", "Draft B/L or AWB"), ket: "PDF", ikon: "bi-file-earmark-text", terima: ".pdf" },
    manifest: { judul: tt("Manifes", "Manifest"), nama: tt("Inward / Outward Manifes BC 1.1", "Inward / Outward Manifest BC 1.1"), ket: "PDF", ikon: "bi-list-columns-reverse", terima: ".pdf" },
    coo: { judul: "COO", nama: "Certificate of Origin", ket: "PDF", ikon: "bi-patch-check", terima: ".pdf" },
    ispm: { judul: "ISPM #15", nama: tt("Draft Sertifikat ISPM #15", "ISPM #15 Certificate Draft"), ket: tt("Word, Excel, atau PDF", "Word, Excel or PDF"), ikon: "bi-box-seam", terima: ".doc,.docx,.xls,.xlsx,.xlsm,.pdf" },
    fumigasi: { judul: tt("Fumigasi", "Fumigation"), nama: tt("Draft Sertifikat Fumigasi", "Fumigation Certificate Draft"), ket: tt("Word, Excel, atau PDF", "Word, Excel or PDF"), ikon: "bi-cloud-haze2", terima: ".doc,.docx,.xls,.xlsx,.xlsm,.pdf" },
    polis: { judul: tt("Polis Asuransi", "Insurance Policy"), nama: tt("Polis / Sertifikat Asuransi Kargo", "Cargo Insurance Policy / Certificate"), ket: "PDF", ikon: "bi-shield-check", terima: ".pdf" },
  }[slot];
}
const cdvNamaSlot = (slot) => (slot === "angkut" ? (cdvKeadaan.dok.angkut ? (cdvAngkutAwb() ? "AWB" : "B/L") : "B/L / AWB") : cdvInfoSlot(slot).judul);

/* Ringkasan isi yang terbaca -- tampil di kotaknya, supaya pengguna
   langsung tahu berkasnya terbaca benar. */
function cdvRingkasSlot(slot) {
  if (slot === "cipl") return cekRingkasCipl();
  const d = cdvKeadaan.dok[slot];
  const f = (d && d.f) || {};
  const v = (x) => (x && x.v != null ? x.v : "");
  const kg = (x) => (x && x.v != null ? `${cdAngkaTeks(x.v)} KG` : "");
  if (slot === "angkut") {
    if (d.jenis === "AWB") return ["AWB", [v(f.mawb), v(f.nomor)].filter(Boolean).join(" / "), f.penerbangan ? f.penerbangan.v.no : "", f.koli ? tt(`${f.koli.v} koli`, `${f.koli.v} pcs`) : "", kg(f.bruto)].filter(Boolean).join(" · ");
    return ["B/L " + v(f.nomor), f.kapal ? cdTampilKapal(f.kapal.v) : "", f.kemasan ? `${f.kemasan.v.jumlah} ${f.kemasan.v.kode || f.kemasan.v.nama || ""}`.trim() : "", kg(f.bruto)].filter(Boolean).join(" · ");
  }
  if (slot === "manifest") return [v(f.arah), v(f.house) || v(f.master), [v(f.sarana), v(f.voyage)].filter(Boolean).join(" "), kg(f.bruto)].filter(Boolean).join(" · ");
  if (slot === "coo") {
    const n = f.barang ? f.barang.v.length : 0;
    return [v(f.form), n ? tt(`${n} barang`, `${n} ${n === 1 ? "item" : "items"}`) : "", f.berangkat ? cdTgl(f.berangkat.v) : ""].filter(Boolean).join(" · ");
  }
  if (CDV_SLOT_BEBAS[slot]) {
    const kemasan = v(f.kemasan) || v(f.jumlah);
    return [v(f.nomor), kemasan && kemasan.jumlah != null ? tt(`${kemasan.jumlah} kemasan`, `${kemasan.jumlah} packages`) : "", kg(f.bruto), f.kontainer ? f.kontainer.v.map((k) => k.no).join(", ") : ""].filter(Boolean).join(" · ");
  }
  if (slot === "polis") return [f.polis ? tt(`Polis ${f.polis.v}`, `Policy ${f.polis.v}`) : "", f.nilai ? `${f.nilai.v.mataUang || ""} ${cdAngkaTeks(f.nilai.v.jumlah, 2)}`.trim() : "", v(f.penanggung)].filter(Boolean).join(" · ");
  return "";
}

function cdvSlotHtml(slot, peran) {
  const info = cdvInfoSlot(slot);
  const nama = (slot === "cipl" ? cekKeadaan.berkasCipl : [cdvKeadaan.berkas[slot]]).filter(Boolean).map((x) => x.name);
  const galat = cdvGalat(slot);
  const membaca = cdvMembaca(slot);
  const ada = nama.length > 0;
  const ket = galat || (ada ? (membaca ? tt("Membaca…", "Reading…") : cdvAda(slot) ? cdvRingkasSlot(slot) : "") : info.ket);
  const ikon = galat ? "bi-exclamation-octagon-fill" : ada && !membaca ? "bi-check-circle-fill" : info.ikon;
  const label = { acuan: tt("Acuan", "Reference"), diperiksa: tt("Diperiksa", "Checked"), pelengkap: tt("Pelengkap", "Supplement") }[peran];
  const judul = slot === "angkut" ? cdvNamaSlot("angkut") : info.judul;
  return `<div class="cdv-slot cdv-slot--${peran}">
      <span class="cdv-peran">${escapeHtml(label)}${peran === "pelengkap" ? ` <small>${escapeHtml(tt("Opsional", "Optional"))}</small>` : ""}</span>
      <label class="cek-drop${ada && !galat ? " has-file" : ""}${galat ? " has-galat" : ""}" data-cdv-slot="${slot}">
        <input type="file" class="visually-hidden" accept="${info.terima}" data-cdv-input="${slot}" multiple />
        <i class="bi ${ikon} cek-drop-ikon" aria-hidden="true"></i>
        <span class="cek-drop-teks">
          <span class="cek-drop-judul">${escapeHtml(judul)}</span>
          <span class="cek-drop-nama" data-tanpa-judul>${escapeHtml(ada ? nama.join(" + ") : info.nama)}</span>
          <span class="cek-drop-ket">${escapeHtml(ket)}</span>
        </span>
      </label>
      ${ada ? `<button type="button" class="cdv-slot-lepas" data-cdv-lepas="${slot}" title="${escapeAttr(tt("Lepas berkas", "Remove file"))}" aria-label="${escapeAttr(tt(`Lepas berkas ${judul}`, `Remove the ${judul} file`))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>` : ""}
    </div>`;
}

/* ---------------- menerima & membaca berkas ---------------- */

/* Berkas dari kotak dokumen. `kotak` = kotak tempat dilepas (atau "" dari
   seretan ke seluruh panel). */
async function cdvTerimaBerkas(daftar, kotak) {
  const files = Array.from(daftar || []).filter(Boolean);
  if (!files.length) return;
  const jenis = await Promise.all(files.map(cekJenisBerkas));
  const diterima = (f) => kotak && cdvInfoSlot(kotak).terima.split(",").some((x) => f.name.toLowerCase().endsWith(x));
  const cipl = [];
  const draft = [];
  const perKotak = {};
  files.forEach((f, i) => {
    let j = jenis[i];
    /* Tidak dikenali dari isinya: ikut kotak tempat ia dilepas, asal kotak itu
       memang bisa membacanya. Word & Excel hanya di kotak ISPM & Fumigasi. */
    if (!j && (!diterima(f) || (j === "" && !CDV_SLOT_BEBAS[kotak]))) {
      showToast(tt(`${f.name} tidak dikenali sebagai CIPL, draft PIB/PEB, atau dokumen pengiriman, jadi dilewati.`, `${f.name} was not recognised as a CIPL, PIB/PEB draft or shipping document, so it was skipped.`), "warning");
      return;
    }
    if (!j) {
      j = kotak;
      if (kotak !== "cipl") showToast(tt(`Jenis ${f.name} tidak dikenali dari isinya, jadi dianggap ${cdvNamaSlotJenis(kotak)} sesuai kotaknya.`, `The type of ${f.name} was not recognised from its content, so it is treated as the ${cdvNamaSlotJenis(kotak)} of that box.`), "warning");
    } else if (kotak && j !== kotak) {
      showToast(tt(`${f.name} adalah ${cdvNamaSlotJenis(j)}, jadi dimasukkan ke kotak ${cdvNamaSlotJenis(j)}${cdvTabSlot(j) && cdvTabSlot(j) !== cdvKeadaan.tab ? ` di ${cdvJudulCek(cdvTabSlot(j))}` : ""}.`, `${f.name} is a ${cdvNamaSlotJenis(j)}, so it went into the ${cdvNamaSlotJenis(j)} box${cdvTabSlot(j) && cdvTabSlot(j) !== cdvKeadaan.tab ? ` of the ${cdvJudulCek(cdvTabSlot(j))}` : ""}.`), "info");
    }
    if (j === "cipl") cipl.push(f);
    else if (j === "draft") draft.push(f);
    else (perKotak[j] = perKotak[j] || []).push(f);
  });
  // Satu berkas per kotak: dua B/L (atau dua manifes, ...) sekaligus = yang terakhir dipakai
  Object.entries(perKotak).forEach(([slot, daftarKotak]) => {
    const pakai = daftarKotak[daftarKotak.length - 1];
    if (daftarKotak.length > 1) showToast(tt(`Satu ${cdvNamaSlotJenis(slot)} saja yang diperiksa: ${pakai.name}.`, `Only one ${cdvNamaSlotJenis(slot)} is checked: ${pakai.name}.`), "warning");
    cdvPasang(slot, pakai);
  });
  // CIPL & draft PIB/PEB dibaca checker-view.js
  if (draft.length) showToast(tt(`Draft PIB/PEB ${draft[draft.length - 1].name} dimasukkan ke ${cdvJudulCek("pabean")}.`, `The PIB/PEB draft ${draft[draft.length - 1].name} was added to the ${cdvJudulCek("pabean")}.`), "info");
  if (cipl.length || draft.length) await cekTerimaBerkas(cipl.concat(draft), cipl.length ? "cipl" : "draft");
  cdvGambar();
}

/* Dari Cek PIB/PEB: berkas yang ternyata B/L, manifes, COO, ISPM, ... */
function cdvTerimaDariLain(daftar) {
  daftar.forEach(({ f, jenis }) => {
    if (!CDV_SLOT_DOK.includes(jenis)) return;
    cdvPasang(jenis, f);
    showToast(tt(`${f.name} adalah ${cdvNamaSlotJenis(jenis)}, jadi dimasukkan ke ${cdvJudulCek(cdvTabSlot(jenis))}.`, `${f.name} is a ${cdvNamaSlotJenis(jenis)}, so it was added to the ${cdvJudulCek(cdvTabSlot(jenis))}.`), "info");
  });
  cdvGambar();
}

const cdvNamaSlotJenis = (slot) => ({ cipl: "CIPL", draft: tt("draft PIB/PEB", "PIB/PEB draft"), angkut: "B/L / AWB", manifest: tt("manifes", "manifest"), coo: "COO", ispm: tt("sertifikat ISPM", "ISPM certificate"), fumigasi: tt("sertifikat fumigasi", "fumigation certificate"), polis: tt("polis asuransi", "insurance policy") })[slot] || slot;
// Pemeriksaan yang memeriksa kotak ini ("" untuk CIPL: acuan bersama)
const cdvTabSlot = (slot) => (slot === "draft" ? "pabean" : CDV_DOKUMEN.find((k) => CDV_CEK[k].diperiksa === slot) || "");
const cdvJudulCek = (tab) => (CDV_CEK[tab].judul ? tt(...CDV_CEK[tab].judul) : tt("Cek PIB/PEB", "PIB/PEB Check"));

function cdvPasang(slot, f) {
  if (!CDV_SLOT_DOK.includes(slot)) return;
  const k = cdvKeadaan;
  // Berkas lain di kotak yang sama: koreksi pemeriksaannya tidak berlaku lagi
  if (k.berkas[slot] !== f) {
    if (slot === "angkut") Object.keys(k.koreksi).forEach((v) => (k.koreksi[v] = {}));
    else k.koreksi[cdvTabSlot(slot)] = {};
  }
  k.berkas[slot] = f;
  cdvBaca(slot);
}

async function cdvBaca(slot) {
  const k = cdvKeadaan;
  const f = k.berkas[slot];
  const nomor = ++k.bacaKe[slot];
  k.dok[slot] = null;
  k.galat[slot] = "";
  if (!f) return cdvGambar();
  k.membaca[slot] = true;
  cdvGambar();
  let dok;
  let galat = "";
  let lain = ""; // kotak sertifikat satunya, bila keduanya ada di berkas ini
  try {
    const bebas = CDV_SLOT_BEBAS[slot];
    const doc = bebas ? await dfBaca(f) : await dkBacaPdf(f);
    if (doc.kosong) throw new Error(cekPdf(f) ? tt("PDF ini hasil scan, jadi teksnya tidak bisa dibaca. Pakai PDF asli dari pengirimnya.", "This PDF is a scan, so its text can't be read. Use the original PDF from the sender.") : tt("Berkasnya kosong, atau isinya berupa gambar.", "The file is empty, or its content is an image."));
    const j = bebas || dkJenis(doc.teks);
    if (bebas) {
      dok = dfUrai(doc, bebas);
      const isi = dfSertifikat(doc);
      lain = Object.keys(CDV_SLOT_BEBAS).find((x) => x !== slot && isi[CDV_SLOT_BEBAS[x]]);
    } else if (slot === "angkut") {
      // B/L atau AWB: menurut isinya; yang tidak dikenali dicoba keduanya, yang terbaca lebih banyak dipakai
      if (j === "AWB" || j === "BL") dok = dkUrai(doc, j);
      else {
        const isian = (r) => (r ? Object.values(r.f).filter(Boolean).length : 0);
        const [a, b] = [dkUrai(doc, "BL"), dkUrai(doc, "AWB")];
        dok = isian(b) > isian(a) ? b : a;
      }
    } else dok = dkUrai(doc, { manifest: "MANIFEST", coo: "COO", polis: "ASURANSI" }[slot]);
    const terisi = dok ? Object.values(dok.f).filter(Boolean).length : 0;
    if (terisi < 3) throw new Error(tt(`Isinya tidak terbaca sebagai ${cdvNamaSlotJenis(slot)}. Pastikan berkasnya benar.`, `It does not read as a ${cdvNamaSlotJenis(slot)}. Make sure it is the right file.`));
  } catch (e) {
    console.error(e);
    dok = null;
    galat = mesinCatatan(e && e.message) || tt("Berkas tidak terbaca.", "The file could not be read.");
  }
  if (nomor !== k.bacaKe[slot]) return; // sudah ada berkas yang lebih baru
  Object.assign(k.dok, { [slot]: dok });
  k.galat[slot] = galat;
  k.membaca[slot] = false;
  if (lain && k.berkas[lain] !== f) {
    cdvPasang(lain, f);
    showToast(tt(`${f.name} juga berisi ${cdvNamaSlotJenis(lain)}, jadi dimasukkan ke ${cdvJudulCek(cdvTabSlot(lain))}.`, `${f.name} also contains a ${cdvNamaSlotJenis(lain)}, so it was added to the ${cdvJudulCek(cdvTabSlot(lain))}.`), "info");
  }
  cdvDokumenBerubah(slot);
  cdvGambar();
}

/* Dokumen berganti (dibaca / dilepas): jadwal terkait dicari lagi dengan
   nomor yang tertulis di dalamnya (cek-jadwal.js). B/L-AWB juga mengisi kotak
   "B/L-AWB pembanding" Cek PIB/PEB (yang tidak diketik sendiri; jadwal
   terkait tetap didahulukan), dan PIB/PEB dihitung ulang bila draft-nya ada. */
function cdvDokumenBerubah(slot) {
  const lama = cekJadwalId("pabean");
  cekCariJadwal();
  const jadwalBaru = cekJadwalId("pabean") !== lama;
  if (slot === "angkut" || jadwalBaru) cekIsiBl();
  cekGambarJadwal();
  if (cekKeadaan.decl && (slot === "angkut" || jadwalBaru)) cekJalankan();
}
/* CIPL berganti (dibaca / dilepas): koreksi baris yang bersumber CIPL tidak
   lagi bisa dipercaya -- semua pemeriksaan memakai CIPL, jadi dibuang. */
function cdvCiplBerubah() {
  const k = cdvKeadaan;
  CDV_DOKUMEN.forEach((v) => (k.koreksi[v] = {}));
  k.ubah = "";
  cdvGambar();
}

function cdvLepas(slot) {
  if (slot === "cipl") {
    cekKeadaan.berkasCipl = [];
    return void cekProses();
  }
  const k = cdvKeadaan;
  k.berkas[slot] = null;
  k.dok[slot] = null;
  k.galat[slot] = "";
  k.membaca[slot] = false;
  k.bacaKe[slot]++;
  if (slot === "angkut") Object.keys(k.koreksi).forEach((v) => (k.koreksi[v] = {}));
  else k.koreksi[cdvTabSlot(slot)] = {};
  k.ubah = "";
  cdvDokumenBerubah(slot);
  cdvGambar();
}

/* Mulai ulang: semua dokumen dilepas, koreksi & pilihan jadwalnya dibuang.
   CIPL, draft PIB/PEB & jadwal yang dipilih di sana tidak disentuh. */
function cdvMulaiUlang() {
  const k = cdvKeadaan;
  if (cekTaut.pilihan && cekTaut.pilihan.tab !== "pabean") cekTaut.pilihan = null;
  CDV_SLOT_DOK.forEach((slot) => {
    k.berkas[slot] = null;
    k.dok[slot] = null;
    k.galat[slot] = "";
    k.membaca[slot] = false;
    k.bacaKe[slot]++;
  });
  Object.keys(k.koreksi).forEach((v) => (k.koreksi[v] = {}));
  Object.keys(k.saring).forEach((v) => (k.saring[v] = "semua"));
  k.ubah = "";
  k.buka = {};
  cdvDokumenBerubah("angkut");
  cdvGambar();
}

/* ---------------- pemeriksaan ---------------- */

function cdvSiap(tab) {
  const T = CDV_CEK[tab];
  if (!cdvAda(T.diperiksa)) return false;
  // Jadwal terkait cukup sebagai acuan bila dokumen acuannya belum dimuat
  if (cekJadwal(tab)) return true;
  const ada = T.acuan.filter(cdvAda).length;
  return T.cukupSatuAcuan ? ada > 0 : ada === T.acuan.length;
}

function cdvHitung(tab) {
  if (!cdvSiap(tab)) return null;
  const k = cdvKeadaan;
  // Jadwal terkait: mengisi isian acuan yang kosong / menggantikan acuan yang belum dimuat
  const ctx = Object.assign({ cipl: cekKeadaan.cipl, ciplDetail: cdvDetailCipl(), koreksi: k.koreksi[tab], jadwal: cekJadwal(tab) }, k.dok);
  try {
    return CDV_CEK[tab].hitung(ctx);
  } catch (e) {
    console.error(e);
    return { galat: (e && e.message) || String(e) };
  }
}

/* Kalimat keadaan di bawah kotak berkas */
function cdvStatus(tab) {
  const T = CDV_CEK[tab];
  const semua = [T.diperiksa].concat(T.acuan, T.pelengkap);
  if (semua.some(cdvMembaca)) return { teks: tt("Membaca berkas…", "Reading files…"), kelas: "" };
  const gagal = semua.filter(cdvGalat);
  if (gagal.length) return { teks: tt(`${gagal.map(cdvNamaSlot).join(" & ")} belum terbaca. Lihat keterangan di kotaknya.`, `${gagal.map(cdvNamaSlot).join(" & ")} could not be read. See the note in its box.`), kelas: "is-galat" };
  if (!cdvAda(T.diperiksa)) {
    return { teks: tt(`Pilih ${cdvNamaSlotJenis(T.diperiksa)} yang diperiksa.`, `Choose the ${cdvNamaSlotJenis(T.diperiksa)} to check.`), kelas: "" };
  }
  const kurang = T.acuan.filter((s) => !cdvAda(s));
  if (!cdvSiap(tab)) return { teks: tt(`Tambahkan ${kurang.map(cdvNamaSlot).join(" & ")} sebagai acuan, atau pilih jadwal terkait.`, `Add the ${kurang.map(cdvNamaSlot).join(" & ")} as a reference, or choose the linked schedule.`), kelas: "" };
  const jadwal = cekJadwal(tab);
  if (kurang.length && jadwal && (!T.cukupSatuAcuan || kurang.length === T.acuan.length)) return { teks: tt(`Diperiksa tanpa ${kurang.map(cdvNamaSlot).join(" & ")}. Acuannya jadwal terkait (${cdvNamaJadwal(jadwal)}).`, `Checked without the ${kurang.map(cdvNamaSlot).join(" & ")}. The linked schedule (${cdvNamaJadwal(jadwal)}) is the reference.`), kelas: "is-siap" };
  if (kurang.length) return { teks: tt(`Diperiksa tanpa ${kurang.map(cdvNamaSlot).join(" & ")}. Data yang hanya ada di sana tampil Tidak Berlaku${jadwal ? ` bila jadwal terkait (${cdvNamaJadwal(jadwal)}) juga tidak mencatatnya` : ""}.`, `Checked without the ${kurang.map(cdvNamaSlot).join(" & ")}. Data found only there shows N/A${jadwal ? ` unless the linked schedule (${cdvNamaJadwal(jadwal)}) records them` : ""}.`), kelas: "is-siap" };
  if (jadwal) return { teks: tt(`Pemeriksaan selesai. Data yang tidak ada di dokumen acuan diambil dari jadwal terkait (${cdvNamaJadwal(jadwal)}).`, `Check complete. Data missing from the reference documents comes from the linked schedule (${cdvNamaJadwal(jadwal)}).`), kelas: "is-siap" };
  return { teks: tt("Pemeriksaan selesai.", "Check complete."), kelas: "is-siap" };
}

/* ---------------- menu pemeriksaan ---------------- */

function cdvPilihTab(tab, fokus) {
  if (!CDV_CEK[tab]) return;
  cdvKeadaan.tab = tab;
  cdvKeadaan.ubah = "";
  cekTaut.terbuka = false;
  try {
    localStorage.setItem("cek.tab", tab);
  } catch (e) {
    /* tidak tersimpan: berlaku sampai halaman ditutup */
  }
  // Di ponsel daftarnya tertutup lagi sesudah memilih: fokusnya ke tombol pembukanya
  const tujuan = $("#cekMenu").classList.contains("is-terbuka") ? "#cekMenuBuka" : `#cekMenu-${tab}`;
  cdvBukaMenu(false);
  cekGambarJadwal(); // tiap pemeriksaan mencari jadwalnya sendiri
  cdvGambar();
  if (fokus) $(tujuan).focus();
}

/* Hasil sebuah pemeriksaan untuk menunya: { kelas, teks }, atau null bila
   dokumennya belum dimuat (menunya menulis keterangannya). */
function cdvTandaCek(tab) {
  const tanda = (beda, periksa) =>
    beda ? { kelas: "is-beda", teks: tt(`${beda} Tidak Cocok`, `${beda} Mismatch`) } : periksa ? { kelas: "is-konfirmasi", teks: tt(`${periksa} Perlu Dicek`, `${periksa} To Review`) } : { kelas: "is-cocok", teks: tt("Cocok", "Match") };
  if (tab === "pabean") {
    const res = cekKeadaan.hasil;
    return res && res.summary ? tanda(res.summary.mismatches, 0) : null;
  }
  const slot = CDV_CEK[tab].diperiksa;
  if (cdvKeadaan.membaca[slot]) return { kelas: "", teks: tt("Membaca…", "Reading…") };
  if (cdvKeadaan.galat[slot]) return { kelas: "is-beda", teks: tt("Tidak Terbaca", "Unreadable") };
  if (!cdvAda(slot)) return null;
  const r = tab === cdvKeadaan.tab ? cdvKeadaan.hasil[tab] : cdvHitung(tab);
  if (!r || !r.ringkas) return { kelas: "", teks: tt("Perlu Acuan", "Needs a Reference") };
  return tanda(r.ringkas.beda, r.ringkas.kurang + r.ringkas.konfirmasi);
}

/* Menunya: satu kartu per pemeriksaan dalam kelompoknya -- ikon, nama, dan
   keterangan yang berganti jadi hasilnya begitu dokumennya diperiksa. Di
   ponsel hanya pemeriksaan yang dibuka yang tampak (#cekMenuBuka); menekannya
   membuka daftarnya. */
const cdvIsiMenuHtml = (tab) => {
  const { ikon, nama, ket } = CDV_CEK[tab];
  const { kelas, teks } = cdvTandaCek(tab) || { kelas: "", teks: tt(...ket) };
  return `<span class="cek-menu-ikon" aria-hidden="true"><i class="bi ${ikon}"></i></span><span class="cek-menu-teks"><b>${escapeHtml(tt(...nama))}</b><small class="${kelas}">${escapeHtml(teks)}</small></span>`;
};
function cdvGambarMenu() {
  const menu = $("#cekMenu");
  const tab = cdvKeadaan.tab;
  const kelompok = Object.keys(CDV_KELOMPOK).map((k) => [k, Object.keys(CDV_CEK).filter((x) => CDV_CEK[x].kelompok === k)]);
  const fokus = menu.contains(document.activeElement) ? document.activeElement.id : "";
  menu.innerHTML = `<button type="button" class="cek-menu-buka" id="cekMenuBuka" aria-expanded="${menu.classList.contains("is-terbuka")}" aria-controls="cekMenuDaftar">${cdvIsiMenuHtml(tab)}<i class="bi bi-chevron-down cek-menu-panah" aria-hidden="true"></i></button>
    <div class="cek-menu-daftar" id="cekMenuDaftar" role="tablist" aria-label="${escapeAttr(tt("Jenis pemeriksaan", "Check type"))}">${kelompok
      .map(
        ([k, daftar]) => `<div class="cek-menu-grup" role="presentation" style="--n:${daftar.length}">
        <span class="cek-menu-judul" aria-hidden="true">${escapeHtml(tt(...CDV_KELOMPOK[k]))}</span>
        <div class="cek-menu-isi" role="presentation">${daftar
          .map((x) => `<button type="button" class="cek-menu-butir${x === tab ? " active" : ""}" role="tab" id="cekMenu-${x}" data-cek-menu="${x}" aria-selected="${x === tab}" aria-controls="${x === "pabean" ? "cekPanePabean" : "cekPaneDok"}" tabindex="${x === tab ? 0 : -1}">${cdvIsiMenuHtml(x)}</button>`)
          .join("")}</div>
      </div>`,
      )
      .join("")}</div>`;
  if (fokus && $(`#${fokus}`)) $(`#${fokus}`).focus();
  $("#cekPanePabean").hidden = tab !== "pabean";
  const dok = $("#cekPaneDok");
  dok.hidden = tab === "pabean";
  dok.setAttribute("aria-labelledby", `cekMenu-${tab}`);
}
// Ponsel: daftar pemeriksaan dibuka / ditutup
function cdvBukaMenu(buka) {
  $("#cekMenu").classList.toggle("is-terbuka", buka);
  const tombol = $("#cekMenuBuka");
  if (tombol) tombol.setAttribute("aria-expanded", String(buka));
}

/* ---------------- gambar panel ---------------- */

/* Panel "Cara kerja" tiap pemeriksaan -- bertata (13 Des 2026): subjudul + butir,
   bukan paragraf panjang (ckJudul / ckDaftar, ui/cara-kerja.js). Yang
   dibandingkan dikelompokkan: pihak, pengangkutan, kemasan, barang. */
function cdvCaraKerja(tab) {
  const umum = [
    ckJudul(tt("Lima Hasil", "Five Results")),
    ckDaftar([
      tt("<b>Tidak Cocok</b>: berbeda dan perlu dibetulkan.", "<b>Mismatch</b>: different and needs fixing."),
      tt("<b>Belum Lengkap</b>: ada data wajib yang tidak ditulis di dokumen.", "<b>Incomplete</b>: the document leaves out required data."),
      tt("<b>Perlu Konfirmasi</b>: bisa benar, bisa salah. Misalnya ditulis dengan cara lain, salah ketik, atau tanggalnya perkiraan.", "<b>To Confirm</b>: may be right or wrong. For example written differently, a typo, or an estimated date."),
      tt("<b>Cocok</b>: sama.", "<b>Match</b>: the same."),
      tt("<b>Tidak Berlaku</b>: tidak bisa dibandingkan, atau hanya informasi.", "<b>N/A</b>: can't be compared, or information only."),
    ]),
    ckJudul(tt("Asal Nilai", "Where Values Come From")),
    ckDaftar([
      tt("Di bawah tiap nilai tertulis dokumen, kotak, dan halaman asalnya.", "Each value shows the document, box and page it came from."),
      tt("Kalau ada nilai yang salah terbaca, betulkan lewat ikon pensil. Barisnya ditandai Diubah Manual.", "If a value was read wrongly, correct it with the pencil icon. The row is marked Edited Manually."),
      tt("<b>Jadwal terkait</b> terpilih sendiri dari nomor di berkasnya, seperti CIPL, B/L-AWB, Aju, COO, polis, atau segel. Kalau keliru, tekan <b>Ganti</b>.", "The <b>linked schedule</b> is found automatically from the numbers in the files, such as the CIPL, B/L-AWB, Aju, COO, policy or seal. If it is the wrong one, press <b>Change</b>."),
      tt("Jadwal itu mengisi data acuan yang kosong, seperti nomor B/L-AWB, invoice, kapal, ETD, pelabuhan, kemasan, berat, dan barang. Nilainya bertanda “Jadwal · …”. Dokumen yang diperiksa tidak pernah diisi dari jadwal.", "That schedule fills in missing reference data, such as the B/L-AWB number, invoice, vessel, ETD, ports, packages, weights and goods. These values are marked “Schedule · …”. The document being checked is never filled in from the schedule."),
    ]),
    ckJudul(tt("Berkas Bersama", "Shared Files")),
    ckDaftar([
      tt("Seret semua berkas satu kiriman sekaligus. Tiap berkas masuk ke kotaknya sendiri.", "Drag in all files of a shipment at once. Each one goes to its own box."),
      tt("CIPL dan B/L-AWB cukup dimasukkan sekali untuk semua pemeriksaan.", "Add the CIPL and B/L-AWB just once for every check."),
      tt("Berkasnya hanya dibaca di komputer ini, tidak dikirim ke server.", "Files are only read on this computer, not sent to a server."),
    ]),
  ];
  const catatan = (butir) => [ckJudul(tt("Catatan", "Notes")), ckDaftar(butir)];
  // ISPM & Fumigasi: acuannya sama, dan draftnya datang dalam susunan apa pun
  const kayu = {
    pihak: tt("<b>Pihak</b>: nama, alamat, dan TAX ID shipper dan consignee", "<b>Parties</b>: name, address and tax ID of the shipper and consignee"),
    angkut: tt("<b>Pengangkutan</b>: kapal, pelabuhan, nomor kontainer, dan segel", "<b>Transport</b>: vessel, ports, container number and seal"),
    kemasan: tt("<b>Kemasan</b>: jumlah, jenis, berat kotor, berat bersih, dan volume", "<b>Packages</b>: number, type, gross weight, net weight and volume"),
    barang: tt("<b>Barang</b>: HS Code, tiap barang, dan jumlah semuanya", "<b>Goods</b>: HS Code, each item and the total quantity"),
    catatan: [
      tt("Draftnya boleh Word, Excel, atau PDF, dengan susunan apa pun. Datanya dikenali dari labelnya.", "The draft can be Word, Excel or PDF, in any layout. Its data is recognised by the labels."),
      tt("Baris Excel yang disembunyikan dan yang di luar area cetak tidak ikut dibaca.", "Hidden Excel rows and anything outside the print area are not read."),
      tt("Kalau draft ISPM dan Fumigasi sama-sama dimuat, tanggal, dosis, dan lama fumigasinya ikut dibandingkan.", "If both the ISPM and Fumigation drafts are loaded, their fumigation date, dose and exposure are compared too."),
    ],
  };
  const khusus = {
    angkut: [
      ckJudul(tt("Yang Diperiksa: B/L atau AWB dengan CIPL", "What Is Checked: B/L or AWB against the CIPL")),
      ckDaftar([
        tt("<b>Pihak</b>: nama, alamat, TAX ID, dan notify", "<b>Parties</b>: name, address, tax ID and notify"),
        tt("<b>Pengangkutan</b>: kapal atau penerbangan, pelabuhan, tanggal, incoterm, dan freight prepaid / collect", "<b>Carriage</b>: vessel or flight, ports, dates, incoterm and freight prepaid / collect"),
        tt("<b>Kemasan</b>: jumlah, jenis, berat, volume atau ukuran, dan merek kemasan", "<b>Packages</b>: number, type, weight, volume or size, and shipping marks"),
        tt("<b>Barang</b>: HS Code dan tiap barang di CIPL", "<b>Goods</b>: HS Code and every item on the CIPL"),
      ]),
      ...catatan([
        tt("Total berat diambil dari yang tercetak di CIPL.", "The total weight is the one printed on the CIPL."),
        tt("Shipper \"PT A O/B B\" dianggap PT A.", "A shipper written \"PT A O/B B\" counts as PT A."),
      ]),
    ],
    manifest: [
      ckJudul(tt("Yang Diperiksa: Manifes dengan B/L atau AWB", "What Is Checked: Manifest against the B/L or AWB")),
      ckDaftar([
        tt("<b>Dokumen</b>: jenis manifes, nomor, dan tanggal Master dan House", "<b>Documents</b>: manifest type, Master and House numbers and dates"),
        tt("<b>Pengangkutan</b>: kapal atau penerbangan, tanggal, dan pelabuhan", "<b>Transport</b>: vessel or flight, dates and ports"),
        tt("<b>Pihak</b>: nama dan NPWP", "<b>Parties</b>: names and tax IDs"),
        tt("<b>Kemasan</b>: merek, jumlah, jenis, berat kotor, volume, kontainer, dan segel", "<b>Packages</b>: shipping marks, number, type, gross weight, volume, containers and seals"),
        tt("<b>Barang</b>: 4 angka pertama HS Code dan tiap baris uraian", "<b>Goods</b>: the first 4 digits of the HS Code and each description line"),
      ]),
      ...catatan([
        tt("Tambahkan juga CIPL untuk melengkapi TAX ID dan alamat yang tidak ada di B/L.", "Add the CIPL too for the tax IDs and addresses missing from the B/L."),
        tt("Data yang kurang lengkap di manifes udara tampil sebagai <b>Perlu Konfirmasi</b>.", "Data an air manifest leaves incomplete shows as <b>To Confirm</b>."),
      ]),
    ],
    coo: [
      ckJudul(tt("Yang Diperiksa: COO dengan B/L-AWB dan CIPL", "What Is Checked: COO against the B/L-AWB and CIPL")),
      ckDaftar([
        tt("<b>Invoice</b>: nomor dan tanggal (kotak 10)", "<b>Invoice</b>: number and date (box 10)"),
        tt("<b>Pihak</b>: eksportir, consignee, dan Third Country Invoicing (kotak 13)", "<b>Parties</b>: exporter, consignee and Third Country Invoicing (box 13)"),
        tt("<b>Pengangkutan</b>: tanggal berangkat, kapal, pelabuhan bongkar, serta negara asal dan tujuan", "<b>Transport</b>: departure date, vessel, port of discharge, and countries of origin and destination"),
        tt("<b>Kemasan</b>: jumlah dan total berat kotor", "<b>Packages</b>: number and total gross weight"),
        tt("<b>Barang</b>: uraian, jumlah, HS Code, dan berat kotor tiap barang, sesuai urutan di CIPL", "<b>Goods</b>: description, quantity, HS Code and gross weight of each item, in the CIPL's order"),
      ]),
    ],
    ispm: [
      ckJudul(tt("Yang Diperiksa: ISPM #15 dengan B/L-AWB dan CIPL", "What Is Checked: ISPM #15 against the B/L-AWB and CIPL")),
      ckDaftar([
        kayu.pihak,
        kayu.angkut,
        kayu.kemasan,
        tt("<b>Perlakuan</b>: tanggal, dosis, lama, dan tanda IPPC, menurut standar ISPM 15", "<b>Treatment</b>: date, dose, exposure and IPPC mark, against the ISPM 15 standard"),
        kayu.barang,
      ]),
      ...catatan(kayu.catatan),
    ],
    fumigasi: [
      ckJudul(tt("Yang Diperiksa: Sertifikat Fumigasi dengan B/L-AWB dan CIPL", "What Is Checked: Fumigation Certificate against the B/L-AWB and CIPL")),
      ckDaftar([
        tt("<b>Dokumen</b>: nomor sertifikat di tiap halaman, dan tanggalnya", "<b>Documents</b>: the certificate number on every page, and the date"),
        kayu.pihak,
        kayu.angkut,
        kayu.kemasan,
        tt("<b>Perlakuan</b>: tanggal, dosis, lama, suhu, sisa gas, dan pilihan yang dicentang", "<b>Treatment</b>: date, dose, exposure, temperature, remaining gas and the ticked options"),
        kayu.barang,
      ]),
      ...catatan(kayu.catatan),
    ],
    asuransi: [
      ckJudul(tt("Yang Diperiksa: Polis dengan B/L-AWB dan CIPL", "What Is Checked: Policy against the B/L-AWB and CIPL")),
      ckDaftar([
        tt("<b>Nomor</b>: invoice dan B/L", "<b>Numbers</b>: invoice and B/L"),
        tt("<b>Tertanggung</b>: untuk incoterm CIF / CIP harus penjualnya", "<b>Assured</b>: for incoterm CIF / CIP it must be the seller"),
        tt("<b>Nilai</b>: mata uang, dan pertanggungan 110% dari nilai invoice", "<b>Value</b>: currency, and cover of 110% of the invoice value"),
        tt("<b>Pengangkutan</b>: kapal, tanggal berangkat, dan rutenya", "<b>Transport</b>: vessel, sailing date and route"),
        tt("<b>Kemasan dan barang</b>: jumlah, berat, volume, HS Code, dan nama barang", "<b>Packages and goods</b>: number, weight, volume, HS Code and item names"),
      ]),
    ],
  }[tab];
  return caraKerjaHtml(khusus.concat(umum));
}

function cdvAlurHtml(tab) {
  const T = CDV_CEK[tab];
  const acuan = T.acuan.map((s) => cdvSlotHtml(s, "acuan")).join("");
  const pelengkap = T.pelengkap.map((s) => cdvSlotHtml(s, "pelengkap")).join("");
  return `<div class="cdv-alur cdv-alur--${T.acuan.length + T.pelengkap.length}">
      <div class="cdv-alur-acuan">${acuan}${pelengkap}</div>
      <span class="cdv-panah" aria-hidden="true"><i class="bi bi-arrow-right"></i></span>
      <div class="cdv-alur-diperiksa">${cdvSlotHtml(T.diperiksa, "diperiksa")}</div>
    </div>`;
}

function cdvGambar() {
  if (!cdvAktif()) {
    cdvGambarMenu();
    return cekTaruhJadwal($("#cekPanePabean"));
  }
  const pane = $("#cekPaneDok");
  const tab = cdvKeadaan.tab;
  const res = cdvHitung(tab);
  cdvKeadaan.hasil[tab] = res && !res.galat ? res : null;
  cdvGambarMenu(); // tanda pemeriksaan yang dibuka memakai hasil yang baru dihitung
  const st = cdvStatus(tab);
  // Nilai yang sedang diketik di baris koreksi tidak hilang bila panel digambar ulang (berkas lain selesai dibaca)
  const ketikan = {};
  $$("[data-cdv-ubah-isi]", pane).forEach((el) => (ketikan[el.dataset.cdvUbahIsi] = el.value));
  // Tanda grup yang dibuka / ditutup pengguna dibawa ke gambar baru
  const fokus = document.activeElement && pane.contains(document.activeElement) ? document.activeElement.getAttribute("data-cdv-ubah-isi") : null;
  const isi = `
    <section class="panel cek-berkas cdv-berkas">
      <div class="panel-head">
        <h2><svg class="ic" aria-hidden="true" focusable="false"><use href="#ik-cek"></use></svg><span>${escapeHtml(cdvJudulCek(tab))}</span>${cdvCaraKerja(tab)}</h2>
        <button type="button" class="btn btn-form-cancel mst-tombol" data-cdv-reset title="${escapeAttr(tt("Kosongkan semua dokumen selain CIPL dan draft PIB/PEB", "Clear every document except the CIPL and PIB/PEB draft"))}">
          <i class="bi bi-arrow-counterclockwise"></i> <span>${escapeHtml(tt("Mulai ulang", "Start over"))}</span>
        </button>
      </div>
      <div class="panel-body">
        ${cdvAlurHtml(tab)}
        <div data-cek-jadwal-tempat></div>
        <div class="cek-aksi"><div class="cek-status ${st.kelas}" role="status" aria-live="polite"><span class="cek-status-titik" aria-hidden="true"></span><span>${escapeHtml(st.teks)}</span></div></div>
      </div>
    </section>
    ${res && res.galat ? `<section class="panel cdv-galat"><div class="panel-body"><i class="bi bi-exclamation-octagon"></i> ${escapeHtml(tt(`Gagal memeriksa: ${res.galat}`, `The check failed: ${res.galat}`))}</div></section>` : ""}
    ${res && !res.galat ? cdvHasilHtml(tab, res) : ""}`;
  cekTaruhJadwal(pane, () => (pane.innerHTML = isi));
  if (cdvKeadaan.ubah) {
    $$("[data-cdv-ubah-isi]", pane).forEach((el) => {
      if (ketikan[el.dataset.cdvUbahIsi] != null) el.value = ketikan[el.dataset.cdvUbahIsi];
    });
    const el = pane.querySelector(`[data-cdv-ubah-isi="${fokus || "kanan"}"]`) || pane.querySelector("[data-cdv-ubah-isi]");
    if (el && (fokus || !layarSentuh())) el.focus();
  }
  if (cdvKeadaan.sorot) {
    const kunci = String(cdvKeadaan.sorot).replace(/["\\]/g, "\\$&");
    const baris = pane.querySelector(`tr[data-cdv-kunci="${kunci}"]`);
    cdvKeadaan.sorot = "";
    if (baris) {
      baris.scrollIntoView({ block: "center", behavior: "smooth" });
      baris.classList.add("cdv-disorot");
    }
  }
}

/* ---------------- hasil ---------------- */

const CDV_SARING = ["beda", "kurang", "konfirmasi", "semua", "cocok", "na"];
const cdvLabelSaring = (st) => (st === "semua" ? tt("Semua", "All") : cdLabelStatus(st));
const cdvKelasStatus = (st) => ({ cocok: "cek-st--sama", beda: "cek-st--beda", konfirmasi: "cdv-st--konfirmasi", kurang: "cdv-st--kurang", na: "cdv-st--na" })[st] || "cdv-st--na";
const cdvStatusHtml = (st) => `<span class="cek-st ${cdvKelasStatus(st)}">${escapeHtml(cdLabelStatus(st))}</span>`;
/* Nama acuan sebuah bagian. Bagian yang acuannya bukan dokumen acuannya
   (res.acuanSeksi): sertifikat satunya, atau standarnya ("" = "Acuan" saja). */
const cdvNamaAcuan = (res, seksi) => (res.acuanSeksi && seksi in res.acuanSeksi ? res.acuanSeksi[seksi] : res.namaAcuan);
const cdvKiriLabel = (res, seksi) => [tt("Acuan", "Reference"), cdvNamaAcuan(res, seksi)].filter(Boolean).join(" · ");

function cdvVonisTeks(res) {
  const s = res.ringkas;
  const dok = res.namaDok;
  const bagian = [];
  if (s.beda) bagian.push(tt(`${s.beda} tidak cocok`, `${s.beda} ${s.beda === 1 ? "mismatch" : "mismatches"}`));
  if (s.kurang) bagian.push(tt(`${s.kurang} belum lengkap`, `${s.kurang} incomplete`));
  if (s.konfirmasi) bagian.push(tt(`${s.konfirmasi} perlu dikonfirmasi`, `${s.konfirmasi} to confirm`));
  // Manifes diajukan ke Bea Cukai; B/L, AWB, COO & polis diterbitkan
  const ajukan = res === cdvKeadaan.hasil.manifest;
  const kapan = ajukan ? tt("diajukan", "submitted") : tt("diterbitkan", "issued");
  if (s.beda) return tt(`Betulkan draft ${dok} sebelum ${kapan}. Yang berbeda: ${bagian.join(", ")}, dibandingkan dengan ${res.namaAcuan}.`, `Fix the draft ${dok} before it is ${kapan}. What differs: ${bagian.join(", ")}, compared with the ${res.namaAcuan}.`);
  if (bagian.length) return tt(`Tidak ada yang berbeda. ${bagian.join(", ")}, jadi periksa dulu sebelum ${dok} ${kapan}.`, `Nothing differs. ${bagian.join(", ")}, so review it before the ${dok} is ${kapan}.`);
  return tt(`Semua data yang bisa dibandingkan cocok dengan ${res.namaAcuan}.`, `All data that can be compared matches the ${res.namaAcuan}.`);
}

/* Bagian = seksi; barang COO = satu bagian per barang (grup BARANG-n) */
function cdvKelompok(rows) {
  const per = new Map();
  rows.forEach((x) => {
    const g = x.grup || x.seksi;
    if (!per.has(g)) per.set(g, []);
    per.get(g).push(x);
  });
  const urutan = (g) => {
    const s = g.startsWith("BARANG-") ? "BARANG" : g;
    const i = CD_SEKSI.indexOf(s);
    return (i < 0 ? 99 : i) * 1000 + (g.startsWith("BARANG-") ? Number(g.slice(7)) || 0 : 0);
  };
  return [...per.keys()].sort((a, b) => urutan(a) - urutan(b)).map((g) => ({ grup: g, rows: per.get(g) }));
}

function cdvJudulGrup(res, grup, rows) {
  if (!grup.startsWith("BARANG-")) return { judul: cdLabelSeksi(grup), sub: "" };
  const no = grup.slice(7);
  const uraian = rows.find((x) => /-uraian$/.test(x.kunci));
  return { judul: tt(`Barang ${no}`, `Item ${no}`), sub: uraian ? uraian.kanan.v || uraian.kiri.v : "" };
}

function cdvHasilHtml(tab, res) {
  const k = cdvKeadaan;
  const s = res.ringkas;
  const v = { beda: ["cek-vonis--gagal", "bi-x-lg"], konfirmasi: ["cek-vonis--tinjau", "bi-exclamation-lg"], cocok: ["cek-vonis--lulus", "bi-check-lg"] }[s.vonis];
  const judul = s.beda ? `${s.beda} ${cdLabelStatus("beda")}` : s.kurang ? `${s.kurang} ${cdLabelStatus("kurang")}` : s.konfirmasi ? `${s.konfirmasi} ${cdLabelStatus("konfirmasi")}` : cdLabelStatus("cocok");
  const meta = [];
  const mataMeta = (ikon, nama, sub) => `<span class="cek-meta-item"><i class="bi ${ikon}" aria-hidden="true"></i><span><b data-tanpa-judul>${escapeHtml(nama)}</b>${sub ? `<small>${escapeHtml(sub)}</small>` : ""}</span></span>`;
  const T = CDV_CEK[tab];
  [T.diperiksa].concat(T.acuan, T.pelengkap).forEach((slot) => {
    if (!cdvAda(slot)) return;
    const nama = slot === "cipl" ? cekKeadaan.berkasCipl.map((x) => x.name).join(" + ") : (k.berkas[slot] || {}).name || "";
    meta.push(mataMeta(cdvInfoSlot(slot).ikon, nama, cdvRingkasSlot(slot)));
  });
  const angka = ["beda", "kurang", "konfirmasi", "cocok", "na"]
    .map((st) => `<div class="cdv-angka--${st}${s[st] ? "" : " is-nol"}"><b>${s[st]}</b><span>${escapeHtml(cdLabelStatus(st))}</span></div>`)
    .join("");

  // Temuan teratas: yang harus dibetulkan dulu, langsung bisa dilompati
  const temuan = res.rows.filter((x) => ["beda", "kurang", "konfirmasi"].includes(x.status)).sort((a, b) => CD_URUT_STATUS.indexOf(a.status) - CD_URUT_STATUS.indexOf(b.status));
  const MAKS = 8;
  const temuanHtml = temuan.length
    ? `<div class="cdv-temuan">
        <div class="cdv-temuan-judul">${escapeHtml(tt("Perlu Ditindaklanjuti", "Needs Attention"))}</div>
        ${temuan
          .slice(0, MAKS)
          .map(
            (x) => `<button type="button" class="cdv-temuan-baris" data-cdv-lompat="${escapeAttr(x.kunci)}">
              ${cdvStatusHtml(x.status)}<span class="cdv-temuan-isian">${escapeHtml(x.label)}</span>
              <span class="cdv-temuan-nilai" data-tanpa-judul>${escapeHtml(cdvRingkasNilai(x))}</span>
            </button>`,
          )
          .join("")}
        ${temuan.length > MAKS ? `<button type="button" class="cdv-temuan-lagi" data-cdv-saring="semua">${escapeHtml(tt(`+${temuan.length - MAKS} lainnya`, `+${temuan.length - MAKS} more`))}</button>` : ""}
      </div>`
    : "";

  // Peta bagian
  const perSeksi = new Map();
  res.rows.forEach((x) => {
    if (!perSeksi.has(x.seksi)) perSeksi.set(x.seksi, []);
    perSeksi.get(x.seksi).push(x);
  });
  const peta = CD_SEKSI.filter((sk) => perSeksi.has(sk))
    .map((sk) => {
      const rows = perSeksi.get(sk);
      const n = (st) => rows.filter((x) => x.status === st).length;
      const total = rows.length || 1;
      const ruas = (st, kelas) => (n(st) ? `<span class="${kelas}" style="width:${(n(st) / total) * 100}%"></span>` : "");
      const teks = [];
      if (n("cocok")) teks.push(tt(`${n("cocok")} cocok`, `${n("cocok")} match`));
      ["beda", "kurang", "konfirmasi"].forEach((st) => n(st) && teks.push(`${n(st)} ${cdLabelStatus(st).toLowerCase()}`));
      if (!teks.length) teks.push(sk === "INFO" ? tt(`${rows.length} informasi`, `${rows.length} info`) : `${n("na")} ${cdLabelStatus("na").toLowerCase()}`);
      return `<button type="button" class="cek-bagian-baris${n("beda") ? " has-beda" : n("kurang") || n("konfirmasi") ? " has-konfirmasi" : ""}" data-cdv-bagian="${escapeAttr(sk)}">
          <span class="cek-bagian-nama">${escapeHtml(cdLabelSeksi(sk))}</span>
          <span class="cek-batang" role="img" aria-label="${escapeAttr(cdLabelSeksi(sk) + ": " + teks.join(", "))}">${ruas("cocok", "is-sama")}${ruas("beda", "is-beda")}${ruas("kurang", "is-kurang")}${ruas("konfirmasi", "is-konfirmasi")}${ruas("na", "is-na")}</span>
          <span class="cek-bagian-angka">${escapeHtml(teks.join(", "))}</span>
        </button>`;
    })
    .join("");

  const saring = k.saring[tab];
  const hitung = (st) => (st === "semua" ? res.rows.length : res.rows.filter((x) => x.status === st).length);
  const seg = CDV_SARING.map((st) => {
    const aktif = st === saring;
    return `<button type="button" class="${aktif ? "active" : ""}${hitung(st) || st === "semua" ? "" : " is-nol"}" data-cdv-saring="${st}" data-st="${st}" aria-pressed="${aktif}">${escapeHtml(cdvLabelSaring(st))} <b>${hitung(st)}</b></button>`;
  }).join("");

  const tampil = saring === "semua" ? res.rows : res.rows.filter((x) => x.status === saring);
  const grup = cdvKelompok(tampil);
  const kanan = res.namaDok;
  const daftar = grup.length
    ? grup
        .map(({ grup: g, rows }) => {
          const { judul: jg, sub } = cdvJudulGrup(res, g, rows);
          const kiri = cdvKiriLabel(res, rows[0].seksi);
          const masalah = rows.some((x) => ["beda", "kurang", "konfirmasi"].includes(x.status));
          const kunciBuka = `${tab}|${g}`;
          // Tersaring = semua terbuka; grup baris yang sedang dikoreksi / disorot terbuka; selebihnya pilihan pengguna, atau terbuka bila ada temuan
          const buka = saring !== "semua" || rows.some((x) => x.kunci === k.ubah || x.kunci === k.sorot) ? true : k.buka[kunciBuka] != null ? k.buka[kunciBuka] : masalah;
          const n = (st) => rows.filter((x) => x.status === st).length;
          const pil = [`<span class="cek-pil">${escapeHtml(tt(`${rows.length} baris`, `${rows.length} ${rows.length === 1 ? "row" : "rows"}`))}</span>`]
            .concat(["beda", "kurang", "konfirmasi", "cocok"].filter((st) => n(st)).map((st) => `<span class="cek-st ${cdvKelasStatus(st)}">${n(st)} ${escapeHtml(cdLabelStatus(st))}</span>`))
            .join("");
          return `<details class="cek-grup${n("beda") ? " has-beda" : masalah ? " has-konfirmasi" : ""}" data-cdv-grup="${escapeAttr(g)}"${buka ? " open" : ""}>
            <summary><span class="cek-grup-judul"><b>${escapeHtml(jg)}</b>${sub ? `<small data-tanpa-judul>${escapeHtml(sub)}</small>` : ""}</span><span class="cek-grup-pil">${pil}</span></summary>
            <div class="cek-tabel-wrap"><table class="cek-tabel cdv-tabel">
              <thead><tr><th class="cek-kol-isian">${escapeHtml(tt("Isian", "Field"))}</th><th class="cek-kol-nilai">${escapeHtml(kiri)}</th><th class="cek-kol-nilai">${escapeHtml(kanan)}</th><th class="cek-kol-hasil">${escapeHtml(tt("Hasil", "Result"))}</th></tr></thead>
              <tbody>${rows.map((x) => cdvBarisHtml(x, kiri, kanan)).join("")}</tbody>
            </table></div>
          </details>`;
        })
        .join("")
    : `<div class="panel-empty"><i class="bi bi-check2-all"></i> ${escapeHtml(saring === "beda" ? tt("Tidak ada isian yang tidak cocok.", "No mismatched fields.") : tt("Tidak ada baris dengan hasil ini.", "No rows with this result."))}</div>`;

  return `<section class="panel cek-hasil cdv-hasil" aria-live="polite">
      <div class="cek-vonis ${v[0]}">
        <div class="cek-vonis-ikon" aria-hidden="true"><i class="bi ${v[1]}"></i></div>
        <div class="cek-vonis-isi">
          <div class="cek-vonis-judul"><b>${escapeHtml(judul)}</b><span class="cek-jenis">${escapeHtml(`${res.namaDok} ← ${res.namaAcuan}`)}</span></div>
          <p>${escapeHtml(cdvVonisTeks(res))} ${escapeHtml(tt(`${s.total} isian diperiksa.`, `${s.total} fields checked.`))}</p>
          <div class="cek-meta">${meta.join("")}</div>
        </div>
        <div class="cek-angka cdv-angka">${angka}</div>
      </div>
      ${temuanHtml}
      <div class="cek-bagian">${peta}</div>
      <div class="cek-alat">
        <div class="mst-seg cek-seg cdv-seg" role="group" aria-label="${escapeAttr(tt("Saring hasil", "Filter results"))}">${seg}</div>
        <div class="cek-alat-kanan">
          <button type="button" class="btn btn-form-cancel mst-tombol" data-cdv-salin title="${escapeAttr(CDV_SLOT_BEBAS[T.diperiksa] ? tt("Salin daftar perbedaannya untuk dikirim ke perusahaan fumigasi", "Copy the list of differences to send to the fumigation company") : tt("Salin daftar perbedaannya untuk dikirim ke forwarder", "Copy the list of differences to send to the forwarder"))}"><i class="bi bi-clipboard"></i> <span>${escapeHtml(tt("Salin temuan", "Copy findings"))}</span></button>
          <button type="button" class="btn btn-form-cancel mst-tombol" data-cdv-unduh title="${escapeAttr(tt("Unduh seluruh hasil sebagai Excel", "Download the whole result as Excel"))}"><i class="bi bi-file-earmark-excel"></i> <span>${escapeHtml(tt("Unduh Excel", "Download Excel"))}</span></button>
          <button type="button" class="btn btn-form-cancel mst-tombol" data-cdv-buka="1" title="${escapeAttr(tt("Buka semua bagian", "Expand all sections"))}" aria-label="${escapeAttr(tt("Buka semua bagian", "Expand all sections"))}"><i class="bi bi-arrows-expand"></i></button>
          <button type="button" class="btn btn-form-cancel mst-tombol" data-cdv-buka="0" title="${escapeAttr(tt("Tutup semua bagian", "Collapse all sections"))}" aria-label="${escapeAttr(tt("Tutup semua bagian", "Collapse all sections"))}"><i class="bi bi-arrows-collapse"></i></button>
        </div>
      </div>
      <div class="cek-daftar cdv-daftar">${daftar}</div>
    </section>`;
}

const cdvSebaris = (v) => String(v == null ? "" : v).replace(/\s+/g, " ").trim();
function cdvRingkasNilai(x) {
  const pendek = (v) => (v.length > 46 ? v.slice(0, 44) + "…" : v);
  const a = cdvSebaris(x.kiri.v);
  const b = cdvSebaris(x.kanan.v);
  if (a && b) return `${pendek(a)} ${x.status === "beda" ? "≠" : "·"} ${pendek(b)}`;
  return pendek(a || b || "—");
}

/* Satu baris tabel. Nilai berbeda diberi stabilo (cekBeda, tab PIB/PEB);
   asal nilainya di bawahnya; pensil untuk membetulkan nilai yang salah
   terbaca. */
function cdvBarisHtml(x, kiriLabel, kananLabel) {
  const k = cdvKeadaan;
  const ubah = k.ubah === x.kunci;
  const kosong = `<span class="cek-redup">—</span>`;
  let a = x.kiri.v ? escapeHtml(cdvSebaris(x.kiri.v)) : kosong;
  let b = x.kanan.v ? escapeHtml(cdvSebaris(x.kanan.v)) : kosong;
  // Stabilo pada bagian yang berbeda -- tidak untuk angka, daftar (merek, uraian) & syarat: bedanya bukan per huruf
  if ((x.status === "beda" || x.status === "konfirmasi") && x.kiri.v && x.kanan.v && !x.angka && !x.daftar && !x.syarat) [a, b] = cekBeda(x.kiri.v, x.kanan.v);
  const sumber = (sisi) => (sisi.s ? `<span class="cek-sumber${sisi.manual ? " cdv-sumber--manual" : ""}"${sisi.manual ? "" : " data-tanpa-judul"}>${escapeHtml(sisi.s)}</span>` : "");
  const selisih = x.angka && x.selisih != null && x.selisih !== 0 && x.status !== "cocok" ? `<span class="cek-selisih">${escapeHtml(tt("Selisih", "Difference"))} ${escapeHtml((x.selisih > 0 ? "+" : "−") + cdAngkaTeks(Math.abs(x.selisih), 3))}</span>` : "";
  const kelas = { beda: "is-beda", kurang: "is-kurang", konfirmasi: "is-konfirmasi" }[x.status] || "";
  const label = `<span class="cek-isian">${escapeHtml(x.label)}</span>${x.catatan ? `<span class="cek-catatan">${teksUtuhHtml(x.catatan)}</span>` : ""}`;
  if (ubah) {
    const isian = (sisi, nilai, lbl) =>
      `<input type="text" class="form-control form-control-sm cdv-ubah-isi" data-cdv-ubah-isi="${sisi}" value="${escapeAttr(nilai)}" aria-label="${escapeAttr(`${x.label} · ${lbl}`)}" autocomplete="off" spellcheck="false" />`;
    return `<tr class="cdv-ubah ${kelas}" data-cdv-kunci="${escapeAttr(x.kunci)}">
        <td class="cek-kol-isian">${label}<span class="cek-catatan">${escapeHtml(tt("Ketik nilai yang benar. Kosongkan untuk memakai yang terbaca.", "Type the right value. Leave it empty to use what was read."))}</span></td>
        <td class="cek-kol-nilai" data-label="${escapeAttr(kiriLabel)}">${isian("kiri", x.kiri.mentah, kiriLabel)}</td>
        <td class="cek-kol-nilai" data-label="${escapeAttr(kananLabel)}">${isian("kanan", x.kanan.mentah, kananLabel)}</td>
        <td class="cek-kol-hasil"><span class="cdv-ubah-aksi">
          <button type="button" class="btn btn-sm btn-teal" data-cdv-simpan data-pintasan="Mod+S"><i class="bi bi-check-lg"></i> <span>${escapeHtml(tt("Simpan", "Save"))}</span></button>
          <button type="button" class="btn btn-sm btn-form-cancel" data-cdv-batal>${escapeHtml(tt("Batal", "Cancel"))}</button>
          ${x.manual ? `<button type="button" class="btn btn-sm btn-form-cancel" data-cdv-kembalikan title="${escapeAttr(tt("Kembali ke hasil baca", "Back to what was read"))}"><i class="bi bi-arrow-counterclockwise"></i></button>` : ""}
        </span></td>
      </tr>`;
  }
  const pensil = x.bisaUbah
    ? `<button type="button" class="cdv-pensil" data-cdv-ubah="${escapeAttr(x.kunci)}" title="${escapeAttr(tt("Betulkan nilai yang salah terbaca", "Correct a value read wrongly"))}" aria-label="${escapeAttr(tt(`Betulkan ${x.label}`, `Correct ${x.label}`))}"><i class="bi bi-pencil" aria-hidden="true"></i></button>`
    : "";
  return `<tr class="${kelas}${x.manual ? " is-manual" : ""}" data-cdv-kunci="${escapeAttr(x.kunci)}">
      <td class="cek-kol-isian">${label}</td>
      <td class="cek-kol-nilai" data-label="${escapeAttr(kiriLabel)}"><span class="cdv-nilai" data-tanpa-judul>${a}</span>${sumber(x.kiri)}</td>
      <td class="cek-kol-nilai" data-label="${escapeAttr(kananLabel)}"><span class="cdv-nilai" data-tanpa-judul>${b}</span>${sumber(x.kanan)}</td>
      <td class="cek-kol-hasil"><span class="cdv-hasil-sel">${cdvStatusHtml(x.status)}${pensil}</span>${selisih}</td>
    </tr>`;
}

/* ---------------- koreksi manual ---------------- */

function cdvSimpanUbah(baris) {
  const k = cdvKeadaan;
  const tab = k.tab;
  const kunci = k.ubah;
  if (!kunci || !baris) return;
  const res = k.hasil[tab];
  const x = res && res.rows.find((r) => r.kunci === kunci);
  const nilai = (sisi) => {
    const el = baris.querySelector(`[data-cdv-ubah-isi="${sisi}"]`);
    return el ? el.value.trim() : "";
  };
  /* Kosong, atau sama persis dengan hasil baca = sisi itu tidak dikoreksi;
     nilai koreksi yang sudah ada dan tidak diubah tetap dipakai. */
  const dikoreksi = (sisi, v) => !!v && !(x && !x[sisi].manual && cdvSebaris(x[sisi].mentah) === cdvSebaris(v));
  const baru = {};
  ["kiri", "kanan"].forEach((sisi) => {
    const v = nilai(sisi);
    if (dikoreksi(sisi, v)) baru[sisi] = v;
  });
  if (baru.kiri || baru.kanan) k.koreksi[tab][kunci] = baru;
  else delete k.koreksi[tab][kunci];
  k.ubah = "";
  k.sorot = kunci;
  cdvGambar();
}

/* ---------------- salin & unduh ---------------- */

function cdvTeksTemuan(tab) {
  const res = cdvKeadaan.hasil[tab];
  if (!res) return "";
  const s = res.ringkas;
  const T = CDV_CEK[tab];
  const nomor = cdvRingkasSlot(T.diperiksa);
  const kepala = [tt(`Cek ${res.namaDok} (acuan ${res.namaAcuan}): ${cdLabelStatus(s.vonis)}`, `${res.namaDok} check (reference ${res.namaAcuan}): ${cdLabelStatus(s.vonis)}`), nomor];
  const temuan = res.rows.filter((x) => ["beda", "kurang", "konfirmasi"].includes(x.status)).sort((a, b) => CD_URUT_STATUS.indexOf(a.status) - CD_URUT_STATUS.indexOf(b.status));
  if (!temuan.length) return kepala.concat(tt("Semua isian yang bisa dibandingkan cocok.", "Every field that can be compared matches.")).join("\n");
  return kepala
    .concat("")
    .concat(temuan.map((x) => `- [${cdLabelStatus(x.status)}] ${x.label}: ${[cdvNamaAcuan(res, x.seksi), cdvSebaris(x.kiri.v) || "—"].filter(Boolean).join(" ")} | ${res.namaDok} ${cdvSebaris(x.kanan.v) || "—"}${x.catatan ? ` (${cdvSebaris(x.catatan)})` : ""}`))
    .join("\n");
}

async function cdvUnduhExcel(tab) {
  const res = cdvKeadaan.hasil[tab];
  if (!res) return;
  try {
    await ensureExcelJS();
    const wb = new ExcelJS.Workbook();
    // Nama lembar & berkas: tanpa tanda baca yang dilarang ("B/L / AWB", "ISPM #15")
    const nama = cdvJudulCek(tab).replace(/B\/L \/ AWB/, "BL-AWB").replace(/#/g, "");
    const ws = wb.addWorksheet(nama, { views: [{ state: "frozen", ySplit: 3 }] });
    ws.columns = [{ width: 18 }, { width: 30 }, { width: 38 }, { width: 26 }, { width: 38 }, { width: 26 }, { width: 18 }, { width: 60 }];
    ws.addRow([`${res.namaDok} ← ${res.namaAcuan}: ${cdvVonisTeks(res)}`]).font = { bold: true, size: 12, color: { argb: "FF0B1D33" } };
    ws.mergeCells(1, 1, 1, 8);
    ws.addRow([cdvRingkasSlot(CDV_CEK[tab].diperiksa)]);
    ws.mergeCells(2, 1, 2, 8);
    const kepala = ws.addRow([tt("Bagian", "Section"), tt("Isian", "Field"), tt(`Acuan (${res.namaAcuan})`, `Reference (${res.namaAcuan})`), tt("Asal Acuan", "Reference Source"), res.namaDok, tt(`Asal ${res.namaDok}`, `${res.namaDok} Source`), tt("Hasil", "Result"), tt("Catatan", "Note")]);
    kepala.eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B1D33" } };
      c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    });
    const warna = { cocok: "FFDDF1E6", beda: "FFFBE4E1", konfirmasi: "FFFCE3D6", kurang: "FFE3E8EF", na: "FFF5F8F7" };
    res.rows.forEach((x) => {
      const r = ws.addRow([cdvJudulGrup(res, x.grup || x.seksi, res.rows.filter((y) => (y.grup || y.seksi) === (x.grup || x.seksi))).judul, x.label, cdvSebaris(x.kiri.v), x.kiri.s, cdvSebaris(x.kanan.v), x.kanan.s, cdLabelStatus(x.status), x.catatan]);
      r.alignment = { vertical: "top", wrapText: true };
      r.getCell(7).fill = { type: "pattern", pattern: "solid", fgColor: { argb: warna[x.status] || warna.na } };
      r.getCell(7).font = { bold: true };
    });
    ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: 8 } };
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const tautan = document.createElement("a");
    tautan.href = URL.createObjectURL(blob);
    const nomor = cdvSebaris(((cdvKeadaan.dok[CDV_CEK[tab].diperiksa] || {}).f || {}).nomor ? cdvKeadaan.dok[CDV_CEK[tab].diperiksa].f.nomor.v : "").replace(/[^A-Za-z0-9-]+/g, "");
    tautan.download = `${nama.replace(/\s+/g, "-")}${nomor ? "-" + nomor : ""}-${todayISO()}.xlsx`;
    document.body.appendChild(tautan);
    tautan.click();
    document.body.removeChild(tautan);
    setTimeout(() => URL.revokeObjectURL(tautan.href), 1000);
    showToast(tt("Hasil pemeriksaan diunduh.", "Check result downloaded."), "success");
  } catch (e) {
    console.error(e);
    showToast(tt("Excel gagal dibuat.", "The Excel file could not be made."), "danger");
  }
}

/* ---------------- pengkabelan ---------------- */

(function cdvKabel() {
  const halaman = $("#viewChecker");
  if (!halaman) return;

  // Menu pemeriksaan: klik & tombol panah (pola tablist)
  const menu = $("#cekMenu");
  menu.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.id === "cekMenuBuka") cdvBukaMenu(!menu.classList.contains("is-terbuka"));
    else cdvPilihTab(b.dataset.cekMenu, true);
  });
  menu.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.classList.contains("is-terbuka")) {
      cdvBukaMenu(false);
      return void $("#cekMenuBuka").focus();
    }
    const arah = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if ((!arah && e.key !== "Home" && e.key !== "End") || !e.target.matches("[data-cek-menu]")) return;
    const urut = $$("[data-cek-menu]", menu).map((b) => b.dataset.cekMenu);
    const i = urut.indexOf(cdvKeadaan.tab);
    e.preventDefault();
    cdvPilihTab(urut[e.key === "Home" ? 0 : e.key === "End" ? urut.length - 1 : (i + arah + urut.length) % urut.length], true);
  });

  const pane = $("#cekPaneDok");
  if (!pane) return;

  pane.addEventListener("change", (e) => {
    const input = e.target.closest && e.target.closest("[data-cdv-input]");
    if (!input) return;
    const files = Array.from(input.files || []);
    input.value = ""; // berkas yang sama boleh dipilih lagi
    cdvTerimaBerkas(files, input.dataset.cdvInput);
  });

  // Seret & lepas: ke satu kotak (jenisnya dicek), atau ke mana saja di panel
  const tahan = (e) => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return false;
    e.preventDefault();
    return true;
  };
  ["dragenter", "dragover"].forEach((ev) =>
    pane.addEventListener(ev, (e) => {
      if (!tahan(e)) return;
      const kotak = e.target.closest && e.target.closest(".cek-drop");
      $$(".cek-drop.is-dragover", pane).forEach((x) => x !== kotak && x.classList.remove("is-dragover"));
      if (kotak) kotak.classList.add("is-dragover");
    }),
  );
  pane.addEventListener("dragleave", (e) => {
    const kotak = e.target.closest && e.target.closest(".cek-drop");
    if (kotak && !kotak.contains(e.relatedTarget)) kotak.classList.remove("is-dragover");
  });
  pane.addEventListener("drop", (e) => {
    if (!tahan(e)) return;
    const kotak = e.target.closest && e.target.closest(".cek-drop");
    $$(".cek-drop.is-dragover", pane).forEach((x) => x.classList.remove("is-dragover"));
    cdvTerimaBerkas(e.dataTransfer.files || [], kotak ? kotak.dataset.cdvSlot : "");
  });

  pane.addEventListener("click", (e) => {
    /* Grup yang dibuka / ditutup PENGGUNA diingat lewat klik judulnya (juga
       Enter / Spasi). Bukan lewat peristiwa toggle: itu ikut menyala saat
       panel digambar ulang dengan grup terbuka, sehingga semua grup lama-
       kelamaan tercatat "dibuka". */
    const judul = e.target.closest && e.target.closest("summary");
    if (judul && judul.parentElement && judul.parentElement.matches("details[data-cdv-grup]")) {
      cdvKeadaan.buka[`${cdvKeadaan.tab}|${judul.parentElement.dataset.cdvGrup}`] = !judul.parentElement.open;
      return;
    }
    const el = e.target.closest && e.target.closest("button");
    if (!el) return;
    const k = cdvKeadaan;
    const tab = k.tab;
    if (el.hasAttribute("data-cdv-reset")) return void cdvMulaiUlang();
    if (el.dataset.cdvLepas) {
      e.preventDefault();
      return void cdvLepas(el.dataset.cdvLepas);
    }
    if (el.dataset.cdvSaring) {
      k.saring[tab] = el.dataset.cdvSaring;
      k.ubah = "";
      return void cdvGambar();
    }
    if (el.dataset.cdvBuka != null) {
      const buka = el.dataset.cdvBuka === "1";
      $$("details[data-cdv-grup]", pane).forEach((d) => {
        d.open = buka;
        k.buka[`${tab}|${d.dataset.cdvGrup}`] = buka;
      });
      return;
    }
    if (el.hasAttribute("data-cdv-salin")) {
      copyToClipboard(cdvTeksTemuan(tab)).then((ok) => showToast(ok ? tt("Temuan disalin.", "Findings copied.") : tt("Gagal menyalin.", "Copy failed."), ok ? "success" : "danger"));
      return;
    }
    if (el.hasAttribute("data-cdv-unduh")) return void cdvUnduhExcel(tab);
    // Peta bagian & temuan: lompat ke bagian / barisnya (saringan Semua bila tersaring keluar)
    if (el.dataset.cdvBagian || el.dataset.cdvLompat) {
      const res = k.hasil[tab];
      if (!res) return;
      const baris = el.dataset.cdvLompat ? res.rows.find((x) => x.kunci === el.dataset.cdvLompat) : res.rows.find((x) => x.seksi === el.dataset.cdvBagian);
      if (!baris) return;
      if (k.saring[tab] !== "semua" && k.saring[tab] !== baris.status) k.saring[tab] = "semua";
      k.buka[`${tab}|${baris.grup || baris.seksi}`] = true;
      k.sorot = baris.kunci;
      return void cdvGambar();
    }
    if (el.dataset.cdvUbah) {
      k.ubah = el.dataset.cdvUbah;
      return void cdvGambar();
    }
    if (el.hasAttribute("data-cdv-batal")) {
      k.ubah = "";
      return void cdvGambar();
    }
    if (el.hasAttribute("data-cdv-kembalikan")) {
      delete k.koreksi[tab][k.ubah];
      k.sorot = k.ubah;
      k.ubah = "";
      return void cdvGambar();
    }
    if (el.hasAttribute("data-cdv-simpan")) return void cdvSimpanUbah(el.closest("tr"));
  });

  // Enter = simpan, Esc = batal saat membetulkan nilai
  pane.addEventListener("keydown", (e) => {
    if (!e.target.matches || !e.target.matches("[data-cdv-ubah-isi]")) return;
    if (e.key === "Enter") {
      e.preventDefault();
      cdvSimpanUbah(e.target.closest("tr"));
    } else if (e.key === "Escape") {
      e.preventDefault();
      cdvKeadaan.ubah = "";
      cdvGambar();
    }
  });

  cdvGambarMenu();
})();
