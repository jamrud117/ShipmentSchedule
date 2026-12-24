"use strict";

/* ==================================================================
   COO DARI PDF (tab Daftar Barang, kedua buku)

   Tombol "COO dari PDF" membaca PDF COO -- e-COO INSW ("Electronic
   Certificate Of Origin (e-COO)") maupun Form D/AK/E bertabel -- lewat
   pembaca dokumen pengiriman (dkBacaEcoo, import/dok-angkut.js) dan
   hanya mengambil NOMOR & TANGGAL COO serta barangnya. COO yang ikut
   dilepas ke form / dipilih di Isi otomatis sampai ke sini juga, sesudah
   dokumen lainnya terpasang (import/dispatch.js). Pengguna lalu
   memilih barang jadwal mana yang memakai COO itu: barang yang namanya
   cocok dengan barang di COO sudah tercentang (pasangkanNamaMirip,
   core/helpers.js -- tahan uraian e-COO yang terpotong di tengah kata,
   "TIRE MOLDP W95_ 205/55R16T"). Nomor & tanggal masih bisa dibetulkan
   sebelum dipasang.

   Dipasang sebagai fasilitas "E-COO" barang itu (tampil "COO" di tombol
   Fasilitas): COO lama di barang yang sama DIGANTI (satu barang satu
   COO), fasilitas lain (SKB PPh dst.) tidak disentuh. Beberapa PDF
   sekaligus: satu kotak pilihan per COO, berurutan.

   JENIS COO (buku Import): skema tarif preferensinya -- dari isian FTA
   e-COO ("AKFTA"), nama Form ("FORM D"), atau nama perjanjiannya
   (skemaCooDari, lartas.js; RCEP menurut negara penerbitnya). Tidak
   terbaca: menurut negara penerbitnya, atau negara asal barangnya --
   Korea AKFTA, China ACFTA (skemaCooBawaan). Bisa dibetulkan di
   kotaknya. Bersama HS Code barangnya ia menentukan tarif
   BM barang itu (tarif preferensi, tarif-hs.js).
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

/* Pasang COO ke barang terpilih -> { baru, ganti }. `skema`: jenis COO
   (kosong = jenis yang sudah ada di barang itu tetap). Jenis berganti ->
   tarif preferensi lamanya dilepas, dicari ulang untuk jenis barunya. */
function cooPasangKeBarang(nomor, tanggal, indeks, skema) {
  let baru = 0;
  let ganti = 0;
  const jenis = typeof skemaCooBaku === "function" ? skemaCooBaku(skema) : "";
  indeks.forEach((i) => {
    const it = draftItems[i];
    if (!it) return;
    it.skb = Array.isArray(it.skb) ? it.skb : [];
    const entri = { jenis: "E-COO", jenisLainnya: "", nomor, tanggal };
    if (jenis) entri.skema = jenis;
    const j = it.skb.findIndex((sk) => sk && sk.jenis === "E-COO");
    if (j >= 0) {
      const lama = it.skb[j];
      if (lama.nomor !== nomor || lama.tanggal !== tanggal || (jenis && lama.skema !== jenis)) ganti++;
      const gabung = Object.assign({}, lama, entri);
      if (jenis) delete gabung._skemaOtomatis; // jenis dari COO-nya: tidak lagi ikut negara asal (item-table.js)
      if (jenis && lama.skema !== jenis) {
        delete gabung.tarif;
        delete it._tarifPrefOtomatis;
      }
      it.skb[j] = gabung;
    } else {
      it.skb.push(entri);
      baru++;
    }
  });
  if (baru || ganti) {
    renderItemTable();
    // Tabel Tarif Preferensi belum termuat: dimuat, lalu tarifnya dicari ulang
    if (jenis && typeof tarifPrefSiap === "function") tarifPrefSiap().then((ok) => ok && segarkanTarifPreferensiForm());
  }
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
    const adaCocok = terpilih.size > 0;
    if (draftItems.length === 1) terpilih.add(0); // jadwal satu barang: pasti untuk barang itu
    const opsi = draftItems.map((it, i) => {
      const lama = (it.skb || []).find((sk) => sk && sk.jenis === "E-COO" && sk.nomor);
      const hs = String(it.hsCode || "").trim();
      const hint = [cooQtyBarang(it), hs ? `HS ${hs}` : "", lama && lama.nomor !== coo.nomor ? tt(`COO sekarang ${lama.nomor}, akan diganti`, `Current COO ${lama.nomor}, will be replaced`) : ""].filter(Boolean).join(" · ");
      return { value: String(i), label: cooLabelBarang(it, i), hint };
    });
    const ringkas = [coo.fta, coo.barang.length ? tt(`${coo.barang.length} barang di COO`, `${coo.barang.length} item(s) on the COO`) : ""].filter(Boolean).join(" · ");
    // Jenis COO (buku Import): dari FTA / Form / perjanjiannya, RCEP menurut negara penerbit
    const pakaiSkema = activeMode !== "export" && typeof SKEMA_COO !== "undefined";
    // Negara penerbitnya; tidak tercantum: negara asal barang yang cocok (atau semua barang), bila hanya satu
    const asal = [...new Set((terpilih.size ? [...terpilih].map((i) => draftItems[i]) : draftItems).map((it) => kodeNegara(it.negaraAsal)).filter(Boolean))];
    const negara = kodeNegara(coo.negara) || (asal.length === 1 ? asal[0] : "");
    const terbaca = pakaiSkema ? skemaCooDari(coo.fta, negara || coo.negara) || skemaCooDari(coo.form, negara || coo.negara) : "";
    const skemaAwal = terbaca || (pakaiSkema ? skemaCooBawaan(negara) : "");
    let dipasang = false;
    showPrompt({
      title: tt("COO dari PDF", "COO from PDF"),
      icon: "bi-patch-check",
      desc: [namaBerkas, ringkas].filter(Boolean).join(" — "),
      okText: tt("Pasang", "Apply"),
      fields: [
        { key: "nomor", label: tt("Nomor COO", "COO Number"), value: coo.nomor, lebar: "setengah" },
        { key: "tanggal", label: tt("Tanggal COO", "COO Date"), type: "date", value: coo.tanggal, lebar: "setengah" },
        ...(pakaiSkema
          ? [
              {
                key: "skema",
                label: tt("Jenis COO", "COO Type"),
                type: "select",
                value: skemaAwal,
                options: [{ value: "", label: tt("Pilih jenis COO…", "Select COO type…") }].concat(SKEMA_COO.map((s) => ({ value: s.kode, label: labelSkemaCoo(s.kode, true) }))),
                hint: terbaca
                  ? tt("Terbaca dari COO-nya. Jenis ini menentukan tarif bea masuk barangnya.", "Read from the COO. This type sets the import duty rate of its items.")
                  : skemaAwal
                    ? tt("Tidak terbaca dari COO-nya, jadi mengikuti negara asalnya. Periksa dulu sebelum dipasang.", "It could not be read from the COO, so it follows the country of origin. Check it before applying.")
                    : tt("Tidak terbaca dari COO-nya. Pilih jenisnya supaya tarif bea masuknya bisa dicari.", "It could not be read from the COO. Choose the type so the duty rate can be looked up."),
              },
            ]
          : []),
        {
          key: "barang",
          type: "checks",
          label: adaCocok ? tt("Pilih barangnya (yang cocok sudah dicentang)", "Choose the items (matching ones are ticked)") : tt("Dipasang ke barang", "Apply to items"),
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
        const h = cooPasangKeBarang(nomor, v.tanggal || "", v.barang.map(Number), v.skema || "");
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
      showToast(tt(`${f.name}: nomor COO tidak terbaca. Pakai PDF e-COO asli, bukan hasil scan.`, `${f.name}: the COO number could not be read. Use the original e-COO PDF, not a scan.`), "warning");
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
