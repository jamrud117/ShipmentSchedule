"use strict";

/* ==================================================================
   ATURAN CEK DRAFT ISPM & SERTIFIKAT FUMIGASI (tampilannya
   cek-dokumen-view.js, pembaca berkasnya import/dok-fumigasi.js)

   ACUAN = B/L-AWB dan CIPL; yang tidak tertulis di keduanya diambil dari
   jadwal terkait (cdAcuanJadwal, cek-dokumen.js). Baris & statusnya sama
   dengan pemeriksaan lainnya (cdBaris).

   DATA PERLAKUAN tidak ada di dokumen pengiriman mana pun, jadi diperiksa
   terhadap standarnya sendiri:
     ISPM 15 Lampiran 1   metil bromida 24 jam, dosis awal 48 / 56 / 64 g/m3
                          untuk suhu mulai 21 / 16 / 10 C; panas 56 C selama
                          30 menit; dielektrik 60 C selama 1 menit
     Metodologi DAFF      dosis yang dipakai tidak di bawah yang ditentukan,
                          ditambah 8 g/m3 tiap 5 C di bawah 21 C; sisa gas
                          (TLV) paling tinggi 5 ppm
   dan terhadap urutan tanggalnya: fumigasi, sertifikat, lalu berangkat.

   DI DALAM DOKUMENNYA SENDIRI: nomor sertifikat di halaman lampiran, nomor
   kontainer yang ditulis di dua tempat, angka periksa kontainer (ISO 6346),
   jumlah barang per baris vs jumlah kemasannya, angka yang salah tulis
   ("1,053,00"), dan spasi yang terlewat ("PATTERN195/65R15").

   ISPM & FUMIGASI kiriman yang sama dibandingkan satu sama lain untuk data
   perlakuannya, bila kedua draftnya dimuat.
================================================================== */

const CF_DOSIS_MB = [[21, 48], [16, 56], [10, 64]]; // [suhu mulai C, g/m3]
const CF_PERLAKUAN = {
  MB: { nama: "Methyl Bromide", menit: 1440, suhu: 10 },
  HT: { nama: "Heat Treatment", menit: 30, suhu: 56 },
  DH: { nama: "Dielectric Heating", menit: 1, suhu: 60 },
  SF: { nama: "Sulphuryl Fluoride", menit: 1440, suhu: 20 },
};
const CF_TLV_MAKS = 5; // ppm
const CF_HARI_AMAN = 21; // sertifikatnya sendiri tidak menjamin serangan ulang sesudah 21 hari
const CF_ISPM15 = "ISPM 15 Annex 1";

const cfLama = (menit) => (menit % 60 || menit < 60 ? tt(`${cdAngkaTeks(menit)} menit`, `${cdAngkaTeks(menit)} minutes`) : tt(`${cdAngkaTeks(menit / 60)} jam`, `${cdAngkaTeks(menit / 60)} hours`));
const cfHari = (a, b) => Math.round((new Date(a) - new Date(b)) / 864e5);
const cfAcuan = (...calon) => calon.find((x) => x && cdAda(x.v)) || null;
const cfPilihan = (x) => (x ? x.v.filter((p) => p.ya).map((p) => p.nama) : []);

const cdCekIspm = (ctx) => cfCek(ctx, true);
const cdCekFumigasi = (ctx) => cfCek(ctx, false);

function cfCek(ctx, ispm) {
  const { nama, f: P } = ispm ? ctx.ispm : ctx.fumigasi;
  const A = (ctx.angkut && ctx.angkut.f) || {};
  const C = cdAcuanCipl(ctx.cipl, ctx.ciplDetail) || { barang: [], invoice: [] };
  const awb = !!(ctx.angkut && ctx.angkut.jenis === "AWB");
  const namaAngkut = ctx.angkut ? (awb ? "AWB" : "B/L") : "";
  const J = cdAcuanJadwal(ctx.jadwal);
  const udara = awb || (!ctx.angkut && !!(ctx.jadwal && ctx.jadwal.transport === "udara"));
  const moda = udara ? "udara" : "laut";
  const namaDok = ispm ? "ISPM" : tt("Sertifikat Fumigasi", "Fumigation Certificate");
  const namaAcuanDok = [namaAngkut, ctx.cipl ? "CIPL" : ""].filter(Boolean).join(" + ");
  Object.assign(ctx, { namaAcuan: namaAcuanDok || (ctx.jadwal ? tt("Jadwal", "Schedule") : "B/L + CIPL"), namaDok, namaAcuanDok });
  const rows = [];
  const tambah = (d) => rows.push(cdBaris(ctx, Object.assign({ syarat: d.seksi === "PERLAKUAN" || d.kunci === "terbit" }, d)));
  const sC = (kotak) => ({ dok: "CIPL", kotak });
  const terbang = A.penerbangan && A.penerbangan.v.iso ? { v: A.penerbangan.v.iso, s: A.penerbangan.s } : A.tanggal;
  const berangkat = cfAcuan(awb ? terbang : A.tanggalOnBoard || A.tanggalTerbit, { v: C.etd, s: sC("Departure Date") }, J.etd);
  const bagian = { ctx, ispm, nama, P, A, C, J, awb, udara, moda, namaAngkut, namaDok, berangkat, tambah, sC, rows };

  cfDokumen(bagian);
  cfPihak(bagian);
  cfAngkut(bagian);
  cfKemasan(bagian);
  cfPerlakuan(bagian);
  cfBarang(bagian);
  cfSilang(bagian);
  return { rows, ringkas: cdRingkas(rows), namaAcuan: cdNamaAcuan(ctx.namaAcuan, rows), namaDok, acuanSeksi: { PERLAKUAN: "", SILANG: ispm ? tt("Sertifikat Fumigasi", "Fumigation Certificate") : "ISPM" } };
}

/* ---------------- dokumen ---------------- */

/* Bulan romawi & tahun di nomor sertifikat ("25.118/FS-XII/26") -> "2026-12".
   Bentuk nomor lain tidak dinilai. */
function cfBulanNomor(nomor) {
  const m = /(?:^|[/.\- ])(X(?:I{1,2})?|IX|IV|V(?:I{1,3})?|I{1,3})[/.\- ]+(20)?(\d{2})(?:$|\D)/.exec(String(nomor || "").toUpperCase());
  if (!m) return "";
  const bulan = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"].indexOf(m[1]) + 1;
  return bulan ? `20${m[3]}-${String(bulan).padStart(2, "0")}` : "";
}

function cfDokumen({ ispm, P, A, C, J, udara, namaDok, tambah, sC }) {
  const labelNomor = tt("No. Sertifikat", "Certificate No.");
  const lain = P.nomorSemua ? [...new Set(P.nomorSemua.v.filter((x) => cdAlnum(x) !== cdAlnum(P.nomor.v)))] : [];
  if (lain.length) {
    tambah({ seksi: "DOKUMEN", kunci: "nomor", label: labelNomor, kiri: P.nomor, kanan: { v: lain, s: P.nomorSemua.s }, bisaUbah: false,
      banding: () => ({ status: CD_ST.BEDA, catatan: tt("Nomor di halaman pertama dan di lampirannya tidak sama.", "The number on the first page and on its attachment are not the same.") }) });
  } else if (P.nomor || !ispm) {
    // Nomor yang disalin dari sertifikat bulan lalu: bulan romawinya tertinggal
    const bulan = P.nomor ? cfBulanNomor(P.nomor.v) : "";
    const tgl = (P.terbit || P.tanggal || {}).v || "";
    const salahBulan = bulan && tgl && bulan !== tgl.slice(0, 7) && !(P.tanggal && bulan === P.tanggal.v.slice(0, 7));
    tambah({ seksi: "DOKUMEN", kunci: "nomor", label: labelNomor, kiri: null, kanan: P.nomor, bisaUbah: false,
      status: (a, b, adaA, adaB) => (!adaB ? { status: CD_ST.KURANG, catatan: tt(`Nomor sertifikat tidak tertulis di ${namaDok}.`, `The certificate number is not on the ${namaDok}.`) } : salahBulan ? { status: CD_ST.KONFIRMASI, catatan: tt(`Bulan di nomornya tidak sama dengan tanggal sertifikat (${cdTgl(tgl)}).`, `The month in the number is not the month of the certificate date (${cdTgl(tgl)}).`) } : { status: CD_ST.NA, catatan: tt(`Hanya di ${namaDok}.`, `Only on the ${namaDok}.`) }) });
  }
  tambah({ seksi: "DOKUMEN", kunci: "terbit", label: tt("Tanggal Sertifikat", "Certificate Date"), kiri: P.tanggal, kanan: P.terbit, urai: cdUraiTanggal, tampil: (v, sisi) => (sisi === "kiri" ? tt(`Sesudah ${cdTgl(v)}`, `After ${cdTgl(v)}`) : cdTgl(v)),
    kosongKiri: tt("Tanggal fumigasinya tidak terbaca, jadi urutannya tidak bisa diperiksa.", "The fumigation date could not be read, so the order can't be checked."),
    banding: (a, b) => (b >= a ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA, catatan: tt("Sertifikatnya bertanggal sebelum fumigasinya selesai.", "The certificate is dated before the fumigation was completed.") }) });
  if (P.invoice) tambah({ seksi: "DOKUMEN", kunci: "invoice", label: tt("No. Invoice", "Invoice No."), kiri: cfAcuan({ v: C.invoice, s: sC("Invoice No.") }, A.invoice, J.invoice), kanan: P.invoice, banding: CD_BANDING.nomor });
  if (P.bl) tambah({ seksi: "DOKUMEN", kunci: "nomorAngkut", label: udara ? tt("No. AWB", "AWB No.") : tt("No. B/L", "B/L No."), kiri: cfAcuan(A.nomor, { v: C.nomorAngkut, s: sC("B/L-AWB No.") }, J.nomorAngkut && J.nomorAngkut(P.bl.v)), kanan: P.bl, banding: CD_BANDING.nomor });
}

/* ---------------- pihak ---------------- */

/* Shipper "PT A O/B B": nama utama & pihak atas namanya dinilai sendiri-
   sendiri. Yang hanya menulis salah satunya perlu dikonfirmasi, kecuali
   pihak atas nama itu memang Seller di CIPL, atau CIPL-nya juga hanya
   menulis nama utamanya. */
function cfNamaShipper(a, b, namaAcuan, namaDok, C) {
  const x = cdBagiNama(a);
  const y = cdBagiNama(b);
  const st = cdSamaNama(x.utama, y.utama);
  if (st !== CD_ST.COCOK) {
    if (y.atasNama && cdSamaNama(x.utama, y.atasNama) === CD_ST.COCOK) return { status: CD_ST.KONFIRMASI, catatan: tt(`Nama di ${namaAcuan} sama dengan pihak atas nama (${y.kata}) di ${namaDok}. Shipper utamanya ${cdAkhir(y.utama)}.`, `The name on the ${namaAcuan} matches the party on behalf of (${y.kata}) on the ${namaDok}. The main shipper is ${cdAkhir(y.utama)}.`) };
    return CD_BANDING.nama(x.utama, y.utama);
  }
  if (x.atasNama && y.atasNama) {
    const s = cdSamaNama(x.atasNama, y.atasNama);
    return s === CD_ST.COCOK ? { status: s } : { status: s || CD_ST.KONFIRMASI, catatan: tt("Pihak atas namanya (O/B) berbeda.", "The party on behalf of (O/B) differs.") };
  }
  if (y.atasNama) {
    if (C.penjual && cdSamaNama(C.penjual.nama, y.atasNama) === CD_ST.COCOK) return { status: CD_ST.COCOK, catatan: tt(`Atas nama (${y.kata}) ${cdAkhir(y.atasNama)}, Seller di CIPL.`, `On behalf of (${y.kata}) ${cdAkhir(y.atasNama)}, the Seller on the CIPL.`) };
    return { status: CD_ST.KONFIRMASI, catatan: tt(`${namaDok} menulis atas nama (${y.kata}) ${cdAkhir(y.atasNama)}, ${namaAcuan} tidak.`, `The ${namaDok} adds on behalf of (${y.kata}) ${cdAkhir(y.atasNama)}, the ${namaAcuan} does not.`) };
  }
  if (x.atasNama && C.shipper && !cdBagiNama(C.shipper.nama).atasNama && cdSamaNama(C.shipper.nama, b) === CD_ST.COCOK) return { status: CD_ST.COCOK, catatan: tt(`Sama dengan CIPL. Atas nama (${x.kata}) ${cdAkhir(x.atasNama)} hanya ditulis di ${namaAcuan}.`, `Same as the CIPL. On behalf of (${x.kata}) ${cdAkhir(x.atasNama)} is only on the ${namaAcuan}.`) };
  if (x.atasNama) return { status: CD_ST.KONFIRMASI, catatan: tt(`${namaAcuan} menulis atas nama (${x.kata}) ${cdAkhir(x.atasNama)}, ${namaDok} tidak. Pastikan memang begitu.`, `The ${namaAcuan} adds on behalf of (${x.kata}) ${cdAkhir(x.atasNama)}, the ${namaDok} does not. Make sure that is right.`) };
  return { status: CD_ST.COCOK };
}

/* Alamat yang paling cocok di antara dokumen acuannya. B/L "PT A O/B B"
   mencetak alamat B, sedangkan CIPL alamat A: keduanya sah. */
function cfAlamat(calon, alamat) {
  const ada = calon.filter((x) => x && x.v);
  if (!ada.length || !alamat) return ada[0] || null;
  const nilai = ada.map((x) => ({ x, r: (cdSamaAlamat(x.v, alamat) || { rasio: 0 }).rasio }));
  return nilai.reduce((a, b) => (b.r > a.r + 0.05 ? b : a)).x;
}

function cfPihak({ P, A, C, namaAngkut, namaDok, tambah }) {
  const pihak = (nama, x) => (x && x.v ? { v: x.v[nama], s: x.s } : null);
  const shipper = P.shipper && P.shipper.v;
  const dariAngkut = !!(A.shipper && A.shipper.v.nama);
  tambah({ seksi: "PIHAK", kunci: "shipper", label: "Shipper", kiri: cfAcuan(pihak("nama", A.shipper), { v: C.shipper && C.shipper.nama, s: C.sShipper }), kanan: pihak("nama", P.shipper),
    banding: (a, b) => cfNamaShipper(a, b, dariAngkut ? namaAngkut : "CIPL", namaDok, C) });
  const calon = [pihak("alamat", A.shipper), C.shipper && { v: C.shipper.alamat, s: C.sShipper }, C.penjual && shipper && cdBagiNama(shipper.nama).atasNama ? { v: C.penjual.alamat, s: C.sPenjual } : null];
  tambah({ seksi: "PIHAK", kunci: "shipperAlamat", label: tt("Alamat Shipper", "Shipper Address"), kiri: cfAlamat(calon, shipper && shipper.alamat), kanan: pihak("alamat", P.shipper), kananWajib: !!shipper,
    banding: (a, b) => {
      const hasil = CD_BANDING.alamat(a, b);
      // B/L "PT A O/B B" bisa mencetak alamat B. Tanpa CIPL tidak ketahuan alamat siapa yang tertulis
      const duaPihak = hasil.status === CD_ST.BEDA && !C.shipper && dariAngkut && cdBagiNama(A.shipper.v.nama);
      return duaPihak && duaPihak.atasNama ? { status: CD_ST.KONFIRMASI, catatan: tt(`Alamat di ${namaAngkut} mungkin milik ${cdAkhir(duaPihak.atasNama)}. Tambahkan CIPL untuk memastikan.`, `The address on the ${namaAngkut} may belong to ${cdAkhir(duaPihak.atasNama)}. Add the CIPL to make sure.`) } : hasil;
    } });
  const pajak = (kunci, label, acuan, x) => acuan && acuan.v && x && x.v.taxId && tambah({ seksi: "PIHAK", kunci, label, kiri: acuan, kanan: pihak("taxId", x), banding: CD_BANDING.taxId });
  pajak("shipperTax", tt("TAX ID Shipper", "Shipper Tax ID"), cfAcuan(pihak("taxId", A.shipper), { v: C.taxShipper, s: C.sShipper }), P.shipper);

  // Consignee B/L "TO ORDER" bukan nama pihak: dibandingkan dengan CIPL
  const consA = A.consignee && !A.consignee.v.order ? A.consignee : null;
  tambah({ seksi: "PIHAK", kunci: "consignee", label: "Consignee", kiri: cfAcuan(pihak("nama", consA), { v: C.consignee && C.consignee.nama, s: C.sConsignee }), kanan: pihak("nama", P.consignee), banding: CD_BANDING.nama });
  tambah({ seksi: "PIHAK", kunci: "consigneeAlamat", label: tt("Alamat Consignee", "Consignee Address"), kiri: cfAlamat([pihak("alamat", consA), C.consignee && { v: C.consignee.alamat, s: C.sConsignee }], P.consignee && P.consignee.v.alamat), kanan: pihak("alamat", P.consignee), banding: CD_BANDING.alamat, kananWajib: !!P.consignee });
  pajak("consigneeTax", tt("TAX ID Consignee", "Consignee Tax ID"), cfAcuan(pihak("taxId", consA), { v: C.taxConsignee, s: C.sConsignee }), P.consignee);

  // Notify "SAME AS CONSIGNEE" = nama consignee di dokumen itu sendiri
  const notify = (x, cons) => (x && /SAME\s+AS/i.test(x.v) && cons ? { v: cons.v, s: x.s } : x);
  if (P.notify) tambah({ seksi: "PIHAK", kunci: "notify", label: "Notify Party", kiri: cfAcuan(notify(pihak("nama", A.notify), pihak("nama", consA)), { v: C.notify && C.notify.nama, s: C.sNotify }), kanan: notify(pihak("nama", P.notify), pihak("nama", P.consignee)), banding: CD_BANDING.nama });
}

/* ---------------- pengangkutan ---------------- */

function cfAngkut({ P, A, C, J, awb, udara, moda, namaDok, berangkat, tambah, sC }) {
  if (!udara) {
    tambah({ seksi: "ANGKUT", kunci: "kapal", label: tt("Kapal / Voyage", "Vessel / Voyage"), kiri: cfAcuan(A.kapal, { v: cdKapal(C.kapal), s: sC("Vessel/Flight") }, J.kapal), kanan: P.kapal, urai: (v) => cdKapal(v), tampil: cdTampilKapal, kananWajib: false,
      banding: (a, b) => {
        const nama = cdKunciKapal(a.nama) === cdKunciKapal(b.nama);
        const voy = !a.voyage || !b.voyage || cdKunciVoy(a.voyage) === cdKunciVoy(b.voyage);
        if (nama && voy) return a.voyage && !b.voyage ? { status: CD_ST.KONFIRMASI, catatan: tt(`Voyage ${a.voyage} belum ditulis.`, `Voyage ${a.voyage} is not stated.`) } : { status: CD_ST.COCOK };
        return { status: CD_ST.BEDA, catatan: nama ? tt("Voyage berbeda.", "Different voyage.") : tt("Nama kapal berbeda.", "Different vessel name.") };
      } });
  } else {
    tambah({ seksi: "ANGKUT", kunci: "kapal", label: tt("Pesawat / Penerbangan", "Aircraft / Flight"), kiri: cfAcuan(A.penerbangan && { v: A.penerbangan.v.no, s: A.penerbangan.s }, { v: C.kapal, s: sC("Vessel/Flight") }, J.penerbangan), kanan: P.kapal ? { v: P.kapal.v.teks || P.kapal.v.nama, s: P.kapal.s } : null, kananWajib: false,
      banding: (a, b) => ({ status: cdAlnum(b).includes(cdKunciVoy(a)) || cdKunciVoy(b) === cdKunciVoy(a) ? CD_ST.COCOK : CD_ST.KONFIRMASI }) });
  }
  tambah({ seksi: "ANGKUT", kunci: "pol", label: udara ? tt("Bandara Asal", "Airport of Departure") : tt("Pelabuhan Muat", "Port of Loading"), kiri: cfAcuan(awb ? A.asal : A.pol, { v: cdTempat(C.pol, moda), s: sC("Port of Loading") }, J.pol), kanan: P.pol, urai: (v) => cdTempat(v, moda), tampil: cdTampilTempat, banding: CD_BANDING.tempat, kananWajib: false });

  /* Tujuan: formulir AFAS hanya meminta negaranya ("Country of destination"),
     yang lain pelabuhannya. Yang tertulis negara saja dinilai negaranya. */
  const tujuan = P.pod || P.negaraTujuan;
  tambah({ seksi: "ANGKUT", kunci: "pod", label: P.pod || !P.negaraTujuan ? (udara ? tt("Bandara Tujuan", "Airport of Destination") : tt("Pelabuhan Tujuan", "Port of Destination")) : tt("Negara / Pelabuhan Tujuan", "Country / Port of Destination"), kiri: cfAcuan(awb ? A.tujuan : A.pod, { v: cdTempat(C.pod, moda), s: sC("Port of Discharge") }, J.pod), kanan: tujuan, urai: (v) => cdTempat(v, moda), tampil: cdTampilTempat,
    banding: (a, b) => {
      const negara = b.negara || kodeNegara(b.teks);
      if (b.kode || !negara || !a.negara) return CD_BANDING.tempat(a, b);
      return negara === a.negara ? { status: CD_ST.COCOK, catatan: tt("Hanya negaranya yang ditulis.", "Only the country is stated.") } : { status: CD_ST.BEDA };
    } });
  if (P.negaraAsal) {
    const asalA = A.pol && A.pol.v.negara ? { v: A.pol.v.negara, s: A.pol.s } : null;
    tambah({ seksi: "ANGKUT", kunci: "negaraAsal", label: tt("Negara Asal Barang", "Country of Origin"), kiri: cfAcuan({ v: C.negaraAsal, s: sC("Country of Origin") }, J.negaraAsal, asalA), kanan: P.negaraAsal, tampil: (v) => (/^[A-Z]{2}$/.test(v) ? (namaNegara(v) || v).toUpperCase() : String(v).toUpperCase()),
      banding: (a, b) => ({ status: (kodeNegara(a) || cdAlnum(a)) === (kodeNegara(b) || cdAlnum(b)) ? CD_ST.COCOK : CD_ST.BEDA }) });
  }
  if (P.etd) tambah({ seksi: "ANGKUT", kunci: "etd", label: tt("Tanggal Berangkat", "Departure Date"), kiri: berangkat, kanan: P.etd, urai: cdUraiTanggal, tampil: cdTgl, banding: CD_BANDING.tanggal });
  if (!udara) cfKontainer({ P, A, J, namaDok, tambah });
}

function cfKontainer({ P, A, J, namaDok, tambah }) {
  const dok = P.kontainer ? P.kontainer.v : [];
  // Muatan LCL difumigasi sebelum masuk kontainer gabungannya, jadi sertifikatnya boleh tanpa nomor kontainer
  const lcl = A.layanan ? /CFS/.test(A.layanan.v) : !!(J.muatan && J.muatan.v === "LCL");
  const kontA = A.kontainer && A.kontainer.v.length ? A.kontainer : null;
  const acuan = cfAcuan(kontA && { v: kontA.v.map((k) => k.no), s: kontA.s }, J.kontainer && { v: J.kontainer.v.map((k) => k.no), s: J.kontainer.s, dariJadwal: true });
  tambah({ seksi: "ANGKUT", kunci: "kontainer", label: tt("No. Kontainer", "Container No."), kiri: acuan, kanan: dok.length ? { v: dok.map((k) => k.no), s: P.kontainer.s } : null, urai: (v) => String(v).toUpperCase().match(/[A-Z]{4}\s?\d{7}/g) || [String(v)],
    kananWajib: !!acuan && !lcl,
    banding: CD_BANDING.nomor,
    catatan: (() => {
      const salah = dok.map((k) => k.no).filter((no) => !dfKontainerSah(no));
      return salah.length ? tt(`Angka terakhir ${salah.join(", ")} tidak sesuai hitungan nomor kontainer, jadi mungkin salah ketik.`, `The last digit of ${salah.join(", ")} doesn't fit the container number formula, so it may be a typo.`) : "";
    })() });
  const segelDok = dok.map((k) => k.segel).filter(Boolean);
  const segelA = kontA ? kontA.v.map((k) => k.segel).filter(Boolean) : [];
  const acuanSegel = cfAcuan({ v: segelA, s: kontA && kontA.s }, J.segel);
  if (acuanSegel || segelDok.length) tambah({ seksi: "ANGKUT", kunci: "segel", label: tt("No. Segel", "Seal No."), kiri: acuanSegel, kanan: segelDok.length ? { v: segelDok, s: P.kontainer.s } : null, banding: CD_BANDING.nomor, kananWajib: false });

  // Nomor yang ditulis di dua tempat ("Consignment link" & "Container number/s") harus sama persis
  const tempat = P.kontainerSemua ? P.kontainerSemua.v : [];
  const lain = tempat.find((x) => x.v.map((k) => k.no + k.segel).join() !== tempat[0].v.map((k) => k.no + k.segel).join());
  if (lain) {
    const isi = (x) => ({ v: x.v.map((k) => [k.no, k.segel].filter(Boolean).join(" / ")), s: x.s });
    const nomorSama = lain.v.map((k) => k.no).join() === tempat[0].v.map((k) => k.no).join();
    tambah({ seksi: "ANGKUT", kunci: "kontainerDalam", label: tt("Kontainer di Dua Tempat", "Container in Two Places"), kiri: isi(tempat[0]), kanan: isi(lain), bisaUbah: false,
      banding: () => (nomorSama ? { status: CD_ST.KONFIRMASI, catatan: tt("Nomor segelnya hanya ditulis di salah satu tempat.", "The seal number is only stated in one of the places.") } : { status: CD_ST.BEDA, catatan: tt(`Nomor kontainer di dalam ${namaDok} sendiri tidak sama.`, `The container numbers within the ${namaDok} itself are not the same.`) }) });
  }
  if (P.isiKontainer) {
    const ukuran = (daftar, s, dariJadwal) => (daftar.length && daftar.every((k) => k.ukuran) ? { v: `${daftar.length} × ${daftar[0].ukuran}'`, s, dariJadwal } : null);
    tambah({ seksi: "ANGKUT", kunci: "ukuran", label: tt("Jumlah & Ukuran Kontainer", "Containers & Size"), kiri: cfAcuan(kontA && ukuran(kontA.v, kontA.s), J.kontainer && ukuran(J.kontainer.v, J.kontainer.s, true)), kanan: { v: `${P.isiKontainer.v.jumlah} × ${P.isiKontainer.v.ukuran}'`, s: P.isiKontainer.s },
      banding: (a, b) => ({ status: cdHsDigit(a) === cdHsDigit(b) ? CD_ST.COCOK : CD_ST.BEDA }) });
  }
}

/* ---------------- kemasan & berat ---------------- */

function cfKemasan({ ctx, ispm, P, A, C, J, awb, tambah, sC }) {
  const kemasA = awb ? (A.koli ? { v: { jumlah: A.koli.v, nama: "" }, s: A.koli.s } : null) : A.kemasan;
  const kemasan = cfAcuan(kemasA, C.kemasan && { v: C.kemasan, s: sC(C.kemasanTeks || "Total Packages") }, J.kemasan);
  const jumlah = kemasan && { v: kemasan.v.jumlah, s: kemasan.s, dariJadwal: kemasan.dariJadwal };
  const angkaBulat = { urai: cdUraiAngka, angka: true, tampil: (v) => cdAngkaTeks(v, 0), banding: CD_BANDING.angka(0) };
  const dok = P.kemasan || P.jumlah;
  tambah(Object.assign({ seksi: "KEMASAN", kunci: "jumlahKemasan", label: tt("Jumlah Kemasan", "Number of Packages"), kiri: jumlah, kanan: dok && dok.v.jumlah != null ? { v: dok.v.jumlah, s: dok.s } : null }, angkaBulat));
  // "Quantity : 10 WOODEN BOXES" di samping "10 PACKAGES CONSIST OF" pada uraiannya
  if (P.kemasan && P.jumlah && P.jumlah.v.jumlah != null) tambah(Object.assign({ seksi: "KEMASAN", kunci: "jumlahKayu", label: tt("Jumlah Kemasan Kayu", "Number of Wood Packages"), kiri: jumlah || { v: P.kemasan.v.jumlah, s: P.kemasan.s }, kanan: { v: P.jumlah.v.jumlah, s: P.jumlah.s } }, angkaBulat));

  /* Jenis kemasan: PACKAGE hanya sebutan umum, jadi tidak bertentangan dengan
     BOX / CASE. Isian "Type of Wood Packing" lebih tepat daripada uraiannya. */
  const jenis = P.jenisKemasan || (P.jumlah && P.jumlah.v.nama ? P.jumlah : dok);
  if (jenis && (jenis.v.teks || jenis.v.nama)) tambah({ seksi: "KEMASAN", kunci: "jenisKemasan", label: ispm ? tt("Jenis Kemasan Kayu", "Type of Wood Packing") : tt("Jenis Kemasan", "Package Type"), kiri: kemasan && (kemasan.v.nama || kemasan.v.kode) ? { v: kemasan.v.nama || kemasan.v.kode, s: kemasan.s, dariJadwal: kemasan.dariJadwal } : null, kanan: { v: jenis.v.teks.replace(/^[\d.,\s]+/, "") || jenis.v.nama, s: jenis.s },
    banding: (a, b) => {
      const x = (dkJenisKemasan(a) || dfKemasan(a) || {}).kode;
      const y = (dfKemasan(b) || {}).kode;
      if (x && x === y) return { status: CD_ST.COCOK };
      if (x === "PK" || y === "PK") return { status: CD_ST.COCOK, catatan: tt("PACKAGE adalah sebutan umum untuk kemasan apa pun.", "PACKAGE is a general word for any packaging.") };
      return { status: CD_ST.KONFIRMASI, catatan: tt(`Jenis kemasannya ditulis berbeda (${a} dan ${b}).`, `The package type is written differently (${a} and ${b}).`) };
    } });

  /* Berat & volume. Angka yang salah tulis ("1,053,00") tetap dibaca
     maksudnya, tetapi barisnya Tidak Cocok: sertifikatnya harus dibetulkan. */
  const berat = (kunci, label, acuan, satuan, tol) => {
    const x = cdKoreksi(ctx, kunci, "kanan") == null ? P[kunci] : null;
    // Total tabelnya tidak sama dengan jumlah barisnya
    const beda = x && x.jumlahBaris != null && Math.abs(x.v - x.jumlahBaris) > 0.05;
    const catatan = x && x.salah ? tt(`Ditulis ${x.salah.tulis}, seharusnya ${x.salah.betul}.`, `Written ${x.salah.tulis}, should be ${x.salah.betul}.`) : beda ? tt(`Totalnya tidak sama dengan jumlah baris-barisnya (${cdAngkaTeks(x.jumlahBaris)} ${satuan}).`, `The total differs from the sum of its lines (${cdAngkaTeks(x.jumlahBaris)} ${satuan}).`) : "";
    tambah({ seksi: "KEMASAN", kunci, label, kiri: acuan, kanan: P[kunci], urai: cdUraiAngka, angka: true, tampil: (v) => `${cdAngkaTeks(v)} ${satuan}`, banding: CD_BANDING.angka(tol), kananWajib: false,
      status: (a, b, adaA, adaB) => {
        if (!catatan || !adaB) return null;
        return Object.assign(adaA ? CD_BANDING.angka(tol)(a, b) : {}, { status: CD_ST.BEDA, catatan });
      } });
  };
  berat("bruto", tt("Berat Kotor (KG)", "Gross Weight (KG)"), cfAcuan(A.bruto, { v: C.bruto, s: sC("Gross Wt. Total") }, J.bruto), "KG", 0.01);
  berat("neto", tt("Berat Bersih (KG)", "Net Weight (KG)"), cfAcuan(A.neto, { v: C.neto, s: sC("Net Wt. Total") }, J.neto), "KG", 0.01);
  berat("volume", tt("Volume (CBM)", "Measurement (CBM)"), cfAcuan(A.volume, { v: C.volume, s: sC(C.volumeTeks || "Dimension") }), "CBM", 0.001);
}

/* ---------------- perlakuan ---------------- */

const cfDosisMinimal = (suhu) => (CF_DOSIS_MB.find(([mulai]) => (suhu == null ? 21 : suhu) >= mulai) || [])[1] || null;

function cfPerlakuan({ ctx, ispm, P, namaDok, berangkat, tambah }) {
  const kode = (P.fumigan && P.fumigan.v.kode) || (P.perlakuan && P.perlakuan.v.kode) || (P.marka && P.marka.v.kode) || (P.judul ? dfKodePerlakuan(P.judul.v) : "");
  const std = CF_PERLAKUAN[kode] || null;
  const gas = kode === "MB" || kode === "SF" || !kode;
  const sebut = gas ? tt("Fumigasi", "Fumigation") : tt("Perlakuan", "Treatment");
  const sStd = { dok: CF_ISPM15, kotak: std ? std.nama : "" };

  /* Tanggal: sebelum berangkat. Lebih dari 21 hari sebelumnya perlu dilihat
     lagi, karena sertifikatnya tidak menjamin serangan ulang sesudah itu. */
  tambah({ seksi: "PERLAKUAN", kunci: "tanggal", label: tt(`Tanggal ${sebut}`, `${sebut} Date`), kiri: berangkat, kanan: P.tanggal, urai: cdUraiTanggal, tampil: (v, sisi) => (sisi === "kiri" ? tt(`Berangkat ${cdTgl(v)}`, `Departs ${cdTgl(v)}`) : cdTgl(v)),
    kosongKiri: tt("Tanggal berangkatnya belum ada, jadi urutannya tidak bisa diperiksa.", "There is no departure date yet, so the order can't be checked."),
    banding: (a, b) => {
      const n = cfHari(a, b);
      if (n < 0) return { status: CD_ST.BEDA, catatan: tt(`Tanggalnya ${-n} hari sesudah berangkat.`, `It is ${-n} day(s) after departure.`) };
      if (gas && n > CF_HARI_AMAN) return { status: CD_ST.KONFIRMASI, catatan: tt(`${n} hari sebelum berangkat. Lebih dari ${CF_HARI_AMAN} hari, jadi pastikan negara tujuannya menerima.`, `${n} days before departure. That is over ${CF_HARI_AMAN} days, so make sure the destination country accepts it.`) };
      return { status: CD_ST.COCOK, catatan: n ? tt(`${n} hari sebelum berangkat.`, `${n} day(s) before departure.`) : "" };
    } });
  if (P.mulai && P.tanggal) tambah({ seksi: "PERLAKUAN", kunci: "mulai", label: tt("Mulai dan Selesai", "Start and Completion"), kiri: P.mulai, kanan: P.tanggal, urai: cdUraiTanggal, tampil: cdTgl,
    banding: (a, b) => {
      const n = cfHari(b, a);
      if (n < 0) return { status: CD_ST.BEDA, catatan: tt("Selesainya tertulis sebelum mulainya.", "It is stated as completed before it started.") };
      if (P.lama && n < Math.floor(P.lama.v / 1440)) return { status: CD_ST.KONFIRMASI, catatan: tt(`Hanya ${n} hari, padahal lamanya ${cfLama(P.lama.v)}.`, `Only ${n} day(s), although the exposure is ${cfLama(P.lama.v)}.`) };
      return { status: CD_ST.COCOK };
    } });
  // Tanggal stuffing hanya ada di jadwal: fumigasi kontainernya lazim di hari yang sama
  const stuffing = ctx.jadwal && ctx.jadwal.mode === "export" ? ctx.jadwal.actual : "";
  if (stuffing && P.tanggal) tambah({ seksi: "PERLAKUAN", kunci: "stuffing", label: tt(`Hari ${sebut} & Stuffing`, `${sebut} & Stuffing Day`), kiri: { v: stuffing, s: { dok: tt("Jadwal", "Schedule"), kotak: "Stuffing" }, dariJadwal: true }, kanan: P.tanggal, urai: cdUraiTanggal, tampil: cdTgl,
    banding: (a, b) => {
      const n = cfHari(b, a);
      if (Math.abs(n) <= 1) return { status: CD_ST.COCOK, catatan: n ? tt("Selisih satu hari.", "One day apart.") : "" };
      return { status: CD_ST.KONFIRMASI, catatan: n > 0 ? tt(`${n} hari sesudah stuffing.`, `${n} days after stuffing.`) : tt(`${-n} hari sebelum stuffing.`, `${-n} days before stuffing.`) };
    } });

  // Gas / cara perlakuannya, dan kode yang sama di tanda IPPC pada kayunya
  const cara = P.fumigan || P.perlakuan;
  tambah({ seksi: "PERLAKUAN", kunci: "perlakuan", label: gas ? tt("Fumigan", "Fumigant") : tt("Cara Perlakuan", "Treatment"), kiri: { v: Object.keys(CF_PERLAKUAN), s: { dok: CF_ISPM15, kotak: tt("Perlakuan yang Diakui", "Approved Treatments") } }, kanan: cara ? { v: cara.v.teks, s: cara.s } : null, bisaUbah: false, tampil: (v) => (Array.isArray(v) ? v.join(" / ") : v),
    kosongKanan: tt(`Fumigan atau cara perlakuannya tidak tertulis di ${namaDok}.`, `The fumigant or treatment is not on the ${namaDok}.`),
    banding: () => (std ? { status: CD_ST.COCOK } : { status: CD_ST.KONFIRMASI, catatan: tt("Gas atau cara perlakuannya belum disebut jelas.", "The gas or treatment is not clearly stated.") }) });
  if (ispm) tambah({ seksi: "PERLAKUAN", kunci: "marka", label: tt("Tanda IPPC", "IPPC Mark"), kiri: std ? { v: tt(`Berkode ${kode}`, `Code ${kode}`), s: cara ? cara.s : null } : null, kanan: P.marka ? { v: P.marka.v.teks, s: P.marka.s } : null, bisaUbah: false,
    status: (a, b, adaA, adaB) => {
      if (!adaB) return { status: CD_ST.KURANG, catatan: tt("Tanda IPPC (kode negara, nomor penerbit, kode perlakuan) tidak tertulis.", "The IPPC mark (country code, producer number, treatment code) is not stated.") };
      const m = P.marka.v;
      if (!m.negara || !m.nomor || !m.kode) return { status: CD_ST.KONFIRMASI, catatan: tt("Tandanya belum lengkap. Isinya kode negara, nomor penerbit, dan kode perlakuan.", "The mark is incomplete. It holds the country code, producer number and treatment code.") };
      if (std && m.kode !== kode) return { status: CD_ST.BEDA, catatan: tt(`Tandanya berkode ${m.kode}, padahal perlakuannya ${std.nama}.`, `The mark says ${m.kode}, but the treatment is ${std.nama}.`) };
      return { status: CD_ST.COCOK };
    } });

  // Dosis, lama & suhu terhadap standarnya
  const suhu = P.suhu ? P.suhu.v : null;
  const dosisMin = kode === "MB" ? cfDosisMinimal(suhu) : null;
  const minimal = (v, satuan) => tt(`Minimal ${v} ${satuan}`, `At least ${v} ${satuan}`);
  const wajib = !ispm || !!(P.dosis || P.lama);
  if (gas) {
    const suhuTeks = suhu != null ? ` (${cdAngkaTeks(suhu, 1)} °C)` : "";
    tambah({ seksi: "PERLAKUAN", kunci: "dosis", label: tt("Dosis", "Dose Rate"), kiri: dosisMin ? { v: dosisMin, s: { dok: CF_ISPM15, kotak: `${std.nama}${suhuTeks}` } } : null, kanan: P.dosis || P.dosisPakai, urai: cdUraiAngka, tampil: (v, sisi) => (sisi === "kiri" ? minimal(cdAngkaTeks(v), "g/m³") : `${cdAngkaTeks(v)} g/m³`), kananWajib: wajib,
      kosongKiri: suhu != null && suhu < 10 ? tt("Di bawah 10 °C metil bromida tidak boleh dipakai.", "Methyl bromide may not be used below 10 °C.") : tt("Standar dosisnya bergantung pada gas dan suhunya.", "The standard dose depends on the gas and temperature."),
      banding: (a, b) => (b >= a ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA, catatan: tt("Di bawah dosis minimal.", "Below the minimum dose.") }) });
    if (P.dosis && P.dosisPakai) {
      // Di bawah 21 C dosis yang dipakai harus dinaikkan 8 g/m3 tiap 5 C
      const imbuh = suhu != null && suhu < 21 ? 8 * Math.ceil((21 - suhu) / 5) : 0;
      tambah({ seksi: "PERLAKUAN", kunci: "dosisPakai", label: tt("Dosis yang Dipakai", "Applied Dose Rate"), kiri: { v: P.dosis.v + imbuh, s: P.dosis.s }, kanan: P.dosisPakai, urai: cdUraiAngka, tampil: (v, sisi) => (sisi === "kiri" ? minimal(cdAngkaTeks(v), "g/m³") : `${cdAngkaTeks(v)} g/m³`),
        banding: (a, b) => (b >= a ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA, catatan: imbuh ? tt(`Suhunya di bawah 21 °C, jadi dosisnya harus ditambah ${imbuh} g/m³.`, `It is below 21 °C, so the dose must be raised by ${imbuh} g/m³.`) : tt("Kurang dari dosis yang ditentukan.", "Less than the prescribed dose.") }) });
    }
  }
  tambah({ seksi: "PERLAKUAN", kunci: "lama", label: gas ? tt("Lama Fumigasi", "Exposure Period") : tt("Lama Pemanasan", "Heating Time"), kiri: std ? { v: std.menit, s: sStd } : null, kanan: P.lama, urai: (v) => dfLama(v, ""), tampil: (v, sisi) => (sisi === "kiri" ? tt(`Minimal ${cfLama(v)}`, `At least ${cfLama(v)}`) : cfLama(v)), kananWajib: wajib,
    kosongKiri: tt("Standar lamanya bergantung pada cara perlakuannya.", "The standard time depends on the treatment."),
    banding: (a, b) => (b >= a ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA, catatan: tt("Kurang dari lama minimalnya.", "Shorter than the minimum time.") }) });
  if (P.suhu || !ispm) tambah({ seksi: "PERLAKUAN", kunci: "suhu", label: gas ? tt("Suhu Terendah", "Minimum Temperature") : tt("Suhu Inti Kayu", "Core Temperature"), kiri: std ? { v: std.suhu, s: sStd } : null, kanan: P.suhu, urai: (v) => dfSuhu(String(v)), tampil: (v, sisi) => (sisi === "kiri" ? minimal(cdAngkaTeks(v, 1), "°C") : `${cdAngkaTeks(v, 1)} °C`),
    kosongKiri: tt("Standar suhunya bergantung pada cara perlakuannya.", "The standard temperature depends on the treatment."),
    banding: (a, b) => (b >= a ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA, catatan: tt("Di bawah suhu minimalnya.", "Below the minimum temperature.") }) });
  if (P.tlv) tambah({ seksi: "PERLAKUAN", kunci: "tlv", label: tt("Sisa Gas (TLV)", "Final TLV Reading"), kiri: { v: CF_TLV_MAKS, s: { dok: tt("Metodologi DAFF", "DAFF Methodology"), kotak: "TLV" } }, kanan: P.tlv, urai: cdUraiAngka, tampil: (v, sisi) => (sisi === "kiri" ? tt(`Paling tinggi ${cdAngkaTeks(v)} ppm`, `At most ${cdAngkaTeks(v)} ppm`) : `${cdAngkaTeks(v)} ppm`),
    banding: (a, b) => (b <= a ? { status: CD_ST.COCOK } : { status: CD_ST.BEDA, catatan: tt("Sisa gasnya masih di atas batas aman.", "The remaining gas is still above the safe limit.") }) });

  // Pernyataan & pilihan bercentang di formulirnya
  if (ispm) tambah({ seksi: "PERLAKUAN", kunci: "rujukan", label: tt("Menyebut ISPM #15", "Refers to ISPM #15"), kiri: { v: tt("Dinyatakan", "Stated"), s: { dok: CF_ISPM15 } }, kanan: P.rujukan, bisaUbah: false,
    status: (a, b, adaA, adaB) => (adaB ? { status: CD_ST.COCOK } : { status: CD_ST.KONFIRMASI, catatan: tt("Standar ISPM #15 tidak disebut di sertifikatnya.", "The certificate does not mention the ISPM #15 standard.") }) });
  if (ispm) tambah({ seksi: "PERLAKUAN", kunci: "kulit", label: tt("Kayu Bebas Kulit", "Debarked Wood"), kiri: { v: tt("Dinyatakan", "Stated"), s: { dok: CF_ISPM15, kotak: tt("Kayu Tanpa Kulit", "Debarked Wood") } }, kanan: P.kulit ? { v: P.kulit.v, s: P.kulit.s } : null, bisaUbah: false,
    status: (a, b, adaA, adaB) => (adaB ? { status: CD_ST.COCOK } : { status: CD_ST.KONFIRMASI, catatan: tt("Pernyataan bahwa kayunya sudah bebas kulit tidak ditemukan.", "No statement that the wood is debarked was found.") }) });
  if (P.sasaran) {
    const pilih = cfPilihan(P.sasaran);
    tambah({ seksi: "PERLAKUAN", kunci: "sasaran", label: tt("Yang Difumigasi", "Target of Fumigation"), kiri: { v: "Packing", s: { dok: "ISPM#15", kotak: tt("Kemasan Kayu", "Wood Packaging") } }, kanan: pilih.length ? { v: pilih, s: P.sasaran.s } : null, bisaUbah: false,
      kosongKanan: tt("Belum ada pilihan yang dicentang.", "No option is ticked yet."),
      banding: () => (pilih.some((x) => /PACK|BOTH/i.test(x)) ? { status: CD_ST.COCOK } : { status: CD_ST.KONFIRMASI, catatan: tt("Kemasannya (Packing) tidak dicentang.", "The packing is not ticked.") }) });
  }
  if (P.cara) {
    const pilih = cfPilihan(P.cara);
    tambah({ seksi: "PERLAKUAN", kunci: "cara", label: tt("Cara Fumigasi", "How It Was Conducted"), kiri: null, kanan: pilih.length ? { v: pilih, s: P.cara.s } : null, bisaUbah: false,
      status: (a, b, adaA, adaB) => (!adaB ? { status: CD_ST.KURANG, catatan: tt("Belum ada pilihan yang dicentang.", "No option is ticked yet.") } : pilih.length > 1 ? { status: CD_ST.KONFIRMASI, catatan: tt("Lebih dari satu pilihan dicentang.", "More than one option is ticked.") } : { status: CD_ST.NA, catatan: tt(`Hanya di ${namaDok}.`, `Only on the ${namaDok}.`) }) });
  }
  if (P.syarat) {
    const pilih = cfPilihan(P.syarat);
    const ya = pilih.length === 1 && /^(?:yes|ya)/i.test(pilih[0]);
    tambah({ seksi: "PERLAKUAN", kunci: "syarat", label: tt("Syarat Plastik, Lapisan & Tebal Kayu", "Wrapping, Surface & Timber Thickness"), kiri: { v: "Yes", s: { dok: "AFAS", kotak: tt("Harus Memenuhi", "Must Conform") } }, kanan: pilih.length ? { v: pilih, s: P.syarat.s } : null, bisaUbah: false,
      kosongKanan: tt("Yes / No belum dicentang.", "Yes / No is not ticked yet."),
      banding: () => (ya ? { status: CD_ST.COCOK } : pilih.length > 1 ? { status: CD_ST.KONFIRMASI, catatan: tt("Yes dan No sama-sama dicentang.", "Both Yes and No are ticked.") } : { status: CD_ST.BEDA, catatan: tt("Dicentang No: kemasannya dinyatakan tidak memenuhi syarat.", "No is ticked: the packaging is declared not to conform.") }) });
  }

  // Pelaksana: hanya di sertifikatnya
  const info = (kunci, label, x) => x && tambah({ seksi: "INFO", kunci, label, kiri: null, kanan: x, bisaUbah: false, kosongKiri: tt(`Hanya di ${namaDok}.`, `Only on the ${namaDok}.`) });
  if (!ispm) tambah({ seksi: "PERLAKUAN", kunci: "registrasi", label: tt("No. Registrasi AFAS", "AFAS Registration No."), kiri: null, kanan: P.registrasi, bisaUbah: false,
    status: (a, b, adaA, adaB) => (!adaB ? { status: CD_ST.KURANG, catatan: tt("Nomor registrasi perusahaan fumigasinya tidak tertulis.", "The fumigation company's registration number is not stated.") } : /^[A-Z]{2}\d{4}(?:MB|SF)$/.test(cdAlnum(b)) ? { status: CD_ST.COCOK } : { status: CD_ST.KONFIRMASI, catatan: tt("Bentuknya biasanya kode negara, empat angka, lalu MB. Misalnya ID0000MB.", "It is usually the country code, four digits, then MB. For example ID0000MB.") }) });
  info("fumigator", tt("Perusahaan Fumigasi", "Fumigation Company"), P.fumigator ? { v: [P.fumigator.v, ispm && P.registrasi ? P.registrasi.v : ""].filter(Boolean).join(" · "), s: P.fumigator.s } : null);
  info("regFumigator", tt("No. Registrasi Fumigator", "Fumigator Reg. No."), P.regFumigator);
  info("tempat", tt(`Tempat ${sebut}`, `Place of ${sebut}`), P.tempat);
}

/* ---------------- barang ---------------- */

function cfBarang({ ctx, nama, P, A, C, J, namaAngkut, namaDok, tambah, rows }) {
  const adaCipl = C.barang.length > 0;
  const barangJ = !adaCipl && J.barang ? J.barang : null;
  const barang = adaCipl ? C.barang : barangJ ? barangJ.v : cdBarisJadiBarang(A.uraian ? A.uraian.v : []);
  const acuan = adaCipl ? "CIPL" : barangJ ? tt("Jadwal", "Schedule") : namaAngkut || "CIPL";
  cdBarisBarang(ctx, rows, { barang }, { hs: P.hs, uraian: P.uraian }, namaDok, { acuan, hsCadangan: A.hs || J.hs, dariJadwal: !!barangJ, hsWajib: false });
  /* Kata yang menempel karena spasinya terlewat ("PATTERN195/65R15"): isinya
     benar, penulisannya yang perlu dibetulkan. "195/65 R15" yang ditulis
     "195/65R15" sama saja. PDF tidak dinilai, karena jaraknya bisa hilang
     waktu dibaca. */
  if (!/\.pdf$/i.test(nama)) rows.filter((r) => r.grup === "BARANG" && r.status === CD_ST.COCOK && /^barang-/.test(r.kunci)).forEach((r) => {
    const kata = r.kiri.v.toUpperCase().split(/\s+/);
    const isi = r.kanan.v.toUpperCase();
    const rapat = kata.slice(1).map((k, i) => [kata[i], k]).filter(([a, b]) => a.length > 2 && b.length > 2 && /\d/.test(a.slice(-1) + b[0]) && !/^Z?R\d/.test(b) && isi.includes(a + b)).map((x) => x.join(""));
    if (rapat.length) Object.assign(r, { status: CD_ST.KONFIRMASI, catatan: tt(`Spasinya terlewat: ${rapat.join(", ")}.`, `Missing space: ${rapat.join(", ")}.`) });
  });

  /* Jumlah barang: angka di depan tiap baris dijumlah. Acuannya jumlah barang
     CIPL / jadwal bila satuannya sama; tanpa itu jumlah kemasannya sendiri.
     Baris yang terlewat atau dobel ketahuan dari sini. */
  const baris = (P.uraian ? P.uraian.v : []).map((x) => /^\s*(\d+(?:[.,]\d+)?)\s*([A-Z]+)/i.exec(x)).filter(Boolean);
  if (!baris.length || baris.length !== P.uraian.v.length) return;
  const satuan = (x) => (dkJenisKemasan(x) || {}).kode || cdAlnum(x);
  const satuanDok = [...new Set(baris.map((m) => satuan(m[2])))];
  if (satuanDok.length !== 1) return;
  const jumlah = baris.reduce((n, m) => n + dkAngka(m[1]), 0);
  const sama = (adaCipl || barangJ) && barang.every((b) => b.qty && satuan(b.satuan || "") === satuanDok[0]);
  const kemasan = P.kemasan || P.jumlah;
  tambah({ seksi: "BARANG", kunci: "jumlahBarang", label: tt("Jumlah Semua Barang", "Total Item Quantity"), kiri: sama ? { v: barang.reduce((n, b) => n + b.qty, 0), s: { dok: acuan, kotak: "Qty" }, dariJadwal: !!barangJ } : kemasan && kemasan.v.jumlah != null ? { v: kemasan.v.jumlah, s: kemasan.s } : null, kanan: { v: jumlah, s: { dok: P.uraian.s.dok, kotak: tt(`Dijumlah dari ${baris.length} Baris`, `Added up from ${baris.length} Lines`) } }, bisaUbah: false, angka: true, tampil: (v) => cdAngkaTeks(v),
    banding: (a, b) => {
      if (a === b) return { status: CD_ST.COCOK, selisih: 0 };
      return sama ? { status: CD_ST.BEDA, selisih: a - b, catatan: tt("Ada barang yang terlewat, dobel, atau salah jumlah.", "An item is missing, repeated or has the wrong quantity.") } : { status: CD_ST.KONFIRMASI, selisih: a - b, catatan: tt("Jumlah barangnya tidak sama dengan jumlah kemasannya. Satu kemasan bisa berisi lebih dari satu barang.", "The item quantity differs from the number of packages. One package may hold more than one item.") };
    } });
}

/* ---------------- ISPM <-> fumigasi ---------------- */

function cfSilang({ ctx, ispm, P, tambah }) {
  const dokLain = ispm ? ctx.fumigasi : ctx.ispm;
  if (!dokLain) return;
  const lain = dokLain.f;
  const baris = (kunci, label, opsi) => {
    if (!lain[kunci] || !P[kunci]) return;
    tambah(Object.assign({ seksi: "SILANG", kunci: `silang-${kunci}`, label, kiri: lain[kunci], kanan: P[kunci], bisaUbah: false }, opsi));
  };
  const angka = (satuan) => ({ tampil: (v) => `${cdAngkaTeks(v, 1)} ${satuan}`, banding: (a, b) => ({ status: a === b ? CD_ST.COCOK : CD_ST.BEDA }) });
  baris("tanggal", tt("Tanggal Fumigasi", "Fumigation Date"), { tampil: cdTgl, banding: CD_BANDING.tanggal });
  baris("terbit", tt("Tanggal Sertifikat", "Certificate Date"), { tampil: cdTgl, banding: (a, b) => (a === b ? { status: CD_ST.COCOK } : { status: CD_ST.KONFIRMASI, catatan: tt("Kedua sertifikat bertanggal lain.", "The two certificates have different dates.") }) });
  baris("dosis", tt("Dosis", "Dose Rate"), angka("g/m³"));
  baris("lama", tt("Lama Fumigasi", "Exposure Period"), { tampil: cfLama, banding: (a, b) => ({ status: a === b ? CD_ST.COCOK : CD_ST.BEDA }) });
  baris("registrasi", tt("No. Registrasi AFAS", "AFAS Registration No."), { banding: CD_BANDING.kode });
  baris("tempat", tt("Tempat Fumigasi", "Place of Fumigation"), { banding: (a, b) => {
    const r = cdSamaAlamat(a, b);
    return { status: r && r.status === CD_ST.COCOK ? CD_ST.COCOK : CD_ST.KONFIRMASI };
  } });
}
