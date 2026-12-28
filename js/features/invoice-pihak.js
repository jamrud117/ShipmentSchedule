"use strict";

/* ==================================================================
   CUSTOMER, SKEMA INVOICE & PIHAK (form Permintaan Nomor Invoice)

   Empat pihak seperti entitas PEB, masing-masing nama + alamat + NPWP
   (Penjual, Pemilik) atau Negara (Pembeli, Penerima):

     Penjual / Shipper     bawaannya perusahaan sendiri (kotak Shipper CIPL)
     Pemilik Barang
     Pembeli / Buyer
     Penerima / Consignee  nama mengikuti Customer; alamatnya = Alamat
                           Consignee yang tercetak (kunci consigneeAddress)

   SKEMA INVOICE menentukan pihak mana yang otomatis SAMA:

     Direct Invoice       Pemilik = Penjual, Pembeli = Penerima
                          (mis. Dynamic Design)
     Third Party Invoice  Pemilik = Penjual; Pembeli & Penerima diisi
                          masing-masing (mis. Kumho: shipper PT DDI, buyer
                          Dynamic Design Korea, penerima Kumho Vietnam)

   "Ikut" berarti: isian pengikut yang masih kosong, masih bawaan, atau
   masih persis yang diisikan mesin (dnIsianOtomatis, docnum-view.js) ikut
   berganti saat sumbernya diketik. Begitu diketik sendiri ia tidak
   ditimpa lagi. Yang diteruskan hanya isian yang DIISI: mengosongkan
   sumber tidak mengosongkan pengikutnya. Pindah ke Third Party
   mengosongkan Pembeli yang tadinya hanya salinan Penerima.

   CUSTOMER = dropdown yang bisa ditambah (js/ui/pilihan-tambah.js).
   Tiap customer punya DATA PENGISIAN: Skema Invoice + isian Pihak,
   tersimpan di report_settings ("invoice-customer", sama untuk semua
   pengguna) dan diperbarui tiap kali nomor invoice untuknya terbit atau
   diubah (invCustomerIngat). Memilih customer mengisi form dari data itu
   -- atau, untuk customer yang belum punya, dari pengajuan invoice
   terakhirnya di riwayat, lalu profil pelanggan (CIPL_PROFIL). Alamat,
   negara & syarat customer yang ada di MASTER DATA (master-data.js) selalu
   menang. Hanya isian yang belum diubah sendiri yang diisi.

   Dipakai cetak & Excel CIPL (ciplShipperBaris, ciplPembeliBaris,
   ciplKonsigneeBaris di cipl-print.js); pengajuan lama tanpa isian ini
   tetap tercetak seperti dulu.
================================================================== */
const INV_PIHAK_ISIAN = {
  penjual: ["nama", "alamat", "npwp"],
  pemilik: ["nama", "alamat", "npwp"],
  pembeli: ["nama", "alamat", "negara"],
  penerima: ["nama", "alamat", "negara"],
};
const INV_POLA = {
  langsung: [["penjual", "pemilik"], ["penerima", "pembeli"]],
  "pihak-ketiga": [["penjual", "pemilik"]],
};
const INV_POLA_BAWAAN = "langsung";
const INV_POLA_LABEL = {
  langsung: ["Direct Invoice (Pembeli = Penerima)", "Direct Invoice (Buyer = Consignee)"],
  "pihak-ketiga": ["Third Party Invoice (Pembeli ≠ Penerima)", "Third Party Invoice (Buyer ≠ Consignee)"],
};
const INV_PIHAK_LABEL = { penjual: ["Penjual", "Seller"], pemilik: ["Pemilik Barang", "Goods Owner"], pembeli: ["Pembeli", "Buyer"], penerima: ["Penerima", "Consignee"] };

const INV_CUSTOMER_KUNCI = "invoice-customer";
const INV_CUSTOMER_BARU = "__customer-baru__";
const INV_CUSTOMER_MAKS_HURUF = 120;

// Kunci payload satu isian pihak ("pembeliNama"); alamat penerima memakai kunci lama
const invKunci = (pihak, isian) =>
  pihak === "penerima" && isian === "alamat" ? "consigneeAddress" : pihak + isian.charAt(0).toUpperCase() + isian.slice(1);
const INV_KUNCI_PIHAK = Object.keys(INV_PIHAK_ISIAN).flatMap((p) => INV_PIHAK_ISIAN[p].map((f) => invKunci(p, f)));
// Data pengisian satu customer: Skema Invoice + isian Pihak
const INV_KUNCI_DATA = ["polaPihak"].concat(INV_KUNCI_PIHAK);

const invPola = (v) => (INV_POLA[v] ? v : INV_POLA_BAWAAN);

/* [sumber, pengikut] satu Skema Invoice, dalam urutan penerusannya:
   Customer -> Nama Penerima lebih dulu, karena Penerima sendiri bisa
   jadi sumber (Direct: Penerima -> Pembeli). */
function invPasanganKunci(pola) {
  const hasil = [["customer", "penerimaNama"]];
  INV_POLA[invPola(pola)].forEach(([a, b]) => {
    INV_PIHAK_ISIAN[a].filter((f) => INV_PIHAK_ISIAN[b].includes(f)).forEach((f) => hasil.push([invKunci(a, f), invKunci(b, f)]));
  });
  return hasil;
}

/* ---------- akses form ---------- */
const invPanel = () => (typeof docNumPanelEl === "function" ? docNumPanelEl("invoice") : null);
const invEl = (panel, k) => (panel ? panel.querySelector(`[data-dn="${k}"]`) : null);
const invNilai = (el) => String((el && el.value) || "").trim();
const invOtomatis = (k) => String(((typeof dnIsianOtomatis === "object" && dnIsianOtomatis) || {})[k] || "").trim();
const invPolaForm = (panel) => invPola(invNilai(invEl(panel, "polaPihak")));

// Belum diubah pengguna: kosong, nilai bawaan HTML, atau persis yang diisikan mesin
function invBelumDiubah(el) {
  const v = invNilai(el);
  if (!v) return true;
  const bawaan = el.tagName === "SELECT" ? ([...el.options].find((o) => o.defaultSelected) || {}).value : el.defaultValue;
  return v === String(bawaan || "").trim() || v === invOtomatis(el.dataset.dn);
}
function invIsiOtomatis(el, nilai) {
  el.value = nilai;
  dnIsianOtomatis[el.dataset.dn] = el.value;
}

/* ---------- penerusan sumber -> pengikut ---------- */
function invTeruskan(panel, kunci, sudah) {
  const dari = invEl(panel, kunci);
  if (!invNilai(dari)) return;
  invPasanganKunci(invPolaForm(panel))
    .filter(([a]) => a === kunci)
    .forEach(([, b]) => {
      const ke = invEl(panel, b);
      if (!ke || sudah.has(b)) return;
      sudah.add(b);
      if (invNilai(ke) === invNilai(dari)) dnIsianOtomatis[b] = ke.value; // sudah sama = ikutan
      else if (invBelumDiubah(ke)) invIsiOtomatis(ke, dari.value);
      else return;
      invTeruskan(panel, b, sudah);
    });
}
/* SHIPPER BAKU UNTUK SEMUA CUSTOMER. CI, PL, SI & Excel setiap invoice
   mencetak blok yang sama (ciplShipperBaku, cipl-print.js) -- alamat PT
   Dynamic Design Indonesia yang dipakai CIPL kiriman ke Dynamic Design
   Co., Ltd. Supaya form tidak menampilkan alamat lain -- dari data PEB
   jadwal ("Desa/Kelurahan ..."), sisa customer sebelumnya atau data
   customer tersimpan -- kolom Penjual (nama & alamat) selalu diisi blok
   itu dan dikunci, customer apa pun. NPWP Penjual tetap bebas. Dipanggil
   di awal penerusan, jadi Pemilik yang masih ikut Penjual ikut berganti. */
function invTerapkanShipperBaku(panel) {
  const baku = ciplShipperBaku();
  [["penjualNama", baku[0]], ["penjualAlamat", baku.slice(1).join("\n")]].forEach(([k, isi]) => {
    const el = invEl(panel, k);
    if (!el) return;
    el.readOnly = true;
    if (el.value !== isi) invIsiOtomatis(el, isi);
  });
}

function invTeruskanSemua(panel) {
  invTerapkanShipperBaku(panel);
  const sudah = new Set();
  [...new Set(invPasanganKunci(invPolaForm(panel)).map(([a]) => a))].forEach((k) => invTeruskan(panel, k, sudah));
}

/* ---------- tanda "= Penjual" ---------- */
function invSegarkanTanda(panel) {
  const pola = invPolaForm(panel);
  panel.querySelectorAll("[data-inv-ikut]").forEach((chip) => {
    const pihak = chip.dataset.invIkut;
    const pas = INV_POLA[pola].find(([, b]) => b === pihak);
    const sama =
      !!pas &&
      INV_PIHAK_ISIAN[pihak]
        .filter((f) => INV_PIHAK_ISIAN[pas[0]].includes(f))
        .every((f) => invNilai(invEl(panel, invKunci(pihak, f))) === invNilai(invEl(panel, invKunci(pas[0], f))));
    chip.hidden = !sama;
    chip.textContent = sama ? `= ${tt(...INV_PIHAK_LABEL[pas[0]])}` : "";
  });
  panel.dataset.polaKini = pola;
  dnPratinjauIkutForm("invoice"); // nomor berikutnya memakai format skemanya
}

/* Skema berganti. Pengikut yang LEPAS (Pembeli saat pindah ke Third
   Party) dikosongkan bila isinya masih SALINAN sumbernya yang diisikan
   mesin: pihak itu kini harus diisi orang lain, dan salinan yang
   tertinggal mudah terkirim tanpa diperiksa. Isian dari data customer
   (bukan salinan) tetap. */
function invGantiPola(panel) {
  const lama = panel.dataset.polaKini;
  const baru = invPolaForm(panel);
  if (lama && lama !== baru) {
    const tetap = new Set(invPasanganKunci(baru).map(([, b]) => b));
    invPasanganKunci(lama).forEach(([a, b]) => {
      const el = invEl(panel, b);
      const v = invNilai(el);
      if (tetap.has(b) || !v || v !== invNilai(invEl(panel, a)) || v !== invOtomatis(b)) return;
      el.value = "";
      delete dnIsianOtomatis[b];
    });
    /* Pindah ke Third Party tanpa customer: Penerima bawaan Kumho Vietnam
       (customer-nya dipilih -- alamat, negara & bentuk nomor ikut profil). */
    const kotakCustomer = invEl(panel, "customer");
    const kumho = baru === "pihak-ketiga" && kotakCustomer && !invNilai(kotakCustomer) ? invCustomerPihakKetigaBawaan() : "";
    if (kumho) {
      panel.dataset.polaKini = baru;
      pilihanPilih(kotakCustomer, kumho);
      return;
    }
  }
  invTeruskanSemua(panel);
  invIsiPembeliBawaan(panel);
  invSegarkanTanda(panel);
}

/* ---------- data pengisian customer ---------- */

let invCustomerTersimpan = []; // [{ nama, isian: { polaPihak, penjualNama, ... } }]

const invCustomerKotak = () => invEl(invPanel(), "customer");
const invCustomerEntri = (nama) => {
  const k = pilihanKunci(nama);
  return (k && invCustomerTersimpan.find((c) => pilihanKunci(c.nama) === k)) || null;
};
const invRiwayatInvoice = () =>
  (typeof docNumHistoryRows !== "undefined" ? docNumHistoryRows || [] : []).filter((r) => /^invoice/.test(String(r.doc_type || "")) && r.payload);

// Isian data pengisian dari sebuah objek (payload / form): hanya kunci data yang terisi
/* SALAH KETIK YANG DIKENAL di data pihak tersimpan -- data pengisian
   customer (report_settings) & pengajuan invoice lama, mis. alamat email
   "info@dynamicdesing.co.kr": dibetulkan saat DIBACA. Form, cetak &
   Excel CIPL memakai yang benar, dan data customer tersimpan ikut benar
   begitu nomor invoice berikutnya untuknya terbit (invCustomerIngat).
   Huruf besar-kecilnya mengikuti aslinya. */
const INV_SALAH_KETIK = [[/dynamicdesing\.co\.kr/gi, "dynamicdesign.co.kr"]];
function invBetulkanKetik(v) {
  if (typeof v !== "string") return v;
  return INV_SALAH_KETIK.reduce((s, [re, benar]) => s.replace(re, (m) => (m === m.toUpperCase() ? benar.toUpperCase() : benar)), v);
}

function invAmbilData(sumber) {
  const isian = {};
  INV_KUNCI_DATA.forEach((k) => {
    const v = invBetulkanKetik(String((sumber || {})[k] == null ? "" : sumber[k]).trim());
    if (v) isian[k] = v;
  });
  return isian;
}

/* Data pengisian satu customer: tersimpan, lalu pengajuan invoice
   terakhirnya yang berisi pihak, lalu profilnya. Profil ber-pihakBaku
   (Kumho: Third Party, pembeli Dynamic Design Korea) MENANG untuk isian
   yang ia tentukan -- data tersimpan hanya melengkapi sisanya. */
function invSumberCustomer(nama, opsi) {
  const dasar = invSumberTersimpan(nama, opsi);
  const master = opsi && opsi.profilSaja ? null : invDariMaster(nama, dasar);
  return master ? Object.assign({}, dasar, master) : dasar;
}
/* Alamat & negara dari Master Data: Penerima = customer ini; Pembeli = customer
   yang sama (Direct Invoice) atau nama pembelinya sendiri (Third Party). */
function invDariMaster(nama, dasar) {
  const pihakKetiga = invPola((dasar || {}).polaPihak) === "pihak-ketiga";
  const isi = {};
  [["penerima", nama], ["pembeli", pihakKetiga ? dasar.pembeliNama : nama]].forEach(([pihak, n]) => {
    const m = masterCari("customer", n);
    if (!m) return;
    if (m.isian.alamat) isi[invKunci(pihak, "alamat")] = masterBlok(m.isian);
    if (m.isian.negara) isi[invKunci(pihak, "negara")] = m.isian.negara;
  });
  return Object.keys(isi).length ? isi : null;
}
/* Syarat customer di Master Data: hanya isian yang masih bawaan / isian mesin.
   Tertaut jadwal: tujuan, incoterm & mata uangnya milik jadwal itu. */
const INV_SYARAT_MASTER = { termPayment: "pembayaran", termsDelivery: "incoterm", finalDestination: "tempat", currency: "mata" };
function invIsiSyarat(panel, nama, tertaut) {
  const m = masterCari("customer", nama);
  if (!m) return;
  Object.keys(INV_SYARAT_MASTER).forEach((k) => {
    const el = invEl(panel, k);
    const v = m.isian[INV_SYARAT_MASTER[k]];
    if (!v || !el || !invBelumDiubah(el) || (tertaut && k !== "termPayment" && invNilai(el))) return;
    if (el.tagName !== "SELECT" || dnPunyaPilihan(el, v)) invIsiOtomatis(el, v);
  });
}
function invSumberTersimpan(nama, opsi) {
  if (!pilihanKunci(nama)) return null;
  const prof = ciplProfilCocok(nama);
  const dariProfil = prof && prof.isianPihak ? prof.isianPihak : null;
  if (!(opsi && opsi.profilSaja)) {
    let dulu = null;
    const entri = invCustomerEntri(nama);
    if (entri) dulu = entri.isian;
    else {
      const k = pilihanKunci(nama);
      const terakhir = invRiwayatInvoice()
        .filter((r) => r.payload.polaPihak && pilihanKunci(r.payload.customer) === k)
        .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))[0];
      if (terakhir) dulu = terakhir.payload;
    }
    if (dulu) return dariProfil && prof.pihakBaku ? Object.assign({}, dulu, dariProfil) : dulu;
  }
  return dariProfil;
}

/* PEMBELI BAWAAN THIRD PARTY (CIPL_PEMBELI_PIHAK_KETIGA, cipl-print.js):
   Skema berganti ke / customer ber-Skema Third Party, kotak Pembeli yang
   masih KOSONG & belum diubah sendiri diisi Dynamic Design Co., Ltd.
   (Korea). Pembeli yang sudah diketik tidak disentuh. */
function invIsiPembeliBawaan(panel) {
  if (invPolaForm(panel) !== "pihak-ketiga" || typeof CIPL_PEMBELI_PIHAK_KETIGA === "undefined") return false;
  const kotak = INV_PIHAK_ISIAN.pembeli.map((f) => invEl(panel, invKunci("pembeli", f))).filter(Boolean);
  if (!kotak.length || invNilai(invEl(panel, "pembeliNama")) || !kotak.every(invBelumDiubah)) return false;
  const isi = {
    pembeliNama: CIPL_PEMBELI_PIHAK_KETIGA[0],
    pembeliAlamat: CIPL_PEMBELI_PIHAK_KETIGA.slice(1).join("\n"),
    pembeliNegara: CIPL_PEMBELI_PIHAK_KETIGA_NEGARA,
  };
  kotak.forEach((el) => {
    if (invNilai(el) || !isi[el.dataset.dn]) return;
    invIsiOtomatis(el, isi[el.dataset.dn]);
    // Alamat & negara bawaan milik nama Dynamic Design: nama diganti ke nama tak dikenal -> dikosongkan (invIsiDariBuku)
    if (el.dataset.dn !== "pembeliNama") invDariBuku[el.dataset.dn] = el.value;
  });
  return true;
}

// Penerima bawaan Third Party: customer berprofil pihakBaku (Kumho Vietnam)
const invCustomerPihakKetigaBawaan = () => {
  const prof = CIPL_PROFIL.find((b) => b.pihakBaku && b.isianPihak && b.isianPihak.polaPihak === "pihak-ketiga");
  return prof ? prof.nama : "";
};

function invIsiDariSumber(panel, sumber) {
  if (!sumber) return;
  const pola = invEl(panel, "polaPihak");
  if (pola && INV_POLA[sumber.polaPihak] && invBelumDiubah(pola)) invIsiOtomatis(pola, sumber.polaPihak);
  INV_KUNCI_PIHAK.forEach((k) => {
    const el = invEl(panel, k);
    const v = sumber[k] == null ? "" : invBetulkanKetik(String(sumber[k]));
    if (el && v.trim() && invBelumDiubah(el)) invIsiOtomatis(el, v);
  });
}

/* Nama yang ditawarkan di kotak Customer, Pembeli & Penerima: customer Master
   Data yang jenisnya sama dengan tab form ini (Export / Local Sale) */
const invCustomerDaftar = () => masterNama("customer", invJualForm());
function invCustomerGambar() {
  pilihanGambar(invCustomerKotak(), invCustomerDaftar(), {
    kosong: tt("Pilih customer…", "Select a customer…"),
    tambah: tt("+ Tambah customer baru…", "+ Add a new customer…"),
    sentinel: INV_CUSTOMER_BARU,
  });
}
// Ejaan bakunya, juga customer yang jenisnya tidak ditawarkan di tab ini
const invEjaanCustomer = (nama) => masterEjaanNama("customer", nama) || nama;
// Nama dari luar daftar (jadwal ditautkan, pengajuan lama) jadi pilihan; ejaan yang ada menang
function invCustomerPastikan(nama) {
  return pilihanPastikan(invCustomerKotak(), invEjaanCustomer(nama));
}

/* report_settings "invoice-customer" = { customer: [{ nama, isian }] }.
   Dimuat tiap halaman Nomor Dokumen dibuka; gagal -> daftar yang ada
   tetap dipakai, form tetap bisa diisi. */
async function invCustomerBaca() {
  const { customer } = (await setelanBaca(INV_CUSTOMER_KUNCI)) || {};
  return (Array.isArray(customer) ? customer : []).filter((c) => c && pilihanKunci(c.nama)).map((c) => ({ nama: pilihanRapikan(c.nama), isian: invAmbilData(c.isian) }));
}
async function invCustomerMuat() {
  try {
    invCustomerTersimpan = await invCustomerBaca();
  } catch (e) {
    console.warn("Daftar customer invoice tidak termuat:", e);
  }
  invCustomerGambar();
}

/* Menyimpan data pengisian satu customer. Dibaca ulang lebih dulu lalu
   digabung, supaya customer yang ditambahkan pengguna lain tidak
   tertimpa. Tidak menulis apa pun bila datanya tidak berubah. */
async function invCustomerSimpan(nama, isian, opsi) {
  const rapi = pilihanRapikan(nama);
  const k = pilihanKunci(rapi);
  if (!k) return false;
  try {
    const daftar = await invCustomerBaca();
    const i = daftar.findIndex((c) => pilihanKunci(c.nama) === k);
    const baru = { nama: i >= 0 ? daftar[i].nama : rapi, isian: Object.assign({}, i >= 0 ? daftar[i].isian : {}, isian) };
    if (i >= 0 && JSON.stringify(daftar[i]) === JSON.stringify(baru)) {
      invCustomerTersimpan = daftar;
      return true;
    }
    if (i >= 0) daftar[i] = baru;
    else daftar.push(baru);
    await setelanSimpan(INV_CUSTOMER_KUNCI, { customer: daftar });
    invCustomerTersimpan = daftar;
    return true;
  } catch (e) {
    console.error(e);
    if (!(opsi && opsi.diam))
      showToast(
        tt(
          `${rapi} dipakai untuk pengajuan ini, tetapi belum masuk daftar customer. Periksa koneksi, lalu coba lagi.`,
          `${rapi} is used for this request, but was not added to the customer list. Check your connection, then try again.`,
        ),
        "warning",
      );
    return false;
  }
}

/* Nomor invoice terbit / diubah: data pengisian customernya diperbarui,
   jadi invoice berikutnya untuk customer itu langsung terisi sama. */
function invCustomerIngat(payload) {
  const p = payload || {};
  if (!pilihanKunci(p.customer) || p.customer === INV_CUSTOMER_BARU) return Promise.resolve(false);
  return invCustomerSimpan(p.customer, invAmbilData(p), { diam: true });
}

/* "+ Tambah customer baru…": nama + Skema Invoice-nya. Customer langsung
   terpilih; isian Pihak-nya diisi di form dan ikut tersimpan saat nomor
   terbit. */
function invCustomerTambah(kotak) {
  showPrompt({
    title: tt("Tambah customer baru", "Add a new customer"),
    icon: "bi-person-plus",
    ck: tt("Customer langsung terpilih. Lengkapi datanya di form; tersimpan saat nomor diterbitkan dan terisi sendiri lain kali.", "The customer is selected right away. Complete its details in the form; they are saved with the number and filled in next time."),
    okText: tt("Tambah", "Add"),
    fields: [
      { key: "nama", label: tt("Nama customer", "Customer name"), placeholder: tt("mis. KUMHO TIRE (VIETNAM) CO., LTD", "e.g. KUMHO TIRE (VIETNAM) CO., LTD") },
      {
        key: "polaPihak",
        label: tt("Skema Invoice", "Invoice Scheme"),
        type: "select",
        value: INV_POLA_BAWAAN,
        options: Object.keys(INV_POLA_LABEL).map((v) => ({ value: v, label: tt(...INV_POLA_LABEL[v]) })),
      },
    ],
    onSubmit: (v) => {
      const nama = pilihanRapikan(v.nama).toUpperCase();
      if (!nama) return tt("Nama customer harus diisi.", "The customer name is required.");
      if (nama.length > INV_CUSTOMER_MAKS_HURUF)
        return tt(`Nama customer paling panjang ${INV_CUSTOMER_MAKS_HURUF} huruf.`, `The customer name can have at most ${INV_CUSTOMER_MAKS_HURUF} characters.`);
      pilihanPilih(kotak, invEjaanCustomer(nama)); // data customer bernama sama (bila ada) ikut terisi
      // Skema yang dipilih di kotak isian ini yang berlaku
      const panel = invPanel();
      const pola = invEl(panel, "polaPihak");
      if (pola) {
        invIsiOtomatis(pola, invPola(v.polaPihak));
        invGantiPola(panel);
      }
      // Local Sale: negaranya Indonesia, jadi namanya langsung masuk daftar customer Local
      invCustomerSimpan(kotak.value, Object.assign({ polaPihak: invPola(v.polaPihak) }, invJualForm() === "Lokal" ? { penerimaNegara: "ID" } : {}));
      return true;
    },
  });
}

/* ---------- buku alamat Pembeli & Penerima ---------- */

/* NAMA YANG SUDAH DIKENAL -> ALAMAT & NEGARANYA. Mengetik (atau memilih
   dari saran) nama Pembeli / Penerima yang pernah dipakai langsung
   mengisi alamat & negaranya -- tidak diketik ulang tiap invoice, dan
   tidak berbeda-beda tiap kali diketik. Sumbernya, yang lebih dulu
   menang:
     0. Master Data Customer (master-data.js);
     1. pengajuan invoice di riwayat, terbaru dulu (isian pihaknya);
     2. data pengisian customer tersimpan (report_settings);
     3. profil pelanggan (CIPL_PROFIL): Kumho Vietnam (penerima, alamat
        yang tercetak) & pembelinya Dynamic Design Co., Ltd.;
     4. Data PEB jadwal export (pembeli & penerima hasil impor CEISA);
     5. penerima Surat Jalan Lokal yang sudah terbit (masterSemua).
   Jadi pihak baru cukup diketik sekali: begitu nomor invoicenya terbit,
   namanya dikenal di invoice berikutnya.
   Satu buku per peran; nama yang belum pernah menjadi peran itu dicari
   di buku peran satunya -- perusahaan yang sama bisa jadi Penerima di
   Direct Invoice dan Pembeli di Third Party Invoice. Nama dicocokkan
   dengan huruf & angka saja ("DYNAMIC DESIGN CO., LTD." = "Dynamic Design
   Co Ltd").
   Diketik: hanya mengisi alamat / negara yang belum diubah sendiri (kosong,
   atau masih isian mesin). Dipilih dari daftarnya: alamat & negaranya selalu
   ikut perusahaan itu. Nama yang diganti ke nama yang tidak dikenal
   mengosongkan lagi alamat & negara yang tadi diisikan buku ini, supaya
   alamat perusahaan lain tidak tertinggal. */
const INV_BUKU_PERAN = {
  pembeli: { nama: "pembeliNama", alamat: "pembeliAlamat", negara: "pembeliNegara" },
  penerima: { nama: "penerimaNama", alamat: "consigneeAddress", negara: "penerimaNegara" },
};
const invPeranLain = (peran) => (peran === "pembeli" ? "penerima" : "pembeli");
let invBukuSimpan = null; // dibentuk saat kotak nama difokus, dipakai selama mengetik
const invDariBuku = {}; // { kunci isian: nilai yang diisikan buku }

function invBentukBuku() {
  const buku = { pembeli: new Map(), penerima: new Map() };
  const catat = (peran, nama, alamat, negara) => {
    const n = String(nama || "").replace(/\s+/g, " ").trim();
    const a = invBetulkanKetik(String(alamat || "").trim());
    const k = kunciAlnum(n);
    if (!k || !a || buku[peran].has(k)) return;
    buku[peran].set(k, { nama: n, alamat: a, negara: String(negara || "").trim() });
  };
  const dariIsian = (x) => {
    if (!x) return;
    catat("pembeli", x.pembeliNama, x.pembeliAlamat, x.pembeliNegara);
    catat("penerima", x.penerimaNama || x.customer, x.consigneeAddress, x.penerimaNegara);
  };
  const dariProfil = (prof) => {
    const ip = prof.isianPihak || {};
    catat("penerima", prof.nama, (prof.lines || []).join("\n"), ip.penerimaNegara);
    catat("pembeli", ip.pembeliNama, ip.pembeliAlamat, ip.pembeliNegara);
  };
  /* Profil ber-pihakBaku (Kumho Vietnam & pembelinya, Dynamic Design
     Korea) DULUAN: blok alamat tulisan pengguna menang atas alamat lama di
     riwayat invoice (yang bisa saja satu baris tanpa ATTN / TEL). Nama
     lain: riwayat terbaru tetap yang menang. */
  masterTersimpan.customer.forEach((e) => !e.hapus && catat("penerima", e.nama, masterBlok(e.isian), e.isian.negara));
  CIPL_PROFIL.filter((prof) => prof.pihakBaku).forEach(dariProfil);
  invRiwayatInvoice()
    .slice()
    .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))
    .forEach((r) => dariIsian(r.payload));
  invCustomerTersimpan.forEach((c) => dariIsian(c.isian));
  CIPL_PROFIL.filter((prof) => !prof.pihakBaku).forEach(dariProfil);
  ((typeof data !== "undefined" && data.export) || []).forEach((s) => {
    const pihak = (s && s.dataPabean && s.dataPabean.pihak) || {};
    ["pembeli", "penerima"].forEach((peran) => {
      const x = pihak[peran] || {};
      catat(peran, x.nama, x.alamat, x.negara);
    });
  });
  masterRiwayat.customer.forEach((e) => catat("penerima", e.nama, e.isian.alamat, e.isian.negara));
  return buku;
}
const invBuku = () => invBukuSimpan || (invBukuSimpan = invBentukBuku());

// Entri buku untuk sebuah nama: peran itu dulu, lalu peran satunya
function invCariBuku(peran, nama) {
  const k = kunciAlnum(nama);
  if (!k) return null;
  const buku = invBuku();
  // Yang beralamat di Master Data tercatat di buku penerima, untuk kedua peran
  const master = masterCari("customer", nama);
  if (master && master.isian.alamat) return buku.penerima.get(k);
  return buku[peran].get(k) || buku[invPeranLain(peran)].get(k) || null;
}

// { nama, alamat, negara } perusahaan yang sudah dikenal, atau null (buku dibentuk ulang: data bisa baru)
function invPihakDikenal(nama) {
  invBukuSimpan = null;
  return invCariBuku("penerima", nama);
}

/* Alamat & negara satu peran menurut namanya. kosongSaja: hanya isian
   yang masih kosong (sesudah Customer dipilih -- isian dari data
   customer tidak ditimpa); paksa: namanya baru dipilih dari daftar, isian
   yang diketik sendiri pun diganti. Hasil: ada yang berubah atau tidak. */
function invIsiDariBuku(panel, peran, opsi) {
  const isian = INV_BUKU_PERAN[peran];
  const hit = invCariBuku(peran, invNilai(invEl(panel, isian.nama)));
  const diubah = [];
  [[isian.alamat, hit && hit.alamat], [isian.negara, hit && hit.negara]].forEach(([k, v]) => {
    const el = invEl(panel, k);
    if (!el) return;
    if (v) {
      /* Sudah berisi persis isian buku (mis. bawaan Third Party / profil):
         dicatat milik nama ini -- nama diganti ke nama tak dikenal ikut
         mengosongkannya, seperti isian yang diisi buku sendiri. */
      if (el.value === v) {
        if (invBelumDiubah(el)) invDariBuku[k] = v;
        return;
      }
      if (!(opsi && opsi.paksa) && (!invBelumDiubah(el) || (opsi && opsi.kosongSaja && invNilai(el)))) return;
      invIsiOtomatis(el, v);
      invDariBuku[k] = el.value;
      diubah.push(k);
    } else if (invDariBuku[k] != null && el.value === invDariBuku[k]) {
      el.value = "";
      delete dnIsianOtomatis[k];
      delete invDariBuku[k];
      diubah.push(k);
    }
  });
  // Direct Invoice: Pembeli ikut alamat & negara Penerima yang baru terisi
  diubah.forEach((k) => invTeruskan(panel, k, new Set()));
  return diubah.length > 0;
}

/* Isian pihak yang DITETAPKAN profil pelanggan (cipl-print.js) untuk
   customer ini: alamat Consignee = blok profil (alamat + ATTN / TEL /
   E-MAIL / Fax), dan untuk profil ber-pihakBaku (Kumho) seluruh isian
   Pihak-nya (pembeli Dynamic Design Korea berikut blok alamatnya). */
function invIsianProfil(nama) {
  const prof = typeof ciplProfilCocok === "function" ? ciplProfilCocok(nama) : null;
  const kunci = new Set();
  if (!prof) return kunci;
  if ((prof.lines || []).length) kunci.add("consigneeAddress");
  if (prof.pihakBaku) Object.keys(prof.isianPihak || {}).forEach((k) => kunci.add(k));
  return kunci;
}

/* Jadwal export yang ditautkan: pihak dari Data PEB-nya (bila ada) --
   eksportir -> Penjual. set = pengisi isian otomatis docnum-view.js.
   Isian yang ditetapkan profil pelanggan TIDAK diambil dari Data PEB:
   alamat di Data PEB hanya baris alamatnya, satu baris (dpAlamatPeb,
   untuk CEISA) -- dulu ia menimpa blok Consignee Kumho lengkap yang baru
   diisikan dari profil (ATTN, TEL, E-MAIL & Fax hilang). */
function invIsiDariJadwal(s, set) {
  const pihak = (s && s.dataPabean && s.dataPabean.pihak) || {};
  const panel = invPanel();
  const nama = invNilai(invEl(panel, "customer")) || (s && s.party) || "";
  /* Customer berprofil pihakBaku (Kumho): isian Pihak-nya dari profil dulu
     -- sama dengan memilih customer itu di dropdown (kotak Customer diisi
     docnum-view.js tanpa peristiwa change). Isian yang diubah sendiri
     tidak ditimpa (invIsiDariSumber). Begitu pula customer di Master Data. */
  const prof = typeof ciplProfilCocok === "function" ? ciplProfilCocok(nama) : null;
  const master = invDariMaster(nama, invSumberTersimpan(nama));
  if (panel && ((prof && prof.pihakBaku) || master)) invIsiDariSumber(panel, invSumberCustomer(nama));
  const dariProfil = invIsianProfil(nama);
  Object.keys(master || {}).forEach((k) => dariProfil.add(k));
  [["eksportir", "penjual"], ["pemilik", "pemilik"], ["pembeli", "pembeli"], ["penerima", "penerima"]].forEach(([dari, ke]) => {
    const x = pihak[dari] || {};
    INV_PIHAK_ISIAN[ke].forEach((f) => {
      const v = f === "npwp" ? x.identitas || x.npwp : x[f];
      if (dpAda(v) && !dariProfil.has(invKunci(ke, f))) set(invKunci(ke, f), String(v));
    });
  });
  if (panel) invGantiPola(panel);
}

/* ---------- pasang ---------- */

/* Bawaan Penjual & Pemilik = perusahaan sendiri: nama & alamat persis
   kotak Shipper CIPL (CIPL_SHIPPER), NPWP dari data PEB perusahaan.
   Satu sumber -- tidak ditulis ulang di HTML. */
function invPasangBawaan(panel) {
  const nama = CIPL_SHIPPER[0];
  const alamat = CIPL_SHIPPER.slice(1).join("\n");
  ["penjual", "pemilik"].forEach((p) => {
    [["Nama", nama], ["Alamat", alamat], ["Npwp", DP_PERUSAHAAN.npwp]].forEach(([f, v]) => {
      const el = invEl(panel, p + f);
      if (!el) return;
      const kosong = !el.value;
      el.defaultValue = v;
      if (kosong) el.value = v;
    });
  });
}

/* Dipanggil sesudah form diisi ulang tanpa peristiwa ketik (dikosongkan,
   pengajuan dibuka untuk diubah, draf dipulihkan). lengkapi: pengajuan
   LAMA tanpa isian pihak dilengkapi dari profil customernya. */
function invPihakSegarkan(opsi) {
  const panel = invPanel();
  if (!panel) return;
  // Isian form diganti seluruhnya: catatan "diisikan buku" yang lama tidak berlaku lagi
  Object.keys(invDariBuku).forEach((k) => delete invDariBuku[k]);
  if (opsi && opsi.lengkapi && !invNilai(invEl(panel, "penerimaNama")))
    invIsiDariSumber(panel, invSumberCustomer(invNilai(invEl(panel, "customer")), { profilSaja: true }));
  invTeruskanSemua(panel);
  invSegarkanTanda(panel);
}

(function invPasang() {
  const panel = invPanel();
  if (!panel || !invEl(panel, "polaPihak")) return;
  invPasangBawaan(panel);
  invTerapkanShipperBaku(panel);
  invCustomerGambar();
  const peranNama = (k) => Object.keys(INV_BUKU_PERAN).find((p) => INV_BUKU_PERAN[p].nama === k) || "";
  panel.addEventListener("input", (e) => {
    const k = e.target.dataset && e.target.dataset.dn;
    if (!k || (k !== "customer" && !INV_KUNCI_PIHAK.includes(k))) return;
    invTeruskan(panel, k, new Set());
    // Nama Pembeli / Penerima yang dikenal -> alamat & negaranya (buku alamat)
    if (peranNama(k)) invIsiDariBuku(panel, peranNama(k));
    invSegarkanTanda(panel);
  });
  panel.addEventListener("change", (e) => {
    const k = e.target.dataset && e.target.dataset.dn;
    if (k === "polaPihak") invGantiPola(panel);
    else if (k === "customer" && e.target.value !== INV_CUSTOMER_BARU) {
      invIsiDariSumber(panel, invSumberCustomer(e.target.value));
      invIsiSyarat(panel, e.target.value, !!$("#dnInvoiceShipmentPick").value);
      // Profil pihakBaku (Kumho): alamat consignee profil menang atas buku alamat / riwayat -- tidak atas Master Data
      const prof = ciplProfilCocok(e.target.value);
      const master = masterCari("customer", e.target.value);
      const alamat = invEl(panel, "consigneeAddress");
      if (prof && prof.pihakBaku && !(master && master.isian.alamat) && alamat && invBelumDiubah(alamat) && (prof.lines || []).length) invIsiOtomatis(alamat, prof.lines.join("\n"));
      invGantiPola(panel);
      // Nama yang ikut Customer: alamat yang masih kosong dari buku alamat
      invBukuSimpan = null;
      ["penerima", "pembeli"].forEach((p) => invIsiDariBuku(panel, p, { kosongSaja: true }));
      invSegarkanTanda(panel);
    }
  });
  // Buku dibentuk ulang tiap kotak nama difokus: riwayat, customer & jadwal bisa sudah bertambah
  panel.addEventListener("focusin", (e) => {
    if (peranNama(e.target.dataset && e.target.dataset.dn)) invBukuSimpan = null;
  });
  Object.keys(INV_BUKU_PERAN).forEach((peran) =>
    pasangPilihPihak(invEl(panel, INV_BUKU_PERAN[peran].nama), {
      daftar: invCustomerDaftar,
      ejaan: (nama) => masterEjaanNama("customer", nama),
      dipilih: () => {
        invBukuSimpan = null; // Master Data bisa baru dimuat selagi kotaknya difokus
        invIsiDariBuku(panel, peran, { paksa: true });
        invSegarkanTanda(panel);
      },
    }));
  // Pilihan disegarkan tiap dibuka: riwayat & jadwal bisa sudah bertambah
  invCustomerKotak().addEventListener("focus", invCustomerGambar);
  pilihanPasangTambah('[data-docnum-panel="invoice"] [data-dn="customer"]', INV_CUSTOMER_BARU, invCustomerTambah);
  invSegarkanTanda(panel);
})();
