# Struktur js/ (hasil pemisahan dari script.js)

`script.js` (dulu 1 file, ~4700 baris, 1 IIFE besar) sudah dipecah jadi 25
file bertema di bawah ini. **Tidak ada logika yang diubah** — murni
pemindahan blok kode ke file masing-masing (kecuali 1 baris yang memang
harus disesuaikan, lihat catatan di `features/card-events.js`).

## Kenapa bukan ES Modules (import/export)?

Sengaja tetap dipakai gaya lama proyek ini: file polos (bukan
`type="module"`), tanpa bundler, di-load lewat banyak tag `<script>`
berurutan di `index.html` — sama seperti pola yang sudah dipakai di
Checker & tools lain. Semua file berbagi satu global scope, persis
seperti dulu semuanya berbagi 1 scope IIFE.

## ⚠️ Urutan <script> di index.html WAJIB persis seperti sekarang

Karena semua file berbagi 1 scope global (bukan modul terisolasi), file
yang lebih awal dimuat TIDAK BOLEH memanggil sesuatu yang baru
didefinisikan di file yang dimuat belakangan (kecuali dipanggil dari
dalam function/arrow function, bukan langsung di top-level). Urutan di
`index.html` sudah disusun mengikuti urutan asli di script.js lama, jadi
aman — tapi kalau mau menambah file baru atau mengubah urutan, perhatikan
dependency-nya dulu.

## Modul tunda: inti dulu, halaman lain di latar (`core/modul.js`)

index.html hanya memuat INTI -- semua yang dibutuhkan papan jadwal,
kartu, prediksi, Ringkasan, HS Code, sesi (±1,7 MB, 84 berkas).
Sisanya (±4,5 MB, 125 berkas: form jadwal & Bulk Export / Import (sejak 23
Des 2026), Cek PIB/PEB + mesin EXIM, Banding Quotation, Nomor Dokumen &
Pengajuan Dana + PO & PR + format nomor, cetak CIPL / name plate / surat / PO / HS Code, Masterlist,
Akun, pembaca dokumen impor) ada di daftar `MODUL_TUNDA` dan dimuat `muatModulTunda()`:
sisipan `<script async=false>`, 10 per giliran supaya klik & ketikan sempat
dilayani di antaranya -- dijalankan BERURUTAN seperti dulu di index.html --
saat peramban senggang SESUDAH papan tergambar
(`muatModulTundaLatar`, app-init.js; di layar masuk: selagi sandi
diketik). Skrip yang selesai diurai sebelum aplikasi mulai mengambil
jadwal turun ±30% (terukur di CPU 4x lebih lambat).

- Halaman tunda (`MODUL_TUNDA_HALAMAN`: form, Cek PIB/PEB, Nomor
  Dokumen, Name Plate & Berat, Masterlist, Banding Quotation, Akun) MENUNGGU di `router()` sampai modulnya
  siap; alamat yang dibuka langsung (#/cek) memicu muatnya sendiri.
  Tombol di halaman inti yang kerjanya milik modul tunda diberi
  `data-tunda` (Bulk Export / Import, Hapus Semua): klik yang datang lebih
  dulu ditahan lalu diulang begitu modulnya siap.
- Kode inti TIDAK BOLEH merujuk nama modul tunda di tingkat atas;
  pemanggilan di dalam fungsi dijaga `typeof ... === "function"` atau
  menunggu `muatModulTunda()` (biaya kiriman di panel detail,
  `bkAmbilDana`). Diuji: inti dimuat sendirian + initApp tanpa galat.
- **User Manual** (`MODUL_PANDUAN`: teks dua bahasa, letak penanda gambar,
  tampilannya; ±145 KB) tidak ikut dimuat di latar: baru diunduh begitu
  #/panduan dibuka. Router & layar pembuka menanyakan modul yang masih
  kurang lewat satu pintu, `pemuatModulHalaman(halaman)`.
- **Laporan berat mold** (`MODUL_LAPORAN`): diunduh saat Upload -> Laporan
  Berat dipakai (`muatModulLaporan`); bobot pembacanya (±570 KB) hanya oleh
  pekerjanya, js/import/laporan-pekerja.js.
- **Kawasan Berikat** (`MODUL_KB`: aturan, dokumen BC, berkas CEISA, IT
  Inventory & halamannya, beserta css/kawasan-berikat.css; ±265 KB):
  diunduh begitu #/kb dibuka (`muatModulKb`), sesudah modul tunda. Yang
  dibutuhkan papan hanya core/kawasan-berikat.js.
- Berkas js BARU masuk index.html (inti) ATAU daftar modul -- tes
  menolak berkas yang tidak dimuat di mana pun / dimuat dua kali.
  Penanda "sudah termuat" (`modulTundaTermuat`) = fungsi dari berkas
  TERAKHIR di daftar; ganti bila berkas terakhirnya berganti.
- qa/dom-test.js memuat modul tunda tepat sebelum app-init.js (satu
  lingkup global lengkap seperti dulu).

Pengecualian: `core/csp.js`, `core/anti-bingkai.js`, lalu `core/tema.js`
dimuat di `<head>` SEBELUM lembar gaya (tanpa defer): kebijakan konten
(CSP) dipasang paling awal, penjaga clickjacking sebelum apa pun tampil,
dan mode gelap terpasang sebelum halaman digambar. Ketiganya mandiri --
tidak boleh memakai fungsi file lain (termasuk `t` / `tt`).
Begitu pula `auth/login-awal.js`, tepat sesudah markup `#viewLogin`:
tanpa sesi tersimpan, layar masuk tampil seketika (bahasa dari `data-en`,
bukan kamus) sementara skrip lain masih dimuat.
Tidak ada `<script>` sebaris sama sekali (CSP menolaknya -- lihat
"Keamanan").

## Data dunia: bandara, pelabuhan, maskapai & pelayaran (`core/data-dunia.js`)

`assets/data/dunia.json` -- 5.333 bandara berkode IATA (OurAirports,
domain publik; 4.566 dengan UN/LOCODE resminya) & 17.567 pelabuhan
UN/LOCODE (UNECE). ±1 MB, ±360 KB terkompres. Sumber, tanggal & susunan
kolomnya tertulis di berkas itu sendiri (`sumber`, `dibuat`, `kolom`).

- TIDAK dimuat saat aplikasi dibuka. Diambil sekali (`muatDataDunia`,
  satu janji untuk semua pemanggil) bila ada jadwal yang asal / tujuan /
  terminal transitnya tak dikenali daftar kurasi -- diperiksa tiap
  `selaraskanPrediksi`, diambil saat senggang (`siapkanDataDuniaLatar`)
  -- atau saat kotak pelabuhan/bandara disentuh. Begitu siap: ingatan
  resolusi dikosongkan, prediksi & papan diselaraskan sekali bila ada
  jadwal yang jadi dikenali, form yang terbuka dihitung ulang. Gagal
  (luring) = daftar kurasi saja, diulang saat kotak disentuh lagi.
- DAFTAR KURASI (`core/unlocode.js`: alias, pelabuhan induk) SELALU
  menang -- data dunia langkah terakhir `cariPortEntry` (LOCODE polos
  dicari sebelum alias: VICTD bukan "vict"). Entri kurasi dilewati saat
  indeks disusun, jadi tidak ada saran ganda. `code` entri dunia kembali
  ke entri itu sendiri (pelabuhan = LOCODE, bandara = IATA; IATA yang
  dipakai daftar kurasi -- TPP, HAM -- diganti LOCODE-nya). Diuji untuk
  SEMUA entri, dan tiap nama/alias kurasi tetap jatuh ke daftar kurasi.
- Alias kurasi sampai 4 huruf (sin, can, vict, kobe) harus berdiri
  sebagai kata, angka boleh menempel (KLIA2, CGK3): Mersin, Sines,
  Sharjah, Victoria, Kobenhavn tidak lagi terbaca Singapura, Shanghai,
  VICT, Kobe.
- Saran form: daftar kurasi tetap di datalist; paling banyak 12 entri
  dunia yang cocok (kode, LOCODE berawalan, nama/kota berawalan, kata di
  nama; menurut moda) disisipkan selagi mengetik (`isiSaranDunia`,
  `option[data-dunia]`, value = `code`) -- 23 ribu pilihan sekaligus
  memberatkan datalist. Saran <1 ms per ketikan.
- Indeksnya disusun BERTAHAP (`perGiliran`, 2.000 entri per giliran, lalu
  `napas()`): sekaligus, layar tertahan tepat saat pengguna mulai memakai
  papan. `DUNIA` baru diisi & "siap" sesudah semuanya lengkap. Uji:
  `qa/dunia-test.js`.
- Kartu & dokumen: `portCodeLabel` memakai LOCODE dunia untuk kode
  (JFK -> USJFK); `portKotaNegara` memakai kota bandara dari datanya,
  nama pelabuhan UN/LOCODE utuh ("PORT SAID, EGYPT"), dan nama Inggris
  negara.js untuk negara di luar `PORT_NEGARA_DOKUMEN` (BRAZIL).
- Maskapai: 184 kode No. Flight pilihan di `carrier-master.js` + ±780
  maskapai dunia lain (`maskapai-dunia.js`, kode IATA yang sedang
  dipegang; pilihan selalu menang); pelayaran: nama kapal (±120
  pelayaran), lalu awalan SCAC No. Master B/L (`SCAC_PELAYARAN`: MEDU ->
  MSC, MAEU -> MAERSK, SUDU -> MAERSK). Jadwal PENERBANGAN dunia sengaja tidak dimuat: ±100
  ribu per hari, berubah tiap hari, hanya tersedia lewat layanan berbayar.

## Tabel di layar sempit: kartu berlabel

Tabel yang lebih lebar dari wadahnya tidak dibiarkan digeser di ponsel:
tiap sel membawa `data-label` (judul kolomnya, dirakit JS di bahasa
aktif) dan CSS-nya mengubah tiap baris jadi kartu lewat container query
menurut lebar WADAHNYA, bukan lebar layar -- jendela terbagi & tablet
memberi wadah sempit di layar lebar. Wadahnya: `.barang-isi` (Daftar
Barang form -- KARTU di semua lebar, lihat di bawah), `.detail-barang` & `.bk-isi` (panel detail),
`.tabel-isian` (Rincian Biaya, barang Surat Jalan Lokal & Surat Fungsi,
< 860px), `dn-riwayat` (riwayat No. Dokumen, < 760px), `mst-daftar` /
`mst-rinci` (Masterlist), `md-daftar` (Master Data), `hs-daftar` (HS Code),
`acct-daftar` (Kelola Akun). Dua aturan: (1) wadah ukur tidak boleh membungkus elemen
`position: fixed` (popover HS Code) -- wadah ukur menjadi bingkai
posisinya; (2) jangan menyetel `display` sel yang kolomnya bisa
disembunyikan per buku (`.dim-col`, `.export-col`, `.import-col`) --
anak kisi sudah jadi blok dengan sendirinya. Label ikut ganti bahasa:
`setLang()` menggambar ulang tabel-tabel isian ini -- juga, selagi form
jadwal terbuka, papan Mesin Prediksi + Rencana Mundur, kronologi catatan
& keterangan kurs NDPBM.

**Daftar Barang di form: kartu bawaan, tabel pilihan.** Tabelnya 25 kolom
(±3.000px): di layar 1440px hanya enam kolom pertama yang tampak, Qty /
Satuan / Harga jauh di kanan. Maka tiap barang tampil sebagai kartu
berlabel di SEMUA lebar. Kartunya (css/form.css, "DAFTAR BARANG DI
FORM") satu "lembar barang" bersusunan TETAP: pita kepala (Seri, Subtotal, hapus),
lalu tiga bagian berjudul -- Identitas Barang (HS Code, Tarif BM, kolom
CEISA), Klasifikasi & Fasilitas, Jumlah, Nilai & Kemasan. Kisinya 2 / 4 /
8 kolom menurut lebar WADAH (`@container barang-isi`; yang 8 kolom ditulis
sebagai 24 lajur -- satu kolom = 3 lajur -- supaya Jumlah, nilai &
kemasan buku Export yang 9 isian SEBARIS: Qty, Satuan, Kemasan, Jenis
Kemasan & CBM 2 lajur, Netto & Bruto 3, Harga & Dimensi 4), lebar tiap isian
ditetapkan per isian lewat `td[data-k]` (item-table.js) dan per buku
(`body.mode-import/-export`) sehingga tiap baris kisi terisi penuh; judul
bagian = sel `td.kartu-grup` (aria-hidden, disembunyikan di mode Tabel).
Pengalih Kartu / Tabel di kepala daftar (`features/barang-tampilan.js`) memasang
`.barang-isi--tabel`, dan kelas itu MENGGANTI NAMA kontainer wadah
(`barang-isi` -> `barang-tabel`): semua aturan kartu ditulis di
`@container barang-isi (min-width: 0px)` -- syarat yang selalu benar,
karena yang dipakai hanya namanya -- jadi di mode tabel seluruhnya
berhenti cocok tanpa satu selektor pun yang dibalik. Aturan (2) di atas
tetap berlaku: jangan menyetel `display` sel di blok kartu.

## Lebar isian: LAJUR kisi, bukan batas kotak (`css/lebar-isian.css`)

Dulu lebar tiap kotak ditentukan sel kisi tempatnya, jadi di layar 1920px
kotak tanggal membentang 441px dan "Nama Shipper" 1.840px. Percobaan
pertama membatasi KOTAKNYA (tanggal 190px di sel 325px, dst.) -- hasilnya
lubang kosong di samping tiap kotak. Sekarang:

- Di dalam kisi `.fgrid` kotak SELALU mengisi selnya; yang diatur banyaknya
  lajur (css/components.css): isian biasa 3 lajur, `.s2` isian pendek
  (Mata Uang, Nilai), `.s4`, `.s6` / `.s12`. Layar 560-1.079px (tablet,
  jendela dibelah dua) dua isian per baris; ponsel (< 560px) satu.
- KECUALI KOTAK TANGGAL: selebar tanggalnya di mana pun (css/date-input.css),
  jadi ia tidak diberi sel sendiri (sel 200-300px untuk kotak 140px =
  lubang kosong). Dua pola menggantikannya:
  - `.fl-bertanggal` (sel `.s6` / `.s8`): isian + tanggalnya sepasang --
    Request Date + Invoice Type, No. Invoice + Tanggal Invoice, Jenis Surat
    + Tanggal Surat, Nomor BC 1.1 + Tanggalnya, Tanggal PO + Drafter.
    Tanggalnya selebar tanggalnya, isian di sampingnya mengisi SELURUH sisa
    sel -- tidak pernah ada celah kosong di samping kotak tanggal, selebar
    apa pun layarnya; tidak muat sebaris (isian < 200px, ponsel) ->
    tanggalnya turun. `--rapat`: isiannya boleh sampai 100px.
    `.fl-berkelompok`: isian utama + sekelompok tanggal (PR: Tujuan | Tgl.
    Barang Masuk, Tgl. Pengiriman, Tenggat) -- tidak muat, kelompoknya turun
    utuh. Pesan galat wajib isi memakai label isiannya sendiri (`el.labels`).
  - `.fl-tanggal` (baris): kelompok tanggal berjajar selebar isinya dengan
    jarak tetap 40px -- Update ETA / ETD (+ ringkasan delay yang mengisi
    sisa baris). Dilipat bila tidak muat.
  - `.fl-rute` (form jadwal, Rute & Jadwal SATU BARIS): Pelabuhan Asal,
    Tujuan, Tipe Rute & Status (`.fl-rute-isian`, dasar 140 / 140 / 160 /
    140px) lalu ETD, ETA, Est. Delivery / Stuffing & In Factory
    (`.fl-tanggal` selebar isinya, jarak 18px) berdampingan; form terlalu
    sempit -> kelompok tanggal turun UTUH ke baris kedua. Petunjuk DELAY &
    peringatan status yang tidak berlaku (`syncStatusTibaHint`) SINGKAT di
    bawah Status, kalimat lengkapnya di tooltip (`.tip-ringkas[title]`) &
    teks `.visually-hidden`. Placeholder pelabuhan "Kode / nama".
    Keempat tanggal Import dua-dua & sejajar di bawah 920px; di bawah 720px
    begitu juga isian rutenya.
  Baris di luar kisi mengikuti hal yang sama: lajur tanggal `max-content`
  (Dokumen Pelengkap `.dp-baris`, invoice/debit note tambahan `.fd-baris`,
  baris PO, B/L-AWB pembanding di halaman Cek -- di ponsel pun nomor &
  tanggalnya tetap berdampingan --, Dibutuhkan di Pabrik).
  - PONSEL (< 560px): kotak tanggal `.fl-tanggal`, `.fl-bertanggal` &
    Dibutuhkan di Pabrik SELEBAR BARIS seperti isian lain -- selebar isinya
    menyisakan separuh layar kosong di kanan. Kotak jam tetap 96px di
    samping tanggalnya; pengalih Auto/Manual ETA & Estimated Delivery
    (`.fl-bermode`) naik ke ujung kanan baris label. Di `.fl-bertanggal`
    nomornya satu baris sendiri dan tanggal-tanggalnya BERBAGI baris di
    bawahnya (`flex: 1 1 0`, `min-width: 8rem` = lebar alami kotak
    tanggal): satu tanggal selebar baris, dua tanggal -- Tanggal Invoice +
    Due Date Invoice di Pengajuan Dana, Tgl. Barang Masuk + Tgl. Pengiriman
    di PR -- berdampingan sama lebar (di layar di bawah ±340px bertumpuk lagi).
    Desktop & tablet tidak berubah.
- Halaman form Jadwal & No. Dokumen SELEBAR LAYAR (batas 1440px / 1280px
  sempat dicoba lalu dicabut: di monitor lebar lebih banyak informasi
  harus terlihat tanpa menggulir).
- `css/lebar-isian.css` (dimuat PALING AKHIR, hanya `max-width`) membatasi
  kotak isian pop-up saja. Tidak boleh ada batas kotak di dalam `.fgrid`,
  batas kotak tanggal, atau aturan kisi / `width` di lembar ini (dijaga tes).

URUTAN ISIAN = urutan dokumen datang, dan itulah urutan Tab:

- Kartu Dokumen jadwal: Nama Shipper/Buyer | No. Aju -> Invoice | Packing
  List -> Master | House B/L-AWB -> SPPB / PEB (terbit paling akhir).
- Pengajuan Dana: BL/AWB | Dibayarkan Kepada | Jenis Pengeluaran | Jenis
  Transaksi -> No. Invoice/Billing + tanggal + jatuh tempo | Customer ->
  Rincian | Mata Uang | Lampiran -> Doc No | Tanggal Dibutuhkan | Pemohon |
  Departemen (baris terakhir sudah terisi bawaan, jarang diubah).
  BL/AWB PALING ATAS karena mengisi banyak isian sekaligus dari jadwal yang
  BL/AWB-nya cocok (`fundIsiDariAwb`, features/fund-rincian.js): Jenis
  Transaksi (moda laut -> Sea, udara -> Air + buku Import/Export),
  Dibayarkan Kepada (forwarder jadwal -> vendor di daftar yang namanya
  termuat di nama forwarder, `fundVendorDariForwarder`), Customer (buyer
  jadwal Export) & Rincian. Hanya isian yang kosong / masih otomatis
  (`data-auto-awb`); yang dipilih sendiri tidak ditimpa. Mengetik di kotak
  BL/AWB juga memunculkan SARAN: paling banyak 4 nomor House BL/AWB dari
  jadwal yang mirip ketikannya (features/fund-saran-awb.js) -- memilih
  satu menjalankan pengisian otomatis yang sama.
- Permintaan Nomor Invoice: Jenis Invoice | Tanggal | Pemohon | Departemen
  -> Customer (dropdown bisa ditambah) | Skema Invoice | Mata Uang | Nilai
  -> kartu Pihak (Penjual | Pemilik Barang | Pembeli | Penerima) ->
  Keterangan -> data cetak CIPL. Lihat features/invoice-pihak.js.
- Pengaturan di bawah form No. Dokumen (Atur Nomor Urut, Aturan Doc No,
  Aturan No. Invoice) tiga sebaris; penjelasan panjangnya di tombol "?"
  Cara kerja di judul tiap kotak (`ui/cara-kerja.js`).
- Delivery Order: TATA LETAK RINGKAS -- isian selebar isinya kecuali Alamat
  Tujuan (`.dn-do`, `@container dn-do`, docnum.css): panel >= 1080px 24
  lajur (Jenis + Tanggal | Pemohon | Penerima | Jadwal Terkait; Kendaraan &
  Sopir | Alamat Tujuan), 760-1079px 24 lajur dengan Penerima selebar nama
  perusahaan, 600-759px berdua-dua, 480-599px Pemohon | Penerima & PO No. |
  Category Work berdua dan sisanya selebar baris, < 480px satu kolom.
  Kendaraan & Sopir per baris (`vehicle-list.js`), surat jalan dicetak per
  sopir. Tanda tangan: Mengetahui & Dikirim oleh (PPIC) selebar nama
  (200-260px); Diterima oleh = sopir tiap mobil.
- "Simpan penanda tangan" (`features/ttd-bawaan.js`): tombol di judul
  bagian penanda tangan Pengajuan Dana (Checked By, Approved By, Approved
  By 2) & Surat Jalan Export (Mengetahui, Dikirim oleh / PPIC). Isian yang tampil
  jadi BAWAAN setiap pengajuan baru untuk semua pengguna: report_settings
  kunci `ttd_bawaan_fund` / `ttd_bawaan_do` (+ salinan peramban
  `exim.ttd.bawaan.<jenis>`, tetap berlaku di peramban ini bila tabelnya
  belum ada), diterapkan ke `defaultValue` kotaknya -- `resetDocNumForm`
  mengembalikan isian ke situ. Isian form baru yang belum diubah ikut
  berganti; form yang sedang dipinjam pop-up Ubah (`dnUbahSesi`) tidak.
  Ikon tombol: penanda tercentang = sama dengan bawaan, plus = berbeda.
  Dimuat tiap halaman No. Dokumen dibuka (`showDocNumView`) & realtime.

## Mesin prediksi: data yang mendekatkan perkiraan ke kenyataan

Angka & data ada di `core/prediction-config.js`; hitungannya di
`core/prediction-*.js` + `core/workdays.js` (komentar di tiap berkas).

- **Kalender** (`calendar`): libur nasional & cuti bersama SKB 3 Menteri
  2025–2027 (cuti bersama ikut tutup, `countCollectiveLeave`), dan masa
  pembatasan truk sumbu ≥3 Lebaran/Nataru (`freightRestrictions`) yang
  hanya menahan langkah antar ke pabrik kiriman FCL
  (`hariTutupLangkah`). Tahun berikutnya cukup ditambahkan di sini
  begitu SKB-nya terbit. Rincian prediksi menyebut hari tutup yang
  dilewati (`hariTutupDiAntara`, `predLiburHtml` di render/prediction-view.js).
- **Jalur PIB** (`customsLanes`): lama clearance per jalur (MITA 0, Hijau 1,
  Merah 2–4 hari kerja), dipelajari per jalur dari riwayat
  (`hitungOpsDariRiwayat`). Jalur Kuning sudah dihapus (PER-02/BC/2022).
- **Kedatangan** (`kedatanganTercatat`, core/prediction-milestones.js):
  ATA/Berths sendiri → Berths kiriman lain di kapal + voyage yang sama
  (`kedatanganSekapal`) → Manifest + jeda BC 1.1→sandar
  (`arrival.manifestLeadDays`, dipelajari: `learnedManifestLagDays`).
  Manifest buku Export (outward) bukan bukti kedatangan.
- **Riwayat**: clearance diukur dari barang siap (SPPB sebelum tiba = 0),
  antar ke pabrik dari yang terakhir di antara SPPB & barang siap; LCL
  yang SPPB-nya terbit lebih dulu tetap menunggu PLP & stripping.
- **Menunggu PIB diajukan** (`pibWait`, sampelKiriman / hitungOpsDariRiwayat
  / buildDeliverySchedule): barang siap -> PIB diajukan (hari kerja, 0 bila
  PIB duluan), dipelajari per forwarder lalu rute seperti clearance;
  bawaan 0 (`operations[].days.*.pibWait`). Clearance diukur dari yang
  PALING BELAKANG di antara barang siap & PIB, jadi jeda ini dulu tidak
  ada di angka mana pun -- kiriman yang PIB-nya biasa menyusul selalu
  diperkirakan terlalu cepat. Langkah "Menunggu PIB diajukan (perkiraan)"
  hanya selama PIB / Billing belum dicatat; sesudahnya gerbang PIB
  (tanggal nyata) yang berlaku. Uji mundur pada riwayat tiruan realistis
  (dua set 6 benih, ±380 kiriman/benih, forwarder dengan kebiasaan PIB
  berbeda): MAE Estimated Delivery laut 2,92 -> 2,72 dan 2,72 -> 2,55
  hari, udara 2,05 -> 1,80 dan 2,20 -> 2,05; bias ±-1,1 -> ±-0,5 hari;
  ETA tidak berubah. Riwayat yang PIB-nya selalu duluan: jeda 0, tanpa
  langkah -- hasilnya sama persis dengan sebelumnya.
- **Jadwal layanan per pelayaran** (`LAYANAN_PELAYARAN` →
  `aturanLayananPelayaran()`, core/prediction-config.js; riset November
  2026): lama berlayar dibaca dari ROTASI RESMI tiap layanan (hari
  berangkat → hari tiba), bukan tebakan -- Flexport Atlas (HDMU:KIS,
  ONEY:CKI, PCIU:KCI, CHNL:KI8CNC, 12AT/GOSU/LNLU:KCI, ONEY:JID), MSC
  Intra-Asia Network 2025, peserta layanan dari Fluent Cargo. Satu
  aturan per pelayaran per arah (`searah`), rentang bila pelayarannya ikut
  beberapa layanan. Busan → Priok: HMM 11 (KIS), KMTC/COSCO 12 (CKI),
  PIL & CNC 14, Interasia/Gold Star/TS Lines/ZIM/SITC/Namsung 15 (KCI),
  ONE 11–15, CK Line 11–14, MSC 13–17 (lewat Ningbo; Pertiwi langsung 31);
  pelayaran lain tetap 10 (PCI ±9 hari). Arah balik berbeda: Priok →
  Busan HMM 15, KCI 11. Juga Incheon/Gwangyang → Priok, Busan →
  Surabaya/Semarang, Shanghai/Ningbo/Xiamen/Shekou → Priok (HMM, MSC),
  Jepang → Priok (ONE JID). Angka contoh spesifikasi lama (HMM 9, ONE 10,
  MSC 11) diganti. Pelayaran tanpa rotasi terbit (Sinokor, Heung-A,
  Evergreen, Dongjin) memakai aturan pelabuhan/negara. Riwayat DDI tetap
  menarik angka ini (dua kiriman per rute & pelayaran). Uji: tiap kode
  pelayaran & pelabuhan di tabel harus dikenali.
- **Proses sesudah tiba, FCL vs LCL** (`operations`, buildDeliverySchedule):
  FCL = bongkar & tumpuk di TPS terminal → PIB/billing/jalur → SPPB → DO +
  SP2 → truk (clearance 1 + antar 1 hari kerja; dwelling time Priok 2,73
  hari 2024 menurut LNSW, nasional 3,02 hari 2025 dengan customs clearance
  0,42 hari -- APBN Kita). LCL menambah langkah **PLP** (kontainer gabungan
  dipindah ke CFS konsolidator di lini 2, 1 hari KALENDER) sebelum
  stripping 2 hari kalender -- LCL ±2–4 hari lebih lama dari FCL di
  Priok. `siapDiurusSesudahTiba()` dipakai mesin & lapis belajar
  (sampelKiriman) supaya "barang siap" keduanya sama; SPPB yang terbit
  lebih dulu menunggu PLP & stripping.
- **Jaringan maskapai** (`AIRLINE_NETWORK`, core/carrier-master.js):
  ICN–CGK langsung ±7 jam hanya Garuda, Korean Air, Asiana & T'way;
  maskapai lain singgah di hub-nya. Ditambah 40-an maskapai (Asia,
  Timur Tengah, Eropa, Cargolux, Ethiopian, Qantas) supaya tebakan
  Transit (`inferRoute`) ikut bekerja untuk mereka.
- **Delay kapal** di Ringkasan (`ringkasDelayKapal`, core/status.js;
  `rataDelayKapalHtml`, views/overview-view.js): rata-rata telat dari
  ETA rencana (Import) / ETD rencana (Export), 12 bulan, per moda &
  pelayaran.
- **Lama transit laut impor & ekspor** (`asumsiTransitKonfigurasi`,
  core/prediction-eta.js):
  - Aturan rute **dua arah** (`rankRouteRules`, core/prediction-rules.js):
    tabel ditulis per arah impor; ekspor memakai angka arah sebaliknya
    (skor −0,5, jadi aturan searah yang sama rincinya selalu menang;
    `searah: true` mematikannya per aturan). Dulu ekspor jatuh ke 14 hari
    bawaan -- Singapura maupun Manzanillo "dua minggu".
  - **Peringkat aturan diingat** (`memoPeringkat`, core/prediction-rules.js):
    semua aturan (rute dua arah, operasional, kurir, penyesuaian carrier)
    dicocokkan SEKALI per kunci konteks (asal, tujuan, moda, pelayaran,
    forwarder), bukan sekali per kiriman tiap papan, detail, lonceng &
    Ringkasan digambar. Berlaku selama daftar aturannya sama: ditambah,
    dikurangi, atau diganti = dihitung baru (`qa/engine-test.js`,
    "PERINGKAT ATURAN DIINGAT"). Mengubah `match` sebuah aturan di tempat
    TIDAK terdeteksi -- ganti daftarnya.
  - **Tingkat 3** di `routes[]`: rentang per negara/wilayah di luar tabel
    forwarder (SG, MY, TH, PH, HK, TW, JP, IN, Timur Tengah, TR, Eropa,
    AS barat/lainnya, AU) dari jadwal pelayaran publik.
  - Laut berlabel **Direct** yang pelabuhannya hanya punya angka Transit
    memakai angka pelabuhan itu (Vladivostok 23), bukan aturan negara.
  - **Keraguan asumsi** (`ragu`): rentang, arah sebaliknya
    (`reverseLaneExtraDays`), dan aturan cadangan
    (`priorSpreadFallbackDays`) membuat riwayat lebih cepat mengambil alih.
  - **Belajar lintas rute** (`geserDariRuteLain`, core/prediction-learning.js):
    rute tanpa riwayat digeser selisih rute lain dari negara yang sama
    (tiap kiriman diukur terhadap asumsinya sendiri; rute itu sendiri
    tidak dihitung dua kali; per arah impor/ekspor). Tingkat "umum"
    (`poolSpreadDays.umum`) mati secara bawaan -- di uji tiruan menambah
    meleset.
  - **Kapal yang sama** (`etaSekapal`, core/prediction-milestones.js):
    ETA otomatis ikut Sandar/ATA atau ETA MANUAL kiriman lain di kapal +
    voyage + tujuan yang sama (impor & ekspor; bukan Transit/kurir).
    `segarkanKirimanSekapal` menyegarkan kiriman sekapalnya saat ETA/ETD
    diubah dari kartu.
  - **Uji mundur** (core/prediction-backtest.js) memisah ETA laut impor &
    ekspor (`eta.lautImpor`, `eta.lautEkspor`); panel Akurasi Ringkasan
    menampilkan keduanya. Pada riwayat tiruan bergaya DDI (8 benih,
    190 kiriman/benih) MAE ETA laut impor 2,58 → 1,69 hari (±1 hari
    52 → 59%), ekspor 6,05 → 2,03 hari (±1 hari 28 → 54%).

Uji: `qa/engine-test.js` & `qa/dom-test.js` memakai kalender netral untuk
uji aturan lama; data aslinya diuji lewat `pakaiKalenderAsli()`.

## Lampiran, draft/asli, lartas & COO, impor CEISA, Dibutuhkan di Pabrik

Migrasi: `migration-lampiran-lartas-kebutuhan.sql` (bucket Storage privat
`lampiran-jadwal` + kebijakannya, `hs_code_master.lartas`,
`shipments.needed_date`). Sebelum dijalankan aplikasi tetap jalan.

- **Draft / Asli di stepper** (`features/doc-steps.js`): CI/PL, B/L-AWB,
  Asuransi, COO, Manifest, PIB (+ PEB & Fumigasi di Export) bertanda
  `bisaDraft` -- dicentang sebagai Draft (`draft: true`, jam pasir,
  "· N draft" di kepala stepper, tugas "Menunggu asli" di Ringkasan) lalu
  dinaikkan ke Asli (`tglDraft` menyimpan tanggal draftnya). PIB draft &
  Manifest draft (belum BC 1.1) bukan milestone prediksi
  (`milestoneDateOf`, `jalurOf` melewatinya). Satu kotak tahap untuk
  semua keadaan (`bukaTahapDokumen`): status & tanggal SEBARIS (lebar
  "setengah" showPrompt; ponsel < 480px bertumpuk; tanpa pilihan status
  tanggalnya selebar kotak), jalur di bawahnya, lalu lampiran selebar
  kotak rata kiri, dan "Batalkan tahap" (`batalkanTahapDokumen`).
- **Billing & Berths berstatus** (`features/doc-steps.js`): mekanisme
  draft yang sama, kosakata sendiri (`kata` di definisi tahap,
  `kataTahap(st, s)`). **Billing**: "diterima -- belum dibayar" (`draft:
  true`, tanggal billing diterima) / "sudah dibayar" (tanggal bayar;
  tanggal billing diterima ikut di `tglDraft`); belum dibayar jadi tugas
  "Belum dibayar" & baris "Billing belum dibayar" di Ringkasan
  (`belumDibayarDocs`, `perluDikejar`). **Berths / ATA**: "Estimasi"
  (`draft: true`, tanggalnya BOLEH KE DEPAN, bawaan = ETA jadwal) /
  "Aktual" (kejadian); estimasi bukan bukti kedatangan, tidak dibagikan ke
  kiriman lain di kapal yang sama, dan bukan tugas (kedatangan terjadi
  sendiri). Keduanya bukan milestone prediksi selama masih draft
  (`milestoneDateOf`), jadi tidak menggeser Estimated Delivery; entri lama
  tanpa status dibaca sudah dibayar / aktual. Kepala stepper menandainya
  sendiri ("Billing: belum dibayar", "Berths: estimasi"), bukan "N draft".
  Bawaan kotak untuk entri BARU adalah keadaan yang belum pasti
  (belum dibayar / estimasi): salah mencatat "dibayar" atau "aktual"
  mengubah prediksi diam-diam, salah mencatat sebaliknya langsung
  kelihatan (jam pasir).
- **Tahap per buku & bersyarat**: E-COO hanya di buku Import (sesudah
  COO, mengikuti COO yang tidak dipakai). Export: COO & Fumigasi sama-sama
  opsional ("Tidak dipakai"); kotak & tooltip Fumigasi menyebut kemasan
  barangnya sebagai petunjuk (`petunjukFumigasi`: kolom Jenis Kemasan,
  nama bebas atau kode kemasan CEISA -- kayu / palet / peti -> umumnya
  wajib fumigasi / ISPM-15, karton / plastik / karung -> biasanya tidak)
  tanpa mencentang apa pun. **Asuransi** (polis / sertifikat, draft &
  final) hanya untuk incoterm CIF & CIP (`INCOTERM_BERASURANSI`,
  `berlaku` di definisi tahap, disaring `docStepsFor`), sesudah B/L-AWB di
  kedua buku; incoterm lain tidak menggambar tahapnya. **SPJM** (Surat
  Pemberitahuan Jalur Merah, hanya buku Import) muncul tepat sebelum SPPB
  selama jalur PIB-nya Merah (`pakaiSpjm` = `jalurOf(s) === "merah"`,
  jalur dicatat di kotak PIB / Billing / SPPB); jalur dikoreksi -> tahapnya
  hilang tapi entrinya tetap tersimpan dan kembali bila jalurnya Merah
  lagi. Tahap berkas biasa (tanggal diterima + lampiran), bukan milestone
  prediksi. Petunjuk tahap (`petunjuk`: FTA di COO Import, kemasan di
  Fumigasi) satu jalur untuk tooltip & kotak tahap.
- **Lampiran** (`data/lampiran.js`): `berkas: [{ path, nama, ukuran, tipe,
  at, by, versi? }]` di entri tahap dan di baris PI / LS
  (`s.dokPelengkap`). Berkas baru diunggah saat Simpan, yang dilepas
  dihapus sesudah simpanannya berhasil; jadwal yang dihapus ikut
  menghapus lampirannya (`semuaLampiranJadwal`). Dibuka lewat tautan
  bertanda tangan 5 menit (`bukaLampiran`); panel detail menampilkan
  progres & lampiran hanya-baca untuk semua akun.
- **Lartas & COO** (`core/lartas.js`): PI / LS / SNI per HS Code dari
  Database HS Code (`hs_code_master.lartas`, dropdown di Tambah/Ubah
  HS Code) dan PI untuk barang bukan baru (Permendag 24/2025). PI & LS
  berlaku untuk barang BUKAN BARU saja (kolom Kondisi di Daftar Barang),
  kecuali HS yang ditandai "Selalu" -- tersimpan sebagai kode yang ditulis
  dua kali (`["LS","LS"]`, `bacaLartas` / `tulisLartas`), jadi tanpa
  migrasi. Lencananya cukup "PI", "LS", "SNI"; kapan wajibnya di tooltip.
  Yang wajib tapi belum bernomor -> `missingDocs` ("PI (lartas)"), tag kartu,
  kotak di kartu Dokumen Pelengkap Pabean. Skema FTA per negara asal
  (`FTA_INDONESIA`) -> petunjuk COO di tahap COO & kotak yang sama.
- **Impor CEISA mencentang progres** (`progresDariDokumenPabean`,
  `gabungProgresImpor`): aju tanpa nomor daftar -> PIB/PEB draft; nomor &
  tanggal daftar -> terdaftar; respon 2003 -> SPPB; BC 1.1 HEADER ->
  Manifest; tulisan SPJM/SPJH/MITA di RESPON -> jalur; NPE (Export). Hanya
  menambah / menaikkan, ditampung sampai Simpan (`progresSimpanForm`).
- **Dibutuhkan di Pabrik** (`core/prediction-mundur.js`): `rencanaMundur`
  = ETA paling lambat (jadwal darat yang sama dengan Estimated Delivery,
  dicari mundur) & ETD paling lambat (dikurangi transit terpanjang);
  `statusKebutuhan` = telat / mepet (cadangan <= 2 hari) / aman. Form
  (`renderRencanaMundurForm`), tag kartu, tugas "Kebutuhan +Nh".

## Data PIB/PEB (tab 4 form) & cetak draft berstabilo

Migrasi: `migration-data-pabean.sql` (jsonb `shipments.data_pabean` &
`shipment_items.data_pabean`). Sebelum dijalankan aplikasi tetap jalan,
isiannya hanya belum tersimpan.

- **Halaman Data PIB / Data PEB** (tab ke-4 form jadwal,
  `features/data-pabean-form.js`): deret tab seperti layar isian CEISA
  4.0 -- Header, Entitas, Dokumen, Pengangkut, Kemasan & Peti Kemas,
  Transaksi, Barang, Pungutan (PIB), Pernyataan -- tiap tab berisi bagian
  berjudul. Semua isian opsional. Yang sudah punya kotak di tab lain
  (No. Aju, invoice, B/L, sarana angkut, pelabuhan, incoterm, freight,
  asuransi, NDPBM, kemasan, kontainer, barang & fasilitasnya) tampil
  hanya-baca dengan tombol Ubah ke kotak asalnya; yang dihitung darinya
  (harga barang, CIF/FOB, nilai pabean, berat, pungutan) bertanda
  "otomatis" (`dpNilaiHitung`). No. & Tgl Packing List diisi di tab 1
  (Documents & General, sebaris dengan Invoice; baris pertama = Nama
  Shipper/Customer, Negara, No. Aju) -- BUKAN di Dokumen Lain: kode 217 dikeluarkan
  dari pilihan Dokumen Lain (`KODE_DOKUMEN_BERISIAN`), impor PDF PIB /
  PEB / Excel CEISA / CIPL mengisi kotaknya, dan 217 lama di Dokumen Lain
  dipindah ke kotak itu saat dimuat (`pindahkanPackingList`).
- **Tombol pena** di tab Barang (`features/data-pabean-barang.js`):
  editor satu barang seperti CEISA (‹ n/N › menyimpan barang yang
  ditinggalkan, Simpan / Tutup; Tutup dengan perubahan bertanya dulu di
  kaki dialog) -- tarif BM & PPh, metode nilai, perbedaan harga, VD
  (PIB); jenis ekspor, daerah asal, HE, tarif BK (PEB). Pungutan barang
  itu ikut tarif yang sedang diketik.
- **Kode CEISA** (`core/referensi-ceisa.js`, `REF_CEISA`): tabel
  Referensi CEISA 4.0 (kantor, dokumen, fasilitas, valuta, bank, daerah,
  kemasan, jenis impor/ekspor/prosedur, cara bayar, jenis transaksi, API,
  lokasi bayar, jaminan, kategori ekspor & konsolidator) dari
  dokumentasi PIA CEISA 4.0 (cermin: github.com/wisnubaldas/docs-api-ceisa),
  dilengkapi nama dari layar & cetakan CEISA. Disimpan sebagai KODE,
  tampil "kode - NAMA" (`dpNamaPilihan`); kode / nama / "kode - NAMA" /
  "NAMA (KODE)" dikenali (`dpKodePilihan`, kode angka "02" = "2"). Daftar
  panjang = kotak ketik bersaran (bisa dicari), yang pendek = pilihan.
  Kode di luar daftar tetap tersimpan apa adanya.
- **Nilai bawaan** (`dpBawaan`, `terapkanBawaan`): Import -- Kantor
  040300 (laut) / 050100 (udara), Jenis PIB 1, Jenis Impor 1, Cara Bayar
  1, valuta USD, Jenis Transaksi LAI, Importir / Pemilik Barang / NPWP
  Pemusatan = data perusahaan (`DP_PERUSAHAAN`), Jenis API Importir 1
  (API U), Afiliasi AFL bila pemasoknya Dynamic Design Co., selain itu
  TAH, Pengirim = Shipper. SHIPPER YANG DIKENAL (`DP_PEMASOK`,
  `dpPemasok`: nama dicocokkan tanpa huruf besar/kecil, spasi & tanda
  baca): alamat & negara Pengirim bawaan -- Dynamic Design Co., Ltd.
  (KR), Qingdao Jiasong Machinery Technology (CN), Qingdao Saehwa Mold
  (CN), Changyoung Tooling (KR); Penjual ikut. Shipper lain tanpa
  alamat / negara bawaan. Ganti shipper: bawaan shipper lama yang belum
  diubah ikut berganti, atau hilang bila shipper barunya tidak dikenal
  (`terapkanBawaan`). NEGARA & ALAMAT SHIPPER / BUYER di tab Documents &
  General (`#fNegaraPihak`, `#fAlamatPihak`; `isiPihakForm`) = Negara &
  Alamat Pengirim (Import) / Pembeli (Export) Data PIB/PEB -- satu isian,
  bisa diubah di kotak itu atau di tab Entitas; Negara kotak bersaran
  `#negaraList` seperti Negara Asal barang (kode / nama Indonesia /
  nama Inggris -> kode, nama negaranya redup di dalam kotak).
  Export laut / udara: kantor muat & ekspor, pelabuhan muat ekspor,
  jenis ekspor, kategori, cara dagang, cara bayar (+ keterangan)
  komoditas, barang kiriman, curah menurut moda; Eksportir & Pemilik =
  perusahaan, Jenis API Eksportir 2 (API P), Pembeli = Buyer. Bawaan
  hanya mengisi isian yang kosong: jadwal lama yang sudah menyimpan API
  lain tetap memakai nilainya. PASANGAN PIHAK (`DP_PIHAK_PASANGAN`):
  isian bersama pihak kedua = isian pihak pertama yang tersimpan /
  sedang diketik -- Import: Pemilik Barang = Importir, Penjual =
  Pengirim; Export: Pemilik Barang = Eksportir, Penerima = Pembeli (API,
  NIB, Status, Afiliasi tidak ikut). Diisikan saat form dibuka; isian
  yang masih sama dengan bawaan lama ikut berganti saat moda, Shipper /
  Buyer, atau isian pihak pertamanya berubah (kotaknya di layar ikut,
  `dpbSegarkanKotakPihak`), yang diubah sendiri tetap. Bawaan
  bersambung (Shipper -> Pengirim -> Penjual -> Afiliasi) diulang
  sampai tetap (`segarkanBawaanDataPabean`).
- **Pungutan per fasilitas** (`hitungPungutanFasilitas`, core/customs.js):
  per seri barang, tarif BM / PPh barang (kolom jadwal `tarif` lama hanya
  cadangan; 0 / kosong = 5%), PPN 11% dibulatkan ke bawah PER SERI lalu
  dijumlahkan (= NILAI BAYAR PPN BARANGTARIF & sheet PUNGUTAN draft
  CEISA; PPN tersimpan dengan cara lama -- dibulatkan dari jumlahnya --
  tetap dikenali otomatis, `initAutoDutyFlags`);
  fasilitas barang di Daftar Barang (SKB BM / Masterlist, SKB PPN, SKB
  PPh) memindahkan pungutannya ke kolom Dibebaskan dan BM yang
  dibebaskan tidak masuk Nilai Impor. Tepat sama dengan PIB sungguhan 17
  seri (BM, PPN, PPh per seri & total). Barang yang memakai COO (fasilitas
  tersimpan "E-COO", `barangPakaiCoo`) bertarif BM 0% -- aturan di dalam
  `hitungPungutanFasilitas`, jadi form, Data PIB, editor barang, ekspor
  Excel, dan Cek PIB/PEB satu suara; tarif isian / HS / bawaan tidak
  dipakai selama COO terpasang, tetapi juga tidak dihapus (kotak Tarif BM
  barang itu menampilkan 0 dan terkunci, `tarif-hs.js`; COO dilepas ->
  tarif tersimpannya kembali). SATU hitungan untuk dua tempat:
  Bea Masuk / PPN / PPH di tab Kepabeanan & Biaya = kolom Dibayar tab
  Pungutan (`recalcCustoms`, modal-fields.js); yang diketik sendiri di
  sana tampil apa adanya di kolom Dibayar (`pungutanManualForm`), BM
  manual dibagi ke seri yang tidak dibebaskan & jadi dasar PPN / PPh.
  Saat form dibuka, angka tersimpan yang sama dengan hitungan otomatis
  (per fasilitas, atau cara lama tanpa fasilitas, atau hitungan
  SEBELUM aturan COO -- `abaikanCoo` -- sehingga jadwal lama ber-BM 5%
  untuk barang ber-COO ikut jadi 0) tetap otomatis (`initAutoDutyFlags`,
  dijalankan SEBELUM tabel barang menghitung ulang); angka lain -- mis.
  dari PIB -- dianggap manual.
- **Pembaca** (`import/data-pabean-baca.js`): PDF PIB, PDF PEB, Excel
  CEISA -- semuanya menghasilkan kode. Yang tidak terbaca tidak diisi.
  Data per barang bertahan saat impor ulang (`pertahankanDataPabeanBarang`,
  apply-to-form.js).
- **Bulk Excel**: sheet "DATA PIB-PEB", satu baris per isian (NO, AJU,
  SERI BARANG, KELOMPOK, ISIAN, NILAI "kode - NAMA", KUNCI); diimpor balik
  per NO, bila tidak cocok per AJU.
- **Tanggal di WIB**: ExcelJS mengubah Date lewat UTC, SheetJS
  (`cellDates`) membuat Date lokal dengan galat detik -- tanggal ditulis
  sebagai tengah malam UTC dan Date dibaca dibulatkan ke menit
  (`excelValueToISODate`). Tanpa itu tanggal mundur sehari.
- **Cek PIB/PEB, ISIAN WAJIB** (`cekTerapkanWajib`, dijalankan
  `cekJalankan` sesudah semua baris tersusun): isian yang ditandai
  pengguna di PDF draft PIB & PEB (`CEK_WAJIB.PIB` / `.PEB`) WAJIB sama
  dengan jadwal -- beda, belum diisi di jadwal, atau tidak tercantum di
  draft = MISMATCH ("Isian wajib PIB: ..."). Isian lain yang ikut
  diperiksa hanya INFO walau berbeda ("Bukan isian wajib PIB, jadi hanya
  informasi."). PIB: Jenis PIB, Jenis Impor, Cara Pembayaran; Pengirim &
  Penjual (nama, alamat, negara), Importir (identitas, NITKU, nama, alamat,
  status, NIB), NPWP Pemusatan, Pemilik Barang (+ afiliasi); 9-19
  (moda, sarana & voyage, perkiraan tanggal tiba, pelabuhan muat /
  transit / tujuan, invoice, House & Master B/L-AWB, fasilitas); 21-23
  (valuta, NDPBM, incoterm & nilai), 27-30 (peti kemas, kemasan & merek,
  bruto, netto); pungutan 37-44 kolom Dibayar & Dibebaskan; seluruh dokumen
  lembar lanjutan; tiap barang: pos tarif, kode barang, uraian, merek,
  tipe, ukuran, spesifikasi lain, kondisi, negara asal, fasilitas (33),
  tarif BM & PPh (34), jumlah & satuan, netto, kemasan (35), nilai,
  metode & beda harga (36).
  PEB: jenis ekspor, kategori, cara dagang, cara bayar; Eksportir,
  Pemilik Barang, Pembeli & Penerima; 21-31 (moda, sarana & voyage,
  tanggal perkiraan ekspor, pelabuhan muat asal / muat ekspor / tujuan,
  negara tujuan, invoice, packing list, B/L-AWB); 35-38 (incoterm, bank
  devisa, valuta, nilai FOB), 42-46 (peti kemas, kemasan & merek, bruto,
  netto), 55 NDPBM; tiap barang: pos tarif, kode barang, uraian, merek,
  tipe, ukuran, spesifikasi, jenis ekspor, perizinan & No. Urut (49), HE
  & tarif BK (50), jumlah & satuan, netto, kemasan, negara & daerah asal,
  nilai. Kolom barang berlaku untuk SEMUA
  barang. Kunci isian per baris: `cekKunciKanon` ("dp:x" -> "x",
  "barang:n:k" / "Item n Kolom" -> "barang.k", baris mesin menurut nama
  isiannya). Tetap INFO walau wajib: kosong di kedua sisi, `tetapInfo`
  (kurs valutanya tidak ada, draft tanpa sheet PUNGUTAN / tanpa
  kolomnya), HS menurut Database HS Code (`hs_ref`), dan isian yang
  tidak dicetak CIPL. Tidak diubah: urutan Seri Barang, barang yang tidak
  ada, jumlah baris barang, volume, No. Aju & No. Daftar (`infoSaja`).
- **Cek PIB/PEB**: Data PIB/PEB jadwal (tersimpan + nilai bawaan,
  `dpEfektif`) dibandingkan isian yang sama di draft
  (`cekBarisDataPabean`, per barang `cekBarisDataPabeanBarang`); isian
  kosong di jadwal / tidak ada di draft INFO, alamat yang ditulis lain
  INFO -- lalu isian wajib menjadikannya MISMATCH. Alamat sama
  (`cekSamaAlamat`) bila yang satu memuat yang lain, atau kata-katanya
  sama sesudah JALAN = JL, NOMOR = NO, label wilayah (DESA, KELURAHAN,
  KEC., KAB., PROVINSI) diabaikan & 0 di depan nomor dibuang ("NO. 01" =
  "NO.1"). PEB: pembanding Eksportir = data perusahaan seperti TERCETAK
  di PEB CEISA (`DP_PERUSAHAAN.peb`, alamat pendek tanpa kode pos karena
  batas huruf PEB); Pemilik Barang sama dengan Eksportir KECUALI Third
  Party Invoice (`cekPebPihakKetiga`: pembeli ≠ penerima di Data PEB
  jadwal, lalu Skema Invoice customernya -- `invSumberCustomer` --
  lalu Seller ≠ Shipper di CIPL) -- Pemilik Barang hanya dari Data PEB
  jadwal. Packing List yang tidak dicatat di Data PIB/PEB = nomor &
  tanggal invoice jadwal (satu invoice; Packing List CIPL tetap
  didahulukan). Tarif BM / PPh barang yang kosong di jadwal tampil
  dengan tarif yang dipakai hitungan jadwal ("5 (bawaan)", PPh 2,5);
  tarif (kolom 34) isian wajib, jadi beda dengan draft = MISMATCH
  (catatannya menyebut bawaan & meminta tarif barang itu diisi di
  jadwal), dan BM draft yang lebih rendah menyebut dokumen tarif
  preferensinya
  (`cekPreferensiTarifDraft`: BARANGDOKUMEN -> DOKUMEN ber-KODE
  FASILITAS "PREFERENSI TARIF ...", mis. 55 AKFTA). Barang ber-COO:
  Tarif BM jadwalnya 0% (aturan COO), apa pun tarif lama yang
  tersimpan; draft yang masih memungut BM = MISMATCH (tarif & Pungutan
  BM).
  Pungutan (`cekBarisRupiah`, hanya PIB): BM, PPN, PPh & TOTAL, kolom
  Dibayar & Dibebaskan. Dibayar TIDAK dihitung ulang: isian jadwal apa
  adanya (`s.bm`, `s.ppn`, `s.pph`, Bea & Pajak Impor; TOTAL =
  jumlahnya). Dibebaskan = kolom Dibebaskan tab Pungutan Data PIB jadwal
  (`cekPungutanJadwal`: `dpNilaiHitung`, angka Dibayar tersimpan yang
  berbeda dari hitungan otomatis diperlakukan seperti diketik sendiri).
  Draft: sheet PUNGUTAN, TOTAL = semua jenis pungutannya (BMT / Cukai /
  PPnBM ikut, disebut di catatan). Selisih <= Rp 1 = MATCH. Nilai Pabean
  (Rp) dan kolom Ditanggung / Ditunda / Tidak Dipungut / Telah Dilunasi
  tidak diperiksa. BM, PPN & PPh 0 semua di jadwal = belum diisi ->
  MISMATCH "Belum diisi"; tanpa sheet PUNGUTAN -> satu baris INFO.
  Selisih BM menyebut jumlah barang ber-COO dan barang yang Tarif BM-nya
  belum diisi (bawaan); selisih Dibebaskan menyebut jumlah barang yang
  berfasilitasnya. Kemasan tiap barang (`cekBarisKemasanBarang`: Kemasan
  & Jenis Kemasan barang jadwal vs JUMLAH / KODE KEMASAN sheet BARANG;
  0 di kedua sisi tanpa baris) dan nilai transaksi (`cekBarisNilaiTotal`:
  PIB NILAI INCOTERM = jumlah nilai barang jadwal; PEB FOB = nilai barang
  dikurangi freight & asuransi yang termasuk incoterm) ikut diperiksa.
- **Cek PIB/PEB, harga tiap barang** (baris `Item N Amount / FOB|CIF`):
  nilai barang jadwal (jumlah x harga satuan) dibandingkan dengan kolom
  FOB atau CIF sheet BARANG draft yang TERISI (angka > 0; draft PEB
  mengisi FOB dan membiarkan CIF 0, draft PIB mengisi CIF dan membiarkan
  FOB kosong) -- bukan kolom yang "seharusnya" menurut incoterm.
  Satu aturan di mesin (`EximEngine.declaredItemValues`,
  `itemAmountRow`, `amountsAgree`) untuk dua jalur: tanpa CIPL
  (`cekBarisHargaBarang`, jadwal vs draft) dan dengan CIPL (`runCheck`;
  nilai barang jadwal menggantikan nilai CIPL). Satu kolom terisi -> itu;
  keduanya terisi -> yang searah `hint` didahulukan (PIB: terms FOB =
  FOB, selain itu CIF -- sama dengan harga satuan impor draft ke jadwal;
  PEB: FOB/FCA/EXW/FAS = FOB, selain itu CIF -- `cekBasisHarga`) dan yang
  lain tetap diterima bila itulah yang sama; draft PEB ber-incoterm CIF
  yang hanya mengisi FOB: CIF turunan (FOB + Freight + Asuransi dibagi
  rata, `cif_derived`) dicoba lebih dulu, FOB apa adanya juga diterima
  (jadwal yang diisi dari draft PEB-nya sendiri berharga FOB). Harga
  satuan disimpan 4 desimal, jadi jumlah x harga boleh meleset dari nilai
  draft hanya karena pembulatan itu (harga satuan = nilai draft / jumlah
  dibulatkan 4 desimal). Jadwal belum berharga dan draft tanpa nilai =
  INFO; salah satunya kosong = MISMATCH dengan catatan sebabnya. Catatan
  baris mengikuti bahasa tampilan lewat `extra.catatanNilai`
  (`cekCatatanNilai`); mesin sendiri hanya punya kalimat Indonesia.
- **Cetak draft** (`features/cek-cetak.js`, tombol "Cetak draft" di Cek
  PIB/PEB): draft CEISA digambar sama persis dengan PDF PIB / PEB (SVG A4
  berkoordinat PDF asli, templat `features/cek-cetak-templat.js`),
  bertanda DRAFT; isian MISMATCH -- termasuk isian Data PIB/PEB (slot
  `dp:` / `barang:n:isian`) -- distabilo oranye bernomor dan dirinci di
  Lembar Koreksi. Tabel pungutan dari sheet PUNGUTAN draft.

## CIPL: satu sumber untuk cetak & Excel

`features/cipl-tata.js` menyusun lembar CETAK sebagai kisi (kolom mm,
baris pt, sel gabungan, garis per sisi) lalu menggambarnya dengan
`ttHtml`. Pemotongan baris & pengecilan huruf dihitung di sini dari metrik
Arial / Times, bukan oleh peramban. Dynamic Design: CI, PL & SI
(`cipl-print.js`); Kumho (`cipl-vn-print.js`) memakai penyusun yang sama
(`ciplTataFormal`). Nomor di kotak Document reference (No. Invoice &
Packing List, `ciplNoTanggal`) SELALU satu baris: hurufnya dikecilkan
seperlunya (`ttUkuranPas`, paling kecil `CIPL_UKURAN_MIN_PT`), tidak
dibungkus.

Excel (`cipl-excel.js`) = LEMBAR KERJA, bukan salinan kisi cetakan.
`ciplBukuKerja` memanggil `ciplDaftarTata` -- fungsi yang sama dengan
Print -- dan membaca spek yang disimpan modelnya (`T.spek` dari
`ciplTataFormal`: kartu dengan datanya `teks` / `ref`, rincian dengan
`{ iso }` untuk tanggal, tabel dengan `kali` untuk rumus Amount; `T.si`
= `ciplSiData`, termasuk `angka`). Isi, urutan & angka Excel karena itu
sama dengan cetakan; data tambahan itu tidak dibaca cetakan.

- Kolom = kolom tabel barang: CI & PL `NO` (Kumho `MARKS & NO. PKGS`) |
  `GOODS DESCRIPTION` | `QTY` | `UNIT` | `UNIT PRICE`/`NET WT.` |
  `AMOUNT`/`GROSS WT.`, lebar sebanding kisi cetakan. Kotak atas & bawah
  menempati kolom yang sama (kiri dua kolom pertama, kanan sisanya);
  rincian pengiriman 4 baris x 2 kotak, urutan baca = cetakan. SI:
  penanda | label | : | isi.
- Satu barang = satu baris tanpa sel gabungan; deskripsi wrap di selnya,
  angka tetap angka dengan format sama dengan teks cetakan
  (uang `"USD "#,##0.00` berjarak sekolom, `#,##0" KG"`), Amount = rumus Qty x Unit Price,
  TOTAL = `SUM(<kepala>:INDEX(<kolom>,ROW()-1))` -- baris yang disisipkan
  / dihapus di antara kepala & TOTAL ikut terhitung; belang baris lewat
  format bersyarat. Tanggal = sel tanggal (`[$-409]d mmm yyyy`). HS Code
  angka murni = sel angka.
- Sel gabungan hanya untuk teks lintas kolom (judul, kotak pihak, label &
  isi rincian, TOTAL, tanda tangan); jumlahnya tetap, tidak bertambah
  dengan banyaknya barang. Kotak lebih tinggi dari 400 pt dipecah
  beberapa baris (batas Excel 409 pt per baris).
- Tahan AutoFit: kolom sesudah dokumen (spasi tak-putus putih seukuran
  tinggi tiap baris bergabung) & satu baris sesudah dokumen (spasi
  tak-putus selebar tiap kolom), keduanya di luar area cetak. Baris
  barang tanpa pengancar -- AutoFit mengikuti deskripsi.
- Baris barang (cetak & Excel): SEMUA sama tinggi -- setinggi barang yang
  namanya paling banyak baris, teks pendek di tengah barisnya (tegak);
  kepala tabel & semua kolom rata tengah. Uang
  CI (UNIT PRICE & AMOUNT; `angka.uang`) RAPI SEKOLOM (`ciplRapikanUang`):
  angka barang sekolom selebar yang terlebar -- "USD" sejajar di kiri,
  digit sejajar di kanan, blok rapat di tengah kolom segaris dengan
  kepalanya; angka bulat di kolom bersen diberi ".00" tak terlihat. Angka
  TOTAL (8,5 pt tebal, seukuran uang barang) rata kanan pada tepi kanan
  blok itu -- digitnya segaris, "USD"-nya menempel. Cetak: baris `sebar`
  selebar blok (ddSelAngka, cipl-tata.js); Excel: rata tengah dengan format
  berjarak per angka, mis. `"USD "_0#,##0` (`_0` / `_,` = digit / koma yang
  kurang, `_._0_0` = ".00"; TOTAL: jarak kelebihannya di belakang).
- Cetak: A4 tegak, 1 halaman lebar, rata tengah, margin `CIPL_XL_MARGIN`,
  kepala tabel barang diulang tiap halaman (`printTitlesRow`). Tinggi
  (`ciplXlUkuranHalaman`): muat satu halaman -> tinggi otomatis; sedikit
  lebih (muat dengan skala >= `CIPL_XL_SKALA_MIN` 80%) -> `fitToHeight` 1,
  satu halaman seperti cetakannya; lebih panjang -> tinggi otomatis, dan
  bila bagian sesudah TOTAL (Packing details & tanda tangan) akan terbelah
  halaman (`ciplXlJagaBagianAkhir`, simulasi A4) pemisah halaman dipasang
  sesudah TOTAL.
- `ttExcel` (replika kisi) tetap ada; dipakai `ciplXlLembar` hanya untuk
  model tanpa spek. CI Kumho tanpa jenis kemasan ("Other references"
  saja) -- WOODEN PACKING di Packing details PL.

## Berat per box & name plate (semua invoice; asalnya CIPL Kumho)

Halaman `#/nameplate/<id nomor invoice>` (`views/name-plate-view.js`;
hitungan, cetak & Excel di `features/name-plate.js`) dibuka dari tombol
label (`bi-tags`, `[data-name-plate]`) di riwayat invoice -- sejak 18 Des
2026 SEMUA invoice yang bisa dicetak (`npBolehDibuat` = `ciplBolehCetak`;
dulu hanya profil `namePlate: true`, Kumho). Cetak CIPL menyisipkan Name
Plate (halaman A3 bernama `@page np`) & Name Plate 2 di antara PL dan SI
bila datanya terisi (`ciplCetakDokumen`, cipl-print.js); saklar & warna di
"Pengaturan Cetak CIPL" form invoice (`features/cipl-atur.js`). Sub-halaman Nomor
Dokumen: `HALAMAN_INDUK` (form-router.js) membuatnya ikut izin
(`bolehBuka`, session.js) & tanda menu induknya -- Marketing & Finance
boleh melihat & mencetak, mengisi & Simpan khusus EXIM.

- TABEL = tabel bantu buku kerja CIPL Kumho, satu baris per barang (box):
  Carton No. (= Marks CI/PL, `ciplVnMarks`), Pattern / Size / Mold No
  (kolom barang CEISA: Tipe / Ukuran / Spesifikasi Lain; barang lama
  diurai dari Uraian lewat ukuran ban, `npIdentitas`), lalu isian Tread,
  Side, B/R, BOX & tanggal selesai produksi. N/W = Tread + Side + B/R,
  GW = N/W + BOX (rumus lembar aslinya). Isian boleh penjumlahan
  (`126+127`, `=16.73+16.32+...`; `npAngka` -> `hitungRumus`, bukan
  eval; koma desimal Excel Indonesia "132,49" terbaca). Isian kosong = 0,
  tapi baris tanpa Tread, Side & B/R sama sekali BELUM punya berat.
- PACKING LIST KUMHO DIBULATKAN PER BARANG (profil `beratPlBulat`,
  `npBeratPl`, dipakai `ciplVnTata`): Net/Gross Wt. = `ROUND(berat per
  set x Qty, 0)` dari tabel ini (baris yang belum berisi berat:
  Netto/Bruto jadwal, juga dibulatkan) dan TOTAL = jumlah angka bulat
  itu -- persis `=ROUND(U32*F32,0)` & `=SUM(H32:H55)` buku kerja aslinya,
  bukan total mentah yang dibulatkan (DDI - CRBM - XI - 073: baris bulat
  menjumlah 4,687 KG, total mentah 4,686.39). Cetak & Excel PL ikut.
- MENGISI CEPAT: tempel blok sel dari Excel ke kotak mana pun
  (`npTerapkanTempelan`). Dengan baris judul (Carton No., Pattern, Size,
  Mold No, Tread, Side, B/R, BOX, N/W, GW, FINISHED DATE OF PRODUCTION --
  dikenali tanpa spasi & tanda baca) atau tabel lengkap 11 kolom
  berawalan Carton No.: tiap baris dicocokkan lewat Carton No., lalu
  Pattern + Size + Mold No, baru urutan; N/W & GW tempelan jadi pemeriksa
  (beda = disebut). Tanpa judul: mulai kotak yang dipilih, ke kanan &
  ke bawah. Tombol samakan di judul BOX & tanggal = baris 1 ke semua
  baris (yang sudah berisi lain ditanya dulu). Enter = baris berikutnya.
- UPLOAD (menu di kepala tabel yang bentuknya sama dengan Upload Pengajuan
  Dana, atau berkasnya diseret ke panel tabel; khusus EXIM): **Laporan
  Berat** (PDF / foto) atau **Excel** -- `npUnggah` memilah berkasnya, isian
  yang sudah diketik & akan berubah ditanyakan dulu (`npPakaiIsian`).
- LAPORAN BERAT: form "Data Berat Mold" tulisan tangan dibaca, dicocokkan ke
  box-nya, direview, baru diterapkan -- lihat "Laporan berat mold" di bawah.
- EXCEL: buku kerja dibaca ExcelJS (`ensureExcelJS`),
  SEMUA lembar disapu mencari baris judul yang dikenali `npPetaJudul` DAN
  berkolom berat (Tread / Side / B/R / BOX) -- di CIPL Kumho tabel M31:W45
  lembar PL, bukan judul tabel PL di atasnya (Marks & No. PKGS ... Net Wt.,
  Gross Wt.); kandidat terbanyak judulnya menang (`npXlTabelBerat`).
  Baris di bawahnya diambil sampai baris kosong pertama lalu diisikan lewat
  `npTerapkanTempelan` (cocok lewat Carton No. dst.). Isi sel (`npXlTeks`):
  hasil rumus yang tersimpan (Carton No. dkk. = rumus ke lembar CI);
  kotak berat berisi PENJUMLAHAN POLOS (`=16.73+16.32+...`, `=126+127`)
  dibawa sebagai rumusnya, rumus lain = hasilnya; tanggal Excel, nomor
  seri tanggal & teks "2026.11.23" terbaca; galat = kosong. Hasilnya
  "14 baris terisi dari <berkas> (lembar PL). Periksa lalu Simpan."
  (`npLaporIsi`, bersama tempel) -- tidak langsung tersimpan.
- TAMPILAN: judul halaman = nomor invoice, diperkecil (`clamp`) supaya
  satu baris di ponsel; sub judul = tujuan halaman + keterangan berikon
  (customer, tanggal invoice, kapal, ETD -- tanpa titik pemisah yang
  menggantung). Kepala panel tabel: Upload + tombol `?` yang
  membuka pop-up CARA KERJA (`#npPanduanModal`, 5 langkah dua bahasa,
  pintasan papan ketik) -- pengganti kalimat petunjuk panjang. Tabel:
  judul & isi RATA TENGAH semua. Wadah < 1080px: tiap box jadi KARTU
  yang letak isiannya ditentukan nama area (`np-a-<kolom>` di tiap sel,
  `grid-template-areas`) -- < 560px enam lajur (Carton No. / Pattern,
  Size, Mold / Tread / Side, B/R, BOX / Tanggal / N/W, GW, PL), 560-1079px
  dua belas lajur tiga baris; di atas kartu deret "Samakan baris 1 ke
  semua: BOX, Tanggal produksi" (judul kolom tidak tampil di kartu). Lebar
  kolom hanya untuk bentuk tabel (Tread 220px bila wadah ≥ 1280px).
- SIMPAN: payload nomor invoice `namePlate` = `{ baris: [{ nama, marks,
  tread, side, br, box, tanggal }], material, edisi, sisi }` -- tanpa
  kolom database baru, ditulis di atas payload TERBARU (`dnPayloadTerbaru`).
  Baris dicocokkan ke barang lewat namanya (`npCocokkan`): urutan barang
  jadwal yang berubah tidak menukar berat. Isian di luar form ini ikut
  dibawa saat isian invoice diubah (`DN_FIELD_LUAR_FORM`, docnum-view.js).
  Lalu Netto & Bruto barang jadwal tertaut disamakan dengan angka PL
  (`npSelaraskanJadwal`): barang dibaca ulang dari database, harus masih
  barang yang sama, hanya netto & bruto yang berbeda yang di-UPDATE per
  barang; database yang tidak mengembalikan barisnya -> seluruh barang
  ditulis ulang lewat `gantiBarang`. Gagal di langkah ini = peringatan
  saja: PL tetap membaca tabel ini.
- NAME PLATE (`npDokumenHtml`, kotak cetak aplikasi): isi = lembar NAME
  PLATE aslinya -- MODEL NAME (Pattern), PART NAME, MATERIAL (bawaan
  AC7A, SS400), MAKER | DATE(Y/M/D) `yyyy.mm.dd`, WEIGHT (N/W per set,
  dibulatkan), EDITION/CAV (bawaan 1/1), TYPE (Size); label biasa + nilai
  tebal, satu ukuran huruf untuk semua plate (paling besar 13 pt,
  dikecilkan supaya satu baris, `npUkuranHuruf`). Di kanannya kotak
  Carton No. + copy ke berapa. JUMLAH = box x `sisi` (bawaan 4: satu tiap
  sisi box; box per barang = aturan "N PACKAGES" PL, `npJumlahBox`),
  berurutan per box, 5 per lembar A3 TEGAK (`NP_PER_HALAMAN`, 12 Des 2026;
  sebelumnya A3 mendatar satu box per lembar, lalu A4 8 per lembar). Yang
  dicetak = isian yang sedang tampil, sudah disimpan atau belum.
- EXCEL: unduhan CIPL Kumho menambah lembar `NAME PLATE` (`npXlLembar`)
  begitu tabelnya pernah diisi -- kolom A/B plate, D Carton No., pemisah
  halaman tiap 8 plate.
- Realtime: nomor diubah pengguna lain -> tanpa ketikan langsung versi
  terbaru, dengan ketikan diberi tahu + "Muat versi terbaru"
  (`npNomorBerubah`); barang jadwal berubah -> tabel disusun ulang,
  ketikan ikut barangnya (`npJadwalBerubah`). Isian belum disimpan tetap
  ada selama aplikasi terbuka. Pop-up Detail invoice menampilkan
  ringkasannya (`npRingkasPayload`). Uji: `qa/name-plate-test.js`.

### Laporan berat mold (Upload -> Laporan Berat)

Laporan "Data Berat Mold" (CF-703-44) ditulis tangan di produksi, satu lembar
satu mold, dan totalnya dihitung tangan. Alurnya: berkas -> tiap halaman dibaca
-> review satu per satu di jendela yang bentuknya form laporan itu sendiri ->
Terapkan ke Tabel -> Simpan seperti biasa. Semua berjalan di peramban:
laporannya "Classified as Confidential", jadi tidak dikirim ke layanan mana pun.

- MODUL: diunduh saat menunya dipakai (`MODUL_LAPORAN`, core/modul.js) + gaya
  css/laporan-berat.css. Pembacanya Web Worker (`import/laporan-pekerja.js`, dua
  sekaligus bila prosesornya cukup); laporan pertama bisa direview selagi
  sisanya dibaca. Tanpa Worker: berkas yang sama di utas halaman. Sekali upload
  paling banyak `LBR_MAKS_HALAMAN` halaman; review yang belum diterapkan tidak
  tergantikan upload baru tanpa ditanya (`lbrDariBerkas`).
- MENCARI FORM (`import/laporan-berat.js`): letak kotaknya tetap, jadi yang
  dibaca kotak demi kotak, bukan "teks di halaman". Bingkai = komponen tinta
  terbesar -> homografi dari empat sudutnya -> dipaskan ke semua garis form
  (`LB_GARIS_*`, `lbPaskan`). Empat arah dicoba; yang garisnya tidak pas
  (`LB_SKOR_MIN`) = bukan form ini, dilewati & disebut.
- TULISAN YANG MELUBER: Pattern / Size / Mold dibaca sampai ke bagian kotak label
  yang tidak bercetak (`LB_LUBER`; "225/55R18 96V" sering melewati garisnya), dan
  angka di kanan Total TREAD ikut bila menyambung tulisannya (`lbSambungan`;
  "151.97" ikut utuh, "kg" yang terpisah tidak).
- MEMBACA TULISAN TANGAN (`import/tulis-tangan.js`): kotak dipotong tanpa garisnya,
  dijadikan baris 32 piksel, dibaca jaringan saraf konvolusi + CTC (±429 ribu
  bobot int8, `tulis-tangan-bobot.js`) tiga kali dengan ukuran sedikit berbeda.
  Dilatih dari ±230 ribu contoh angka & huruf tulisan tangan domain publik
  (EMNIST / NIST, kensanata/numbers CC0) yang disusun menjadi baris seperti di
  form, ditambah goresan dari 10 halaman laporan nyata. Hitungannya WebAssembly
  SIMD 2 KB (`TT_INTI`, sumbernya tulis-tangan-inti.c) dengan padanan JavaScript.
- MEMILIH ANGKA (`features/laporan-berat-nilai.js`, `lbrPilihIsi`): tiap kotak
  punya beberapa bacaan beserta peluangnya. Hitungan laporannya MEMBENARKAN bacaan
  (8 sektor = totalnya -> pasti benar semua) dan memilih di antara bacaan yang
  setara, tetapi TIDAK PERNAH mengganti angka yang jelas: total yang tidak cocok
  adalah kesalahan laporannya. Yang meragukan bertanda biru beserta bacaan lain
  yang membuat jumlahnya cocok (totalnya, bagiannya, atau keduanya). Ambangnya
  tiga: 0,4 bila hitungannya membenarkan, 0,9 biasanya, 0,97 di kelompok yang
  totalnya tidak cocok.
- AKURASI (26 Des 2026): 10 laporan nyata 250 dari 250 angka; tiga salinan yang
  dirusak (foto miring berbayang, fotokopi, JPEG 130 dpi) 375 dari 375. Tulisan
  acak yang tidak pernah dilatihkan (64 laporan rekaan, 2.200 angka) 98,6% benar,
  sisanya semua bertanda biru.
- BOX: Pattern + Size + No. Mold tidak ditebak, melainkan diukur kecocokannya
  dengan tiap box invoice (`lbSkorBox`, `lbrPilihBox`). Tulisan sesudah Size &
  sebelum No. Mold boleh apa saja -- load index "96V" / "98Y" yang ikut ditulis di
  laporan tidak ada di aplikasi. Kurang pasti (`lbrBoxPasti`) = tetap dipilihkan
  tetapi diminta dicek; tidak ada yang cukup cocok = dipilih sendiri; box yang
  dipakai dua laporan menahan Setuju.
- TOTAL (`lbrPeriksaTotal`): TREAD, SIDE, beadring, total tanpa tambahan, total
  tambahan & Berat total mold dihitung ulang tiap ketikan. Yang salah distabilo
  jingga dengan angka yang benar di sebelahnya. Total TREAD, SIDE & mold yang tidak
  diisi ikut dikoreksi (`LBR_WAJIB`); total lain yang dicoret bukan kesalahan.
- FORM (`features/laporan-berat-form.js`): SVG dari ukuran yang sama dengan yang
  dipakai membaca, jadi rupanya sama dengan kertasnya; kepala form & Pattern / Size
  / No. Mold / No. Order = potongan tulisan aslinya. Satu fungsi (`lbfHtml`) untuk
  jendela review & **Cetak Koreksi** (`lbfCetakHtml`, A4, satu laporan satu lembar,
  lewat kotak cetak aplikasi -> bisa disimpan PDF).
- TERAPKAN (`lbrIsianBox`): Tread = `9.45+9.44+...`, Side = `69+85`, B/R = beadring
  terpasang + tambahan, BOX = box + claddle + box tambahan -- GW-nya sama dengan
  "Berat total mold". Rinciannya yang masuk, jadi total yang salah tidak terbawa.
- FORM BERUBAH (revisi baru)? Ukur ulang `LB_GARIS_*` & `LB_KOTAK` pada 200 dpi dan
  `LBF_TEKS`; tidak perlu melatih ulang pembacanya. Uji: `qa/laporan-berat-test.js`
  (dua laporan rekaan di qa/contoh/).

## Desain Peta Laut (`css/peta-laut.css`, `ui/judul-kata.js`)

Lapisan tampilan terbaru, di atas konsep Lajur (desain.css) dan sebelum
lebar-isian.css. Tidak ada deklarasi ganda: selektor yang ditimpa di sini
dihapus dari lapisan lama (uji "CSS: tidak ada deklarasi yang pasti
tertimpa"); pembersihan itu dibuktikan netral dengan membandingkan gaya
terhitung seluruh elemen sebelum/sesudah (Jadwal, No. Dokumen, Cek PIB/PEB,
Ringkasan, Masterlist; terang, gelap, ponsel).

- **Warna**: navy EXIM `--pl-navy` (#0B1D33, logo & navy lama), kabut
  #EBF0EE, garis #D3DDDA, biru `--pl-biru` = jalan sesuai jadwal, merah =
  delay, hijau = tiba, pasir/kuningan untuk penanda "hari ini". Tanpa
  merah muda. Mode gelap di `@media screen { :root[data-tema="gelap"] }`.
- **Huruf**: Archivo (variabel, lebar 62-125) untuk antarmuka & judul
  melebar; Barlow Condensed untuk tanda merek. Scrollbar tidak pernah
  tampil (gulir tetap jalan) -- daftar wadahnya di css/base.css, termasuk
  deret tab yang digeser mendatar (`.dpb-tabs` Data PIB, `.status-tab`,
  `.dr-langkah`), yang juga `overflow-y: hidden` (tidak pernah menggulir
  tegak). Pengecualian sengaja: tabel barang (`.item-table-wrap`) -- batang
  gulir tipisnya tanda ada kolom di kanan. Riwayat Nomor Dokumen tidak pernah
  digeser: barisnya dua tingkat (lihat "Riwayat Nomor Dokumen").
  Garis dasar deret tab Data PIB = bayangan di dalam kotak (bukan border +
  tab bermargin -1px yang menonjol 1px dan memunculkan batang gulir tegak).
- **Bagian**: A dasar & token, B rangka & sidebar, C kepala halaman,
  D panel, E kontrol, F menu bawah ponsel (`.nav-bawah`: Ringkasan,
  Jadwal, Nomor, Cek PIB, Lainnya) + tombol kembali ke atas di atasnya,
  G papan Jadwal, H gerak, I Nomor Dokumen, J Cek PIB/PEB, K halaman lain.
- **Papan Jadwal** (render/cards.js, render/list.js): satu baris ringkas
  per kiriman -- PEMASOK (Import) / PEMBELI (Export) PALING ATAS, disorot
  oranye logo Dynamic Design Indonesia (`--pl-oranye` #F05020 untuk ikon,
  `--pl-pemasok` #C2470F untuk teks, 5 : 1; gelap #FF8A5C / #FF9A70), lalu
  nama barang (dua pertama + "+N Lainnya") HANYA selama baris tertutup,
  nomor invoice & tanda; kepala kolomnya "Supplier & Barang" / "Pembeli &
  Barang" (`ML().kolomPapan`). Lalu rute (batang kemajuan: merah delay,
  biru sesuai jadwal, hijau tiba; `--maju` / `--maju-n` digeser lewat
  transform), ETD, ETA, Est. Delivery / Actual, dokumen, status, tombol
  (Lihat, Ubah, Salin, Hapus) & panah buka di kanan kapsul. Rincian terbuka di
  bawahnya (`.papan-rincian`, grid 0fr -> 1fr) dan MENGALIR seperti kartu
  sebelum papan (`papanBarisHtml`): kepala (No. dokumen, No. Aju,
  peringatan), perjalanan (judul
  keadaan, jalur selebar baris, ETD / ETA / Est. Delivery), rincian
  (Rute, Forwarder, ...) dengan kolom NAMA BARANG di kanan
  (`namaBarangInfoHtml`: empat nama tanpa kembar + tombol "+N Lainnya"
  yang membuka Lihat Detail -- selama dibuka nama barang tidak tampil di
  sel pertama), lencana, progres dokumen mendatar, Kronologi; dipisah
  garis tipis utuh. SELAMA DIBUKA baris ringkasnya tinggal pemasok &
  invoice, status, pensil & tutup: rute, ETD, ETA, Est. Delivery &
  Dokumen disembunyikan (semuanya ada di rincian) dan kisinya jadi tiga
  kolom -- nama pemasok sebaris mengisi sisa baris, pil status rapat di
  samping pensil (ponsel: status di atas tombolnya, nama boleh dua
  baris). Selama ADA baris yang dibuka, kepala kolom (Supplier & Barang
  ... Status) disembunyikan -- baris itu tidak memakai kolom-kolomnya;
  semua tertutup -> kepalanya kembali (`papanSegarkanKepala`, cards.js,
  dipanggil sesudah render & tiap buka/tutup; `.papan.ada-buka`); balok Dokumen pindah
  ke kepala "Progres Dokumen" di samping stepper-nya (`docStepHtml(s,
  { bilah: true })`, `docBalok`: balok + x / y + "Lengkap" / "Berikutnya:
  ..."; viewer & kurir tanpa PIB: kepalanya saja, `.docsteps--baca`). Kolom menyesuaikan lebar papan (`container: papan`:
  > 1060 delapan kolom, <= 1060 dokumen di bawah nama & nama barang di
  bawah rincian, <= 760 kartu bertumpuk). Tab status berurutan Semua /
  Berjalan (Process + Delay -- tetap yang terpilih bawaannya) / Delay /
  Arrived dengan penanda yang menggeser
  (features/quick-filters.js; ponsel 360px ke atas: keempatnya muat
  sebaris, berbagi lebar) -- tanpa tab Process (sudah termuat di
  Berjalan; Process saja tetap lewat Cari Cepat / `#filterStatus`);
  dikelompokkan per tanggal Est. Delivery. SAKELAR BUKU (Export dulu,
  Import di kanan -- juga di Ringkasan): papan >= 1.120px -> dipindah
  dari samping judul ke bilah papan, di TENGAH antara tab status &
  rentang tanggal (`aturSakelarBukuPapan`, ResizeObserver #papan,
  render/list.js; `.ada-sakelar` margin auto, peta-laut.css); lebih
  sempit -> kembali tepat sesudah judul. Satu elemen yang dipindah,
  bukan dua salinan.
  Ponsel: bilah alat sebaris (kalender ikon, basis, ⋯), Tambah mengambang.
- **Nomor Dokumen** (views/docnum-view.js): [Ajukan | Riwayat] di
  kepala; menu jenis (kartu, `#docNumTabs`); form di kiri, REL di kanan yang menempel --
  tiket navy Nomor Berikutnya (`dnRelSalin`, pindah baris hanya di
  `<wbr>` sesudah "/"), Terbitkan selebar tiket, lalu Kosongkan Form &
  gerigi Pengaturan Nomor sebaris (gerigi PALING KANAN, ikon saja --
  12 Des 2026, dulu tombol berteks di kepala halaman), hasil terbit,
  Terakhir Terbit (`dnRelTerakhirGambar`). Tablet & ponsel (< 992px,
  tiket mendatar): tiket menempel di atas menu bawah, satu baris nomor |
  Terbitkan | Kosongkan | gerigi; ponsel: "Terbitkan" saja (kata Nomor
  `.dn-terbit-sebut` disembunyikan), tanpa Kosongkan. Tab sub-jenis
  riwayat tidak pernah terlipat dua baris: digeser mendatar di semua
  lebar (docnum.css).
- **Lihat Detail** (views/detail-view.js, css/panel.css): POP-UP di
  tengah layar (dulu panel geser dari kanan), tinggi TETAP
  `min(900px, 100dvh - 48px)` supaya pindah pengiriman tidak membuat
  kotak & tombolnya melompat. Kepala: pihak (sorotan oranye seperti di
  papan), baris kedua rute (kota) · kapal · invoice (`detailSubJudul`),
  posisi "3 / 9", ‹ › & tutup. Isi (`buildDetailHtml`): PITA atas -- buku,
  status, nomor dokumen pabean + petak ETD / ETA / Est. Delivery
  (Stuffing) / Dokumen ("Dari 9 Nov" bila pernah diubah, merah bila
  dimundurkan); lalu KARTU bagian (`.dv-kartu`, wadah kueri `detail-isi`):
  Daftar Barang, Dokumen & Umum | Transportasi & Rute berdampingan,
  Prediksi, Pabean (Incoterm, Bea & Pajak, Dokumen Pelengkap), Kronologi,
  Biaya Kiriman selebar isi (daftar label-nilai dua lajur). ← → pindah
  pengiriman (isi bergeser masuk dari arah tombolnya, `dv-masuk-kanan` /
  `dv-masuk-kiri`), Esc tutup, Tab berputar di dalam pop-up. Ponsel:
  hampir selayar (tepi 8px), nama pihak boleh dua baris.
- **Mode gelap -- yang nyaru** (bagian F peta-laut.css, diaudit kontras
  per halaman, menu & pop-up; teks < 4,5 : 1, ikon < 3 : 1, penanda
  keadaan yang tidak terlihat): isian navy pekat (`--d-900`) lenyap di
  kanvas navy -- halaman aktif paginasi, Auto/Manual, pil jenis Cek PIB,
  tag Lapis prediksi & tooltip jadi terang bertulisan navy (dijaga uji:
  tiap `background: var(--d-900|800)` komponen punya pasangan gelap);
  tombol paginasi / pindah pengiriman nonaktif 0,5-0,55 (bukan 0,32-0,4);
  teks di atas pasir (H-1, Mundur, Mepet) `--pl-kuningan-tua` terang;
  lencana notifikasi bertulisan navy; menu bawah ponsel: sel aktif tidak
  ikut putih, ikon terang di pil biru; aksen Laporan Biaya (#1E3A5F)
  jadi biru laut; bulan kosong Rekap Bulanan terbaca.
- **Cek PIB/PEB**: vonis dulu (n MISMATCH / MATCH), hasil dibuka di
  saringan MISMATCH bila ada yang harus diperbaiki (Semua lewat tombol),
  peta bagian sebagai tombol lompat, beda distabilo oranye, kurs di kepala.
- **Gerak (bagian H)**: hanya transform & opacity, tanpa putaran tak
  berujung, mati di `prefers-reduced-motion`: halaman memudar masuk, papan
  "berlayar" sekali saat pertama tampil, panel rincian naik berurutan,
  baris yang baru diubah disorot sekali, tombol tertekan, menu, toast,
  penanda tab, pergantian tema melingkar (View Transitions, core/tema.js).
- **Title Case tampilan** (`ui/judul-kata.js`): semua teks antarmuka yang
  belum kapital ditampilkan Title Case (kaidah judul PUEBI: kata tugas di,
  ke, dari, dan, yang, untuk, atau, ... / of, and, the, ... tetap kecil di
  tengah ruas). Diterapkan saat DITAMPILKAN -- teks sumber (tt(), kamus
  i18n, HTML) dan ujinya tetap apa adanya; satu lintasan saat dimuat lalu
  MutationObserver untuk simpul baru, plus atribut title & placeholder dan
  label pilihan dropdown (`<option>` tanpa value dikunci dulu nilainya,
  `jkJagaNilaiOpsi`). Dibiarkan: isian yang diketik, kode monospace,
  singkatan berkapital, kata menempel angka (40HC, m3), surel, tautan,
  nama berkas, format tanggal, singkatan bertitik (No., PT.). Teks yang
  menyambung `<b>`/`<a>` sebaris tidak dimulai huruf besar (`jkLanjutan`).
  Tidak dipasang di jsdom; `judulKata()` diuji tersendiri.

## Sistem tampilan (UI) -- komponen bersama

Identitas DDI tetap: navy + kuningan (`--sec-*`), kini dalam konsep
"Lajur" (papan jadwal pelabuhan): kanvas abu beton, lembar putih datar
bergaris tipis (tanpa bayangan kecuali yang melayang), navy HANYA di
sidebar, biru sinyal untuk aksi (`--p-600`), kuningan hanya untuk "hari
ini / sekarang" dan merek, merah-ambar-hijau hanya untuk status.

- **Tanggal hari ini** hanya di kepala panel Agenda 7 Hari di Ringkasan
  (`#ovToday`, 24 Des 2026) & di kaki halaman; `paintTodayStamps()`
  (ui/board.js) mengisinya, `datetime` ISO untuk mesin. Di ponsel < 390px
  nama harinya tidak ditulis (`.ov-nama-hari`) supaya tetap sebaris dengan
  judul panelnya. Kepala halaman = judul + kalimat ringkas; sakelar buku
  Ringkasan di kanannya bila kepalanya >= 620px (`container: papan` di
  `.board-inner`), selain itu di bawahnya.

- **Berkas CSS & urutannya** (index.html): `tokens.css` (warna, huruf,
  jarak, sudut, bayangan -- NAMA token tidak berubah, hanya nilainya) ->
  `fonts.css` -> ... -> `system.css` (aturan lintas komponen) ->
  **`desain.css`** (lapisan penimpa konsep Lajur) -> `date-input.css`
  -> **`peta-laut.css`** (lapisan desain Peta Laut, lihat bagian di
  bawah) -> `lebar-isian.css` (HARUS terakhir). Tidak ada deklarasi yang ditulis
  di dua lapisan: bila desain.css (atau aturan mana pun) menimpa selektor
  yang persis sama di konteks @media/@container yang sama, deklarasi lama
  DIHAPUS, bukan dibiarkan kalah -- dijaga uji "CSS: tidak ada deklarasi
  yang pasti tertimpa" (qa/dom-test.js; cadangan sengaja seperti
  `100vh` lalu `100dvh` di satu blok dikecualikan). Uji CSS yang butuh
  nilai berlaku membacanya lewat `nilaiCssBerlaku(pemilih, properti)`,
  bukan teks satu berkas.
  Bagian desain.css: A dasar, B sidebar, C kepala halaman `.board`,
  D panel & lembar, E tombol, F footer, G Jadwal, H Ringkasan, I form,
  J Cek PIB/PEB, K Masterlist / HS / Akun / Login (+K2 layar masuk),
  L kurs, M huruf kecil & kotak hitung, N panel detail & Cari cepat.
- **Huruf dikemas sendiri** (`css/fonts.css`, `assets/fonts/*.woff2`,
  lisensi OFL di `assets/fonts/LISENSI.txt`), tanpa Google Fonts: tetap
  tampil saat offline dan tidak ada pergeseran saat huruf pengganti
  dipasang. Desain Peta Laut: **Archivo** (satu berkas variabel, tebal
  100-900 & lebar 62-125%) = seluruh antarmuka, judul halaman melebar
  (`font-stretch`), angka & nomor (tabular-nums); **Barlow Condensed** 700
  = hanya logo tulisan EXIM·DDI. Keduanya di-preload di index.html.
- **Label berhuruf biasa**: tidak ada lagi label struktur huruf besar
  berjarak renggang; ukuran & bobot yang membedakannya dari isi data.
- **Kepadatan daftar jadwal (Ringkas / Nyaman) DIBUANG (Des 2026)**:
  tombolnya sudah disembunyikan sejak desain Peta Laut dan pilihan
  "ringkas" tidak pernah diterapkan lagi -- `ui/kepadatan.js`,
  `#btnKepadatan`, aturan `html[data-kepadatan="ringkas"]` (desain.css,
  card.css) dan kolom nama barang khususnya (`barangRingkasHtml`,
  `.date-barang`) dihapus. Lencana & progres dokumen tetap satu wadah
  (`cardDokumenHtml`, `.ship-dokumen`).
- **Layar masuk**: dua kolom di layar >= 900px (papan navy: merek, judul,
  lalu PETA JALUR PELAYARAN selebar papan -- Tanjung Priok ke Ho Chi Minh,
  Busan, Constanța, Helsinki & St. Petersburg; formulir di kanan), satu
  kolom di ponsel. Peta = SVG di `index.html` (daratan Natural Earth
  1:110m, domain publik, proyeksi Mercator, kisi 15°; lintasan
  `pathLength="1"` tergambar sekali dengan kecepatan sama, pelabuhan
  menyala saat lintasannya tiba, diam sesudahnya; `prefers-reduced-
  motion`: langsung utuh). Nama pelabuhan teks HTML yang diletakkan dalam
  persen peta (css/desain.css K2), lebar peta `min(100cqw, (100dvh -
  380px) x 1,656)` supaya di layar pendek tetap utuh.

- **Warna teks** lolos AA (4,5:1): `--text-subtle` (n-500) untuk teks
  redup, `--text-placeholder` (4,54:1) untuk teks contoh, `--s-warn-ink`
  untuk TEKS peringatan (`--s-warn` hanya ikon & garis). `--n-400` bukan
  warna teks. Hijau `--s-success` hanya untuk "berhasil".
- **Tombol**: satu tinggi (`--ctl-h` 38px; 40px di kaki dialog), satu
  sudut (`--r-md`) & satu ukuran huruf untuk utama (`.btn-primary-navy`,
  `.btn-teal`, `.btn-save-primary`), kedua (`.btn-quiet`,
  `.btn-form-cancel`), tinta (`.btn-import-excel`), merusak (`.btn-danger`,
  `.btn-outline-danger`), ikon (`.icon-btn`, `.btn-more`). Hover menggelap
  tanpa melompat; sibuk = pemutar + kursor tunggu.
- **Toast** (`ui/feedback.js`): `showToast(pesan, jenis, { judul, tetap })`
  -- judul singkat per jenis (Berhasil / Terjadi kesalahan / Perhatian /
  Info; "dark" = success, "error" = danger), garis sisa waktu, jeda saat
  tombol tutup difokus / tab tersembunyi, pesan sama tidak berkedip
  ulang. `tetap: true` (dan pesan berisi `migration-*.sql`) menunggu
  ditutup. Pembaca layar lewat `#toastSuara`; posisinya tetap murni CSS.
- **Dialog**: kepala (ikon, judul, tombol X `.dialog-tutup`) & kaki di
  luar badan, `modal-dialog-scrollable` -- tombol aksi selalu terlihat.
  Konfirmasi (`.dialog-ringkas`, 460px): judul berupa pertanyaan,
  kalimat menjelaskan akibatnya, tombol menyebut tindakannya ("Hapus
  Jadwal"). X / Esc / klik di luar = batal tanpa memilih.
- **Tooltip** (`ui/tooltip.js`): `title` pada tombol & tautan tampil
  sebagai tooltip aplikasi -- saat disorot DAN saat difokus lewat Tab.
- **Label**: setiap isian punya label yang terhubung (`<label for>`
  atau `aria-label` untuk sel tabel); placeholder hanya contoh.
- **Mode gelap** (`core/tema.js`; menu akun "Tampilan": Terang / Gelap /
  Ikuti sistem, tersimpan per peramban `ss-tema`): `data-tema` di
  `<html>` + `data-bs-theme` untuk Bootstrap. Nilainya di blok
  `:root[data-tema="gelap"]` css/tokens.css, hanya `@media screen` --
  cetakan selalu terang. Rampa netral dibalik, latar aksen (navy,
  kuningan) tetap. TEKS beraksen pakai `--tp-*` / `--tsec-*` / `--ts-*`
  (bukan `--p-*` / `--s-*`, yang di mode gelap tetap warna isian); warna
  komponen pakai token `--w-<bg|garis|teks>-<hex>`. Warna baru: token,
  bukan hex lepas.
- **Kartu jadwal** (render/cards.js, css/card.css): judul (pihak, jumlah
  barang, nomor dokumen & No. Aju) → **panel perjalanan** (`shipJourneyHtml`:
  keadaan sekarang sebagai judul, jalur dengan kode + nama pelabuhan,
  baris tanggal ETD / ETA / Estimated Delivery, strip delay) → rincian
  (incoterm & nilai di bawah nomor invoice, jenis muatan di sel
  kontainer; dipisah GARIS TIPIS + jarak dari baris tanggal supaya
  keterangan tanggal tidak menyambung ke label rincian) → lencana
  fasilitas → progres dokumen ("Berikutnya: …") → kronologi. Garis
  pemisah selalu garis penuh tipis, tidak putus-putus.
  Kolom tanggal mengikuti lebar PANEL (kueri wadah `perjalanan`), bukan
  layar: >= 812px ETD & ETA 200-224px + Estimated Delivery >= 300px;
  560-812px (jendela terbelah dua, tablet) TETAP TIGA KOLOM yang menyusut
  (`minmax(136px, 1fr) minmax(150px, 1fr) minmax(196px, 1.5fr)`) --
  Estimated Delivery di kanan ETA, bukan turun ke bawah; < 560px (ponsel)
  ETD | ETA berdampingan, Estimated Delivery selebar panel. Strip delay
  memakai kisi yang sama di tiap lebar. Tiap kotak tanggal TIGA baris di
  semua lebar: JUDUL + lencana Auto/Manual sebaris ("ETA [Auto]",
  `.date-kepala`; lencananya setinggi baris label, jadi ketiga tanggal
  tetap segaris; tooltip menjelaskan modenya), TANGGAL, lalu SATU baris
  keterangan berbutir dipisah titik tengah: nama hari UTUH (+ jam) --
  "Rabu", "Wednesday" -- lalu bagi akun penyunting rinciannya: ETA "ETD +
  10 hari" (< 700px "+10 hari"); Estimated Delivery "dari PIB · ▮▮▮▮▯ 85%
  · Tinggi" (Manual tanpa "dari"; perkiraan terlewat "◷ Telat n hari",
  kalimat "dihitung ulang dari hari ini" di tooltip; 560-812px tanpa kata
  tingkat). Butir yang tidak muat turun utuh tanpa titik menggantung
  (titiknya di celah kiri butir, dipotong di awal baris). Rencana awal
  yang dicoret tanpa lencana & rincian. `lencanaJudulTanggalHtml`,
  `butirKeteranganHtml`, `deliveryKartuHtml` (render/prediction-view.js),
  `etaKartuHtml` (render/cards.js). Uji: qa/kartu-tanggal-test.js.
- **Satu model kotak tanggal** (`kt-nilai`, css/date-input.css): SEMUA
  kotak tanggal -- kartu, form jadwal, No. Dokumen, kotak dialog, tabel
  isian -- diberi kelas `kt-nilai` oleh js/ui/date-input.js (kecuali
  Dari/Sampai pemilih rentang, `data-kotak-tanggal-tanpa-ikon`): kotak
  BERBINGKAI (selalu, bukan hanya saat disorot -- supaya tidak menyaru
  jadi teks), huruf tegas berangka tabular, ikon kalender pucat yang
  menebal saat disorot, latar tipis saat disorot, cincin fokus saat
  diketik, penunjuk tangan di atas ikonnya (`kt-di-ikon`); klik pertama
  memilih seluruh tanggal. LEBARNYA SELEBAR TANGGALNYA di mana pun
  (di kartu lebar tetap yang sama persis, bukan field-sizing; selain itu field-sizing; paling sempit selebar "dd-mm-yyyy" -- `min-width`
  9,7ch + padding lewat variabel `--kt-kiri` / `--kt-kanan` -- jadi kotak
  kosong & berisi sama lebar dan tidak menyusut mengikuti ketikan yang
  belum utuh). Tinggi mengikuti tempatnya: 30px di kartu, setinggi
  tetangganya di form/dialog/tabel (38px / 32px `.form-control-sm`). Ruang
  sisa diatur TATA LETAKNYA (`.fl-bertanggal`, `.fl-tanggal`, lajur
  `max-content` -- lihat "Lebar isian"), bukan dengan melebarkan kotaknya
  (sempat dicoba: kotak 300-an px untuk sepuluh angka). Hanya-baca (kartu
  selesai, kartu bagi Viewer / Marketing / Finance) = nilai polos tanpa
  bingkai, ikon & cincin fokus. Kartu peran baca-saja menggambar
  tanggalnya `readonly tabindex="-1"` dan status `disabled` SEJAK
  DIGAMBAR (`atributKendaliKartu`, cards.js) -- bukan disamarkan CSS:
  dulu kotaknya tetap bisa difokus lewat label/Tab, ikon kalendernya
  tergambar berulang, dan status bisa diganti panah papan ketik. Ikon
  kalender: gambar, ulang, posisi & ukurannya di SATU aturan; sorot /
  fokus / tema gelap / layar sentuh hanya mengganti `--kt-ikon` (aturan
  keadaan yang memasang background-image sendiri bisa berulang begitu
  ada shorthand `background:` di antaranya). Tetap
  bisa diketik format apa pun & tetap punya kalender. Di kartu, di
  bawahnya keterangan SEBARIS dengan harinya (`hariTanggalKartu`,
  `etaKartuHtml`, `deliveryKartuHtml`); lencana Auto/Manual di judulnya.
- **Kerangka muat** (`showLoadingSkeleton`, data/api.js; css/dashboard.css):
  kartu kerangka berbentuk kartu jadwal (judul & status, jalur, tiga
  tanggal, progres) yang MENGISI LAYAR sampai tepi bawah -- wadahnya
  setinggi sisa layar (`--kerangka-atas`, diukur di bingkai berikutnya
  lewat requestAnimationFrame: mengukur saat itu juga memaksa seluruh
  halaman ditata di tengah pembukaan aplikasi), banyaknya kartu dari
  tinggi layar; warna baloknya token `--kerangka` / `--kerangka-kilau`
  (mode gelap punya pasangannya sendiri, --n-100 nyaris sama dengan
  --surface).
- **Pengalih Auto/Manual di form** (`.fl-mode`, components.css): di BAWAH
  kotak ETA & Estimated Delivery, sekecil & sewarna penanda Auto/Manual
  di kartu (Auto kuningan, Manual navy + pin), tidak lebih lebar daripada
  kotaknya -- kepala kedua kelompok itu cuma label, sebaris rapi dengan
  ETD & In Factory. Chip "Auto"/"Manual" di samping label dicabut (hanya
  mengulang pengalihnya); tombol yang berlaku ditandai `is-active` +
  `aria-pressed` (`tandaiSakelarMode`, prediction-ui.js). Keterangan di
  bawah Estimated Delivery ikut mode: "Dihitung otomatis." / "Dikunci
  untuk laporan." (`[data-ket-mode]`).
- **Bilah ringkasan** (Total / In Process / Delayed / Arrived) di layar
  <= 991px = kisi 2x2 bersekat garis tipis antarkolom & antarbaris
  (desain.css bagian G), bukan lajur lentur 3 + 1 yang rapat.
- **Sekat kartu**: tiap bagian kartu berjalan dipisah garis tipis penuh --
  kepala (judul, tombol, peringatan) | perjalanan & tanggal | rincian |
  progres dokumen | kronologi; di Ringkas: kepala | tanggal & nama barang
  | lencana & hitungan progres | stepper.
- **Penanda mode & keyakinan** (render/prediction-view.js): Auto
  (kuningan) / Manual (navy + pin) berbingkai tipis huruf biasa
  (`modeChipHtml`); keyakinan = meteran lima ruas + "60% · Sedang"
  (`confidenceChipHtml`). Tanggal hasil hitungan bertinta SAMA dengan
  tanggal lain -- penandanya chip Auto di bawahnya (`.date-field--auto`
  hanya penanda, tanpa warna; biru = bisa diklik).

## Nomor dokumen: ditentukan database

Nomor terbit dari fungsi database `next_document_number` (nomor urut di
`document_number_counters`), bukan dari peramban: dua orang yang menekan
Ajukan Nomor bersamaan dilayani bergiliran -- yang lebih dulu sampai
mendapat 346, berikutnya 347. "Nomor berikutnya" di layar hanya
perkiraan (`data-pasti` = sudah dibaca dari nomor urut); kalau yang
terbit berbeda, pengguna diberi tahu di bawah tombol Ajukan.

`next_document_number` atomik (`insert ... on conflict do update ...
returning`), dan constraint `document_numbers_number_unique` /
`_seq_unique` menolak nomor kembar dalam satu seri: nomor yang ternyata
sudah tersimpan (nomor urut di belakang) langsung diganti nomor
berikutnya oleh `submitDocNumRequest` -- paling banyak `DN_COBA_NOMOR`
kali.

FORMAT NOMOR bisa diatur per jenis dokumen (features/format-nomor.js):
pola berkode -- `{SEQ}` nomor urut dari database, kode tanggal (`{YYYY}`,
`{ROM}`, `{YYYYMMDD}` ...) diisi aplikasi menurut tanggal terbit -- dan
jumlah digit nomor urut. `next_document_number(p_doc_type, p_period_key,
p_template, p_pad)` menerima templat yang tanggalnya sudah terisi lalu
mengisi `{SEQ}`; pola tersimpan bersama di `report_settings`.

INVOICE EXPORT & LOCAL SALE diajukan terpisah (24 Des 2026), dengan format &
NOMOR URUT sendiri-sendiri (nomor urutnya sejak 29 Des 2026): kunci `invoice`
/ `invoice_nc` untuk Export, `invoice_lokal` / `invoice_nc_lokal` untuk Local
Sale (`DOCNUM_SUBTYPES.invoice`, `lokal`). `resolveDocNumType` mengembalikan
`key` (jenisnya), `format` (kunci pengaturan) dan `deret` (doc_type yang
disimpan). Local Sale mulai 001, disetel dari Atur Nomor Urut di tabnya; yang
terbit sebelumnya tetap di deret Export, dan riwayat Local Sale membaca
keduanya (`dnSaringInvoice`). Tanpa migrasi.

Selama kedua formatnya SAMA -- `DDI - CRBM - {ROM} - {SEQ}` -- dua urutan itu
bisa sampai di nomor yang sama, sedangkan constraint database hanya menjaga di
dalam satu deret: nomor yang sudah dipakai jenis satunya dilewati saat terbit
(`dnNomorDeretLain`), dan Atur Nomor Urut mengingatkannya (`fnKetDeret`). Local
Sale yang belum pernah diatur memakai format Export yang berlaku
(`dnFormatLokal`); saat format Export diubah, format itu lebih dulu disimpan
sebagai milik Local Sale (`formatNomorSimpan`), jadi yang satu tidak mengubah
yang lain. Jenis penjualannya di `payload.jenisJual`; invoice sebelum isian ini
ada: IDR = Local Sale (`invoiceLokal`).

INVOICE THIRD PARTY (28 Des 2026): form Export yang Skema Invoice-nya Third
Party, siapa pun customernya, memakai format sendiri -- bawaannya `DDI - CRBM -
{ROM} - {SEQ} - {YYYYMMDD}` (`DOCNUM_SUBTYPES.invoice`, `pihakKetiga`), kunci
`invoice@pihak-ketiga` / `invoice_nc@pihak-ketiga`. Nomor urutnya TETAP deret
Export (052 sesudah 051): yang berbeda cuma cara menuliskannya. Atur Nomor Urut
tab Invoice Export menampilkan kedua formatnya sekaligus, masing-masing dengan
tombol Ubah (`formatNomorDaftar`); Local Sale selalu memakai formatnya sendiri.
Dulu format ini melekat pada customer Kumho dan tidak terlihat di pengaturan;
pengaturan lama `invoice@kumho-vn` dibaca sebagai format Third Party (`fnNilai`).
Skema berganti di form -> nomor berikutnya di kartu langsung ikut
(`dnPratinjauIkutForm`), tanpa membaca database lagi.

PR & PO (19 Des 2026: dua tab terpisah). PR = doc_type 'pr'
(DDI-PR-{YYYYMMDD}-{SEQ}, 3 digit). PO = TIGA DERET per role --
`DOCNUM_SUBTYPES.po`: EXIM 'po' (DDI-{YYYYMMDD}-{SEQ}, deret lama: PO yang
sudah terbit tetap di sini), Purchasing 'po_purchasing' (DDI-PUR-...),
Engineering 'po_engineering' (DDI-ENG-...); tiap deret punya format, nomor
urut & nomor awal sendiri (Atur Nomor Urut, pilih deretnya lewat Seri
Nomor). Deret mengikuti role PEMBUAT: Purchasing & Engineering terkunci ke
deretnya (`poTerapkanSeri`, po-form.js), EXIM bebas memilih. Penerbitan:
EXIM lewat `next_document_number` seperti biasa; Purchasing / Engineering /
PPIC lewat `next_po_pr_number(p_doc_type, p_period_key, p_template, p_pad)`
-- SECURITY DEFINER, doc_type diperiksa terhadap role (Purchasing: pr &
po_purchasing; Engineering: pr & po_engineering; PPIC: pr saja; EXIM:
semua), nomor urut tidak terpotong `lpad` (migration-ppic-pr.sql;
pembatalnya migration-ppic-pr-batal.sql). Deret 'po' lama tetap lewat
`next_po_number` (migration-po-pr.sql yang sudah dijalankan). Riwayat tab
PO bertab All | EXIM | Purchasing | Engineering (`docNumHistoryJenis`,
`dnSaringJenis`: All = `doc_type in (...)`).

## Database: aturan akses & optimasi

`migration-optimasi-database.sql` (sekali jalan di SQL Editor; data
tidak disentuh; dibatalkan persis oleh `migration-optimasi-database-
batal.sql`):
- **Akses**: semua yang login MEMBACA; hanya EXIM yang MENULIS -- satu
  policy per perintah, peran dibaca sekali per perintah
  (`(select public.is_exim())`, bukan per baris). Policy `dn_all` /
  `dnc_all` (terbuka untuk semua peran, termasuk anon) dihapus.
- **Fungsi nomor** (`next_document_number`, `delete_document_number`,
  `set_document_counter`, `reset_document_series`): `assert_exim()`
  dulu, search_path tetap. `set_fund_paid` (EXIM & Finance) mencari
  lewat primary key.
- **Bukti bayar** (`migration-bukti-bayar.sql`, sesudah berkas ini):
  Finance boleh mengunggah & menghapus HANYA di folder `bukti-bayar/`
  bucket `lampiran-jadwal`; `set_fund_paid(text, date, jsonb)`
  menggantikan versi dua argumen (dibuang -- dua versi = PGRST203),
  menyimpan `paidProof` hanya dari rujukan `bukti-bayar/<id itu>/` dan
  menghapusnya saat lunas dibatalkan. Menjalankan ulang migrasi lama yang
  membuat versi dua argumen -> jalankan berkas ini lagi.
- **Tanggal Dibutuhkan di Pabrik oleh Viewer** (`migration-tanggal-pabrik-viewer.sql`):
  fungsi `set_needed_date(p_id text, p_tanggal date)` -- SECURITY
  DEFINER, hanya peran exim & viewer, hanya kolom `needed_date` jadwal
  Import (selain itu P0002 / 42501); viewer tetap tanpa izin UPDATE ke
  `shipments`. Diuji di Postgres 16: viewer mengisi & mengosongkan,
  Export / id asing / marketing / tanpa login ditolak, anon tanpa hak.
- **PO & PR oleh Purchasing / Engineering** (`migration-po-pr.sql`;
  dibatalkan `migration-po-pr-batal.sql`): kedua peran masuk daftar peran
  yang sah (`peran_aktif()`), `boleh_po_pr()`, policy INSERT / UPDATE
  `document_numbers` HANYA untuk `doc_type = 'po'`, dan
  `next_po_number(p_period_key, p_template, p_pad)` -- SECURITY DEFINER,
  hanya seri PO, nomor urut tidak terpotong `lpad`. Peran lain tetap
  hanya membaca; hapus & Atur Nomor Urut tetap khusus EXIM. Diuji di
  Postgres 16 (kolom role teks & enum, dijalankan ulang aman).
- **PPIC, PR terpisah & PO per role** (`migration-ppic-pr.sql`, 19 Des
  2026, SESUDAH migration-po-pr.sql; dibatalkan `migration-ppic-pr-batal.sql`
  -- menolak bila masih ada akun ppic): nilai peran 'ppic' (kolom role
  teks + CHECK atau enum, dua-duanya ditangani), `peran_aktif()` &
  `set_needed_date` ditambal menyertakan ppic (PPIC = Viewer + PR), fungsi
  `boleh_pr()` / `boleh_po_seri()`, policy INSERT / UPDATE
  `document_numbers` untuk doc_type 'pr' (EXIM, Purchasing, Engineering,
  PPIC) dan 'po_purchasing' / 'po_engineering' (hanya role pemilik
  deretnya, EXIM semua), `next_po_pr_number` (lihat "Nomor dokumen").
  Data tidak disentuh, aman dijalankan ulang. Diuji di Postgres 16 (role
  teks + CHECK dan enum; satu transaksi; dijalankan ulang; dibatalkan lalu
  dijalankan lagi): PPIC menulis PR, ditolak menulis PO; Purchasing hanya
  deretnya; Viewer & anon ditolak.
- **Tarif preferensi COO** (`migration-tarif-preferensi.sql`, 21 Des 2026;
  dibatalkan `migration-tarif-preferensi-batal.sql`): tabel
  `hs_tarif_preferensi` (id uuid, hs_code 4-10 digit, skema `[A-Z0-9-]`,
  tarif 0-100, sumber manual / insw / draft / excel, keterangan, dicek;
  unik hs_code + skema), pemicu `hs_tarif_preferensi_jejak` (updated_at &
  updated_by dari server), RLS: baca semua akun aktif
  (`boleh_baca_tarif_preferensi()`: peran bukan nonaktif), tulis / ubah /
  hapus EXIM (`boleh_tulis_tarif_preferensi()`), anon tanpa hak; masuk
  publication `supabase_realtime` bila ada. Aman diulang. Diuji di Postgres
  16 (dijalankan dua kali, batasan ditolak, viewer hanya membaca, nonaktif
  0 baris, anon ditolak, pembatal dua kali lalu dijalankan lagi). Sebelum
  dijalankan aplikasi tetap jalan: tarif preferensi hanya dari riwayat
  jadwal & isian sendiri, tab Tarif COO di halaman HS Code menyebut
  berkas migrasinya.
- **No. Seal & Tipe Kontainer** (`migration-kontainer-seal.sql`, 21 Des
  2026; dibatalkan `migration-kontainer-seal-batal.sql`): kolom
  `shipments.seal` & `shipments.container_type` (teks, kosong = NULL;
  container_type = KODE TIPE KONTAINER CEISA). `simpan_jadwal` membaca
  kolom tabelnya sendiri -- tidak perlu diubah. Sebelum dijalankan
  jadwal tetap tersimpan tanpa kedua isian itu (KOLOM_OPSIONAL).
- **Urutan barang** (`migration-urutan-barang.sql`): kolom
  `shipment_items.urutan` (1 = barang pertama = Seri Barang 1), ditulis
  setiap simpan (`sisipkanBarang`) dan dipakai saat memuat
  (`urutkanBarisBarang`, core/mapping.js). Tanpa kolom itu barang
  terbaca dalam urutan FISIK barisnya, dan simpan ulang (hapus semua +
  sisipkan) menggesernya: diuji di Postgres, Seri 1-14 terbaca kembali
  9..14, 1..8 -- Seri Barang di tabel barang & Cek PIB/PEB ikut teracak
  walau impornya sudah urut seri. Barang lama diberi urutan yang tampil
  saat migrasi (urutan fisiknya, aman diulang); jadwal yang terlanjur
  teracak dibetulkan dengan impor ulang draft CEISA-nya lalu Simpan.
  Sebelum dijalankan: barang tetap tersimpan tanpa urutannya + toast
  nama berkasnya (tidak ditimpa "Jadwal berhasil disimpan.",
  `toastMigrasiKe` di ui/feedback.js).
- **Tagihan ganda serentak**: pemicu `dn_cegah_tagihan_ganda` memeriksa
  ulang nomor invoice / billing Pengajuan Dana di database, bergiliran
  per nomor tagihan (advisory lock), aturan pembanding sama dengan
  aplikasi (`dn_kunci_tagihan` = `dnPecahNomorTagihan` +
  `dnKunciNomorTagihan`), dicari lewat index GIN
  `document_numbers_dana_invoice_idx` / `_billing_idx`. Tolakannya
  (`TAGIHAN_GANDA:...`, `dnTolakanTagihanGanda`) tampil sebagai pop-up
  tagihan ganda biasa. Ubah isian yang tidak mengganti nomor tagihannya
  (Paid / Unpaid, salah ketik lain) tidak diperiksa.
  **Pengecualian No. Invoice** (`migration-invoice-boleh-sama.sql`):
  vendor yang isian No. Invoice-nya bukan nomor tagihan (JNE: nomor
  rekening tujuan bayar) boleh mengulang nomornya. Daftar vendornya
  diatur pengguna EXIM di kotak "Aturan No. Invoice" (halaman Nomor
  Dokumen, tab Pengajuan Dana; `features/fund-invoice-sama.js`),
  tersimpan di `report_settings` kunci `fund-invoice-boleh-sama`
  (`{"vendor":[...]}`, bawaan JNE & Jalur Nugraha Ekakurir) dan dibaca
  KEDUA sisi: form (`fundInvoiceBolehSama`, dipakai `dnTagihanBolehSama`)
  dan pemicu database (`dn_tagihan_boleh_sama`, membaca daftar yang
  sama). Pencocokan per kata utuh -- "JNE" mengenai "PT JNE EXPRESS",
  bukan "JNEXT"; aturan nama yang sama ditulis di JS dan SQL (dijaga
  tes). Hanya No. Invoice, dan hanya bila pengajuan yang disimpan milik
  vendor di daftar: Nomor Billing tetap diperiksa, vendor lain tetap
  ditolak (juga terhadap nomor yang dipakai vendor di daftar). Vendor
  yang masuk daftar kehilangan perlindungan bayar-ganda untuk No.
  Invoice-nya. Jalankan migrasinya SEBELUM aplikasi baru dipakai --
  database lama masih menolak, dan nomor urut sudah terambil saat
  tolakan datang (nomor bolong); form menerjemahkan tolakan itu jadi
  petunjuk menjalankan migrasinya (`dnGalatInvoiceSama`). Pembatal:
  `migration-invoice-boleh-sama-batal.sql`.
  **Invoice ke-2 & debit note** (`migration-tagihan-ganda-dokumen.sql`,
  berdiri sendiri, menggantikan pemicu kedua migrasi di atas): SEMUA
  nomor tagihan sebuah pengajuan -- No. Invoice utama + `payload.dokumen`
  (invoice / debit note tambahan) -- dibandingkan dengan semua nomor
  pengajuan lain (`dn_kunci_tagihan_dokumen`, index GIN
  `document_numbers_dana_invoice_semua_idx`). Saat diubah hanya nomor
  yang BARU ditambahkan yang diperiksa; pengecualian vendor berlaku juga
  untuk dokumen tambahannya; tolakan tetap `TAGIHAN_GANDA:invoiceNo:...`.
  Aplikasinya memakai aturan yang sama (`dnNomorTagihan`, `dnDokTagihan`
  di `views/docnum-view.js`): cek langsung, cek saat Ajukan / Simpan
  (kueri juga `payload->>dokumen`), kotak dokumen tambahan yang kembar
  ditandai merah di barisnya sendiri. Pembatal:
  `migration-tagihan-ganda-dokumen-batal.sql` (pemicu kembali ke versi
  sebelumnya dulu, baru fungsi & index barunya dihapus);
  `migration-optimasi-database-batal.sql` ikut menghapus index & fungsi
  baru itu SEBELUM `dn_kunci_tagihan`.
- `hs_code_master.created_by` `on delete set null`: akun yang pernah
  menambah HS Code bisa dihapus.

## Simpan atomik, bentrok, riwayat & cek database (audit 6 Des 2026)

Temuan audit yang bisa ditutup dengan GitHub Pages + Supabase paket Free.
Semua SQL diuji di Postgres 16 dengan tiruan lingkungan Supabase (peran
anon / authenticated, `auth.uid()` dari klaim JWT, RLS seperti
`migration-optimasi-database.sql`): dijalankan dua kali (aman diulang),
pembatalnya, dan percobaan per peran.

- **Simpan atomik** (`migration-simpan-atomik.sql`, pembatal
  `-batal.sql`; F-01). `public.simpan_jadwal(p_id, p_jadwal, p_barang,
  p_transit, p_versi)` menulis jadwal + barang + terminal transit dalam
  SATU transaksi: gagal di langkah mana pun = tidak ada yang berubah
  (dulu jadwal bisa tersimpan tanpa barang, dan barang lama sudah
  terhapus sebelum yang baru masuk). `p_barang` / `p_transit` null =
  daftarnya tidak disentuh. SECURITY INVOKER: RLS yang ada (hanya EXIM
  menulis) tetap berlaku; anon tidak boleh memanggilnya. Kolom dibaca dari
  katalog (`jsonb_populate_record`), jadi kunci yang bukan kolom tabel
  dilewati dan dilaporkan di `ditinggal` -- aplikasi memberi tahu berkas
  migrasinya seperti dulu (`terapkanDitinggal`, api.js; kolom nama barang
  CEISA yang belum ada dilebur ke Uraian di transaksi kedua). Tipe kolom
  `id` diikuti apa adanya (uuid / text / bigint). Fungsinya belum ada
  (PGRST202) -> cara lama (`rpcSimpanJadwalAda = false`, tidak dicoba
  lagi sesi itu). Jawaban lain yang tidak dikenal = galat, BUKAN cara lama
  (simpan ganda). Bulk Import ikut atomik per jadwal (`createShipment`).
- **Simpanan yang bentrok** (F-04). Kolom `versi` (naik tiap baris jadwal
  diubah -- pemicu `jadwal_tandai_ubah`, juga dari kartu, Bulk Import,
  `set_needed_date`), `updated_at`, `updated_by`. Form mengirim versi
  yang dibacanya (`asalForm.versi`); versi sudah lain = tidak ada yang
  ditulis, jawabannya `status: "bentrok"` + isi terbaru + nama pengubahnya
  (`updated_by_nama`). Form menggabung PER KOLOM (`gabungSimpanBentrok`,
  core/gabung-jadwal.js): hanya saya mengubah -> isian saya; hanya mereka
  -> nilai mereka dibiarkan (kolomnya tidak dikirim); dua-duanya berbeda
  -> ditanyakan ("Jadwal Ini Baru Diubah": isian, nilai saya vs mereka;
  **Simpan Isian Saya** menimpa hanya isian itu, **Tinjau Dulu** tidak
  menulis apa pun dan menampilkan "Muat versi terbaru"). Pembanding "saya
  mengubah" = isian form saat dibuka (`potretForm`), "mereka mengubah" =
  isi database saat dibuka -- tiap pasangan lewat perapian yang sama,
  jadi beda format tidak terbaca ubahan. Daftar barang & transit
  dibandingkan utuh (`sidikIsiJadwal`). Progres dokumen hasil impor di
  form digabung ke progres terbaru (`progresSimpanFormKe`), tidak
  ditanyakan. Toast sesudahnya menyebut isian orang lain yang
  dipertahankan.
- **Perubahan belum disimpan** (UI/UX #3). Meninggalkan form jadwal
  (menu, tombol Kembali peramban, Batal) dengan isian yang berbeda dari
  saat dibuka -> "Tinggalkan Tanpa Menyimpan?" (Tinggalkan / Tetap di Sini):
  `penjagaForm()`, ditanyakan ui/jejak.js untuk semua cara berpindah.
  Menutup / memuat ulang tab: pertanyaan bawaan peramban
  (`beforeunload`). Dihitung hanya bila pengguna memang mengisi / mengklik
  sesuatu (`formDisentuh`, event `isTrusted`) -- isian otomatis sesudah
  form terbuka tidak memicunya. Simpan berhasil & keluar akun melepasnya
  (`lepasPenjagaForm`).
- **Cek database sesudah masuk** (F-05, data/skema.js). Untuk peran yang
  menulis jadwal: `info_skema_jadwal()` (atau, tanpa fungsinya, kolom
  opsional dicoba lewat `select ... limit 0`) -> migrasi yang belum
  dijalankan diketahui SEBELUM orang mengisi form. Baris **Database** di
  menu akun (Terbaru / Perlu Diperbarui + keterangan lengkap di title)
  dan satu toast per masuk yang menyebut berkasnya & akibatnya.
- **Batas pengambilan data** (F-06). `ambilSemuaBaris` berhenti di 500
  halaman (500.000 baris) dengan GALAT `TERPOTONG` (+ `dimuat`, `total`),
  bukan data separuh yang terlihat lengkap.
- **Riwayat perubahan** (`migration-riwayat-jadwal.sql`, pembatal
  `-batal.sql`). Tabel `riwayat_jadwal`: siapa (nama saat itu), kapan,
  isian apa dari nilai berapa ke berapa -- ditulis PEMICU database
  (SECURITY DEFINER, search_path kosong), jadi perubahan dari mana pun
  tercatat dan tidak ada pengguna yang bisa menulis / mengubah / menghapus
  catatannya (RLS: peran aktif membaca saja). Satu simpanan = satu catatan
  (`tx`): ubahan jadwal + barang (`barang_lama` / `barang_baru`,
  ringkasan "nama · qty satuan · HS") + transit. Isian rinci (Data
  PIB/PEB, progres dokumen, kronologi catatan, dokumen pelengkap) cukup
  ditandai; teks dipotong 300 huruf; catatan > 365 hari dibuang sedikit
  demi sedikit (database Free 500 MB). Jadwal yang DIHAPUS disimpan
  salinan lengkapnya (beserta barang & transit) di catatan `hapus`:
  `select ubahan -> '_salinan' from riwayat_jadwal where aksi = 'hapus'
  order by pada desc;`. Tampil di panel detail: lipatan "Riwayat
  Perubahan" (features/riwayat-jadwal.js, modul tunda) yang baru dimuat
  saat dibuka; tabel belum ada -> EXIM diberi tahu berkas migrasinya.
- **Toast bertombol** (`showToast(..., { aksi: { label, onClick } })`):
  bagian aplikasi (modul tunda) gagal dimuat -> tombol **Muat Ulang
  Halaman** (`aksiMuatUlangHalaman`, core/modul.js).
- **Cadangan lampiran** (F-07): lihat "Cadangan data".
- **No. Resi ganda** (`migration-resi-ganda.sql`, pembatal `-batal.sql`;
  12 Des 2026). Pemicu `dn_cegah_resi_ganda` di `document_numbers`:
  Pengajuan Dana yang No. Resi-nya (`payload.trackingNo`, vendor
  berekening seperti JNE) sudah dipakai pengajuan lain ditolak dengan
  `TAGIHAN_GANDA:trackingNo:<resi>` -- aturan pembanding sama dengan
  aplikasi (`dn_kunci_resi`: dipisah koma / titik koma / baris baru,
  spasi & tanda hubung diabaikan, huruf kecil), hanya resi yang BARU
  ditambahkan yang diperiksa saat diubah, bergiliran per resi
  (advisory lock) untuk dua pengajuan serentak, index GIN
  `document_numbers_dana_resi_idx`. SECURITY DEFINER + search_path
  kosong, tidak bisa dipanggil lewat API. Pemicu tagihan ganda yang lama
  tidak disentuh. Diuji di Postgres 16: dua kali jalan, format resi
  berbeda, dua resi sekaligus, ubah isian lain, jenis lain, dua sesi
  serentak, rencana kueri memakai index (25.000 baris, ±2 ms), pembatal.

Urutan menjalankan migrasi baru: `migration-simpan-atomik.sql`, lalu
`migration-riwayat-jadwal.sql` (butuh `peran_aktif()` dari
`migration-keamanan.sql`). Aplikasinya jalan dengan atau tanpa keduanya.
`migration-resi-ganda.sql` berdiri sendiri (aplikasi tetap memeriksa
resi ganda tanpa pemicunya; pemicu menutup dua pengajuan serentak).

## Keamanan

Kunci publishable di `js/config.js` terbaca oleh siapa pun yang membuka
situsnya. Itu memang disengaja: penyerang bisa memanggil Supabase
langsung, tanpa aplikasi ini. Penjaga sebenarnya ada tiga: RLS di
database, CSP di peramban, dan escape setiap teks yang ditulis ke HTML.

- **Akun baru `nonaktif`** (`migration-keamanan.sql`). Pendaftaran Supabase
  terbuka, karena halaman Akun membuat akun lewat `auth.signUp`. Dulu
  setiap pendaftar langsung menjadi viewer yang emailnya terverifikasi, dan
  bisa membaca semua jadwal, invoice, pengajuan dana, profil, dan lampiran.
  Kini setiap akun baru berperan `nonaktif`. Kebijakan baca & lampiran
  menuntut `public.peran_aktif()`. Halaman Akun langsung menetapkan peran
  Viewer (`registerAccount`). Akun nonaktif dikeluarkan dengan pesan, baik
  saat login maupun saat dinonaktifkan di tengah sesi (`akunNonaktif`).
  Hitungannya tampil di kepala halaman Akun.
  MENJALANKAN ULANG migrasi lama yang membuat kebijakan
  `using (true)` membuka celahnya lagi: jalankan `migration-keamanan.sql`
  sesudahnya.
- **Uji dari luar** (SQL Editor; tiap berkas menghasilkan SATU tabel hasil):
  - `qa/uji-penetrasi.sql` -- MENCOBA baca / tambah / ubah / hapus di
    setiap tabel `public` (+ `storage.objects`) dengan hak tiap peran:
    pengunjung tanpa login (anon), "pendaftar baru" (id acak tanpa
    profil), lalu satu akun yang ADA per peran (nonaktif, viewer,
    marketing, finance, purchasing, engineering, exim). Aman di database
    sungguhan: tiap percobaan berjalan di sub-transaksi yang SELALU
    dibatalkan, tidak ada akun yang dibuat, ubah / hapus hanya satu
    baris. Vonis AMAN / PERIKSA (bukan EXIM bisa menulis -- wajar hanya
    bila disengaja, mis. PO oleh Purchasing) / BAHAYA (anon / akun belum
    aktif bisa membaca atau menulis, riwayat bisa diubah) / LEWAT (tidak
    ada akun peran itu).
    PEMICU BEFORE berjalan SEBELUM RLS memeriksa baris baru: penolakan
    pemicu (mis. "harus punya nomor aju PIB" di masterlist_usages, 23514)
    dulu tampil "boleh (23514)" walau kebijakannya hanya EXIM -- alarm
    palsu. Kini percobaan itu dikenali dari konteks galatnya dan DIULANG
    dengan `session_replication_role = replica` (pemicu mati, RLS tetap)
    sehingga RLS yang menjawab; bila pengaturan itu ditolak, kebijakannya
    yang menentukan (persis `is_exim()` = AMAN, `true` = bisa menulis,
    selain itu "tak pasti" + daftar kebijakannya). Peran yang tidak bisa
    membaca tabel selalu mendapat "nol" untuk ubah / hapus (tidak bisa
    membidik baris), padahal UPDATE / DELETE tanpa WHERE tidak memeriksa
    kebijakan baca -- kebijakan ubah / hapus `true` tetap dihitung bisa
    menulis. Fungsi event trigger (mis. `rls_auto_enable` bawaan Supabase)
    dan pembantu peran sendiri (`peran_saya`) tidak dicoba dipanggil.
  - `qa/rls-audit.sql` -- membaca katalog: RLS per tabel, kebijakan untuk
    anon/public, `using (true)` / `with check (true)`, hak tabel & fungsi
    untuk anon, SECURITY DEFINER (search_path tetap? memeriksa
    pemanggil?), `simpan_jadwal` harus invoker, `riwayat_jadwal` tanpa hak
    tulis, bucket privat, kebijakan Storage, peran bawaan akun baru, akun
    nonaktif, tabel realtime.
  - `qa/ekspor-skema.sql` -- struktur TANPA data (tabel & kolom,
    constraint, index, RLS & kebijakan, fungsi lengkap + siapa boleh
    memanggil, pemicu, hak, bucket, realtime, ekstensi) untuk auditor;
    simpan CSV-nya di tempat privat.
- **Riwayat git & paket untuk orang lain** (audit F-02). `.gitignore`
  hanya menahan berkas yang BELUM pernah di-commit: berkas yang pernah
  masuk commit tetap bisa diambil dari riwayat git walau sudah dihapus /
  di-ignore -- termasuk di GitHub bila repositorinya publik. Membuangnya
  dari riwayat = menulis ulang riwayat + force push (keputusan pemilik
  repositori, tidak bisa dibatalkan): `pip install git-filter-repo`, di
  KLON BARU jalankan `git filter-repo --path <folder> --invert-paths`,
  `git push --force` ke semua cabang, minta GitHub Support membersihkan
  tembolok commit lama, buang semua salinan lama (klon, zip). Kunci
  service_role / sb_secret_ yang pernah ter-commit = ganti kuncinya di
  Supabase. Untuk DIBAGIKAN ke pihak lain pakai `node qa/paket-bersih.js`
  -> `../ShipmentSchedule-bersih-YYYYMMDD-HHMM.zip` tanpa `.git`,
  `qa/fixtures`, `qa/fixture-*.json`, node_modules, dokumen kerja, log &
  berkas kunci.
- **Realisasi Masterlist hanya ditulis EXIM**
  (`migration-masterlist-usages-rls.sql`, pembatalnya `-batal.sql`): tiga
  kebijakan RESTRICTIVE (tambah / ubah / hapus) `(select
  public.is_exim())` di `masterlist_usages`, di-AND-kan dengan kebijakan
  yang sudah ada -- tidak ada yang dihapus, aturan baca tetap, dan
  kuncinya bertahan bila migrasi lama yang memasang kebijakan terbuka
  terjalankan ulang. Aman dijalankan ulang.
- **anon**: hak tabel & fungsi dicabut, kecuali `email_for_login`. Fungsi
  itu kini selalu menjawab dengan alamat email (username tak terdaftar
  dijawab alamat bentukan), jadi daftar username tidak bisa ditebak.
- **CSP** (`core/csp.js`, skrip PERTAMA di `<head>`, memasang
  `<meta http-equiv="Content-Security-Policy">` lewat DOM). JANGAN
  menulisnya sebagai tag meta di `index.html`: tag meta CSP di HTML
  mematikan pemindai pramuat Chrome, ±130 skrip lalu diunduh satu per
  satu -- di jaringan 10 Mbps / 40 ms, membuka aplikasi dengan tembolok
  kedaluwarsa jadi ±10 detik sampai papan tampil (vs ±3,5 detik), dan klik
  Masuk menunggu ±9,5 detik (dijaga tes). Kebijakan yang dipasang lewat
  DOM sama ketatnya (diuji di peramban). Isinya: tidak ada skrip atau
  penangan sebaris, tidak ada `eval`. Pustaka CDN diizinkan per paket & versi,
  bukan seluruh jsDelivr. Form pakai `data-tanpa-kirim` (`ui/dom.js`),
  bukan `onsubmit`. Tombol pakai `data-*` + pendengar, bukan `onclick`.
  Menaikkan versi pustaka, mengganti proyek Supabase, atau mengganti
  lembar kurs = perbarui CSP juga (dijaga tes).
- **SRI**: Bootstrap, Bootstrap Icons, supabase-js, dan ExcelJS ber-`integrity`
  (sha384 berkas npm-nya). Cara menghitung hash versi baru:
  `npm pack <paket>@<versi>`, lalu `openssl dgst -sha384 -binary <berkas> | openssl base64 -A`.
  SheetJS dari `cdn.sheetjs.com` (0.20.3). Versi npm berhenti di 0.18.5,
  yang rentan CVE-2023-30533 & CVE-2024-22363 saat membaca berkas buatan
  orang lain.
- **Anti-bingkai** (`core/anti-bingkai.js`, sesudah `core/csp.js`):
  halaman disembunyikan bila dimuat di dalam iframe situs lain
  (clickjacking). GitHub Pages tidak bisa mengirim X-Frame-Options.
- **Salin ke Excel**: sel berawalan `= + - @` diberi awalan `'`
  (`selAmanRumus`). Nama barang dari CIPL vendor tidak bisa menjadi rumus
  saat ditempel.
- **Lampiran**: jenis berkas diperiksa dari ekstensi (`LAMPIRAN_JENIS`), dan
  Content-Type dikirim sesuai ekstensi itu. Bucket privat, maks. 20 MB,
  dengan daftar jenis yang sama (bukan HTML / SVG / skrip).
- **`.gitignore`**: kunci, `.env`, dump & CSV database, dokumen kerja
  (PDF/Excel/Word/ZIP), dan seluruh `qa/` tidak ikut ter-push. Fixture uji
  berisi teks dokumen asli (NPWP, rekening, email vendor), dan GitHub Pages
  menerbitkan setiap berkas yang di-commit ke internet. `js/config.js` tetap
  di-commit karena kuncinya publishable. Kunci `service_role` /
  `sb_secret_…` dan sandi database tidak boleh ada di repositori ini.

## Pembaruan langsung (realtime)

Simpanan satu pengguna tampil di layar pengguna lain tanpa memuat ulang
halaman (`data/realtime.js`, Supabase Realtime lewat WebSocket -- paket
Free cukup, GitHub Pages tetap cukup). Sekali jalan:
`migration-realtime.sql` mendaftarkan tabel aplikasi ke publication
`supabase_realtime` (aman diulang; pembatal `migration-realtime-
batal.sql`). Keadaannya di menu akun ("Pembaruan langsung": Aktif /
Aktif sebagian / Menyambung… / Belum aktif -- EXIM diberi tahu sekali
per sesi bila migrasinya belum dijalankan).
- **Satu kanal per tabel** (`RT_TABEL`), `postgres_changes_options.wait`
  -- tabel yang belum terdaftar hanya mematikan kanalnya sendiri.
  `hs_tarif_preferensi` mendaftarkan dirinya sendiri di
  migration-tarif-preferensi.sql, jadi tidak ada di migration-realtime.sql.
- **Kabar = pemicu.** Jadwal yang dikabarkan diambil ulang SATU PER SATU
  (`kueriShipments().in("id", ...)`), digabung per jeda
  (`RT_JEDA.jadwal`: barang & terminal transitnya disimpan menyusul),
  dipasang di tempatnya; > `RT_BATAS_TERTARGET` sekaligus (Bulk Import)
  = muat ulang penuh DIAM-DIAM (`loadShipments({ diam: true })`: tanpa
  kerangka muat; gagal -> papan yang ada tetap). Penulis menyiarkan id
  jadwalnya SESUDAH semua tersimpan (`realtimeSiarkanJadwal`; Bulk
  Import sekali untuk semua). Gema simpanan sendiri dilewati
  (`realtimeCatatTulis` sebelum menulis); siaran tidak pernah.
- **Tampilan**: papan (`render()` -- fokus & gulir tetap), Ringkasan,
  panel detail (`segarkanDetailView`), form Ubah jadwal TIDAK ditimpa --
  pemberitahuan + "Muat versi terbaru" (`tandaiFormDiubahLain`), lonceng
  notifikasi, pilihan jadwal & No. AJU di halaman Nomor Dokumen (kotak
  cari yang sedang diketik tidak ditimpa). Nomor Dokumen: salinan Pengajuan Dana dipasangi barisnya
  (`realtimePasangBaris`: `bkTerapkanBaris`, `fsumTerapkanBaris`,
  `lapTerapkanBaris` -- tanpa memuat ulang semua pengajuan), tanda
  "sudah diajukan" dihitung ulang seketika, riwayat digambar ulang
  diam-diam (`renderDocNumHistory({ diam: true })`,
  `realtimeGambarUlang`: ditunda selagi pilihan / menu dipakai, fokus
  kembali), "nomor berikutnya" dibaca ulang tanpa berkedip, pop-up Ubah
  isian / Detail ikut tahu. Pengaturan (`report_settings`) dimuat ulang
  per kunci oleh pemiliknya; Masterlist, HS Code (juga tanda lartas di
  papan), Akun, dan profil sendiri (peran baru langsung berlaku) ikut.
- **Sambung ulang** (laptop tidur, jaringan putus): kabar selama
  terputus hilang -> data yang dipakai dimuat ulang diam-diam begitu
  kanalnya tersambung lagi. Detak sambungan berjalan di Web Worker
  (`config.js`, `realtime.worker`) supaya tab di latar tidak terputus.
- Penjaga terakhir tetap database (nomor dokumen & tagihan ganda) --
  kabar realtime hanya memperpendek jeda layar basi.

## Performa

- **Muat awal, papan & pindah halaman** (23 Des 2026):
  1. form jadwal, Bulk Export / Import & pembantunya (22 berkas) pindah ke
     modul tunda -- skrip inti 2.056 -> 1.682 KB (lihat "Modul tunda");
  2. rincian baris papan dirakit saat barisnya dibuka (`isiRincianPapan`,
     cards.js), bukan untuk semua baris sejak awal;
  3. data papan diminta sebelum skrip lain dimuat bila sesinya masih
     berlaku (`mintaDataAwal`, auth/login-awal.js; dijemput
     `ambilLewatAwal`, config.js) -- hanya ke proyek Supabase penerbit
     sesinya, hanya bila Ingat Saya menyala;
  4. Title Case mengerjakan yang tampil saja; halaman & dialog tersembunyi
     dikerjakan saat senggang / tepat sebelum dibuka (judul-kata.js);
  5. peringkat aturan prediksi diingat (`memoPeringkat`), dan papan
     digambar satu kali saat dibuka, bukan dua kali (kiriman yang sudah
     tiba ditandai sebelum digambar: `tandaiTiba`, data/api.js);
  6. mengetik BL/AWB di Pengajuan Dana tidak menggambar ulang tabel
     Rincian Biaya selama isinya satu nomor (`fundAwbTergambar`).

  Diukur di Chromium, CPU 4x lebih lambat, jaringan 20 Mbps / 40 ms, 300
  jadwal + 400 pengajuan dana, median 7 kali bergantian dengan versi
  sebelumnya:

  | Yang diukur | Sebelum | Sesudah | Beda |
  |---|---:|---:|---:|
  | Pertama dibuka: jadwal pertama tampil | 3.054 ms | 2.450 ms | -20% |
  | Pertama dibuka: layar tersendat (blocking time) | 1.699 ms | 846 ms | -50% |
  | Pertama dibuka: semua modul siap | 4.895 ms | 4.317 ms | -12% |
  | Dibuka lagi: jadwal pertama tampil | 1.564 ms | 1.241 ms | -21% |
  | Dibuka lagi: layar tersendat | 636 ms | 421 ms | -34% |
  | Papan digambar ulang (saring, urut) | 205 ms | 127 ms | -38% |
  | Ganti buku Import / Export | 204 ms | 137 ms | -33% |
  | Kembali ke papan | 309 ms | 224 ms | -28% |
  | Buka form ubah jadwal | 353 ms | 299 ms | -15% |
  | Tiap ketikan di BL/AWB Pengajuan Dana | 15 ms | 6 ms | -60% |
  | Elemen di halaman papan | 8.612 | 5.052 | -41% |
  | Skrip inti | 2.056 KB | 1.682 KB | -18% |

  Tidak berubah berarti (beda di bawah derau ukurnya): tulisan pertama
  tampil, kotak cari papan, panel detail, Nomor Dokumen, tab Pengajuan
  Dana, HS Code, Masterlist, Ringkasan, Cek PIB/PEB; total unduhan +2%
  (fitur baru). Dicoba lalu dibatalkan karena lebih lambat: menunda
  lembar gaya per halaman (docnum, checker, banding, masterlist).
- **Nomor Dokumen -- perpindahan secepat kilat** (`dnSimpanan`,
  views/docnum-view.js): tiap halaman riwayat yang pernah dimuat disimpan
  per KEADAAN (tab|deret|sub-tab|kata kunci|halaman|ukuran|status
  bayar|rentang|tanggal dasar, `dnKunciRiwayat`) dan digambar SEKETIKA saat
  kembali, lalu dibaca ulang diam-diam bila lebih tua dari 15 detik --
  digambar ulang hanya bila isinya berubah, dan tidak sama sekali bila
  yang tampil sudah persis itu (`dnSudahTergambar`). Diambil lebih dulu
  (`dnPrefetch`, saat senggang): halaman berikutnya, sub-tab jenis yang
  tampil, halaman 1 tab jenis lain (sekali), dan apa pun yang disentuh
  kursor / fokus / jari (tab, sub-tab, nomor halaman, ‹ ›, Summary &
  Report). Klik yang jatuh saat prefetch keadaan itu masih berjalan
  memakai jawaban yang sama (`dnSedangDiambil`). Kotak cari: Enter = cari
  sekarang; dikosongkan / kata kunci yang pernah dicari tanpa jeda.
  Summary & Report: salinan seluruh pengajuan (dijaga realtime) digambar
  seketika, dibaca ulang di belakang bila > 15 detik (`fsumAmbilBersama`).
  KEBENARAN: simpanan dikosongkan tiap penulisan dari aplikasi ini
  (terbit, ubah isian, lunas/belum, hapus, name plate) & tiap kabar
  realtime (`dnSimpananBersih`); versinya naik, jadi jawaban yang dikirim
  sebelum penulisan tidak disimpan. Muat Ulang melewati simpanan. Ukur
  (Supabase tiruan berjeda 500 ms, kursor menyentuh 150 ms sebelum klik):
  pindah tab ±520 -> ±15 ms, halaman ±515 -> ±6 ms, sub-tab ±520 -> ±7 ms,
  kembali ke Summary ±525 -> ±9 ms, mengosongkan kotak cari ±825 -> ±15
  ms; Summary pertama & kata kunci baru tetap menunggu jaringan.
- **Desain Peta Laut** (Nov 2026): 259 deklarasi CSS yang pasti kalah
  dibuang dari lapisan lama (gaya terhitung terbukti sama); gerak hanya
  transform & opacity; baris papan menghitung gaya rincian hanya saat
  dibuka (`content-visibility: hidden` di `.papan-rincian-isi`); Title
  Case lewat satu lintasan + MutationObserver, bukan penulisan ulang
  berkala. Ukur (200 jadwal, CPU 4x lebih lambat, median 3 kali): LCP
  ±700 -> ±620 ms, pindah ke No. Dokumen ±260 -> ±170 ms, total blocking
  time setara (±730 ms), heap 13,6 -> 12,1 MB.
- **Simpan form jadwal** (`data/api.js`): jadwal, barang & terminal
  transit ditulis BERSAMAAN (`tungguSemua` menunggu semua jalur sebelum
  melempar galat -- tombol Simpan tidak aktif lagi selagi barang masih
  dihapus/disisipkan). Barang / transit yang sama dengan saat form
  dibuka (`sidikAsalForm` = `sidikIsiJadwal`) tidak ditulis ulang, cukup
  ikut terbaca di jawaban simpan jadwalnya. Jawaban simpan (baris +
  barang + transit) langsung dipasang ke papan (`terapkanJadwalTersimpan`)
  -- tanpa memuat ulang seluruh jadwal; muat penuh hanya bila papan
  belum termuat, ada muat penuh di jalan, atau jawabannya tidak lengkap.
  Ubah isian jadwal saja = 1 permintaan (dulu 5 + muat ulang semua).
- **`:has()`**: jangan di `<html>` / `body`, dan jangan dengan kelas yang
  sering berganti (`.show`, `.d-none`) di argumennya -- tiap pergantian
  di mana pun memeriksa ulang dokumen (terukur ~1 ms per hitung gaya,
  50-100x lebih lambat). Halaman aktif = `html[data-halaman]` (dipasang
  `showPage`); menu salin di kartu = `.ship-card.is-menu-buka`.
- **Ukur teks** (`measureTextWidth`, ui/dom.js) lewat kanvas, bukan
  elemen ukur di DOM: tidak memaksa tata letak.
- **Mulai**: `routerSesudahMuat` tidak menggambar ulang daftar yang
  baru saja digambar `loadShipments` (dan tidak menimpa layar "Data
  tidak bisa dimuat").
- **Jangan memaksa tata letak di tengah penggambaran.** Membaca ukuran
  (getBoundingClientRect, offsetHeight, scrollWidth) sesudah menulis DOM
  memaksa seluruh halaman ditata saat itu juga -- lalu ditata lagi
  sesudah tulisan berikutnya. Yang perlu ukuran diukur di bingkai
  berikutnya (`requestAnimationFrame`: jarak atas kerangka muat, geser
  tab aktif No. Dokumen `dnTabAktifTerlihat`), atau dibaca dari yang
  sudah tersedia (ResizeObserver: `borderBoxSize`). Belum digulir = posisi daftar
  sebelum form tidak perlu mengukur kartu (`catatPosisiDaftar`). Saat
  aplikasi dibuka kini tidak ada pemaksaan tata letak sama sekali (dulu
  ±40ms).
- **Variabel CSS di `<html>` mahal.** Satu saja yang berubah (terdaftar
  `inherits: false` pun), atau gaya `<html>` yang berganti antara nilai
  ber-`var()` dan tidak, membuat gaya SELURUH halaman dihitung ulang
  (±3.500 elemen di papan, sepertiga kerja tombol buka semua). Tinggi bilah
  yang menempel (app-init.js) karena itu ditulis langsung sebagai
  `scroll-padding` dalam px, dan `--lengket-*` hanya ke elemen yang
  membacanya.
- **Mengurutkan teks**: `localeCompare` ber-opsi membangun Collator baru
  di tiap perbandingan (600 nama: 11 ms). Pakai `pembandingTeks(locale,
  opsi)` (helpers.js; 0,3 ms), dibuat sekali di luar `.sort()`.
- **Pencarian daftar**: teks cari tiap jadwal (`cariIsi`, semua kolom +
  barang) diingat selama mengetik (`cariIngat`, core/cari-jadwal.js) --
  dibuang setiap kali daftar digambar ulang karena sebab lain, jadi teks
  basi tidak pernah dipakai.

## Cadangan data (halaman Akun, `features/cadangan-data.js`)

Panel "Cadangan data" di halaman Akun (khusus EXIM), kolom kanan di bawah
Daftarkan akun baru (`.acct-samping`, css/auth.css). Layar <= 991px satu
kolom: Daftarkan akun baru NAIK ke atas Daftar Akun (`.acct-daftar-baru`
`order: -1`, `.acct-samping` `display: contents`), Cadangan data paling
bawah. HP (<= 575px): tiap akun dua baris -- avatar + nama, lalu pilihan
peran + tombol ubah / kata sandi / hapus berdampingan. Modul tunda, sesudah
`views/accounts-view.js`; `showAccountView` memanggil `cadanganSegarkan()`.

- **Unduh cadangan** (`cadanganUnduh`): seluruh baris tiap tabel
  (`ambilSemuaBaris`, `select *`) -> satu berkas Excel (ExcelJS,
  `cadanganSusunBerkas`), satu lembar per tabel, urutan halaman aplikasi
  (`CADANGAN_URUT_LEMBAR`): Jadwal, Jadwal - Barang, Jadwal - Transit,
  Nomor Dokumen, Nomor Urut, Pengaturan (report_settings), Masterlist,
  Masterlist - Baris, Masterlist - Realisasi, HS Code, Kawasan Berikat (bila
  tabelnya ada: `opsional`), Akun (catatan saja).
  Nama lembar ikut bahasa aktif. Lembar "Info" di depan; lembar
  `_skema` (veryHidden) berisi JSON per tabel: `{ tabel, lembar, kunci,
  kolom: [{ n, j, kt, p }] }` -- j = jenis kolom (teks / angka / boolean /
  json; objek, larik, campuran & teks berkarakter tak sah XML -> json),
  kt = sel kosong dibaca "" (kolom yang berisi "" tanpa NULL: NOT NULL
  DEFAULT ''), p = banyaknya sel (teks > 32.000 karakter dipecah ke kolom
  "nama #2", "nama #3"; tidak di tengah pasangan surrogate,
  `cadanganPecah`). Tabel yang belum ada di database dilewati. Waktu
  unduh terakhir di report_settings `cadangan_terakhir` (pengingat di
  panel; >= 7 hari ditandai kuning).
- **Pulihkan dari Excel** (`cadanganBukaBerkas` -> `cadanganUraiBerkas`,
  SheetJS -> `cadanganTawarkan`, pop-up showPrompt -> `cadanganPulihkan`):
  pilih halaman (kotak centang, jumlah baris tiap halaman) & cara --
  `hilang` (bawaan: hanya kunci yang tidak ada, upsert ignoreDuplicates)
  atau `timpa` (upsert). Urutan pulih `CADANGAN_GRUP`: HS Code,
  Pengaturan, Masterlist (dokumen -> baris -> realisasi), Jadwal, Nomor
  Dokumen. Data yang tidak ada di berkas TIDAK PERNAH dihapus.
  Barang & transit (`cadanganPulihkanAnak`): untuk jadwal yang baru masuk
  (`hilang`) / semua jadwal yang ditulis (`timpa`) daftar di database
  DIGANTI daftar di cadangan -- sisipkan dulu (id dari database), hapus
  yang lama sesudahnya; ditolak = daftar lama tetap, per jadwal; bentrok
  kunci unik (23505) = hapus dulu lalu sisipkan, gagal = daftar lama
  dikembalikan. Buku mutasi Kawasan Berikat lewat `kb_pulihkan_mutasi`
  (`cadanganPulihkanMutasi`), hanya menambah yang hilang; `kb_log` catatan saja. Nomor urut (`cadanganPulihkanNomorUrut`) lewat
  `set_document_counter`, HANYA dinaikkan. Akun tidak dipulihkan.
  Kiriman per 200 baris (jadwal 50); kolom belum dikenal (PGRST204 /
  42703 / kolom generated 428C9) dibuang & disebut; rujukan akun yang tidak
  ada (23503 ke users / profiles) dikosongkan (`cadanganAkun`); galat lain
  -> satu per satu, yang tetap ditolak dicatat; sambungan putus / sesi
  habis -> berhenti (`cadanganGalatPutus`). Kolom yang hilang dari lembar
  tidak dikirim (isi database tetap). Laporan per lembar di panel
  (`cadanganGambarHasil`): di berkas / ditambahkan / ditimpa / dilewati /
  gagal (5 contoh, sisanya di konsol); database BARU (semua tabel kosong
  sebelumnya) dengan id angka -> SQL `setval(pg_get_serial_sequence(...))`
  untuk urutan id-nya.
- Lampiran (Storage) tidak ikut di Excel, rujukannya saja.
- **Unduh Lampiran (.zip)** (`cadanganLampiranUnduh`,
  features/cadangan-lampiran.js, modul tunda sesudah cadangan-data.js;
  audit F-07): semua lampiran yang DIRUJUK data -- tahap Progres Dokumen
  & Dokumen Pelengkap jadwal, Bukti Bayar Pengajuan Dana, foto surat --
  serta foto barang HS Code
  (`clKumpulkanRujukan`) -- jumlah & ukurannya ditanyakan dulu (terhitung
  kuota egress Supabase), diunduh satu per satu, lalu dikemas jadi satu
  ZIP tanpa kompresi (`clZipTulis`, CRC-32 sendiri, nama UTF-8, tanpa
  pustaka): `manifest.json` (path, nama, ukuran, jenis, SHA-256,
  dirujuk siapa; lampiran yang dirujuk tapi tidak ada di bucket ->
  `hilang`) + `lampiran-jadwal/<path>`. **Pulihkan Lampiran**
  (`cadanganLampiranPulihkanBuf`): ZIP dibaca di peramban (`clZipBaca`;
  STORE & DEFLATE lewat DecompressionStream -- ZIP yang dikemas ulang
  Windows tetap terbaca), tiap berkas dicocokkan SHA-256-nya (rusak /
  path ".." = dilewati), diunggah HANYA bila belum ada (`upsert: false`;
  yang ada tidak pernah ditimpa); laporan: dikembalikan / sudah ada /
  rusak / ditolak Storage. Pulihkan Excel dulu (rujukannya), lalu ZIP.
  Uji: `qa/cadangan-lampiran-test.js`.

## Pintasan papan ketik: simpan, pindah tab & riwayat

- **Ctrl + S** (⌘ + S) = tombol Simpan form yang sedang dibuka, SAMA PERSIS
  dengan diklik (features/command-palette.js, `tombolSimpanKini`): form
  jadwal, Nomor Dokumen (Terbitkan Nomor / Simpan Perubahan), Name Plate,
  setiap kotak isian, dan bagian yang punya tombol simpannya sendiri. Tombol
  baru cukup diberi `data-pintasan="Mod+S"` -- penanda yang sama dengan
  tooltipnya, jadi tidak ada daftar kedua yang harus dijaga.
  Kotak dialog terbuka: hanya tombol di kotak PALING ATAS; kotak tanpa
  tombol simpan membiarkan form di baliknya. Tombol milik satu bagian saja
  (Atur Nomor Urut, Daftarkan akun): `data-pintasan-wadah="<pembungkus>"`,
  berlaku selama kursor di dalamnya. showPrompt() menandai tombolnya
  sendiri; `tanpaPintasan: true` untuk yang bukan menyimpan. Tanpa tombol
  simpan, Ctrl + S tetap milik peramban, kecuali di halaman form
  (`HALAMAN_FORM`). Yang sengaja tidak ikut: penyimpan bawaan di dalam form
  yang Ctrl + S-nya sudah menerbitkan nomor (susunan cetak CIPL, penanda
  tangan surat). Diuji: qa/des26-test.js.
- **Ctrl + PgUp / PgDn** (juga **Alt + PgUp / PgDn**) = tab INDUK halaman
  sebelumnya / berikutnya, berputar (`TAB_PINTASAN`, `pindahTabHalaman`,
  features/command-palette.js): Jadwal (Semua / Berjalan / Delay /
  Arrived), Nomor Dokumen (jenis dokumen yang terbuka untuk peran ini --
  BUKAN sub-tab riwayat Semua / Billing / Summary / Report, bukan PR / PO),
  form jadwal (4 langkah, bukan tab Data PIB/PEB), Cek Dokumen (menu
  pemeriksaannya), Banding Quotation & Kawasan Berikat (menunya),
  Masterlist (Per baris / Per PIB). Tab DIKLIK (sama dengan
  tetikus); fokus yang ikut tersembunyi pindah ke tab yang menyala. Tidak
  saat dialog / Cari Cepat / panel lonceng / panel detail terbuka; tombol
  yang ditahan tidak berputar. Chrome, Edge & Firefox mencadangkan
  Ctrl + PgUp / PgDn untuk tab PERAMBAN -- di tab biasa tombolnya tidak
  pernah sampai ke halaman; sampai bila aplikasi dipasang (jendela
  sendiri) atau layar penuh. Alt + PgUp / PgDn bekerja di mana pun.
- **Ctrl + H** di Nomor Dokumen = Riwayat <-> Ajukan (`dnPintasanRiwayat`,
  views/docnum-view.js); tombol Control yang sesungguhnya, juga di Mac
  (`data-pintasan="Kontrol+H"`, tuts `kontrol` di ui/tooltip.js).
- **Alt + ←** (⌘ + [ di Mac) = halaman sebelumnya. Milik peramban; halamannya hanya
  memastikan tab, panel & daftar yang memakai tombol panah tidak ikut bergerak -- lihat
  "Kembali ke halaman sebelumnya".
- **Ctrl + F** tidak lagi diambil alih (tetap pencarian peramban); kotak
  cari papan Jadwal (dan kotak cari User Manual) lewat **/**.

## Kembali ke halaman sebelumnya (`ui/jejak.js`)

Satu tombol ← (`.btn-back`, `[data-mundur]`) di semua halaman: di depan judulnya; di
ponsel & tablet di bilah atas yang menempel, jadi terjangkau walau halamannya digulir.
Tooltipnya menyebut tujuannya ("Kembali ke Nomor Dokumen (PO)"); halaman yang dibuka
pertama kali tidak punya tombolnya. Tombol Kembali peramban / ponsel dan Alt + ←
bekerja persis sama, karena semuanya satu jalan: riwayat peramban.

- **Langkah** dicatat di `jejak.daftar` dan nomornya di `history.state`, jadi mundur /
  maju lewat apa pun ketahuan langkah yang mana. Alamat baru (`location.hash = ...`) =
  langkah baru seperti biasa; jenis lain di Nomor Dokumen & Cek Dokumen yang DIKLIK juga
  satu langkah (`jejakLangkah`, dari ui/menu-kartu.js) walau alamatnya sama. Import |
  Export dan Ajukan | Riwayat bukan langkah: ikut sebagai keadaannya.
- **Yang dipulihkan**: posisi gulir semua halaman, dan keadaan yang tidak terbaca dari
  alamatnya (`JEJAK_KEADAAN`): buku, pencarian, saringan, rentang & halaman papan
  (`papanKeadaan` / `papanPulihkan`), buku Ringkasan, jenis + riwayat + sub-tab + halaman
  Nomor Dokumen (`dnKeadaan` / `dnPulihkan`), jenis pemeriksaan. Halaman baru dengan
  keadaan semacam itu: satu baris di sana. Papan yang dibuka dari MENU mulai dari atas.
  Isian yang diketik di Nomor Dokumen tidak disentuh.
- Daftar yang memuat ulang dirinya saat halamannya dibuka harus menampilkan data yang
  sudah ada dulu (HS Code, Akun, Masterlist): daftar yang dikosongkan "Memuat..." tidak
  setinggi tadi, dan gulirnya tidak bisa dipulihkan.
- **Sebelum pindah**, untuk semua cara berpindah: pop-up / panel yang terbuka ditutup
  dulu (`jejakLapisan`, dikirimi Esc), lalu isian yang belum disimpan ditanyakan
  (`jejakPenjaga`: `penjagaForm` form jadwal, `npPenjaga` Name Plate). Peramban sudah
  terlanjur pindah alamat saat kabarnya sampai, jadi langkahnya dibatalkan dulu.
- **Form jadwal** yang disimpan / dibatalkan mundur ke halaman yang membukanya
  (`goBackToList`), bukan menambah langkah ke Jadwal; yang dibuka langsung dari alamatnya
  ke halaman induknya (`JEJAK_INDUK`). Halaman yang tertutup bagi perannya & jadwal yang
  sudah dihapus diganti alamatnya (`gantiHalaman`), jadi tidak tertinggal di jejaknya.
- **Layar sentuh**: ketukan pertama memasang satu langkah penahan di bawah halaman
  pertama, supaya Kembali di sana menutup pop-up, bukan keluar dari aplikasi.
- Jejaknya di sessionStorage (`exim.jejak`): bertahan saat F5, milik satu tab, dibuang
  saat keluar akun. Uji: `qa/jejak-test.js`.

## Kawasan Berikat (`core/kawasan-berikat.js`, `MODUL_KB`)

Persiapan bila perusahaan menjadi Kawasan Berikat (KB). Satu saklar + tanggal
berlaku di halaman #/kb; selama mati TIDAK ADA yang berubah di bagian lain
aplikasi (dijaga qa/kawasan-berikat-test.js). Yang membedakan satu jadwal
hanya dua fungsi, jangan membuat syarat sendiri di tempat lain:

- `bcJadwal(s)` = kode dokumen pabean jadwalnya: "20" PIB, "23", "25", "27",
  "30" PEB, "40", "41". Urutannya: pilihan di form (`dataPabean.jenisBc`),
  kode di nomor ajunya, lalu tanggal pabeannya (`kbTanggalPabean`) dibanding
  tanggal berlaku. Nama & keterangannya `namaBc` / `ketBc`.
- `kbBerlaku(iso)` = aturan KB berlaku di tanggal itu.

| Buku | Sebelum | Sesudah berlaku | Yang ikut berubah |
|---|---|---|---|
| Import | PIB | BC 2.3 | tanpa Billing, ditutup SPPD, Jalur Merah (SPJM) sesudah barang keluar pelabuhan; BM ditangguhkan, PPN & PPh tidak dipungut |
| Export | PEB | PEB | kategori 41 - TPB dari Kawasan Berikat |
| Local Sale | BC 4.0 milik customer | BC 2.7 (bawaan), BC 2.5, atau BC 4.1 | kunci tahapnya tetap `bc40`, namanya dari `labelBcJadwal`; BC 2.5 berbilling |

**Setelan** di `report_settings` kunci `kawasan-berikat` (`KB_KUNCI`): `aktif`,
`mulai`, data perusahaan & penanda tangan, `siap` (centang daftar kesiapan),
`ceisa` (cara kirim, `templat` hasil pencocokan, `fasilitas`). Salinan kecil
`{ aktif, mulai }` di peramban, supaya gambar pertama papan sudah benar.
`kbTerapkan` menggambar ulang papan hanya bila saklar / tanggalnya berubah;
`kbSaatBerubah(fn)` untuk yang lain.

**Database** (`migration-kawasan-berikat.sql`, pembatalnya `-batal.sql`; sudah
diuji di PostgreSQL 16 dengan `profiles.role` teks & enum):

- `kb_dokumen`, `kb_barang`, `kb_mutasi`, `kb_opname`, `kb_konversi`, `kb_aju`,
  `kb_log`. Exim menulis semuanya; PPIC mutasi, opname, barang & konversi;
  role lain membaca. Role baru **`beacukai`** (petugas) hanya membaca tabel
  `kb_` dan setelan `kawasan-berikat` -- `peran_aktif()` TIDAK boleh memuatnya,
  dan migrasinya menolak berjalan bila fungsi itu ditulis "semua selain nonaktif".
- **Buku mutasi hanya ditambah.** Ubah & hapus ditolak pemicunya; yang salah
  dibatalkan `kb_batalkan(transaksi, alasan)` = baris pembalik + tanda
  `dibatalkan` di aslinya. Satu baris barang dokumen hanya bisa dicatat sekali
  (indeks unik `dokumen_id` + `dok_seri`). Saldo tidak pernah disimpan:
  selalu jumlah mutasinya (`kb_laporan_mutasi`).
- `kb_nomor_aju(jenis, kode, tanggal)` membagikan nomor urut dan melewati nomor
  yang sudah dipakai dokumen dari portal. `kb_pulihkan_mutasi` hanya untuk
  Pulihkan dari Excel (baris asli, termasuk nomor & pembatalannya).
- `kb_log` ditulis pemicu database: siapa, kapan, apa yang berubah.

**Halaman** (#/kb/siap, /dokumen, /inventory, /ceisa; lihat kepala berkas
views/kb-view.js). Selama mati hanya Exim & Bea Cukai yang melihat menunya;
begitu menyala semua role. Petugas Bea Cukai hanya punya halaman ini & User
Manual (`rumahPeran`, `bolehBuka`, session.js). Tabelnya belum ada di database
-> halamannya menjelaskan cara memasangnya (`kbGalat`), bagian lain tetap jalan.

**Dokumen BC**: isiannya tabel di kb-aturan.js (`KB_ISIAN`, `KB_BARANG`, `KB_DOK`);
formulir, pemeriksaan, berkas & JSON membacanya dari sana. Peraturan berubah =
ubah tabelnya. Dari jadwal lewat `kbIsiDariJadwal`; statusnya kembali ke jadwal
lewat `kbKeJadwal` (No. Aju, No. SPPB & tahapnya).

**CEISA 4.0 -- YANG BELUM TERBUKTI.** Dokumentasi resminya butuh akun portal,
dan perusahaannya belum punya dokumen TPB sebagai contoh. Karena itu:

- nama lembar & kolom Excel (`KB_LEMBAR`, kb-ceisa.js) mengikuti berkas PIB / PEB
  yang sudah terbukti; **Cocokkan dengan Contoh dari CEISA** membaca satu Excel
  dokumen BC dari portal, lalu urutan lembar & kolom, versinya, dan kode
  fasilitasnya dipakai dokumen berikutnya (`kbCocokkanContoh`);
- alamat & bentuk JSON host to host ada di dua tempat saja: `JALUR` / `HOST` di
  supabase/functions/ceisa/index.ts, dan `kbJsonCeisa` di kb-ceisa.js;
- lingkungan bawaannya uji coba; produksi hanya lewat secret `CEISA_LINGKUNGAN`.

**Jembatan host to host** = Supabase Edge Function `ceisa` (paket gratis cukup).
Peramban tidak pernah memegang kata sandi portal: disimpan pemiliknya di
Edge Functions > Secrets (`CEISA_USERNAME`, `CEISA_PASSWORD`, `CEISA_API_KEY`).
Aksinya `uji`, `kirim`, `status`; pemanggilnya diperiksa Exim setiap kali,
dokumen final hanya bisa dikirim sekali, dan semuanya dicatat di `kb_log`.
Dipasang dengan menyalin kodenya dari tab Koneksi CEISA (**Salin Kode
Jembatan**). Dijawab 401 sebelum sampai ke kodenya = Verify JWT menolak kunci
Supabase yang baru: matikan di pengaturan fungsinya.

**Cek Dokumen** menerima draft Excel BC 2.3: `samakanBc23` (import/excel-bc.js)
menyamakan pihak & kantornya dengan PIB, pungutannya dibandingkan
`cekPungutanBc23`, isian PIB yang tidak ada di BC 2.3 dilewati
(`CEK_TANPA_BC23`), dan yang dicetak lembar koreksinya saja.

## Uji

`qa/engine-test.js` (mesin prediksi, Node `vm`) & `qa/dom-test.js`
(jsdom, seluruh index.html) membaca fungsi langsung dari lingkup global
skrip -- berkas di `js/` tidak punya `module.exports`. Pembantu yang
hanya dibutuhkan uji (halaman CIPL tunggal, riwayat prediksi tiruan,
`isWorkingDayISO`) ada di berkas ujinya, bukan di `js/`.

Uji fitur yang lebih baru berdiri sendiri, satu berkas per fitur, dengan
pemuat bersama `qa/bantu-muat.js` (index.html + modul tunda di jsdom;
`require("./bantu-muat")()` dan penguji kecil `.penguji()`).
`qa/bantu-cepat.js` (dipakai pemuat itu & dom-test) membuat
`querySelector("#id")` di jsdom secepat `getElementById`: dom-test penuh
±11 menit, dulu 45-50. Yang ada: `qa/kartu-tanggal-test.js`,
`qa/multi-invoice-test.js`, `qa/cek-letak-test.js` (tombol "Isi di jadwal" Cek PIB/PEB),
`qa/hscode-coo-test.js` (COO, cetak & Excel HS Code),
`qa/format-nomor-test.js` (format nomor dokumen),
`qa/carrier-dunia-test.js` (maskapai & pelayaran dunia),
`qa/harga-ceisa-test.js` (harga satuan dari draft Excel CEISA),
`qa/buku-pihak-respon-test.js` (buku alamat Pembeli/Penerima invoice &
respon SPPB/SPJM CEISA), `qa/kotak-tanggal-kartu-test.js` (kotak
tanggal kartu berbentuk akhir, lebar tetap, label Est. Delivery),
`qa/invoice-umum-test.js` (pembaca invoice bertabel umum / surveyor LS,
titik dua OCR), `qa/ocr-test.js` (OCR: pra-proses, ARAH HALAMAN 90° /
270° / 180°, kolam pekerja tiruan, dan pembaca tabel forwarder atas hasil
OCR NYATA di qa/fixtures -- termasuk scan WIDE 10 halaman: 4 halaman
lanskap, satu nomor pudar, tarif PPN diselaraskan dengan TOTAL, vendor
tanpa daftar), `qa/fund-export-test.js` (Export Excel Pengajuan Dana:
saringan dialog, format Payment Plan, Invoice Summary & Groupware, tahun
rekap, isi, perataan & format berkas, GRAND TOTAL manual),
`qa/name-plate-test.js` (berat per box & name plate Kumho: hitungan,
PL dibulatkan per barang, cetak A4 4 copy per box, lembar Excel, tempel
& UPLOAD Excel, pop-up Cara kerja, tabel rata tengah & kartu berarea,
Simpan & penyelarasan jadwal),
`qa/jenis-barang-ceisa-test.js` (Goods Category tidak disentuh impor
draft Excel CEISA, PDF PIB/PEB & CIPL), `qa/bawaan-barang-pib-test.js` (nilai bawaan Data PIB
per barang: METODE 1 & T; di Cek PIB/PEB hanya dibandingkan bila draft
mencantumkan isiannya), `qa/xss-test.js` (SAPU XSS: setiap isian teks
jadwal, barang, Nomor Dokumen, HS Code, Masterlist, akun, CIPL & draft
CEISA diisi muatan HTML, lalu papan, detail, form, Ringkasan, notifikasi,
palet, HS Code, Akun, Masterlist, riwayat/Summary/Report Nomor Dokumen,
surat cetak, hasil Cek PIB/PEB & salinan berformat digambar -- tidak boleh
ada teks yang menjadi elemen/atribut, dan muatannya harus tampil sebagai
teks; plus jenis blob pratinjau lampiran lokal), dan
`qa/zona-waktu-test.js` (berjalan di WIB: tanggal yang ditampilkan &
disimpan tanggal lokal, bukan UTC -- mis. mengubah kronologi catatan
pukul 00.00-06.59), dan `qa/po-pr-test.js` (PR & PO: nomor
DDI-YYYYMMDD-SEQ & DDI-PR-YYYYMMDD-SEQ, deret PO per role & riwayat bertab
All, Linked PR (salinan, tanya dulu, salin ulang, PO lama), pencarian di
seluruh isian, penerbitan next_po_pr_number, PPIC, daftar PR basi lewat
realtime, migration-ppic-pr.sql, Doc No Groupware DST-YYMM-SEQ (bawaan &
cetak), cetak PO bentuk form Excel navy -- pita, Vendor | Buyer & Order
Information, Ship-To, tabel 17 baris, format akuntansi, TOTAL, syarat &
tanda tangan, margin 10 mm -- & PR, QTY & Unit rata tengah, OCR PR dari
kata ber-koordinat NYATA `qa/fixtures/ocr-pr-halaman.json`, peran
Purchasing & Engineering, dropdown pembuat dua nama tetap),
`qa/pihak-pasangan-test.js` (tab Parties: Shipper/Seller & Buyer/
Consignee tidak saling timpa), `qa/cipl-pilih-test.js` (nama barang
CIPL berdiri sebagai baris teks sendiri di PDF), `qa/fund-status-pajak-test.js`
(kolom Status Pajak PKP / PTKP Rincian Biaya Pengajuan Dana), `qa/fund-groupware-test.js` (Salin
Groupware: rekening bawaan per vendor, laporan 900 px, gambar Price
Details, salin ganda & gambar),
`qa/cek-fumigasi-test.js` (ISPM & sertifikat fumigasi: pembaca .docx / .doc,
satu sertifikat dalam sebelas susunan Word & Excel, aturan & acuannya, berkas
yang dikenali, jadwal terkait; seluruh datanya rekaan),
`qa/cek-jadwal-test.js` (jadwal terkait terpilih sendiri: tiap jenis nomor, beberapa
jadwal yang cocok, berkas kiriman lain, pilihan sendiri, kartunya; seluruh datanya rekaan),
`qa/hs-foto-test.js` (foto barang HS Code: daftar, tabel, simpan & hapus, penampil,
unduhan, cadangan; Storage & kanvas tiruan), `qa/menu-kartu-test.js` (menu kartu Nomor
Dokumen, Cek Dokumen, Banding Quotation & Kawasan Berikat: kelompok, hak akses, papan
ketik, alamat, ponsel),
`qa/kotak-bertumpuk-test.js` (kotak di atas kotak & di atas panel detail),
`qa/cek-dokumen-test.js` (Cek BL/AWB, Manifes, COO & Asuransi, menu
pemeriksaannya, dan draft PIB/PEB dari PDF, dengan berkas tiruan pengguna yang NYATA di
`qa/fixtures/dokumen` -- item teks pdf.js tiap PDF + tiga CIPL Excel: jenis &
isian tiap dokumen, PDF -> buku kerja CEISA, aturan & ketidaksesuaian yang
memang ada di datanya, koreksi manual, berkas dikenali dari isinya,
kotak B/L-AWB pembanding dari Cek B/L / AWB, jadwal terkait dari berkas nyata),
`qa/simpan-atomik-test.js` (simpan lewat simpan_jadwal & cara lama,
kolom yang dilewati, bentrok: gabung / tanya / Tinjau Dulu, penjaga
perubahan belum disimpan, cek kolom database, batas halaman, toast
bertombol, riwayat di panel detail), `qa/cadangan-lampiran-test.js`
(lampiran dirujuk, ZIP tulis/baca + DEFLATE, unduh & pulihkan),
`qa/riwayat-kartu-test.js` (Nomor Dokumen: kolom No & No. Invoice riwayat
Delivery Order, kartu riwayat ponsel semua jenis + bilah aksi bertulisan,
baris Tanggal PIB | CFR | Asuransi, daftar barang PO / PR bertumpuk di
kotak Detail ponsel, Title Case "supplier-nya" / "482 mm"),
`qa/tarif-preferensi-test.js` (tarif preferensi COO per HS Code + jenis
COO: daftar skema & pengenalannya, aturan hitung -- MFN lebih rendah
menang, belum diketahui 0% --, tarif otomatis dari Tabel Tarif
Preferensi / riwayat, kotak Tarif & pilihan Jenis COO di Daftar Barang,
impor draft CEISA & pencatatannya, COO dari PDF, Cek PIB/PEB, halaman HS
Code & tempelan INSW, migrasi / realtime / cadangan) dan
`qa/cipl-stempel-test.js` (stempel perusahaan di tanda tangan CI, PL & SI:
gambar vektor & PNG, aturan On / Off / invoice lama / PT lain, cetakan,
Excel, sakelar form, kotak Detail).
Sejak 23 Des 2026: `qa/des23-test.js` (perubahan 23 Des pagi),
`qa/des23-malam-test.js` (isi kotak konfirmasi, jarak daftar pilihan,
Description ongkos mobil, CBM tiga desimal, PI / LS & "Selalu", nama hari
libur dwibahasa), `qa/bahasa-mesin-test.js` (catatan, nama isian & nilai
mesin EXIM dalam bahasa aplikasi),
`qa/banding-quotation-test.js` (tarif satuan per kg / W/M / kontainer /
hari / rit, storage gabung & terpisah, terms & jenis transaksi, semua
vendor, halaman Banding), `qa/hitung-biaya-test.js` (Hitung Biaya),
`qa/des24-test.js` (Local Sale: jadwal, pengajuan invoice terpisah, format
& deret nomornya, surat jalan tertaut & Lokal Retur; Master Data Export |
Local & Excel-nya, dropdown nama perusahaan, form jadwal terisi dari Master
Data; baris papan tertutup, teks rentang tanggal; tarif COO semua HS Code), `qa/invoice-dobel-test.js` (No. Invoice dobel
per supplier / customer: form, Bulk Import, database, Partial),
`qa/salin-baris-test.js` (Ctrl+D & Ctrl+Shift+D di semua daftar isian,
Urungkan, baris Diskon, tanpa tombol panah), `qa/judul-kata-test.js` (Title Case:
yang tampil seketika, halaman & dialog tersembunyi saat senggang / tepat
sebelum dibuka), `qa/des26-test.js` (Master Data, cari nomor mobil & buka
semua rincian, In Factory, pemilih invoice Banding Quotation, Ctrl+S,
User Manual -- semua peran, dua bahasa, gambar & penanda lengkap, nama
tombol yang disebut memang ada --, Bulk Import, kapal & voyage CIPL, ETA
sebelum ETD), `qa/modul-tunda-test.js` (SELURUH kerja halaman inti
dijalankan tanpa satu pun modul tunda, tombol `data-tunda`) dan
`qa/permintaan-awal-test.js` (data papan diminta sebelum skrip lain:
hanya ke proyek Supabase penerbit sesinya, hanya untuk sesi yang sama,
selainnya jalan biasa).
Sejak 30 Des 2026: `qa/do-muatan-test.js` (barang per mobil di surat jalan: nomor yang
diketik, bagi rata, daftar & pesannya, cetakan Export & Lokal, pengajuan lama),
`qa/cari-jadwal-test.js` (pencarian papan membaca SEMUA kolom jadwal & barangnya --
kolom baru di `FIELD_MAP` ikut teruji sendiri --, beberapa kata, letak yang cocok),
`qa/lokal-bc40-test.js` (No. Aju, No. SPPB & langkah dokumen Local Sale, juga jalur merah),
`qa/jejak-test.js` (tombol kembali di semua halaman: tujuan, gulir & keadaan yang
dipulihkan, form yang belum disimpan, pop-up, ponsel, F5, keluar akun),
`qa/nopol-jadwal-test.js` (No. Kendaraan jadwal dari surat jalannya: beberapa mobil &
surat jalan, tampilan, form, tidak disalin ke jadwalnya),
`qa/invoice-baca-test.js` (pembaca invoice vendor Pengajuan Dana -- FedEx, DHL, billing
DJBC, Prime -- & unggah beberapa berkas, seluruh contohnya rekaan),
`qa/masterlist-test.js` (Masterlist: kuota, realisasi, PIB parsial, dokumen, Excel, cetak,
peran hanya-baca) dan `qa/dunia-test.js` (data pelabuhan & bandara dunia).
Kawasan Berikat (2 Jan 2027): `qa/kawasan-berikat-test.js` (saklar & tanggal berlaku,
jadwal, form, role, draft BC 2.3; mati = tidak ada yang berubah), `qa/kb-dokumen-test.js`
(isi dari jadwal, pungutan, FIFO, kelengkapan, Excel & JSON bolak-balik, contoh portal,
kirim & status), `qa/kb-inventory-test.js` (mutasi, pembatalan, tujuh laporan, Excel,
cadangan) dan `qa/ceisa-jembatan-test.js` (Edge Function yang sesungguhnya dengan Supabase
& CEISA tiruan; butuh Node 22.13). Tabelnya di memori: `qa/bantu-kb.js`.
`qa/alias-kapal-test.js`: alias kapal & voyage di tiap pemeriksaan, form, dan tombol Tambah Alias.
Jalankan masing-masing: `node qa/<nama>-test.js`.

SEMUA SEKALIGUS (audit F-08): versi pustaka uji dikunci di
`qa/package.json` + `qa/package-lock.json` (jsdom 26.1.0, ExcelJS 4.4.0,
JSZip 3.10.1, SheetJS 0.18.5 -- hanya untuk uji, membaca berkas sendiri;
aplikasinya memakai SheetJS 0.20.3 dari cdn.sheetjs.com), Node 20+.
`cd qa && npm ci && npm test` (`qa/jalankan-semua.js`: tiap berkas di
proses sendiri, dom-test paling akhir, ringkasan + kode keluar 1 bila ada
yang gagal; `npm run test:cepat` tanpa dom-test; `--hanya` / `--tanpa
<nama>`). CI di GitHub tidak dipakai: `qa/` sengaja tidak di-push
(fixture berisi dokumen asli) -- jalankan di komputer sebelum push.

Hasilnya sama di berkas ber-LF maupun ber-CRLF (Windows): `qa/dom-test.js`
membaca semua teks sumber lewat `bacaTeks` (akhir baris dijadikan LF).
Contoh dokumen nyata (`qa/fixtures/`) tidak selalu ikut paket
(`qa/paket-bersih.js`), jadi dibaca lewat `bacaOpsional`
(`qa/bantu-muat.js`, dom-test punya sendiri): ujinya DILEWATI (`~`), bukan
gagal, bila berkasnya tidak ada. Uji yang membaca berkas migrasi SQL sudah
dihapus: berkasnya memang tidak ada di paket, jadi tidak pernah berjalan.

## Pembaruan Desember 2026 (ringkasan)

Perubahan putaran ini, dengan berkas tempat aturannya diuraikan:

- **Audit 6 Des 2026** (lihat "Simpan atomik, bentrok, riwayat & cek
  database" dan "Keamanan"): simpan jadwal satu transaksi
  (`simpan_jadwal`), cek bentrok per kolom dengan `versi`, penjaga
  perubahan belum disimpan, cek kolom database di menu akun, batas
  pengambilan data jadi galat, riwayat perubahan di panel detail,
  cadangan lampiran .zip, uji penetrasi / audit RLS / ekspor skema,
  paket bersih untuk dibagikan, pustaka uji terkunci + `npm test`.
- **Uji penetrasi tanpa alarm palsu pemicu** (qa/uji-penetrasi.sql) +
  `migration-masterlist-usages-rls.sql` (tulis realisasi Masterlist hanya
  EXIM, kebijakan RESTRICTIVE). Lihat "Keamanan".
- **Halaman Akun di layar sempit** (css/auth.css): Daftarkan akun baru di
  atas Daftar Akun; di HP pilihan peran & tiga tombolnya satu baris.

- **Cetak PO bentuk baru** (po-print.js, po-form.js): mengikuti form Excel
  pengguna, warna navy, margin 10 mm, 17 baris; Unit Price, Amount &
  TOTAL berformat akuntansi; Doc No Groupware DST-YYMM-SEQ tebal di kanan
  judul PURCHASE ORDER (tempat "OFFICIAL PROCUREMENT DOCUMENT"); kotak
  tanda tangan hanya "For and on behalf of", ruang tanda tangan, nama &
  jabatan (tanpa garis samar & baris Date). Notify Party, Carrier & SAY
  tidak tercetak.
- **Pengajuan Dana**: kotak Incoterms (jaga-jaga incoterm jadwal belum
  diisi) -- terisi sendiri dari jadwal ber-BL/AWB sama, dipakai kolom Terms
  Excel / gambar Groupware. Kolom Rincian Biaya "PKP" kini "Status Pajak"
  dengan pilihan PKP (bawaan) / PTKP. Gambar Price Details: judul kolom "Invoice /
  Debit Note".
- **Invoice**: email salah ketik info@dynamicdesing.co.kr di data
  tersimpan dibetulkan saat dibaca & dicetak (invoice-pihak.js).
- **PDF CIPL** (cipl-tata.js sel `pilih`): klik tiga kali pada nama barang
  memilih nama itu saja (TYRE ... ujungnya), siap disalin & dicari.
- **PO**: nomor No. hanya di baris yang berisi barang.
- **Tiket nomor** (docnum-view.js `dnPasSatuBaris`, css/peta-laut.css):
  Nomor Berikutnya & nomor yang baru terbit SATU BARIS -- hurufnya
  mengecil seperlunya; nomor terbit & tombol Salin (ikon saja) sebaris.
- **Surat Pengajuan Dana** (fund-request-print.js `frModaBagian`): baris
  bagian per BL/AWB berlabel "AWB No. : ..." / "BL No. : ...".
- **Laporan Groupware** (fund-export-groupware.js, fund-groupware-gambar.js):
  laporan 900 px dengan Price Details sebagai gambar tabel Excel, rekening
  bawaan per vendor (bersama, realtime), disalin sebagai kode HTML.
- **Excel Groupware** (fund-export.js): gaya & lebar persis Dummy.xlsx,
  Abadi 14, tinggi baris mengikuti teks, baris TOTAL per mata uang.
- **Bagi Rata Freight + Insurance** pindah ke halaman Cek PIB/PEB
  (checker-view.js, css/checker.css): + untuk PIB, − untuk PEB, hanya nilai
  pemeriksaan (sejak 18 Des 2026 sebanding nilai barang seperti CEISA, lihat
  di bawah).
- **Parties tidak saling timpa** (core/data-pabean.js): Seller / Consignee
  yang namanya sudah diganti ke pihak lain tidak lagi menyalin alamat
  Shipper / Buyer; beda tulisan ("CO.,LTD" / "CO., LTD") tetap pihak sama.
- **Papan**: Est. Delivery / Stuffing menulis NAMA HARI di bawah tanggal
  (asal Auto / Manual di tooltip; render/cards.js). Peta login: label asal
  "Jakarta" (index.html).
- **OCR invoice Prime** (import/ocr.js, ocr-pekerja-olah.js,
  fund-invoice-import.js): gambar abu-abu bersih (PGM) untuk Tesseract,
  batas piksel halaman, desimal terpisah disambung, HAWB / B/L Prime,
  arah transaksi dari judul cabang, AMOUNT dikoreksi dari RATE bila VAT
  membuktikannya, hasil baca diingat selama halaman terbuka.
- **Pengajuan Dana** (fund-lines.js, docnum-detail.js,
  fund-request-print.js): Status Pajak penagih per baris -- PKP (bawaan) /
  PTKP, Perusahaan Tidak Kena Pajak (dulu "Non PKP"; nilai tersimpan tetap
  `nonpkp`) -- & tarif PPH 23 per baris, total
  bagian yang bisa diubah sendiri, judul SHARE PER AWB / BL menurut moda.
- **Performa**: judul-kata.js lebih ringan (lihat Peta file); kode & CSS
  yang tidak terpakai dibuang.
- **Uji**: qa/pihak-pasangan-test.js, qa/fund-groupware-test.js baru; uji
  migrasi SQL yang tidak ada di paket dilewati, bukan gagal.
- **Halaman Cek PIB/PEB bertab** (gaya tab Nomor Dokumen): PIB/PEB, BL/AWB,
  Manifes, COO, Asuransi (views/cek-dokumen-view.js, features/cek-dokumen.js,
  import/dok-angkut.js, css/checker.css). B/L-AWB <- CIPL; Manifes <- B/L-AWB
  (CIPL melengkapi TAX ID & alamat); COO <- B/L-AWB + CIPL; Asuransi <- B/L-AWB +
  CIPL. Lima status bertulisan (Tidak Cocok, Belum Lengkap, Perlu Konfirmasi,
  Cocok, Tidak Berlaku), asal tiap nilai (dokumen · kotak · halaman), daftar
  "Perlu Ditindaklanjuti", koreksi manual per baris, Salin Temuan & Unduh
  Excel. Berkas satu kiriman boleh diseret sekaligus ke kotak / tab mana pun:
  dikenali dari isinya. B/L-AWB yang dimuat juga mengisi kotak B/L-AWB
  pembanding tab PIB/PEB (sesudah jadwal terkait).
- **Draft PIB/PEB dari PDF** (import/pdf-ceisa.js): PDF PIB / PEB dibaca
  SELURUH isinya menjadi buku kerja CEISA tiruan, lalu diperiksa dengan
  pembaca & aturan yang sama dengan Excel CEISA (checker-view.js
  `cekBacaDraft`). Nomor invoice PEB yang berspasi tidak lagi terpotong di
  impor jadwal (pdf-peb.js `parsePebDocTable`).
- **Saringan jadwal terkait** Dalam Proses / Semua di Cek PIB/PEB: Semua ikut
  menawarkan jadwal yang sudah selesai (sejak 29 Des 2026 hanya untuk mencari
  sendiri; yang bernomor sama terpilih apa pun statusnya).
- **Mesin EXIM** (`splitRepeatedCartons`): tabel berat per box Kumho yang
  terbaca sebagai baris PL tambahan (C# berulang, tanpa qty) tidak lagi
  dijumlahkan dua-tiga kali ke barang bernama mirip -- jadi tabel berat tepat
  per karton.

### 15-18 Des 2026

- **Cetak surat tanpa kepala/kaki peramban** (surat-bc.js): `@page { margin: 0 }`
  -- jalur file:///, judul & "1/2" tidak ikut tercetak; tepi kertas kini dari
  tabel lembar (`.tepi-atas` 15 mm di atas kop tiap halaman, `.tepi-bawah`
  25 mm di kaki, `.jarak-kop` 8 mm di bawah kop -- halaman lanjutan tidak
  menempel ke kop).
- **Permohonan Temporary Export** (surat-bc.js, surat-bc-word.js, index.html):
  jenis surat ke-6, SATU pengajuan berisi tiga surat -- Surat Permohonan
  Ekspor Sementara, Surat Kuasa PPJK (2 halaman seperti contohnya) & Surat
  Pernyataan (tabel barang NO | NAMA BARANG | SERIAL NUMBER | JUMLAH);
  ditautkan ke JADWAL EXPORT lewat AWB (`#dnSuratEksporSearch`, mode
  `export-awb`), nilai, koli, berat, negara tujuan & barang terisi dari
  jadwal. Kop, ruang meterai 10.000 & tanda tangan seperti surat lain; semua
  tanda tangan tunggal di KANAN.
- **Jadwal tertaut surat = AWB / B/L** (docnum-view.js `dnAwbJadwal`,
  saran-jadwal.js `saranModeAwb`), bukan nomor invoice.
- **Riwayat Surat**: kolom No (urut) di samping "Nomor Surat"; kotak centang pilih-banyak
  dirancang ulang (`.dn-centang`, baris terpilih bergaris navy, bilah
  pilihan melayang di bawah bilah atas).
- **Cek PIB/PEB**: transit PIB memakai LEG KEDUA (kapal/pesawat yang tiba
  di Indonesia); ikon corong saringan jadwal dibuang; tombol Periksa di
  kanan. FREIGHT + INSURANCE PER BARANG kini SEBANDING NILAI BARANG seperti
  CEISA (`cekBagianBarang`: (F + I) × nilai ÷ jumlah nilai) -- dulu dibagi
  rata ÷ N barang (selisih 0.13 dengan draft PEB contoh). Pilihannya kini
  "Bagi per Nilai Barang".
- **Tampilan HP** (css/peta-laut.css, css/docnum.css, css/checker.css):
  judul No. Dokumen & Cek disembunyikan, tombol Ajukan/Riwayat dua kolom
  selebar layar; kartu riwayat ditata ulang per jenis (Invoice: tanggal &
  nilai paling bawah; DO: Tujuan di tempat Tanggal, Tanggal turun bersama
  Pemohon; Dana: lebih tenang), tombol aksi di kanan; kurs Cek selebar
  layar; judul Overview satu baris, Export/Import selebar layar.
- **Pengaturan Cetak CIPL** (cipl-atur.js baru, index.html): Mold /
  Non-Mold (sub-judul Goods Description "Description info : PTN, SIZE, MOLD
  NO" ikut / hilang), nama PT tanda tangan (bawaan PT. DYNAMIC DESIGN
  INDONESIA), Other References BANKER / ACCOUNT NO. di CI komersial bila
  diisi, saklar Name Plate / Name Plate 2 / SI / Other References (bawaan
  semua On), warna Name Plate 2; PRESET tersimpan (report_settings
  `cipl-pengaturan`, realtime) -- bawaan, per customer.
- **Name Plate untuk SEMUA invoice** (name-plate.js, name-plate-view.js):
  antar plat celah TIPIS seperti lembar contoh pengguna (19 Des 2026: Name
  Plate 1,5 mm / dua baris Excel 2,1 pt, Name Plate 2 1,6 mm / baris 4,5 pt;
  tiap plat berbingkai sendiri); cetak CIPL = CI, PL, Name Plate
  (halaman A3 bernama di dokumen A4 yang sama), Name Plate 2, SI -- tanpa
  data name plate: CI, PL, SI. NAME PLATE 2 (`np2*`): satu label per barang
  seperti lembar "Name Plate 2" (ITEM, CARTON, SHPR, CNEE, DEST, CI NO),
  4 per A4 (19 Des 2026 siang: 3 per A3 tegak selebar Name Plate 1),
  warna pilihan; juga lembar Excel "NAME PLATE 2". Goods
  Description CIPL rata tengah, dibungkus sebelum kolom kanan.
- **Pengajuan Dana**: Trucking -> Rincian bawaan "Payment Request -
  Invoice <Vendor> Trucking Charges (Mold Delivery to <Customer>)"
  (fund-rincian.js), label BL/AWB jadi "DO" (fund-lines.js,
  fund-invoice-review.js), Payment Information Groupware METHOD | DO/SJ,
  BILL NUMBER | DO/SJ DATE, INVOICE DATE | DUE DATE (fund-invoice-summary.js;
  tanggal DO/SJ dari nomor DO tab DO). Pop-up tinjau invoice: Tanggal & Jatuh
  Tempo selebar kolomnya (jarak ke BL/AWB sama dengan antarkolom lain,
  css/docnum.css). Export: rentang tanggal "Tanggal Terbit" (Issued Date =
  doc_date; fund-export.js `FEX_DASAR`); kolom Excel Groupware "Invoice /
  Debit Note".
- **Data PIB/PEB** (core/data-pabean.js, data-pabean-form.js): Status
  perusahaan bernomor "1 - KOPERASI" ... "10 - LAINNYA" (nilai tersimpan
  tetap namanya; kode angka draft dikenali); API importir bawaan "2" (API
  P); Bank Devisa Hasil Ekspor bawaan TRANSAKSI_TUNAI; Negara Asal barang
  Export bawaan ID - Indonesia (core/helpers.js `newItem`, juga impor CIPL
  tanpa negara, apply-to-form.js).

### 19 Des 2026

- **Customs Declaration** (surat-bc.js, surat-bc-word.js): judul "Power of
  Attorney For Customs Declaration" jadi "Customs Declaration"; Letter of
  Insurance Value ikut di pengajuan yang sama (sekali buat, bawaan "ya");
  CFR VALUE = total invoice + freight (`suratNilaiCfr`).
- **Cek PIB/PEB: F + I per barang menurut pembagian DRAFT** (checker-view.js
  `cekAlokasiDraft`, exim-engine.js `draftAllocation`): draft CEISA membagi
  Freight + Insurance sendiri (draft PEB nyata 505.88 atas 14 barang = 36.00
  per barang, sisanya di satu barang). Bila jumlah bagian tiap barang tepat
  = F + I draft, bagian itulah yang dipakai -- tidak lagi "beda" padahal
  total invoice + freight + insurance sudah sama; selain itu sebanding
  nilai seperti 15-18 Des.
- **Tampilan HP**: tanggal Overview di kanan atas; kartu Pengajuan Dana:
  kepala "Billing/Invoice" (dulu "Nomor Billing/Invoice"), Nilai sejajar
  Billing/Invoice, lencana Unpaid/Belum Lunas kembali di kanan atas
  (css/docnum.css, kisi dua lajur; kartu < 310px: lencana turun sebaris
  vendor).
- **Groupware Trucking** (fund-invoice-summary.js `gwLampiran`): attachment
  "1. Invoice <Vendor> 2. Delivery Order 3. Purchase Order".
- **Alias vendor di laporan** (fund-vendor-aturan.js `alias`,
  `fundNamaLaporan`, `fundNamaVendorAlias`): WIDE = PT. Wide Logistics,
  PRIME = PT. Prime Freight Indonesia -- Groupware, Invoice Summary
  (COMPANY), Export Excel & salin-tempel memakai aliasnya (huruf kapital
  bila payee diketik kapital).
- **Name Plate**: hanya tercetak bila berat di halaman Name Plate sudah
  diisi; Detail invoice menyebut alasannya. Name Plate 2 tidak memuat
  berat: sejak 24 Des 2026 tercetak menurut sakelarnya saja. Sakelarnya sendiri tidak dikunci
  (sejak 23 Des 2026 semua sakelar CIPL bawaannya On).
- **Name Plate 2 = lembar contoh pengguna** (name-plate.js `NP2_*`): lebar
  kolom dari Excel contoh (font Normal Dotum 11 -> 9 px per karakter:
  3.44 | 16.93 | 5.29 | 105.31 | 3.44 mm, label 134.4 x 63.0 mm), tinggi
  baris sama, jarak ITEM "255/40R18    PS72                    S03"
  (`NP2_SELA_ITEM`), Calibri tebal; Excel "NAME PLATE 2" ikut.
- **PR & PO terpisah + Linked PR** (index.html, po-form.js, pr-ocr.js,
  po-print.js, docnum-detail.js, docnum-view.js): tab PR sendiri
  (Permintaan Nomor PR, "Isi dari PR (PDF / scan)" pindah ke sini, Tanggal
  Permintaan = tanggal PR); tab PO memilih **Linked PR** -- daftar nomor PR
  yang sudah terbit (PR yang sudah dipakai PO lain ditandai), barang /
  spesifikasi / qty / satuan / catatan / harga perkiraan & supplier
  tersalin ke PO tanpa mengetik ulang; PO yang sudah diubah sendiri ditanya
  dulu; "Salin ulang dari PR". PO menyimpan prId, nomor & salinan isian PR
  (cetak PR & Groupware PO), salinan diperbarui dari PR-nya tiap PO dibuka.
  PO lama (PR & PO di satu pengajuan) tetap membawa PR-nya. Riwayat PR:
  Cetak PR & "Buat PO dari PR Ini".
- **PO bernomor per role** (lihat "Nomor dokumen"): Seri Nomor di kepala
  panel PO; riwayat bertab All | EXIM | Purchasing | Engineering.
- **Cari di PR & PO menyisir SELURUH isian** (docnum-view.js
  `dnCocokSemuaIsian`, `dnAmbilSemuaRiwayatSimpan`): nomor, tanggal,
  supplier, catatan, daftar barang (nama, spesifikasi, qty, harga) --
  semua kata harus ada, tanda baca diabaikan, kata tidak dicocokkan
  melintasi dua isian; seluruh riwayat dibaca sekali lalu disimpan 30
  detik (pengetikan berikutnya tanpa ke database).
- **Peran PPIC** (session.js `PERAN.ppic`, `bolehPr`, accounts-view.js):
  seperti Viewer (lihat saja + Tanggal Dibutuhkan di Pabrik) + halaman PR &
  PO, membuat & mengubah PR; PO hanya dilihat. Halaman Akun: hitungan
  "akun PPIC", urutan peran Exim, Engineering, Purchasing, PPIC,
  Marketing, Finance, Viewer, Nonaktif. Database: migration-ppic-pr.sql.
- **Audit**: Seri Nomor PO Purchasing / Engineering dulu membaca fungsi
  peran yang tidak ada (selalu deret EXIM) -- kini `peranSaya()`; PO lama
  tidak lagi menyimpan prId kosong; kepala panel semua jenis setinggi sama
  (47px; tombol "Isi dari PR" 38 -> 34px); kode mati dibuang
  (`tagPiHtml`, `suratGabung`, `.sb-pilih-foto`, `.po-langkah*`, sisa
  pemanggilan `poTampilkanBagianDari`).
- **19 Des siang -- audit tampilan Nomor Dokumen** (uji:
  qa/riwayat-kartu-test.js):
  - Customs Declaration: Tanggal PIB | Nilai CFR | Nilai Asuransi SATU
    baris rapat (`.sb-asuransi.fl-bertanggal`) -- tanggal selebar
    tanggalnya, kedua nilai berbagi sisanya (dulu jarak PIB date ke CFR
    terlalu jauh).
  - Riwayat Delivery Order berkolom No & **No. Invoice** (`dnInvoiceDo`:
    invoice jadwal tertaut -- semuanya, dipisah " / " -- sama dengan REF
    cetakan Surat Jalan; tanpa jadwal: Referensi isian lama). Kelasnya
    `dn-col-rujukan` (nomor rujukan, bukan judul kartu) -- `dn-col-billing`
    tetap khusus Pengajuan Dana di kepala umum.
  - Teks ringkas riwayat (kolom utama, mis. Surat "Inv DD-DI26121101"):
    nomor bertanda hubung tidak dipatahkan di tanda hubungnya
    (`dnTeksUtuh`, `.dn-utuh` nowrap).
  - KARTU RIWAYAT PONSEL dirombak untuk semua jenis (css/docnum.css
    `@container dn-riwayat (max-width: 559.98px)`): nomor + status di
    kepala (lencana bayar / Doc No PO di kanan atas), pihak utama,
    keterangan sekunder berikon (tujuan invoice, barang PO, vendor PR),
    pasangan label kiri / kanan (tanggal & nilai rata kanan), pembuat +
    departemen, lalu BILAH AKSI selebar kartu bertulisan Detail | Cetak |
    Lainnya (44px, `.dn-act-teks` -- hanya di kartu). Riwayat < 290px:
    lencana di atas nomor. Tanpa elipsis.
  - Judul "Riwayat Nomor Terbit" (disembunyikan di ponsel); tepi panel di
    ponsel 16px; kotak tanggal form selebar baris di ponsel; penanda tangan
    Surat Jalan selebar baris; jarak baris atas form PO.
  - Judul form "Permintaan Nomor Pengajuan Dana" (dulu "... Permintaan
    Dana"), nama jenis di Detail / pesan = "Pengajuan Dana" (sama dengan
    tabnya).
  - Kotak Detail: daftar barang PO / PR di ponsel bertumpuk -- nomor
    menggantung, nama, spesifikasi, Qty / Unit Price / Amount berlabel,
    Catatan / Supplier, TOTAL satu baris (sel `dnd-k-*` + `data-label`) --
    tanpa tabel yang digeser ke samping; spesifikasi & catatan tampil
    persis seperti diketik (`data-tanpa-judul`); Seri Nomor PO tidak
    diulang di badan (sudah jadi nama jenis di kepala, "PO Purchasing");
    No. Pembelian yang sama dengan PR Tertaut tidak ditulis dua kali.
  - Title Case (ui/judul-kata.js): akhiran bertanda hubung tetap kecil
    ("supplier-nya", `JK_KLITIK`), satuan ukur sesudah angka tetap kecil
    ("482 mm", "12 kg", `JK_SATUAN`).
- **Name Plate 2 di A3 tegak, TIGA label per lembar** (name-plate.js
  `NP2_CETAK`, `np2Skala`): lebar label = lebar Name Plate 1 (277 mm),
  seluruh ukuran contoh diperbesar seragam x2,053 (kolom, huruf, tinggi
  baris, jarak); halaman `@page np2` A3; dokumen CIPL dengan Name Plate 2
  saja tetap A3. Excel "NAME PLATE 2": kertas A3 tegak, skala 205%, pindah
  halaman tiap 3 label.

### 21 Des 2026

- **Tarif preferensi COO** -- tidak semua COO membuat BM 0%: tiap skema
  (Form D / ATIGA, Form E / ACFTA, Form AK / AKFTA, IK-CEPA, IJEPA, AJCEP,
  AIFTA, AANZFTA, IA-CEPA, RCEP per mitra, ...) punya tarif sendiri per HS
  Code (mis. 5% dari MFN 15%).
  - Jenis COO per barang (`skb[].skema` fasilitas E-COO; lartas.js
    `SKEMA_COO`, `skemaCooDari`, `skemaCooDariFasilitas`, `skemaCooNegara`):
    dipilih di Fasilitas Daftar Barang (jenis untuk negara asal barang di
    atas; satu-satunya langsung terpilih), terbaca dari e-COO PDF (FTA /
    Form / negara penerbit) dan dari KODE FASILITAS dokumen COO draft CEISA
    (54 = ACFTA, 55 = AKFTA, 06 = ATIGA, 72 = IK-CEPA, 69 = RCEP menurut
    negara asal ...; referensi-ceisa.js ikut 66, 72, 73, 74, 76).
  - BM barang ber-COO = TARIF PREFERENSI-nya (`skb[].tarif`;
    customs.js `tarifBmBarangBerlaku`): MFN yang lebih rendah menang (PMK),
    belum diketahui = 0% seperti dulu. Kotak Tarif Daftar Barang barang
    ber-COO menampilkan & menerima tarif preferensi (hijau = otomatis, biru =
    diketik, kuning = belum diketahui); MFN barang tidak tertimpa.
  - Sumbernya TABEL TARIF PREFERENSI bersama (`hs_tarif_preferensi`, unik
    HS + jenis COO; migration-tarif-preferensi.sql + pembatalnya, RLS:
    baca akun aktif, tulis EXIM; realtime; ikut cadangan HS Code), lalu
    riwayat jadwal lain. Terisi sendiri dari draft CEISA yang diimpor
    (`catatTarifPreferensiDraft`: tarif BM barang ber-COO di BARANGTARIF),
    dan dari halaman HS Code: tab Tarif COO di kotak Tambah / Ubah, satu
    kotak per jenis COO, "Buka INSW" (insw.go.id/intr, HS disalin) + kotak
    tempel yang membaca tabel tarif INSW (`bacaTempelTarifPreferensi`). INSW tidak
    punya API publik yang bisa dipanggil dari aplikasi -- jadi tempel, bukan
    ambil otomatis.
  - Cek PIB/PEB: tarif jadwal barang ber-COO = tarif preferensinya;
    dokumen preferensi draft dikenali dari kode fasilitasnya.
- **Cek PIB/PEB: nomor COO / SKB PPh** (checker-view.js): dokumen fasilitas
  di draft CEISA yang BELUM BERNOMOR (COO / SKB belum diinput di CEISA)
  selalu BEDA -- di baris Fasilitas & No. Urut tiap barang
  (`cekBarisFasilitasBarang`, juga bila jadwalnya sama-sama tanpa nomor)
  dan di bagian Fasilitas & Izin (`cekBarisFasilitas`, juga bila belum ada
  barang jadwal yang ditandai); catatannya menyebut jenis & No. Urut-nya.
  Nilai baris Fasilitas & No. Urut = NOMORNYA SAJA
  ("KET-00001/PPUT-CT/KPP.2211/2026", bukan "PPH KET-00001/..."), nomor
  kosong tertulis "Tanpa nomor"; jenisnya tetap di catatan No. Urut.
- **Kronologi & Catatan kartu jadwal** (css/components.css): jam tidak lagi
  berjarak jauh dari catatannya -- kolom jam selebar jam terpanjang
  (subgrid: semua baris tetap lurus), dulu kolom tetap 9.5rem.
- **Stempel perusahaan di CIPL** (features/cipl-stempel.js, baru):
  sakelar "Stempel Perusahaan" di Pengaturan Cetak CIPL (`ciplStempel`,
  bawaan On untuk invoice baru; invoice lama Off -- tercetak seperti
  dulu). On = stempel PT Dynamic Design Indonesia 30 mm di ruang tanda
  tangan CI & PL (rata tengah, di bawah nama PT, di atas garis Authorized
  Signature; hanya bila penanda tangannya PT DDI) dan 19 mm di atas SIGN &
  STAMP Shipping Instruction -- cetakan (gambar VEKTOR, tajam di printer
  mana pun) & Excel (PNG). Gambarnya digambar ulang bersih: monogram dari
  geometri logo kop yang dicocokkan, teks huruf persegi-bulat miring.
- **Surat Jalan Lokal** (features/surat-jalan-lokal-print.js): baris tabel
  = banyak barangnya (tanpa baris kosong pengisi), Total tepat di bawah
  barang terakhir (`tfoot` tabel barang tampil sebagai row group -- tidak
  berulang di tiap halaman), tanggal & tanda tangan tetap di DASAR halaman
  (`.l-lentur` mengisi sisa `.sheet` 253 mm; margin 18 / 18 / 25 mm seperti
  PO lewat `.halaman` thead/tfoot, `SJL_MARGIN`). Ruang tanda tangan
  setinggi stempel (`SJL_RUANG_TTD_MM` 28 = stempel 24 mm + 4). Sakelar
  **Stempel Perusahaan** di form DO Lokal (`doStempel`, stempel di kotak
  Delivered by; bawaan On, DO lama Off -- `data-dn-lama="tidak"`: isian
  yang tidak ada di payload lama diisi nilai lamanya saat DO diubah,
  docnum-view.js). `sjlIsiKertas`, `SJL_MIN_BARIS` & baris kosong
  dibuang; `siapkan` kotak cetak hanya Export (`sjIsiKertas`).
- **Peti kemas: No. Kontainer, No. Seal & Tipe Kontainer** (dulu satu
  isian "Container/Seal Number"): kolom baru `seal` & `container_type`
  (`migration-kontainer-seal.sql` + pembatalnya; KOLOM_OPSIONAL -- sebelum
  dijalankan jadwal tetap tersimpan tanpa keduanya). No. Kontainer tetap
  "NOMOR / UKURAN / MUATAN" per kontainer ("FFAU8190213 / 40 / FCL").
  KODE JENIS KONTAINER CEISA 8 = FCL, 7 = LCL, 4 = Empty
  (`muatanDariKode`; Jenis Muatan berpilihan Empty, prediksi Empty = FCL).
  Tipe = KODE TIPE KONTAINER (`TIPE_KONTAINER`: 1 General/Dry Cargo ... 8
  Isotank, 99 Lain-lain; `kodeTipeKontainer`, `labelTipeKontainer`,
  `teksTipeKontainer`), diisi impor draft CEISA bila semua kontainernya
  satu tipe. Kartu depan: nomor (+ muatan bila belum tertulis), di
  bawahnya redup tipe & "Seal ..."; juga detail, Gabung Jadwal, pencarian
  (No. Seal), Data PIB/PEB (Tipe Peti Kemas). Cek PIB/PEB membandingkan
  KODE TIPE KONTAINER draft dengan Tipe Kontainer jadwal (beda = MISMATCH,
  belum diisi = INFO). Hanya kiriman laut (`segelKiriman`,
  `tipeKontainerKiriman`).
- **Cek Dokumen: jadwal terkait jadi acuan cadangan** (cek-dokumen.js
  `cdAcuanJadwal`, `cdAtau`, `cdNamaAcuan`): isian ACUAN yang tidak
  tercantum di CIPL / B/L -- atau dokumen acuannya belum dimuat -- diambil
  dari jadwal yang ditautkan di tab PIB/PEB: nomor & tanggal Master /
  House B/L-AWB (nomor yang sama dengan dokumennya didahulukan), invoice &
  tanggalnya, kapal / penerbangan (manifes inward: kapal kartu Transit
  terakhir), ETD, pelabuhan, incoterm (freight prepaid / collect),
  kemasan, berat (jumlah berat barang), peti kemas & segel, jenis muatan,
  HS, barang, negara asal, valuta & nilai (asuransi: 110% nilai barang
  jadwal). Dokumen yang DIPERIKSA tidak pernah diisi dari jadwal. Nilai
  jadwal bertanda "Jadwal · <isian>", catatannya "Tidak tercantum di CIPL;
  acuannya dari jadwal.", judul hasil "B/L ← CIPL + Jadwal". Tab dokumen
  tetap diperiksa dengan jadwal saja bila acuannya belum dimuat
  (`cdvSiap`, kalimat keadaan menyebut jadwalnya). B/L: peti kemas & segel
  dibandingkan dengan No. Kontainer & No. Seal jadwal, layanan CY / CFS
  dengan Jenis Muatan; manifes: Master B/L dari jadwal (house B/L tidak
  mencantumkannya).
- **Kartu ponsel** (peta-laut.css, papan <= 760px): kapsul status di kanan
  atas, tombol TEPAT di bawahnya, Dokumen selebar kartu. Semua ukuran:
  lencana peringatan ("Mundur 3 Hari dari ETA") berjarak 14px dari garis.

**23 Des 2026**

- **Tombol baris papan** (`papanMenuHtml`, `papanMenuIsiHtml`, cards.js):
  kapsul status | menu "..." (Lihat, Ubah, Salin ke Excel, Hapus -- isinya
  dirakit saat dibuka) | panah buka, sebaris di semua ukuran; peran
  baca-saja: ikon mata langsung. Bilah aksi di kepala rincian dihapus.
- **Kepala Daftar Barang**: satu menu Opsi (Kartu / Tabel, COO dari PDF)
  + Tambah Barang; SKB PPh bawaan jadi kalimat bertautan.
- **Kotak cetak** (cetak-modal.js): kertas ditata di balik layar
  (`.is-menata`) dan baru tampil sesudah ukurannya pas -- tidak lagi
  terlihat lebar lalu mengecil.
- **Manifes BC 1.1 di form jadwal** (features/manifes-form.js): tombol
  Upload Manifes di kartu Transportasi, juga lewat kotak isi otomatis.
  Mengisi Master B/L + tanggal, No. Kontainer / ukuran / FCL-LCL, No.
  Seal; House B/L & BC 1.1 (Data PIB) hanya yang kosong. Nilai yang
  diganti disebut di catatan; House B/L lain ditanyakan dulu.
- **Surat Jalan per peran**: `DOCNUM_SUBTYPES.do` + do_purchasing (PRC),
  do_engineering (ENG), do_ppic (PPIC), do_marketing (MKT), do_finance
  (FIN); `bolehSj`, `next_sj_number`. Export bisa Input Manual
  (`itemManual`, do-lines.js): No. Invoice + barang tanpa jadwal. RIWAYAT
  dua tingkat: Export | Lokal, di dalamnya All + deret tiap departemen
  (`dnTabSj`, docnum-view.js).
- **Surat Jalan Lokal**: satu isian No. Invoice di kepala surat
  (`payload.reference`, boleh beberapa baris) -- bukan per barang; barang
  DO lama yang ber-`inv` digabung ke kepalanya. Cetakan (kop selebar
  margin, "DELIVERY FROM", Invoice No di kanan atas tanpa tanggal & tanpa
  kolom INVOICE NO, satu nomor per baris, blok nomor dekat pita judul,
  "Nama / Exim (Logistics Dept)" di bawah stempel menurut departemen
  pengajunya): surat-jalan-lokal-print.js.
- **Goods Category dari HS Code** (features/jenis-hs.js): kolom
  `goods_category` di halaman HS Code -> Goods Category barang menurut HS
  & namanya; pilihan sendiri (`_jenisManual`) tidak ditimpa.
- **Migrasi**: migration-surat-jalan-peran.sql,
  migration-hs-goods-category.sql (+ pembatalnya). Uji: qa/des23-test.js.

**23 Des 2026, siang**

- **Salin baris ke semua baris di bawahnya** (features/salin-baris.js):
  semua daftar berinput banyak -- Surat Jalan, PR, PO, Pengajuan Dana,
  review invoice, invoice / dokumen tambahan, terminal transit, kendaraan,
  Name Plate, HS Code, Masterlist -- memakai pintasan (Ctrl+D satu isian,
  Ctrl+Shift+D seluruh baris) & Urungkan yang sama dengan Daftar Barang.
  Daftar baru = satu entri di `SALIN_DAFTAR`.
- **Banding Quotation** (#/banding; features/banding-quotation.js,
  views/banding-view.js, css/banding.css): tagihan sebuah invoice vendor
  dibandingkan dengan tagihan yang sama di semua invoice yang sudah
  diinput, semua vendor, pada jenis transaksi & terms yang sama. Harga
  SATUAN menurut cara tarifnya (udara per kg berat tagih, LCL per W/M, FCL
  per kontainer, storage per satuan per hari, Trucking per rit per tipe
  mobil); storage selalu baris tersendiri. Ukurannya dari Pengajuan Dana --
  isian baru `beratKg`, `volumeCbm`, `storageHari` (terbaca dari
  invoicenya), Trucking: Tipe Mobil & rit di tiap baris Rincian Biaya
  (`lines[].mobil` / `rit`) --, kosong = angka jadwalnya. Kelompok tagihan yang dibetulkan tersimpan di
  `report_settings` kunci `banding-tagihan`. Tidak perlu migrasi.
- **No. Invoice tidak boleh dobel** untuk supplier / customer yang sama
  (features/cek-duplikat.js): ditolak saat Simpan & Bulk Import -- dicek
  juga ke database, bukan hanya yang di layar --, kecuali kiriman parsial
  bertanda ("INV-001 (Partial 2)"). Yang terlanjur dobel disebut di atas
  papan (saringan `setOnlyInvoiceDobel`). Dua simpanan di detik yang sama
  dari dua komputer masih bisa lolos: tidak ada kunci unik di database.
- **Review Split Invoice**: pratinjau kiri diam, hanya isian kanan yang
  bergulir; Berat, Volume, Storage & Incoterms terbaca dari invoicenya
  (`bqUkuranTeks`) dan bisa dikoreksi di sana.
- **Kotak cari jadwal** (Surat, Temporary Export, Invoice, Surat Jalan
  Export) & **BL/AWB Pengajuan Dana**: nomor yang diketik lengkap dulu
  langsung menautkan jadwalnya & mengisi seluruh form, sementara daftarnya
  kembali ke 5 jadwal terbaru -- jadwal yang dicari tidak terlihat, dan
  baris pertama yang diklik adalah jadwal lain. Kini selagi diketik tidak
  ada yang ditautkan / terisi; jadwalnya tampil paling atas. Terisi saat
  dipilih, atau kotaknya ditinggalkan dengan nomor milik tepat satu jadwal
  (`saranJadwalId`: House / Master, aju, No. Invoice; huruf & tanda pisah
  tidak dihitung). Nomor milik beberapa jadwal tidak ditebak, dan labelnya
  dibedakan tanggal, pihak, lalu No. Invoice. Kotak
  BL/AWB ikut menyarankan Master (MBL / MAWB). Ctrl+S dari kotak itu
  menyelesaikan ketikannya dulu (command-palette.js).
- **Baris papan dibuka: tanggal sejajar rinciannya** (peta-laut.css
  `--kolom-fakta`, `--kolom-nama`, `--jarak-fakta`; card.css): ETD | ETA |
  Est. Delivery memakai lajur yang sama dengan Rute | Forwarder | Vessel.
- **Form Nomor Dokumen berkisi 4 kolom** (jarak 18px): isian bertanggal
  berbagi sel dengan isian di sampingnya (`.fl-bertanggal`,
  components.css). Form jadwal: Mesin Prediksi | Dibutuhkan di Pabrik
  berdampingan, bertumpuk di layar sempit.
- **Menu selebar teks terpanjangnya**: "..." riwayat Nomor Dokumen (semua
  jenis), "..." baris & bilah papan, Opsi Daftar Barang, Salin ke Bawah,
  Upload, akun. Tidak ada `min-width` tetap lagi (dulu 190-280px);
  keterangan panjang dibatasi `max-width` lalu turun baris, dan yang tidak
  boleh ikut melebarkan memakai `width: 0; min-width: 100%`. Tombol Hapus
  di semua menu = kelas `.is-hapus` (card.css); judul menu
  (`.dropdown-header`) ikut tema. Menu baris papan yang dibuka selagi
  barisnya masih meluncur masuk tidak lagi melompat (card-events.js:
  gerak masuk baris itu dilepas dulu).
- **Ctrl+D di Rincian Biaya** tidak menimpa uraian & nilai baris Diskon
  (`fundSalinKeBawah`).
- **Tanda langsung "sudah diajukan"** (No. Invoice / debit note Pengajuan
  Dana) tidak lagi hilang bila daftar dokumennya digambar ulang selagi
  daftar pengajuan masih dimuat (`dnPeriksaTagihanGandaLangsung`: isian
  dibaca sesudah daftarnya ada). Bacaan daftar pengajuan yang dikirim
  sebelum sebuah pengajuan disimpan tidak dipakai sesudahnya
  (`bkVersi`, `fsumJanji`).
- **Performa muat awal**: lihat "Performa". Uji baru:
  qa/banding-quotation-test.js, qa/invoice-dobel-test.js,
  qa/judul-kata-test.js, qa/modul-tunda-test.js, qa/salin-baris-test.js,
  qa/permintaan-awal-test.js.

**23 Des 2026, malam** (tanpa migrasi)

- **Banding Quotation**: forwarder dulu, kurir (FedEx, DHL, UPS, JNE, ...)
  di kanannya. Baris DISKON kurir dikurangkan ke tagihannya sendiri dulu,
  baru dihitung per kg: diskon yang menyebut posnya ke pos itu, selain itu
  ke freight / pos di atasnya (`bqKelompokBaris`); tooltip harganya menulis
  hitungannya. "Standard Charge" DHL = Freight.
- **PI / LS hanya barang tidak baru**, kecuali HS Code yang ditandai
  "Selalu" (lihat "Lartas & COO"). Lencana cukup "PI", "LS", "SNI".
- **HS Code**: kolom No, semua kolom rata tengah, COO hanya Applicable /
  N/A, cetakan & Excel-nya berbahasa Inggris.
- **Pengaturan Cetak CIPL**: kelima sakelar bawaannya On, penjelasannya di
  satu tanda tanya. Name Plate tetap baru tercetak sesudah beratnya diisi;
  invoice lama tanpa isian stempel tetap tanpa stempel.
- **Pengajuan Dana**: Freight + Trucking -> Description otomatis
  "Transportation Cost (GrandMax)" mengikuti Tipe Mobil barisnya; CBM
  selalu tiga desimal seperti di B/L
  ("0.260").
- **Jarak form**: kotak tanggal berbagi sel dengan isian di sampingnya
  (`.fl-bertanggal`, lihat "Lebar isian"); form Invoice dibuka Request Date
  + Invoice Type. Daftar pilihan `<select>` berjarak di kanan
  (ui/jarak-pilihan.js). Pil "VOYAGER 1" lebih lapang atas & bawah.
- **Kotak isian** (`showPrompt`): isian berkolom tersusun dalam baris yang
  membungkus; tanggal di baris itu (`.prompt-field--tanggal`) selebar
  tanggalnya dan isian di sampingnya mengisi sisa baris -- tidak ada celah
  di antaranya. Label tidak dua baris di samping label satu baris (SNI di
  kotak HS Code: `LARTAS_INFO.SNI.singkat`). Catat Realisasi masterlist:
  tepi kanan semua baris lurus. Pop-up Bulk tanpa kotak "Section aktif".
- **Kotak konfirmasi** (`showConfirm`, ui/feedback.js): judul = pertanyaan
  yang menyebut tindakannya, data yang kena jadi baris berlabel, tombol =
  kata kerja + bendanya, "Tidak bisa dikembalikan" ditandai merah.
- **Redaksi**: hampir semua teks & tanda tanya ditulis ulang. Aturannya:
  satu kalimat satu maksud; yang terjadi dulu, lalu yang perlu dilakukan;
  "Anda", bukan "kamu"; tanpa rentetan tanda pisah; istilah yang sama
  untuk hal yang sama (browser, koneksi internet, kontainer -- "Peti
  Kemas" hanya di Data PIB/PEB mengikuti CEISA); migrasi disebut "Jalankan
  <berkas>.sql di Supabase"; pilihan kosong "Pilih…". Isi tanda tanya
  (`.ck-isi`): inti dulu, lalu butir pendek berjudul.
- **Pemotongan kata**: `text-wrap: pretty` / `balance` (desain.css), angka
  & satuannya, mata uang & angkanya, serta " ·" tidak terpisah baris
  (`jkRapatkan`: spasinya menjadi U+00A0 di teks yang TAMPIL -- jangan
  membandingkan textContent dengan teks berspasi biasa), tanggal & nomor di
  kotak konfirmasi tidak dipenggal (`.utuh`), nama pelabuhan di papan
  turun baris, bukan terpotong.
- **Cek PIB/PEB: hasilnya berbahasa aplikasi** (import/bahasa-mesin.js,
  baru): catatan, nama isian & nilai dari mesin EXIM ditulis ulang tepat
  sebelum tampil -- Indonesia / Inggris, tanpa istilah teknis, tanggal
  dd-mm-yyyy. exim-engine.js sendiri TIDAK diubah (sama persis dengan
  EXIM Checker); kalimat baru di mesin ditambahkan ke `MESIN_CATATAN` &
  qa/bahasa-mesin-test.js. Di ponsel kedua nilai berdampingan, hasilnya di
  kanan atas baris.
- **Template Bulk Import**: lembar CARA MENGISI dwibahasa.
- **Teks di luar jangkauan judul-kata.js** ditulis Title Case di sumbernya:
  label yang digambar CSS dari `data-label` (judul bagian kartu barang,
  Nilai Tengah) dan tulisan di grafik Report (`lapTulis`). Report menulis
  juta "M" & miliar "Bn" di semua tempat. Surel di halaman Akun tampil
  persis seperti tersimpan (`data-tanpa-judul`).
- **Fungsi yang hanya dipanggil tes dibuang** beserta tesnya. Fungsi baru
  tanpa pemanggil di aplikasi = kode mati, walau ada tesnya. Uji baru:
  qa/des23-malam-test.js, qa/bahasa-mesin-test.js.

### 24 Des 2026

Tanpa migrasi.

- **Hitung Biaya** (#/banding/biaya; features/hitung-biaya.js,
  views/hitung-biaya-view.js, css/hitung-biaya.css): tab kedua halaman
  Banding Quotation. Perkiraan biaya import / export satu kiriman per pos:
  siapa yang membayar menurut terms (`HB_PEMBELI`), satuan & minimumnya
  (`hbBanyak`, `hbMinimumBawaan`), storage sesudah hari gratisnya, BM / PPN
  / PPh 22 (`hitungPungutanFasilitas`, sama dengan jadwal). Dua kurs: kurs
  forwarder diketik; kurs pajak = sheet KURS seperti tombol Sync form
  jadwal. Angka abu-abu = terisi sendiri: harga acuannya nilai tengah
  invoice di Pengajuan Dana (`hbAcuan`). Tidak ada yang tersimpan di
  database; isiannya di sessionStorage tab itu. Salinan & Excel-nya selalu
  berbahasa Inggris.
- **Banding Quotation**: tombol Atur Vendor -- vendor yang tidak perlu
  dibandingkan (bawaan JNE) tidak ikut tabel, nilai tengah, Excel & harga
  acuan Hitung Biaya (`bqKecuali`, `report_settings` kunci
  `banding-kecuali`). Lama storage yang kosong DIPERKIRAKAN dari jadwalnya
  dan bertanda ± (`bqSimpanJadwal`): yang dihitung hari yang ditagih, s.d.
  In Factory (selain itu SPPB). Mulainya: FCL hari kedua setelah kapal
  sandar, LCL sesudah PLP & stripping, udara hari ketiga setelah pesawat
  tiba. Sumber: tarif TPK Koja 1 Nov 2023 (hari pertama gratis, hari kedua
  300%, berikutnya 600%) dan PT JAS 5 Okt 2020 (dua hari pertama gratis,
  sampai hari ke-9 100%, sesudahnya 150% dari Rp 2.380 per kg). Yang
  tertulis di invoice mana pun untuk kiriman itu menang atas jadwalnya.
- **Tarif preferensi COO bawaan INSW** (core/tarif-preferensi-data.js):
  tarif semua jenis COO untuk HS Code yang sudah dibaca dari INSW, ditimpa
  isi tabel `hs_tarif_preferensi`. Tempelan halaman Detail INSW terbaca
  utuh (`bacaTempelInsw`), termasuk tarif yang baru berlaku kelak. HS baru:
  tambahkan ke `INSW_ACUAN.hs`, atau tempel di tab Tarif COO kotak HS Code.
- **Jenis COO otomatis** (form Import): COO yang ditambah manual mengikuti
  negara asal barangnya -- Korea AKFTA, China ACFTA, atau satu-satunya
  jenis untuk negara itu (`skemaCooBawaan`, lartas.js) -- dan ikut berganti
  bersama negaranya sampai dipilih sendiri (`_skemaOtomatis`, penanda
  layar). COO dari PDF: jenis yang tertulis di dokumennya; kalau tidak
  terbaca, menurut negara penerbit (juga nama resminya, "THE REPUBLIC OF
  KOREA") atau negara asal barangnya. COO juga diterima Isi otomatis di
  atas form (`bacaBerkasImport` -> `cooDariPdf`).
- **HS Code**: menu titik tiga (Refresh, Excel, Cetak); saringan tiga
  dropdown -- Goods Category, lartas (PI, LS, SNI & gabungannya), COO
  (Applicable, N/A, tarif belum lengkap) -- `hsSaring`, ikut berlaku di
  cetakan & Excel. Excel berlembar kedua COO TARIFF. Kolom COO hanya
  Applicable / N/A; tarif tiap jenis COO ada di tab Tarif COO kotak Tambah
  / Ubah (`bukaKotakHsCode`), sekali Simpan dengan isian lainnya. Daftar
  yang sempit (< 840px, `container: hs-daftar`) jadi kartu bersudut tetap:
  nama | Tarif BM, lencana lartas ("Tanpa Lartas" bila tidak ada) | HS Code
  setinggi lencananya, Ubah | Hapus di dasarnya.
- **Kotak isian bertab** (`showPrompt({ tabs })`, ui/feedback.js):
  `field.tab`, `tabAwal`; galat `{ galat, isian }` membuka tab-nya &
  menandai kotaknya. Pesan galat di luar badan yang digulir.
- **Cek PIB/PEB bernama Cek Dokumen** ("Docs Check"): isinya sudah lima
  pemeriksaan (PIB/PEB, BL/AWB, Manifes, COO, Asuransi). Komentar kode &
  nama uji masih memakai nama lamanya. Ikon Nomor Dokumen: tanda pagar
  (`ik-nomor`), bukan lembar dokumen yang mirip ikon Cek Dokumen.
- **Menu yang menyala** benar sejak halaman dibuka langsung dari alamatnya
  / F5: `setActivePageNav` di form-router.js, bukan di modul tunda.
- **Papan Jadwal**: tanda PI / LS belum ada, mundur & lewat kebutuhan
  pabrik digambar di satu tempat (`papanTandaHtml`), jadi tetap terlihat
  saat barisnya dibuka.
- **Name Plate 2** tercetak walaupun beratnya belum diisi; Name Plate 1
  tetap menunggu beratnya, karena angka itulah isinya.
- **Shipping Instruction**: "Authorized Signature" (dulu SIGN & STAMP)
  lebih rendah, ruang tanda tangannya mengikuti sisa halaman
  (`CIPL_SI_RUANG_TTD`), stempelnya 30 mm seperti CI / PL.
- **Pengajuan Dana**: Tipe Mobil hanya di Rincian Biaya; isian di kepala
  form dihapus.
- **Local Sale** (barang dijual di dalam negeri), terpisah dari Export:
  - Jadwal: ditanyakan saat jadwal Export ditambah (`tambahJadwalBaru`,
    alamat #/new/lokal) dan bisa diganti di formnya (features/jenis-jual.js).
    Tersimpan di Data PIB/PEB (`jenisJual`), tanpa kolom database baru;
    semua jadwal lama = Export. Harga barangnya dalam mata uang jadwalnya
    (`mataJadwal`, bawaan IDR). Isian khusus export disembunyikan selama
    kosong (`data-khusus-ekspor`).
  - Invoice: dua tab di kepala form = dua pengajuan dengan drafnya
    masing-masing (`invBukaJual`, features/invoice-jual.js). Jadwal yang
    ditawarkan, bawaan (IDR, muat di Cirebon), sebutan di cetakan & isian
    khusus export (SI, B/L, Ocean Freight) mengikuti tabnya; formatnya di
    "Nomor dokumen". Riwayat bertab dua tingkat: Export | Local Sale, di
    dalamnya Commercial | Non-Commercial (`dnTabInvoice`).
  - Surat Jalan Lokal bisa ditautkan ke jadwal Local Sale: penerima, alamat,
    mobil, total & PO No. terisi (`doIsiDariCipl`), barangnya dari jadwal
    kecuali Input Manual dipilih.
  - Daftar barangnya: harga Rupiah muat sampai ratusan miliar, tanpa kolom
    Fasilitas (`.tanpa-fasilitas`, renderItemTable).
- **Surat Jalan Lokal Retur** (`DOCNUM_SUBTYPES.do.Retur`, doc_type
  `do_lokal_retur`): barang retur yang dikirim kembali ke customer. Form,
  jadwal & cetakannya sama dengan Lokal (`sjLokal`), pita judulnya "DELIVERY
  ORDER (RETURN)". EXIM memakai deret sendiri mulai 001, formatnya format
  Lokal yang berlaku dengan kode RETUR (`dnFormatRetur`:
  `{SEQ}/RETUR/EXIM-LOG/{ROM}/{YYYY}`), bisa diubah di Atur Nomor Urut. Di
  deret peran (Purchasing, PPIC, ...) nomornya melanjutkan deret itu, hanya
  formatnya sendiri (kunci `<key>_retur`) -- tanpa migrasi. Riwayat bertab
  Export | Lokal | Lokal Retur (`SJ_JENIS`). Nomor mobil jadwalnya tidak ikut
  terisi: itu mobil kiriman pertamanya.
- **Surat Jalan Lokal**: kolom terakhir tabelnya PACKAGES (dulu NOTES), di
  form "Kemasan".
- **Master Data** (#/master; features/master-data.js, views/master-view.js,
  css/master-data.css): customer & supplier -- alamat, negara, kontak,
  syarat, mata uang -- mengisi CIPL, Surat Jalan, PR, PO & form jadwal.
  Nama yang sudah pernah dipakai masuk sendiri. Tersimpan di
  `report_settings` (`master-customer`, `master-supplier`), jadi ikut
  Cadangan & realtime.
  - Customer bertab Semua | Export | Local (`masterJual`): pilihan sendiri di
    kotak Tambah / Ubah (`isian.jual`), selain itu menurut negaranya --
    Indonesia = Local. Negaranya belum diketahui: PT / CV / UD = Local.
  - Menu titik tiga: Bulk Export & Bulk Import Excel (features/
    master-excel.js). Kolom dikenali dari judulnya, sel kosong tidak
    menghapus isian, jumlah baru / diperbarui dikonfirmasi dulu.
- **Dropdown nama perusahaan** (ui/pilih-pihak.js) di semua form: nama
  perusahaan jadwal, Pembeli & Penerima invoice, penerima surat jalan,
  supplier PR & penjual PO. Yang ditawarkan menurut dokumennya: customer
  Export, customer Local, atau supplier (`masterNama`).
- **Form jadwal terisi dari Master Data** (features/pihak-jadwal.js):
  perusahaan dipilih -> negara, alamat, Incoterm, pelabuhan asal / tujuan &
  mata uang harga. Incoterm, pelabuhan & mata uang yang diubah sendiri tidak
  ditimpa; yang terisi disebut di bawah kotaknya. Kotak Alamat (baru) = alamat
  Pengirim / Pembeli Data PIB/PEB.
- **Baris papan yang tertutup** hanya bertanggal Est. Delivery (Import) /
  Stuffing (Export); ETD & ETA di rincian yang dibuka & di tooltip rutenya.
  Papan 760-1.000px (jendela dibelah dua): nama perusahaan & barang | rute |
  tanggal | status, dokumen di bawah rutenya.
- **Bilah papan**: Stuffing / ETD / ETA ada di kaki kotak rentang tanggal,
  sebaris Reset & Terapkan; tombolnya menulis tanggal yang disaring
  ("Stuffing: 23 – 29 Des 2026", `drpTeksRentang`). Hari Ini / Minggu Ini /
  Minggu Depan langsung berlaku & menutup kotaknya. Jenis penjualan di
  kanannya.
- **Tombol panah "salin ke bawah" dihapus** di semua tabel, juga menu
  Samakan ke Bawah di Daftar Barang: Ctrl+D (satu isian) & Ctrl+Shift+D
  (seluruh baris) sudah cukup. Tawaran otomatis & Urungkan tetap.
- **Form Nomor Dokumen menurut lebar FORM, bukan layar** (kontainer
  `dn-form`, ujung css/docnum.css): rel penerbitan mengambil 324px, jadi di
  laptop 1280-1366px formnya tinggal 600-700px. Invoice dua isian per baris
  di bawah 744px; PR & Pengajuan Dana menyelebarkan baris yang berpasangan
  dengan kotak tanggal di bawah 692px.
- **Tiket Nomor Berikutnya** diukur (`--lengket-tiket` di tombol ke atas &
  isi halamannya, app-init.js): tombolnya selalu di atas tiket, setinggi apa
  pun tiketnya.
- Uji baru: qa/hitung-biaya-test.js, qa/des24-test.js.

### 25 Des 2026

Tanpa migrasi.

- **Satu Mobil** (tab di riwayat Pengajuan Dana; features/fund-satu-mobil.js):
  pengajuan yang kirimannya diantar mobil & tanggal yang sama. Dari jadwal:
  No. Kendaraan + tanggal antar (Import In Factory, belum diisi = Est.
  Delivery; Export Stuffing), BL/AWB-nya mencari pengajuannya. Lebih dari
  satu tagihan trucking = PERLU DICEK; yang memang benar ditandai "Sudah
  Dicek" (EXIM, `report_settings` kunci `fund-satu-mobil`) dan gugur sendiri
  bila ada tagihan baru. Selagi mengisi form, trucking yang mobilnya sudah
  ditagih langsung disebut (`smPeriksaForm`).
- **Riwayat Nomor Dokumen: baris dua tingkat.** Semua kolom terlihat tanpa
  digeser: kolom yang tidak muat turun ke BAWAH kolom sebelumnya. Tiap jenis
  dokumen punya daftar kolom (`DN_KOLOM_DANA`, `_INVOICE`, `_DO`, `_SURAT`,
  `_PO`, `_PR`; `dnKolomRiwayat`), tiap kolom `{ kelas, judul(), isi(r, p,
  urut), bawah?, mulai? }`: `bawah` = baris kedua kolom sebelumnya, `mulai`
  860 / 960 / 1160 = tampil sejak lebar riwayat itu. Digambar satu perakit
  (`dnTabelHtml`); CSS-nya kisi + `subgrid`. Kolom & keterangannya SATU SEL
  (`dnBingkaiKolom`: `.dn-pasang` > `.dn-atas` + `.dn-bawah`; `.dn-mulai-N`)
  berkisi `1fr auto 1fr`: ruang di atas isian utama setinggi keterangan di
  bawahnya, jadi isian utama semua kolom jatuh di GARIS TENGAH baris, segaris
  dengan No, status & aksi (26 Des 2026). Sel baru yang punya baris kedua
  mengikuti susunan yang sama. Di bawah 760px jadi kartu, 640-759px dua kartu
  per baris. Menambah kolom = menambah satu entri di daftarnya.
- **Summary**: saringannya sebaris, "Kelompokkan per" di samping judul
  totalnya, rinciannya memakai perakit yang sama (`FSUM_KOLOM_RINCI`). Riwayat
  selebar 1.240px ke atas: satu baris per pengajuan, urutan kolom yang diminta
  (No | Invoice Date | Invoice/Bill Number | BL/AWB | Company | Cost |
  Customer | Details | Due Date | Status). 200 baris pertama digambar
  seketika, sisanya disusulkan per 200 baris (`fsumSusulkan`, `dnIsiTabelHtml`);
  pilihan Kelompokkan per dibangun dari hasil hitungan yang sama
  (`fsumGambarHasil`).
- **Rentang tanggal & jenisnya satu kotak** di papan, riwayat, Summary &
  Export Excel (features/date-range-picker.js).
- **Pengaturan Nomor jadi kotak dialog** (`#dnAturModal`, gerigi di tiket
  Nomor Berikutnya): rel & formnya tidak lagi bertumpuk dengan kartu
  pengaturan di jendela sempit.
- **Penjelasan pindah ke tanda tanya** (ui/cara-kerja.js): keterangan di
  bawah judul halaman, kartu, isian & Report. `showPrompt` menerima `ck`
  (tanda tanya di judul), `rincian` (daftar label-nilai), `f.ck` per isian,
  jenis isian `sisip` & `luaran`. Yang tetap terlihat hanya keadaan yang
  sedang terjadi: galat, isian yang kurang, hasil hitungan.
- **Pengaturan bersama lewat satu pintu** (data/setelan.js: `setelanBaca`,
  `setelanSimpan`): permintaan yang berdekatan digabung, jadi halaman Nomor
  Dokumen memuat ±10 pengaturannya dalam satu permintaan.
- **Keluar**: halaman masuk tampil sekali -- tanpa memuat ulang & tanpa
  animasi peta yang mengulang. Petanya juga menandai Dayton, Tennessee &
  Qingdao. **Kartu akun** di menu samping lebih lebar; di layar sentuh terbuka
  dengan satu ketukan.
- **Tampilan 560-1.079px** (tablet, jendela dibelah dua): form dua isian per
  baris sejak 560px; Kelola Akun, Master Data, Masterlist, Banding Quotation,
  Report & bilah papan Export disusun menurut lebar wadahnya sendiri; kotak
  Nilai Pabean mengecil bersama kotaknya, di bawah 768px berbaris label |
  angka. Angka dolar bersen selalu dua desimal (`angkaUang`).
- **Ponsel**: tidak ada tulisan yang terpotong "..." di 360px ke atas --
  judul form selebar sisanya, biaya di Hitung Biaya satu isian per baris
  (sebutannya di kiri), nama bandara boleh dua baris, petunjuk di dalam kotak
  dipendekkan (penanda contohnya selalu "mis.").
- **Kurs NDPBM terdekat diingat per tanggal** (`kursNdpbm`, core/customs.js):
  Report & Banding Quotation tidak lagi mencari ulang untuk tiap pengajuan.
- Uji baru: qa/satu-mobil-test.js, qa/rentang-tanggal-test.js.

### 26 Des 2026

Tanpa migrasi.

- **User Manual** (#/panduan; views/panduan-view.js, features/panduan-isi.js,
  features/panduan-gambar.js, css/panduan.css, assets/panduan/): 13 bab, 59
  bagian, 56 gambar bernomor dalam dua bahasa. Terbuka untuk SEMUA peran,
  juga peran baru nanti (`HALAMAN_SEMUA_PERAN`, auth/session.js); semua bab
  tampil dan nomornya tetap, yang bukan untuk semua peran diberi keterangan
  "Untuk Exim, ..." yang dirakit dari tabel `PERAN` -- begitu pula tabel hak
  aksesnya, jadi tidak pernah tertinggal. Nomor di gambar = nomor langkahnya
  (menunjuk salah satu menyorot pasangannya), gambar bisa diperbesar, kotak
  cari (**/**), menu kiri mengikuti bagian yang dibaca, dan cetak / simpan
  PDF sebagai buku A4 berdaftar isi (`pdDokumenCetak`, `pdTataHalaman`).
  MEMPERBARUI: ubah teksnya di panduan-isi.js; tampilan aplikasi berubah ->
  potret ulang dengan `cd qa/panduan && npm ci && node potret.js [--hanya
  papan,cari] [--bahasa id]` (butuh Google Chrome). Aplikasinya dibuka dengan
  data rekaan (qa/panduan/contoh.js) dan Supabase tiruan (tiruan.js), jadi
  tidak menyentuh database & tidak memuat data perusahaan; penanda diukur
  dari elemennya sendiri (adegan.js), gambarnya ditulis ke assets/panduan/,
  letak penandanya ke panduan-gambar.js. Warna penanda `--pd-tanda` (oranye).
- **Laporan Berat Mold** (halaman Berat per box, Upload -> Laporan Berat): PDF
  scan / foto form tulisan tangan dibaca, dicocokkan ke box lewat Size & No. Mold
  (load index seperti 96V / 98Y diabaikan), direview di form yang sama rupanya,
  total yang salah hitung distabilo beserta angka yang benar & bisa dicetak untuk
  pembuat laporannya. Tombol **Upload** kini bermenu seperti Pengajuan Dana
  (Laporan Berat | Excel); seret-lepasnya memakai `pasangZonaLepas` bersama form
  lain. Lihat "Laporan berat mold".
- **Papan Jadwal**: kotak cari & Cari Cepat menemukan nomor mobil ("B9123KXT"
  = "B 9123 KXT"); yang cocok di tab status lain ditawarkan
  (`cocokDiTabLain`, quick-filters.js). `#btnBukaSemua` = satu tombol ikon
  yang membuka semua rincian, lalu berubah jadi menutup semuanya
  (`bukaTutupSemuaPapan`, `papanSegarkanKepala`). Dasar tanggal + **In
  Factory** (buku Import).
- **Master Data**: Semua | Export | Local di kiri, Customer | Supplier di
  tengah; dua sakelar segmen `.mode-tabs` yang sama, masing-masing berjumlah.
- **Banding Quotation**: "Atau pilih yang sudah diinput" memakai daftar saran
  yang sama dengan BL/AWB Pengajuan Dana (features/banding-saran.js), bukan
  <datalist> peramban.
- **Riwayat Nomor Dokumen**: isian utama semua kolom di garis tengah baris,
  segaris dengan No; tanggal terbit, keterangan, jatuh tempo, dan pasangannya di
  bawahnya -- kepala & isi, semua jenis dokumen & Summary (lihat "Riwayat Nomor
  Dokumen: baris dua tingkat"). Lebar kolom: nomor, nilai, status & aksi tidak
  pernah lebih sempit dari isinya, nama perusahaan mendapat jatah minimum
  (`--dn-lebar-nama`), nomor rujukan yang panjang patah sesudah garis miring
  (`dnIsiNomor`) -- dulu bukti bayar tertutup tombol aksi, dan di ponsel lencana
  Lunas menutupi nomor pengajuannya. Bukti bayar (`.dn-bukti-baris`): di bawah
  lencananya, mulai 1240px di sampingnya, di kartu ponsel di kanan bawah.
- **Lewat Jatuh Tempo** (Overdue): pilihan keempat status bayar di riwayat
  Pengajuan Dana, Summary & Export = belum lunas dan jatuh temponya sebelum
  hari ini. Satu daftar & satu aturan (`DN_STATUS_BAYAR`, `dnLewatTempo`,
  `dnCocokBayar`, views/docnum-view.js); riwayat menyaringnya di database
  (`dnTerapkanSaringBayar`). Pilihan baru cukup ditambahkan di sana dan di
  `#docNumBayar` (index.html). Bilahnya: status bayar | rentang tanggal | cari
  | muat ulang | Export.
- **Export Pengajuan Dana**: Reset sebaris dengan Format; kakinya hanya
  Groupware (format Groupware) & Unduh Excel -- ditutup lewat X / Esc. Salin
  gambar Price Details dibuang (gambarnya tetap ada di dalam laporannya).
- **Ctrl + S** di setiap form -- lihat "Pintasan papan ketik".
- **Bulk Import**: jadwal baru dikenali dari NO atau AJU (`groupBulkRows`);
  dulu hanya AJU, jadi jadwal tanpa nomor aju melebur ke jadwal di atasnya
  dan hilang saat berkas Bulk Export diimpor kembali. Isi berkas kini ditulis
  DULU, jadwal lama baru dihapus sesudah semuanya masuk; putus di tengah ->
  yang terlanjur masuk dikeluarkan lagi dan jadwal lama utuh. Kotak
  konfirmasinya menyebut yang tidak ada di berkas (ETD, ETA, rute, progres
  dokumen, kronologi). `createShipment(..., { mode })`: buku tujuannya
  tersurat, tidak ikut berpindah bila pengguna membuka buku lain selagi impor
  berjalan.
- **Impor dokumen**: kapal & voyage CIPL dipisah ke isiannya masing-masing
  (`pisahKapalCipl`, import/dispatch.js) -- dulu seluruhnya masuk No. Voyage,
  jadi kiriman sekapal dari PIB & dari CIPL tidak saling mengenali. ETA yang
  lebih awal dari ETD disebut di bawah baris tanggal (`tandaiEtaSebelumEtd`,
  form-router.js; tidak mencegah simpan).
- **Pembaca scan (OCR)**: data bahasa Tesseract yang gagal diunduh (jaringan
  memblokir, koneksi putus) hanya sampai ke `errorHandler`; janji createWorker
  tidak pernah selesai. Dulu pembacaan menggantung dan setiap unggahan
  berikutnya ditolak "masih dibaca" sampai halaman dimuat ulang; kini berpesan
  dan boleh dicoba lagi (`ocrBuatPekerja`, import/ocr.js). Begitu pula pdf.js:
  unduhan yang gagal sekali dulu diingat, jadi semua PDF sesudahnya ikut gagal
  (`ensurePdfJs`, import/pdf.js).
- **Berkas rusak / berkata sandi**: SheetJS & pdf.js dibuka lewat `bacaExcel`
  (ui/dom.js) dan `bukaPdf` (import/pdf.js) -- galatnya kalimat yang menyebut
  sebab & langkahnya (`galatBerkas`, bertanda `berkasRusak`). Berkas pilihan
  pengguna JANGAN dibuka dengan XLSX.read / getDocument langsung.
- **`sebabGalat(e)`** (ui/feedback.js) untuk setiap "Gagal ...: {err}.": koneksi
  putus, sesi berakhir & izin ditulis sebagai kalimat, bukan "TypeError: Failed
  to fetch".
- **Split atau Merge Invoice**: jumlah pengajuan di tombol Split menghitung
  debit note juga (tiap dokumen memang jadi pengajuan sendiri).
- **TEPI MEMUDAR** (css/system.css): deret tab & tabel yang bisa digeser ke
  samping memudar di tepi yang masih berlanjut, murni CSS (scroll-driven
  animation). Menggantikan `dnTandaiTepiTab` + kelas `.luber-*`.
- Dirapikan: tombol aksi kartu Masterlist di ponsel yang terpotong, saringan
  INFO Cek PIB/PEB yang terpotong, tanggal akhir terpilih di kalender yang
  tak terbaca saat ditunjuk, tombol Unduh Lampiran Akun (Inggris) yang meluap,
  tombol "kembali ke atas" yang menimpa Simpan Jadwal, tabel barang panel
  detail (fasilitas tidak lagi menggeser tabelnya), tanggal di toast tidak
  terpotong ganti baris, jamak Inggris "(es)", kontras warna di mode terang &
  gelap, dan satu landmark `banner` per halaman.
- Uji baru: qa/des26-test.js.

### 28 Des 2026

Tanpa migrasi.

- **Huruf O dan angka 0 di invoice hasil scan** (import/ocr-huruf-o.js, baru):
  Tesseract menebak keduanya dari huruf di sekitarnya, jadi nomor B/L WIDE
  "WLSO26128815" terbaca "WLS026128815". Kini diputuskan dari LEBAR dan BENTUK
  hurufnya di gambar, dibandingkan dengan O dan 0 yang pasti di halaman yang sama --
  untuk semua vendor dan semua nomor, tanpa daftar bentuk nomor. Diukur pada 203
  halaman invoice buatan: nomor yang salah karena O dan 0 dari 27,5% menjadi 0,4%.
  Nomor B/L WIDE juga dipastikan dari bentuknya sendiri, "WLSO" + 8 angka
  (`danaNomorBlTabel`). Scan yang membawa teks tersembunyi dari mesin scannernya
  (`pdfTeksTakTerlihat`, import/pdf.js) dibaca dari gambarnya; teks itu cadangan.
- **Format nomor invoice Third Party** bisa diatur dari Atur Nomor Urut dan berlaku
  menurut Skema Invoice -- lihat "Nomor dokumen: ditentukan database". Contoh nomor
  lama yang memuat tanggal utuh ("... - 052 - 20261120") dibaca menurut tanggal itu
  (`fnDariContoh`).
- **User Manual selebar layar** (css/panduan.css bagian D): kolom baca dulu berhenti
  di 940px. Gambar dan seluruh uraiannya (`.pd-uraian`: langkah, butir, catatan)
  berdampingan begitu kolomnya cukup -- gambar kecil sejak 700px, menengah 860px, lebar
  1120px (`pdBentuk`) --, selebihnya bertumpuk. Gambarnya sampai 1,25x ukuran aslinya
  tetapi tidak lebih tinggi dari layar (`--pd-utuh`). Cetakannya tidak berubah. Menu
  kiri: di ujung halaman menyala bagian terakhir, atau yang dipilih dari menu
  (`pdNyalakanMenu`). Bagian baru 6.14; kini 60 bagian, 57 gambar.

### 29 Des 2026

Tanpa migrasi.

- **Cek ISPM #15 & Cek Fumigasi** (halaman Cek Dokumen): draft sertifikat dari
  perusahaan fumigasi, dalam Word (.doc, .docx), Excel, atau PDF. ACUAN = B/L-AWB,
  lalu CIPL, lalu jadwal terkait untuk yang tidak tertulis di keduanya (kontainer,
  segel, ETD, tanggal stuffing). Data perlakuannya tidak ada di dokumen pengiriman,
  jadi diperiksa terhadap ISPM 15 Lampiran 1 (metil bromida 24 jam, 48 / 56 / 64 g/m3
  menurut suhunya; panas 56 C 30 menit) & metodologi DAFF (TLV paling tinggi 5 ppm).
  Yang salah di dalam sertifikatnya sendiri juga ditandai: nomor berbeda di lampiran,
  kontainer yang ditulis di dua tempat, angka periksa ISO 6346, "1,053,00", spasi yang
  terlewat, total tabel yang tidak sama dengan jumlah barisnya. Bila kedua draftnya
  dimuat, tanggal, dosis & lamanya dibandingkan satu sama lain.
- **Susunan draft bebas** (import/dok-fumigasi.js): isian dicari lewat LABEL-nya
  (`DF_LABEL`, Inggris & Indonesia), bukan alamat selnya; nilainya di sel yang sama, di
  kanannya, atau di bawahnya (`dfIsi`). Tabel berjudul kolom memakai baris TOTAL-nya,
  data perlakuan yang hanya ada di kalimat pernyataan ikut terbaca. Label baru yang
  tidak dikenali = satu kata di `DF_LABEL`. Diukur pada 28 susunan rekaan x dua format
  (±1.380 isian): tidak ada yang salah baca; tiga draft nyata terbaca sama dari Word,
  Excel & PDF-nya (kotak centang yang digambar di PDF tidak terbaca).
- **Menu pemeriksaan** (`#cekMenu`, `cdvMenu`) menggantikan sederet tab: kartu
  berkelompok Kepabeanan, Pengangkutan, Sertifikat & Asuransi; keterangannya berganti
  jadi hasilnya begitu berkasnya diperiksa. Ponsel: satu tombol yang membuka daftarnya.
  Semua pemeriksaan satu tabel, `CDV_CEK` (cek-dokumen-view.js): menambah jenis = satu
  baris di sana, kotak berkasnya, dan aturannya. Alt + PgUp / PgDn berpindah pemeriksaan
  (dulu saringan hasil PIB/PEB).
- **Jadwal terkait terpilih sendiri di semua pemeriksaan** (features/cek-jadwal.js,
  baru): dari nomor yang tertulis di berkasnya dan hanya dimiliki satu kiriman --
  No. Aju, No. Daftar + tanggalnya, invoice / packing list, B/L-AWB, COO, polis, LS,
  segel, kontainer (`CEK_NOMOR`), juga No. B/L-AWB yang diketik di Cek PIB/PEB.
  Semua jadwal dicari, termasuk yang sudah selesai; saringan Dalam Proses / Semua
  pindah ke samping kotak carinya dan hanya untuk mencari sendiri. Tiap pemeriksaan
  punya tebakannya sendiri dari berkasnya sendiri, jadi berkas kiriman sebelumnya di
  pemeriksaan lain tidak menautkan jadwal yang salah. Yang dipilih sendiri bertahan
  sampai berkas kiriman lain dimuat (dulu tiap draft baru melepasnya). Kartunya
  (`#cekJadwal`) satu, dipindah ke pemeriksaan yang dibuka (`cekTaruhJadwal`): menyebut
  lewat nomor apa cocoknya, atau nomor yang belum ada jadwalnya.
- **Nomor urut invoice Local Sale terpisah dari Export**: lihat "Nomor dokumen:
  ditentukan database".
- **Jenis berkas** satu pintu, `cekJenisBerkas` (checker-view.js):
  Word & Excel sertifikat ikut dikenali. Satu berkas berisi ISPM &
  fumigasi mengisi kedua kotaknya (`dfSertifikat`).
- **Form invoice**: tanda "= Penjual" & "= Penerima" di Pemilik Barang & Pembeli dihapus
  beserta kode, gaya & ujinya. Isian yang mengikuti tetap berjalan.
- User Manual: bagian baru 7.4 "ISPM #15 dan Fumigasi", nomor urut Local Sale di 6.1 & 6.14,
  pilihan jadwal di 7.1 & 7.3; gambarnya dipotret ulang. Kini 61 bagian, 58 gambar. Uji
  baru: `qa/cek-fumigasi-test.js`, `qa/cek-jadwal-test.js`.

### 29 Des 2026 (sore)

Tanpa migrasi.

- **Foto barang di Database HS Code** (features/hs-foto.js, features/foto.js; baru).
  Berkasnya di bucket `lampiran-jadwal` yang sudah ada dan NAMANYA menyebut pemiliknya
  -- `hs-foto/<id HS Code>_<waktu>-<acak>.jpg` (1600 px) & `hs-foto-kecil/<nama sama>`
  (320 px) --, jadi tidak ada kolom baru: daftarnya diambil sekali lewat `list()` saat
  halaman HS Code dibuka, dan dua orang yang menambah foto bersamaan tidak saling
  menimpa. Diunggah saat Simpan SEBELUM barisnya ditulis, yang dilepas dihapus
  SESUDAHNYA (`hsFotoSimpan`): Batal & simpan yang gagal tidak meninggalkan apa pun.
  HS Code baru yang langsung berfoto mengirim id-nya sendiri. Hak aksesnya ikut
  kebijakan bucket: semua peran aktif melihat & mengunduh, EXIM menambah & menghapus.
  Penampilnya `fotoLihat` (perbesar, panah / usap, Unduh, Unduh Semua = ZIP); menu
  titik tiga > Unduh Foto mengemas foto semua barang yang sedang tampil. Ikut Unduh
  Lampiran (`hsFotoBerkas`).
- **Menu jenis di Nomor Dokumen** (`#docNumTabs`, `DN_MENU`) menggantikan deretan tab:
  kartu berkelompok Penjualan, Pembelian, Keuangan & Surat, serupa dengan Cek Dokumen.
  Keduanya satu komponen, `menuKartu` (ui/menu-kartu.js, baru; gaya `.menu-kartu` di
  components.css, dulu `.cek-menu` di checker.css). Jenis yang tertutup bagi suatu peran
  tidak digambar (dulu disembunyikan CSS). Sebaris sejak layar 1100px -- `--kartu` =
  kartu tersempit yang teksnya masih utuh --, di layar sedang ketiga kelompoknya
  berdampingan dengan kartu bertumpuk, di ponsel satu tombol yang membuka daftarnya.
- **Kotak yang dibuka dari panel detail** (Dibutuhkan di Pabrik) tampil di belakang
  panelnya: panel itu (z-index 1060) kini ikut dihitung saat kotak ditumpuk
  (`show.bs.modal`, feedback.js), dan panah, Tab & Esc di kotak itu tidak lagi sampai ke
  panel. Tingkat latarnya selalu ditulis ulang -- Bootstrap memakai elemen latar yang
  sama setiap kali, jadi yang tertinggal menutupi kotaknya saat dibuka sendirian.
- **Daftar HS Code satu permintaan** (`ambilHsCodes`): yang sedang berjalan dipakai
  bersama. Membuka aplikasi langsung di halaman HS Code dulu memintanya tiga kali.
- User Manual: bagian baru 9.3 "Menambah Foto Barang" & 9.4 "Melihat dan Mengunduh
  Foto"; gambar Nomor Dokumen & HS Code dipotret ulang. Kini 63 bagian, 60 gambar. Uji
  baru: `qa/hs-foto-test.js`, `qa/menu-kartu-test.js`, `qa/kotak-bertumpuk-test.js`.

### 30 Des 2026

Tanpa migrasi.

- **Templat salin Permintaan Inspeksi** (`buildInspectionRequestText`, copy-templates.js):
  email ke Quality Team untuk satu kiriman Import -- tanggal In Factory (belum diisi: Est.
  Delivery, ditulis "Estimasi kedatangan"), nomor invoice, dan nama barang satu per baris.
  Isinya selalu bahasa Indonesia, seperti Info Barang Baru. Tidak ikut Bulk Excel.
- **Barang per mobil di surat jalan** Export, Lokal & Lokal Retur (features/do-muatan.js,
  baru): kotak Barang di tiap baris kendaraan berisi nomor barangnya ("1-6" atau "1, 3,
  5"), tampil begitu ada dua mobil. Kotak yang belum disentuh membagi rata sisanya; yang
  diketik atau dikosongkan sendiri tidak pernah diubah; semuanya kosong = tidak dibagi.
  Daftar di bawahnya menyebut barang yang belum punya mobil atau ada di dua mobil --
  pemberitahuan, bukan larangan. Disimpan di payload sebagai `vehicleItems` ("1-6", "7-12"),
  sejajar dengan `vehicle` + `vehicleExtra`. Di kedua cetakan nomor mobilnya membentang
  tepat di samping barang yang dibawanya (`sjMuatan`, `sjSelMuatan`). Satu mobil & pengajuan
  lama tercetak seperti sebelumnya. Ikut tampil di kotak Detail.

### 1 Jan 2027

Satu migrasi, hanya untuk foto HS Code: `migration-foto-hs-semua-peran.sql` (dua kebijakan
Storage baru di bucket `lampiran-jadwal`, tidak menyentuh yang lama, aman diulang).

- **Pencarian papan membaca semua data jadwalnya** (core/cari-jadwal.js, baru): objek
  jadwalnya ditelusuri (`jelajahJadwal`), bukan daftar kolom yang harus diingat, jadi
  kolom baru ikut dengan sendirinya -- PI, LS, polis, COO, dokumen pelengkap, Data PIB,
  catatan, nama tahapan, tanggal dalam beberapa tulisan. Spasi & tanda baca boleh
  dilewati; beberapa kata = semuanya harus ada. Yang cocok tetapi tidak tampil di barisnya
  disebut di bawahnya ("Polis Asuransi MKT-...", `cariLetak`, `papanCocokHtml`), dengan
  nama kolom dari `labelKolomJadwal` (core/mapping.js). Cari Cepat memakai yang sama.
- **Ukuran di Pengajuan Dana menurut moda**: udara hanya CW, laut hanya CBM, Storage
  (hari) di keduanya (lihat 2 Jan 2027); Trucking, billing & pajak tanpa ukuran
  (`fundUkuranTampil`, fund-lines.js). Berlaku di form & di review Split / Merge
  (`drUkuranHtml`). Kotak yang tersembunyi tidak tersimpan; nilai lama yang tersembunyi
  tetap dibawa saat pengajuannya diperbaiki selama moda & BL/AWB-nya sama
  (`fundBawaUkuran`).
- **Local Sale ber-BC 4.0** (customer di Kawasan Berikat): No. Aju, No. SPPB & tanggalnya di
  kartu Dokumen form (`terapkanJenisJualForm`; kolomnya `noAju`, `docNo`, `docDate` yang
  sudah ada), papan & detail, dan langkah **BC 4.0** (doc-steps.js, boleh Draft, tidak
  wajib; urutannya lihat 2 Jan 2027). Kiriman Local yang diterima sebelum 2027 tanpa data BC 4.0 tetap
  lengkap (`pakaiBc40`, `BC40_SEJAK`). Salinan & Bulk Excel tidak berubah: No. SPPB,
  tanggal & No. Aju Local menempati kolom PEB, PEB DATE & AJU.
- **Semua peran bisa mengunggah foto HS Code** (`hsFotoUbah`, hs-foto.js): selain EXIM lewat
  kotak yang isinya hanya foto, dan hanya bisa menghapus unggahannya sendiri (potongan id
  akun di nama berkasnya; di database dijaga `owner_id`). Sebelum migrasinya dijalankan
  unggahan mereka ditolak dengan pesan yang menyebut berkasnya. Finance kini ikut membuka
  halaman HS Code.
- **Tombol kembali di semua halaman** -- lihat "Kembali ke halaman sebelumnya". `goBackToList`
  tetap namanya; `kembaliSesudahForm`, `penjagaFormMenahan`, `posisiDaftarSebelumForm` & tautan
  "Kembali ke Nomor Dokumen" Name Plate dihapus.
- User Manual: bagian baru 1.3 "Kembali ke Halaman Sebelumnya", 4.3 "Local Sale dengan
  BC 4.0" & 6.7 "Membagi Barang ke Beberapa Mobil"; teks pencarian, Pengajuan Dana & foto
  HS Code disesuaikan, gambarnya dipotret ulang. Kini 66 bagian, 63 gambar. Uji baru:
  `qa/do-muatan-test.js`, `qa/cari-jadwal-test.js`, `qa/lokal-bc40-test.js`, `qa/jejak-test.js`.

### 2 Jan 2027

Tanpa migrasi.

- **Jumlah & satuan barang di Cek Dokumen** (B/L-AWB, Manifes, COO, asuransi, ISPM &
  Fumigasi; cek-dokumen.js): kolom acuan menulis "1 SET <nama barang>" -- dari CIPL, B/L,
  atau jadwalnya -- dan jumlah serta satuannya dicocokkan per barang (`cdBarisUraian`,
  `cdBandingJumlah`). Jumlah atau satuan barang yang lain = Tidak Cocok; PCS lawan UNIT, atau
  satuan barang lawan kemasan = Konfirmasi; beberapa barang di satu baris dokumen
  dibandingkan jumlahnya; yang tidak tertulis di dokumennya disebut sekali di baris HS. Cek
  AWB dengan jadwal saja (tanpa CIPL) dulu berhenti dengan galat; kini jalan.
- **Cetakan surat jalan**: nomor mobil yang sama satu sel gabungan, mengikuti pembagian
  barangnya; surat jalan Lokal menulis jumlah & satuan di satu kolom QTY ("1 SET",
  `sjQty`); Export: kolom Packages, dan baris Total menyebut jumlah mobilnya ("2 Mobil").
  Daftar yang lebih dari selembar dibagi per lembar (surat-jalan-lembar.js, baru), dipotong di
  pergantian mobil bila bisa; lembar lanjutannya menyebut nomor surat jalan & halamannya.
- **Pengajuan Dana: Storage (hari) selalu tampil** untuk Air Import & Sea Import, di samping
  CW / CBM; Export hanya bila storage-nya ditagih (`fundUkuranTampil`).
- **No. Kendaraan jadwal dari surat jalannya** (data/nopol-jadwal.js, baru): jadwal Export &
  Local Sale yang isiannya kosong memakai nomor mobil semua surat jalan yang ditautkan
  ("B 1234 XXX, B 3124 KJL"), tanpa sopir, Retur tidak dihitung. Dibaca lewat
  `nopolJadwal(s)` -- tidak disalin ke kolom `vehicle_no`, jadi surat jalan yang diubah
  langsung ikut, dan isian sendiri selalu menang. Form menampilkannya dengan keterangan
  "Diambil dari surat jalan." Sebaliknya, jadwal bernomor beberapa mobil mengisi beberapa baris
  kendaraan di surat jalan Lokal (`doIsiMobil`).
- **Langkah dokumen Local Sale**: CI/PL -> DO -> BC 4.0 -> Diterima; jalur merah: CI/PL -> DO ->
  BC 4.0 -> SPJM -> SPPB, tanpa Diterima. Jalurnya ditanyakan di kotak BC 4.0 begitu terdaftar
  (`docIsianJalur`, tanpa MITA; `bc40` ikut `TAHAP_PENCATAT_JALUR`). Tanggal SPPB jadwal
  menjadi bawaan langkah SPPB, tanggal di nomor aju bawaan BC 4.0.
- User Manual: bagian baru 3.8 "Langkah Dokumen Local Sale"; surat jalan, Pengajuan Dana,
  Local Sale & Cek Dokumen disesuaikan, gambarnya dipotret ulang. Kini 67 bagian, 64 gambar.
  Uji baru: `qa/nopol-jadwal-test.js`.
- **Kode mati dibuang**: nilai yang ditulis tetapi tidak pernah dibaca & opsi yang tidak pernah
  diisi (config.js, mapping.js, prediksi, CIPL, Pengajuan Dana, name plate, Cek PIB/PEB),
  tabel Referensi CEISA yang tidak dipakai, 60 nama kelas & atribut tanpa pemakai, aturan CSS
  yang tidak mungkin cocok.
- **Lebih ringan**: tinggi bilah yang menempel tidak lagi lewat variabel di `<html>` (lihat
  "Performa"), indeks pelabuhan dunia disusun bertahap, saran negara dirakit saat kotaknya
  disentuh, daftar besar diurutkan dengan pembanding tersimpan, saringan HS Code dihitung
  sekali jalan.
- **Uji**: 116 uji dibuang -- yang tidak pernah berjalan (berkas migrasi & contoh yang tidak ada
  di paket), yang fiturnya sudah dihapus, dan blok Masterlist lama -- beserta pemeriksaan yang
  hanya memastikan sebuah barang lama sudah hilang. Yang masih perlu ditulis ulang dengan data
  rekaan (`qa/invoice-baca-test.js`, `qa/masterlist-test.js`). Uji baru: `qa/dunia-test.js`.
  Saat fitur dihapus, hapus juga ujinya; jangan menulis uji "barang lama tidak ada lagi".

### 2 Jan 2027 (sore): siap menjadi Kawasan Berikat

Satu migrasi, boleh dijalankan sekarang atau nanti: `migration-kawasan-berikat.sql`
(tabel `kb_` & role `beacukai`; tidak mengubah yang lama). Edge Function `ceisa` hanya
bila memakai host to host. Lihat bab "Kawasan Berikat".

- Halaman **Kawasan Berikat** (#/kb): daftar kesiapan & saklar, dokumen BC 2.3 / 2.5 /
  2.6.1 / 2.6.2 / 2.7 / 4.0 / 4.1, IT Inventory & tujuh laporannya, Koneksi CEISA.
- Selama saklarnya mati satu-satunya yang baru di tempat lain: menu itu sendiri (Exim),
  role Bea Cukai di halaman Akun, dan Cek Dokumen yang menerima draft BC 2.3.
- Panel detail jadwal: baris Dokumen BC ("Buka BC 2.3") begitu jadwalnya memakai dokumen
  yang kita buat sendiri (`bcDibuat`).
- User Manual: bab baru 13 "Kawasan Berikat", 9 bagian & 9 gambar
  (datanya qa/panduan/kb.js, rekaan); gambar lain dipotret ulang karena menunya bertambah.
- `persistFields(id, { dataPabean })` dulu menulis kolom `dataPabean`, yang tidak ada di database;
  kini `data_pabean` (`columnFor`). Server tiruan uji & potret menolak nama kolom berhuruf besar.

### 2 Jan 2027 (petang): alias kapal & voyage

Tanpa migrasi (tersimpan di `data_pabean`: `aliasVessel`, `aliasVoyage`).

- Satu pelayaran bisa bernomor voyage dua. Isian **Alias Voyager** & **Alias Voyage** di kartu
  Transportasi & Forwarder membuat keduanya dianggap sama di SEMUA pemeriksaan Cek Dokumen
  (PIB/PEB, B/L-AWB, Manifes, COO, asuransi, ISPM, Fumigasi). Kosong = hanya nama aslinya; selain
  nama asli & aliasnya tetap Tidak Cocok. Beberapa alias dipisah koma; di rute transit berlaku
  untuk tiap kapalnya. Satu aturan: `samaLewatAlias(s, isian, a, b, kunci)`, core/data-pabean.js.
- Baris kapal / voyage yang berbeda bertombol **Tambah Alias** (`cekAliasHtml`, cek-jadwal.js): kotaknya
  terisi tulisan dokumennya, disimpan ke jadwal terkaitnya, lalu semua pemeriksaan dihitung ulang.
- Nomor voyage yang bentuknya tidak biasa ("0BXK4N1MA") dipisah dari nama kapalnya
  (`dkKapalBerlabel`, dok-angkut.js); dulu ikut jadi nama kapal, jadi selalu dianggap berbeda.
- Kartu Transportasi & Forwarder: empat isian per baris (laut tiga baris, udara dua). Panel detail
  menampilkan aliasnya; pencarian papan & Bulk Excel ikut membacanya.
- Layar 1080-1279px: isian Nama Forwarder mengambil lebar dari PIC, supaya nama panjangnya utuh.
- User Manual: bagian baru 7.5 "Kapal atau Voyage yang Punya Alias". Kini 77 bagian, 74 gambar.
  Uji baru: `qa/alias-kapal-test.js`.

### 2 Jan 2027 (malam): menu kartu di semua halaman bertab

- Rel tab `.cek-tabs` dihapus. Banding Quotation (Banding Quotation | Hitung Biaya) dan Kawasan
  Berikat (Kesiapan, Koneksi CEISA | Dokumen BC, IT Inventory) memakai menu kartu yang sama dengan
  Nomor Dokumen & Cek Dokumen (`menuKartu`). Jenisnya punya alamat sendiri, jadi pilihannya lewat
  opsi baru `alamat(k)`: satu langkah di jejak, bisa ditandai & dibuka langsung.
- Ctrl / Alt + PgUp / PgDn kini juga berpindah kartu di kedua halaman itu (`TAB_PINTASAN`).
- Judul halaman Hitung Biaya dipendekkan & selalu berkalimat satu baris: menunya tidak lagi
  naik-turun saat berganti.
- Ponsel: daftar kartunya dua sebaris selama teksnya utuh (`--kartu`), selebar layar bila tidak;
  kartu yang sendirian di kelompoknya mengisi barisnya.

## Peta file

| File | Isi |
|---|---|
| `config.js` | **2 Jan 2027 (alias kapal):** `labelAlias(isian, moda)`. Koneksi Supabase, STATUS_META, MODE_LABELS, JENIS_OPTIONS, SKB_TYPE_OPTIONS. `normalisasiJenisBarang()` membakukan ejaan jenis barang ("SPARE PART", "SPARE-PARTS" -> SPAREPART) Klien dibuat dengan `realtime.worker` (detak realtime di Web Worker, lihat "Pembaruan langsung (realtime)"). **23 Des 2026:** `ambilLewatAwal` = `fetch` klien Supabase: permintaan sebelum initAuth() selesai dicatat (tanpa sesinya, `exim.permintaan-awal`) untuk dikirim login-awal.js di kunjungan berikutnya, dan jawaban yang sudah dikirim dijemput di sini bila permintaannya sama persis; label mode diingat per bahasa. |
| `core/csp.js` | Content-Security-Policy (`CSP_KEBIJAKAN`), dipasang sebagai `<meta>` lewat DOM oleh skrip PERTAMA di `<head>` -- bukan tag meta di HTML, yang membuat Chrome mengunduh ±130 skrip satu per satu (login & muat ulang 4–10 detik). Daftar asal yang diizinkan per paket & versi |
| `core/anti-bingkai.js` | Anti-clickjacking: dimuat di dalam iframe situs lain -> halaman disembunyikan & jendela teratas diarahkan ke alamat aplikasi. Skrip KEDUA di `<head>`, sesudah csp.js (GitHub Pages tidak bisa mengirim X-Frame-Options) |
| `core/tema.js` | Mode gelap: Terang / Gelap / Ikuti sistem (`setTema`, `terapkanTema`; `data-tema` & `data-bs-theme` di `<html>`, tombol `[data-tema-pick]` di menu akun). Dimuat di `<head>` sebelum CSS, mandiri. Warnanya di css/tokens.css |
| `core/kurs.js` | KURS TERBARU DARI GOOGLE SHEET (sheet "KURS", id & gid di `KURS_SHEET_*`). Membaca lewat gviz (JSON, JSONP, CSV, JSON-gid -- berurutan sampai ada yang berhasil), menyimpan salinan di `exim.kurs.sheet` (segar 10 menit, basi 8 hari). `kursMuat({paksa})` -> `{ok, dariCache, galat, data}` (tidak pernah menolak), `kursCari(kode)`, `kursUsd()`, `kursBandingkan(ndpbmDraft, kode)` (JPY: sheet per 100, NDPBM per 1 yen; `skalaMentah` = draft salah skala), `kursPantau(fn)`. **Dipakai HANYA di Cek PIB/PEB (checker-view.js), tombol Sync kurs (features/kurs-sync.js) dan kurs pajak Hitung Biaya (views/hitung-biaya-view.js)** -- dijaga qa/dom-test.js; laporan biaya & dana tetap `kursNdpbm` (customs.js, NDPBM jadwal terdekat tanggalnya) karena sheet tidak bertanggal. Dimuat sesudah customs.js |
| `features/kurs-sync.js` | Tombol "Sync" di kotak NDPBM form jadwal. NDPBM jadwal TIDAK PERNAH berubah sendiri (membuka / mengedit / menyimpan tidak menyentuhnya); kurs USD sheet hanya masuk ke kotak saat tombol ditekan, lalu berlaku bila jadwal disimpan. Baris Incoterms / Freight / Insurance / NDPBM masing-masing seperempat baris (sel `.fgrid` tanpa kelas lebar; 768-1079px dua per baris, NDPBM tetap di samping Insurance). SEBARIS (`.kurs-baris`, desain.css): kotak NDPBM mengisi sel, tombol ringkas "Sync" + titik (`.kurs-sync-titik`) di sampingnya. Titik mengikuti `#kursSync[data-status]`: `baru` hijau (isian = kurs terbaru), `lama` merah (isian masih kurs lama), `kosong` merah (NDPBM belum diisi), `belum` / `memuat` abu (kurs belum terbaca). Kalimat lengkapnya ("Masih kurs lama: isian 16,500, kurs terbaru 16,620 (2 menit lalu) — …") di `title` tombol (tooltip aplikasi) & di `#kursSyncInfo` (`.visually-hidden`, role=status, dirujuk `aria-describedby` kotak NDPBM) -- tidak ada keterangan panjang yang tampil. Sesudah Sync: tombol ikon Kembalikan (`#btnSyncKursKembali`, tooltip "Kembalikan <nilai lama>") di samping Sync; gagal baca / hanya salinan = isian tak diubah + toast. Dimuat sesudah form-router.js (`kursSyncMulai()` dipanggil saat form dibuka: hanya membaca kurs & menggambar titik) |
| `ui/judul-kata.js` | TITLE CASE TAMPILAN (desain Peta Laut): `judulKata(teks, lanjutan)` + pengamat DOM yang menulis ulang teks antarmuka, title, placeholder & label `<option>` (nilai dikunci, `jkJagaNilaiOpsi`); kata tugas PUEBI / Inggris tetap kecil di tengah ruas (`JK_TUGAS`; "mis." & "e.g." juga), singkatan bertitik bukan akhir ruas (`JK_SINGKATAN`), angka & satuannya serta " ·" tidak terpisah baris (`jkRapatkan`), lewati isian / kode / nomor (`JK_LEWATI`). Dimuat tepat sesudah core/i18n.js; tidak aktif di jsdom. PERFORMA: hasil per teks diingat (`JK_INGAT`, sampai 4000), sapuan elemen memakai satu `querySelectorAll(JK_LEWATI)` + TreeWalker tanpa saringan yang melompati cabang terlewati, atribut hanya diperiksa bila perlu (`jkUbahAtribut`), simpul tambahan pengamat dikumpulkan sekali & yang sudah lepas dilewati, catatan ubahan sendiri dibuang (`takeRecords`) -- ±55% lebih ringan saat halaman besar digambar **13 Des 2026:** `JK_LEWATI` + `.ck-isi`, `.ck-panel-isi` (panel Cara kerja) & `.np-langkah > li > span` (uraian langkah pop-up Cara kerja name plate) -- kalimat penjelasan dibaca sebagai kalimat; subjudul & judul langkah tetap Title Case. **23 Des 2026:** halaman & dialog yang SEDANG TERSEMBUNYI (`JK_TUNDA`) tidak disapu saat aplikasi dibuka: dikerjakan sepotong-sepotong selagi senggang (`jkPecah`, <= 200 elemen), atau tepat sebelum tampil begitu kelasnya berganti. Uji: qa/judul-kata-test.js |
| `core/modul.js` | **2 Jan 2027 (Kawasan Berikat):** `MODUL_KB`, `muatModulKb()`. **26 Des 2026:** `MODUL_PANDUAN` (User Manual, dimuat begitu halamannya dibuka), `MODUL_LAPORAN` (laporan berat mold, dimuat saat Upload-nya dipakai), `pasangSkrip(daftar)`, `pemuatModulHalaman(halaman)`. MODUL TUNDA: daftar `MODUL_TUNDA` (124 berkas halaman & fitur yang tidak dibutuhkan papan jadwal; form jadwal & Bulk paling depan), `MODUL_TUNDA_HALAMAN` (halaman yang menunggu di router), `muatModulTunda()` (sisipan `<script async=false>` berurutan, 10 per giliran, satu janji; tolak = halaman diminta dimuat ulang), `modulTundaTermuat()` (penanda: fungsi berkas terakhir daftar). Klik tombol `data-tunda` ditahan lalu diulang; `modulTundaGagal()` = kabar gagal muat bersama. Dimuat sesudah helpers.js; lihat "Modul tunda" di atas |
| `core/helpers.js` | **2 Jan 2027:** `pembandingTeks(locale, opsi)` = pembanding teks tersimpan untuk `.sort()`. **18 Des 2026:** `newItem("export")` -> Negara Asal "ID" (Indonesia; Import tetap kosong, ikut negara tab Dokumen). Formatter tanggal/angka (angka di layar & cetakan koma ribuan, titik desimal: `fmtRp`, `fmtRpPresisi`, `fmtNum`), escapeHtml, factory objek baru (newItem/newSkbEntry/newStop). Kolom barang CEISA & nama barang: `KOLOM_NAMA_BARANG`, `newItem(mode)` (Kode Barang "-", Merek TANPA MEREK, Tipe TANPA TIPE di Import), `itemDisplayName()` = kolom kiri ke kanan tanpa tanda kosong (`rapiBagianNama`: "-", TANPA MEREK/TIPE/...) dan tanpa bagian yang sudah tertulis -- satu aturan untuk kartu, salinan, laporan, surat & CIPL; `barangBerkolomCeisa()` membedakan barang lama (nama utuh di Uraian). Kode CEISA per barang: `KONDISI_BARANG` / `kodeKondisiBarang()` / `labelKondisiBarang()` (1 = BARU, 2 = BUKAN BARU; bawaan Import 1, Export kosong). Peti kemas (**21 Des 2026**): No. Kontainer `teksKontainer()` = "NOMOR / UKURAN / MUATAN" per kontainer, `muatanDariKode()` (KODE JENIS KONTAINER 8 / F -> FCL, 7 / L -> LCL, 4 -> EMPTY); tipe peti kemas `TIPE_KONTAINER` (kode CEISA 1-8, 99), `kodeTipeKontainer`, `labelTipeKontainer`, `teksTipeKontainer`. Jenis muatan & peti kemas hanya untuk kiriman laut (`muatanKiriman`, `kontainerKiriman`, `segelKiriman`, `tipeKontainerKiriman`; isian lama di jadwal udara tidak ditampilkan / disalin). Pengecualian: kolom LCL/FCL Daily Import menulis LCL untuk kiriman udara (`muatanDailyImport`, features/copy-templates.js). DOKUMEN PELENGKAP: `KODE_DOKUMEN_CEISA` = nama seluruh kode dokumen pelengkap pabean (`namaDokumenCeisa`; kode di luar daftar tetap terbaca "Dokumen kode 123"); `kenaliDokumenPelengkap(dok, opsi)` menentukan peran satu dokumen -- dokumen pengiriman PI 959 / LS 958 / Polis 530 (`DOK_PENGIRIMAN`), fasilitas per barang (456 SKB PPN, 457 SKB PPh, 912 Masterlist, 860/861 COO), atau dokumen lain; kode umum (911, 999) / tak dikenal lewat label PDF, dan lewat nomornya bila `opsi.tebakNomor`. Satu jadwal: `s.dokPelengkap` = `{ pi: [], ls: [], polis: [], lain: [] }` -- tiap dokumen `{ nomor, tanggal }` (dokumen lain + `kode`), nomor yang sama tidak diulang (`tambahDokumenPengiriman`, `rapikanDokPelengkap`, `dokPelengkapKosong`); `dokPelengkapJadwal(s)` membacanya, atau menyusunnya dari kolom lama (`pecahNomorDokumen`: "A, B" -> dua dokumen); `ringkasDokPelengkap()` = kolom lama (nomor "A, B" + tanggal dokumen pertama) untuk templat salin, Bulk Excel & data lama. `semuaKiriman()` = jadwal kedua buku. Jenis pengeluaran berformat Billing: `danaJenisBilling(j)` (Billing & Billing SPTNP: KAS NEGARA, Nomor Billing, isian pungutan, kelompok Billing di laporan), `danaJenisSptnp(j)` (isian Penalty), `DANA_JENIS_SPTNP`. `tanggalDariAju()`: tanggal di nomor aju CEISA (karakter 13-20 = tahun-bulan-tanggal, `000020POL85820261016024172` -> 2026-10-16; tanda pisah diabaikan, yang tidak sah -> "") -- dipakai sebagai tanggal PIB/PEB BAWAAN, selalu bisa diubah. Format BEROPSI selalu lewat `angkaLokal()` / `tanggalLokal()` (formatter Intl disimpan) -- `toLocaleString(locale, opsi)` membangun formatter baru tiap panggilan. `kunciAlnum(v)` = SATU kunci pembanding nomor & nama (huruf besar, hanya A-Z 0-9: "PT. Abc-1" -> "PTABC1") -- dipakai nomor aju, BL/AWB, nomor invoice, nama pihak/customer, kode sarana angkut; jangan menulis normalisasi serupa lagi di berkas lain. INVOICE & PACKING LIST (satu PIB/PEB bisa memakai beberapa): `s.dokInvoice` = `[{ nomor, tanggal, pl, plTanggal }]` -- `rapikanDokInvoice` (nomor kembar disatukan), `ringkasDokInvoice` (kolom lama: nomor "A, B", tanggal invoice pertama, PL "PL-A, PL-B"), `dokInvoiceDariKolomLama` / `susunDokInvoice` (kolom dokumen_invoice selama ringkasannya sama dengan kolom lama; diubah dari luar -- versi lama / Bulk Excel -- kolom lama yang menang), `dokInvoiceJadwal(s)`, `pasangkanInvoicePl` (dokumen 380 & 217 berkas yang sama: nomor sama dulu, lalu urutan). Invoice tiap barang (`item.invoiceNomor`): `kunciInvoiceBarang` (barang tanpa tanda mengikuti tetangganya; invoice yang belum punya barang di antara kedua tetangganya didahulukan), `tandaiInvoiceBarang` (yang disimpan; satu invoice = tanpa tanda), `kolomInvoiceSalin` (kolom NO. INVOICE templat salin & Bulk Excel: nomor tiap invoice di baris barang PERTAMA kelompoknya, satu nomor per sel tanpa baris baru) |
| `core/date-parse.js` | Pembaca tanggal yang DIKETIK: `bacaTanggalKetik(teks)` -> "yyyy-mm-dd" atau "" (murni string, tanpa DOM; diuji di qa/engine-test.js). Hari dulu baru bulan ("5/11/2026" = 5 November; bulan-hari hanya bila hari-bulan mustahil), tahun di depan = ISO, nama bulan Indonesia / Inggris / Romawi, lengkap atau singkatan (Agu, Agt, Ags, Agst, Okt, Des, Mei, Sept, ...), nama hari / "tgl" / jam di belakang diabaikan, tahun dua angka = yang terdekat dengan tahun ini, tahun tak ditulis = tahun ini, tanpa pemisah hanya 8 / 6 / 4 angka (panjang lain tidak ditebak), kata hari ini / besok / kemarin / lusa. Tanggal yang tidak ada ("31/04/2026") dan tahun di luar 1900-2100 DITOLAK, tidak digeser ke bulan lain. `tanggalIsoSah(iso)` = syarat penyetel `.value` kotak tanggal (hanya yyyy-mm-dd baku yang tanggalnya ada). "Hari ini" memakai `todayISO()` bila ada, supaya uji bisa membekukannya |
| `core/lartas.js` | **21 Des 2026:** JENIS COO (skema tarif preferensi): `SKEMA_COO` (kode, Form, kode fasilitas CEISA, mitra, negara; RCEP satu skema per mitra), `labelSkemaCoo`, `skemaCooBaku`, `skemaCooDari(teks, negara)` (FTA / Form / nama perjanjian per kata, `SKEMA_COO_ALIAS`), `skemaCooDariFasilitas(kode, negara)` (69 = RCEP menurut negara), `skemaCooNegara(negara)` (jenis untuk negara asal); ICA-CEPA di `FTA_INDONESIA`. Lartas per barang (buku Import): `kebutuhanLartas(s, items)` = PI / LS / SNI yang wajib beserta sebabnya -- HS Code bertanda di Database HS Code (`lartasHsCode`, peta per HS disusun ulang tiap `versiHsCode` berubah) atau barang bukan baru (PI, Permendag 24/2025 Pasal 5); `lartasKurang(s, items, dok)` = PI / LS yang wajib tapi belum bernomor. `FTA_INDONESIA` (perjanjian dagang yang berlaku untuk impor, form SKA-nya bila baku) & `petunjukFtaCoo(s, items)` = kalimat petunjuk COO menurut negara asal barang |
| `core/prediction-mundur.js` | Dibutuhkan di Pabrik: `rencanaMundur(s, butuh)` -> ETA paling lambat (pembagian dua atas `buildDeliverySchedule` kiriman "polos" berute sama, tanpa milestone & tanpa kapal) & ETD paling lambat (ETA - transit terpanjang), beserta langkah daratnya; `statusKebutuhan(s)` -> telat / mepet / aman (Estimated Delivery) atau tepat / telat (In Factory) |
| `core/state.js` | Satu-satunya tempat state mutable app: `data`, `activeMode`, `draftItems`, `draftStops`, `draftDokPelengkap` (PI, LS, Polis & dokumen lain di form), `currentDetailId`, `currentPage`, `pageSize` |
| `core/negara.js` | Kode negara ISO 3166-1 alpha-2 (Referensi Negara CEISA, KODE NEGARA ASAL): `DAFTAR_NEGARA` 249 negara (nama Indonesia, nama resmi ISO, nama Inggris lazim). `kodeNegara()` teks apa pun -> kode ("kr", "KOREA, REPUBLIC OF (KR)", "Korea Selatan", "South Korea", "KOREA"), `labelNegara()` "KR — Korea Selatan", saran `#negaraList` untuk kotak Kode Negara Asal (bisa diketik: kode atau nama), diisi begitu kotaknya disentuh |
| `core/unlocode.js` | **12 Des 2026:** SALAH KETIK SATU HURUF pada nama pelabuhan / bandara kurasi dikenali (`cariPortSalahKetik`, langkah terakhir sesudah data dunia): kata >= 6 huruf berjarak satu suntingan (ganti / sisip / hapus / tukar dua huruf bersebelahan) dari SATU alias -- "INCEHON" = Incheon, "HAMBRUG" = Hamburg; dua kandidat = tidak ditebak. `portSalahKetik(teks)` -> { salah, betul } (dipakai catatan Cek Dokumen). Referensi pelabuhan & bandara: satu daftar UN/LOCODE (`KRPUS`, `IDCGK`) yang dikenali dua arah dengan kode pendek gaya IATA (`PUS`, `CGK`): `resolvePortCode()`, `resolveUnlocode()`, `resolvePortCountry()`, `portDisplay()`, `portCodeLabel()`. Alias sampai 4 huruf harus sekata (`PORT_ALIASES`); di luar daftar ini jatuh ke data dunia (`cariKodeDunia` / `cariEntriDunia`, lihat "Data dunia"). ALIAS DOKUMEN `portKotaNegara()` = "KOTA, NEGARA" untuk isian yang tercetak (VNSGN -> "HOCHIMINH, VIETNAM", KRPUS -> "BUSAN, KOREA", IDJKT -> "JAKARTA, INDONESIA"): kota induk metro, nama tanpa kata Port/Airport/Terminal/International, ejaan dokumen di `PORT_KOTA_DOKUMEN`, nama negara singkat di `PORT_NEGARA_DOKUMEN` (KR -> KOREA, US -> USA); kode tak dikenal dikembalikan apa adanya. Dipakai Port of Loading & Final Destination Permintaan Nomor Invoice dan cetak CIPL/SI. `portKodeKeAlias()` = isian yang berisi UN/LOCODE POLOS (pengajuan lama menyimpan "KRPUS", atau kode yang diketik) -> aliasnya; teks lain apa adanya ("HOCHIMINH CITY, VIETNAM" yang ditulis sendiri tidak disentuh) -- dipakai form (saat isian berubah & saat pengajuan lama dibuka untuk diubah), kolom riwayat, rincian, dan cetak CI/PL/SI **23 Des 2026:** daftar saran pelabuhan (`DATALIST_PELABUHAN`, ribuan pilihan) diisi saat kotaknya difokus (`isiDatalistPelabuhan`), bukan di latar sesudah aplikasi dibuka. |
| `core/data-dunia.js` | DATA DUNIA (assets/data/dunia.json, dimuat bila perlu): `muatDataDunia()` (sekali, satu janji), `siapkanDataDunia(d)` (indeks kode/IATA/nama, disusun bertahap; entri kurasi dilewati), `cariKodeDunia(kode)`, `cariEntriDunia(teks)` (langkah terakhir `cariPortEntry`), `cariSaranDunia(teks, moda, maks)` + `isiSaranDunia(kotak)` (saran datalist Asal/Tujuan/transit selagi mengetik), `siapkanDataDuniaLatar()` (dipanggil `selaraskanPrediksi`: ambil saat senggang bila ada pelabuhan jadwal tak dikenali). Dimuat sesudah unlocode.js |
| `core/cari-jadwal.js` | **1 Jan 2027, baru:** PENCARIAN JADWAL yang membaca seluruh isi jadwalnya (`jelajahJadwal`): `cariKata(q)`, `cariCocok(s, kata)`, `cariLetak(s, kata)` (kolom & potongan yang cocok), `cariLupakan()` (sesudah datanya berubah). Dipakai papan & Cari Cepat. Uji: qa/cari-jadwal-test.js |
| `core/mapping.js` | **1 Jan 2027:** nama tiap kolom untuk pengguna, `labelKolomJadwal(kolom, buku)` (`LABEL_KOLOM_*`). **21 Des 2026:** `seal` & `containerType` (kolom `container_type`, kode CEISA) -- migration-kontainer-seal.sql. Konversi baris Supabase (snake_case) <-> objek JS (camelCase). Barang: kolom CEISA `kode_barang`, `nama_barang` (Uraian), `merek`, `tipe`, `ukuran`, `spesifikasi_lain`, `kode_kondisi_barang`, `kode_negara_asal`; barang lama yang masih punya Pattern / Size / Mold No di kolom lamanya dilebur ke Uraian saat dimuat (`uraianBarangTersimpan`), kolom lama tidak ditulis lagi. Pengiriman: `pi_date`, `ls_date`, `polis_asuransi`, `polis_asuransi_date` (Tanggal PI & LS, Polis Asuransi -- migration-tanggal-pi-ls-polis.sql); `dokumen_pelengkap` jsonb = `s.dokPelengkap` (PI, LS, Polis lebih dari satu + dokumen lain -- migration-dokumen-pelengkap.sql), kolom lama tetap ditulis sebagai ringkasannya; jadwal sebelum kolom itu ada dibaca dari kolom lama. Barang: `pi_nomor` & `pi_no_item` (PI barang ini & nomor urutnya di dokumen PI). Barang dimuat menurut kolom `urutan` (`urutkanBarisBarang`; migration-urutan-barang.sql), bukan urutan jawaban database; baris tanpa urutan di belakang, urutan jawabannya. Invoice & Packing List: `dokumen_invoice` jsonb = `s.dokInvoice` hanya bila invoicenya lebih dari satu (satu invoice = NULL); kolom lama `invoice` / `invoice_date` & Packing List di `data_pabean` selalu ditulis dari ringkasannya; barang: `invoice_nomor` (migration-dokumen-invoice.sql) `rowToShipment` membawa `versi` (migration-simpan-atomik.sql; bukan isian, tidak pernah ditulis balik). |
| `core/referensi-ceisa.js` | `REF_CEISA`: tabel Referensi CEISA 4.0 ([kode, NAMA]) untuk pilihan Data PIB/PEB & nama tercetak di cetak draft. Dimuat sebelum core/data-pabean.js |
| `core/data-pabean.js` | **2 Jan 2027 (alias kapal):** isian `aliasVessel` & `aliasVoyage`, `aliasKapal`, `samaLewatAlias`, `catatanAlias`. **2 Jan 2027 (Kawasan Berikat):** isian `jenisBc`; kategori ekspor bawaan 41 bila `konteks.kb`. **18 Des 2026:** Status perusahaan bernomor seperti CEISA -- `DP_PILIHAN.status` = `[nama, nama, "n - NAMA"]` (elemen ke-3 = teks pilihan; nilai tersimpan tetap namanya), `dpKodePilihan("status", "10" | "10 - LAINNYA")` -> LAINNYA; API importir bawaan "2" (API P, dulu "1"); Bank Devisa Hasil Ekspor bawaan TRANSAKSI_TUNAI (`dpBawaan` Export). Uji: qa/bawaan-barang-pib-test.js. Data PIB/PEB: daftar definisi isian per tab CEISA (`DP_GRUP`, `DP_PIHAK`, `DP_PUNGUTAN_*`, `DP_BARANG`; `dok` pib/peb), daftar pilihan (`DP_PILIHAN` dari `REF_CEISA`), kode <-> tampilan (`dpKodePilihan`, `dpNamaPilihan`), `rapikanDataPabean` (data lama dipindah ke bentuk berkode), nilai bawaan (`dpBawaan`, `terapkanBawaan`, `dpEfektif`; alamat & negara shipper yang dikenal `DP_PEMASOK` / `dpPemasok`), nilai dari jadwal (`dpNilaiHitung`, `dpDokumenJadwal`), baris datar untuk Bulk Excel (`dpKeBaris` / `dpDariBaris`, versi barang `dpBarangKeBaris` / `dpBarangDariBaris`) NILAI BAWAAN PER BARANG (`DP_BARANG_BAWAAN`): PIB Metode Penentuan Nilai Pabean METODE 1 & Statement Perbedaan Harga T -- isian barang yang kosong berlaku sebagai nilai itu (`dpBarangEfektif`: editor pena barang & Cek PIB/PEB -- di Cek hanya dibandingkan bila draft MENCANTUMKAN isiannya, jadi draft tanpa kolom itu tidak mendapat temuan baru), isian lain tetap menang; yang disimpan hanya isian yang berbeda dari bawaan (`dpBarangTanpaBawaan`), jadi barang lama ikut tanpa diubah satu per satu. Uji: qa/bawaan-barang-pib-test.js. |
| `core/kawasan-berikat.js` | **2 Jan 2027, baru:** SAKLAR KAWASAN BERIKAT & dokumen pabean tiap jadwal: `kbSetelan`, `kbBerlaku(iso)`, `bcJadwal(s)`, `pakaiBc23(s)`, `bcDibuat(s)`, `bcDariAju(aju)`, `kbTanggalPabean(s)`, `jalurDiPelabuhan(s)`, `namaBc` / `ketBc`, kode fasilitas (`kbFasilitas`), `kbMuat` / `kbTerapkan` / `kbSaatBerubah`. Lihat "Kawasan Berikat" |
| `data/lampiran.js` | Lampiran di Supabase Storage (bucket privat `lampiran-jadwal`): `unggahLampiran` (berurutan; satu gagal -> yang sudah terunggah dihapus lagi), `hapusLampiran` (usaha terbaik), `bukaLampiran` (jendela dibuka dulu, alamat bertanda tangan menyusul -- tidak diblokir sebagai pop-up), `bukaBerkasLokal` (pratinjau berkas yang belum diunggah lewat tautan blob: -- jenis isinya dari `LAMPIRAN_JENIS` menurut ekstensi, bukan laporan peramban, jadi tidak pernah tampil sebagai halaman HTML di asal aplikasi), `rapikanBerkas`, chip lampiran (`chipBerkasHtml`), pengelola lampiran kotak isian (`buatPengelolaBerkas`: lama / baru / dilepas; `kosong` = teks saat belum ada lampiran, "" = tanpa teks), isian showPrompt `type: "berkas"` (`isianBerkasHtml`, tulisan tombolnya `tombol`), tautan hanya-baca (`tautanLampiranHtml`), `semuaLampiranJadwal`, pesan galat yang menunjuk langkah berikutnya (`pesanGalatLampiran`) |
| `data/nopol-jadwal.js` | **2 Jan 2027, baru:** NO. KENDARAAN JADWAL DARI SURAT JALANNYA: `nopolJadwal(s)` (isian sendiri, kalau kosong nomor mobil surat jalan yang ditautkan), `nopolDari(isian)` (nomor mobil di sebuah isian), `nopolMuat()` (dibaca ulang sesudah papan dimuat & tiap surat jalan berubah), `nopolIsiForm` / `nopolForm` (kotaknya di form). Uji: qa/nopol-jadwal-test.js |
| `data/realtime.js` | **2 Jan 2027 (Kawasan Berikat):** `realtimeTambah(tabel)`: kanal tabel yang hanya dipakai satu halaman, dibuka saat halamannya dibuka. **21 Des 2026:** `hs_tarif_preferensi` di `RT_TABEL` (didaftarkan migrasinya sendiri). Pembaruan langsung (Supabase Realtime): satu kanal per tabel (`RT_TABEL`), `realtimeMulai` / `realtimeBerhenti` (sesudah masuk / sesi berakhir), `realtimeDaftar(tabel, fn)` untuk penangan tiap berkas, gema sendiri (`realtimeCatatTulis`, `realtimeTulisanSendiri`), siaran jadwal tersimpan (`realtimeSiarkanJadwal`), sinkron jadwal tertarget / muat ulang diam-diam, `realtimePasangBaris`, `realtimeGambarUlang`, keadaan di menu akun (`realtimeKeadaan`, `rtGambarStatus`), pengaturan per kunci (`RT_PENGATURAN`; termasuk rekening bawaan vendor Salin Groupware `fund-vendor-bank` -> `fexBankMuatUlang`). Lihat "Pembaruan langsung (realtime)" Daftar PPJK surat bea cukai (`report_settings` kunci `surat-ppjk`) ikut `RT_PENGATURAN` -> `suratPpjkMuat`. |
| `core/gabung-jadwal.js` | **21 Des 2026:** label No. Kontainer / No. Seal / Tipe Kontainer; nilai tipe tampil "5 - Reefer/Refrigerated". Simpanan yang BENTROK: `gabungSimpanBentrok` (per kolom: saya / mereka / dua-duanya; daftar barang & transit utuh), `sidikNilaiKolom` (kosong = null, kunci objek terurut). Nama isian per kolom database untuk manusia (`labelKolomJadwal(kolom, mode)`, ID & EN, yang ikut buku dari MODE_LABELS) & nilainya (`nilaiKolomTampil`), `fmtWaktuJadwal`. Dipakai form (bentrok) & riwayat. Lihat "Simpan atomik, bentrok, riwayat & cek database" |
| `data/skema.js` | Cek kolom database sesudah masuk (`periksaSkemaDb`, hanya peran yang menulis jadwal): `info_skema_jadwal()` atau coba `select ... limit 0`; `skemaDb` (keadaan, atomik, hilang, migrasi), baris "Database" di menu akun (`skemaGambarStatus`), toast sekali per masuk (`skemaBeriTahu`) |
| `data/setelan.js` | PENGATURAN BERSAMA di tabel `report_settings` (kunci -> JSON): `setelanBaca(kunci)` (null bila belum pernah disimpan; kunci yang diminta berdekatan dikirim sebagai satu permintaan) & `setelanSimpan(kunci, value)`. Galat dilempar ke pemanggilnya |
| `data/api.js` | **23 Des 2026:** jadwal yang tanggalnya sudah lewat ditandai tiba di memori SEBELUM gambar pertama (`tandaiTiba`), lalu ditulis ke database (`syncArrivedStatuses`) -- papan digambar sekali, bukan dua kali. **21 Des 2026:** KOLOM_OPSIONAL `seal` & `container_type` (migration-kontainer-seal.sql). Semua panggilan CRUD ke Supabase (load/create/update/persistFields). SIMPAN ATOMIK: `createShipment` / `updateShipmentRecord` lewat `rpcSimpanJadwal` (fungsi database `simpan_jadwal`, satu transaksi; `opsi.versi` + `opsi.saatBentrok` untuk simpanan yang bentrok, `SimpanJadwalDibatalkan` = "Tinjau Dulu"); fungsinya belum ada -> cara lama di bawah. `barisBarangSimpan`, `terapkanDitinggal`, `peringatkanKolomJadwal` / `peringatkanKolomBarang`. `ambilSemuaBaris`: batas 500 halaman = galat `TERPOTONG`. `simpanTanggalPabrik(id, tanggal)`: Tanggal Dibutuhkan di Pabrik lewat fungsi database `set_needed_date` (Viewer & EXIM, hanya kolom needed_date jadwal Import); fungsinya belum ada -> EXIM menulis langsung, Viewer diberi tahu berkas migrasinya. `loadShipments({ diam: true })` = muat ulang di latar (realtime). Menulis jadwal mencatat gemanya (`realtimeCatatTulis`); simpan form & jadwal baru menyiarkan id-nya sesudah barang & terminal transit tersimpan (`realtimeSiarkanJadwal`; `createShipment(..., { tanpaSiaran })` untuk Bulk Import). Simpan form = tulis bersamaan + jawaban simpan dipasang langsung ke papan (`terapkanJadwalTersimpan`, lihat Performa). Sesudah papan tergambar, Database HS Code disiapkan di latar (`siapkanLartasLatar`) supaya tanda lartas terbaca di kartu & Ringkasan. `needed_date` (Dibutuhkan di Pabrik) termasuk `KOLOM_OPSIONAL`; Kolom dari migrasi yang mungkin belum dijalankan ada di `KOLOM_OPSIONAL` (No. Kendaraan; LS, Tanggal Invoice, Tanggal Master & House B/L-AWB -- migration-ls-tanggal-dokumen.sql; Tanggal PI, Tanggal LS, Polis Asuransi & tanggalnya -- migration-tanggal-pi-ls-polis.sql): jadwal tetap tersimpan tanpa kolom itu, satu pemberitahuan menyebut isian yang tertinggal (nama isian dua bahasa). `dokumen_pelengkap` (migration-dokumen-pelengkap.sql) hanya dilaporkan tertinggal bila memang ada yang hilang -- dokumen kedua dst. atau dokumen lain (`hilang`); satu dokumen per jenis tetap utuh di kolom lama. Barang (`sisipkanBarang`): sebelum migration-barang-ceisa.sql, hanya kolom yang ditolak database yang ditinggalkan -- Kode Barang s.d. Spesifikasi Lain dilebur ke Uraian, Kode Kondisi, Negara Asal, PI barang & No. item di PI (`KOLOM_BARANG_OPSIONAL`) dibuang -- lalu disisipkan ulang; barang tidak pernah hilang. Tiap baris barang membawa `urutan` (posisinya di daftar, 1 = Seri Barang 1); database yang belum mengenalnya (migration-urutan-barang.sql, juga di `KOLOM_BARANG_OPSIONAL`) menyimpan barang tanpa urutan + pemberitahuan |
| `ui/dom.js` | **26 Des 2026:** `bacaExcel(buf, opsi)` = XLSX.read untuk berkas pilihan pengguna; rusak / berkata sandi -> `galatExcel` / `galatBerkas` (pesan untuk pengguna, `berkasRusak`). **Des 2026:** `autoSizeInput` mengukur placeholder dalam bentuk Title Case-nya (`judulKata`) -- judul-kata.js menulis ulang atributnya sesudah kotak diukur, dulu "Terjumlah Otomatis" di Total Package terpotong. Shortcut `$`/`$$`, referensi elemen DOM yang sering dipakai. SERET & LEPAS KE SELURUH FORM `pasangZonaLepas(zona, { teks, lepas, boleh, mulai })` -- satu pembantu untuk form jadwal (seluruh `#viewForm`), Pengajuan Dana & PO / PR: hanya seretan BERKAS (teks antar kotak isian tetap biasa), sorotan `.is-dragover` + petunjuk melayang dari `data-drop-teks` (dua bahasa; gayanya satu, `[data-drop-teks].is-dragover` di css/components.css), lepasan berkas selalu dicegah (peramban tidak membuka berkasnya), `mulai` = saat berkas mulai diseret (menyiapkan mesin OCR, `ocrPanaskan`) |
| `ui/fokus.js` | Langsung siap mengetik: kursor ke isian KOSONG pertama saat membuka form jadwal, pop-up, panel nomor dokumen, atau menambah baris (`fokusIsianPertama`). Enter = isian berikutnya di wadah `[data-enter-lanjut]` (di isian terakhir: `data-enter-kirim` ditekan / `data-enter-akhir` difokus; `[data-enter-sendiri]` = tabel yang mengurus Enter-nya sendiri). Fokus kembali ke tombol pemicu saat dialog ditutup (`kunciFokus` menemukan kembarannya sesudah digambar ulang); kotak yang ditutup di atas kotak lain mengembalikan fokus ke kotak teratas yang masih terbuka. iOS tidak memperbesar halaman saat kotak difokus |
| `ui/navigasi-panah.js` | MODE NAVIGASI PANAH: Ctrl+` (bukan ⌘+`) menyalakan / mematikan, toast di atas mengabarkan keadaannya, kotak yang difokus bercincin aksen (`body.mode-panah`, components.css). Selama menyala ← → pindah ke kotak sebelumnya / berikutnya di BARIS tabel yang sama, ↑ ↓ ke kotak KOLOM yang sama di baris atas / bawah (kolom dikenali dari data-f, data-fl-f, data-fac, name, atau urutan sel -- `kolomPanah`; baris tanpa kolom itu dilewati); di luar tabel keempat panah mengikuti urutan isian wadahnya. Hanya kotak yang bisa diisi (`bisaDiisi`, fokus.js); ujung tabel = diam (panah tetap dicegah supaya pilihan <select> tidak berubah); Ctrl/Shift/Alt+panah tetap milik peramban. Isi kotak tujuan tersorot. Fase tangkap |
| `ui/number-input.js` | Kotak angka bergaya ketik aplikasi (koma ribuan saat diketik, `NUMBER_INPUT_SELECTOR`: `[data-num]`, `[data-dn-number]`, Qty / Unit Price / Neto / Bruto tabel barang), pengurai `parseInputNumber` / `parseLooseNumber` (berkas luar), `hitungRumus`. **Des 2026: RUMUS TANPA "="** di SEMUA kotak angka -- "1+1", "12*4", "1/2", "2x3", "1,000-15%" (`adalahRumus`: operator sesudah angka / kurung; "-500" & "10%" tetap angka); selagi diketik operatornya tidak dibuang (`applyLiveRumusFormat`), `parseInputNumber` membaca NILAI rumusnya (`nilaiRumusSementara`, dulu "1+1" terbaca 11). ENTER PERTAMA menghitung di tempat (hasil tersorot, fase tangkap -- Enter halaman tidak jalan), ENTER KEDUA baru menjalankan Enter biasa (pindah baris / isian); meninggalkan kotak juga menghitung (`terapkanRumusAngka`, 4 desimal, rumus salah ditandai `fl-rumus-salah`). Kotak Jumlah Rincian Biaya (fund-lines.js) mengikuti aturan Enter yang sama |
| `ui/menu-kartu.js` | **29 Des 2026, baru (modul tunda):** MENU PEMILIH JENIS berbentuk kartu berkelompok, dipakai Nomor Dokumen (`#docNumTabs`, `DN_MENU`), Cek Dokumen (`#cekMenu`, `CDV_CEK`), dan sejak 2 Jan 2027 Banding Quotation (`#bqTabs`, `BQ_MENU`) & Kawasan Berikat (`#kbTabs`, `KB_TAB`): `menuKartu(wadah, opsi)` -> `{ gambar }`. opsi: kelompok, butir, atribut datanya, jenis aktif, `pilih` ATAU `alamat` (jenis yang punya alamat sendiri: router yang membukanya), `boleh` (hak akses), `tanda` (hasil pengganti keterangan), `panel`, `sesudahKlik`. Pola tablist (satu perhentian Tab; panah, Home, End), di ponsel satu tombol yang membuka daftarnya (Esc menutup). Uji: qa/menu-kartu-test.js |
| `ui/jarak-pilihan.js` | **23 Des 2026, baru (modul tunda):** jarak di kanan teks terpanjang daftar `<select>` (`beriJarakPilihan`, `lepasJarakPilihan`). Padding CSS pada `<option>` tidak dipakai peramban, jadi `label` tiap pilihan diberi spasi tetap tepat sebelum daftarnya terbuka lalu dilepas lagi; teks & nilainya tidak disentuh, lebar kotaknya dikunci selama terbuka. Layar sentuh dilewati |
| `ui/pilihan-tambah.js` | DROPDOWN YANG BISA DITAMBAH: `<select>` + pilihan "+ Tambah …" (`data-pilihan-tambah`) untuk daftar nama yang tumbuh -- Dibayarkan Kepada (features/fund-vendor.js) & Customer invoice (features/invoice-pihak.js). `pilihanSatukan` (gabungan tanpa kembar, kunci tanpa beda huruf & tanda baca, urut abjad), `pilihanGambar` (yang terpilih tetap terpilih), `pilihanPastikan` (nilai dari luar daftar jadi pilihan; ejaan yang ada menang), `pilihanPilih`, `pilihanPasangTambah` (pilihan "+ Tambah" tidak pernah tinggal terpilih) |
| `ui/feedback.js` | **2 Jan 2027 (Kawasan Berikat):** isian `type: "isi"` (wadah bebas milik `pengelola`). **29 Des 2026:** panel detail ikut dihitung saat kotak ditumpuk, tingkat latarnya selalu ditulis ulang; isian `type: "foto"`; `promptSibukTeks` (kemajuan di tombol Simpan). **26 Des 2026:** `sebabGalat(e)` (isi `{err}` pesan gagal), `showPrompt({ cancelText })`. **24 Des 2026:** `showPrompt` bertab (`tabs`, `field.tab`, `tabAwal`, `bukaTabPrompt`), type "teks", tombol di kanan label (`aksi`), galat `{ galat, isian }`. **23 Des 2026:** `showConfirm(isi, ya, opsi)` -- `isi` kalimat, atau susunan `{ teks, rincian, tabel, pilihan, catatan, permanen }` yang digambar `isiKonfirmasiHtml` (data yang kena jadi baris berlabel, "Tidak bisa dikembalikan" merah). **Des 2026:** showPrompt `checks` + `pilihSemua: true` -> kotak "Pilih Semua" tiga keadaan di kanan labelnya + hitungan "3/11" (`promptPasangPilihSemua`, tidak ikut terbaca sebagai pilihan); `kolom: 2` -> dua kolom di layar >= 576px. Toast (judul + kalimat per jenis, `{ judul, tetap }`, jeda saat difokus / tab tersembunyi) & modal konfirmasi (pengganti alert/confirm bawaan browser); pop-up yang dibuka di atas pop-up lain dinaikkan lapisannya (latar meredupkan yang di bawah). Posisi toast murni CSS (`.toast-stack`). Pop-up isian: kursor di isian kosong pertama, Enter ke isian berikutnya, Enter di isian terakhir = Simpan. Konfirmasi hapus/peringatan memfokus Batal, konfirmasi biasa memfokus tombol utamanya Pop-up isian juga punya isian kotak centang (`type: "checks"`) & lampiran (`type: "berkas"`, pengelola dari data/lampiran.js), aksi ketiga di kiri (`aksiKiri`), dan onSubmit berupa janji (tombol berputar, kotak terkunci sampai selesai; Enter di tombol menjalankan tombolnya). `toastMigrasiKe` bertambah tiap toast migrasi (menyebut migration-*.sql): simpan form jadwal & Bulk Import tidak menutup dengan toast "berhasil" bila penyimpanannya sendiri memunculkan peringatan migrasi Tombol tindakan di toast: `{ aksi: { label, onClick } }` (#toastAksi; diklik = toast tertutup lalu onClick). |
| `ui/cetak-modal.js` | **12 Des 2026:** TEKS PRATINJAU BISA DIPILIH & DISALIN di semua cetakan (nama barang disalin untuk dicari) -- `.cetak-bingkai` tidak lagi `pointer-events: none` (css/components.css). Roda tetikus & sentuhan di atas pratinjau tetap menggulir kotak (bingkai setinggi isinya, dokumennya tidak bisa digulir sendiri); Esc & Ctrl+P di dalam bingkai ditangkap `cetakTekanTombolBingkai`; mengetik tetap hanya di mode Ubah teks. MODAL CETAK (`#cetakModal` di index.html): surat tampil sebagai pratinjau selebar kertas A4 di kotak aplikasi (iframe `sandbox="allow-same-origin allow-modals"` -- tanpa izin skrip), lalu dicetak dari iframe itu; menggantikan jendela baru (about:blank) + `print()` yang meninggalkan dua lapis untuk ditutup dan bisa diblokir peramban sebagai pop-up. `bukaModalCetak({ jenis, nomor, judulBerkas, muat, kertas, siapkan })`: kotak dibuka DULU, `muat()` (async, mengembalikan HTML dokumen lengkap) dipanggil sesudahnya, hasilnya ditulis ke iframe (`document.write`, bukan `srcdoc` -- hasil sama di jsdom), kertas dikecilkan (`transform: scale`) di layar sempit dan pembungkusnya (`#cetakUkur`) mengikuti ukuran hasil kecilnya. Tombol Cetak (atau Ctrl/Cmd+P selagi kotak terbuka) memanggil `print()` pada iframe; selama dialog cetak terbuka `document.title` diganti `judulBerkas` karena nama berkas "Save as PDF" diambil dari judul halaman induk, lalu dikembalikan pada `afterprint`. Sesudah dialog cetak ditutup kotak menutup SENDIRI (kotak centang "Tutup otomatis setelah dicetak", diingat di localStorage `cetak-tutup-otomatis`, bawaan menyala; `afterprint` datang juga saat dibatalkan, jadi yang membatalkan membuka lagi dari daftar). `kertas`: "a4" (bawaan), "a4-mendatar" atau "a3" (A3 tegak, name plate) (`CETAK_KERTAS`, `cetakUkuranKertas`) -- lebar bingkai = lebar kertas. `siapkan(dok)` (opsional, boleh async): dipanggil sesudah surat tertulis & bingkainya tampil (tata letak jadi), sebelum tombol Cetak menyala -- untuk surat yang menata diri dengan mengukur. UBAH TEKS SEBELUM CETAK (tombol "Ubah teks" `#cetakUbah` di kaki kotak, untuk SEMUA cetakan): koreksi kecil langsung di pratinjau (mis. angka yang selisih Rp1 dengan tagihan aslinya) -- body surat diberi `contenteditable` + `spellcheck="false"`, bingkai bisa diklik (`.cetak-mode-ubah .cetak-bingkai { pointer-events: auto }`), bilah petunjuk `#cetakUbahInfo` tampil (menempel di atas; di ponsel ikut tergulung). Hanya untuk cetakan itu: data aslinya tidak berubah, tidak ada yang tersimpan. Blok terdalam yang diketik ditandai `data-ubah="manual"` (kuning), yang ikut dihitung ulang `data-ubah="hitung"` (biru) -- gayanya (`CETAK_GAYA_UBAH`, disisipkan sebagai `#cetak-gaya-ubah`) seluruhnya di `@media screen`, jadi tidak ikut tercetak. Opsi `ubah: { diubah(dok, blok), rapikan(dok), petunjuk }`: `diubah` dipanggil tiap kejadian `input` di surat (Pengajuan Dana menghitung ulang TOTAL & Terbilang), `rapikan` sebelum `print()` & saat mode ubah dimatikan, `petunjuk` = kalimat tambahan di bilah petunjuk. Pendengar `keydown`/`input`/`paste`/`drop` dipasang dari halaman induk ke dokumen bingkai (iframe tetap tanpa izin skrip) -- terbukti jalan di Chrome sungguhan. Tempelan selalu TEKS BIASA (`cetakTempelTeks` -> `execCommand("insertText")`; tabel/gaya salinan Excel tidak ikut, baris baru di ujung salinan sel dibuang); seret-lepas ke surat ditolak. "Kembalikan" (`#cetakKembalikan`) menulis ulang surat persis seperti saat pertama tampil (`htmlAsli`, salinan sesudah `siapkan`) dan memasang lagi mode ubah bila menyala; Esc di dalam surat selagi mengubah keluar dari mode ubah (kotak tetap terbuka, kursor ke tombol Ubah teks), Esc berikutnya menutup kotak seperti biasa; seleksi/kursor ketik dibuang sebelum `print()`. SEMUA cetak lewat kotak ini, tidak ada lagi `window.open` untuk mencetak: `cetakFundRequest` (Form Pengajuan Dana), `cetakSuratJalan` (Export & Lokal; `siapkan` = `sjIsiKertas` hanya Export -- Lokal menata dasar halamannya lewat CSS, `.l-lentur`), `cetakSuratBc`, `cetakCipl` (CI/PL/SI satu dokumen), `cetakMasterlist` (Stock Opname, `kertas: "a4-mendatar"`; `siapkan` mengukur lalu memecah halaman), `cekCetakDraft` (draf PIB/PEB + Lembar Koreksi). Gaya di `css/components.css` (MODAL CETAK): kartu selalu setinggi dialog supaya tidak melompat saat surat tampil, lebar maksimum 900px hanya di layar >= 768px (di bawahnya layar penuh), tombol Cetak sengaja TANPA kelas Bootstrap `.btn` (kelas itu menghapus latar tombol navy begitu kursor papan ketik mendarat di sana) -- semuanya dijaga `qa/dom-test.js` VARIAN: `bukaModalCetak({ varian: [{ kunci, label, jenis, judulBerkas, muat }], awal })` = satu kotak dua dokumen (PO | PR) dengan pilihan bergeser di kepalanya (`#cetakVarian`, `.cetak-varian` di components.css; panah kiri/kanan); teks yang diubah tiap varian disimpan selama kotak terbuka (`cetakPilihVarian`). BILAH GULIR TERSEMBUNYI, gulir tetap: badan kotak (`.cetak-badan`, components.css) dan kertas pratinjau (`#cetak-gaya-layar` disisipkan `cetakSembunyikanBilahGulir` lewat `cetakPasangPendengar`, `@media screen` saja) -- bilah gulir klasik Windows memakan 17px lebar kertas dan memicu bilah mendatar & tegak di dalam kertas (Daftar HS Code). VARIAN LEBIH DARI DUA (Surat Jalan tiga sopir): `cetakGambarVarian` menggambar PENOMORAN ‹ 1 2 3 › (`.cetak-varian--halaman`, role group, nomor aktif `aria-current="page"`, panah `[data-cetak-varian-geser]` mati di ujung) seperti langkah tinjauan OCR -- bukan penggeser yang tombolnya makin sempit; `judul` varian (nama lengkap) jadi tooltip & nama tiap nomor. Dua varian tetap penggeser (tablist). |
| `ui/cara-kerja.js` | "CARA KERJA" (?): penjelasan PANJANG yang dulu tampil di bawah isian dilipat ke tombol "?" kecil (`.ck` > `.ck-tombol`, tooltip & nama "Cara kerja" / "How it works"), biasanya di judul bagiannya; menekannya membuka SATU panel bersama `#ckPanel` (role dialog, di `<body>` -- tidak terpotong overflow / transform kartu) berisi kalimat lengkapnya, di bawah tombol (di atasnya bila ruang bawah kurang), selalu di dalam layar. Markup statis: sumber teks `.ck-isi[hidden]` di samping tombol (`.ck-p` per paragraf; boleh `data-en` / `data-i18n`, jadi ikut applyLang); bagian yang digambar JS: `caraKerjaHtml(isi \| [paragraf])` -> isi di atribut `data-ck-isi` tombolnya (textContent judul tetap judulnya). Tutup: tombol yang sama, × panel, Esc (fokus kembali ke tombol; Esc tidak ikut menutup pop-up di belakangnya), klik / fokus di luar, Tab keluar panel, `setLang`, hashchange, atau tombolnya hilang / tersembunyi (`checkVisibility`). Dipakai: form jadwal (Terminal Transit, blok Delay -- dua keadaan, Kronologi & Catatan, Daftar Barang, Incoterm & Nilai Barang, Bea & Pajak Impor, Data PIB + catatan tiap bagian Data PIB), No. Dokumen (tiga kotak pengaturan, Rincian/Subject, Jadwal Terkait surat jalan, rincian biaya & PO/PR di baris Tambah Baris, Invoice/Debit Note), Akun (kepala Daftarkan akun baru), Cek PIB/PEB (B/L-AWB pembanding), Masterlist (saran PIB di samping Tambah PIB). Peringatan & keterangan keadaan (nomor ganda, gagal baca) TETAP tampil di tempatnya; petunjuk 1-2 kalimat di dalam pop-up isian (showPrompt `hint`) juga tetap. Gaya: components.css "CARA KERJA" **13 Des 2026 -- ISI BERTATA:** selain paragraf `.ck-p`, isinya boleh `.ck-judul` (subjudul, ditulis Title Case di sumbernya), `.ck-langkah` (langkah bernomor -- counter CSS) / `.ck-daftar` (butir bertitik) berisi `.ck-butir`, dan `.ck-catatan` (kotak catatan / peringatan); `data-en` di tiap blok teks. Bagian JS: `ckJudul()`, `ckLangkah([..])`, `ckDaftar([..])`, `ckCatatan()` di dalam daftar `caraKerjaHtml()` -- dipasang apa adanya (`CK_BLOK_RE`), teks biasa tetap jadi paragraf. Pola tulis: satu kalimat ringkas, lalu langkah / butir, lalu catatan bila ada. Kalimat panel TIDAK dijadikan Title Case (`.ck-isi`, `.ck-panel-isi` di `JK_LEWATI`). Panel selebar `min(420px, 100vw - 24px)`. Semua panel statis ditulis ulang begini (kamus `form.note.*` & `u.2.daftar.barang` dihapus, teksnya kini `data-en` di index.html); tombol unggah Pengajuan Dana kini "Upload" + "?" yang menjelaskan yang bisa diunggah (`.dn-impor-grup`). **Perbaikan:** tombol "?" di dalam pop-up (dialog Export Groupware, Ubah Isian, editor barang) dulu langsung tertutup lagi -- penjaga fokus Bootstrap menarik fokus dari `#ckPanel` di `<body>` kembali ke pop-up; kini panelnya ditampung `.modal` tombolnya selama terbuka, lalu kembali ke `<body>`. |
| `ui/tooltip.js` | Tooltip aplikasi dari atribut `title` tombol & tautan: muncul 350 ms sesudah disorot, langsung saat difokus lewat Tab, di kanan ikon pada rel menu; `title` dipinjam sebentar (data-tip-judul) supaya tooltip bawaan tidak ikut muncul PINTASAN PAPAN KETIK di tooltip: tombol ber-`data-pintasan="Mod+S"` (Mod = Ctrl, ⌘ di Mac; beberapa pilihan dipisah " / "; keterangan opsional `data-pintasan-ket` / `-ket-en`, mis. "di baris terakhir") menampilkan `<kbd>` di ujung tooltip ("Terbitkan Nomor [Ctrl][S]"), juga tanpa `title` (teksnya label tombol); keterangan lama di title ("Tutup (Esc)", "Simpan (Ctrl+S)") diangkat jadi `<kbd>` (`PINTASAN_DI_JUDUL`); tombol penutup pop-up (`[data-bs-dismiss="modal"]`) otomatis [Esc] kecuali pop-up `data-bs-keyboard="false"`. `aria-keyshortcuts` dipasang (`pintasanPasangAria`). Yang bertanda: Terbitkan Nomor & Simpan Perubahan (Ctrl+S), Simpan Jadwal / Name Plate (Ctrl+S), Cetak (Ctrl+P), Cari Cepat (Ctrl+K), Tambah Jadwal (N), Kembali ke Atas (T), Tambah Catatan (Ctrl+Enter), kirim kronologi (Enter), Tambah Baris (Enter di baris terakhir: rincian biaya, PO/PR, surat jalan, barang, review invoice), Samakan baris 1 (Ctrl+D), Simpan review (Ctrl+Enter), panel detail (← → Esc), tutup notifikasi (Esc), Riwayat Nomor Dokumen (`Kontrol+H` -- tuts Control yang sesungguhnya, juga di Mac: ⌃); kotak cari papan berpetunjuk `/` (`.search-kbd`), kotak tanggal menyebut "Kalender: F4 / Alt+↓" di title-nya. KONTRAS PERMUKAAN (`tipDiAtasGelap`): warna permukaan TEPAT di bawah tooltip (elementFromPoint menembus tooltip yang pointer-events: none) gelap -> tooltip TERANG (`.app-tip--kontras`, components.css) -- tidak nyaru di kartu navy Nomor Berikutnya; tema gelap kebalikannya (peta-laut.css). KETERANGAN SINGKAT (`.tip-ringkas[title]`): teks yang ditampilkan ringkas dengan kalimat lengkapnya di title -- keterangan kurs NDPBM, petunjuk DELAY & peringatan status di form jadwal -- ikut bertooltip aplikasi. |
| `ui/icons.js` | Ikon halaman: satu set garis (Lucide, ISC) untuk sidebar, rel, bilah atas ponsel, palet perintah & aksi cepat. Bentuknya di `<svg class="ikon-sprite">` awal index.html (`#ik-*`), gayanya `.ic` (base.css); `ikonSvg(nama)` / `ikonDari("ik:nama" atau "bi-…")` untuk markup yang dirakit JS |
| `ui/sidebar.js` | Sidebar navigasi: desktop menempel di kiri & bisa diciutkan jadi rel ikon (pilihan diingat, `exim.sidebar`); ponsel/tablet jadi laci dari tombol menu di bilah atas. `aturKerangka()` menampilkan/menyembunyikan sidebar + bilah atas bersama (disembunyikan di layar masuk & halaman form) |
| `ui/jejak.js` | **2 Jan 2027 (Kawasan Berikat):** penjaga & induk dokumen BC (`kbPenjaga`, `jejakIndukKb`). **1 Jan 2027, baru:** KEMBALI KE HALAMAN SEBELUMNYA: tombol ← semua halaman, tombol Kembali peramban / ponsel, posisi gulir & keadaan halaman, penjaga isian yang belum disimpan. `kembaliHalaman()`, `gantiHalaman(hash)`, `jejakLangkah(ubah)`, `mundurHtml()` (kepala halaman yang dirakit JS). Lihat "Kembali ke halaman sebelumnya". Uji: qa/jejak-test.js |
| `ui/search-clear.js` | Tombol hapus (×) di setiap kotak cari (`.search-clear[data-cari-hapus]`): mengosongkan lalu mengirim event `input` supaya saringan halamannya berjalan sendiri. Kapan tampil diurus CSS (`:placeholder-shown`) |
| `ui/date-input.js` | Kotak tanggal yang bisa diketik dengan format apa pun. SEMUA `<input type="date">` -- di index.html, dibuat render() / showPrompt() / baris dinamis, atau muncul belakangan (MutationObserver) -- dijadikan `type="text"` + `data-kotak-tanggal` (placeholder dd-mm-yyyy); kode pemanggil tetap menulis `type="date"` -- KECUALI kartu jadwal: kotaknya ditulis langsung dalam bentuk akhir lewat `atributKotakTanggal(iso)` (teks dd-mm-yyyy + atribut yang sama dengan hasil merapikan), sehingga merapikannya tidak mengubah apa pun di layar, hanya memasang pembaca/penyetel `value` ISO (nilai awal kotak bertipe teks: `ktIsoAwal`, kebalikan persis fmtDate tanpa batas tahun 1900-2100). Penyebabnya: tanggal kartu dilaporkan kadang tidak tergambar sampai disorot tetikus, dan kotak yang diganti jenisnya SESUDAH kartu ditata paksa oleh render() salah satu yang dicurigai. `el.value` TETAP "yyyy-mm-dd" dibaca maupun ditulis (penyetel ketat seperti kotak bawaan: bentuk lain dikosongkan). Dirapikan saat keluar kotak / Enter / change, bukan tiap ketikan; `input` & `change` hanya menembak SAAT TANGGALNYA BERUBAH (ketikan setengah jalan tidak sampai ke pendengar mana pun, peristiwa buatan kode lewat apa adanya). Tidak terbaca -> dikembalikan ke tanggal sebelumnya (BUKAN dikosongkan) + garis merah + toast; mengosongkan kotak sah. Ikon kalender di ujung kanan (gambar latar, css/date-input.css) atau Alt+Panah-bawah / F4 membuka kalender bawaan peramban lewat `<input type="date">` pembantu sesaat. Pengecualian: `data-kotak-tanggal-off` (kotak pembantu kalender) dan `data-kotak-tanggal-tanpa-ikon` (kotak Dari/Sampai di panel kalender pemilih rentang). Letak kalender: kotak pembantu `position:fixed` DIPATOKKAN ke patokan yang DIUKUR (`ktAsalPatokan` -- penanda sekali pakai di sebelah kotak; leluhur ber-`contain`/`content-visibility:auto` seperti `.ship-card` membuat `fixed` berpatokan pada leluhur itu, bukan layar), gayanya dipasang SEBELUM disisipkan, dan `showPicker()` ditunda dua bingkai (`ktBukaKalenderSetelahTergambar`, penghitung `_bukaKe` membatalkan pembukaan yang basi) supaya peramban menempelkan kalender pada letak yang sudah tergambar. KOTAK YANG DIGAMBAR ULANG DI TENGAH KLIK: merapikan ketikan menembakkan `change` dan daftar jadwal langsung menggambar ulang kartunya (innerHTML), jadi kotak yang diklik sudah dibuang -- kalender dibuka untuk KEMBARANNYA (`ktKembaran`: kunciFokus() di ui/fokus.js, kotak yang belum dirapikan MutationObserver dirapikan saat itu juga), begitu juga pilihan kalender & fokus sesudahnya. Klik yang tak pernah sampai (ketikan di kotak LAIN dirapikan saat fokus berpindah -> kartu digambar ulang di antara pointerdown & click) ditangkap di pointerup bila penunjuk dilepas di atas ikon kembarannya. Dulu kalender baru muncul pada klik kedua. Dicoba di Chromium saja; Safari/Firefox/iOS belum |
| `core/customs.js` | **2 Jan 2027 (Kawasan Berikat):** opsi `kb`: BM ke kolom Ditunda, PPN & PPh ke Tidak Dipungut (`PUNGUTAN_KOLOM_KB`). **21 Des 2026:** BM barang ber-COO = tarif preferensi jenis COO-nya untuk HS Code-nya (`tarifBmBarangBerlaku(it, cadangan, opsi)` -> { tarif, asal: coo / coo-mfn / coo-kosong / barang / cadangan }: MFN yang lebih rendah menang, belum diketahui = 0%), `cooBarang`, `tarifPreferensiCoo`, `angkaTarifPersen`; `hitungPungutanFasilitas` memakainya per seri. Perhitungan CIF/FOB/BM+PDRI (satu-satunya sumber kebenaran). `bulatkanBm()` = aturan tunggal BM ke atas ke ribuan, dipakai semua jalan masuk BM (hitungan tarif, draft CEISA, PIB PDF, Bulk Import, form). `hitungPungutanFasilitas()` = tabel pungutan PIB per seri menurut tarif & fasilitas barang (tab Pungutan Data PIB; kolom Dibayar = Bea & Pajak Impor tab Kepabeanan & Biaya) |
| `core/carrier-master.js` | Deteksi pelayaran/maskapai/kurir untuk prediksi. Maskapai menurut kode No. Flight: 184 entri PILIHAN (beralias, ber-jaringan hub) + ±780 maskapai dunia dari `maskapai-dunia.js` (`tambahMaskapaiDunia`, ditandai `dunia: true`, kode yang sudah ada tidak ditimpa). Indeks kode `MASKAPAI_PER_KODE` (Map, kode terpanjang dulu); `detectAirlineDari(namaPesawat, noFlight)` mencari daftar pilihan di SEMUA kolom dulu, baru daftar dunia -- tipe pesawat (`TIPE_PESAWAT`: A330, AN124, IL76, B777) bukan no. penerbangan, kode dunia yang juga kata biasa ("NO", "ON", "TO" -- `KODE_KATA_UMUM`) hanya sah di awal teks. Pelayaran dari nama kapal (±120 pelayaran: 100 besar dunia, regional, ro-ro & kargo proyek; merek yang dilebur di induknya -- Safmarine/Sealand/Hamburg Süd -> Maersk, APL/ANL -> CMA CGM, NYK/MOL -> ONE, UASC/CSAV/NileDutch -> Hapag-Lloyd; nama yang juga kata biasa hanya sebagai kata pertama, `prefix`), lalu awalan SCAC No. Master B/L (`SCAC_PELAYARAN`, termasuk SCAC merek lama: SUDU, SAFM, APLU, NYKS ...) -- `detectShippingLineDariBl`. Saran kotak Nama Kapal / Pesawat: riwayat sendiri dulu, lalu seluruh daftar (`carrierDatalistHtml`). `carrierNameFromShipment()` = nama sarana angkut yang ditampilkan (kartu, detail, Bulk Excel, surat BC: Nama Vessel/Voyager + No. Voyage/Flight); `carrierVesselFlight()` = satu kolom Vessel/Flight di CIPL & kolom VESSEL templat salin (udara cukup No Flight); `carrierCipl()` = carrier yang dicetak di CIPL. Hasil deteksi diingat per teks (`ingatDeteksi`). Uji: qa/carrier-dunia-test.js **23 Des 2026:** daftar sarannya diisi saat kotak kapal / pesawat difokus; `tandaiDatalistCarrierBasi()` bila jadwal berubah. |
| `core/maskapai-dunia.js` | DATA saja: `MASKAPAI_DUNIA` = "KODE\|Nama" per baris, kode IATA dua karakter yang sedang dipegang maskapai (±780). Disusun sekali dari data terbuka yang dibaca sebagai data: penetapan kode avcodes.co.uk (paket npm "aircodes" 1.3.16, MIT) = PEMEGANG kode saat ini; nama dagang Wikidata ("aviation-names", CC0) & "soaring-symbols" bila maskapainya sama (dicocokkan kode ICAO / nama); bentuk hukum dibuang; penyedia sistem reservasi, kereta, bus & maskapai yang sudah tutup sesudah 2023 tidak dimasukkan. Dimuat tepat SEBELUM carrier-master.js. Membetulkan / menambah maskapai penting cukup di daftar pilihan carrier-master.js -- entri pilihan selalu menang |
| `core/route-model.js` | Progres lane pengiriman + rute transit multi-terminal + aturan auto-arrive. Rute transit digambar seperti stepper: SATU baris label kolom sama lebar (asal rata kiri, transit rata tengah, tujuan rata kanan), titik transit di tengah kolomnya (`posisiSimpulLane`) -- label tidak pernah bertumpuk; penanda bergerak menurut tanggal di dalam ruasnya (`petakanProgres`). Label = kode + nama bandara/pelabuhan (+ tanggal singgah transit di baris sendiri, tanpa tahun di panel sempit); nama mengikuti moda jadwal (`resolvePortEntryMode`: CNTAO udara = Bandara Jiaodong). Setelah ETA penanda selalu di ruas terakhir, walau tanggal transit = ETA |
| `render/cards.js` | **1 Jan 2027:** `papanCocokHtml`: data yang cocok dengan pencarian tetapi tidak tampil di barisnya. **24 Des 2026:** tanda baris (PI / LS belum ada, mundur, lewat kebutuhan pabrik) hanya di `papanTandaHtml`: di bawah nomor invoice, baris tertutup maupun dibuka. **23 Des 2026:** RINCIAN BARIS PAPAN DIRAKIT SAAT DIBUKA: papan menggambar `renderCard(s, true)` (baris ringkas saja), `isiRincianPapan(baris)` mengisinya sekali saat dibuka (`bukaTutupBarisPapan`, card-events.js); baris yang sedang terbuka (`papanTerbuka`) langsung digambar lengkap. `renderCard(s)` tanpa argumen kedua tetap kartu utuh. Aksi baris: `papanMenuHtml`. **21 Des 2026:** sel kontainer = nomor (+ muatan bila belum tertulis), di bawahnya tipe & "Seal ..." (`infoKontainerHtml`, tiap keterangan turun utuh); label aksi rincian di `.pr-tombol-label` (ponsel: ikon saja), Hapus bertooltip. Render kartu pengiriman (expanded & collapsed). LENCANA DOKUMEN PELENGKAP sebaris dengan PPH / COO (Des 2026, `tagDokPelengkapHtml`, `TAG_DOK_PELENGKAP`): PI, LS, Polis Asuransi (buku Import) & dokumen lain -- "LS × 2" untuk lebih dari satu, nomor & tanggalnya di tooltip; sel peti kemas hanya untuk kiriman laut (`infoKontainerHtml`). Kotak tanggal kartu (baris tanggal, strip delay, kartu selesai) ditulis sebagai kotak teks berbentuk akhir (`atributKotakTanggal`, ui/date-input.js), bukan `type="date"`. Baris tanggal (ETD / ETA / Est. Delivery, `.date-strip`, card.css) = kisi rata kiri (ETD & ETA 200-224px -- bukan 1fr yang merentangkan tanggal sejauh lebar kartu); di panel 560-812px tetap tiga kolom yang menyusut, baru di panel ponsel (< 560px) Est. Delivery turun ke bawah; isian Delay Update di bawahnya memakai kisi yang sama (`.delay-strip-fields`). Tiap tanggal: judul + lencana Auto/Manual sebaris, tanggal, lalu satu baris keterangan "hari · rincian · keyakinan" (`etaKartuHtml`; `lencanaJudulTanggalHtml`, `butirKeteranganHtml` & `deliveryKartuHtml` di render/prediction-view.js). JADWAL DELAY TERBEDAKAN SEKALI PANDANG: ETD/ETA rencana awal yang sudah diganti Update ETD/ETA dicoret & berlabel "· rencana awal" (`date-field--diganti`, opsi `diganti` di `kotakTanggalKartu`, keterangannya di tooltip), tanggal update merah tegas di kotak bertinta merah muda (status Delay; revisi yang tertinggal cukup tebal), selisih "+N hari" & lencana "Mundur N hari" merah, panel detail mencoret rencana (`.tgl-rencana`). Kartu terkuncup: tanggal tibanya utuh di ponsel (`.collapsed-meta b` nowrap) -- barisnya yang turun. Lencana + progres dokumen dalam satu wadah `.ship-dokumen` (`cardDokumenHtml`); kolom nama barang tampilan Ringkas (`barangRingkasHtml`) dibuang bersama kepadatan.js (Des 2026). PAPAN: SEMUA kepala kolom RATA TENGAH (`.papan-kepala > span`, peta-laut.css); isi ETD, ETA, Est. Delivery / Stuffing & Status juga (`.pr-tgl`, `.pr-status`), isi Supplier & Barang dan Rute tetap rata kiri. DOKUMEN di papan lebar (> 1060px, `.pr-dok` jadi kisi `1fr | minmax(0, isi) | 1fr`): balok + hitungan "2/9" satu kesatuan DI TENGAH kolom, TANPA celah di antara keduanya, balok selebar balok-baloknya (8px + celah 2px per tahap, `width` tertulis -- <i> kosong tanpa lebar dihitung 0), 10-11 tahap yang tidak muat menyempit di dalam sel; keterangan "Next: ..." / "Complete" rata kiri mulai dari ujung KIRI balok; "Kurir, Tanpa PIB" di tengah. Papan sedang (Dokumen di bawah nama barang) & kartu ponsel (papan <= 760px) tidak berubah: rata kiri, celah 8px. |
| `render/list.js` | Filter, group by tanggal, sort, render list, paginasi, mode switch. Pencarian di core/cari-jadwal.js, hanya dirakit saat ada kata kunci; lebar pil status & kartu di luar layar diurus CSS (`field-sizing`, `content-visibility`). Kotak tanggal kartu dirapikan (`pasangSemuaKotakTanggal(cardContainer)`) tepat sesudah innerHTML, sebelum kartunya ditata atau dibaca -- tidak menunggu pengamat DOM. Saat daftar digambar ulang posisi gulir tidak melompat (tinggi kartu diwariskan + penanda gulir) dan fokus/isi kotak yang sedang diketik ikut bertahan. Kembali ke papan (form jadwal disimpan / dibatalkan, atau dari halaman lain): posisi gulir, pencarian & saringan yang ditinggalkan (`catatPosisiDaftar` / `pulihkanPosisiDaftar`, `papanKeadaan` / `papanPulihkan`; dipanggil ui/jejak.js). Penanda gulir hanya diukur bila halaman SUDAH tergulir (`halamanTergulir`, dari event `scroll` pasif): membaca `scrollY` / `getBoundingClientRect()` di tengah render memaksa tata letak sinkron (dulu terjadi tiap muat halaman) |
| `features/excel-row-format.js` | Format baris Excel (clipboard & native) utk mode Import & Export. Kolom TARIF ditulis PER BARIS (Tarif BM barang itu, `tarifBmBerlaku`; 0% tertulis "0%"), bukan lagi baris pertama saja; Bulk Import membacanya balik per baris ke `dataPabean.tarifBm` (berkas lama berisi baris pertama saja -> tarif jadwal cadangan). Kotak FOB (USD) di tab Kepabeanan sudah tidak ada: FOB Rupiah (Incoterm FOB) & CIF Rupiah (Incoterm CIF) = Total Nilai Barang (USD) × NDPBM, sama dengan jumlah kolom FOB/CIF RUPIAH per baris di sini. Kolom PI (All Import / laporan harian) memuat SEMUA dokumen pelengkap non-fasilitas, SATU DOKUMEN PER BARIS LEMBAR seperti kolom FASILITAS / SKB (`barisKolomPi`, core/helpers.js; dokumen ke-n di baris barang ke-n, sisanya di baris tambahan -- bukan satu sel bergaris baru yang diulang di tiap baris barang): tiap nomor PI, "LS <nomor>", "POLIS <nomor>", Dokumen Lain "<NAMA DOKUMEN CEISA> <nomor>" (kode di luar daftar "DOKUMEN KODE <kode> <nomor>", tanpa kode "DOKUMEN LAIN <nomor>"); SKB PPN/PPh, Masterlist & COO tetap di kolom FASILITAS / SKB. Bulk Import membaca kolom PI di semua baris jadwal (berkas lama bersel bergaris baru: baris kembar dibuang) lalu memisahkannya lewat `pecahKolomPi` (PI, LS, Polis & Dokumen Lain kembali ke daftarnya masing-masing). Kolom FASILITAS / SKB: satu dokumen per baris, label + nomor ("MASTER LIST 72/PABEAN-PB/..."), dibaca balik Bulk Import lewat `skbTextToEntries()`. `formatter.vessel`: salinan (clipboard) menulis No Flight saja untuk kiriman udara; Bulk Excel (native) tetap nama + nomor supaya Bulk Import tidak kehilangan nama maskapai |
| `features/copy-templates.js` | Dropdown pilihan template di tombol Copy (All Import/Export, Daily Import/Export, Info Barang Baru, Permintaan Inspeksi, Report) — builder & dispatcher-nya, TANPA mengubah excel-row-format.js. Report: baris Mode di kedua buku (`modeReport`) -- udara "Air Import" / "Air Export", laut FCL / LCL. Versi HTML (ditempel ke Outlook): nama barang jadwal yang PIB-nya JALUR MERAH ber-fill merah (`reportJalurMerah`, `REPORT_GAYA_JALUR_MERAH`: background-color #ff0000 + mso-highlight:red, warna teks ikut surel -- seperti sorotan merah Outlook, juga di mode gelap); teks polosnya tidak berubah. Kolom INVOICE semua templat (All Import kolom 26, All Export 14, Daily Import/Export 12): jadwal berinvoice lebih dari satu menulis nomor tiap invoice HANYA di baris barang pertama kelompoknya, satu nomor per sel -- tidak pernah bergaris baru dalam satu sel (`kolomInvoiceSalin`, core/helpers.js; baris tambahan bila invoicenya lebih banyak dari barangnya, `tambahBarisInvoice`); hanya nomor invoice -- No. Packing List sama dengan invoicenya. Bulk Import membaca kolom itu di semua baris jadwal dan menandai barangnya. |
| `features/card-events.js` | Delegasi event di kartu (status, tanggal, edit, hapus, dll). Ctrl/⌘+F TIDAK lagi diambil alih (kotak cari papan lewat `/`, command-palette.js) |
| `features/cadangan-lampiran.js` | CADANGAN LAMPIRAN (modul tunda, sesudah cadangan-data.js): Unduh Lampiran (.zip) & Pulihkan Lampiran di panel "Cadangan data" -- `clKumpulkanRujukan`, ZIP tulis/baca sendiri (`clZipTulis`, `clZipBaca`, `clSha256`; pembuat ZIP & CRC-nya bersama surat Word: features/zip.js), `cadanganLampiranUnduh`, `cadanganLampiranPulihkanBuf` (SHA-256, upsert false). Lihat "Cadangan data" Foto lampiran surat bea cukai (`surat-foto/`, surat-bc-foto.js) & foto barang HS Code (`hs-foto/`, hs-foto.js) ikut terkumpul (`clKumpulkanRujukan`). |
| `features/riwayat-jadwal.js` | RIWAYAT PERUBAHAN di panel detail (modul tunda): `isiRiwayatJadwal(el)` membaca `riwayat_jadwal` (40 terakhir) saat lipatannya dibuka; `riwayatDaftarHtml` (siapa, kapan, isian sebelum -> sesudah, barang dibuang / ditambah). Kerangkanya `riwayatJadwalKerangka` di views/detail-view.js |
| `features/cadangan-data.js` | **2 Jan 2027 (Kawasan Berikat):** tabel `kb_` (`opsional`), `cadanganPulihkanMutasi`. **21 Des 2026:** tabel `hs_tarif_preferensi` (lembar "HS Code - Tarif Preferensi") di kelompok HS Code, sesudah hs_code_master. CADANGAN DATA (modul tunda, sesudah views/accounts-view.js): panel "Cadangan data" halaman Akun -- unduh seluruh tabel ke satu Excel (lembar per tabel + Info + `_skema` tersembunyi) & pulihkan dari berkas itu (tambahkan yang hilang / samakan; barang & transit jadwal diganti; nomor urut hanya naik). Lihat "Cadangan data" di atas |
| `features/doc-steps.js` | **2 Jan 2027 (Kawasan Berikat):** tahap SPPD (`DOC_STEP_SPPD`), urutan BC 2.3 (`DOC_STEPS_URUT`), nama tahap dari dokumennya (`labelBcJadwal`). **2 Jan 2027:** langkah Local Sale (`DOC_STEPS_LOKAL`) CI/PL, DO, BC 4.0, Diterima -- jalur merah: SPJM & SPPB menggantikan Diterima. **1 Jan 2027:** langkah `bc40` (`pakaiBc40`, `BC40_SEJAK`). Progres Dokumen di kartu (stepper). Satu kotak tahap untuk semua keadaan (`bukaTahapDokumen`): status Draft / Asli / Tidak dipakai (`opsiStatusTahap`; tahap `bisaDraft` dibuka sebagai Draft), tanggal, jalur, lampiran (diunggah saat Simpan; kotaknya menunggu, gagal = tetap terbuka), "Batalkan tahap" (`batalkanTahapDokumen`, lampirannya ikut dihapus). Draft digambar jam pasir & dihitung terkumpul (`docStepsDraft`, `draftDocs`). Impor dokumen pabean di form ikut mencentang tahap (`progresDariDokumenPabean`, `gabungProgresImpor`, `catatProgresImporForm`, `progresSimpanForm`). Tiap tahap dikonfirmasi dengan TANGGAL DITERIMA-nya (tooltip menampilkan tanggal itu, bukan waktu klik); tahap E-COO (buku Import saja) sesudah COO ikut strip kalau COO tidak dipakai (`docStepEntri`), tapi tidak ikut terisi saat COO diterima. Manifest berstatus Draft / Asli (draft bukan bukti kedatangan); Billing berstatus belum dibayar / dibayar dan Berths estimasi / aktual (`kata`, `kataTahap`; estimasi boleh bertanggal ke depan; `belumDibayarDocs` untuk tugas Ringkasan); tahap Asuransi hanya untuk incoterm CIF / CIP (`pakaiAsuransi`); tahap SPJM sebelum SPPB hanya bila jalur PIB / BC 4.0 Merah (`pakaiSpjm`); petunjuk kemasan di Fumigasi (`petunjukFumigasi`). Tahap PIB / PEB: tanggal bawaan dari nomor aju jadwalnya (`docTanggalBawaan`; aju yang belum tiba / tidak lengkap -> hari ini). Konfirmasi PIB, Billing & SPPB juga menanyakan JALUR (MITA/Hijau/Merah; BC 4.0: Hijau/Merah; `docIsianJalur`; disimpan di entri tahapnya dan disamakan ke tahap lain, `docProgresDenganJalur`). Sandar/Manifest yang dicatat ikut menghitung ulang kiriman lain di kapal yang sama (`segarkanKirimanSekapal`) Tahap bersyarat (`berlaku`, disaring `docStepsFor`): Asuransi hanya CIF / CIP, SPJM hanya jalur merah, Tally (Export) hanya untuk kiriman laut ber-Jenis Muatan LCL (`pakaiTally`; FCL, udara & muatan kosong tanpa Tally) -- tidak digambar & tidak dihitung; entri lamanya tetap tersimpan. Progres dari draft CEISA (`progresDariDokumenPabean`): SPPB -> SPPB + Billing dibayar (tanggal SPPB), SPJM -> SPJM diterima; jalur ke PIB / Billing / SPPB. |
| `features/date-range-picker.js` | PEMILIH RENTANG TANGGAL, satu komponen untuk papan jadwal, riwayat Pengajuan Dana, Summary & Export Excel: `buatRentangTanggal(akar, { pintas, jenis, awal, onApply })`. JENIS TANGGALNYA DI DALAM KOTAKNYA (`jenis`: papan Stuffing / ETD / ETA, riwayat Tanggal Terbit / Invoice / Jatuh Tempo, Summary juga Tanggal Bayar): dropdown di kaki panel sebaris Reset & Terapkan, bukan kotak kedua di sampingnya; jenis & tanggalnya satu saringan yang berlaku bersama saat Terapkan / jalan pintas ditekan, dan sama-sama kembali bila panel ditutup tanpa itu. Pemicunya menulis saringan yang berlaku ("Jatuh Tempo: 12 – 20 Nov 2026", `drpTeksRentang`) dengan × untuk melepasnya. Tanggal dipilih di kalender dua bulan ATAU diketik di kotak Dari/Sampai di atasnya (format apa pun, ui/date-input.js): Dari lebih akhir dari Sampai ditukar, bulan yang belum terlihat memindahkan kalender, Enter di Dari pindah ke Sampai, Enter di Sampai = Terapkan; satu tanggal saja = rentang sehari. Tombol hari diwarnai ulang di tempat, bukan diganti (klik yang sedang berjalan tidak hilang). Panelnya berposisi tetap & dijepit ke layar (`posisikan`). Uji: qa/rentang-tanggal-test.js |
| `features/modal-fields.js` | **2 Jan 2027 (Kawasan Berikat):** angka pungutan jadwal yang berganti PIB <-> BC 2.3 tetap dianggap otomatis (`initAutoDutyFlags`). Tab modal, toggle label transport (termasuk label Tanggal Master / House B/L atau AWB; moda udara menyembunyikan Jenis Muatan LCL/FCL & No. Kontainer), live feedback auto-arrive, recalc kepabeanan. No. Aju bawaan "CONSIGNEE NOTE" untuk kiriman kurir (FedEx/DHL/UPS, `isKurirNilaiRendah`) Import bernilai di bawah USD 1.500 (`aturAjuConsigneeNote`): diisi bila kosong atau berisi tanda kosong ("-", "N/A", "TBA"), dikosongkan lagi bila syaratnya tidak berlaku, terisi lagi bila dikosongkan lalu ditinggalkan; ketikan pengguna tidak disentuh. Keterangan di bawah No. Aju (`#ajuKurirKet`, `gambarKetAjuKurir`) menjelaskan kenapa terisi / belum (harga belum diisi, USD 1.500 ke atas, kotak sudah berisi nomor lain). Buku Export: Tanggal PEB yang kosong diisi dari nomor aju & ikut berubah (`aturTanggalPebDariAju`, data-auto="aju"); yang diubah sendiri tidak ditimpa LONCAT KE ISIAN: `bukaIsianJadwal(id, letak, {kembali})` membuka form jadwal di tab & isian yang dituju (form sudah terbuka -> langsung `tujuIsianForm`; belum -> disimpan di `isianTertunda`, dituju renderFormPage), isiannya disorot sebentar (`sorotIsian`, `.isian-dituju`, css/form.css) |
| `features/moda-otomatis.js` | MODA TRANSPORTASI OTOMATIS form jadwal (modul tunda): Nama Vessel / Pesawat atau No. Voyage / Flight yang diisi (kejadian `change`) mengganti #fTransport bila tandanya jelas (`tebakModaAngkut`): No. Flight kode maskapai + angka yang maskapainya dikenal (`detectAirline`, "GA879", "KE 627", "GA880/04JUL"), nama pesawat ("FLIGHT", "AIRLINES", B777, A330F, nama maskapai) -> Udara; awalan kapal (MV, KM, MT, ...), kapal milik pelayaran yang dikenal (`detectShippingLine`), No. Voyage gaya kapal ("2646N", "V.126S", kode campuran 7-10 huruf & angka) -> Laut. Moda yang dipilih TANGAN di form yang sedang dibuka tidak ditimpa (`data-moda-tangan`, dilepas `modaOtomatisMulai` saat form diisi ulang). Gantinya lewat `change` #fTransport (label, kontainer, Data PIB/PEB) + toast beralasan |
| `ui/pilih-pihak.js` | DROPDOWN NAMA PERUSAHAAN yang bisa diketik (combobox): `pasangPilihPihak(isian, { daftar, ejaan, rapikan, dipilih })` -- klik / panah = daftarnya, mengetik menyaring, baris 'Tambah "…"' untuk nama baru, ejaan lain dari nama yang sudah ada disamakan saat ditinggalkan. Terbuka karena ketikan hanya selama kotaknya difokus (isian yang diisi kode tidak membukanya). `.value` tetap teks biasa. `pihakRapi` = spasi dirapikan |
| `features/pihak-jadwal.js` | PERUSAHAAN DI FORM JADWAL (`#fParty`): dropdownnya (`daftarNamaPihak`: customer Export, customer Local, atau supplier), isian yang mengikuti Master Data (`isiDariMaster`, `syaratPihak`), keterangan yang terisi (`#fPartyKet`). `pihakJadwal` = nilai terakhir dari Master Data: hanya itu & bawaan form yang boleh diganti. Impor dokumen: hanya mengisi yang kosong |
| `core/tarif-preferensi-data.js` | TARIF PREFERENSI COO BAWAAN menurut INSW (`INSW_ACUAN`: BM umum + tarif 21 jenis COO per HS Code, tanggal bacanya, tanggal gantinya); `bmUmumAcuan`, `tarifAcuanInsw(hs, skema, tanggal)`. Dimuat sebelum tarif-hs.js |
| `features/tarif-hs.js` | **24 Des 2026:** tarif bawaan INSW ditimpa isi tabel (`petaTarifPreferensi`), tarif yang baru berlaku kelak (`tarifBarisPref`), tempelan halaman Detail INSW (`bacaTempelInsw`), BM umum `bmUmumHs`; tab Tarif COO kotak HS Code (`isianTarifCooHs`, `pasangTabTarifCoo`, `simpanTarifPreferensiHs`). **21 Des 2026:** TARIF PREFERENSI COO: tabel bersama `hs_tarif_preferensi` (`ambilTarifPreferensi`, `tarifPrefKeadaan`, realtime, belum dimigrasi = `BERKAS_MIGRASI_TARIF_PREF`), tarif otomatis barang ber-COO (`segarkanTarifPreferensi`: tabel, lalu riwayat `indeksTarifPrefRiwayat`; diketik / tersimpan tidak ditimpa; penanda `_tarifPrefOtomatis`), kotak Tarif barang ber-COO (`isianTarifBmHtml`, `kelasTarifBm`, `judulTarifBmCoo`), catatan dari draft CEISA (`catatTarifPreferensiDraft`), Buka INSW `bukaInswHs`, tempelan tabel lama `bacaTempelTarifPreferensi`. TARIF BM PER BARANG (`item.dataPabean.tarifBm`), kolom Tarif (EN "Tariff"; persen BM, selebar isinya -- `th:nth-child(3)` 1%) di Daftar Barang tepat sesudah HS Code (buku Import, `.import-col`). Terisi otomatis menurut HS Code (`segarkanTarifOtomatis`): Database HS Code (`hs_code_master.tarif_bm`, `migration-hs-tarif-bm.sql`; beberapa baris ber-HS sama -> tarif terbanyak) lalu tarif terakhir untuk HS itu di jadwal Import lain (tanggal dokumen terbaru; jadwal yang sedang disunting dilewati). Tarif otomatis ditandai (`it._tarifOtomatis`, kotak `.tarif-otomatis`) dan mengikuti HS-nya: HS berganti -> dicari ulang, HS tak dikenal mencabutnya; yang diketik sendiri / disamakan / dari editor pena tidak pernah ditimpa. Dipanggil di `renderItemTable` (hasil impor, pilihan pencarian, penyamaan), ketikan HS Code, dan HS Code otomatis dari nama (`tandaiHsOtomatis`). Jadwal lama dibuka: kolom jadwal `tarif` turun ke barang yang belum bertarif (`siapkanTarifBarangForm`, sebelum sidik; 0 = tidak diisi); disimpan: `tarif` = tarif bersama bila semua barang bertarif sama, selain itu null (`tarifRingkasJadwal`). `tarifBmBerlaku` (tarif barang / tarif jadwal lama / 5%) dipakai copy template All Import & Bulk Export (kolom TARIF per baris) dan panel detail |
| `features/item-table.js` | **21 Des 2026:** fasilitas E-COO (Import) berpilihan Jenis COO (`pilihanSkemaCooHtml`: jenis untuk negara asal barang di atas; yang terpilih sendiri: `isiSkemaCooOtomatis`), tarif preferensi dicari ulang tiap tabel digambar. **Des 2026:** Qty ikut kotak rumus (`RUMUS_BARANG`); rumus TANPA "=" ("1+1", "12*4") dikenali (`adalahRumus`, number-input.js) -- Enter PERTAMA menghitung, Enter kedua baru pindah baris. NEGARA ASAL IKUT NEGARA TAB DOKUMEN (Import): `negaraBarangIkutDokumen` (dipanggil `isiPihakForm`, data-pabean-form.js) -- barang yang Negara Asal-nya kosong / masih negara dokumen sebelumnya ikut berganti, barang baru terisi (`isiNegaraKosongDariDokumen` di renderItemTable); yang ditimpa sendiri (`_negaraTangan`, penanda layar) & yang sejak awal negara lain tidak; Export dilewati. Tabel draft barang + panel fasilitas SKB/COO (tombol berhitungan "SKB 1 · COO 1"; jenis tersimpan "E-COO" tampil sebagai COO lewat `skbJenisLabel`). Kolom barang = kolom CEISA kiri ke kanan sesudah HS Code (& Tarif BM, tarif-hs.js): Kode Barang, Uraian, Merek, Tipe, Ukuran, Spesifikasi Lain (+ Marks di Export) -- textarea adaptif (`--lebar-kolom-ceisa`: bawaan 200px, Kode Barang 100px -- nomor pendek --, Uraian 340px -- isian terpanjang; tingginya ditumbuhkan peramban lewat `field-sizing: content`, form.css -- autoGrowTextarea / autoGrowAllItemNames hanya untuk peramban tanpa field-sizing, berkelompok: semua tulis, semua baca, semua tulis), selalu huruf besar (`ISIAN_BARANG_KAPITAL`, juga Satuan & Jenis Kemasan); lalu Kondisi Barang (pilihan 1 / 2, buku Import saja: `.import-col`) & Negara Asal (kotak ketik + saran `#negaraList`, dibakukan ke kode saat ditinggalkan / Enter -- `bakukanIsianNegara`; nama negaranya redup di DALAM kotak sesudah kodenya, kode tak dikenal ditandai merah + tooltip) -- kedua kolom selebar isinya, judulnya boleh dua baris; semua isian satu garis (textarea `display: block`). Enter di kotak bersaran menunggu sarannya terpasang dulu. Panel fasilitas (buku Import): PI barang ini dipilih dari daftar PI jadwal (`piBarangHtml`; barang BARU: "Tidak Menggunakan PI") + No. item di PI. Tiap sel membawa `data-label`: di wadah < 760px tabelnya jadi satu kartu per barang (`.barang-isi`, form.css) RUMUS "=" di Unit Price, Neto & Bruto (`RUMUS_BARANG`; Qty tidak): diketik apa adanya (angka berkoma ribuan, `applyLiveRumusFormat`), angka barang BELUM berubah selama diketik; dihitung `terapkanRumusBarang` saat kotak ditinggalkan (`change`), Enter (juga baris terakhir; rumus salah menahan kursor), dan Simpan (`terapkanRumusBarangSemua`, form-router.js -- rumus salah menahan simpanan & membawa ke kotaknya); hasil dibulatkan 4 desimal; rumus salah bertanda `.fl-rumus-salah`, teksnya dibiarkan. |
| `features/coo-pdf.js` | **21 Des 2026:** kotak COO dari PDF berisian Jenis COO (Import; terbaca dari FTA / Form / negara penerbit), dipasang ke barang bersama nomornya (`cooPasangKeBarang(..., skema)`). **Des 2026:** kotak pilihan barang ber-"Pilih Semua" & dua kolom bila > 5 barang; barang tanpa nama dikenali dari Kode Barang + keterangan "158 SET · HS ...". Tombolnya setinggi tombol lain di bilah (`.barang-aksi > .btn-quiet { height: auto }`, form.css). COO DARI PDF di tab Daftar Barang (tombol `#btnCooPdf`, modul tunda): PDF e-COO INSW / Form COO bertabel dibaca `dkBacaEcoo` (import/dok-angkut.js) -- hanya NOMOR & TANGGAL COO serta barangnya; kotak pilihan (showPrompt "checks") berisi semua barang jadwal, yang namanya cocok dengan barang di COO (`pasangkanNamaMirip`) atau ber-HS sama (COO satu jenis barang) sudah tercentang; nomor & tanggal bisa dibetulkan. Dipasang sebagai fasilitas "E-COO" barang terpilih (tampil "COO"), COO lama barang yang sama DIGANTI, fasilitas lain tidak disentuh. Beberapa PDF: satu kotak per COO, berurutan. Uji: qa/cek-dokumen-test.js |
| `features/fund-invoice-summary.js` | **18 Des 2026:** Payment Information TRUCKING: METHOD | DO/SJ, BILL NUMBER | DO/SJ DATE, INVOICE DATE | DUE DATE; tanggal DO/SJ = tanggal nomor DO tab DO bernomor sama (`GW_TGL_DO`, diambil `gwSiapkanTanggalDo` saat menu ⋯ dibuka -- salinan tetap seketika). **Des 2026:** tombol Inv Sum & Groupware kini butir menu "⋯" kolom Aksi riwayat (`dnAksiHtml`, docnum-view.js), atribut data-nya tetap. MENU SALIN di riwayat Pengajuan Dana (ikon clipboard = dropdown `.dn-salin-ringkas`, Popper `strategy: fixed` supaya tidak terpotong tabel): **Inv Sum** (`[data-copy-invsum]`) dan **Groupware** (`[data-copy-groupware]`). INV SUM: satu baris dalam urutan kolom B-K tabel INVOICE SUMMARY akunting -- INVOICE DATE, DUE DATE, Paid Date (`paidAt`), INVOICE NUMBER (Billing / Billing SPTNP -> Nomor Billing; selainnya No. Invoice + invoice / debit note tambahan dipisah ", " seperti lembar itu, `invsumNomor`; disalin sebagai teks), COMPANY (KAS NEGARA -> STATE TREASURY), CUSTOMER, DETAILS (nama barang jadwal yang BL/AWB-nya cocok, SATU BARANG PER BARIS dalam satu sel -- teks polos dikutip, HTML `<br style="mso-data-placement:same-cell">`, rata kiri-atas; tanpa jadwal -> Rincian), COST(RP) (TOTAL dibayar), EXPENSES CATEGORY (Billing/Billing SPTNP/Tax Advance -> IMPORT DUTY TAX [+ STORAGE], Freight -> FREIGHT CHARGE, Storage -> STORAGE, lainnya OTHER), TRANSPORT MODE (Trucking, juga nama lama Inland Trucking / Local Sale -> TRUCKING). HTML + teks bertab (`copyRichToClipboard`); ditempel di kolom INVOICE DATE baris kosong (kolom NO berisi rumus) | GROUPWARE (`groupwareHtml`, `salinGroupware`): KODE HTML murni disalin sebagai TEKS (`copyToClipboard`) untuk ditempel di mode HTML editor Groupware -- blok gaya templat tim (`GW_GAYA`, `.inv`) + isi pengajuan: 1. Details = tiap baris Rincian Biaya dengan harga MURNI (sebelum PPN & PPH 23; diskon minus), PPN (VAT) satu baris per tarif (Notes = "1.1%" / "11%", Price = total PPN tarif itu, dibagi `fundBulatkanBagian` supaya jumlahnya = Total PPN form), PPH23 (Notes "2%", Price minus); Billing SPTNP: SELALU empat komponen BM (Tariff), PPN Import, PPH Import, Penalty; Billing biasa tiga saja -- tanpa Penalty, isiannya di form hanya BM, PPN & PPH (data lama berpenalty tetap menuliskannya) -- yang nol tertulis "Rp -" (`strip`); format lama tanpa pungutan (hanya Nominal) tetap satu baris; TOTAL = yang dibayar. Tabel Details selebar Payment Information (`.inv .b { width: 100% }`, dulu 900px -- keluar dari layar editor Groupware yang lebih sempit). Payment Information (kiri cara & tujuan bayar + tanggal tagihan, kanan dokumen kiriman): METHOD Bank Transfer, Bill Number (`invsumNomor`), Invoice Date, Due Date | BL atau AWB, BL DATE atau AWB DATE (`gwDokAngkut`: Jenis Transaksi Sea… -> BL, Air… -> AWB; tanpa itu moda jadwal yang cocok; tak diketahui -> "BL/AWB"), CIPL No., CIPL Date; VENDOR BEREKENING (daftar Aturan No. Invoice, bawaannya JNE -- `gwVendorRekening`): METHOD "Bank Transfer/Cash", BANK NAME (`payload.bankName`), BANK NUMBER (isian No. Invoice = nomor rekening), Invoice Date, Due Date -- pasangan kanan baris kelima satu sel kosong; BL/AWB Date (tanggal House bila nomor House yang disebut, selainnya Master), CIPL No. & CIPL Date (`dokInvoiceJadwal`) dari jadwal yang BL/AWB-nya cocok (`invsumKiriman`). 2. Attachment menurut jenis (`gwLampiran`): JNE sendiri (nama bawaan daftar: JNE / Jalur Nugraha Ekakurir, `gwVendorJne`) -> Shipping Receipt saja; Billing -> Billing Import, PIB; Billing SPTNP -> Billing SPTNP, PIB; Tax Advance -> Invoice <vendor>, Billing Import; lainnya -> Invoice <vendor>, Commercial Invoice/Packinglist (vendor lewat `fundKataJudul`). 3. Description = barang jadwal itu (uraian, HS 8 digit bertitik, jumlah + satuan, harga & amount dalam Jenis Valuta jadwal, NW / GW KG, TOTAL per valuta); tanpa jadwal cocok satu baris kosong. Semua teks data di-escape. GROUPWARE, 3. Description: berat NW / GW 0 KG (barang maupun TOTAL) = sel KOSONG, bukan "0 KG" (`selBerat`) -- GW kiriman sering hanya ditulis di barang pertamanya.
| `features/fund-export.js` | **18 Des 2026:** rentang tanggal menurut Tanggal Terbit (Issued Date = doc_date, `tglTerbit`), Tanggal Invoice atau Jatuh Tempo (`FEX_DASAR`, `fexTglDasar`, `fexJudulDasar`; berkas "Iss_"); kolom Groupware "Invoice / Debit Note" (dulu "... Number"). EXPORT EXCEL PENGAJUAN DANA (modul tunda, sesudah fund-invoice-summary.js): tombol Export `#btnDnEkspor` di `.dn-cari-grup` riwayat Pengajuan Dana (juga tab Summary; disembunyikan di Report & jenis dokumen lain, `dnTampilkanSaringBayar`) membuka dialog `#danaEksporModal` (`fexBuka`). Terbuka untuk SEMUA peran yang membuka riwayat Pengajuan Dana -- EXIM, Finance, Marketing: export hanya membaca, jadi tidak dijaga `canEdit()` dan tidak masuk aturan hanya-lihat `body.is-viewer` (auth.css). Dialog memuat SELURUH Pengajuan Dana (`fexAmbilSemua`, per 1.000 baris -- tidak bergantung pada halaman / saringan riwayat) lalu memilih datanya sendiri (`fexSaringan`, `fexSaring`): status bayar Semua / Lunas / Belum Lunas / Lewat Jatuh Tempo (`dnCocokBayar`, docnum-view.js), vendor (pilihan dari semua data, satu per kunci huruf & angka -- "PT. WIDE" = "PT WIDE" --, nama = ejaan tersering, `fexDaftarVendor`), rentang tanggal menurut Tanggal Invoice atau Jatuh Tempo invoice (`buatRentangTanggal`, pintasan Minggu ini / Bulan ini / Bulan lalu / Bulan depan / Tahun ini; pengajuan tanpa tanggal itu tidak ikut selama rentangnya diisi). Pratinjau langsung (`fexGambarPratinjau`, `aria-live`): jumlah pengajuan, total per mata uang & 5 baris pertama; kosong -> Unduh mati. Pilihan FORMAT di dialog (`#fexFormat`, `fexFormatPilih`; bertahan selama halaman terbuka, Reset tidak mengubahnya) -- berkas disusun `fexSusunWorkbook(baris, format, { tahun })`, ExcelJS lewat `ensureExcelJS`; urut menurut tanggal saringan (terlama dulu, tanpa tanggal di akhir). (1) PAYMENT PLAN (`fexSusunPaymentPlan`, format Payment Plan finance): lembar "Payment Plan", kolom PERSIS (judul KAPITAL semua, kedua format): NO (urut), SUBJECT (Rincian `notes`), NOMINAL (`frTotalPengajuan`, angka), INVOICE DUE DATE (jatuh tempo invoice, TEPAT di kanan NOMINAL), PIC (pembuat pengajuan, `requester`; Drafter di surat), VENDOR NAME (`payee`), INVOICE NO. (Billing -> Nomor Billing; invoice / debit note tambahan satu nomor per baris di selnya -- " / " dipotong Excel di tanda hubung nomornya; selalu teks), INVOICE DATE; tanggal Excel dd-mm-yyyy. PERATAAN seperti contoh berkas pengguna: judul & isi rata tengah, KECUALI Subject -- rata kiri, tidak dibungkus, kolomnya selebar kalimat terpanjang; lebar kolom lain menurut isinya, paling sedikit selebar judul + tombol saringan (`fexLebarKolom`); Vendor Name & Invoice No. dibungkus. Kepala dibekukan & bersaring; TOTAL LANGSUNG di bawah tabel (berbingkai, tebal; label di kolom Subject, jumlah rata tengah) = `SUBTOTAL(109, ...)` (ikut saringan Excel); mata uang campuran -> tiap nominal berawalan kodenya dan satu baris TOTAL per mata uang. (2) INVOICE SUMMARY (`fexSusunInvoiceSummary`, format lembar akunting INVOICE SUMMARY): lembar "INVOICE SUMMARY" berisi tabel Excel "Table1" (TableStyleLight11, baris berselang) kolom A-K PERSIS lembar itu -- NO (`ROW()-1`), INVOICE DATE, DUE DATE, PAID DATE ("Paid Date" di lembar aslinya), INVOICE NUMBER, COMPANY, CUSTOMER, DETAILS, COST ("COST(RP)" di lembar aslinya -- bisa rupiah atau USD), EXPENSES CATEGORY, TRANSPORT MODE, ditambah kolom L CURRENCY (IDR / USD) HANYA bila pengajuannya bermata uang campuran (`FEX_INVSUM_MATA_UANG`: rumus rekap butuh mata uang tiap baris; ikut tabel, jadi tetap benar walau diurutkan / disaring); isi baris = salinan Salin ke Invoice Summary (`invsumSel`, fund-invoice-summary.js), COST = Nominal; judul biru tua 002060 huruf putih tebal, semua rata tengah & bergaris tipis abu-abu, lebar kolom sama dengan lembar aslinya, tanggal `mmm\-dd`, INVOICE NUMBER teks & dibungkus, DETAILS = barang kiriman satu per baris dalam satu sel, rata kiri-atas & dibungkus (judulnya tetap tengah), COST format akuntansi Rp (USD -> format berkode USD); nomor invoice kembar ditandai merah; EXPENSES CATEGORY & TRANSPORT MODE bertombol pilihan dari lembar "CATEGORY" (nama EXPENSES_CATEGORY / TRANSPORT_MODE); tanpa kepala dibekukan, area cetak = tabelnya. Di kanan tabel (M1:Y2) REKAP PER BULAN JAN.-DEC. + TOTAL(FY<tahun>) (`fexInvsumRekap`): SUMPRODUCT Paid Date (D) x COST (I) seperti lembar aslinya, ditambah syarat tahun; satu baris per mata uang yang DIBAYAR di tahun itu -- rupiah saja (bawaan) = satu baris seperti lembar aslinya, rupiah & USD = baris IDR lalu USD di bawahnya berlabel kolom CURRENCY di kirinya, rumusnya bersyarat kolom CURRENCY tabel, format per mata uang; USD saja = satu baris berformat USD. TAHUN REKAP dipilih di dialog (`#fexTahun`, sebaris dengan Format, hanya tampil untuk Invoice Summary): pilihannya tahun Paid Date seluruh Pengajuan Dana + tahun berjalan (`fexDaftarTahun`, tahun baru muncul sendiri begitu ada pembayaran); bawaan (`fexTahunOtomatis`) = tahun rentang saringan bila dalam satu tahun, selain itu Paid Date terbaru, tanpa pembayaran tahun berjalan; pilihan sendiri (`fexTahunPilih`) bertahan sampai rentang diubah / Reset. (3) GROUPWARE (`fexSusunGroupware`, format contoh pengguna GROUPWARE_SUMMARY_INVOICE.xlsx -- ringkasan tagihan untuk pengajuan pembayaran di Groupware): lembar "INVOICE SUMMARY" tanpa tabel Excel; A1:J2 digabung = judul "INVOICE SUMMARY <vendor>" (`fexGwJudul`: semua pengajuan yang diekspor satu vendor -> nama pendek vendor yang dikenal `FUND_VENDOR_ATURAN` -- "PT. WIDE LOGISTICS" -> WIDE, PRIME -- selainnya nama tanpa PT/CV/Tbk (`fexGwNamaVendor`); vendor campuran -> "INVOICE SUMMARY"); A3:J4 judul kolom APA ADANYA lembar itu (`FEX_GW_KOLOM`), tiap judul digabung dua baris: No | Invoice Date | Due Date | Terms | Detail Job | Invoice / Debit Note Number | Value | PPN | PPH23 | Total Payment; mulai baris 5 SATU BARIS PER INVOICE / DEBIT NOTE (`fexGwDokumen`: `fundLineTotals().perDokumen` -- Value = Total Nilai sesudah diskon sebelum PPN & PPH 23, PPN & PPH23 per dokumen, dibulatkan seperti tertulis di dokumen vendor; dokumen tanpa baris rincian tidak ikut; Billing / format lama = satu baris, seluruhnya Value, nomor = Nomor Billing); No, Invoice Date, Due Date, Terms (`fexGwSyarat`: Incoterms yang dipilih di form pengajuan `p.incoterm` lebih dulu -- jaga-jaga jadwalnya belum berincoterm --, kosong -> incoterm jadwal ber-BL/AWB sama, "CIF / FOB" bila berlainan), Detail Job (= Subject / Rincian) dan Total Payment digabung ke bawah sepanjang dokumennya; Total Payment = yang HARUS DIBAYAR (= Nominal / Terbilang surat, `frTotalPengajuan`): rumus lembar contohnya -- `(G5+G6+H5+H6)-(I5+I6)`, satu dokumen `(G7+H7)-I7` (`fexGwRumus`) -- selama hasilnya sama persis; TOTAL invoice yang dibulatkan ke atas dari PPN & PPH 23 tepat (selisih Rp 1 dari Value + PPN - PPH23 tertulis) -> angka TOTAL-nya dengan catatan sel. Gaya persis contoh pengguna Dummy.xlsx: Abadi 14 (`FEX_GW_HURUF`, `FEX_GW_UKURAN`) di judul (A1:J2, tebal), judul kolom (A3:J4, biru tua 002060 huruf putih, baris 4 setinggi 27) & isi; rata tengah-tengah, garis tipis hitam; lebar kolom Dummy (`FEX_GW_KOLOM`: 4.57 | 16.71 | 16.71 | 8.43 | 49.43 | 25.14 | 20.29 | 16.43 | 16.43 | 20.29; Detail Job & nomor dibungkus, kolom uang melebar bila isinya lebih panjang, `fexGwLebar`); tinggi baris menurut jumlah baris teks yang dibungkus (`fexGwTinggi`: kelipatan 20.25, paling rendah 40.5); baris TOTAL di bawah tabel (A:I digabung + J, Abadi 11 tebal) -- satu mata uang `SUM(J5:Jn)`, campuran TOTAL IDR / TOTAL USD masing-masing menjumlah sel mata uangnya; tanggal = tanggal Excel format tanggal pendek bawaan (14, tampil menurut wilayah komputer); uang akuntansi `[$Rp-3809]` tanpa sen (`FEX_GW_RP`; USD -> format berkode dua desimal); gaya kolom ikut ditulis (baris yang diketik sendiri tetap Abadi rata tengah); zoom 70%; dicetak mendatar selebar A4 sampai baris TOTAL, judul kolom (baris 3:4) berulang tiap halaman. Dialog format Groupware juga memuat panel REKENING VENDOR & tombol Groupware (menyalin kode laporannya) -- lihat features/fund-export-groupware.js. Di dialog, format Groupware menampilkan petunjuk judul yang akan terbentuk (`#fexPetunjukGw`, `fexIsiPetunjukGw`) -- vendor campuran -> ajakan memilih vendor. Nama berkas menyebut format & saringannya (`fexNamaBerkas`): `Payment_Plan_Unpaid_PT_WIDE_LOGISTICS_Due_2026-11-01_2026-11-30.xlsx`, `Invoice_Summary_Paid_2026-11-24.xlsx`, `Groupware_Summary_Invoice_PT_WIDE_LOGISTICS_2026-11-25.xlsx`; tanpa rentang -> tanggal ekspor. Esc saat kalender rentang terbuka hanya menutup kalendernya. Gaya di css/docnum.css (`.fex-*`). GRAND TOTAL yang disesuaikan manual di form (`payload.totalManual`) = Total Payment; bila berbeda dari Value + PPN - PPH23 tertulis catatannya menyebut penyesuaian manual (`b.totalManual`, `fundTotalAdaManual`). Uji: qa/fund-export-test.js PILIH PENGAJUAN: hasil saringan tampil sebagai daftar bercentang (semua tercentang), baris yang dilepas meredup, klik di mana saja pada baris = centangnya, "Pilih semua" tiga keadaan untuk yang tampil, kotak cari hanya menyaring daftar; yang dilepas dicatat per id (`fexTidakDipilih`, dikosongkan saat dialog dibuka & Reset), yang diunduh `fexDipilih()`, jumlahnya di tombol Unduh (`fexPerbaruiPilihan`, tanpa menggambar ulang daftar). |
| `features/fund-groupware-gambar.js` | GAMBAR PRICE DETAILS di laporan Groupware (modul tunda, sesudah fund-export.js): tabel lembar Groupware Excel digambar ke KANVAS seperti tangkapan layar Excel-nya -- judul, kepala navy 002060 huruf putih, sel digabung per pengajuan (No | Invoice Date | Due Date | Terms | Detail Job, Total Payment) & per dokumen (nomor, Value, PPN, PPH23), uang format akuntansi ("Rp" di kiri, angka di kanan), TOTAL per mata uang, garis hitam 1 px. Lebar kolom = lebar Excel (`fexGbPxKolom`: karakter x 7 + 5 px), tinggi baris dari poin Excel (`FEX_GB_PT`); huruf Abadi / Arial. `fexGbTata(baris, ukur)` = tata letak murni (diuji dengan pengukur tiruan), `fexGbLukis(ctx, tata)` melukis, `fexGbGambar(baris, kanvas)` -> { url PNG data:, lebar, tinggi } pada skala 2x (tajam di layar rapat), null bila kanvas tidak ada (jsdom). Lebar CSS 860 px (`FEX_GB_LEBAR`) -- muat di laporan 900 px. Uji: qa/fund-groupware-test.js Judul kolom nomor "Invoice / Debit Note" -- sejak 18 Des 2026 juga di lembar Excel (`FEX_GW_KOLOM`); `FEX_GB_JUDUL` tetap memetakan nama lamanya "Invoice / Debit Note Number" -- tabel HTML cadangan laporan ikut. |
| `features/fund-export-groupware.js` | LAPORAN GROUPWARE dari dialog Export Pengajuan Dana (modul tunda, sesudah fund-groupware-gambar.js). REKENING BAWAAN PER VENDOR: panel di bawah pratinjau format Groupware (`#fexGwPanel`, `fexGwGambarPanel`) -- vendor terpilih terisi rekening bawaannya (bank, nomor, mata uang, cabang; sampai `FEX_BANK_MAKS` = 6, Atas Nama), rekening yang mata uangnya sama dengan invoice terpilih otomatis tercentang (`fexGwCentangMataUang`); "Simpan Sebagai Bawaan" (EXIM) menulis `report_settings` kunci `fund-vendor-bank` (baca-gabung-tulis, kosong = hapus; `fexBankSimpan`), dimuat sekali (`fexBankMuat`) dan disegarkan realtime (`RT_PENGATURAN`, `fexBankMuatUlang`); bawaan kode `FEX_BANK_BAWAAN` (WIDE, PRIME); vendor dicocokkan per kata inti (`fexBankUntuk`). Label sumber: Diubah — Belum Disimpan / Bawaan Tersimpan / Bawaan Aplikasi / Belum Ada Bawaan. LAPORAN (`fexGwLaporanHtml`, gaya `FEX_GW_GAYA` ber-cakupan `.ipr`, LEBAR 900 px = template satu pengajuan `GW_GAYA` -- ruang editor Groupware hanya selebar itu): kepala Logistics Department / Invoice Payment Report (Invoice Period, Service Provider, Payment Due), 01 Purpose, 02 Price Details = GAMBAR tabel Excel-nya (fund-groupware-gambar.js; tanpa kanvas -> tabel HTML cadangan berguling), 03 Payment Method (kartu rekening tercentang), TOTAL INVOICE PAYMENT, Prepared by. Tombol "Groupware" menyalin HTML-nya ke papan klip sebagai text/plain (kode untuk mode HTML editor Groupware) + text/html (`fexGwTulisPapan`). Uji: qa/fund-groupware-test.js **13 Des 2026:** Cara kerja panel Groupware bertata: Rekening (butir), Menyalin ke Groupware (langkah 1-3). |
| `features/invoice-pihak.js` | **28 Des 2026:** Skema Invoice menentukan format nomornya (`dnPratinjauIkutForm`). **Des 2026:** profil ber-`pihakBaku` (Kumho) MENANG atas data customer tersimpan / pengajuan terakhir (`invSumberCustomer`): Third Party, Pembeli Dynamic Design `CIPL_PEMBELI_PIHAK_KETIGA` (cipl-print.js), alamat consignee dari profil. Pindah ke Third Party tanpa customer -> customer Kumho; Third Party customer lain -> Pembeli bawaan Dynamic Design (`invIsiPembeliBawaan`, alamat & negaranya dicatat milik nama itu di `invDariBuku`), Penerima = customer, TIDAK disamakan. Data PEB jadwal customer Third Party: `dpSkemaPihakKetiga` / `dpPasanganPihak` (core/data-pabean.js). CUSTOMER, SKEMA INVOICE & PIHAK form Permintaan Nomor Invoice. Empat pihak seperti entitas PEB -- Penjual/Shipper, Pemilik Barang, Pembeli/Buyer, Penerima/Consignee -- nama + alamat + NPWP (Penjual, Pemilik) / Negara (Pembeli, Penerima); kunci payload `penjualNama`, `pemilikNpwp`, `pembeliNegara`, ..., alamat Penerima = kunci lama `consigneeAddress`, nama Penerima mengikuti Customer. SKEMA INVOICE (`polaPihak`): Direct Invoice (Pemilik = Penjual, Pembeli = Penerima) / Third Party Invoice (Pemilik = Penjual; Pembeli & Penerima diisi masing-masing, mis. Kumho). Pengikut yang masih kosong / bawaan / isian mesin (`dnIsianOtomatis`) ikut sumbernya; yang diketik sendiri tidak ditimpa; mengosongkan sumber tidak mengosongkan pengikut; pindah ke Third Party mengosongkan Pembeli yang hanya salinan Penerima. Bawaan Penjual & Pemilik = `CIPL_SHIPPER` + NPWP `DP_PERUSAHAAN`. SHIPPER BAKU UNTUK SEMUA CUSTOMER (`ciplShipperBaku()` = `CIPL_SHIPPER`, alamat CIPL Dynamic Design: "DESA PABEDILAN KULON", bukan gaya data PEB "DESA/KELURAHAN") -- kolom Penjual (nama & alamat) selalu berisi blok itu dan TERKUNCI (`readOnly`) lewat `invTerapkanShipperBaku`, customer apa pun (Dynamic Design, Kumho, customer baru, form kosong), dipanggil paling awal di `invTeruskanSemua` sehingga semua jalur pengisian (ganti customer, jadwal ditautkan, draf dipulihkan, pengajuan dibuka untuk diubah, form dikosongkan) ikut dan data PEB / data tersimpan / riwayat / sisa customer sebelumnya tidak bisa mengubahnya; Pemilik yang masih ikut Penjual ikut berganti; NPWP Penjual tetap bebas; keterangannya di tanda tanya Skema Invoice. CUSTOMER = dropdown bisa ditambah (ui/pilihan-tambah.js): customer tersimpan + profil pelanggan (`CIPL_PROFIL.nama`) + customer invoice di riwayat + buyer jadwal export. Tiap customer punya DATA PENGISIAN (skema + isian pihak) di report_settings `invoice-customer` (`{ customer: [{ nama, isian }] }`), diperbarui tiap nomor invoice terbit / diubah (`invCustomerIngat`); memilih customer mengisi dari data itu, lalu pengajuan terakhirnya di riwayat, lalu profilnya (`isianPihak`). Jadwal export ditautkan: pihak dari Data PEB jadwal (`invIsiDariJadwal`). Pengajuan lama tanpa pihak dilengkapi dari profil saat dibuka untuk diubah. TATA LETAK (docnum.css, PIHAK INVOICE): keempat kolom pihak berbagi baris kisi (subgrid, `.inv-isian` = satu pasang label + isian), jadi Nama / Alamat / NPWP-Negara sejajar meski panjang alamatnya berbeda; kotak alamat tumbuh mengikuti isi (`field-sizing: content`, paling pendek 7.2em) dan barisnya ikut setinggi alamat terpanjang BUKU ALAMAT (`invBentukBuku`, `invIsiDariBuku`): mengetik / memilih nama Pembeli atau Penerima yang dikenal mengisi alamat & negaranya -- riwayat invoice (terbaru dulu), data customer, profil pelanggan, Data PEB jadwal export; namanya dari dropdown nama perusahaan (ui/pilih-pihak.js); hanya isian yang belum diubah sendiri, nama tak dikenal mengosongkan lagi isian buku. Uji: qa/buku-pihak-respon-test.js SALAH KETIK YANG DIKENAL di data tersimpan (`INV_SALAH_KETIK`, `invBetulkanKetik`: email "info@dynamicdesing.co.kr" -> "info@dynamicdesign.co.kr", huruf besar-kecil mengikuti aslinya) dibetulkan saat DIBACA -- data customer (`invAmbilData`, juga yang disimpan ulang), isi form dari sumber (`invIsiDariSumber`), buku alamat (`invBentukBuku`), cetak & Excel CIPL (`ciplBarisTeks`, cipl-print.js). Uji: qa/buku-pihak-respon-test.js. |
| `features/skb-bawaan.js` | SKB PPh BAWAAN (buku Import): nomor, tanggal & (boleh kosong) "berlaku sampai" yang otomatis dipasang ke tiap barang BARU -- baris pertama jadwal baru, Tambah Barang, barang hasil impor CIPL (`newItem()` memanggil `skbBawaanBarang(mode)`). Barang dari draft CEISA / PIB PDF mengikuti dokumennya. Diatur di bilah `#skbBawaanBar` tab Daftar Barang (Atur / Ubah / Perbarui, `showPrompt`); tombol "Pasang ke semua barang" untuk barang jadwal yang sedang dibuka yang belum punya SKB PPh. Lewat "berlaku sampai" -> tidak dipasang lagi dan bilahnya kuning. Tersimpan di `report_settings` kunci `skb-pph-bawaan` (sama untuk semua pengguna, hanya EXIM yang menulis) + salinan peramban `exim.skbPphBawaan`; dimuat ulang tiap form dibuka (`skbBawaanMuat`) -- jadwal baru yang sedang terbuka ikut diganti bila bawaannya berubah. Barang yang sudah tersimpan tidak pernah diubah Label jenis fasilitas (`skbJenisLabel`, `skbEntryLabel`) di sini karena dipakai kartu & panel detail. |
| `features/barang-tampilan.js` | Pengalih Kartu / Tabel di kepala Daftar Barang form (`.barang-tampilan`, tombol `[data-barang-tampilan]`). BAWAANNYA kartu: satu kartu berlabel per barang di layar mana pun, supaya Qty / Satuan / Harga tidak tersembunyi di x = 2.000px. Memilih Tabel hanya memasang `.barang-isi--tabel` -- kelas itu mengganti NAMA wadah kontainer (`barang-isi` -> `barang-tabel`, form.css), jadi seluruh aturan `@container barang-isi` berhenti cocok tanpa satu selektor pun yang dibalik. Pilihan diingat per peramban (`exim.barangTampilan` = `kartu` / `tabel`; ditulis hanya saat pengguna memilih -- `pasangTampilanBarang(mode, simpan)`), penyimpanan yang diblokir tidak merusak apa pun, dan tinggi kotak Uraian diukur ulang sesudah pergantian (`autoGrowAllItemNames`) |
| `features/item-samakan.js` | **Des 2026: SUMBER = BARIS MANA PUN kecuali yang terakhir** -- Ctrl/⌘+D di kotak baris itu menyalin isiannya HANYA ke baris di bawahnya (`rencanaSamakan(f, asal)`, `rentangSamakan(n, asal)`); baris terakhir -> alasannya di bilah. Tawaran otomatis baris 2 dst. hanya bila baris di bawahnya MASIH SALINAN isian lama baris itu (`ikutKetat`) -- mengisi baris demi baris dengan nilai yang berbeda tidak pernah memunculkannya. Catatan lama di bawah ("HANYA baris 1") berlaku untuk tawaran otomatis baris 1. Samakan isian baris 1 ke baris di bawahnya, dan Urungkan -- SEMUA isian barang (`SAMAKAN_KOLOM`, urut kolom tabel; termasuk Fasilitas SKB/COO -- disalin sebagai salinan sendiri tiap baris -- dan PI barang, yang mengosongkan No. item baris yang PI-nya berganti: `pasang` / `simpan` / `pulihkan`). Tawaran OTOMATIS saat isian baris 1 selesai diisi (kejadian `change`, atau HS Code dipilih lewat pencarian; `tawarkanSamakan(kolom, idx)`) menurut `otomatis` kolomnya: "selalu" (HS Code, Kode Kondisi, Negara Asal, Jenis Barang, Qty, Satuan, Jenis Kemasan) bila ada baris yang berbeda; "pintar" (Kode Barang, Merek, Tipe, Spesifikasi Lain, PI) hanya bila baris lain belum diisi sendiri -- kosong / bawaan, atau masih sama dengan isian LAMA baris 1 (`samakanAwal`, dicatat saat kotaknya mulai dipakai); kolom yang biasanya beda per barang (Uraian, Ukuran, Marks, Harga, Netto, Bruto, Dimensi, Kemasan, No. item di PI, Fasilitas) tidak menawarkan sendiri. ATAS PERMINTAAN, semua kolom kapan pun (`samakanAtasPermintaan`, langsung dijalankan -- Urungkan pengamannya; tak ada yang berbeda -> alasannya di bilah): Ctrl/⌘+D di kotaknya. Tawaran otomatis = KOTAK DIALOG di tengah layar (`#samakanLapis`, markup di index.html; rupa `.dialog-*` tapi bukan modal Bootstrap -- buka/tutup seketika, gulir tidak dikunci): "Samakan Satuan ke baris 2–12?" + nilai baris 1 + catatan isian yang akan ditimpa. Fokus pindah ke "Ya, samakan" sesudah kejadian pemicunya selesai (`setTimeout 0` -> `fokuskanTawaranSamakan`): Enter = tombol yang berfokus, Esc / "Tidak" / klik latar = tolak, Tab berputar di kedua tombol, mengetik huruf = mengisi sendiri (kotak menutup, hurufnya masuk ke kotak isian). Sesudah dijawab fokus & seleksi kembali ke kotak yang dipakai (baris 2 sesudah Enter; isian panel fasilitas juga, `letakKotakSamakan`). HANYA baris 1; tidak ada yang disamakan bila barisnya satu, isian baris 1 kosong (qty 0), kode negara tak dikenal, atau semua baris di bawahnya sudah sama; nilai bawaan baris baru (SET, BOX, BAHAN BAKU, kondisi 1, TANPA MEREK, ...) tidak dihitung sebagai isian yang ditimpa. Hasil impor tidak memicunya; Enter di baris terakhir (menambah baris) juga tidak -- `tanpaTawaranSamakan`. Menyamakan (`salinBaris1`) menghitung ulang dari data hidup, menyalin hanya kolom itu, sel yang berubah berkedip (`.is-disamakan`; kolom fasilitas/PI: tombol Fasilitas-nya), Uraian / Tipe yang disamakan ikut mengisi HS Code otomatis baris itu, lalu BILAH URUNGKAN navy di kiri bawah (`#samakanUrung`), tepat di atas bilah Simpan form / papan ketik layar (`letakkanBilahUrung`, `--samakan-dasar`): cincin hitung mundur 15 detik yang berhenti selama bilahnya ditunjuk / difokus atau kotak dialog terbuka (`jedaBilahUrung`), tombol Urungkan (juga Ctrl/⌘+Z, kecuali di kotak teks yang sudah diketik) yang tidak mengambil fokus. `urungkanSamakan` mengembalikan nilai LAMA tiap sel (dicatat per objek barang, bukan nomor baris), MELEWATI sel yang diubah lagi / baris yang dihapus, dan mengabarkan hasilnya di bilah yang sama. Hanya penyamaan TERAKHIR yang bisa diurungkan. `perbaruiTawaranSamakan()` dipanggil di ujung `renderItemTable()`; semuanya menutup saat pindah halaman (`hashchange`) atau tab Barang disembunyikan |
| `features/item-tempel.js` | TEMPEL BANYAK BARIS EXCEL ke Daftar Barang (modul tunda, halaman form): blok sel Excel / Google Sheets di-Ctrl+V di kotak barang mana pun -> SATU BARIS EXCEL = SATU BARIS BARANG mulai baris & kolom kotak itu, kolom berikutnya mengikuti urutan kolom yang TERLIHAT di buku aktif (`kolomTempelBarang`; kolom Export-only dilewati di Import & sebaliknya), barang yang kurang ditambahkan. Pengurai TSV Excel bersel kutip (`urakTempelanTabel`). Dibagi bila ada Tab atau clipboard membawa tabel HTML; beberapa baris TANPA tabel di kotak bertulisan panjang (Uraian, textarea) tetap tempelan biasa; satu sel = tempelan biasa. Dibakukan seperti diketik (`pasangSelTempel`): kolom CEISA & Satuan / Jenis Kemasan huruf besar, HS angka, kode negara dari nama, Jenis Barang & Kondisi hanya pilihan yang dikenal, angka lewat `parseLooseNumber` ("1.234,5" Excel Indonesia). Sel berkedip `.is-disamakan`; toast berisi tombol Urungkan (salinan draftItems sebelum ditempel). Uji: dom-test "tempel dari Excel" |
| `features/dok-pelengkap.js` | Kartu "Dokumen Pelengkap Pabean" di tab Kepabeanan form: PI, LS & Polis Asuransi (buku Import) -- masing-masing bisa lebih dari satu, tiap dokumen bernomor & bertanggal -- dan Dokumen Lain ber-kode CEISA (kedua buku). Keadaannya di `draftDokPelengkap`; `dokPelengkapForm()` = isi yang disimpan (jenis yang tidak tampil di buku ini dikosongkan). Nomor PI yang diubah ikut berubah di barangnya, PI yang dihapus dilepas dari barangnya (`ikutkanPiBarang`). Hasil impor digabung per nomor (`gabungDokPelengkapImpor`). Baris PI & LS berlampiran (tombol klip; `entri._baru` menunggu Simpan -> `unggahLampiranForm`, yang dilepas di `berkasDilepasForm`). Kotak lartas & petunjuk COO di atas daftarnya (`segarkanLartasForm`, dipanggil juga oleh `recalcCustoms`) |
| `features/jenis-jual.js` | **1 Jan 2027:** label & letak No. Aju / No. SPPB Local Sale (`terapkanJenisJualForm`). JENIS PENJUALAN DI FORM JADWAL EXPORT: Export / Local Sale (`#fJenisJual`), bawaan & bentuk form Local Sale, mata uang harga barangnya (`#fMataJual`). Aturannya (`jadwalLokal`, `mataJadwal`, `sebutanJadwal`, `fmtMata`) di core/helpers.js |
| `features/bc-jadwal.js` | **2 Jan 2027, baru (modul tunda):** DOKUMEN PABEAN DI FORM JADWAL: kotak `#fJenisBc` (tampil hanya di mode Kawasan Berikat), `bcForm()`, `jadwalBcForm()`, `segarkanBcForm()` (nama tab, label & contoh isiannya) |
| `features/invoice-jual.js` | PENGAJUAN INVOICE EXPORT & LOCAL SALE TERPISAH: tab di kepala form, draf tiap tab (`invBukaJual`), bawaan & sebutannya (`INV_JUAL`, `INV_SEBUTAN_LOKAL`), `invoiceLokal(payload)`. Dimuat sebelum invoice-pihak.js |
| `features/master-data.js` | MASTER DATA customer & supplier: baca / simpan (`masterSimpan`, `masterHapus` -- daftar dibaca ulang sebelum ditulis), nama yang sudah pernah dipakai (`masterTurunan`), pencarian (`masterCari` tersimpan saja, `masterKenal` semua), blok alamat CIPL (`masterBlok`), jenis customer (`masterJual`: Export / Lokal / keduanya), nama untuk dropdown (`masterNama`), banyak entri sekaligus (`masterSimpanBanyak`). `masterDariDokumen`: riwayat dibaca ulang begitu nomor invoice / DO / PO terbit |
| `features/master-excel.js` | Bulk Export & Import Master Data: `mxWorkbook`, `mxBaca` (judul kolom -> isian; tidak dikenal = dilewati & disebut), `mxBanding` (baru / diperbarui / sama) |
| `views/master-view.js` | Halaman Master Data: tab Customer / Supplier & Semua / Export / Local, cari, halaman, kotak Tambah / Ubah / keluarkan dari daftar |
| `features/invoice-form.js` | Invoice & Packing List ke-2 dst. di tab Dokumen & Umum (satu PIB/PEB bisa memakai beberapa invoice). Baris ke-1 = isian tetap (#fInvoice ... #fPackingListDate, pasangannya di form-router.js); baris berikutnya dari `draftInvoiceLain`, tersimpan bersama sebagai `s.dokInvoice` (`dokInvoiceForm`). Barisnya bertambah sendiri saat impor membawa lebih dari satu invoice (`tambahInvoiceLainImpor`, dipanggil import/apply-to-form.js) atau lewat tombol "Tambah Invoice & Packing List". Aturan tiap baris sama dengan baris ke-1: nomor & tanggal Invoice ↔ Packing List saling mengikuti selama kosong / ikutan, berbeda = kuning + satu kalimat (`bedaBarisInvoice`). Barang tiap invoice (bila invoicenya lebih dari satu): "Barang 1–6 milik invoice ini" di bawah baris ke-1, kotak "Barang mulai ke-" di invoice ke-2 dst. (`aturMulaiBarangInvoice`, `segarkanRentangInvoice` -- dipanggil renderItemTable & saat tab Dokumen dibuka); mengganti nomor invoice ikut mengganti tanda barangnya (`gantiInvoiceBarang`), menghapus invoice memindahkan barangnya ke invoice sebelumnya |
| `features/data-pabean-form.js` | **21 Des 2026:** bagian Peti Kemas: Jenis Muatan + Tipe Peti Kemas sebaris, nomor selebar baris. **18 Des 2026:** `dpbTeksPilihan(k, n, tampil)` -- daftar yang membawa teks pilihannya sendiri (Status "1 - KOPERASI" ... "10 - LAINNYA") memakainya apa adanya. Tab 4 form "Data PIB" / "Data PEB": deret tab bergaya CEISA (`dpbTabDaftar`, panah kiri/kanan antar tab, Enter di isian terakhir pindah tab), isian tersimpan (`dpbIsian`; pilihan panjang = kotak bersaran; nomor + tanggalnya sepasang setengah baris, `dpbPasangTanggal`), nilai tab lain hanya-baca + tombol Ubah (`dpbBacaHtml`), hasil hitung, tabel Dokumen / Barang / Pungutan (nomor & tanggal dokumen tidak dibungkus -- `.dpb-utuh`; tabelnya yang digulir ke samping), No. & Tgl Packing List tab 1, kotak Negara & Alamat perusahaan tab 1 (`#fNegaraPihak`, `#fAlamatPihak`; `isiPihakForm` = Negara & Alamat Pengirim / Pembeli). Nilai bawaan diisikan saat form dibuka (`bukaDataPabeanForm`) & mengikuti moda / Shipper-Buyer / pihak pertama pasangannya (`segarkanBawaanDataPabean`, `dpbPihakPenentu`). Tabel Barang rata tengah. TATA SEBARIS: Pengajuan & Kantor Pabean dan Kemasan & Peti Kemas BERDAMPINGAN dua kolom (`dpbBerdampingan`, `.dpb-berdampingan` form.css; < 1.080px bertumpuk; isiannya berlajur dalam setengah halaman: Nomor Pengajuan 8 + Tanggal 4, Kantor Pabean 12, Jenis Muatan 4 + Nomor Peti Kemas 8); Transaksi Perdagangan satu baris (Jenis 6 + Nomor & Tanggal 3 + IKB 3 -- `dpbPasangTanggal(isian, tanggal, lebar)`); Pembayaran & Jaminan satu baris (4 + 4 + 4). Kotak hanya-baca (`.dpb-sel-baca`) sebaris SAMA TINGGI dan isinya di TENGAH atas-bawah (kisi `.dpb-bagian > .fgrid` direntang; angka tetap rata kanan) -- juga di editor barang. Keadaan `draftDataPabean`; impor mengisinya lewat `terapkanDataPabeanImpor()` TAB TRANSAKSI (PIB): Harga baris 2 = Freight (2 lajur) · Asuransi (3) · Nilai Asuransi (2) · Nilai CIF (2) · Nilai Pabean (3) SEBARIS (PEB: FOB & Nilai Maklon); Transaksi Perdagangan (dua pertiga) & Berat (sepertiga, `.dpb-bagian--dua`: dua isian per baris) BERDAMPINGAN mulai 1280px (`dpbBerdampingan(a, b, "dpb-berdampingan--2-1")`, bertumpuk di bawahnya); di dalam Transaksi Perdagangan Jenis Transaksi | Nomor + Tanggal (`.fl-bertanggal--rapat`: nomor boleh menyempit ke 100px) | IKB 132px SEBARIS (`.dpb-baris-transaksi`); label IKB ringkas "IKB" -- nama lengkapnya di tooltip label (`.tip-ringkas`) & `aria-label` kotaknya (`dpbIsian(k, lebar, labelSingkat)`). CATATAN BAGIAN (`dpbBagian(..., { catatan })`) = tombol "?" Cara kerja di kepala bagian (`caraKerjaHtml`, isi di `data-ck-isi`), bukan paragraf -- textContent `.dpb-bagian-judul` tetap judulnya; kepala bagian min 41px supaya dua bagian berdampingan (satu bertombol ?, satu tidak) sejajar. **13 Des 2026:** catatan bagian (Dokumen, Harga PIB / PEB, Barang, Pungutan) bertata -- butir / langkah bernomor (`ckDaftar` / `ckLangkah`); `dpbBagian` meneruskan daftar blok ke `caraKerjaHtml`. |
| `features/data-pabean-barang.js` | **Des 2026:** kolom Fasilitas Tarif & Fasilitas = pilihan Dibayar / Dibebaskan per pungutan (`fasBm`, `fasPpn`, `fasPph` di DP_BARANG, `cek: false`) untuk SKEP yang membebaskan / me-nol-kan pungutan tanpa entri SKB; bawaannya fasilitas barang (`fasilitasPungutanSkb`), yang tersimpan hanya yang berbeda; `fasilitasPungutanBarang` (core/customs.js) memakainya. Editor Data PIB/PEB per barang (tombol pena tab Barang, dialog `#dpbBarangModal`): data barang hanya-baca, isian `item.dataPabean`, tabel tarif & fasilitas dengan pungutan barang yang dihitung ulang tiap tarif diketik, ‹ › antar barang (menyimpan), Tutup dengan perubahan bertanya dulu Isian kosong tampil dengan nilai bawaan barang (`dpBarangEfektif`: PIB METODE 1 & T); Simpan / pindah barang tanpa perubahan tidak menulis apa pun, dan yang disimpan hanya isian yang berbeda dari bawaan. **13 Des 2026:** catatan Tarif & Fasilitas jadi butir (`ckDaftar`). |
| `features/route-stops.js` | Kartu draft terminal transit SATU BARIS (`.route-stop-baris`, form.css): Nama Terminal \| Tiba \| Berangkat \| Moda \| Nama Vessel/Pesawat \| No. Voyage/Flight -- tanggal selebar isinya, Moda 104px, No. Voyage/Flight 150px, nama terminal & vessel berbagi sisa baris; label tanggal singkat "Tiba"/"Arrival" & "Berangkat"/"Departure" (keterangan lengkapnya di `title`); kartu sempit: isian turun ke baris berikutnya, ponsel: selebar baris dengan kedua tanggal berdampingan |
| `import/excel-bc.js` | **2 Jan 2027 (Kawasan Berikat):** `samakanBc23(wb)`. **21 Des 2026:** dokumen COO draft membawa `kodeFasilitas` -> jenis COO barang (`skemaCooDariFasilitas`); TARIF BM barang ber-COO pindah ke `skb[].tarif` (tarif preferensi, MFN barang tidak tertimpa) dan ditandai `_tarifPrefOtomatis` sumber draft. Parser Excel dokumen BC mentah (HEADER/BARANG/dst). Barang diurutkan menurut SERI BARANG lebih dulu (`urutMenurutSeri`, numerik; baris sheet BARANG tidak selalu berurutan), dan tiap rincian dibaca dari barisnya sendiri atau lewat Seri Barang-nya (`kunciSeri`: "1" = 1 = "001"), tidak pernah lewat posisi; kepala kolom dibakukan (`kunciKolomExcel`: "Seri Barang" = "SERI BARANG"). Sheet DOKUMEN dikenali lewat `kenaliDokumenPelengkap()` (core/helpers.js, aturan yang sama dengan PIB PDF): 912 Masterlist, 457 SKB PPh, 456 SKB PPN, 860/861 COO menjadi fasilitas per barang lengkap dengan nomor & tanggalnya (lewat BARANGDOKUMEN -- seri dokumen dari kolom SERI atau SERI DOKUMEN; yang tak bertaut berlaku untuk semua barang), 959 PI, 958 LS & 530 Polis Asuransi masuk daftar dokumen pengiriman (`dokPelengkap`, semuanya, beserta tanggalnya; PI yang ditautkan ke barang jadi PI barang itu), dokumen lain (selain invoice & B/L-AWB) dicatat beserta kodenya. ETD dari tanggal berangkat / perkiraan tanggal ekspor HEADER, ETA dari perkiraan tanggal tiba (diterapkan `terapkanTanggalDokumen`). Kolom barang KODE BARANG, URAIAN, MEREK, TIPE, UKURAN & SPESIFIKASI LAIN masuk satu lawan satu ke kolom barang jadwal (`kolomBarangDraft`), dan disimpan mentah per Seri Barang (`kolomBarang`) untuk Cek PIB/PEB; KODE KONDISI BARANG & KODE NEGARA ASAL ke kolom kodenya (`kodeBarangDraft`; kolom yang tidak ada = undefined, bukan kosong). Fasilitas per barang dibaca dari BARANGDOKUMEN (tiap Seri Barang hanya menerima dokumen yang ditautkan kepadanya); fasilitas yang TIDAK ditautkan ke barang mana pun (`fasilitasUmum`) dipasang ke semua barang -- Masterlist & SKB PPN/PPh -- KECUALI COO: COO selalu per barang dan berarti BM 0% (`barangPakaiCoo`), jadi COO tak tertaut tidak dipasang ke barang mana pun dan hanya diberi catatan `y.coo.tidak.tertaut.barang`. Dokumen fasilitas yang ditautkan per Seri Barang beserta No. Urut-nya (`fasilitasBarang`, `fasilitasUmum` -- COO tak tertaut tetap di sini) dan sheet KONTAINER (`kontainer`: nomor, ukuran, jenis, tipe) ikut dikembalikan untuk Cek PIB/PEB; No. Kontainer diisi "NOMOR / UKURAN / MUATAN" (`teksKontainer`), Jenis Muatan dari KODE JENIS KONTAINER (8 FCL, 7 LCL, 4 Empty), Tipe Kontainer dari KODE TIPE KONTAINER (21 Des 2026; keduanya hanya bila semua kontainer sama). B/L-AWB menurut UN/EDIFACT 1001: Master 704 / 741, House 714 / 703 lalu 705 / 740 (umum) -- nomor & tanggalnya; 380 memberi tanggal invoice. Bahan progres dokumen (`progres`): nomor & tanggal daftar apa adanya, SPPB (respon 2003), BC 1.1 HEADER, jalur dari tulisan respon (`jalurDokumenCeisa`: SPJM/SPJH/MITA; tanpa tulisan = kosong, tidak ditebak), NPE (Export). Data PIB/PEB lengkap lewat `ceisaDataPabean` (data-pabean-baca.js). KODE JENIS KONTAINER 8 = FCL, 7 = LCL, 4 = Empty (`muatanDariKode`). HARGA SATUAN tiap barang = nilai total baris BARANG ÷ JUMLAH SATUAN baris itu (sesudah diurutkan menurut Seri Barang), kolomnya menurut terms -- FOB = kolom FOB, selain FOB = kolom CIF, Import & Export sama; kolom yang kosong / 0 di satu barang diganti kolom satunya (Import: + catatan berisi Seri Barangnya, `ringkasSeriBarang`; Export ber-terms FOB: tidak, harga 0 + catatan). Uji: qa/harga-ceisa-test.js RESPON CEISA (`responTerakhir`): 2003 = SPPB (Tanggal SPPB; Billing ikut "sudah dibayar" di progres), 2005 = SPJM / jalur merah (tahap SPJM diterima, jalur merah; tanpa 2003 Tanggal SPPB dibiarkan kosong + catatan) -- baris yang menyebut SPJM / "Jalur Merah" juga dibaca. Uji: qa/buku-pihak-respon-test.js |
| `import/data-pabean-baca.js` | Pembaca data PIB/PEB lengkap: PDF PIB (`pibDataPabean`; per barang `pibBarangDataPabean` -- kolom 33, 34 & 36, "-" = kosong), PDF PEB (`pebDataPabean`, `pebBarangDataPabean`; pihak lewat pengelompokan kolom), Excel CEISA (`ceisaDataPabean`). Semua isian berkode (kantor, jenis, cara bayar, bendera, pelabuhan, negara, API, status). Tidak pernah menebak |
| `import/bahasa-mesin.js` | **23 Des 2026, baru (modul tunda, sesudah exim-engine.js):** BAHASA MESIN EXIM -> BAHASA APLIKASI, tepat sebelum tampil: `mesinIsian(nama, lengkap)` (nama isian), `mesinNilai(nilai)` ("Not found", tanggal), `mesinCatatan(teks)` (tabel `MESIN_CATATAN`: pola, Indonesia, Inggris). Yang tidak dikenal dibiarkan; hasil pemeriksaannya sendiri tidak diubah. Dipakai checker-view.js (`cekNilaiTampil`, `cekBarisHtml`, `cekTeksTemuan`), cek-cetak.js (Lembar Koreksi) & dispatch.js (catatan pembacaan CIPL). Uji: qa/bahasa-mesin-test.js |
| `import/exim-engine.js` | **12 Des 2026 (sinkronkan ke EXIM Checker):** uraian barang ikut teks di bawah kepala kolom GABUNGAN (Size + Pattern di C, Mold No. di D: "235/55R18T PW95 26EN6(25Z06)", `readRowValues`); label Excel yang nilainya di BAWAH (`labelRowBelow`: kanan kosong, di bawahnya nilai, label lain sebaris -> urutan inline, below, right); Port of Loading / Discharge / Final Destination menolak nama perusahaan (`COMPANY_NAME_RE`); kolom AREA CETAK lembar (`grid.printCols`, `printAreaCols` dari _xlnm.Print_Area); catatan HS TUNGGAL tanpa pasangan nama dipasang ke semua barang yang belum ber-HS -- hanya dari catatan di area cetak (`printed`) yang memuat SATU pos tarif saja (`lone`; catatan kerja "Vietnam 8480.79 / Korea 8480.71" di samping area cetak tidak), dengan satu peringatan. MESIN EXIM BERSAMA (`window.EximEngine`): berkas yang SAMA PERSIS dengan exim-engine.js di EXIM Checker -- jangan diubah di satu sisi saja. Ekstraksi CIPL Excel & PDF (satu berkas atau CI + PL terpisah, label dikenali dari artinya), pembacaan draft PIB/PEB CEISA, dan seluruh aturan pemeriksaannya. Berdiri sendiri: tidak memanggil `t()`, DOM, atau data aplikasi (diuji di qa/dom-test.js), pesannya berbahasa Indonesia milik mesin. Dimuat SEBELUM dispatch.js & checker-view.js |
| `import/excel-cipl.js` | Parser Excel CIPL lama -- kini CADANGAN mesin EXIM (dipakai bila mesin tidak menemukan satu barang pun, dan untuk isian kepala yang dibiarkan kosong mesin) |
| `import/apply-to-form.js` | **18 Des 2026:** `lengkapiKodeBarang`: barang Export yang Negara Asal-nya tidak terbaca dari berkas memakai bawaan buku (ID), bukan kosong. Terapkan hasil parsing (dari ketiganya) ke form + tampilkan catatan. Barang yang sudah ada di form dipasangkan dengan barang draft (urut Seri Barang) lewat `pasangkanBarangLama`: berlapis (nama sama untuk semua barang dulu, lalu nama MIRIP -- `pasangkanNamaMirip`, helpers.js: kata huruf/angka ditimbang menurut kelangkaannya, skor = kata bersama / nama yang lebih ringkas, jadi "195/65 R15" bertemu "195/65R15 95V", tidak dengan "195/55R16" -- lalu HS Code), dan dari kandidat yang setara dipilih yang urutannya paling dekat -- harga CIPL, nama Export, dan dimensi tidak tertukar antar barang ber-HS sama. DRAFT EXCEL CEISA: barang ke-n = Seri n, jumlah, kemasan, berat, HS, kode, fasilitas & Data PIB dari baris seri itu; harga satuan invoice yang sudah ada dipertahankan (nilai draft sudah ditambah freight & asuransi) tetapi hanya dari barang yang sama menurut nama / HS tunggal (`preserveUnitPrices` `ketat`) -- tanpa urutan terdekat, tanpa pasangan menurut urutan; barang yang tidak ditemukan memakai harga draft dan nomornya disebut di catatan impor. Kode Kondisi & Negara Asal yang tidak dibawa berkasnya diambil dari barang lama pasangannya (`lengkapiKodeBarang`), selain itu bawaan buku. Dokumen pelengkap digabung ke kartu Dokumen Pelengkap Pabean (PI, LS & Polis hanya buku Import; dokumen lain kedua buku). ETD & ETA DARI DOKUMEN PABEAN, bukan CIPL (`terapkanTanggalDokumen`): ETD = tanggal Master / House B/L-AWB (cadangan: tanggal berangkat dokumen, hanya mengisi yang kosong); ETA = perkiraan tanggal tiba dokumen -> mode ETA Manual; tanpa itu ETA dihitung dari ETD; status Delay mengubah tanggal revisinya (Update ETD / ETA). Kabar penyesuaiannya jadi catatan impor. Dokumen pabean ikut mencentang Progres Dokumen lewat `catatProgresImporForm` (doc-steps.js), dengan satu catatan impor. INVOICE & PACKING LIST: semua invoice berkas (`entriInvoiceImpor`; draft CEISA / PIB / PEB dengan beberapa dokumen 380, beberapa CIPL yang digabung) -- yang sama dengan baris ke-1 (atau yang pertama) mengisi baris ke-1 lewat `setImportField`, sisanya jadi baris berikutnya (`terapkanInvoiceImpor`); Packing List milik invoicenya, tidak lewat Data PIB/PEB. CIPL satu invoice ke jadwal berinvoice lebih dari satu (`rencanaInvoice` dari dispatch.js): "tambah" = barangnya di bawah barang yang ada, "perbarui" = hanya barang invoice itu diganti di tempatnya (`gabungBarangCiplInvoice`); CIPL yang barangnya kalah prioritas tetap menandaikan invoicenya ke barang yang sama namanya (`tandaiInvoiceDariCipl`). Invoice barang draft CEISA diwarisi barang lama yang sama namanya (`KOLOM_KODE_BARANG`). GOODS CATEGORY (Jenis Barang) TIDAK DISENTUH IMPOR -- draft Excel CEISA, PDF PIB/PEB, maupun CIPL (`pertahankanJenisBarang`; CIPL revisi satu invoice: dari barang yang digantinya): tidak ada berkas yang memuat kategori ini, jadi barang berkas memakai jenis barang lamanya -- nama sama / mirip, lalu menurut urutan bila jumlah barangnya sama; tanpa pasangan: jenis yang seragam di semua barang lama (juga baris yang jenisnya dipilih sebelum barangnya diisi), selain itu bawaan buku (newItem). Barang invoice BARU (CIPL "tambah") tetap bawaan buku. Uji: qa/jenis-barang-ceisa-test.js. GROSS WEIGHT EXPORT DIPERTAHANKAN (Des 2026, `pertahankanBrutoExport`): draft Excel CEISA di buku EXPORT tidak menimpa Gross Weight (bruto) barang yang sudah terisi di form -- dipasangkan nama, nama mirip, HS, lalu urutan bila jumlah barangnya sama; yang kosong diisi draft; satu catatan impor. Buku Import & berkas lain tidak berubah. |
| `import/pdf.js` | **28 Des 2026:** `pdfTeksTakTerlihat(pdf)` = seluruh teksnya tersembunyi (hasil baca mesin scan di balik gambar). **26 Des 2026:** `bukaPdf(file)` = satu pintu membuka PDF (galat berpesan), `ensurePdfJs` mengunduh ulang bila gagal. Parser PDF PIB BC 2.0 (pakai pdf.js, dimuat lazy). Uraian, Merk, Tipe, Ukuran, Spesifikasi lain (& Kode Barang bila tercetak) ke kolom barangnya masing-masing; Kondisi Brg -> Kode Kondisi Barang, Negara -> Kode Negara Asal (`kodeNegaraPib`) bila terbaca. Lembar Pemenuhan Persyaratan: fasilitas per kode/label -- dipasang PER BARANG menurut kolom 33 (Keterangan) barangnya (`extractItemKeteranganColumn`: "- KETERANGAN PAJAK (5)" = dokumen No. Urut 5 di lembar itu), padanan BARANGDOKUMEN Excel CEISA; dokumen yang tidak disebut barang mana pun: Masterlist/SKB ke semua barang, COO TIDAK (BM 0%, selalu per barang -- catatan `y.coo.pdf.tidak.tertaut.barang`); kolom 33 tak terbaca: Masterlist/SKB ke semua barang, COO tidak dipasang kecuali PIB satu barang, PI 959, LS 958 & Polis Asuransi 530 (semuanya, nomor + tanggal) dan dokumen lain beserta kodenya. ETA = Perkiraan Tanggal Tiba (field 11); ETD mengikuti tanggal B/L-AWB (`terapkanTanggalDokumen`). Data PIB lengkap (`pibDataPabean`, `pibBarangDataPabean`), BC 1.1 ke progres, kontainer lewat `pdfTeksKontainer` (pdf-coords.js, dipakai juga pdf-peb.js) |
| `import/pdf-ceisa.js` | PDF PIB / PEB -> BUKU KERJA CEISA TIRUAN (isi penuh, untuk Cek PIB/PEB): `bacaDraftPdfCeisa(file)` -> `{ wb, jenis, catatan, lembar }` (`draftPdfKeBukuCeisa(text, pagesItems)` tanpa pdf.js). Sheet HEADER (kantor, prosedur, cara bayar, pelabuhan muat/transit/tujuan menurut namanya -- kode tercetak hanya bila sah, TPS, valuta, NDPBM, incoterm, FOB/CIF/FREIGHT/ASURANSI, BC 1.1, pernyataan), ENTITAS (kode PIB 1/4/7/9/10, PEB 2/4/6/7/8/23), DOKUMEN (+KODE FASILITAS dari kolom 33), PENGANGKUT, KEMASAN, KONTAINER, BARANG (CIF / FREIGHT / ASURANSI per barang dibagi sebanding nilai barang, `pdfcBagiSebanding`), BARANGTARIF, BARANGDOKUMEN, PUNGUTAN (Dibayar ... Telah Dilunasi = KODE FASILITAS TARIF 1..6), KOMPONENBIAYA, JAMINAN, BANKDEVISA -- lalu `EximEngine.extractDeclaration` & `parseBcExcelWorkbook` membacanya seperti Excel CEISA. Catatan bagian yang tidak terbaca = kamus `y.pdfc.*` |
| `import/dok-angkut.js` | **2 Jan 2027 (alias kapal):** `dkKapalBerlabel(teks)`. **12 Des 2026 (akurasi ekstraksi):** AWB DRAFT tanpa berat kotor ("3 K Q AS AGREED"): baris tarif tetap terbaca -- koli & uraian barang terisi, berat kotor dibiarkan kosong (`dkAwb`, baris tarif dibatasi zona tengah halaman); `dkPihak(baris, kanan)`: patah baris LUNAK disambung spasi, bukan koma -- kata pertama baris berikutnya tidak muat sebelum ujung kanan kotak (AWB: separuh kiri halaman) atau baris berakhir singkatan bertitik (KEC., KAB., JL., NO. ...): "PROVINSI JAWA BARAT,45193", "KEC. PABEDILAN"; `dkCiplDetail` hanya membaca AREA CETAK lembar Excel (`dkGridCetak`, `printCols` mesin EXIM -- catatan kerja di sampingnya seperti "BUYER : HANKOOK ..." bukan isi dokumen), label tepat (`DK_CIPL_LABEL_UTAMA`: "Consignee") menang atas label yang sekadar cocok ("Buyer"), kotak Notify kosong tidak mengambil judul kotak berikutnya (`DK_CIPL_JUDUL_LAIN`: FINAL DESTINATION, Port of ...); `dkTempat` membawa `salahKetik` bila nama tempat dikenali lewat pembetulan ejaan. **Des 2026:** e-COO INSW (`dkEcooJenis`, `dkEcoo`; COO tanpa tabel Form D/AK) & `dkBacaEcoo` untuk COO dari PDF; AWB: rute dua sel & bandara negara tujuan; Manifes: Tgl BC 1.1, jam tiba, NPWP & alamat pengangkut. PEMBACA DOKUMEN PENGIRIMAN untuk Cek Dokumen: `dkBacaPdf(file)` (pdf.js, disimpan per berkas) -> halaman bersel (`dkSiapkanHalaman`: halaman manifes yang diputar diluruskan, tulisan DRAFT dibuang), `dkJenis(teks)` (PIB / PEB / MANIFEST / COO / ASURANSI / AWB / BL / CIPL), `dkUrai(doc, jenis)` -> `{ jenis, f }`: tiap isian `{ v, s: { dok, hal, kotak }, r }`. `dkAwb` (MAWB dengan angka pemeriksa mod 7, HAWB, pihak, bandara, penerbangan, maskapai dari prefiks, berat, dimensi, HS, invoice), `dkBl` (pihak + TAX ID, kapal/voyage, pelabuhan, kemasan, berat, volume, peti kemas & segel, layanan CY/CFS, freight, tanggal, merek & uraian dari halaman rider), `dkManifest` (inward/outward, master/house, sarana, pihak & NPWP, kemasan, peti kemas, pos tarif), `dkCoo` (Form, eksportir, consignee, kotak 3, barang per baris, kotak 13), `dkAsuransi` (polis, invoice, nilai, rute, kemasan, berat). `dkCiplDetail(sumber)`: isian CIPL yang tidak dibaca mesin (alamat pihak, Seller terpisah dari Shipper, notify, merek kemasan, dimensi -> volume) |
| `import/baca-word.js` | **29 Des 2026, baru:** ISI BERKAS WORD tanpa pustaka: `bacaWord(buf)` -> baris bersel `[{ tabel, sel: [{ teks, x0, x1 }] }]` dari .docx (ZIP) maupun .doc 97-2003 (CFB: FIB, piece table, PAPX & CHPX), dibuka dengan `XLSX.CFB`. Tabel bersarang & kotak teks jadi baris sendiri; tab memisahkan sel; kotak centang (formulir lama, w14, SDT) jadi ☒ / ☐; "0" / "o" yang dinaikkan jadi derajat; teks tersembunyi & yang dihapus dilewati; kepala & kaki halaman di akhir. Berkas bersandi / rusak ditolak dengan pesannya (`galatWord`, `galatWordSandi`) |
| `import/dok-fumigasi.js` | **29 Des 2026, baru:** PEMBACA DRAFT ISPM & SERTIFIKAT FUMIGASI: `dfBaca(file)` (Word, Excel, PDF -> lembar bersel, disimpan per berkas), `dfJenis(teks)` & `dfJenisBerkas(doc)` (ISPM / FUMIGASI / ""), `dfSertifikat(doc)` (keduanya dalam satu berkas), `dfUrai(doc, jenis)` -> isian `{ v, s, r }` seperti `dkUrai`. Excel: hanya area cetak, tanpa baris / kolom / lembar tersembunyi. Label: `DF_SAMA`, `DF_LABEL`, `dfLabel`, `dfPecah`, `dfLabelGanda` ("Gross / Net Weight"); nilainya `dfIsi`, judul kolom tabel `dfJudulKolom` & `dfTotalKolom`, kalimat pernyataan `dfKalimatPerlakuan`. Angka bergaya 1,053.00 atau 1.053,00 (`dfGaya`), yang salah tulis ditandai (`salah`) |
| `import/markdown.js` | **13 Des 2026 (baru):** MARKDOWN / TEKS -> BARIS TEKS seperti lapisan teks PDF, untuk dokumen yang sudah diubah ke Markdown oleh alat lain (pengubah PDF / OCR / AI). `markdownKeBaris(md)` -> `{ baris, putus, ulangan }`: baris tabel `\| a \| b \|` jadi satu baris berspasi (sel kosong & garis pemisah tabel dibuang -- pembaca membaca URUTAN angka, jadi kolom yang bergeser karena OCR tidak masalah); tanda Markdown / HTML / escape dibuang; tanda baca lebar penuh (`（` `：`) jadi ASCII; garis `---` = pemisah halaman (`putus`); bagian "Repeated content (headers / footers / watermarks)" yang dipindahkan pengubahnya ke akhir berkas dikembalikan sebagai `ulangan` (mis. nama vendor). `mdAdalahBerkasTeks(f)`: .md / .markdown / .txt / text/markdown / text/plain. Modul tunda, sebelum fund-invoice-import.js. |
| `import/ocr.js` | **28 Des 2026:** kotak tiap huruf ikut dibawa untuk kata yang memuat O / 0 (`ocrKataDariBlocks`), lalu dipastikan `ocrPastikanO` (ocr-huruf-o.js) sebelum ketiga bacaan digabung. **26 Des 2026:** pekerja yang gagal disiapkan ditolak, tidak menggantung (`ocrBuatPekerja`). OCR hasil scan -- Tesseract.js 7.0.0 dari jsDelivr (±7 MB, diunduh sekali saat pertama dibutuhkan lalu di-cache peramban; KOLAM tiga pekerja WebAssembly -- satu bila CPU 1 inti / memori perangkat < 4 GB (`ocrJumlahPekerja`) -- dipakai bersama semua halaman & berkas dan dilepas bersama 5 menit sesudah pembacaan TERAKHIR selesai). `ocrBacaBerkas(berkas, { pdf, progres })` -> teks per halaman: PDF dirender 300 dpi lewat pdf.js (`wasmUrl` WAJIB, tanpa itu halaman scan JBIG2 keluar kosong), gambar JPG / PNG / WEBP dibawa ke sisi panjang ±3300 px. Pra-proses murni larik bertipe (`ocrPraolah`, bisa diuji tanpa DOM): abu-abu, perataan latar tak rata, tinta berhisterisis, buang garis tabel, luruskan miring (`ocrMiring`, dicari sampai ±5°; halaman diputar BERLAWANAN arah miringnya -- dulu searah, jadi scan miring 0,85° keluar 1,7° dan kolom angka naik satu baris), buang noda (`ocrBuangNoda`: bintik, coretan datar, bayangan pucat). Gambar bersihnya dikirim ke Tesseract sebagai PBM 1-bit (`ocrBwKePbm`, Uint8Array tanpa kanvas) -- hasil baca identik dengan PNG, tanpa pemampatan & tanpa gambar 32-bit di WebAssembly. Halaman dibaca TIGA kali, SERENTAK di kolam pekerja (`ocrTigaBacaan`, tahap `bacaSerentak`; satu pekerja = bergiliran baca/baca2/baca3) -- PSM 6 "blok", PSM 4 "kolom", PSM 11 "jarang"; tiap mode punya titik buta sendiri (PSM 11 dan baca-ulang sendirian sama-sama membaca "17,538.00" sebagai "17,638.00") -- lalu digabung menurut kotak kata (`ocrGabungBacaan`): angka dipungut suara menurut DIGIT (dua pembacaan yang sama menang, apa pun pemisah ribuannya), kode (nomor invoice / HAWB) menurut huruf besar + angka, kata biasa dari pembacaan blok; kata yang hanya ditemukan pembacaan pelengkap diterima bila meyakinkan (`OCR_ISI_MIN`), serpihan kata yang sudah dicakup ditolak; kata GABUNGAN yang lemah ("Sealimport" 16%) DIPECAH bila pembacaan lain membacanya sebagai potongan-potongan yang yakin ("Sea" + "Import", `OCR_PECAH_LEMAH` / `OCR_PECAH_YAKIN`) -- dulu potongan pertama menggantikan seluruhnya dan "Import" hilang. Angka yang tak disepakati dibaca ULANG sendirian (`ocrBacaUlangAngka`, PSM 7, hanya "0123456789.,()-"; semua potongan serentak di kolam) lalu dipungut suara lagi; bentuk uang yang sah (`ocrAngkaSah`) menentukan "pasti" / "meragukan". TITIK DUA YANG TERBACA "1": di depan angka Tesseract kerap membaca titik dua pemisah isian sebagai "1" (kadang "©" / ">") -- sendirian ("Date 1 17/11/2026") atau menempel di nilainya ("No. 1264163281" untuk "No. : 264163281", "Package 12.00" untuk "Package : 2.00"); `ocrKataDariBlocks` mengenalinya dari bentuk SIMBOLNYA (`ocrMiripTitikDua`: setinggi huruf kecil -- lebih pendek & puncaknya lebih rendah dari angka / huruf besar terdekat di kiri ATAU kanannya, kaki di garis dasar yang sama, sempit) lalu menjadikannya ":" (yang menempel hanya dilepas dari ANGKA; huruf besar berujung rusak & "item" tidak). Keluarannya baris teks yang bentuknya SAMA dengan `extractPdfText` (`ocrSusunBaris`: kata dirangkai kiri ke kanan, masuk ke baris yang kata TERAKHIRNYA setinggi dia -- sisa miring / kertas melengkung tidak lagi memisahkan kolom angka dari uraiannya), jadi pembaca invoice tidak membedakan teks digital dan hasil scan. Antrean kolam (`ocrPinjam`) mendahulukan berkas yang lebih dulu dibaca; tiap pekerja mengingat parameter terakhirnya (tidak ada "kembalikan ke PSM 6"). Halaman PDF berikutnya digambar & dibersihkan (`ocrSiapkanHalamanPdf` -> `ocrSiapkanPiksel`) selagi halaman ini dibaca pekerja (`ocrBacaSiap`); kemajuannya baru tampil saat gilirannya. Diukur (8 invoice WIDE scan, CPU 2 inti): 13,1 -> 6,8 detik per halaman. Dimuat sesudah pdf.js, sebelum fund-invoice-import.js ARAH HALAMAN: scan / foto lanskap (teks tegak) dikenali dari profil proyeksi tinta pada sudut terbaiknya (`ocrArahTeks`, geser -5°..5° di atas titik tinta yang diperkecil -- halaman yang sedikit miring tidak lagi dikira tegak) lalu diputar 90° (`ocrPutar90`) di tahap persiapan; 90° lawan 270° dipastikan pekerja dengan dua bacaan cepat setengah ukuran (`ocrPastikanArah`, `ocrPerkecilBw`, `ocrSkorBacaan`: jumlah kepercayaan kata yakin berbentuk kata / angka; terbalik dipakai bila >= 1,2x). Halaman tidak diputar yang hampir tak terbaca (kepercayaan < 55) diuji terbalik 180° (`ocrBalik180`). Hasil per halaman membawa `putar` (dipakai pratinjau review Split Invoice). Bacaan cepat arah hanya PITA 25% tengah halaman (`OCR_ARAH_PITA`; skor arah benar 8-15x arah salah, ±0,9 detik lawan ±2,9 detik seluruh halaman). `opsi.halamanSiap(i, hasil, n)` mengabarkan tiap halaman yang selesai dibaca (`ocrKabariHalaman`) -- dipakai review Split Invoice yang dialirkan. PENGGANTI SERPIHAN: kata pembacaan pelengkap yang menggantikan beberapa serpihan buruk pembacaan utama (`pengganti`, `ocrGabungBacaan`) tidak ikut syarat "hanya di pembacaan pelengkap" (90%) -- nomor invoice pudar "IN-WL" 0% + "2611-00023" 0% diganti "IN-WL2611-00023" 89% dan dulu dibuang. DUA HALAMAN SEKALIGUS di prosesor >= 4 inti (`ocrHalamanSerentak`): halaman berikutnya langsung dibaca begitu gambarnya siap, hasil tetap urut halaman, antrean pekerja mendahulukan halaman awal (`urutan` + halaman/1000); CPU dua inti tetap satu per satu. `ocrPanaskan()` = kolam disiapkan saat pengguna membuka pemilih berkas / menyeret berkas (Pengajuan Dana, PR), dilepas seperti biasa bila tidak jadi dipakai. |
| `import/ocr-huruf-o.js` | **28 Des 2026, baru (modul tunda, sesudah ocr.js):** HURUF O ATAU ANGKA 0 dari gambarnya (`ocrPastikanO(bacaan, pra)`): kata dipotong per huruf (`ocrUkurKata`, `ocrPotongHuruf`), lebarnya (`ocrNilaiLebar`) lalu bentuknya (`ocrNilaiBentuk`) dibandingkan dengan O & 0 yang pasti di halaman itu; satu huruf yang tertulis dua kali ("P0O16921") tinggal satu bila tintanya memang satu (`ocrKembarO`). Kata huruf semua & angka uang tidak disentuh; tanpa contoh yang cukup, bacaannya dibiarkan. ±60 milidetik per halaman. Uji: qa/ocr-test.js |
| `import/laporan-berat.js` | **26 Des 2026, baru (`MODUL_LAPORAN`):** FORM DATA BERAT MOLD: menemukan form di halaman (`lbTemukanForm`), memotong tiap kotak tanpa garisnya (`lbTulisan`, `lbBarisTulisan`), membaca (`lbBacaHalaman`), kecocokan tiap box (`lbSkorBox`); `lbLaporan` = semuanya untuk satu halaman. Ukuran form `LB_GARIS_*`, `LB_KOTAK` (200 dpi) juga dipakai menggambar form tiruannya. Murni hitungan, tanpa DOM. |
| `import/laporan-pekerja.js` | **26 Des 2026, baru:** PEKERJA PEMBACA LAPORAN BERAT -- Web Worker, BUKAN `<script>` halaman: `importScripts` laporan-berat.js + tulis-tangan.js + bobotnya. Pesan `{ id, abu, w, h, box }` -> `{ id, hasil }`. |
| `import/tulis-tangan.js`, `tulis-tangan-bobot.js`, `tulis-tangan-inti.c` | **26 Des 2026, baru:** PEMBACA TULISAN TANGAN satu baris (angka & kode): `ttBukaModel`, `ttJalankan` (peluang per kolom), `ttBacaan` (beberapa bacaan + peluangnya), `ttSkor` (kecocokan dengan teks yang sudah diketahui). Bobot int8 hasil latihan; inti WebAssembly SIMD `TT_INTI` dibangun dari berkas .c (cara membangunnya di kepalanya), padanan JavaScript `ttKonvJs`. |
| `import/ocr-pekerja-olah.js` | PEKERJA PRA-PROSES OCR -- Web Worker, BUKAN `<script>` halaman (tidak masuk index.html / `MODUL_TUNDA`): dibuat `ocrPekerjaOlah` (ocr.js) dengan `new Worker("js/import/ocr-pekerja-olah.js")`, `importScripts("ocr.js")` lalu menjalankan `ocrPraolah` + `ocrBwKePbm` yang SAMA di utas sendiri (`ocrOlahDiPekerja`; gambar dipindahkan, bukan disalin). Dulu pembersihan ±1 detik per halaman membekukan layar -- kini review Split Invoice tetap lancar diketik selagi halaman berikutnya dibersihkan, dan OCR 10 halaman ±15% lebih cepat (75 -> 64 detik di CPU 2 inti). Tanpa Worker / gagal dimuat -> utas halaman seperti dulu (jsdom, peramban tua); dilepas bersama pekerja Tesseract (`ocrLepasPekerjaOlah`). CSP `worker-src 'self'` (core/csp.js) mengizinkannya |
| `import/dispatch.js` | **26 Des 2026:** `pisahKapalCipl` (Vessel/Flight CIPL -> Nama Vessel & No. Voyage). Deteksi file PDF vs Excel BC vs Excel CIPL, panggil parser yang sesuai. CIPL dibaca mesin EXIM (`readCiplSources`; dua berkas CI & PL = satu CIPL; uraian / tipe / merek CIPL -> Uraian / Tipe / Merek, `kolomBarangCipl`; COUNTRY OF ORIGIN -> Kode Negara Asal semua barang), HS Code 8 digit dilengkapi dari Database HS Code menurut nama barang (`hsDatabaseUntukBarang`). CIPL selalu diterapkan sebelum draft CEISA; bila draft ikut dipilih dan memberi HS 8 digit semua barangnya, catatan HS Code dari CIPL dibuang (`ciplTanpaCatatanHs`). BEBERAPA INVOICE SATU PIB/PEB: berkas CIPL dikelompokkan per invoice (`kelompokCipl`: CI saja dipasangkan dengan PL saja bernomor invoice sama, lalu urutan), tiap hasil ditandai invoicenya (`tandaiHasilCipl`), beberapa invoice digabung jadi SATU hasil (`gabungHasilCipl`: barang disambung, kemasan dijumlah, incoterm / valuta / penjual yang berbeda dicatat) -- dulu CIPL terakhir mengganti barang CIPL sebelumnya. Ke jadwal yang sudah berisi barang invoice lain: `rencanaInvoiceCipl` -- ganti / perbarui / tambah, atau ditanyakan (`tanyaRencanaCipl`: "Tambahkan sebagai Invoice ke-n" / "Ganti Invoice ...") bila tidak bisa disimpulkan dari dokumen pabean di impor yang sama SERET & LEPAS: seluruh halaman form jadwal (`#viewForm`, `pasangZonaLepas`) -- bilah "Isi otomatis dari dokumen" (ikon, jenis dokumen yang bisa dibaca, tombol Pilih File navy) bukan kotak lepas lagi; berkas yang dilepas selagi berkas sebelumnya masih dibaca ditolak dengan kabar. |
| `views/form-router.js` | **1 Jan 2027:** `router()` dipanggil ui/jejak.js; `bukaHalaman(halaman, hash, lalu)` memasang lagi keadaan halaman yang dikunjungi lagi; `penjagaForm()` hanya pertanyaannya. Routing hash (#/new, #/edit/:id, #/cek, ...), render & simpan halaman form. PASANGAN ISIAN yang saling mengikuti (`PASANGAN_ISIAN`, `samakanPasangan`): Tanggal Master <-> House B/L-AWB, No. Invoice <-> No. Packing List, Tanggal Invoice <-> Tanggal Packing List (Packing List ikutan ikut ditulis ke `draftDataPabean`). Invoice & Packing List yang berbeda ditandai kuning + satu kalimat di bawah barisnya (`tandaiCiplBeda`, `bedaInvoicePackingList`); impor CIPL / draft CEISA yang nomor / tanggal CI & PL-nya berbeda diberi peringatan di catatan impor (`bedaCiplDiBerkas`, import/apply-to-form.js). Aturan pasangannya: mengisi satu mengisi yang lain selama yang lain kosong atau masih ikut; yang diketik sendiri tidak ditimpa; MENGOSONGKAN satu TIDAK mengosongkan yang lain (hanya tanggal yang diisi yang diteruskan -- tanggal tidak boleh hilang dua-duanya sekaligus). ETD mengikuti tanggal B/L-AWB (`etdIkutTanggalBl`; status Delay: ETD revisi). Buku Import: status Arrived <-> Tanggal In Factory dua arah (`selaraskanTibaDariStatus` / `selaraskanStatusDariTiba`). Kalimat penyesuaian satu perubahan digabung jadi satu toast (`tampungKabarForm`). PI, LS, Polis Asuransi & dokumen lain di kartu Dokumen Pelengkap Pabean (features/dok-pelengkap.js) `tandaiFormDiubahLain(id, dihapus)`: jadwal yang sedang diubah, diubah / dihapus pengguna lain (realtime) -- isian tidak ditimpa, pemberitahuan + "Muat versi terbaru" (`#formRemoteKet`). `isianTertunda` dituju sesudah form tergambar. `showPage` menampilkan footer bersama halamannya & menutup layar pembuka yang menunggu modul tunda (`hideBootScreen`; juga saat modulnya gagal dimuat, supaya pesannya terbaca). AUDIT DES 2026: `susunPayloadForm` (payload dari isian, dipakai Simpan & `potretForm`), isi form saat dibuka (`catatAsalForm` -> `asalForm`: baris & sidik form, baris & sidik database, versi), penjaga perubahan belum disimpan (`formBelumDisimpan`, `penjagaForm`, `beforeunload`, `lepasPenjagaForm`), simpanan bentrok (`saatSimpanBentrok`, `pesanBentrok`), pesan galat simpan yang jelas (`pesanGagalSimpanJadwal`). Keterangan "diubah pengguna lain" menyebut bahwa simpan menggabung bila `simpan_jadwal` aktif (`simpanAtomikAktif`). |
| `views/checker-view.js` | **2 Jan 2027 (Kawasan Berikat):** draft BC 2.3 (`cekJenisDraft`, `cekPungutanBc23`, `CEK_TANPA_BC23`). **21 Des 2026:** nomor COO / SKB di draft yang kosong = BEDA (baris barang & Fasilitas & Izin), nilai baris Fasilitas & No. Urut = nomornya saja; barang ber-COO dibandingkan dengan tarif preferensinya (`tarifBmBarangBerlaku`, catatan MATCH menurut asalnya); `cekPreferensiTarifDraft` mengenali dokumen preferensi draft dari kode fasilitas `SKEMA_COO`. **18 Des 2026:** FREIGHT + INSURANCE PER BARANG SEBANDING NILAI (cara CEISA): `cekBagiRata(s, decl, n, nilaiTotal)` membawa jumlah nilai barang yang dibandingkan (`cekNilaiBarangJadwal`; CIPL: jumlah amount), bagian satu barang `cekBagianBarang(p, v)` = (F + I) × v ÷ jumlah nilai (tanpa jumlah nilai: ÷ N); tiap barang dibulatkan 2 desimal -- draft PEB contoh 9,523.05 -> FOB 9,487.05 (dulu 9,486.92). Rumus di samping pilihan: "− 0.3780% dari Nilai Barang PEB (FOB) tiap Barang · (Freight + Insurance) ÷ Jumlah Nilai"; label "Bagi per Nilai Barang". Transit PIB dibandingkan dengan LEG KEDUA (`cekAngkutDibanding`); ikon corong saringan jadwal dibuang. Uji: qa/bagi-rata-test.js, qa/cek-angkut-transit-test.js. Halaman Cek PIB/PEB (#/cek, khusus EXIM): CIPL vs draft CEISA lewat mesin EXIM, dibantu data Shipment Schedule -- jadwal terkait terpilih sendiri (features/cek-jadwal.js), Master & House B/L-AWB + tanggalnya mengisi kotak pembanding. DRAFT: Excel CEISA ATAU PDF PIB/PEB (`cekBacaDraft` -> `bacaDraftPdfCeisa`, import/pdf-ceisa.js; kotak draft menulis "dibaca dari PDF"); berkas dikenali dari isinya (`cekJenisBerkas`, satu untuk semua pemeriksaan): B/L, AWB, manifes, COO, ISPM, sertifikat fumigasi & polis dipasang di kotaknya di pemeriksaan lain, yang bukan salah satunya dilewati. Kotak B/L-AWB pembanding: jadwal terkait -> B/L-AWB di Cek B/L / AWB (`cekBlDariDokumen`) -> CIPL. JADWAL RUJUKAN UTAMA: isian jadwal vs draft (`cekBarisJadwal`) di bagiannya masing-masing (Dokumen, Header, Pengangkutan, Nilai, Kemasan, Entitas); baris mesin CIPL untuk isian yang sama diganti baris jadwalnya, CIPL hanya untuk isian yang kosong di jadwal (`cekRujukJadwal`, ditandai "CIPL"); kode kantor dan ETD ↔ tanggal B/L-AWB tidak diperiksa (PEB: ETD ↔ TANGGAL EKSPOR; PIB: ETA ↔ tanggal tiba -- keduanya isian wajib, beda = MISMATCH). Status akhir tiap baris mengikuti ISIAN WAJIB PIB / PEB (`cekTerapkanWajib`, `CEK_WAJIB`): isian yang ditandai di PDF draft wajib sama (kosong di satu sisi pun MISMATCH), isian lain hanya INFO. SEMUA isian draft yang tercetak punya baris -- yang tidak bisa dibandingkan tampil INFO ("Belum diisi di jadwal" / "Draft tidak mencantumkannya"), tidak dilewati; PENGECUALIAN: **No. Aju dan No. SPPB / No. Daftar hanya INFO** (`infoSaja`, tidak pernah MISMATCH, tidak ikut vonis, tidak bernomor temuan). **NDPBM = kurs otomatis** (`cekBarisNdpbm`): sisi "jadwal" = kurs terbaru sheet KURS (core/kurs.js) untuk valuta draft, JPY per 1 yen; tanpa data kurs, USD kembali ke NDPBM tersimpan jadwal, valuta lain INFO; NDPBM di jadwal TIDAK disentuh. Kepingan "Kurs otomatis" (`cekGambarKurs`, `#cekKurs`) menampilkan status, kurs USD + valuta draft, umur data, Perbarui, tautan sheet. DI KEPALA HALAMAN (peta-laut.css, J): kepingan ringkas [titik][kurs][Perbarui][ikon Buka sheet] -- judul "Kurs otomatis" hanya untuk pembaca layar (titik hijau = terbaru; kalimat keadaan di tooltip), kaki tanpa garis & jarak atas supaya ikon Buka sheet sebaris di ujung kanan, tidak terpotong. Tata penuhnya KISI bersel nama (css/desain.css, L. KURS): desktop [titik][judul][kurs][Perbarui] sebaris, lalu keterangan, lalu kaki "Semua kurs (n)" kiri + "Buka sheet" kanan; ponsel judul + Perbarui sebaris (seperti kepala panel di bawahnya), kurs turun ke baris sendiri, tidak ada yang menjorok. Tombol Perbarui = `.btn-quiet` (nonaktif + `aria-busy` + ikon berputar selagi membaca). Keadaan = warna titik; "salinan" & "galat" juga mewarnai latar & garis kepingan, dan hanya kalimat keadaannya (`.cek-kurs-keadaan`) yang berwarna -- catatan "NDPBM di jadwal tidak berubah sendiri" tetap kelabu. "Semua kurs" yang sedang dibuka tetap terbuka saat kepingan digambar ulang; lajur perubahannya selebar tetap supaya nilai sejajar. Baris pungutan (`cekBarisRupiah`, hanya PIB): BM, PPN, PPh & TOTAL -- Dibayar = isian jadwal apa adanya (`s.bm/ppn/pph`), tidak dihitung ulang; Dibebaskan = tab Pungutan Data PIB jadwal (`cekPungutanJadwal`) -- dibandingkan dengan sheet PUNGUTAN draft (TOTAL = semua jenisnya; tanpa sheet = INFO; yang 0 / belum diisi di jadwal sementara draft berisi = MISMATCH, ketiganya 0 ditulis "Belum diisi"). Total bruto & netto MISMATCH bila beda atau belum diisi di jadwal; nilai transaksi (`cekBarisNilaiTotal`: PIB 23 NILAI INCOTERM, PEB 38 FOB) dan kemasan tiap barang (`cekBarisKemasanBarang`) ikut; jumlah baris tetap INFO. Nomor penerbangan dibandingkan lewat `kunciPenerbangan` (tanpa spasi, tanda baca & 0 di depan nomornya: OZ0761 = OZ761). Dokumen lain di sheet DOKUMEN (`cekBarisDokumenLain`, nomor & tanggal menurut kode). PEB: volume (CBM). Peti kemas: nomor, ukuran & jenis muatan tiap kontainer vs No. Kontainer, KODE TIPE KONTAINER vs Tipe Kontainer jadwal (21 Des 2026; `cekBarisPetiKemas`, `cekUraiKontainer`). BARANG DARI JADWAL DULU (`cekBarangGabungan`): ada jadwal terkait -> nama, HS, jumlah, satuan, nilai & berat pembanding diambil dari barang jadwal (sudah diperiksa EXIM); isian jadwal yang kosong dan barang yang tidak ada di jadwal diambil dari CIPL (dipasangkan per kata nama, `cekPasangkanBarang`), sumber tiap baris ditandai (kolom "Jadwal", tanda "CIPL"); kolom barang CEISA dibandingkan kolom demi kolom dengan kolom yang sama di draft (`cekBarisKolomBarang`; tanda kosong setara), barang lama per kata dengan gabungan kolom draft (`cekBandingNama`); Kode Kondisi Barang (PIB) & Kode Negara Asal (`cekBarisKodeBarang`) dan Fasilitas & No. Urut -- dokumen yang ditautkan ke Seri Barang-nya (`cekBarisFasilitasBarang`; nilai draft ditulis seperti jadwal, urutan pasangannya, No. Urut di catatan; NOMOR KOSONG DI JADWAL TIDAK SAMA DENGAN DOKUMEN BERNOMOR DI DRAFT -- Des 2026: COO / SKB / Masterlist tanpa nomor dulu terbaca sesuai dengan PIB yang sudah mencantumkan nomornya, kini MISMATCH dengan catatan "Nomor belum diisi di jadwal -- di draft: ..."; kosong di keduanya tetap sejalan; begitu juga baris Fasilitas COO / SKB / Masterlist di bagian Fasilitas & Izin, `cekBarisFasilitas`, yang menyebut jumlah barang tanpa nomor. Uji: qa/cek-fasilitas-nomor-test.js); barang draft diurutkan menurut Seri Barang begitu dibaca (`cekBacaDraft`; bila urutan di berkasnya memang acak, `draftDiurutkan` menambah keterangan "barang diurutkan menurut Seri Barang" di kotak draft, `cekRingkasDraft`); URUTAN JADWAL TIDAK DIUBAH: barang ke-n jadwal (atau CIPL) dibandingkan dengan Seri Barang n, dan seksi "Urutan Seri Barang" (seksi ORDER, `cekBarisUrutanBarang`, tepat sebelum Barang 1) SATU BARIS PER BARANG -- barang ke-n acuan vs Seri n draft, MATCH bila barang itu memang di Seri n, selain itu catatan di seri mana barang itu berada dan barang acuan mana yang menempati Seri n; seri yang lompat / bukan nomor urut ikut (dicari menurut nama: nama lengkap, Uraian, kata yang termuat -- hanya bila calonnya tidak meragukan -- lalu nama mirip, `cekSeriMenurutNama`; barang kembar menurut urutannya), HS Code 8 digit dari Database HS Code -> barang jadwal terkait -> riwayat jadwal (kode draft yang belum dikenal bisa langsung disimpan ke database), PI 959 / LS 958 -- tiap nomor di daftar jadwal -- beserta tanggalnya (`cekNomorDokumen`, `cekBarisTanggalDokumen`) / fasilitas barang vs dokumen draft (dokumen 912 tidak dibandingkan dengan halaman Masterlist), Polis Asuransi 530 + tanggalnya di bagian Dokumen. Tanpa CIPL: draft vs barang jadwal terkait. Kolom nilai membungkus teks panjang di mana saja, tetapi nilai yang berupa TANGGAL tetap satu baris (`cekUtuhBilaTanggal` -> `.cek-utuh`). Gaya di css/checker.css. Tombol "Cetak draft" -> `cekCetakDraft()`. BEBERAPA INVOICE SATU PIB/PEB: invoice jadwal = semua nomor di `dokInvoiceJadwal(s)` vs semua dokumen 380, tanggalnya per nomor (`cekBarisTanggalDokumen`); Packing List sebagai daftar vs semua dokumen 217 (`cekBarisDaftarPackingList`; invoice tanpa PL sendiri = dugaan, yang tidak ada di draft bukan MISMATCH). CIPL boleh beberapa berkas (`CEK_CIPL_MAKS`): dikelompokkan per invoice (`kelompokCipl`, dispatch.js) lalu digabung (`cekGabungCipl`: barang disambung & bernomor lanjut, total nilai / NW / GW / kemasan dijumlah), nomor & tanggal Invoice / Packing List dibandingkan per invoice dengan dokumen draft bernomor sama (`cekGantiBarisDokumenCipl`) TEMPAT MENGISI: baris jadwal yang belum diisi / berbeda (sumber Jadwal atau CIPL) diberi tombol "Isi di jadwal: <tab> › <bagian>" / "Periksa di jadwal" (`cekLetakHtml`, letaknya dari `cekLetakIsian` -> `CEK_LETAK_JADWAL`, `CEK_LETAK_TOTAL`, `CEK_PAJAK_FORM`; kolom barang lewat `KOLOM_FORM` + nomor barang) yang membuka form jadwal tepat di isiannya (`bukaIsianJadwal`, modal-fields.js); sesudah Simpan Jadwal halaman kembali ke #/cek dan diperiksa ulang. MATCH, baris INFO-saja & sumber lain tidak bertombol; tombol tidak ikut tercetak. Uji: qa/cek-letak-test.js B/L-AWB PEMBANDING di ponsel: nomor & tanggalnya tetap BERDAMPINGAN (`.cek-bl-kisi` `minmax(0, 1fr) max-content` di bawah 992px, sel rata bawah) -- dulu bertumpuk satu kolom di bawah 576px. |
| `features/cek-dokumen.js` | **2 Jan 2027 (alias kapal):** `cdBandingSarana` / `cdBandingKapal`: nama kapal & voyage di semua pemeriksaan. **2 Jan 2027:** jumlah & satuan tiap barang dicocokkan (`cdCariBarang`, `cdPasangkan`, `cdBarisUraian`, `cdBandingJumlah`; satuan dibakukan `cdSatuan`). **21 Des 2026:** JADWAL TERKAIT SEBAGAI ACUAN CADANGAN -- `cdAcuanJadwal(s, moda)` (nilai `{ v, s: "Jadwal · isian", dariJadwal }`), `cdAtau(acuan, jadwal)`, `cdNamaAcuan` ("CIPL + Jadwal"); `cdBaris` menandai `dariJadwal` & menulis catatannya bila dokumen acuannya dimuat (`ctx.namaAcuanDok`); B/L: peti kemas & segel vs jadwal (seksi KEMASAN), layanan vs Jenis Muatan; manifes: Master B/L, kapal tiba, peti kemas & segel jadwal; COO & asuransi: invoice, ETD, sarana, pelabuhan, kemasan, berat, barang, nilai jadwal. Merek kemasan / volume tanpa CIPL / B/L = Tidak Berlaku. **12 Des 2026:** baris tempat (`CD_BANDING.tempat`) yang cocok lewat pembetulan ejaan diberi catatan "Salah ketik: \"INCEHON\" dibaca sebagai INCHEON." (`salahKetik` dari `dkTempat`). Uji AWB draft + CIPL tersamar: qa/fixtures/dokumen/AWB_DRAFT.json & CIPL_AWB_DRAFT.xlsx. ATURAN CEK DOKUMEN: `cdCekAngkut` (B/L-AWB <- CIPL), `cdCekManifest` (Manifes <- B/L-AWB, CIPL pelengkap), `cdCekCoo` (COO <- B/L-AWB + CIPL, barang per urutan), `cdCekAsuransi` (polis <- B/L-AWB + CIPL; nilai = 110% invoice). Tiap baris `{ seksi, grup, kunci, label, kiri, kanan, status, catatan, angka, selisih }`, status cocok / beda / konfirmasi / kurang / na (`cdLabelStatus`). Pembanding: nama (bentuk badan usaha PT vs CO./LTD. = pihak lain; "PT A O/B B" dipecah, `cdBagiNama`), alamat (kata, JALAN = JL, salah ketik 1-2 huruf ditandai, `cdSamaAlamat`), tempat (UN/LOCODE, sekota / metro), kapal & voyage, kemasan (kode baku), HS (awalan), barang (kata khas dicari di uraian, TYRE = TIRE). Total berat memakai total tercetak CIPL. Koreksi manual `ctx.koreksi[kunci] = { kiri, kanan }` |
| `views/cek-dokumen-view.js` | MENU PEMERIKSAAN HALAMAN CEK DOKUMEN & semua pemeriksaan selain PIB/PEB. **29 Des 2026:** satu tabel `CDV_CEK` (kelompok, ikon, nama, judul, kotak yang diperiksa, acuan, aturannya) menggantikan daftar per tab; menunya `cdvMenu` (`#cekMenu`, ui/menu-kartu.js; hasil tiap pemeriksaan `cdvTandaCek`), pilihan terakhir diingat `cek.tab`; ISPM #15 & Fumigasi (`CDV_SLOT_BEBAS`: kotak yang menerima Word & Excel, dibaca `dfBaca`). Panelnya `#cekPaneDok`: kotak berkas Acuan -> Diperiksa (CIPL & B/L-AWB bersama semua pemeriksaan); berkas dikenali dari isinya (`cekJenisBerkas`), yang bukan milik kotaknya dipindah ke kotak yang benar (`cdvTerimaBerkas`, `cdvTerimaDariLain`). Dokumen berganti -> jadwal terkait dicari lagi & kotak B/L-AWB pembanding PIB/PEB terisi (`cdvDokumenBerubah`). Jadwal terkait cukup sebagai acuan (`cdvSiap`), kalimat keadaan menyebutnya (`cdvNamaJadwal`). Hasil bergaya Cek PIB/PEB: vonis + lima angka, "Perlu Ditindaklanjuti", peta bagian, saringan per status, tabel per bagian (barang COO per barang), stabilo beda (`cekBeda`; tidak untuk acuan yang berupa syarat, `syarat`), asal nilai, pensil koreksi (Enter simpan, Esc batal), Salin Temuan (`cdvTeksTemuan`), Unduh Excel (`cdvUnduhExcel`, ExcelJS). `cdvCaraKerja`: subjudul "Yang Diperiksa: … dengan …" + butir per kelompok, Catatan, Lima Hasil, Asal Nilai, Berkas Bersama. |
| `features/cek-jadwal.js` | **2 Jan 2027 (alias kapal):** tombol & kotak Tambah Alias (`cekAliasHtml`, `cekTambahAlias`). **29 Des 2026, baru (dulu di checker-view.js):** JADWAL TERKAIT SEMUA PEMERIKSAAN. `cekNomorBerkas(kotak)` & `cekNomorJadwal(s)` -> nomor per jenis (`CEK_NOMOR`: bobot, nomor yang boleh ditulis sebagian), `cekSkor`, `cekTebakJadwal(tab, ...)` (berkas pemeriksaannya sendiri dulu; berkas pemeriksaan lain memutuskan yang seri, atau dipakai bila tidak bertentangan), `cekCariJadwal()` = dipanggil tiap berkas / data jadwal berubah. Hasilnya `cekTaut.tebakan[tab]`; pilihan pengguna `cekTaut.pilihan` (`cekTautkan`, berakhir di `cekAkhiriPilihan`); yang berlaku `cekJadwalId(tab)` / `cekJadwal(tab)`. Kartunya `cekGambarJadwal` + pemilihnya (`cekDaftarPilihHtml`; saringan `cekJadwalTerbuka`). Realtime: `cekJadwalBerubah`. Jenis nomor baru = satu baris di `CEK_NOMOR` + cara membacanya di berkas & di jadwal |
| `features/cek-fumigasi.js` | **29 Des 2026, baru:** ATURAN CEK ISPM #15 & SERTIFIKAT FUMIGASI: `cdCekIspm`, `cdCekFumigasi` -> `cfCek(ctx, ispm)`, bagiannya `cfDokumen`, `cfPihak` (O/B: `cfNamaShipper`; alamat terdekat di antara acuannya: `cfAlamat`), `cfAngkut`, `cfKontainer`, `cfKemasan`, `cfPerlakuan` (standar `CF_PERLAKUAN`, `CF_DOSIS_MB`, `CF_TLV_MAKS`, `CF_HARI_AMAN`), `cfBarang`, `cfSilang` (ISPM <-> fumigasi). Barisnya dibuat `cdBaris` seperti pemeriksaan lain |
| `features/cek-cetak.js` | **2 Jan 2027 (Kawasan Berikat):** draft BC 2.3: lembar koreksinya saja. Cetak draft PIB/PEB berstabilo dari halaman Cek PIB/PEB: halaman muka, lanjutan barang & dokumen dalam tata letak PIB (BC 2.0) / PEB (BC 3.0), isian MISMATCH distabilo oranye + nomor (`ppPenanda`), Lembar Koreksi di akhir. Pemetaan baris hasil -> isian lembar: `ppSlot` (termasuk Perkiraan Tanggal Tiba PIB 11 `tglTiba`, nilai PIB 23 / PEB 38, kemasan tiap barang PIB 35 / PEB 51). Selalu berbahasa Indonesia |
| `views/hscode-view.js` | **29 Des 2026:** kolom Foto & tab Foto (isinya hs-foto.js), menu Unduh Foto; `ambilHsCodes(segar)` memakai bersama permintaan yang sedang berjalan. **24 Des 2026:** saringan tiga dropdown (`hsSaring`, `HS_SARING_NILAI`, `renderHsSaring`: pilihan & jumlahnya dihitung sekali jalan per dropdown); kotak Tambah / Ubah bertab Detail | Tarif COO (`bukaKotakHsCode`); `simpanHsCodeBaru` / `simpanUbahHsCode` mengembalikan true atau pesan galatnya; Refresh, Excel & Cetak di menu titik tiga (`#btnHsCodeLain`). Halaman HS Code (#/hscode) + `nilaiCariHs` (pencarian nama barang ATAU angka HS Code -- titik/spasi diabaikan, "84" / "8471.30" / "8471 30 20"; awalan kode didahulukan, potongan di tengah mulai 4 angka; dipakai juga tombol cari di Daftar Barang) + pencarian HS menurut nama barang yang dipakai bersama impor CIPL, HS Code otomatis di form & halaman Cek PIB/PEB (`kunciNamaHs`, `cariHsMenurutNama`, `hsDatabaseUntukBarang`): sama persis > nama database terkandung di uraian (yang terpanjang) > uraian terkandung di nama; beberapa kode setara = kandidat (+ `cari`: nama yang cocok), bukan tebakan. `hsDatabaseUntukBarang` melipat kata jamak di kedua sisi (`lipatJamakHs`: SIPES = SIPE, bukan PRESS). Kolom No (nomor urut tampilan) di depan. Kolom Lartas: lencananya cukup PI / LS / SNI, kapan wajibnya di tooltip (`chipLartasHtml`); di Tambah/Ubah tiap kode dicentang + pilihan "Selalu" (`isianLartasHs`); database tanpa kolom `lartas` -> tersimpan tanpanya & pengguna diberi tahu berkas migrasinya (`simpanHsDenganLartas`). Data dimuat dengan `select("*")` Kolom COO (`coo`: "bisa" = Applicable, "na" = N/A, kosong = belum dipilih; pilihan `isianCooHs` di Tambah/Ubah, chip `chipCooHs`; database tanpa kolom `coo` -> tersimpan tanpanya + toast berkas `migration-hs-coo.sql`). Excel & Cetak memuat modul tunda lalu memanggil hscode-print.js atas daftar yang sedang tersaring (`hsCodeTampil`). Uji: qa/hscode-coo-test.js |
| `features/hscode-lookup.js` | Tombol cari HS Code di Daftar Barang (popover `#hscodeLookupPop`, `position: fixed`) -- cari nama barang ATAU angka HS Code (`nilaiCariHs`, sama dengan halaman HS Code; kode berawalan sama di atas, sesama nilai urut kode), dan HS CODE OTOMATIS DARI NAMA BARANG: Uraian / Tipe yang diketik dicocokkan dengan Database HS Code sesaat sesudahnya (`jadwalkanHsOtomatis`, jeda 250 ms; database dimuat begitu tabel barang mulai dipakai) -- HS Code yang KOSONG atau masih otomatis terisi (`hsOtomatisBarang`; `it._hsOtomatis` = nama yang cocok, kotaknya `.hs-otomatis` berketerangan), nama yang tak lagi cocok mencabutnya, beberapa kode setara tidak ditebak (`it._hsSaran`: tombol cari `.is-saran`, pencariannya dibuka dengan nama itu). Kode yang diketik sendiri, dipilih lewat pencarian, disamakan, atau dari berkas impor tidak pernah ditimpa. Hanya kotak HS Code & tombol cari baris itu yang ditulis ulang (`tandaiHsOtomatis`) -- kursor di Uraian tidak terganggu |
| `views/detail-view.js` | **2 Jan 2027 (Kawasan Berikat):** baris Dokumen BC. **29 Des 2026:** papan ketik di kotak yang dibuka dari panel ini tidak sampai ke panelnya. **21 Des 2026:** baris No. Kontainer, No. Seal, Tipe Kontainer (kode + nama), Jenis Muatan Empty. POP-UP DETAIL PENGIRIMAN (read-only) di tengah layar -- lihat "Desain Peta Laut". Bisa dibuka untuk jadwal di buku mana pun (`kirimanDenganId`): label & kolomnya mengikuti buku jadwalnya sendiri. Kepala pop-up: pihak (sorotan oranye) + `detailSubJudul` (rute · kapal · invoice), posisi & ‹ › (`detailIsiKepala`, `openDetailView(id, arah)`: pindah dari dalam pop-up menggeser isi dari arah tombolnya). Isi: pita (buku, status, nomor SPPB/PEB, petak ETD / ETA / Est. Delivery / Dokumen) lalu kartu bagian `.dv-kartu` (Daftar Barang; Dokumen & Umum | Transportasi & Rute; Prediksi; Pabean = Incoterm & Nilai Barang, Bea & Pajak Impor, Dokumen Pelengkap; Kronologi; Biaya Kiriman). Tiap daftar = `dl.detail-kv` (`detailBaris` / `detailDaftar`, panel.css): label sebaris di kiri, nilai rata kanan yang turun UTUH ke baris sendiri bila tidak muat; satu lajur bila kartunya < 760px (tiap kartu wadah `detail-isi`), dua lajur di kartu selebar isi. Nomor dokumen + tanggalnya dalam satu nilai; Dokumen Pelengkap satu lajur. Data PIB/PEB TIDAK ditampilkan di sini (hanya No. Packing List). Daftar Barang dari satu daftar kolom (`kolomBarang`): judul `<th>` sekaligus `data-label` sel; di wadah < 880px tiap barang jadi kartu (`.detail-barang`, form.css). Progres Dokumen hanya-baca (`detailProgresDokumenHtml`) & lampiran PI / LS di daftar dokumennya; Dibutuhkan di Pabrik beserta statusnya -- EXIM & Viewer mendapat tombol Atur / Ubah (`aturTanggalPabrik`). Esc tutup, ← → pindah, Tab berputar di dalam pop-up. `segarkanDetailView()`: pop-up yang terbuka digambar ulang dari data terbaru (realtime) -- gulir & fokus tetap; jadwal yang dihapus pengguna lain menutupnya. Daftar Barang: kolom HS Code PALING KIRI lalu Nama Barang (rata kiri); di kartu panel sempit nama barang tetap judul (form.css, `order: -1`). Pil status di pita selebar tulisannya (`.dv-pita-tanda .detail-status`, tanpa ruang panah <select>). RIWAYAT PERUBAHAN: lipatan "Riwayat Perubahan" di akhir (`riwayatJadwalKerangka`), dimuat saat dibuka (`muatRiwayatJadwal` -> features/riwayat-jadwal.js), tetap terbuka saat digambar ulang untuk jadwal yang sama (`riwayatJadwalDibuka`). |
| `features/bulk-excel.js` | **26 Des 2026:** jadwal dikenali dari NO atau AJU (`groupBulkRows`); impor menulis isi berkas dulu, lalu menghapus jadwal lama (`hapusBanyakJadwal`, 100 per kiriman). Bulk export/import seluruh data lewat file Excel. Kolom DESCRIPTION berisi nama barang utuh: diimpor ke Uraian, kolom CEISA lain dikosongkan (seperti barang lama). Sheet "DATA PIB-PEB" (`barisSheetPabean` / `terapkanSheetPabean`). Tanggal ditulis sebagai tengah malam UTC dan dibaca dari angka serial -- tidak bergeser di WIB; nama berkas templatnya bertanggal lokal (`todayISO`) |
| `features/salin-baris.js` | SALIN BARIS KE SEMUA BARIS DI BAWAHNYA (modul tunda): satu entri `SALIN_DAFTAR` per daftar berinput banyak -- wadah, baris, isian, nama kolom, isian yang harus unik (`unik`), penulis sekaligus (`terap`). Ctrl/⌘+D (satu isian), Ctrl/⌘+Shift+D (seluruh baris), bilah Urungkan -- tanpa tombol di barisnya. Isian kosong tidak menimpa; baris pemisah (`batas`) menghentikan |
| `features/banding-quotation.js` | HITUNGAN BANDING QUOTATION: kelompok tagihan (`BQ_TAGIHAN`, `bqKamus`), ukuran dari teks invoice (`bqUkuranTeks`) & jadwal (`bqPetunjukUkuran`), harga satuan per moda (`bqSatuan`), kelas ukuran (`BQ_KELAS`), nilai tengah & termurah semua vendor. **23 Des 2026:** diskon dikurangkan ke tagihannya sendiri SEBELUM harga satuan dihitung (`bqKelompokBaris`), volume selalu tiga desimal (`bqVolumeRapi`, `bqUkuranTulis`). **24 Des 2026:** vendor yang dikecualikan (`bqKecuali`, `bqDikecualikan`), lama storage dari jadwal (`bqSimpanJadwal`). Aturannya di komentar kepala berkas. Uji: qa/banding-quotation-test.js |
| `features/banding-saran.js` | **26 Des 2026, baru (modul tunda):** SARAN INVOICE YANG SUDAH DIINPUT di kotak `#bqCari` Banding Quotation: 5 terbaru saat difokus, tiap kata dicocokkan ke nomor invoice / vendor / BL/AWB / tanggal / jenis transaksi (`bqSaranCari`; nomor persis paling atas), klik atau panah + Enter, yang sudah dibandingkan bertanda centang. Gaya & cara kerjanya sama dengan saran BL/AWB Pengajuan Dana (`.saran-awb`) |
| `views/banding-view.js` | HALAMAN BANDING QUOTATION (#/banding, khusus EXIM): unggah / pilih / ketik invoice, tabel semua vendor (kartu di layar sempit), sumber tiap harga, melengkapi ukuran & tipe mobil invoice lama, memilih vendor yang dibandingkan (`bqAturVendor`), unduh Excel; menunya `bqMenu` (`BQ_MENU`, ui/menu-kartu.js; `bqGambarTab`). Gaya: css/banding.css |
| `features/hitung-biaya.js` | HITUNGAN TAB HITUNG BIAYA tanpa DOM: daftar pos per arah & moda (`HB_POS`), siapa yang membayar (`HB_PEMBELI`), satuan, minimum, harga acuan (`hbAcuan`), nilai pabean (`hbNilaiPabean`) & pajaknya (`hbPajak`); semuanya lewat `hbHitung(u, sumber)`. Uji: qa/hitung-biaya-test.js |
| `views/hitung-biaya-view.js` | TAB HITUNG BIAYA (#/banding/biaya): isian kiriman, tabel biaya, kartu ringkasan, salinan & Excel berbahasa Inggris (`hbRingkas`). Gaya: css/hitung-biaya.css |
| `features/zip.js` | Pembuat ZIP tanpa kompresi bersama (`zipPotongan`, `zipCrc32`, `zipUtf8`): .docx surat bea cukai, .zip banyak surat, cadangan lampiran |
| `features/cek-duplikat.js` | **23 Des 2026: NO. INVOICE DOBEL DITOLAK** -- satu nomor hanya untuk satu jadwal per supplier (Import) / customer (Export), nama dibandingkan tanpa bentuk usaha & tanda baca (`dupKunciPihak`); juga bila House / Master B/L-AWB-nya sama walau namanya ditulis lain. Merah di bawah kotaknya saat diketik, ditahan saat Simpan (tombolnya membuka jadwal yang sudah ada, `dupBukaJadwal`) sesudah membaca jadwal terbaru langsung dari database (`dupBacaTerbaru`); Bulk Import menolak berkas yang isinya dobel (`kelompokInvoiceDobel`). Kiriman bertahap: beri pembeda, "INV-001 (Partial 2)". Yang terlanjur dobel ditandai di papan (`invoiceDobelBuku`) & bisa disaring. HOUSE B/L-AWB sama (atau Master, bila kedua jadwalnya tanpa House): ditanyakan ("Tetap Simpan" / "Periksa Lagi"). No. Aju, No. SPPB/PEB & Master ber-House boleh sama. Uji: qa/invoice-dobel-test.js |
| `features/notifikasi.js` | Lonceng notifikasi (sidebar & bilah atas ponsel; lencana jumlahnya 18px di sidebar terbuka, 14px di pojok kanan atas lonceng di rel ikon & bilah atas -- hanya menindih sudutnya, bercincin selatar rel, shell.css): jadwal yang berangkat / tiba / dikirim ke pabrik besok -- H-1 dari ETD & ETA yang berlaku dan dari Estimated Delivery jadwal Import (Delivery to Factory) -- tampil sampai hari H. Dihitung dari data jadwal; yang disimpan (localStorage per akun & perangkat) hanya status dibaca & pelacak tanggal: ETD/ETA yang diubah sesudah dinotifikasi (juga Estimated Delivery) memunculkan notifikasi ULANG di H-1 tanggal barunya. Panel (desain ulang): kepala = judul, Tandai semua dibaca, tutup, lalu ringkasan sebaris (`notifRingkasan`: "2 belum dibaca · 3 hari ini · 1 besok · 1 masa berlaku"); isi dikelompokkan per HARI (Hari ini / Besok, kepala menempel berisi tanggal & jumlah), tiap notifikasi SATU KARTU (`notifItemHtml`) yang terbaca sebagai kalimat: judul = apa yang terjadi & di mana (`notifAksi`: "Tiba di Tanjung Priok", "Berangkat dari Busan", "Diantar ke pabrik" -- nama pelabuhan lewat `pelabuhanPapan`), lalu pemasok (oranye seperti papan) + label Import/Export + "Delay N Hari", nama barang (dua + "+N lainnya"), arah lawan / angkutan / B/L (`notifMeta`), dan progres dokumen (`notifDokumen`: batang + "Dokumen 3/10 · Berikutnya: PIB"). Ikon jenis berwarna keadaan jadwal (biru sesuai jadwal, merah delay); belum dibaca = garis kiri biru + titik. Kartu masa berlaku: statusnya jadi judul ("Berakhir dalam 12 hari", merah bila sudah berakhir). Klik satu notifikasi = panel detail jadwalnya. MASA BERLAKU (`hitungNotifMasa`): SKB PPh bawaan (skb-bawaan.js) & Masterlist (`valid_until` tabel masterlists -- dibaca sekali per sesi, `notifMuatMasaBerlaku`, atau `mstDok` bila halaman Masterlist sudah dimuat). Dua tahap per dokumen: sejak 2 bulan kalender sebelum berlaku sampai (`NOTIF_MASA_BULAN`, `notifMasaMulai`: 31 Des -> 31 Okt, 30 Apr -> akhir Februari) "Berakhir dalam N hari", sesudah lewat "Sudah berakhir" (merah) sampai dokumen barunya dicatat; kunci `masa\|dok\|id\|tanggal\|tahap`, jadi SKB / masterlist baru = notifikasi baru dan catatan dibaca yang lama dibuang. Bagian "Masa berlaku" paling atas di panel; klik SKB = kotak Ubah SKB bawaan (hanya yang boleh menyunting), klik masterlist = #/masterlist |
| `auth/login-awal.js` | Layar masuk SEKETIKA. Dimuat tepat sesudah markup `#viewLogin`, sebelum skrip lain. Tanpa kunci sesi Supabase (`sb-…-auth-token`) di localStorage: layar sambutan disembunyikan, layar masuk ditampilkan dalam bahasa tersimpan (`data-en`, cara yang sama dengan `applyI18nSebaris`), username yang diingat diisi, kursor di isian kosong. Masuk sebelum aplikasi siap ditampung (`window.__masukTertunda`) lalu dijalankan `initAuth()`. Sebelumnya layar sambutan bertahan sampai ±130 skrip terbaca (2–4 detik), paling terasa sesudah Keluar yang memuat ulang halaman. Teks layar masuk karena itu memakai `data-en`, bukan kamus. **23 Des 2026:** ADA sesi yang masih berlaku ("Ingat saya" menyala): profil & jadwal diminta dari sini (`mintaDataAwal`), sebelum ±80 skrip aplikasi terbaca; dijemput `ambilLewatAwal` (config.js). Sesi hanya dikirim ke proyek Supabase penerbitnya. |
| `views/panduan-view.js` | **2 Jan 2027 (Kawasan Berikat):** keterangan peran tidak menyebut petugas Bea Cukai (`PD_KARYAWAN`), `pdTerbuka`. **28 Des 2026:** halaman baca selebar layar (`pdBentuk`, `.pd-uraian`), menu kiri di ujung halaman (`pdNyalakanMenu`). **26 Des 2026, baru (`MODUL_PANDUAN`):** HALAMAN USER MANUAL (#/panduan, #/panduan/<bab>/<bagian>): sampul & daftar isi, satu bab beserta menu kiri yang mengikuti bacaan (`pdIntaiBagian`), pencarian seluruh isi (`pdHasilHtml`), keterangan peran dari `PERAN` (`pdAksesHtml`, `pdTabelPeran`), gambar besar (`#pdBesar`), cetak satu buku A4 (`pdDokumenCetak`, `pdTataHalaman`: satu bagian tidak terpotong, nomor halaman daftar isi) |
| `features/panduan-isi.js` | Teks User Manual `[Indonesia, English]`: `PANDUAN_ISI` = bab -> bagian (teks, langkah, butir, tips, penting, tanya). Nama yang ditebalkan harus ada di layar (diuji) |
| `features/panduan-gambar.js` | Ukuran gambar & letak penanda bernomornya, DIBUAT OTOMATIS oleh qa/panduan/potret.js |
| `views/kb-view.js` | **2 Jan 2027, baru (`MODUL_KB`):** HALAMAN KAWASAN BERIKAT (#/kb): kerangka & menunya (`KB_TAB`, `kbTabMenu`; ui/menu-kartu.js), Kesiapan (saklar, data perusahaan, daftar kesiapan, yang berubah) & Koneksi CEISA (cara kirim, pencocokan contoh, kode jembatan, uji sambungan). Gaya: css/kawasan-berikat.css |
| `views/kb-dokumen-view.js` | **2 Jan 2027, baru (`MODUL_KB`):** DOKUMEN BC: daftar, formulir sembilan bagian bergaya CEISA, kelengkapan yang menuju kotaknya, status & jalur, kirim / cek status, ambil dari Excel portal, `kbKeJadwal` |
| `views/kb-inventory-view.js` | **2 Jan 2027, baru (`MODUL_KB`):** IT INVENTORY: Laporan, Mutasi (Belum Dicatat, Catat, Batalkan), Barang, Konversi, Riwayat. Jawaban yang terlambat tidak menimpa yang baru (`kbMuatSub`) |
| `features/kb-aturan.js` | **2 Jan 2027, baru (`MODUL_KB`):** SEMUA YANG BERASAL DARI PERATURAN, dalam tabel: isian & pilihan tiap dokumen, pihak, perlakuan pungutan, jenis mutasi, tujuh laporan & kolomnya, daftar kesiapan |
| `features/kb-data.js` | **2 Jan 2027, baru (`MODUL_KB`):** pintu ke tabel `kb_`: `kbData` (salinan di memori), muat / simpan / batalkan, realtime (`realtimeTambah`), `kbGalat` (pesan untuk pengguna, termasuk tabel yang belum dipasang) |
| `features/kb-dokumen.js` | **2 Jan 2027, baru (`MODUL_KB`):** isi dokumen BC tanpa DOM: `kbIsiAwal`, `kbIsiDariJadwal`, `kbHitung`, `kbPeriksa`, `kbAlokasiBahan` (FIFO) |
| `features/kb-ceisa.js` | **2 Jan 2027, baru (`MODUL_KB`):** berkas & sambungan CEISA 4.0: satu susunan `KB_LEMBAR` untuk Excel (`kbWorkbookCeisa`), JSON (`kbJsonCeisa`) & pembacanya (`kbDariExcel`), pencocokan contoh portal (`kbCocokkanContoh`), panggilan jembatan & jawaban statusnya |
| `features/kb-inventory.js` | **2 Jan 2027, baru (`MODUL_KB`):** hitungan IT Inventory tanpa DOM: `kbBelumDicatat`, `kbBarisDokumen`, `kbBarisProduksi`, `kbLaporan`, `kbBacaDaftarExcel` |
| `../supabase/functions/ceisa/index.ts` | **2 Jan 2027, baru:** JEMBATAN HOST TO HOST (Supabase Edge Function, Deno): masuk ke Open API CEISA 4.0, kirim & cek status. Cara memasang di kepala berkasnya. Uji: qa/ceisa-jembatan-test.js |
| `auth/session.js` | **2 Jan 2027 (Kawasan Berikat):** role `beacukai`, `rumahPeran()`. **1 Jan 2027:** Finance membuka HS Code. **26 Des 2026:** `HALAMAN_SEMUA_PERAN` (User Manual). Sesi login & hak akses. Tabel `PERAN` (exim, marketing, finance, viewer): nama tampil, boleh mengubah atau tidak, dan halaman yang boleh dibuka — router, navbar, palet perintah, pintasan N (jadwal baru: hanya bila form boleh dibuka; baris N di kaki halaman ikut `body.tutup-form`), dan halaman Akun membaca dari sini. Peran baru = satu baris di tabel itu + nilainya di database (contoh: migration-role-finance.sql). `tandaiBayar` / `bolehTandaiBayar()` = hak ubah di luar EXIM: Finance menandai Pengajuan Dana Paid / Unpaid (selebihnya `canEdit()` tetap false); `aturTanggalPabrik` / `bolehAturTanggalPabrik()` = Viewer (orang produksi) mengatur Tanggal Dibutuhkan di Pabrik jadwal Import dari panel Detail (`set_needed_date`, migration-tanggal-pabrik-viewer.sql) Masuk dibuat ringkas: alamat email username yang diingat ("Ingat saya") dipakai langsung tanpa RPC `email_for_login` (`exim.remember.email`; ditolak -> tanya server sekali & ulang bila alamatnya berganti), dan jadwal diminta BERSAMAAN dengan profil (`mulaiAmbilShipments`). PURCHASING & ENGINEERING (`poPr`): lihat saja Ringkasan, Jadwal, HS Code, Masterlist; di Nomor Dokumen HANYA tab PR & PO, dan di sana membuat & mengubah PR / PO (`bolehPoPr`, `hanyaPoPr` -> `body.hanya-popr`; isian panel PR & PO tidak dikunci `lockInputs`). Database: migration-po-pr.sql. PPIC (`pr`, 19 Des 2026): seperti Viewer (+ Tanggal Dibutuhkan di Pabrik), di Nomor Dokumen hanya tab PR & PO -- membuat & mengubah PR (`bolehPr`), PO dilihat saja; database: migration-ppic-pr.sql. Layar pembuka BERTAHAN sesudah masuk bila halaman yang dibuka masih menunggu modul tunda (`halamanMenungguModul`: #/docnum, #/cek, ... dibuka langsung / dimuat ulang) -- dulu kerangka kosong dengan footer di tengah layar lalu melompat; footer kini ditampilkan `showPage` bersama halamannya. NAMA PERAN: `exim` tampil "Exim" (pemilih peran, Hak Tiap Peran, chip pengguna, hitungan & pesan hak akses) -- "EXIM" tetap untuk nama departemen & merek. WARNA PERAN: avatar chip pengguna (`#userChipAvatar.is-<peran>`) memakai aturan yang SAMA dengan avatar daftar Akun & pil Hak Tiap Peran (css/auth.css "WARNA PERAN": satu blok per peran; Viewer `--peran-abu`, di mode gelap `--n-200`; Nonaktif garis tepi saja). Daftar Akun (views/accounts-view.js `urutkanAkun`): dikelompokkan per peran -- hak paling luas di atas, urutan yang sama dengan Hak Tiap Peran (Exim, Engineering, Purchasing, Marketing, Finance, Viewer, Nonaktif) -- lalu abjad nama (nama kosong: username / email), juga saat mencari. |
| `views/masterlist-view.js` | Halaman Masterlist (#/masterlist): kuota fasilitas per baris barang & realisasinya per PIB. DAFTAR RINGKAS + KOTAK RINCIAN: tiap baris (per baris / per PIB) hanya yang perlu terlihat sekilas -- nomor, barang, kuota, terpakai, sisa -- dan tombol mata (atau klik barisnya) membuka kotak rincian `#mstDetailModal` (`mstBukaDetail`, `mstGambarDetail`; kunci "b:<id>" / "p:<PIB>" di `mstKeadaan.detail`): HS Code, spesifikasi, lini, nilai USD, realisasi & dokumennya; isinya dirakit ulang dari data hidup setiap halaman digambar ulang dan menutup sendiri kalau yang dibukanya sudah tidak ada. Satu penangan klik untuk halaman & kotak itu (`mstTanganiKlik`). Tata letak menurut lebar panelnya (container query `mst-daftar` / `mst-rinci`): panel < 820px = kartu. DOKUMEN TIAP PIB -- PI, LS, SKB PPh, SKB PPN, Masterlist 912 -- dari jadwal import yang nomor ajunya cocok (`mstDokumenJadwal`, barang jadwal dipasangkan dengan baris masterlist lewat uraiannya), atau diatur sendiri per PIB ("Atur dokumen", `mstAturDokumen`); ikut di unduhan Excel ("nomor (dd-mm-yyyy)", PI dengan " ITEM n"). Terpakai & sisa selalu DIHITUNG dari catatan realisasi; panel "Kuota yang masih tersedia" per jenis mesin, masa berlaku dokumen, jadwal import berfasilitas Masterlist yang belum dicatat, daftar per baris / per PIB, unduh Excel dalam susunan berkas aslinya, mulai kolom A, dengan HS CODE di samping DESCRIPTION (+ lembar "REALISASI PER PIB": nomor aju berpasangan dengan tanggalnya, juga ber-HS CODE). HS Code per baris (`hs_code`, isian di samping Uraian barang di Tambah/Ubah baris, dibatasi 8 angka lewat `batasiHsCode`): tampil di rincian baris & ikut dicari, ikut di unduhan Excel, TIDAK di cetakan stock opname. Satu realisasi bisa memuat BEBERAPA PIB (mesin dikirim bertahap; kuota dihitung sekali), masing-masing bernomor aju + tanggal sendiri -- kolom `pibs`; PIB kiriman berikutnya ditambahkan ke realisasi yang ada ("kiriman lanjutan" / tombol + PIB), dan tanggal satu PIB diatur sekali untuk semua catatannya dari susunan Per PIB. Tanggal PIB yang belum tercatat di realisasi lain diisi dari nomor ajunya (`mstTanggalDariAju`; ekor aju -> jadwal yang cocok), tetap bisa diubah. NILAI (USD) dilacak seperti unit: nilai masterlist per baris (`value_quota`) & nilai invoice per realisasi (`invoice_value`); terpakai & sisa nilai dihitung, baris yang nilainya lebih / unit habis tapi nilai belum sama / realisasi belum bernilai ditandai (saringan "Nilai perlu dicek"). Kolom dari migrasi lanjutan dibaca & ditulis lewat `mstBacaKolom` / `mstKirim`, jadi halaman tetap jalan sebelum migrasinya dijalankan. Tanpa satu baris pun, Unduh Excel & Cetak nonaktif (`mstSegarkanTombolEkspor`; Excel juga selama berkasnya dibuat). Tabel `masterlists`, `masterlist_items`, `masterlist_usages` (migration-masterlist.sql, lalu migration-masterlist-pib-parsial.sql, migration-masterlist-nilai.sql & migration-masterlist-hs-code.sql) PANEL DOKUMEN MASTERLIST (`mstGambarDokumen`): kisi DUA kolom di semua lebar -- Nama & No. SK, Tanggal SK & Berlaku sampai; ponsel `fit-content(45%) 1fr` (masterlist.css). Cap masa berlaku SEBARIS dengan tanggal berlakunya (`.mst-dok-berlaku`, flex), bukan dengan judulnya; kolom < 260px (`@container mst-berlaku`) memakai kalimat pendek `data-ringkas` ("376 More Days"; `mstMasa().ringkas`, kalimat lengkap tetap dibacakan), turun ke bawah tanggal hanya bila itu pun tidak muat. |
| `features/masterlist-print.js` | Cetak lembar STOCK OPNAME masterlist (A4 landscape): baris yang tersaring di layar, per lini proses, kolom sama dengan Excel unduhan kecuali HS CODE (hanya di Excel) + PIB DATE, ACTUAL QTY & REMARKS kosong untuk diisi tangan; total per satuan & kotak tanda tangan di halaman terakhir. Margin @page nol (tanpa kop/kaki peramban), jadi halaman dipecah sendiri: tinggi baris diukur di bingkai kotak cetak (`siapkan`, A4 mendatar) lalu dibagi `mstBagiHalaman()` (murni, teruji) -- tiap lembar berkepala tabel, "Halaman x dari y" & paraf |
| `features/hscode-print.js` | Cetak & Excel HS CODE (modul tunda, sesudah masterlist-print.js) atas daftar yang tersaring & terurut di halaman HS Code. Cetak: A4 tegak bergaya lembar masterlist (kop, kolom NO / NAMA BARANG / HS CODE / TARIF BM / COO / LARTAS / CATATAN = 190 mm, `HSC_KOLOM`; seluruhnya berbahasa Inggris & rata tengah sejak 23 Des 2026; halaman dipecah dengan pengukuran, `mstBagiHalaman`) lewat `bukaModalCetak`. Saringan yang aktif disebut di kepala lembar (`hscSaringTeks`). Excel: `unduhExcelHsCode` -> `hscWorkbook` (lembar HS CODE & COO TARIFF; HS Code teks `@`, TARIF BM (%) angka, saringan & baris judul beku), nama berkas "HS CODE DDI <tanggal>.xlsx" (`namaBerkasDdi`, ui/dom.js) |
| `features/surat-jalan-lokal-print.js` | **2 Jan 2027:** kolom NO, DESCRIPTION, QTY ("1 SET"), PACKAGES (& VEHICLE NO bila mobilnya dibagi); rapat bertingkat lalu dibagi per lembar (`sjlPasKertas`). **21 Des 2026:** SURAT JALAN LOKAL (Delivery Order lokal, A4): baris tabel = banyak barang, Total (`tfoot` sebagai row group) tepat di bawah barang terakhir, tanggal + tanda tangan di dasar halaman (`.l-lentur`), margin 18 / 18 / 25 mm seperti PO (`SJL_MARGIN`, `.halaman` thead/tfoot berulang), stempel 24 mm di Delivered by bila `doStempel` = "ya" (`sjlStempelHtml`, `SJL_STEMPEL_MM`, `SJL_RUANG_TTD_MM`); hanya warna #000 #d9d9d9 #e36c0a #fbd5b5. Uji: qa/dom-test.js "Surat Jalan Lokal" |
| `features/surat-jalan-lembar.js` | **2 Jan 2027, baru (modul tunda):** SURAT JALAN LEBIH DARI SELEMBAR: `sjBagiLembar(akar, {...})` membagi tabelnya ke beberapa lembar sendiri (`sjPotongLembar`: dipotong di pergantian mobil, lalu kemasan), sel mobil membentang per lembar, kepala lembar lanjutan & baris "Bersambung" (`sjLembarCss`). Dipakai kedua cetakan. Uji: qa/do-muatan-test.js |
| `features/surat-jalan-print.js` | **2 Jan 2027:** kolom Packages; baris Total menyebut jumlah mobilnya (`.sj-total-mobil`); `sjQty(it)` = "1 SET" (dipakai kedua cetakan); lebih dari selembar -> surat-jalan-lembar.js. **30 Des 2026:** mobil di samping barang yang dibawanya (`sjSelMuatan`). Cetak SURAT JALAN EXPORT (A4, di kotak cetak aplikasi `ui/cetak-modal.js`) + KOP SURAT BERSAMA. `kopSuratHtml()` / `kopSuratCss()` = satu-satunya kop berlogo: logo DDI 22 mm, nama perusahaan 20pt (huruf Times dipatok di kop), alamat Pusat/Cabang 9,5pt, garis kop tebal-tipis -- dipakai Form Pengajuan Dana (`fund-request-print.js`), Surat BC (`surat-bc.js`) dan Surat Jalan Export, jadi ketiganya sama persis (`SJ_LOGO`, `SJ_PERUSAHAAN` juga dipakai CIPL, masterlist, Surat Jalan Lokal). Tata letak tanpa bingkai luar: kop -> judul -> blok penerima (KEPADA / nama / garis / ALAMAT PENERIMA / alamat, kapital) di samping Nomor / Tanggal / Ref -> tabel barang (No, Nama, Quantity, Packages -- satu sel per box, `sjKelompokBox` -- dan Nopol: satu kotak per mobil dibagi rata setinggi baris barang, `sjSelNopol`) -> Total per satuan -> empat kotak tanda tangan. Huruf isi 10pt (judul 16pt, nama penerima 12pt). Garis lewat SATU variabel `--sj-line`; tabel barang memakai konvensi bawah+kiri (tiap baris menutup dirinya sendiri) dan tepi kanannya digambar kolom Nopol. MEMENUHI A4: `sjIsiKertas()` melebarkan ruang kosong tabel sampai tanda tangan jatuh di dasar kertas; sebelumnya `sjPasKertas()` merapatkan tabel BERTINGKAT (`SJ_TINGKAT_RAPAT`: 9pt / 8,5pt / 8pt) bila daftar barang tidak muat satu lembar (huruf normal sekitar 16 baris; tingkat 1-3 sekitar 21, 26, 31); yang tetap tidak muat dibagi per lembar (`sjBagiLembar`; Total & tanda tangan di lembar terakhir, tidak sendirian). Kop, judul & blok penerima tidak ikut dirapatkan SATU SURAT JALAN PER SOPIR: dua mobil atau lebih (`sjDaftarMobil(payload)` > 1) -> `cetakSuratJalan` membuka kotak cetak dengan `varian` per sopir -- "Sopir 1 | Sopir 2" (penggeser seperti PO | PR), tiga ke atas penomoran ‹ 1 2 3 › (cetak-modal.js); tiap varian `buildSuratJalanHtml(row, shipment, ke)` = lembar yang SAMA (semua barang, semua nopol di kolom Nopol -- kotaknya dibagi rata seperti biasa), hanya "Diterima oleh" = sopir itu; "Dikirim oleh" = PPIC (`sentBy`); judul berkas "Surat Jalan <nomor> <sopir>". Satu mobil: tanpa pilihan, seperti sebelumnya. `siapkan` (pengisi kertas) dipakai cetakan tunggal & tiap varian. |
| `features/surat-bc.js` | **18 Des 2026:** cetak `@page { margin: 0 }` (tanpa kepala/kaki peramban) dengan tepi dari tabel lembar (`.tepi-atas` 15 mm + kop + `.jarak-kop` 8 mm di tiap halaman, `.tepi-bawah` 25 mm). Jenis ke-6 `SURAT_BC_TEMP_EKSPOR` "Permohonan Temporary Export": satu pengajuan = Permohonan (`suratBlokTeMohon`), Surat Kuasa PPJK (`suratBlokTeKuasa`, dua tanda tangan) & Surat Pernyataan (`suratBlokTePernyataan`, blok `tabel`); data dari jadwal EXPORT tertaut AWB (`suratDataDariJadwalEkspor`, `suratIsiDariJadwalEkspor`), barang `suratTempBarang` (#suratTempBody), bawaan `SURAT_TE_BAWAAN`; PPJK bawaan PANCA ANDRI LOGISTIK. Blok baru `tabel {kolom, baris}`, `p.jarak`, `daftar.rata`, kolom tanda tangan `pt` (tebal). Semua tanda tangan tunggal di kanan. SURAT UNTUK BEA CUKAI (tab Surat, halaman No. Dokumen; Des 2026). LIMA JENIS di kelompok "Surat Bea Cukai" (nilai tersimpan berbahasa Inggris, nama tampil `SURAT_BC_NAMA`): Surat Kuasa Pengajuan Pemberitahuan Pabean (`SURAT_BC_KUASA`; bawaannya DISERTAI Surat Pernyataan Keabsahan Invoice di halaman berikutnya -- `sertaKeabsahan`, "tidak" = Surat Kuasa saja -- dan, untuk kiriman CIF / CIP, Surat Pernyataan Nilai Asuransi -- `sertaAsuransi` "ya", terisi dari incoterm jadwal lewat `pakaiAsuransi`), Pernyataan Keabsahan Invoice sendiri, Pernyataan Nilai Asuransi sendiri (`SURAT_BC_ASURANSI`; Nilai Asuransi = 0,5% Nilai CFR, `suratHitungAsuransi` / `suratUraiNilai`, dihitung ulang selama tidak diketik sendiri -- `suratSegarkanAsuransi`, `data-otomatis`; Tanggal PIB = tahap PIB terdaftar, selain itu tanggal di nomor aju, `suratTanggalPibJadwal`; bagiannya bersyarat dua -- jenisnya, atau Surat Kuasa yang menyertakannya -- `suratSelaraskanAsuransi`, dipanggil di ujung `syncDocNumConditional`), Surat Keterangan Fungsi Barang (tabel Nama & Fungsi Barang + LAMPIRAN FOTO bernomor 2.1, 2.2, ...) dan Surat Pernyataan Tanpa Bukti Bayar. Isi tiga surat pertama + Fungsi Barang mengikuti berkas contoh pengguna (salah ketik dibetulkan). DARI JADWAL IMPOR DITAUTKAN (seperti Invoice): kotak "Jadwal Impor" (`#dnSuratShipmentSearch` + `#dnSuratShipmentPick`, mode import di saran-jadwal.js) mengisi MAWB/HAWB/MBL/HBL + tanggal, daftar invoice (nomor + tanggal, bisa ditambah / dikurangi), nilai bervaluta, koli / berat KGS, POL/POD (IATA udara, UN/LOCODE laut), angkut & tanggal, negara asal, kantor bea cukai, shipper, PPJK (`suratDataDariJadwal`, `suratIsiDariJadwal`); ketikan pengguna dipertahankan (`suratIsianOtomatis`), "Ambil Ulang dari Jadwal" (tombol di judul bagian) menimpa semuanya tanpa membuang fungsi barang yang sudah diketik; Nomor Aju yang diketik / ditempel menautkan jadwal ber-aju sama (`suratTautkanDariAju`). DAFTAR PPJK tersimpan di `report_settings` (`surat-ppjk`, realtime) -- PPJK Surat Kuasa yang terbit diingat. Perusahaan penanda tangan (nama, NPWP, NIB, alamat) dilipat berisi bawaan PT DDI. Penanda tangan bawaan per jenis (`SURAT_BC_BAWAAN`; arsip "Shin Nara" tercetak "SHIN NA RA", `suratNamaPenanda`). ISI CETAK & WORD DARI BLOK YANG SAMA (`suratBlokSurat` -> `suratBcHtml` / surat-bc-word.js). TATA LETAK FORMAL (`SURAT_TEPI`): A4, tepi kiri 30 / kanan 25 / bawah 25 mm, kop bersama (kopSuratHtml) 15 mm dari tepi atas di TIAP halaman kertas (thead), isi ±2 baris di bawah garis kop, jarak baris 1,25 (= 1,1 spasi Word); Surat Kuasa & Keabsahan 11pt. TANDA TANGAN: blok selebar baris terlebarnya MENEMPEL KE TEPI KANAN (kota & tanggal berakhir sejajar paragraf di atasnya), semua barisnya RATA KIRI satu garis -- kota & tanggal, salam penutup, nama, jabatan; ruang di atas nama 32 mm untuk meterai tempel 10.000 (21 x 28,95 mm) + tanda tangan (`SURAT_RUANG_METERAI`); Surat Kuasa dua kolom (Penerima Kuasa kiri, Yang memberi kuasa kanan, nama sebaris); paragraf penutup + tanda tangan tidak terpisah halaman (`.ttd-ikat`) -- tidak muat = pindah bersama ke halaman berikutnya. Cetak: `cetakSuratBc(rowId, rowLangsung)` / `suratBukaCetak(rows, opsi)` (beberapa surat satu kotak cetak, tiap surat di lembar baru); pratinjau form `suratPratinjauForm`. Ringkasan riwayat `suratRingkasRiwayat`; surat lama (foto base64 per barang, AWB / invoice teks) tetap tercetak (`suratLihat`, `suratLampiranPayload`). Uji: qa/surat-bc-test.js |
| `features/foto.js` | **29 Des 2026, baru (modul tunda):** DASAR FOTO BERSAMA: `fotoMuat` (berkas -> gambar, paling besar 25 MB; HEIC yang tidak terbaca ditolak dengan petunjuk), `fotoKanvas` (diperkecil, beralas putih), `fotoJpeg`; tautan bertanda tangan sekaligus banyak & diingat (`fotoTautan`, `fotoTautanSiap`), pengisi `<img data-foto-path>` dengan cadangan & tanda gagal (`fotoIsiGambar`); unduh satu / ZIP (`fotoUnduh`, `fotoUnduhZip`); penampil selayar penuh `fotoLihat({ judul, ket, daftar, mulai, zip, ubah })` (`#fotoLayar`, dibuat saat pertama dibuka) |
| `features/hs-foto.js` | **1 Jan 2027:** semua peran mengunggah (`hsFotoUbah`, `hsFotoPengunggah`, `hsFotoBolehLepas`). **29 Des 2026, baru (modul tunda):** FOTO BARANG DATABASE HS CODE di bucket `lampiran-jadwal`, pemiliknya disebut nama berkasnya: `hsFotoMuat` (semua foto sekali minta -> `hsFotoPeta`), sel tabel (`hsFotoIsiSel`), tab Foto kotak Tambah / Ubah (`hsFotoPengelola`: pilih, kamera, seret, Ctrl+V; paling banyak 10), simpan (`hsFotoSimpan`), hapus (`hsFotoHapusMilik`), menu Unduh Foto (`hsFotoUnduhTampil`), cadangan (`hsFotoBerkas`). Uji: qa/hs-foto-test.js |
| `features/surat-bc-foto.js` | FOTO LAMPIRAN SURAT DI STORAGE, BUKAN DATABASE (Des 2026): foto diperkecil di peramban (sisi terpanjang 1280 px, JPEG 0,8 -- `suratPerkecilFoto`, HEIC ditolak dengan petunjuk), disimpan di bucket privat `lampiran-jadwal` folder `surat-foto/YYYY/MM/` SAAT NOMOR TERBIT / PERUBAHAN DISIMPAN (`suratUnggahFotoPayload`: berurutan, satu gagal = yang sudah terunggah dihapus lagi); payload hanya menyimpan rujukan { path, nama, ukuran, tipe, at, by }. Foto yang dilepas saat menyimpan perubahan dan foto surat yang dihapus ikut dihapus (`suratHapusFotoLepas`, `suratHapusFotoRow`). Cetak & Word mengambil fotonya sekali untuk semua surat (`suratFotoSiapkan`, 4 sekaligus, tersimpan sementara `SURAT_FOTO_INGAT`); memperkecil & menampilkannya lewat foto.js. Foto ikut Cadangan Lampiran (cadangan-lampiran.js) |
| `features/surat-bc-word.js` | **18 Des 2026:** blok `tabel` (bergaris, kepala, kolom tengah), `p.jarak`, `daftar.rata`, `pt` di kolom tanda tangan; surat yang diawali daftar & butuh halaman baru diberi paragraf pemisah 1 pt tepat (Temporary Export gabungan tidak melar). UNDUH WORD (.docx) surat bea cukai, ditulis sendiri (WordprocessingML + ZIP `wordZip`): kop di KEPALA HALAMAN (header1.xml -- berulang tiap halaman), tepi `WORD_TEPI` = cetakan (kiri 30, kanan 25, bawah 25 mm, kepala 15 mm, isi mulai 48 mm), Times New Roman 12pt (Surat Kuasa & Keabsahan 11pt), tiap surat berikutnya mulai di halaman baru (`<w:pageBreakBefore/>`), foto 2 per baris. TANDA TANGAN rata kiri menempel ke tepi kanan: Word tidak punya "selebar isinya", jadi lebar baris terlebarnya dihitung dari metrik Times New Roman (`WORD_LEBAR_HURUF` = Liberation Serif, sama persis; `wordLebarTeksMm`, `wordLebarTtd`) -> indentasi = lebar isi - baris terlebar; nama berjarak 32 mm; penutup & tanda tangan "keep with next". `suratBcDocx(row, peta)`, `suratBcDocxBanyak(rows, peta, judul)`, `unduhSuratWord(rowId, rowLangsung)` |
| `features/surat-bc-unduh.js` | **18 Des 2026:** kotak centang `.dn-centang` (kepala & baris; surat non-BC bercentang mati bertooltip), bilah pilihan `.dn-pilih-bar` (angka di pil navy, Cetak / Unduh Word / lepas pilihan ikon). PILIH BANYAK SURAT, CETAK & UNDUH SEKALIGUS (riwayat tab Surat): kolom centang hanya untuk surat bea cukai (`suratPilihSelHtml`, pilih semua di kepala), bilah "N surat dipilih" (`#dnSuratPilihBar`) -- CETAK (satu kotak cetak, tiap surat di lembar baru, urut tanggal lalu nomor: `suratCetakPilihan`), UNDUH WORD (satu surat = .docx; lebih: satu .docx per surat dalam .zip, atau digabung satu .docx -- `suratUnduhPilihan`, `suratBuatUnduhan`), Batal Pilih; pilihan bertahan antarhalaman riwayat, dilepas saat pindah jenis dokumen (`suratPilihLepas`). SESUDAH TERBIT: kotak "Nomor berhasil diterbitkan" surat bea cukai punya tombol Cetak & Word (`#dnSuratHasilAksi`, `suratTawarkanCetak` dipanggil submitDocNumRequest) -- surat baru langsung dicetak tanpa dicari di riwayat |
| `features/fund-docno.js` | Aturan "Doc No" di Form Pengajuan Dana: kotak Doc No ada & tersimpan untuk SEMUA vendor (termasuk PRIME & WIDE; bisa dicari di riwayat, tampil di Detail), yang diatur hanya CETAKANNYA -- daftar vendor yang Doc No-nya TIDAK dicetak (bawaan PRIME & WIDE), diatur dari kotak Aturan Doc No di halaman Nomor Dokumen. Daftar yang sama menentukan penanda tangan keempat (CFO). Tersimpan di `report_settings`; `fundPakaiDocNo()` ("vendor ini mencetak Doc No") dipakai cetakan dan isian CFO di form, `fundSelaraskanDocNo()` mengganti keterangan di bawah kotak Doc No DOC NO BAWAAN, POLANYA BISA DIATUR: bawaan kode `Distribution-{YYMM}-0000` (`FUND_DOCNO_POLA_BAWAAN`; dulu `EI-{YYMM}-0000`, tetap dikenali lewat `FUND_DOCNO_POLA_TERDAHULU`), diganti dari baris "Doc No bawaan" di kotak Aturan Doc No (`#fundDocNoPolaNilai` = contoh bulan berjalan, tombol Ubah -> `fundDocNoPolaBukaUbah`: showPrompt berpratinjau bulan ini & bulan depan, khusus EXIM). Tersimpan di `report_settings` kunci `fund-doc-no-bawaan` = `{ pola, lama }` (`fundDocNoPolaSimpan`; pola yang diganti masuk riwayat `lama`, maks. 10) dengan salinan peramban `exim.fundDocNoBawaan`; dimuat bersama daftar vendor (`fundDocNoMuat` -> `fundDocNoPolaMuat`, realtime per kuncinya). Kode `{YYMM}`, `{YYYYMM}`, `{YYYY}`, `{YY}`, `{MM}`; Doc No bulan ini yang diketik apa adanya ("Distribution-2611-0000") dibaca sebagai pola (`fundDocNoPolaDariContoh`); pola kosong = form baru tanpa Doc No; pola harus memuat huruf/tanda selain angka & kode (`fundDocNoPolaPeriksa`). Diisikan `fundIsiDocNoBawaan` ke form BARU (resetDocNumForm & saat aplikasi dibuka), diperbarui ke bulan berjalan & pola terbaru selama masih bawaan (syncDocNumConditional, `fundDocNoPolaTerapkan`), TIDAK diberikan ke pengajuan yang dibuka untuk diubah (panel di #dnEditBadan / dnEditingId); kotak yang dikosongkan / diketik sendiri tidak diisi lagi; klik memilih angka di ujung pola ("0000"; pola tanpa angka di ujung -> kursor di ujung); keterangannya di tanda tanya labelnya; bawaan yang belum diganti TIDAK tersimpan & tidak tercetak (`fundDocNoTanpaBawaan` di readDocNumForm -- isian menurut pola yang berlaku, riwayatnya, bawaan kode, atau EI lama, untuk bulan mana pun: `fundDocNoPolaIsian`). |
| `features/fund-vendor.js` | Dropdown "Dibayarkan Kepada" (vendor) di Pengajuan Dana: daftar tersimpan di `report_settings` (kunci `fund-vendor`) + vendor pengajuan lama, tanpa kembar; "+ Tambah vendor baru…" menyimpan ke daftar. Gambar daftar, pilihan tambah, rapikan & kunci nama lewat `ui/pilihan-tambah.js` (sama dengan dropdown Customer Permintaan Nomor Invoice); `fundVendorPastikan(nama, el)` menambah pilihan bila belum ada |
| `features/fund-vendor-aturan.js` | Aturan per VENDOR di Pengajuan Dana (tabel `FUND_VENDOR_ATURAN`, dicocokkan per kata utuh seperti Aturan Doc No: "PRIME" mengenai "PT PRIME FREIGHT INDONESIA", "WIDE" mengenai "PT. WIDE LOGISTICS", bukan "WORLDWIDE"): `ppnDesimal` (PRIME: PPN per baris 2 desimal; selain itu rupiah penuh -- `fundVendorPpnDesimal`) dan `noInvoice` (WIDE: No. Invoice BAWAAN `IN-WL<TTBB>-00000`, TTBB = tahun-bulan dari Tanggal Invoice -- `fundNoInvoiceBawaan`; bulan diambil dari hari ini bila tanggal belum diisi). Bawaan terisi hanya selagi kotak kosong atau masih berisi bawaan sebelumnya (`dataset.autoFill`, pola fund-rincian.js), mengikuti vendor & tanggal, tidak menimpa ketikan, tidak terisi saat membuka pengajuan tersimpan; Keterangan di bawah kotak tampil selama isinya masih bawaan (hilang begitu nomor diketik). Simpan DITOLAK selama masih berisi bawaan (00000 harus diganti nomor urut di invoice). Dimuat SEBELUM fund-lines.js (yang menghitung saat dimuat) |
| `features/fund-invoice-sama.js` | Kotak "Aturan No. Invoice" (khusus EXIM): daftar vendor yang No. Invoice-nya boleh sama (bawaan JNE), tersimpan di `report_settings` dan dibaca juga oleh pemicu database -- lihat "Pengecualian No. Invoice" di atas. `fundInvoiceBolehSama(payee)` dipakai tanda langsung & pemeriksaan Simpan |
| `features/fund-lines.js` | **1-2 Jan 2027:** ukuran menurut moda: CW / CBM, Storage selalu di Import (`fundUkuranTampil`, `fundSelaraskanUkuran`, `fundBawaUkuran`). **24 Des 2026:** Tipe Mobil hanya di baris Rincian Biaya (`fundMobilBaris`). **23 Des 2026:** Freight + Trucking: Description terisi "Transportation Cost (<Tipe Mobil>)" (`fundIsiUraianMobil`, `fundUraianOtomatis`); ketikan sendiri tidak ditimpa, baris yang isinya cuma teks otomatis tidak tersimpan (`fundBarisBerisi`). **18 Des 2026:** `fundSelaraskanIsianAwb`: Trucking -> label isian BL/AWB "DO" (petunjuk DO / Surat Jalan), selainnya "BL/AWB". Rincian biaya Pengajuan Dana: kotak nilai bergaya ketik aplikasi -- koma ribuan, titik desimal (`formatRupiahKetik`, `formatNilai`; tempelan gaya Indonesia "59.883.994,65" dikenali) -- dan menerima rumus ("=1,000+500", `hitungRumus` / `adalahRumus` / `formatRumusKetik` -- pengurai bersama di ui/number-input.js, dipakai juga Unit Price, Neto & Bruto tabel barang). Nilai di larik & payload berupa ANGKA (`nilaiKotakDana`, `fundBarisDariSimpanan`); teks di payload = pengajuan lama gaya Indonesia, dibaca `parseRupiah`. Di layar (form, riwayat, panel Detail, Summary) DAN di surat cetak: "Rp. 1,234,567.89" (`formatNilai`, `frNilai`). PPN/PPh, diskon, dan pembagian per BL/AWB (`fundBagiPerAwb`) supaya satu invoice beberapa AWB terhitung per kiriman. PEMBULATAN (cara akunting): PPN PER BARIS menurut VENDOR (`fundPpnSen(mata, payee)`; tabel aturannya di `features/fund-vendor-aturan.js`) -- hanya PRIME yang 2 desimal, vendor lain (WIDE dsb.) rupiah penuh per baris, terdekat dan setengahnya naik menjauhi nol; mata uang selain rupiah selalu sen. `fundLinePpnNilai(nilai, baris, perSen)` bekerja dengan bilangan bulat (tarif per-10.000: 1,1% = 110), bukan pecahan biner. TOTAL PPN (rupiah) dibulatkan KE ATAS ke rupiah penuh (`fundNaikRupiah`: 8,758,011.35 -> 8,758,012; USD tetap bersen). PPH 23 yang tertulis dibulatkan biasa ke rupiah penuh (2% x 9,077,683 = 181,553.66 -> 181,554, seperti invoice). TOTAL (rupiah) TIDAK dijumlah dari angka-angka bulat itu: dihitung TEPAT -- Total Nilai + PPN baris + PPH 23 apa adanya, dalam 1/10.000 rupiah (bilangan bulat) -- lalu dibulatkan KE ATAS SEKALI (10,518,322 + 99,855 - 181,553.66 = 10,436,623.34 -> 10,436,624), jadi bisa 1 rupiah di atas Total Nilai + Total PPN - PPH 23 tertulis, sama seperti invoice forwarder. Bagian per BL/AWB: DPP + PPN - PPH bagian, selisih pembulatan TOTAL diberikan ke bagian yang paling jauh dari bagian tepatnya, jadi jumlahnya tetap TOTAL. Non-rupiah: Total Nilai, Diskon, DPP & TOTAL tetap bersen (1,213.71 dolar tidak jadi 1,214); TOTAL = DPP + PPN - PPH 23 (PPH 23 ke satuan terdekat) per sen. Semua total dihitung SATU fungsi, `fundLineTotals(lines, mata, payee, dokumen)` (form, surat cetak, Detail, laporan, impor invoice, biaya kiriman, Summary) dan TIDAK tersimpan. BEBERAPA DOKUMEN (invoice + invoice / debit note, `dok` tiap baris): tiap dokumen dihitung & dibulatkan sendiri (`fundTotalKelompok`) dan TOTAL pengajuan = jumlah TOTAL tiap dokumen; rinciannya di `perDokumen` ([{ id, totalNilai, totalDiskon, totalNet, totalPpn, dppPph, pph, grandTotal }], utama dulu lalu urutan `dokumen`; baris yang dokumennya sudah tidak ada masuk dokumen utama) -- ditampilkan sebagai blok "Total per dokumen" di kaki form (`kakiPerDokumenHtml`) & panel Detail (`dndTotalPerDokumenHtml`), dan sebagai baris SUBTOTAL / POTONGAN PPH 23 / TOTAL tiap dokumen di surat cetak (`frTabelRinci`). Surat cetak: kolom JUMLAH (Rp) tiap baris = nilai + PPN baris itu; angka bulat TIDAK diberi ".00" walau baris lain bersen (`frSelUang` -> `formatNilai`) -- dihitung dari rincian, jadi aturan vendor berlaku juga untuk pengajuan lama saat ditampilkan / dicetak. Bagian DPP & PPN per BL/AWB dibagi dalam satuan yang sama (`fundBulatkanBagian`, sen untuk non-rupiah), jadi jumlah bagian tetap pas dengan total. Baris ber-`grupPpn` (impor invoice FedEx / DHL) tetap RUPIAH PENUH per grup mengikuti vendornya (`fundLinePpnRupiah`) supaya totalnya persis invoice. Trucking (`fundTanpaPecahAwb`; nama lama Inland Trucking / Local Sale ikut, `fundJenisTransaksiBaku` + migration-fund-trucking.sql) TIDAK dipecah: isian BL/AWB-nya berisi nomor DO / Surat Jalan, jadi seluruh pengajuan satu bagian, tanpa kolom BL/AWB di rincian. ENTER di kotak rincian: rumus dihitung dulu; di baris TENGAH sebuah kelompok turun ke baris berikutnya di kelompok yang sama, di baris TERAKHIR KELOMPOKNYA (invoice utama, tiap invoice tambahan, tiap Debit Note) menambah baris baru di kelompok itu (`fundKelompokBaris`; baris yatim = kelompok utama), lalu kursor pindah ke kolom yang sama di baris baru. CTRL+ENTER (⌘+Enter) di kotak mana pun pada baris rincian (Uraian, Jumlah, tarif PPN, BL/AWB): rumus dihitung dulu (rumus salah menahan kursor), lalu baris kosong `fundLineBaru()` DISISIPKAN TEPAT DI BAWAH baris aktif -- juga di tengah kelompok -- ikut dokumen baris itu, kursor ke Uraian baris baru; disebut di petunjuk bawah tabel (`.fl-petunjuk`). Sel rincian membawa `data-label`: di wadah < 860px tiap pos jadi kartu isian (`.tabel-isian`, docnum.css) -- begitu juga barang Surat Jalan Lokal (do-lines.js) & Surat Keterangan Fungsi (surat-bc.js) GRAND TOTAL BISA DIUBAH: TOTAL hitungan form bisa berselisih Rp 1 dari TOTAL invoice / finance (vendor membulatkan PPN & PPH 23 per baris). Kotak TOTAL di kaki rincian (`kotakTotalHtml`; pengajuan satu dokumen = GRAND TOTAL, beberapa dokumen = TOTAL tiap dokumen) bisa diketik -- Enter / pindah kotak menyimpan, Esc batal, rumus dihitung, kosong / sama dengan hitungan = kembali (`fundSimpanTotalManual`); catatan di bawahnya menyebut hitungan sistem & selisihnya, tombol Kembalikan, peringatan bila selisihnya besar (`catatanTotalHtml`). Tersimpan di `payload.totalManual` = { [id dokumen, "" = utama]: { nilai, hitung } } (`fundTotalManual`, `setFundTotalManual`, `fundTotalManualBersih`); `fundLineTotals(..., manual)` memakai angka manual HANYA selama hitungannya masih sama dengan `hitung` (`fundSesuaikanManual`) -- rincian berubah = penyesuaian lepas & diberitahukan, tidak tersimpan. PPN & PPH 23 tetap hitungan rumus. `fundTotalsPengajuan(p)` = total dari payload (rincian + dokumen + total manual) -- dipakai surat cetak, Terbilang (`frTotalPengajuan`), Detail, ekspor, laporan, biaya kiriman (`fundTotalKomponen`, `fundBagiPerAwb` membagi habis angka manual); `fundTotalAdaManual`. SALIN KE BAWAH DALAM INVOICE AKTIF (Merge invoice): mengganti PPN / BL/AWB menawarkan penyamaan ke baris di bawahnya SAMPAI baris terakhir dokumen itu saja (`fundSalinTawarkan`, `fundSalinSasaran`); tombol Samakan atau Ctrl/⌘+D di kotak mana pun (Uraian, Nilai, PPN, BL/AWB), Urungkan (`fundSalinUrungkan`, dicatat per nomor baris + uraian). TOTAL RUPIAH DARI NILAI TEPAT: vendor ber-PPN rupiah per baris (WIDE dsb.) menjumlah TOTAL dari Total Nilai TEPAT -- baris bersen hasil Qty x Rate ikut dalam pembulatan ke atas sekali (IN-WL2611-00037: 9,996,264.6 + 103,540 - 188,253.672 = 9,911,550.93 -> 9,911,551); vendor ber-PPN bersen (PRIME) dari Total Nilai yang sudah dibulatkan. Nilai bulat: hasilnya sama dengan dulu. TOTAL PDRI (format Billing & Billing SPTNP): di bawah kotak Rincian Pungutan, `#fundPdriFoot` = Bea Masuk + PPN Import + PPH Import (+ Penalty untuk Billing SPTNP; kotak yang ter-disable tidak dijumlah) (`gambarTotalPdri`, `fundTotalPdriForm`, `FUND_PUNGUTAN`; dibaca `parseLooseNumber` seperti `frAngka` surat cetaknya, jadi = TOTAL & Terbilang surat). Hanya tampilan, tidak disimpan; digambar ulang saat kotaknya diketik / diisi pembaca billing (peristiwa input), bersama kaki Rincian Biaya (mata uang, bahasa) dan dari `syncDocNumConditional` (draf, buka untuk diubah, dikosongkan). STATUS PAJAK PENAGIH per baris (kolom "Status Pajak" / EN "Tax Status", dulu berjudul "PKP"): PKP = Perusahaan Kena Pajak (bawaan; data lama tanpa isian), PTKP = Perusahaan Tidak Kena Pajak (dulu berlabel "Non PKP"; nilai tersimpan tetap `pkp: "nonpkp"`, `FUND_NON_PKP`, `FUND_PTKP_LABEL`) -- PTKP tanpa PPN (kotak PPN terkunci), PPH 23 tetap dipotong; kotak Detail menulis "PTKP" di kolom tarif. Uji: qa/fund-status-pajak-test.js. |
| `features/fund-invoice-import.js` | **28 Des 2026:** scan berteks tersembunyi dibaca dari gambarnya, teksnya cadangan (`danaBacaBerkasBanyak`); huruf mirip angka satu tabel, `DANA_MIRIP_ANGKA` (juga dipakai fund-ocr-belajar.js); nomor B/L WIDE = "WLSO" + 8 angka. **13 Des 2026:** MARKDOWN / TEKS sebagai sumber invoice -- berkas .md / .markdown / .txt (tombol, seret-lepas) atau menu **Tempel Markdown / Teks** (`#danaTempelModal`, dibaca sebagai berkas `Teks tempelan.md`, mode tanya). `danaHalamanMarkdown(md)` memecah satu berkas berisi banyak dokumen di JUDUL dokumen yang berdiri sendiri (INVOICE, DEBIT NOTE, CREDIT NOTE, TAX INVOICE, FAKTUR, KWITANSI, ...); baris KOP di atas judul (alamat, Tel / Fax / e-mail -- juga yang menempel ke angka --, Printed By, Branch, "(AIR INBOUND)", nama PT, baris yang mirip kop dokumen pertama: `danaMiripBaris`, Dice bigram >= 0,6) ikut dokumen judul itu; garis --- juga pemisah; `ulangan` ditempel ke tiap potongan kecuali yang berupa judul; kode mata uang yang menempel ke uraian dipisah (`DANA_RE_UANG_MENEMPEL`). Potongannya lalu masuk `danaPecahHalaman` + pembaca vendor yang SAMA dengan PDF / OCR (tanpa OCR). Hasil baca bertanda `h.dariTeks`, `h.sumber.teks` = teks dokumennya (pratinjau review); B/L yang beda tipis antar dokumen disamakan seperti hasil OCR. Uraian: singkatan menempel hasil OCR dipisah ("DOFEE" -> "DO FEE", "EDIPIB" -> "EDI PIB"). Diuji dengan Markdown 6 dokumen Prime (qa/fixtures/dana-prime-markdown.md, data pribadi diganti) terhadap kebenaran PRIME_FOTO (qa/ocr-test.js). Isi form Pengajuan Dana dari PDF tagihan (tombol "Isi dari invoice / billing"): FedEx & DHL Express per komponen tiap AWB -- uraiannya cukup nama komponennya ("Duty & Tax"); hanya invoice BEBERAPA AWB yang diberi "– AWB <nomor>" (`danaAkhiranAwb`), tanpa berat --, DHL Inbound Charges, billing DJBC, tabel forwarder (WIDE dsb.: nomor B/L / AWB berhenti di label kolom sebelahnya, AWB 11 angka ditulis "160-19815294", `danaNomorBlTabel`; kepala tabel TIDAK diwajibkan -- pada scan kepala berarsir abu-abu keluar sampah, jadi baris rincian dikenali dari bentuknya sendiri Uraian \| Qty \| kode mata uang \| Rate \| angka (`danaBarisTabel`; kode rusak "lDR" dipulihkan, kode hilang + Qty 3 desimal + Rate 2 desimal = IDR); angka yang pemisahnya ambigu ("7.000" = 7 atau 7.000) dipilih yang membuat Amount + VAT - PPH = Total benar, Qty x Rate menguatkan (`danaAngkaBarisTabel`); SUB TOTAL & TOTAL dua pembacaan -- yang tidak bertentangan dengan dirinya dipakai, selisih 1 rupiah pembulatan ke atas masih sah (`danaAngkaTotalTabel`); nomor invoice dari label yang rusak / terpenggal ("Involce No. 1 IN-WL 2611-00016" -> IN-WL2611-00016, `danaNomorInvoiceLabel`, juga dipakai `danaNomorHalaman`); Shipment Type yang terekat ("Sealmport") atau tak terbaca -> dari label dokumen B/L / AWB & Arrive / Onboard Date (`danaJenisKirimanTabel`); "P..B" / "P.L.B" -> "P.I.B" dan noda tanda baca di ujung uraian dibuang (`danaRapikanUraian`)), INVOICE BERTABEL UMUM -- vendor tanpa pembaca sendiri (surveyor, EMKL, trucking; `bacaInvoiceRincian`, dipakai bila tabel forwarder tidak terbaca atau tidak meyakinkan -- tanpa total & tanpa angka baris): RINGKASAN kaki Sub Total + VAT / PPN (- PPh) = Total sebagai jangkar (`danaRingkasanInvoice`; label & angkanya boleh terpisah baris / menempel di kalimat sebelah, label di tengah kalimat "before VAT and submit" diabaikan), baris tabel [No] Uraian Qty [Satuan] Harga Jumlah yang Qty x Harga = Jumlah (`danaBarisBarang`) dipakai bila jumlahnya = Sub Total, kalau tidak satu baris seharga Sub Total; tarif PPN = VAT / Sub Total. Nomor di bawah judul INVOICE (`danaNomorSesudahJudul`), tanggal "Date : 17/11/2026" hari/bulan (`danaTanggalInvoiceUmum`; `danaTanggalIso` tidak pernah memakai tafsiran bulan > 12), jatuh tempo dari "Terms : 30 Days" (`danaJatuhTempoTerms`), mata uang dari "Currency". Invoice SURVEYOR LS (Anindya dsb.): uraian "Surveyor Fee (LS <nomor>)" dari VR No / LS No (`danaSurveyor`; huruf I LS yang terbaca 1 dipulihkan dari VR-nya), dan jadwal impornya dicari lewat LS (`danaLengkapiDariJadwal` -> `danaJadwalDariLs`: dokumen pelengkap LS & kolom lama `ls`, awalan sedikitnya 8 karakter atau memuat nomor VR, hanya bila tepat satu jadwal) -> BL/AWB & jenis transaksi, sama seperti billing lewat nomor aju. Vendor berhuruf kapital-awal di atas tanda tangan / di ujung baris (`danaNamaVendor`, ditulis kapital; DDI & bank bukan vendor -- `danaBukanVendor`). "Rp 1.250.000" (dua titik atau lebih) = ribuan (`danaAngka`; dulu 1,25). Nomor invoice hasil OCR yang berlebih satu tanda depan dicocokkan dengan nama berkasnya (`danaNomorDariNamaBerkas`). dan PRIME FREIGHT (`bacaInvoicePrime`: INVOICE dan DEBIT NOTE satu format -- DESCRIPTION / CUR / RATE / AMT (CUR) / AMOUNT (IDR) / VAT, kolom kosong tidak tercetak jadi dibaca dari urutan angka; judul lembar menentukan `debitNote`; BL/AWB = nomor HAWB saja, MAWB hanya bila tak ada HAWB karena keduanya satu kiriman; selalu kolom AMOUNT (IDR), pengajuan IDR). UNGGAH BANYAK BERKAS: tombol menerima beberapa PDF dan seluruh form Pengajuan Dana adalah area seret-lepas (`pasangZonaLepas`, ui/dom.js -- sorotan & petunjuk yang sama dengan form jadwal dan PO / PR; hanya seretan BERKAS yang ditangani) -- keduanya masuk `danaDariBerkasPdf`. Yang digabung dalam satu pengajuan: vendor sama (`fundVendorKunci`), sama-sama tagihan (billing berdiri sendiri), nomor berbeda; dokumen utama = invoice pertama (debit note tidak jadi "No. Invoice"), sisanya dokumen tambahan -- invoice dulu lalu debit note, urutan memilih berkas tidak berpengaruh; yang dilewati disebut di pesan (bukan PDF atau gambar / tidak terbaca / vendor beda / nomor sama / lebih dari `DANA_MAKS_BERKAS` = 10). Form sudah berisi tagihan vendor yang sama -> satu pertanyaan "Tambahkan" (hanya yang baru) atau "Ganti Isi Form"; dokumen yang sudah ada tidak ditimpa. Mengisi form (`danaIsiForm`) membuang dokumen tambahan lama; billing MENGGANTI semua pungutan -- yang nol dikosongkan, angka form sebelumnya tidak tertinggal di Total PDRI. BILLING SPTNP (`bacaBillingDjbc`): struk "Dokumen : 22-SPTNP" -> Jenis Pengeluaran Billing SPTNP, akun Denda (412113 Denda Administrasi Pabean) / Bunga -> Penalty (`fee.feePenalty`), akun PPh yang tidak disebut -> PPH Import kosong, nomor surat SPTNP (`sptnpNo`) disebut di pemberitahuan; denda di billing biasa tetap akun tanpa isian. Rincian bawaan lewat fund-rincian.js. HASIL SCAN: PDF tanpa lapisan teks dan gambar (JPG / PNG / WEBP) dibaca lewat `ocrBacaBerkas` (import/ocr.js) dan teksnya masuk pembaca vendor yang SAMA. Pembaca memulihkan HANYA yang bentuknya sudah pasti: nomor invoice Prime (`danaPulihNoPrime`, "Al2602950" -> "AI2602950"), HAWB (`danaPulihHawb`, "PFIJKTO06787" -> "PFIJKT006787"), kepala tabel / judul / mata uang yang rusak (`danaKepalaPrime`, `danaJudulLembar`, `danaMataUangBaris`), "P.1.B" -> "P.I.B" dan "7B FEE" -> "ZB FEE" (`danaRapikanUraian`); satu digit salah baca dibetulkan dari SUB TOTAL bila TEPAT satu baris bisa dibetulkan satu digit yang memang sering tertukar (`danaPulihJumlahBaris`; dicatat di `h.pulih` dan disebut di toast) -- selebihnya diserahkan ke pemeriksaan jumlah `h.cocok`. Satu berkas bisa memuat beberapa dokumen: halaman bernomor invoice baru = dokumen baru (`danaPecahHalaman`), halaman yang mengulang dokumen dibuang dan disebut (`danaBuangKembar`), nomor BL / AWB hasil OCR yang beda tipis KARENA OCR disamakan (`danaSamakanBl` lewat `danaBedaBacaan`: hanya huruf <-> angka mirip O/0, I/1/l, S/5, B/8, Z/2, G/6, I/J/U, atau huruf tipis yang muncul / hilang; angka <-> angka TIDAK -- nomor B/L berurutan satu vendor adalah kiriman berbeda, dulu delapan B/L WIDE disamakan jadi dua). BEBERAPA BERKAS: berkas berikutnya mulai dibuka, digambar & dibersihkan begitu halaman berkas yang ini sudah di tangan pekerja OCR (`DANA_BACA_SERENTAK` = 2 berkas sekaligus); hasil tetap diolah menurut urutan berkas. Toast kemajuan OCR bersifat tetap (`showToast(..., { tetap: true })`, `danaLaporOcr`: tiap berkas mencatat tahapnya, hanya berkas yang sedang ditunggu yang tampil -- `.tampilkan()` saat gilirannya) dan toast hasil selalu mengingatkan untuk mencocokkan angka dengan dokumen asli. Peringatan jenis transaksi berbeda antar dokumen ada; jenis PENGELUARAN tidak (invoice Freight + debit note Storage itu wajar) SPLIT / MERGE: tombol "Isi dari Invoice / Billing" kini menu (`.dn-impor-menu`): Split Invoice (tiap invoice jadi pengajuan sendiri, direview satu per satu -- fund-invoice-review.js) dan Merge Invoice (semuanya ke form ini, perilaku lama); `danaDariBerkasPdf(berkas, mode)`, mode kosong = merge; seret-lepas = "tanya": merge kecuali terbaca dua invoice atau lebih -> pilihan Split / Merge (`danaTanyaMode`; invoice + debit note-nya tetap langsung digabung). Sebelum Split / Merge hasil baca dibetulkan dari pengajuan sebelumnya (`belajarTerapkan`, fund-ocr-belajar.js). Tiap hasil baca membawa `h.sumber` (dokumen pdf.js / berkas gambar, halaman, putaran OCR; tidak tersimpan) untuk pratinjau. TOTAL invoice yang beda pembulatan <= Rp 2 dari hitungan form dipakai sebagai TOTAL manual dokumennya dan disebut di toast (`danaPakaiTotalInvoice`, `DANA_SELISIH_PEMBULATAN`, `danaPesanTotalDipakai`). SCAN WIDE (2): halaman tanpa nomor (pudar) yang tagihan utuh sendiri -- kepala invoice + TOTAL, B/L lain yang terbaca -- jadi dokumen sendiri; halaman bernomor sesudah dokumen tanpa nomor yang sudah ditutup TOTAL juga (`danaPecahHalaman`, `danaAdaTotalHalaman`, `danaAdaKepalaHalaman`); nomor B/L hanya dari baris labelnya sendiri; tafsiran angka tambahan -- garis tabel "1" di ujung ("77.0001"), pemisah ribuan campuran ("2,400.000") (`danaTafsirAngka`), huruf C/O untuk nol di kolom angka (`danaNolHuruf`); baris yang tidak terbenarkan memilih Amount = Qty x Rate ber-VAT wajar; TARIF PPN diselaraskan dengan baris TOTAL (`danaSelaraskanPpn`: baris yang belum yakin dicoba tarif baku, perubahan sesedikit mungkin, dua susunan = tidak ditebak; dicatat `alasan: "ppn"`, `danaPesanPulih`); uraian: noda 1-3 huruf kecil di depan, P.I.B terpenggal sebelum "Charge", huruf awal kecil, kurung singkatan hilang (`danaRapikanUraian`); nomor "IN-WL.2611-00020". Vendor tanpa daftar: daftar dropdown vendor (fund-vendor.js) ikut dikenali (`danaDaftarVendor`), "PAYABLE TO" hasil OCR, lalu nama PT yang PALING SERING -- bukan kolom Carrier / Shipper / Consignee / Notify, noda cap dibuang (`danaRapikanNamaPt`). SPLIT DIALIRKAN: `danaBacaBerkasBanyak(..., { dokumenSiap })` mengabarkan dokumen yang sudah pasti lengkap selagi halaman berikutnya dibaca (halaman baru memulai dokumen lain -> dokumen sebelumnya tertutup; pemecahan halaman memutuskan tiap halaman dari halaman-halaman sebelumnya saja, jadi hasilnya sama dengan pembacaan utuh; nomor yang sama tidak dikabarkan dua kali); `danaDariBerkasPdf` mode split membuka pop-up review begitu invoice pertama lengkap (scan 10 halaman: ±15 detik, dulu menunggu semua ±70 detik), invoice berikutnya menyusul (`danaReviewTambah`), kemajuan membaca pindah dari toast ke pop-up. NILAI TEPAT Qty x Rate (`danaNilaiQtyRate`, `danaTepatBerlaku`): Qty berpecahan (berat / CBM) membuat Amount tercetak hasil pembulatan -- 312.200 x 18,138.00 = 5,662,683.60 tercetak 5,662,684 -- dan vendor menjumlah TOTAL dari nilai tepatnya, jadi baris memakai nilai tepat itu selama pembulatannya = Amount tercetak (TOTAL form = TOTAL invoice tanpa "beda pembulatan"; dicatat `h.tepat`). BARIS TERBELAH (`danaBarisTerbelah`): angka kolom yang letaknya lebih tinggi ikut baris uraian ("Agency Fee 1.000 8.0001") disisipkan di tempat yang membuat hitungan barisnya benar. NODA CAP DI NAMA VENDOR (`danaPangkasNamaPt`): kata ujung yang hanya muncul sekali dibuang selama nama "PT. ..." tanpa kata itu tertulis lagi ("PT. WIDE LOGISTICS BOSS" -> "PT. WIDE LOGISTICS"). `danaPanaskanOcr` saat memilih / menyeret berkas. |
| `features/fund-ocr-belajar.js` | OCR YANG BELAJAR (modul tunda, sesudah fund-invoice-import.js): pengetahuan per vendor disusun DI PERAMBAN dari Pengajuan Dana yang sudah disimpan (`bkAmbilDana`, tanpa server / tabel baru; disusun ulang hanya bila daftarnya berubah -- `belajarPengetahuan`, `belajarSusun`): ejaan uraian yang dipakai pengguna (tersering), tarif PPN & nilai yang biasa per uraian, bentuk nomor invoice (`belajarMasker`), tempo jatuh tempo. Hasil baca baru dibetulkan bila meyakinkan (`belajarBetulkan`): uraian sama tanpa tanda baca / sesudah noda depan dibuang / sangat mirip satu-satunya calon (`belajarCariUraian`, `belajarJarak`); hasil baca yang tidak cocok TOTAL -- satu nilai diganti nilai yang biasa (>= 3 kali, >= 60%) bila itu membuat DPP tepat TOTAL, tarif baris yang belum yakin diganti tarif yang SELALU dipakai (>= 3 kali); nomor invoice yang tidak cocok bentuk vendornya ditukar huruf / angka mirip; jatuh tempo kosong = tanggal invoice + tempo yang biasa (>= 80%). Tiap perbaikan dicatat `h.belajar` dan disebut (pop-up review, toast Merge: `belajarPesan`). Semakin banyak invoice vendor yang disimpan, semakin banyak yang dikenali. Uji: qa/dom-test.js |
| `features/laporan-berat-review.js` | **26 Des 2026, baru (`MODUL_LAPORAN`):** REVIEW LAPORAN BERAT (`#npLaporanModal`, gaya `.dr-*` Review Split Invoice + css/laporan-berat.css): berkas -> halaman 200 dpi -> pekerja -> sesi `lbrSesi`; gambar laporan di kiri, form di kanan, potongan tulisan aslinya di bawah kotak yang dipilih (`lbrTunjuk`); Setuju / Lewati / Setujui yang cocok, ringkasan, Cetak Koreksi, `lbrTerapkan`. Ditutup di tengah: "Lanjutkan review" di sebelah Upload. |
| `features/laporan-berat-nilai.js` | **26 Des 2026, baru (`MODUL_LAPORAN`):** hitungan laporan berat tanpa DOM: `lbrPilihIsi`, `lbrPeriksaTotal`, `lbrSektorJauh`, `lbrIsianBox`, `lbrPilihBox`. |
| `features/laporan-berat-form.js` | **26 Des 2026, baru (`MODUL_LAPORAN`):** form tiruan Data Berat Mold (`lbfHtml`, gaya `LBF_GAYA` ikut ke cetakan) & cetakan koreksi (`lbfCetakHtml`). |
| `features/fund-invoice-review.js` | **18 Des 2026:** Rincian bawaan membawa Customer (invoice / kotak Customer form) untuk Trucking; label BL/AWB = "DO" untuk Trucking (`drLabelAwb`, ikut berganti saat Jenis Transaksi diubah). Tanggal & Jatuh Tempo selebar kolomnya (css/docnum.css `.dr-bidang input[type=date]`). **13 Des 2026:** invoice dari Markdown / teks: pratinjau kiri = teks dokumennya (`.dr-teks`, huruf tetap, bisa dipilih & disalin; tanpa tombol Perbesar), ikon berkas teks, catatan "Dibaca dari Markdown / teks", pesan cek merujuk "teks" bukan "gambar" (`drRujukan`). TOTAL invoice SEBELUM PPh 23 (Prime & vendor lain yang tidak mencetak PPh) kini "cocok" -- GRAND TOTAL = invoice dikurangi PPh 23 yang dipotong (dulu diperingatkan selisih sebesar PPh 23 di tiap invoice). SPLIT INVOICE -- REVIEW SATU PER SATU (modul tunda, sesudah fund-ocr-belajar.js): `danaReviewMulai(dokumen, catatan)` membuka pop-up `#danaReviewModal` -- gambar dokumen di kiri (halaman pdf.js / foto, ditegakkan sesuai putaran OCR, bisa diperbesar; `drGambarPratinjau`), isian di kanan (vendor + daftar vendor, nomor, tanggal, jatuh tempo, BL/AWB, jenis transaksi & pengeluaran dari pilihan form, Rincian bawaan `fundRincianBawaan`), rincian biaya yang bisa diubah (uraian, nilai, tarif, tambah / hapus baris), jumlah + GRAND TOTAL yang bisa diubah (TOTAL invoice yang beda pembulatan dipakai otomatis, `drSelaraskanTotal`), dan pemeriksaan (`drPeriksa`: vendor / nomor kosong & tagihan yang sudah diajukan -- daftar termuat + yang baru disimpan di sesi, `dnTagihanGandaLokal` -- MENAHAN Simpan; total cocok / berbeda, perbaikan otomatis, hasil belajar, catatan OCR). Langkah bernomor di atas (status Belum / Tersimpan / Dilewati / perlu dicek; klik = pindah). "Simpan & Lanjut" (Ctrl+Enter) memakai FORM yang sebenarnya: foto isi form pengguna (`dnFotoDraf`), `danaIsiForm` + TOTAL manual + Rincian ketikan, `submitDocNumRequest({ review: true })` (validasi, tagihan ganda, nomor urut atomik yang sama), lalu isi form pengguna dikembalikan (`dnPulihkanDraf`) -- berhasil ataupun gagal. Lewati / Kembalikan; ringkasan di akhir (nomor pengajuan tiap invoice) dan toast sesudah ditutup. Ditutup sebelum selesai: tombol "Lanjutkan review · n invoice" (`#btnDanaLanjutReview`). Gaya `.dr-*` & `.dn-impor*` di css/docnum.css (container query `dr-badan`: berdampingan >= 860px). DIALIRKAN: `danaReviewMulai(dokumen, catatan, { memuat })`, `danaReviewTambah(h)`, `danaReviewSelesaiBaca(catatan)`; butir "Membaca halaman 5/10…" di ujung deret langkah (`drLaporBaca`); semua yang sudah terbaca selesai direview selagi berkas masih dibaca = layar tunggu (invoice berikutnya langsung tampil begitu terbaca); ditutup selagi membaca = sesi tetap berjalan ("Lanjutkan review · n invoice · membaca…"). Uji: qa/dom-test.js SISIPKAN BARIS tepat di bawah baris aktif (tombol + tiap baris `data-dr-sisip`, Ctrl/⌘+Enter; tarif PPN ikut baris di atas, `drSisipBaris`). ZOOM YANG BISA DIGESER: gambar yang diperbesar diseret tetikus seperti peta, klik dua kali = perbesar / perkecil di titik itu (`drAturZoom`, `drPasangGeser`; sentuhan tetap menggulir). Catatan NILAI TEPAT Qty x Rate (`h.tepat`, `danaPesanTepat`) selama barisnya belum diubah. Enter di Uraian / Nilai = kotak yang sama baris berikutnya; di BARIS TERAKHIR menambah baris (tombol "Tambah baris" berjarak 12px dari tabel & menyebut pintasannya). |
| `features/fund-rincian.js` | **18 Des 2026:** TRUCKING: "Payment Request - Invoice <Vendor> Trucking Charges (Mold Delivery to <Customer>)" -- vendor dari Dibayarkan Kepada, tujuan dari Customer (kosong: tanpa "to"); ikut berganti saat Customer diketik. Rincian (Details, Subject surat cetak) bawaan Pengajuan Dana (`fundRincianBawaan`): Billing "Payment Request - Billing Tax <Import / Export> <barang>" (contoh "Payment Request - Billing Tax Import Bead Ring etc."; impor PDF billing DJBC mengisi BL/AWB dari jadwal yang No. Aju-nya cocok, jadi barangnya ikut); selainnya "Payment Request - Invoice <Vendor> <Freight Charge / Storage Charge / Tax Advance> <Import / Export> <barang>" -- barang = Uraian PERTAMA jadwal yang BL/AWB-nya cocok, ditambah "etc." bila barangnya lebih dari satu (`fundBarangDariAwb`). Diisi selama kosong / masih sama dengan bawaan terakhir (`data-auto-fill` = teksnya), ikut berganti saat Jenis Pengeluaran, Jenis Transaksi, vendor, atau BL/AWB berubah dan saat impor invoice (`fundSelaraskanRincian`). BL/AWB = ISIAN PERTAMA form: jadwal yang nomornya cocok (`fundJadwalDariAwb`) mengisi Jenis Transaksi (moda + Import/Export), Dibayarkan Kepada (vendor terpanjang yang kata khasnya ada di nama forwarder jadwal -- `fundVendorDariForwarder`, PT WIDE LOGISTIK INDONESIA -> WIDE; tanpa padanan -> nama forwarder sebagai pilihan baru) dan Customer (party jadwal Export) -- `fundIsiDariAwb`; hanya isian kosong / masih isian otomatis (`data-auto-awb`), nilai yang diubah user tidak ditimpa, dan beberapa jadwal yang nilainya berbeda tidak mengisi apa pun ISI DARI BL/AWB juga mengisi INCOTERMS (`incoterm`, kotak pilihan EXW ... DDP di samping Mata Uang) dari jadwal yang cocok bila incoterm-nya satu; yang dipilih sendiri tidak ditimpa. Dipakai kolom Terms Export Groupware (`fexGwSyarat`). |
| `features/fund-saran-awb.js` | SARAN BL/AWB JADWAL di kotak BL/AWB form Pengajuan Dana (`#dn-fund-blAwb`, dibungkus `.saran-awb`; gaya di form.css di samping dropdown Nama Shipper / Buyer yang jadi contohnya -- bukan di docnum.css, karena tes "riwayat nomor digeser, bukan dibungkus" melarang elipsis di seluruh berkas itu): mengetik minimal 2 huruf / angka memunculkan PALING BANYAK 4 (`FUND_SARAN_AWB_MAKS`) nomor House & Master B/L / AWB dari SEMUA jadwal Import & Export (`fundDaftarAwbJadwal`: satu per kunci huruf & angka, ejaan terbanyak; keterangan "Sea Import · PT X" dari jadwal terbaru; yang hanya pernah jadi Master bertanda MBL / MAWB, di belakang House yang setara; nomor di bawah 5 huruf / angka tidak ikut, sama dengan `bkKunciKiriman`). MIRIP = memuat ketikan, spasi / strip / besar-kecil huruf tak dihitung; urut sama persis > berawalan > berakhiran (cukup mengetik empat angka belakang) > memuat, yang setara dari jadwal terbaru (`fundSaranAwb`); bagian yang cocok ditebalkan (`fundSorotAwb`). Kotak boleh memuat BEBERAPA nomor (pemisah "/", koma, titik koma, seperti `fundDaftarAwb`): yang disaring nomor di sekitar KURSOR (`fundPecahAwb`), nomor lain di isian tidak disarankan lagi, dan memilih hanya mengganti nomor itu (`fundPasangSaranAwb`). Ketikan TIDAK PERNAH diganti sendiri: saran terpasang hanya lewat klik atau panah + Enter -- Enter / Tab tanpa sorotan tidak memilih apa pun, Esc menutup, panah bawah membuka lagi --; nomor di luar jadwal tetap bebas diketik. Daftar hanya terbuka selagi kotak difokus (isian oleh impor invoice / draf yang dipulihkan tidak membukanya) dan ditutup begitu fokus keluar. LETAK: di bawah kotak; naik ke atas (`.is-atas`) HANYA bila ruang bawah kurang dari `FUND_SARAN_AWB_RUANG` DAN di atas muat penuh sampai bingkai yang memotongnya (`fundNaikSaranAwb`, ruangnya diukur `fundRuangSaranAwb`: tepi bingkai ber-overflow terdekat seperti `.docnum-shell`, dan `visualViewport` supaya papan ketik ponsel terhitung) -- daftar yang naik ke bingkai overflow:hidden terpotong dan barisnya tak terlihat; kalau tak muat di mana pun tetap di bawah dan halaman digulir secukupnya (`scrollIntoView` nearest). Diukur dengan tinggi daftar PENUH, bukan baris yang tampil, supaya tak berpindah atas-bawah selagi mengetik. Pendengar `keydown`-nya di fase TANGKAP: harus jalan sebelum Enter-pindah-isian di ui/fokus.js, kalau tidak saran yang disorot tak sempat terpilih. Memilih saran memicu `input` + `change` seperti diketik, jadi `fundIsiDariAwb` (Jenis Transaksi, vendor, customer, Rincian) dan tabel rincian ikut jalan. Daftar jadwal disusun sekali per giliran mengetik (dibuang saat kotak difokus lagi) |
| `features/saran-jadwal.js` | **23 Des 2026:** selagi diketik tidak ada yang ditautkan, nomor yang persis ketikannya & jadwal yang tertaut paling atas; `saranJadwalId(mode, teks)` = jadwal untuk isi kotak yang selesai diketik ("" bila milik beberapa jadwal). **18 Des 2026:** `#dnSuratEksporSearch` (jadwal Export surat Temporary Export); `saranModeAwb(mode)` -- mode import & export-awb berjudul AWB / B/L (House, MAWB/MBL di tambahan), dicari juga lewat master / house / aju. SARAN JADWAL TERKAIT -- kotak "Jadwal Export Ditautkan" (Invoice / CIPL, `#dnInvoiceShipmentSearch`), "Jadwal Terkait" (Surat Jalan Export, `#dnShipmentSearch`) & "Jadwal Impor" (Surat bea cukai, `#dnSuratShipmentSearch`, Des 2026 -- `modeSaranJadwal`: jadwal Import menurut ETA, cocok juga dengan Master / House B/L & Nomor Aju, baris bawah "Air/Sea Import · ETA ...", peta `dnLabelPerIdImpor`), modul tunda; menggantikan `<datalist id="dnShipmentList">` (semua jadwal, terlama di atas, gaya gelap peramban). Cara kerja & gaya = saran BL/AWB (`.saran-awb`): DIFOKUS -> 5 jadwal Export TERBARU, paling baru paling atas (ETD berlaku, setara / tanpa ETD = yang dibuat terakhir; `saranJadwalDaftar`); DIKETIK -> 5 terbaru yang cocok, setiap kata ada di No. Invoice ATAU Buyer (`saranJadwal`, kunci huruf & angka), bagian yang cocok ditebalkan (`saranJadwalSorot`); baris bawah "Sea Export · ETD dd-mm-yyyy · Buyer" (utuhnya di tooltip), jadwal yang tertaut bercentang; tak ada yang cocok -> kabar "Tidak ada jadwal Export yang cocok". Klik / panah + Enter menulis label unik jadwal (`dnLabelPerId`) lalu input + change -> id jadwal tersimpan lewat `dnPasangPemilihJadwal` (docnum-view.js); Enter tanpa sorotan, Esc, Tab tidak memilih. Daftar yang terbuka ikut jadwal baru (realtime, `saranJadwalDataBerubah`). Ketikan yang tak cocok BARU merah saat kotak ditinggalkan. Uji: dom-test "saran jadwal" |
| `features/manifes-form.js` | Manifes BC 1.1 PDF -> isian form jadwal (`manifesUntukForm`, `terapkanManifesForm`, `prosesManifesForm`). |
| `features/jenis-hs.js` | Goods Category otomatis dari Database HS Code (`jenisDariHs`, `jenisIkutHs`). |
| `features/fund-request-print.js` | **12 Des 2026:** No. Resi TIDAK dicetak lagi (baris rujukan vendor berekening hanya "Bank No. : <rekening>"; tetap di Detail & kode Groupware). Cetak FORM PENGAJUAN DANA (A4, kop bersama surat-jalan-print.js); format Billing: Bea Masuk, PPN Import, PPH Import -- Billing SPTNP ditambah baris Penalty (`frBarisRincian`, ikut TOTAL & Terbilang), seluruh label BAHASA INGGRIS (Letter No., Attachment, Invoice No., Debit Note No., Billing No., SUBTOTAL, SUBTOTAL ALL DOCUMENTS, GRAND TOTAL, SHARE PER BL/AWB, Made by, Notes (ATTENTION)). Baris pajak ringkas: "PPN (%)" dan "PPH (2%)" (`FUND_PPH23_RATE`); kolom tarif selebar tetap 16 mm tanpa pindah baris (`.rincian--detail .c-rate`) supaya tidak meluber ke kolom sebelah. UBAH TEKS SEBELUM CETAK (opsi `ubah` ke `bukaModalCetak`): tiap angka tabel membawa perannya (`data-fr`: nilai, ppn, jumlah, pph, pph-neg, total, grand, terbilang) dan angka tertulisnya (`data-fr-v0`, `frNilaiTampil`); baris membawa jenisnya (`data-fr-baris`: pos, sub, pph, total) dan dokumennya (`data-fr-dok`). Baris kosong penambal ikut berperan (bernilai nol, `data-fr-kosong`), jadi pos yang terlewat bisa diketik di situ. `frHitungUlangCetakan(dok, mataUang)` dipanggil tiap ketikan: TOTAL baris <- AMOUNT + PPN, SUBTOTAL <- baris-barisnya (per dokumen; ALL DOCUMENTS <- subtotal tiap dokumen), potongan PPH <- PPH, TOTAL dokumen <- SUBTOTAL TOTAL - PPH, GRAND TOTAL <- SUBTOTAL TOTAL - PPH (format lama: jumlah AMOUNT), Terbilang <- GRAND TOTAL. Turunan = nilai AWAL + perubahan sumbernya (pembulatan aturan vendor di angka awal tetap utuh); turunan yang diketik langsung (TOTAL pos, SUBTOTAL, TOTAL dokumen) diteruskan selisihnya ke jumlah di atasnya tanpa terhitung dua kali; sel yang diketik (`data-ubah="manual"`) tidak pernah ditimpa, yang ikut berubah `data-ubah="hitung"` dan kembali polos bila nilainya kembali semula. PPN & PPH TIDAK dihitung ulang dari AMOUNT (pembulatannya aturan vendor). Pembaca ketikan `frBacaUang` (Rp. 1,000 / Rp 1.000,- / 1000 / Rp. -1.000 / (1,000) / USD 1,213.71); `frTeksBerangka` menolak teks yang belum berupa angka utuh -- termasuk kelompok ribuan yang belum lengkap ("Rp. 53,55" sesaat sesudah angka terakhir dihapus), jadi total tidak melompat selagi diketik. `frRapikanUangCetakan` (sebelum mencetak & saat mode ubah dimatikan) menulis ulang angka yang diketik dalam bentuk sel uang surat; teks bukan angka, sel yang dikosongkan & Terbilang dibiarkan. Bagian SHARE PER BL/AWB tidak dihitung ulang. TANDA TANGAN (`frKotakTtd`): label ("Made by :"), nama & jabatan rata kiri pada tepi yang sama di tiap kolom -- tidak ada lagi nama / jabatan yang menjorok sendiri karena dirata-tengahkan satu sama lain. `FR_NAMA_MATA_UANG` juga KRW ("Won Korea Selatan") -- terbilang yang sama dipakai SAY cetakan PO. Penanda tangan tanpa sapaan: "Shin Na Ra" & "Kim Taewan" (`FR_TTD_APPROVER`, `FR_TTD_CFO`); pengajuan lama bersapaan "Mr." tercetak / tampil / dibuka tanpa sapaan (`frNamaTtd`). JNE: "Bank No." + "Tracking No." (`frIsiRujukan`). BAGIAN PER BL/AWB: judul SHARE PER AWB / BL / BL/AWB menurut moda kirimannya (`frDokAngkutBagian`), tiap baris berlabel jenis dokumennya -- "AWB No. : 879754732087", "BL No. : FGLQS2609001", tak diketahui "BL/AWB No. : ..." (`frModaBagian`). |
| `features/fund-satu-mobil.js` | Tab SATU MOBIL di riwayat Pengajuan Dana: `smPerjalanan` (jadwal bernomor mobil & bertanggal antar sama; `nopolDari` membaca beberapa nomor sekaligus), kelompok pengajuannya, tanda "Perlu Dicek" / "Sudah Dicek", `smPeriksaForm` (peringatan selagi mengisi form). Lihat "25 Des 2026". Uji: qa/satu-mobil-test.js |
| `features/fund-report-ledger.js` | MESIN analisis sub-tab Report Pengajuan Dana (murni, tanpa DOM; dimuat sebelum `fund-report-blok.js` & `fund-report.js`). Menyatukan pengajuan dana + invoice + jadwal jadi satu "buku besar" (`lapBangunBuku`) supaya semua angka saling berhubungan dan bisa dianalisis. PENAUTAN: pengajuan -> kiriman lewat nomor BL/AWB (`kunciAlnum`; tiap BL/AWB satu bagian `perAwb`, porsinya menjumlah TEPAT ke kas pengajuan), trucking (nomor DO) sengaja tidak ditautkan; invoice -> kiriman lewat `payload.shipmentId` (bukan nama customer). HITUNGAN (semua IDR): `lapUrai` -- kas yang diminta = jasa + bea masuk + lain-lain + PPN jasa + PPN impor + PPh 22 − PPh 23 yang ditahan; `lapJembatan` kas -> BIAYA SEJATI (PPN masukan, PPN impor, PPh 22 dapat dikreditkan = bukan biaya; bea masuk masuk harga pokok barang, PSAK 14 / IAS 2); `lapEkonomi` landed cost per KOHORT kiriman (tanggal PIB/PEB; biaya yang tertaut dihitung walau ditagih bulan lain = matching principle), subtotal per ARAH (nilai pabean impor dan penjualan ekspor tidak pernah dijumlah jadi satu rasio), ekspor dibanding invoice kiriman yang SAMA; `lapRekonBea` PIB vs Billing / Tax Advance (toleransi Rp 1.000, lima status `LAP_STATUS_BEA`); `lapHutang` roll-forward (pembuka + ditagih − dibayar = penutup, umur menurut JATUH TEMPO bukan tanggal invoice, disiplin bayar, kebutuhan kas ke depan, PPh 23 disetor tanggal 10 bulan berikutnya); `lapKartuVendor` (skor + konsentrasi HHI); `lapAkrual` (kiriman berjalan >= 14 hari tanpa biaya = kandidat accrual); `lapPencilan` (modified z-score > 3,5 per jalur dengan >= 6 kiriman); `lapKorelasi` / `lapPenggerak` (Pearson r, R², regresi OLS, uji-t dua sisi 95%: hubungan hanya dinyatakan bila datanya cukup & signifikan); `lapKontrol` (daftar pemeriksaan data); `lapDaftarKiriman` / `lapDaftarTautan` (data lembar Excel relasional). TANPA perubahan skema database: semua dari payload `document_numbers` & jadwal yang sudah ada |
| `features/fund-report-blok.js` | Penyusun BLOK laporan dari hasil mesin `fund-report-ledger.js`: `lapBlokBuku` (blok tabel; tiap sel `sel(nilai, format, { b, kelas, teks })` -- satu sumber untuk layar DAN Excel, sehingga angkanya selalu sama), `lapWawasanBuku` (kalimat "In short"), `lapKartuBuku` (kartu KPI), `lapTafsirKorelasi` (bahasa tafsir: data sedikit / tidak signifikan -> "too few to rely on", bukan klaim), grafik SVG (`lapSvgAir` air terjun kas -> biaya sejati, `lapSvgKategori` umur hutang, `lapSvgSebar` diagram sebar + garis regresi; sumbu biaya mulai dari nol, garis dipotong di batas sumbu) dan `lapKamusData` (kamus data lembar Excel). Seluruh teks BAHASA INGGRIS (laporan dikirim ke HQ DD Korea; diuji) |
| `features/fund-report.js` | Sub-tab Report di riwayat Pengajuan Dana (laporan EXIM Spending): saringan (tahun, sampai bulan, jenis pengeluaran), 8 kartu KPI, "In short", 11 bagian berurutan (Summary, From cash to true cost, Month by month, Where the money goes, Shipment economics, Duties & taxes, Payables & payment discipline, Vendor comparison & scorecard, Data quality & controls, What drives the cost, Budget tahun depan) dengan daftar loncat, "More details" (A-I), dan unduhan Excel (`lapUnduhExcel` -> `lapSusunWorkbook`, 23 lembar termasuk lembar data relasional Shipment Ledger / Request-Shipment Links / Cost Data / Sales Data dan Data Dictionary). Baris laporan: `lapBarisDana` (satu pengajuan -> angka IDR: `tagihan` uang yang diminta, `tahan` PPh 23, `pulih` pajak dikreditkan, `biayaEko` biaya sejati, `perAwb`), `lapBarisInvoice`, kurs = NDPBM kiriman yang tanggalnya terdekat (`kursNdpbm`). DASAR TANGGAL tiap bagian dinyatakan di kepala laporan: bagian lama (Month by month, Where the money goes, rincian) = TANGGAL INVOICE vendor; From cash to true cost & Payables = kas penuh (pajak ikut); Shipment economics & Duties & taxes = kohort tanggal PIB/PEB. `hitungAnalisis` (YoY, MoM, ramalan, anggaran) -> `lapSusunBlok` -> `lapGambar` (HTML) / Excel. Perbandingan vendor (`lapBandingVendor`) hanya membandingkan vendor pada jalur DAN layanan yang sama (Freight dengan Freight, Storage dengan Storage; biaya "Other" tidak diperingkat). Anggaran tahunan di `report_settings` (`lapAmbilAnggaran`) Jenis pengeluaran dipisah EXPORT vs IMPORT (`perJenisArah`, `namaArah`): arah dari transaksi pengajuan; yang tidak jelas (trucking, lain-lain) dari kiriman ber-BL/AWB sama (`arahDana`). Biaya ekspor hanya dibanding pendapatan ekspor; NDPBM dijelaskan sebagai kurs pabean. |
| `features/format-nomor.js` | FORMAT NOMOR DOKUMEN yang bisa diatur (modul tunda, sebelum docnum-view.js): pola berkode `{SEQ}` (nomor urut, tepat sekali), `{YYYY}` `{YY}` `{MM}` `{ROM}` (bulan Romawi) `{DD}` `{YYYYMMDD}` `{YYMMDD}` `{YYYYMM}` `{YYMM}` + jumlah digit nomor urut (1–8), paling panjang 60 karakter (`fnPeriksa`). Diubah dari kotak nomor urut halaman Nomor Dokumen (`formatNomorBukaUbah`): ketik pola ATAU contoh nomor -- "SJ20261120001" dibaca `SJ{YYYYMMDD}{SEQ}` 3 digit (`fnDariContoh`) --, pratinjau langsung, kosong = kembali ke bawaan. Tersimpan bersama di `report_settings` (kunci `format-nomor-dokumen`; `formatNomorMuat` / `formatNomorSimpan`, realtime lewat js/data/realtime.js) + salinan localStorage `exim.formatNomor`; kunci per jenis dokumen; invoice Export dua, `invoice` & `invoice@pihak-ketiga` (`formatNomorDaftar`), Local Sale `invoice_lokal`; keterangan urutannya `fnKetDeret`. Contoh nomor bertanggal utuh dibaca menurut tanggalnya sendiri. Uji: qa/format-nomor-test.js |
| `views/docnum-view.js` | **1 Jan 2027:** `dnKeadaan` / `dnPulihkan` untuk tombol kembali. **29 Des 2026:** jenis dokumennya menu kartu (`DN_MENU`, `dnMenu`; ui/menu-kartu.js). **28 Des 2026:** format invoice Third Party (`resolveDocNumType().pihakKetiga`, `docNumPolaBerlaku`) -- lihat "Nomor dokumen". **26 Des 2026:** status bayar Pengajuan Dana `DN_STATUS_BAYAR` (Lunas / Belum Lunas / Lewat Jatuh Tempo) & aturannya `dnCocokBayar`, dipakai riwayat, Summary, Export; isian utama & keterangannya satu sel (`dnBingkaiKolom`). **25 Des 2026:** tabel riwayat semua jenis dokumen dari DAFTAR KOLOM (`DN_KOLOM_*`, `dnKolomRiwayat`) & satu perakit (`dnTabelHtml`, juga dipakai Summary) -- lihat "Riwayat Nomor Dokumen"; tab khusus (Satu Mobil, Summary, Report) mendaftar sendiri di `DN_TAB_KHUSUS`; pesan wajib isi memakai label isiannya (`el.labels`). **21 Des 2026:** isian `[data-dn][data-dn-lama]` yang tidak ada di payload dokumen lama diisi nilai lamanya saat diubah (Stempel DO Lokal: Off). Ubah invoice: sakelar Stempel invoice lama Off (`ciplAturStempelLama`) dan Pengaturan Cetak CIPL diselaraskan SESUDAH isiannya dimuat (`ciplAturSelaraskan` -- Other references Non-Commercial ikut tersembunyi). **18 Des 2026:** jadwal tertaut surat berlabel AWB (`dnAwbJadwal`, `dnLabelJadwalImpor`), pemilih ke-3 `export-awb`; isian kotak centang (`ya` / `tidak`) di baca / reset / setel / foto draf; reset invoice menerapkan pengaturan CIPL bawaan (`ciplAturTerapkanBawaan`). **15 Des 2026:** FORM DIKOSONGKAN MELEPAS KOTAK TERSEMBUNYI (`resetDocNumForm`): input hidden (id jadwal tertaut Invoice / Surat Jalan / Surat, moda) dikosongkan -- nilainya = atribut value-nya, jadi "kembali ke defaultValue" dulu membiarkan id jadwal pengajuan sebelumnya tertaut diam-diam ke pengajuan berikutnya. PEMILIH JADWAL PER MODE (`DN_PEMILIH_JADWAL` ber-`mode`, `dnLabelUntuk(mode)`; Import untuk Surat, `lokal` untuk Local Sale). Surat bea cukai: payload dilengkapi `suratLengkapiPayload`, divalidasi `suratValidasi`, foto lampiran diunggah ke Storage sebelum nomor diminta (gagal = dibuang lagi), dimuat untuk diubah `suratMuatPayload`, kotak hasil terbit menawarkan Cetak & Word (`suratTawarkanCetak`); riwayat Surat berkolom centang (surat-bc-unduh.js); `syncDocNumConditional` diakhiri `suratSelaraskanAsuransi`. **12 Des 2026:** PENGATURAN NOMOR = ikon gerigi PALING KANAN di deret tombol tiket Nomor Berikutnya (`#btnDnPengaturan` di `.dn-tiket .docnum-actions`, ikut menempel; dulu tombol berteks di kepala halaman yang hilang saat digulir); pengaturan yang terbuka tetapi tergulir keluar layar didatangi lagi, bukan ditutup. NO. RESI (`trackingNo`) ikut DN_NOMOR_TAGIHAN: vendor berekening (JNE, No. Invoice = rekening, dikecualikan) dijaga bayar-ganda lewat resinya -- spasi & tanda hubung diabaikan (`dnKunciNomorTagihan(no, field)`), kueri calon tiap hurufnya dipisah wildcard, ditandai langsung (`#dn-fund-trackingNo-ganda`), pop-up "Nomor Resi Sudah Diajukan"; pemicu database `dn_cegah_resi_ganda` (migration-resi-ganda.sql). **Des 2026 (2):** rantai flex kartu setinggi layar HANYA di mode Riwayat (`#viewDocNum.dn-lihat-riwayat`) -- versi sebelumnya merusak mode Ajukan (form menciut selebar 0, tiket Nomor Berikutnya turun ke bawah form, riwayat ikut tampil). Riwayat kosong -> paginasi disembunyikan (`renderDocNumPagination(0)`; dulu tertinggal "Menampilkan 1–1 dari 1" milik tab sebelumnya). Pemilih Jadwal Terkait: label tiap jadwal (`dnLabelPerId`), daftarnya saran-jadwal.js. **Des 2026:** KOLOM AKSI = Detail + Cetak + menu "⋯" bertulisan (`dnAksiHtml`), kepala "Aksi" / "Action". SIMPANAN RIWAYAT TIDAK DIKOSONGKAN oleh penulisan / kabar realtime -- ditandai BASI (`dnSimpananBersih(lunak, jenisTerkena)`: hanya jenis yang terkena), jadi pindah tab sesudah rekan kerja menerbitkan nomor langsung tergambar tanpa redup abu-abu lalu dibaca ulang diam-diam; tab terakhir dihangatkan sejak aplikasi dibuka (`dnHangatkanSimpanan`, app-init.js); redup `.is-ganti` menunggu 120 ms. Halaman Nomor Dokumen: penerbitan nomor (dari database, nomor kembar diganti nomor berikutnya -- lihat "Nomor dokumen: ditentukan database"), TAGIHAN GANDA Pengajuan Dana: nomor invoice / billing yang sudah diajukan ditandai merah begitu diketik / terisi dari impor invoice (jeda 300 ms, `dnPeriksaTagihanGandaLangsung` atas daftar `bkAmbilDana`) dengan satu kalimat di bawah kotaknya ("Sudah diajukan di 344/EXIM/DDI/X/2026 (20-10-2026, FEDEX)", `dnTandaiTagihanGanda`); saat Simpan diperiksa lagi ke database (`dnCariTagihanGanda`) dengan pop-up singkat -- pengajuan serentak ditahan pemicu database --; No. Invoice vendor di daftar "Aturan No. Invoice" (bawaan JNE: nomor rekening) tidak diperiksa, Nomor Billing & vendor lain tetap (`dnTagihanBolehSama`, `dnJenisTagihan`; ganti vendor ke / dari vendor itu memasang / melepas tandanya), riwayat (cari -- teks lewat database, kolomnya `DN_KOLOM_CARI` termasuk Doc No Pengajuan Dana (`payload->>docNo`; di tab Summary lewat `fsumSaring`); kata kunci berupa angka juga mencocokkan Nilai / Amount yang tampil, dihitung di aplikasi atas seluruh riwayat (`dnAngkaCari`, `dnCocokCari`) --, status bayar, rentang tanggal Pengajuan Dana menurut Tanggal Terbit / Tanggal Invoice / Jatuh Tempo / Tanggal Bayar -- `DN_DASAR_TANGGAL`; SARINGAN RIWAYAT SEBARIS (docnum.css, `@container dn-riwayat`): tanggal dasar + pemicu rentang & status bayar selebar ISINYA (pemicu tidak direntang -- tanpa ruang kosong sesudah panahnya; margin tumpuk -1px di wadah `.dn-saring-tanggal`, bukan di tombol, supaya teksnya tidak terpotong 1px), kotak cari mengisi sisa baris, kotak cari + muat ulang (+ tombol Export Excel Pengajuan Dana `#btnDnEkspor`, features/fund-export.js) satu kelompok `.dn-cari-grup` (tidak muat -> turun BERSAMA); riwayat ≤560px: tiap saringan selebar baris, panah pemicu di ujung kanan; kolom riwayat Pengajuan Dana di `DN_KOLOM_DANA`, Status Bayar terakhir sebelum aksi karena menempel di kanan, jatuh tempo terlewat ditandai), dan Ubah Isian lewat pop-up -- panel form jenisnya dipinjam ke `#dnEditModal` lalu dikembalikan, draf pengajuan baru di belakangnya dipulihkan utuh. Status bayar (EXIM & Finance) ditulis lewat fungsi database `set_fund_paid(p_id, p_paid_at, p_bukti)` (migration-bukti-bayar.sql; versi dua argumen dari migration-finance-tanda-bayar.sql): hanya `paidAt`/`paidBy`/`paidProof` yang berubah; `p_bukti` selalu dikirim (null tanpa bukti) supaya panggilannya tidak mendua; database yang belum mengenal bukti -> tanpa bukti dicoba ulang dua argumen, EXIM memakai jalur lama (`dnSetelBayarLangsung`), Finance diberi tahu berkas migrasinya. BUKTI BAYAR opsional di kotak Tandai Sudah Dibayar (`dnKlikBayar`): tanggal & lampiran sebaris (dua kolom), berkas diunggah saat Tandai Lunas ke `bukti-bayar/<id>/` di bucket `lampiran-jadwal` lalu rujukannya tersimpan sekali jalan (`payload.paidProof`); simpan gagal -> unggahan dihapus lagi, kotak tetap terbuka (`dnPesanGalatBukti` menunjuk migrasinya untuk Finance yang ditolak Storage). Klip per berkas di dekat lencana Lunas (`dnTautanBuktiBayar`, `.dn-bukti-baris`, semua peran) & baris Bukti Bayar di kotak Detail; membatalkan lunas menghapus berkasnya sesudah tersimpan. Ubah Isian membawa status bayar dari database (`dnPayloadTerbaru`), bukan dari salinan di layar. Riwayat menurut lebar panelnya (container query `dn-riwayat`): riwayat < 560px = kartu ringkas berlabel (`data-label` tiap sel), menengah = tabel bergeser dengan kolom aksi menempel. Baris tab riwayat di ponsel: tepi yang masih bisa digeser memudar. Riwayat di ponsel (kartu, docnum.css): sel Tanggal / Tanggal Invoice / Jatuh Tempo & tanggal Lunas tidak pernah dipecah di tanda hubungnya Tagihan ganda memeriksa SEMUA nomor sebuah pengajuan (`dnNomorTagihan`: No. Invoice utama + invoice / debit note tambahan `payload.dokumen`; `dnDokTagihan` menandai kotak dokumen tambahan yang kembar, `dnLabelTemuan`). Pembaruan realtime di ujung berkas (`dnRtProses`): salinan Pengajuan Dana dipasangi barisnya, tanda "sudah diajukan" seketika, riwayat diam-diam (`renderDocNumHistory({ diam })`), `refreshDocNumPreview(tab, { diam })`, pemberitahuan di pop-up Ubah isian. POLA & DIGIT nomor tiap jenis dokumen bisa diatur (`docNumPolaBerlaku` = bawaan `patternBawaan` atau aturan format-nomor.js); kode tanggal diisi aplikasi (`fnIsiTanggal`), `{SEQ}` diisi database (`next_document_number`, `p_pad`); penerbitan menunggu `formatNomorSiap()`. `submitDocNumRequest(opsi)` mengembalikan `{ nomor, payload }` / `{ galat }` / `{ ganda }`; `opsi.review` (Split Invoice) = kesalahan & tagihan ganda tidak ditampilkan di sini, tanpa toast berhasil & tanpa memindah kursor. Payload Pengajuan Dana membawa `totalManual` (hanya yang masih berlaku); draf & pembukaan nomor lama memulihkannya. Kotak Atur Nomor Urut: keterangan seri berhuruf biasa dengan angka terakhir tebal (`.counter-angka`), [nomor][Simpan][Reset] selalu sebaris, kotak sempit Reset tinggal ikon (container query `kotak-atur`), Format nomor bertumpuk rapi. TAB PR & TAB PO (sesudah Pengajuan Dana; dipisah 19 Des 2026): `DOCNUM_TYPES.pr` (DDI-PR-{YYYYMMDD}-{SEQ}) & `DOCNUM_TYPES.po` dengan deret per role `DOCNUM_SUBTYPES.po` (po / po_purchasing / po_engineering; `DOCNUM_SUBTYPES_SEMUA` = riwayat bertab All, `dnJenisPo`); Purchasing / Engineering / PPIC hanya membuka kedua tab itu (`dnTabBoleh`, `dnTabBawaan` = PR, `bolehUbahDocNum`) dan nomornya terbit lewat `next_po_pr_number` (deret 'po' lama: `next_po_number`; EXIM tetap `next_document_number`; fungsi belum ada = pesan yang menunjuk migration-ppic-pr.sql, `dnGalatMigrasiPo`); kolom riwayat PO (`DN_KOLOM_PO`: No. PR tertaut, barang, nilai, Doc No "belum") & PR (`DN_KOLOM_PR`); aksi riwayat PR: Cetak PR & Buat PO dari PR Ini; pencarian PR / PO di seluruh isian (`dnCocokSemuaIsian`). KECEPATAN TERBIT & TAMPILAN TANPA KEDIP: format nomor, tagihan ganda (Pengajuan Dana) & seri dibaca BERSAMAAN (`Promise.all`) sebelum nomor urut diambil; sesudah nomornya tersimpan form dikosongkan lebih dulu, baru kotak hasil & fokus Salin, "nomor berikutnya" langsung dari nomor urut yang baru dipakai (`dnTampilkanNomorBerikut`, tanpa membaca database & tanpa "001" sementara), riwayat & pratinjau disegarkan di belakang (tombol/toast tidak menunggunya: 5 -> 3 perjalanan ke database). Pratinjau yang dibaca ulang menampilkan nomor urut terakhir yang diketahui (`dnNomorUrutTahu`) atau titik-titik, bukan "001". Riwayat dimuat ulang: tabel lama tetap tampil redup & tak bisa diklik (`#docNumHistory.is-memuat`, redup sesudah 250 ms; jenis/sub-tab lain `.is-ganti` seketika) -- tidak lagi mengempis jadi "Memuat…" (halaman melompat); hanya jawaban permintaan terakhir yang digambar (`dnRiwayatKe`). Realtime: gema nomor terbitan tab ini dilewati (`dnNomorSendiri`, `dnGemaSendiri`); kabar nomor urut yang utuh untuk jenis & seri yang tampil langsung jadi "nomor berikutnya" tanpa membaca database. SIMPANAN & PREFETCH RIWAYAT (lihat "Performa"): `dnKunciRiwayat`, `dnSimpanan` / `dnSimpananAmbil` / `dnSimpananBersih`, `dnAmbilHalaman` (permintaan bersama `dnSedangDiambil`), `dnKueriDasar`, `dnGambarRiwayat` (tabel dari database atau simpanan; `box.dataset.keadaan`), `dnPrefetch` / `dnPrefetchLanjutan` / `dnPrefetchNiat` (pointerover, fokus, sentuhan), sakelar `dnSimpananMati` & `dnPrefetchMati` (uji DOM lama mematikan keduanya); kotak cari `dnCariJalankan` (Enter = sekarang). PINTASAN Ctrl/⌘+S (command-palette.js): di tampilan Ajukan = Terbitkan Nomor, selama pop-up Ubah Isian terbuka = Simpan Perubahan -- sama persis dengan menekan tombolnya (hak, isian wajib, tagihan ganda tetap diperiksa); tidak di Riwayat, tidak saat kotak dialog lain terbuka, tombol yang ditahan (`e.repeat`) & selama menerbitkan (`docNumBusy`) diabaikan; peramban tidak lagi menawarkan menyimpan halaman. VENDOR BEREKENING (`dnSelaraskanRekening`, daftar Aturan No. Invoice -- bawaannya JNE, yang kini tidak memakai nomor invoice): label No. Invoice jadi "No. Rekening" (`.dn-tagihan.is-rekening`), isian Nama Bank (`payload.bankName`, bawaan BWS = nilai HTML-nya, jadi form yang dikosongkan kembali ke BWS) & No. Resi (`payload.trackingNo`, "Tracking Number") tampil & aktif SEBARIS dengannya -- vendor lain: tersembunyi, nonaktif, tidak tersimpan. Penentunya satu: `fundPakaiRekening(p)` (fund-invoice-sama.js; bukan Billing). Cetakan: "Bank No. : <rekening>" + "Tracking No. : <resi>" menggantikan "Invoice No." (`frIsiRujukan`); Groupware: Bank Name / Bank Number di kiri, Tracking Number di kanan atas; Detail: "Nomor Rekening", "No. Resi". TATA LETAK FORM PENGAJUAN DANA: SATU BARIS dari No. Invoice / No. Rekening sampai Lampiran (`.dn-tagihan-baris`, docnum.css) -- kelompok [No. Invoice / Nomor Billing / No. Rekening (+ Nama Bank + No. Resi)][Customer] (`.dn-tagihan`, dasarnya = jumlah dasar isiannya: 282px, berekening 498px) berdampingan dengan kelompok [Tanggal Invoice][Due Date][Mata Uang 84px][Lampiran 88px] (`.dn-tagihan-tanggal`, selebar isinya); form yang terlalu sempit (vendor berekening di bawah ±960px): kelompok tanggal turun UTUH ke baris kedua; ponsel: isian bertumpuk, Nama Bank + No. Resi dan Mata Uang + Lampiran berdampingan. Rincian selebar baris di bawahnya. TIKET NOMOR (rel penerbitan): Nomor Berikutnya (`dnRelSalin`) & nomor yang baru terbit (`tampilkanHasilDocNum`) SATU BARIS -- huruf diperkecil seperlunya sampai `DN_NOMOR_MIN_PX` (`dnPasSatuBaris`; baru sesudah itu pindah baris di <wbr> sesudah "/" & "-", `dnNomorWbr` -- Chrome mematahkan baris di <wbr> walau nowrap), diukur ulang saat lebar tiket berubah (`dnAmatiTiket`, ResizeObserver); nomor terbit & tombol Salin IKON saja (`#btnCopyDocNum`, 32 px) sebaris (`.docnum-result-baris`). |
| `features/docnum-detail.js` | **21 Des 2026:** Pengaturan Cetak CIPL menampilkan Stempel Perusahaan (On / Off; On dengan penanda tangan selain PT DDI = SI saja). **19 Des 2026:** daftar barang PO / PR (`dndBarangPoPrHtml`) bersel `dnd-k-<kolom>` + `data-label` -- di ponsel (blok 575px css/docnum.css) tiap barang bertumpuk berlabel, TOTAL satu baris; spesifikasi & catatan `data-tanpa-judul`; `poSeri` di `DN_DETAIL_TERPAKAI` (nama jenis di kepala); No. Pembelian = PR Tertaut tidak diulang (`dndNilai` "prNo"). **18 Des 2026:** bagian Ekspor Sementara (Temporary Export: koli, berat, jangka, lokasi, tujuan, keperluan, alasan, tabel barang `dndBarangTempHtml`), jadwal tertaut = "AWB · pihak". Kotak Detail pengajuan nomor ("Lihat seluruh isian") untuk keempat jenis dokumen: susunan bagian per jenis (`DN_DETAIL_SUSUNAN`), tabel rincian biaya / daftar barang, dan bagian "Lainnya" untuk isian yang belum terdaftar. Nomor Mobil Delivery Order (`vehicle` + `vehicleExtra`) tampil satu butir per mobil (`dndDaftarKendaraan`) `dndSegarkan(id, dihapus)`: pop-up Detail yang terbuka ikut isi terbarunya (realtime). TOTAL yang disesuaikan manual tampil dengan catatan hitungan sistem & selisihnya (`dndCatatanManualHtml`). PO & PR: dua bagian dengan pilihan bergeser PO | PR (`dndGrupHtml`), daftar barang tanpa kolom yang kosong semua (`dndBarangPoPrHtml`; Qty bersatuan SATU kolom "1 SET" rata tengah `.dnd-tengah`, sama dengan cetakan). Billing: jumlah Rincian Pungutan berlabel "Total PDRI" (BM + PPN + PPH, seperti di form); Nominal format lama tetap "TOTAL". Surat Jalan: "Kendaraan & Sopir" = satu butir per mobil "nomor · sopir" (`sjDaftarMobil`); bagian Tanda Tangan = Mengetahui & Dikirim oleh (PPIC); `receivedBy` (sopir mobil pertama = Diterima oleh) & `driverExtra` tampil bersama mobilnya. SURAT BEA CUKAI (Des 2026): jenisnya tampil dengan nama suratnya (`suratNamaJenis`), bagian Jadwal & Data Kiriman (invoice satu per baris), Perusahaan Penanda Tangan, Penerima Kuasa (PPJK, Keabsahan / Nilai Asuransi disertakan), Pernyataan Nilai Asuransi (Tanggal PIB, Nilai CFR, Nilai Asuransi), Nama & Fungsi Barang + lampiran foto (Storage lewat `fotoIsiGambar`); label ikut moda & jenis surat seperti form (`suratLabel`). |
| `features/po-form.js` | **19 Des 2026: PR & PO DUA TAB.** Form PR (`prPanel`, `prBacaForm` -- Tanggal Permintaan = `prTanggal`, `prValidasi`, `prReset`, `prMuatPayload`, `prSaatDibuka`) & form PO (`poPanel`). LINKED PR di form PO: daftar PR terbit (`poMuatDaftarPr`: doc_type 'pr' terbaru dulu + PO yang sudah menautkannya, paling cepat tiap 15 detik, dipakai bersama), pilihan `poGambarPilihanPr` / ringkasan `poGambarRingkasPr`, `poPilihPr` (PO yang diubah sendiri ditanya dulu, showConfirm), `poBuatDariPr` (tombol riwayat PR), salinan isian PR tersimpan di PO (`poSalinanPr`: prId, prNomor, pr*; diperbarui dari PR-nya tiap daftar dimuat), PO lama ber-PR bawaan (`poPrLama`, `poPrTaut.lama`). SERI NOMOR per role di kepala panel PO (`poSeriRole` = `peranSaya()`, `poTerapkanSeri`). Sebelumnya: dua bagian PR | PO dalam satu form (dibuang bersama `poTampilBagian`); daftar barang PR (Nama, Spesifikasi, QTY BERSATUAN "1 SET", perkiraan harga, Pemasok, Catatan) & PO (Product, Spec, Qty, Unit, Unit Price, Amount; `poBaris`, `PO_FIELD`). PO TERBENTUK DARI PR (`poDariPr`, `poSelaraskanDariPr`): Qty & Unit dipisah dari QTY PR, harga perkiraan ikut hanya bila mata uangnya sama, supplier bila semua barang menyebut yang sama; PO yang diubah sendiri (`poManual`) tidak ditimpa -- tombol "Salin ulang dari PR". Enter turun / Ctrl+Enter menyisipkan baris di bawah baris aktif. Doc No Groupware berpola `DST-<YYMM>-<SEQ>` seperti Doc No pengajuan dana: bawaan `DST-<YYMM>-0000` menurut bulan Tanggal PO, "0000" terpilih begitu kotaknya diklik, tidak tersimpan selama belum diganti, tercetak di PO di kanan judul PURCHASE ORDER (`poDocNoBawaan`, `poDocNoCetak`), Tenggat Waktu = selisih Tanggal PR & Tanggal Masuk (`poHitungTenggat`), departemen bawaan = peran Purchasing / Engineering. Kait form: `poBacaForm`, `poValidasi`, `poReset`, `poFotoDraf` / `poPulihkanDraf`, `poMuatPayload`, `poSaatDibuka`. QTY & Unit rata tengah (css/docnum.css). TATA LETAK (23 Des 2026): kisi form biasa, tiap isian seperempat baris di layar lebar -- kepala PR dan PO, persetujuan, syarat -- jadi kolomnya sejajar dari atas ke bawah; menyusut ke dua / satu per baris seperti form lain. PO: Shipment `.s2`, Carrier `.s4`; tanda tangan tiga `.s4`. QTY & SATUAN: dua kotak di PR & PO (`PO_FIELD.pr` kini membawa `satuan`, qty angka), tampil bersama "1 SET" di cetakan & Detail (`poQtyTeks`); PR lama yang menyimpan qty teks bersatuan ("1 SET") dipecah saat dibaca -- payload, draf, hitungan, cetak (`poPrBaku`, dipanggil `poBarisBersih`, `poJumlahBaris`, `poGambar`), database tidak perlu diubah. Label telepon kedua pihak "TEL". |
| `features/po-print.js` | **19 Des 2026:** `cetakPr(rowId)` mencetak PR dari tab PR (No. Pembelian = nomor PR bila PR kertas tidak bernomor, `poNoPembelian`); `cetakPoPr` menawarkan varian PR hanya bila PO membawa PR (`poPunyaPr`: tertaut atau PO lama), PR-nya dari salinan di PO (`poVarianPr`). **12 Des 2026 (malam):** margin PR seperti cetakan CIPL (padding `.tt-hal` 10 mm; dulu 25,4 mm atas & bawah, 12,7 mm kiri & kanan): atas, kiri & kanan 10 mm (sama; bidang cetak 190 mm), bawah 20 mm = 10 mm di bawah kaki formulir (`PR_KAKI_BAWAH`) + kaki dua baris + jarak ke bingkai, sisi 12,7 mm tetap -- tinggi yang dilepas diambil kotak Catatan. Kaki formulir (CF-702-03 REV: 0 / Classified as Confidential | PT Dynamic Design Indonesia) kini KAKI HALAMAN seperti label PO: `.pr-kaki-cetak` position: fixed di dasar setiap halaman saat dicetak, `.pr-kaki-layar` di kaki tabel `.halaman` untuk pratinjau (dulu di dalam `.lembar`, hanya di akhir halaman terakhir). "※ Total Harga" PR tidak lagi berulang di dasar tiap halaman (tfoot `table-row-group`, sama dengan TOTAL PO). **12 Des 2026 (sore):** WARNA = palet cetak CIPL (`PO_WARNA`, salinan `DD_WARNA`: navy #1F2A44, teks #222, abu-abu #777, garis #C8C8C8 / #E2E2E2, latar label & zebra #FAFAFA, TOTAL #EEEEEE, bingkai #222 0,5 mm); tabel barang No. | Item Description | Spec | Qty | Unit | U/Price | Amount -- TANPA kolom Others (`PO_KOLOM_BARANG` [6, 26, 15, 9, 9, 20, 22]; kotak-kotak lain tetap di kisi `PO_KOLOM`, garis A:B & A:D tetap segaris). **12 Des 2026:** GARIS TEPI mengelilingi seluruh isi PO seperti PO bertanda tangan pengguna (`.lembar.po` border `PO_BINGKAI` 0,4 mm, isi masuk `PO_BINGKAI_DALAM` 3 mm, pita perusahaan menempel di bingkai lewat margin negatif; `box-decoration-break: clone` -- PO berlanjut berbingkai utuh di tiap halaman, cadangannya ikut dihitung `poTataHalaman`). MARGIN PO meniru PO bertanda tangan pengguna (cetakan Excel margin Normal): atas 18, kiri-kanan 18, bawah 25 mm (`PO_MARGIN` {atas, bawah, sisi}; PR tetap 25,4 / 12,7); baris barang SEBANYAK BARANGNYA (tanpa 17 baris pengisi; PO tanpa barang = satu baris kosong); TOTAL ORDER AMOUNT tidak berulang di tiap halaman (`.po-barang tfoot { display: table-row-group }`); kotak Terms & Authorized Signature tetap di DASAR halaman terakhir -- satu halaman lewat ruang lentur, berlanjut lewat `poTataHalaman` (`siapkan` varian PO: lembar ditinggikan N bidang cetak dikurangi cadangan tiap pindah halaman = kepala tabel yang diulang + baris tertinggi, tidak pernah tumpah ke halaman kosong); ATTN / TEL di kotak Vendor & Ship-To = tabel kecil `.po-lb` label | : | nilai (titik dua segaris, lipatan sejajar; gayanya berawalan `.po table.po-lb` supaya `.po-kirim td` tidak menimpanya); "Classified as Confidential" (`PO_RAHASIA`) di KIRI BAWAH SETIAP HALAMAN: cetak = `.po-rahasia-cetak` position: fixed (diulang peramban di tiap halaman, juga halaman terakhir yang pendek), pratinjau layar = `.po-rahasia-layar` di kaki tabel .halaman (fixed akan melayang di bingkai pratinjau yang digulir), dasar teks 11 mm dari tepi kertas (`PO_RAHASIA_BAWAH`). Uji: qa/po-pr-test.js. **Des 2026:** judul PURCHASE ORDER & Doc No masuk 3 mm dari tepi garis navy (`.po-judul` padding); kepala Ship-To..Order Remarks rata tengah (`.po-label.po-c`), isi rata tengah kecuali Delivery Address & Order Remarks. CETAK PO & PR (`cetakPoPr`: satu kotak cetak, pilihan bergeser PO | PR); A4 tegak, tabel `.halaman` berulang, `@page` margin 0, isi PENUH sampai margin bawah; margin per jenis `PO_MARGIN` -- `poCetakCss(jenis)`. PO MENGIKUTI FORM EXCEL PENGGUNA ("Document_Form_Purchase_Order_Eng_Version"), WARNA NAVY `PO_NAVY` #1F3864, margin 10 mm keliling, satu A4 untuk 17 baris barang (lebih dari itu tabelnya berlanjut & kotak bawah pindah ke halaman 2): pita navy PT. DYNAMIC DESIGN INDONESIA + alamat HQ | Bandung Branch (`PO_KOP`); PURCHASE ORDER | DOC NO GROUPWARE `DST-YYMM-SEQ` di tempat tulisan "OFFICIAL PROCUREMENT DOCUMENT" form-nya, tebal 11,5 pt tanpa label (`.po-docno`, `poDocNoCetak` -- bawaan `DST-YYMM-0000` selama belum diisi); VENDOR (SUPPLIER / SELLER) (nama, alamat, ATTN, TEL) | BUYER & ORDER INFORMATION: PO Number (tebal), PO Date "Dec 03, 2026" (`poTglPo`), Buyer, Delivery & Payment Terms; Ship-To (alamat, ATTN & Tel pembeli) | Shipping Mode / Port of Loading | Final Destination | Order Remarks; tabel No. | Item Description | Spec / Model | Qty | Unit | Unit Price (<mata uang>) | Amount (<mata uang>) | Others berlebar kolom form-nya (`PO_KOLOM`), berselang-seling, paling sedikit 17 baris -- nomor No. hanya di baris yang berisi barang, baris pengisi kosong, TOTAL ORDER AMOUNT bergaris ganda navy; TERMS & ORDER CONDITIONS (`PO_SYARAT`) | AUTHORIZED SIGNATURE menempel di margin bawah (`.po-lentur`) -- "For and on behalf of ..." di atas, ruang tanda tangan & cap melentur, nama & jabatan di dasar kotak (`.po-ttd-isi`, flex setinggi kotak), tanpa garis samar di dalamnya dan tanpa baris Date; garis navy tebal dasarnya tetap. UANG BER-FORMAT AKUNTANSI (`poAkuntansi`, `poAkuntansiHtml`, sel `.po-akt`): simbol di tepi kiri, angka rata kanan, dua desimal tetap (IDR / JPY / KRW tanpa desimal), nol "-", minus dalam kurung -- Unit Price, Amount & TOTAL; harga kosong = sel kosong. Notify Party, Carrier & SAY tidak tercetak (isiannya tetap di form). PR (formulir CF-702-03, margin 25,4 / 12,7 mm, tidak berubah): tanpa kolom Satuan, QTY bersatuan (dari dua isian), NO hanya baris berisi, baris yang seluruhnya kosong tanpa "-", paling sedikit 10 baris; rincian pemohon sejajar kalimat "Dengan ini kami mengajukan..." tanpa menjorok. Uji: qa/po-pr-test.js. |
| `features/po-groupware.js` | **12 Des 2026 (sore):** warna palet cetak CIPL & PO (navy #1f2a44, garis #c8c8c8, latar #eeeeee / #fafafa, teks #222); kolom Spec & U/Price. **12 Des 2026:** judul PURCHASE ORDER rata tengah; kepala = PO Number | PO Date, PR Number | PR Date (`prNo`, `prTanggal`), Total Order selebar baris (Doc No Groupware tidak lagi); ATTN, TEL, Buyer, Delivery & Payment Terms = tabel kecil `table.lb` label | : | nilai (titik dua segaris, nilai panjang terlipat sejajar -- tabel, bukan grid, supaya bertahan di editor Groupware); Items tanpa kolom Others, lebar kolom tetap (colgroup 6/27/21/8/8/15/15 %); Attachment hanya "Purchase Order" & "Purchase Request" (tanpa nomor). SALIN GROUPWARE PO (menu Aksi riwayat PO & PR, `[data-copy-po-groupware]`, modul tunda): KODE HTML satu PO disalin sebagai teks (`copyToClipboard`) untuk mode HTML editor Groupware, bergaya sendiri `.pogw` dengan LEBAR PALING BESAR 900 px seperti templat Pengajuan Dana (`GW_GAYA .inv`): kepala PURCHASE ORDER (No. & Tanggal PO, Doc No `poDocNoCetak`, Total Order), 1. Vendor & Buyer berdampingan (Buyer, Delivery & Payment Terms), 2. Shipping (Ship-To, Shipping Mode / Port of Loading & Final Destination rata tengah, Order Remarks), 3. Items + TOTAL ORDER AMOUNT format akuntansi (`poAkuntansi`), 4. Attachment (PO, PR bila ada). Semua teks data di-escape. Uji: qa/po-pr-test.js |
| `features/pr-ocr.js` | UNGGAH PDF / GAMBAR PR -> FORM (tombol & seret-lepas ke panel PR; 19 Des 2026: mengisi form PR saja -- PO dibuat lewat Linked PR): PDF berlapis teks dibaca langsung (`prKataDariPdf`), scan lewat OCR (`ocrBacaBerkas`, 2 halaman). `bacaPrHalaman` membaca menurut TATA LETAK relatif terhadap patokan kepala tabel (NO & Catatan): dua bentuk formulir (asli bersatuan / cetakan aplikasi, `PR_TATA`), baris barang dari jarak antar nomor, kotak info, kepala ("Label : isi"), Catatan, persetujuan (Disusun nama + tanggal; paraf tulisan tangan tidak ditebak). Tanggal D/M vs M/D dipastikan tanggal acuan (`prTanggalIso`). `prIsiForm` mengisi form PR (Tanggal Permintaan dari tanggal PR); QTY terbaca ke DUA isian (qty angka + satuan) seperti form-nya. Uji dengan kata ber-koordinat NYATA (qa/fixtures/ocr-pr-halaman.json). |
| `features/pemohon-akun.js` | DROPDOWN PEMOHON / DRAFTER -- daftar tetap di semua form Nomor Dokumen (Invoice, Delivery Order, Pengajuan Dana, PO & PR): hanya Yogi Firgiawan (bawaan, `PEMOHON_UTAMA`) & Ahmad Riyan (`PEMOHON_BAWAAN`); akun tidak menambah pilihan. Pilihan sendiri / nama pengajuan lama yang sedang diubah dipertahankan (`pemohonIsiSelect`, `data-dn-lawas`). |
| `features/do-muatan.js` | **30 Des 2026, baru (modul tunda):** BARANG PER MOBIL di surat jalan: `muatBaca` / `muatTulis` ("1-6, 9" <-> [1..6, 9]), `muatKelompok`, `sjMuatan(p, jumlah)` (dipakai kedua cetakan), dan daftarnya di form (`#doMuatan`): bagi rata, pesan, pindah saat Input Manual. Uji: qa/do-muatan-test.js |
| `features/vehicle-list.js` | **30 Des 2026:** kotak Barang tiap mobil (`[data-veh-muat]`, isinya do-muatan.js). KENDARAAN & SOPIR di pengajuan Delivery Order: dua mobil = dua sopir, jadi tiap baris = [nomor mobil][nama sopir] di bawah kepala berlabel dua (No. Kendaraan | Sopir + tombol "+ Nomor Mobil", `.veh-kepala`). SOPIR = "Diterima oleh" surat jalan (sopirlah yang menerima barang dari PPIC; "Dikirim oleh" = PPIC, tetap di bagian tanda tangan). Baris pertama memakai kunci lama -- `data-dn="vehicle"` + `data-dn="receivedBy"` (dulu kotak "Diterima Oleh" di bagian tanda tangan; kini sopir mobil pertama) -- jadi pengajuan lama terbaca tanpa migrasi data; mobil kedua dst. `[data-veh-extra]` + `[data-veh-sopir]` disimpan sebagai `vehicleExtra` + `driverExtra` sejajar (`kendaraanTambahKotak(nopol, sopir)`, `setKendaraanExtra(daftar, sopir)`, `kendaraanSopirTambahan()`; dibaca `readDocNumForm`, ikut draf & pop-up Ubah Isian). Begitu ada mobil tambahan `.dn-kendaraan.ada-extra` menyisihkan lajur tombol hapus di semua baris & kepala (tanpa :has). Kotak sopir bersaran nama (`#dnTtdList`). Enter tidak diambil alih -- mobil -> sopirnya -> mobil berikutnya -> Alamat Tujuan. Pasangan mobil + sopir: `sjDaftarMobil()` (`features/surat-jalan-print.js`: pasangan kosong dibuang, nomor kembar sekali), dipakai form, cetakan per sopir & detail ("B 1234 XY · Budi"; `sjDaftarKendaraan()` tetap daftar nomornya saja) |
| `features/ttd-bawaan.js` | "SIMPAN PENANDA TANGAN": tombol `[data-ttd-simpan="fund"\|"do"]` di judul bagian penanda tangan (Pengajuan Dana: `checkedByName/Role`, `approver1Name/Role`, `cfoName/Role`; Surat Jalan Export: `knownBy`, `sentBy` (PPIC) -- `TTD_BAWAAN_ISIAN`; sopir = Diterima oleh bukan bawaan) menjadikan isian yang tampil bawaan setiap pengajuan baru untuk semua pengguna: report_settings `TTD_BAWAAN_KUNCI` (`ttd_bawaan_fund` / `ttd_bawaan_do`) + salinan peramban `exim.ttd.bawaan.<jenis>` (gagal menyimpan ke database = tetap berlaku di peramban ini + toast). Diterapkan ke `defaultValue` (`ttdBawaanTerapkan`; `resetDocNumForm` mengembalikan isian ke situ): isian form baru yang belum diubah ikut berganti, form yang sedang dipinjam pop-up Ubah (`dnUbahSesi.tab`) tidak. `ttdBawaanMuat()` tiap halaman No. Dokumen dibuka & lewat realtime; `ttdBawaanSegarkan(jenis)`: ikon tombol tercentang (`.is-tersimpan`) bila isian = bawaan. Dimuat sesudah docnum-view.js (MODUL_TUNDA) |
| `features/cipl-tata.js` | **21 Des 2026:** STEMPEL DI SEL (`ttStempelHtml`): sel ber-`stempel` (tanda tangan CIPL) berpegangan relative dan menggambar stempelnya melayang di ruang kosong di bawah baris teksnya (tengah / kiri sejajar teks), diperkecil bila ruangnya pendek. **12 Des 2026 (malam):** label bertitik dua (`TT_LABEL_TITIK_DUA`) boleh diawali bintang ("*BANKER", "*ACCOUNT NO."). `ttBelahKolom(kolom, xMm, toleransi)` kini membelah menurut LETAK (mm dari tepi kiri kolom pertama) & mengembalikan letak batasnya; indeksnya dicari `ttKolomDi(kolom, xMm)` -- beberapa belahan berurutan tidak saling menggeser indeks. `ttBulatkan` membulatkan kolom lewat BATAS-nya (jumlah berjalan): tiap batas paling jauh 0,5 px dari rancangannya (dulu selisih pembulatan ditumpuk ke kolom terlebar). **12 Des 2026:** `ttDokumenHtml(judul, daftar, { kaki })` / `ttHtml(T, kaki)`: teks kecil kiri bawah TIAP halaman (`.tt-kaki`, absolut di `.tt-hal`): di margin bawah, 2 mm di bawah bidang cetak, sejajar tepi kiri bingkai tabel (yang rata tengah) -- dipakai cetak CIPL untuk "Classified as Confidential". Model kisi lembar cetak CIPL (kolom mm, baris pt, sel gabungan, garis per sisi) -> `ttHtml` (cetak). Pemotongan baris & huruf yang dikecilkan dihitung dari metrik Arial / Times (`TT_METRIK`); `ttBungkus` / `ttUkuranPas` juga dipakai unduhan Excel untuk tinggi baris. `ttExcel` = replika kisi (satu baris teks = satu baris Excel, `ttExcelRuns`) -- kini hanya untuk model tanpa spek; `ttExcelHurufNormal` (huruf Normal Arial 11) & `ttXlHurufPengancarBaris` (huruf pengancar AutoFit) dipakai unduhan CIPL SEL `pilih` (nama barang GOODS DESCRIPTION, ciplTataFormal): baris-barisnya `position: relative` -- digambar sesudah teks lain halaman, jadi di PDF hasil cetak nama barang jadi baris teks sendiri: klik tiga kali di penampil PDF Chrome / Edge memilih nama barang saja (dulu seluruh baris tabel: No, Qty, harga), seret melintasi beberapa nama = daftar nama per baris; tampilan tidak berubah. Klik ganda tetap satu kata (penampil itu memutus kata di spasi & "/"). Uji: qa/cipl-pilih-test.js. |
| `features/cipl-print.js` | **21 Des 2026:** stempel perusahaan di sel tanda tangan CI / PL (`ttd.stempel`, dari `ciplTtdUntuk`) dan di ruang tanda tangan SI di atas "Authorized Signature" (`ciplSiData().stempel`; ruangnya `CIPL_SI_RUANG_TTD`, mengikuti sisa halaman). **18 Des 2026:** `ciplCetakDokumen(judul, row, shipment)` -> CI, PL, Name Plate (A3 bernama), Name Plate 2, SI dalam satu dokumen (tanpa data name plate: CI, PL, SI); kepala Goods Description menurut Mold / Non-Mold (`ciplKepalaBarangCetak`), tanda tangan "For and on behalf of" dari isian (`ciplTtdCetak`), Other References BANKER / ACCOUNT NO. di CI komersial (`ciplKotakRefLain`); Goods Description rata tengah & dibungkus (`tb.lega`, `CIPL_LEGA_BARANG`); SI untuk semua tata letak bila saklarnya On. **12 Des 2026 (malam, 2):** KERAPATAN BERTAHAP (`CIPL_RAPAT`, `ciplTataFormal` -> `ciplTataFormalRapat(spek, R)`): lembar CI / PL yang lebih tinggi dari satu halaman dirapatkan dulu (jarak dalam baris barang, jarak antarbagian, baris alamat & kotak kiri bawah, ruang pengisi, lalu huruf barang 8 pt) -- lebarnya tetap penuh -- baru diperkecil (zoom) bila tahap terakhir pun tak muat; sisa ruang tahap yang muat dikembalikan ke jarak dalam baris barang. Model mencatat `rapat`, `padIsi`, `padIsiBiasa`, `nBarang`. Kotak kiri bawah: semua kotak SAMA LEBAR (selebar isi terlebar); kotak `sejajar` -- label bertitik dua sekotak sejajar; kotak `lanjutan` -- baris tanpa label sesudah baris berlabel menjorok sejajar awal isinya (keduanya hanya Other references Kumho; Packing details apa adanya). Tanggal Sailing on or About KAPITAL ("3 OCT 2026") seperti tanggal invoice & sel Excel-nya. **12 Des 2026 (malam):** isi CI & PL lebih lebar -- jarak isi ke bingkai kiri & kanan `DD_JARAK_SISI` 3 mm (dulu 6 mm; atas & bawah tetap 6 mm), `DD_ISI_MM` 182,94 mm (dulu 176,94; unduhan Excel ikut). Kotak rincian ke-4 lembar Dynamic Design (Sailing on or About / Remarks) 20% (dulu 28%), 8% sisanya dibagi rata ke tiga kotak di kirinya (`DD_RINCI_PERSEN`, spek `rinciPersen`: batasnya membelah kolom kisi sendiri; Kumho tetap mengikuti kisi -- kotak ke-4-nya Final Destination). `ciplTataFormal` memetakan kisi menurut letak (`ttKolomDi`); kotak Document reference memakai `cTgl` (kisi 7). Nama berkas "Save as PDF" cetak CIPL = nomor CIPL saja (`ciplNamaBerkas`, sama dengan unduhan Excel), tanpa "COMMERCIAL INVOICE" di depannya. **12 Des 2026:** cetak CIPL (CI, PL & SI) berlabel "Classified as Confidential" di kiri bawah tiap halaman (`CIPL_KAKI` -> `ttDokumenHtml(..., { kaki })`). Cetak Commercial Invoice, Packing List (& Shipping Instruction Dynamic Design) dari pengajuan nomor + jadwal tertaut. Profil pelanggan memilih tata letak; `ciplDaftarTata` = daftar lembar untuk cetak & Excel. `ciplProfilCocok(nama)` = profil yang namanya cocok (`kunciAlnum`) atau null (`ciplProfil` jatuh ke profil Korea); profil juga membawa `isianPihak` -- Skema Invoice & pihak bawaan form Permintaan Nomor (Kumho: Third Party, Pembeli = penjual Korea; Penjual tidak dibawa profil mana pun -- selalu blok baku). Kotak pihak dari isian Pihak pengajuan: Shipper/Exporter = blok BAKU untuk SEMUA customer (`ciplShipperBaris()` = `CIPL_SHIPPER` kapital, di CI, PL, SI & Excel, Dynamic Design maupun Kumho, apa pun isian Penjual tersimpannya -- isian itu tidak dipakai lagi untuk mencetak), Consignee = Penerima (`ciplKonsigneeBaris`), Buyer = Pembeli bila Third Party Invoice & berbeda dari Penerima (`ciplPembeliBaris`); tata letak Third Party: [Shipper \| Referensi dokumen + Notify] lalu [Consignee \| Buyer] (`ciplDdKartu`). Kotak Packing details Packing List (`ciplRincianKemasan`, satu sumber untuk cetak, Excel, Dynamic Design & Kumho) = teks packing + baris DIMENSION (`ciplVnDimensi`) + MEASUREMENT (jumlah M³) + "N PACKAGES" (`ciplTotalKoli`). Baris DIMENSION mengikuti kolom **Kemasan** (`ciplKoliBarang`, angka pertama di kolom itu) dan **Jenis Kemasan** (`ciplJenisKemasanBarang`, lalu huruf sesudah angka di kolom Kemasan, lalu jenis barang di atasnya, lalu BOX) tiap barang -- bukan jumlah baris barang; singkatan `ciplSatuanKemasan` (BOX = BX, PALLET = PLT, CARTON = CTN, PACKAGE = PKG, CRATE, CASE, DRUM, ROLL; kode CEISA & jamak dikenali, selebihnya ditulis apa adanya) TABEL BARANG CI / PL Dynamic Design bergaya lembar Kumho (`ciplDdTata`): NO \| GOODS DESCRIPTION + sub-judul "Description info : PTN, SIZE, MOLD NO" (nama utuh, `itemDisplayName` -> `b.uraian` dari `ciplBarisBarang`) \| QTY \| UNIT \| UNIT PRICE & AMOUNT (PL: NET WT. & GROSS WT.); HS Code tidak per baris -- ditulis SEKALI sebagai butir kartu DOCUMENT REFERENCE (`ciplRefHsCode`, sesudah No. Invoice & PO, sebelum Notify; HS berbeda dipisah koma; satu HS angka murni = sel angka di Excel lewat `nilaiExcel`). Shipping Instruction tetap menulis HS Code-nya sendiri. TERMS OF DELIVERY BERTEMPAT (`ciplSyaratKirim`): kode incoterm saja ("CIF") dicetak dengan tempatnya -- kelompok C & D pelabuhan TUJUAN ("CIF - BUSAN"; lembar Vietnam: pelabuhan bongkar, "CIF - HOCHIMINH"), EXW/FCA/FAS/FOB pelabuhan MUAT ("FOB - JAKARTA"); isian yang sudah bertempat dibiarkan. Cetak & Excel sama (satu data rincian). |
| `features/cipl-vn-print.js` | **18 Des 2026:** kepala barang, Other References (`ciplKotakRefLain(row, CIPL_VN_BANK)`) & tanda tangan ikut Pengaturan Cetak CIPL; Goods Description rata tengah (`lega`). **12 Des 2026:** rincian diurutkan seperti B/L -- baris 1 Vessel / Flight, Port of Loading, Port of Discharge, Final Destination; baris 2 Departure Date (tepat di bawah kapalnya, KAPITAL), Terms of Delivery, Terms of Payment, Country of Origin; lebar kotak menurut isi khasnya (`CIPL_VN_RINCI_PERSEN` [25.5, 23.5, 23, 28]); nama kapal & pelabuhan satu baris (`rinciSatuBaris`). Other references: titik dua sejajar, nama cabang / SWIFT / nama rekening menjorok sejajar awal isi (`lanjutan`), selebar Shipping marks. Lembar 18 barang kini satu halaman TANPA diperkecil (kerapatan bertahap, cipl-print.js). CIPL Kumho (layout "vn") bergaya Dynamic Design lewat penyusun yang sama (`ciplTataFormal`); isi khas Kumho tetap (Seller, L/C, notify, marks "C# : 8-1"). Nama barang = Description + Pattern + Size + Mold No. Consignee & Seller (= Pembeli) diambil dari isian Pihak pengajuan bila terisi, selain itu bawaan profil; Shipper = blok baku semua customer (`ciplShipperBaris()`, cipl-print.js) -- tulisan shipper Kumho sendiri (`CIPL_VN_SHIPPER`, "Desa/Kelurahan") dihapus. `ciplVnDimensi(items)` = baris DIMENSION Packing List (dipakai juga lembar Dynamic Design): peti seukuran & sejenis digabung, jumlahnya DIJUMLAHKAN dari kolom Kemasan tiap barang ("120 * 122 * 71 (cm) * 4 BX", "100 * 100 * 90 (cm) * 2 PLT"); ukuran sama tapi jenis beda = baris sendiri; urutan = kemunculan pertama. Barang yang kolom Kemasan-nya kosong ("↳ ikut" = satu kemasan dengan barang di atasnya) tidak menambah hitungan, jadi jumlah semua baris = "N PACKAGES". Hanya data lama yang sama sekali tak mencatat jumlah kemasan memakai qty (satu set = satu peti, sama dengan CBM & total PACKAGES Kumho). `computeItemCbm` tidak diubah |
| `features/cipl-excel.js` | **21 Des 2026:** `ciplXlStempel` -- PNG stempel di lembar CI / PL (ruang tanda tangan, rata tengah) & SI (di atas "Authorized Signature"), ukuran & letak seperti cetakan. **18 Des 2026:** lembar "NAME PLATE 2" (`np2XlLembar`) sesudah NAME PLATE. Unduh CIPL sebagai Excel (`ciplBukuKerja`): lembar kerja dari spek / data yang sama dengan cetakan (`ciplDaftarTata` -> `T.spek` / `T.si`; `ciplXlFormal` CI & PL, `ciplXlSi` SI) -- kolom = kolom tabel barang, satu barang satu baris, rumus Amount & TOTAL, sel tanggal, pengancar AutoFit di luar area cetak, A4 1 halaman lebar dengan kepala tabel berulang; nama berkas = nomor invoice; satu unduhan pada satu waktu. Lihat "CIPL: satu sumber untuk cetak & Excel" |
| `features/name-plate.js` | **24 Des 2026:** Name Plate 2 tercetak walaupun beratnya belum diisi (barang tanpa jumlah kemasan yang labelnya lebih dari `NP2_MAKS_TANPA_KEMASAN` cukup satu label). **18 Des 2026:** untuk SEMUA invoice (`npBolehDibuat`); celah tipis antar plat seperti lembar contoh (19 Des 2026: `NP_UKURAN.jarak` 1,5 mm, Excel `NP_UKURAN_XL.barisCelah` 2 x 2,1 pt; Name Plate 2 `NP2_UKURAN.jarak` 1,6 mm / `celahPt` 4,5 pt; tiap plat berbingkai sendiri); `npCetakBagian(model, {bernama})` (halaman `@page np` A3 di dokumen CIPL), `npCetakUntukCipl`; NAME PLATE 2 (`NP2_UKURAN`, `np2Model`, `np2CetakBagian`, `np2XlLembar`): satu label per barang (ITEM, CARTON, SHPR, CNEE, DEST, CI NO), warna Pengaturan Cetak CIPL; saklar `npAturOn`; 19 Des 2026 (siang): A3 TEGAK, 3 label per lembar selebar Name Plate 1 (277 mm) -- ukuran contoh diperbesar seragam `np2Skala()` (x2,053), `NP2_CETAK` (kertas, margin, per halaman), `@page np2`; Excel A3 skala 205%, pindah halaman tiap 3 label (dulu 4 per A4). **12 Des 2026:** cetak A3 TEGAK, LIMA baris name plate per lembar, berurutan (plate 277 x 76 mm, jarak 5 mm, margin 10 mm -- `NP_UKURAN`, `NP_PER_HALAMAN`, `npHalamanCetak`; kotak cetak `kertas: "a3"`). Sebelumnya (Des 2026, panduan pengguna): cetak A3 MENDATAR, satu lembar per box (4 copy, 400 mm, jarak 5 mm, margin 10 mm), titik dua segaris (`npKolomPlatHtml`: label | : | nilai), kotak Carton No. tidak dicetak; TYPE = ukuran + nomor mold yang diketik di kolom Ukuran (`npPisahUkuran`); lembar NAME PLATE Excel CIPL satu plate per Carton No. (`NP_UKURAN_XL`). Halaman: kolom Net / Gross sebelum Tanggal produksi, Side & B/R lebih lebar, Ctrl+F = Cari baris (`npTerapkanCari`). BERAT PER BOX & NAME PLATE CIPL Kumho (modul tunda, sesudah cipl-excel.js): `npAngka` (isian berat, penjumlahan ala sel Excel), `npHitung` (N/W = Tread + Side + B/R, GW = N/W + BOX), `npBulat` (ROUND Excel), `npIdentitas` (Pattern / Size / Mold No dari kolom CEISA atau Uraian), `npJumlahBox`, `npCocokkan` (baris tersimpan -> barang lewat nama), `npModel` (satu model untuk halaman, PL, cetak & Excel), `npBeratPl` (berat PL per barang, dibulatkan untuk profil `beratPlBulat` -- dipakai `ciplVnTata`), `npDokumenHtml` / `cetakNamePlate` (A3 tegak, 5 per lembar), `npXlLembar` (lembar Excel NAME PLATE), `npRingkasPayload` (pop-up Detail). Lihat "Berat per box & name plate" |
| `views/name-plate-view.js` | **18 Des 2026:** terbuka untuk semua invoice (pesan khusus Kumho dibuang). **Des 2026:** kotak Cari baris 300px: kosong = kanan 32px (placeholder utuh), berisi = kanan 108px untuk hitungan "2 dari 18" + tombol × aplikasi (`.search-clear`, × bawaan type="search" disembunyikan); ponsel: kotak cari sebaris penuh, Upload & ? di bawahnya. Halaman `#/nameplate/<id>` (`bukaHalamanNamePlate`, dipanggil router): tabel berat per box (kotak isian Tread, Side, B/R, BOX, tanggal; N/W, GW & PL dihitung langsung tanpa menggambar ulang kotaknya), tempel dari Excel (`npTerapkanTempelan`), UPLOAD EXCEL (`npUnggahExcel` -> `npXlTabelBerat` / `npXlTeks`; tombol `#btnNpUnggah` + `#npBerkas`, atau seret berkas ke panel), pop-up Cara kerja (`#btnNpBantuan` -> `#npPanduanModal`), samakan baris 1 (judul kolom; di kartu deret `.np-samakan-baris`), pengaturan name plate (Material, Edition/CAV, copy per box) + contoh, Simpan (`npSimpan`: payload `namePlate` + `npSelaraskanJadwal`), Cetak, pembaruan realtime (`npNomorBerubah`, `npJadwalBerubah`). Gaya: css/docnum.css (BERAT PER BOX & NAME PLATE) |
| `features/cipl-atur.js` | **23 Des 2026:** kelima sakelar (Stempel, Name Plate, Name Plate 2, Shipping Instruction, Other References) bawaannya On & tidak dikunci; penjelasannya di satu tanda tanya di samping judul "Ikut Dicetak Bersama CIPL". **21 Des 2026:** isian `ciplStempel` (sakelar Stempel Perusahaan, bawaan On; invoice lama tanpa isian = Off, `ciplAturStempelLama`), `ciplAtur().stempel`, `ciplTtdUntuk` membawa `stempel` bila On & penanda tangannya PT DDI, `ciplStempelSi`, contoh stempel & keterangan "hanya di SI" bila PT-nya lain (`ciplAturStempelUi`). **18 Des 2026, baru (modul tunda, sesudah name-plate.js):** PENGATURAN CETAK CIPL di form invoice (`[data-dn="cipl*"]`): `ciplJenis` Mold / Non-Mold (sub-judul "Description info : PTN, SIZE, MOLD NO" di kepala Goods Description, `ciplKepalaBarang`), `ciplTtdPt` (nama PT di "For and on behalf of", bawaan PT. DYNAMIC DESIGN INDONESIA, `ciplTtdUntuk`), `ciplBanker` / `ciplRekening` (Other References `*BANKER :` / `*ACCOUNT NO. :` -- hanya CI komersial & bila diisi, `ciplRefLainBaris`; Non-Commercial menyembunyikannya), saklar `ciplNamePlate` / `ciplNamePlate2` / `ciplSi` / `ciplRef` (bawaan On), `ciplWarnaNp2` (bawaan `CIPL_NP2_WARNA` #F2DCDB). `ciplAtur(row)` membaca payload (data lama = bawaan). PRESET: report_settings kunci `cipl-pengaturan` `{preset:[{nama, isian}], bawaan}` (realtime, `RT_PENGATURAN`): pilih / simpan ("Jadikan bawaan") / hapus; form baru memakai bawaan; preset bernama seperti Customer dipakai saat Customer dipilih, selain itu profil pelanggan (`isianCipl`, mis. bank Kumho) mengisi bank yang kosong. Uji: qa/name-plate-test.js. |
| `features/cipl-stempel.js` | **21 Des 2026, baru (modul tunda, sebelum cipl-tata.js):** STEMPEL PERUSAHAAN di tanda tangan CIPL (juga kotak Delivered by Surat Jalan Lokal; `stempelPasangContoh` memasang gambar contoh di semua sakelar `img.cipl-stempel-contoh`). `STEMPEL_DDI_SVG` (vektor: monogram "dd" merah dari geometri logo kop yang dicocokkan -- garis = 2 x celah, tepi dalam garis terdalam = 1 celah, pusat kait kanan 1 celah di atas kait kiri -- dan teks "dynamic design / indonesia" Orbitron Black (OFL) dilebarkan & dimiringkan, sudah menjadi garis), `STEMPEL_DDI_SRC` (data URI untuk cetakan), `STEMPEL_DDI_PNG` (720 px, untuk Excel), `STEMPEL_DDI_RASIO`, ukuran `STEMPEL_CIPL_MM` 30 / `STEMPEL_SI_MM` 30, `stempelPtDdi(nama)` (hanya PT DDI), `stempelSpek(tinggiMm, letak)`. Dipakai cipl-atur.js, cipl-print.js, cipl-tata.js, cipl-excel.js. Uji: qa/cipl-stempel-test.js. |
| `app-init.js` | Titik masuk aplikasi — memanggil `loadShipments()` |
