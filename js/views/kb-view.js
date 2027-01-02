"use strict";

/* ==================================================================
   HALAMAN KAWASAN BERIKAT (#/kb) -- kerangka, tab Kesiapan & Koneksi CEISA

     #/kb/siap        Kesiapan: saklar & tanggal berlaku, data perusahaan,
                      daftar yang harus siap, dan apa yang berubah (Exim)
     #/kb/dokumen     Dokumen BC: daftar & formulirnya (kb-dokumen-view.js)
     #/kb/inventory   IT Inventory & laporan wajib (kb-inventory-view.js)
     #/kb/ceisa       Koneksi CEISA: Excel portal atau host to host (Exim)
     #/kb             tab yang paling dibutuhkan: Kesiapan selama belum
                      berlaku, sesudahnya Dokumen BC (petugas Bea Cukai:
                      IT Inventory)

   Selama saklarnya mati hanya Exim & petugas Bea Cukai yang melihat halaman
   ini (bolehBuka, session.js), jadi semuanya bisa disiapkan & dicoba tanpa
   mengubah apa pun di bagian lain aplikasi.

   Isi tab digambar ke #kbIsi. Tabnya kartu di menunya (ui/menu-kartu.js) &
   mendaftar di KB_TAB: { kelompok, ikon, nama, ket, exim?, gambar(id),
   bahasa? }.
================================================================== */

const kbHal = { tab: "", id: "", hitung: null, memuat: false, galat: "" };
const kbEl = (id) => document.getElementById(id);
const kbTampil = () => document.documentElement.dataset.halaman === "kb";
const kbT = (pasangan) => escapeHtml(tt(pasangan[0], pasangan[1]));
const kbExim = () => canEdit();
// Mencatat stok: Exim & PPIC (database: boleh_tulis_stok_kb)
const kbBolehStok = () => canEdit() || peranSaya() === "ppic";
const kbTombol = (aksi, ikon, teks, kelas) => `<button type="button" class="${kelas || "btn btn-form-cancel mst-tombol"}" data-kb="${aksi}"><i class="bi ${ikon}" aria-hidden="true"></i> <span>${escapeHtml(teks)}</span></button>`;
const kbPil = (status) => `<span class="kb-pil kb-pil--${KB_STATUS[status].kelas}">${kbT(KB_STATUS[status].nama)}</span>`;
const kbKosongHtml = (ikon, teks, ket, tombol) =>
  `<div class="kb-kosong"><i class="bi ${ikon}" aria-hidden="true"></i><p>${escapeHtml(teks)}</p>${ket ? `<small data-tanpa-judul>${escapeHtml(ket)}</small>` : ""}${tombol || ""}</div>`;
// Panel berjudul; `aksi` = tombol di kanan judulnya
const kbPanel = (judul, isi, o = {}) => `<section class="panel${o.kelas ? " " + o.kelas : ""}"${o.id ? ` id="${o.id}"` : ""}>
    <div class="panel-head kb-kepala"><h2><span>${escapeHtml(judul)}</span>${o.ck ? `<span class="ck-wadah">${caraKerjaHtml(o.ck)}</span>` : ""}</h2>${o.aksi ? `<div class="mst-aksi">${o.aksi}</div>` : ""}</div>
    ${isi}</section>`;

// Tab aktif di deret yang digeser mendatar (ponsel) dibawa ke tengah; halamannya sendiri tidak ikut tergulir (dnTabAktifTerlihat, docnum-view.js)
const kbGeserKe = (deret, aktif) =>
  requestAnimationFrame(() => {
    if (deret.isConnected && aktif && deret.scrollWidth > deret.clientWidth) deret.scrollLeft = aktif.offsetLeft - (deret.clientWidth - aktif.offsetWidth) / 2;
  });

/* ---------- kerangka & tab ---------- */

const KB_TAB = {
  siap: { kelompok: "persiapan", ikon: "bi-list-check", nama: ["Kesiapan", "Readiness"], ket: ["Saklar & Daftar Periksa", "Switch & Checklist"], exim: true, gambar: kbGambarSiap },
  ceisa: { kelompok: "persiapan", ikon: "bi-hdd-network", nama: ["Koneksi CEISA", "CEISA Connection"], ket: ["Excel & Host to Host", "Excel & Host to Host"], exim: true, gambar: kbGambarCeisa },
  dokumen: { kelompok: "harian", ikon: "bi-file-earmark-text", nama: ["Dokumen BC", "BC Documents"], ket: ["BC 2.3 sampai BC 4.1", "BC 2.3 to BC 4.1"] },
  inventory: { kelompok: "harian", ikon: "bi-boxes", nama: ["IT Inventory", "IT Inventory"], ket: ["Stok & Laporan", "Stock & Reports"] },
};
const kbTabBoleh = (k) => !!KB_TAB[k] && (!KB_TAB[k].exim || kbExim());
const kbTabMenu = menuKartu(kbEl("kbTabs"), {
  kelompok: { persiapan: ["Persiapan", "Setup"], harian: ["Pekerjaan Harian", "Daily Work"] },
  butir: KB_TAB,
  data: "kb-tab",
  label: ["Kawasan Berikat", "Bonded Zone"],
  aktif: () => kbHal.tab,
  alamat: (k) => `#/kb/${k}`,
  boleh: kbTabBoleh,
  panel: () => "kbIsi",
});
const kbTabAwal = () => (peranSaya() === "beacukai" ? "inventory" : kbExim() && !kbSetelan.aktif ? "siap" : "dokumen");

function showKbView(hash) {
  const [, , tab, id] = hash.split("/");
  kbHal.tab = kbTabBoleh(tab) ? tab : kbTabAwal();
  kbHal.id = tab === kbHal.tab && id ? decodeURIComponent(id) : "";
  showPage("kb");
  window.scrollTo(0, 0);
  kbGambarTab();
  kbGambarIsi();
}

function kbGambarTab() {
  const aktif = kbSetelan.aktif;
  kbEl("kbSub").textContent = aktif
    ? (kbBerlaku() ? tt("Berlaku sejak ", "In effect since ") : tt("Mulai berlaku ", "Takes effect ")) + fmtDate(kbSetelan.mulai) + (kbSetelan.izinNomor ? ` · ${kbSetelan.izinNomor}` : "")
    : tt("Belum aktif. Aplikasi berjalan seperti biasa.", "Not active yet. The app runs as usual.");
  kbTabMenu.gambar();
  kbEl("kbIsi").setAttribute("aria-labelledby", `kbTabs-${kbHal.tab}`);
}

/* Tab selain Kesiapan membutuhkan tabelnya; belum ada (migrasinya belum
   dijalankan) atau gagal dibaca = keterangannya, bukan daftar kosong. */
async function kbGambarIsi() {
  const wadah = kbEl("kbIsi");
  const tab = kbHal.tab;
  if (kbData.terpasang == null) {
    if (tab !== "siap") wadah.innerHTML = `<section class="panel">${kbKosongHtml("bi-hourglass-split", tt("Memuat…", "Loading…"))}</section>`;
    try {
      await kbPeriksaTabel();
    } catch (e) {
      if (kbHal.tab !== tab || !kbTampil()) return;
      if (tab !== "siap") {
        wadah.innerHTML = `<section class="panel">${kbKosongHtml("bi-wifi-off", tt("Datanya belum bisa dimuat.", "The data could not be loaded."), kbGalat(e), kbTombol("ulang", "bi-arrow-clockwise", tt("Coba Lagi", "Try Again")))}</section>`;
        return;
      }
    }
    if (kbHal.tab !== tab || !kbTampil()) return;
  }
  if (!kbData.terpasang && tab !== "siap" && tab !== "ceisa") {
    wadah.innerHTML = `<section class="panel">${kbKosongHtml("bi-database-exclamation", tt("Database Kawasan Berikat belum terpasang.", "The bonded zone database is not installed yet."), kbExim() ? tt(`Jalankan ${KB_MIGRASI} di Supabase > SQL Editor, lalu muat ulang halaman ini.`, `Run ${KB_MIGRASI} in Supabase > SQL Editor, then reload this page.`) : tt("Hubungi admin Exim.", "Contact an Exim admin."), kbTombol("ulang", "bi-arrow-clockwise", tt("Periksa Lagi", "Check Again")))}</section>`;
    return;
  }
  KB_TAB[tab].gambar(kbHal.id);
}

/* ---------- tab Kesiapan ---------- */

// Pemeriksaan otomatis -> { siap, ket, ke: alamat untuk mengerjakannya }
const KB_CEK = {
  izin: () => ({ siap: !!(kbSetelan.izinNomor && kbSetelan.izinTanggal), ket: kbSetelan.izinNomor, aksi: "perusahaan" }),
  database: () => ({ siap: !!kbData.terpasang, ket: kbData.terpasang === false ? tt(`Jalankan ${KB_MIGRASI} di Supabase.`, `Run ${KB_MIGRASI} in Supabase.`) : "", aksi: kbData.terpasang ? "" : "ulang" }),
  perusahaan: () => {
    const p = kbPerusahaan();
    const kurang = KB_ISIAN_PERUSAHAAN.filter((f) => f.wajib && kbKosong(p[f.key])).map((f) => tt(...f.label));
    return { siap: !kurang.length, ket: kurang.length ? tt("Belum diisi: ", "Missing: ") + kurang.join(", ") : "", aksi: "perusahaan" };
  },
  barang: () => ({ siap: kbHitungan("barang") > 0, ket: kbHitungan("barang") ? tt(`${kbHitungan("barang")} barang`, `${kbHitungan("barang")} item(s)`) : "", ke: "#/kb/inventory/barang" }),
  saldo: () => ({ siap: kbHitungan("saldo") > 0, ket: kbHitungan("saldo") ? tt(`${kbHitungan("saldo")} barang bersaldo awal`, `${kbHitungan("saldo")} item(s) with an opening balance`) : "", ke: "#/kb/inventory/barang" }),
  akun: () => ({ siap: kbHitungan("akun") > 0, ket: kbHitungan("akun") ? "" : tt("Buat akun berperan Bea Cukai di halaman Akun.", "Create an account with the Customs role on the Accounts page."), ke: "#/akun" }),
  templat: () => {
    const c = (kbSetelan.ceisa || {}).contoh;
    return { siap: !!c, ket: c ? c.berkas : "", ke: "#/kb/ceisa" };
  },
};
const kbHitungan = (k) => (kbHal.hitung || {})[k] || 0;
const kbButirSiap = (b) => (b.cek ? KB_CEK[b.cek]() : { siap: !!(kbSetelan.siap || {})[b.k] });

// Jumlah barang, saldo awal & akun Bea Cukai (gagal dibaca = dianggap belum ada)
async function kbMuatHitungan() {
  const jumlah = async (kueri) => {
    const { count, error } = await kueri;
    return error ? 0 : count || 0;
  };
  const kepala = { count: "exact", head: true };
  const [barang, saldo, akun] = await Promise.all([
    kbData.terpasang ? jumlah(supabaseClient.from("kb_barang").select("kode", kepala)) : 0,
    kbData.terpasang ? jumlah(supabaseClient.from("kb_mutasi").select("id", kepala).eq("jenis", "awal").eq("dibatalkan", false).is("batal_untuk", null)) : 0,
    jumlah(supabaseClient.from("profiles").select("id", kepala).eq("role", "beacukai")),
  ]);
  kbHal.hitung = { barang, saldo, akun };
}

const KB_ISIAN_PERUSAHAAN = [
  { key: "izinNomor", tab: "izin", label: ["Nomor Izin Kawasan Berikat", "Bonded Zone Permit No."], lebar: "duapertiga" },
  { key: "izinTanggal", tab: "izin", label: ["Tanggal Izin", "Permit Date"], type: "date", lebar: "sepertiga" },
  { key: "kantor", tab: "izin", label: ["Kantor Pabean Pengawas", "Supervising Customs Office"], pilihan: "kantor", wajib: true, lebar: "duapertiga" },
  { key: "kodeAju", tab: "izin", label: ["Kode Perusahaan", "Company Code"], wajib: true, lebar: "sepertiga", ck: ["6 huruf atau angka di tengah nomor aju, sesudah enam angka kode dokumen. Diambil dari nomor aju jadwal terakhir.", "The 6 letters or digits in the middle of the AJU number, after the six-digit document code. Taken from the latest schedule's AJU number."], filter: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) },
  { key: "nama", tab: "perusahaan", label: ["Nama Perusahaan", "Company Name"], wajib: true, lebar: "duapertiga" },
  { key: "nib", tab: "perusahaan", label: ["NIB", "Business ID (NIB)"], wajib: true, lebar: "sepertiga" },
  { key: "alamat", tab: "perusahaan", label: ["Alamat", "Address"], type: "textarea", rows: 2, wajib: true },
  { key: "npwp", tab: "perusahaan", label: ["NPWP 16 Digit", "Tax ID (16 digits)"], wajib: true, lebar: "setengah", inputmode: "numeric", filter: (v) => v.replace(/\D/g, "").slice(0, 16) },
  { key: "nitku", tab: "perusahaan", label: ["NITKU 22 Digit", "NITKU (22 digits)"], lebar: "setengah", inputmode: "numeric", filter: (v) => v.replace(/\D/g, "").slice(0, 22) },
  { key: "ttdNama", tab: "ttd", label: ["Nama", "Name"], wajib: true },
  { key: "ttdJabatan", tab: "ttd", label: ["Jabatan", "Position"], wajib: true, lebar: "setengah" },
  { key: "ttdKota", tab: "ttd", label: ["Tempat", "Place"], wajib: true, lebar: "setengah" },
];

// Kode perusahaan di nomor aju jadwal yang terakhir ("000020 ABC123 20261220 000123")
function kbKodeAjuJadwal() {
  const aju = semuaKiriman().map((s) => String(s.noAju || "").toUpperCase().replace(/[^A-Z0-9]/g, "")).filter((a) => /^\d{6}[A-Z0-9]{6}\d{14}$/.test(a));
  return aju.length ? aju.sort((a, b) => a.slice(12).localeCompare(b.slice(12))).pop().slice(6, 12) : "";
}

function kbBukaPerusahaan() {
  const p = kbPerusahaan();
  p.kodeAju = p.kodeAju || kbKodeAjuJadwal();
  showPrompt({
    title: tt("Data Perusahaan", "Company Data"),
    icon: "bi-building",
    ck: [tt("Terisi sendiri di setiap dokumen BC dan di kepala laporan IT Inventory.", "Filled in automatically on every BC document and at the top of the IT Inventory reports.")],
    tabs: [
      { id: "izin", label: tt("Izin", "Permit") },
      { id: "perusahaan", label: tt("Perusahaan", "Company") },
      { id: "ttd", label: tt("Penanda Tangan", "Signatory") },
    ],
    fields: KB_ISIAN_PERUSAHAAN.map((f) => ({
      ...f, label: tt(...f.label), ck: f.ck ? [tt(...f.ck)] : null,
      value: f.pilihan ? dpNamaPilihan(f.pilihan, p[f.key]) : p[f.key], list: f.pilihan ? dpbDaftarPilihan(f.pilihan) : null,
      placeholder: f.pilihan ? tt("Ketik kode atau nama", "Type a code or name") : "",
    })),
    onSubmit: async (v) => {
      const isi = {};
      KB_ISIAN_PERUSAHAAN.forEach((f) => (isi[f.key] = f.pilihan ? dpKodePilihan(f.pilihan, v[f.key]) : kbTeks(v[f.key])));
      if (isi.kodeAju && isi.kodeAju.length !== 6) return { galat: tt("Kode perusahaan harus 6 huruf atau angka.", "The company code must be 6 letters or digits."), isian: "kodeAju" };
      if (isi.npwp && isi.npwp.length !== 16) return { galat: tt("NPWP harus 16 angka.", "The tax ID must be 16 digits."), isian: "npwp" };
      if (isi.nitku && isi.nitku.length !== 22) return { galat: tt("NITKU harus 22 angka.", "The NITKU must be 22 digits."), isian: "nitku" };
      return kbSimpanSetelan(isi, tt("Data perusahaan disimpan.", "Company data saved."));
    },
  });
}

/* Menyimpan sebagian setelan. Yang diketik pengguna lain di bagian lain
   tidak tertimpa: digabung ke isi terbaru di server. Hasil: kalimat galat,
   atau undefined. */
async function kbSimpanSetelan(ubah, pesan) {
  try {
    const kini = kbRapikan(await setelanBaca(KB_KUNCI));
    const baru = Object.assign({}, kini, ubah);
    await setelanSimpan(KB_KUNCI, baru);
    kbTerapkan(baru);
    if (pesan) showToast(pesan, "success");
  } catch (e) {
    return kbGalat(e);
  }
}

function kbBukaSaklar() {
  const aktif = kbSetelan.aktif;
  const belum = KB_SIAP.flatMap((g) => g.butir).filter((b) => !kbButirSiap(b).siap).length;
  showPrompt({
    title: aktif ? tt("Ubah Tanggal Berlaku", "Change the Effective Date") : tt("Nyalakan Mode Kawasan Berikat", "Turn On Bonded Zone Mode"),
    icon: "bi-toggle-on",
    okText: aktif ? tt("Simpan", "Save") : tt("Nyalakan", "Turn On"),
    ck: [
      tt("Jadwal yang dokumen pabeannya tertanggal mulai hari itu memakai aturan Kawasan Berikat. Yang sebelumnya tidak berubah.", "Schedules whose customs document is dated from that day on follow the bonded zone rules. Earlier ones stay as they are."),
      tt("Bisa dimatikan lagi kapan saja, tanpa ada data yang hilang.", "It can be turned off again at any time, without losing any data."),
    ],
    rincian: !aktif && belum ? [[tt("Belum siap", "Not ready yet"), tt(`${belum} hal di daftar kesiapan`, `${belum} thing(s) on the readiness list`)]] : null,
    fields: [
      { key: "mulai", label: tt("Berlaku mulai tanggal", "In effect from"), type: "date", value: kbSetelan.mulai || kbSetelan.izinTanggal || todayISO(), lebar: "setengah" },
      { key: "izinNomor", label: tt("Nomor Izin Kawasan Berikat", "Bonded Zone Permit No."), value: kbSetelan.izinNomor || "" },
    ],
    onSubmit: (v) => {
      if (!v.mulai) return { galat: tt("Isi tanggal berlakunya.", "Enter the effective date."), isian: "mulai" };
      return kbSimpanSetelan({ aktif: true, mulai: v.mulai, izinNomor: kbTeks(v.izinNomor) }, aktif ? tt("Tanggal berlakunya diganti.", "The effective date was changed.") : tt(`Mode Kawasan Berikat menyala, berlaku mulai ${fmtDate(v.mulai)}.`, `Bonded zone mode is on, in effect from ${fmtDate(v.mulai)}.`));
    },
  });
}
function kbMatikan() {
  showConfirm(
    { teks: tt("Jadwal kembali memakai PIB dan aturan biasa.", "Schedules go back to the PIB and the normal rules."), catatan: tt("Dokumen BC, IT Inventory, dan setelannya tetap tersimpan.", "BC documents, IT Inventory and the settings stay saved.") },
    async () => {
      const galat = await kbSimpanSetelan({ aktif: false }, tt("Mode Kawasan Berikat dimatikan.", "Bonded zone mode was turned off."));
      if (galat) showToast(galat, "danger");
    },
    { title: tt("Matikan Mode Kawasan Berikat?", "Turn Off Bonded Zone Mode?"), confirmText: tt("Matikan", "Turn Off"), tone: "warning", icon: "bi-toggle-off" },
  );
}

function kbSaklarHtml() {
  const aktif = kbSetelan.aktif;
  const butir = KB_SIAP.flatMap((g) => g.butir);
  const siap = butir.filter((b) => kbButirSiap(b).siap).length;
  const judul = !aktif ? tt("Mode Kawasan Berikat Mati", "Bonded Zone Mode Is Off") : tt("Mode Kawasan Berikat Menyala", "Bonded Zone Mode Is On");
  const ket = !aktif
    ? tt("Semuanya bisa disiapkan dan dicoba dari sekarang. Nyalakan begitu izinnya terbit.", "Everything can be prepared and tried out now. Turn it on once the permit is issued.")
    : kbBerlaku()
      ? tt(`Berlaku sejak ${fmtDate(kbSetelan.mulai)}. Jadwal sebelum tanggal itu tetap memakai PIB.`, `In effect since ${fmtDate(kbSetelan.mulai)}. Earlier schedules keep the PIB.`)
      : tt(`Mulai berlaku ${fmtDate(kbSetelan.mulai)}. Sampai hari itu jadwalnya tetap memakai PIB.`, `Takes effect on ${fmtDate(kbSetelan.mulai)}. Until then schedules keep the PIB.`);
  return `<section class="panel kb-saklar${aktif ? " is-aktif" : ""}">
    <span class="kb-saklar-ikon" aria-hidden="true"><i class="bi ${aktif ? "bi-toggle-on" : "bi-toggle-off"}"></i></span>
    <div class="kb-saklar-teks"><h2>${escapeHtml(judul)}</h2><p data-tanpa-judul>${escapeHtml(ket)}</p></div>
    <div class="kb-saklar-aksi">${aktif ? kbTombol("matikan", "bi-power", tt("Matikan", "Turn Off")) + kbTombol("saklar", "bi-calendar3", tt("Ubah Tanggal", "Change Date")) : kbTombol("saklar", "bi-power", tt("Nyalakan", "Turn On"), "btn-teal")}</div>
    <div class="kb-maju" role="img" aria-label="${escapeAttr(tt(`${siap} dari ${butir.length} siap`, `${siap} of ${butir.length} ready`))}">
      <span class="kb-maju-rel"><span style="width:${Math.round((siap / butir.length) * 100)}%"></span></span><b>${siap}/${butir.length}</b> ${tt("siap", "ready")}
    </div>
  </section>`;
}

function kbDaftarSiapHtml() {
  return KB_SIAP.map((g) => `<div class="kb-grup"><h3>${kbT(g.judul)}</h3><ul class="kb-butir-daftar" data-tanpa-judul>${g.butir.map((b) => {
    const { siap, ket, ke, aksi } = kbButirSiap(b);
    const teks = `<span class="kb-butir-teks"><b>${kbT(b.teks)}</b>${ket ? `<small>${escapeHtml(ket)}</small>` : ""}${b.dasar ? `<small>${escapeHtml(b.dasar)}</small>` : ""}</span>`;
    // Yang diperiksa aplikasi sendiri tidak bisa dicentang: menekannya menuju tempat mengerjakannya
    if (!b.cek) return `<li><label class="kb-butir${siap ? " is-siap" : ""}"><input type="checkbox" class="form-check-input" data-kb-siap="${b.k}"${siap ? " checked" : ""}>${teks}</label></li>`;
    const isi = `<i class="bi ${siap ? "bi-check-circle-fill" : "bi-circle"} kb-butir-ikon" aria-hidden="true"></i>${teks}<i class="bi bi-chevron-right kb-butir-panah" aria-hidden="true"></i>`;
    const kelas = `kb-butir kb-butir--otomatis${siap ? " is-siap" : ""}`;
    const status = `<span class="visually-hidden">${siap ? tt("Siap", "Ready") : tt("Belum siap", "Not ready")}</span>`;
    return `<li>${ke ? `<a class="${kelas}" href="${ke}">${isi}${status}</a>` : `<button type="button" class="${kelas}" data-kb="${aksi || "ulang"}">${isi}${status}</button>`}</li>`;
  }).join("")}</ul></div>`).join("");
}

function kbGambarSiap() {
  const p = kbPerusahaan();
  const rinci = KB_ISIAN_PERUSAHAAN.map((f) => {
    const v = f.type === "date" ? (p[f.key] ? fmtDate(p[f.key]) : "") : f.pilihan ? dpNamaPilihan(f.pilihan, p[f.key]) : p[f.key];
    return [f.tab === "ttd" ? `${tt("Penanda tangan", "Signatory")}: ${tt(...f.label)}` : tt(...f.label), v || "—"];
  });
  const berubah = KB_BERUBAH.map(([k, kini, nanti]) => `<tr><th scope="row">${kbT(k)}</th><td data-label="${escapeAttr(tt("Sekarang", "Now"))}">${kbT(kini)}</td><td data-label="${escapeAttr(tt("Kawasan Berikat", "Bonded Zone"))}">${kbT(nanti)}</td></tr>`).join("");
  kbEl("kbIsi").innerHTML = `${kbSaklarHtml()}
    <div class="kb-kisi">
      ${kbPanel(tt("Daftar Kesiapan", "Readiness List"), `<div class="kb-siap">${kbDaftarSiapHtml()}</div>`, {
        ck: [tt("Yang berlingkaran diperiksa aplikasi sendiri. Yang berkotak Anda centang sesudah beres.", "The app checks the ones with a circle itself. Tick the ones with a box once they are done."), tt("Syarat dan pasalnya bisa berubah. Pastikan lagi ke kantor Bea Cukai.", "The requirements and articles can change. Confirm them with the customs office.")],
      })}
      ${kbPanel(tt("Data Perusahaan", "Company Data"), `<div class="panel-body"><dl class="dk-rincian kb-rincian">${pasanganHtml(rinci)}</dl></div>`, { aksi: kbTombol("perusahaan", "bi-pencil", tt("Ubah", "Edit")) })}
    </div>
    ${kbPanel(tt("Yang Berubah", "What Changes"), `<div class="kb-tabel-wrap"><table class="kb-tabel kb-tabel--berubah"><thead><tr><th scope="col">${tt("Kegiatan", "Activity")}</th><th scope="col">${tt("Sekarang", "Now")}</th><th scope="col">${tt("Kawasan Berikat", "Bonded Zone")}</th></tr></thead><tbody data-tanpa-judul>${berubah}</tbody></table></div>`)}`;
  if (!kbHal.hitung && !kbHal.memuat) {
    kbHal.memuat = true;
    kbMuatHitungan().catch((e) => console.error(e)).then(() => {
      kbHal.memuat = false;
      kbHal.hitung = kbHal.hitung || {};
      if (kbTampil() && kbHal.tab === "siap") kbGambarSiap();
    });
  }
}
async function kbCentang(kotak) {
  const k = kotak.dataset.kbSiap;
  const galat = await kbSimpanSetelan({ siap: Object.assign({}, kbSetelan.siap, { [k]: kotak.checked }) });
  if (galat) {
    kotak.checked = !kotak.checked;
    showToast(galat, "danger");
  }
}

/* ---------- tab Koneksi CEISA ---------- */

const KB_JALUR = {
  excel: { ikon: "bi-file-earmark-excel", nama: ["Unggah Excel", "Excel Upload"], ket: ["Unduh Excel dokumennya di sini, lalu unggah di portal CEISA 4.0. Tanpa pemasangan apa pun.", "Download the document's Excel here, then upload it on the CEISA 4.0 portal. Nothing to install."] },
  h2h: { ikon: "bi-send", nama: ["Host to Host", "Host to Host"], ket: ["Dokumen dikirim langsung ke CEISA 4.0 dengan satu tombol, dan statusnya dibaca dari sini.", "Documents go straight to CEISA 4.0 with one button, and their status is read from here."] },
};
const kbJalur = () => ((kbSetelan.ceisa || {}).jalur === "h2h" ? "h2h" : "excel");
const kbSimpanCeisa = (ubah, pesan) => kbSimpanSetelan({ ceisa: Object.assign({}, kbSetelan.ceisa, ubah) }, pesan);

function kbContohHtml() {
  const c = (kbSetelan.ceisa || {}).contoh;
  const fasilitas = Object.entries(KB_KODE_FASILITAS).filter(([k]) => k !== "bayar").map(([k]) => `${tt(...KB_NAMA_PERLAKUAN[k])} ${kbFasilitas(k)}`).join(" · ");
  const isi = c
    ? [[tt("Contoh", "Sample"), `${namaBc(c.jenis)} · ${c.berkas}`], [tt("Dicocokkan", "Matched on"), fmtDate(String(c.pada).slice(0, 10))], [tt("Susunan", "Layout"), tt(`${c.lembar} lembar, ${c.kolom} kolom`, `${c.lembar} sheets, ${c.kolom} columns`)], [tt("Kode fasilitas", "Facility codes"), fasilitas]].concat(
        c.tanpaTempat && c.tanpaTempat.length ? [[tt("Tidak ada di contoh", "Not in the sample"), c.tanpaTempat.join(", ")]] : [])
    : [[tt("Susunan", "Layout"), tt("Bawaan aplikasi, belum dicocokkan", "Built in, not matched yet")], [tt("Kode fasilitas", "Facility codes"), fasilitas]];
  return `<div class="panel-body kb-contoh"><dl class="dk-rincian kb-rincian">${pasanganHtml(isi)}</dl>
    <label class="cek-drop kb-lepas" for="kbContoh"><input type="file" id="kbContoh" class="visually-hidden" accept=".xlsx,.xls">
      <i class="bi bi-file-earmark-arrow-up cek-drop-ikon" aria-hidden="true"></i>
      <span class="cek-drop-teks"><span class="cek-drop-nama">${c ? tt("Ganti contohnya", "Replace the sample") : tt("Pilih Excel dari portal CEISA", "Choose an Excel file from the CEISA portal")}</span><span class="cek-drop-ket">${tt("Dokumen BC apa saja yang sudah diisi", "Any BC document that has been filled in")}</span></span></label></div>`;
}
function kbLangkahH2hHtml() {
  const butir = [
    tt("Buka <b>Supabase &gt; Edge Functions &gt; Deploy a new function &gt; Via Editor</b>, lalu beri nama <b>ceisa</b>.", "Open <b>Supabase &gt; Edge Functions &gt; Deploy a new function &gt; Via Editor</b> and name it <b>ceisa</b>."),
    tt("Ganti isinya dengan kode jembatan, lalu tekan <b>Deploy</b>.", "Replace its contents with the bridge code, then press <b>Deploy</b>."),
    tt("Di <b>Edge Functions &gt; Secrets</b>, isi sendiri <b>CEISA_USERNAME</b>, <b>CEISA_PASSWORD</b>, dan <b>CEISA_API_KEY</b>. Jangan dikirim ke siapa pun.", "Under <b>Edge Functions &gt; Secrets</b>, enter <b>CEISA_USERNAME</b>, <b>CEISA_PASSWORD</b> and <b>CEISA_API_KEY</b> yourself. Do not send them to anyone."),
    tt("Tekan <b>Uji Sambungan</b>. Awalnya tersambung ke lingkungan uji coba Beacukai, jadi aman dicoba.", "Press <b>Test Connection</b>. It starts on the customs trial environment, so it is safe to try."),
    tt("Sesudah dokumen uji coba diterima, tambahkan secret <b>CEISA_LINGKUNGAN</b> berisi <b>produksi</b>.", "Once a trial document is accepted, add the secret <b>CEISA_LINGKUNGAN</b> with the value <b>produksi</b>."),
  ];
  return `<div class="panel-body"><ol class="kb-langkah" data-tanpa-judul>${butir.map((b) => `<li>${b}</li>`).join("")}</ol><div class="kb-hasil" id="kbHasilUji" role="status" data-tanpa-judul></div></div>`;
}
function kbGambarCeisa() {
  const jalur = kbJalur();
  const kartu = Object.entries(KB_JALUR).map(([k, j]) => `<label class="kb-jalur${k === jalur ? " is-pilih" : ""}"><input type="radio" name="kbJalur" value="${k}"${k === jalur ? " checked" : ""}>
      <i class="bi ${j.ikon}" aria-hidden="true"></i><span><b>${kbT(j.nama)}</b><small data-tanpa-judul>${kbT(j.ket)}</small></span></label>`).join("");
  kbEl("kbIsi").innerHTML = `${kbPanel(tt("Cara Mengirim Dokumen", "How Documents Are Sent"), `<div class="panel-body kb-jalur-daftar" role="radiogroup" aria-label="${escapeAttr(tt("Cara mengirim dokumen", "How documents are sent"))}">${kartu}</div>`)}
    <div class="kb-kisi kb-kisi--rata">
      ${kbPanel(tt("Cocokkan dengan Contoh dari CEISA", "Match with a CEISA Sample"), kbContohHtml(), {
        ck: [tt("Susunan kolom Excel dan kode fasilitasnya disamakan dengan berkas dari portal, jadi dokumen berikutnya langsung diterima.", "The Excel columns and facility codes are matched with a file from the portal, so the next documents are accepted straight away."), ckLangkah([tt("Di portal CEISA 4.0, buka satu dokumen BC yang sudah diisi.", "On the CEISA 4.0 portal, open a BC document that has been filled in."), tt("Unduh Excel-nya.", "Download its Excel file."), tt("Pilih berkas itu di sini.", "Choose that file here.")])],
      })}
      ${kbPanel("Host to Host", kbLangkahH2hHtml(), { aksi: kbTombol("salinkode", "bi-clipboard", tt("Salin Kode Jembatan", "Copy Bridge Code")) + kbTombol("uji", "bi-plug", tt("Uji Sambungan", "Test Connection")), ck: [tt("Kata sandi portal dan API key hanya tersimpan di Supabase, tidak pernah ada di aplikasi ini.", "The portal password and API key are kept only in Supabase, never in this app."), tt("Kirimannya belum pernah dicoba ke server Beacukai. Mulailah dari lingkungan uji coba.", "Sending has not been tried against the customs servers yet. Start with the trial environment.")] })}
    </div>`;
}

async function kbUjiSambungan(tombol) {
  const hasil = kbEl("kbHasilUji");
  const tulis = (kelas, ikon, teks) => (hasil.innerHTML = `<p class="kb-kabar kb-kabar--${kelas}"><i class="bi ${ikon}" aria-hidden="true"></i><span>${escapeHtml(teks)}</span></p>`);
  tombol.disabled = true;
  tulis("info", "bi-hourglass-split", tt("Menghubungi CEISA…", "Contacting CEISA…"));
  try {
    const j = await kbPanggilCeisa("uji");
    tulis("baik", "bi-check-circle-fill", j.lingkungan === "produksi" ? tt("Tersambung ke CEISA 4.0.", "Connected to CEISA 4.0.") : tt("Tersambung ke lingkungan uji coba CEISA 4.0.", "Connected to the CEISA 4.0 trial environment."));
  } catch (e) {
    tulis("buruk", "bi-x-circle-fill", e.message);
  }
  tombol.disabled = false;
}
async function kbSalinKode() {
  try {
    const r = await fetch("supabase/functions/ceisa/index.ts", { cache: "no-cache" });
    if (!r.ok) throw new Error(String(r.status));
    await navigator.clipboard.writeText(await r.text());
    showToast(tt("Kode jembatannya tersalin. Tempel di editor Supabase.", "The bridge code was copied. Paste it into the Supabase editor."), "success");
  } catch (e) {
    console.error(e);
    showToast(tt("Kodenya belum tersalin. Buka berkas supabase/functions/ceisa/index.ts.", "The code was not copied. Open the file supabase/functions/ceisa/index.ts."), "danger");
  }
}
// Excel contoh dipilih: hasilnya diperlihatkan dulu, baru disimpan
async function kbPilihContoh(berkas) {
  try {
    const [buf] = await Promise.all([berkas.arrayBuffer(), ensureXLSX()]);
    const c = kbCocokkanContoh(bacaExcel(buf, { type: "array", cellDates: true }), berkas.name);
    const rincian = [
      [tt("Dokumen", "Document"), `${namaBc(c.dok.jenis)} ${c.dok.nomor_aju}`.trim()],
      [tt("Susunan", "Layout"), tt(`${c.templat.lembar.length} lembar, ${c.jumlahKolom} kolom`, `${c.templat.lembar.length} sheets, ${c.jumlahKolom} columns`)],
      [tt("Kode fasilitas", "Facility codes"), Object.entries(c.fasilitas).map(([k, v]) => `${tt(...KB_NAMA_PERLAKUAN[k])} ${v}`).join(" · ") || tt("Tidak ada di contoh ini", "Not in this sample")],
    ];
    if (c.lembarKurang.length) rincian.push([tt("Lembar yang tidak ada", "Missing sheets"), c.lembarKurang.join(", ")]);
    if (c.tanpaTempat.length) rincian.push([tt("Kolom yang tidak ada", "Missing columns"), c.tanpaTempat.join(", ")]);
    showConfirm(
      { teks: tt("Dokumen berikutnya ditulis dengan susunan contoh ini.", "The next documents are written in this sample's layout."), rincian },
      async () => {
        try {
          await setelanSimpan(KB_KUNCI_TEMPLAT, c.templat);
          const galat = await kbSimpanCeisa(
            { fasilitas: Object.assign({}, (kbSetelan.ceisa || {}).fasilitas, c.fasilitas), contoh: { jenis: c.dok.jenis, berkas: berkas.name, pada: c.templat.pada, lembar: c.templat.lembar.length, kolom: c.jumlahKolom, tanpaTempat: c.tanpaTempat.slice(0, 20) } },
            tt("Susunannya sudah disamakan dengan contoh.", "The layout now matches the sample."),
          );
          if (galat) throw new Error(galat);
        } catch (e) {
          showToast(kbGalat(e), "danger");
        }
      },
      { title: tt("Pakai Susunan Ini?", "Use This Layout?"), confirmText: tt("Pakai", "Use"), tone: "primary", icon: "bi-file-earmark-excel" },
    );
  } catch (e) {
    console.error(e);
    showToast(e.message || tt("Berkasnya tidak bisa dibaca.", "The file could not be read."), "danger");
  }
}

/* ---------- kejadian ---------- */

// data-kb="<aksi>" -> penangannya; tab lain menambahkan miliknya (Object.assign)
const KB_AKSI = {
  saklar: kbBukaSaklar,
  matikan: kbMatikan,
  perusahaan: kbBukaPerusahaan,
  ulang: () => {
    kbData.terpasang = null;
    kbHal.hitung = null;
    kbGambarIsi();
  },
  uji: kbUjiSambungan,
  salinkode: kbSalinKode,
};
kbEl("viewKb").addEventListener("click", (e) => {
  const el = e.target.closest("[data-kb]");
  if (el && !el.disabled && KB_AKSI[el.dataset.kb]) KB_AKSI[el.dataset.kb](el);
});
kbEl("viewKb").addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.kbSiap) return void kbCentang(el);
  if (el.name === "kbJalur") return void kbSimpanCeisa({ jalur: el.value }).then((galat) => galat && showToast(galat, "danger"));
  if (el.id === "kbContoh" && el.files[0]) {
    kbPilihContoh(el.files[0]);
    el.value = "";
  }
});

// Setelannya berubah (di sini atau oleh pengguna lain), bahasa diganti
kbSaatBerubah(() => {
  if (!kbTampil()) return;
  kbGambarTab();
  if (kbHal.tab === "siap" || kbHal.tab === "ceisa") KB_TAB[kbHal.tab].gambar();
});
function kbGantiBahasa() {
  if (!kbTampil()) return;
  kbGambarTab();
  (KB_TAB[kbHal.tab].bahasa || kbGambarIsi)();
}
