"use strict";

/* ==================================================================
   MASTER DATA -- CUSTOMER & SUPPLIER (24 Des 2026)

   Alamat, negara, kontak & syarat tiap customer / supplier. Diisi EXIM di
   halaman Master Data (js/views/master-view.js; banyak sekaligus lewat
   Excel, master-excel.js), dipakai mengisi form lain:
     - CIPL        penerima, pembeli, syarat (invoice-pihak.js)
     - Surat Jalan alamat tujuan DO Lokal (do-lines.js)
     - PR & PO     nama supplier; penjual, syarat & mata uang PO (po-form.js)
     - Jadwal      nama, negara, alamat, Incoterm, mata uang & pelabuhan
                   (pihak-jadwal.js), Data PIB / PEB (core/data-pabean.js)
   Dropdown namanya sama di semua form: masterNama lewat ui/pilih-pihak.js.

   CUSTOMER EXPORT & LOCAL: tiap customer punya jenis (masterJual) -- pilihan
   sendiri (isian.jual), selain itu menurut negaranya: Indonesia = Local,
   negara lain = Export. Form Export hanya menawarkan customer Export, form
   Local Sale & DO Lokal hanya customer Local.

   Tersimpan di report_settings, satu kunci per jenis (MASTER_KUNCI):
     { daftar: [{ nama, isian: { negara, alamat, ... } }, { nama, hapus: true }] }
   -- semua peran membaca, EXIM menulis (RLS), realtime, ikut Cadangan.
   `hapus` = nama yang sengaja dikeluarkan dari daftar.

   ALAMAT disimpan persis seperti tercetak di CIPL (boleh beberapa baris,
   termasuk ATTN / TEL). Kontak yang belum tertulis di alamatnya ditambahkan
   dari isian PIC, telepon & e-mail (masterBlok).

   NAMA YANG SUDAH PERNAH DIPAKAI masuk daftar sendiri (masterTurunan) --
   customer jadwal, invoice & DO Lokal; supplier jadwal & penjual PO --
   dengan data yang sudah diketahui. Yang tersimpan di sini selalu menang.
================================================================== */
const MASTER_KUNCI = { customer: "master-customer", supplier: "master-supplier" };
// jual = jenis penjualan customer (MASTER_JUAL); tempat = Final Destination (customer) / Port of Loading (supplier)
const MASTER_ISIAN = ["jual", "negara", "alamat", "pic", "telepon", "email", "npwp", "pembayaran", "mata", "incoterm", "tempat"];
const MASTER_JUAL = { Export: ["Export"], Lokal: ["Lokal"], Keduanya: ["Export", "Lokal"] };

let masterTersimpan = { customer: [], supplier: [] };
let masterRiwayat = { customer: [], supplier: [] }; // dari dokumen yang sudah terbit (masterBacaRiwayat)

function masterIsianBersih(x) {
  const isian = {};
  MASTER_ISIAN.forEach((k) => {
    const v = String((x || {})[k] == null ? "" : x[k]).replace(/\r\n/g, "\n").trim();
    if (v) isian[k] = v;
  });
  return isian;
}

/* ---------- membaca & menyimpan ---------- */

async function masterBaca() {
  const jenis = Object.keys(MASTER_KUNCI);
  const nilai = await Promise.all(jenis.map((k) => setelanBaca(MASTER_KUNCI[k])));
  return Object.fromEntries(
    jenis.map((k, i) => [
      k,
      ((nilai[i] && nilai[i].daftar) || [])
        .filter((e) => e && kunciAlnum(e.nama))
        .map((e) => (e.hapus ? { nama: pihakRapi(e.nama), hapus: true } : { nama: pihakRapi(e.nama), isian: masterIsianBersih(e.isian) })),
    ]),
  );
}

/* Pihak di dokumen yang sudah terbit, terbaru dulu: customer, pembeli &
   penerima invoice, penerima DO Lokal (DO Export kerap ke gudang /
   forwarder) & penjual PO. Hanya isian yang dipakai, bukan seluruh payload. */
const MASTER_KOLOM_RIWAYAT = [
  "jenisJual", "currency", "customer", "pembeliNama", "pembeliAlamat", "pembeliNegara",
  "penerimaNama", "consigneeAddress", "penerimaNegara", "termPayment", "termsDelivery", "finalDestination",
  "doKind", "receiver", "address", "poPenjualNama", "poPenjualAlamat", "poPenjualAttn", "poPenjualTel", "poPayment", "poPortLoading",
];
const MASTER_DOKUMEN = ["invoice", "do", "po"];
async function masterBacaRiwayat() {
  const jenis = MASTER_DOKUMEN.flatMap(dnSemuaDeret);
  const { data: baris, error } = await supabaseClient
    .from("document_numbers")
    .select(["doc_type", "created_at"].concat(MASTER_KOLOM_RIWAYAT.map((k) => `${k}:payload->>${k}`)).join(", "))
    .in("doc_type", jenis)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw error;
  const hasil = { customer: [], supplier: [] };
  (baris || []).forEach((r) => {
    if (r.customer) {
      const negara = invoiceLokal(r) ? "ID" : ""; // Local Sale tanpa negara: pembelinya di Indonesia
      hasil.customer.push(
        { nama: r.customer, isian: { alamat: r.consigneeAddress, negara: r.penerimaNegara || negara, pembayaran: r.termPayment, incoterm: kodeIncoterm(r.termsDelivery), tempat: portKodeKeAlias(r.finalDestination) } },
        { nama: r.penerimaNama, isian: { alamat: r.consigneeAddress, negara: r.penerimaNegara || negara } },
        { nama: r.pembeliNama, isian: { alamat: r.pembeliAlamat, negara: r.pembeliNegara || negara } },
      );
    }
    if (r.receiver && sjLokal(r.doKind)) hasil.customer.push({ nama: r.receiver, isian: { alamat: r.address, negara: "ID" } });
    if (r.poPenjualNama)
      hasil.supplier.push({ nama: r.poPenjualNama, isian: { alamat: r.poPenjualAlamat, pic: r.poPenjualAttn, telepon: r.poPenjualTel, pembayaran: r.poPayment, tempat: r.poPortLoading } });
  });
  return hasil;
}

/* Dimuat sekali di latar (halaman mana pun yang memakainya memanggil ini);
   segar = baca ulang (kabar realtime, halaman Master Data dibuka). Gagal: daftar
   yang ada tetap dipakai, semua form tetap bisa diisi. */
let masterJanji = null;
function masterMuat(segar) {
  if (masterJanji && !segar) return masterJanji;
  const ambil = (janji, terapkan) => janji.then((x) => (terapkan(x), true), (e) => (console.warn("Master Data tidak termuat:", e), false));
  masterJanji = Promise.all([
    ambil(masterBaca(), (x) => (masterTersimpan = x)),
    ambil(masterBacaRiwayat(), (x) => (masterRiwayat = x)),
  ]).then(([ok]) => {
    if (!ok) masterJanji = null; // dicoba lagi saat dibutuhkan
    masterBerubah();
    return ok;
  });
  return masterJanji;
}

// Nomor terbit / diubah: nama baru di dokumennya langsung masuk dropdown nama perusahaan
const masterDariDokumen = (jenis) => MASTER_DOKUMEN.includes(jenis) && masterMuat(true);

// Isi Master Data berganti: yang sedang tampil ikut (halaman Master Data, bawaan form jadwal)
function masterBerubah() {
  if (typeof renderMaster === "function") renderMaster();
  if (document.documentElement.dataset.halaman === "form" && typeof segarkanBawaanDataPabean === "function") {
    segarkanBawaanDataPabean(false);
    isiPihakForm();
    pihakJadwalDimuat();
  }
}

/* Menyimpan perubahan satu jenis: daftarnya dibaca ulang lebih dulu, supaya
   perubahan pengguna lain tidak tertimpa. ubah(daftar) -> daftar baru. */
async function masterTulis(jenis, ubah) {
  const daftar = ubah((await masterBaca())[jenis]);
  await setelanSimpan(MASTER_KUNCI[jenis], { daftar });
  masterTersimpan[jenis] = daftar;
  masterBerubah();
}
/* namaLama = nama sebelum diganti: dikeluarkan dari daftar, karena nama itu
   masih ada di jadwal / dokumen lama dan akan masuk lagi dengan sendirinya. */
function masterSimpan(jenis, nama, isian, namaLama) {
  const k = kunciAlnum(nama);
  const kLama = kunciAlnum(namaLama);
  return masterTulis(jenis, (daftar) =>
    daftar
      .filter((e) => kunciAlnum(e.nama) !== k && kunciAlnum(e.nama) !== kLama)
      .concat(kLama && kLama !== k ? { nama: pihakRapi(namaLama), hapus: true } : [])
      .concat({ nama: pihakRapi(nama), isian: masterIsianBersih(isian) }));
}
// Impor Excel: semua entri sekaligus, dalam satu kali simpan
function masterSimpanBanyak(jenis, entri) {
  const kunci = new Set(entri.map((e) => kunciAlnum(e.nama)));
  return masterTulis(jenis, (daftar) => daftar.filter((e) => !kunci.has(kunciAlnum(e.nama))).concat(entri));
}
const masterHapus = (jenis, nama) =>
  masterTulis(jenis, (daftar) => daftar.filter((e) => kunciAlnum(e.nama) !== kunciAlnum(nama)).concat({ nama: pihakRapi(nama), hapus: true }));

/* ---------- daftar & pencarian ---------- */

// Ejaan tiap nama yang paling sering dipakai: Map(kunci -> ejaan)
function masterEjaan(daftar) {
  const per = new Map();
  daftar.map(pihakRapi).forEach((nama) => {
    const k = kunciAlnum(nama);
    if (!per.has(k)) per.set(k, new Map());
    per.get(k).set(nama, (per.get(k).get(nama) || 0) + 1);
  });
  return new Map([...per].map(([k, ejaan]) => [k, [...ejaan].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]]));
}
// Nama yang sudah pernah dipakai, sumber yang paling lengkap & baru dulu: [{ nama, isian }]
function masterTurunan(jenis) {
  const baris = (typeof data !== "undefined" && data[jenis === "customer" ? "export" : "import"]) || [];
  const ejaan = masterEjaan(baris.map((s) => s.party));
  const jadwal = baris.map((s) => {
    const pihak = (s.dataPabean && s.dataPabean.pihak) || {};
    const k = kunciAlnum(s.party);
    // Third Party: pembelinya perusahaan lain, customernya penerima
    const x = (jenis === "customer" ? [pihak.pembeli, pihak.penerima] : [pihak.pengirim]).find((p) => p && (!p.nama || kunciAlnum(p.nama) === k)) || {};
    return { nama: ejaan.get(k), isian: { alamat: x.alamat, negara: x.negara || (jenis === "customer" && jadwalLokal(s) ? "ID" : "") } };
  });
  if (jenis === "supplier") return masterRiwayat.supplier.concat(DP_PEMASOK.map(({ nama, alamat, negara }) => ({ nama, isian: { alamat, negara } })), jadwal);
  const profil = CIPL_PROFIL.map((p) => ({
    nama: p.nama,
    isian: { alamat: p.lines.join("\n"), negara: (p.isianPihak || {}).penerimaNegara, tempat: p.finalDestination },
  }));
  const invoice = invCustomerTersimpan.map((c) => ({ nama: c.nama, isian: { alamat: c.isian.consigneeAddress, negara: c.isian.penerimaNegara } }));
  return masterRiwayat.customer.concat(invoice, profil, jadwal);
}

// Seluruh daftar satu jenis, urut abjad: yang tersimpan, lalu nama yang sudah pernah dipakai
function masterSemua(jenis) {
  const peta = new Map();
  masterTersimpan[jenis].forEach((e) => peta.set(kunciAlnum(e.nama), e.hapus ? null : { nama: e.nama, isian: e.isian, tersimpan: true }));
  masterTurunan(jenis).forEach(({ nama, isian }) => {
    const k = kunciAlnum(nama);
    const ada = peta.get(k);
    if (!k || ada === null || (ada && ada.tersimpan)) return;
    const e = ada || { nama: pihakRapi(nama), isian: {}, tersimpan: false };
    const x = masterIsianBersih(isian);
    if (x.negara) x.negara = kodeNegara(x.negara) || x.negara;
    e.isian = Object.assign(x, e.isian);
    peta.set(k, e);
  });
  const banding = pembandingTeks("id", { sensitivity: "base" });
  return [...peta.values()].filter(Boolean).sort((a, b) => banding(a.nama, b.nama));
}

/* Jenis penjualan seorang customer: ["Export"], ["Lokal"], atau keduanya.
   Negaranya belum diketahui: PT / CV / UD = perusahaan Indonesia. */
function masterJual({ nama, isian }) {
  if (MASTER_JUAL[isian.jual]) return MASTER_JUAL[isian.jual];
  const indonesia = isian.negara ? isian.negara === "ID" : /^(PT|CV|UD|PD)\b/i.test(nama);
  return MASTER_JUAL[indonesia ? "Lokal" : "Export"];
}
// Nama untuk dropdown di form: semua supplier, atau customer satu jenis penjualan ("Export" | "Lokal")
const masterNama = (jenis, jual) => masterSemua(jenis).filter((e) => !jual || masterJual(e).includes(jual)).map((e) => e.nama);
// Nama menurut ejaan bakunya, "" bila belum dikenal
const masterEjaanNama = (jenis, nama) => (masterKenal(jenis, nama) || { nama: "" }).nama;

// Entri TERSIMPAN sebuah nama (ejaan & tanda baca diabaikan), atau null
function masterCari(jenis, nama) {
  const k = kunciAlnum(nama);
  const e = k && masterTersimpan[jenis].find((x) => kunciAlnum(x.nama) === k);
  return e && !e.hapus ? e : null;
}
// Tersimpan, atau nama yang sudah pernah dipakai
function masterKenal(jenis, nama) {
  const k = kunciAlnum(nama);
  return (k && masterSemua(jenis).find((x) => kunciAlnum(x.nama) === k)) || null;
}

/* ---------- bentuk alamat ---------- */

const masterBarisAlamat = (isian) => String(isian.alamat || "").split("\n").map((b) => b.trim()).filter(Boolean);
// Alamatnya saja, tanpa baris ATTN / TEL / E-MAIL yang ikut tertulis di sana
const masterAlamat = (isian) => masterBarisAlamat(isian).filter((b) => !DP_BARIS_KONTAK.test(b)).join("\n");
/* Blok alamat CIPL: alamat apa adanya, lalu kontak yang belum tertulis di
   sana -- "ATTN : ...", "TEL : ...", "E-MAIL : ...", "TAX ID : ...". */
function masterBlok(isian) {
  if (!isian.alamat) return "";
  const ada = (pola) => masterBarisAlamat(isian).some((b) => pola.test(b));
  const kontak = [
    ["ATTN", isian.pic, /ATTN/i],
    ["TEL", isian.telepon, /T\s*E\s*L\s*[:.]/i],
    ["E-MAIL", isian.email, /E-?\s*MAIL/i],
    ["TAX ID", isian.npwp, /TAX\s*ID|NPWP/i],
  ];
  return [isian.alamat].concat(kontak.filter(([, v, pola]) => v && !ada(pola)).map(([label, v]) => `${label} : ${v}`)).join("\n");
}
/* Kontak untuk ditampilkan: isian PIC, telepon & e-mail, lalu baris kontak
   yang tertulis di alamatnya -- satu keterangan per baris ("TEL: … FAX: …"
   dalam satu baris alamat menjadi dua) */
const masterKontak = (isian) =>
  [isian.pic, isian.telepon, isian.email].filter(Boolean).concat(
    masterBarisAlamat(isian).filter((b) => DP_BARIS_KONTAK.test(b)).flatMap((b) => b.replace(/\s+/g, " ").replace(/^T E L\b/, "TEL").replace(/ :/g, ":")
      .split(/[,;]? (?=(?:TEL|FAX|HP|E-?MAIL|TAX ID|NPWP|ATTN|PIC):)/i)));
