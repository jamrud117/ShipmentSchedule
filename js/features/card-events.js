"use strict";

/* Nama yang dibaca pengguna untuk tiap kolom penanda tiba. Ditulis
   seperti labelnya di form, supaya pesan konfirmasi menunjuk kotak
   yang benar-benar bisa mereka lihat. */
const LABEL_KOLOM_TIBA = {
  factoryDate: "In Factory",
  etd: "ETD",
  get etdUpdate() {
    return LABEL_TANGGAL_REVISI.etdUpdate;
  },
};

/* Menambahkan satu baris ke kronologi jadwal & ke patch yang akan disimpan. */
function catatKronologi(s, patch, teks) {
  const log = normalizeNotesLog(s.notesLog, s.notes);
  log.push(newNoteEntry(teks));
  s.notesLog = log;
  s.notes = notesLogToPlainNotes(log);
  patch.notesLog = s.notesLog;
  patch.notes = s.notes;
}

/* ------------------------------------------------------------------
   EXPORT YANG ETD-NYA SUDAH LEWAT, DIKEMBALIKAN KE PROCESS / DELAY

   Jadwal export terbaca Delivered begitu ETD-nya lewat: kapalnya
   dianggap sudah berangkat. Dulu, mengembalikannya ke Process
   MENGOSONGKAN ETD -- jadwalnya kehilangan tanggal berangkat, padahal
   yang sebenarnya terjadi hampir selalu cuma keberangkatannya mundur.
   Sekarang yang ditanyakan ETD barunya:

     ke Delay   -> tanggal itu jadi ETD revisi; ETD rencana tetap ada
                   sebagai pembanding ("mundur X hari").
     ke Process -> tanggal itu jadi ETD; revisi lama dikosongkan
                   (aturan 2 di core/status.js).

   ETA ikut: kalau mode ETA-nya Auto, mesin menghitungnya dari ETD baru;
   kalau Manual (angka dari forwarder), ETA barunya ikut ditanyakan --
   terisi lebih dulu, digeser sama jauh dengan ETD-nya.

   ETD baru harus SETELAH hari ini: ETD hari ini pun sudah dihitung
   berangkat (kolomPenyebabTiba). Buku Import tetap lewat konfirmasi
   pengosongan In Factory -- tanggal itu memang berarti barangnya sudah
   diterima, jadi yang salah tanggalnya, bukan jadwalnya.
------------------------------------------------------------------ */
function mintaEtdBaru(s, statusBaru) {
  const lama = effectiveEtd(s);
  const etaLama = effectiveEta(s);
  const delay = statusBaru === "delayed";
  const manual = etaModeOf(s) === "manual";
  const namaStatus = statusLabel(statusBaru, "export");
  const besok = addCalendarDaysISO(todayISO(), 1);
  // ETA digeser sejauh ETD-nya bergeser (lama perjalanannya tetap)
  const etaIkut = (etd) => (etaLama && lama && etd ? addCalendarDaysISO(etaLama, delayDaysBetween(lama, etd)) : "");
  const fields = [
    {
      key: "etd",
      label: delay ? LABEL_TANGGAL_REVISI.etdUpdate : tt("ETD baru", "New ETD"),
      type: "date",
      value: besok,
      min: besok,
      lebar: manual ? "setengah" : undefined,
    },
  ];
  if (manual) {
    fields.push({
      key: "eta",
      label: delay ? LABEL_TANGGAL_REVISI.etaUpdate : tt("ETA baru", "New ETA"),
      type: "date",
      value: etaIkut(besok),
      min: besok,
      lebar: "setengah",
    });
  }
  showPrompt({
    title: tt("Kapal belum berangkat?", "Not departed yet?"),
    icon: "bi-calendar-event",
    ck: [
      tt("ETD yang sudah lewat membuat jadwalnya terbaca Delivered. Isi ETD yang baru untuk mengembalikan statusnya.", "Once its ETD has passed, a schedule reads as Delivered. Enter the new ETD to set its status back."),
      manual ? tt("ETA ikut bergeser sejauh ETD. Ubah kalau forwarder memberi tanggal lain.", "The ETA moves by the same number of days. Change it if the forwarder gave another date.") : "",
    ],
    rincian: [
      [tt("ETD sekarang", "Current ETD"), [fmtDate(lama), tt("Sudah lewat", "Already passed")]],
      [tt("ETD rencana", "Planned ETD"), delay ? [fmtDate(s.etd), tt("Tetap disimpan sebagai pembanding", "Kept for comparison")] : ""],
      [tt("Status setelah disimpan", "Status after saving"), namaStatus],
    ],
    okText: tt("Simpan", "Save"),
    fields,
    onSubmit: (v) => {
      if (!v.etd) return tt("Isi ETD barunya.", "Enter the new ETD.");
      if (v.etd <= todayISO())
        return tt(
          "ETD baru harus setelah hari ini.",
          "The new ETD must be after today.",
        );
      if (manual && v.eta && v.eta < v.etd) return tt("ETA tidak boleh sebelum ETD.", "ETA cannot be before ETD.");
      terapkanEtdBaru(s, statusBaru, { etd: v.etd, eta: manual ? v.eta || "" : null }, lama);
      return true;
    },
  });

  // ETA mengikuti ETD yang diketik, sampai ETA-nya sendiri diubah
  const kotakEtd = document.getElementById("prompt_etd");
  const kotakEta = document.getElementById("prompt_eta");
  if (kotakEtd && kotakEta) {
    let etaDiubah = false;
    kotakEta.addEventListener("input", () => (etaDiubah = true));
    const ikut = () => {
      if (!etaDiubah) kotakEta.value = etaIkut(kotakEtd.value);
    };
    kotakEtd.addEventListener("input", ikut);
    kotakEtd.addEventListener("change", ikut);
  }
}

/* tanggal: { etd, eta } -- eta null = biarkan mesin (mode ETA Auto). */
function terapkanEtdBaru(s, statusBaru, tanggal, lama) {
  const patch = { status: statusBaru };
  const set = (k, v) => {
    s[k] = v;
    patch[k] = v || null;
  };
  if (statusBaru === "delayed") {
    set("etdUpdate", tanggal.etd);
    // ETA revisi lama berpijak pada ETD revisi lama: diganti, atau dilepas ke mesin
    set("etaUpdate", tanggal.eta || "");
  } else {
    revisiDigugurkan(statusBaru, "etd", s).forEach((k) => set(k, ""));
    set("etd", tanggal.etd);
    if (tanggal.eta) set("eta", tanggal.eta);
  }
  s.status = statusBaru;
  const namaStatus = statusLabel(statusBaru, "export");
  catatKronologi(
    s,
    patch,
    tt(`Status dikembalikan ke ${namaStatus}: ETD ${fmtDate(lama)} → ${fmtDate(tanggal.etd)}.`, `Status set back to ${namaStatus}: ETD ${fmtDate(lama)} → ${fmtDate(tanggal.etd)}.`),
  );
  render();
  persistFields(s.id, patch);
  showToast(tt(`Status ${namaStatus}, ETD ${fmtDate(tanggal.etd)}.`, `Status ${namaStatus}, ETD ${fmtDate(tanggal.etd)}.`), "success");
  /* Perkiraan lain dihitung ulang dari tanggal baru. Langsung ke mesin,
     bukan lewat handleCardDateChange: ETA manualnya sudah diputuskan di
     kotak tadi, jadi tidak perlu ditanyakan lagi. */
  if (typeof refreshShipmentPrediction === "function") refreshShipmentPrediction(s);
}

/* CARD EVENT DELEGATION */
cardContainer.addEventListener("change", (e) => {
  if (!requireEdit()) {
    // Pilihan / ketikan yang ditolak tidak boleh tetap tampil di kartu
    render();
    return;
  }
  /* `el`, bukan `t`: nama t milik penerjemah t(). Dulu elemennya bernama
     t, sehingga t("...") di cabang status memanggil elemen itu dan
     melempar galat -- mengembalikan jadwal yang terbaca tiba ke Process
     gagal tanpa pesan apa pun. */
  const el = e.target;
  const id = el.dataset.id;
  if (!id) return;
  const s = currentList().find((x) => x.id === id);
  if (!s) return;
  tandaiBarisBerubah(id);

  if (el.dataset.action === "status") {
    /* Statusnya bebas diubah. Tapi selama tanggal KEJADIAN masih
       terisi & terlewati, isArrived() akan tetap membacanya sebagai
       tiba dan statusnya kembali sendiri pada penggambaran berikutnya.

       Kolom mananya TIDAK ditebak di sini — ditanyakan ke
       kolomPenyebabTiba() di core/status.js, sumber aturan yang sama
       yang dipakai isArrived(). */
    const kolomFakta = kolomPenyebabTiba(s);
    if (kolomFakta.length && el.value !== "arrived") {
      const semula = el.value;
      // Dropdown kembali ke status yang berlaku sampai pengguna memutuskan
      render();
      if (s.mode === "export") {
        mintaEtdBaru(s, semula);
        return;
      }
      showConfirm(
        {
          teks: tt(`Tanggal ini dikosongkan supaya statusnya kembali ke ${statusLabel(semula, activeMode)}.`, `This date is cleared to set the status back to ${statusLabel(semula, activeMode)}.`),
          rincian: kolomFakta.map((k) => [LABEL_KOLOM_TIBA[k] || k, fmtDate(s[k])]),
          catatan: tt("Tanggal lamanya dicatat di kronologi.", "The old date is kept in the timeline."),
        },
        () => {
          const patch = { status: semula };
          /* Tanggal yang dihapus DICATAT ke kronologi sebelum hilang,
             supaya angka semulanya tetap bisa dipastikan. */
          const jejak = kolomFakta.map((k) => `${LABEL_KOLOM_TIBA[k] || k} ${fmtDate(s[k])}`).join(", ");
          kolomFakta.forEach((k) => {
            s[k] = "";
            patch[k] = null;
          });
          s.status = semula;
          catatKronologi(
            s,
            patch,
            tt(`Status dikembalikan ke ${statusLabel(semula, activeMode)}. ${jejak} dikosongkan.`, `Status set back to ${statusLabel(semula, activeMode)}. ${jejak} cleared.`),
          );
          render();
          /* persistFields() menerima nama camelCase dan menerjemahkannya
             sendiri lewat columnFor() — bukan nama kolom database. */
          persistFields(id, patch);
        },
        { confirmText: tt("Ya, ubah", "Yes, change"), tone: "primary", icon: "bi-arrow-repeat" },
      );
      return;
    }
    const patch = { status: el.value };
    s.status = el.value;
    /* Import ditandai Arrived tanpa tanggal In Factory: barangnya
       dianggap masuk pabrik HARI INI (sama dengan form jadwal). */
    const isiTiba = s.mode !== "export" && el.value === "arrived" && !s.factoryDate;
    if (isiTiba) {
      s.factoryDate = patch.factoryDate = todayISO();
      catatKronologi(s, patch, tt(`Status jadi Arrived. In Factory diisi ${fmtDate(s.factoryDate)}.`, `The status is now Arrived. In Factory is set to ${fmtDate(s.factoryDate)}.`));
    }
    render();
    persistFields(id, patch);
    if (isiTiba)
      showToast(tt(`Status jadi Arrived dan In Factory diisi ${fmtDate(s.factoryDate)}. Kalau tanggalnya lain, ganti lewat menu ⋯, Ubah Jadwal.`, `The status is now Arrived and In Factory is set to ${fmtDate(s.factoryDate)}. If the date differs, change it from the ⋯ menu, Edit Schedule.`), "success");
  } else if (el.dataset.action === "date") {
    const field = el.dataset.field;
    const patch = { [field]: el.value };
    s[field] = el.value;
    /* ETD/ETA rencana diubah di luar status Delay -> revisi yang
       digantikannya ikut dikosongkan (aturan 2 di core/status.js),
       dan itu dikatakan supaya tidak terasa ada tanggal yang hilang. */
    const gugur = el.value ? revisiDigugurkan(s.status, field, s) : [];
    const teksGugur = gugur.map((k) => `${LABEL_TANGGAL_REVISI[k]} ${fmtDate(s[k])}`).join(" & ");
    gugur.forEach((k) => {
      s[k] = "";
      patch[k] = null;
    });
    render();
    persistFields(id, patch);
    if (gugur.length) {
      showToast(
        tt(`${teksGugur} dihapus. Yang berlaku sekarang ${field.toUpperCase()} yang baru.`, `${teksGugur} removed. The new ${field.toUpperCase()} now applies.`),
        "dark",
      );
    }

    /* ETD/ETA/kotak delay berubah -> ETA & Estimated Delivery ikut
       dihitung ulang. Tidak ada tombol segarkan: perubahan masukan
       itu sendiri yang menggerakkannya. */
    if (
      typeof handleCardDateChange === "function" &&
      ["etd", "eta", "etdUpdate", "etaUpdate", "actual"].includes(field)
    ) {
      handleCardDateChange(s, field);
    }
  }
});

// Enter di kotak kronologi cepat = kirim (tanpa harus klik tombolnya).
cardContainer.addEventListener("keydown", (e) => {
  const input = e.target.closest("[data-note-input]");
  if (!input || e.key !== "Enter") return;
  e.preventDefault();
  if (!requireEdit()) return;
  addNoteFromCard(input.dataset.noteInput);
});

/* BUKA / TUTUP RINCIAN BARIS PAPAN (cards.js, papanTerbuka).

   Lewat tombol panah, atau klik di mana saja pada baris ringkas --
   kecuali pada kendali di dalamnya (pil status, pensil) dan kecuali
   pengguna sedang menyeleksi teks (menyalin nomor invoice). Rinciannya
   dirakit saat pertama dibuka (isiRincianPapan); selebihnya yang berubah
   hanya kelas & aria. Gerak buka/tutupnya di CSS (peta-laut.css,
   .papan-rincian). */
function bukaTutupBarisPapan(baris) {
  const jadi = !baris.classList.contains("is-buka");
  aturBarisPapan(baris, jadi);
  // Panelnya naik berurutan sekali saat dibuka (css/peta-laut.css, bagian H)
  if (jadi) {
    baris.classList.add("baru-dibuka");
    setTimeout(() => baris.classList.remove("baru-dibuka"), 700);
  }
  papanSegarkanKepala();
}
/* SEMUA BARIS (#btnBukaSemua): seluruh jadwal yang tersaring, jadi halaman
   berikutnya ikut terbuka; menutupnya menutup semuanya. Tanpa gerak
   (.is-serentak): puluhan baris yang membuka bersamaan tersendat, dan
   kelasnya saja yang berganti -- catatan yang sedang diketik di sebuah
   baris tidak hilang seperti bila papannya digambar ulang. */
function bukaTutupSemuaPapan() {
  const jadi = !papanSemuaTerbuka();
  if (jadi) getFiltered().forEach((s) => papanTerbuka.add(String(s.id)));
  else papanTerbuka.clear();
  cardContainer.classList.add("is-serentak");
  cardContainer.querySelectorAll(".papan-baris").forEach((baris) => aturBarisPapan(baris, jadi));
  requestAnimationFrame(() => requestAnimationFrame(() => cardContainer.classList.remove("is-serentak")));
  papanSegarkanKepala();
}
$("#btnBukaSemua").addEventListener("click", bukaTutupSemuaPapan);

function aturBarisPapan(baris, jadi) {
  if (jadi) isiRincianPapan(baris);
  baris.classList.toggle("is-buka", jadi);
  if (jadi) papanTerbuka.add(baris.dataset.id);
  else papanTerbuka.delete(baris.dataset.id);
  const tombol = baris.querySelector("[data-papan-buka]");
  if (!tombol) return;
  const teks = jadi ? tt("Tutup Rincian", "Hide Details") : tt("Buka Rincian", "Show Details");
  const nama = (tombol.getAttribute("aria-label") || "").split(": ").slice(1).join(": ");
  tombol.setAttribute("aria-expanded", String(jadi));
  tombol.setAttribute("aria-label", nama ? `${teks}: ${nama}` : teks);
  tombol.title = teks;
}
cardContainer.addEventListener("click", (e) => {
  const tombol = e.target.closest("[data-papan-buka]");
  const ringkas = !tombol && e.target.closest(".papan-ringkas");
  if (!tombol && !ringkas) return;
  if (ringkas) {
    if (e.target.closest("button, a, select, input, textarea, label, [data-action], .dropdown")) return;
    if (window.getSelection && String(window.getSelection()).trim()) return;
  }
  bukaTutupBarisPapan((tombol || ringkas).closest(".papan-baris"));
});

cardContainer.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const id = btn.dataset.id;

  /* Lihat detail & salin template tetap boleh untuk viewer; sisanya
     mengubah data, jadi dihentikan di sini. Tombolnya sudah
     disembunyikan lewat CSS — ini lapis kedua kalau elemennya dipanggil
     dari konsol atau CSS-nya gagal dimuat */
  const hanyaBaca = ["viewDetail", "copyTemplate"];
  if (btn.dataset.action === "docStep") {
    toggleDocStep(id, btn.dataset.step);
    return;
  }
  if (!hanyaBaca.includes(btn.dataset.action) && !requireEdit()) return;
  if (btn.dataset.action === "edit") {
    location.hash = "#/edit/" + encodeURIComponent(id);
  } else if (btn.dataset.action === "viewDetail") {
    openDetailView(id);
  } else if (btn.dataset.action === "addNote") {
    addNoteFromCard(btn.dataset.id);
  } else if (btn.dataset.action === "copyTemplate") {
    copyShipment(btn.dataset.template, id);
  } else if (btn.dataset.action === "delete") {
    // Lampiran berkasnya (tahap dokumen & PI/LS) ikut dihapus dari bucket -- sesudah jadwalnya terhapus
    const jadwal = currentList().find((x) => x.id === id);
    const lampiran = semuaLampiranJadwal(jadwal);
    /* Menyebut JADWAL MANA dan APA SAJA yang ikut hilang -- daftar barang &
       rute ikut terhapus lewat "on delete cascade", progres dokumen &
       kronologi tersimpan di baris jadwalnya sendiri. */
    const isi = {
      teks: tt("Daftar barang, progres dokumen, dan riwayatnya ikut dihapus.", "Its item list, document progress and timeline are deleted too."),
      rincian: [
        [activeMode === "export" ? tt("Pembeli", "Buyer") : "Supplier", jadwal && jadwal.party],
        [tt("No. Invoice", "Invoice No."), jadwal && jadwal.invoice],
        ["ETD", jadwal && jadwal.etd ? fmtDate(jadwal.etd) : ""],
        [tt("Lampiran", "Attachments"), lampiran.length ? tt(`${lampiran.length} berkas ikut dihapus`, `${lampiran.length} file(s) deleted too`) : ""],
      ],
      permanen: true,
    };
    showConfirm(isi, async () => {
      try {
        const { error } = await supabaseClient
          .from("shipments")
          .delete()
          .eq("id", id);
        if (error) throw error;
        hapusLampiran(lampiran);
        data[activeMode] = currentList().filter((x) => x.id !== id);
        // Kiriman yang dihapus tidak boleh tetap jadi bahan belajar prediksi (data/api.js)
        selaraskanPrediksi();
        render();
        showToast(t("m.jadwal.berhasil.dihapus"), "dark");
      } catch (err) {
        console.error(err);
        showToast(t("m.gagal.menghapus.data.dari.database"), "danger");
      }
    }, { title: tt("Hapus Jadwal?", "Delete Schedule?"), confirmText: tt("Hapus Jadwal", "Delete Schedule"), icon: "bi-trash3" });
  }
});

/* Menu aksi baris ("..."): isinya dirakit saat dibuka (papanMenuIsiHtml,
   cards.js), dan kartunya digambar utuh selama menu terbuka
   (content-visibility: auto memotong menu di tepi kartu). Lewat kelas,
   bukan .ship-card:has(.dropdown-menu.show) -- :has() itu membuat tiap
   .show yang berganti di mana pun (modal, toast, menu lain) memeriksa
   ulang dokumen. */
cardContainer.addEventListener("show.bs.dropdown", (e) => {
  const kartu = e.target.closest(".ship-card");
  if (!kartu) return;
  kartu.classList.add("is-menu-buka");
  /* Selama .papan--berlayar barisnya ber-transform (gerak masuk), dan menu
     yang berposisi tetap diletakkan terhadap baris itu -- lalu melompat ke
     atas papan begitu gerak masuknya dilepas. Dilepas sekarang juga. */
  if (kartu.getAnimations) kartu.getAnimations().forEach((gerak) => gerak.cancel());
  const menu = kartu.querySelector("[data-menu-baris]");
  if (menu) menu.innerHTML = papanMenuIsiHtml(menu.dataset.menuBaris);
});
cardContainer.addEventListener("hidden.bs.dropdown", (e) => {
  const kartu = e.target.closest(".ship-card");
  if (kartu) kartu.classList.remove("is-menu-buka");
});

$("#btnAdd").addEventListener("click", () => tambahJadwalBaru());
$("#btnAddEmpty").addEventListener("click", () => tambahJadwalBaru());
// Dibungkus arrow function (bukan referensi langsung) karena goBackToList() didefinisikan
$("#btnFormBack").addEventListener("click", () => goBackToList());
$("#btnFormCancel").addEventListener("click", () => goBackToList());

/* Pintasan ke kotak cari papan Jadwal: "/" saja (command-palette.js).
   Ctrl/⌘ + F sengaja TIDAK diambil alih lagi -- tetap pencarian bawaan
   peramban di halaman. */
