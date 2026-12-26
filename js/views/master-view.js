"use strict";

/* ==================================================================
   HALAMAN MASTER DATA (#/master) -- tab Customer & Supplier

   Isi, penyimpanan & pemakaiannya di form lain: js/features/master-data.js.
   Di sini tampilannya: tab Customer | Supplier, saringan Semua | Export |
   Local untuk customer (masterJual), kotak cari, tabel (di layar sempit
   tiap baris jadi kartu, css/master-data.css), dan kotak Tambah / Ubah.
   Excel: master-excel.js.
================================================================== */
const MD_JENIS = {
  customer: {
    nama: "Customer",
    banyak: () => tt("Customer", "Customers"),
    judul: () => ({ Export: tt("Customer Export", "Export Customers"), Lokal: tt("Customer Local", "Local Customers") })[mdJual] || tt("Semua Customer", "All Customers"),
    ck: () => [
      tt("Memilih customer di jadwal, CIPL, atau surat jalan langsung mengisi alamat, kontak, dan syarat lainnya.", "Picking a customer in a schedule, CIPL or delivery order fills in the address, contact and other terms."),
      tt("Nama yang pernah dipakai masuk sendiri: Indonesia ke Local, negara lain ke Export.", "Names used before are listed automatically: Indonesia under Local, other countries under Export."),
    ],
    tambah: () => tt("Tambah Customer", "Add Customer"),
    tempat: "Final Destination",
  },
  supplier: {
    nama: "Supplier",
    banyak: () => tt("Supplier", "Suppliers"),
    judul: () => tt("Daftar Supplier", "Supplier List"),
    ck: () => [
      tt("Memilih supplier di jadwal Import, PR, atau PO langsung mengisi alamat, kontak, dan syarat lainnya.", "Picking a supplier in an Import schedule, PR or PO fills in the address, contact and other terms."),
      tt("Nama yang pernah dipakai masuk sendiri ke daftar ini.", "Names used before are listed automatically."),
    ],
    tambah: () => tt("Tambah Supplier", "Add Supplier"),
    tempat: "Port of Loading",
  },
};
const MD_MATA = ["USD", "IDR", "KRW", "CNY", "EUR", "JPY"];
const MD_INCOTERM = ["EXW", "FCA", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DPU", "DDP"];

let mdTab = "customer";
let mdJual = "Export"; // tab jenis penjualan customer: "" (semua), "Export", "Lokal"
let mdHal = 1;
let mdPerHal = 10;

// Kata kunci dicari di nama, alamat, negara & kontaknya; tiap kata harus ada
function mdCocok() {
  const kata = $("#mdCari").value.toLowerCase().split(/\s+/).filter(Boolean);
  return masterSemua(mdTab).filter((e) => {
    const x = e.isian;
    const teks = [e.nama, x.alamat, x.negara, namaNegara(x.negara), x.pic, x.telepon, x.email, x.npwp, x.pembayaran, x.tempat].join(" ").toLowerCase();
    return kata.every((k) => teks.includes(k));
  });
}
const mdMasukTab = (e, jual) => mdTab !== "customer" || !jual || masterJual(e).includes(jual);

function renderMaster() {
  const box = $("#mdDaftar");
  if (!box || document.documentElement.dataset.halaman !== "master") return;
  const jenis = MD_JENIS[mdTab];
  document.querySelectorAll("#mdTabs [data-md-tab]").forEach((b) => {
    const aktif = b.dataset.mdTab === mdTab;
    b.classList.toggle("active", aktif);
    b.setAttribute("aria-selected", String(aktif));
    b.tabIndex = aktif ? 0 : -1;
    b.querySelector(".md-n").textContent = masterSemua(b.dataset.mdTab).length;
  });
  $("#mdPanel").setAttribute("aria-labelledby", `mdTab-${mdTab}`);
  $("#mdJudul").textContent = jenis.judul();
  $("#mdCk").innerHTML = caraKerjaHtml(jenis.ck());
  $("#mdTambahTeks").textContent = jenis.tambah();
  $("#mdJumlah").textContent = $(`#mdTab-${mdTab} .md-n`).textContent;
  $("#mdJumlahTeks").textContent = jenis.banyak();

  const cocok = mdCocok();
  // Jumlah di tiap saringan ikut kata kuncinya: yang dicari kelihatan ada di mana
  $("#mdJual").classList.toggle("d-none", mdTab !== "customer");
  document.querySelectorAll("#mdJual [data-md-jual]").forEach((b) => {
    const aktif = b.dataset.mdJual === mdJual;
    b.classList.toggle("active", aktif);
    b.setAttribute("aria-pressed", String(aktif));
    b.querySelector(".md-n").textContent = cocok.filter((e) => mdMasukTab(e, b.dataset.mdJual)).length;
  });
  const semua = cocok.filter((e) => mdMasukTab(e, mdJual));
  const halaman = Math.max(1, Math.ceil(semua.length / mdPerHal));
  mdHal = Math.min(Math.max(1, mdHal), halaman);
  gambarPaginasi($("#mdPaginasi"), { total: semua.length, hal: mdHal, per: mdPerHal, awalan: "md", sebutan: jenis.banyak() });
  if (!semua.length) {
    box.innerHTML = `<div class="panel-empty"><i class="bi bi-search" aria-hidden="true"></i> ${escapeHtml(
      $("#mdCari").value.trim()
        ? tt(`Tidak ada ${jenis.nama} yang cocok dengan kata kunci ini.`, `No ${jenis.nama.toLowerCase()} matches this keyword.`) +
          (cocok.length ? " " + tt(`Ada ${cocok.length} di tab lain.`, `There are ${cocok.length} in the other tab.`) : "")
        : tt(`Belum ada ${jenis.judul()}.`, `No ${jenis.judul().toLowerCase()} yet.`))}</div>`;
    return;
  }
  const mulai = (mdHal - 1) * mdPerHal;
  // Kolom jenisnya hanya di tab Semua
  const adaJenis = mdTab === "customer" && !mdJual;
  const judul = Object.assign(adaJenis ? { jenis: tt("Jenis", "Type") } : {}, { negara: tt("Negara", "Country"), alamat: tt("Alamat", "Address"), kontak: tt("Kontak", "Contact"), pembayaran: "Term of Payment" });
  // Data tampil persis seperti tersimpan (= yang tercetak): tanpa huruf besar otomatis
  const sel = (k, isi) => `<td class="md-kol-${k}${isi ? "" : " is-kosong"}" data-label="${escapeAttr(judul[k])}" data-tanpa-judul>${isi || "\u2014"}</td>`;
  const aksi = (jenisAksi, ikon, teks, kelas) => `<button type="button" class="icon-btn${kelas}" data-md-${jenisAksi} title="${escapeAttr(teks)}" aria-label="${escapeAttr(teks)}"><i class="bi ${ikon}" aria-hidden="true"></i><span class="md-aksi-teks">${escapeHtml(teks)}</span></button>`;
  box.innerHTML = `
    <div class="md-tabel-wrap">
      <table class="md-tabel">
        <thead><tr>
          <th class="md-kol-no">No</th>
          <th class="md-kol-nama">${escapeHtml(tt(`Nama ${jenis.nama}`, `${jenis.nama} Name`))}</th>
          ${Object.keys(judul).map((k) => `<th class="md-kol-${k}">${escapeHtml(judul[k])}</th>`).join("")}
          <th class="md-kol-aksi"><span class="visually-hidden">${escapeHtml(tt("Aksi", "Actions"))}</span></th>
        </tr></thead>
        <tbody>${semua.slice(mulai, mulai + mdPerHal).map((e, i) => {
          const x = e.isian;
          return `<tr data-md-nama="${escapeAttr(e.nama)}">
            <td class="md-kol-no">${mulai + i + 1}</td>
            <td class="md-kol-nama" data-tanpa-judul>${escapeHtml(e.nama)}</td>
            ${adaJenis ? sel("jenis", escapeHtml(MX_JUAL[masterJualKini(e)])) : ""}
            ${sel("negara", escapeHtml(namaNegara(x.negara) || x.negara || ""))}
            ${sel("alamat", masterAlamat(x).split("\n").filter(Boolean).map((b) => `<span>${teksUtuhHtml(b)}</span>`).join(" "))}
            ${sel("kontak", masterKontak(x).map((b) => `<span>${teksUtuhHtml(b)}</span>`).join(""))}
            ${sel("pembayaran", escapeHtml(x.pembayaran || ""))}
            <td class="md-kol-aksi"><div class="md-aksi">${aksi("ubah", "bi-pencil", tt("Ubah", "Edit"), "")}${aksi("hapus", "bi-trash3", tt("Hapus", "Delete"), " danger")}</div></td>
          </tr>`;
        }).join("")}</tbody>
      </table>
    </div>`;
}

/* ---------- tambah, ubah, hapus ---------- */

// nama kosong = entri baru
function mdBuka(nama) {
  if (!requireEdit()) return;
  const jenisKunci = mdTab;
  const jenis = MD_JENIS[jenisKunci];
  const customer = jenisKunci === "customer";
  const lama = nama ? masterKenal(jenisKunci, nama) : null;
  const x = lama ? lama.isian : {};
  const negara = { key: "negara", label: tt("Negara", "Country"), value: x.negara ? labelNegara(x.negara) : "", list: "negaraList", placeholder: tt("Kode atau nama", "Code or name"), lebar: "sepertiga" };
  const pilihan = (daftar, kini) => [{ value: "", label: tt("Belum diisi", "Not set") }].concat([...new Set(daftar.concat(kini || []))].map((v) => ({ value: v, label: v })));
  showPrompt({
    title: lama ? tt(`Ubah ${jenis.nama}`, `Edit ${jenis.nama}`) : jenis.tambah(),
    icon: lama ? "bi-pencil-square" : "bi-person-plus",
    okText: tt("Simpan", "Save"),
    fields: [
      { key: "nama", label: tt(`Nama ${jenis.nama}`, `${jenis.nama} name`), value: lama ? lama.nama : "", lebar: "duapertiga" },
      customer
        ? { key: "jual", label: tt("Jenis penjualan", "Sales type"), type: "select", value: lama ? masterJualKini(lama) : mdJual || "Export", options: Object.keys(MX_JUAL).map((v) => ({ value: v, label: MX_JUAL[v] })), lebar: "sepertiga" }
        : negara,
      {
        key: "alamat", label: tt("Alamat", "Address"), type: "textarea", rows: 4, value: x.alamat || "",
        ck: customer
          ? tt("Tercetak persis seperti ini di CIPL. PIC, telepon, e-mail, dan NPWP di bawah ditambahkan sendiri.",
              "Printed exactly like this on the CIPL. The PIC, phone, e-mail and tax ID below are added automatically.")
          : tt("Mengisi PO dan Data PIB jadwal Import.", "Fills in the PO and the PIB data of Import schedules."),
      },
      ...(customer ? [negara] : []),
      { key: "pic", label: "PIC (ATTN)", value: x.pic || "", lebar: "sepertiga" },
      { key: "telepon", label: tt("Telepon", "Phone"), value: x.telepon || "", inputmode: "tel", lebar: "sepertiga" },
      { key: "email", label: "E-mail", value: x.email || "", inputmode: "email", lebar: "sepertiga" },
      { key: "npwp", label: "NPWP / Tax ID", value: x.npwp || "", lebar: "sepertiga" },
      { key: "pembayaran", label: "Term of Payment", value: x.pembayaran || "", placeholder: tt("mis. T/T 60 DAYS", "e.g. T/T 60 DAYS"), lebar: "sepertiga" },
      { key: "mata", label: tt("Mata uang", "Currency"), type: "select", value: x.mata || "", options: pilihan(MD_MATA, x.mata), lebar: "sepertiga" },
      { key: "incoterm", label: "Incoterm", type: "select", value: x.incoterm || "", options: pilihan(MD_INCOTERM, x.incoterm), lebar: "sepertiga" },
      { key: "tempat", label: jenis.tempat, value: x.tempat || "", placeholder: tt("Kota, negara", "City, country"), lebar: customer ? "sepertiga" : "duapertiga" },
    ],
    onSubmit: (v) => {
      const namaBaru = pihakRapi(v.nama);
      if (!namaBaru) return { galat: tt(`Nama ${jenis.nama} harus diisi.`, `The ${jenis.nama.toLowerCase()} name is required.`), isian: "nama" };
      const kembar = masterKenal(jenisKunci, namaBaru);
      if (kembar && (!lama || kunciAlnum(kembar.nama) !== kunciAlnum(lama.nama)))
        return { galat: tt(`${kembar.nama} sudah ada di daftar.`, `${kembar.nama} is already in the list.`), isian: "nama" };
      const kode = kodeNegara(v.negara);
      if (v.negara.trim() && !kode) return { galat: tt("Negaranya tidak dikenal. Pilih dari sarannya.", "Unknown country. Choose one from the suggestions."), isian: "negara" };
      if (customer && mdJual && !MASTER_JUAL[v.jual].includes(mdJual)) mdJual = v.jual; // tabnya ikut, supaya yang baru disimpan kelihatan
      return mdKerjakan(masterSimpan(jenisKunci, namaBaru, Object.assign({}, v, { negara: kode }), lama && lama.nama), tt(`${namaBaru} tersimpan.`, `${namaBaru} saved.`));
    },
  });
}

// true = tersimpan; selain itu pesan galatnya (tampil di kotak isiannya)
async function mdKerjakan(janji, berhasil) {
  try {
    await janji;
  } catch (e) {
    console.error(e);
    return tt("Belum tersimpan. Periksa koneksi, lalu coba lagi.",
      "Not saved. Check your connection, then try again.");
  }
  showToast(berhasil, "success");
  return true;
}

function mdHapus(nama) {
  if (!requireEdit()) return;
  const jenisKunci = mdTab;
  showConfirm(
    {
      teks: tt(`${MD_JENIS[jenisKunci].nama} ini dikeluarkan dari Master Data.`, `This ${jenisKunci} is removed from Master Data.`),
      rincian: [[tt("Nama", "Name"), nama]],
      catatan: tt("Jadwal dan dokumen yang sudah memakainya tidak berubah.", "Schedules and documents already using it do not change."),
    },
    async () => {
      const hasil = await mdKerjakan(masterHapus(jenisKunci, nama), tt(`${nama} dihapus dari Master Data.`, `${nama} removed from Master Data.`));
      if (hasil !== true) showToast(hasil, "danger");
    },
    { title: tt(`Hapus ${MD_JENIS[jenisKunci].nama}?`, `Delete ${MD_JENIS[jenisKunci].nama}?`), confirmText: tt("Hapus", "Delete"), icon: "bi-trash3" },
  );
}

/* ---------- pasang ---------- */

function showMasterView() {
  showPage("master");
  window.scrollTo(0, 0);
  renderMaster();
  Promise.all([masterMuat(true), invCustomerMuat()]).then(renderMaster);
  if (!layarSentuh()) fokuskan($("#mdCari"), { tanpaGulir: true });
}

(function mdPasang() {
  const halaman = $("#viewMaster");
  if (!halaman) return;
  const ulang = () => {
    mdHal = 1;
    renderMaster();
  };
  halaman.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-md-tab]");
    if (tab) {
      mdTab = tab.dataset.mdTab;
      $("#mdCari").value = "";
      return ulang();
    }
    const jual = e.target.closest("[data-md-jual]");
    if (jual) {
      mdJual = jual.dataset.mdJual;
      return ulang();
    }
    if (e.target.closest("#btnMdTambah")) return mdBuka();
    if (e.target.closest("#btnMdExport")) return unduhExcelMaster(mdTab, mdCocok().filter((x) => mdMasukTab(x, mdJual)));
    if (e.target.closest("#btnMdImport")) return requireEdit() && $("#fileMdImport").click();
    const baris = e.target.closest("[data-md-nama]");
    if (e.target.closest("[data-md-ubah]")) return mdBuka(baris.dataset.mdNama);
    if (e.target.closest("[data-md-hapus]")) return mdHapus(baris.dataset.mdNama);
    const hal = e.target.closest("[data-mdpage], [data-mdnav]");
    if (hal) {
      mdHal = hal.dataset.mdpage ? Number(hal.dataset.mdpage) : mdHal + (hal.dataset.mdnav === "next" ? 1 : -1);
      renderMaster();
    }
  });
  // Panah kiri / kanan di antara Customer | Supplier (pola tablist): yang tidak terpilih ber-tabindex -1
  $("#mdTabs").addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const tuju = $("#mdTabs button:not(.active)");
    tuju.click();
    tuju.focus();
  });
  $("#mdCari").addEventListener("input", ulang);
  halaman.addEventListener("change", (e) => {
    if (e.target.id === "mdPageSize") {
      mdPerHal = Number(e.target.value);
      ulang();
    } else if (e.target.id === "fileMdImport" && e.target.files[0]) {
      const berkas = e.target.files[0];
      e.target.value = ""; // berkas yang sama bisa dipilih lagi
      unggahExcelMaster(mdTab, berkas);
    }
  });
})();
