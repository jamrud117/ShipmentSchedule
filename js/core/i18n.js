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
    "nav.checker": "Cek PIB/PEB",
    "nav.accounts": "Akun",
    "menu.language": "Bahasa",
    "menu.theme": "Tampilan",
    "menu.logout": "Keluar",

    // -- Halaman HS Code
    "hscode.list.title": "Daftar HS Code",
    "hscode.reload": "Muat ulang",
    "hscode.add.button": "Tambah HS Code",
    "hscode.sub": "Pasangan nama barang &amp; HS Code — dicari lewat tombol cari di kolom HS Code pada Daftar Barang.",
    "hscode.empty.search": "Tidak ada yang cocok dengan pencarian.",
    "hscode.empty.none": "Belum ada data HS Code. Tambahkan lewat tombol Tambah HS Code di atas.",
    "hscode.loading": "Memuat database HS Code…",
    "hscode.loadFail":
      "Gagal memuat database HS Code. Pastikan migration-hs-code-database.sql sudah dijalankan.",
    "hscode.pager.showing": "Menampilkan {awal} dari {total} HS Code",
    "hscode.pager.perPage": "Per halaman",
    "hscode.count": "HS Code tersimpan",

    // -- Keterangan isian (form jadwal)
    "form.note.itemPackaging":
      "Kemasan diisi per barang. <b>Import</b>: jumlah + jenis (cth. “5 BOX”), Total Package terjumlah otomatis. <b>Export</b>: dimensi P×L×T cm, CBM otomatis — kolom Kemasan-nya sendiri tetap diisi seperti Import, dan Total Package-nya ikut terjumlah otomatis. Barang yang berbagi satu box: isi pada baris pertama, kosongkan sisanya — di surat jalan baris itu tercetak menyatu.",
    "form.note.duty":
      "Terisi otomatis sama dengan kolom Dibayar tab Pungutan Data PIB, dihitung per barang. <b>BM</b> = Nilai Pabean × Tarif BM barangnya, dibulatkan ke atas ke ribuan · <b>PPN</b> = (Nilai Pabean + BM) × 11% · <b>PPH</b> = (Nilai Pabean + BM) × 2,5%. <b>Tarif BM diisi per barang</b> di kolom Tarif BM (%) tab 2. Daftar Barang — terisi otomatis dari HS Code-nya. Barang ber-SKB BM / Masterlist, SKB PPN atau SKB PPh tidak ikut dibayar pungutan itu. Barang yang memakai COO bertarif BM 0%. Ketik sendiri untuk mengganti; kosongkan untuk kembali otomatis.",
    "form.note.fundSubject":
      "Dipakai sebagai <b>Subject</b> pada Form Pengajuan Dana yang dicetak. Terisi otomatis dari Jenis Pengeluaran, vendor, Jenis Transaksi & barang BL/AWB-nya selama belum diubah sendiri.",
    "form.note.totalValue":
      "Total nilai barang (USD) diambil otomatis dari penjumlahan qty × harga/unit pada tab Daftar Barang.",
    "form.note.customsBasis":
      "CIF = Total Nilai Barang + Freight + Insurance. Nilai Pabean = CIF × NDPBM — dasar BM, PPN, dan PPH di bawah.",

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
    "f.kontainer": "No. Kontainer/Seal",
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
    "f.pilih": "— pilih —",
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
    "m.akun.viewer.tidak.bisa.mengubah.data": "Akun Viewer tidak bisa mengubah data.",
    "m.catatan.ditambahkan": "Catatan ditambahkan.",
    "m.data.invoice.tidak.ditemukan": "Data invoice tidak ditemukan.",
    "m.data.pengajuan.dana.tidak.ditemukan": "Data pengajuan dana tidak ditemukan.",
    "m.data.surat.jalan.tidak.ditemukan": "Data surat jalan tidak ditemukan.",
    "m.estimated.delivery.dihitung.ulang.otomatis": "Est. Delivery dihitung ulang otomatis.",
    "m.estimated.delivery.dikunci.mode.berpindah.ke.m": "Est. Delivery dikunci — mode berpindah ke Manual.",
    "m.estimated.delivery.dikunci.mode.manual": "Est. Delivery dikunci (mode Manual).",
    "m.eta.dihitung.ulang.otomatis": "ETA dihitung ulang otomatis.",
    "m.eta.diketik.manual.mode.eta.berpindah.ke.manua": "ETA diketik manual — mode ETA berpindah ke Manual.",
    "m.eta.diketik.manual.mode.eta.jadwal.ini.berpind": "ETA diketik manual — mode ETA jadwal ini berpindah ke Manual.",
    "m.file.excel.ini.tidak.punya.data.cuma.header.at": "Berkas Excel ini tidak memuat data (hanya baris judul, atau kosong).",
    "m.file.excel.ini.tidak.punya.sheet.sama.sekali": "Berkas Excel ini tidak memuat satu lembar pun.",
    "m.gagal.membaca.file.excel.ini.pastikan.formatny": "Gagal membaca berkas Excel ini. Pastikan formatnya sesuai templat Bulk Export.",
    "m.gagal.menghapus": "Gagal menghapus.",
    "m.gagal.menghapus.data.dari.database": "Gagal menghapus data dari database.",
    "m.gagal.mengimpor.data.ke.database": "Gagal mengimpor data ke database.",
    "m.gagal.mengubah.peran.perubahan.dibatalkan": "Gagal mengubah peran. Perubahan dibatalkan.",
    "m.gagal.menyimpan.hs.code.baru": "Gagal menyimpan HS Code baru.",
    "m.gagal.menyimpan.jadwal.ke.database": "Gagal menyimpan jadwal ke database.",
    "m.gagal.menyimpan.perubahan": "Gagal menyimpan perubahan.",
    "m.gagal.menyimpan.perubahan.ke.database.memuat.u": "Gagal menyimpan perubahan ke database — memuat ulang data.",
    "m.halaman.kelola.akun.hanya.untuk.peran.exim": "Halaman kelola akun hanya untuk peran Exim.",
    "m.hanya.peran.exim.yang.boleh.mengubah.jadwal": "Hanya peran Exim yang boleh mengubah jadwal.",
    "m.invoice.ini.belum.ditautkan.ke.jadwal.export.d": "Invoice ini belum ditautkan ke jadwal Export — daftar barang tercetak kosong.",
    "m.isian.nomor.berhasil.diperbarui": "Isian nomor berhasil diperbarui.",
    "m.jadwal.berhasil.dihapus": "Jadwal berhasil dihapus.",
    "m.jadwal.berhasil.disimpan": "Jadwal berhasil disimpan.",
    "m.jadwal.yang.ditautkan.tidak.ditemukan.daftar.b": "Jadwal yang ditautkan tidak ditemukan — daftar barang dikosongkan.",
    "m.kronologi.diperbarui": "Kronologi diperbarui.",
    "m.minimal.harus.ada.1.barang.dalam.pengiriman.in": "Minimal harus ada 1 barang dalam pengiriman ini.",
    "m.mohon.isi.etd.dan.eta.terlebih.dahulu": "Mohon isi ETD dan ETA terlebih dahulu.",
    "m.mohon.isi.minimal.1.nama.barang.pada.tab.dafta": "Mohon isi minimal 1 nama barang pada tab Daftar Barang.",
    "m.nama.username.diperbarui": "Nama & username diperbarui.",
    "m.nomor.berikutnya.harus.angka.minimal.1": "Nomor berikutnya harus angka minimal 1.",
    "m.panel.jenis.dokumen.ini.tidak.ditemukan": "Panel jenis dokumen ini tidak ditemukan.",
    "m.peran.sendiri.tidak.bisa.diubah.dari.halaman.i": "Peran sendiri tidak bisa diubah dari halaman ini.",
    "m.perubahan.tersimpan": "Perubahan tersimpan.",
    "m.pilih.file.excel.dulu": "Pilih berkas Excel terlebih dahulu.",
    "m.pintasan.ctrl.k.cari.cepat.pencarian.n.jadwal.": "Pintasan: Ctrl+K cari cepat · / pencarian · N jadwal baru · T kembali ke atas · Ctrl/Alt+PgUp/PgDn pindah tab · Ctrl+H riwayat No. Dokumen",
    "m.sesi.berakhir.karena.tidak.ada.aktivitas": "Sesi berakhir karena tidak ada aktivitas.",
    "m.sesi.dilanjutkan": "Sesi dilanjutkan.",
    "m.tidak.ada.barang.untuk.disalin": "Tidak ada barang untuk disalin.",
    "m.tidak.ada.baris.yang.bisa.dikenali.pastikan.ko": "Tidak ada baris yang bisa dikenali — pastikan kolom AJU terisi di baris pertama tiap jadwal.",
    "m.tidak.ada.jadwal.dengan.barang.yang.valid.di.f": "Tidak ada jadwal dengan barang yang sah di berkas ini.",
    "m.tulis.dulu.isi.catatannya": "Tulis dulu isi catatannya.",

    // -- Kalimat panduan, tombol & placeholder
    "ph.cari": "Cari",
    "ph.cari.no.aju.invoice.shipper.vessel.atau.ketik.": "Cari no. aju, invoice, shipper, vessel — atau ketik perintah…",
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
    "ph.nomor.kontainer": "Nomor kontainer / segel",
    "ph.nomor.master.b.l.atau.awb": "Nomor Master B/L atau AWB",
    "ph.nomor.po.pembeli": "Nomor PO pembeli",
    "ph.nomor.polisi.kendaraan": "Nomor polisi kendaraan",
    "ph.no.si.otomatis": "Otomatis: {n} — bisa diganti",
    "ph.nomor.si": "Nomor SI",
    "ph.nomor.sppb": "Nomor SPPB",
    "ph.nomor.voyage.atau.penerbangan": "Nomor voyage atau penerbangan",
    "ph.tulis.kronologi.atau.kejadian.ctrl.enter.untuk": "Tulis kronologi atau kejadian… Ctrl+Enter untuk kirim.",
    "u.2.daftar.barang": "2. Daftar Barang",
    "u.atau.isi.otomatis.dari.pdf.pib.peb": "Atau isi otomatis dari PDF PIB / PEB",
    "u.belum.ada.jadwal.di.sini": "Belum Ada Jadwal di Sini",
    "u.cari.cepat": "Cari cepat",
    "u.daftar.barang": "daftar barang",
    "u.daftar.barang.berat.dan.dimensi.diambil.dari.j": "Daftar barang, berat, dan dimensi diambil dari jadwal ini.",
    "u.hapus.semua.import": "Hapus Semua Import",
    "u.hari.ini": "Hari ini",
    "u.isi.otomatis.dari.dokumen": "Isi otomatis dari dokumen",
    "u.kolomnya.sudah.sesuai.lengkap.dengan.baris.con": "Kolomnya sudah sesuai, lengkap dengan baris contoh dan lembar cara mengisi.",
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
    "u.permintaan.nomor.permintaan.dana": "Permintaan Nomor Permintaan Dana",
    "u.permintaan.nomor.surat": "Permintaan Nomor Surat",
    "u.pilih.rentang.tanggal": "Pilih Rentang Tanggal",
    "u.seluruh.jadwal.pada.buku.yang.aktif": "Seluruh jadwal pada buku yang aktif",
    "u.simpan": "Simpan",
    "u.sistem.pelacakan.jadwal.import.export.internal": "Sistem pelacakan jadwal import & export internal — ETD, ETA, dokumen kepabeanan, dan daftar barang dalam satu papan.",
    "u.tambah.jadwal": "Tambah Jadwal",
    "u.tambah.jadwal.import": "Tambah Jadwal Import",
    "u.tambahkan.jadwal.pengiriman.pertama.atau.longg": "Tambahkan jadwal pengiriman pertama, atau longgarkan saringan kalau datanya memang sudah ada.",
    "u.total.jadwal": "Total Jadwal",
    "u.total.nilai.barang.usd": "Total Nilai Barang (USD)",
    "u.ya.hapus": "Ya, Hapus",
    "u.yang.perlu.ditindak.hari.ini": "Yang perlu ditindak hari ini",

    // -- Pesan pemeriksaan, mesin prediksi & kelola akun
    "s.akun.belum.aktif.minta.admin.menjalankan.ulang": "Akun belum aktif. Minta admin menjalankan ulang auth-roles-migration.sql.",
    "s.akun.sendiri.tidak.bisa.dihapus": "Akun sendiri tidak bisa dihapus",
    "s.akun.sudah.tidak.ada": "Akun sudah tidak ada.",
    "s.apa.yang.perlu.ditindak.hari.ini": "Apa yang perlu ditindak hari ini",
    "s.bawaan.rute.belum.terdaftar": "Bawaan (rute belum terdaftar)",
    "s.buku.yang.sedang.aktif": "Buku yang sedang aktif",
    "s.cari.hs.code.dari.database.berdasarkan.nama.ba": "Cari HS Code dari database berdasarkan nama barang atau angka HS Code",
    "s.database.tidak.mengembalikan.nomor": "Database tidak mengembalikan nomor.",
    "s.dihitung.otomatis.dari.eta.milestone.dokumen.k": "Dihitung otomatis dari ETA & milestone dokumen. Ketik untuk mengunci tanggalnya (mode Manual).",
    "s.email.itu.sudah.terdaftar": "Email itu sudah terdaftar.",
    "s.eta.belum.ada.jadi.estimated.delivery.belum.bi": "ETA belum ada, jadi Est. Delivery belum bisa dihitung.",
    "s.eta.dihitung.dari.etd.delay": "ETA dihitung dari ETD Delay",
    "s.etd.belum.diisi": "ETD belum diisi.",
    "s.hanya.peran.exim.yang.boleh.mengubah.data": "Hanya peran Exim yang boleh mengubah data.",
    "s.ini.satu.satunya.akun.exim.naikkan.akun.lain.d": "Ini satu-satunya akun Exim — naikkan akun lain dulu sebelum menghapusnya.",
    "s.isi.catatan.tidak.boleh.kosong": "Isi catatan tidak boleh kosong.",
    "s.isi.update.eta.dan.atau.update.etd.untuk.mengh": "Isi Update ETA dan/atau Update ETD untuk menghitung lama delay.",
    "s.jadwal.tidak.ditemukan": "(jadwal tidak ditemukan)",
    "s.jenis.muatan.belum.diisi": "Jenis Muatan belum diisi",
    "s.jumlah.kemasan.untuk.barang.ini": "Jumlah kemasan untuk barang ini",
    "s.kedatangan.perkiraan.dari.manifest": "Kedatangan (perkiraan dari Manifest)",
    "s.kedatangan.sudah.dikonfirmasi": "Kedatangan sudah dikonfirmasi",
    "s.kedua.kata.sandi.belum.sama": "Kedua kata sandi belum sama.",
    "s.keluar.dari.aplikasi": "Keluar dari Aplikasi",
    "s.kesalahan.tidak.diketahui": "kesalahan tidak diketahui",
    "s.kode.maskapai.tidak.dikenali": "Kode maskapai tidak dikenali",
    "s.kosongkan.kalau.barang.ini.masih.satu.kemasan.": "Kosongkan kalau barang ini masih satu kemasan dengan baris di atas",
    "s.kosongkan.kalau.tanggal.dokumennya.belum.diket": "Kosongkan kalau tanggal dokumennya belum diketahui — hari ini yang dipakai.",
    "s.lewat.eta.atau.delay": "Lewat ETA atau delay",
    "s.mode.manual.tanggal.belum.diisi": "Mode manual, tanggal belum diisi.",
    "s.nama.barang.hs.code.yang.sudah.pernah.dipakai.": "Nama barang & HS Code yang sudah pernah dipakai — supaya bisa dicari lagi nanti dari Daftar Barang.",
    "s.nama.kapal.belum.diisi": "Nama kapal belum diisi",
    "s.nama.lengkap.dan.username.yang.dipakai.untuk.m": "Nama lengkap dan username yang dipakai untuk masuk.",
    "s.nama.username.dan.kata.sandi.harus.diisi": "Nama, username, dan kata sandi harus diisi.",
    "s.no.penerbangan.belum.diisi": "No. penerbangan belum diisi",
    "s.panel.form.tidak.ditemukan": "Panel form tidak ditemukan.",
    "s.pelabuhan.bandara.asal.belum.diisi": "Pelabuhan/bandara asal belum diisi",
    "s.pelabuhan.bandara.tujuan.belum.diisi": "Pelabuhan/bandara tujuan belum diisi",
    "s.pelayaran.tidak.dikenali": "Pelayaran tidak dikenali",
    "s.peran.sendiri.tidak.bisa.diubah.dari.sini": "Peran sendiri tidak bisa diubah dari sini",
    "s.perbaiki.tanggal.atau.isi.catatan": "Perbaiki tanggal atau isi catatan.",
    "s.rute.belum.dikenali": "Rute belum dikenali",
    "s.sesi.anda.akan.ditutup.dan.halaman.kembali.ke.": "Sesi Anda akan ditutup dan halaman kembali ke layar masuk.",
    "s.tanggal.tidak.diketahui": "Tanggal tidak diketahui",
    "s.tanggal.tidak.valid": "Tanggal tidak valid.",
    "s.tidak.ada.data.untuk.disalin": "Tidak ada data untuk disalin.",
    "s.tidak.ada.jadwal.pending.semua.sudah.delivered": "Tidak ada jadwal pending (semua sudah Delivered/Arrived) untuk dilaporkan.",
    "s.tidak.ada.yang.cocok": "Tidak ada yang cocok.",
    "s.tidak.bisa.menghubungi.server.periksa.koneksi": "Tidak bisa menghubungi server. Periksa koneksi.",
    "s.username.atau.email.itu.tidak.terdaftar": "Username atau email itu tidak terdaftar.",
    "s.username.email.atau.kata.sandi.salah": "Username/email atau kata sandi salah.",
    "s.username.email.dan.kata.sandi.harus.diisi": "Username/email dan kata sandi harus diisi.",
    "s.username.itu.sudah.dipakai": "Username itu sudah dipakai.",
    "s.username.itu.sudah.dipakai.akun.lain": "Username itu sudah dipakai akun lain.",

    // -- Placeholder & tooltip sisa
    "ph.alamat.lengkap.consignee.terisi.otomatis.untuk": "Alamat lengkap consignee — terisi otomatis untuk buyer yang sudah dikenal",
    "ph.alamat.lengkap.penerima": "Alamat lengkap penerima",
    "ph.cara.tenggat.pembayaran": "Cara & tenggat pembayaran",
    "ph.catatan.khusus.untuk.forwarder": "Catatan khusus untuk forwarder",
    "ph.catatan.tambahan.pada.dokumen": "Catatan tambahan pada dokumen",
    "ph.huruf.kecil.tanpa.spasi": "Huruf kecil, tanpa spasi",
    "ph.incoterm": "Incoterm",
    "ph.instansi.perusahaan.tujuan": "Instansi / perusahaan tujuan",
    "ph.jumlah.jenis.kemasan": "Jumlah & jenis kemasan",
    "ph.keperluan.penomoran": "Keperluan penomoran…",
    "ph.kosongkan.bila.diisi.forwarder": "Kosongkan bila diisi forwarder",
    "ph.kota.negara.pelabuhan.muat": "Kota, negara pelabuhan muat",
    "ph.kota.negara.tujuan.akhir": "Kota, negara tujuan akhir",
    "ph.minimal.8.karakter": "Minimal 8 karakter",
    "ph.pihak.yang.diberi.tahu": "Pihak yang diberi tahu",
    "ti.cari.cepat.lintas.import.export": "Cari Cepat Lintas Import & Export",
    "ti.eta.diisi.manual.dari.forwarder.mesin.tidak.ak": "ETA diisi manual dari forwarder — mesin tidak akan menimpanya",
    "ti.hapus.rentang.tanggal": "Hapus rentang tanggal",
    "ti.tambah.jadwal": "Tambah Jadwal",
    "ti.tanggal.dikunci.dipakai.untuk.laporan.mesin.ti": "Tanggal dikunci — dipakai untuk laporan, mesin tidak akan menimpanya",
    "u.etd.rute.tipe.pengiriman.atau.direct.transit.b": "ETD, rute, tipe pengiriman, atau direct/transit berubah — tapi ETA manual tidak ikut dihitung ulang. Pilih salah satu.",

    // -- Halaman Kelola Akun
    "a.fungsi.hapus.akun.belum.ada.jalankan.ulang.aut": "Fungsi hapus akun belum ada. Jalankan ulang auth-roles-migration.sql.",
    "a.fungsi.setel.sandi.belum.ada.jalankan.ulang.au": "Fungsi setel sandi belum ada. Jalankan ulang auth-roles-migration.sql.",
    "a.gagal.menghapus.akun": "Gagal menghapus akun.",
    "a.hapus.akun.ini": "Hapus akun ini",
    "a.kata.sandi.minimal.8.karakter": "Kata sandi minimal 8 karakter.",
    "a.kata.sandi.terlalu.lemah.gunakan.minimal.8.kar": "Kata sandi terlalu lemah. Gunakan minimal 8 karakter.",
    "a.konfirmasi": "Konfirmasi",
    "a.nama.lengkap": "Nama lengkap",
    "a.setel.kata.sandi": "Setel kata sandi",
    "a.setel.sandi": "Setel sandi",
    "a.setel.ulang.kata.sandi": "Setel ulang kata sandi",
    "a.ubah.data.akun": "Ubah data akun",
    "a.ubah.nama.username": "Ubah nama & username",
    "a.ubah.peran.akun.ini": "Ubah peran akun ini",

    // -- Teks pada kartu & layar masuk
    "c.batalkan.tahap.dokumen": "Batalkan Tahap Dokumen",
    "c.berangkat.hari.ini": "Berangkat Hari Ini",
    "c.diantar.hari.ini": "Diantar Hari Ini",
    "c.masuk": "Masuk",
    "c.pemberitahuan.ekspor.barang": "Pemberitahuan Ekspor Barang",
    "c.pemberitahuan.impor.barang": "Pemberitahuan Impor Barang",
    "c.ubah.kronologi": "Ubah Kronologi",
    "c.masuk.2": "Masuk…",

    // -- Dialog, tooltip & tombol halaman form
    "ph.kurs.ndpbm": "Kurs NDPBM",
    "ti.eta.dihitung.mesin.dari.etd.lama.transit": "ETA dihitung mesin dari ETD + lama transit",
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
    "u.mengganti": "MENGGANTI",
    "u.pertahankan.eta.manual": "Pertahankan ETA Manual",
    "u.pesan": "Pesan",
    "u.pintasan": "Pintasan",
    "u.section.aktif": "Section aktif",
    "u.tutup": "Tutup",
    "u.unduh.excel": "Unduh Excel",
    "c.nama.sarana": "Nama {x}",
    "f.nilai.pabean.rp": "Nilai Pabean (Rp)",
    "u.kelola.akun.hak.akses": "Kelola akun & hak akses",
    "u.nama.lengkap": "Nama lengkap",
    "c.belum.ada.fasilitas.untuk.barang.ini": "Belum ada fasilitas untuk barang ini.",
    "c.tanggal.in.factory.sudah.terisi": "Tanggal In Factory sudah terisi — perkiraan digantikan tanggal sebenarnya.",
    "c.tidak.ada.akun.yang.cocok": "Tidak ada akun yang cocok.",
    "c.belum.dikenali": "belum dikenali",
    "c.jenis.muatan.belum.diisi.dianggap.fcl": "(Jenis Muatan belum diisi — dianggap FCL)",
    "c.semua.milestone.sudah.dikonfirmasi": "· Semua milestone sudah dikonfirmasi",
    "v.antar.ke.pabrik": "Antar ke pabrik",
    "v.belum.ada.catatan.tulis.kronologi.pertama.di.k": "Belum ada catatan. Tulis kronologi pertama di kotak atas — tiap entri otomatis diberi tanggal & jam.",
    "v.belum.ada.kronologi": "Belum ada kronologi.",
    "v.belum.ada.pengiriman.aktif": "Belum ada pengiriman aktif.",
    "v.dasar.hitungan.digeser.ke.hari.ini": "Dasar hitungan digeser ke hari ini",
    "v.fedex.layanan.tidak.disebut.dianggap.priority": "FedEx (layanan tidak disebut — dianggap Priority)",
    "v.gagal.membaca.file.yang.dipilih.coba.lagi": "Gagal membaca file yang dipilih. Coba lagi.",
    "v.gagal.menyalin.ke.clipboard": "Gagal menyalin ke clipboard.",
    "v.hapus.semua.export": "Hapus semua export",
    "v.hapus.semua.import": "Hapus semua import",
    "v.kolom.doc.progress.belum.ada.jalankan.ulang.sc": "Kolom doc_progress belum ada. Jalankan ulang schema-migration.sql.",
    "v.otomatis.dari.total.jumlah.kemasan.semua.baran": "Otomatis dari total Jumlah Kemasan semua barang — edit lewat kolom Kemasan di tabel barang.",
    "v.pendaftaran.dimatikan.di.supabase.nyalakan.di.": "Pendaftaran dimatikan di Supabase. Nyalakan di Authentication → Providers → Email, atau buat akun lewat Add user.",
    "v.salin.ke.excel": "Salin ke Excel",
    "v.sama.dengan.hitungan.mesin": "sama dengan hitungan mesin",
    "v.tanggal.dokumen.lebih.dari.90.hari.ke.depan.pe": "Tanggal dokumen lebih dari 90 hari ke depan — periksa lagi tahunnya.",
    "v.template.all.export.berhasil.disalin.ke.clipbo": "Template All Export berhasil disalin ke Clipboard.",
    "v.template.all.import.berhasil.disalin.ke.clipbo": "Template All Import berhasil disalin ke Clipboard.",
    "v.template.daily.export.berhasil.disalin.ke.clip": "Template Daily Export berhasil disalin ke Clipboard.",
    "v.template.daily.import.berhasil.disalin.ke.clip": "Template Daily Import berhasil disalin ke Clipboard.",
    "v.template.info.barang.baru.berhasil.disalin.ke.": "Template Info Barang Baru berhasil disalin ke Clipboard.",
    "v.template.report.berhasil.disalin.ke.clipboard": "Template Report berhasil disalin ke Clipboard.",
    "v.ubah.tanggal.amp.isi.catatan": "Ubah tanggal &amp; isi catatan",
    "v.update.eta.yang.diisi.yang.dipakai.sebagai.acu": "· Update ETA yang diisi yang dipakai sebagai acuan",
    "v.username.minimal.3.karakter.hanya.huruf.angka.": "Username minimal 3 karakter, hanya huruf/angka/titik/garis.",
    "w.berat.kotor.bruto.sebagian.semua.barang.tidak.": "Berat kotor (bruto) sebagian/semua barang tidak terbaca — isi manual per barang.",
    "w.master.house.awb.tidak.ditemukan.biasanya.di.s": "Master/House AWB tidak ditemukan (biasanya di sheet info gudang/MAWB-HAWB) — isi manual.",
    "w.master.house.bl.awb.tidak.ditemukan.di.sheet.d": "Master/House BL/AWB tidak ditemukan di sheet DOKUMEN (kode 704/741 untuk master, 705/740 untuk house).",
    "w.moda.transportasi.tidak.terdeteksi.dari.kode.c": "Moda transportasi tidak terdeteksi dari KODE CARA ANGKUT — cek manual di tab Transportasi.",
    "w.nama.shipper.kode.entitas.9.tidak.ditemukan.di": "Nama Shipper (KODE ENTITAS=9) tidak ditemukan di sheet ENTITAS.",
    "w.nama.vessel.maskapai.tidak.terbaca.otomatis.da": "Nama Vessel/Maskapai tidak terbaca otomatis dari PDF — isi manual.",
    "w.nama.vessel.sarana.pengangkut.tidak.terbaca.ot": "Nama Vessel/Sarana Pengangkut tidak terbaca otomatis dari PDF — isi manual.",
    "w.nomor.tanggal.pendaftaran.peb.tidak.terbaca.da": "Nomor & Tanggal Pendaftaran (PEB) tidak terbaca dari PDF — isi manual.",
    "w.nomor.tanggal.pendaftaran.sppb.tidak.terbaca.d": "Nomor & Tanggal Pendaftaran (SPPB) tidak terbaca dari PDF — isi manual.",
    "w.sheet.barang.kosong.tidak.ditemukan.daftar.bar": "Sheet BARANG kosong/tidak ditemukan — daftar barang tidak terisi otomatis, tambahkan manual.",
    "w.terms.fob.tapi.kolom.fob.tidak.ditemukan.di.sh": "Terms FOB tapi kolom FOB tidak ditemukan di sheet BARANG — harga satuan tiap barang jadi 0, cek manual.",
    "w.harga.fob.dari.kolom.cif": "Terms FOB, tetapi kolom FOB sheet BARANG kosong untuk Seri Barang {daftar} — harga satuannya diambil dari kolom CIF, yang bisa sudah termasuk freight & asuransi. Cocokkan dengan invoice.",
    "w.harga.cif.dari.kolom.fob": "Terms {terms}: kolom CIF sheet BARANG kosong untuk Seri Barang {daftar} — harga satuannya diambil dari kolom FOB. Cocokkan dengan invoice.",
    "w.tidak.ada.baris.barang.yang.terbaca.dari.tabel": "Tidak ada baris barang yang terbaca dari tabel Goods Descriptions.",
    "w.tidak.ditemukan.entri.skb.atau.e.coo.di.lembar": "Tidak ditemukan entri SKB atau COO di lembar Pemenuhan Persyaratan/Fasilitas — cek manual kalau seharusnya ada.",
    "w.barang.sudah.masuk.pabrik": "Barang sudah masuk pabrik — perkiraan digantikan tanggal sebenarnya.",
    "w.belum.ada.daftar": " · belum ada {x}",
    "w.ditandai.delay.tanpa.tanggal": "Ditandai DELAY tapi tanggal update belum diisi",
    "w.hapus.hs.code.untuk": "Hapus HS Code untuk \"{n}\" ({k})? Jadwal yang sudah memakai HS Code ini TIDAK ikut berubah — cuma tidak akan muncul lagi di pencarian.",
    "w.hs.code.untuk.dihapus": "HS Code untuk \"{x}\" dihapus.",
    "w.hs.code.untuk.tersimpan": "HS Code untuk \"{x}\" tersimpan.",
    "w.kata.sandi.baru.untuk": "Kata sandi baru untuk \"{x}\". Sampaikan langsung ke yang bersangkutan — tidak ada email yang dikirim.",
    "w.muatan.belum.diisi": " · muatan belum diisi",
    "w.operator.belum.dipastikan": "Deretan kapal \"… VOYAGER\" (operator belum dipastikan)",
    "w.belum.ada.x": "Belum ada {x}",
    "w.reason.delay": "Delay",
    "w.reason.dokumen": "Dokumen",
    "w.reason.hari.ini": "Hari ini",
    "w.reason.hmin": "H-{n}",
    "w.reason.mundur": "Mundur {n}h",
    "w.reason.telat": "Telat {n}h",
    "w.sudah.lewat.statusnya.masih": "{basis} {tgl} sudah lewat — statusnya masih {status}",
    "w.tiba.sebentar.lagi.tapi.belum.ada": "Tiba sebentar lagi tapi belum ada {x}",
    "w.belum.cukup": "belum cukup",
    "w.gagal.menerbitkan.nomor": "Gagal menerbitkan nomor: {err}. Jangan tekan ulang berkali-kali — cek dulu daftar \"Nomor Terakhir Terbit\" di bawah.",
    "w.hapus.nomor": "Hapus nomor {label}?\n\nCatatannya hilang permanen. Kalau ini nomor terakhir di deretnya, nomor tersebut akan dipakai lagi pada penerbitan berikutnya.",
    "w.mulai.ulang.penomoran": "Mulai ulang penomoran {jenis} dari {satu}?\n\nNomor yang sudah terbit TIDAK dihapus — tetap tersimpan di seri sebelumnya. Penerbitan berikutnya masuk ke seri baru dan dimulai dari {satu}.",
    "w.nomor.sudah.pernah.terbit": "Nomor {n} sudah pernah terbit di periode {p}. Pakai {m} atau lebih besar, atau hapus dulu riwayatnya.",
    "w.barang.qty.tidak.terbaca": "Barang #{n} (\"{nama}\"): qty/satuan/berat tidak terbaca otomatis dari PDF — isi manual.",
    "w.digabung.otomatis.dari.2.berkas": "Digabung otomatis dari 2 berkas yang dipilih sekaligus (Commercial Invoice + Packing List) — harga & qty dari CI, berat dari PL.",
    "w.harga.satuan.dipertahankan": "Harga satuan {n} barang dipertahankan dari data sebelumnya{urut} — dokumen kepabeanan tidak menimpa harga invoice.",
    "w.harga.dari.draft": "Barang {daftar} tidak ditemukan di daftar barang sebelumnya menurut namanya, jadi harga satuannya dari draft (bisa sudah termasuk freight & asuransi) — periksa harganya.",
    "w.nama.barang.dipertahankan": "Kolom barang {n} barang (Kode Barang s.d. Spesifikasi Lain) dipertahankan dari isian sebelumnya{urut} — nama barang Export di jadwal adalah rujukannya, jadi tidak ditimpa draft CEISA.",
    "w.jumlah.kemasan.tidak.terbaca": "Jumlah kemasan tidak terbaca — awali dengan angka, mis. \"5 BOX\".",
    "w.nilai.tidak.ada.di.dropdown": "{label} \"{nilai}\" dari berkas tidak ada di pilihan dropdown — pilih manual.",
    "w.peti.kemas.kosong": "Peti kemas (field 43) kosong di dokumen ini — Kontainer & Jenis Muatan (FCL/LCL) tidak terisi, isi manual kalau memang ada.",
    "w.sebagian.barang.tanpa.hs.code": "Sebagian barang tidak ketemu HS Code-nya (dicoba dari kolom HS Code, teks \"Origin HS Code: ...\" yang menyatu di deskripsi, dan catatan terpisah) — isi manual kalau kosong.",
    "w.tanggal.bl.awb.tidak.terbaca": "Tanggal Master/House B/L-AWB tidak terbaca, jadi ETD tidak diubah — isi tanggal B/L-AWB di form, ETD mengikutinya.",
    "w.tidak.ada.baris.lembar.lanjutan": "Tidak ada baris barang yang terbaca dari lembar lanjutan \"DATA BARANG EKSPOR\" — isi manual di tab Daftar Barang.",
    "w.tidak.ada.baris.pos.tarif": "Tidak ada baris \"Pos Tarif :\" / \"Uraian :\" yang ditemukan di PDF — daftar barang tidak terisi otomatis.",
    "w.tidak.ada.baris.sheet.cipl": "Tidak ada baris barang yang terbaca dari sheet CI/PL (dicari lewat header kolom \"Description\"/\"Item\"/\"Goods Descriptions\").",
    "w.tidak.ada.data.jadwal.untuk.diekspor": "Tidak ada data jadwal {mode} untuk diekspor.",
    "w.belum.ada.nomor": "belum ada",
    "a.batal": "Batal",
    "a.tutup": "Tutup",
    "a.daftarkan.akun": "Daftarkan Akun",
    "a.mendaftarkan": "Mendaftarkan…",
    "w.gagal.menghapus.err": "Gagal menghapus: {err}",
    "w.nomor.dihapus": "Nomor {label} dihapus.",
    "x.akun.dibuat.viewer": "Akun \"{nama}\" dibuat dengan peran Viewer. Naikkan ke Exim di Daftar Akun bila perlu.",
    "x.akun.dihapus": "Akun \"{nama}\" dihapus.",
    "x.berdasarkan.klik.menyaring": "Berdasarkan {basis} · klik untuk menyaring",
    "x.hari.dari.basis": "+{n} hari dari {basis}",
    "x.hari.lebih.cepat": "{n} hari lebih cepat",
    "x.kata.sandi.berhasil.diganti": "Kata sandi \"{nama}\" berhasil diganti.",
    "x.langkah.dari": "Langkah {n} dari {total}",
    "x.menampilkan.disaring": "Menampilkan {shown} dari {total} — disaring: {bits}",
    "x.nomor.berhasil.diterbitkan": "Nomor {nomor} berhasil diterbitkan.",
    "x.sama.dengan.basis": "sama dengan {basis}",
    "x.terlambat.hari.dari.perkiraan": "Terlambat {n} hari dari perkiraan",
    "x.tidak.ada.aktivitas": "Tidak ada aktivitas selama {lama}. Anda akan keluar otomatis dalam {detik} detik.",
    "x.asal.tidak.dikenali": "Asal \"{x}\" tidak dikenali",
    "x.berkas.excel.berhasil.diunduh": "Berkas Excel ({n} jadwal, mode {mode}) berhasil diunduh.",
    "x.eta.mode.manual": "ETA jadwal ini sedang dalam Mode Manual ({tgl}). ETD baru tidak otomatis mengubahnya.",
    "x.field.barang.terisi.otomatis": "{f} field & {b} barang terisi otomatis dari berkas {dok} ({sumber}){fac}.",
    "x.gagal.memulai.ulang": "Gagal memulai ulang: {err}",
    "x.gagal.menyetel.nomor": "Gagal menyetel nomor: {err}",
    "x.gagal.menyimpan.perubahan.err": "Gagal menyimpan perubahan: {err}",
    "x.gagal.menyusun.excel": "Gagal menyusun berkas Excel: {err}",
    "x.hal.perlu.ditindak": "{n} hal perlu ditindak hari ini",
    "x.hari.lebih.maju": "{n} hari lebih maju dari hitungan mesin",
    "x.hari.lebih.mundur": "{n} hari lebih mundur dari hitungan mesin",
    "x.harus.berupa.angka": "{label} harus berupa angka (tidak boleh negatif).",
    "x.isian.belum.benar": "{n} isian belum benar — yang bertanda merah perlu diperbaiki.",
    "x.jadwal.berhasil.diimpor": "{n} jadwal {mode} berhasil diimpor.",
    "x.jadwal.ditandai.tiba": "{n} jadwal ditandai tiba — tanggal In Factory / Stuffing-nya sudah terlewati.",
    "x.lama.transit.rentang": "Lama transit masih rentang {n} hari",
    "x.lebih.cepat.hari.dari": "Lebih cepat {n} hari dari {basis} ({rentang}).",
    "x.mundur.hari.dari": "Mundur {n} hari dari {basis} ({rentang}).",
    "x.penyangga.keterlambatan": "Penyangga keterlambatan ({n} hari telat)",
    "x.semua.data.berhasil.dihapus": "Semua data Jadwal {mode} berhasil dihapus.",
    "x.tidak.ada.data.untuk.dihapus": "Tidak ada data Jadwal {mode} untuk dihapus.",
    "x.tidak.ada.perubahan.dari": "Tidak ada perubahan dari {basis} ({rentang}).",
    "x.tujuan.tidak.dikenali": "Tujuan \"{x}\" tidak dikenali",
    "x.atau.tandai.tidak.dipakai": " (atau tandai tidak dipakai)",
    "x.berkas.akan.mengganti": "Berkas ini berisi {n} jadwal {mode}. Ini akan MENGGANTI seluruh jadwal {mode} yang tersimpan di database dengan isi berkas ini. Lanjutkan?",
    "x.hapus.seluruh.data": "Anda akan menghapus SELURUH data Jadwal {mode} secara permanen: {n} jadwal beserta seluruh daftar barang di dalamnya. Jadwal {lain} TIDAK ikut terhapus. Tindakan ini TIDAK BISA dibatalkan. Lanjutkan?",
    "x.isi.tanggal.dokumen": "{x}. Isi tanggal yang tertera pada dokumennya — tanggal inilah yang dipakai mesin prediksi.",
    "x.klik.kalau.berkasnya.ada": "{x} — klik kalau berkasnya sudah ada{opsional}",
    "x.konfirmasi.berkas.diterima": "Konfirmasi bahwa berkas {x} sudah diterima?",
    "x.konfirmasi.tahap": "Konfirmasi {x}",
    "x.tandai.sudah.diterima": "{x}. Tandai sudah diterima, atau nyatakan tidak dipakai untuk pengiriman ini.",
    "x.tanggal.akan.dikosongkan": "Tanggal {kolom} ({tgl}) akan dikosongkan supaya statusnya bisa kembali ke {status}. Lanjutkan?",
    "z.gagal.membuat.berkas.excel": "Gagal membuat berkas Excel.",
    "z.gagal.memuat.pustaka.excel": "Gagal memuat pustaka Excel. Periksa koneksi.",
    "z.gagal.menyalin.nomor": "Gagal menyalin nomor.",
    "z.gagal.menyetel.kata.sandi": "Gagal menyetel kata sandi.",
    "z.gagal.menyimpan.progres.dokumen": "Gagal menyimpan progres dokumen.",
    "z.nomor.disalin": "Nomor disalin.",
    "z.rata.rata.pencilan.dibuang": "rata-rata (pencilan dibuang)",
    "z.ringkasan.belajar": "Rata-rata {avg} hari · min {min} · maks {maks} · simpangan baku {sd} · {buang} pencilan dibuang · metode {metode}",
    "y.ada.catatan.perlu.dicek": " Ada catatan yang perlu dicek di atas form.",
    "y.cipl.invoice.packing.beda": "Invoice & Packing List di {dok} tidak sama: {beda}. Seharusnya nomor dan tanggal Invoice dan Packing List sama — periksa dokumennya sebelum disimpan.",
    "y.cipl.invoice.packing.beda.form": "Sesudah impor, Invoice & Packing List di form tidak sama: {beda}. Seharusnya nomor dan tanggal Invoice dan Packing List sama — periksa dokumennya sebelum disimpan.",
    "y.cipl.digabung": "{n} CIPL digabung dalam satu jadwal: {daftar}.",
    "y.cipl.digabung.satu": "invoice {nomor} ({n} barang)",
    "y.cipl.beda.antar": "{isian} berbeda antar-CIPL ({nilai}) — satu PIB/PEB hanya memuat satu; yang dipakai milik CIPL pertama.",
    "y.cipl.batal.invoice": "CIPL tidak diterapkan: pilihan tambah / ganti invoice ditutup tanpa memilih.",
    "y.cipl.tanya.invoice.lain": "Jadwal ini sudah berisi invoice {lama} ({n} barang). Satu PIB bisa memakai beberapa invoice: tambahkan CIPL {baru} sebagai invoice ke-{ke} — barangnya di bawah barang yang sudah ada — atau ganti invoice {lama} beserta barangnya?",
    "y.cipl.tanya.invoice.lain.judul": "Invoice Lain untuk PIB yang Sama?",
    "y.cipl.tanya.tambah": "Tambahkan sebagai Invoice ke-{ke}",
    "y.cipl.tanya.ganti": "Ganti Invoice {lama}",
    "y.barang.invoice.ditambahkan": "Barang invoice {nomor} ({n}) ditambahkan di bawah barang yang sudah ada (barang {rentang}).",
    "y.barang.invoice.diganti": "Barang invoice {nomor} diganti isi CIPL ini ({lama} → {baru} barang); barang invoice lain tidak diubah.",
    "y.barang.invoice.ditandai": "{n} barang ditandai milik invoice dari CIPL ini (menurut nama barangnya).",
    "y.bukan.format.dikenali": "\"{nama}\" sepertinya bukan format PIB BC 2.0, PEB BC 3.0, Packing List, atau Commercial Invoice yang dikenali, atau teksnya tidak terbaca (mis. hasil pindaian/gambar).",
    "y.tidak.terbaca.bc.maupun.cipl": "\"{nama}\" tidak terbaca sebagai dokumen BC (sheet HEADER/BARANG) maupun CIPL mana pun yang dikenali.",
    "y.fasilitas.diterapkan.semua.barang": "Kolom 33 (Keterangan) per barang tidak terbaca, jadi fasilitas dari PDF diterapkan ke SEMUA barang: {daftar}. Periksa tiap barang lewat tombol Fasilitas dan hapus yang tidak seharusnya mendapatkannya.",
    "y.fasilitas.pdf.per.barang": "Fasilitas (Masterlist, SKB PPN/PPH, COO) diisi per barang menurut kolom 33 (Keterangan) PDF — No. Urut di kolom itu menunjuk dokumen di lembar Pemenuhan Persyaratan/Fasilitas. Periksa tiap barang lewat tombol Fasilitas kalau ada yang perlu disesuaikan.",
    "y.coo.pdf.tidak.tertaut.barang": "COO ada di lembar Pemenuhan Persyaratan/Fasilitas tetapi tidak disebut di kolom 33 (Keterangan) barang mana pun, jadi TIDAK dipasang ke barang: {daftar}. COO berlaku per barang dan membuat BM-nya 0% — pasang lewat tombol Fasilitas pada barang yang memakai COO ini.",
    "y.coo.pdf.kolom33.tidak.terbaca": "Kolom 33 (Keterangan) per barang tidak terbaca, jadi COO tidak bisa dipasangkan ke barangnya dan TIDAK dipasang: {daftar}. COO membuat BM barangnya 0% — pasang lewat tombol Fasilitas pada barang yang memakai COO ini.",
    "y.harga.satuan.tidak.dihitung": "Harga satuan (USD) tidak dihitung otomatis untuk PDF dengan lebih dari 1 barang (nilai pabean per barang tidak diambil) — isi manual per barang di tab Daftar Barang.",
    "y.hasil.baca.pdf.best.effort": "Hasil baca PDF ini sebaik yang bisa dilakukan (posisi teks di PDF tidak selalu berurutan) — mohon periksa ulang semua isian sebelum menyimpan, terutama Vessel, Freight/Insurance/NDPBM, dan berat per barang.",
    "y.berkas.mode.berbeda": "Berkas ini sepertinya dokumen {dokumen}, tapi form yang terbuka sekarang mode {form} — periksa lagi sebelum menyimpan.",
    "y.daftar.barang.tidak.diterapkan": "Daftar barang dari berkas ini TIDAK diterapkan karena tab Daftar Barang sudah terisi dari dokumen yang lebih resmi. Hapus dulu barangnya kalau memang mau diganti.",
    "y.hanya.1.blok.tabel.barang": "Hanya 1 blok tabel barang yang terbaca (harga ATAU berat, bukan keduanya) — kalau berkas ini seharusnya punya lembar/bagian PL atau CI satunya lagi, periksa lagi apakah lembar itu ada dan namanya benar.",
    "y.hasil.baca.cipl.best.effort": "Hasil baca CIPL Excel ini sebaik yang bisa dilakukan — mohon periksa ulang semua isian sebelum menyimpan, terutama moda transportasi (disimpulkan dari kata \"AIRPORT\" di asal/tujuan), HS Code, dan berat kotor per barang. Freight/Insurance/NDPBM/BM/PPN/PPH tidak ada di dokumen CIPL — isi manual di tab Kepabeanan.",
    "y.berkas.memuat.ci.dan.pl": "Berkas ini memuat Commercial Invoice DAN Packing List sekaligus — harga & qty diambil dari halaman CI, berat netto/bruto dari halaman PL, lalu digabung otomatis.",
    "y.pdf.ini.commercial.invoice": "PDF ini Commercial Invoice: harga & qty terbaca, TAPI berat netto/bruto TIDAK ada di dokumen ini — kalau ada berkas Packing List (PL) pasangannya, pilih keduanya sekaligus supaya berat ikut terisi otomatis.",
    "y.pdf.ini.packing.list": "PDF ini Packing List: berat netto/bruto & qty terbaca, TAPI harga TIDAK ada di dokumen ini — kalau ada berkas Commercial Invoice (CI) pasangannya, pilih keduanya sekaligus supaya harga ikut terisi otomatis.",
    "y.sebagian.tanpa.hs.code.cipl": "Sebagian barang tidak ditemukan HS Code-nya (dokumen CIPL sering tidak mencantumkannya sama sekali) — isi manual di tab Daftar Barang.",
    "y.bruto.per.barang.tidak.ada": "Bruto per barang tidak ada di berkas ini — total Bruto dari HEADER ({n} Kg) ditaruh di baris barang pertama, sesuaikan manual per barang kalau perlu.",
    "y.fasilitas.diisi.per.barang": "Fasilitas (Masterlist, SKB PPN/PPH, COO) diisi per barang sesuai lembar BARANGDOKUMEN, lengkap dengan nomor dokumennya — periksa tiap barang lewat tombol Fasilitas kalau ada yang perlu disesuaikan.",
    "y.fasilitas.umum.semua.barang": "Dokumen fasilitas yang tidak ditautkan ke barang tertentu diterapkan ke semua barang: {daftar}. Hapus dari barang yang tidak mendapatkannya.",
    "y.coo.tidak.tertaut.barang": "COO ada di sheet DOKUMEN tetapi tidak ditautkan ke barang mana pun (BARANGDOKUMEN), jadi TIDAK dipasang ke barang: {daftar}. COO berlaku per barang dan membuat BM-nya 0% — pasang lewat tombol Fasilitas pada barang yang memakai COO ini.",
    "y.dokumen.lain.dicatat": "Dokumen lain dicatat di Dokumen Pelengkap Pabean: {daftar}.",
    "y.eta.dari.perkiraan.tiba": "ETA dari perkiraan tanggal tiba dokumen: {tgl} (mode ETA Manual).",
    "y.eta.revisi.dari.perkiraan.tiba": "ETA revisi dari perkiraan tanggal tiba dokumen: {tgl}.",
    "y.pungutan.dihitung.otomatis": "Sebagian atau seluruh Bea Masuk/PPN/PPH tidak ada di lembar BARANGTARIF — dihitung otomatis dari Nilai Pabean (CIF+Freight+Asuransi)×NDPBM dengan tarif 5%/11%/2,5%, periksa manual kalau tarif sebenarnya berbeda.",
    "y.pungutan.tidak.cukup.dihitung": "Bea Masuk/PPN/PPH tidak ditemukan di lembar BARANGTARIF, dan CIF/Freight/Asuransi/NDPBM di HEADER juga tidak cukup untuk dihitung otomatis — isi manual di tab Kepabeanan.",
    "y.respon.2003.tidak.ditemukan": "Baris respons dengan KODE RESPON=2003 (SPPB terbit) tidak ditemukan di lembar RESPON — Tanggal SPPB memakai HEADER.TANGGAL DAFTAR sebagai cadangan, periksa manual.",
    "y.respon.2005.jalur.merah": "Jalur merah — respon SPJM (KODE RESPON 2005) tanggal {tanggal}, SPPB (2003) belum terbit: tahap SPJM ditandai diterima, SPPB & Tanggal SPPB dibiarkan kosong.",
    "y.skb.tidak.ditemukan.pemetaan": "Dokumen fasilitas (Masterlist, SKB PPN/PPH, COO) tidak ditemukan di sheet DOKUMEN — periksa manual di tab Daftar Barang kalau seharusnya ada.",
    "y.netto.total.ke.barang.pertama": "Netto per barang tidak tercetak; total {kg} kg ditaruh di barang pertama.",
    "y.hs.dari.database.hs": "HS Code 8 digit barang {no} diambil dari Database HS Code (CIPL hanya menulis {cipl}).",
    "y.hs.beda.dengan.database": "HS Code barang {no} berbeda pada 6 digit pertama antara CIPL dan Database HS Code — dipakai kode CIPL, periksa kembali.",
    "y.hs.cipl.kode.negara": "HS Code barang {no} di CIPL lebih dari 8 digit (kode negara asal): 8 digit pertamanya dipakai — cocokkan dengan BTKI.",
    "y.hs.cipl.belum.8.digit": "HS Code barang {no} belum 8 digit dan namanya belum ada di Database HS Code — lengkapi lewat tombol cari HS Code di Daftar Barang.",
    "y.cipl.dibaca.mesin.exim": "CIPL dibaca dengan mesin EXIM ({format}) — sama dengan halaman Cek PIB/PEB. Periksa ulang moda, HS Code & nama barang sebelum simpan.",
    "y.lepas.dokumen.isi.form": "Lepas PDF / Excel dokumen di sini untuk mengisi form",
    "y.berkas.sebelumnya.masih.dibaca": "Berkas sebelumnya masih dibaca — tunggu sebentar.",
    "y.membaca.file": "Membaca file...",
    "y.membaca.n.file": "Membaca {n} file...",
    // PDF PIB/PEB -> buku kerja CEISA (import/pdf-ceisa.js)
    "y.pdfc.bukan.pib.peb": "PDF ini bukan PIB atau PEB (judul PEMBERITAHUAN IMPOR/EKSPOR BARANG tidak ada).",
    "y.pdfc.pib.dokumen": "Lembar dokumen (Pemenuhan Persyaratan/Fasilitas) tidak terbaca.",
    "y.pdfc.pib.nilai": "Nilai Pabean per barang (kolom 36) tidak terbaca lengkap.",
    "y.pdfc.peb.dokumen": "Lembar dokumen pelengkap pabean tidak terbaca.",
    "y.pdfc.peb.barang": "Daftar barang (lembar lanjutan) tidak terbaca.",
    "f.lainnya": "Lainnya",
    "f.hapus.baris": "Hapus baris ini",
    "f.rincian.biaya": "Rincian Biaya",
    "f.tambah.baris": "Tambah Baris",
    "f.total.nilai": "Total Nilai",
    "f.total.ppn": "Total PPN",
    "f.uraian": "Uraian",
    "f.nomor.billing.invoice": "Nomor Billing/Invoice",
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
    "nav.checker": "PIB/PEB Check",
    "nav.accounts": "Accounts",
    "menu.language": "Language",
    "menu.theme": "Appearance",
    "menu.logout": "Sign out",

    "hscode.list.title": "HS Code List",
    "hscode.reload": "Reload",
    "hscode.add.button": "Add HS Code",
    "hscode.sub": "Item name &amp; HS Code pairs — looked up from the search button next to the HS Code column in the Item List.",
    "hscode.empty.search": "Nothing matches your search.",
    "hscode.empty.none": "No HS Code data yet. Add one with the Add HS Code button above.",
    "hscode.loading": "Loading HS Code database…",
    "hscode.loadFail":
      "Failed to load the HS Code database. Make sure migration-hs-code-database.sql has been run.",
    "hscode.pager.showing": "Showing {awal} of {total} HS Codes",
    "hscode.pager.perPage": "Per page",
    "hscode.count": "HS Codes saved",

    "form.note.itemPackaging":
      "Packaging is filled per item. <b>Import</b>: quantity + type (e.g. “5 BOX”), Total Package is summed automatically. <b>Export</b>: L×W×H dimensions in cm, CBM automatic — its own Packaging column is still filled like Import, and Total Package is summed automatically too. Items sharing one box: fill the first row and leave the rest empty — on the delivery note those rows print merged.",
    "form.note.duty":
      "Filled automatically, equal to the Paid column of the PIB Data Duties tab, calculated per item. <b>BM</b> = Customs Value × the item's Duty Rate, rounded up to the thousand · <b>PPN</b> = (Customs Value + BM) × 11% · <b>PPH</b> = (Customs Value + BM) × 2.5%. <b>The duty rate is set per item</b> in the Duty Rate (%) column on tab 2. Item List — filled automatically from its HS Code. Items with SKB BM / Masterlist, SKB PPN or SKB PPh do not pay that levy. Items that use a COO carry a 0% duty rate. Type your own value to override; clear it to return to automatic.",
    "form.note.fundSubject":
      "Used as the <b>Subject</b> on the printed Fund Request form. Filled automatically from the Expense Type, vendor, Transaction Type & the B/L/AWB's goods until you edit it.",
    "form.note.totalValue":
      "Total goods value (USD) is taken automatically from the sum of qty × unit price on the Item List tab.",
    "form.note.customsBasis":
      "CIF = Total Goods Value + Freight + Insurance. Customs Value = CIF × NDPBM — the basis for BM, PPN, and PPH below.",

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
    "f.kontainer": "Container/Seal Number",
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
    "f.pilih": "— select —",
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
    "m.akun.viewer.tidak.bisa.mengubah.data": "Viewer accounts cannot change data.",
    "m.catatan.ditambahkan": "Note added.",
    "m.data.invoice.tidak.ditemukan": "Invoice data not found.",
    "m.data.pengajuan.dana.tidak.ditemukan": "Fund request data not found.",
    "m.data.surat.jalan.tidak.ditemukan": "Delivery note data not found.",
    "m.estimated.delivery.dihitung.ulang.otomatis": "Est. Delivery recalculated automatically.",
    "m.estimated.delivery.dikunci.mode.berpindah.ke.m": "Est. Delivery locked — mode switched to Manual.",
    "m.estimated.delivery.dikunci.mode.manual": "Est. Delivery locked (Manual mode).",
    "m.eta.dihitung.ulang.otomatis": "ETA recalculated automatically.",
    "m.eta.diketik.manual.mode.eta.berpindah.ke.manua": "ETA entered manually — ETA mode switched to Manual.",
    "m.eta.diketik.manual.mode.eta.jadwal.ini.berpind": "ETA entered manually — this schedule's ETA mode switched to Manual.",
    "m.file.excel.ini.tidak.punya.data.cuma.header.at": "This Excel file contains no data (header only, or empty).",
    "m.file.excel.ini.tidak.punya.sheet.sama.sekali": "This Excel file contains no sheets at all.",
    "m.gagal.membaca.file.excel.ini.pastikan.formatny": "Could not read this Excel file. Make sure it matches the Bulk Export template.",
    "m.gagal.menghapus": "Delete failed.",
    "m.gagal.menghapus.data.dari.database": "Failed to delete the data from the database.",
    "m.gagal.mengimpor.data.ke.database": "Failed to import the data into the database.",
    "m.gagal.mengubah.peran.perubahan.dibatalkan": "Failed to change the role. The change was reverted.",
    "m.gagal.menyimpan.hs.code.baru": "Failed to save the new HS Code.",
    "m.gagal.menyimpan.jadwal.ke.database": "Failed to save the schedule to the database.",
    "m.gagal.menyimpan.perubahan": "Failed to save the changes.",
    "m.gagal.menyimpan.perubahan.ke.database.memuat.u": "Failed to save the changes to the database — reloading the data.",
    "m.halaman.kelola.akun.hanya.untuk.peran.exim": "The account management page is for the Exim role only.",
    "m.hanya.peran.exim.yang.boleh.mengubah.jadwal": "Only the Exim role may change schedules.",
    "m.invoice.ini.belum.ditautkan.ke.jadwal.export.d": "This invoice is not yet linked to an Export schedule — the item list will print empty.",
    "m.isian.nomor.berhasil.diperbarui": "The number details have been updated.",
    "m.jadwal.berhasil.dihapus": "The schedule has been deleted.",
    "m.jadwal.berhasil.disimpan": "The schedule has been saved.",
    "m.jadwal.yang.ditautkan.tidak.ditemukan.daftar.b": "The linked schedule was not found — the item list has been cleared.",
    "m.kronologi.diperbarui": "The timeline has been updated.",
    "m.minimal.harus.ada.1.barang.dalam.pengiriman.in": "This shipment must contain at least one item.",
    "m.mohon.isi.etd.dan.eta.terlebih.dahulu": "Please fill in ETD and ETA first.",
    "m.mohon.isi.minimal.1.nama.barang.pada.tab.dafta": "Please fill in at least one item name on the Item List tab.",
    "m.nama.username.diperbarui": "The name & username have been updated.",
    "m.nomor.berikutnya.harus.angka.minimal.1": "The next number must be at least 1.",
    "m.panel.jenis.dokumen.ini.tidak.ditemukan": "The panel for this document type was not found.",
    "m.peran.sendiri.tidak.bisa.diubah.dari.halaman.i": "You cannot change your own role from this page.",
    "m.perubahan.tersimpan": "The changes have been saved.",
    "m.pilih.file.excel.dulu": "Please choose an Excel file first.",
    "m.pintasan.ctrl.k.cari.cepat.pencarian.n.jadwal.": "Shortcuts: Ctrl+K quick search · / search · N new schedule · T back to top · Ctrl/Alt+PgUp/PgDn switch tabs · Ctrl+H Doc. Number history",
    "m.sesi.berakhir.karena.tidak.ada.aktivitas": "The session ended due to inactivity.",
    "m.sesi.dilanjutkan": "The session has been resumed.",
    "m.tidak.ada.barang.untuk.disalin": "There are no items to copy.",
    "m.tidak.ada.baris.yang.bisa.dikenali.pastikan.ko": "No recognisable rows — make sure the AJU column is filled in on the first row of each schedule.",
    "m.tidak.ada.jadwal.dengan.barang.yang.valid.di.f": "This file contains no schedules with valid items.",
    "m.tulis.dulu.isi.catatannya": "Please write the note first.",

    // -- Kalimat panduan, tombol & placeholder
    "ph.cari": "Search",
    "ph.cari.no.aju.invoice.shipper.vessel.atau.ketik.": "Search AJU no., invoice, shipper, vessel — or type a command…",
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
    "ph.nomor.kontainer": "Container / seal number",
    "ph.nomor.master.b.l.atau.awb": "Master B/L or AWB number",
    "ph.nomor.po.pembeli": "Buyer's PO number",
    "ph.nomor.polisi.kendaraan": "Vehicle registration number",
    "ph.no.si.otomatis": "Auto: {n} — type to override",
    "ph.nomor.si": "SI number",
    "ph.nomor.sppb": "SPPB number",
    "ph.nomor.voyage.atau.penerbangan": "Voyage or flight number",
    "ph.tulis.kronologi.atau.kejadian.ctrl.enter.untuk": "Write a timeline entry or event… Ctrl+Enter to send.",
    "u.2.daftar.barang": "2. Item List",
    "u.atau.isi.otomatis.dari.pdf.pib.peb": "Or auto-fill from a PIB / PEB PDF",
    "u.belum.ada.jadwal.di.sini": "No Schedules Here Yet",
    "u.cari.cepat": "Quick search",
    "u.daftar.barang": "item list",
    "u.daftar.barang.berat.dan.dimensi.diambil.dari.j": "The item list, weight, and dimensions are taken from this schedule.",
    "u.hapus.semua.import": "Delete All Imports",
    "u.hari.ini": "Today",
    "u.isi.otomatis.dari.dokumen": "Auto-fill from a document",
    "u.kolomnya.sudah.sesuai.lengkap.dengan.baris.con": "The columns already match, complete with a sample row and a how-to-fill sheet.",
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
    "u.sistem.pelacakan.jadwal.import.export.internal": "An internal import & export schedule tracking system — ETD, ETA, customs documents, and item lists on a single board.",
    "u.tambah.jadwal": "Add Schedule",
    "u.tambah.jadwal.import": "Add Import Schedule",
    "u.tambahkan.jadwal.pengiriman.pertama.atau.longg": "Add the first shipment schedule, or loosen the filters if the data already exists.",
    "u.total.jadwal": "Total Schedules",
    "u.total.nilai.barang.usd": "Total Goods Value (USD)",
    "u.ya.hapus": "Yes, Delete",
    "u.yang.perlu.ditindak.hari.ini": "What needs action today",

    // -- Pesan pemeriksaan, mesin prediksi & kelola akun
    "s.akun.belum.aktif.minta.admin.menjalankan.ulang": "This account is not active yet. Ask an administrator to re-run auth-roles-migration.sql.",
    "s.akun.sendiri.tidak.bisa.dihapus": "You cannot delete your own account",
    "s.akun.sudah.tidak.ada": "That account no longer exists.",
    "s.apa.yang.perlu.ditindak.hari.ini": "What needs action today",
    "s.bawaan.rute.belum.terdaftar": "Default (route not registered)",
    "s.buku.yang.sedang.aktif": "The currently active book",
    "s.cari.hs.code.dari.database.berdasarkan.nama.ba": "Search the HS Code database by item name or HS Code number",
    "s.database.tidak.mengembalikan.nomor": "The database did not return a number.",
    "s.dihitung.otomatis.dari.eta.milestone.dokumen.k": "Calculated automatically from the ETA & document milestones. Type to lock the date (Manual mode).",
    "s.email.itu.sudah.terdaftar": "That email is already registered.",
    "s.eta.belum.ada.jadi.estimated.delivery.belum.bi": "There is no ETA yet, so Est. Delivery cannot be calculated.",
    "s.eta.dihitung.dari.etd.delay": "ETA calculated from the delayed ETD",
    "s.etd.belum.diisi": "ETD has not been filled in.",
    "s.hanya.peran.exim.yang.boleh.mengubah.data": "Only the Exim role may change data.",
    "s.ini.satu.satunya.akun.exim.naikkan.akun.lain.d": "This is the only Exim account — promote another account before deleting it.",
    "s.isi.catatan.tidak.boleh.kosong": "The note cannot be empty.",
    "s.isi.update.eta.dan.atau.update.etd.untuk.mengh": "Fill in the ETA and/or ETD update to calculate the delay length.",
    "s.jadwal.tidak.ditemukan": "(schedule not found)",
    "s.jenis.muatan.belum.diisi": "Load Type has not been filled in",
    "s.jumlah.kemasan.untuk.barang.ini": "Package count for this item",
    "s.kedatangan.perkiraan.dari.manifest": "Arrival (estimated from the Manifest)",
    "s.kedatangan.sudah.dikonfirmasi": "Arrival has been confirmed",
    "s.kedua.kata.sandi.belum.sama": "The two passwords do not match yet.",
    "s.keluar.dari.aplikasi": "Sign Out",
    "s.kesalahan.tidak.diketahui": "unknown error",
    "s.kode.maskapai.tidak.dikenali": "Airline code not recognised",
    "s.kosongkan.kalau.barang.ini.masih.satu.kemasan.": "Leave empty if this item shares a package with the row above",
    "s.kosongkan.kalau.tanggal.dokumennya.belum.diket": "Leave empty if the document date is not known yet — today's date will be used.",
    "s.lewat.eta.atau.delay": "Past ETA or delayed",
    "s.mode.manual.tanggal.belum.diisi": "Manual mode; the date has not been filled in.",
    "s.nama.barang.hs.code.yang.sudah.pernah.dipakai.": "An item name & HS Code that has been used before — so it can be found again later from the Item List.",
    "s.nama.kapal.belum.diisi": "Vessel name has not been filled in",
    "s.nama.lengkap.dan.username.yang.dipakai.untuk.m": "The full name and username used to sign in.",
    "s.nama.username.dan.kata.sandi.harus.diisi": "Name, username, and password are all required.",
    "s.no.penerbangan.belum.diisi": "Flight number has not been filled in",
    "s.panel.form.tidak.ditemukan": "The form panel was not found.",
    "s.pelabuhan.bandara.asal.belum.diisi": "Origin port/airport has not been filled in",
    "s.pelabuhan.bandara.tujuan.belum.diisi": "Destination port/airport has not been filled in",
    "s.pelayaran.tidak.dikenali": "Shipping line not recognised",
    "s.peran.sendiri.tidak.bisa.diubah.dari.sini": "You cannot change your own role from here",
    "s.perbaiki.tanggal.atau.isi.catatan": "Please correct the date or the note.",
    "s.rute.belum.dikenali": "Route not recognised yet",
    "s.sesi.anda.akan.ditutup.dan.halaman.kembali.ke.": "Your session will end and you will return to the sign-in screen.",
    "s.tanggal.tidak.diketahui": "Date unknown",
    "s.tanggal.tidak.valid": "That date is not valid.",
    "s.tidak.ada.data.untuk.disalin": "There is no data to copy.",
    "s.tidak.ada.jadwal.pending.semua.sudah.delivered": "There are no pending schedules (all are Delivered/Arrived) to report.",
    "s.tidak.ada.yang.cocok": "No matches.",
    "s.tidak.bisa.menghubungi.server.periksa.koneksi": "Could not reach the server. Please check your connection.",
    "s.username.atau.email.itu.tidak.terdaftar": "That username or email is not registered.",
    "s.username.email.atau.kata.sandi.salah": "Incorrect username/email or password.",
    "s.username.email.dan.kata.sandi.harus.diisi": "Please enter both your username/email and password.",
    "s.username.itu.sudah.dipakai": "That username is already taken.",
    "s.username.itu.sudah.dipakai.akun.lain": "That username is already taken by another account.",

    // -- Placeholder & tooltip sisa
    "ph.alamat.lengkap.consignee.terisi.otomatis.untuk": "The consignee's full address — filled in automatically for known buyers",
    "ph.alamat.lengkap.penerima": "Recipient's full address",
    "ph.cara.tenggat.pembayaran": "Payment method & due date",
    "ph.catatan.khusus.untuk.forwarder": "Special notes for the forwarder",
    "ph.catatan.tambahan.pada.dokumen": "Additional notes on the document",
    "ph.huruf.kecil.tanpa.spasi": "Lower case, no spaces",
    "ph.incoterm": "Incoterm",
    "ph.instansi.perusahaan.tujuan": "Destination institution / company",
    "ph.jumlah.jenis.kemasan": "Package count & type",
    "ph.keperluan.penomoran": "Purpose of the numbering…",
    "ph.kosongkan.bila.diisi.forwarder": "Leave empty if the forwarder fills it in",
    "ph.kota.negara.pelabuhan.muat": "City, country of the loading port",
    "ph.kota.negara.tujuan.akhir": "City, country of the final destination",
    "ph.minimal.8.karakter": "At least 8 characters",
    "ph.pihak.yang.diberi.tahu": "Party to be notified",
    "ti.cari.cepat.lintas.import.export": "Quick search across Import & Export",
    "ti.eta.diisi.manual.dari.forwarder.mesin.tidak.ak": "ETA entered manually from the forwarder — the engine will not overwrite it",
    "ti.hapus.rentang.tanggal": "Clear the date range",
    "ti.tambah.jadwal": "Add Schedule",
    "ti.tanggal.dikunci.dipakai.untuk.laporan.mesin.ti": "Date locked — used for reporting; the engine will not overwrite it",
    "u.etd.rute.tipe.pengiriman.atau.direct.transit.b": "The ETD, route, shipment type, or direct/transit setting changed — but the manual ETA was not recalculated. Please choose one.",

    // -- Halaman Kelola Akun
    "a.fungsi.hapus.akun.belum.ada.jalankan.ulang.aut": "The delete-account function is missing. Please re-run auth-roles-migration.sql.",
    "a.fungsi.setel.sandi.belum.ada.jalankan.ulang.au": "The set-password function is missing. Please re-run auth-roles-migration.sql.",
    "a.gagal.menghapus.akun": "Failed to delete the account.",
    "a.hapus.akun.ini": "Delete this account",
    "a.kata.sandi.minimal.8.karakter": "The password must be at least 8 characters.",
    "a.kata.sandi.terlalu.lemah.gunakan.minimal.8.kar": "That password is too weak. Please use at least 8 characters.",
    "a.konfirmasi": "Confirmation",
    "a.nama.lengkap": "Full name",
    "a.setel.kata.sandi": "Set password",
    "a.setel.sandi": "Set password",
    "a.setel.ulang.kata.sandi": "Reset password",
    "a.ubah.data.akun": "Edit account details",
    "a.ubah.nama.username": "Edit name & username",
    "a.ubah.peran.akun.ini": "Change this account's role",

    // -- Teks pada kartu & layar masuk
    "c.batalkan.tahap.dokumen": "Undo Document Step",
    "c.berangkat.hari.ini": "Departing Today",
    "c.diantar.hari.ini": "Delivered Today",
    "c.masuk": "Login",
    "c.pemberitahuan.ekspor.barang": "Export Declaration",
    "c.pemberitahuan.impor.barang": "Import Declaration",
    "c.ubah.kronologi": "Edit Timeline Entry",
    "c.masuk.2": "Signing in…",

    // -- Dialog, tooltip & tombol halaman form

    "c.nama.sarana": "{x} Name",
    "ph.kurs.ndpbm": "NDPBM exchange rate",
    "ti.eta.dihitung.mesin.dari.etd.lama.transit": "ETA calculated by the engine from the ETD + transit time",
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
    "u.mengganti": "REPLACES",
    "u.pertahankan.eta.manual": "Keep Manual ETA",
    "u.pesan": "Message",
    "u.pintasan": "Shortcuts",
    "u.section.aktif": "Active section",
    "u.tutup": "Close",
    "u.unduh.excel": "Download Excel",
    "f.nilai.pabean.rp": "Customs Value (Rp)",
    "u.kelola.akun.hak.akses": "Manage accounts & access rights",
    "u.nama.lengkap": "Full name",
    "c.belum.ada.fasilitas.untuk.barang.ini": "No facilities recorded for this item yet.",
    "c.tanggal.in.factory.sudah.terisi": "The In Factory Date is filled in — the estimate is replaced by the actual date.",
    "c.tidak.ada.akun.yang.cocok": "No matching accounts.",
    "c.belum.dikenali": "not recognised yet",
    "c.jenis.muatan.belum.diisi.dianggap.fcl": "(Load Type not filled in — assumed FCL)",
    "c.semua.milestone.sudah.dikonfirmasi": "· All milestones have been confirmed",
    "v.antar.ke.pabrik": "Delivery to the factory",
    "v.belum.ada.catatan.tulis.kronologi.pertama.di.k": "No notes yet. Write the first timeline entry in the box above — each entry is dated & timed automatically.",
    "v.belum.ada.kronologi": "No timeline entries yet.",
    "v.belum.ada.pengiriman.aktif": "No active shipments yet.",
    "v.dasar.hitungan.digeser.ke.hari.ini": "The calculation basis was moved to today",
    "v.fedex.layanan.tidak.disebut.dianggap.priority": "FedEx (service not stated — assumed Priority)",
    "v.gagal.membaca.file.yang.dipilih.coba.lagi": "Could not read the selected file. Please try again.",
    "v.gagal.menyalin.ke.clipboard": "Failed to copy to the clipboard.",
    "v.hapus.semua.export": "Delete all exports",
    "v.hapus.semua.import": "Delete all imports",
    "v.kolom.doc.progress.belum.ada.jalankan.ulang.sc": "The doc_progress column is missing. Please re-run schema-migration.sql.",
    "v.otomatis.dari.total.jumlah.kemasan.semua.baran": "Taken automatically from the total package count of all items — edit it via the Packaging column in the item table.",
    "v.pendaftaran.dimatikan.di.supabase.nyalakan.di.": "Sign-up is disabled in Supabase. Enable it under Authentication → Providers → Email, or create the account via Add user.",
    "v.salin.ke.excel": "Copy to Excel",
    "v.sama.dengan.hitungan.mesin": "same as the engine's calculation",
    "v.tanggal.dokumen.lebih.dari.90.hari.ke.depan.pe": "The document date is more than 90 days ahead — please check the year again.",
    "v.template.all.export.berhasil.disalin.ke.clipbo": "The All Export template has been copied to the clipboard.",
    "v.template.all.import.berhasil.disalin.ke.clipbo": "The All Import template has been copied to the clipboard.",
    "v.template.daily.export.berhasil.disalin.ke.clip": "The Daily Export template has been copied to the clipboard.",
    "v.template.daily.import.berhasil.disalin.ke.clip": "The Daily Import template has been copied to the clipboard.",
    "v.template.info.barang.baru.berhasil.disalin.ke.": "The New Item Info template has been copied to the clipboard.",
    "v.template.report.berhasil.disalin.ke.clipboard": "The Report template has been copied to the clipboard.",
    "v.ubah.tanggal.amp.isi.catatan": "Edit the date &amp; note",
    "v.update.eta.yang.diisi.yang.dipakai.sebagai.acu": "· the ETA update entered is used as the reference",
    "v.username.minimal.3.karakter.hanya.huruf.angka.": "The username must be at least 3 characters, using only letters, numbers, dots, or dashes.",
    "w.berat.kotor.bruto.sebagian.semua.barang.tidak.": "The gross weight of some or all items could not be read — please fill it in per item.",
    "w.master.house.awb.tidak.ditemukan.biasanya.di.s": "Master/House AWB was not found (usually on the warehouse info / MAWB-HAWB sheet) — please fill it in manually.",
    "w.master.house.bl.awb.tidak.ditemukan.di.sheet.d": "Master/House B/L-AWB was not found in the DOKUMEN sheet (codes 704/741 for master, 705/740 for house).",
    "w.moda.transportasi.tidak.terdeteksi.dari.kode.c": "The transport mode could not be detected from KODE CARA ANGKUT — please check it manually on the Transport tab.",
    "w.nama.shipper.kode.entitas.9.tidak.ditemukan.di": "The shipper name (KODE ENTITAS=9) was not found in the ENTITAS sheet.",
    "w.nama.vessel.maskapai.tidak.terbaca.otomatis.da": "The vessel / airline name could not be read automatically from the PDF — please fill it in manually.",
    "w.nama.vessel.sarana.pengangkut.tidak.terbaca.ot": "The vessel / carrier name could not be read automatically from the PDF — please fill it in manually.",
    "w.nomor.tanggal.pendaftaran.peb.tidak.terbaca.da": "The PEB registration number & date could not be read from the PDF — please fill them in manually.",
    "w.nomor.tanggal.pendaftaran.sppb.tidak.terbaca.d": "The SPPB registration number & date could not be read from the PDF — please fill them in manually.",
    "w.sheet.barang.kosong.tidak.ditemukan.daftar.bar": "The BARANG sheet is empty or missing — the item list was not filled in automatically; please add the items manually.",
    "w.terms.fob.tapi.kolom.fob.tidak.ditemukan.di.sh": "Terms are FOB but no FOB column was found in the BARANG sheet — each item's unit price is 0; please check manually.",
    "w.harga.fob.dari.kolom.cif": "Terms are FOB, but the FOB column of the BARANG sheet is empty for item no. {daftar} — the unit price was taken from the CIF column, which may already include freight & insurance. Check it against the invoice.",
    "w.harga.cif.dari.kolom.fob": "Terms {terms}: the CIF column of the BARANG sheet is empty for item no. {daftar} — the unit price was taken from the FOB column. Check it against the invoice.",
    "w.tidak.ada.baris.barang.yang.terbaca.dari.tabel": "No item rows could be read from the Goods Descriptions table.",
    "w.tidak.ditemukan.entri.skb.atau.e.coo.di.lembar": "No SKB or COO entry was found on the requirements/facilities sheet — please check manually if one is expected.",
    "w.barang.sudah.masuk.pabrik": "The goods have reached the factory — the estimate is replaced by the actual date.",
    "w.belum.ada.daftar": " · missing {x}",
    "w.ditandai.delay.tanpa.tanggal": "Marked DELAYED but the update date has not been filled in",
    "w.hapus.hs.code.untuk": "Delete the HS Code for \"{n}\" ({k})? Schedules already using this HS Code are NOT affected — it will simply stop appearing in searches.",
    "w.hs.code.untuk.dihapus": "The HS Code for \"{x}\" has been deleted.",
    "w.hs.code.untuk.tersimpan": "The HS Code for \"{x}\" has been saved.",
    "w.kata.sandi.baru.untuk": "New password for \"{x}\". Pass it on directly — no email is sent.",
    "w.muatan.belum.diisi": " · load type not filled in",
    "w.operator.belum.dipastikan": "The \"… VOYAGER\" vessel series (carrier not yet confirmed)",
    "w.belum.ada.x": "Missing {x}",
    "w.reason.delay": "Delayed",
    "w.reason.dokumen": "Documents",
    "w.reason.hari.ini": "Today",
    "w.reason.hmin": "D-{n}",
    "w.reason.mundur": "Delayed {n}d",
    "w.reason.telat": "Overdue {n}d",
    "w.sudah.lewat.statusnya.masih": "{basis} {tgl} has passed — the status is still {status}",
    "w.tiba.sebentar.lagi.tapi.belum.ada": "Arriving soon but still missing {x}",
    "w.belum.cukup": "not enough data",
    "w.gagal.menerbitkan.nomor": "Failed to issue the number: {err}. Do not press again repeatedly — check the \"Last Issued Numbers\" list below first.",
    "w.hapus.nomor": "Delete number {label}?\n\nIts record is lost permanently. If this is the last number in its series, that number will be reused on the next issue.",
    "w.mulai.ulang.penomoran": "Restart {jenis} numbering from {satu}?\n\nNumbers already issued are NOT deleted — they stay recorded in the previous series. The next issue starts a new series from {satu}.",
    "w.nomor.sudah.pernah.terbit": "Number {n} has already been issued in period {p}. Use {m} or higher, or delete the history first.",
    "w.barang.qty.tidak.terbaca": "Item #{n} (\"{nama}\"): qty/unit/weight could not be read automatically from the PDF — please fill them in manually.",
    "w.digabung.otomatis.dari.2.berkas": "Merged automatically from the 2 files selected together (Commercial Invoice + Packing List) — price & qty from the CI, weight from the PL.",
    "w.harga.satuan.dipertahankan": "The unit price of {n} item(s) was kept from the previous data{urut} — the customs document does not overwrite invoice prices.",
    "w.harga.dari.draft": "Item {daftar} could not be found by name in the previous item list, so its unit price comes from the draft (it may include freight & insurance) — please check the price.",
    "w.nama.barang.dipertahankan": "The item columns of {n} item(s) (Item Code to Other Specification) were kept from the previous entry{urut} — an export schedule's item names are the reference, so the CEISA draft does not overwrite them.",
    "w.jumlah.kemasan.tidak.terbaca": "The package count could not be read — start with a number, e.g. \"5 BOX\".",
    "w.nilai.tidak.ada.di.dropdown": "{label} \"{nilai}\" from the file is not in the dropdown options — please choose it manually.",
    "w.peti.kemas.kosong": "The container field (43) is empty in this document — Container & Load Type (FCL/LCL) were left blank; fill them in manually if they do apply.",
    "w.sebagian.barang.tanpa.hs.code": "Some items had no HS Code found (tried the HS Code column, the \"Origin HS Code: ...\" text embedded in the description, and separate notes) — please fill in any blanks manually.",
    "w.tanggal.bl.awb.tidak.terbaca": "The Master/House B/L-AWB date could not be read, so the ETD was not changed — enter the B/L-AWB date in the form and the ETD follows it.",
    "w.tidak.ada.baris.lembar.lanjutan": "No item rows could be read from the \"DATA BARANG EKSPOR\" continuation sheet — please fill them in on the Item List tab.",
    "w.tidak.ada.baris.pos.tarif": "No \"Pos Tarif :\" / \"Uraian :\" rows were found in the PDF — the item list was not filled in automatically.",
    "w.tidak.ada.baris.sheet.cipl": "No item rows could be read from the CI/PL sheet (searched via the \"Description\"/\"Item\"/\"Goods Descriptions\" column headers).",
    "w.tidak.ada.data.jadwal.untuk.diekspor": "There is no {mode} schedule data to export.",
    "w.belum.ada.nomor": "none yet",
    "a.batal": "Cancel",
    "a.tutup": "Close",
    "a.daftarkan.akun": "Register Account",
    "a.mendaftarkan": "Registering…",
    "w.gagal.menghapus.err": "Delete failed: {err}",
    "w.nomor.dihapus": "Number {label} has been deleted.",
    "x.akun.dibuat.viewer": "The account \"{nama}\" was created with the Viewer role. Promote it to Exim in the Account list if needed.",
    "x.akun.dihapus": "The account \"{nama}\" has been deleted.",
    "x.berdasarkan.klik.menyaring": "Based on {basis} · click to filter",
    "x.hari.dari.basis": "+{n} day(s) from {basis}",
    "x.hari.lebih.cepat": "{n} day(s) earlier",
    "x.kata.sandi.berhasil.diganti": "The password for \"{nama}\" has been changed.",
    "x.langkah.dari": "Step {n} of {total}",
    "x.menampilkan.disaring": "Showing {shown} of {total} — filtered: {bits}",
    "x.nomor.berhasil.diterbitkan": "Number {nomor} has been issued.",
    "x.sama.dengan.basis": "same as {basis}",
    "x.terlambat.hari.dari.perkiraan": "{n} day(s) later than estimated",
    "x.tidak.ada.aktivitas": "No activity for {lama}. You will be signed out automatically in {detik} seconds.",
    "x.asal.tidak.dikenali": "Origin \"{x}\" not recognised",
    "x.berkas.excel.berhasil.diunduh": "The Excel file ({n} schedule(s), {mode} mode) has been downloaded.",
    "x.eta.mode.manual": "This schedule's ETA is in Manual Mode ({tgl}). A new ETD does not change it automatically.",
    "x.field.barang.terisi.otomatis": "{f} field(s) & {b} item(s) filled in automatically from the {dok} file ({sumber}){fac}.",
    "x.gagal.memulai.ulang": "Failed to restart: {err}",
    "x.gagal.menyetel.nomor": "Failed to set the number: {err}",
    "x.gagal.menyimpan.perubahan.err": "Failed to save the changes: {err}",
    "x.gagal.menyusun.excel": "Failed to build the Excel file: {err}",
    "x.hal.perlu.ditindak": "{n} item(s) to act on today",
    "x.hari.lebih.maju": "{n} day(s) earlier than the engine's calculation",
    "x.hari.lebih.mundur": "{n} day(s) later than the engine's calculation",
    "x.harus.berupa.angka": "{label} must be a number (it cannot be negative).",
    "x.isian.belum.benar": "{n} field(s) are not valid yet — those marked red need fixing.",
    "x.jadwal.berhasil.diimpor": "{n} {mode} schedule(s) imported.",
    "x.jadwal.ditandai.tiba": "{n} schedule(s) marked as arrived — their In Factory / Stuffing date has passed.",
    "x.lama.transit.rentang": "Transit time still spans {n} day(s)",
    "x.lebih.cepat.hari.dari": "{n} day(s) earlier than {basis} ({rentang}).",
    "x.mundur.hari.dari": "{n} day(s) later than {basis} ({rentang}).",
    "x.penyangga.keterlambatan": "Delay buffer ({n} day(s) overdue)",
    "x.semua.data.berhasil.dihapus": "All {mode} schedule data has been deleted.",
    "x.tidak.ada.data.untuk.dihapus": "There is no {mode} schedule data to delete.",
    "x.tidak.ada.perubahan.dari": "No change from {basis} ({rentang}).",
    "x.tujuan.tidak.dikenali": "Destination \"{x}\" not recognised",
    "x.atau.tandai.tidak.dipakai": " (or mark it as not used)",
    "x.berkas.akan.mengganti": "This file contains {n} {mode} schedule(s). It will REPLACE every {mode} schedule stored in the database with the contents of this file. Continue?",
    "x.hapus.seluruh.data": "You are about to permanently delete ALL {mode} schedule data: {n} schedule(s) together with every item inside them. {lain} schedules are NOT affected. This action CANNOT be undone. Continue?",
    "x.isi.tanggal.dokumen": "{x}. Enter the date shown on the document — this is the date the prediction engine uses.",
    "x.klik.kalau.berkasnya.ada": "{x} — click once the document exists{opsional}",
    "x.konfirmasi.berkas.diterima": "Confirm that the {x} document has been received?",
    "x.konfirmasi.tahap": "Confirm {x}",
    "x.tandai.sudah.diterima": "{x}. Mark it as received, or state that it is not used for this shipment.",
    "x.tanggal.akan.dikosongkan": "The {kolom} date ({tgl}) will be cleared so the status can return to {status}. Continue?",
    "z.gagal.membuat.berkas.excel": "Failed to create the Excel file.",
    "z.gagal.memuat.pustaka.excel": "Failed to load the Excel library. Please check your connection.",
    "z.gagal.menyalin.nomor": "Failed to copy the number.",
    "z.gagal.menyetel.kata.sandi": "Failed to set the password.",
    "z.gagal.menyimpan.progres.dokumen": "Failed to save the document progress.",
    "z.nomor.disalin": "Number copied.",
    "z.rata.rata.pencilan.dibuang": "average (outliers removed)",
    "z.ringkasan.belajar": "Average {avg} days · min {min} · max {maks} · std dev {sd} · {buang} outlier(s) removed · method {metode}",
    "y.ada.catatan.perlu.dicek": " There are notes to review above the form.",
    "y.cipl.invoice.packing.beda": "The Invoice & Packing List in the {dok} do not match: {beda}. The Invoice and Packing List number and date should be the same — check the documents before saving.",
    "y.cipl.invoice.packing.beda.form": "After the import, the Invoice & Packing List on the form do not match: {beda}. The Invoice and Packing List number and date should be the same — check the documents before saving.",
    "y.cipl.digabung": "{n} CIPLs combined into one schedule: {daftar}.",
    "y.cipl.digabung.satu": "invoice {nomor} ({n} item(s))",
    "y.cipl.beda.antar": "{isian} differs between the CIPLs ({nilai}) — a PIB/PEB holds only one; the first CIPL's is used.",
    "y.cipl.batal.invoice": "The CIPL was not applied: the add / replace invoice choice was closed without choosing.",
    "y.cipl.tanya.invoice.lain": "This schedule already holds invoice {lama} ({n} item(s)). One PIB can use several invoices: add CIPL {baru} as invoice no. {ke} — its items below the existing ones — or replace invoice {lama} and its items?",
    "y.cipl.tanya.invoice.lain.judul": "Another Invoice for the Same PIB?",
    "y.cipl.tanya.tambah": "Add as Invoice No. {ke}",
    "y.cipl.tanya.ganti": "Replace Invoice {lama}",
    "y.barang.invoice.ditambahkan": "The items of invoice {nomor} ({n}) were added below the existing items (items {rentang}).",
    "y.barang.invoice.diganti": "The items of invoice {nomor} were replaced by this CIPL ({lama} → {baru} items); other invoices' items were left as they are.",
    "y.barang.invoice.ditandai": "{n} item(s) were marked as belonging to this CIPL's invoice (by item name).",
    "y.bukan.format.dikenali": "\"{nama}\" does not appear to be a recognised PIB BC 2.0, PEB BC 3.0, Packing List, or Commercial Invoice, or its text could not be read (e.g. a scan/image).",
    "y.tidak.terbaca.bc.maupun.cipl": "\"{nama}\" could not be read as a BC document (HEADER/BARANG sheets) or as any recognised CIPL.",
    "y.fasilitas.diterapkan.semua.barang": "Column 33 (Keterangan) could not be read per item, so the facilities from the PDF were applied to ALL items: {daftar}. Check each item via the Facility button and remove any that should not have them.",
    "y.fasilitas.pdf.per.barang": "Facilities (Masterlist, SKB PPN/PPH, COO) were filled in per item from column 33 (Keterangan) of the PDF — the sequence numbers there point to documents in the requirements/facilities sheet. Check each item via the Facility button if anything needs adjusting.",
    "y.coo.pdf.tidak.tertaut.barang": "A COO is in the requirements/facilities sheet but no item mentions it in column 33 (Keterangan), so it was NOT applied to the items: {daftar}. A COO applies per item and makes its import duty (BM) 0% — add it via the Facility button on the items that use it.",
    "y.coo.pdf.kolom33.tidak.terbaca": "Column 33 (Keterangan) could not be read per item, so the COO could not be matched to its items and was NOT applied: {daftar}. A COO makes its items' import duty (BM) 0% — add it via the Facility button on the items that use it.",
    "y.harga.satuan.tidak.dihitung": "The unit price (USD) is not calculated automatically for PDFs with more than one item (the per-item customs value is not extracted) — fill it in per item on the Item List tab.",
    "y.hasil.baca.pdf.best.effort": "This PDF was read on a best-effort basis (text positions in a PDF are not always in order) — please double-check every field before saving, especially the Vessel, Freight/Insurance/NDPBM, and the per-item weights.",
    "y.berkas.mode.berbeda": "This file appears to be a {dokumen} document, but the form currently open is in {form} mode — please check again before saving.",
    "y.daftar.barang.tidak.diterapkan": "The item list from this file was NOT applied because the Item List tab is already filled in from a more authoritative document. Clear the items first if you do want to replace them.",
    "y.hanya.1.blok.tabel.barang": "Only one item table block was read (price OR weight, not both) — if this file should also contain the other PL or CI sheet/section, check that the sheet exists and is named correctly.",
    "y.hasil.baca.cipl.best.effort": "This CIPL Excel was read on a best-effort basis — please double-check every field before saving, especially the transport mode (inferred from the word \"AIRPORT\" in the origin/destination), the HS Codes, and the gross weight per item. Freight/Insurance/NDPBM/BM/PPN/PPH are not present in a CIPL document — fill them in on the Customs tab.",
    "y.berkas.memuat.ci.dan.pl": "This file contains both a Commercial Invoice AND a Packing List — price & qty are taken from the CI pages, net/gross weight from the PL pages, then merged automatically.",
    "y.pdf.ini.commercial.invoice": "This PDF is a Commercial Invoice: price & qty were read, BUT net/gross weight is NOT in this document — if you have the matching Packing List (PL) file, select both at once so the weights are filled in automatically.",
    "y.pdf.ini.packing.list": "This PDF is a Packing List: net/gross weight & qty were read, BUT price is NOT in this document — if you have the matching Commercial Invoice (CI) file, select both at once so the prices are filled in automatically.",
    "y.sebagian.tanpa.hs.code.cipl": "Some items had no HS Code found (CIPL documents often omit them entirely) — please fill them in on the Item List tab.",
    "y.bruto.per.barang.tidak.ada": "This file has no per-item gross weight — the HEADER total ({n} Kg) was placed on the first item row; adjust it per item if needed.",
    "y.fasilitas.diisi.per.barang": "Facilities (Masterlist, SKB PPN/PPH, COO) were filled in per item from the BARANGDOKUMEN sheet, with their document numbers — check each item via the Facility button if anything needs adjusting.",
    "y.fasilitas.umum.semua.barang": "Facility documents not linked to a specific item were applied to all items: {daftar}. Remove them from items that do not get them.",
    "y.coo.tidak.tertaut.barang": "A COO is in the DOKUMEN sheet but is not linked to any item (BARANGDOKUMEN), so it was NOT applied to the items: {daftar}. A COO applies per item and makes its import duty (BM) 0% — add it via the Facility button on the items that use it.",
    "y.dokumen.lain.dicatat": "Other documents were recorded under Supporting Customs Documents: {daftar}.",
    "y.eta.dari.perkiraan.tiba": "ETA taken from the document's estimated arrival date: {tgl} (ETA mode Manual).",
    "y.eta.revisi.dari.perkiraan.tiba": "Revised ETA taken from the document's estimated arrival date: {tgl}.",
    "y.pungutan.dihitung.otomatis": "Some or all of the Import Duty/VAT/Income Tax (BM/PPN/PPH) values are missing from the BARANGTARIF sheet — they were calculated automatically from the Customs Value (CIF+Freight+Insurance)×NDPBM at 5%/11%/2.5%; check manually if the actual rates differ.",
    "y.pungutan.tidak.cukup.dihitung": "Import Duty/VAT/Income Tax (BM/PPN/PPH) were not found in the BARANGTARIF sheet, and the CIF/Freight/Insurance/NDPBM in HEADER are not sufficient to calculate them automatically — please fill them in on the Customs tab.",
    "y.respon.2003.tidak.ditemukan": "No response row with KODE RESPON=2003 (SPPB issued) was found in the RESPON sheet — the SPPB date falls back to HEADER.TANGGAL DAFTAR; please check it manually.",
    "y.respon.2005.jalur.merah": "Red lane — SPJM response (KODE RESPON 2005) dated {tanggal}, SPPB (2003) not issued yet: the SPJM step is marked received, SPPB and the SPPB date are left empty.",
    "y.skb.tidak.ditemukan.pemetaan": "No facility documents (Masterlist, SKB PPN/PPH, COO) were found in the DOKUMEN sheet — check the Item List tab manually if they should be there.",
    "y.netto.total.ke.barang.pertama": "No net weight per item; the total {kg} kg is put on the first item.",
    "y.hs.dari.database.hs": "The 8-digit HS Code of item {no} comes from the HS Code database (the CIPL only states {cipl}).",
    "y.hs.beda.dengan.database": "The HS Code of item {no} differs in the first 6 digits between the CIPL and the HS Code database — the CIPL code is used, please check.",
    "y.hs.cipl.kode.negara": "The HS Code of item {no} on the CIPL has more than 8 digits (origin country code): its first 8 digits are used — check against BTKI.",
    "y.hs.cipl.belum.8.digit": "The HS Code of item {no} is not 8 digits yet and the item is not in the HS Code database — complete it with the HS Code search in the item list.",
    "y.cipl.dibaca.mesin.exim": "The CIPL was read by the EXIM engine ({format}) — the same as the PIB/PEB Check page. Double-check the mode, HS Codes & item names before saving.",
    "y.lepas.dokumen.isi.form": "Drop the PDF / Excel documents here to fill in the form",
    "y.berkas.sebelumnya.masih.dibaca": "The previous file is still being read — please wait.",
    "y.membaca.file": "Reading the file...",
    "y.membaca.n.file": "Reading {n} files...",
    "y.pdfc.bukan.pib.peb": "This PDF is not a PIB or PEB (no PEMBERITAHUAN IMPOR/EKSPOR BARANG title).",
    "y.pdfc.pib.dokumen": "The documents sheet (Pemenuhan Persyaratan/Fasilitas) could not be read.",
    "y.pdfc.pib.nilai": "The per-item customs value (column 36) could not be read completely.",
    "y.pdfc.peb.dokumen": "The supporting documents sheet could not be read.",
    "y.pdfc.peb.barang": "The item list (continuation sheet) could not be read.",
    "f.lainnya": "Other",
    "f.hapus.baris": "Delete this row",
    "f.rincian.biaya": "Cost Breakdown",
    "f.tambah.baris": "Add Row",
    "f.total.nilai": "Total Amount",
    "f.total.ppn": "Total PPN",
    "f.uraian": "Description",
    "f.nomor.billing.invoice": "Billing/Invoice Number",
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
   paling banyak tiga kata: "2 import schedule(s)", "3 cost line(s)");
   tanpa angka di depannya "(s)" dibiarkan. Hanya teks Inggris -- teks
   Indonesia tidak mengenal bentuk jamak ini. */
function jamakEn(teks) {
  if (activeLang !== "en" || typeof teks !== "string" || teks.indexOf("(s)") < 0) return teks;
  return teks.replace(/(\d[\d.,]*)((?:\s+[A-Za-z][\w-]*){0,3}?)\s+([A-Za-z]+)\(s\)/g, (_, n, antara, kata) => n + antara + " " + kata + (n === "1" ? "" : "s"));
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
  if (layarForm && !layarForm.classList.contains("d-none") && typeof terapkanLabelForm === "function") {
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
    // Label ber-moda di form Surat (Flight/Sail & Tanggal Tiba) ikut bahasa
    if (typeof suratPerbaruiLabelAngkut === "function" && typeof docNumPanelEl === "function")
      suratPerbaruiLabelAngkut(docNumPanelEl("letter"));
    // Kotak "Aturan No. Invoice": jumlah vendor & keterangan tombolnya dirakit JS
    if (typeof fundInvoiceGambar === "function") fundInvoiceGambar();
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
  if (typeof fundDocNoKeterangan === "function" && typeof docNumPanelEl === "function") fundDocNoKeterangan(docNumPanelEl("fund"));
  if (typeof renderDoLines === "function") renderDoLines();
  if (typeof renderSuratBarang === "function") renderSuratBarang();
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
