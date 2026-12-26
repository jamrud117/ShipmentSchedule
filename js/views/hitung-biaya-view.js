"use strict";

/* ==================================================================
   TAB HITUNG BIAYA (#/banding/biaya) -- di samping Banding Quotation

   Kirimannya diisi di atas, biaya per posnya langsung muncul di bawah.
   Hitungannya di features/hitung-biaya.js.

   - Angka ABU-ABU di kotak = terisi sendiri: harga acuan dari invoice,
     minimum yang lazim, kurs pajak. Mengetik menggantinya, mengosongkan
     mengembalikannya.
   - Centang tiap baris mengikuti terms-nya dan bisa diubah. Biaya yang
     dibayar pihak lain disebut di bawah tahapnya, bisa ditambahkan.
   - Selagi mengetik hanya sel hitungannya yang ditulis ulang
     ([data-hb-isi]); tabelnya baru digambar ulang bila susunannya berganti.
   - Isiannya tersimpan di peramban selama tab-nya terbuka, tidak ke
     database. Salinan & Excel-nya selalu berbahasa Inggris: untuk dikirim.
================================================================== */

const HB_SIMPAN = "exim.hitung-biaya";
const HB_NAMA_TAHAP = {
  import: { asal: (n) => tt(`Negara Asal: ${n}`, `Origin: ${n}`), angkut: () => tt("Angkutan Internasional", "International Transport"), tujuan: () => tt("Tujuan: Indonesia", "Destination: Indonesia") },
  export: { asal: () => tt("Negara Asal: Indonesia", "Origin: Indonesia"), angkut: () => tt("Angkutan Internasional", "International Transport"), tujuan: (n) => tt(`Tujuan: ${n}`, `Destination: ${n}`) },
};

const hbAwal = () => JSON.parse(JSON.stringify(HB_ISIAN_AWAL));
let hbIsian = (() => {
  try {
    return Object.assign(hbAwal(), JSON.parse(sessionStorage.getItem(HB_SIMPAN) || "{}"));
  } catch (e) {
    return hbAwal();
  }
})();
let hbHasil = null;
let hbSusunan = {}; // susunan tabel & kotak kurs yang sedang tampil

const hbEl = (id) => document.getElementById(id);
const hbBaris = (id) => [...hbEl("hbTabel").querySelectorAll("[data-hb-pos]")].find((tr) => tr.dataset.hbPos === id);
const hbPos = (id) => {
  const kunci = hbKunci(hbIsian);
  const milik = (hbIsian.pos[kunci] = hbIsian.pos[kunci] || {});
  return id ? (milik[id] = milik[id] || {}) : milik;
};
const hbTambahan = () => (hbIsian.tambahan[hbKunci(hbIsian)] = hbIsian.tambahan[hbKunci(hbIsian)] || []);

/* Kurs pajak: sheet KURS -- yang diisikan tombol Sync form jadwal --, atau
   NDPBM jadwal terbaru (USD) bila sheet-nya tidak terbaca. */
function hbKursPajak(mata) {
  const r = kursCari(mata);
  return r ? r.perSatuan : bqHal.konteks ? bqHal.konteks.kurs(mata, todayISO()) : 0;
}

/* ---------------- tulisan ---------------- */

const hbAngka = (n, desimal = 3) => angkaLokal(n, "en-US", { maximumFractionDigits: desimal });
const hbUang = (n, mata = "IDR") => (mata === "IDR" ? `Rp ${hbAngka(n, 0)}` : `${mata} ${angkaLokal(n, "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`);
// "China", bukan "Tiongkok": sebutan di invoice & COO-nya
const hbNamaNegara = (kode) => (kode === "CN" ? "China" : namaNegara(kode) || kode);
const hbNegaraPihak = () => hbNamaNegara(hbIsian.negara);
const hbNamaPajak = (id) => ({ bm: tt("Bea Masuk (BM)", "Import Duty (BM)"), ppn: tt("PPN Impor", "Import VAT (PPN)"), pph: tt("PPh 22 Impor", "Import Income Tax (PPh 22)"), jasa: tt("PPN Jasa Forwarder", "VAT on Forwarder Services") })[id];
const hbHariTeks = (n) => tt(`${hbAngka(n)} hari`, `${hbAngka(n)} day(s)`);

// "350 kg", "1 CBM (minimum)", "2 × 40'", + " × 2 hari"; "" = per kiriman
function hbTeksBanyak(x) {
  const [dasar, harian] = x.satuan.split("|");
  const o = hbHasil.c.o;
  const banyak = { kg: `${hbAngka(x.banyak)} kg`, wm: o.kg / 1000 > o.cbm && !x.kena ? `${hbAngka(x.banyak)} ton` : `${hbAngka(x.banyak)} CBM`, kontainer: `${hbAngka(x.banyak)} × ${o.peti}'` }[dasar];
  return banyak ? banyak + (x.kena ? " (minimum)" : "") + (harian ? ` × ${hbHariTeks(x.hari)}` : "") : "";
}
// Dari mana jumlahnya: "350 kg × USD 3.20 × 16,800"
function hbTeksHitung(x) {
  const kurs = x.mata === "IDR" ? "" : hbAngka(hbHasil.c.kursForwarder(x.mata), 2);
  if (x.kenaUang) return ["minimum " + hbUang(x.minimum, x.mata), kurs].filter(Boolean).join(" × ");
  if (x.satuan.endsWith("%")) return `${hbAngka(x.tarif)}% × ${hbUang(x.dasar)}`;
  const banyak = hbTeksBanyak(x);
  return banyak || kurs ? [banyak, hbUang(x.tarif, x.mata), kurs].filter(Boolean).join(" × ") : "";
}
function hbSatuanTeks(satuan) {
  const persen = { "freight%": tt("% dari freight", "% of freight"), "nilai%": "% CIF + 10%", "cif%": tt("% dari CIF", "% of CIF") }[satuan];
  if (persen) return persen;
  if (satuan.startsWith(BQ_TRUK)) return `${tt("rit", "trip")} ${satuan.slice(BQ_TRUK.length)}`;
  const teks = bqDasarTeks(satuan).replace(" (W/M)", "");
  return satuan.endsWith("|hari") ? teks.replace(/^per /, "") : teks; // "kontainer per hari"
}

/* Keterangan di bawah nama posnya: harga acuannya, atau apa yang perlu diisi.
   Hasil { teks, awas } */
function hbKet(x) {
  if (!x.ikut) return { teks: x.jarang ? tt("Tidak ada di invoice acuan", "Not on the reference invoices") : tt("Tidak dihitung", "Not counted") };
  const dasar = x.satuan.split("|")[0];
  if ((dasar === "kg" || dasar === "wm") && !x.banyak) return { teks: tt("Isi berat atau volumenya dulu", "Enter the weight or volume first"), awas: true };
  if (x.satuan.endsWith("|hari") && !x.hari) return { teks: tt("Masih dalam hari gratis", "Still within the free days") };
  const a = x.acuan;
  if (!a) return x.diketik ? { teks: "" } : { teks: tt("Isi tarifnya", "Enter the rate"), awas: true };
  const sumber = a.resmi || tt(`${a.n} kiriman`, `${a.n} shipment(s)`) + (a.negara ? `, ${hbNegaraPihak()}` : "");
  const harga = x.satuan.endsWith("%") ? `${hbAngka(a.nilai)}%` : hbUang(a.nilai, x.mata);
  return { teks: x.diketik ? tt(`Acuan ${harga} (${sumber})`, `Reference ${harga} (${sumber})`) : tt(`Acuan dari ${sumber}`, `Reference from ${sumber}`) };
}
function hbKetPajak(x) {
  if (!x.ikut) return { teks: tt("Tidak dihitung", "Not counted") };
  if (x.id === "ppn") return { teks: "12% × 11/12" };
  if (x.id === "pph") return { teks: tt("2.5% dengan API, 7.5% tanpa API", "2.5% with an API, 7.5% without") };
  if (x.id === "jasa") return { teks: tt("Dari semua biaya di atas, tanpa asuransi", "On all costs above, except insurance") };
  const { asal, umum } = x.asalBm;
  const coo = hbIsian.coo ? labelSkemaCoo(hbIsian.coo) : "";
  if (coo && x.asalBm.coo == null) return { teks: tt(`Tarif ${coo} untuk HS ini belum tercatat`, `The ${coo} rate for this HS is not recorded yet`), awas: true };
  if (x.diketik) return { teks: umum == null ? "" : tt(`BM umum HS ini ${fmtTarif(umum)}`, `The general duty of this HS is ${fmtTarif(umum)}`) };
  if (asal === "bawaan") return { teks: hbIsian.hs.trim() ? tt("BM HS ini belum tercatat, jadi memakai 5%", "The duty of this HS is not recorded yet, so 5% is used") : tt("HS Code belum diisi, jadi memakai 5%", "No HS Code yet, so 5% is used"), awas: true };
  return { teks: asal === "coo" ? tt(`Dengan ${coo}, dari ${umum == null ? "?" : fmtTarif(umum)}`, `With ${coo}, down from ${umum == null ? "?" : fmtTarif(umum)}`) : tt("Tarif umum HS ini", "The general rate of this HS") };
}

/* Yang membuat hitungannya kira-kira, disebut di bawah tabelnya */
function hbCatatan(h) {
  const { u, kursPajak } = h.c;
  const kira = (h.pabean && h.pabean.kira) || {};
  const pajak = h.pajak.some((x) => x.ikut && x.id !== "jasa");
  return [
    !h.total.barang && (pajak || h.baris.some((x) => x.ikut && /^(?:nilai|cif)%$/.test(x.satuan))) ? tt("Isi Nilai Barang supaya asuransi dan pajaknya bisa dihitung.", "Enter the Goods Value so that insurance and taxes can be worked out.") : "",
    h.mata.concat(u.mata).some((m) => m !== "IDR" && !kursPajak(m)) ? tt("Kurs pajak belum terbaca. Isi kursnya di atas.", "The customs rate could not be read. Enter it above.") : "",
    pajak && h.total.barang && kira.angkut ? tt(`Tarif freight belum diisi, jadi nilai pabeannya memakai ongkos angkut ${kira.angkut}% dari harga barang (PMK 144/2022).`, `The freight rate is empty, so the customs value uses freight at ${kira.angkut}% of the goods value (PMK 144/2022).`) : "",
    pajak && h.total.barang && kira.tanpaAngkut ? tt("Tarif freight belum diisi, jadi nilai pabean dan pajaknya masih terlalu kecil.", "The freight rate is empty, so the customs value and taxes are still too low.") : "",
    pajak && h.total.barang && kira.asuransi ? tt(`Premi asuransi belum diisi, jadi nilai pabeannya memakai asuransi ${kira.asuransi}% (PMK 144/2022).`, `The insurance premium is empty, so the customs value uses insurance at ${kira.asuransi}% (PMK 144/2022).`) : "",
  ].filter(Boolean);
}

/* ---------------- menggambar: isian ---------------- */

const hbTampil = (v) => (adalahRumus(v) ? String(v) : formatNumberTyping(v));

// Negara yang paling sering di invoice-invoicenya dulu, lalu semuanya menurut abjad
function hbOpsiNegara(kini) {
  const n = new Map([["CN", 0], ["KR", 0], ["JP", 0]]);
  bqHal.seluruh.forEach((k) => k.negara && k.negara !== "ID" && n.set(k.negara, (n.get(k.negara) || 0) + 1));
  const sering = [...n].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k);
  const semua = DAFTAR_NEGARA.map((x) => x[0]).filter((k) => k !== "ID" && !sering.includes(k)).sort((a, b) => hbNamaNegara(a).localeCompare(hbNamaNegara(b)));
  const grup = (label, daftar) => `<optgroup label="${escapeAttr(label)}">${bqOpsi(kini, daftar.map((k) => [k, hbNamaNegara(k)]))}</optgroup>`;
  return grup(tt("Paling sering", "Most used"), sering) + grup(tt("Negara lain", "Other countries"), semua);
}
function hbOpsiCoo() {
  return [["", tt("Tanpa COO", "No COO")]].concat(skemaCooNegara(hbIsian.negara).map((kode) => {
    const r = tarifPrefUntuk(hbIsian.hs, kode);
    return [kode, labelSkemaCoo(kode) + (r && r.tarif != null ? ` (${tt("BM", "Duty")} ${fmtTarif(r.tarif)})` : "")];
  }));
}
function hbOpsiVendor() {
  const u = Object.assign({}, hbIsian, { vendor: "" });
  const n = new Map();
  hbRiwayat(u, hbUkuran(u), bqHal.semua).forEach((k) => n.set(k.vendorKunci, { nama: k.vendor, n: ((n.get(k.vendorKunci) || {}).n || 0) + 1 }));
  return [["", tt("Nilai tengah", "Median")]].concat([...n].sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k, `${v.nama} (${v.n})`]), [["-", tt("Tanpa acuan", "No reference")]]);
}

function hbGambarIsian() {
  const u = hbIsian;
  const opsi = {
    hbModa: bqOpsi(u.moda, Object.entries(HB_MODA).map(([k, m]) => [k, tt(...m.nama)])),
    hbNegara: hbOpsiNegara(u.negara),
    hbTerms: bqOpsi(u.terms, BQ_TERMS.map((x) => [x, x])),
    hbMata: bqOpsi(u.mata, HB_MATA.map((x) => [x, x])),
    hbCoo: bqOpsi(u.coo, hbOpsiCoo()),
    hbVendor: bqOpsi(u.vendor, hbOpsiVendor()),
  };
  Object.entries(opsi).forEach(([id, html]) => (hbEl(id).innerHTML = html));
  // Pilihan yang sudah tidak ada (COO negara lain, vendor moda lain): kembali ke yang pertama
  ["hbCoo", "hbVendor"].forEach((id) => (u[hbEl(id).dataset.hb] = hbEl(id).value));
  hbEl("hbIsian").querySelectorAll("[data-hb]").forEach((el) => {
    if (el !== document.activeElement || el.tagName === "SELECT") el.value = el.dataset.num === undefined ? u[el.dataset.hb] : hbTampil(u[el.dataset.hb]);
  });
  const tampil = { import: u.arah === "import", fcl: u.moda === "fcl", ukuran: u.moda !== "fcl", storage: u.moda !== "kurir" };
  hbEl("hbIsian").querySelectorAll("[data-hb-hanya]").forEach((el) => (el.hidden = !tampil[el.dataset.hbHanya]));
  hbEl("hbNegaraLabel").textContent = u.arah === "import" ? tt("Negara Pemasok", "Supplier's Country") : tt("Negara Pembeli", "Buyer's Country");
  const saran = (nilai, label) => hsCodeRows.map((r) => `<option value="${escapeAttr(r[nilai] || "")}">${escapeHtml(r[label] || "")}</option>`).join("");
  hbEl("hbBarangList").innerHTML = saran("item_name", "hs_code");
  hbEl("hbHsList").innerHTML = saran("hs_code", "item_name");
  hbGambarKemasan();
}

function hbGambarKemasan() {
  const el = hbEl("hbKemasan");
  const daftar = hbIsian.kemasan;
  const fcl = hbIsian.moda === "fcl"; // tarifnya per kontainer: volumenya tidak dipakai
  el.hidden = fcl || !daftar.length;
  hbEl("btnHbKemasan").hidden = fcl || daftar.length > 0;
  const kolom = [["n", tt("Jumlah", "Quantity")], ["p", tt("Panjang (cm)", "Length (cm)")], ["l", tt("Lebar (cm)", "Width (cm)")], ["t", tt("Tinggi (cm)", "Height (cm)")], ["kg", tt("Berat per Kemasan (kg)", "Weight per Package (kg)")]];
  el.innerHTML = !daftar.length ? "" : `<table class="hb-kemasan-tabel"><thead><tr>${kolom.map(([, n]) => `<th>${escapeHtml(n)}</th>`).join("")}<th></th></tr></thead>
    <tbody>${daftar.map((k, i) => `<tr data-hb-kemasan="${i}">${kolom.map(([f, n]) => `<td data-label="${escapeAttr(n)}"><input type="text" class="form-control" data-hb-k="${f}" data-num inputmode="decimal" autocomplete="off" value="${escapeAttr(hbTampil(k[f] || ""))}"${f === "n" ? ' placeholder="1"' : ""} aria-label="${escapeAttr(n)}"></td>`).join("")}
      <td><button type="button" class="rm-row" data-hb-hapus-kemasan title="${escapeAttr(tt("Hapus baris ini", "Remove this row"))}" aria-label="${escapeAttr(tt("Hapus baris ini", "Remove this row"))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button></td></tr>`).join("")}</tbody></table>
    <button type="button" class="btn-quiet" data-hb-tambah-kemasan><i class="bi bi-plus-lg" aria-hidden="true"></i> ${escapeHtml(tt("Tambah Ukuran", "Add Size"))}</button>`;
}
// Jumlahnya langsung mengisi Berat & Volume; yang diketik sendiri sesudahnya tetap
function hbHitungKemasan() {
  const j = hbJumlahKemasan(hbIsian.kemasan);
  if (!j) return;
  if (j.kg) hbIsian.kg = String(Math.round(j.kg * 100) / 100);
  if (j.cbm) hbIsian.cbm = j.cbm.toFixed(3);
  ["hbKg", "hbCbm"].forEach((id) => (hbEl(id).value = hbTampil(hbIsian[hbEl(id).dataset.hb])));
}

/* ---------------- menggambar: hasil ---------------- */

// Kotak kursnya: [jenis, mata uang]. Kurs pajak: harga barang & biaya yang ikut nilai pabean
function hbDaftarKurs(h) {
  const pajak = h.pabean ? [...new Set([hbIsian.mata].concat(h.baris.filter((x) => x.ikut && x.pos.tahap !== "tujuan").map((x) => x.mata)))].filter((m) => m !== "IDR") : [];
  return h.mata.map((m) => ["kursForwarder", m]).concat(pajak.map((m) => ["kursPajak", m]));
}
const hbKursHtml = (daftar) => daftar.map(([jenis, m]) => `<div class="bq-isian"><label class="form-label" for="hb-${jenis}-${m}">${escapeHtml(jenis === "kursPajak" ? tt("Kurs Pajak", "Customs Rate") : tt("Kurs Forwarder", "Forwarder Rate"))} ${m}</label><input type="text" class="form-control" id="hb-${jenis}-${m}" data-hb-kurs="${jenis}" data-mata="${m}" data-num inputmode="decimal" autocomplete="off" value="${escapeAttr(hbTampil(hbIsian[jenis][m] || ""))}"></div>`).join("");
// Dari mana kurs pajaknya: "Kurs pajak dari sheet KURS, 35 menit lalu"
function hbAsalKurs() {
  if (kursAdaData()) return tt(`Kurs pajak dari sheet KURS, ${kursUmurTeks()}`, `Customs rate from the KURS sheet, ${kursUmurTeks()}`);
  return hbKursPajak("USD") ? tt("Kurs pajak dari NDPBM jadwal terbaru", "Customs rate from the latest schedule's NDPBM") : "";
}

function hbBarisHtml(x) {
  const id = escapeAttr(x.id);
  const nama = x.pos.sendiri ? "" : hbNama(x.pos);
  const f = (k, tambahan) => `data-hb-f="${k}" aria-label="${escapeAttr(`${{ satuan: tt("Satuan", "Unit"), mata: tt("Mata uang", "Currency"), tarif: tt("Tarif", "Rate"), minimum: tt("Minimum", "Minimum"), jenisMinimum: tt("Satuan minimum", "Minimum unit") }[k]} ${nama}`.trim())}" ${tambahan || ""}`;
  const persen = x.satuan.endsWith("%");
  const mata = `<select class="form-select" ${f("mata")}>${bqOpsi(x.mata, HB_MATA.map((m) => [m, m]))}</select>`;
  const angka = (k, nilai) => `<input type="text" class="form-control" ${f(k, 'data-num inputmode="decimal" autocomplete="off"')} value="${escapeAttr(hbTampil(nilai || ""))}">`;
  const b = hbPos()[x.id] || {};
  const minimum = {
    banyak: () => `<div class="hb-gabung">${angka("minimum", b.minimum)}<select class="form-select" ${f("jenisMinimum")}>${bqOpsi("banyak", [["banyak", x.satuan === "wm" ? "CBM" : "kg"], ["uang", x.mata]])}</select></div>`,
    uang: () => `<div class="hb-gabung">${angka("minimum", b.minimum)}${persen ? mata : `<select class="form-select" ${f("jenisMinimum")}>${bqOpsi("uang", [["banyak", x.satuan === "wm" ? "CBM" : "kg"], ["uang", x.mata]])}</select>`}</div>`,
    hari: () => `<div class="hb-gabung">${angka("minimum", b.minimum)}<span class="hb-akhir">${escapeHtml(tt("hari gratis", "free days"))}</span></div>`,
    "": () => "",
  }[x.jenisMinimum]();
  return `<tr class="hb-pos" data-hb-pos="${id}">
    <td class="hb-ikut"><input type="checkbox" class="form-check-input" data-hb-f="ikut" id="hbI-${id}" aria-label="${escapeAttr(tt(`Hitung ${nama}`, `Count ${nama}`))}"></td>
    <th scope="row" class="hb-nama">${x.pos.sendiri ? `<input type="text" class="form-control" data-hb-nama value="${escapeAttr(x.pos.nama[0])}" placeholder="${escapeAttr(tt("Nama biaya", "Cost name"))}" aria-label="${escapeAttr(tt("Nama biaya", "Cost name"))}">` : `<label for="hbI-${id}">${escapeHtml(nama)}</label>`}<small data-hb-isi="ket:${id}"></small></th>
    <td data-label="${escapeAttr(tt("Satuan", "Unit"))}"><select class="form-select" ${f("satuan")}>${bqOpsi(x.satuan, x.pilihan.map((s) => [s, hbSatuanTeks(s)]))}</select></td>
    <td data-label="${escapeAttr(tt("Tarif", "Rate"))}"><div class="hb-gabung">${persen ? `${angka("tarif", b.tarif)}<span class="hb-akhir">%</span>` : mata + angka("tarif", b.tarif)}</div></td>
    <td data-label="${escapeAttr(tt("Minimum", "Minimum"))}"${minimum ? "" : ' class="is-kosong"'}>${minimum}</td>
    <td class="hb-jumlah" data-label="${escapeAttr(tt("Jumlah", "Amount"))}"><b data-hb-isi="rp:${id}"></b><small data-hb-isi="hitung:${id}"></small></td>
    <td class="hb-aksi">${x.pos.sendiri ? `<button type="button" class="rm-row" data-hb-hapus title="${escapeAttr(tt("Hapus biaya ini", "Remove this cost"))}" aria-label="${escapeAttr(tt("Hapus biaya ini", "Remove this cost"))}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>` : ""}</td>
  </tr>`;
}

function hbTabelHtml(h) {
  const u = hbIsian;
  const kepala = (id, nama) => `<tr class="hb-tahap"><th scope="rowgroup" colspan="5">${escapeHtml(nama)}</th><td class="hb-jumlah"><b data-hb-isi="tahap:${id}"></b></td><td class="hb-aksi"></td></tr>`;
  // Biaya yang dibayar pihak lain menurut terms-nya: disebut namanya, satu klik untuk ikut menghitungnya
  const pihak = u.arah === "import" ? tt("penjual", "seller") : tt("pembeli", "buyer");
  const kaki = (tahap) => `<tr class="hb-lain"><td></td><td colspan="6"><div class="hb-lain-isi">${tahap.lain.length ? `<span>${escapeHtml(tt(`Dibayar ${pihak} pada terms ${u.terms}:`, `Paid by the ${pihak} under ${u.terms}:`))}</span>${tahap.lain.map((p) => `<button type="button" class="hb-cip" data-hb-sertakan="${escapeAttr(p.id)}" title="${escapeAttr(tt("Ikut dihitung", "Count this too"))}"><i class="bi bi-plus" aria-hidden="true"></i>${escapeHtml(hbNama(p))}</button>`).join("")}` : ""}<button type="button" class="hb-cip is-baru" data-hb-tambah="${tahap.id}"><i class="bi bi-plus" aria-hidden="true"></i>${escapeHtml(tt("Biaya Lain", "Other Cost"))}</button></div></td></tr>`;
  const pajak = (x) => `<tr class="hb-pos" data-hb-pos="${x.id}">
    <td class="hb-ikut"><input type="checkbox" class="form-check-input" data-hb-f="ikut" id="hbI-${x.id}" aria-label="${escapeAttr(tt(`Hitung ${hbNamaPajak(x.id)}`, `Count ${hbNamaPajak(x.id)}`))}"></td>
    <th scope="row" class="hb-nama"><label for="hbI-${x.id}">${escapeHtml(hbNamaPajak(x.id))}</label><small data-hb-isi="ket:${x.id}"></small></th>
    <td class="hb-dasar" data-label="${escapeAttr(tt("Satuan", "Unit"))}">${escapeHtml({ bm: tt("% dari nilai pabean", "% of customs value"), ppn: tt("% dari nilai impor", "% of import value"), pph: tt("% dari nilai impor", "% of import value"), jasa: tt("% dari biaya", "% of costs") }[x.id])}</td>
    <td data-label="${escapeAttr(tt("Tarif", "Rate"))}"><div class="hb-gabung"><input type="text" class="form-control" data-hb-f="tarif" data-num inputmode="decimal" autocomplete="off" value="${escapeAttr(x.id === "ppn" ? hbAngka(x.tarif) : hbTampil((hbPos()[x.id] || {}).tarif || ""))}"${x.id === "ppn" ? " readonly" : ""} aria-label="${escapeAttr(`${tt("Tarif", "Rate")} ${hbNamaPajak(x.id)}`)}"><span class="hb-akhir">%</span></div></td>
    <td class="is-kosong"></td>
    <td class="hb-jumlah" data-label="${escapeAttr(tt("Jumlah", "Amount"))}"><b data-hb-isi="rp:${x.id}"></b><small data-hb-isi="hitung:${x.id}"></small></td>
    <td class="hb-aksi"></td>
  </tr>`;
  return `<thead><tr><th class="hb-ikut"><span class="visually-hidden">${escapeHtml(tt("Ikut dihitung", "Included"))}</span></th><th class="hb-nama">${escapeHtml(tt("Biaya", "Cost"))}</th><th>${escapeHtml(tt("Satuan", "Unit"))}</th><th>${escapeHtml(tt("Tarif", "Rate"))}</th><th>${escapeHtml(tt("Minimum", "Minimum"))}</th><th class="hb-jumlah">${escapeHtml(tt("Jumlah (Rp)", "Amount (Rp)"))}</th><th class="hb-aksi"><span class="visually-hidden">${escapeHtml(tt("Aksi", "Actions"))}</span></th></tr></thead>
    ${h.tahap.map((tahap) => `<tbody>${kepala(tahap.id, HB_NAMA_TAHAP[u.arah][tahap.id](hbNegaraPihak()))}${tahap.baris.map(hbBarisHtml).join("")}${kaki(tahap)}</tbody>`).join("")}
    <tbody>${kepala("pajak", h.pabean ? tt("Bea & Pajak Impor", "Import Duty & Taxes") : tt("Pajak", "Tax"))}
      ${h.pabean ? `<tr class="hb-pabean"><td></td><th scope="row" class="hb-nama" colspan="4">${escapeHtml(tt("Nilai Pabean (CIF)", "Customs Value (CIF)"))}<small data-hb-isi="pabean"></small></th><td class="hb-jumlah"><b data-hb-isi="cif"></b></td><td class="hb-aksi"></td></tr>` : ""}
      ${h.pajak.map(pajak).join("")}</tbody>
    <tfoot><tr class="hb-total"><td></td><th scope="row" class="hb-nama" colspan="4">${escapeHtml(tt("Total Biaya", "Total Cost"))}</th><td class="hb-jumlah"><b data-hb-isi="total"></b><small data-hb-isi="totalUsd"></small></td><td class="hb-aksi"></td></tr></tfoot>`;
}

// Isi semua sel hitungan: kunci [data-hb-isi] -> teks, atau { teks, awas }
function hbIsiSel(h) {
  const { total, pabean, c } = h;
  const isi = { "tahap:pajak": hbAngka(total.pajak, 0), total: hbAngka(total.semua, 0), totalUsd: c.kursForwarder("USD") ? `≈ ${hbUangUsd(total.semua)}` : "" };
  const baris = (x, ket, hitung) => Object.assign(isi, { [`ket:${x.id}`]: ket, [`rp:${x.id}`]: x.idr || x.ikut ? hbAngka(x.idr, 0) : "", [`hitung:${x.id}`]: x.idr ? hitung : "" });
  h.tahap.forEach((tahap) => (isi[`tahap:${tahap.id}`] = hbAngka(tahap.idr, 0)));
  h.baris.forEach((x) => baris(x, hbKet(x), hbTeksHitung(x)));
  h.pajak.forEach((x) => baris(x, hbKetPajak(x), `${hbAngka(x.tarif)}% × ${hbUang(x.dasar)}`));
  if (pabean) Object.assign(isi, { cif: hbAngka(pabean.cif, 0), pabean: hbTeksPabean(pabean) });
  return isi;
}
const hbUangUsd = (rp) => `USD ${angkaLokal(rp / hbHasil.c.kursForwarder("USD"), "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const hbUtuh = (teks) => teks.replace(/ /g, "\u00a0"); // nama & angkanya tidak terpisah baris
const hbTeksPabean = (p) => [[tt("Barang", "Goods"), p.barang], [tt("angkutan", "transport"), p.angkut], [tt("asuransi", "insurance"), p.asuransi]].filter(([, n]) => n).map(([nama, n]) => hbUtuh(`${nama} ${hbUang(n)}`)).join(" + ");

function hbKartuHtml(h) {
  const { total, tagih, pajak } = h;
  const kartu = (judul, isi, ket) => `<div class="bq-kartu"><span class="bq-kartu-judul">${escapeHtml(judul)}</span><span class="bq-kartu-isi">${escapeHtml(isi)}</span><span class="bq-kartu-ket">${escapeHtml(ket)}</span></div>`;
  const per = { kg: tt("per kg", "per kg"), wm: tt("per CBM", "per CBM"), kontainer: tt("per kontainer", "per container") }[tagih.dasar];
  const isiPajak = pajak.filter((x) => x.ikut && x.idr).map((x) => hbUtuh(`${{ bm: "BM", ppn: "PPN", pph: "PPh 22", jasa: tt("PPN jasa", "Service VAT") }[x.id]} ${hbAngka(x.idr, 0)}`)).join(" + ");
  return [
    kartu(tt("Total Biaya", "Total Cost"), hbUang(total.semua), hbHasil.c.kursForwarder("USD") ? `≈ ${hbUangUsd(total.semua)}` : ""),
    kartu(tt("Biaya Pengiriman", "Shipping Cost"), hbUang(total.biaya), tagih.q && total.biaya ? `${hbUang(total.biaya / tagih.q)} ${per}` : ""),
    kartu(h.pabean ? tt("Bea & Pajak", "Duty & Taxes") : tt("Pajak", "Tax"), hbUang(total.pajak), isiPajak),
    kartu(tt("Dibanding Nilai Barang", "Against the Goods Value"), total.barang ? `${hbAngka((total.semua / total.barang) * 100, 1)}%` : "—", !total.barang ? tt("Nilai barangnya belum diisi", "The goods value is empty")
      : h.pabean ? tt(`Barang + biaya = ${hbUang(total.barang + total.semua)}`, `Goods + costs = ${hbUang(total.barang + total.semua)}`)
        : tt(`Nilai barang − biaya = ${hbUang(total.barang - total.semua)}`, `Goods value − costs = ${hbUang(total.barang - total.semua)}`)),
  ].join("");
}

/* Setiap perubahan isian: hitung ulang, lalu tulis sel-selnya. Tabel & kotak
   kursnya hanya digambar ulang bila susunannya berganti. */
function hbGambarHasil() {
  const h = (hbHasil = hbHitung(hbIsian, { kiriman: bqHal.semua, kursPajak: hbKursPajak }));
  const kurs = hbDaftarKurs(h);
  const gambar = (id, susunan, html) => {
    const kunci = JSON.stringify([activeLang, susunan]);
    if (hbSusunan[id] === kunci) return;
    hbSusunan[id] = kunci;
    hbEl(id).innerHTML = html();
  };
  gambar("hbKurs", kurs, () => hbKursHtml(kurs));
  gambar("hbTabel", [hbIsian.arah, hbIsian.negara, hbIsian.terms, h.baris.map((x) => [x.id, x.satuan, x.mata, x.jenisMinimum]), h.tahap.map((tahap) => tahap.lain.map((p) => p.id))], () => hbTabelHtml(h));
  h.baris.concat(h.pajak).forEach((x) => {
    const tr = hbBaris(x.id);
    tr.classList.toggle("is-mati", !x.ikut);
    tr.querySelector('[data-hb-f="ikut"]').checked = x.ikut;
  });
  const isi = hbIsiSel(h);
  hbEl("hbTabel").querySelectorAll("[data-hb-isi]").forEach((el) => {
    const nilai = isi[el.dataset.hbIsi];
    el.textContent = nilai && nilai.teks !== undefined ? nilai.teks : nilai || "";
    el.classList.toggle("is-awas", !!(nilai && nilai.awas));
  });
  // Yang terisi sendiri: petunjuk abu-abu di kotak yang belum diketik
  const petunjuk = (id, f, teks) => {
    const el = hbBaris(id).querySelector(`[data-hb-f="${f}"]`);
    if (el) el.placeholder = teks;
  };
  h.baris.forEach((x) => {
    petunjuk(x.id, "tarif", x.acuan ? hbAngka(x.acuan.nilai) : "");
    const bawaan = x.jenisMinimum === "uang" ? 0 : hbMinimumBawaan(x.pos, x.satuan, hbIsian);
    petunjuk(x.id, "minimum", bawaan || x.jenisMinimum === "hari" ? hbAngka(bawaan) : "");
  });
  h.pajak.forEach((x) => petunjuk(x.id, "tarif", hbAngka(x.bawaan)));
  hbEl("hbKurs").querySelectorAll("[data-hb-kurs]").forEach((el) => {
    const n = el.dataset.hbKurs === "kursPajak" ? hbKursPajak(el.dataset.mata) : h.c.kursPajak(el.dataset.mata);
    el.placeholder = n ? hbAngka(n, 2) : "";
  });
  const { tagih } = h;
  const satuan = { kg: "kg", wm: "CBM", kontainer: tt("kontainer", "container(s)") }[tagih.dasar];
  hbEl("hbTagih").textContent = !tagih.q || tagih.dasar === "kontainer" ? "" : tt(`Ditagih ${hbAngka(tagih.q)} ${satuan}`, `Charged on ${hbAngka(tagih.q)} ${satuan}`) + (tagih.volume ? tt(" (berat volume)", " (volume weight)") : tagih.dasar === "wm" && h.c.o.kg / 1000 > h.c.o.cbm ? tt(" (dari beratnya)", " (from the weight)") : "");
  hbEl("hbAsalKurs").textContent = h.pabean ? hbAsalKurs() : "";
  hbEl("hbKartu").innerHTML = hbKartuHtml(h);
  hbEl("hbCatatan").innerHTML = hbCatatan(h).map((c) => `<p class="bq-ket"><i class="bi bi-info-circle" aria-hidden="true"></i><span>${escapeHtml(c)}</span></p>`).join("");
  try {
    sessionStorage.setItem(HB_SIMPAN, JSON.stringify(hbIsian));
  } catch (e) {
    /* tidak tersimpan: berlaku sampai halamannya dimuat ulang */
  }
}

function hbGambar() {
  hbSusunan = {};
  hbGambarIsian();
  hbGambarHasil();
  hbEl("hbCara").innerHTML = caraKerjaHtml([
    tt("Biaya = tarif × ukuran kiriman. Angka abu-abu terisi sendiri: ketik untuk menggantinya, kosongkan untuk mengembalikannya.", "Cost = rate × shipment size. Grey figures are filled in for you: type to replace them, clear the box to bring them back."),
    ckJudul(tt("Ukuran yang Ditagih", "What Is Charged")),
    ckDaftar([
      tt("<b>Udara</b>: per kg. Beratnya yang lebih besar antara berat kotor dan berat volume (P × L × T cm ÷ 6000, kurir ÷ 5000), dibulatkan naik per 0.5 kg.", "<b>Air</b>: per kg, on the larger of gross weight and volume weight (L × W × H cm ÷ 6000, couriers ÷ 5000), rounded up to 0.5 kg."),
      tt("<b>Laut LCL</b>: per CBM atau per ton, mana yang lebih besar. Paling sedikit 1.", "<b>Sea LCL</b>: per CBM or per ton, whichever is larger. At least 1."),
      tt("<b>Laut FCL</b>: per kontainer.", "<b>Sea FCL</b>: per container."),
      tt("<b>Minimum</b>: bisa kg, CBM, atau nilai uang. Dipakai jika hasil hitungannya lebih kecil.", "<b>Minimum</b>: in kg, CBM or money. Used when the result is smaller."),
      tt("<b>Storage</b>: hari gratis tidak dihitung. FCL 1 hari sejak kapal sandar, udara 2 hari sejak pesawat tiba, LCL tidak ada (dihitung sejak barang masuk gudang CFS).", "<b>Storage</b>: free days are not counted. FCL 1 day from berthing, air 2 days from arrival, LCL none (counted from the day the goods enter the CFS warehouse)."),
    ]),
    ckJudul(tt("Terms dan Tarif Acuan", "Terms and Reference Prices")),
    ckDaftar([
      tt("Yang dicentang adalah biaya yang kita bayar menurut terms-nya. Centangnya bisa diubah.", "Ticked costs are the ones we pay under the terms. You can change the ticks."),
      tt("Tarif acuan diambil dari invoice yang sudah diinput di Pengajuan Dana, diutamakan yang negara dan ukurannya sama.", "Reference prices come from invoices recorded in Fund Request, preferring the same country and size."),
      tt("<b>Kurs Forwarder</b> mengubah tarif USD ke rupiah. Jika kosong, dipakai kurs pajak.", "<b>Forwarder Rate</b> converts USD rates to rupiah. If empty, the customs rate is used."),
    ]),
    ckJudul(tt("Pajak Impor", "Import Taxes")),
    ckDaftar([
      tt("Nilai pabean = harga barang + ongkos angkut + asuransi sampai pelabuhan Indonesia (CIF).", "Customs value = goods + transport + insurance up to the Indonesian port (CIF)."),
      tt("BM mengikuti HS Code dan jenis COO-nya, dibulatkan naik ke ribuan. PPN 11% dan PPh 22 2.5% dihitung dari nilai pabean + BM.", "Duty follows the HS Code and COO type, rounded up to the thousand. VAT 11% and PPh 22 2.5% are on the customs value + duty."),
      tt("<b>Kurs Pajak</b> sama dengan kurs di form jadwal (sheet KURS).", "<b>Customs Rate</b> is the same rate as on the schedule form (KURS sheet)."),
    ]),
    ckCatatan(tt("Ini perkiraan. Yang ditagih mengikuti quotation forwarder dan PIB-nya.", "This is an estimate. The actual charge follows the forwarder's quotation and the PIB.")),
  ]);
}

// Tab-nya dibuka: kurs, HS Code & tarif COO dimuat bila belum, lalu dihitung ulang
function hbTampilkan() {
  const segarkan = () => hbTampilAktif() && hbGambarHasil();
  const isian = () => hbTampilAktif() && (hbGambarIsian(), hbGambarHasil());
  kursMuat().then(segarkan);
  pastikanHsCodeTermuat().then(isian);
  tarifPrefSiap().then(isian);
}
const hbTampilAktif = () => bqTampil() && bqHal.tab === "biaya";

/* ---------------- salinan & Excel (Inggris) ---------------- */

/* Isi yang dikirim: { judul, info: [[nama, nilai]], bagian: [{ nama, idr,
   baris: [{ nama, dasar, idr }] }], total, usd, catatan } */
function hbRingkas() {
  const bahasa = activeLang;
  activeLang = "en";
  try {
    const u = hbIsian;
    const h = hbHasil;
    const { o, kursPajak, kursForwarder } = h.c;
    const kurs = (f, daftar) => daftar.map((m) => `${m} ${hbAngka(f(m), 2)}`).join(", ");
    const ikut = (x) => x.ikut && Math.round(x.idr);
    const baris = (x) => ({ nama: x.pos.sendiri ? x.pos.nama[0] || "Other cost" : hbNama(x.pos), dasar: hbTeksHitung(x) || (x.satuan.startsWith(BQ_TRUK) ? `1 ${hbSatuanTeks(x.satuan)}` : "per shipment"), idr: Math.round(x.idr) });
    const lain = h.tahap.flatMap((tahap) => tahap.lain.map(hbNama));
    return {
      judul: `${u.arah === "import" ? "Import" : "Export"} Cost Estimate${u.barang.trim() ? `: ${u.barang.trim()}` : ""}`,
      info: [
        ["Route", u.arah === "import" ? `${hbNegaraPihak()} to Indonesia` : `Indonesia to ${hbNegaraPihak()}`],
        ["Transport", tt(...HB_MODA[u.moda].nama)],
        ["Delivery terms", u.terms],
        ["HS Code", u.hs.trim()],
        ["Goods value", h.total.barang ? hbUang(parseInputNumber(u.nilai), u.mata) : ""],
        ["Size", [o.kg && `${hbAngka(o.kg)} kg gross`, o.cbm && `${hbAngka(o.cbm)} CBM`, o.kontainer && `${hbAngka(o.kontainer)} × ${o.peti}' container`].filter(Boolean).join(", ")],
        ["Chargeable", h.tagih.q && h.tagih.dasar !== "kontainer" ? `${hbAngka(h.tagih.q)} ${h.tagih.dasar === "kg" ? "kg" : "CBM"}` : ""],
        ["Forwarder exchange rate", kurs(kursForwarder, h.mata)],
        ["Customs exchange rate", h.pabean && u.mata !== "IDR" ? kurs(kursPajak, [u.mata]) : ""],
      ].filter(([, v]) => v),
      bagian: h.tahap.map((tahap) => ({ nama: HB_NAMA_TAHAP[u.arah][tahap.id](hbNegaraPihak()), baris: tahap.baris.filter(ikut).map(baris), idr: tahap.idr }))
        .concat({ nama: h.pabean ? "Import Duty & Taxes" : "Tax", baris: h.pajak.filter(ikut).map((x) => ({ nama: hbNamaPajak(x.id), dasar: `${hbAngka(x.tarif)}% × ${hbUang(x.dasar)}`, idr: x.idr })), idr: h.total.pajak }).filter((b) => b.baris.length),
      total: h.total.semua,
      usd: kursForwarder("USD") ? h.total.semua / kursForwarder("USD") : 0,
      catatan: [lain.length ? `Not included, paid by the ${u.arah === "import" ? "seller" : "buyer"} under ${u.terms}: ${lain.join(", ")}.` : "", "This is an estimate. The actual charge follows the forwarder's quotation and customs clearance."].filter(Boolean),
    };
  } finally {
    activeLang = bahasa;
  }
}

async function hbSalin() {
  const r = hbRingkas();
  const usd = r.usd ? ` (USD ${angkaLokal(r.usd, "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})` : "";
  const sel = (isi, gaya) => `<td style="border:1px solid #c9d1d9;padding:4px 8px;${gaya || ""}">${escapeHtml(isi)}</td>`;
  const kanan = "text-align:right;white-space:nowrap;";
  const html = `<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt"><p><b>${escapeHtml(r.judul)}</b></p>
    <table style="border-collapse:collapse;font-size:11pt">${r.info.map(([n, v]) => `<tr>${sel(n)}${sel(v)}</tr>`).join("")}</table><br>
    <table style="border-collapse:collapse;font-size:11pt"><tr>${["Cost", "Calculation", "Amount (Rp)"].map((n, i) => sel(n, `font-weight:bold;background:#d9d9d9;${i === 2 ? kanan : ""}`)).join("")}</tr>
    ${r.bagian.map((b) => `<tr>${sel(b.nama, "font-weight:bold;background:#f2f2f2;")}${sel("", "background:#f2f2f2;")}${sel(hbAngka(b.idr, 0), `font-weight:bold;background:#f2f2f2;${kanan}`)}</tr>${b.baris.map((x) => `<tr>${sel(x.nama)}${sel(x.dasar)}${sel(hbAngka(x.idr, 0), kanan)}</tr>`).join("")}`).join("")}
    <tr>${sel("Total", "font-weight:bold;")}${sel(usd.trim(), "font-weight:bold;")}${sel(hbAngka(r.total, 0), `font-weight:bold;${kanan}`)}</tr></table>
    ${r.catatan.map((c) => `<p>${escapeHtml(c)}</p>`).join("")}</div>`;
  const teks = [r.judul, "", ...r.info.map(([n, v]) => `${n}: ${v}`), "", ...r.bagian.flatMap((b) => [`${b.nama}: Rp ${hbAngka(b.idr, 0)}`, ...b.baris.map((x) => `- ${x.nama}: Rp ${hbAngka(x.idr, 0)} (${x.dasar})`), ""]), `TOTAL: Rp ${hbAngka(r.total, 0)}${usd}`, "", ...r.catatan].join("\n");
  const ok = await copyRichToClipboard(html, teks);
  showToast(ok ? tt("Ringkasan berbahasa Inggris sudah disalin. Tempel di email atau chat.", "The summary is copied. Paste it into an email or chat.") : tt("Ringkasan gagal disalin. Coba lagi.", "The summary could not be copied. Try again."), ok ? "success" : "danger");
}

function hbWorkbook(r) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "EXIM DDI";
  const ws = wb.addWorksheet("Cost Estimate");
  ws.columns = [{ width: 40 }, { width: 58 }, { width: 20 }];
  const tepi = { style: "thin", color: { argb: "FFBFBFBF" } };
  const tulis = (nilai, o = {}) => {
    const row = ws.addRow(nilai);
    row.eachCell({ includeEmpty: true }, (c, n) => {
      c.font = { name: "Calibri", size: o.besar || 11, bold: !!o.tebal };
      c.alignment = { vertical: "middle", horizontal: n === 3 && !o.kiri ? "right" : "left", wrapText: n === 2 };
      if (n === 3) c.numFmt = "#,##0";
      if (!o.polos) c.border = { top: tepi, bottom: tepi, left: tepi, right: tepi };
      if (o.latar) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: o.latar } };
    });
    return row.number;
  };
  tulis([r.judul], { tebal: true, besar: 14, polos: true });
  tulis([], { polos: true });
  r.info.forEach(([n, v]) => tulis([n, v]));
  tulis([], { polos: true });
  tulis(["Cost", "Calculation", "Amount (Rp)"], { tebal: true, latar: "FFD9D9D9" });
  const jumlah = r.bagian.map((b) => {
    const kepala = ws.rowCount + 1;
    const n = b.baris.length;
    tulis([b.nama, "", { formula: `SUM(C${kepala + 1}:C${kepala + n})`, result: b.idr }], { tebal: true, latar: "FFF2F2F2" });
    b.baris.forEach((x) => tulis([x.nama, x.dasar, x.idr]));
    return `C${kepala}`;
  });
  const total = tulis(["Total", "", { formula: jumlah.join("+") || "0", result: r.total }], { tebal: true, latar: "FFD9D9D9" });
  if (r.usd) {
    tulis(["Total in USD", "", { formula: `C${total}/${r.total / r.usd}`, result: r.usd }], { tebal: true });
    ws.getCell(`C${ws.rowCount}`).numFmt = "#,##0.00";
  }
  tulis([], { polos: true });
  r.catatan.forEach((c) => {
    const n = tulis([c], { polos: true });
    ws.mergeCells(n, 1, n, 3);
    ws.getCell(n, 1).alignment = { vertical: "top", wrapText: true };
    ws.getRow(n).height = 15 * Math.ceil(c.length / 110);
  });
  ws.pageSetup = { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  return wb;
}
async function hbUnduhExcel() {
  try {
    await ensureExcelJS();
    const r = hbRingkas();
    const buf = await hbWorkbook(r).xlsx.writeBuffer();
    const tautan = document.createElement("a");
    tautan.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    tautan.download = `${r.judul.replace(/[^\p{L}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim()} ${fmtDate(todayISO())}.xlsx`;
    document.body.appendChild(tautan);
    tautan.click();
    tautan.remove();
    setTimeout(() => URL.revokeObjectURL(tautan.href), 1000);
    showToast(tt("Berkas Excel berbahasa Inggris sudah diunduh.", "The Excel file is downloaded."), "success");
  } catch (e) {
    console.error(e);
    showToast(tt("Berkas Excel gagal dibuat. Coba lagi.", "The Excel file could not be created. Try again."), "danger");
  }
}

/* ---------------- pengkabelan ---------------- */

(function hbKabel() {
  const pane = hbEl("bqPane-biaya");
  if (!pane) return;
  const idPos = (el) => (el.closest("[data-hb-pos]") || { dataset: {} }).dataset.hbPos;

  // Kotak ketik: hitungannya langsung mengikuti; dropdown & centang lewat "change"
  pane.addEventListener("input", (e) => {
    const el = e.target;
    const d = el.dataset;
    if (el.tagName === "SELECT" || el.type === "checkbox") return;
    if (d.hb) hbIsian[d.hb] = el.value;
    else if (d.hbKurs) hbIsian[d.hbKurs][d.mata] = el.value;
    else if (d.hbK) {
      hbIsian.kemasan[Number(el.closest("[data-hb-kemasan]").dataset.hbKemasan)][d.hbK] = el.value;
      hbHitungKemasan();
    } else if (d.hbNama !== undefined) hbTambahan().find((x) => x.id === idPos(el)).nama = el.value;
    else if (d.hbF) hbPos(idPos(el))[d.hbF] = el.value;
    else return;
    if (d.hb === "hs") hbGambarCoo();
    hbGambarHasil();
  });

  // Tarif di pilihan COO mengikuti HS-nya
  function hbGambarCoo() {
    hbEl("hbCoo").innerHTML = bqOpsi(hbIsian.coo, hbOpsiCoo());
  }

  pane.addEventListener("change", (e) => {
    const el = e.target;
    const d = el.dataset;
    if (d.hb === "barang") {
      const r = hsCodeRows.find((x) => String(x.item_name || "").trim().toUpperCase() === el.value.trim().toUpperCase());
      if (!r) return;
      hbIsian.hs = hbEl("hbHs").value = r.hs_code || "";
      hbGambarCoo();
    } else if (d.hb && el.tagName === "SELECT") {
      hbIsian[d.hb] = el.value;
      hbGambarIsian();
    } else if (d.hbF && (el.tagName === "SELECT" || el.type === "checkbox")) {
      const b = hbPos(idPos(el));
      b[d.hbF] = el.type === "checkbox" ? el.checked : el.value;
      // Satuannya berganti: tarif & minimum yang diketik tidak berlaku lagi
      if (d.hbF === "satuan") Object.assign(b, { tarif: "", minimum: "" });
      if (d.hbF === "jenisMinimum") b.minimum = "";
    } else return;
    const id = idPos(el);
    hbGambarHasil();
    if (!d.hbF) return;
    // Tabelnya bisa digambar ulang: kursornya kembali ke kotak yang sama, atau ke tombol untuk menyertakannya lagi
    const tr = hbBaris(id);
    fokuskan(tr ? tr.querySelector(`[data-hb-f="${d.hbF}"]`) : [...pane.querySelectorAll("[data-hb-sertakan]")].find((b) => b.dataset.hbSertakan === id), { tanpaGulir: true });
  });

  pane.addEventListener("click", (e) => {
    const el = e.target.closest("button");
    if (!el) return;
    const d = el.dataset;
    if (el.id === "btnHbReset") {
      hbIsian = hbAwal();
      hbGambar();
    } else if (el.id === "btnHbSalin") hbSalin();
    else if (el.id === "btnHbExcel") hbUnduhExcel();
    else if (el.id === "btnHbKemasan" || d.hbTambahKemasan !== undefined) {
      hbIsian.kemasan.push({});
      hbGambarKemasan();
      fokuskan(hbEl("hbKemasan").querySelector("tbody tr:last-child input"));
    } else if (d.hbHapusKemasan !== undefined) {
      hbIsian.kemasan.splice(Number(el.closest("[data-hb-kemasan]").dataset.hbKemasan), 1);
      hbGambarKemasan();
      hbHitungKemasan();
      hbGambarHasil();
    } else if (d.hbSertakan) {
      hbPos(d.hbSertakan).ikut = true;
      hbGambarHasil();
      fokuskan(hbBaris(d.hbSertakan).querySelector('[data-hb-f="tarif"]'), { tanpaGulir: true });
    } else if (d.hbTambah) {
      const daftar = hbTambahan();
      const id = `x${1 + Math.max(0, ...daftar.map((x) => Number(x.id.slice(1))))}`;
      daftar.push({ id, tahap: d.hbTambah, nama: "" });
      hbGambarHasil();
      fokuskan(hbBaris(id).querySelector("[data-hb-nama]"), { tanpaGulir: true });
    } else if (d.hbHapus !== undefined) {
      const id = idPos(el);
      hbIsian.tambahan[hbKunci(hbIsian)] = hbTambahan().filter((x) => x.id !== id);
      delete hbPos()[id];
      hbGambarHasil();
    }
  });
})();
