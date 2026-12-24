"use strict";

/* ==================================================================
   TEMPEL BANYAK BARIS DARI EXCEL KE DAFTAR BARANG (tab Daftar Barang)

   Menyalin satu blok sel di Excel / Google Sheets lalu Ctrl+V di kotak
   barang mana pun: SATU BARIS EXCEL = SATU BARIS BARANG, mulai dari
   baris & kolom kotak yang ditempeli, ke bawah. Kolom Excel yang
   berikutnya mengisi kolom tabel berikutnya, menurut urutan kolom yang
   TERLIHAT di buku ini (kolom Export di Import -- dan sebaliknya --
   dilewati, seperti di layar). Baris barang yang kurang ditambahkan.

   Dulu seluruh blok masuk ke SATU kotak (baris-barisnya tersambung jadi
   satu teks). Kini:
     - tempelan BERTABEL -- ada Tab antarsel, atau clipboard membawa
       tabel HTML (Excel / Google Sheets) -- selalu dibagi per baris;
     - beberapa baris TANPA tabel (mis. teks dari PDF) di kotak Uraian
       dan kotak bertulisan panjang lain tetap masuk ke kotak itu, apa
       adanya -- di sana baris baru memang bagian dari uraiannya;
     - satu sel saja: tempelan biasa.

   Isiannya dibakukan seperti diketik: kolom CEISA & Satuan / Jenis
   Kemasan huruf besar, HS Code angka saja, kode negara dari nama
   negara, Jenis Barang & Kondisi menurut pilihannya, angka dibaca
   dengan pembaca angka berkas luar (parseLooseNumber: "1.234,5" Excel
   berbahasa Indonesia = 1234,5). Sel kosong mengosongkan isiannya.
   Hasilnya bisa diurungkan dari toast-nya.
================================================================== */

// Pengurai teks clipboard bergaya TSV Excel: sel bertanda kutip boleh berisi Tab / baris baru ("" = ")
function urakTempelanTabel(teks) {
  const s = String(teks == null ? "" : teks).replace(/\r\n?/g, "\n");
  const baris = [];
  let sel = "";
  let deret = [];
  let kutip = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (kutip) {
      if (c === '"' && s[i + 1] === '"') {
        sel += '"';
        i++;
      } else if (c === '"') kutip = false;
      else sel += c;
    } else if (c === '"' && sel === "") kutip = true;
    else if (c === "\t") {
      deret.push(sel);
      sel = "";
    } else if (c === "\n") {
      deret.push(sel);
      baris.push(deret);
      deret = [];
      sel = "";
    } else sel += c;
  }
  if (sel !== "" || deret.length) {
    deret.push(sel);
    baris.push(deret);
  }
  // Excel menutup salinannya dengan baris baru: baris kosong di ujung dibuang
  while (baris.length && baris[baris.length - 1].every((x) => !String(x).trim())) baris.pop();
  return baris;
}

const ANGKA_TEMPEL = new Set(["qty", "harga", "netto", "bruto"]);

/* Urutan kolom isian yang terlihat di buku aktif (urutan DOM baris tabel):
   HS Code, Tarif (Import), Kode Barang, Uraian, ..., Jenis Kemasan. */
function kolomTempelBarang(tr) {
  const ekspor = activeMode === "export";
  return [...tr.querySelectorAll("[data-f]")]
    .filter((el) => {
      const td = el.closest("td");
      if (!td || td.classList.contains("d-none")) return false;
      if (td.classList.contains("export-col") && !ekspor) return false;
      if (td.classList.contains("import-col") && ekspor) return false;
      return !el.disabled;
    })
    .map((el) => el.dataset.f);
}

// Satu sel tempelan -> isian barang, dibakukan seperti diketik. false = sel diabaikan.
function pasangSelTempel(it, f, nilai) {
  const v = String(nilai == null ? "" : nilai).trim();
  if (ANGKA_TEMPEL.has(f)) {
    it[f] = v === "" ? "" : parseLooseNumber(v);
    return true;
  }
  switch (f) {
    case "hsCode":
      it.hsCode = normalizeHsCodeInput(v);
      delete it._hsOtomatis;
      return true;
    case "tarifBm": {
      const n = v === "" ? null : typeof angkaTarifPersen === "function" ? angkaTarifPersen(v) : parseLooseNumber(v);
      if (v !== "" && n == null) return false;
      // Barang ber-COO: kotak Tarif berisi tarif preferensi COO-nya (tarif-hs.js) -- tempelan mengisinya
      const coo = typeof cooBarang === "function" ? cooBarang(it) : null;
      if (coo) {
        delete it._tarifPrefOtomatis;
        if (n == null) delete coo.tarif;
        else coo.tarif = n;
        return true;
      }
      delete it._tarifOtomatis;
      if (typeof pasangTarifBmBarang === "function") pasangTarifBmBarang(it, n);
      return true;
    }
    case "negaraAsal":
      it.negaraAsal = v ? kodeNegara(v) || v.toUpperCase() : "";
      it._negaraTangan = true; // ditempel sendiri: tidak lagi mengikuti negara tab Dokumen
      return true;
    case "jenisBarang": {
      if (!v) return false;
      const j = normalisasiJenisBarang(v);
      if (!JENIS_OPTIONS.includes(j)) return false; // jenis yang tidak dikenal tidak ditebak
      it.jenisBarang = j;
      it._jenisManual = true;
      delete it._jenisOtomatis;
      return true;
    }
    case "kondisiBarang": {
      const k = v ? kodeKondisiBarang(v) : "";
      if (v && !KONDISI_BARANG.some((x) => x[0] === k)) return false;
      it.kondisiBarang = k;
      return true;
    }
    default:
      it[f] = ISIAN_BARANG_KAPITAL.has(f) ? v.toUpperCase() : v;
      return true;
  }
}

/* Clipboard -> baris barang. idx = baris kotak yang ditempeli, f =
   kolomnya. Hasil: { baris, kolom, tambah } atau null (tempelan biasa). */
function tempelBarisBarang(teks, html, idx, f, opsi) {
  const o = opsi || {};
  const tabel = urakTempelanTabel(teks);
  if (!tabel.length) return null;
  const bertabel = /\t/.test(String(teks)) || /<table[\s>]/i.test(String(html || ""));
  const lebar = Math.max(...tabel.map((r) => r.length));
  if (tabel.length < 2 && lebar < 2) return null; // satu sel: tempelan biasa
  // Beberapa baris tanpa tabel di kotak bertulisan panjang (Uraian dst.): bagian isian itu sendiri
  if (!bertabel && o.kotakPanjang) return null;
  const tr = $(`#itemTableBody tr[data-idx="${idx}"]:not(.item-fac-row)`);
  const urutan = tr ? kolomTempelBarang(tr) : [f];
  const mulai = Math.max(0, urutan.indexOf(f));
  const kolom = urutan.slice(mulai, mulai + lebar);
  const sebelum = JSON.parse(JSON.stringify(draftItems));
  let tambah = 0;
  tabel.forEach((deret, r) => {
    const i = idx + r;
    while (draftItems.length <= i) {
      draftItems.push(newItem());
      tambah++;
    }
    kolom.forEach((k, c) => {
      if (c < deret.length) pasangSelTempel(draftItems[i], k, deret[c]);
    });
  });
  // HS Code otomatis dari Uraian / Tipe yang ditempel (hscode-lookup.js): yang HS-nya masih kosong
  if (typeof hsOtomatisBarang === "function" && typeof hsCodeRows !== "undefined" && hsCodeRows.length && (kolom.includes("namaBarang") || kolom.includes("tipe")) && !kolom.includes("hsCode")) {
    tabel.forEach((_, r) => hsOtomatisBarang(draftItems[idx + r]));
  }
  if (typeof jenisIkutHs === "function") tabel.forEach((_, r) => jenisIkutHs(draftItems[idx + r], true));
  if (typeof tanpaTawaranSamakan === "function") tanpaTawaranSamakan(renderItemTable);
  else renderItemTable();
  // Sel yang terisi berkedip sebentar (gaya "samakan")
  tabel.forEach((_, r) => {
    kolom.forEach((k) => {
      const el = $(`#itemTableBody tr[data-idx="${idx + r}"]:not(.item-fac-row) [data-f="${k}"]`);
      if (el) el.classList.add("is-disamakan");
    });
  });
  const n = tabel.length;
  const labelKolom = kolom.length === 1 ? labelKolomTempel(kolom[0]) : tt(`${kolom.length} kolom`, `${kolom.length} columns`);
  showToast(
    tt(
      `${n} baris ditempel ke ${labelKolom}, baris ${idx + 1}–${idx + n}${tambah ? `, ${tambah} barang baru ditambahkan` : ""}.`,
      `${n} row(s) pasted into ${labelKolom}, rows ${idx + 1}–${idx + n}${tambah ? `, ${tambah} new item${tambah === 1 ? "" : "s"} added` : ""}.`,
    ),
    "success",
    {
      aksi: {
        label: tt("Urungkan", "Undo"),
        onClick: () => {
          draftItems.splice(0, draftItems.length, ...sebelum);
          renderItemTable();
          showToast(tt("Tempelan diurungkan.", "Paste undone."), "info");
        },
      },
    },
  );
  return { baris: n, kolom, tambah };
}

function labelKolomTempel(f) {
  const kol = typeof SAMAKAN_KOLOM !== "undefined" && SAMAKAN_KOLOM[f];
  if (kol && typeof kol.label === "function") return kol.label();
  return f === "tarifBm" ? tt("Tarif", "Tariff") : f;
}

const itemTableBodyTempelEl = $("#itemTableBody");
if (itemTableBodyTempelEl) {
  itemTableBodyTempelEl.addEventListener("paste", (e) => {
    const el = e.target && e.target.closest ? e.target.closest("[data-f]") : null;
    const tr = el && el.closest("tr[data-idx]");
    if (!el || !tr || el.readOnly || !e.clipboardData) return;
    const teks = e.clipboardData.getData("text/plain");
    const html = e.clipboardData.getData("text/html");
    const hasil = tempelBarisBarang(teks, html, Number(tr.dataset.idx), el.dataset.f, { kotakPanjang: el.tagName === "TEXTAREA" });
    if (hasil) e.preventDefault();
  });
}
