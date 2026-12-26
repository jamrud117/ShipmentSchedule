"use strict";

/* ==================================================================
   PERUSAHAAN DI FORM JADWAL (#fParty): SHIPPER (Import), BUYER (Export),
   CUSTOMER (Local Sale)

   Dropdown namanya (ui/pilih-pihak.js) menawarkan supplier, customer
   Export, atau customer Local menurut jenis jadwalnya (masterNama,
   master-data.js). Namanya selalu huruf besar.

   PERUSAHAAN DIPILIH ATAU DIGANTI: isian lain mengikuti datanya di Master
   Data --
     - negara & alamat (Data PIB / PEB: Pengirim / Pembeli & pasangannya);
     - Incoterm, pelabuhan asal (Import) / tujuan (Export, Local Sale), dan
       mata uang harga (Local Sale).
   Negara & alamat perusahaan sebelumnya dilepas; Incoterm,
   pelabuhan & mata uang hanya diganti selama masih bawaan form atau isian
   dari perusahaan sebelumnya. Yang terisi disebut di bawah kotaknya
   (#fPartyKet). Impor dokumen: isian dari dokumennya yang dipakai, Master
   Data hanya melengkapi yang kosong.
================================================================== */

const rapikanNamaPihak = (s) => pihakRapi(s).toUpperCase();
const jenisPihak = (mode) => (mode === "export" ? "customer" : "supplier");
// Nama yang ditawarkan di form jadwal; buku Export: menurut jenis penjualannya ("Export" | "Lokal")
const daftarNamaPihak = (mode, jual) => [...new Set(masterNama(jenisPihak(mode), jual).map(rapikanNamaPihak))];

/* Perusahaan yang datanya terakhir dipakai: k = kunci namanya, isi = { id
   kotak: nilai dari Master Data }, kenal = datanya sudah ada, kabar = isian
   yang terisi (untuk keterangannya), impor = namanya dari dokumen. */
let pihakJadwal = { k: "", isi: {}, kenal: true, kabar: [], impor: false };

const kotakPihak = pasangPilihPihak($("#fParty"), {
  daftar: () => daftarNamaPihak(activeMode, activeMode === "export" ? (formLokal() ? "Lokal" : "Export") : ""),
  ejaan: (nama) => rapikanNamaPihak(masterEjaanNama(jenisPihak(activeMode), nama)),
  rapikan: rapikanNamaPihak,
});

// "BUSAN, KOREA" -> kode pelabuhannya menurut moda; Local Sale & nama yang tidak dikenali: kotanya
function pelabuhanPihak(tempat) {
  const teks = rapikanNamaPihak(tempat).replace(/,\s*INDONESIA$/, "");
  const e = teks && !formLokal() ? resolvePortEntryMode(teks, dpUdara($("#fTransport").value) ? "udara" : "laut") : null;
  return e ? e.unlocode : teks;
}
// { id kotak: [nilai di Master Data, bawaan form] }
function syaratPihak(isian) {
  const lokal = formLokal();
  const incoterm = [...$("#fIncoterm").options].some((o) => o.value === isian.incoterm) ? isian.incoterm : "";
  return Object.assign(
    { fIncoterm: [incoterm, lokal ? LOKAL_INCOTERM : "FOB"], [activeMode === "export" ? "fDestination" : "fOrigin"]: [pelabuhanPihak(isian.tempat), ""] },
    lokal ? { fMataJual: [isian.mata || "", LOKAL_VALUTA] } : {},
  );
}

/* Negara & alamat perusahaan sebelumnya dilepas, lalu terisi lagi dari bawaan
   yang baru (segarkanBawaanDataPabean). e = entri Master Data nama barunya.
   Tetap: yang diketik sebelum namanya, dan yang diketik untuk nama baru yang
   lalu dibetulkan ejaannya (nama lama & barunya sama-sama belum dikenal). */
function lepasPihakLama(e) {
  const isianBaru = e ? e.isian : {};
  const milikLama = !!e || pihakJadwal.kenal;
  const pihak = Object.assign({}, draftDataPabean.pihak);
  (activeMode === "export" ? ["pembeli", "penerima"] : ["pengirim", "penjual"]).forEach((p) => {
    const isi = Object.assign({}, pihak[p]);
    const k = kunciAlnum(isi.nama);
    if (k && k !== pihakJadwal.k) return; // perusahaan lain, diisi sendiri
    ["negara", "alamat"].forEach((f) => ((k && milikLama) || isianBaru[f]) && delete isi[f]);
    delete isi.nama;
    pihak[p] = isi;
  });
  draftDataPabean.pihak = pihak;
}

/* Isian mengikuti perusahaan di kotak namanya. kosongSaja (sesudah impor
   dokumen): Incoterm & negaranya sudah dari dokumen, tidak diganti. */
function isiDariMaster(kosongSaja) {
  const nama = $("#fParty").value;
  const k = kunciAlnum(nama);
  if (k === pihakJadwal.k) return;
  const e = k ? masterKenal(jenisPihak(activeMode), nama) : null;
  const isian = e ? e.isian : {};
  if (!kosongSaja) lepasPihakLama(e);
  segarkanBawaanDataPabean(false);
  const lama = pihakJadwal.isi;
  const isi = {};
  const kabar = [];
  if (isian.negara) kabar.push(tt("negara", "country"));
  if (isian.alamat) kabar.push(tt("alamat", "address"));
  const label = { fIncoterm: "Incoterm", fOrigin: tt("pelabuhan asal", "port of origin"), fDestination: tt("tujuan", "destination"), fMataJual: tt("mata uang", "currency") };
  Object.entries(syaratPihak(isian)).forEach(([id, [nilai, bawaan]]) => {
    const el = $("#" + id);
    const kini = el.value.trim();
    // Diisi sendiri (atau dari dokumen): tetap
    if (kini && (kosongSaja || (kini !== bawaan && kini !== lama[id]))) return;
    const baru = nilai || (kini === lama[id] ? bawaan : kini);
    if (nilai) {
      isi[id] = nilai;
      kabar.push(`${label[id]} ${nilai}`);
    }
    if (baru === kini) return;
    if (id === "fMataJual") pilihMataJual(baru);
    else el.value = baru;
    if (typeof importFieldOrigin !== "undefined") importFieldOrigin[id] = 0; // dokumen yang diimpor sesudahnya tetap menang
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  pihakJadwal = { k, isi, kenal: !!e || !k, kabar, impor: !!kosongSaja };
  isiPihakForm();
  tulisKetPihak();
}

// Di bawah kotaknya: nama yang belum ada di daftar, atau isian yang terisi dari Master Data
function tulisKetPihak() {
  const ket = $("#fPartyKet");
  const nama = $("#fParty").value.trim();
  const { kabar, kenal } = pihakJadwal;
  ket.textContent = !kenal
    ? tt("Nama baru. Masuk daftar setelah jadwal disimpan.", "New name. It is added to the list when the schedule is saved.")
    : tt(`Dari Master Data: ${kabar.join(", ")}.`, `From Master Data: ${kabar.join(", ")}.`);
  ket.hidden = !nama || (kenal && !kabar.length);
}

// Form jadwal dibuka (renderFormPage): isiannya milik jadwal itu, tidak diganti
function siapkanPihakJadwal() {
  kotakPihak.tutup();
  const nama = $("#fParty").value;
  const e = nama && masterKenal(jenisPihak(activeMode), nama);
  const isi = {};
  if (e) Object.entries(syaratPihak(e.isian)).forEach(([id, [nilai]]) => nilai && (isi[id] = nilai));
  pihakJadwal = { k: kunciAlnum(nama), isi, kenal: true, kabar: [], impor: false };
  tulisKetPihak();
}
// Master Data baru selesai dimuat: perusahaan yang tadi belum dikenal diisi sekarang
function pihakJadwalDimuat() {
  if (pihakJadwal.kenal || !masterKenal(jenisPihak(activeMode), $("#fParty").value)) return;
  pihakJadwal.k = "";
  isiDariMaster(pihakJadwal.impor);
}
// Nama dari dokumen yang diimpor (apply-to-form.js): ejaannya disamakan dulu, isian kosongnya diisi sesudah semuanya masuk
const samakanNamaPihakForm = kotakPihak.samakan;

$("#fParty").addEventListener("change", () => isiDariMaster(false));
