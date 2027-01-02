"use strict";

/* ==================================================================
   ISI USER MANUAL (26 Des 2026) -- halaman #/panduan

   Hanya teksnya; tampilannya di js/views/panduan-view.js, gaya di
   css/panduan.css. Dimuat begitu halamannya dibuka (MODUL_PANDUAN,
   core/modul.js), jadi tidak membebani halaman lain.

   Tiap teks = [Indonesia, English]. Boleh <b> (nama di layar) & <kbd>
   (tombol papan ketik).
     bab     { id, judul, isi, halaman, alamat, bagian }
             halaman = kunci PAGE_VIEWS yang dibahas: menentukan "Untuk
             peran" (tabel PERAN, session.js) & tombol Buka Halaman
     bagian  { id, judul, teks, foto, langkah, butir, tips, penting, tabel, tanya }
             foto    = nama gambarnya (PANDUAN_GAMBAR, panduan-gambar.js)
             langkah = bernomor sama dengan penanda di gambarnya
             ubah    = hanya peran yang boleh mengubah data (EXIM)
             tab     = tab Nomor Dokumen yang dibahas (peran yang membukanya)
             peran   = [peran] yang bisa mengerjakannya, bila lebih dari EXIM
             tabel   = "peran" | "pintasan" (dirakit panduan-view.js)
             tanya   = [[pertanyaan], [jawaban]]

   GAMBARNYA dipotret dari aplikasinya sendiri dengan data rekaan:
   node qa/panduan/potret.js. Tampilan atau langkah berubah -> ubah teks
   di sini & adegannya (qa/panduan/adegan.js), lalu potret ulang.
================================================================== */
const PANDUAN_ISI = [
  {
    id: "mulai", judul: ["Memulai", "Getting Started"],
    isi: ["Masuk, mengenal layar, dan cara tercepat menemukan sesuatu.", "Sign in, get to know the screen, and find things fast."],
    bagian: [
      {
        id: "masuk", judul: ["Masuk ke Aplikasi", "Signing In"], foto: "masuk",
        teks: ["Buka alamat aplikasinya di browser, lalu masuk dengan akun yang dibuatkan admin EXIM.", "Open the app in a browser, then sign in with the account an EXIM admin made for you."],
        langkah: [
          ["Isi <b>Username</b>. Email akunnya juga bisa dipakai.", "Enter your <b>Username</b>. The account's email works too."],
          ["Isi <b>Password</b>. Tombol mata memperlihatkan yang Anda ketik.", "Enter your <b>Password</b>. The eye button shows what you type."],
          ["Biarkan <b>Ingat Saya</b> tercentang di komputer sendiri. Di komputer bersama, hapus centangnya.", "Leave <b>Remember Me</b> ticked on your own computer. Untick it on a shared one."],
          ["Tekan <b>Masuk</b>, atau <kbd>Enter</kbd>.", "Press <b>Login</b>, or <kbd>Enter</kbd>."],
          ["Bahasa bisa dipilih sebelum masuk, dan diganti lagi kapan saja.", "You can pick the language before signing in, and change it any time."],
        ],
        tips: ["Lupa kata sandi? Minta admin EXIM menggantinya di halaman Akun.", "Forgot your password? Ask an EXIM admin to change it on the Accounts page."],
      },
      {
        id: "layar", judul: ["Mengenal Layar", "Finding Your Way Around"], foto: "layar",
        teks: ["Semua halaman memakai susunan yang sama: menu di kiri, isi di kanan.", "Every page is laid out the same way: the menu on the left, the content on the right."],
        langkah: [
          ["<b>Cari Cepat</b> menemukan jadwal dan halaman dari mana saja.", "<b>Quick Search</b> finds schedules and pages from anywhere."],
          ["<b>Notifikasi</b>. Angkanya jumlah kabar yang belum dibaca.", "<b>Notifications</b>. The number is how many are unread."],
          ["<b>Menu halaman</b>. Yang tampil hanya halaman yang terbuka untuk peran Anda.", "<b>Page menu</b>. Only the pages open to your role are listed."],
          ["<b>Kepala halaman</b>: judul, pilihan Export atau Import, kotak cari, dan tombol utamanya.", "<b>Page header</b>: the title, the Export or Import switch, the search box and the main button."],
          ["<b>Ciutkan Menu</b> menyisakan ikonnya saja, supaya tabel punya ruang lebih.", "<b>Collapse Menu</b> keeps only the icons, which leaves more room for tables."],
          ["<b>Nama Anda</b>: pilihan bahasa, tampilan gelap, dan tombol Keluar.", "<b>Your name</b>: the language, dark mode and signing out."],
        ],
        tips: ["Tombol <b>?</b> di samping sebuah judul menjelaskan bagian itu langsung di tempatnya.", "The <b>?</b> button next to a title explains that part right where it is."],
      },
      {
        id: "kembali", judul: ["Kembali ke Halaman Sebelumnya", "Going Back to the Previous Page"], foto: "kembali",
        teks: ["Anda pulang ke halaman yang tadi dibuka, di posisi gulir, pencarian, dan saringan yang sama seperti saat ditinggalkan.", "You return to the page you had open before, with the same scroll position, search and filters you left."],
        langkah: [
          ["Tekan panah <b>←</b> di depan judul halaman. Di ponsel dan tablet, panahnya ada di kiri atas layar.", "Press the <b>←</b> arrow in front of the page title. On phones and tablets it is at the top left of the screen."],
          ["Arahkan kursor ke panahnya untuk melihat halaman yang dituju. <kbd>Alt</kbd> <kbd>←</kbd> melakukan hal yang sama.", "Hover over the arrow to see where it goes. <kbd>Alt</kbd> <kbd>←</kbd> does the same thing."],
        ],
        butir: [
          ["Tombol Kembali di browser dan ponsel bekerja sama persis. Kalau masih ada kotak yang terbuka, kotak itu ditutup dulu.", "The Back button of your browser or phone works exactly the same. If a dialog is still open, it closes that first."],
          ["Form jadwal yang disimpan atau dibatalkan mengembalikan Anda ke halaman tempat membukanya.", "Saving or cancelling the schedule form takes you back to the page you opened it from."],
          ["Isian yang belum disimpan selalu ditanyakan dulu sebelum ditinggalkan.", "You are always asked before leaving changes you have not saved."],
        ],
      },
      {
        id: "bahasa", judul: ["Bahasa dan Tampilan", "Language and Appearance"], foto: "menu-akun",
        teks: ["Pengaturan pribadi Anda ada di balik nama akun. Pilihannya diingat di perangkat itu.", "Your personal settings are behind your account name. They are remembered on that device."],
        langkah: [
          ["Tekan nama Anda di kiri bawah.", "Press your name at the bottom left."],
          ["<b>Bahasa</b>: Indonesia atau Inggris. Seluruh aplikasi langsung berganti, termasuk manual ini.", "<b>Language</b>: Indonesian or English. The whole app changes at once, including this manual."],
          ["<b>Tampilan</b>: terang, gelap, atau mengikuti sistem komputer Anda.", "<b>Appearance</b>: light, dark, or the same as your computer."],
          ["<b>Pembaruan Langsung</b> bertanda Aktif berarti perubahan dari pengguna lain muncul sendiri, tanpa memuat ulang halaman.", "When <b>Live Updates</b> is on, changes made by other users appear by themselves, without reloading the page."],
          ["<b>Keluar</b> setelah selesai memakai komputer bersama.", "<b>Sign Out</b> when you are done on a shared computer."],
        ],
      },
      {
        id: "cari-cepat", judul: ["Cari Cepat", "Quick Search"], foto: "cari-cepat",
        teks: ["Cara tercepat membuka sebuah jadwal, dari halaman mana pun.", "The fastest way to open a schedule, from any page."],
        langkah: [
          ["Tekan <kbd>Ctrl</kbd> <kbd>K</kbd>, lalu ketik apa saja yang tercatat di jadwalnya: nama perusahaan, No. Aju, invoice, AWB, LS, atau nomor mobil.", "Press <kbd>Ctrl</kbd> <kbd>K</kbd>, then type anything recorded in the schedule: a company name, Aju No., invoice, AWB, LS or truck number."],
          ["Pilih hasilnya dengan panah atas dan bawah. Buku Export dan Import dicari sekaligus.", "Choose a result with the up and down arrows. The Export and Import books are searched together."],
          ["<kbd>Enter</kbd> membuka detailnya. <kbd>Ctrl</kbd> <kbd>Enter</kbd> langsung membuka form ubahnya, untuk peran EXIM.", "<kbd>Enter</kbd> opens the details. <kbd>Ctrl</kbd> <kbd>Enter</kbd> goes straight to the edit form, for the EXIM role."],
        ],
        tips: ["Ketik nama halaman, misalnya masterlist, untuk langsung pindah ke sana.", "Type the name of a page, such as masterlist, to go straight there."],
      },
      {
        id: "notifikasi", judul: ["Notifikasi", "Notifications"], foto: "notifikasi",
        teks: ["Jadwal yang berangkat, tiba, atau dikirim ke pabrik muncul sehari sebelumnya sampai hari H. SKB PPh dan Masterlist muncul sejak 2 bulan sebelum masa berlakunya habis.", "Schedules that depart, arrive or go to the factory show from the day before until the day itself. SKB PPh and Masterlist show from 2 months before they expire."],
        langkah: [
          ["Tekan <b>Notifikasi</b>.", "Press <b>Notifications</b>."],
          ["Kabarnya dikelompokkan per hari.", "They are grouped by day."],
          ["Tekan satu kartu untuk membuka detail jadwalnya. Titik biru berarti belum dibaca.", "Press a card to open the schedule. A blue dot means it is unread."],
          ["<b>Tandai Semua Dibaca</b> mengosongkan angkanya.", "<b>Mark All as Read</b> clears the number."],
        ],
      },
      {
        id: "peran", judul: ["Peran dan Hak Akses", "Roles and Access"], tabel: "peran",
        teks: ["Peran menentukan halaman yang bisa dibuka dan data yang bisa diubah. Admin EXIM mengaturnya di halaman Akun.", "Your role decides which pages you can open and what you can change. An EXIM admin sets it on the Accounts page."],
      },
      {
        id: "ponsel", judul: ["Memakai di Ponsel", "Using It on a Phone"], foto: "ponsel",
        teks: ["Semua halaman bisa dibuka di ponsel. Tabelnya berubah menjadi kartu supaya tidak perlu digeser ke samping.", "Every page works on a phone. Tables turn into cards, so there is no scrolling sideways."],
        langkah: [
          ["Panah <b>←</b> di kiri atas kembali ke halaman sebelumnya. Tetap di sana walau halamannya digulir.", "The <b>←</b> arrow at the top left goes back to the previous page. It stays there while you scroll."],
          ["Notifikasi dan Cari Cepat ada di kanan atas.", "Notifications and Quick Search are at the top right."],
          ["Halaman yang paling sering dipakai ada di menu bawah.", "The pages used most are in the bottom menu."],
          ["<b>Lainnya</b> membuka menu lengkap: halaman lain, bahasa, dan tombol Keluar.", "<b>More</b> opens the full menu: other pages, the language and signing out."],
        ],
      },
    ],
  },
  {
    id: "ringkasan", judul: ["Ringkasan", "Overview"], halaman: "overview", alamat: "#/ringkasan",
    isi: ["Yang perlu diurus hari ini, tanpa membuka jadwal satu per satu.", "What needs attention today, without opening schedules one by one."],
    bagian: [
      {
        id: "tindakan", judul: ["Yang Perlu Ditindak Hari Ini", "What Needs Action Today"], foto: "ringkasan",
        teks: ["Buka halaman ini setiap pagi. Jadwal yang paling mendesak ada di urutan teratas.", "Open this page every morning. The most urgent schedules are at the top."],
        langkah: [
          ["Pilih buku <b>Export</b> atau <b>Import</b>.", "Choose the <b>Export</b> or <b>Import</b> book."],
          ["Labelnya menunjukkan sebabnya. Merah: telat atau mundur. Kuning: segera tiba tetapi dokumennya kurang. Biru: dokumennya belum lengkap.", "The label shows why. Red: late or postponed. Yellow: arriving soon with documents missing. Blue: documents incomplete."],
          ["Keterangannya menyebut apa yang kurang. Tekan barisnya untuk membuka detail.", "The note says what is missing. Press the row to open the details."],
        ],
      },
      {
        id: "agenda", judul: ["Agenda dan Akurasi Prediksi", "Agenda and Prediction Accuracy"], foto: "agenda",
        teks: ["Agenda membantu menyiapkan penerimaan barang selama tujuh hari ke depan.", "The agenda helps you prepare to receive goods over the next seven days."],
        langkah: [
          ["Angkanya jumlah kiriman yang Est. Delivery atau Stuffing-nya di hari itu. Tekan harinya untuk melihat jadwalnya.", "The number is how many shipments have their Est. Delivery or Stuffing on that day. Press the day to see them."],
          ["<b>Akurasi Prediksi</b>: seberapa sering tanggal perkiraan aplikasi tepat, atau meleset paling banyak 1 hari.", "<b>Prediction Accuracy</b>: how often the app's predicted date is right, or off by 1 day at most."],
        ],
      },
      {
        id: "delay", judul: ["Delay dan Kelengkapan Dokumen", "Delays and Missing Documents"], foto: "delay",
        teks: ["Dua panel ini menunjukkan di mana masalah paling sering muncul.", "These two panels show where problems come up most."],
        langkah: [
          ["<b>Pantauan Delay</b>: jadwal yang sedang mundur, lalu rata-rata keterlambatan kapal dan pesawat selama 12 bulan.", "<b>Delay Watch</b>: schedules running late now, then the average delay of vessels and flights over 12 months."],
          ["<b>Kelengkapan Dokumen</b>: dokumen yang paling banyak belum ada, dan yang masih draft.", "<b>Document Completeness</b>: the documents most often missing, and the ones still in draft."],
        ],
      },
    ],
  },
  {
    id: "jadwal", judul: ["Papan Jadwal", "Schedule Board"], halaman: "schedule", alamat: "#/",
    isi: ["Mencari, menyaring, dan memperbarui kiriman Export dan Import.", "Find, filter and update Export and Import shipments."],
    bagian: [
      {
        id: "papan", judul: ["Membaca Papan", "Reading the Board"], foto: "papan",
        teks: ["Satu baris adalah satu kiriman. Yang tampil pertama hanya kiriman yang masih berjalan.", "One row is one shipment. Only shipments still in progress are shown at first."],
        langkah: [
          ["<b>Tab status</b>. Buka <b>Semua</b> untuk melihat seluruhnya, termasuk yang sudah selesai.", "<b>Status tabs</b>. Open <b>All</b> to see everything, including finished shipments."],
          ["<b>Buku</b>. Kiriman Export dan Import terpisah; pilihan terakhir Anda diingat.", "<b>Book</b>. Export and Import are kept apart, and your last choice is remembered."],
          ["<b>Kelompok tanggal</b>. Import diurutkan menurut Est. Delivery, Export menurut Stuffing.", "<b>Date groups</b>. Import is sorted by Est. Delivery, Export by Stuffing."],
          ["<b>Rute</b>. Titik besarnya posisi kiriman sekarang. Garis merah berarti Delay.", "<b>Route</b>. The large dot is where the shipment is now. A red line means Delay."],
          ["<b>Dokumen</b>. Satu kotak satu dokumen: navy sudah ada, kuning masih draft, abu-abu belum ada.", "<b>Documents</b>. One box per document: navy is in, yellow is a draft, grey is missing."],
          ["<b>Tanda peringatan</b>: mepet atau telat dari kebutuhan pabrik, mundur dari jadwal, atau izin PI / LS yang belum ada.", "<b>Warnings</b>: tight or late for the factory, postponed, or a PI / LS permit still missing."],
          ["<b>Status</b>: Process, Delay, atau Arrived. Di buku Export namanya Delivered.", "<b>Status</b>: Process, Delay or Arrived. In the Export book it is called Delivered."],
        ],
      },
      {
        id: "cari", judul: ["Mencari Jadwal", "Finding a Schedule"], foto: "cari",
        teks: ["Kotak Cari membaca semua data di jadwalnya: perusahaan, barang, No. Aju, invoice, B/L, AWB, PI, LS, COO, polis asuransi, kontainer, sampai nomor mobil.", "The search box reads everything in a schedule: company, items, Aju No., invoice, B/L, AWB, PI, LS, COO, insurance policy, container and truck number."],
        langkah: [
          ["Tekan <kbd>/</kbd> lalu ketik. Spasi dan tanda baca boleh dilewati: <b>b9123kxt</b> menemukan B 9123 KXT.", "Press <kbd>/</kbd> and type. Spaces and punctuation can be skipped: <b>b9123kxt</b> finds B 9123 KXT."],
          ["Hasilnya tersaring di tab status yang sedang dibuka.", "Results are limited to the status tab you have open."],
          ["Data yang cocok tetapi tidak tampil di barisnya disebut di sini, misalnya nomor polis.", "A match that is not visible on the row itself is named here, such as a policy number."],
          ["Kalau ada yang cocok di status lain, tekan tautan ini untuk ikut menampilkannya.", "If other statuses match too, press this link to show them as well."],
        ],
        tips: ["Ketik beberapa kata untuk mempersempit hasilnya, misalnya nama supplier dan nama kapalnya.", "Type several words to narrow the results, such as the supplier and the vessel."],
      },
      {
        id: "tanggal", judul: ["Menyaring Menurut Tanggal", "Filtering by Date"], foto: "tanggal",
        teks: ["Pakai rentang tanggal untuk melihat kiriman satu minggu, satu bulan, atau periode laporan.", "Use a date range to see a week, a month or a reporting period."],
        langkah: [
          ["Buka <b>Pilih Rentang Tanggal</b>.", "Open <b>Choose Date Range</b>."],
          ["Pakai pilihan cepat, misalnya <b>Minggu Ini</b>.", "Use a quick choice, such as <b>This Week</b>."],
          ["Atau tekan tanggal awal, lalu tanggal akhirnya.", "Or press the first date, then the last."],
          ["Pilih tanggal yang disaring: Est. Delivery, ETD, ETA, atau In Factory. Di buku Export: Stuffing, ETD, atau ETA.", "Choose which date to filter: Est. Delivery, ETD, ETA or In Factory. In the Export book: Stuffing, ETD or ETA."],
          ["Tekan <b>Terapkan</b>. <b>Reset</b> mengosongkannya lagi.", "Press <b>Apply</b>. <b>Reset</b> clears it."],
        ],
        tips: ["Saringan <b>In Factory</b> menampilkan barang yang sudah masuk pabrik, jadi tab statusnya ikut berpindah ke Semua.", "The <b>In Factory</b> filter shows goods already received, so the status tab moves to All as well."],
      },
      {
        id: "rincian", judul: ["Membuka Rincian", "Opening the Details"], foto: "rincian",
        teks: ["Rincian terbuka di tempatnya, jadi Anda tidak kehilangan posisi di papan.", "Details open in place, so you keep your position on the board."],
        langkah: [
          ["Tekan panah di ujung baris. Tekan lagi untuk menutupnya.", "Press the arrow at the end of the row. Press it again to close."],
          ["EXIM bisa mengganti ETD, ETA, dan Est. Delivery langsung di sini. Tanda <b>Auto</b> berarti tanggalnya dihitung aplikasi.", "EXIM can change the ETD, ETA and Est. Delivery right here. <b>Auto</b> means the app worked out the date."],
          ["Nomor SPPB, nomor aju, dan jarak hari ke tanggal kebutuhan pabrik.", "The SPPB number, Aju number, and how many days are left before the factory needs the goods."],
        ],
      },
      {
        id: "buka-semua", judul: ["Membuka Semua Rincian Sekaligus", "Opening Every Detail at Once"], foto: "tombol-semua",
        teks: ["Berguna saat memeriksa banyak kiriman berurutan.", "Handy when you are going through many shipments in a row."],
        langkah: [
          ["Tombol ini membuka rincian semua jadwal yang sedang tampil. Ikonnya berubah; tekan sekali lagi untuk menutup semuanya.", "This button opens the details of every schedule on screen. Its icon changes; press it again to close them all."],
        ],
      },
      {
        id: "progres", judul: ["Progres Dokumen dan Kronologi", "Document Progress and Timeline"], foto: "progres",
        teks: ["Keduanya ada di bagian bawah rincian jadwal.", "Both are at the bottom of a schedule's details."],
        langkah: [
          ["Satu bulatan satu dokumen. Centang: sudah ada. Jam pasir: masih draft. Lingkaran kuning: disarankan berikutnya.", "One circle per document. Tick: received. Hourglass: still a draft. Yellow ring: suggested next."],
          ["Jumlah yang sudah terkumpul, dan dokumen berikutnya.", "How many are in, and which one is next."],
          ["Tulis perkembangan kirimannya di <b>Kronologi</b>, lalu <kbd>Enter</kbd>. Tanggal dan jamnya tercatat sendiri.", "Write news about the shipment in the <b>Timeline</b>, then press <kbd>Enter</kbd>. The date and time are added for you."],
        ],
      },
      {
        id: "tahap", judul: ["Mencatat Dokumen yang Sudah Ada", "Recording a Document"], foto: "tahap", ubah: true,
        teks: ["Tekan bulatan dokumennya di rincian jadwal. Urutannya bebas: catat yang datang lebih dulu.", "Press the document's circle in the schedule details. Any order works: record whatever arrives first."],
        langkah: [
          ["Pilih statusnya. Dokumen yang biasanya datang sebagai draft punya pilihan <b>Draft</b> dan <b>Asli</b>.", "Choose its status. Documents that usually arrive as a draft offer <b>Draft</b> and <b>Original</b>."],
          ["Isi tanggal yang tertulis di dokumennya, bukan tanggal Anda mencatatnya.", "Enter the date written on the document, not the day you record it."],
          ["Lampirkan berkasnya bila perlu: PDF, gambar, Excel, atau Word, paling besar 20 MB.", "Attach the file if you need to: PDF, image, Excel or Word, up to 20 MB."],
          ["Tekan <b>Simpan</b>, atau <kbd>Ctrl</kbd> <kbd>S</kbd>.", "Press <b>Save</b>, or <kbd>Ctrl</kbd> <kbd>S</kbd>."],
        ],
        penting: ["Est. Delivery dihitung dari tanggal Manifest, PIB, Billing, SPPB, dan sandarnya kapal. Tanggal yang salah membuat perkiraannya ikut salah.", "Est. Delivery is worked out from the Manifest, PIB, Billing, SPPB and berthing dates. A wrong date makes the estimate wrong too."],
      },
      {
        id: "tahap-lokal", judul: ["Langkah Dokumen Local Sale", "Local Sale Document Steps"], foto: "tahap-lokal", ubah: true,
        teks: ["Local Sale ke Kawasan Berikat punya urutan sendiri: CI/PL, DO, BC&nbsp;4.0, lalu Diterima. Kalau jalurnya merah: CI/PL, DO, BC&nbsp;4.0, SPJM, lalu SPPB.", "A Local Sale to a bonded zone has its own order: CI/PL, DO, BC&nbsp;4.0, then Received. On the red lane: CI/PL, DO, BC&nbsp;4.0, SPJM, then SPPB."],
        langkah: [
          ["Tekan <b>BC 4.0</b>. Setelah terdaftar, isi juga <b>Jalur BC 4.0</b>.", "Press <b>BC 4.0</b>. Once it is registered, fill in the <b>BC 4.0 lane</b> too."],
          ["Jalurnya Merah? <b>SPJM</b> dan <b>SPPB</b> langsung muncul. Catat masing-masing begitu terbit.", "Is the lane Red? <b>SPJM</b> and <b>SPPB</b> appear at once. Record each one when it is issued."],
        ],
        butir: [
          ["Tanggal SPPB terisi dari jadwalnya, bila sudah dicatat di sana.", "The SPPB date comes from the schedule, if it is recorded there."],
          ["Customernya bukan Kawasan Berikat? Pilih <b>Tidak dipakai</b> di langkah BC 4.0.", "Customer not in a bonded zone? Choose <b>Not used</b> at the BC 4.0 step."],
        ],
      },
      {
        id: "status", judul: ["Menandai Delay dan Arrived", "Marking Delay and Arrived"], foto: "delay-jadwal", ubah: true,
        teks: ["Status diganti langsung di papan, tanpa membuka form.", "Change the status right on the board, without opening the form."],
        langkah: [
          ["Pilih <b>Delay</b> di tombol statusnya.", "Choose <b>Delay</b> on the status button."],
          ["Buka rinciannya, lalu isi <b>Update ETD</b> atau <b>Update ETA</b>. Rencana semula tetap tersimpan sebagai pembanding.", "Open the details and fill in <b>Updated ETD</b> or <b>Updated ETA</b>. The original plan is kept for comparison."],
          ["Selisih harinya tampil di papan, Ringkasan, dan laporan.", "The number of days shows on the board, the Overview and the reports."],
        ],
        butir: [
          ["<b>Import</b>: memilih <b>Arrived</b> mengisi In Factory dengan tanggal hari ini. Kalau berbeda, ganti lewat menu ⋯ lalu <b>Ubah Jadwal</b>.", "<b>Import</b>: choosing <b>Arrived</b> sets In Factory to today. If the date differs, change it from the ⋯ menu, <b>Edit Schedule</b>."],
          ["<b>Export</b>: jadwalnya menjadi <b>Delivered</b> sendiri setelah tanggal ETD-nya lewat.", "<b>Export</b>: a schedule becomes <b>Delivered</b> by itself once its ETD has passed."],
        ],
      },
      {
        id: "menu", judul: ["Menu Tiap Jadwal", "The Menu on Each Schedule"], foto: "menu-baris", ubah: true,
        teks: ["Semua aksi untuk satu kiriman ada di sini.", "Every action for a single shipment is here."],
        langkah: [
          ["Tekan titik tiga di samping status.", "Press the three dots next to the status."],
          ["<b>Lihat Detail</b> membuka seluruh isiannya, hanya untuk dibaca.", "<b>View Details</b> opens every field, read-only."],
          ["<b>Ubah Jadwal</b> membuka formnya.", "<b>Edit Schedule</b> opens the form."],
          ["<b>Salin ke Excel</b>. All dan Daily menyalin barisnya untuk ditempel di Excel. Info Barang Baru, Permintaan Inspeksi, dan Report berupa teks untuk pesan atau email.", "<b>Copy to Excel</b>. All and Daily copy rows to paste into Excel. New Goods Notice, Inspection Request and Report are text for a message or email."],
          ["<b>Hapus Jadwal</b> selalu meminta konfirmasi dulu.", "<b>Delete Schedule</b> always asks you to confirm first."],
        ],
      },
      {
        id: "bulk", judul: ["Banyak Jadwal Lewat Excel", "Many Schedules With Excel"], foto: "bulk", ubah: true,
        teks: ["Untuk memindahkan atau memeriksa seluruh jadwal sekaligus.", "For moving or reviewing all schedules in one go."],
        langkah: [
          ["Buka menu titik tiga di bilah papan.", "Open the three-dot menu on the board's toolbar."],
          ["<b>Bulk Export</b> mengunduh semua jadwal di buku ini beserta daftar barangnya.", "<b>Bulk Export</b> downloads every schedule in this book with its items."],
          ["<b>Bulk Import</b> membaca berkasnya kembali. Templat kosongnya bisa diunduh di kotak yang sama.", "<b>Bulk Import</b> reads the file back in. A blank template can be downloaded in the same box."],
        ],
        penting: ["Bulk Import <b>mengganti</b> semua jadwal di buku yang sedang dibuka, dan berkasnya tidak memuat ETD, ETA, rute, dokumen, atau kronologi. Unduh cadangan lengkap di halaman Akun lebih dulu.", "Bulk Import <b>replaces</b> every schedule in the open book, and the file has no ETD, ETA, route, documents or timeline. Download a full backup on the Accounts page first."],
      },
    ],
  },
  {
    id: "form", judul: ["Tambah dan Ubah Jadwal", "Adding and Editing Schedules"], halaman: "form", alamat: "#/new",
    isi: ["Form empat langkah yang bisa terisi sendiri dari PDF dan Excel.", "A four-step form that can fill itself in from PDF and Excel files."],
    bagian: [
      {
        id: "baru", judul: ["Membuat Jadwal", "Creating a Schedule"], foto: "form",
        teks: ["Tekan <b>Tambah Jadwal</b> di papan, atau <kbd>N</kbd>. Yang wajib hanya ETD, ETA, dan satu nama barang; selebihnya bisa dilengkapi nanti.", "Press <b>Add Schedule</b> on the board, or <kbd>N</kbd>. Only the ETD, ETA and one item name are required. The rest can wait."],
        langkah: [
          ["Punya dokumennya? Isi otomatis dari sini lebih dulu.", "Have the documents? Fill the form in from here first."],
          ["Empat langkah, bebas dibuka dalam urutan apa pun.", "Four steps, in any order you like."],
          ["Memilih perusahaan dari daftar ikut mengisi negara, alamat, dan syarat lainnya dari Master Data.", "Picking a company from the list also fills in the country, address and other terms from Master Data."],
          ["Penanda ini menyebut isian wajib yang masih kosong.", "This marker names any required field that is still empty."],
          ["Tekan <b>Simpan Jadwal</b>, atau <kbd>Ctrl</kbd> <kbd>S</kbd>.", "Press <b>Save Schedule</b>, or <kbd>Ctrl</kbd> <kbd>S</kbd>."],
        ],
      },
      {
        id: "jenis", judul: ["Export atau Local Sale", "Export or Local Sale"], foto: "jenis-jadwal",
        teks: ["Di buku Export, aplikasi menanyakan dulu ke mana barangnya dijual. Isian formnya menyesuaikan.", "In the Export book, the app first asks where the goods are sold. The form adjusts to match."],
        langkah: [
          ["<b>Export</b>: ke luar negeri, dengan PEB serta B/L atau AWB.", "<b>Export</b>: abroad, with a PEB and a B/L or AWB."],
          ["<b>Local Sale</b>: di dalam negeri, dikirim dengan surat jalan tanpa PEB.", "<b>Local Sale</b>: within Indonesia, sent with a delivery note and no PEB."],
        ],
      },
      {
        id: "lokal", judul: ["Local Sale dengan BC 4.0", "Local Sale With BC 4.0"], foto: "form-lokal",
        teks: ["Barang untuk customer di Kawasan Berikat masuk dengan dokumen BC 4.0. Nomornya dicatat di jadwal Local Sale.", "Goods for a customer in a bonded zone enter with a BC 4.0 document. Record its numbers in the Local Sale schedule."],
        langkah: [
          ["Isi <b>No. Aju</b> BC 4.0.", "Enter the BC 4.0 <b>AJU No.</b>"],
          ["Isi <b>No. SPPB</b> dan tanggalnya setelah terbit.", "Enter the <b>SPPB No.</b> and its date once it is issued."],
        ],
        butir: [
          ["Berkas dan jalurnya dicatat di <b>Progres Dokumen</b>, di rincian jadwalnya.", "Record the file and its lane in <b>Document Progress</b>, in the schedule's details."],
          ["Customernya bukan Kawasan Berikat? Kosongkan saja.", "Customer not in a bonded zone? Leave these empty."],
        ],
      },
      {
        id: "otomatis", judul: ["Mengisi dari Dokumen", "Filling In From Documents"], foto: "isi-otomatis",
        teks: ["Yang bisa dibaca: PIB dan PEB, CIPL, draft CEISA, Manifes BC 1.1, serta COO.", "The app reads PIB and PEB, CIPL, CEISA drafts, the BC 1.1 manifest and COO."],
        langkah: [
          ["Tekan <b>Pilih File</b>, atau seret berkasnya ke halaman ini. Boleh beberapa sekaligus.", "Press <b>Choose Files</b>, or drag files onto this page. Several at once is fine."],
          ["Baca ringkasannya. Yang perlu diperiksa lagi disebut di sini.", "Read the summary. Anything to double-check is listed here."],
          ["Isian yang terbaca langsung terisi. Cocokkan dengan dokumennya sebelum disimpan.", "Whatever could be read is filled in. Compare it with the document before saving."],
        ],
      },
      {
        id: "rute", judul: ["Rute, Tanggal, dan Prediksi", "Route, Dates and Predictions"], foto: "rute",
        teks: ["Cukup isi ETD. Tanggal berikutnya dihitung dari riwayat kiriman Anda sendiri.", "Just enter the ETD. The next dates are worked out from your own shipment history."],
        langkah: [
          ["Ketik kota, pelabuhan, bandara, atau kodenya. Pilih <b>Transit</b> bila singgah di terminal lain.", "Type a city, port, airport or its code. Choose <b>Transit</b> if it stops at another terminal."],
          ["Selama bertanda <b>Auto</b>, ETA dan Est. Delivery menyesuaikan sendiri. Pilih <b>Manual</b> untuk mengetiknya.", "While set to <b>Auto</b>, the ETA and Est. Delivery adjust by themselves. Choose <b>Manual</b> to type them."],
          ["<b>Mesin Prediksi</b> menjelaskan asal tanggalnya: lama pelayaran, hari libur, dan proses yang tersisa.", "The <b>Prediction Engine</b> explains each date: transit time, holidays and the steps still to go."],
          ["<b>Dibutuhkan di Pabrik</b>: isi tanggalnya untuk melihat ETA dan ETD paling lambat.", "<b>Needed at Factory</b>: enter the date to see the latest ETA and ETD that still work."],
        ],
      },
      {
        id: "barang", judul: ["Daftar Barang", "Item List"], foto: "barang",
        teks: ["Kolomnya mengikuti isian barang CEISA, jadi tinggal disalin saat membuat draft.", "The fields follow CEISA's item screen, so they copy straight into a draft."],
        langkah: [
          ["<b>Tambah Barang</b> menambah satu kartu di bawahnya.", "<b>Add Item</b> adds another card below."],
          ["Kaca pembesar mencari HS Code di database. Tarif dan jenis barangnya ikut terisi.", "The magnifier looks the HS Code up in the database. The duty rate and goods category are filled in too."],
          ["<b>Fasilitas</b> mencatat COO, SKB, atau Masterlist untuk barang itu.", "<b>Facilities</b> records a COO, SKB or Masterlist for that item."],
          ["<b>Opsi</b>: ganti ke tampilan tabel, atau ambil nomor COO dari PDF-nya.", "<b>Options</b>: switch to a table, or read COO numbers from their PDF."],
        ],
        tips: ["<kbd>Ctrl</kbd> <kbd>D</kbd> menyalin isi satu kotak ke semua barang di bawahnya. Baris dari Excel juga bisa langsung ditempel.", "<kbd>Ctrl</kbd> <kbd>D</kbd> copies one box to every item below it. You can also paste rows straight from Excel."],
      },
      {
        id: "pabean", judul: ["Nilai Pabean, Bea, dan Pajak", "Customs Value, Duty and Tax"], foto: "pabean",
        teks: ["Isi Incoterms, freight, dan insurance. Hitungannya dikerjakan aplikasi.", "Enter the Incoterms, freight and insurance. The app does the arithmetic."],
        langkah: [
          ["<b>Sync</b> mengisi NDPBM dengan kurs terbaru. Titik merah berarti isiannya masih kurs lama.", "<b>Sync</b> fills in the latest NDPBM rate. A red dot means the box still has an old rate."],
          ["Nilai CIF dan Nilai Pabean dihitung dari barang, freight, dan insurance.", "The CIF and Customs Value come from the goods, freight and insurance."],
          ["BM, PPN, dan PPH dihitung per barang menurut tarif dan fasilitasnya. Ketik bila angkanya lain; kosongkan untuk kembali otomatis.", "BM, PPN and PPH are worked out per item from its rate and facilities. Type over them if they differ, or clear the box to go back to automatic."],
        ],
      },
      {
        id: "data-pib", judul: ["Data PIB dan PEB", "PIB and PEB Data"], foto: "data-pib",
        teks: ["Susunannya sama dengan layar CEISA 4.0. Semuanya opsional, dan dipakai <b>Cek Dokumen</b> untuk memeriksa draft.", "Laid out like the CEISA 4.0 screens. Everything is optional, and <b>Docs Check</b> uses it to check drafts."],
        langkah: [
          ["Sembilan tab, dari Header sampai Pernyataan.", "Nine tabs, from Header to Declaration."],
          ["Isian dari langkah lain hanya bisa dilihat di sini. Tekan <b>Ubah</b> untuk membuka kotak asalnya.", "Values from other steps are read-only here. Press <b>Edit</b> to open the original box."],
        ],
      },
    ],
  },
  {
    id: "detail", judul: ["Detail Jadwal", "Schedule Details"], halaman: "schedule", alamat: "#/",
    isi: ["Seluruh data satu kiriman dalam satu panel.", "All the data of one shipment in a single panel."],
    bagian: [
      {
        id: "panel", judul: ["Membaca Panel Detail", "Reading the Detail Panel"], foto: "detail",
        teks: ["Buka lewat tombol di barisnya, Cari Cepat, atau notifikasi. Isinya hanya untuk dibaca, jadi aman dibuka siapa saja.", "Open it from the row, Quick Search or a notification. It is read-only, so anyone can open it safely."],
        langkah: [
          ["Pindah ke kiriman sebelum dan sesudahnya, juga dengan panah kiri dan kanan di papan ketik.", "Move to the previous or next shipment, also with the left and right arrow keys."],
          ["Tanggal terpenting dan kelengkapan dokumennya.", "The key dates and how complete the documents are."],
          ["Daftar barang, fasilitasnya, dan totalnya.", "The items, their facilities and the totals."],
          ["<b>Edit Jadwal Ini</b> membuka formnya, untuk peran EXIM.", "<b>Edit This Schedule</b> opens the form, for the EXIM role."],
        ],
      },
      {
        id: "pabrik", judul: ["Dibutuhkan di Pabrik", "Needed at Factory"], foto: "detail-pabrik",
        teks: ["Untuk jadwal Import. Selain EXIM, peran Viewer dan PPIC juga bisa mengisinya, karena merekalah yang tahu rencana produksi.", "For Import schedules. Besides EXIM, the Viewer and PPIC roles can set this too, because they know the production plan."],
        langkah: [
          ["Tekan <b>Ubah</b>, isi tanggalnya, lalu simpan.", "Press <b>Change</b>, enter the date, then save."],
        ],
        butir: [
          ["<b>Cadangan</b>: barang diperkirakan sampai sebelum dibutuhkan.", "<b>Margin</b>: the goods should arrive before they are needed."],
          ["<b>Mepet</b> atau <b>Telat</b>: tandanya ikut muncul di papan dan Ringkasan.", "<b>Tight</b> or <b>Late</b>: a warning also shows on the board and the Overview."],
        ],
      },
      {
        id: "biaya", judul: ["Biaya dan Riwayat Perubahan", "Costs and Change History"], foto: "detail-biaya",
        teks: ["Keduanya ada di bagian paling bawah panel.", "Both are at the very bottom of the panel."],
        langkah: [
          ["<b>Biaya Kiriman Ini</b> menjumlahkan semua Pengajuan Dana dengan nomor B/L atau AWB yang sama.", "<b>This Shipment's Cost</b> adds up every Fund Request with the same B/L or AWB number."],
          ["<b>Riwayat Perubahan</b> mencatat siapa mengubah apa, dan kapan.", "<b>Change History</b> records who changed what, and when."],
        ],
      },
    ],
  },
  {
    id: "dokumen", judul: ["Nomor Dokumen", "Document Numbers"], halaman: "docnum", alamat: "#/docnum",
    isi: ["Invoice, surat jalan, pengajuan dana, PR, PO, dan surat: terbitkan nomornya, lalu cetak.", "Invoices, delivery notes, fund requests, PR, PO and letters: issue the number, then print."],
    bagian: [
      {
        id: "nomor", judul: ["Menerbitkan Nomor", "Issuing a Number"], foto: "nomor",
        teks: ["Nomornya berurutan dan tidak pernah kembar, walaupun beberapa orang mengajukan bersamaan.", "Numbers are sequential and never repeat, even when several people request at once."],
        langkah: [
          ["Pilih jenis dokumennya. Di ponsel, tekan namanya untuk membuka daftarnya.", "Choose the document type. On a phone, press its name to open the list."],
          ["Isi formnya. Tanda bintang merah berarti wajib.", "Fill in the form. A red star means required."],
          ["Nomor yang akan keluar terlihat di sini.", "The number you are about to get is shown here."],
          ["Tekan <b>Terbitkan Nomor</b>, atau <kbd>Ctrl</kbd> <kbd>S</kbd>. Nomornya tersimpan dan siap disalin.", "Press <b>Issue Number</b>, or <kbd>Ctrl</kbd> <kbd>S</kbd>. The number is saved and ready to copy."],
        ],
        tips: ["Invoice <b>Export</b> dan <b>Local Sale</b> punya tab dan nomor urut sendiri-sendiri.", "<b>Export</b> and <b>Local Sale</b> invoices each have their own tab and their own sequence."],
      },
      {
        id: "riwayat", judul: ["Riwayat: Cetak, Perbaiki, Unduh", "History: Print, Edit, Download"], foto: "riwayat",
        teks: ["Semua nomor yang pernah terbit tersimpan di sini.", "Every number ever issued is kept here."],
        langkah: [
          ["Buka <b>Riwayat</b>, atau tekan <kbd>Ctrl</kbd> <kbd>H</kbd>. Tekan sekali lagi untuk kembali ke form.", "Open <b>History</b>, or press <kbd>Ctrl</kbd> <kbd>H</kbd>. Press it again to go back to the form."],
          ["Cari nomor, perusahaan, atau isi lainnya.", "Search by number, company or other contents."],
          ["Lihat seluruh isiannya.", "See everything that was filled in."],
          ["Cetak dokumennya.", "Print the document."],
          ["<b>Perbaiki Isian</b> membetulkan tanpa mengganti nomornya. Unduhan Excel dan pilihan lain tergantung jenis dokumennya.", "<b>Edit Fields</b> corrects the entry and keeps its number. Excel downloads and other choices depend on the document type."],
        ],
      },
      {
        id: "cipl", judul: ["Mencetak CIPL", "Printing a CIPL"], foto: "cipl", tab: "invoice",
        teks: ["Tautkan <b>Jadwal Export</b> di form invoice. Barang, berat, dan ukurannya langsung masuk ke Commercial Invoice, Packing List, dan Shipping Instruction.", "Link an <b>Export schedule</b> on the invoice form. Its items, weights and sizes go straight into the Commercial Invoice, Packing List and Shipping Instruction."],
        langkah: [
          ["Periksa pratinjaunya. Gulir ke bawah untuk lembar berikutnya.", "Check the preview. Scroll down for the next sheets."],
          ["<b>Ubah Teks</b> membetulkan tulisan di cetakan ini saja. Data aslinya tidak berubah.", "<b>Edit Text</b> changes the wording on this printout only. The saved data stays the same."],
          ["<b>Cetak</b>. Untuk PDF, pilih Save as PDF di dialog cetak.", "<b>Print</b>. For a PDF, choose Save as PDF in the print dialog."],
        ],
        tips: ["<b>Pengaturan Cetak CIPL</b> di form invoice mengatur stempel, name plate, dan rekening bank yang ikut tercetak.", "<b>CIPL Print Settings</b> on the invoice form control the stamp, name plates and bank account that are printed."],
      },
      {
        id: "name-plate", judul: ["Berat per Box dan Name Plate", "Box Weights and Name Plates"], foto: "name-plate", tab: "invoice",
        teks: ["Buka dari menu titik tiga invoice, <b>Berat per Box &amp; Name Plate</b>.", "Open it from the invoice's three-dot menu, <b>Weight per Box &amp; Name Plate</b>."],
        langkah: [
          ["Isi berat tiap box. Penjumlahan boleh ditulis apa adanya, misalnya 700+38.", "Enter the weight of each box. You can write a sum as it is, such as 700+38."],
          ["<b>Upload</b> mengisi semuanya sekaligus, dari laporan berat tulisan tangan atau dari Excel.", "<b>Upload</b> fills everything in at once, from the handwritten weight report or from Excel."],
          ["Cetak name plate di kertas A3.", "Print the name plates on A3 paper."],
          ["Tekan <b>Simpan</b>, atau <kbd>Ctrl</kbd> <kbd>S</kbd>.", "Press <b>Save</b>, or <kbd>Ctrl</kbd> <kbd>S</kbd>."],
        ],
      },
      {
        id: "laporan-berat", judul: ["Mengisi Berat dari Laporan Produksi", "Filling In Weights from the Production Report"], foto: "laporan-berat", tab: "invoice", ubah: true,
        teks: ["Tekan <b>Upload</b>, pilih <b>Laporan Berat</b>, lalu pilih PDF atau foto form Data Berat Mold. Tiap halaman dibaca dan ditampilkan di form yang sama, supaya bisa diperiksa sebelum masuk ke tabel.", "Press <b>Upload</b>, choose <b>Weight Report</b>, then pick the PDF or photo of the Data Berat Mold form. Each page is read and shown on the same form, so you can check it before it goes into the table."],
        langkah: [
          ["Pastikan <b>Box</b>-nya benar. Load index seperti 96V atau 98Y di laporan diabaikan.", "Make sure the <b>Box</b> is right. A load index such as 96V or 98Y on the report is ignored."],
          ["Angka bertanda biru tulisannya kurang jelas. Klik untuk melihat tulisan aslinya, lalu betulkan atau tekan <kbd>Enter</kbd>.", "Numbers marked blue are hard to read. Click one to see the original handwriting, then correct it or press <kbd>Enter</kbd>."],
          ["Total yang distabilo jingga salah hitung. Angka yang benar ada di sebelahnya.", "Totals highlighted in orange were added up wrong. The correct figure is next to them."],
          ["<b>Cetak Koreksi</b> menyiapkan form itu untuk pembuat laporannya. Untuk PDF, pilih Save as PDF.", "<b>Print Corrections</b> prepares that form for whoever wrote the report. For a PDF, choose Save as PDF."],
          ["<b>Setuju &amp; Lanjut</b> sampai laporan terakhir, lalu <b>Terapkan ke Tabel</b>.", "<b>Approve &amp; Next</b> until the last report, then <b>Apply to the Table</b>."],
        ],
        tips: ["Tabelnya selalu memakai hitungan yang benar, juga bila total di laporannya salah.", "The table always uses the correct sums, even when a total on the report is wrong."],
      },
      {
        id: "surat-jalan", judul: ["Membuat Surat Jalan", "Creating a Delivery Note"], foto: "form-sj", tab: "do",
        teks: ["Semua peran kecuali Viewer bisa membuatnya, dengan deret nomor divisinya masing-masing.", "Every role except Viewer can create one, each with its own division's number series."],
        langkah: [
          ["Pilih jenisnya: Export, Lokal, atau Lokal Retur.", "Choose the type: Export, Local or Local Return."],
          ["Ketik nomor invoice atau nama buyer di <b>Jadwal Terkait</b>.", "Type an invoice number or buyer name in <b>Linked Schedule</b>."],
          ["Pilih jadwalnya. Nomor invoice dan daftar barangnya ikut tercetak.", "Pick the schedule. Its invoice number and items are printed too."],
          ["Lengkapi penerima, nomor mobil, dan sopirnya, lalu terbitkan nomornya.", "Fill in the recipient, truck number and driver, then issue the number."],
        ],
        butir: [
          ["<b>No. Kendaraan</b> di jadwalnya masih kosong? Nomor mobil dari surat jalan ini langsung tampil di sana, semuanya bila lebih dari satu.", "Is the schedule's <b>Vehicle No.</b> still empty? It shows the plate numbers from this delivery note, all of them if there are several."],
        ],
        tips: ["Barangnya tidak ada di jadwal? Tekan <b>Input Manual</b>, lalu ketik sendiri.", "Goods not in a schedule? Press <b>Manual Input</b> and type them in."],
      },
      {
        id: "bagi-mobil", judul: ["Membagi Barang ke Beberapa Mobil", "Dividing Items Between Vehicles"], foto: "form-sj-mobil", tab: "do",
        teks: ["Dikirim dengan dua mobil atau lebih? Tentukan barang yang dibawa tiap mobil, supaya jelas mold mana naik mobil mana.", "Sending two or more vehicles? Say which items each one carries, so it is clear which mold goes on which vehicle."],
        langkah: [
          ["Tekan tombol <b>Nomor Mobil</b>, lalu isi nomor mobil dan sopirnya.", "Press the <b>Vehicle No.</b> button, then enter the plate number and the driver."],
          ["Barangnya langsung dibagi rata. Ganti nomornya bila berbeda, misalnya <b>1-6</b> atau <b>1, 3, 5</b>.", "Items are divided evenly at first. Change the numbers if needed, such as <b>1-6</b> or <b>1, 3, 5</b>."],
          ["Cocokkan daftarnya. Barang yang belum punya mobil, atau ada di dua mobil, disebut di bawahnya.", "Check the list. Items with no vehicle, or on two vehicles, are named below it."],
        ],
        tips: ["Tidak perlu dibagi? Kosongkan semua kotak <b>Barang</b>. Surat jalannya tercetak tanpa pembagian.", "No need to divide? Clear every <b>Items</b> box. The delivery note prints without the division."],
      },
      {
        id: "cetak-sj", judul: ["Mencetak Surat Jalan", "Printing a Delivery Note"], foto: "surat-jalan", tab: "do",
        teks: ["Barang yang naik mobil yang sama berbagi satu kotak nomor mobil. Dua mobil berarti dicetak dua kali, satu untuk tiap sopir.", "Items on the same vehicle share one plate number cell. Two vehicles mean it is printed twice, once for each driver."],
        langkah: [
          ["Pilih sopirnya. Kolom Diterima Oleh menyesuaikan.", "Choose the driver. The Received By box follows."],
          ["Tekan <b>Cetak</b>.", "Press <b>Print</b>."],
        ],
        butir: [
          ["Di surat jalan Export, baris Total juga menyebut jumlah mobilnya.", "On an Export delivery note, the Total row also gives the number of vehicles."],
          ["Daftar yang tidak muat satu lembar berlanjut ke lembar berikutnya, lengkap dengan nomor surat jalannya.", "A list too long for one sheet continues on the next, with the delivery note number on each sheet."],
        ],
      },
      {
        id: "dana", judul: ["Pengajuan Dana", "Fund Requests"], foto: "dana", tab: "fund", ubah: true,
        teks: ["Untuk membayar invoice forwarder, billing pajak, storage, dan biaya kiriman lainnya.", "For paying forwarder invoices, tax billings, storage and other shipment costs."],
        langkah: [
          ["Ketik sebagian nomor B/L atau AWB, lalu pilih. Vendor, jenis transaksi, dan Incoterms ikut terisi.", "Type part of the B/L or AWB number and pick it. The vendor, transaction type and Incoterms are filled in too."],
          ["<b>Upload</b> membaca invoice dari PDF, foto, atau hasil scan. Hasilnya Anda periksa dulu sebelum disimpan.", "<b>Upload</b> reads an invoice from a PDF, photo or scan. You check the result before it is saved."],
          ["Kiriman udara memakai <b>CW</b>, kiriman laut memakai <b>CBM</b>, menurut <b>Jenis Transaksi</b>. Lama <b>Storage</b> diisi di keduanya.", "Air shipments use <b>CW</b>, sea shipments use <b>CBM</b>, following the <b>Transaction Type</b>. The <b>Storage</b> days are filled in for both."],
          ["Periksa rincian biayanya, lalu terbitkan nomornya.", "Check the cost lines, then issue the number."],
        ],
        tips: ["Satu berkas berisi beberapa invoice? <b>Split Invoice</b> menjadikannya pengajuan sendiri-sendiri, <b>Merge Invoice</b> menggabungkannya jadi satu.", "Several invoices in one file? <b>Split Invoice</b> makes each one its own request, <b>Merge Invoice</b> joins them into one."],
        penting: ["Nomor invoice yang sudah pernah diajukan akan ditolak, supaya satu tagihan tidak terbayar dua kali.", "An invoice number that was already requested is refused, so the same bill is never paid twice."],
      },
      {
        id: "dana-riwayat", judul: ["Status Bayar dan Laporan", "Payment Status and Reports"], foto: "dana-riwayat", tab: "fund",
        teks: ["Riwayat Pengajuan Dana punya saringan dan laporannya sendiri.", "The Fund Request history has its own filters and reports."],
        langkah: [
          ["Saring menurut status bayar, misalnya <b>Lewat Jatuh Tempo</b>, dan rentang tanggal.", "Filter by payment status, such as <b>Overdue</b>, and by date range."],
          ["<b>Satu Mobil</b> mencari ongkos truk yang mungkin tertagih dua kali. <b>Summary</b> menjumlahkan per vendor dan per bulan. <b>Report</b> merangkum biaya setahun.", "<b>Same Truck</b> looks for trucking that may be billed twice. <b>Summary</b> totals by vendor and month. <b>Report</b> sums up the year's costs."],
          ["Tekan statusnya untuk menandai Lunas. EXIM dan Finance bisa melakukannya.", "Press the status to mark it Paid. EXIM and Finance can do this."],
          ["<b>Export</b> mengunduh daftarnya ke Excel.", "<b>Export</b> downloads the list to Excel."],
        ],
        tips: ["Jatuh tempo berwarna merah sudah lewat dan belum dibayar.", "A due date in red has passed and is still unpaid."],
      },
      {
        id: "dana-export", judul: ["Mengunduh Excel Pengajuan Dana", "Downloading Fund Requests to Excel"], foto: "dana-export", tab: "fund",
        teks: ["Satu kotak untuk tiga bentuk laporan.", "One box for three kinds of report."],
        langkah: [
          ["Pilih formatnya: <b>Payment Plan</b>, <b>Invoice Summary</b>, atau <b>Groupware</b>.", "Choose the format: <b>Payment Plan</b>, <b>Invoice Summary</b> or <b>Groupware</b>."],
          ["Saring status bayar, vendor, dan tanggalnya. <b>Reset</b> mengosongkannya lagi.", "Filter the payment status, vendor and dates. <b>Reset</b> clears them again."],
          ["Hapus centang yang tidak ikut diunduh.", "Untick anything you do not want."],
          ["Tekan <b>Unduh Excel</b>.", "Press <b>Download Excel</b>."],
          ["Khusus format Groupware: tombol <b>Groupware</b> menyalin kode laporannya. Tempel di Groupware dalam mode HTML, lalu lampirkan Excel-nya.", "Groupware format only: the <b>Groupware</b> button copies the report code. Paste it into Groupware in HTML mode, then attach the Excel file."],
        ],
      },
      {
        id: "pr-po", judul: ["PR dan PO", "PR and PO"], foto: "pr", tab: "po",
        teks: ["Buat PR lebih dulu, lalu tautkan ke PO supaya barangnya tidak diketik dua kali.", "Create the PR first, then link it to the PO so nobody types the items twice."],
        langkah: [
          ["Pilih <b>PR</b> untuk membuat PR, atau <b>PO</b> untuk membuat PO.", "Choose <b>PR</b> to create a PR, or <b>PO</b> to create a PO."],
          ["<b>Seri Nomor</b> mengikuti divisinya: EXIM, Purchasing, atau Engineering.", "The <b>Number Series</b> follows the division: EXIM, Purchasing or Engineering."],
          ["<b>Linked PR</b>: pilih PR-nya. Barang dan supplier tersalin ke PO ini.", "<b>Linked PR</b>: pick the PR. Its items and supplier are copied to this PO."],
        ],
        butir: [
          ["EXIM, Purchasing, dan Engineering bisa membuat PR dan PO. PPIC membuat PR, dan melihat PO.", "EXIM, Purchasing and Engineering can create PRs and POs. PPIC creates PRs and can view POs."],
          ["Di <b>PR</b>, tombol <b>Isi dari PR</b> membaca PR lama dari PDF atau hasil scan.", "In <b>PR</b>, the <b>Fill From PR</b> button reads an existing PR from a PDF or scan."],
        ],
      },
      {
        id: "surat", judul: ["Surat Bea Cukai", "Customs Letters"], foto: "surat", tab: "letter", ubah: true,
        teks: ["Surat kuasa, pernyataan, dan permohonan tersusun sendiri dari data jadwal.", "Powers of attorney, statements and applications are written for you from the schedule's data."],
        langkah: [
          ["Pilih jenis suratnya. Isiannya menyesuaikan.", "Choose the letter type. The form adjusts."],
          ["Ketik nomor AWB atau B/L, lalu pilih jadwalnya. Nomor aju, invoice, barang, dan PPJK terisi sendiri.", "Type the AWB or B/L number and pick the schedule. The Aju number, invoice, goods and PPJK are filled in."],
          ["Terbitkan nomornya, lalu cetak atau unduh sebagai Word.", "Issue the number, then print it or download it as Word."],
        ],
        tips: ["Di riwayat Surat, centang beberapa baris untuk mengunduh semuanya sekaligus.", "In the letter history, tick several rows to download them together."],
      },
      {
        id: "format", judul: ["Mengatur Nomor Urut dan Format", "Setting the Sequence and Format"], foto: "format-nomor", ubah: true,
        teks: ["Tombol gerigi di kartu nomor membuka pengaturan ini. Perubahannya berlaku untuk semua pengguna.", "The gear button on the number card opens these settings. Changes apply to everyone."],
        langkah: [
          ["Isi nomor yang akan terbit berikutnya. Kalau yang terakhir 035, isi 036.", "Enter the number to be issued next. If the last one was 035, enter 036."],
          ["Ubah <b>Format Nomor</b> dengan mengetik contoh nomor hari ini, atau dengan kode seperti {SEQ} dan {ROM}.", "Change the <b>Number Format</b> by typing today's number as an example, or with codes such as {SEQ} and {ROM}."],
          ["Khusus Pengajuan Dana: vendor yang Doc No-nya tidak dicetak, dan yang nomor invoicenya boleh sama.", "For Fund Requests only: vendors whose Doc No is not printed, and those allowed to repeat an invoice number."],
        ],
      },
      {
        id: "format-invoice", judul: ["Format Invoice Export dan Third Party", "Export and Third Party Invoice Formats"], foto: "format-invoice", tab: "invoice", ubah: true,
        teks: ["Pilih <b>Invoice</b>, lalu tekan tombol gerigi di kartu nomor. Untuk Local Sale, buka dulu tab Invoice Local Sale.", "Choose <b>Invoice</b>, then press the gear button on the number card. For Local Sale, open the Local Sale Invoice tab first."],
        langkah: [
          ["<b>Export</b> dipakai invoice yang <b>Skema Invoice</b>-nya Direct Invoice.", "<b>Export</b> is used when the <b>Invoice Scheme</b> is Direct Invoice."],
          ["<b>Third Party</b> terpakai sendiri begitu skemanya Third Party Invoice. Tekan <b>Ubah</b> untuk mengganti formatnya.", "<b>Third Party</b> is used automatically once the scheme is Third Party Invoice. Press <b>Change</b> to set a new format."],
          ["Third Party melanjutkan nomor Export. <b>Local Sale</b> punya urutan sendiri, mulai dari 001.", "Third Party continues the Export numbers. <b>Local Sale</b> has its own sequence, starting at 001."],
        ],
        tips: ["Cukup ketik contoh nomornya, misalnya <span class='pd-nomor'>DDI - CRBM - XII - 063 - 20261222</span>. Tanggal dan nomor urutnya dikenali sendiri.", "Just type an example number, such as <span class='pd-nomor'>DDI - CRBM - XII - 063 - 20261222</span>. Its date and sequence are recognised."],
      },
    ],
  },
  {
    id: "cek", judul: ["Cek Dokumen", "Docs Check"], halaman: "checker", alamat: "#/cek",
    isi: ["Menemukan salah ketik di draft PIB, PEB, B/L, manifes, COO, ISPM, fumigasi, dan polis sebelum diajukan.", "Catch typing errors in PIB, PEB, B/L, manifest, COO, ISPM, fumigation and policy drafts before they are filed."],
    bagian: [
      {
        id: "pib", judul: ["Memeriksa Draft PIB atau PEB", "Checking a PIB or PEB Draft"], foto: "cek",
        teks: ["Draft CEISA dibandingkan dengan jadwalnya. Berkasnya hanya dibaca di browser ini dan tidak diunggah ke mana pun.", "The CEISA draft is compared with its schedule. Files are only read in this browser and are not uploaded anywhere."],
        langkah: [
          ["Pilih jenis pemeriksaannya.", "Choose what to check."],
          ["Masukkan <b>CIPL</b>, dalam Excel atau PDF.", "Add the <b>CIPL</b>, in Excel or PDF."],
          ["Masukkan <b>draft PIB atau PEB</b>: Excel dari CEISA, atau PDF-nya. Kedua berkas boleh diseret bersamaan.", "Add the <b>PIB or PEB draft</b>: the CEISA Excel file, or its PDF. You can drag both files in together."],
          ["Jadwalnya terpilih sendiri dari nomor di berkasnya: Aju, invoice, B/L-AWB, dan lainnya. Kalau keliru, tekan <b>Ganti</b>.", "The schedule is found from the numbers in the files: Aju, invoice, B/L-AWB and others. If it is the wrong one, press <b>Change</b>."],
          ["Hasilnya langsung keluar. Tekan <b>Periksa</b> setelah mengubah isian di atas.", "Results appear right away. Press <b>Check</b> after changing anything above."],
        ],
      },
      {
        id: "hasil", judul: ["Membaca Hasilnya", "Reading the Results"], foto: "cek-hasil",
        teks: ["Bereskan semua yang bertanda <b>MISMATCH</b> sebelum draft diajukan. <b>INFO</b> cukup diketahui.", "Clear everything marked <b>MISMATCH</b> before filing. <b>INFO</b> is just for your information."],
        langkah: [
          ["Kesimpulannya, dan berkas mana saja yang dibandingkan.", "The verdict, and which files were compared."],
          ["Ringkasan tiap bagian. Tekan satu bagian untuk melompat ke barisnya.", "A summary of each section. Press one to jump to its rows."],
          ["<b>Cetak Draft</b> menandai isian yang salah dengan stabilo. <b>Salin Temuan</b> menyalin daftarnya untuk dikirim ke PPJK.", "<b>Print Draft</b> highlights the wrong fields. <b>Copy Findings</b> copies the list to send to your PPJK."],
        ],
        tips: ["Sesudah perusahaan menjadi Kawasan Berikat, draft BC 2.3 dari CEISA diperiksa dengan cara yang sama.", "Once the company is a bonded zone, BC 2.3 drafts from CEISA are checked the same way."],
      },
      {
        id: "lain", judul: ["B/L, Manifes, COO, dan Asuransi", "B/L, Manifest, COO and Insurance"], foto: "cek-bl",
        teks: ["Tiap pemeriksaan membandingkan satu dokumen dengan acuannya.", "Each check compares one document with its reference."],
        langkah: [
          ["Pilih pemeriksaannya. Setelah berkasnya dimuat, hasilnya tertulis di kartunya.", "Choose the check. Once its file is loaded, the result is written on its card."],
          ["Kiri acuannya, kanan dokumen yang diperiksa. Seret semua berkas satu kiriman sekaligus; tiap berkas masuk ke kotaknya sendiri.", "The reference goes on the left, the document to check on the right. Drag in all files of a shipment at once; each finds its own box."],
        ],
        butir: [
          ["<b>BL/AWB</b> dan <b>Asuransi</b> dibandingkan dengan CIPL.", "<b>BL/AWB</b> and <b>Insurance</b> are compared with the CIPL."],
          ["<b>Manifes</b> dan <b>COO</b> dibandingkan dengan B/L atau AWB, dibantu CIPL.", "<b>Manifest</b> and <b>COO</b> are compared with the B/L or AWB, with help from the CIPL."],
          ["Jadwalnya terpilih sendiri, juga dari nomor COO, polis, atau kontainer, dan mengisi data yang tidak ada di acuannya.", "The schedule is found by itself, also from the COO, policy or container number, and fills in what the reference lacks."],
          ["Jumlah dan satuan tiap barang ikut dicocokkan. 1 SET di jadwal tetapi 2 SET di dokumennya ditandai berbeda.", "The quantity and unit of every item are compared too. 1 SET in the schedule but 2 SETS in the document is marked as different."],
          ["Ada nilai yang salah terbaca? Betulkan dengan ikon pensil di barisnya.", "Was a value read wrongly? Correct it with the pencil icon on its row."],
        ],
      },
      {
        id: "sertifikat", judul: ["ISPM #15 dan Fumigasi", "ISPM #15 and Fumigation"], foto: "cek-ispm",
        teks: ["Draft sertifikat dari perusahaan fumigasi dicocokkan dengan B/L dan CIPL, lalu perlakuannya dengan standar ISPM 15.", "The fumigation company's draft is compared with the B/L and CIPL, and its treatment with the ISPM 15 standard."],
        langkah: [
          ["Pilih <b>ISPM #15</b> atau <b>Fumigasi</b>.", "Choose <b>ISPM #15</b> or <b>Fumigation</b>."],
          ["Masukkan <b>B/L</b> dan <b>CIPL</b> sebagai acuannya. Salah satunya saja juga bisa.", "Add the <b>B/L</b> and <b>CIPL</b> as the reference. Just one of them works too."],
          ["Masukkan draftnya: Word, Excel, atau PDF, dengan susunan apa pun.", "Add the draft: Word, Excel or PDF, in any layout."],
          ["Jadwalnya terpilih sendiri, dan mengisi yang tidak tertulis di B/L dan CIPL, misalnya nomor kontainer dan tanggal stuffing.", "The schedule is found by itself and fills in what the B/L and CIPL leave out, such as the container number and stuffing date."],
          ["Kirim yang <b>Tidak Cocok</b> ke perusahaan fumigasinya. <b>Salin Temuan</b> menyalin daftarnya.", "Send every <b>Mismatch</b> to the fumigation company. <b>Copy Findings</b> copies the list."],
        ],
        butir: [
          ["Kalau kedua draftnya dimuat, tanggal, dosis, dan lama fumigasinya ikut dibandingkan satu sama lain.", "When both drafts are loaded, their fumigation date, dose and exposure are compared with each other too."],
          ["Salah tulis di draftnya sendiri juga ditandai: nomor sertifikat yang berbeda di lampiran, atau berat seperti <span class='pd-nomor'>1,053,00</span>.", "Mistakes within the draft are marked too: a different certificate number on the attachment, or a weight such as <span class='pd-nomor'>1,053,00</span>."],
        ],
      },
      {
        id: "alias", judul: ["Kapal atau Voyage yang Punya Alias", "Vessels and Voyages With an Alias"], foto: "cek-alias",
        teks: ["Satu pelayaran kadang punya dua nomor voyage, dan tiap dokumen menulis yang berbeda. Alias membuat keduanya dianggap sama.", "One sailing sometimes has two voyage numbers, and each document uses a different one. An alias makes them count as the same."],
        langkah: [
          ["Nama kapal atau voyage yang berbeda tampil <b>Tidak Cocok</b>.", "A different vessel name or voyage shows as <b>Mismatch</b>."],
          ["Pelayarannya memang sama? Tekan <b>Tambah Alias</b>. Kotaknya sudah terisi tulisan di dokumennya, jadi tinggal <b>Simpan</b>.", "Is it the same sailing? Press <b>Add Alias</b>. The box already holds what the document says, so just press <b>Save</b>."],
        ],
        butir: [
          ["Aliasnya tersimpan di jadwal dan berlaku untuk semua pemeriksaan: PIB/PEB, B/L, manifes, COO, asuransi, ISPM, dan fumigasi.", "The alias is saved on the schedule and applies to every check: PIB/PEB, B/L, manifest, COO, insurance, ISPM and fumigation."],
          ["Bisa juga diisi di form jadwal, di kotak <b>Alias Voyager</b> dan <b>Alias Voyage</b>. Lebih dari satu? Pisahkan dengan koma.", "You can also enter it on the schedule form, in <b>Voyager Alias</b> and <b>Voyage Alias</b>. More than one? Separate them with commas."],
          ["Dikosongkan berarti hanya nama aslinya yang dipakai. Selain nama asli dan aliasnya tetap <b>Tidak Cocok</b>.", "Left empty, only the original name is used. Anything other than the original name and its aliases still shows as <b>Mismatch</b>."],
        ],
      },
    ],
  },
  {
    id: "banding", judul: ["Banding Quotation dan Hitung Biaya", "Quotations and Cost Estimates"], halaman: "banding", alamat: "#/banding",
    isi: ["Membandingkan harga vendor, dan memperkirakan biaya kiriman sebelum berjalan.", "Compare vendor prices, and estimate a shipment's cost before it moves."],
    bagian: [
      {
        id: "pilih", judul: ["Memilih Invoice", "Choosing an Invoice"], foto: "banding",
        teks: ["Mulai dari invoice atau penawaran yang ingin Anda nilai wajar tidaknya.", "Start with the invoice or offer whose price you want to judge."],
        langkah: [
          ["Unggah invoicenya: PDF, foto, atau hasil scan.", "Upload the invoice: PDF, photo or scan."],
          ["Atau cari yang sudah pernah diinput, lewat nomor invoice, vendor, atau B/L.", "Or look for one already recorded, by invoice number, vendor or B/L."],
          ["Sebelum mengetik, lima invoice terbaru langsung ditawarkan.", "Before you type, the five newest invoices are offered."],
          ["<b>Ketik Manual</b> untuk penawaran yang belum berbentuk invoice.", "<b>Enter Manually</b> is for an offer that is not an invoice yet."],
        ],
      },
      {
        id: "hasil", judul: ["Membaca Perbandingan", "Reading the Comparison"], foto: "banding-hasil",
        teks: ["Yang dibandingkan harga satuannya, bukan total invoicenya: per kg, per CBM, per kontainer, atau per kiriman.", "Unit prices are compared, not invoice totals: per kg, per CBM, per container or per shipment."],
        langkah: [
          ["Invoice yang dinilai. <b>Periksa Rincian</b> untuk membetulkan kelompok tagihannya.", "The invoice being judged. Use <b>Check the Lines</b> to correct how its charges are grouped."],
          ["Saringannya sudah mengikuti jenis kiriman yang sama. Ubah bila perlu.", "The filters already match the same kind of shipment. Change them if you need to."],
          ["Hijau paling murah, merah lebih mahal dari nilai tengah. Buka satu baris untuk melihat invoice pembandingnya.", "Green is cheapest, red is above the median. Open a row to see the invoices behind it."],
        ],
      },
      {
        id: "hitung", judul: ["Hitung Biaya", "Cost Calculator"], foto: "hitung",
        teks: ["Perkiraan freight, biaya lokal, dan pajak. Tarifnya diambil dari invoice yang sudah pernah Anda bayar.", "An estimate of freight, local charges and taxes. Rates come from invoices you have already paid."],
        langkah: [
          ["Pilih <b>Hitung Biaya</b> di menu halaman Banding Quotation.", "Choose <b>Cost Calculator</b> in the menu of the Compare Quotations page."],
          ["Isi barang, nilai, berat, dan ukurannya. Angka abu-abu terisi sendiri dan boleh diganti.", "Enter the goods, value, weight and size. Grey figures are filled in for you and can be replaced."],
          ["Totalnya, dipisah antara biaya pengiriman dan pajak.", "The total, split into shipping costs and taxes."],
          ["Salin ringkasannya untuk email, atau unduh Excel-nya.", "Copy the summary for an email, or download it as Excel."],
        ],
      },
    ],
  },
  {
    id: "hscode", judul: ["Database HS Code", "HS Code Database"], halaman: "hscode", alamat: "#/hscode",
    isi: ["HS Code yang pernah dipakai, lengkap dengan foto barang, tarif, dan izinnya.", "HS Codes used before, with item photos, duty rates and permits."],
    bagian: [
      {
        id: "cari", judul: ["Mencari dan Menyalin", "Finding and Copying"], foto: "hscode",
        teks: ["Database ini juga dipakai form jadwal, jadi satu barang cukup dicari sekali.", "The schedule form uses this database too, so an item only has to be looked up once."],
        langkah: [
          ["Cari nama barang atau kodenya.", "Search for the item or its code."],
          ["Saring menurut jenis barang, izin, atau COO.", "Filter by goods category, permit or COO."],
          ["Tekan fotonya untuk melihatnya lebih besar. Angkanya jumlah foto barang itu.", "Press a photo to view it larger. The number is how many photos the item has."],
          ["Tekan kodenya untuk menyalin.", "Press a code to copy it."],
          ["<b>Tambah HS Code</b>, untuk peran EXIM.", "<b>Add HS Code</b>, for the EXIM role."],
        ],
      },
      {
        id: "tambah", judul: ["Menambah HS Code", "Adding an HS Code"], foto: "hscode-tambah", ubah: true,
        teks: ["Isi sekali dengan lengkap. Form jadwal akan memakainya untuk mengisi tarif dan mengingatkan izin yang wajib.", "Fill it in completely once. The schedule form then uses it to set the duty rate and remind you of required permits."],
        langkah: [
          ["<b>Detail</b> berisi nama, kode, dan tarif BM. <b>Foto</b> berisi foto barangnya. <b>Tarif COO</b> berisi tarif preferensi tiap skema.", "<b>Details</b> holds the name, code and duty rate. <b>Photos</b> holds the item photos. <b>COO Rates</b> holds the preferential rate of each scheme."],
          ["Pilih dokumen yang wajib: PI, LS, atau SNI.", "Choose the required documents: PI, LS or SNI."],
          ["Tekan <b>Simpan</b>, atau <kbd>Ctrl</kbd> <kbd>S</kbd>.", "Press <b>Save</b>, or <kbd>Ctrl</kbd> <kbd>S</kbd>."],
        ],
      },
      {
        id: "foto", judul: ["Menambah Foto Barang", "Adding Item Photos"], foto: "hscode-foto",
        teks: ["Semua peran bisa menambahkan foto: tekan ikon kamera di tabel. Barangnya sudah berfoto? Buka fotonya, lalu tekan <b>Ubah Foto</b>.", "Every role can add photos: press the camera icon in the table. Item already has photos? Open one, then press <b>Edit Photos</b>."],
        langkah: [
          ["Tekan <b>Tambah Foto</b>, seret fotonya ke sini, atau tempel dengan <kbd>Ctrl</kbd> <kbd>V</kbd>. Di ponsel, <b>Ambil Foto</b> membuka kamera.", "Press <b>Add Photos</b>, drag photos here, or paste them with <kbd>Ctrl</kbd> <kbd>V</kbd>. On a phone, <b>Take Photo</b> opens the camera."],
          ["Hapus foto yang salah. Selain EXIM, yang bisa dihapus hanya foto unggahan sendiri.", "Remove a wrong photo. Roles other than EXIM can only remove photos they uploaded themselves."],
          ["Tekan <b>Simpan</b>. Fotonya baru diunggah saat itu.", "Press <b>Save</b>. The photos are uploaded at that point."],
        ],
        tips: ["Satu barang bisa punya sampai 10 foto. Foto pertama yang tampil di tabel.", "An item can have up to 10 photos. The first one shows in the table."],
      },
      {
        id: "lihat-foto", judul: ["Melihat dan Mengunduh Foto", "Viewing and Downloading Photos"], foto: "hscode-lihat",
        teks: ["Tekan foto di tabel untuk membukanya selayar penuh.", "Press a photo in the table to open it full screen."],
        langkah: [
          ["Klik fotonya untuk memperbesar, lalu geser untuk melihat bagian lainnya. Klik lagi untuk kembali.", "Click the photo to zoom in, then drag to see other parts. Click again to go back."],
          ["Pilih foto lain di sini, atau pakai tombol panah.", "Choose another photo here, or use the arrow keys."],
          ["<b>Unduh</b> menyimpan foto yang sedang dilihat.", "<b>Download</b> saves the photo you are viewing."],
          ["<b>Unduh Semua</b> menyimpan semua foto barang ini dalam satu berkas ZIP.", "<b>Download All</b> saves every photo of this item in one ZIP file."],
        ],
        tips: ["Perlu foto banyak barang sekaligus? Cari atau saring daftarnya, buka menu titik tiga, lalu pilih <b>Unduh Foto</b>.", "Need photos of many items at once? Search or filter the list, open the three-dot menu, then choose <b>Download Photos</b>."],
      },
    ],
  },
  {
    id: "master", judul: ["Master Data", "Master Data"], halaman: "master", alamat: "#/master",
    isi: ["Alamat, kontak, dan syarat customer serta supplier.", "Addresses, contacts and terms of customers and suppliers."],
    bagian: [
      {
        id: "daftar", judul: ["Customer dan Supplier", "Customers and Suppliers"], foto: "master",
        teks: ["Memilih nama dari sini di jadwal, CIPL, surat jalan, atau PO langsung mengisi alamat dan syaratnya.", "Picking a name from here in a schedule, CIPL, delivery note or PO fills in its address and terms."],
        langkah: [
          ["Jenis penjualan customer: Export atau Local.", "The customer's sales type: Export or Local."],
          ["Pilih <b>Customer</b> atau <b>Supplier</b>.", "Choose <b>Customer</b> or <b>Supplier</b>."],
          ["Tambah nama baru.", "Add a new name."],
          ["Unduh atau unggah banyak nama sekaligus lewat Excel.", "Download or upload many names at once with Excel."],
          ["Ubah atau hapus satu nama.", "Edit or delete a single name."],
        ],
        tips: ["Nama yang pernah dipakai di jadwal atau dokumen masuk sendiri ke daftar ini. Tinggal lengkapi alamatnya.", "Names used in a schedule or document are listed automatically. Just complete their address."],
      },
      {
        id: "isi", judul: ["Melengkapi Data Perusahaan", "Completing a Company's Data"], foto: "master-tambah", ubah: true,
        teks: ["Tulis alamat persis seperti yang harus tercetak di CIPL. Boleh beberapa baris.", "Write the address exactly as it should appear on the CIPL. Several lines are fine."],
        langkah: [
          ["Mengganti nama di sini tidak mengubah dokumen yang sudah terbit.", "Changing a name here does not alter documents already issued."],
          ["Tekan <b>Simpan</b>, atau <kbd>Ctrl</kbd> <kbd>S</kbd>.", "Press <b>Save</b>, or <kbd>Ctrl</kbd> <kbd>S</kbd>."],
        ],
      },
    ],
  },
  {
    id: "masterlist", judul: ["Masterlist", "Masterlist"], halaman: "masterlist", alamat: "#/masterlist",
    isi: ["Kuota fasilitas Masterlist dan pemakaiannya.", "The Masterlist quota and how much of it is used."],
    bagian: [
      {
        id: "kuota", judul: ["Membaca Sisa Kuota", "Reading the Remaining Quota"], foto: "masterlist",
        teks: ["Pastikan kuotanya masih ada sebelum mesin dikapalkan.", "Make sure there is quota left before a machine is shipped."],
        langkah: [
          ["Mesin yang masih punya kuota. Kotak biru masih tersedia, abu-abu sudah terpakai.", "Machines with quota left. Blue boxes are available, grey ones are used."],
          ["Nomor SK dan masa berlakunya.", "The decree number and how long it is valid."],
          ["<b>Catat Realisasi</b> setelah PIB-nya terbit.", "<b>Record a Realization</b> once the PIB is issued."],
          ["Tiap baris: kuota, yang terpakai, dan sisanya. Ikon mata membuka riwayat PIB-nya.", "Each row: quota, used and remaining. The eye icon opens its PIB history."],
        ],
      },
      {
        id: "realisasi", judul: ["Mencatat Realisasi", "Recording a Realization"], foto: "realisasi", ubah: true,
        teks: ["Jadwal Import yang memakai fasilitas Masterlist muncul di <b>Belum Dicatat</b> sampai langkah ini selesai.", "Import schedules using the Masterlist facility stay under <b>Not Yet Recorded</b> until you do this."],
        langkah: [
          ["Ketik nomor ajunya, atau empat angka terakhirnya saja.", "Type the Aju number, or just its last four digits."],
          ["Pilih baris Masterlist-nya, jumlah, dan nilainya.", "Choose the Masterlist row, the quantity and the value."],
          ["Tekan <b>Simpan</b>, atau <kbd>Ctrl</kbd> <kbd>S</kbd>. Sisa kuotanya langsung berkurang.", "Press <b>Save</b>, or <kbd>Ctrl</kbd> <kbd>S</kbd>. The remaining quota drops right away."],
        ],
      },
    ],
  },
  {
    id: "akun", judul: ["Akun dan Cadangan Data", "Accounts and Backups"], halaman: "accounts", alamat: "#/akun",
    isi: ["Mendaftarkan pengguna, mengatur perannya, dan menyimpan salinan data.", "Register users, set their roles and keep a copy of the data."],
    bagian: [
      {
        id: "akun", judul: ["Mengelola Akun", "Managing Accounts"], foto: "akun",
        teks: ["Akun baru mulai sebagai Viewer. Pilih perannya setelah terdaftar.", "New accounts start as Viewer. Choose their role after registering them."],
        langkah: [
          ["Isi nama, username, dan kata sandi awalnya, lalu <b>Daftarkan Akun</b>.", "Enter the name, username and first password, then <b>Register Account</b>."],
          ["Pilih perannya. Perubahannya langsung berlaku.", "Choose the role. It takes effect right away."],
          ["Ubah nama, ganti kata sandi, atau hapus akunnya.", "Change the name, reset the password or delete the account."],
        ],
        tips: ["Karyawan keluar? Pilih peran <b>Nonaktif</b>. Akunnya tidak bisa masuk lagi, dan riwayat pekerjaannya tetap ada.", "Someone leaving? Choose the <b>Inactive</b> role. They can no longer sign in, and their past work stays."],
      },
      {
        id: "cadangan", judul: ["Mencadangkan Data", "Backing Up the Data"], foto: "cadangan",
        teks: ["Cadangan lengkap terdiri dari dua berkas: data dalam Excel, dan lampiran dalam .zip. Simpan keduanya di tempat yang aman.", "A full backup is two files: the data in Excel and the attachments in a .zip. Keep both somewhere safe."],
        langkah: [
          ["<b>Unduh Cadangan</b> seminggu sekali. Pengingatnya muncul bila sudah lewat 7 hari.", "<b>Download Backup</b> once a week. You are reminded when it has been over 7 days."],
          ["<b>Pulihkan dari Excel</b>: tambahkan data yang hilang saja, atau samakan semuanya dengan cadangan.", "<b>Restore From Excel</b>: add only what is missing, or make everything match the backup."],
          ["<b>Unduh Lampiran</b> sebulan sekali, lebih ringan lewat komputer. Foto barang HS Code ikut di dalamnya.", "<b>Download Attachments</b> once a month, best done on a computer. HS Code item photos are included."],
          ["<b>Pulihkan Lampiran</b> hanya menambah berkas yang belum ada.", "<b>Restore Attachments</b> only adds files that are missing."],
        ],
        penting: ["Jangan mengubah nama lembar, judul kolom, atau lembar tersembunyi <b>_skema</b> di berkas Excel cadangan.", "Do not change the sheet names, column titles or the hidden <b>_skema</b> sheet in the backup file."],
      },
    ],
  },
  {
    id: "kb", judul: ["Kawasan Berikat", "Bonded Zone"], halaman: "kb", alamat: "#/kb",
    isi: ["Bersiap sebelum izinnya terbit, lalu dokumen BC, IT Inventory, dan laporan untuk Bea Cukai.", "Get ready before the permit is issued, then BC documents, IT Inventory and the customs reports."],
    bagian: [
      {
        id: "siap", judul: ["Bersiap dan Menyalakan", "Getting Ready and Turning It On"], foto: "kb-siap", ubah: true,
        teks: ["Selama mode ini mati, bagian lain aplikasi tidak berubah sama sekali. Jadi semuanya bisa diisi dan dicoba lebih dulu.", "While this mode is off, the rest of the app does not change at all, so everything can be filled in and tried out first."],
        langkah: [
          ["<b>Data Perusahaan</b>: isi izin, kantor pabean pengawas, kode perusahaan, dan penanda tangannya. Semua dokumen BC memakainya.", "<b>Company Data</b>: enter the permit, supervising customs office, company code and signatory. Every BC document uses them."],
          ["<b>Daftar Kesiapan</b>: centang yang sudah beres. Yang berlingkaran diperiksa aplikasi sendiri; menekannya membuka tempat mengerjakannya.", "<b>Readiness List</b>: tick what is done. The app checks the ones with a circle itself; pressing one opens the place to do it."],
          ["Tekan <b>Nyalakan</b> begitu izinnya terbit, lalu isi tanggal berlakunya. Jadwal sebelum tanggal itu tetap memakai aturan lama.", "Press <b>Turn On</b> once the permit is issued, then enter its effective date. Schedules before that date keep the old rules."],
        ],
        penting: ["Database-nya dipasang sekali dengan <b>migration-kawasan-berikat.sql</b> di Supabase. Syarat izin dan peraturannya bisa berubah, jadi pastikan lagi ke kantor Bea Cukai.", "The database is installed once with <b>migration-kawasan-berikat.sql</b> in Supabase. Permit requirements and regulations can change, so confirm them with the customs office."],
        tips: ["Mode ini bisa dimatikan lagi kapan saja. Dokumen dan stoknya tetap tersimpan.", "The mode can be turned off again at any time. Its documents and stock stay saved."],
      },
      {
        id: "jadwal", judul: ["Yang Berubah di Jadwal", "What Changes in the Schedules"], foto: "kb-jadwal", ubah: true,
        teks: ["Dokumen, tahap, dan pungutannya mengikuti tanggal berlaku tanpa perlu diatur satu per satu.", "Documents, steps and duties follow the effective date, with nothing to set one by one."],
        langkah: [
          ["<b>Dokumen Pabean</b> terisi sendiri: BC 2.3 untuk Import, BC 2.7 untuk Local Sale. Ganti di sini kalau berbeda.", "<b>Customs Document</b> fills itself in: BC 2.3 for Import, BC 2.7 for Local Sale. Change it here if it differs."],
          ["Nama tabnya ikut berganti, misalnya <b>Data BC 2.3</b>.", "The tab's name follows, for example <b>BC 2.3 Data</b>."],
        ],
        butir: [
          ["Import BC 2.3: Bea Masuk ditangguhkan, PPN dan PPh tidak dipungut. Tidak ada Billing, dan selesainya saat SPPD.", "Import with BC 2.3: import duty is deferred, PPN and PPh are not collected. There is no Billing, and it ends with the SPPD."],
          ["Local Sale: BC 2.7 ke customer di Kawasan Berikat, BC 2.5 ke customer lain, BC 4.1 untuk barang asal dalam negeri.", "Local Sale: BC 2.7 to customers in a bonded zone, BC 2.5 to other customers, BC 4.1 for domestic-origin goods."],
          ["Export tetap memakai PEB, dengan kategori barang dari Kawasan Berikat.", "Exports still use the PEB, with the category for goods from a bonded zone."],
        ],
        tips: ["Di panel detail jadwal, <b>Buka BC 2.3</b> membuat dokumennya, atau membukanya kalau sudah ada.", "In the schedule's detail panel, <b>Open BC 2.3</b> creates the document, or opens it if it already exists."],
      },
      {
        id: "dokumen", judul: ["Daftar Dokumen BC", "The BC Document List"], foto: "kb-dokumen",
        teks: ["BC 2.3, 2.5, 2.6.1, 2.6.2, 2.7, 4.0, dan 4.1 dibuat dan dipantau di satu tempat.", "BC 2.3, 2.5, 2.6.1, 2.6.2, 2.7, 4.0 and 4.1 are created and followed in one place."],
        langkah: [
          ["<b>Buat Dokumen</b>, untuk peran EXIM: pilih jenisnya, lalu jadwal yang mau disalin. Barang, pemasok, dan pengangkutnya ikut terisi.", "<b>Create Document</b>, for the EXIM role: choose the type, then the schedule to copy. Its items, supplier and transport are filled in."],
          ["Cari nomor aju, nomor daftar, atau nama. Saring menurut jenis dan status.", "Search by AJU number, registration number or name. Filter by type and status."],
          ["Tekan barisnya untuk membuka dokumennya.", "Press a row to open the document."],
          ["Menu titik tiga, juga untuk EXIM: <b>Ambil dari Excel CEISA</b> memasukkan dokumen yang sudah dibuat di portal.", "The three-dot menu, also for EXIM: <b>Import a CEISA Excel File</b> brings in documents already made on the portal."],
        ],
      },
      {
        id: "formulir", judul: ["Mengisi Formulirnya", "Filling In the Form"], foto: "kb-formulir", ubah: true,
        teks: ["Susunannya sama dengan layar isian CEISA 4.0.", "It is laid out like the CEISA 4.0 entry screens."],
        langkah: [
          ["Yang masih kurang dihitung selagi diisi. Buka daftarnya, lalu tekan satu baris untuk menuju kotaknya.", "What is still missing is counted as you fill it in. Open the list and press a line to go to its box."],
          ["Sembilan bagian bernomor. Titik oranye berarti belum lengkap.", "Nine numbered sections. An orange dot means something is missing."],
          ["<b>Ambil Nomor</b> memberi nomor aju berikutnya. Nomor dari portal bisa ditempel di sini.", "<b>Get a Number</b> gives the next AJU number. A number from the portal can be pasted here."],
          ["<b>Simpan</b>, atau <kbd>Ctrl</kbd> <kbd>S</kbd>. Boleh disimpan sebelum lengkap.", "<b>Save</b>, or <kbd>Ctrl</kbd> <kbd>S</kbd>. It can be saved before it is complete."],
        ],
        tips: ["Untuk BC 2.5 dan BC 2.7, <b>Isi Bahan Baku dari Konversi</b> merinci bahannya dari pemasukan yang paling lama.", "For BC 2.5 and BC 2.7, <b>Fill Materials from Conversions</b> lists the materials from the oldest receipts first."],
      },
      {
        id: "ceisa", judul: ["Mengirim ke CEISA 4.0", "Sending to CEISA 4.0"], foto: "kb-ceisa", ubah: true,
        teks: ["Ada dua cara: mengunggah Excel-nya di portal, atau host to host langsung dari sini.", "There are two ways: upload the Excel file on the portal, or send host to host straight from here."],
        langkah: [
          ["Pilih caranya. <b>Unggah Excel</b> langsung bisa dipakai tanpa memasang apa pun.", "Choose the way. <b>Excel Upload</b> works straight away with nothing to install."],
          ["Unduh satu Excel dokumen BC dari portal, lalu pilih di sini. Dokumen berikutnya memakai susunan kolom dan kode yang sama.", "Download one BC document's Excel file from the portal and choose it here. Later documents use the same columns and codes."],
          ["<b>Host to Host</b>: ikuti langkahnya sekali, lalu tekan <b>Uji Sambungan</b>. Kata sandi portal hanya disimpan di Supabase.", "<b>Host to Host</b>: follow the steps once, then press <b>Test Connection</b>. The portal password is kept only in Supabase."],
        ],
        penting: ["Kedua cara ini belum pernah dicoba ke server Beacukai. Cocokkan dulu dengan contoh dari portal, dan mulai host to host di lingkungan uji coba sebagai Draft.", "Neither way has been tried against the customs servers yet. Match a sample from the portal first, and start host to host in the trial environment as a Draft."],
      },
      {
        id: "status", judul: ["Sesudah Dokumennya Terdaftar", "After the Document Is Registered"], foto: "kb-status", ubah: true,
        teks: ["Nomor aju, nomor SPPB, dan tahapnya ikut tertulis di jadwalnya.", "The AJU number, SPPB number and steps are written to its schedule too."],
        langkah: [
          ["<b>Catat Status</b>: isi nomor daftar, SPPB, dan tanggalnya dari respon Bea Cukai. Lewat host to host, tombolnya <b>Cek Status</b>.", "<b>Record Status</b>: enter the registration number, SPPB and dates from the customs response. With host to host, the button is <b>Check Status</b>."],
          ["Begitu barangnya keluar atau diterima, tekan <b>Catat ke IT Inventory</b>.", "Once the goods have left or arrived, press <b>Record in IT Inventory</b>."],
        ],
        tips: ["Dokumen yang sudah dikirim terkunci. Untuk membetulkannya, kembalikan dulu statusnya ke <b>Draft</b>.", "A document that has been sent is locked. To correct it, set its status back to <b>Draft</b> first."],
      },
      {
        id: "stok", judul: ["Mencatat Pergerakan Barang", "Recording Goods Movements"], foto: "kb-mutasi", peran: ["exim", "ppic"],
        teks: ["IT Inventory menghitung saldo dari semua yang tercatat di <b>Buku Mutasi</b>.", "IT Inventory works out balances from everything recorded in the <b>Movement Ledger</b>."],
        langkah: [
          ["<b>Belum Dicatat</b>: dokumen BC dan PEB yang barangnya sudah bergerak. Tekan <b>Catat</b>, cocokkan kode dan jumlahnya, lalu simpan.", "<b>Not Recorded Yet</b>: BC documents and PEBs whose goods have moved. Press <b>Record</b>, check the codes and quantities, then save."],
          ["<b>Catat</b> untuk kejadian lain: produksi, penyesuaian, pemusnahan, atau stock opname. Bahan baku produksi terisi dari konversinya.", "<b>Record</b> for anything else: production, adjustments, destruction or a stock-take. Production fills in its materials from the conversion."],
          ["Salah catat? Tekan <b>Batalkan</b> dan tulis alasannya. Saldonya kembali, dan catatannya tetap terbaca.", "Recorded something wrong? Press <b>Cancel</b> and give the reason. The balance is restored and the record stays readable."],
        ],
      },
      {
        id: "barang", judul: ["Daftar Barang dan Konversi", "Items and Conversions"], foto: "kb-barang", peran: ["exim", "ppic"],
        teks: ["Isi sekali sebelum mode dinyalakan: daftar barang, saldo awal, lalu konversinya.", "Fill these in once before turning the mode on: the items, their opening balances, then the conversions."],
        langkah: [
          ["Menu titik tiga: <b>Unduh Templat Excel</b>, isi, lalu <b>Unggah Barang &amp; Saldo Awal</b>. Hasil stock opname diunggah dari menu yang sama.", "The three-dot menu: <b>Download Excel Template</b>, fill it in, then <b>Upload Items &amp; Opening Balances</b>. Stock-take results are uploaded from the same menu."],
          ["Saldo tiap barang saat ini.", "Each item's current balance."],
          ["Lihat mutasinya, ubah, atau hapus barang yang belum pernah dipakai.", "View its movements, edit it, or delete an item that has never been used."],
          ["<b>Konversi</b>: bahan baku untuk membuat satu barang jadi, beserta persen yang terbuang.", "<b>Conversions</b>: the materials needed to make one finished item, with the percentage wasted."],
        ],
      },
      {
        id: "laporan", judul: ["Laporan untuk Bea Cukai", "Reports for Customs"], foto: "kb-laporan",
        teks: ["Tujuh laporan wajib, selalu dihitung dari buku mutasi.", "The seven required reports, always worked out from the movement ledger."],
        langkah: [
          ["Pilih laporannya.", "Choose the report."],
          ["Pilih periodenya.", "Choose the period."],
          ["<b>Unduh</b> laporan ini, atau <b>Unduh Semua</b> dalam satu Excel.", "<b>Download</b> this report, or <b>Download All</b> in one Excel file."],
        ],
        tips: ["Petugas Bea Cukai bisa membukanya sendiri. Buatkan akun di halaman Akun, lalu pilih peran <b>Bea Cukai</b>. Akun itu hanya bisa melihat dokumen BC dan IT Inventory.", "Customs officers can open them on their own. Create an account on the Accounts page and give it the <b>Customs</b> role. That account can only view BC documents and IT Inventory."],
      },
    ],
  },
  {
    id: "bantuan", judul: ["Pintasan dan Masalah Umum", "Shortcuts and Common Problems"],
    isi: ["Bekerja lebih cepat, dan jawaban untuk yang paling sering ditanyakan.", "Work faster, plus answers to the questions asked most."],
    bagian: [
      {
        id: "pintasan", judul: ["Pintasan Papan Ketik", "Keyboard Shortcuts"], tabel: "pintasan",
        teks: ["Di Mac, pakai <kbd>⌘</kbd> sebagai pengganti <kbd>Ctrl</kbd>, kecuali untuk riwayat nomor. Kembali ke halaman sebelumnya memakai <kbd>⌘</kbd> <kbd>[</kbd>.", "On a Mac, use <kbd>⌘</kbd> instead of <kbd>Ctrl</kbd>, except for the number history. Going back to the previous page is <kbd>⌘</kbd> <kbd>[</kbd>."],
      },
      {
        id: "masalah", judul: ["Masalah yang Sering Ditemui", "Common Problems"],
        tanya: [
          [["Jadwal yang baru disimpan tidak terlihat di papan.", "A schedule I just saved is not on the board."], ["Periksa bukunya (Export atau Import), tab statusnya, dan saringan tanggalnya. Cara tercepat: tekan <kbd>Ctrl</kbd> <kbd>K</kbd> lalu cari nomor invoicenya.", "Check the book (Export or Import), the status tab and the date filter. Fastest way: press <kbd>Ctrl</kbd> <kbd>K</kbd> and search for its invoice number."]],
          [["ETA atau Est. Delivery berubah sendiri.", "The ETA or Est. Delivery changes by itself."], ["Tanggalnya bertanda <b>Auto</b>, jadi dihitung ulang setiap ada kabar baru. Pilih <b>Manual</b> di form jadwal untuk menguncinya.", "The date is set to <b>Auto</b>, so it is worked out again whenever something new is recorded. Choose <b>Manual</b> on the schedule form to lock it."]],
          [["Halaman yang saya cari tidak ada di menu.", "A page I need is not in the menu."], ["Halaman itu tidak terbuka untuk peran Anda. Lihat <b>Peran dan Hak Akses</b> di bab pertama, lalu minta admin EXIM bila memang diperlukan.", "It is not open to your role. See <b>Roles and Access</b> in the first chapter, then ask an EXIM admin if you do need it."]],
          [["Muncul pesan bahwa jadwalnya sudah diubah pengguna lain.", "It says another user has changed the schedule."], ["Seseorang menyimpan jadwal yang sama selagi Anda mengubahnya. Tekan <b>Muat Versi Terbaru</b>, lalu ulangi perubahan Anda. Tidak ada yang tertimpa diam-diam.", "Someone saved the same schedule while you were editing it. Press <b>Load Latest Version</b>, then make your changes again. Nothing is overwritten silently."]],
          [["PDF atau hasil scan tidak terbaca, atau angkanya keliru.", "A PDF or scan cannot be read, or its figures are wrong."], ["PDF asli dari pengirimnya paling akurat. Untuk scan, pastikan tegak, terang, dan tidak buram. Hasil bacaannya selalu bisa Anda betulkan sebelum disimpan.", "The original PDF from the sender is the most accurate. For scans, make sure they are straight, bright and sharp. You can always correct the result before saving."]],
          [["Tampilannya masih yang lama setelah aplikasi diperbarui.", "I still see the old version after an update."], ["Tekan <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>R</kbd> supaya browser mengambil versi terbarunya.", "Press <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>R</kbd> so the browser fetches the latest version."]],
        ],
      },
    ],
  },
];
