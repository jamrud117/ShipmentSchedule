"use strict";

/* ==================================================================
   COO DARI PDF (tab Daftar Barang, kedua buku)

   Tombol "COO dari PDF" membaca PDF COO -- e-COO INSW ("Electronic
   Certificate Of Origin (e-COO)") maupun Form D/AK/E bertabel -- lewat
   pembaca dokumen pengiriman (dkBacaEcoo, import/dok-angkut.js) dan
   hanya mengambil NOMOR & TANGGAL COO serta barangnya. Pengguna lalu
   memilih barang jadwal mana yang memakai COO itu: barang yang namanya
   cocok dengan barang di COO sudah tercentang (pasangkanNamaMirip,
   core/helpers.js -- tahan uraian e-COO yang terpotong di tengah kata,
   "TIRE MOLDP W95_ 205/55R16T"). Nomor & tanggal masih bisa dibetulkan
   sebelum dipasang.

   Dipasang sebagai fasilitas "E-COO" barang itu (tampil "COO" di tombol
   Fasilitas): COO lama di barang yang sama DIGANTI (satu barang satu
   COO), fasilitas lain (SKB PPh dst.) tidak disentuh. Beberapa PDF
   sekaligus: satu kotak pilihan per COO, berurutan.
================================================================== */

/* Daftar barang COO -> indeks barang jadwal yang namanya cocok */
function cooBarangCocok(barangCoo, items) {
  const namaItem = items.map((it) => (typeof itemDisplayName === "function" ? itemDisplayName(it) : String(it.namaBarang || "")));
  const uraianCoo = (barangCoo || []).map((b) => String(b.uraian || ""));
  const hasil = new Set();
  if (uraianCoo.length && namaItem.some((x) => x.trim())) {
    pasangkanNamaMirip(uraianCoo, namaItem, { minimal: 0.55 }).forEach((j) => {
      if (j >= 0) hasil.add(j);
    });
  }
  // COO satu jenis barang (mis. 10000 EA FINISHING STONE): barang jadwal ber-HS sama ikut tercentang
  const hsCoo = [...new Set((barangCoo || []).map((b) => String(b.hs || "").replace(/\D/g, "").slice(0, 6)).filter((x) => x.length === 6))];
  if (hsCoo.length === 1) {
    items.forEach((it, i) => {
      if (String(it.hsCode || "").replace(/\D/g, "").slice(0, 6) === hsCoo[0]) hasil.add(i);
    });
  }
  return hasil;
}

/* Pasang COO ke barang terpilih -> { baru, ganti } */
function cooPasangKeBarang(nomor, tanggal, indeks) {
  let baru = 0;
  let ganti = 0;
  indeks.forEach((i) => {
    const it = draftItems[i];
    if (!it) return;
    it.skb = Array.isArray(it.skb) ? it.skb : [];
    const entri = { jenis: "E-COO", jenisLainnya: "", nomor, tanggal };
    const j = it.skb.findIndex((sk) => sk && sk.jenis === "E-COO");
    if (j >= 0) {
      if (it.skb[j].nomor !== nomor || it.skb[j].tanggal !== tanggal) ganti++;
      it.skb[j] = Object.assign({}, it.skb[j], entri);
    } else {
      it.skb.push(entri);
      baru++;
    }
  });
  if (baru || ganti) renderItemTable();
  return { baru, ganti };
}

/* Label barang di kotak pilihan. Barang tanpa uraian / tipe / ukuran
   (nama kosong) dikenali dari Kode Barang-nya; tanpa itu pun tetap
   "(tanpa nama)" -- keterangan di bawahnya (Qty, HS) yang membedakan. */
const cooLabelBarang = (it, i) => {
  const nama = typeof itemDisplayName === "function" ? itemDisplayName(it) : String(it.namaBarang || "");
  const kode = String(it.kodeBarang || "").trim();
  return `${i + 1}. ${nama || (kode && kode !== "-" ? kode : tt("(tanpa nama)", "(no name)"))}`;
};
// "158 SET" -- Qty & satuan barang, kosong bila Qty belum diisi
const cooQtyBarang = (it) => {
  const qty = Number(it.qty);
  if (!(qty > 0)) return "";
  return [typeof formatNumberValue === "function" ? formatNumberValue(qty) : String(qty), String(it.satuan || "").trim()].filter(Boolean).join(" ");
};

/* Satu COO: kotak pilihan barang. Janji selesai saat kotaknya ditutup. */
function cooPilihBarang(coo, namaBerkas) {
  return new Promise((selesai) => {
    const terpilih = cooBarangCocok(coo.barang, draftItems);
    const opsi = draftItems.map((it, i) => {
      const lama = (it.skb || []).find((sk) => sk && sk.jenis === "E-COO" && sk.nomor);
      const hs = String(it.hsCode || "").trim();
      const hint = [cooQtyBarang(it), hs ? `HS ${hs}` : "", lama && lama.nomor !== coo.nomor ? tt(`COO sekarang ${lama.nomor} — akan diganti`, `Current COO ${lama.nomor} — will be replaced`) : ""].filter(Boolean).join(" · ");
      return { value: String(i), label: cooLabelBarang(it, i), hint };
    });
    const ringkas = [coo.fta, coo.barang.length ? tt(`${coo.barang.length} barang di COO`, `${coo.barang.length} item(s) on the COO`) : ""].filter(Boolean).join(" · ");
    let dipasang = false;
    showPrompt({
      title: tt("COO dari PDF", "COO from PDF"),
      icon: "bi-patch-check",
      desc: [namaBerkas, ringkas].filter(Boolean).join(" — "),
      okText: tt("Pasang", "Apply"),
      fields: [
        { key: "nomor", label: tt("Nomor COO", "COO Number"), value: coo.nomor, lebar: "setengah" },
        { key: "tanggal", label: tt("Tanggal COO", "COO Date"), type: "date", value: coo.tanggal, lebar: "setengah" },
        {
          key: "barang",
          type: "checks",
          label: terpilih.size ? tt("Dipasang ke barang (yang cocok sudah dicentang)", "Apply to items (matching ones are ticked)") : tt("Dipasang ke barang", "Apply to items"),
          options: opsi,
          value: [...terpilih].map(String),
          // "Pilih Semua" (tiga keadaan) & dua kolom bila barangnya banyak (feedback.js)
          pilihSemua: opsi.length > 1,
          kolom: opsi.length > 5 ? 2 : 1,
        },
      ],
      onSubmit: (v) => {
        const nomor = String(v.nomor || "").trim();
        if (!nomor) return tt("Nomor COO harus diisi.", "The COO number is required.");
        if (!v.barang.length) return tt("Pilih sedikitnya satu barang.", "Pick at least one item.");
        const h = cooPasangKeBarang(nomor, v.tanggal || "", v.barang.map(Number));
        dipasang = true;
        showToast(
          tt(`COO ${nomor} dipasang ke ${v.barang.length} barang${h.ganti ? ` (${h.ganti} mengganti COO lama)` : ""}.`, `COO ${nomor} applied to ${v.barang.length} item(s)${h.ganti ? ` (${h.ganti} replacing an older COO)` : ""}.`),
          "success",
        );
        return true;
      },
    });
    // Kotak tertutup (Pasang / Batal / Esc) -> COO berikutnya
    const el = $("#promptModal");
    const tutup = () => {
      el.removeEventListener("hidden.bs.modal", tutup);
      selesai(dipasang);
    };
    if (el) el.addEventListener("hidden.bs.modal", tutup);
    else selesai(dipasang);
  });
}

async function cooDariPdf(files) {
  const daftar = [...(files || [])].filter((f) => /\.pdf$/i.test(f.name || "") || f.type === "application/pdf");
  if (!daftar.length) return;
  if (!Array.isArray(draftItems) || !draftItems.length) {
    showToast(tt("Belum ada barang di jadwal ini.", "This schedule has no items yet."), "warning");
    return;
  }
  for (const f of daftar) {
    let coo = null;
    try {
      coo = typeof dkBacaEcoo === "function" ? await dkBacaEcoo(f) : null;
    } catch (e) {
      console.warn("COO dari PDF:", e);
    }
    if (!coo || !coo.nomor) {
      showToast(tt(`${f.name}: nomor COO tidak terbaca (bukan e-COO / Form COO berteks).`, `${f.name}: no COO number could be read (not an e-COO / text COO form).`), "warning");
      continue;
    }
    await cooPilihBarang(coo, f.name);
  }
}

(function pasangCooPdf() {
  const tombol = $("#btnCooPdf");
  const masukan = $("#inpCooPdf");
  if (!tombol || !masukan) return;
  tombol.addEventListener("click", () => {
    masukan.value = "";
    masukan.click();
  });
  masukan.addEventListener("change", () => {
    const berkas = [...(masukan.files || [])];
    masukan.value = "";
    cooDariPdf(berkas);
  });
})();
