"use strict";

/* ------------------------------------------------------------------
   RINGKASAN PENGAJUAN DANA — tab "Summary" di riwayat Pengajuan Dana

   Seluruh pengajuan dana dalam satu tabel:
     No | Invoice Date | Invoice/Bill Number | BL/AWB | Company | Cost |
     Customer | Details | Due Date
   ditambah penyaring (rentang tanggal, Company, Customer, Jenis
   Pengeluaran) dan PENGELOMPOKAN ala pivot table: total nilai per
   Company, per Customer, per Jenis Pengeluaran, atau per Bulan. Baris
   kelompok bisa diklik untuk menyaring rincian ke kelompok itu.

   Menggantikan jendela "Vendor Summary" yang lama: kelompok per Company
   di sini persis ringkasan per vendor itu, dan dua tempat yang
   menghitung hal yang sama hanya menunggu saatnya berbeda hasil.

   Company = isian "Dibayarkan Kepada" (VENDOR yang menagih). Customer =
   isian Customer (yang menanggung biaya). Dua pihak berbeda -- tidak
   pernah dicampur, termasuk dalam daftar pilihan penyaringnya.

   PATOKAN TANGGAL: Tanggal Invoice. Pengajuan lama yang terbit sebelum
   isian itu ada memakai tanggal suratnya, ditandai redup di tabel --
   tanpa cadangan itu seluruh riwayat lama hilang dari ringkasan.

   Cost = frTotalPengajuan(), fungsi yang sama dengan "Terbilang" di
   surat cetaknya: ringkasan tidak pernah menjumlahkan angka yang
   berbeda dari yang tertulis di surat pengajuan itu sendiri. Mata uang
   tidak pernah dicampur -- rupiah & dolar dijumlahkan terpisah.
------------------------------------------------------------------ */

const FSUM_TAB = "__ringkasan__";
const FSUM_PER_AMBIL = 1000;

let fsumBaris = null;   // baris pengajuan dana (salinan; dijaga realtime lewat fsumTerapkanBaris)
let fsumWaktu = 0;      // kapan fsumBaris terakhir dibaca dari database
let fsumVersi = 0;      // naik tiap fsumLupakan(): bacaan yang dikirim sebelumnya tidak dipakai
let fsumJanji = null;   // bacaan seluruh pengajuan yang sedang berjalan -- dipakai bersama
const FSUM_SEGAR_MS = 15000;
let fsumPemilih = null; // pemilih rentang tanggal milik tab ini
/* Penyaring bertahan selama halaman terbuka: pindah ke tab lain lalu
   kembali tidak mengulang pilihan dari awal. Bawaannya SEMUA data,
   dikelompokkan per Company. */
/* tahun: "" = tahun BERJALAN, dibaca saat digambar -- bukan dipatok
   saat halaman dimuat, supaya halaman yang dibiarkan terbuka melewati
   tahun baru ikut berpindah ke tahun yang baru. */
const FSUM_SARINGAN_AWAL = {
  dasar: "invoice", dari: "", sampai: "", company: "", customer: "", jenis: "", transaksi: "", bayar: "", kelompok: "company",
  tahun: "",
  dasarRekap: "invoice", // tanggal yang dipakai rekap bulanan: "invoice" | "bayar"
};
const fsumSaringan = Object.assign({}, FSUM_SARINGAN_AWAL);

function fsumTanggal(row) {
  const p = (row && row.payload) || {};
  return p.invoiceDate || (row && row.doc_date) || "";
}

/* Kunci pengelompokan: huruf besar, spasi dirapatkan. "FedEx", "FEDEX"
   dan "Fedex  " adalah pihak yang sama; tanpa ini satu pihak terpecah
   jadi beberapa baris dengan total masing-masing. */
function fsumKunci(teks) {
  return String(teks || "").trim().toUpperCase().replace(/\s+/g, " ");
}

/* Satu pengajuan -> satu baris ringkasan. */
function fsumKolom(row) {
  const p = (row && row.payload) || {};
  return {
    id: row.id,
    nomorSurat: row.doc_number || "",
    docNo: String(p.docNo || "").trim(), // isian "Doc No" di form; hanya untuk dicari (fsumSaring)
    tanggal: fsumTanggal(row),
    adaTglInvoice: !!p.invoiceDate,
    tglTerbit: String(row.doc_date || "").slice(0, 10),
    nomor: (typeof fundSemuaNomor === "function" ? fundSemuaNomor(p) : [p.invoiceNo]).concat([p.billingNo])
      .map((x) => String(x || "").trim()).filter(Boolean).join(" / "),
    blAwb: String(p.blAwb || "").trim(),
    company: String(p.payee || "").trim(),
    customer: String(p.customer || "").trim(),
    jenis: String(p.expenseType || "").trim(),
    transaksi: fundJenisTransaksiBaku(p.transactionType),
    detail: String(p.notes || "").trim(),
    jatuhTempo: p.invoiceDueDate || "",
    lunas: !!p.paidAt,
    tglBayar: p.paidAt || "",
    mataUang: p.currency || "IDR",
    nilai: frTotalPengajuan(p),
  };
}

// Jenis tanggal yang disaring rentangnya -> kolomnya (fsumKolom)
const FSUM_TANGGAL = { invoice: "tanggal", jatuhTempo: "jatuhTempo", bayar: "tglBayar", terbit: "tglTerbit" };
function fsumSaring(kolom, f) {
  return kolom.filter((k) => {
    const tgl = k[FSUM_TANGGAL[f.dasar]];
    if (f.dari && (!tgl || tgl < f.dari || tgl > f.sampai)) return false;
    if (f.company && fsumKunci(k.company) !== f.company) return false;
    if (f.customer && fsumKunci(k.customer) !== f.customer) return false;
    if (f.jenis && k.jenis !== f.jenis) return false;
    if (f.transaksi && k.transaksi !== f.transaksi) return false;
    if (!dnCocokBayar(f.bayar, k.jatuhTempo, k.lunas)) return false;
    // Kotak cari riwayat ikut berlaku di sini: seluruh kolom teks + nominal Cost (dnAngkaCari, docnum-view.js)
    if (f.q) {
      const isi = [k.nomorSurat, k.docNo, k.nomor, k.blAwb, k.company, k.customer, k.detail, k.jenis, k.transaksi].join(" ").toLowerCase();
      const nilai = frNilai(k.nilai, k.mataUang).replace(/\D/g, "");
      const nominal = typeof dnAngkaCari === "function" ? dnAngkaCari(f.q) : [];
      if (!isi.includes(String(f.q).toLowerCase()) && !nominal.some((a) => nilai.includes(a))) return false;
    }
    return true;
  });
}

const fsumTeksJenis = (j) => (j === "Lainnya" ? tt("Lainnya", "Other") : j);
function fsumTeksBulan(kunci) {
  if (!/^\d{4}-\d{2}$/.test(kunci)) return "—";
  const [y, m] = kunci.split("-").map(Number);
  return `${bulanPanjang(m - 1)} ${y}`;
}

/* Pilihan Jenis Transaksi -- sama dengan dropdown di form Pengajuan Dana. */
const FUND_JENIS_TRANSAKSI = ["Sea Import", "Sea Export", "Air Import", "Air Export", "Trucking"];

/* Nama lama -> nama baru. Angkutan darat dalam negeri dulu "Local Sale",
   lalu "Inland Trucking", kini "Trucking" saja.
   migration-fund-trucking.sql mengganti data yang tersimpan (keduanya);
   selama belum dijalankan, pengajuan lama tetap terbaca dengan nama baru
   di semua tampilan, ringkasan, laporan, dan saat dibuka untuk diubah. */
const FUND_TRANSAKSI_LAMA = { "Local Sale": "Trucking", "Inland Trucking": "Trucking" };
function fundJenisTransaksiBaku(v) {
  const teks = String(v == null ? "" : v).trim();
  return FUND_TRANSAKSI_LAMA[teks] || teks;
}

/* Cara mengelompokkan. `kunci` menentukan baris mana yang digabung,
   `tampil` teks yang ditulis, `saring` penyaring yang dipasang saat
   baris kelompoknya diklik. */
const FSUM_KELOMPOK = {
  company: {
    label: () => "Company",
    kunci: (k) => fsumKunci(k.company),
    tampil: (k) => k.company,
    saring: (kunci) => ({ company: kunci }),
  },
  customer: {
    label: () => "Customer",
    kunci: (k) => fsumKunci(k.customer),
    tampil: (k) => k.customer,
    saring: (kunci) => ({ customer: kunci }),
  },
  jenis: {
    label: () => tt("Jenis Pengeluaran", "Expense Type"),
    kunci: (k) => k.jenis,
    tampil: (k) => fsumTeksJenis(k.jenis),
    saring: (kunci) => ({ jenis: kunci }),
  },
  /* Sea Import / Air Export / Trucking ... -- pengajuan lama tanpa
     isian ini terkumpul di satu baris "—". */
  transaksi: {
    label: () => tt("Jenis Transaksi", "Transaction Type"),
    kunci: (k) => k.transaksi,
    tampil: (k) => k.transaksi || "\u2014",
    saring: (kunci) => ({ transaksi: kunci }),
  },
  /* Lunas vs belum lunas -- pertanyaan "berapa yang masih harus
     dibayar" dijawab satu baris di sini, tanpa menjumlah manual. */
  bayar: {
    label: () => tt("Status Bayar", "Payment"),
    kunci: (k) => (k.lunas ? "lunas" : "belum"),
    tampil: (k) => (k.lunas ? tt("Lunas", "Paid") : tt("Belum Lunas", "Unpaid")),
    saring: (kunci) => ({ bayar: kunci }),
  },
  bulan: {
    label: () => tt("Bulan", "Month"),
    kunci: (k) => (k.tanggal || "").slice(0, 7),
    tampil: (k) => fsumTeksBulan((k.tanggal || "").slice(0, 7)),
    saring: (kunci) => {
      const [y, m] = kunci.split("-").map(Number);
      return { dasar: "invoice", dari: drpIsoOf(y, m - 1, 1), sampai: drpIsoOf(y, m, 0) };
    },
  },
};

// Mata uang tanpa kembar: rupiah dulu, lainnya abjad
const urutMataUang = (daftar) =>
  [...new Set(daftar)].sort((a, b) => (a === "IDR" ? -1 : b === "IDR" ? 1 : a.localeCompare(b)));

/* Total per kelompok. Urutan: bulan menurut waktu (terbaru dulu), yang
   lain dari biaya rupiah terbesar -- pertanyaan yang dijawab pivot ini
   biasanya "ke mana uang paling banyak keluar". */
function fsumPivot(kolom, kelompok) {
  const def = FSUM_KELOMPOK[kelompok];
  const peta = new Map();
  const totalSemua = {};
  kolom.forEach((k) => {
    totalSemua[k.mataUang] = (totalSemua[k.mataUang] || 0) + k.nilai;
    if (!def) return;
    const kunci = def.kunci(k) || "";
    let g = peta.get(kunci);
    if (!g) {
      g = { kunci, label: def.tampil(k), jumlah: 0, total: {} };
      peta.set(kunci, g);
    }
    g.jumlah += 1;
    g.total[k.mataUang] = (g.total[k.mataUang] || 0) + k.nilai;
  });
  const grup = [...peta.values()].sort((a, b) =>
    kelompok === "bulan"
      ? b.kunci.localeCompare(a.kunci)
      : (b.total.IDR || 0) - (a.total.IDR || 0) ||
        (b.total.USD || 0) - (a.total.USD || 0) ||
        String(a.label).localeCompare(String(b.label)),
  );
  return {
    grup,
    mataUang: urutMataUang(kolom.map((k) => k.mataUang)),
    totalSemua,
    jumlah: kolom.length,
  };
}

/* ------------------------------------------------------------------
   REKAP BULANAN — Januari s.d. Desember untuk satu tahun

   Jumlah pengajuan & total cost per bulan menurut Tanggal Invoice.
   Semua penyaring di atas berlaku KECUALI rentang tanggal: rekap ini
   sudah berbatas tahun sendiri, dan rentang "1-6 September" yang
   dipakai untuk rincian akan mengosongkan sebelas bulan lainnya.

   Pilihan tahunnya TIDAK ditulis tetap: tahun-tahun yang ada di data
   ditambah tahun berjalan. Tahun baru muncul sendiri begitu tiba (atau
   begitu ada pengajuan bertanggal tahun itu), tanpa perlu diubah.
------------------------------------------------------------------ */
const fsumTahunIni = () => String(new Date().getFullYear());
const fsumTahunDipilih = () => fsumSaringan.tahun || fsumTahunIni();

/* DASAR TANGGAL REKAP: Tanggal Invoice (bawaan), atau Tanggal Bayar --
   tanggal yang diisi saat pengajuan ditandai lunas. Dengan Tanggal
   Bayar, pengajuan yang belum lunas tidak punya tanggal, jadi tidak
   masuk bulan mana pun: rekapnya menjawab "berapa yang sudah dibayar
   tiap bulan". */
const fsumTanggalRekap = (k, dasar) => (dasar === "bayar" ? k.tglBayar : k.tanggal) || "";

/* Pilihan tahun: tahun-tahun yang ada di data (menurut dasar tanggal
   yang dipilih) + tahun berjalan + tahun yang sedang dipilih. Yang
   terakhir supaya pilihan di layar tetap cocok dengan isi tabelnya
   ketika dasar tanggal diganti ke dasar yang tidak punya tahun itu. */
function fsumDaftarTahun(kolom, dasar, terpilih) {
  const tahun = new Set([fsumTahunIni()]);
  if (terpilih) tahun.add(String(terpilih));
  kolom.forEach((k) => {
    const tgl = fsumTanggalRekap(k, dasar);
    if (/^\d{4}/.test(tgl)) tahun.add(tgl.slice(0, 4));
  });
  return [...tahun].sort((a, b) => b.localeCompare(a));
}

function fsumRekapBulanan(kolom, tahun, dasar) {
  const bulan = Array.from({ length: 12 }, (_, i) => ({ bulan: i, jumlah: 0, total: {} }));
  const totalTahun = {};
  let jumlahTahun = 0;
  const mataUang = [];
  kolom.forEach((k) => {
    const tgl = fsumTanggalRekap(k, dasar);
    if (!tgl || tgl.slice(0, 4) !== String(tahun)) return;
    const b = bulan[Number(tgl.slice(5, 7)) - 1];
    if (!b) return;
    b.jumlah += 1;
    b.total[k.mataUang] = (b.total[k.mataUang] || 0) + k.nilai;
    totalTahun[k.mataUang] = (totalTahun[k.mataUang] || 0) + k.nilai;
    jumlahTahun += 1;
    mataUang.push(k.mataUang);
  });
  // Paling tidak kolom rupiah -- tahun tanpa data tetap punya tabel.
  const kolomUang = mataUang.length ? urutMataUang(mataUang) : ["IDR"];
  return { bulan, totalTahun, jumlahTahun, mataUang: kolomUang };
}

function fsumRekapHtml(semua, saringan) {
  const tahun = fsumTahunDipilih();
  const dasarTgl = fsumSaringan.dasarRekap === "bayar" ? "bayar" : "invoice";
  // Semua penyaring berlaku, KECUALI rentang tanggal (lihat di atas).
  const dasar = fsumSaring(semua, Object.assign({}, saringan, { dari: "", sampai: "" }));
  const r = fsumRekapBulanan(dasar, tahun, dasarTgl);
  const uang = (obj, m) => (obj[m] ? fsumUang(obj[m], m) : "—");
  const opsiTahun = fsumDaftarTahun(semua, dasarTgl, tahun)
    .map((y) => `<option value="${y}" ${y === tahun ? "selected" : ""}>${y}</option>`)
    .join("");
  const opsiDasar = [["invoice", tt("Tanggal Invoice", "Invoice Date")], ["bayar", tt("Tanggal Bayar", "Paid Date")]]
    .map(([v, teks]) => `<option value="${v}" ${v === dasarTgl ? "selected" : ""}>${escapeHtml(teks)}</option>`)
    .join("");
  const cara = caraKerjaHtml([
    tt("Jumlah invoice dan total biaya tiap bulan dalam setahun. Rentang tanggal di atas tidak berlaku di sini.",
      "Invoices and total cost of each month of the year. The date range above does not apply here."),
    ckDaftar([
      tt("<b>Tanggal Invoice</b>: semua pengajuan.", "<b>Invoice Date</b>: every request."),
      tt("<b>Tanggal Bayar</b>: hanya yang sudah lunas.", "<b>Paid Date</b>: paid ones only."),
    ]),
  ]);
  const baris = r.bulan.map((b) => `
    <tr class="${b.jumlah ? "" : "fsum-rekap-kosong"}">
      <td>${escapeHtml(bulanPanjang(b.bulan))}</td>
      <td class="fsum-angka">${b.jumlah}</td>
      ${r.mataUang.map((m) => `<td class="fsum-angka">${uang(b.total, m)}</td>`).join("")}
    </tr>`).join("");
  return `
    <section class="fsum-rekap">
      <div class="fsum-rekap-kepala">
        <div class="fsum-judul">${escapeHtml(tt(`Rekap Bulanan Tahun ${tahun}`, `Monthly Recap ${tahun}`))}${cara}</div>
        <div class="fsum-rekap-pilih">
          <label class="fsum-rekap-tahun">
            <span class="fsum-saring-label">${escapeHtml(tt("Berdasarkan", "Based on"))}</span>
            <select class="form-select form-select-sm" data-fsum="dasarRekap">${opsiDasar}</select>
          </label>
          <label class="fsum-rekap-tahun">
            <span class="fsum-saring-label">${escapeHtml(tt("Tahun", "Year"))}</span>
            <select class="form-select form-select-sm" data-fsum="tahun">${opsiTahun}</select>
          </label>
        </div>
      </div>
      <div class="fsum-wrap">
        <table class="fsum-tabel fsum-rekap-tabel">
          <thead><tr>
            <th>${escapeHtml(tt("Bulan", "Month"))}</th>
            <th class="fsum-angka">${escapeHtml(tt("Jumlah Invoice", "Invoices"))}</th>
            ${r.mataUang.map((m) => `<th class="fsum-angka">Total ${escapeHtml(m)}</th>`).join("")}
          </tr></thead>
          <tbody>${baris}</tbody>
          <tfoot><tr>
            <td>${escapeHtml(tt(`TOTAL ${tahun}`, `TOTAL ${tahun}`))}</td>
            <td class="fsum-angka">${r.jumlahTahun}</td>
            ${r.mataUang.map((m) => `<td class="fsum-angka">${uang(r.totalTahun, m)}</td>`).join("")}
          </tr></tfoot>
        </table>
      </div>
    </section>`;
}

async function fsumAmbilSemua() {
  const semua = [];
  for (let mulai = 0; mulai < 50 * FSUM_PER_AMBIL; mulai += FSUM_PER_AMBIL) {
    const { data, error } = await supabaseClient
      .from("document_numbers")
      .select("id, doc_number, doc_date, payload")
      .eq("doc_type", "fund")
      .order("doc_date", { ascending: false })
      .range(mulai, mulai + FSUM_PER_AMBIL - 1);
    if (error) throw error;
    semua.push(...(data || []));
    if (!data || data.length < FSUM_PER_AMBIL) break;
  }
  return semua;
}

/* ---------------------------- tampilan ---------------------------- */

const fsumUang = (n, m) => escapeHtml(frNilai(n, m));
const fsumTotalSel = (obj, mataUang) =>
  mataUang.length ? mataUang.map((m) => (obj[m] ? fsumUang(obj[m], m) : "—")).join("<br>") : "—";

/* Pilihan penyaring dari SELURUH data (bukan yang sudah tersaring):
   memilih satu Company tidak boleh membuat Company lain hilang dari
   daftarnya -- tidak ada jalan kembali selain Reset. */
function fsumPilihan(kolom, ambil) {
  const peta = new Map();
  kolom.forEach((k) => {
    const teks = ambil(k);
    const kunci = fsumKunci(teks);
    if (kunci && !peta.has(kunci)) peta.set(kunci, teks);
  });
  return [...peta.entries()].sort((a, b) => a[1].localeCompare(b[1]));
}

function fsumPanelHtml(kolom) {
  const f = fsumSaringan;
  const opsi = (daftar, pilih) =>
    daftar.map(([nilai, teks]) =>
      `<option value="${escapeAttr(nilai)}" ${nilai === pilih ? "selected" : ""}>${escapeHtml(teks)}</option>`).join("");
  const semua = `<option value="">${escapeHtml(tt("Semua", "All"))}</option>`;
  const jenisDaftar = DOCNUM_HISTORY_FILTERS.fund.options.map((j) => [j, fsumTeksJenis(j)]);
  return `
    <div class="fsum-panel">
      <div class="fsum-saring">
        <div class="fsum-saring-item fsum-saring-item--rentang">
          <span class="fsum-saring-label">${escapeHtml(tt("Rentang Tanggal", "Date Range"))}</span>
          <div id="fsumRentang"></div>
        </div>
        <label class="fsum-saring-item">
          <span class="fsum-saring-label">Company</span>
          <select class="form-select form-select-sm" data-fsum="company">${semua}${opsi(fsumPilihan(kolom, (k) => k.company), f.company)}</select>
        </label>
        <label class="fsum-saring-item">
          <span class="fsum-saring-label">Customer</span>
          <select class="form-select form-select-sm" data-fsum="customer">${semua}${opsi(fsumPilihan(kolom, (k) => k.customer), f.customer)}</select>
        </label>
        <label class="fsum-saring-item">
          <span class="fsum-saring-label">${escapeHtml(tt("Jenis Pengeluaran", "Expense Type"))}</span>
          <select class="form-select form-select-sm" data-fsum="jenis">${semua}${opsi(jenisDaftar, f.jenis)}</select>
        </label>
        <label class="fsum-saring-item">
          <span class="fsum-saring-label">${escapeHtml(tt("Jenis Transaksi", "Transaction Type"))}</span>
          <select class="form-select form-select-sm" data-fsum="transaksi">${semua}${opsi(
            FUND_JENIS_TRANSAKSI.map((j) => [j, j]), f.transaksi)}</select>
        </label>
        <label class="fsum-saring-item">
          <span class="fsum-saring-label">${escapeHtml(tt("Status Bayar", "Payment"))}</span>
          <select class="form-select form-select-sm" data-fsum="bayar">${semua}${opsi(dnPilihanBayar(), f.bayar)}</select>
        </label>
        <button type="button" class="btn-quiet fsum-reset" data-fsum-reset>
          <i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> Reset
        </button>
      </div>
      <div id="fsumHasil"></div>
    </div>`;
}

function fsumPivotHtml(pivot, kelompok) {
  const judul = kelompok ? FSUM_KELOMPOK[kelompok].label() : "";
  const kolomUang = pivot.mataUang;
  const pilihan = [["", tt("Tanpa kelompok", "No grouping")], ...Object.keys(FSUM_KELOMPOK).map((k) => [k, FSUM_KELOMPOK[k].label()])]
    .map(([k, teks]) => `<option value="${k}"${k === kelompok ? " selected" : ""}>${escapeHtml(teks)}</option>`).join("");
  const baris = pivot.grup.map((g) => `
    <tr class="fsum-pivot-baris" data-fsum-drill="${escapeAttr(g.kunci)}"
        title="${escapeAttr(tt("Klik untuk menyaring rincian ke kelompok ini", "Click to filter the details to this group"))}">
      <td>${g.label ? escapeHtml(g.label) : `<i class="fsum-kosong">${escapeHtml(tt("(tidak diisi)", "(not filled)"))}</i>`}</td>
      <td class="fsum-angka">${g.jumlah}</td>
      ${kolomUang.map((m) => `<td class="fsum-angka">${g.total[m] ? fsumUang(g.total[m], m) : "—"}</td>`).join("")}
    </tr>`).join("");
  return `
    <div class="fsum-rekap-kepala">
      <div class="fsum-judul">Total${judul ? ` per ${escapeHtml(judul)}` : ""}</div>
      <label class="fsum-rekap-tahun">
        <span class="fsum-saring-label">${escapeHtml(tt("Kelompokkan per", "Group by"))}</span>
        <select class="form-select form-select-sm" data-fsum="kelompok">${pilihan}</select>
      </label>
    </div>
    <div class="fsum-wrap">
      <table class="fsum-tabel fsum-pivot">
        <thead><tr>
          <th>${escapeHtml(judul)}</th>
          <th class="fsum-angka">${escapeHtml(tt("Jml", "Count"))}</th>
          ${kolomUang.map((m) => `<th class="fsum-angka">Total ${escapeHtml(m)}</th>`).join("")}
        </tr></thead>
        <tbody>${baris}</tbody>
        <tfoot><tr>
          <td>TOTAL</td>
          <td class="fsum-angka">${pivot.jumlah}</td>
          ${kolomUang.map((m) => `<td class="fsum-angka">${pivot.totalSemua[m] ? fsumUang(pivot.totalSemua[m], m) : "—"}</td>`).join("")}
        </tr></tfoot>
      </table>
    </div>`;
}

/* Rincian: baris dua tingkat yang sama dengan riwayat (dnTabelHtml,
   docnum-view.js); di layar lebar satu tingkat dengan urutan kolom lembar
   Invoice Summary (docnum.css). Tanggal yang redup = tanggal suratnya, dipakai
   selama Tanggal Invoice belum diisi. */
const FSUM_KOLOM_RINCI = [
  { kelas: "dn-col-no", judul: () => "No", isi: (k, p, urut) => String(urut) },
  { kelas: "dn-col-nomor dn-num", judul: () => "Invoice/Bill Number", isi: (k) => dnIsiNomor(k.nomor) },
  { kelas: "dn-col-tglinv", bawah: true, judul: () => "Invoice Date",
    isi: (k) => (k.adaTglInvoice || !k.tanggal ? dnTgl(k.tanggal) : `<span class="fsum-redup" title="${escapeAttr(tt("Tanggal surat (Tanggal Invoice belum diisi)", "Letter date (Invoice Date not filled in)"))}">${dnTgl(k.tanggal)}</span>`) },
  { kelas: "dn-col-blawb dn-num", judul: () => "BL/AWB", isi: (k) => dnIsiNomor(k.blAwb) },
  { kelas: "dn-col-ket", bawah: true, judul: () => "Details", atribut: (k) => ` title="${escapeAttr(k.detail || "")}"`, isi: (k) => `<div class="dn-ket-isi">${dnIsi(k.detail)}</div>` },
  { kelas: "dn-col-vendor", judul: () => "Company", isi: (k) => dnIsi(k.company) },
  { kelas: "dn-col-customer", bawah: true, judul: () => "Customer", isi: (k) => dnIsi(k.customer) },
  { kelas: "dn-col-nilai", judul: () => "Cost", isi: (k) => fsumUang(k.nilai, k.mataUang) },
  { kelas: "dn-col-jatuh", bawah: true, judul: () => "Due Date", isi: (k) => dnTgl(k.jatuhTempo) },
  { kelas: "dn-col-bayar", judul: () => tt("Status Bayar", "Payment"),
    isi: (k) => (k.lunas
      ? `<span class="dn-bayar dn-bayar--lunas">${escapeHtml(tt("Lunas", "Paid"))}<span class="dn-bayar-tgl">${dnTgl(k.tglBayar)}</span></span>`
      : `<span class="dn-bayar dn-bayar--belum">${escapeHtml(tt("Belum Lunas", "Unpaid"))}</span>`) },
];
const FSUM_SEKALI = 200; // baris rincian yang digambar seketika; sisanya menyusul per potongan (genap: belang barisnya sambung)
function fsumRinciHtml(urut, totalSemua, mataUang) {
  return `
    <div class="fsum-judul">${escapeHtml(tt(`Rincian · ${urut.length} pengajuan`, `Details · ${urut.length} request${urut.length === 1 ? "" : "s"}`))}</div>
    <div class="fsum-wrap fsum-wrap--rinci">${dnTabelHtml("summary", FSUM_KOLOM_RINCI, urut.slice(0, FSUM_SEKALI), {
      kaki: `<tfoot><tr><td>TOTAL</td><td class="dn-col-nilai">${fsumTotalSel(totalSemua, mataUang)}</td></tr></tfoot>`,
    })}</div>`;
}
/* Sisa barisnya menyusul sesudah layar tergambar, satu <tbody> per potongan,
   supaya ribuan pengajuan tidak menahan tab yang baru dibuka. Hasil yang
   digambar ulang menghentikan susulan yang lama. */
let fsumGiliran = 0;
function fsumSusulkan(urut) {
  const giliran = ++fsumGiliran;
  let dari = FSUM_SEKALI;
  const lanjut = () => {
    const kaki = $("#fsumHasil .docnum-table--summary > tfoot");
    if (giliran !== fsumGiliran || !kaki) return;
    kaki.insertAdjacentHTML("beforebegin", dnIsiTabelHtml(FSUM_KOLOM_RINCI, urut.slice(dari, dari + FSUM_SEKALI), { awal: dari + 1 }));
    dari += FSUM_SEKALI;
    if (dari < urut.length) setTimeout(lanjut, 0);
  };
  if (dari < urut.length) requestAnimationFrame(() => setTimeout(lanjut, 0));
}

// `semua`: seluruh pengajuan sebagai kolom Summary, bila pemanggilnya sudah menghitungnya
function fsumGambarHasil(semua) {
  const box = $("#fsumHasil");
  if (!box || !fsumBaris) return;
  semua = semua || fsumBaris.map(fsumKolom);
  const saringan = Object.assign({}, fsumSaringan, { q: typeof docNumCari === "string" ? docNumCari : "" });
  const tersaring = fsumSaring(semua, saringan)
    .sort((a, b) => (b.tanggal || "").localeCompare(a.tanggal || "") || String(b.nomorSurat).localeCompare(String(a.nomorSurat)));
  let html;
  if (!tersaring.length) {
    html = `<div class="panel-empty"><i class="bi bi-inbox"></i> ${escapeHtml(
      tt("Tidak ada pengajuan dana yang cocok dengan penyaring ini.", "No fund requests match these filters."),
    )}</div>`;
  } else {
    const pivot = fsumPivot(tersaring, fsumSaringan.kelompok);
    html = fsumPivotHtml(pivot, fsumSaringan.kelompok) + fsumRinciHtml(tersaring, pivot.totalSemua, pivot.mataUang);
  }
  /* Rekap bulanan SELALU tampil, juga saat rentang tanggal di atas tidak
     memuat apa pun -- ia tidak memakai rentang itu. */
  box.innerHTML = html + fsumRekapHtml(semua, saringan);
  fsumSusulkan(tersaring);
}

/* Pembaruan realtime (docnum-view.js): pengajuan yang baru disimpan /
   diubah / dihapus pengguna lain dipasang di salinan yang sudah termuat,
   lalu hasilnya dihitung ulang -- penyaring yang sedang dipakai tetap. */
function fsumTerapkanBaris(id, baris) {
  if (!fsumBaris || typeof realtimePasangBaris !== "function") return false;
  return realtimePasangBaris(fsumBaris, id, baris);
}
// false = belum pernah dimuat / panelnya tidak ada: muat penuh seperti biasa
function fsumGambarUlangDiam() {
  if (!fsumBaris || !$("#fsumHasil")) return false;
  fsumGambarHasil();
  return true;
}

/* Pengajuan ditulis dari aplikasi ini (docnum-view.js, dnSimpananBersih):
   salinan dilupakan -- Summary berikutnya membaca ulang. */
function fsumLupakan() {
  fsumBaris = null;
  fsumWaktu = 0;
  fsumVersi++;
  fsumJanji = null; // bacaan yang dikirim sebelum penulisan ini tidak dipakai bersama lagi
}
// Seluruh pengajuan dana; bacaan yang sedang berjalan dipakai bersama (prefetch, Summary, Report)
function fsumAmbilBersama() {
  if (!fsumJanji) {
    const janji = fsumAmbilSemua().finally(() => {
      if (fsumJanji === janji) fsumJanji = null;
    });
    fsumJanji = janji;
  }
  return fsumJanji;
}
// Salinan yang masih segar, atau dibaca ulang (tab Satu Mobil, Banding Quotation)
async function fsumBaca() {
  const mati = typeof dnSimpananMati !== "undefined" && dnSimpananMati;
  if (fsumBaris && !mati && Date.now() - fsumWaktu < FSUM_SEGAR_MS) return fsumBaris;
  const versi = fsumVersi;
  const baris = await fsumAmbilBersama();
  if (versi === fsumVersi) {
    fsumBaris = baris;
    fsumWaktu = Date.now();
  }
  return baris;
}
const fsumTampil = () =>
  typeof docNumActiveTab !== "undefined" && docNumActiveTab === "fund" && typeof docNumHistorySub !== "undefined" && docNumHistorySub === FSUM_TAB;
/* Diambil lebih dulu (kursor di tab Summary / Report, docnum-view.js):
   salinannya disiapkan di belakang. Tidak menyentuh Summary yang sedang
   tampil -- angkanya tidak boleh berubah tanpa digambar ulang. */
function fsumAmbilDiam() {
  if (fsumBaris && Date.now() - fsumWaktu < FSUM_SEGAR_MS) return;
  const versi = fsumVersi;
  fsumAmbilBersama()
    .then((baris) => {
      if (versi !== fsumVersi || $("#fsumHasil")) return;
      fsumBaris = baris;
      fsumWaktu = Date.now();
    })
    .catch(() => {});
}

/* Dipanggil renderDocNumHistory() saat tab Summary aktif. SEKETIKA dari
   salinan yang sudah ada (pengajuan baru / berubah dari pengguna lain
   sudah dipasangi realtime), lalu dibaca ulang di belakang bila salinannya
   lewat FSUM_SEGAR_MS -- digambar ulang hanya kalau isinya berubah.
   Belum pernah dimuat: Memuat… seperti biasa. Mengganti penyaring TIDAK
   memuat ulang: cukup menghitung ulang dari yang sudah ada. */
async function renderRingkasanDana(box, bar) {
  if (bar) bar.innerHTML = "";
  // Sakelar simpanan mati (docnum-view.js): selalu membaca ulang, seperti dulu
  const ada = typeof dnSimpananMati !== "undefined" && dnSimpananMati ? null : fsumBaris;
  if (ada) fsumGambarPanel(box);
  else box.innerHTML = `<div class="docnum-empty">${escapeHtml(tt("Memuat…", "Loading…"))}</div>`;
  if (ada && Date.now() - fsumWaktu < FSUM_SEGAR_MS) return;
  const versi = fsumVersi;
  let baru;
  try {
    baru = await fsumAmbilBersama();
  } catch (e) {
    console.error(e);
    if (!ada && fsumTampil()) box.innerHTML = `<div class="docnum-empty">${escapeHtml(tt("Ringkasan gagal dimuat. Coba lagi.", "The summary could not be loaded. Try again."))}</div>`;
    return;
  }
  // Ada penulisan selama menunggu: bacaan ini sudah basi -- dibaca sekali lagi
  if (versi !== fsumVersi) {
    if (fsumTampil()) renderRingkasanDana(box, bar);
    return;
  }
  // Pengguna sudah pindah tab selama menunggu: tabel tab itu tidak ditimpa
  if (!fsumTampil()) {
    fsumBaris = baru;
    fsumWaktu = Date.now();
    return;
  }
  const sama = ada && ada.length === baru.length && JSON.stringify(ada) === JSON.stringify(baru);
  fsumBaris = baru;
  fsumWaktu = Date.now();
  if (!sama) fsumGambarPanel(box);
}

DN_TAB_KHUSUS.set(FSUM_TAB, { ikon: "bi-table", nama: () => "Summary", gambar: renderRingkasanDana, gambarUlang: fsumGambarUlangDiam });

/* Satu pendengar untuk seluruh panel -- isinya digambar ulang terus,
   jadi pendengar per elemen akan hilang bersama elemennya. */
document.addEventListener("change", (e) => {
  const el = e.target.closest && e.target.closest("[data-fsum]");
  if (!el) return;
  const kunci = el.dataset.fsum, diHasil = !!el.closest("#fsumHasil");
  fsumSaringan[kunci] = el.value;
  fsumGambarHasil();
  // Pilihan di dalam hasilnya ikut digambar ulang: kursor papan ketik dikembalikan
  if (diHasil) $(`#fsumHasil [data-fsum="${kunci}"]`)?.focus();
});
document.addEventListener("click", (e) => {
  if (e.target.closest && e.target.closest("[data-fsum-reset]")) {
    Object.assign(fsumSaringan, FSUM_SARINGAN_AWAL);
    const box = $("#docNumHistory");
    if (box && fsumBaris) fsumGambarPanel(box);
    return;
  }
  const baris = e.target.closest && e.target.closest("[data-fsum-drill]");
  if (!baris || !fsumSaringan.kelompok) return;
  Object.assign(fsumSaringan, FSUM_KELOMPOK[fsumSaringan.kelompok].saring(baris.dataset.fsumDrill));
  const box = $("#docNumHistory");
  if (box && fsumBaris) fsumGambarPanel(box);
});

/* Menggambar panel (penyaring + hasil) dari data yang SUDAH dimuat.
   Dipakai saat tab dibuka, saat Reset, dan saat baris kelompok diklik
   -- dua yang terakhir mengubah penyaring, jadi pilihannya di layar
   harus ikut digambar ulang, bukan cuma hasilnya. */
function fsumGambarPanel(box) {
  if (fsumPemilih) fsumPemilih.lepas();
  const semua = fsumBaris.map(fsumKolom);
  box.innerHTML = fsumPanelHtml(semua);
  fsumPemilih = buatRentangTanggal($("#fsumRentang"), {
    jenis: dnPilihanTanggal("invoice", "jatuhTempo", "bayar", "terbit"),
    pintas: RENTANG_PINTAS_DANA,
    awal: [fsumSaringan.dari, fsumSaringan.sampai, fsumSaringan.dasar],
    onApply: (dari, sampai, dasar) => {
      Object.assign(fsumSaringan, { dari, sampai, dasar });
      fsumGambarHasil();
    },
  });
  fsumGambarHasil(semua);
}

/* Daftar saran untuk isian Customer: customer yang pernah diisi di
   pengajuan dana + pihak di jadwal Export (pembeli). SENGAJA tidak
   memuat nama vendor -- saran yang mencampur keduanya mengundang
   isian Customer diisi nama vendor. */
function isiSaranCustomerDana() {
  const dl = $("#dnFundCustomerList");
  if (!dl) return;
  const nama = new Set();
  (typeof docNumHistoryRows !== "undefined" ? docNumHistoryRows : [])
    .forEach((r) => {
      const c = r && r.payload && String(r.payload.customer || "").trim();
      if (r && r.doc_type === "fund" && c) nama.add(c);
    });
  ((typeof data !== "undefined" && data.export) || []).forEach((s) => {
    const c = String((s && s.party) || "").trim();
    if (c) nama.add(c);
  });
  dl.innerHTML = [...nama]
    .sort((a, b) => a.localeCompare(b))
    .map((n) => `<option value="${escapeAttr(n)}"></option>`)
    .join("");
}


document.addEventListener("focusin", (e) => {
  if (e.target && e.target.matches && e.target.matches('[data-docnum-panel="fund"] [data-dn="customer"]')) {
    isiSaranCustomerDana();
  }
});
