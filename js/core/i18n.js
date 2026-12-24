"use strict";

/* ------------------------------------------------------------------
   DUA BAHASA: Indonesia & Inggris

   CAKUPAN: teks PANDUAN — keterangan di bawah isian, penjelasan
   panel, keadaan kosong, dan tips. Bukan label field satu-dua kata
   (No. SPPB, ETD, Qty), yang sudah sama-sama dimengerti kedua bahasa
   dan justru membingungkan kalau berganti-ganti dengan dokumen
   kepabeanan yang dipegang pengguna.

   CARA PAKAI DI HTML: beri elemen atribut data-i18n="kunci". Isinya
   diganti tiap kali bahasa berubah, jadi teks di HTML cukup ditulis
   sebagai cadangan kalau kuncinya belum ada.

   CARA PAKAI DI JS: t("kunci") atau t("kunci", { nama: nilai }).
------------------------------------------------------------------ */

const I18N_LANG_KEY = "exim.lang";

const I18N = {
  id: {

    // -- Bilah atas & menu akun
    "nav.overview": "Ringkasan",
    "nav.schedule": "Jadwal",
    "nav.docnum": "No. Dokumen",
    "nav.hscode": "HS Code",
    "nav.masterlist": "Masterlist",
    "nav.banding": "Banding Quotation",
    "nav.checker": "Cek Dokumen",
    "nav.accounts": "Akun",
    "menu.language": "Bahasa",
    "menu.theme": "Tampilan",
    "menu.logout": "Keluar",

    // -- Halaman HS Code
    "hscode.list.title": "Daftar HS Code",
    "hscode.reload": "Muat ulang",
    "hscode.add.button": "Tambah HS Code",
    "hscode.sub": "Nama barang dan HS Code yang pernah dipakai. Dicari lewat tombol cari di kolom HS Code pada Daftar Barang.",
    "hscode.empty.search": "Tidak ada yang cocok dengan pencarian.",
    "hscode.empty.none": "Belum ada HS Code. Tambahkan lewat tombol Tambah HS Code di atas.",
    "hscode.loading": "Memuat database HS Code…",
    "hscode.loadFail":
      "Daftar HS Code gagal dimuat. Pastikan migration-hs-code-database.sql sudah dijalankan di Supabase.",
    "hscode.pager.showing": "Menampilkan {awal} dari {total} HS Code",
    "hscode.pager.perPage": "Per halaman",
    "hscode.count": "HS Code tersimpan",

    // -- Label isian, kolom tabel & pilihan dropdown
    "f.approved.by.1.jabatan": "Approved By — Jabatan",
    "f.approved.by.1.nama": "Approved By — Nama",
    "f.bruto.kg": "Bruto (Kg)",
    "f.checked.by.jabatan": "Checked By — Jabatan",
    "f.checked.by.nama": "Checked By — Nama",
    "f.dimensi": "Dimensi",
    "f.direct": "Direct",
    "f.eta.estimasi.tiba": "ETA (Estimasi Tiba)",
    "f.etd.estimasi.berangkat": "ETD (Estimasi Berangkat)",
    "f.fasilitas": "Fasilitas",
    "f.freight.usd": "Freight (USD)",
    "f.harga.unit.usd": "Harga/Unit (USD)",
    "f.insurance.usd": "Insurance (USD)",
    "f.isi.ringkas": "Isi Ringkas",
    "f.jadwal.export.ditautkan": "Jadwal Export Ditautkan",
    "f.jadwal.terkait": "Jadwal Terkait",
    "f.jam.eta": "Jam ETA",
    "f.jam.etd": "Jam ETD",
    "f.jenis.barang": "Jenis Barang",
    "f.jenis.kemasan": "Jenis Kemasan",
    "f.jenis.muatan": "Jenis Muatan",
    "f.kemasan": "Kemasan",
    "f.keterangan": "Keterangan",
    "f.kontainer": "No. Kontainer",
    "f.seal": "No. Seal",
    "f.tipe.kontainer": "Tipe Kontainer",
    "f.kronologi.catatan": "Kronologi & Catatan",
    "f.lampiran": "Lampiran",
    "f.laut.vessel": "Laut (Vessel)",
    "f.mata.uang": "Mata Uang",
    "f.moda.transportasi": "Moda Transportasi",
    "f.nama.barang": "Nama Barang",
    "f.nama.forwarder": "Nama Forwarder",
    "f.nama.shipper": "Nama Shipper",
    "f.netto.kg": "Netto (Kg)",
    "f.nilai": "Nilai",
    "f.no.aju": "No. Aju",
    "f.no.invoice": "No. Invoice",
    "f.no.kendaraan": "No. Kendaraan",
    "f.no.si": "No. SI",
    "f.no.sppb": "No. SPPB",
    "f.nomor.billing": "Nomor Billing",
    "f.pelabuhan.asal": "Pelabuhan Asal",
    "f.pic.forwarder": "PIC Forwarder",
    "f.pilih": "Pilih…",
    "f.rincian": "Rincian",
    "f.satuan": "Satuan",
    "f.semua.status": "Semua Status",
    "f.seri": "Seri",
    "f.si.ditujukan.ke": "SI Ditujukan Ke",
    "f.status": "Status",
    "f.subtotal.usd": "Subtotal (USD)",
    "f.tanggal.sppb": "Tanggal SPPB",
    "f.tipe.rute": "Tipe Rute",
    "f.transit.singgah": "Transit (Singgah)",
    "f.udara.pesawat": "Udara (Pesawat)",
    "f.update.eta": "Update ETA",
    "f.update.etd": "Update ETD",

    // -- Label yang dipakai dari JS (kartu & judul per-buku)
    "f.daftar.jadwal.pengiriman.export": "Daftar Jadwal Pengiriman Export",
    "f.daftar.jadwal.pengiriman.import": "Daftar Jadwal Pengiriman Import",
    "f.edit.jadwal.export": "Ubah Jadwal Export",
    "f.edit.jadwal.import": "Ubah Jadwal Import",
    "f.jam.in.factory": "Jam In Factory",
    "f.jam.stuffing": "Jam Stuffing",
    "f.nama.buyer.consignee": "Nama Buyer / Consignee",
    "f.pelabuhan.muat": "Pelabuhan Muat",
    "f.pelabuhan.tujuan": "Pelabuhan Tujuan",
    "f.rute": "Rute",
    "f.tambah.jadwal.export": "Tambah Jadwal Export",
    "f.tambah.jadwal.import": "Tambah Jadwal Import",
    "f.tanggal.in.factory": "Tanggal In Factory",
    "f.tanggal.stuffing": "Tanggal Stuffing",
    "f.terminal.asal": "Terminal Asal",
    "f.terminal.muat": "Terminal Muat",
    "f.terminal.tujuan": "Terminal Tujuan",
    "f.total.bruto": "Total Bruto",
    "f.total.netto": "Total Netto",

    // -- Pesan singkat (toast)
    "m.akun.viewer.tidak.bisa.mengubah.data": "Akun Viewer hanya bisa melihat data.",
    "m.catatan.ditambahkan": "Catatan ditambahkan.",
    "m.data.invoice.tidak.ditemukan": "Data invoice tidak ditemukan.",
    "m.data.pengajuan.dana.tidak.ditemukan": "Pengajuan dana ini tidak ditemukan.",
    "m.data.surat.jalan.tidak.ditemukan": "Data surat jalan tidak ditemukan.",
    "m.estimated.delivery.dihitung.ulang.otomatis": "Est. Delivery dihitung ulang otomatis.",
    "m.estimated.delivery.dikunci.mode.berpindah.ke.m": "Tanggalnya diketik sendiri, jadi Est. Delivery dikunci (Manual).",
    "m.estimated.delivery.dikunci.mode.manual": "Est. Delivery dikunci (mode Manual).",
    "m.eta.dihitung.ulang.otomatis": "ETA dihitung ulang otomatis.",
    "m.eta.diketik.manual.mode.eta.berpindah.ke.manua": "ETA diketik sendiri, jadi tidak dihitung otomatis lagi (Manual).",
    "m.eta.diketik.manual.mode.eta.jadwal.ini.berpind": "ETA diketik sendiri, jadi ETA jadwal ini tidak dihitung otomatis lagi (Manual).",
    "m.file.excel.ini.tidak.punya.data.cuma.header.at": "Berkas Excel ini kosong atau hanya berisi judul kolom.",
    "m.file.excel.ini.tidak.punya.sheet.sama.sekali": "Berkas Excel ini tidak berisi lembar apa pun.",
    "m.gagal.membaca.file.excel.ini.pastikan.formatny": "Berkas Excel ini tidak bisa dibaca. Pastikan formatnya sama dengan template Bulk.",
    "m.gagal.menghapus": "Gagal dihapus. Coba lagi.",
    "m.gagal.menghapus.data.dari.database": "Data gagal dihapus. Coba lagi.",
    "m.gagal.mengimpor.data.ke.database": "Data gagal diimpor. Coba lagi.",
    "m.gagal.mengubah.peran.perubahan.dibatalkan": "Peran gagal diubah. Coba lagi.",
    "m.gagal.menyimpan.hs.code.baru": "HS Code baru gagal disimpan. Coba lagi.",
    "m.gagal.menyimpan.jadwal.ke.database": "Jadwal gagal disimpan. Coba lagi.",
    "m.gagal.menyimpan.perubahan": "Perubahan gagal disimpan. Coba lagi.",
    "m.gagal.menyimpan.perubahan.ke.database.memuat.u": "Perubahan gagal disimpan. Datanya dimuat ulang.",
    "m.halaman.kelola.akun.hanya.untuk.peran.exim": "Halaman Akun hanya untuk peran Exim.",
    "m.hanya.peran.exim.yang.boleh.mengubah.jadwal": "Hanya peran Exim yang bisa mengubah jadwal.",
    "m.invoice.ini.belum.ditautkan.ke.jadwal.export.d": "Invoice ini belum ditautkan ke jadwal Export, jadi daftar barangnya tercetak kosong.",
    "m.isian.nomor.berhasil.diperbarui": "Perubahan tersimpan.",
    "m.jadwal.berhasil.dihapus": "Jadwal dihapus.",
    "m.jadwal.berhasil.disimpan": "Jadwal tersimpan.",
    "m.jadwal.yang.ditautkan.tidak.ditemukan.daftar.b": "Jadwal yang ditautkan tidak ditemukan, jadi daftar barangnya kosong.",
    "m.kronologi.diperbarui": "Kronologi diperbarui.",
    "m.minimal.harus.ada.1.barang.dalam.pengiriman.in": "Jadwal ini harus berisi minimal 1 barang.",
    "m.mohon.isi.etd.dan.eta.terlebih.dahulu": "Isi ETD dan ETA dulu.",
    "m.mohon.isi.minimal.1.nama.barang.pada.tab.dafta": "Isi minimal 1 nama barang di tab Daftar Barang.",
    "m.nama.username.diperbarui": "Nama dan username diperbarui.",
    "m.nomor.berikutnya.harus.angka.minimal.1": "Nomor berikutnya harus angka, minimal 1.",
    "m.panel.jenis.dokumen.ini.tidak.ditemukan": "Halaman jenis dokumen ini tidak ditemukan. Muat ulang halaman.",
    "m.peran.sendiri.tidak.bisa.diubah.dari.halaman.i": "Peran sendiri tidak bisa diubah dari halaman ini.",
    "m.perubahan.tersimpan": "Perubahan tersimpan.",
    "m.pilih.file.excel.dulu": "Pilih berkas Excel dulu.",
    "m.pintasan.ctrl.k.cari.cepat.pencarian.n.jadwal.": "Pintasan: Ctrl+K cari cepat · / pencarian · N jadwal baru · T kembali ke atas · Ctrl/Alt+PgUp/PgDn pindah tab · Ctrl+H riwayat No. Dokumen",
    "m.sesi.berakhir.karena.tidak.ada.aktivitas": "Anda keluar otomatis karena tidak ada aktivitas.",
    "m.sesi.dilanjutkan": "Anda tetap masuk.",
    "m.tidak.ada.barang.untuk.disalin": "Tidak ada barang untuk disalin.",
    "m.tidak.ada.baris.yang.bisa.dikenali.pastikan.ko": "Tidak ada baris yang terbaca. Pastikan kolom AJU terisi di baris pertama tiap jadwal.",
    "m.tidak.ada.jadwal.dengan.barang.yang.valid.di.f": "Berkas ini tidak berisi jadwal dengan nama barang.",
    "m.tulis.dulu.isi.catatannya": "Tulis catatannya dulu.",

    // -- Kalimat panduan, tombol & placeholder
    "ph.cari": "Cari",
    "ph.cari.no.aju.invoice.shipper.vessel.atau.ketik.": "Cari No. Aju, invoice, shipper, vessel, atau nama halaman…",
    "ph.ketik.nama.barang": "Nama barang atau HS Code…",
    "ph.ketik.no.invoice.atau.nama.buyer": "Ketik no. invoice atau nama buyer…",
    "ph.kode.atau.nama.pelabuhan.asal": "Kode / nama",
    "ph.kode.atau.nama.pelabuhan.tujuan": "Kode / nama",
    "ph.nama.forwarder": "Nama forwarder",
    "ph.nama.kapal.atau.nomor.penerbangan": "Kapal / no. penerbangan",
    "ph.nama.kapal.atau.pesawat": "Nama kapal atau pesawat",
    "ph.nama.lengkap.pengguna": "Nama lengkap pengguna",
    "ph.nama.penerima": "Nama penerima",
    "ph.nama.perusahaan": "Pilih atau ketik nama perusahaan",
    "ph.nama.pic": "Nama PIC",
    "ph.nomor.aju": "Nomor aju",
    "ph.nomor.house.b.l.atau.awb": "Nomor House B/L atau AWB",
    "ph.nomor.invoice": "Nomor invoice",
    "ph.nomor.kontainer": "FFAU8190213 / 40 / FCL",
    "ph.nomor.seal": "Nomor segel",
    "ph.nomor.master.b.l.atau.awb": "Nomor Master B/L atau AWB",
    "ph.nomor.po.pembeli": "Nomor PO pembeli",
    "ph.nomor.polisi": "No. polisi",
    "ph.no.si.otomatis": "Otomatis: {n}",
    "ph.nomor.si": "Nomor SI",
    "ph.nomor.sppb": "Nomor SPPB",
    "ph.nomor.voyage.atau.penerbangan": "Nomor voyage atau penerbangan",
    "ph.tulis.kronologi.atau.kejadian.ctrl.enter.untuk": "Tulis catatan, lalu tekan Ctrl+Enter untuk mengirim.",
    "u.atau.isi.otomatis.dari.pdf.pib.peb": "Atau isi otomatis dari PDF PIB / PEB",
    "u.belum.ada.jadwal.di.sini": "Belum Ada Jadwal di Sini",
    "u.cari.cepat": "Cari cepat",
    "u.daftar.barang.berat.dan.dimensi.diambil.dari.j": "Daftar barang, berat, dan dimensi diambil dari jadwal ini.",
    "u.hapus.semua.import": "Hapus Semua Import",
    "u.hari.ini": "Hari ini",
    "u.isi.otomatis.dari.dokumen": "Isi otomatis dari dokumen",
    "u.kolomnya.sudah.sesuai.lengkap.dengan.baris.con": "Kolomnya sudah lengkap, dengan contoh pengisian dan lembar petunjuk.",
    "u.langkah.1.dari.4": "Langkah 1 dari 4",
    "u.menyiapkan.papan.jadwal": "Menyiapkan Papan Jadwal…",
    "u.minggu.ini": "Minggu Ini",
    "u.bulan.ini": "Bulan Ini",
    "u.bulan.lalu": "Bulan Lalu",
    "u.tahun.ini": "Tahun Ini",
    "f.tanggal.invoice": "Tanggal Invoice",
    "f.due.date.invoice": "Due Date Invoice",
    "f.customer": "Customer",
    "u.permintaan.nomor.delivery.order": "Permintaan Nomor Delivery Order",
    "u.permintaan.nomor.invoice": "Permintaan Nomor Invoice",
    "u.permintaan.nomor.permintaan.dana": "Permintaan Nomor Pengajuan Dana",
    "u.permintaan.nomor.surat": "Permintaan Nomor Surat",
    "u.pilih.rentang.tanggal": "Pilih Rentang Tanggal",
    "u.seluruh.jadwal.pada.buku.yang.aktif": "Seluruh jadwal pada buku yang aktif",
    "u.simpan": "Simpan",
    "u.sistem.pelacakan.jadwal.import.export.internal": "Jadwal import dan export, dokumen kepabeanan, dan daftar barang di satu tempat.",
    "u.tambah.jadwal": "Tambah Jadwal",
    "u.tambah.jadwal.import": "Tambah Jadwal Import",
    "u.tambahkan.jadwal.pengiriman.pertama.atau.longg": "Tambahkan jadwal pertama. Kalau jadwalnya sudah ada, kurangi saringannya.",
    "u.total.jadwal": "Total Jadwal",
    "u.total.nilai.barang.usd": "Total Nilai Barang (USD)",
    "u.ya.hapus": "Ya, Hapus",
    "u.yang.perlu.ditindak.hari.ini": "Yang perlu ditindak hari ini",

    // -- Pesan pemeriksaan, mesin prediksi & kelola akun
    "s.akun.belum.aktif.minta.admin.menjalankan.ulang": "Akun belum aktif. Minta admin menjalankan lagi auth-roles-migration.sql di Supabase.",
    "s.akun.sendiri.tidak.bisa.dihapus": "Akun sendiri tidak bisa dihapus",
    "s.akun.sudah.tidak.ada": "Akun sudah tidak ada.",
    "s.apa.yang.perlu.ditindak.hari.ini": "Apa yang perlu ditindak hari ini",
    "s.bawaan.rute.belum.terdaftar": "Bawaan (rute belum terdaftar)",
    "s.buku.yang.sedang.aktif": "Buku yang sedang aktif",
    "s.cari.hs.code.dari.database.berdasarkan.nama.ba": "Cari HS Code menurut nama barang atau nomornya",
    "s.database.tidak.mengembalikan.nomor": "nomor tidak diterima dari database",
    "s.dihitung.otomatis.dari.eta.milestone.dokumen.k": "Dihitung otomatis dari ETA dan tahap dokumen. Ketik tanggal untuk menguncinya (Manual).",
    "s.email.itu.sudah.terdaftar": "Email itu sudah terdaftar.",
    "s.eta.belum.ada.jadi.estimated.delivery.belum.bi": "ETA belum diisi, jadi Est. Delivery belum bisa dihitung.",
    "s.eta.dihitung.dari.etd.delay": "ETA dihitung dari ETD Delay",
    "s.etd.belum.diisi": "ETD belum diisi.",
    "s.hanya.peran.exim.yang.boleh.mengubah.data": "Hanya peran Exim yang bisa mengubah data.",
    "s.ini.satu.satunya.akun.exim.naikkan.akun.lain.d": "Ini satu-satunya akun Exim. Jadikan akun lain Exim dulu sebelum menghapusnya.",
    "s.isi.catatan.tidak.boleh.kosong": "Catatan tidak boleh kosong.",
    "s.isi.update.eta.dan.atau.update.etd.untuk.mengh": "Isi Update ETA atau Update ETD untuk menghitung lama delay.",
    "s.jadwal.tidak.ditemukan": "(jadwal tidak ditemukan)",
    "s.jumlah.kemasan.untuk.barang.ini": "Jumlah kemasan untuk barang ini",
    "s.kedatangan.perkiraan.dari.manifest": "Kedatangan (perkiraan dari Manifest)",
    "s.kedatangan.sudah.dikonfirmasi": "Kedatangan sudah dikonfirmasi",
    "s.kedua.kata.sandi.belum.sama": "Kedua kata sandi belum sama.",
    "s.keluar.dari.aplikasi": "Keluar dari Aplikasi?",
    "s.kesalahan.tidak.diketahui": "kesalahan tidak diketahui",
    "s.kode.maskapai.tidak.dikenali": "Kode maskapai tidak dikenali",
    "s.kosongkan.kalau.barang.ini.masih.satu.kemasan.": "Kosongkan kalau barang ini satu kemasan dengan baris di atasnya",
    "s.kosongkan.kalau.tanggal.dokumennya.belum.diket": "Kosongkan kalau tanggalnya belum diketahui; dipakai tanggal hari ini.",
    "s.lewat.eta.atau.delay": "Lewat ETA atau delay",
    "s.mode.manual.tanggal.belum.diisi": "Manual, tetapi tanggalnya belum diisi.",
    "s.nama.kapal.belum.diisi": "Nama kapal belum diisi",
    "s.nama.lengkap.dan.username.yang.dipakai.untuk.m": "Nama lengkap dan username untuk masuk.",
    "s.nama.username.dan.kata.sandi.harus.diisi": "Isi nama, username, dan kata sandi.",
    "s.no.penerbangan.belum.diisi": "No. penerbangan belum diisi",
    "s.panel.form.tidak.ditemukan": "Form ini tidak ditemukan. Muat ulang halaman.",
    "s.pelayaran.tidak.dikenali": "Pelayaran tidak dikenali",
    "s.peran.sendiri.tidak.bisa.diubah.dari.sini": "Peran sendiri tidak bisa diubah dari sini",
    "s.perbaiki.tanggal.atau.isi.catatan": "Ubah tanggal atau isi catatannya.",
    "s.rute.belum.dikenali": "Rute belum dikenali",
    "s.sesi.anda.akan.ditutup.dan.halaman.kembali.ke.": "Anda kembali ke halaman masuk.",
    "s.tanggal.tidak.diketahui": "Tanggal tidak diketahui",
    "s.tanggal.tidak.valid": "Tanggal tidak valid.",
    "s.tidak.ada.data.untuk.disalin": "Tidak ada data untuk disalin.",
    "s.tidak.ada.jadwal.pending.semua.sudah.delivered": "Tidak ada jadwal yang perlu dilaporkan. Semuanya sudah Delivered / Arrived.",
    "s.tidak.ada.yang.cocok": "Tidak ada yang cocok.",
    "s.tidak.bisa.menghubungi.server.periksa.koneksi": "Server tidak bisa dihubungi. Periksa koneksi internet.",
    "s.username.atau.email.itu.tidak.terdaftar": "Username atau email itu tidak terdaftar.",
    "s.username.email.atau.kata.sandi.salah": "Username, email, atau kata sandi salah.",
    "s.username.email.dan.kata.sandi.harus.diisi": "Isi username atau email, dan kata sandi.",
    "s.username.itu.sudah.dipakai": "Username itu sudah dipakai.",
    "s.username.itu.sudah.dipakai.akun.lain": "Username itu sudah dipakai akun lain.",

    // -- Placeholder & tooltip sisa
    "ph.alamat.lengkap.consignee.terisi.otomatis.untuk": "Alamat lengkap consignee. Terisi sendiri untuk buyer yang sudah dikenal",
    "ph.alamat.lengkap.penerima": "Alamat lengkap penerima",
    "ph.cara.tenggat.pembayaran": "Cara & tenggat pembayaran",
    "ph.catatan.khusus.untuk.forwarder": "Catatan khusus untuk forwarder",
    "ph.catatan.tambahan.pada.dokumen": "Catatan tambahan pada dokumen",
    "ph.huruf.kecil.tanpa.spasi": "Huruf kecil, tanpa spasi",
    "ph.incoterm": "Incoterm",
    "ph.instansi.perusahaan.tujuan": "Instansi / perusahaan tujuan",
    "ph.jumlah.jenis.kemasan": "Jumlah & jenis kemasan",
    "ph.keperluan.penomoran": "Keperluan penomoran…",
    "ph.opsional": "Opsional",
    "ti.kosongkan.bila.diisi.forwarder": "Kosongkan bila diisi forwarder",
    "ph.kota.negara": "Kota, negara",
    "ph.minimal.8.karakter": "Minimal 8 karakter",
    "ph.pihak.yang.diberi.tahu": "Pihak yang diberi tahu",
    "ti.cari.cepat.lintas.import.export": "Cari Cepat Lintas Import & Export",
    "ti.eta.diisi.manual.dari.forwarder.mesin.tidak.ak": "ETA diisi sendiri, jadi tidak dihitung ulang",
    "ti.hapus.rentang.tanggal": "Hapus rentang tanggal",
    "ti.tambah.jadwal": "Tambah Jadwal",
    "ti.tanggal.dikunci.dipakai.untuk.laporan.mesin.ti": "Tanggal dikunci untuk laporan, jadi tidak dihitung ulang",
    "u.etd.rute.tipe.pengiriman.atau.direct.transit.b": "ETD, rute, atau tipe pengiriman berubah, tetapi ETA yang diisi sendiri tidak ikut berubah. Pilih salah satu:",

    // -- Halaman Kelola Akun
    "a.fungsi.hapus.akun.belum.ada.jalankan.ulang.aut": "Akun belum bisa dihapus. Jalankan lagi auth-roles-migration.sql di Supabase.",
    "a.fungsi.setel.sandi.belum.ada.jalankan.ulang.au": "Kata sandi belum bisa diganti. Jalankan lagi auth-roles-migration.sql di Supabase.",
    "a.gagal.menghapus.akun": "Akun gagal dihapus. Coba lagi.",
    "a.hapus.akun.ini": "Hapus akun ini",
    "a.kata.sandi.minimal.8.karakter": "Kata sandi minimal 8 karakter.",
    "a.kata.sandi.terlalu.lemah.gunakan.minimal.8.kar": "Kata sandi terlalu lemah. Pakai minimal 8 karakter.",
    "a.konfirmasi": "Konfirmasi",
    "a.nama.lengkap": "Nama lengkap",
    "a.setel.kata.sandi": "Setel kata sandi",
    "a.setel.sandi": "Setel sandi",
    "a.setel.ulang.kata.sandi": "Setel ulang kata sandi",
    "a.ubah.data.akun": "Ubah data akun",
    "a.ubah.nama.username": "Ubah nama & username",
    "a.ubah.peran.akun.ini": "Ubah peran akun ini",

    // -- Teks pada kartu & layar masuk
    "c.berangkat.hari.ini": "Berangkat Hari Ini",
    "c.diantar.hari.ini": "Diantar Hari Ini",
    "c.masuk": "Masuk",
    "c.pemberitahuan.ekspor.barang": "Pemberitahuan Ekspor Barang",
    "c.pemberitahuan.impor.barang": "Pemberitahuan Impor Barang",
    "c.ubah.kronologi": "Ubah Kronologi",
    "c.masuk.2": "Masuk…",

    // -- Dialog, tooltip & tombol halaman form
    "ph.kurs.ndpbm": "Kurs NDPBM",
    "ti.eta.dihitung.mesin.dari.etd.lama.transit": "ETA dihitung otomatis: ETD + lama perjalanan",
    "ti.kembali.ke.atas": "Kembali ke Atas",
    "ti.kembali.ke.daftar": "Kembali ke Daftar",
    "ti.nomor.urut.barang.mengikuti.urutan.baris": "Nomor urut barang, mengikuti urutan baris",
    "ti.pengiriman.berikutnya": "Pengiriman Berikutnya (→)",
    "ti.pengiriman.sebelumnya": "Pengiriman Sebelumnya (←)",
    "ti.total.kemasan.seluruh.barang.mis.4.box": "Total kemasan seluruh barang, mis. 4 BOX",
    "ti.tutup.esc": "Tutup (Esc)",
    "u.batal": "Batal",
    "u.catatan.data": "Catatan data",
    "u.detail.pengiriman": "Detail pengiriman",
    "u.eta.sedang.dalam.mode.manual": "ETA sedang dalam Mode Manual.",
    "u.isian": "Isian",
    "u.konfirmasi": "Konfirmasi",
    "u.mengganti": "DIGANTI",
    "u.pertahankan.eta.manual": "Pertahankan ETA Manual",
    "u.pesan": "Pesan",
    "u.pintasan": "Pintasan",
    "u.tutup": "Tutup",
    "u.unduh.excel": "Unduh Excel",
    "c.nama.sarana": "Nama {x}",
    "f.nilai.pabean.rp": "Nilai Pabean (Rp)",
    "u.kelola.akun.hak.akses": "Kelola akun & hak akses",
    "u.nama.lengkap": "Nama lengkap",
    "c.belum.ada.fasilitas.untuk.barang.ini": "Barang ini belum punya fasilitas.",
    "c.tanggal.in.factory.sudah.terisi": "In Factory sudah diisi, jadi yang dipakai tanggal sebenarnya.",
    "c.tidak.ada.akun.yang.cocok": "Tidak ada akun yang cocok.",
    "c.belum.dikenali": "belum dikenali",
    "c.jenis.muatan.belum.diisi.dianggap.fcl": "(Jenis Muatan belum diisi, jadi dianggap FCL)",
    "c.semua.milestone.sudah.dikonfirmasi": "Semua tahap sudah selesai",
    "v.antar.ke.pabrik": "Antar ke pabrik",
    "v.belum.ada.catatan.tulis.kronologi.pertama.di.k": "Belum ada catatan. Tulis di kotak atas; tanggal dan jamnya dicatat otomatis.",
    "v.belum.ada.kronologi": "Belum ada kronologi.",
    "v.belum.ada.pengiriman.aktif": "Belum ada pengiriman aktif.",
    "v.dasar.hitungan.digeser.ke.hari.ini": "Sekarang dihitung dari hari ini",
    "v.fedex.layanan.tidak.disebut.dianggap.priority": "FedEx (layanannya tidak disebut, jadi dianggap Priority)",
    "v.gagal.membaca.file.yang.dipilih.coba.lagi": "Berkas ini tidak bisa dibaca. Coba lagi.",
    "v.gagal.menyalin.ke.clipboard": "Gagal menyalin ke clipboard.",
    "v.hapus.semua.export": "Hapus semua export",
    "v.hapus.semua.import": "Hapus semua import",
    "v.kolom.doc.progress.belum.ada.jalankan.ulang.sc": "Progres dokumen belum bisa disimpan. Jalankan lagi schema-migration.sql di Supabase.",
    "v.otomatis.dari.total.jumlah.kemasan.semua.baran": "Jumlah kemasan semua barang. Ubah lewat kolom Kemasan di tabel barang.",
    "v.pendaftaran.dimatikan.di.supabase.nyalakan.di.": "Pendaftaran akun dimatikan di Supabase. Nyalakan di Authentication → Providers → Email, atau buat akunnya lewat Add user.",
    "v.salin.ke.excel": "Salin ke Excel",
    "v.sama.dengan.hitungan.mesin": "Sama dengan tanggal Anda.",
    "v.tanggal.dokumen.lebih.dari.90.hari.ke.depan.pe": "Tanggal ini lebih dari 90 hari ke depan. Periksa lagi tahunnya.",
    "v.template.all.export.berhasil.disalin.ke.clipbo": "Template All Export disalin.",
    "v.template.all.import.berhasil.disalin.ke.clipbo": "Template All Import disalin.",
    "v.template.daily.export.berhasil.disalin.ke.clip": "Template Daily Export disalin.",
    "v.template.daily.import.berhasil.disalin.ke.clip": "Template Daily Import disalin.",
    "v.template.info.barang.baru.berhasil.disalin.ke.": "Template Info Barang Baru disalin.",
    "v.template.report.berhasil.disalin.ke.clipboard": "Template Report disalin.",
    "v.ubah.tanggal.amp.isi.catatan": "Ubah tanggal &amp; isi catatan",
    "v.update.eta.yang.diisi.yang.dipakai.sebagai.acu": "· memakai Update ETA yang diisi",
    "v.username.minimal.3.karakter.hanya.huruf.angka.": "Username minimal 3 karakter: huruf, angka, titik, atau garis.",
    "w.berat.kotor.bruto.sebagian.semua.barang.tidak.": "Berat kotor sebagian barang tidak terbaca. Isi sendiri di Daftar Barang.",
    "w.master.house.awb.tidak.ditemukan.biasanya.di.s": "Nomor Master / House AWB tidak ditemukan di berkas ini. Isi sendiri.",
    "w.master.house.bl.awb.tidak.ditemukan.di.sheet.d": "Nomor Master / House B/L-AWB tidak ada di lembar DOKUMEN. Isi sendiri.",
    "w.moda.transportasi.tidak.terdeteksi.dari.kode.c": "Moda transportasi tidak terbaca. Pilih sendiri di tab Transportasi.",
    "w.nama.shipper.kode.entitas.9.tidak.ditemukan.di": "Nama shipper tidak ada di lembar ENTITAS. Isi sendiri.",
    "w.nama.vessel.maskapai.tidak.terbaca.otomatis.da": "Nama kapal / maskapai tidak terbaca dari PDF. Isi sendiri.",
    "w.nama.vessel.sarana.pengangkut.tidak.terbaca.ot": "Nama kapal / sarana pengangkut tidak terbaca dari PDF. Isi sendiri.",
    "w.nomor.tanggal.pendaftaran.peb.tidak.terbaca.da": "Nomor dan tanggal pendaftaran PEB tidak terbaca dari PDF. Isi sendiri.",
    "w.nomor.tanggal.pendaftaran.sppb.tidak.terbaca.d": "Nomor dan tanggal pendaftaran SPPB tidak terbaca dari PDF. Isi sendiri.",
    "w.sheet.barang.kosong.tidak.ditemukan.daftar.bar": "Lembar BARANG kosong atau tidak ada, jadi daftar barang belum terisi. Tambahkan sendiri.",
    "w.terms.fob.tapi.kolom.fob.tidak.ditemukan.di.sh": "Terms-nya FOB, tetapi kolom FOB tidak ada di lembar BARANG, jadi harga satuannya 0. Periksa dan isi sendiri.",
    "w.harga.fob.dari.kolom.cif": "Terms-nya FOB, tetapi kolom FOB kosong untuk Seri Barang {daftar}. Harga satuannya diambil dari kolom CIF, yang bisa sudah termasuk freight dan asuransi. Cocokkan dengan invoice.",
    "w.harga.cif.dari.kolom.fob": "Terms-nya {terms}, tetapi kolom CIF kosong untuk Seri Barang {daftar}. Harga satuannya diambil dari kolom FOB. Cocokkan dengan invoice.",
    "w.tidak.ada.baris.barang.yang.terbaca.dari.tabel": "Tidak ada barang yang terbaca dari tabel Goods Descriptions. Isi sendiri di Daftar Barang.",
    "w.tidak.ditemukan.entri.skb.atau.e.coo.di.lembar": "SKB dan COO tidak ditemukan di PDF. Kalau seharusnya ada, isi lewat tombol Fasilitas.",
    "w.barang.sudah.masuk.pabrik": "Barang sudah masuk pabrik, jadi yang dipakai tanggal sebenarnya.",
    "w.belum.ada.daftar": " · belum ada {x}",
    "w.ditandai.delay.tanpa.tanggal": "Ditandai DELAY, tetapi tanggal barunya belum diisi",
    "w.hs.code.untuk.dihapus": "HS Code untuk \"{x}\" dihapus.",
    "w.hs.code.untuk.tersimpan": "HS Code untuk \"{x}\" tersimpan.",
    "w.kata.sandi.baru.untuk": "Kata sandi baru untuk \"{x}\". Sampaikan langsung ke orangnya, karena tidak ada email yang dikirim.",
    "w.operator.belum.dipastikan": "Kapal \"… VOYAGER\" (pelayarannya belum pasti)",
    "w.belum.ada.x": "Belum ada {x}",
    "w.reason.delay": "Delay",
    "w.reason.dokumen": "Dokumen",
    "w.reason.hari.ini": "Hari ini",
    "w.reason.hmin": "H-{n}",
    "w.reason.mundur": "Mundur {n}h",
    "w.reason.telat": "Telat {n}h",
    "w.sudah.lewat.statusnya.masih": "{basis} {tgl} sudah lewat, tetapi statusnya masih {status}",
    "w.tiba.sebentar.lagi.tapi.belum.ada": "Sebentar lagi tiba, tetapi {x} belum ada",
    "w.belum.cukup": "belum cukup",
    "w.gagal.menerbitkan.nomor": "Nomor gagal diterbitkan: {err}. Periksa dulu daftar Terakhir Terbit sebelum mencoba lagi.",
    "w.nomor.sudah.pernah.terbit": "Nomor {n} sudah pernah terbit di periode {p}. Pakai {m} atau lebih besar.",
    "w.barang.qty.tidak.terbaca": "Barang #{n} (\"{nama}\"): jumlah, satuan, atau beratnya tidak terbaca. Isi sendiri.",
    "w.digabung.otomatis.dari.2.berkas": "Dua berkas digabung: harga dan jumlah dari Commercial Invoice, berat dari Packing List.",
    "w.harga.satuan.dipertahankan": "Harga satuan {n} barang tetap memakai isian sebelumnya{urut}, karena draft CEISA tidak menimpa harga invoice.",
    "w.harga.dari.draft": "Barang {daftar} tidak ada di daftar barang sebelumnya, jadi harganya diambil dari draft dan bisa sudah termasuk freight dan asuransi. Periksa harganya.",
    "w.nama.barang.dipertahankan": "Nama {n} barang (Kode Barang s.d. Spesifikasi Lain) tetap memakai isian sebelumnya{urut}. Untuk Export, draft CEISA tidak menimpa nama barang di jadwal.",
    "w.bruto.export.dipertahankan": "Gross Weight {n} barang tetap memakai isian di form. Untuk Export, draft CEISA tidak menimpa berat kotor.",
    "w.jumlah.kemasan.tidak.terbaca": "Jumlah kemasannya tidak terbaca. Awali dengan angka, mis. \"5 BOX\".",
    "w.nilai.tidak.ada.di.dropdown": "{label} \"{nilai}\" tidak ada di daftar pilihan. Pilih sendiri.",
    "w.peti.kemas.kosong": "Kontainer dan Jenis Muatan (FCL/LCL) tidak ada di dokumen ini. Isi sendiri kalau memang ada.",
    "w.sebagian.barang.tanpa.hs.code": "HS Code sebagian barang tidak ditemukan. Lengkapi di Daftar Barang.",
    "w.tanggal.bl.awb.tidak.terbaca": "Tanggal B/L-AWB tidak terbaca, jadi ETD tidak diubah. Isi tanggalnya di form, dan ETD ikut menyesuaikan.",
    "w.tidak.ada.baris.lembar.lanjutan": "Daftar barang tidak terbaca dari lembar lanjutan PEB. Isi sendiri di tab Daftar Barang.",
    "w.tidak.ada.baris.pos.tarif": "Daftar barang tidak terbaca dari PDF. Isi sendiri di tab Daftar Barang.",
    "w.tidak.ada.baris.sheet.cipl": "Tidak ada barang yang terbaca dari lembar CI/PL. Pastikan tabelnya punya judul kolom Description, Item, atau Goods Descriptions.",
    "w.tidak.ada.data.jadwal.untuk.diekspor": "Tidak ada jadwal {mode} untuk diekspor.",
    "w.belum.ada.nomor": "belum ada",
    "a.batal": "Batal",
    "a.tutup": "Tutup",
    "a.daftarkan.akun": "Daftarkan Akun",
    "a.mendaftarkan": "Mendaftarkan…",
    "w.gagal.menghapus.err": "Gagal menghapus: {err}",
    "w.nomor.dihapus": "Nomor {label} dihapus.",
    "x.akun.dibuat.viewer": "Akun \"{nama}\" dibuat sebagai Viewer. Ubah perannya di Daftar Akun bila perlu.",
    "x.akun.dihapus": "Akun \"{nama}\" dihapus.",
    "x.berdasarkan.klik.menyaring": "Berdasarkan {basis}. Klik untuk menyaring",
    "x.hari.dari.basis": "+{n} hari dari {basis}",
    "x.hari.lebih.cepat": "{n} hari lebih cepat",
    "x.kata.sandi.berhasil.diganti": "Kata sandi \"{nama}\" sudah diganti.",
    "x.langkah.dari": "Langkah {n} dari {total}",
    "x.menampilkan.disaring": "Menampilkan {shown} dari {total}. Disaring: {bits}",
    "x.nomor.berhasil.diterbitkan": "Nomor {nomor} diterbitkan.",
    "x.sama.dengan.basis": "sama dengan {basis}",
    "x.terlambat.hari.dari.perkiraan": "Terlambat {n} hari dari perkiraan",
    "x.tidak.ada.aktivitas": "Tidak ada aktivitas selama {lama}. Anda keluar otomatis dalam {detik} detik.",
    "x.asal.tidak.dikenali": "Asal \"{x}\" tidak dikenali",
    "x.berkas.excel.berhasil.diunduh": "Excel berisi {n} jadwal {mode} diunduh.",
    "x.field.barang.terisi.otomatis": "{f} isian dan {b} barang terisi dari {dok} ({sumber}){fac}.",
    "x.gagal.memulai.ulang": "Gagal memulai ulang: {err}",
    "x.gagal.menyetel.nomor": "Gagal menyetel nomor: {err}",
    "x.gagal.menyimpan.perubahan.err": "Gagal menyimpan perubahan: {err}",
    "x.gagal.menyusun.excel": "Berkas Excel gagal dibuat: {err}",
    "x.hal.perlu.ditindak": "{n} hal perlu ditindak hari ini",
    "x.hari.lebih.maju": "Tanggal Anda {n} hari lebih awal.",
    "x.hari.lebih.mundur": "Tanggal Anda {n} hari lebih lambat.",
    "x.harus.berupa.angka": "{label} harus angka dan tidak boleh negatif.",
    "x.isian.belum.benar": "{n} isian belum benar. Perbaiki yang bertanda merah.",
    "x.jadwal.berhasil.diimpor": "{n} jadwal {mode} diimpor.",
    "x.jadwal.ditandai.tiba": "{n} jadwal ditandai tiba, karena tanggal In Factory / Stuffing-nya sudah lewat.",
    "x.lama.transit.rentang": "Lama perjalanannya masih bisa berbeda {n} hari",
    "x.lebih.cepat.hari.dari": "{n} hari lebih cepat dari {basis} ({rentang}).",
    "x.mundur.hari.dari": "{n} hari lebih lambat dari {basis} ({rentang}).",
    "x.penyangga.keterlambatan": "Penyangga keterlambatan ({n} hari telat)",
    "x.semua.data.berhasil.dihapus": "Semua jadwal {mode} dihapus.",
    "x.tidak.ada.data.untuk.dihapus": "Tidak ada jadwal {mode} untuk dihapus.",
    "x.tidak.ada.perubahan.dari": "Tidak ada perubahan dari {basis} ({rentang}).",
    "x.tujuan.tidak.dikenali": "Tujuan \"{x}\" tidak dikenali",
    "x.atau.tandai.tidak.dipakai": " (atau tandai tidak dipakai)",
    "x.isi.tanggal.dokumen": "{x}. Isi tanggal yang tertulis di dokumennya, karena Est. Delivery dihitung dari tanggal itu.",
    "x.klik.kalau.berkasnya.ada": "{x}: klik kalau dokumennya sudah ada{opsional}",
    "x.konfirmasi.berkas.diterima": "Dokumen {x} sudah diterima?",
    "x.konfirmasi.tahap": "Konfirmasi {x}",
    "x.tandai.sudah.diterima": "{x}. Tandai sudah diterima, atau pilih tidak dipakai kalau kiriman ini tidak membutuhkannya.",
    "z.gagal.membuat.berkas.excel": "Gagal membuat berkas Excel.",
    "z.gagal.memuat.pustaka.excel": "Fitur Excel gagal dimuat. Periksa koneksi internet, lalu coba lagi.",
    "z.gagal.menyalin.nomor": "Gagal menyalin nomor.",
    "z.gagal.menyetel.kata.sandi": "Gagal menyetel kata sandi.",
    "z.gagal.menyimpan.progres.dokumen": "Gagal menyimpan progres dokumen.",
    "z.nomor.disalin": "Nomor disalin.",
    "z.ringkasan.belajar": "Rata-rata {avg} hari, paling cepat {min}, paling lama {maks}. Pengaruhnya pada perkiraan {bobot}%.",
    "y.ada.catatan.perlu.dicek": " Ada catatan di atas form yang perlu diperiksa.",
    "y.cipl.invoice.packing.beda": "Nomor atau tanggal Invoice dan Packing List di {dok} berbeda: {beda}. Seharusnya sama, jadi periksa dokumennya sebelum disimpan.",
    "y.cipl.invoice.packing.beda.form": "Setelah diimpor, nomor atau tanggal Invoice dan Packing List di form berbeda: {beda}. Seharusnya sama, jadi periksa dokumennya sebelum disimpan.",
    "y.cipl.digabung": "{n} CIPL digabung dalam satu jadwal: {daftar}.",
    "y.cipl.digabung.satu": "invoice {nomor} ({n} barang)",
    "y.cipl.beda.antar": "{isian} tiap CIPL berbeda ({nilai}). Satu PIB/PEB hanya memuat satu, jadi yang dipakai milik CIPL pertama.",
    "y.cipl.batal.invoice": "CIPL tidak dimasukkan, karena pilihan tambah atau ganti invoice ditutup.",
    "y.cipl.tanya.invoice.lain.judul": "Invoice Lain untuk PIB yang Sama?",
    "y.cipl.tanya.tambah": "Tambah Invoice ke-{ke}",
    "y.cipl.tanya.ganti": "Ganti Invoice Lama",
    "y.barang.invoice.ditambahkan": "{n} barang dari invoice {nomor} ditambahkan di bawah barang yang sudah ada (barang {rentang}).",
    "y.barang.invoice.diganti": "Barang invoice {nomor} diganti dengan isi CIPL ini ({lama} → {baru} barang). Barang invoice lain tidak berubah.",
    "y.barang.invoice.ditandai": "{n} barang ditandai milik invoice di CIPL ini, dicocokkan dari namanya.",
    "y.bukan.format.dikenali": "\"{nama}\" tidak dikenali sebagai PIB, PEB, Packing List, Commercial Invoice, atau COO. Kalau ini hasil scan, pakai berkas aslinya.",
    "y.tidak.terbaca.bc.maupun.cipl": "\"{nama}\" tidak dikenali sebagai draft CEISA maupun CIPL.",
    "y.fasilitas.diterapkan.semua.barang": "Fasilitas tiap barang tidak terbaca dari PDF, jadi dipasang ke semua barang: {daftar}. Periksa lewat tombol Fasilitas, dan hapus dari barang yang tidak mendapatkannya.",
    "y.fasilitas.pdf.per.barang": "Fasilitas (Masterlist, SKB PPN/PPH, COO) terisi per barang dari kolom Keterangan di PDF. Periksa lewat tombol Fasilitas di tiap barang.",
    "y.coo.pdf.tidak.tertaut.barang": "Belum dipasang ke barang: {daftar}. COO-nya ada di PDF, tetapi tidak disebut di barang mana pun. Pasang lewat tombol Fasilitas di barang yang memakainya, karena COO menurunkan BM-nya.",
    "y.coo.pdf.kolom33.tidak.terbaca": "Belum dipasang ke barang: {daftar}. Barang yang memakainya tidak terbaca dari PDF. Pasang COO-nya lewat tombol Fasilitas di barang itu, karena COO menurunkan BM-nya.",
    "y.harga.satuan.tidak.dihitung": "Harga satuan (USD) belum terisi, karena PDF ini berisi lebih dari 1 barang. Isi sendiri di tab Daftar Barang.",
    "y.hasil.baca.pdf.best.effort": "Data dibaca dari PDF dan bisa ada yang keliru. Periksa semuanya sebelum disimpan, terutama Vessel, Freight, Insurance, NDPBM, dan berat tiap barang.",
    "y.berkas.mode.berbeda": "Berkas ini sepertinya dokumen {dokumen}, tetapi form yang terbuka {form}. Periksa lagi sebelum disimpan.",
    "y.daftar.barang.tidak.diterapkan": "Daftar barang dari berkas ini tidak dimasukkan, karena form sudah berisi barang dari dokumen yang lebih resmi. Kalau memang mau diganti, hapus dulu barangnya.",
    "y.hanya.1.blok.tabel.barang": "Yang terbaca hanya satu tabel barang, jadi harga atau beratnya belum lengkap. Kalau berkas ini punya lembar CI dan PL, periksa nama lembarnya.",
    "y.hasil.baca.cipl.best.effort": "Data dibaca dari CIPL Excel dan bisa ada yang keliru. Periksa moda transportasi, HS Code, dan berat kotor tiap barang. Freight, Insurance, NDPBM, BM, PPN, dan PPH tidak ada di CIPL, jadi isi di tab Kepabeanan.",
    "y.berkas.memuat.ci.dan.pl": "Berkas ini berisi Commercial Invoice dan Packing List. Harga dan jumlah diambil dari CI, berat dari PL.",
    "y.pdf.ini.commercial.invoice": "Ini Commercial Invoice, jadi beratnya tidak ada. Supaya beratnya ikut terisi, pilih Packing List-nya sekaligus.",
    "y.pdf.ini.packing.list": "Ini Packing List, jadi harganya tidak ada. Supaya harganya ikut terisi, pilih Commercial Invoice-nya sekaligus.",
    "y.sebagian.tanpa.hs.code.cipl": "HS Code sebagian barang tidak ada di CIPL. Lengkapi di tab Daftar Barang.",
    "y.bruto.per.barang.tidak.ada": "Berkas ini tidak memuat berat kotor tiap barang. Totalnya ({n} kg) diisikan di barang pertama; bagi sendiri bila perlu.",
    "y.fasilitas.diisi.per.barang": "Fasilitas (Masterlist, SKB PPN/PPH, COO) dan nomor dokumennya terisi per barang. Periksa lewat tombol Fasilitas di tiap barang.",
    "y.fasilitas.umum.semua.barang": "Dokumen fasilitas ini tidak ditautkan ke barang tertentu, jadi dipasang ke semua barang: {daftar}. Hapus dari barang yang tidak mendapatkannya.",
    "y.coo.tidak.tertaut.barang": "Belum dipasang ke barang: {daftar}. COO-nya ada di draft, tetapi tidak ditautkan ke barang mana pun. Pasang lewat tombol Fasilitas di barang yang memakainya, karena COO menurunkan BM-nya.",
    "y.dokumen.lain.dicatat": "Dokumen lain dicatat di Dokumen Pelengkap Pabean: {daftar}.",
    "y.eta.dari.perkiraan.tiba": "ETA diisi {tgl} dari perkiraan tiba di dokumen (Manual).",
    "y.eta.revisi.dari.perkiraan.tiba": "ETA revisi diisi {tgl} dari perkiraan tiba di dokumen.",
    "y.pungutan.dihitung.otomatis": "Sebagian BM, PPN, atau PPH tidak ada di berkas ini, jadi dihitung dengan tarif bawaan 5% / 11% / 2.5%. Periksa kalau tarif sebenarnya berbeda.",
    "y.pungutan.tidak.cukup.dihitung": "BM, PPN, dan PPH tidak ada di berkas ini dan tidak bisa dihitung. Isi sendiri di tab Kepabeanan.",
    "y.respon.2003.tidak.ditemukan": "Tanggal SPPB tidak ada di lembar RESPON, jadi dipakai tanggal daftarnya. Periksa lagi tanggalnya.",
    "y.respon.2005.jalur.merah": "Jalur Merah: SPJM tertanggal {tanggal} ditandai diterima. SPPB-nya belum terbit, jadi dibiarkan kosong.",
    "y.skb.tidak.ditemukan.pemetaan": "Dokumen fasilitas (Masterlist, SKB PPN/PPH, COO) tidak ada di draft. Kalau seharusnya ada, isi lewat tombol Fasilitas.",
    "y.netto.total.ke.barang.pertama": "Berat bersih tiap barang tidak tercetak. Totalnya ({kg} kg) diisikan di barang pertama.",
    "y.hs.dari.database.hs": "HS Code 8 digit barang {no} diambil dari halaman HS Code, karena di CIPL hanya {cipl}.",
    "y.hs.beda.dengan.database": "HS Code barang {no} di CIPL berbeda dengan di halaman HS Code. Yang dipakai dari CIPL, jadi periksa lagi.",
    "y.hs.cipl.kode.negara": "HS Code barang {no} di CIPL lebih dari 8 digit, jadi dipakai 8 digit pertamanya. Cocokkan dengan BTKI.",
    "y.hs.cipl.belum.8.digit": "HS Code barang {no} belum 8 digit. Lengkapi lewat tombol cari HS Code di Daftar Barang.",
    "y.cipl.dibaca.mesin.exim": "CIPL terbaca ({format}). Periksa lagi moda transportasi, HS Code, dan nama barangnya sebelum disimpan.",
    "y.lepas.dokumen.isi.form": "Lepas PDF / Excel di sini untuk mengisi form",
    "y.berkas.sebelumnya.masih.dibaca": "Berkas sebelumnya masih dibaca. Tunggu sebentar.",
    "y.membaca.file": "Membaca berkas…",
    "y.membaca.n.file": "Membaca {n} berkas…",
    // PDF PIB/PEB -> buku kerja CEISA (import/pdf-ceisa.js)
    "y.pdfc.bukan.pib.peb": "PDF ini bukan PIB atau PEB.",
    "y.pdfc.pib.dokumen": "Daftar dokumen dan fasilitas di PDF tidak terbaca.",
    "y.pdfc.pib.nilai": "Nilai Pabean tiap barang di PDF tidak terbaca lengkap.",
    "y.pdfc.peb.dokumen": "Daftar dokumen pelengkap di PDF tidak terbaca.",
    "y.pdfc.peb.barang": "Daftar barang di PDF tidak terbaca.",
    "f.lainnya": "Lainnya",
    "f.hapus.baris": "Hapus baris ini",
    "f.rincian.biaya": "Rincian Biaya",
    "f.tambah.baris": "Tambah Baris",
    "f.total.nilai": "Total Nilai",
    "f.total.ppn": "Total PPN",
    "f.uraian": "Uraian",
    "f.nomor.billing.invoice": "Billing/Invoice",
    "f.daftar.barang": "Daftar Barang",
    "f.qty": "Qty",
    "f.keterangan.total": "Keterangan Total",
    "f.semua": "Semua",
    "f.po.no.tanggal": "PO No. & Tanggal",
    "f.tambah.po": "Tambah No. PO & Tanggal",
    "f.tambah.no.mobil": "Nomor Mobil",
  },

  en: {

    "nav.overview": "Overview",
    "nav.schedule": "Schedule",
    "nav.docnum": "Doc. Number",
    "nav.hscode": "HS Code",
    "nav.masterlist": "Masterlist",
    "nav.banding": "Compare Quotations",
    "nav.checker": "Docs Check",
    "nav.accounts": "Accounts",
    "menu.language": "Language",
    "menu.theme": "Appearance",
    "menu.logout": "Sign out",

    "hscode.list.title": "HS Code List",
    "hscode.reload": "Reload",
    "hscode.add.button": "Add HS Code",
    "hscode.sub": "Item names and HS Codes used before. Look them up with the search button in the Item List's HS Code column.",
    "hscode.empty.search": "Nothing matches your search.",
    "hscode.empty.none": "No HS Codes yet. Add one with the Add HS Code button above.",
    "hscode.loading": "Loading HS Code database…",
    "hscode.loadFail":
      "The HS Code list could not be loaded. Make sure migration-hs-code-database.sql has been run in Supabase.",
    "hscode.pager.showing": "Showing {awal} of {total} HS Codes",
    "hscode.pager.perPage": "Per page",
    "hscode.count": "HS Codes saved",

    // -- Label isian, kolom tabel & pilihan dropdown
    "f.approved.by.1.jabatan": "Approved By — Position",
    "f.approved.by.1.nama": "Approved By — Name",
    "f.bruto.kg": "Gross (Kg)",
    "f.checked.by.jabatan": "Checked By — Position",
    "f.checked.by.nama": "Checked By — Name",
    "f.dimensi": "Dimensions",
    "f.direct": "Direct",
    "f.eta.estimasi.tiba": "ETA (Estimated Arrival)",
    "f.etd.estimasi.berangkat": "ETD (Estimated Departure)",
    "f.fasilitas": "Facilities",
    "f.freight.usd": "Freight (USD)",
    "f.harga.unit.usd": "Unit Price (USD)",
    "f.insurance.usd": "Insurance (USD)",
    "f.isi.ringkas": "Summary",
    "f.jadwal.export.ditautkan": "Linked Export Schedule",
    "f.jadwal.terkait": "Linked Schedule",
    "f.jam.eta": "ETA Time",
    "f.jam.etd": "ETD Time",
    "f.jenis.barang": "Goods Category",
    "f.jenis.kemasan": "Package Type",
    "f.jenis.muatan": "Load Type",
    "f.kemasan": "Packaging",
    "f.keterangan": "Notes",
    "f.kontainer": "Container No.",
    "f.seal": "Seal No.",
    "f.tipe.kontainer": "Container Type",
    "f.kronologi.catatan": "Timeline & Notes",
    "f.lampiran": "Attachment",
    "f.laut.vessel": "Sea (Vessel)",
    "f.mata.uang": "Currency",
    "f.moda.transportasi": "Transport Mode",
    "f.nama.barang": "Item Name",
    "f.nama.forwarder": "Forwarder Name",
    "f.nama.shipper": "Shipper Name",
    "f.netto.kg": "Net (Kg)",
    "f.nilai": "Amount",
    "f.no.aju": "AJU No.",
    "f.no.invoice": "Invoice No.",
    "f.no.kendaraan": "Vehicle No.",
    "f.no.si": "SI No.",
    "f.no.sppb": "SPPB No.",
    "f.nomor.billing": "Billing Number",
    "f.pelabuhan.asal": "Port of Origin",
    "f.pic.forwarder": "Forwarder PIC",
    "f.pilih": "Select…",
    "f.rincian": "Details",
    "f.satuan": "Unit",
    "f.semua.status": "All Statuses",
    "f.seri": "No.",
    "f.si.ditujukan.ke": "SI Addressed To",
    "f.status": "Status",
    "f.subtotal.usd": "Subtotal (USD)",
    "f.tanggal.sppb": "SPPB Date",
    "f.tipe.rute": "Route Type",
    "f.transit.singgah": "Transit (Stopover)",
    "f.udara.pesawat": "Air (Aircraft)",
    "f.update.eta": "ETA Update",
    "f.update.etd": "ETD Update",

    // -- Label yang dipakai dari JS (kartu & judul per-buku)
    "f.daftar.jadwal.pengiriman.export": "Export Shipment Schedule List",
    "f.daftar.jadwal.pengiriman.import": "Import Shipment Schedule List",
    "f.edit.jadwal.export": "Edit Export Schedule",
    "f.edit.jadwal.import": "Edit Import Schedule",
    "f.jam.in.factory": "In Factory Time",
    "f.jam.stuffing": "Stuffing Time",
    "f.nama.buyer.consignee": "Buyer / Consignee Name",
    "f.pelabuhan.muat": "Port of Loading",
    "f.pelabuhan.tujuan": "Port of Destination",
    "f.rute": "Route",
    "f.tambah.jadwal.export": "Add Export Schedule",
    "f.tambah.jadwal.import": "Add Import Schedule",
    "f.tanggal.in.factory": "In Factory Date",
    "f.tanggal.stuffing": "Stuffing Date",
    "f.terminal.asal": "Origin Terminal",
    "f.terminal.muat": "Loading Terminal",
    "f.terminal.tujuan": "Destination Terminal",
    "f.total.bruto": "Total Gross",
    "f.total.netto": "Total Net",

    // -- Pesan singkat (toast)
    "m.akun.viewer.tidak.bisa.mengubah.data": "Viewer accounts can only view data.",
    "m.catatan.ditambahkan": "Note added.",
    "m.data.invoice.tidak.ditemukan": "Invoice data not found.",
    "m.data.pengajuan.dana.tidak.ditemukan": "This fund request was not found.",
    "m.data.surat.jalan.tidak.ditemukan": "Delivery note data not found.",
    "m.estimated.delivery.dihitung.ulang.otomatis": "Est. Delivery recalculated automatically.",
    "m.estimated.delivery.dikunci.mode.berpindah.ke.m": "The date was typed by hand, so Est. Delivery is locked (Manual).",
    "m.estimated.delivery.dikunci.mode.manual": "Est. Delivery locked (Manual mode).",
    "m.eta.dihitung.ulang.otomatis": "ETA recalculated automatically.",
    "m.eta.diketik.manual.mode.eta.berpindah.ke.manua": "The ETA was typed by hand, so it is no longer calculated (Manual).",
    "m.eta.diketik.manual.mode.eta.jadwal.ini.berpind": "The ETA was typed by hand, so this schedule's ETA is no longer calculated (Manual).",
    "m.file.excel.ini.tidak.punya.data.cuma.header.at": "This Excel file is empty or only has column headers.",
    "m.file.excel.ini.tidak.punya.sheet.sama.sekali": "This Excel file has no sheets.",
    "m.gagal.membaca.file.excel.ini.pastikan.formatny": "This Excel file could not be read. Make sure it matches the Bulk template.",
    "m.gagal.menghapus": "Could not be deleted. Try again.",
    "m.gagal.menghapus.data.dari.database": "The data could not be deleted. Try again.",
    "m.gagal.mengimpor.data.ke.database": "The data could not be imported. Try again.",
    "m.gagal.mengubah.peran.perubahan.dibatalkan": "The role could not be changed. Try again.",
    "m.gagal.menyimpan.hs.code.baru": "The new HS Code could not be saved. Try again.",
    "m.gagal.menyimpan.jadwal.ke.database": "The schedule could not be saved. Try again.",
    "m.gagal.menyimpan.perubahan": "The changes could not be saved. Try again.",
    "m.gagal.menyimpan.perubahan.ke.database.memuat.u": "The change could not be saved. The data is being reloaded.",
    "m.halaman.kelola.akun.hanya.untuk.peran.exim": "The Accounts page is only for the Exim role.",
    "m.hanya.peran.exim.yang.boleh.mengubah.jadwal": "Only the Exim role can change schedules.",
    "m.invoice.ini.belum.ditautkan.ke.jadwal.export.d": "This invoice is not linked to an Export schedule, so its item list prints empty.",
    "m.isian.nomor.berhasil.diperbarui": "Changes saved.",
    "m.jadwal.berhasil.dihapus": "Schedule deleted.",
    "m.jadwal.berhasil.disimpan": "Schedule saved.",
    "m.jadwal.yang.ditautkan.tidak.ditemukan.daftar.b": "The linked schedule was not found, so the item list is empty.",
    "m.kronologi.diperbarui": "Timeline updated.",
    "m.minimal.harus.ada.1.barang.dalam.pengiriman.in": "This schedule needs at least 1 item.",
    "m.mohon.isi.etd.dan.eta.terlebih.dahulu": "Fill in the ETD and ETA first.",
    "m.mohon.isi.minimal.1.nama.barang.pada.tab.dafta": "Fill in at least 1 item name on the Item List tab.",
    "m.nama.username.diperbarui": "Name and username updated.",
    "m.nomor.berikutnya.harus.angka.minimal.1": "The next number must be 1 or more.",
    "m.panel.jenis.dokumen.ini.tidak.ditemukan": "The page for this document type was not found. Reload the page.",
    "m.peran.sendiri.tidak.bisa.diubah.dari.halaman.i": "You cannot change your own role from this page.",
    "m.perubahan.tersimpan": "Changes saved.",
    "m.pilih.file.excel.dulu": "Choose an Excel file first.",
    "m.pintasan.ctrl.k.cari.cepat.pencarian.n.jadwal.": "Shortcuts: Ctrl+K quick search · / search · N new schedule · T back to top · Ctrl/Alt+PgUp/PgDn switch tabs · Ctrl+H Doc. Number history",
    "m.sesi.berakhir.karena.tidak.ada.aktivitas": "You were signed out because there was no activity.",
    "m.sesi.dilanjutkan": "You are still signed in.",
    "m.tidak.ada.barang.untuk.disalin": "There are no items to copy.",
    "m.tidak.ada.baris.yang.bisa.dikenali.pastikan.ko": "No rows could be read. Make sure the AJU column is filled in on each schedule's first row.",
    "m.tidak.ada.jadwal.dengan.barang.yang.valid.di.f": "This file has no schedule with an item name.",
    "m.tulis.dulu.isi.catatannya": "Write the note first.",

    // -- Kalimat panduan, tombol & placeholder
    "ph.cari": "Search",
    "ph.cari.no.aju.invoice.shipper.vessel.atau.ketik.": "Search Aju No., invoice, shipper, vessel or a page name…",
    "ph.ketik.nama.barang": "Item name or HS Code…",
    "ph.ketik.no.invoice.atau.nama.buyer": "Type an invoice no. or buyer name…",
    "ph.kode.atau.nama.pelabuhan.asal": "Code / name",
    "ph.kode.atau.nama.pelabuhan.tujuan": "Code / name",
    "ph.nama.forwarder": "Forwarder name",
    "ph.nama.kapal.atau.nomor.penerbangan": "Vessel name or flight number",
    "ph.nama.kapal.atau.pesawat": "Vessel or aircraft name",
    "ph.nama.lengkap.pengguna": "User's full name",
    "ph.nama.penerima": "Recipient name",
    "ph.nama.perusahaan": "Select or type a company name",
    "ph.nama.pic": "PIC name",
    "ph.nomor.aju": "AJU number",
    "ph.nomor.house.b.l.atau.awb": "House B/L or AWB number",
    "ph.nomor.invoice": "Invoice number",
    "ph.nomor.kontainer": "FFAU8190213 / 40 / FCL",
    "ph.nomor.seal": "Seal number",
    "ph.nomor.master.b.l.atau.awb": "Master B/L or AWB number",
    "ph.nomor.po.pembeli": "Buyer's PO number",
    "ph.nomor.polisi": "Plate no.",
    "ph.no.si.otomatis": "Auto: {n}",
    "ph.nomor.si": "SI number",
    "ph.nomor.sppb": "SPPB number",
    "ph.nomor.voyage.atau.penerbangan": "Voyage or flight number",
    "ph.tulis.kronologi.atau.kejadian.ctrl.enter.untuk": "Write a note, then press Ctrl+Enter to send.",
    "u.atau.isi.otomatis.dari.pdf.pib.peb": "Or auto-fill from a PIB / PEB PDF",
    "u.belum.ada.jadwal.di.sini": "No Schedules Here Yet",
    "u.cari.cepat": "Quick search",
    "u.daftar.barang.berat.dan.dimensi.diambil.dari.j": "The item list, weight, and dimensions are taken from this schedule.",
    "u.hapus.semua.import": "Delete All Imports",
    "u.hari.ini": "Today",
    "u.isi.otomatis.dari.dokumen": "Auto-fill from a document",
    "u.kolomnya.sudah.sesuai.lengkap.dengan.baris.con": "All columns are there, with a sample row and a how-to sheet.",
    "u.langkah.1.dari.4": "Step 1 of 4",
    "u.menyiapkan.papan.jadwal": "Preparing the schedule board…",
    "u.minggu.ini": "This Week",
    "u.bulan.ini": "This Month",
    "u.bulan.lalu": "Last Month",
    "u.tahun.ini": "This Year",
    "f.tanggal.invoice": "Invoice Date",
    "f.due.date.invoice": "Invoice Due Date",
    "f.customer": "Customer",
    "u.permintaan.nomor.delivery.order": "Delivery Order Number Request",
    "u.permintaan.nomor.invoice": "Invoice Number Request",
    "u.permintaan.nomor.permintaan.dana": "Fund Request Number Request",
    "u.permintaan.nomor.surat": "Letter Number Request",
    "u.pilih.rentang.tanggal": "Select Date Range",
    "u.seluruh.jadwal.pada.buku.yang.aktif": "All schedules in the active book",
    "u.simpan": "Save",
    "u.sistem.pelacakan.jadwal.import.export.internal": "Import and export schedules, customs documents and item lists in one place.",
    "u.tambah.jadwal": "Add Schedule",
    "u.tambah.jadwal.import": "Add Import Schedule",
    "u.tambahkan.jadwal.pengiriman.pertama.atau.longg": "Add the first schedule. If it already exists, remove some filters.",
    "u.total.jadwal": "Total Schedules",
    "u.total.nilai.barang.usd": "Total Goods Value (USD)",
    "u.ya.hapus": "Yes, Delete",
    "u.yang.perlu.ditindak.hari.ini": "What needs action today",

    // -- Pesan pemeriksaan, mesin prediksi & kelola akun
    "s.akun.belum.aktif.minta.admin.menjalankan.ulang": "This account is not active yet. Ask an admin to run auth-roles-migration.sql in Supabase again.",
    "s.akun.sendiri.tidak.bisa.dihapus": "You cannot delete your own account",
    "s.akun.sudah.tidak.ada": "That account no longer exists.",
    "s.apa.yang.perlu.ditindak.hari.ini": "What needs action today",
    "s.bawaan.rute.belum.terdaftar": "Default (route not registered)",
    "s.buku.yang.sedang.aktif": "The currently active book",
    "s.cari.hs.code.dari.database.berdasarkan.nama.ba": "Search HS Codes by item name or number",
    "s.database.tidak.mengembalikan.nomor": "no number came back from the database",
    "s.dihitung.otomatis.dari.eta.milestone.dokumen.k": "Calculated from the ETA and the document steps. Type a date to lock it (Manual).",
    "s.email.itu.sudah.terdaftar": "That email is already registered.",
    "s.eta.belum.ada.jadi.estimated.delivery.belum.bi": "The ETA is missing, so Est. Delivery can't be worked out.",
    "s.eta.dihitung.dari.etd.delay": "ETA calculated from the delayed ETD",
    "s.etd.belum.diisi": "The ETD is missing.",
    "s.hanya.peran.exim.yang.boleh.mengubah.data": "Only the Exim role can change data.",
    "s.ini.satu.satunya.akun.exim.naikkan.akun.lain.d": "This is the only Exim account. Make another account Exim before deleting it.",
    "s.isi.catatan.tidak.boleh.kosong": "The note can't be empty.",
    "s.isi.update.eta.dan.atau.update.etd.untuk.mengh": "Fill in ETA Update or ETD Update to work out the delay.",
    "s.jadwal.tidak.ditemukan": "(schedule not found)",
    "s.jumlah.kemasan.untuk.barang.ini": "Package count for this item",
    "s.kedatangan.perkiraan.dari.manifest": "Arrival (estimated from the Manifest)",
    "s.kedatangan.sudah.dikonfirmasi": "Arrival confirmed",
    "s.kedua.kata.sandi.belum.sama": "The two passwords don't match.",
    "s.keluar.dari.aplikasi": "Sign Out?",
    "s.kesalahan.tidak.diketahui": "unknown error",
    "s.kode.maskapai.tidak.dikenali": "Airline code not recognised",
    "s.kosongkan.kalau.barang.ini.masih.satu.kemasan.": "Leave empty if this item shares a package with the row above",
    "s.kosongkan.kalau.tanggal.dokumennya.belum.diket": "Leave it empty if the date is unknown; today's date is used.",
    "s.lewat.eta.atau.delay": "Past ETA or delayed",
    "s.mode.manual.tanggal.belum.diisi": "Manual, but the date is missing.",
    "s.nama.kapal.belum.diisi": "Vessel name is missing",
    "s.nama.lengkap.dan.username.yang.dipakai.untuk.m": "The full name and username for signing in.",
    "s.nama.username.dan.kata.sandi.harus.diisi": "Fill in the name, username and password.",
    "s.no.penerbangan.belum.diisi": "Flight number is missing",
    "s.panel.form.tidak.ditemukan": "This form was not found. Reload the page.",
    "s.pelayaran.tidak.dikenali": "Shipping line not recognised",
    "s.peran.sendiri.tidak.bisa.diubah.dari.sini": "You cannot change your own role from here",
    "s.perbaiki.tanggal.atau.isi.catatan": "Change the date or the text of the note.",
    "s.rute.belum.dikenali": "Route not recognised yet",
    "s.sesi.anda.akan.ditutup.dan.halaman.kembali.ke.": "You return to the sign-in page.",
    "s.tanggal.tidak.diketahui": "Date unknown",
    "s.tanggal.tidak.valid": "That date is not valid.",
    "s.tidak.ada.data.untuk.disalin": "There is no data to copy.",
    "s.tidak.ada.jadwal.pending.semua.sudah.delivered": "There are no schedules to report. All of them are Delivered / Arrived.",
    "s.tidak.ada.yang.cocok": "No matches.",
    "s.tidak.bisa.menghubungi.server.periksa.koneksi": "The server can't be reached. Check your internet connection.",
    "s.username.atau.email.itu.tidak.terdaftar": "That username or email is not registered.",
    "s.username.email.atau.kata.sandi.salah": "Wrong username, email or password.",
    "s.username.email.dan.kata.sandi.harus.diisi": "Fill in your username or email, and password.",
    "s.username.itu.sudah.dipakai": "That username is already taken.",
    "s.username.itu.sudah.dipakai.akun.lain": "That username is already taken by another account.",

    // -- Placeholder & tooltip sisa
    "ph.alamat.lengkap.consignee.terisi.otomatis.untuk": "The consignee's full address. Filled in by itself for known buyers",
    "ph.alamat.lengkap.penerima": "Recipient's full address",
    "ph.cara.tenggat.pembayaran": "Payment method & due date",
    "ph.catatan.khusus.untuk.forwarder": "Special notes for the forwarder",
    "ph.catatan.tambahan.pada.dokumen": "Additional notes on the document",
    "ph.huruf.kecil.tanpa.spasi": "Lower case, no spaces",
    "ph.incoterm": "Incoterm",
    "ph.instansi.perusahaan.tujuan": "Destination institution / company",
    "ph.jumlah.jenis.kemasan": "Package count & type",
    "ph.keperluan.penomoran": "Purpose of the numbering…",
    "ph.opsional": "Optional",
    "ti.kosongkan.bila.diisi.forwarder": "Leave empty if the forwarder fills it in",
    "ph.kota.negara": "City, country",
    "ph.minimal.8.karakter": "At least 8 characters",
    "ph.pihak.yang.diberi.tahu": "Party to be notified",
    "ti.cari.cepat.lintas.import.export": "Quick search across Import & Export",
    "ti.eta.diisi.manual.dari.forwarder.mesin.tidak.ak": "ETA typed by hand, so it is not recalculated",
    "ti.hapus.rentang.tanggal": "Clear the date range",
    "ti.tambah.jadwal": "Add Schedule",
    "ti.tanggal.dikunci.dipakai.untuk.laporan.mesin.ti": "Date locked for reports, so it is not recalculated",
    "u.etd.rute.tipe.pengiriman.atau.direct.transit.b": "The ETD, route or shipment type changed, but the ETA typed by hand did not. Choose one:",

    // -- Halaman Kelola Akun
    "a.fungsi.hapus.akun.belum.ada.jalankan.ulang.aut": "Accounts can't be deleted yet. Run auth-roles-migration.sql in Supabase again.",
    "a.fungsi.setel.sandi.belum.ada.jalankan.ulang.au": "Passwords can't be changed yet. Run auth-roles-migration.sql in Supabase again.",
    "a.gagal.menghapus.akun": "The account could not be deleted. Try again.",
    "a.hapus.akun.ini": "Delete this account",
    "a.kata.sandi.minimal.8.karakter": "The password needs at least 8 characters.",
    "a.kata.sandi.terlalu.lemah.gunakan.minimal.8.kar": "That password is too weak. Use at least 8 characters.",
    "a.konfirmasi": "Confirmation",
    "a.nama.lengkap": "Full name",
    "a.setel.kata.sandi": "Set password",
    "a.setel.sandi": "Set password",
    "a.setel.ulang.kata.sandi": "Reset password",
    "a.ubah.data.akun": "Edit account details",
    "a.ubah.nama.username": "Edit name & username",
    "a.ubah.peran.akun.ini": "Change this account's role",

    // -- Teks pada kartu & layar masuk
    "c.berangkat.hari.ini": "Departing Today",
    "c.diantar.hari.ini": "Delivered Today",
    "c.masuk": "Login",
    "c.pemberitahuan.ekspor.barang": "Export Declaration",
    "c.pemberitahuan.impor.barang": "Import Declaration",
    "c.ubah.kronologi": "Edit Timeline Entry",
    "c.masuk.2": "Signing in…",

    // -- Dialog, tooltip & tombol halaman form

    "c.nama.sarana": "{x} Name",
    "ph.kurs.ndpbm": "NDPBM rate",
    "ti.eta.dihitung.mesin.dari.etd.lama.transit": "ETA calculated: ETD + transit time",
    "ti.kembali.ke.atas": "Back to Top",
    "ti.kembali.ke.daftar": "Back to the List",
    "ti.nomor.urut.barang.mengikuti.urutan.baris": "Item sequence number, following the row order",
    "ti.pengiriman.berikutnya": "Next Shipment (→)",
    "ti.pengiriman.sebelumnya": "Previous Shipment (←)",
    "ti.total.kemasan.seluruh.barang.mis.4.box": "Total packages across all items, e.g. 4 BOX",
    "ti.tutup.esc": "Close (Esc)",
    "u.batal": "Cancel",
    "u.catatan.data": "Data notes",
    "u.detail.pengiriman": "Shipment details",
    "u.eta.sedang.dalam.mode.manual": "ETA is currently in Manual Mode.",
    "u.isian": "Fields",
    "u.konfirmasi": "Confirmation",
    "u.mengganti": "REPLACED",
    "u.pertahankan.eta.manual": "Keep Manual ETA",
    "u.pesan": "Message",
    "u.pintasan": "Shortcuts",
    "u.tutup": "Close",
    "u.unduh.excel": "Download Excel",
    "f.nilai.pabean.rp": "Customs Value (Rp)",
    "u.kelola.akun.hak.akses": "Manage accounts & access rights",
    "u.nama.lengkap": "Full name",
    "c.belum.ada.fasilitas.untuk.barang.ini": "This item has no facility yet.",
    "c.tanggal.in.factory.sudah.terisi": "In Factory is filled in, so the actual date is used.",
    "c.tidak.ada.akun.yang.cocok": "No matching accounts.",
    "c.belum.dikenali": "not recognised yet",
    "c.jenis.muatan.belum.diisi.dianggap.fcl": "(Load Type is missing, so FCL is assumed)",
    "c.semua.milestone.sudah.dikonfirmasi": "All steps are done",
    "v.antar.ke.pabrik": "Delivery to the factory",
    "v.belum.ada.catatan.tulis.kronologi.pertama.di.k": "No notes yet. Write one in the box above; its date and time are recorded automatically.",
    "v.belum.ada.kronologi": "No timeline entries yet.",
    "v.belum.ada.pengiriman.aktif": "No active shipments yet.",
    "v.dasar.hitungan.digeser.ke.hari.ini": "Now counted from today",
    "v.fedex.layanan.tidak.disebut.dianggap.priority": "FedEx (service not stated, so Priority is assumed)",
    "v.gagal.membaca.file.yang.dipilih.coba.lagi": "This file could not be read. Try again.",
    "v.gagal.menyalin.ke.clipboard": "Failed to copy to the clipboard.",
    "v.hapus.semua.export": "Delete all exports",
    "v.hapus.semua.import": "Delete all imports",
    "v.kolom.doc.progress.belum.ada.jalankan.ulang.sc": "Document progress can't be saved yet. Run schema-migration.sql in Supabase again.",
    "v.otomatis.dari.total.jumlah.kemasan.semua.baran": "The packages of all items. Change it in the Packaging column of the item table.",
    "v.pendaftaran.dimatikan.di.supabase.nyalakan.di.": "Sign-up is turned off in Supabase. Turn it on under Authentication → Providers → Email, or create the account with Add user.",
    "v.salin.ke.excel": "Copy to Excel",
    "v.sama.dengan.hitungan.mesin": "Same as your date.",
    "v.tanggal.dokumen.lebih.dari.90.hari.ke.depan.pe": "This date is more than 90 days ahead. Check the year.",
    "v.template.all.export.berhasil.disalin.ke.clipbo": "All Export template copied.",
    "v.template.all.import.berhasil.disalin.ke.clipbo": "All Import template copied.",
    "v.template.daily.export.berhasil.disalin.ke.clip": "Daily Export template copied.",
    "v.template.daily.import.berhasil.disalin.ke.clip": "Daily Import template copied.",
    "v.template.info.barang.baru.berhasil.disalin.ke.": "New Item Info template copied.",
    "v.template.report.berhasil.disalin.ke.clipboard": "Report template copied.",
    "v.ubah.tanggal.amp.isi.catatan": "Edit the date &amp; note",
    "v.update.eta.yang.diisi.yang.dipakai.sebagai.acu": "· uses the ETA Update you entered",
    "v.username.minimal.3.karakter.hanya.huruf.angka.": "The username needs at least 3 characters: letters, digits, dots or dashes.",
    "w.berat.kotor.bruto.sebagian.semua.barang.tidak.": "The gross weight of some items could not be read. Fill it in on the Item List.",
    "w.master.house.awb.tidak.ditemukan.biasanya.di.s": "The Master / House AWB number is not in this file. Fill it in yourself.",
    "w.master.house.bl.awb.tidak.ditemukan.di.sheet.d": "The Master / House B/L-AWB number is not in the DOKUMEN sheet. Fill it in yourself.",
    "w.moda.transportasi.tidak.terdeteksi.dari.kode.c": "The transport mode could not be read. Choose it on the Transport tab.",
    "w.nama.shipper.kode.entitas.9.tidak.ditemukan.di": "The shipper's name is not in the ENTITAS sheet. Fill it in yourself.",
    "w.nama.vessel.maskapai.tidak.terbaca.otomatis.da": "The vessel / airline name could not be read from the PDF. Fill it in yourself.",
    "w.nama.vessel.sarana.pengangkut.tidak.terbaca.ot": "The vessel / carrier name could not be read from the PDF. Fill it in yourself.",
    "w.nomor.tanggal.pendaftaran.peb.tidak.terbaca.da": "The PEB registration number and date could not be read from the PDF. Fill them in yourself.",
    "w.nomor.tanggal.pendaftaran.sppb.tidak.terbaca.d": "The SPPB registration number and date could not be read from the PDF. Fill them in yourself.",
    "w.sheet.barang.kosong.tidak.ditemukan.daftar.bar": "The BARANG sheet is empty or missing, so the item list is empty. Add the items yourself.",
    "w.terms.fob.tapi.kolom.fob.tidak.ditemukan.di.sh": "The terms are FOB, but the BARANG sheet has no FOB column, so the unit prices are 0. Check and fill them in yourself.",
    "w.harga.fob.dari.kolom.cif": "The terms are FOB, but the FOB column is empty for item no. {daftar}. Its unit price comes from the CIF column, which may include freight and insurance. Check it against the invoice.",
    "w.harga.cif.dari.kolom.fob": "The terms are {terms}, but the CIF column is empty for item no. {daftar}. Its unit price comes from the FOB column. Check it against the invoice.",
    "w.tidak.ada.baris.barang.yang.terbaca.dari.tabel": "No items could be read from the Goods Descriptions table. Fill them in on the Item List.",
    "w.tidak.ditemukan.entri.skb.atau.e.coo.di.lembar": "No SKB or COO was found in the PDF. If there should be one, add it with the Facility button.",
    "w.barang.sudah.masuk.pabrik": "The goods have reached the factory, so the actual date is used.",
    "w.belum.ada.daftar": " · missing {x}",
    "w.ditandai.delay.tanpa.tanggal": "Marked DELAY, but the new date is missing",
    "w.hs.code.untuk.dihapus": "The HS Code for \"{x}\" has been deleted.",
    "w.hs.code.untuk.tersimpan": "The HS Code for \"{x}\" has been saved.",
    "w.kata.sandi.baru.untuk": "New password for \"{x}\". Tell the person directly, because no email is sent.",
    "w.operator.belum.dipastikan": "\"… VOYAGER\" vessels (carrier not certain)",
    "w.belum.ada.x": "Missing {x}",
    "w.reason.delay": "Delayed",
    "w.reason.dokumen": "Documents",
    "w.reason.hari.ini": "Today",
    "w.reason.hmin": "D-{n}",
    "w.reason.mundur": "Delayed {n}d",
    "w.reason.telat": "Overdue {n}d",
    "w.sudah.lewat.statusnya.masih": "{basis} {tgl} has passed, but the status is still {status}",
    "w.tiba.sebentar.lagi.tapi.belum.ada": "Arriving soon, but {x} is missing",
    "w.belum.cukup": "not enough data",
    "w.gagal.menerbitkan.nomor": "The number could not be issued: {err}. Check the Recently Issued list before trying again.",
    "w.nomor.sudah.pernah.terbit": "Number {n} was already issued in period {p}. Use {m} or higher.",
    "w.barang.qty.tidak.terbaca": "Item #{n} (\"{nama}\"): its quantity, unit or weight could not be read. Fill it in yourself.",
    "w.digabung.otomatis.dari.2.berkas": "Two files combined: prices and quantities from the Commercial Invoice, weights from the Packing List.",
    "w.harga.satuan.dipertahankan": "The unit price of {n} item(s) keeps its previous entry{urut}, because the CEISA draft does not overwrite invoice prices.",
    "w.harga.dari.draft": "Item {daftar} was not in the previous item list, so its price comes from the draft and may include freight and insurance. Check the price.",
    "w.nama.barang.dipertahankan": "The names of {n} item(s) (Item Code to Other Specification) keep their previous entry{urut}. For Export, the CEISA draft does not overwrite the schedule's item names.",
    "w.bruto.export.dipertahankan": "The Gross Weight of {n} item(s) keeps the form's entry. For Export, the CEISA draft does not overwrite gross weights.",
    "w.jumlah.kemasan.tidak.terbaca": "The package count could not be read. Start with a number, e.g. \"5 BOX\".",
    "w.nilai.tidak.ada.di.dropdown": "{label} \"{nilai}\" is not in the list. Choose it yourself.",
    "w.peti.kemas.kosong": "The document has no container or Load Type (FCL/LCL). Fill them in yourself if they apply.",
    "w.sebagian.barang.tanpa.hs.code": "Some items have no HS Code. Complete them on the Item List.",
    "w.tanggal.bl.awb.tidak.terbaca": "The B/L-AWB date could not be read, so the ETD was not changed. Enter the date in the form and the ETD follows it.",
    "w.tidak.ada.baris.lembar.lanjutan": "The items could not be read from the PEB continuation sheet. Fill them in on the Item List tab.",
    "w.tidak.ada.baris.pos.tarif": "The items could not be read from the PDF. Fill them in on the Item List tab.",
    "w.tidak.ada.baris.sheet.cipl": "No items could be read from the CI/PL sheet. Make sure its table has a Description, Item or Goods Descriptions column.",
    "w.tidak.ada.data.jadwal.untuk.diekspor": "There are no {mode} schedules to export.",
    "w.belum.ada.nomor": "none yet",
    "a.batal": "Cancel",
    "a.tutup": "Close",
    "a.daftarkan.akun": "Register Account",
    "a.mendaftarkan": "Registering…",
    "w.gagal.menghapus.err": "Delete failed: {err}",
    "w.nomor.dihapus": "Number {label} has been deleted.",
    "x.akun.dibuat.viewer": "Account \"{nama}\" was created as a Viewer. Change its role in the Account List if needed.",
    "x.akun.dihapus": "The account \"{nama}\" has been deleted.",
    "x.berdasarkan.klik.menyaring": "Based on {basis}. Click to filter",
    "x.hari.dari.basis": "+{n} day(s) from {basis}",
    "x.hari.lebih.cepat": "{n} day(s) earlier",
    "x.kata.sandi.berhasil.diganti": "The password for \"{nama}\" was changed.",
    "x.langkah.dari": "Step {n} of {total}",
    "x.menampilkan.disaring": "Showing {shown} of {total}. Filtered: {bits}",
    "x.nomor.berhasil.diterbitkan": "Number {nomor} issued.",
    "x.sama.dengan.basis": "same as {basis}",
    "x.terlambat.hari.dari.perkiraan": "{n} day(s) later than estimated",
    "x.tidak.ada.aktivitas": "No activity for {lama}. You will be signed out in {detik} seconds.",
    "x.asal.tidak.dikenali": "Origin \"{x}\" not recognised",
    "x.berkas.excel.berhasil.diunduh": "Excel with {n} {mode} schedule(s) downloaded.",
    "x.field.barang.terisi.otomatis": "{f} field(s) and {b} item(s) filled in from the {dok} ({sumber}){fac}.",
    "x.gagal.memulai.ulang": "Failed to restart: {err}",
    "x.gagal.menyetel.nomor": "Failed to set the number: {err}",
    "x.gagal.menyimpan.perubahan.err": "Failed to save the changes: {err}",
    "x.gagal.menyusun.excel": "The Excel file could not be created: {err}",
    "x.hal.perlu.ditindak": "{n} item(s) to act on today",
    "x.hari.lebih.maju": "Your date is {n} day(s) earlier.",
    "x.hari.lebih.mundur": "Your date is {n} day(s) later.",
    "x.harus.berupa.angka": "{label} must be a number and can't be negative.",
    "x.isian.belum.benar": "{n} field(s) need fixing. Correct the ones marked red.",
    "x.jadwal.berhasil.diimpor": "{n} {mode} schedule(s) imported.",
    "x.jadwal.ditandai.tiba": "{n} schedule(s) marked as arrived, because their In Factory / Stuffing date has passed.",
    "x.lama.transit.rentang": "Transit time may still vary by {n} day(s)",
    "x.lebih.cepat.hari.dari": "{n} day(s) earlier than {basis} ({rentang}).",
    "x.mundur.hari.dari": "{n} day(s) later than {basis} ({rentang}).",
    "x.penyangga.keterlambatan": "Delay buffer ({n} day(s) overdue)",
    "x.semua.data.berhasil.dihapus": "All {mode} schedules deleted.",
    "x.tidak.ada.data.untuk.dihapus": "There are no {mode} schedules to delete.",
    "x.tidak.ada.perubahan.dari": "No change from {basis} ({rentang}).",
    "x.tujuan.tidak.dikenali": "Destination \"{x}\" not recognised",
    "x.atau.tandai.tidak.dipakai": " (or mark it as not used)",
    "x.isi.tanggal.dokumen": "{x}. Enter the date written on the document, because Est. Delivery is worked out from it.",
    "x.klik.kalau.berkasnya.ada": "{x}: click once you have the document{opsional}",
    "x.konfirmasi.berkas.diterima": "Has the {x} document been received?",
    "x.konfirmasi.tahap": "Confirm {x}",
    "x.tandai.sudah.diterima": "{x}. Mark it as received, or choose not used if this shipment doesn't need it.",
    "z.gagal.membuat.berkas.excel": "Failed to create the Excel file.",
    "z.gagal.memuat.pustaka.excel": "The Excel feature could not be loaded. Check your internet connection, then try again.",
    "z.gagal.menyalin.nomor": "Failed to copy the number.",
    "z.gagal.menyetel.kata.sandi": "Failed to set the password.",
    "z.gagal.menyimpan.progres.dokumen": "Failed to save the document progress.",
    "z.nomor.disalin": "Number copied.",
    "z.ringkasan.belajar": "Average {avg} days, shortest {min}, longest {maks}. Its weight in the estimate is {bobot}%.",
    "y.ada.catatan.perlu.dicek": " There are notes above the form to check.",
    "y.cipl.invoice.packing.beda": "The Invoice and Packing List in the {dok} have a different number or date: {beda}. They should match, so check the documents before saving.",
    "y.cipl.invoice.packing.beda.form": "After the import, the form's Invoice and Packing List have a different number or date: {beda}. They should match, so check the documents before saving.",
    "y.cipl.digabung": "{n} CIPLs combined into one schedule: {daftar}.",
    "y.cipl.digabung.satu": "invoice {nomor} ({n} item(s))",
    "y.cipl.beda.antar": "{isian} differs between the CIPLs ({nilai}). A PIB/PEB holds only one, so the first CIPL's is used.",
    "y.cipl.batal.invoice": "The CIPL was not added, because the add or replace choice was closed.",
    "y.cipl.tanya.invoice.lain.judul": "Another Invoice for the Same PIB?",
    "y.cipl.tanya.tambah": "Add as Invoice No. {ke}",
    "y.cipl.tanya.ganti": "Replace the Old Invoice",
    "y.barang.invoice.ditambahkan": "{n} item(s) of invoice {nomor} were added below the existing items (items {rentang}).",
    "y.barang.invoice.diganti": "The items of invoice {nomor} were replaced with this CIPL ({lama} → {baru} items). Other invoices' items did not change.",
    "y.barang.invoice.ditandai": "{n} item(s) were marked as belonging to this CIPL's invoice, matched by name.",
    "y.bukan.format.dikenali": "\"{nama}\" was not recognised as a PIB, PEB, Packing List, Commercial Invoice or COO. If it is a scan, use the original file.",
    "y.tidak.terbaca.bc.maupun.cipl": "\"{nama}\" was not recognised as a CEISA draft or a CIPL.",
    "y.fasilitas.diterapkan.semua.barang": "The facilities of each item could not be read from the PDF, so they were applied to all items: {daftar}. Check them with the Facility button, and remove them from items that don't get them.",
    "y.fasilitas.pdf.per.barang": "Facilities (Masterlist, SKB PPN/PPH, COO) were filled in per item from the PDF's Keterangan column. Check them with each item's Facility button.",
    "y.coo.pdf.tidak.tertaut.barang": "Not applied to any item: {daftar}. The COO is in the PDF, but no item mentions it. Add it with the Facility button on the items that use it, because a COO lowers their import duty.",
    "y.coo.pdf.kolom33.tidak.terbaca": "Not applied to any item: {daftar}. The items that use it could not be read from the PDF. Add the COO with their Facility button, because a COO lowers their import duty.",
    "y.harga.satuan.tidak.dihitung": "The unit price (USD) is empty, because this PDF has more than 1 item. Fill it in on the Item List tab.",
    "y.hasil.baca.pdf.best.effort": "The data was read from a PDF and may contain mistakes. Check everything before saving, especially the Vessel, Freight, Insurance, NDPBM and each item's weight.",
    "y.berkas.mode.berbeda": "This file looks like a {dokumen} document, but the open form is {form}. Check again before saving.",
    "y.daftar.barang.tidak.diterapkan": "This file's item list was not used, because the form already has items from a more official document. To replace them, delete those items first.",
    "y.hanya.1.blok.tabel.barang": "Only one item table was read, so the prices or weights are incomplete. If this file has both a CI and a PL sheet, check the sheet names.",
    "y.hasil.baca.cipl.best.effort": "The data was read from a CIPL Excel and may contain mistakes. Check the transport mode, HS Codes and each item's gross weight. A CIPL has no Freight, Insurance, NDPBM, BM, PPN or PPH, so fill them in on the Customs tab.",
    "y.berkas.memuat.ci.dan.pl": "This file has both a Commercial Invoice and a Packing List. Prices and quantities come from the CI, weights from the PL.",
    "y.pdf.ini.commercial.invoice": "This is a Commercial Invoice, so it has no weights. To fill them in too, select the Packing List together with it.",
    "y.pdf.ini.packing.list": "This is a Packing List, so it has no prices. To fill them in too, select the Commercial Invoice together with it.",
    "y.sebagian.tanpa.hs.code.cipl": "The CIPL has no HS Code for some items. Complete them on the Item List tab.",
    "y.bruto.per.barang.tidak.ada": "This file has no gross weight per item. The total ({n} kg) was put on the first item; split it yourself if needed.",
    "y.fasilitas.diisi.per.barang": "Facilities (Masterlist, SKB PPN/PPH, COO) and their document numbers were filled in per item. Check them with each item's Facility button.",
    "y.fasilitas.umum.semua.barang": "These facility documents are not linked to an item, so they were applied to all items: {daftar}. Remove them from items that don't get them.",
    "y.coo.tidak.tertaut.barang": "Not applied to any item: {daftar}. The COO is in the draft, but not linked to any item. Add it with the Facility button on the items that use it, because a COO lowers their import duty.",
    "y.dokumen.lain.dicatat": "Other documents were recorded under Supporting Customs Documents: {daftar}.",
    "y.eta.dari.perkiraan.tiba": "ETA set to {tgl} from the document's estimated arrival (Manual).",
    "y.eta.revisi.dari.perkiraan.tiba": "Revised ETA set to {tgl} from the document's estimated arrival.",
    "y.pungutan.dihitung.otomatis": "Some of the BM, PPN or PPH is missing from this file, so it was calculated at the default rates 5% / 11% / 2.5%. Check it if the actual rates differ.",
    "y.pungutan.tidak.cukup.dihitung": "BM, PPN and PPH are missing from this file and can't be calculated. Fill them in on the Customs tab.",
    "y.respon.2003.tidak.ditemukan": "The RESPON sheet has no SPPB date, so the registration date is used. Check the date.",
    "y.respon.2005.jalur.merah": "Red Lane: the SPJM dated {tanggal} is marked as received. The SPPB is not issued yet, so it stays empty.",
    "y.skb.tidak.ditemukan.pemetaan": "The draft has no facility documents (Masterlist, SKB PPN/PPH, COO). If there should be any, add them with the Facility button.",
    "y.netto.total.ke.barang.pertama": "No net weight per item is printed. The total ({kg} kg) was put on the first item.",
    "y.hs.dari.database.hs": "Item {no}'s 8-digit HS Code comes from the HS Code page, because the CIPL only states {cipl}.",
    "y.hs.beda.dengan.database": "Item {no}'s HS Code on the CIPL differs from the HS Code page. The CIPL's is used, so check it.",
    "y.hs.cipl.kode.negara": "Item {no}'s HS Code on the CIPL has more than 8 digits, so its first 8 are used. Check it against the BTKI.",
    "y.hs.cipl.belum.8.digit": "Item {no}'s HS Code is not 8 digits yet. Complete it with the HS Code search on the Item List.",
    "y.cipl.dibaca.mesin.exim": "CIPL read ({format}). Check the transport mode, HS Codes and item names before saving.",
    "y.lepas.dokumen.isi.form": "Drop the PDF / Excel here to fill in the form",
    "y.berkas.sebelumnya.masih.dibaca": "The previous file is still being read. Please wait.",
    "y.membaca.file": "Reading the file…",
    "y.membaca.n.file": "Reading {n} files…",
    "y.pdfc.bukan.pib.peb": "This PDF is not a PIB or PEB.",
    "y.pdfc.pib.dokumen": "The PDF's document and facility list could not be read.",
    "y.pdfc.pib.nilai": "Each item's customs value in the PDF was not read completely.",
    "y.pdfc.peb.dokumen": "The PDF's supporting document list could not be read.",
    "y.pdfc.peb.barang": "The PDF's item list could not be read.",
    "f.lainnya": "Other",
    "f.hapus.baris": "Delete this row",
    "f.rincian.biaya": "Cost Breakdown",
    "f.tambah.baris": "Add Row",
    "f.total.nilai": "Total Amount",
    "f.total.ppn": "Total PPN",
    "f.uraian": "Description",
    "f.nomor.billing.invoice": "Billing/Invoice",
    "f.daftar.barang": "Item List",
    "f.qty": "Qty",
    "f.keterangan.total": "Total Notes",
    "f.semua": "All",
    "f.po.no.tanggal": "PO No. & date",
    "f.tambah.po": "Add PO no. & date",
    "f.tambah.no.mobil": "Vehicle No.",
  },
};

/* Bahasa aktif. Dibaca dari localStorage supaya pilihannya bertahan
   antar kunjungan; "id" kalau belum pernah dipilih. */
let activeLang = "id";
try {
  const tersimpan = localStorage.getItem(I18N_LANG_KEY);
  if (tersimpan && I18N[tersimpan]) activeLang = tersimpan;
} catch (e) {
  /* localStorage bisa ditolak di mode privat — bahasa bawaan saja. */
}

/* Terjemahan satu kunci.

   Kunci yang belum ada TIDAK dikosongkan: ia jatuh ke bahasa Indonesia
   dulu, lalu ke kuncinya sendiri. Layar yang menampilkan
   "hscode.add.help" memang jelek, tapi jauh lebih mudah ditemukan
   daripada bidang kosong tanpa petunjuk apa yang hilang. */
function t(kunci, ganti) {
  const kamus = I18N[activeLang] || I18N.id;
  let teks = kamus[kunci];
  if (teks == null) teks = I18N.id[kunci];
  if (teks == null) return kunci;
  if (ganti) {
    Object.keys(ganti).forEach((k) => {
      teks = teks.split("{" + k + "}").join(ganti[k]);
    });
  }
  return jamakEn(teks);
}

/* JAMAK INGGRIS: "5 schedule(s)" -> "5 schedules", "1 schedule(s)" ->
   "1 schedule". Penentunya angka terdekat di depan kata itu (diselingi
   paling banyak tiga kata: "2 import schedule(s)", "3 cost line(s)",
   atau penutup tag: "<b>1</b> shipment(s)");
   tanpa angka di depannya "(s)" dibiarkan. Hanya teks Inggris -- teks
   Indonesia tidak mengenal bentuk jamak ini. */
function jamakEn(teks) {
  if (activeLang !== "en" || typeof teks !== "string" || teks.indexOf("(s)") < 0) return teks;
  return teks.replace(/(\d[\d.,]*)((?:<\/\w+>)?(?:\s+[A-Za-z][\w-]*){0,3}?)\s+([A-Za-z]+)\(s\)/g, (_, n, antara, kata) => n + antara + " " + kata + (n === "1" ? "" : "s"));
}

/* TERJEMAHAN SEBARIS: tt("Simpan", "Save").

   Untuk teks pendek sekali-pakai -- label, pesan, tombol -- yang cuma
   muncul di SATU tempat. Memberi ratusan teks seperti itu kunci kamus
   masing-masing hanya memindahkan teksnya jauh dari tempat ia dipakai:
   yang membaca kode harus bolak-balik ke kamus untuk tahu apa yang
   tampil di layar. Di sini kedua bahasa berdiri berdampingan.

   Kamus I18N di atas tetap dipakai untuk teks panjang (panduan) dan
   teks yang muncul di banyak tempat. `ganti` sama seperti di t(). */
function tt(id, en, ganti) {
  let teks = activeLang === "en" && en != null ? en : id;
  if (ganti) {
    Object.keys(ganti).forEach((k) => {
      teks = String(teks).split("{" + k + "}").join(ganti[k]);
    });
  }
  return jamakEn(teks);
}

/* Padanan tt() untuk HTML: atribut data-en berisi terjemahan Inggris,
   isi elemen tetap bahasa Indonesia. Teks Indonesia aslinya disimpan
   di data-id saat pertama kali disapu, supaya bisa kembali ketika
   bahasa dipindah lagi ke Indonesia.

     data-en        -> isi elemen
     data-en-ph     -> placeholder
     data-en-title  -> title
     data-en-aria   -> aria-label (dibacakan pembaca layar) */
const I18N_ATRIBUT_EN = [
  ["en", null],
  ["enPh", "placeholder"],
  ["enTitle", "title"],
  ["enAria", "aria-label"],
];
function applyI18nSebaris() {
  I18N_ATRIBUT_EN.forEach(([kunci, atribut]) => {
    const sel = "[data-" + kunci.replace(/[A-Z]/g, (h) => "-" + h.toLowerCase()) + "]";
    const simpan = "id" + kunci.charAt(0).toUpperCase() + kunci.slice(1);
    document.querySelectorAll(sel).forEach((el) => {
      if (el.dataset[simpan] == null) {
        /* Belum pernah diterjemahkan = isinya masih teks Indonesia asli.
           Dalam bahasa Indonesia tidak ada yang perlu ditulis -- dulu
           ratusan elemen ditulis ulang dengan isi yang sama setiap kali
           halaman dibuka. */
        if (activeLang !== "en") return;
        el.dataset[simpan] = atribut ? el.getAttribute(atribut) || "" : el.innerHTML;
      }
      const teks = activeLang === "en" ? el.dataset[kunci] : el.dataset[simpan];
      if (atribut) {
        if (el.getAttribute(atribut) !== teks) el.setAttribute(atribut, teks);
      } else if (el.innerHTML !== teks) el.innerHTML = teks;
    });
  });
}

/* Menyapu seluruh halaman dan mengisi ulang tiap elemen ber-data-i18n.

   data-i18n       -> isi elemen (HTML, supaya <b> di dalam kalimat
                      panduan ikut terbawa)
   data-i18n-ph    -> atribut placeholder
   data-i18n-title -> atribut title */
function applyI18n() {
  /* Hanya yang isinya BERBEDA yang ditulis: menulis innerHTML berarti
     mengurai & membangun ulang elemennya, padahal saat halaman dibuka
     dalam bahasa Indonesia kebanyakan isinya sudah persis kamusnya. */
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const teks = t(el.dataset.i18n);
    if (el.innerHTML !== teks) el.innerHTML = teks;
  });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => {
    const teks = t(el.dataset.i18nPh);
    if (el.getAttribute("placeholder") !== teks) el.setAttribute("placeholder", teks);
  });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const teks = t(el.dataset.i18nTitle);
    if (el.getAttribute("title") !== teks) el.setAttribute("title", teks);
  });
  applyI18nSebaris();
  if (document.documentElement.lang !== activeLang) document.documentElement.lang = activeLang;
}

function setLang(kode) {
  if (!I18N[kode]) return;
  activeLang = kode;
  try {
    localStorage.setItem(I18N_LANG_KEY, kode);
  } catch (e) {
    /* Tidak bisa disimpan: pilihannya tetap berlaku untuk sesi ini. */
  }
  applyI18n();
  // Panel "?" Cara kerja yang terbuka berisi salinan bahasa lama: tutup
  if (typeof caraKerjaTutup === "function") caraKerjaTutup(false);
  /* Layar yang isinya dibuat dari JS tidak ikut tersapu applyI18n --
     applyI18n cuma mengisi elemen ber-data-i18n yang SUDAH ada di
     halaman. Kartu jadwal, label per-buku (MODE_LABELS), dan daftar HS
     Code semuanya dirakit dari string, jadi harus digambar ulang. */
  if (typeof applyModeLabels === "function") applyModeLabels();
  // Tombol Ciutkan / Lebarkan menu di kaki sidebar ditulis dari JS
  if (typeof sbTerapkanLebar === "function") sbTerapkanLebar();
  /* Label form per buku (No. SPPB/No. PEB, Tanggal In Factory/Tanggal
     Stuffing, ...) ditulis ulang SEBELUM label moda di bawah: yang di
     bawah menyesuaikan sebagian darinya lagi untuk kiriman udara. */
  const layarForm = document.getElementById("viewForm");
  if (layarForm && !layarForm.classList.contains("d-none") && modulTundaTermuat()) {
    terapkanLabelForm();
    // Isian form yang dirakit JS -- tabel barang, kartu Dokumen Pelengkap Pabean & Data PIB/PEB Lengkap
    renderItemTable();
    renderDokPelengkapForm();
    renderDataPabeanForm();
    // Papan Mesin Prediksi + Rencana Mundur, kronologi catatan, keterangan kurs NDPBM
    if (typeof syncPredictionForm === "function") syncPredictionForm();
    if (typeof renderNotesTimeline === "function") renderNotesTimeline();
    if (typeof kursSyncSegarkan === "function") kursSyncSegarkan();
  }
  /* Label yang bergantung MODA (Nama Vessel/Voyager, No. Flight/Voyage,
     Pelabuhan/Terminal) ditulis dari JS, bukan lewat data-i18n --
     menandainya di HTML justru akan menimpanya dengan teks generik
     yang tidak sadar moda. */
  if (typeof applyTransportLabels === "function") applyTransportLabels();
  if (typeof render === "function") render();
  if (typeof renderHsCodes === "function") {
    const layar = document.getElementById("viewHsCode");
    if (layar && !layar.classList.contains("d-none")) renderHsCodes();
  }
  /* Halaman lain yang isinya DIRAKIT JavaScript -- tanpa digambar ulang
     di sini, ganti bahasa baru terlihat setelah halamannya dibuka lagi.
     Hanya yang sedang tampil yang digambar ulang; yang tersembunyi akan
     tergambar dengan bahasa baru begitu dibuka. */
  const tampil = (id) => {
    const el = document.getElementById(id);
    return el && !el.classList.contains("d-none");
  };
  if (tampil("viewOverview") && typeof renderOverview === "function") renderOverview();
  if (tampil("viewAccounts") && typeof renderAccounts === "function") renderAccounts();
  if (tampil("viewMasterlist") && typeof renderMasterlist === "function") renderMasterlist();
  if (tampil("viewNamePlate") && typeof npGambar === "function") npGambar();
  if (tampil("viewBanding") && typeof bqGambar === "function") bqGambar();
  // Cek PIB/PEB: pemeriksaannya dijalankan ulang -- baris dari data jadwal ikut bahasa
  if (tampil("viewChecker") && typeof cekJalankan === "function") cekJalankan();
  // Tab BL/AWB, Manifes, COO & Asuransi: digambar ulang langsung (tanpa menunggu pemeriksaan PIB/PEB)
  if (tampil("viewChecker") && typeof cdvGambar === "function") cdvGambar();
  /* Tanggal "Hari ini" di kepala tiap halaman ikut nama hari & bulan
     bahasa aktif ("Rabu" / "Wednesday"). Tanpa ini, di halaman yang
     tidak menggambar ulang penandanya sendiri (Jadwal, HS Code),
     tanggalnya tertinggal di bahasa lama. */
  if (typeof paintTodayStamps === "function") paintTodayStamps();
  // Keadaan pembaruan langsung di menu akun (data/realtime.js)
  if (typeof rtGambarStatus === "function") rtGambarStatus();
  if (typeof skemaGambarStatus === "function") skemaGambarStatus();
  if (tampil("viewDocNum")) {
    if (typeof renderDocNumSubTabs === "function") renderDocNumSubTabs();
    if (typeof renderDocNumHistory === "function") renderDocNumHistory();
    if (typeof refreshDocNumPreview === "function" && typeof docNumActiveTab !== "undefined")
      refreshDocNumPreview(docNumActiveTab);
    // Keterangan skema pihak invoice & tanda "= Penjual/Penerima"
    if (typeof invSegarkanTanda === "function" && typeof invPanel === "function" && invPanel())
      invSegarkanTanda(invPanel());
  }
  /* Tabel isian No. Dokumen yang dirakit JS (placeholder, label kartu di
     layar sempit, judul kelompok & kaki totalnya) -- juga saat halamannya
     tersembunyi: membukanya nanti tidak menggambarnya ulang. */
  if (typeof renderFundDokumen === "function") renderFundDokumen();
  if (typeof renderFundLines === "function") renderFundLines();
  /* Aturan Doc No (jumlah vendor, keterangan tombol, contoh Doc No
     bawaan) & keterangan Doc No bawaan di bawah kotak Doc No -- dirakit
     fund-docno.js; juga saat halamannya tersembunyi. */
  if (typeof fundDocNoGambar === "function") fundDocNoGambar();
  // Kotak "Aturan No. Invoice" di sampingnya: jumlah vendor & keterangan tombolnya juga dirakit JS
  if (typeof fundInvoiceGambar === "function") fundInvoiceGambar();
  if (typeof fundDocNoKeterangan === "function" && typeof docNumPanelEl === "function") fundDocNoKeterangan(docNumPanelEl("fund"));
  if (typeof renderDoLines === "function") renderDoLines();
  // Surat bea cukai: daftar invoice, barang & lampiran foto (surat-bc.js)
  if (typeof suratGambarDaftar === "function") suratGambarDaftar();
  /* Label ber-moda & ber-jenis di form Surat (MAWB/MBL, Flight/Sail,
     Party/Koli) ikut bahasa -- juga saat halamannya tersembunyi. */
  if (typeof suratPerbaruiLabelAngkut === "function" && typeof docNumPanelEl === "function")
    suratPerbaruiLabelAngkut(docNumPanelEl("letter"));
  else if (typeof renderSuratBarang === "function") renderSuratBarang();
  /* Tombol rentang tanggal riwayat Pengajuan Dana ("Pilih Rentang
     Tanggal", nama bulan) -- instansnya hidup terus, jadi ditulis ulang
     walau halamannya sedang tidak tampil. */
  if (typeof dnPemilihRentang !== "undefined" && dnPemilihRentang) dnPemilihRentang.setel(docNumRentang[0], docNumRentang[1]);

  document.querySelectorAll("[data-lang-pick]").forEach((el) => {
    el.classList.toggle("active", el.dataset.langPick === kode);
  });
}

/* PENGKABELAN.

   Berkas ini dimuat di ujung <body>, jadi elemennya sudah terbaca --
   tidak perlu menunggu DOMContentLoaded.

   Dijaga `typeof document`: berkas ini juga dimuat oleh uji mesin
   (qa/engine-test.js) yang berjalan TANPA DOM, karena berkas lain di
   sana memanggil t() saat dimuat. Kamus & t() tetap berguna di sana;
   yang tidak berlaku cuma pengkabelan tombolnya. */
if (typeof document !== "undefined") {
  document.addEventListener("click", (e) => {
    const tombol = e.target.closest("[data-lang-pick]");
    if (!tombol) return;
    e.preventDefault();
    setLang(tombol.dataset.langPick);
  });

  /* Disapu sekali saat mulai: tanpa ini pilihan yang tersimpan dari
     kunjungan sebelumnya baru berlaku setelah tombolnya ditekan lagi. */
  applyI18n();
  document.querySelectorAll("[data-lang-pick]").forEach((el) => {
    el.classList.toggle("active", el.dataset.langPick === activeLang);
  });
}
