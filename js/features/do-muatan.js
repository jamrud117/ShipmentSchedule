"use strict";

/* ------------------------------------------------------------------
   MUATAN TIAP MOBIL -- barang nomor berapa dibawa mobil yang mana
   (Surat Jalan Export, Lokal & Lokal Retur; 30 Des 2026)

   Begitu surat jalannya memakai dua mobil atau lebih, tiap baris
   kendaraan (vehicle-list.js) punya kotak Barang: "1-6" atau "1, 3, 5".
   Nomornya = kolom No surat jalannya. Tersimpan sebagai teks, sejajar
   dengan mobilnya: payload.vehicleItems = ["1-6", "7-12"], yang pertama
   milik `vehicle` -- tanpa migrasi. Bukan id barang: barang jadwal
   dihapus & disisipkan ulang tiap jadwalnya disimpan (gantiBarang,
   api.js), dan barang Input Manual tidak ber-id.

   YANG BELUM DISENTUH DIISI SENDIRI: barang yang belum punya mobil dibagi
   rata ke mobil-mobil itu, jadi mengetik satu mobil sudah menentukan
   sisanya. Yang diisi pengguna tidak pernah diubah -- juga yang
   dikosongkannya: semua kotak kosong = surat jalan tanpa pembagian.
   Baris tanpa nomor mobil & tanpa sopir belum dihitung mobil.

   Di bawahnya daftar barangnya dengan mobil di sampingnya -- sama seperti
   kolom Nopol cetakannya -- berikut yang janggal: belum punya mobil, ada
   di dua mobil, mobil tanpa barang. Itu hanya diingatkan; yang ditahan
   hanya isian yang tidak terbaca & nomor yang tidak ada (muatValidasi).

   Surat jalan tersimpan tanpa pembagian: kotaknya dibiarkan kosong saat
   dibuka untuk diubah sampai pengguna mengisi salah satunya, dan
   cetakannya tetap seperti dulu.
------------------------------------------------------------------ */

/* "1-6, 9" -> [1, 2, 3, 4, 5, 6, 9]; "" -> []; tidak terbaca -> null.
   Pemisahnya koma, titik koma, spasi, "dan"; rentangnya "-", "s/d", "sampai". */
function muatBaca(teks) {
  const potong = String(teks == null ? "" : teks)
    .toLowerCase()
    .replace(/\b(?:no|nomor|item|items|barang)\b\.?/g, " ")
    .replace(/\s*(?:[-\u2013\u2014]|s\s*[/.]?\s*d\b\.?|sampai|to)\s*/g, "-")
    .replace(/\b(?:dan|and)\b|[,;&+]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const nomor = new Set();
  for (const x of potong) {
    const m = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(x);
    if (!m) return null;
    const [dari, sampai] = [Number(m[1]), Number(m[2] || m[1])].sort((a, b) => a - b);
    if (!dari) return null;
    for (let i = dari; i <= sampai; i++) nomor.add(i);
  }
  return [...nomor].sort((a, b) => a - b);
}

// [1, 2, 3, 9] -> "1-3, 9"
function muatTulis(nomor) {
  const ruas = [];
  nomor.forEach((n) => {
    const r = ruas[ruas.length - 1];
    if (r && n === r[1] + 1) r[1] = n;
    else ruas.push([n, n]);
  });
  return ruas.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(", ");
}

/* `muatan`: nomor barang tiap mobil. Hasil: baris berurutan yang mobilnya
   sama jadi satu -- [{ dari (mulai 0), n, mobil: [urutan mobil] }]; mobil
   kosong = belum punya mobil. */
function muatKelompok(muatan, jumlah) {
  const hasil = [];
  for (let i = 0; i < jumlah; i++) {
    const mobil = muatan.flatMap((m, j) => (m.includes(i + 1) ? [j] : []));
    const akhir = hasil[hasil.length - 1];
    if (akhir && akhir.mobil.join() === mobil.join()) akhir.n++;
    else hasil.push({ dari: i, n: 1, mobil });
  }
  return hasil;
}

/* Pembagian sebuah surat jalan berbarang `jumlah`, untuk cetakan & detail:
   { mobil, kelompok, kosong: mobil yang tidak membawa satu pun }.
   null = satu mobil saja, atau belum dibagi. */
function sjMuatan(p, jumlah) {
  const mobil = sjDaftarMobil(p);
  if (mobil.length < 2 || !mobil.some((m) => m.muat)) return null;
  const kelompok = muatKelompok(mobil.map((m) => muatBaca(m.muat) || []), jumlah);
  return { mobil, kelompok, kosong: mobil.filter((m, j) => !kelompok.some((k) => k.mobil.includes(j))) };
}

/* ---------- form ---------- */

// Baris kendaraan di form, dari atas
const muatBaris = () =>
  $$("#vehicleList .veh-baris").map((el) => {
    const [nopol, sopir, muat] = el.querySelectorAll("input");
    return { nopol, sopir, muat };
  });
// Barang surat jalan yang sedang diisi, urut & bernomor seperti tercetak
const muatBarang = () => (doManual() ? sjBarisManual({ items: doLines }) : sjBarisBarang(doJadwal()));

// false: surat jalan tersimpan tanpa pembagian sedang diubah -- tidak diisi sendiri sampai pengguna mengisinya
let muatIsiSendiri = true;

/* Isi tiap mobil sekarang: { barang, baris: [{ nopol, sopir, muat, nama,
   sendiri, nomor }] }. `sendiri` (data-sendiri di kotaknya) = belum
   disentuh pengguna; nomor null = ketikannya tidak terbaca. */
function muatKeadaan() {
  const barang = muatBarang();
  const baris = muatBaris().map((b, i) => {
    const sendiri = "sendiri" in b.muat.dataset;
    const nopol = b.nopol.value.trim();
    const namaSopir = b.sopir.value.trim();
    const ketikan = sendiri ? "" : b.muat.value.trim();
    return Object.assign(b, { sendiri, namaSopir, ada: !!(nopol || namaSopir || ketikan), nama: nopol || tt(`Mobil ${i + 1}`, `Vehicle ${i + 1}`), nomor: muatBaca(ketikan) });
  });
  return { barang, baris };
}

// Kotak yang belum disentuh pengguna: sisa barangnya dibagi rata
function muatBagi({ barang, baris }) {
  const terima = baris.filter((b) => b.ada && b.sendiri);
  const sisa = barang.map((_, i) => i + 1).filter((n) => !baris.some((b) => b.nomor.includes(n)));
  let mulai = 0;
  terima.forEach((b, i) => {
    const n = Math.floor(sisa.length / terima.length) + (i < sisa.length % terima.length ? 1 : 0);
    b.nomor = sisa.slice(mulai, (mulai += n));
  });
  baris.filter((b) => b.sendiri).forEach((b) => (b.muat.value = muatTulis(b.nomor)));
}

/* Yang perlu dibetulkan ("galat": suratnya ditahan) & yang hanya
   diingatkan. `kelompok` = pembagian sekarang. */
function muatPesan({ barang, baris }, kelompok) {
  const jumlah = barang.length;
  const pesan = [];
  baris.forEach((b) => {
    const lebih = b.nomor && jumlah ? b.nomor.filter((n) => n > jumlah) : [];
    if (!b.nomor) pesan.push({ b, galat: true, teks: tt(`Barang ${b.nama} tidak terbaca. Tulis nomornya, misalnya 1-6 atau 1, 3, 5.`, `The items of ${b.nama} can't be read. Type their numbers, e.g. 1-6 or 1, 3, 5.`) });
    else if (lebih.length) pesan.push({ b, galat: true, teks: tt(`Barang no. ${muatTulis(lebih)} tidak ada. Nomor terakhirnya ${jumlah}.`, `There is no item no. ${muatTulis(lebih)}. The last one is ${jumlah}.`) });
  });
  if (!jumlah || pesan.length) return pesan;
  if (!baris.some((b) => b.nomor.length)) return [{ teks: tt("Belum dibagi. Isi nomor barangnya supaya tercetak di samping mobil yang membawanya.", "Not divided yet. Fill in the item numbers so they are printed beside the vehicle that carries them.") }];
  const nomorDari = (cocok) => kelompok.filter((k) => cocok(k.mobil.length)).flatMap((k) => Array.from({ length: k.n }, (_, i) => k.dari + i + 1));
  const tanpa = nomorDari((n) => !n);
  const ganda = nomorDari((n) => n > 1);
  if (tanpa.length) pesan.push({ teks: tt(`Barang ${muatTulis(tanpa)} belum punya mobil.`, tanpa.length > 1 ? `Items ${muatTulis(tanpa)} have no vehicle yet.` : `Item ${tanpa} has no vehicle yet.`) });
  if (ganda.length) pesan.push({ teks: tt(`Barang ${muatTulis(ganda)} ada di lebih dari satu mobil.`, ganda.length > 1 ? `Items ${muatTulis(ganda)} are on more than one vehicle.` : `Item ${ganda} is on more than one vehicle.`) });
  baris.filter((b) => b.ada && !b.nomor.length).forEach((b) => pesan.push({ teks: tt(`${b.nama} belum membawa barang.`, `${b.nama} has no items yet.`) }));
  return pesan;
}

/* Kotak, daftar, dan pesannya mengikuti isi form. Dipanggil tiap mobil,
   jadwal, jenis DO, atau barangnya berubah. */
function muatSegarkan() {
  const baris = muatBaris();
  const wadah = $("#doMuatan");
  if (!wadah || !baris.length) return;
  const banyak = baris.length > 1;
  baris.forEach((b) => (b.muat.disabled = !banyak));
  if (!banyak) {
    wadah.hidden = true;
    return;
  }
  const kini = muatKeadaan();
  const terbaca = kini.baris.every((b) => b.nomor);
  // Setengah diketik ("1-"): kotak lain & daftarnya menunggu
  if (!terbaca && kini.baris.some((b) => !b.nomor && document.activeElement === b.muat)) return;
  if (muatIsiSendiri && terbaca) muatBagi(kini);
  const kelompok = muatKelompok(kini.baris.map((b) => b.nomor || []), kini.barang.length);
  const pesan = muatPesan(kini, kelompok);
  kini.baris.forEach((b) => b.muat.classList.toggle("is-invalid", pesan.some((p) => p.b === b)));
  const mobil = kini.baris.filter((b) => b.ada).length;
  wadah.hidden = !pesan.length && (mobil < 2 || !kini.barang.length);
  if (wadah.hidden) return;
  $("#doMuatanJumlah").textContent = kini.barang.length
    ? tt(`${kini.barang.length} barang, ${mobil} mobil`, `${kini.barang.length} ${kini.barang.length === 1 ? "item" : "items"}, ${mobil} ${mobil === 1 ? "vehicle" : "vehicles"}`)
    : "";
  $("#doMuatanIsi").innerHTML = kelompok
    .map((k) => {
      const pembawa = k.mobil.map((j) => kini.baris[j]);
      const isi = pembawa.length
        ? pembawa.map((b) => `<b>${escapeHtml(b.nama)}</b>${b.namaSopir ? `<small>${escapeHtml(b.namaSopir)}</small>` : ""}`).join("")
        : `<span>${escapeHtml(tt("Belum ada", "None yet"))}</span>`;
      const sel = `<td class="do-muatan-mobil${pembawa.length === 1 ? "" : " is-janggal"}" rowspan="${k.n}">${isi}</td>`;
      return kini.barang
        .slice(k.dari, k.dari + k.n)
        .map((x, i) => `<tr${i ? "" : ' class="is-awal"'}><td class="do-muatan-no">${k.dari + i + 1}</td><td>${escapeHtml(x.nama)}</td><td class="do-muatan-qty">${escapeHtml(x.qty)}</td>${i ? "" : sel}</tr>`)
        .join("");
    })
    .join("");
  $("#doMuatanPesan").innerHTML = pesan
    .map((p) => `<span class="${p.galat ? "is-galat" : ""}"><i class="bi ${p.galat ? "bi-exclamation-circle" : "bi-exclamation-triangle"}" aria-hidden="true"></i>${escapeHtml(p.teks)}</span>`)
    .join("");
}

// Dipanggil validateDocNumForm: yang tidak terbaca & nomor yang tidak ada menahan surat jalannya
function muatValidasi() {
  if (muatBaris().length < 2) return [];
  return muatPesan(muatKeadaan(), []).filter((p) => p.galat).map((p) => {
    p.b.muat.classList.add("is-invalid");
    return p.teks;
  });
}

// Isi kotak Barang tiap baris, untuk disimpan (sejajar barisnya; satu mobil = tidak ada)
const muatNilai = () => {
  const baris = muatBaris();
  return baris.length < 2 ? [] : baris.map((b) => {
    const nomor = muatBaca(b.muat.value);
    return nomor ? muatTulis(nomor) : b.muat.value.trim();
  });
};

/* Kotak Barang di draf form (dnFotoDraf): isinya berikut mana yang belum
   disentuh pengguna. Baris tanpa foto = belum disentuh. */
const muatFoto = () => ({ isiSendiri: muatIsiSendiri, baris: muatBaris().map((b) => ({ isi: b.muat.value, sendiri: "sendiri" in b.muat.dataset })) });
function muatPulihkan(foto) {
  muatIsiSendiri = foto.isiSendiri;
  muatBaris().forEach((b, i) => {
    const x = foto.baris[i] || { isi: "", sendiri: true };
    b.muat.value = x.isi;
    b.muat.toggleAttribute("data-sendiri", x.sendiri);
    b.muat.classList.remove("is-invalid");
  });
  muatSegarkan();
}
/* Dari surat jalan tersimpan (`daftar` = vehicleItems, boleh kosong) atau
   -- tanpa `daftar` -- kembali ke form baru yang mengisi sendiri. */
function muatSetel(daftar) {
  const terbagi = !!daftar && daftar.some((x) => String(x || "").trim());
  muatPulihkan({ isiSendiri: !daftar || terbagi, baris: terbagi ? muatBaris().map((_, i) => ({ isi: daftar[i] || "", sendiri: false })) : [] });
}

const muatWadah = document.getElementById("vehicleList");
if (muatWadah) {
  muatWadah.addEventListener("input", (e) => {
    if (e.target.matches("[data-veh-muat]")) {
      delete e.target.dataset.sendiri;
      if (e.target.value.trim()) muatIsiSendiri = true;
    }
    muatSegarkan();
  });
  // Ditinggalkan: "1 - 6" dirapikan jadi "1-6"; ketikan yang tidak terbaca baru ditegur sekarang
  muatWadah.addEventListener("focusout", (e) => {
    if (!e.target.matches("[data-veh-muat]")) return;
    const nomor = muatBaca(e.target.value);
    if (nomor) e.target.value = muatTulis(nomor);
    setTimeout(muatSegarkan, 0); // fokusnya baru berpindah sesudah ini
  });
  // Isian mesin langsung bisa ditimpa
  muatWadah.addEventListener("focusin", (e) => {
    if (e.target.matches("[data-veh-muat][data-sendiri]")) e.target.select();
  });
}
