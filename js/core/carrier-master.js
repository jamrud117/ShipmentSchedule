"use strict";

/* ==================================================================
   MASTER CARRIER & DETEKSI OTOMATIS

   Pengguna tidak pernah memilih carrier. Ia dibaca dari kolom yang
   memang sudah diisi:

     laut   Nama Kapal + No. Voyage   "MSC LORENA" 056S  -> MSC
     udara  No. Penerbangan           "KE627"            -> Korean Air

   KENAPA TIDAK DIJADIKAN DROPDOWN. Daftar pelayaran panjang dan
   berubah-ubah, sementara nama kapal SUDAH diketik untuk keperluan
   lain. Menambah satu kolom lagi berarti menambah satu kolom lagi yang
   bisa lupa diisi — dan prediksi yang bergantung pada kolom kosong
   diam-diam turun ke angka rata-rata.

   SELURUH ALIAS ADA DI BERKAS INI, bukan di logika pencocokannya.
   Menambah pelayaran atau maskapai baru cukup menambah satu baris.
================================================================== */

const CARRIER_MASTER = {
  /* ----------------------------------------------------------------
     KURIR / EKSPEDISI

     Untuk kiriman kurir, kolom Nama Kapal TIDAK berisi nama kapal —
     berisi nama perusahaannya: PRIME, WIDE, DHL, FEDEX, UPS.

     Dicek PALING DULU, dan HANYA dari kolom Nama Kapal.

     Sengaja tidak dari kolom Forwarder: di riwayat DDI, PRIME muncul
     sebagai forwarder pada 70 kiriman — termasuk kiriman LAUT dengan
     kapal HAIAN OPUS. Membaca kolom itu akan menandai kiriman laut
     sebagai kurir, lalu memakai asumsi waktu yang sama sekali berbeda.
  ---------------------------------------------------------------- */
  couriers: [
    { code: "PRIME", name: "Prime Express", aliases: ["PRIME"] },
    { code: "WIDE", name: "Wide Express", aliases: ["WIDE"] },
    { code: "DHL", name: "DHL Express", aliases: ["DHL"] },
    { code: "FEDEX", name: "FedEx Express", aliases: ["FEDEX", "FEDERAL EXPRESS", "FRDERAL EXPRESS"] },
    { code: "UPS", name: "UPS Express", aliases: ["UPS"] },
    { code: "TNT", name: "TNT Express", aliases: ["TNT"] },
  ],

  /* ----------------------------------------------------------------
     PELAYARAN — dicocokkan dengan NAMA KAPAL

     `aliases` dicocokkan sebagai KATA UTUH, dan kata pertama nama kapal
     diperiksa lebih dulu. Nama kapal hampir selalu diawali nama
     operatornya ("MSC LORENA", "EVER GIVEN", "MAERSK HANOI").

     Pencocokan kata utuh penting: alias "ONE" yang dicocokkan sebagai
     potongan teks biasa akan ikut menangkap "STONE", "MILESTONE",
     "LONE STAR".
  ---------------------------------------------------------------- */
  shippingLines: [
    { code: "MSC", name: "Mediterranean Shipping Company", aliases: ["MSC"] },
    /* Merek yang sudah dilebur ditulis di induknya: Hamburg Süd, Safmarine,
       Sealand & Aliança -> Maersk; APL & ANL -> CMA CGM; NYK & MOL (kapal
       peti kemasnya kini dioperasikan ONE) -> ONE; UASC, CSAV & NileDutch
       -> Hapag-Lloyd. */
    { code: "MAERSK", name: "Maersk Line", aliases: ["MAERSK", "MSK", "SAFMARINE", "SEALAND", "HAMBURG SUD", "ALIANCA"] },
    { code: "EVERGREEN", name: "Evergreen Marine", aliases: ["EVER", "EMC", "EVERGREEN"] },
    { code: "ONE", name: "Ocean Network Express", aliases: ["ONE", "NYK", "MOL"] },
    /* Deretan kapal "XIN <kota>" (XIN QIN HUANG DAO, XIN BEIJING)
       memakai penamaan COSCO. Muncul di riwayat DDI. */
    /* "CSCL" ikut ke sini: China Shipping melebur ke COSCO pada 2016,
       tapi namanya masih terpakai di dokumen dan lambung kapal. */
    { code: "COSCO", name: "COSCO Shipping", aliases: ["COSCO", "XIN", "CSCL", "COSCON"] },
    { code: "HMM", name: "HMM (Hyundai Merchant Marine)", aliases: ["HMM", "HYUNDAI"] },
    { code: "CMA", name: "CMA CGM", aliases: ["CMA", "APL", "ANL"] },
    { code: "OOCL", name: "Orient Overseas Container Line", aliases: ["OOCL"] },
    { code: "YANGMING", name: "Yang Ming Marine", aliases: ["YM", "YANG", "YANGMING"] },
    { code: "HAPAG", name: "Hapag-Lloyd", aliases: ["HAPAG", "HLC", "UASC", "CSAV", "NILEDUTCH"] },
    { code: "ZIM", name: "ZIM Integrated Shipping", aliases: ["ZIM"] },

    /* Pelayaran intra-Asia — yang paling sering muncul di rute
       Korea/China/Vietnam ke Indonesia. */
    { code: "KMTC", name: "KMTC Line", aliases: ["KMTC"] },
    { code: "SITC", name: "SITC Container Lines", aliases: ["SITC"] },
    { code: "SINOKOR", name: "Sinokor Merchant Marine", aliases: ["SINOKOR", "SKR"] },
    { code: "NAMSUNG", name: "Namsung Shipping", aliases: ["NAMSUNG", "STARSHIP"] },
    { code: "PIL", name: "Pacific International Lines", aliases: ["PIL", "KOTA"] },
    { code: "WANHAI", name: "Wan Hai Lines", aliases: ["WAN", "WANHAI"] },
    { code: "TSLINES", name: "TS Lines", aliases: ["TS", "TSL"] },
    /* RCL menamai banyak kapalnya dengan awalan SAWASDEE. Silakan
       dicek ulang kalau di dokumen Anda tertulis operator lain. */
    { code: "RCL", name: "Regional Container Lines", aliases: ["RCL", "SAWASDEE"] },
    /* Alias "HAI" yang berdiri sendiri SENGAJA DIBUANG. Kata itu
       muncul di banyak nama kapal Cina yang bukan Hai An sama sekali —
       "ZHONG GU BO HAI", "ZHONG GU NAN HAI", "XIN HAI TONG" — dan
       seluruhnya ikut tercatat sebagai Hai An. Riwayat yang tercampur
       begitu lebih buruk daripada tidak terdeteksi: mesin belajar dari
       angka kapal lain tanpa ada yang tahu.

       Frasa "HAI AN" menutup kembali penulisan yang terpisah. */
    { code: "HAIAN", name: "Hai An Transport", aliases: ["HAIAN", "HAI AN"] },
    { code: "HEUNGA", name: "Heung-A Line", aliases: ["HEUNG", "HEUNGA"] },

    /* DERETAN "… VOYAGER" — QINGDAO, TIANJIN, CHENNAI, KWANGYANG,
       PORT KLANG, HOCHIMINH, JAKARTA, YEOSU VOYAGER.

       Delapan kapal berbeda, 13 kiriman di riwayat DDI, pola penamaan
       yang jelas satu armada. Operatornya BELUM DIPASTIKAN, jadi
       namanya ditulis apa adanya — bukan ditebak.

       Gunanya tetap besar: tanpa pengelompokan ini, ketiga belas
       kiriman itu jadi delapan kelompok berisi satu-dua sampel dan
       tidak akan pernah cukup untuk dipelajari. Dikelompokkan, mereka
       jadi satu riwayat yang bermakna.

       Begitu operatornya diketahui, ganti `name` dan `code` di sini. */
    {
      code: "VOYAGER-SERIES",
      name: t("w.operator.belum.dipastikan"),
      aliases: [],
      suffix: ["VOYAGER", "VOYAGE"],
    },
    /* ================================================================
       PELAYARAN CINA

       Rute Cina -> Indonesia banyak dilayani operator dalam negeri
       Cina yang tidak pernah muncul di daftar pelayaran global. Nama
       kapalnya ditulis TERPISAH ("HONG TAI 658", "ZHONG GU BO HAI"),
       jadi hampir semuanya butuh alias frasa.
    ================================================================ */
    /* Pemicu penambahan ini: HONG TAI 658 dari TXG ke Tanjung Priok
       tidak terdeteksi sama sekali. Kapalnya nyata — berbendera Cina,
       IMO 1125871 — dan sekapal armada dengan HONG TAI 639 dan
       HONG TAI 656 milik Xiamen Hongtai Shipping. */
    { code: "HONGTAI", name: "Xiamen Hongtai Shipping", aliases: ["HONGTAI", "HONG TAI"] },
    /* Pengangkut peti kemas pesisir terbesar di Cina, dan sekarang
       merambah intra-Asia. Seluruh kapalnya berawalan "ZHONG GU". */
    { code: "ZHONGGU", name: "Zhonggu Logistics", aliases: ["ZHONGGU", "ZHONG GU"] },
    { code: "ANTONG", name: "Antong Holdings (ANT Lines)",
      aliases: ["ANTONG", "AN TONG", "ANSHENG", "AN SHENG"] },
    { code: "CULINES", name: "China United Lines",
      aliases: ["CULINES", "CU LINES"], prefix: ["CUL"] },
    /* Armada "XIN MING ZHOU" milik Jinjiang. Ditulis sebagai frasa
       supaya tidak tertelan alias "XIN" milik COSCO di atas. */
    { code: "JINJIANG", name: "Shanghai Jinjiang Shipping",
      aliases: ["JINJIANG", "JIN JIANG", "XIN MING ZHOU"] },
    { code: "SINOLINES", name: "Sinotrans Container Lines",
      aliases: ["SINOLINES", "SINOTRANS", "SINO LINES"] },
    { code: "BAL", name: "BAL Container Line", aliases: [], prefix: ["BAL"] },
    { code: "TRANSFAR", name: "Transfar Shipping", aliases: ["TRANSFAR"] },
    { code: "SEALEAD", name: "SeaLead Shipping", aliases: ["SEALEAD", "SEA LEAD"] },
    /* Tanda hubungnya hilang saat teks dinormalkan, jadi "X-PRESS"
       masuk sebagai frasa dua kata. */
    { code: "XPRESS", name: "X-Press Feeders", aliases: ["XPRESS", "X PRESS"] },
    { code: "INTERASIA", name: "Interasia Lines", aliases: ["INTERASIA", "INTER ASIA"] },
    { code: "SMLINE", name: "SM Line", aliases: ["SMLINE", "SM LINE"], prefix: ["SM"] },

    /* Tambahan pelayaran intra-Asia yang lazim di rute Korea/China ke
       Indonesia & Vietnam. Sebagian besar beroperasi sebagai feeder:
       namanya muncul di B/L walau kapalnya milik operator lain. */
    { code: "CNC", name: "CNC (Cheng Lie Navigation)", aliases: ["CNC", "CHENG LIE"] },
    { code: "GOLDSTAR", name: "Gold Star Line", aliases: ["GOLDSTAR", "GOLD STAR", "GSL"] },
    { code: "DONGJIN", name: "Dongjin Shipping", aliases: ["DONGJIN", "DONG JIN"] },
    { code: "CKLINE", name: "CK Line", aliases: ["CKLINE", "CK LINE"] },
    { code: "PANCON", name: "Pan Continental Shipping", aliases: ["PANCON", "PAN CON"] },
    { code: "TAIYOUNG", name: "Taiyoung Shipping", aliases: ["TAIYOUNG", "TAI YOUNG"] },
    { code: "HASCO", name: "Shanghai Hai Hua (HASCO)", aliases: ["HASCO", "HAI HUA"] },
    { code: "EMIRATES", name: "Emirates Shipping Line", aliases: ["ESL", "EMIRATES SHIPPING"] },

    /* ================================================================
       PELAYARAN VIETNAM
    ================================================================ */
    { code: "VIMC", name: "VIMC Lines (Vinalines)", aliases: ["VIMC", "VINALINES"] },
    { code: "TANCANG", name: "Tan Cang Shipping", aliases: ["TANCANG", "TAN CANG"] },
    { code: "VSICO", name: "VSICO Shipping", aliases: ["VSICO"] },
    { code: "VINAFCO", name: "Vinafco Shipping", aliases: ["VINAFCO"] },
    { code: "BIENDONG", name: "Bien Dong Shipping", aliases: ["BIENDONG", "BIEN DONG"] },
    { code: "VOSCO", name: "Vietnam Ocean Shipping (VOSCO)", aliases: ["VOSCO"] },
    { code: "VIETSUN", name: "Vietsun Shipping", aliases: ["VIETSUN", "VIET SUN"] },
    { code: "GEMADEPT", name: "Gemadept Shipping", aliases: ["GEMADEPT", "GMD"] },
    { code: "NASICO", name: "Nam Trieu Shipping (NASICO)", aliases: ["NASICO", "NAM TRIEU"] },

    /* ================================================================
       PELAYARAN RUSIA

       FESCO satu-satunya yang menyentuh Indonesia langsung: kapalnya
       pernah sandar di Tanjung Priok lewat FESCO Intra Asia Service,
       dan jalur Vladivostok - Vietnam dipakai rutin.

       CATATAN PENTING. FESCO banyak MENCARTER kapal, dan kapal
       carteran memakai nama pemiliknya — "A HOUOU", "BAL BOAN" —
       bukan "FESCO ...". Jadi alias di bawah hanya menangkap kapal
       milik sendiri. Kalau B/L Anda menyebut FESCO tapi nama kapalnya
       lain, kapal itu memang tidak akan terbaca FESCO.
    ================================================================ */
    { code: "FESCO", name: "FESCO Transportation Group", aliases: ["FESCO"] },
    { code: "SASCO", name: "Sakhalin Shipping (SASCO)", aliases: ["SASCO"] },
    { code: "RUSCON", name: "Ruscon (Delo Group)", aliases: ["RUSCON"] },

    { code: "SPIL", name: "Salam Pacific Indonesia Lines", aliases: ["SPIL"] },
    { code: "TEMAS", name: "Temas Line", aliases: ["TEMAS"] },
    /* Sisi Indonesia — untuk arah sebaliknya, ekspor keluar. Armada
       Samudera dinamai "SINAR <tempat>", jadi alias itu ikut. */
    { code: "MERATUS", name: "Meratus Line", aliases: ["MERATUS"] },
    { code: "TANTO", name: "Tanto Intim Line", aliases: ["TANTO"] },
    /* Tambahan 2026-10 */
    { code: "PANOCEAN", name: "Pan Ocean", aliases: ["PAN OCEAN", "PANOCEAN"] },
    { code: "NBOSCO", name: "Ningbo Ocean Shipping (NBOSCO)", aliases: ["NBOSCO", "NINGBO OCEAN"] },
    { code: "SAMUDERA", name: "Samudera Shipping Line",
      aliases: ["SAMUDERA"], prefix: ["SINAR"] },

    /* ================================================================
       PELAYARAN DUNIA LAINNYA (2026-11)

       Pelayaran peti kemas 100 besar dunia yang belum ada di atas, plus
       pelayaran regional, ro-ro (mobil, alat berat) & kargo proyek yang
       lazim muncul di B/L. Alias hanya kata yang KHAS; nama yang juga
       kata biasa (GRANDE, JOLLY, TROPIC, MENTARI, BBC) sah sebagai KATA
       PERTAMA saja (`prefix`) -- armadanya memang selalu diawali nama
       itu ("GRANDE TEMA", "JOLLY DIAMANTE"). Ditaruh paling belakang:
       kalau bentrok, pelayaran di atas tetap menang.
    ================================================================ */
    // Eropa & Mediterania
    { code: "ARKAS", name: "Arkas Line", aliases: ["ARKAS"] },
    { code: "TURKON", name: "Turkon Line", aliases: ["TURKON"] },
    { code: "AKKON", name: "Akkon Lines", aliases: ["AKKON"] },
    { code: "MESSINA", name: "Ignazio Messina & C.", aliases: ["MESSINA"], prefix: ["JOLLY"] },
    { code: "GRIMALDI", name: "Grimaldi Lines", aliases: ["GRIMALDI"], prefix: ["GRANDE"] },
    { code: "MARFRET", name: "Marfret", aliases: ["MARFRET"] },
    { code: "CONTAINERSHIPS", name: "Containerships", aliases: ["CONTAINERSHIPS"] },
    { code: "UNIFEEDER", name: "Unifeeder", aliases: ["UNIFEEDER"] },
    { code: "SAMSKIP", name: "Samskip", aliases: ["SAMSKIP"] },
    { code: "EIMSKIP", name: "Eimskip", aliases: ["EIMSKIP"] },
    { code: "OPDR", name: "OPDR (Oldenburg-Portugiesische)", aliases: ["OPDR"] },
    { code: "DFDS", name: "DFDS", aliases: ["DFDS"] },
    { code: "CLDN", name: "CLdN", aliases: ["CLDN"] },
    { code: "FINNLINES", name: "Finnlines", aliases: ["FINNLINES"] },
    { code: "SEATRADE", name: "Seatrade", aliases: ["SEATRADE"] },
    // Ro-ro mobil & alat berat, kargo proyek / breakbulk
    { code: "WALLENIUS", name: "Wallenius Wilhelmsen", aliases: ["WALLENIUS", "WILHELMSEN"] },
    { code: "HOEGH", name: "Höegh Autoliners", aliases: ["HOEGH"] },
    { code: "GLOVIS", name: "Hyundai Glovis", aliases: ["GLOVIS"] },
    { code: "CHIPOLBROK", name: "Chipolbrok", aliases: ["CHIPOLBROK"] },
    { code: "SPLIETHOFF", name: "Spliethoff", aliases: ["SPLIETHOFF"] },
    { code: "BBC", name: "BBC Chartering", aliases: ["BBC CHARTERING"], prefix: ["BBC"] },
    { code: "AAL", name: "AAL Shipping", aliases: ["AAL SHIPPING"], prefix: ["AAL"] },
    { code: "JUMBO", name: "Jumbo Shipping", aliases: ["JUMBO SHIPPING"], prefix: ["JUMBO"] },
    // Amerika
    { code: "ACL", name: "Atlantic Container Line", aliases: ["ACL"] },
    { code: "MATSON", name: "Matson", aliases: ["MATSON", "MATSONIA"] },
    { code: "CROWLEY", name: "Crowley", aliases: ["CROWLEY"] },
    { code: "TOTE", name: "TOTE Maritime", aliases: ["TOTE MARITIME"] },
    { code: "PASHA", name: "Pasha Hawaii", aliases: ["PASHA"] },
    { code: "SEABOARD", name: "Seaboard Marine", aliases: [], prefix: ["SEABOARD"] },
    { code: "KINGOCEAN", name: "King Ocean Services", aliases: ["KING OCEAN"] },
    { code: "TROPICAL", name: "Tropical Shipping", aliases: [], prefix: ["TROPIC"] },
    { code: "NIRINT", name: "Nirint Shipping", aliases: ["NIRINT"] },
    { code: "MELFI", name: "Melfi Marine", aliases: ["MELFI"] },
    { code: "LOGIN", name: "Log-In Logística", aliases: ["LOG IN"] },
    // Oseania & Pasifik
    { code: "SWIRE", name: "Swire Shipping (China Navigation)", aliases: ["SWIRE"] },
    { code: "NPDL", name: "Neptune Pacific Direct Line", aliases: ["NPDL"] },
    { code: "KYOWA", name: "Kyowa Shipping", aliases: ["KYOWA"] },
    { code: "MELL", name: "Mariana Express Lines", aliases: ["MELL", "MARIANA EXPRESS"] },
    // Asia Selatan & Timur Tengah
    { code: "SCI", name: "Shipping Corporation of India", aliases: ["SCI"] },
    { code: "SHREYAS", name: "Shreyas Shipping", aliases: ["SHREYAS"] },
    { code: "OEL", name: "Orient Express Lines", aliases: ["OEL"] },
    { code: "SARJAK", name: "Sarjak Container Lines", aliases: ["SARJAK"] },
    { code: "BENGALTIGER", name: "Bengal Tiger Line", aliases: ["BENGAL TIGER"] },
    { code: "PNSC", name: "Pakistan National Shipping (PNSC)", aliases: ["PNSC"] },
    { code: "GFS", name: "Global Feeder Shipping", aliases: ["GLOBAL FEEDER"], prefix: ["GFS"] },
    { code: "SIMATECH", name: "Simatech Shipping", aliases: ["SIMATECH"] },
    { code: "MILAHA", name: "Milaha (Qatar Navigation)", aliases: ["MILAHA", "QATAR NAVIGATION"] },
    { code: "ASYAD", name: "Asyad Line", aliases: ["ASYAD"] },
    { code: "IRISL", name: "IRISL", aliases: ["IRISL"] },
    // Asia Tenggara & Timur
    { code: "MTT", name: "MTT Shipping", aliases: [], prefix: ["MTT"] },
    { code: "MENTARI", name: "Mentari Line", aliases: [], prefix: ["MENTARI"] },
    { code: "TWOGO", name: "2GO", aliases: ["2GO"] },
    { code: "DONGYOUNG", name: "Dong Young Shipping", aliases: ["DONGYOUNG", "DONG YOUNG"] },
    { code: "IMOTO", name: "Imoto Lines", aliases: ["IMOTO"] },
    { code: "KAMBARA", name: "Kambara Kisen", aliases: ["KAMBARA"] },
  ],

  /* ----------------------------------------------------------------
     MASKAPAI — dicocokkan dengan AWALAN NO. PENERBANGAN

     Diperiksa 3 huruf dulu, baru 2. Sebagian kode memuat angka (3U,
     9W), jadi polanya tidak bisa "dua huruf" saja.
  ---------------------------------------------------------------- */
  airlines: [
    { code: "KE", name: "Korean Air", aliases: ["KOREAN AIR"] },
    { code: "OZ", name: "Asiana Airlines" },
    { code: "VN", name: "Vietnam Airlines" },
    { code: "CI", name: "China Airlines" },
    { code: "BR", name: "EVA Air" },
    { code: "MU", name: "China Eastern" },
    { code: "CZ", name: "China Southern" },
    { code: "CA", name: "Air China" },
    { code: "SQ", name: "Singapore Airlines", aliases: ["SINGAPORE AIRLINES"] },
    { code: "CX", name: "Cathay Pacific" },
    { code: "JL", name: "Japan Airlines" },
    { code: "NH", name: "All Nippon Airways" },
    { code: "GA", name: "Garuda Indonesia", aliases: ["GARUDA"] },
    { code: "JT", name: "Lion Air" },
    { code: "QZ", name: "Indonesia AirAsia" },
    { code: "TG", name: "Thai Airways" },
    { code: "MH", name: "Malaysia Airlines" },
    { code: "EK", name: "Emirates" },
    { code: "QR", name: "Qatar Airways" },
    { code: "TK", name: "Turkish Airlines" },
    { code: "SU", name: "Aeroflot" },
    { code: "AM", name: "Aeromexico" },

    /* KARGO & KURIR — muncul di riwayat nyata DDI. Kurir sering
       ditulis dengan NAMA, bukan kode ("FEDEX", "DHL FLIGHT"), jadi
       ditambahi `aliases`. */
    { code: "FX", name: "FedEx Express", aliases: ["FEDEX", "FEDERAL EXPRESS"] },
    { code: "5X", name: "UPS Airlines", aliases: ["UPS"] },
    { code: "D0", name: "DHL Air", aliases: ["DHL"] },
    { code: "KZ", name: "Nippon Cargo Airlines", aliases: ["NIPPON CARGO"] },
    { code: "CV", name: "Cargolux", aliases: ["CARGOLUX"] },
    { code: "TW", name: "T'way Air" },
    { code: "7C", name: "Jeju Air" },
    { code: "TR", name: "Scoot" },
    { code: "LJ", name: "Jin Air" },

    /* Ditambahkan supaya SARAN di kotak Nama Pesawat cukup lengkap
       untuk rute yang benar-benar dipakai DDI — Korea, Cina, Taiwan,
       Vietnam, dan Asia Tenggara. Deteksi otomatis ikut menguat dengan
       sendirinya: tiap baris di sini juga sebuah kode yang dikenali. */
    { code: "BX", name: "Air Busan" },
    { code: "ZE", name: "Eastar Jet" },
    { code: "RS", name: "Air Seoul" },
    { code: "MF", name: "Xiamen Air" },
    { code: "ZH", name: "Shenzhen Airlines" },
    { code: "3U", name: "Sichuan Airlines" },
    { code: "HU", name: "Hainan Airlines" },
    { code: "SC", name: "Shandong Airlines" },
    { code: "9C", name: "Spring Airlines" },
    { code: "JX", name: "Starlux Airlines" },
    { code: "IT", name: "Tigerair Taiwan" },
    { code: "B7", name: "Uni Air" },
    { code: "VJ", name: "VietJet Air" },
    { code: "QH", name: "Bamboo Airways" },
    { code: "PR", name: "Philippine Airlines" },
    { code: "5J", name: "Cebu Pacific" },
    { code: "HX", name: "Hong Kong Airlines" },
    { code: "UO", name: "HK Express" },
    { code: "AK", name: "AirAsia" },
    { code: "FD", name: "Thai AirAsia" },
    { code: "SL", name: "Thai Lion Air" },
    { code: "OD", name: "Batik Air Malaysia" },
    { code: "ID", name: "Batik Air" },
    { code: "SJ", name: "Sriwijaya Air" },
    { code: "IU", name: "Super Air Jet" },
    { code: "IN", name: "Nam Air" },

    /* Maskapai KARGO murni — tidak mengangkut penumpang, jadi mudah
       terlewat kalau daftarnya disusun dari jadwal penerbangan biasa. */
    { code: "CK", name: "China Cargo Airlines", aliases: ["CHINA CARGO"] },
    { code: "O3", name: "SF Airlines", aliases: ["SF AIRLINES"] },
    { code: "Y8", name: "Suparna Airlines", aliases: ["SUPARNA"] },
    { code: "LD", name: "Air Hong Kong" },
    { code: "RU", name: "AirBridgeCargo" },
    { code: "PO", name: "Polar Air Cargo", aliases: ["POLAR AIR"] },
    { code: "5Y", name: "Atlas Air", aliases: ["ATLAS AIR"] },
    { code: "QY", name: "European Air Transport", aliases: ["EAT"] },
    { code: "8K", name: "K-Mile Air" },
    { code: "MB", name: "MNG Airlines" },

    /* ----------------------------------------------------------------
       MASKAPAI CINA TAMBAHAN

       Yang disaring: yang benar-benar terbang ke Indonesia atau
       mengangkut kargo lintas negara. Maskapai perintis dalam negeri
       Cina sengaja tidak dimasukkan — ia tidak akan pernah muncul di
       AWB DDI, dan hanya memenuhi kotak saran.
    ---------------------------------------------------------------- */
    { code: "FM", name: "Shanghai Airlines" },
    { code: "HO", name: "Juneyao Air" },
    { code: "JD", name: "Beijing Capital Airlines" },
    { code: "GS", name: "Tianjin Airlines" },
    { code: "KN", name: "China United Airlines" },
    { code: "GJ", name: "Loong Air" },
    { code: "8L", name: "Lucky Air" },
    { code: "KY", name: "Kunming Airlines" },
    { code: "EU", name: "Chengdu Airlines" },
    { code: "DZ", name: "Donghai Airlines" },
    { code: "BK", name: "Okay Airways" },
    { code: "G5", name: "China Express Airlines" },
    { code: "GX", name: "Beibu Gulf Airlines" },
    { code: "QW", name: "Qingdao Airlines" },
    /* Kargo murni. YTO dan Pos Cina rutin membawa muatan
       e-commerce Cina - Jakarta. */
    { code: "YG", name: "YTO Cargo Airlines", aliases: ["YTO"] },
    { code: "CF", name: "China Postal Airlines", aliases: ["CHINA POSTAL"] },

    /* ----------------------------------------------------------------
       MASKAPAI RUSIA

       Sebagian besar masuk lewat Denpasar, bukan Jakarta — itu pun
       tetap dicatat, karena kolomnya sama dan salah ketik satu huruf
       tetap harus terbaca.
    ---------------------------------------------------------------- */
    { code: "S7", name: "S7 Airlines" },
    { code: "U6", name: "Ural Airlines" },
    { code: "N4", name: "Nordwind Airlines" },
    { code: "ZF", name: "AZUR air" },
    { code: "FV", name: "Rossiya Airlines" },
    { code: "DP", name: "Pobeda" },
    { code: "UT", name: "Utair" },
    { code: "WZ", name: "Red Wings" },
    { code: "5N", name: "Smartavia" },
    { code: "VI", name: "Volga-Dnepr Airlines", aliases: ["VOLGA DNEPR"] },

    /* ----------------------------------------------------------------
       MASKAPAI VIETNAM TAMBAHAN
    ---------------------------------------------------------------- */
    { code: "BL", name: "Pacific Airlines" },
    { code: "VU", name: "Vietravel Airlines" },
    { code: "0V", name: "VASCO" },

    /* ----------------------------------------------------------------
       KARGO INDONESIA — untuk arah sebaliknya, ekspor keluar.

       2Y sudah dipastikan dari empat sumber yang saling bebas (CAPA,
       Wikidata, Plane Finder, Flightera).

       GM MASIH BERSELISIH. Sebagian besar sumber menulis GM, satu
       direktori menulis GY. Yang TIDAK berselisih adalah kode ICAO
       (TMG), nama, dan callsign (TRILINES) — jadi nama perusahaannya
       ikut didaftarkan sebagai alias. Kalau kodenya ternyata salah,
       AWB yang menulis "ASIA CARGO" atau "TRI-MG" tetap terbaca.
       Perusahaannya berganti nama jadi Asia Cargo Airlines pada 2021,
       tapi dokumen lama masih menulis Tri-MG.
    ---------------------------------------------------------------- */
    { code: "2Y", name: "My Indo Airlines", aliases: ["MY INDO", "MYINDO"] },
    /* Tambahan 2026-10 */
    { code: "QG", name: "Citilink" },
    { code: "YP", name: "Air Premia" },
    { code: "KJ", name: "Air Incheon", aliases: ["AIR INCHEON"] },
    { code: "OQ", name: "Chongqing Airlines" },
    { code: "HZ", name: "Aurora Airlines" },
    { code: "R3", name: "Yakutia Airlines" },
    { code: "Y7", name: "NordStar Airlines" },
    { code: "GM", name: "Asia Cargo Airlines (d/h Tri-MG)",
      aliases: ["ASIA CARGO", "TRI MG", "TRIMG", "TRILINES"] },

    /* MASKAPAI BESAR LAINNYA -- Amerika, Eropa, Timur Tengah, Afrika,
       Oseania & Asia Selatan. Kode IATA yang masih dipakai (dicek
       November 2026); tiap kode juga dikenali dari No. Flight (LH8400,
       AF1234) sehingga riwayatnya bisa dipelajari per maskapai. Sisanya
       -- ±780 maskapai lain di seluruh dunia -- ada di maskapai-dunia.js
       dan ditambahkan di bawah (tambahMaskapaiDunia). Daftar pilihan di
       sini tetap menang: basis data terbuka bisa usang -- OpenFlights
       mencatat CV sebagai Air Chathams, FX & PO maskapai penumpang,
       padahal Cargolux, FedEx & Polar. */
    { code: "AA", name: "American Airlines" }, { code: "UA", name: "United Airlines" }, { code: "DL", name: "Delta Air Lines" },
    { code: "AS", name: "Alaska Airlines" }, { code: "WN", name: "Southwest Airlines" }, { code: "B6", name: "JetBlue" },
    { code: "AC", name: "Air Canada" }, { code: "WS", name: "WestJet" }, { code: "Y4", name: "Volaris" },
    { code: "VB", name: "Viva Aerobus" }, { code: "CM", name: "Copa Airlines" }, { code: "AV", name: "Avianca" },
    { code: "LA", name: "LATAM Airlines" }, { code: "G3", name: "Gol Linhas Aereas" }, { code: "AD", name: "Azul Brazilian Airlines" },
    { code: "AR", name: "Aerolineas Argentinas" }, { code: "K4", name: "Kalitta Air" }, { code: "GB", name: "ABX Air" },
    { code: "M6", name: "Amerijet International" }, { code: "NC", name: "Northern Air Cargo" }, { code: "LH", name: "Lufthansa" },
    { code: "LX", name: "Swiss International Air Lines" }, { code: "OS", name: "Austrian Airlines" }, { code: "SN", name: "Brussels Airlines" },
    { code: "AF", name: "Air France" }, { code: "KL", name: "KLM Royal Dutch Airlines" }, { code: "BA", name: "British Airways" },
    { code: "VS", name: "Virgin Atlantic" }, { code: "IB", name: "Iberia" }, { code: "AZ", name: "ITA Airways" },
    { code: "AY", name: "Finnair" }, { code: "SK", name: "SAS Scandinavian Airlines" }, { code: "LO", name: "LOT Polish Airlines" },
    { code: "TP", name: "TAP Air Portugal" }, { code: "EI", name: "Aer Lingus" }, { code: "FR", name: "Ryanair" },
    { code: "U2", name: "easyJet" }, { code: "W6", name: "Wizz Air" }, { code: "LG", name: "Luxair" },
    { code: "ET", name: "Ethiopian Airlines" }, { code: "KQ", name: "Kenya Airways" }, { code: "SA", name: "South African Airways" },
    { code: "AT", name: "Royal Air Maroc" }, { code: "MS", name: "EgyptAir" }, { code: "QF", name: "Qantas" },
    { code: "VA", name: "Virgin Australia" }, { code: "NZ", name: "Air New Zealand" }, { code: "JQ", name: "Jetstar Airways" },
    { code: "FJ", name: "Fiji Airways" }, { code: "PX", name: "Air Niugini" }, { code: "EY", name: "Etihad Airways" },
    { code: "SV", name: "Saudia" }, { code: "WY", name: "Oman Air" }, { code: "GF", name: "Gulf Air" },
    { code: "KU", name: "Kuwait Airways" }, { code: "RJ", name: "Royal Jordanian" }, { code: "FZ", name: "flydubai" },
    { code: "G9", name: "Air Arabia" }, { code: "PC", name: "Pegasus Airlines" }, { code: "LY", name: "El Al" },
    { code: "AI", name: "Air India" }, { code: "6E", name: "IndiGo" }, { code: "SG", name: "SpiceJet" },
    { code: "UL", name: "SriLankan Airlines" }, { code: "BG", name: "Biman Bangladesh Airlines" }, { code: "PK", name: "Pakistan International Airlines" },
    { code: "BI", name: "Royal Brunei Airlines" }, { code: "8M", name: "Myanmar Airways International" }, { code: "K6", name: "Cambodia Angkor Air" },
    { code: "QV", name: "Lao Airlines" }, { code: "MM", name: "Peach Aviation" }, { code: "GK", name: "Jetstar Japan" },
    { code: "PG", name: "Bangkok Airways" }, { code: "Z2", name: "Philippines AirAsia" }, { code: "D7", name: "AirAsia X" },
    { code: "8B", name: "TransNusa" }, { code: "IW", name: "Wings Air" }, { code: "KC", name: "Air Astana" },
    { code: "HY", name: "Uzbekistan Airways" },
  ],
};

/* MASKAPAI DUNIA (js/core/maskapai-dunia.js, dimuat sebelum berkas ini)
   -- kode IATA lain yang sedang dipegang maskapai, supaya No. Flight
   maskapai mana pun terbaca dan kotak Nama Pesawat menyarankan semuanya.
   Ditambahkan di BELAKANG daftar pilihan dan ditandai `dunia: true`:
     - kode yang sudah ada di atas tidak ditimpa -- pilihan selalu menang;
     - deteksi mencoba daftar pilihan lebih dulu di SEMUA kolom, baru
       daftar dunia (detectAirlineDari), supaya kode dua huruf yang juga
       kata biasa ("FLIGHT NO 123") atau tipe pesawat ("A330", "AN124")
       tidak mengalahkan kode yang memang sudah dikenal. */
(function tambahMaskapaiDunia() {
  if (typeof MASKAPAI_DUNIA !== "string") return;
  const ada = new Set(CARRIER_MASTER.airlines.map((a) => a.code));
  MASKAPAI_DUNIA.split("\n").forEach((baris) => {
    const pisah = baris.indexOf("|");
    const code = baris.slice(0, pisah).trim();
    const name = baris.slice(pisah + 1).trim();
    if (pisah < 2 || !name || ada.has(code)) return;
    ada.add(code);
    CARRIER_MASTER.airlines.push({ code, name, dunia: true });
  });
})();

/* ------------------------------------------------------------------
   JARINGAN MASKAPAI — negara asal & bandara hub

   Dipakai menebak rute (route-inference.js). Polanya stabil walau
   jadwal penerbangannya berganti tiap musim:

     - maskapai NEGARA KETIGA (Singapore Airlines untuk Shanghai ->
       Jakarta) hampir selalu membawa kargo lewat hub-nya: transit;
     - maskapai negara asal/tujuan yang berangkat dari bandara BUKAN
       hub-nya (Korean Air dari Busan) singgah dulu di hub (Incheon).

   Hanya maskapai yang hub-nya jelas. Integrator (FedEx, DHL, UPS)
   sengaja tidak didaftarkan -- jaringannya tidak mengikuti pola ini.
   Kode hub = kode IATA, sama dengan bentuk pendek di unlocode.js.
------------------------------------------------------------------ */
const AIRLINE_NETWORK = {
  // Korea
  KE: { country: "KR", hubs: ["ICN"] }, OZ: { country: "KR", hubs: ["ICN"] },
  KJ: { country: "KR", hubs: ["ICN"] }, YP: { country: "KR", hubs: ["ICN"] },
  BX: { country: "KR", hubs: ["PUS"] },
  // Cina daratan
  CZ: { country: "CN", hubs: ["CAN"] }, MU: { country: "CN", hubs: ["PVG"] },
  CA: { country: "CN", hubs: ["PEK"] }, MF: { country: "CN", hubs: ["XMN"] },
  "3U": { country: "CN", hubs: ["CTU"] }, HU: { country: "CN", hubs: ["HAK"] },
  ZH: { country: "CN", hubs: ["SZX"] }, CK: { country: "CN", hubs: ["PVG"] },
  O3: { country: "CN", hubs: ["SZX"] }, FM: { country: "CN", hubs: ["PVG"] },
  HO: { country: "CN", hubs: ["PVG"] }, "9C": { country: "CN", hubs: ["PVG"] },
  OQ: { country: "CN", hubs: ["CKG"] },
  // Hong Kong & Taiwan
  CX: { country: "HK", hubs: ["HKG"] }, LD: { country: "HK", hubs: ["HKG"] },
  HX: { country: "HK", hubs: ["HKG"] }, UO: { country: "HK", hubs: ["HKG"] },
  CI: { country: "TW", hubs: ["TPE"] }, BR: { country: "TW", hubs: ["TPE"] },
  // Vietnam
  VN: { country: "VN", hubs: ["HAN", "SGN"] }, VJ: { country: "VN", hubs: ["SGN", "HAN"] },
  QH: { country: "VN", hubs: ["HAN"] },
  // Rusia
  SU: { country: "RU", hubs: ["SVO"] }, S7: { country: "RU", hubs: ["OVB"] },
  U6: { country: "RU", hubs: ["SVX"] }, FV: { country: "RU", hubs: ["LED"] },
  HZ: { country: "RU", hubs: ["VVO"] },
  // Indonesia
  GA: { country: "ID", hubs: ["CGK"] }, QG: { country: "ID", hubs: ["CGK"] },
  JT: { country: "ID", hubs: ["CGK"] }, ID: { country: "ID", hubs: ["CGK"] },
  // Hub negara ketiga yang lazim dipakai kargo ke/dari Indonesia
  SQ: { country: "SG", hubs: ["SIN"] }, TR: { country: "SG", hubs: ["SIN"] },
  MH: { country: "MY", hubs: ["KUL"] }, TG: { country: "TH", hubs: ["BKK"] },
  EK: { country: "AE", hubs: ["DXB"] }, QR: { country: "QA", hubs: ["DOH"] },
  TK: { country: "TR", hubs: ["IST"] },
  JL: { country: "JP", hubs: ["NRT"] }, NH: { country: "JP", hubs: ["NRT"] },
  KZ: { country: "JP", hubs: ["NRT"] },
  /* Riset November 2026 (jadwal ICN–CGK, PUS–CGK di Fluent Cargo):
     langsung ±7 jam hanya Garuda, Korean Air, Asiana & T'way; maskapai
     lain di rute Korea–Indonesia singgah di hub-nya (Taipei, Manila,
     Kuala Lumpur, Singapura, Hong Kong, Ho Chi Minh/Hanoi). Kargo
     langsung tiba H+1; satu kali singgah lazimnya H+2–3. */
  TW: { country: "KR", hubs: ["ICN"] }, "7C": { country: "KR", hubs: ["ICN"] },
  LJ: { country: "KR", hubs: ["ICN"] }, ZE: { country: "KR", hubs: ["ICN"] },
  RS: { country: "KR", hubs: ["ICN"] }, JX: { country: "TW", hubs: ["TPE"] },
  PR: { country: "PH", hubs: ["MNL"] }, "5J": { country: "PH", hubs: ["MNL"] },
  Z2: { country: "PH", hubs: ["MNL"] }, AK: { country: "MY", hubs: ["KUL"] },
  D7: { country: "MY", hubs: ["KUL"] }, OD: { country: "MY", hubs: ["KUL"] },
  FD: { country: "TH", hubs: ["DMK"] }, SL: { country: "TH", hubs: ["DMK"] },
  BI: { country: "BN", hubs: ["BWN"] }, QZ: { country: "ID", hubs: ["CGK"] },
  // Asia Selatan, Timur Tengah, Eropa, Afrika, Oseania: kargo ke Indonesia lewat hub
  AI: { country: "IN", hubs: ["DEL"] }, "6E": { country: "IN", hubs: ["DEL"] },
  UL: { country: "LK", hubs: ["CMB"] }, BG: { country: "BD", hubs: ["DAC"] },
  EY: { country: "AE", hubs: ["AUH"] }, FZ: { country: "AE", hubs: ["DXB"] },
  SV: { country: "SA", hubs: ["JED"] }, WY: { country: "OM", hubs: ["MCT"] },
  GF: { country: "BH", hubs: ["BAH"] }, KU: { country: "KW", hubs: ["KWI"] },
  LH: { country: "DE", hubs: ["FRA"] }, LX: { country: "CH", hubs: ["ZRH"] },
  AF: { country: "FR", hubs: ["CDG"] }, KL: { country: "NL", hubs: ["AMS"] },
  BA: { country: "GB", hubs: ["LHR"] }, AY: { country: "FI", hubs: ["HEL"] },
  CV: { country: "LU", hubs: ["LUX"] }, ET: { country: "ET", hubs: ["ADD"] },
  QF: { country: "AU", hubs: ["SYD"] }, NZ: { country: "NZ", hubs: ["AKL"] },
};

function airlineNetwork(code) {
  return (code && AIRLINE_NETWORK[code]) || null;
}

/* ------------------------------------------------------------------
   SARAN UNTUK KOTAK NAMA KAPAL / NAMA PESAWAT

   Daftar di berkas ini sudah lama dipakai untuk MENGENALI carrier dari
   nama yang diketik — tapi tidak pernah DITAWARKAN. Orang harus hafal
   bahwa SQ itu Singapore Airlines dan TR itu Scoot, dan yang salah
   ketik satu huruf tidak akan terdeteksi sama sekali: prediksinya
   diam-diam turun ke angka rata-rata tanpa memberi tahu siapa pun.

   Disaring menurut moda, karena isinya memang dua daftar yang tidak
   berhubungan: pelayaran untuk laut, maskapai untuk udara. Kurir
   masuk ke KEDUANYA — kiriman kurir bisa lewat udara maupun darat, dan
   kolom Nama Kapal-nya memang diisi nama perusahaan.

   Nilai yang dimasukkan adalah KODE-nya, bukan nama panjangnya:
   itu yang dibaca detectCarrier(), dan itu pula yang sudah tertulis di
   ribuan jadwal lama.
------------------------------------------------------------------ */
/* NAMA KAPAL & PESAWAT DARI RIWAYAT SENDIRI.

   Daftar kapal dan nomor penerbangan yang nyata berubah tiap musim --
   tidak ada daftar tetap yang bisa dijaga benar. Yang PASTI benar
   adalah yang pernah dipakai DDI sendiri: nama-nama itu ditawarkan
   lebih dulu, yang terbaru di atas, lengkap dengan rute yang pernah
   dilaluinya. */
function saranSaranaRiwayat(mode) {
  const semua = semuaKiriman();
  const peta = new Map();
  semua.forEach((s) => {
    const nama = String(s.vessel || "").trim();
    if (!nama || (mode && (s.transport || "laut") !== mode)) return;
    const kunci = nama.toUpperCase();
    const tgl = s.etd || s.eta || "";
    const ada = peta.get(kunci);
    // Kode pendek (HPH→TPP): ringkas untuk label saran
    const label = (x) => (typeof resolvePortCode === "function" ? resolvePortCode(x) : x);
    const rute = [label(s.origin), label(s.destination)].filter(Boolean).join("→");
    /* Rute ditulis "Transit via X" hanya kalau transitnya DICATAT
       (terminal diisi). Label Direct tidak ditulis: itu nilai bawaan
       form, bukan keterangan bahwa kapalnya langsung. */
    const st = s.routeType === "transit" && (s.routeStops || []).find((x) => String((x && x.terminal) || "").trim());
    const via = st ? label(st.terminal) : "";
    if (!ada) peta.set(kunci, { nama, tgl, n: 1, rute, via });
    else {
      ada.n++;
      if (tgl > ada.tgl) Object.assign(ada, { tgl, rute, via });
    }
  });
  return [...peta.values()].sort((a, b) => (a.tgl < b.tgl ? 1 : -1)).slice(0, 60);
}

function carrierDatalistHtml(mode) {
  const riwayat = saranSaranaRiwayat(mode)
    .map((x) => {
      const ket = [x.rute, x.via ? `Transit via ${x.via}` : "", `${x.n}x`].filter(Boolean).join(" · ");
      return `<option value="${escapeAttr(x.nama)}">${escapeHtml(x.nama + " — " + ket)}</option>`;
    })
    .join("");
  const daftar =
    mode === "udara"
      ? CARRIER_MASTER.airlines
      : mode === "laut"
        ? CARRIER_MASTER.shippingLines
        : CARRIER_MASTER.airlines.concat(CARRIER_MASTER.shippingLines);
  const semua = CARRIER_MASTER.couriers.concat(daftar);
  const maskapai = new Set(CARRIER_MASTER.airlines);
  const sudah = new Set();
  // Riwayat sendiri lebih dulu: itu sarana yang PASTI pernah dipakai DDI
  return riwayat + semua
    .filter((c) => {
      // Entri semu ("deretan kapal … VOYAGER") tidak punya nama untuk diisikan
      if (/SERIES/.test(c.code || "")) return false;
      const k = c.code + "|" + c.name;
      if (sudah.has(k)) return false;
      sudah.add(k);
      return true;
    })
    .map(
      (c) =>
        /* NAMA yang terisi, kodenya hanya keterangan: kode maskapai
           dipakai di No. Flight (OZ761), bukan di kotak nama. Mengetik
           kodenya tetap menemukan sarannya -- keterangan ikut dicari. */
        `<option value="${escapeAttr(c.name)}">${escapeHtml(
          (maskapai.has(c) ? tt("Kode flight: ", "Flight code: ") : tt("Kode: ", "Code: ")) + c.code,
        )}</option>`,
    )
    .join("");
}

/* Diisi ulang setelah data dimuat (saran dari riwayat kapal). */
function refreshCarrierDatalists() {
  const laut = typeof document !== "undefined" && document.getElementById("carrierListLaut");
  const udara = typeof document !== "undefined" && document.getElementById("carrierListUdara");
  if (laut) laut.innerHTML = carrierDatalistHtml("laut");
  if (udara) udara.innerHTML = carrierDatalistHtml("udara");
}
/* Dijadwalkan saat SENGGANG (paling lambat 1,5 detik), sekali walau
   diminta berkali-kali: daftarnya hanya dipakai kotak Nama Kapal /
   Pesawat di form, jadi tidak perlu menahan papan yang sedang digambar
   (saat aplikasi dibuka & tiap jadwal dimuat ulang / tersimpan). */
let carrierDatalistTunda = null;
function jadwalkanDatalistCarrier() {
  if (carrierDatalistTunda != null) return;
  const jalan = () => {
    carrierDatalistTunda = null;
    refreshCarrierDatalists();
  };
  carrierDatalistTunda = typeof requestIdleCallback === "function" ? requestIdleCallback(jalan, { timeout: 1500 }) : setTimeout(jalan, 200);
}

/* ------------------------------------------------------------------
   INDEKS SIAP PAKAI

   Alias dinormalkan SEKALI saat berkas dimuat, bukan tiap kali sebuah
   nama kapal dicocokkan. Menormalkan saat pencocokan berarti satu
   regex per alias per pelayaran — sekitar seratus regex untuk satu
   kapal, dikali jumlah kartu di papan, dikali tiap kali papan digambar
   ulang.

   Urutan daftar tetap dihormati: yang tertulis lebih dulu menang.
------------------------------------------------------------------ */
/* ALIAS SATU KATA vs ALIAS FRASA.

   Nama operator Asia Timur sering ditulis TERPISAH: "HONG TAI 658",
   "ZHONG GU BO HAI", "TAN CANG 09", "X-PRESS MEKONG". Pencocokan lama
   membandingkan alias dengan tiap KATA satu per satu, jadi alias yang
   mengandung spasi tidak akan pernah sama dengan kata mana pun —
   diam-diam tidak berlaku, tanpa pesan galat.

   Karena itu alias dipisah saat dimuat: `_word` untuk yang satu kata,
   `_phrase` untuk yang lebih. `_alias` tetap berisi keduanya, karena
   pencocokan kurir dan maskapai memang sudah bekerja pada teks utuh
   dan sudah benar menangani frasa. */
/* Nama lengkap ikut dikenali sebagai frasa: saran di kotak Nama Kapal /
   Pesawat mengisi NAMA ("Asiana Airlines", "Mediterranean Shipping
   Company"), bukan kode -- kodenya dipakai di No. Flight (OZ761).
   Hanya bentuk yang berupa FRASA (lebih dari satu kata), supaya satu
   kata umum dalam nama tidak menelan nama kapal lain. */
function variasiNama(x) {
  const nama = String(x.name || "");
  if (!nama || /SERIES/.test(x.code || "") || nama.indexOf("…") >= 0) return [];
  const dalamKurung = (nama.match(/\(([^)]+)\)/) || [])[1] || "";
  const tanpaKurung = nama.replace(/\([^)]*\)/g, " ");
  return [nama, tanpaKurung, dalamKurung]
    .map(normalisasiTeksKapal)
    .filter((v) => v && v.indexOf(" ") > 0);
}

function siapkanAlias(daftar) {
  daftar.forEach((x) => {
    x._alias = [...new Set((x.aliases || []).map(normalisasiTeksKapal).concat(variasiNama(x)))].filter(Boolean);
    x._word = x._alias.filter((a) => a.indexOf(" ") < 0);
    x._phrase = x._alias.filter((a) => a.indexOf(" ") >= 0);
    /* `prefix` = alias yang HANYA sah sebagai kata pertama.

       Untuk singkatan sependek "SM" atau "BAL", pencocokan di tengah
       nama lebih sering salah daripada benar: armadanya toh selalu
       diawali singkatan itu ("SM QINGDAO", "BAL BOAN"), sedangkan
       kapal lain bisa saja memuat dua huruf yang sama di tengah.
       Kembarannya `suffix`, dari sisi yang berlawanan. */
    x._prefix = (x.prefix || []).map(normalisasiTeksKapal).filter(Boolean);
    x._suffix = (x.suffix || []).map(normalisasiTeksKapal).filter(Boolean);
  });
  return daftar;
}

/* ------------------------------------------------------------------
   PENCOCOKAN NAMA KAPAL
------------------------------------------------------------------ */
function normalisasiTeksKapal(raw) {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

/* Membuang nomor voyage di ujung nama kapal.

   "QINGDAO VOYAGER/2604S", "PORT KLANG VOYAGE 2511S", "HMM MIRACLE
   0009S" — nomornya menempel dengan berbagai gaya, dan ia bukan bagian
   dari nama armadanya. */
function bersihkanNamaKapal(teks) {
  const kata = teks.split(" ").filter(Boolean);
  /* "V.126S" jadi dua kata setelah dinormalkan — "V" dan "126S" —
     jadi penanda voyage yang berdiri sendiri ikut dibuang. */
  while (
    kata.length > 1 &&
    /^(?:V\d{2,5}[A-Z]?|\d{2,5}[A-Z]?|V|VOY)$/.test(kata[kata.length - 1])
  ) {
    kata.pop();
  }
  return kata;
}

function detectShippingLine(vesselName) {
  const teks = normalisasiTeksKapal(vesselName);
  if (!teks) return null;
  const kata = bersihkanNamaKapal(teks);
  /* Dibingkai spasi di kedua ujung supaya frasa tetap dicocokkan
     sebagai rangkaian KATA UTUH, sama seperti alias satu kata. */
  const rapat = " " + kata.join(" ") + " ";

  /* FRASA DI AWAL NAMA — paling khusus, jadi diperiksa paling dulu.

     "XIN MING ZHOU 68" itu Jinjiang, bukan COSCO, walau kata
     pertamanya "XIN" persis alias COSCO. Yang cocok lebih panjang
     harus menang; kalau tidak, satu alias pendek akan menelan seluruh
     armada operator lain. */
  for (let i = 0; i < CARRIER_MASTER.shippingLines.length; i++) {
    const line = CARRIER_MASTER.shippingLines[i];
    const cocok = line._phrase.find((f) => rapat.indexOf(" " + f + " ") === 0);
    if (cocok) {
      return { code: line.code, name: line.name, alias: cocok, via: "frasa awal nama" };
    }
  }

  /* Kata PERTAMA lebih dulu. "EVER GIVEN" harus terbaca Evergreen,
     bukan tertangkap alias lain yang kebetulan muncul belakangan. */
  for (let i = 0; i < CARRIER_MASTER.shippingLines.length; i++) {
    const line = CARRIER_MASTER.shippingLines[i];
    if (line._word.indexOf(kata[0]) >= 0 || line._prefix.indexOf(kata[0]) >= 0) {
      return { code: line.code, name: line.name, alias: kata[0], via: "kata pertama" };
    }
  }

  // Frasa di mana pun, sebelum kata tunggal — alasan yang sama.
  for (let i = 0; i < CARRIER_MASTER.shippingLines.length; i++) {
    const line = CARRIER_MASTER.shippingLines[i];
    const cocok = line._phrase.find((f) => rapat.indexOf(" " + f + " ") >= 0);
    if (cocok) {
      return { code: line.code, name: line.name, alias: cocok, via: "frasa dalam nama" };
    }
  }

  // Baru kata utuh di mana pun. Bukan potongan teks — "ONE" tidak
  // boleh tertangkap dari "MILESTONE".
  for (let i = 0; i < CARRIER_MASTER.shippingLines.length; i++) {
    const line = CARRIER_MASTER.shippingLines[i];
    const cocok = line._word.find((a) => kata.indexOf(a) >= 0);
    if (cocok) {
      return { code: line.code, name: line.name, alias: cocok, via: "kata dalam nama" };
    }
  }

  /* AKHIRAN NAMA — untuk armada yang dikenali dari kata terakhirnya.
     Diperiksa paling belakang supaya tidak pernah mengalahkan alias
     operator yang sebenarnya. */
  const terakhir = kata[kata.length - 1] || "";
  for (let i = 0; i < CARRIER_MASTER.shippingLines.length; i++) {
    const line = CARRIER_MASTER.shippingLines[i];
    const cocok = line._suffix.find(
      (sfx) => terakhir === sfx || terakhir.endsWith(sfx),
    );
    if (cocok) {
      return { code: line.code, name: line.name, alias: cocok, via: "akhiran nama kapal" };
    }
  }
  return null;
}

/* AWALAN NO. MASTER B/L = KODE SCAC PELAYARAN. Nama kapal tidak selalu
   menyebut operatornya (kapal sewaan, "SINAR ...", "KOTA ..."), tapi
   No. Master B/L FCL dari pelayaran besar diawali kode SCAC-nya:
   MEDUJ1234567 (MSC), HDMUSELA1234 (HMM), ONEYSEL0001 (ONE). Hanya kode
   yang pasti; B/L forwarder / NVOCC tidak cocok dengan apa pun -- dan
   memang tidak boleh ditebak. Dipakai SESUDAH nama kapal gagal dikenali. */
const SCAC_PELAYARAN = {
  MAEU: "MAERSK", MEDU: "MSC", MSCU: "MSC", CMDU: "CMA", HLCU: "HAPAG", ONEY: "ONE", EGLV: "EVERGREEN",
  COSU: "COSCO", OOLU: "OOCL", YMLU: "YANGMING", HDMU: "HMM", ZIMU: "ZIM", WHLC: "WANHAI", KMTC: "KMTC",
  PCIU: "PIL", GOSU: "GOLDSTAR",
  // Merek yang dilebur tetap memakai SCAC lamanya di B/L
  SEAU: "MAERSK", SUDU: "MAERSK", SAFM: "MAERSK", APLU: "CMA", ANNU: "CMA", NYKS: "ONE", MOLU: "ONE", KKLU: "ONE",
  REGU: "RCL", SMLM: "SMLINE", ESPU: "EMIRATES", MATS: "MATSON", ACLU: "ACL",
};
function detectShippingLineDariBl(noBl) {
  const k = kunciAlnum(noBl);
  const awal = k.slice(0, 4);
  const kode = k.length >= 8 ? SCAC_PELAYARAN[awal] : "";
  const line = kode ? CARRIER_MASTER.shippingLines.find((x) => x.code === kode) : null;
  return line ? { code: line.code, name: line.name, alias: awal, via: "awalan No. Master B/L (SCAC)" } : null;
}

/* Kurir dicocokkan sebagai KATA UTUH di Nama Kapal. */
function detectCourier(vesselName) {
  const kata = normalisasiTeksKapal(vesselName).split(" ").filter(Boolean);
  if (!kata.length) return null;
  const rapat = " " + kata.join(" ") + " ";
  for (let i = 0; i < CARRIER_MASTER.couriers.length; i++) {
    const c = CARRIER_MASTER.couriers[i];
    const cocok = c._alias.find((a) => rapat.indexOf(" " + a + " ") >= 0);
    if (cocok) return { code: c.code, name: c.name, alias: cocok, via: "nama perusahaan kurir" };
  }
  return null;
}

/* ------------------------------------------------------------------
   PENCOCOKAN NO. PENERBANGAN
------------------------------------------------------------------ */
siapkanAlias(CARRIER_MASTER.shippingLines);
siapkanAlias(CARRIER_MASTER.couriers);
siapkanAlias(CARRIER_MASTER.airlines);

/* Indeks kode -> maskapai, dibuat sekali saat dimuat: dengan ±970
   maskapai, mencari satu per satu untuk tiap kata di tiap kiriman terlalu
   boros. Kode yang lebih panjang dicoba dulu, supaya kode 3 karakter tidak
   kalah oleh kode 2 karakter yang kebetulan jadi awalannya. */
const MASKAPAI_PER_KODE = new Map();
CARRIER_MASTER.airlines.forEach((a) => {
  if (!MASKAPAI_PER_KODE.has(a.code)) MASKAPAI_PER_KODE.set(a.code, a);
});
const PANJANG_KODE_MASKAPAI = [...new Set(CARRIER_MASTER.airlines.map((a) => a.code.length))].sort((a, b) => b - a);
const MASKAPAI_PILIHAN = CARRIER_MASTER.airlines.filter((a) => !a.dunia);
const MASKAPAI_DUNIA_LAIN = CARRIER_MASTER.airlines.filter((a) => a.dunia);

/* Tipe pesawat yang bentuknya persis "kode + angka" -- A330 (A3 =
   Aegean), AN124 (AN = Advanced Air), IL76, B777 (B7 = Uni Air) -- lazim
   diketik di kolom Nama Pesawat. Itu bukan no. penerbangan. */
const TIPE_PESAWAT = /^(?:A220|A3[0-8]\d|B7[0-8]7|AN\d{2,3}|IL\d{2}|TU(?:134|154|204|214)|MD(?:11|8\d|90)|Q400|C919)$/;
/* Kode maskapai DUNIA yang juga kata biasa hanya sah di awal teks: "NO"
   di "FLIGHT NO 123" bukan Niger Air Cargo, "ON" bukan Nauru Airlines. */
const KODE_KATA_UMUM = new Set(["NO", "ON", "TO", "OR", "OF", "BY", "DO", "UP", "IS", "AN", "SO", "GO", "ME", "MY", "OH", "UN", "SE", "TU", "HI"]);

/* Kode maskapai dicari DI MANA PUN dalam teks, bukan hanya di awal.

   Riwayat nyata menulisnya dengan berbagai cara — "GA879",
   "GARUDA INDONESIA GA0879", "Fedex FX6068", bahkan
   "FRDERAL EXPRESS CORPORATION FX6068" lengkap dengan salah ketik.
   Deteksi yang hanya membaca awal teks melewatkan semuanya kecuali
   yang pertama. `dunia` memilih daftar yang dicari: pilihan atau dunia. */
function cariMaskapaiDi(teks, dunia) {
  const kata = String(teks || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim().split(" ").filter(Boolean);
  if (!kata.length) return null;
  const dariDaftar = (a) => !!a && !a.dunia === !dunia;

  // 1. Kode menempel dengan nomornya: GA879, FX6068, TW155
  for (let i = 0; i < kata.length; i++) {
    const tk = kata[i];
    if (TIPE_PESAWAT.test(tk)) continue;
    for (const n of PANJANG_KODE_MASKAPAI) {
      const a = MASKAPAI_PER_KODE.get(tk.slice(0, n));
      if (dariDaftar(a) && /^\d{1,5}$/.test(tk.slice(n))) return { code: a.code, name: a.name, alias: tk, via: "no. penerbangan" };
    }
  }

  // 2. Kode terpisah dari nomornya: "GA 879"
  for (let i = 0; i < kata.length - 1; i++) {
    if (!/^\d{1,5}$/.test(kata[i + 1])) continue;
    const a = MASKAPAI_PER_KODE.get(kata[i]);
    if (dariDaftar(a) && !(dunia && i > 0 && KODE_KATA_UMUM.has(a.code))) {
      return { code: a.code, name: a.name, alias: kata[i], via: "no. penerbangan" };
    }
  }

  /* 3. Ditulis dengan NAMA, tanpa nomor sama sekali — "FEDEX",
        "DHL FLIGHT". Dicocokkan sebagai rangkaian kata utuh. */
  const rapat = " " + kata.join(" ") + " ";
  const daftar = dunia ? MASKAPAI_DUNIA_LAIN : MASKAPAI_PILIHAN;
  for (let i = 0; i < daftar.length; i++) {
    const a = daftar[i];
    const cocok = a._alias.find((al) => rapat.indexOf(" " + al + " ") >= 0);
    if (cocok) return { code: a.code, name: a.name, alias: cocok, via: "nama maskapai" };
  }
  return null;
}

/* Beberapa kolom sekaligus (Nama Pesawat, lalu No. Flight): daftar
   pilihan dicari di SEMUA kolom lebih dulu, baru daftar dunia. Nama
   Pesawat "B777" + No. Flight "KE627" tetap Korean Air. */
function detectAirlineDari(...teks) {
  for (const dunia of [false, true]) {
    for (let i = 0; i < teks.length; i++) {
      const hasil = cariMaskapaiDi(teks[i], dunia);
      if (hasil) return hasil;
    }
  }
  return null;
}

function detectAirline(flightNo) {
  return detectAirlineDari(flightNo);
}

/* ------------------------------------------------------------------
   TINGKAT LAYANAN KURIR

   Kurir menjual KOMITMEN WAKTU, bukan sekadar pengangkutan — dan
   komitmennya berbeda jauh antar layanan. Dibaca dari teks yang sama
   dengan carriernya, karena di situlah orang menuliskannya:
   "FEDEX PRIORITY", "Fedex International Economy".
------------------------------------------------------------------ */
const COURIER_SERVICES = [
  { code: "PRIORITY", label: "Priority", aliases: ["PRIORITY", "IP", "PRIO"] },
  { code: "ECONOMY", label: "Economy", aliases: ["ECONOMY", "IE", "ECO"] },
];

siapkanAlias(COURIER_SERVICES);

/* Hasil deteksi DIINGAT per teks (di sini dan di detectCarrier):
   mesin prediksi & papan menanyakan pengangkut yang sama berulang-ulang
   -- sekali per kiriman di tiap lapis, ±800 kali saat aplikasi dibuka
   -- padahal hasilnya cuma bergantung pada teksnya. Daftar pelayaran,
   maskapai & kurir tidak berubah selama halaman terbuka. */
const DETEKSI_INGAT_MAKS = 5000;
function ingatDeteksi(peta, kunci, hitung) {
  let hasil = peta.get(kunci);
  if (hasil === undefined) {
    if (peta.size >= DETEKSI_INGAT_MAKS) peta.clear();
    hasil = hitung();
    peta.set(kunci, hasil);
  }
  return hasil;
}

const LAYANAN_KURIR_INGAT = new Map();
function detectCourierService(raw) {
  return ingatDeteksi(LAYANAN_KURIR_INGAT, String(raw == null ? "" : raw), () => {
    const kata = normalisasiTeksKapal(raw).split(" ").filter(Boolean);
    if (!kata.length) return "";
    const rapat = " " + kata.join(" ") + " ";
    const m = COURIER_SERVICES.find((s) =>
      s._alias.some((a) => rapat.indexOf(" " + a + " ") >= 0),
    );
    return m ? m.code : "";
  });
}

/* ------------------------------------------------------------------
   DETEKSI GABUNGAN

   Untuk udara, no. penerbangan bisa berada di kolom Nama Voyager
   maupun No. Voyage — tergantung kebiasaan yang mengetik. Dua-duanya
   dicoba daripada memaksa satu kebiasaan.
------------------------------------------------------------------ */
/* Kuncinya moda + Nama Kapal (+ No. Flight untuk udara) + bahasa (teks
   alasan "belum dikenali" ikut bahasa). Yang dikembalikan SALINAN,
   supaya pemanggil yang mengubah hasilnya tidak mengubah ingatan. */
const CARRIER_INGAT = new Map();
function detectCarrier(s) {
  const src = s || {};
  const udara = src.transport === "udara";
  const kunci = [
    typeof activeLang !== "undefined" ? activeLang : "",
    udara ? "u" : "l",
    src.vessel || "",
    udara ? src.voyage || "" : src.masterBL || "",
  ].join("\u0001");
  return { ...ingatDeteksi(CARRIER_INGAT, kunci, () => deteksiCarrier(src, udara)) };
}

function deteksiCarrier(src, udara) {
  /* KURIR PALING DULU, apa pun moda yang tercatat. Kalau kolom Nama
     Kapal berisi "FEDEX", kirimannya memang lewat kurir — tidak peduli
     moda transportasinya terlanjur diisi apa. */
  const kurir = detectCourier(src.vessel);
  if (kurir) return { ...kurir, kind: "courier", detected: true };

  if (udara) {
    const hasil = detectAirlineDari(src.vessel, src.voyage);
    return hasil
      ? { ...hasil, kind: "airline", detected: true }
      : {
          code: "",
          name: "",
          kind: "airline",
          detected: false,
          reason: src.vessel || src.voyage
            ? t("s.kode.maskapai.tidak.dikenali")
            : t("s.no.penerbangan.belum.diisi"),
        };
  }

  const hasil = detectShippingLine(src.vessel) || detectShippingLineDariBl(src.masterBL);
  return hasil
    ? { ...hasil, kind: "shipping", detected: true }
    : {
        code: "",
        name: "",
        kind: "shipping",
        detected: false,
        reason: src.vessel ? t("s.pelayaran.tidak.dikenali") : t("s.nama.kapal.belum.diisi"),
      };
}

/* ------------------------------------------------------------------
   NAMA SARANA ANGKUT = NAMA + NOMOR

   Aturan untuk tempat yang MENAMPILKAN kapal/pesawat: kartu, panel
   detail, Bulk Excel, surat BC. Nama Voyager/Vessel digabung No.
   Voyage/Flight, apa pun modanya -- "MSC LORENA 056S", "KOREAN AIR
   KE628" -- persis pasangan NAMA PENGANGKUT + NOMOR PENGANGKUT di sheet
   PENGANGKUT draft CEISA. Satu kolom "Vessel / Flight" di dokumen &
   templat salin memakai carrierVesselFlight() di bawah.

   Bukan kode hasil deteksi di atas (MSC, ONE, KE, ...) -- itu untuk
   mesin prediksi. Kolom yang kosong atau "-" dilewati, spasi dirapikan,
   dan nomor yang sudah tertulis di ujung nama (data lama: "HMM MIRACLE
   0009S" + "0009S") tidak diulang. */
function carrierNameFromShipment(s) {
  const src = s || {};
  const rapi = (v) => {
    const x = String(v == null ? "" : v).replace(/\s+/g, " ").trim();
    return x === "-" ? "" : x;
  };
  const nama = rapi(src.vessel);
  const nomor = rapi(src.voyage);
  if (!nama || !nomor) return nama || nomor;
  if (kunciAlnum(nama).endsWith(kunciAlnum(nomor))) return nama;
  if (kunciAlnum(nomor).startsWith(kunciAlnum(nama))) return nomor;
  return nama + " " + nomor;
}

/* SATU KOLOM "VESSEL / FLIGHT": CIPL (Commercial Invoice & Packing
   List) dan kolom VESSEL / VESSEL NAME di templat salin.

   Kiriman UDARA cukup No Flight-nya ("KE628") -- tanpa nama maskapai.
   Kiriman LAUT tetap nama kapal + voyage, aturan di atas. No Flight
   kosong -> nama yang ada tetap dipakai, daripada kotaknya kosong. */
function carrierVesselFlight(s) {
  const src = s || {};
  if (src.transport === "udara") {
    const no = String(src.voyage == null ? "" : src.voyage).replace(/\s+/g, " ").trim();
    if (no && no !== "-") return no;
  }
  return carrierNameFromShipment(src);
}

/* Carrier yang DICETAK di CIPL: isian Carrier di data cetak invoice,
   kalau kosong dari Jadwal Terkait. Untuk kiriman udara, isian yang
   cuma salinan otomatis "nama + nomor" (aturan lama, saat jadwalnya
   ditautkan) ikut jadi No Flight saja; yang diketik lain dibiarkan. */
function carrierCipl(p, shipment) {
  const isian = String((p && p.carrier) || "").replace(/\s+/g, " ").trim();
  if (!shipment) return isian;
  if (!isian || (shipment.transport === "udara" && isian === carrierNameFromShipment(shipment))) {
    return carrierVesselFlight(shipment);
  }
  return isian;
}
