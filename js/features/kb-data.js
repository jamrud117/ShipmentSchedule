"use strict";

/* ==================================================================
   DATA KAWASAN BERIKAT (MODUL_KB): tabel kb_* di Supabase
   (migration-kawasan-berikat.sql)

   Satu pintu untuk membaca & menulisnya. Hak akses dijaga database (RLS):
   Exim menulis semuanya, PPIC stoknya, role lain & petugas Bea Cukai hanya
   membaca. Buku mutasi hanya ditambah: yang salah dibatalkan, tidak
   diubah (kbBatalkanMutasi).

   kbData = salinan di memori yang dipakai halaman; null = belum dimuat.
   Perubahan pengguna lain tiba lewat realtime (kbPasangRealtime).
================================================================== */
const KB_MIGRASI = "migration-kawasan-berikat.sql";
const kbData = {
  terpasang: null, // tabelnya sudah ada di database? (null = belum diperiksa)
  dokumen: null, //   [baris kb_dokumen tanpa isi & respon], terbaru dulu
  barang: null, //    [baris kb_barang], urut kode
  konversi: null, //  [baris kb_konversi]
};

// Kalimat untuk pengguna; rinciannya di konsol
function kbGalat(e) {
  console.error("Kawasan Berikat:", e);
  const teks = [e && e.code, e && e.message, e && e.details].filter(Boolean).join(" ");
  if (/42P01|PGRST205|PGRST202|could not find the (table|function)|does not exist/i.test(teks)) {
    return tt(`Tabelnya belum ada. Jalankan ${KB_MIGRASI} di Supabase.`, `The tables do not exist yet. Run ${KB_MIGRASI} in Supabase.`);
  }
  if (/42501|row-level security|permission denied/i.test(teks)) return tt("Role Anda tidak boleh mengubah data ini.", "Your role is not allowed to change this data.");
  if (/kb_mutasi_dokumen_idx/.test(teks)) return tt("Dokumen ini sudah dicatat di IT Inventory.", "This document is already recorded in IT Inventory.");
  if (/kb_dokumen_aju_idx/.test(teks)) return tt("Nomor aju ini sudah dipakai dokumen lain.", "This AJU number is already used by another document.");
  if (/23503/.test(teks)) return tt("Kode barang ini masih dipakai di mutasi atau konversi.", "This item code is still used in a movement or conversion.");
  if (/23505/.test(teks)) return tt("Data yang sama sudah ada.", "The same data already exists.");
  return tt("Belum tersimpan. Periksa koneksi, lalu coba lagi.", "Not saved. Check your connection, then try again.");
}
// Melempar galat Supabase sebagai pengecualian; hasil datanya dikembalikan
async function kbJalankan(kueri) {
  const { data: hasil, error } = await kueri;
  if (error) throw error;
  return hasil;
}

/* ---------- terpasang? ---------- */

async function kbPeriksaTabel() {
  const { error } = await supabaseClient.from("kb_barang").select("kode").limit(1);
  if (error && !/42P01|PGRST205|could not find the table|does not exist/i.test([error.code, error.message].join(" "))) throw error;
  kbData.terpasang = !error;
  if (kbData.terpasang) kbPasangRealtime();
  return kbData.terpasang;
}

/* ---------- dokumen ---------- */

const KB_KOLOM_DOKUMEN = "id, jenis, arah, nomor_aju, tanggal_aju, status, jalur, nomor_daftar, tanggal_daftar, nomor_sppb, tanggal_sppb, tanggal_selesai, pihak, shipment_id, asal_id, versi, created_at, updated_at";
async function kbMuatDokumen() {
  const { data: baris, error } = await ambilSemuaBaris((o) => supabaseClient.from("kb_dokumen").select(KB_KOLOM_DOKUMEN, o).order("created_at", { ascending: false }).order("id"));
  if (error) throw error;
  return (kbData.dokumen = baris);
}
const kbBukaDokumen = (id) => kbJalankan(supabaseClient.from("kb_dokumen").select("*").eq("id", id).maybeSingle());

// Baris yang baru ditulis tab ini dipasang ke daftarnya; gemanya lewat realtime dilewati
function kbPasangDokumen({ isi, respon, ...ringkas }) {
  realtimeCatatTulis("kb_dokumen", ringkas.id);
  if (kbData.dokumen) realtimePasangBaris(kbData.dokumen, ringkas.id, ringkas);
}
/* id kosong = baru. versi = versi yang dibuka: kalau sudah naik (diubah
   pengguna lain), tidak ada yang ditulis dan hasilnya null. */
async function kbSimpanDokumen(id, kolom, versi) {
  const tabel = supabaseClient.from("kb_dokumen");
  const baris = id
    ? await kbJalankan(tabel.update(kolom).eq("id", id).eq("versi", versi).select())
    : await kbJalankan(tabel.insert(kolom).select());
  if (!baris.length) return null;
  kbPasangDokumen(baris[0]);
  return baris[0];
}
async function kbHapusDokumen(id) {
  const baris = await kbJalankan(supabaseClient.from("kb_dokumen").delete().eq("id", id).select("id"));
  if (baris.length && kbData.dokumen) realtimePasangBaris(kbData.dokumen, id, null);
  return baris.length > 0;
}
const kbNomorAju = (jenis, perusahaan, tanggal) => kbJalankan(supabaseClient.rpc("kb_nomor_aju", { p_jenis: jenis, p_perusahaan: perusahaan, p_tanggal: tanggal }));

/* ---------- barang & konversi ---------- */

async function kbMuatBarang(ulang) {
  if (kbData.barang && !ulang) return kbData.barang;
  const { data: baris, error } = await ambilSemuaBaris((o) => supabaseClient.from("kb_barang").select("kode, nama, kelompok, satuan, hs_code, keterangan", o).order("kode"));
  if (error) throw error;
  return (kbData.barang = baris);
}
const kbBarangDari = (kode) => (kbData.barang || []).find((b) => b.kode === kode) || null;
async function kbSimpanBarang(kodeLama, barang) {
  const tabel = supabaseClient.from("kb_barang");
  await kbJalankan(kodeLama ? tabel.update(barang).eq("kode", kodeLama) : tabel.insert(barang));
  await kbMuatBarang(true);
}
async function kbHapusBarang(kode) {
  await kbJalankan(supabaseClient.from("kb_barang").delete().eq("kode", kode));
  await kbMuatBarang(true);
}
async function kbMuatKonversi(ulang) {
  if (kbData.konversi && !ulang) return kbData.konversi;
  const { data: baris, error } = await ambilSemuaBaris((o) => supabaseClient.from("kb_konversi").select("id, kode_jadi, kode_bahan, pakai, sisa_persen", o).order("kode_jadi").order("kode_bahan"));
  if (error) throw error;
  return (kbData.konversi = baris);
}
// Konversi satu barang jadi diganti seluruhnya: yang tidak ada lagi di daftarnya dihapus
async function kbSimpanKonversi(kodeJadi, daftar) {
  const tabel = () => supabaseClient.from("kb_konversi");
  const dibuang = (kbData.konversi || []).filter((k) => k.kode_jadi === kodeJadi && !daftar.some((d) => d.kode_bahan === k.kode_bahan)).map((k) => k.id);
  if (daftar.length) await kbJalankan(tabel().upsert(daftar.map((d) => ({ kode_jadi: kodeJadi, ...d })), { onConflict: "kode_jadi,kode_bahan" }));
  if (dibuang.length) await kbJalankan(tabel().delete().in("id", dibuang));
  await kbMuatKonversi(true);
}

/* ---------- mutasi ---------- */

const kbBaruTransaksi = () => crypto.randomUUID();
// Semua baris satu kejadian dikirim sekaligus: semuanya masuk, atau tidak satu pun
const kbCatatMutasi = (baris) => kbJalankan(supabaseClient.from("kb_mutasi").insert(baris));
const kbBatalkanMutasi = (transaksi, alasan) => kbJalankan(supabaseClient.rpc("kb_batalkan", { p_transaksi: transaksi, p_alasan: alasan }));

/* Mutasi sebuah rentang, terbaru dulu. o: { dari, sampai, jenis: [...],
   kode, dokumen } -- yang kosong tidak menyaring. */
async function kbMuatMutasi(o) {
  const { data: baris, error } = await ambilSemuaBaris((opsi) => {
    let q = supabaseClient.from("kb_mutasi").select("*", opsi).order("tanggal", { ascending: false }).order("nomor", { ascending: false });
    if (o.dari) q = q.gte("tanggal", o.dari);
    if (o.sampai) q = q.lte("tanggal", o.sampai);
    if (o.jenis) q = q.in("jenis", o.jenis);
    if (o.kode) q = q.eq("kode_barang", o.kode);
    if (o.dokumen) q = q.eq("dokumen_id", o.dokumen);
    return q;
  });
  if (error) throw error;
  return baris;
}
const kbLaporanMutasi = (dari, sampai, kelompok) => kbJalankan(supabaseClient.rpc("kb_laporan_mutasi", { p_dari: dari, p_sampai: sampai, p_kelompok: kelompok || null }));
const kbSimpanOpname = (baris) => kbJalankan(supabaseClient.from("kb_opname").upsert(baris, { onConflict: "tanggal,kode_barang" }));
const kbMuatLog = () => kbJalankan(supabaseClient.from("kb_log").select("*").order("id", { ascending: false }).limit(300));

/* ---------- pembaruan langsung ---------- */

/* Penggambar tab yang sedang terbuka: fn(tabel, id baris yang berubah).
   Salinannya sudah diperbarui saat dipanggil; gagal diambil = yang lama
   tetap tampil. */
const kbSaatData = [];
function kbPasangRealtime() {
  const muat = { kb_dokumen: () => kbData.dokumen && kbMuatDokumen(), kb_barang: () => kbData.barang && kbMuatBarang(true), kb_mutasi: () => null };
  Object.keys(muat).forEach((tabel) => {
    if (!realtimeTambah(tabel)) return;
    let tunda = 0;
    let berubah = [];
    realtimeDaftar(tabel, (k) => {
      if (k.sendiri) return;
      berubah.push(String(k.id));
      clearTimeout(tunda);
      tunda = setTimeout(async () => {
        const id = berubah;
        berubah = [];
        try {
          await muat[tabel]();
        } catch (e) {
          return console.error(`Realtime ${tabel}:`, e);
        }
        kbSaatData.forEach((fn) => fn(tabel, id));
      }, RT_JEDA.umum);
    });
  });
}
