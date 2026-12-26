"use strict";

/* ==================================================================
   KOTAK NAMA PERUSAHAAN: DROPDOWN YANG BISA DIKETIK

   pasangPilihPihak(isian, opsi) menjadikan sebuah <input> kotak pilihan
   bersaring (combobox): diklik, panah di kanannya, atau panah bawah =
   daftar namanya; mengetik = menyaring daftar itu; nama yang belum ada
   dipakai lewat baris terakhir 'Tambah "…"' (atau cukup diketik). Nama
   yang diketik dengan ejaan lain dari yang sudah ada ("Dynamic Design Co
   Ltd") disamakan ke ejaan di daftar ("DYNAMIC DESIGN CO., LTD.") begitu
   kotaknya ditinggalkan -- satu perusahaan tidak tercatat dengan beberapa
   nama.

   opsi:
     daftar()    nama yang ditawarkan; dibaca tiap kali daftarnya dibuka
     ejaan(nama) nama itu menurut ejaan bakunya, "" bila belum dikenal
     rapikan(s)  bentuk nama baru (bawaan: spasinya dirapikan)
     dipilih()   sesudah sebuah nama dipilih dari daftarnya

   Dipakai form jadwal (features/pihak-jadwal.js), invoice, surat jalan,
   PR & PO; namanya dari Master Data (features/master-data.js). .value
   kotaknya tetap teks biasa: membuka jadwal, impor dokumen, dan draf yang
   mengisi / membacanya tidak berubah.
================================================================== */

const pihakRapi = (s) => String(s || "").replace(/\s+/g, " ").trim();

function pasangPilihPihak(isian, opsi) {
  const rapikan = opsi.rapikan || pihakRapi;
  const kunciIsian = () => kunciAlnum(isian.value);
  const idDaftar = `${isian.id}Daftar`;
  let semua = [];
  let tampil = []; // [{ nama, baru }]
  let aktif = -1;
  let memilih = false; // nama yang dipilih sedang dikabarkan (peristiwa input & change)

  const wadah = document.createElement("div");
  wadah.className = "pilih-pihak";
  isian.before(wadah);
  wadah.append(isian);
  wadah.insertAdjacentHTML("beforeend", `<button type="button" class="pilih-pihak-panah" tabindex="-1" aria-label="${escapeAttr(tt("Tampilkan daftar nama", "Show the name list"))}"><i class="bi bi-chevron-down" aria-hidden="true"></i></button>
    <div class="pilih-pihak-daftar d-none" id="${idDaftar}" role="listbox"></div>`);
  const panah = wadah.querySelector(".pilih-pihak-panah");
  const daftar = wadah.querySelector(".pilih-pihak-daftar");
  isian.classList.add("pilih-pihak-isian");
  Object.entries({ role: "combobox", "aria-autocomplete": "list", "aria-expanded": "false", "aria-controls": idDaftar, autocomplete: "off", spellcheck: "false" }).forEach(([k, v]) => isian.setAttribute(k, v));

  const terbuka = () => !daftar.classList.contains("d-none");

  // i < 0 = tanpa sorotan (Enter lalu sekadar pindah isian)
  function sorot(i) {
    aktif = i < 0 || !tampil.length ? -1 : Math.min(i, tampil.length - 1);
    daftar.querySelectorAll(".pilih-pihak-opsi").forEach((el) => el.classList.toggle("is-aktif", Number(el.dataset.i) === aktif));
    const el = aktif >= 0 ? daftar.querySelector(`[data-i="${aktif}"]`) : null;
    if (!el) {
      isian.removeAttribute("aria-activedescendant");
      return;
    }
    isian.setAttribute("aria-activedescendant", el.id);
    // Hanya daftarnya yang digulir (scrollIntoView ikut menggulir halaman)
    if (el.offsetTop < daftar.scrollTop) daftar.scrollTop = el.offsetTop;
    else if (el.offsetTop + el.offsetHeight > daftar.scrollTop + daftar.clientHeight) daftar.scrollTop = el.offsetTop + el.offsetHeight - daftar.clientHeight;
  }

  /* Isi daftar. saring = teks yang diketik ("" = semua nama). Urutan:
     kuncinya sama, berawalan teks itu, memuatnya; lalu baris Tambah bila
     namanya belum dikenal. */
  function gambar(saring) {
    const q = kunciAlnum(saring);
    const kini = kunciIsian();
    const peringkat = (n) => {
      const k = kunciAlnum(n);
      return k === q ? 0 : k.startsWith(q) ? 1 : 2;
    };
    const cocok = q ? semua.filter((n) => kunciAlnum(n).includes(q)).sort((a, b) => peringkat(a) - peringkat(b)) : semua;
    tampil = cocok.map((nama) => ({ nama, baru: false }));
    if (q && !semua.some((n) => kunciAlnum(n) === q)) {
      // Dikenal, tetapi bukan jenis yang ditawarkan di sini (mis. customer Export di form Local Sale)
      const nama = opsi.ejaan(saring);
      tampil.push(nama ? { nama, baru: false } : { nama: rapikan(saring), baru: true });
    }
    daftar.innerHTML = tampil.length
      ? tampil.map((o, i) => {
        const dipilih = !o.baru && kunciAlnum(o.nama) === kini;
        const isi = o.baru
          ? `<i class="bi bi-plus-lg" aria-hidden="true"></i><span>${escapeHtml(tt(`Tambah "${o.nama}"`, `Add "${o.nama}"`))}</span>`
          : `<span>${escapeHtml(o.nama)}</span>${dipilih ? '<i class="bi bi-check2" aria-hidden="true"></i>' : ""}`;
        return `<div class="pilih-pihak-opsi${o.baru ? " is-baru" : ""}" id="${idDaftar}${i}" role="option" data-i="${i}" aria-selected="${dipilih}">${isi}</div>`;
      }).join("")
      : `<div class="pilih-pihak-kosong">${escapeHtml(tt("Belum ada nama tersimpan. Ketik nama baru.", "No saved names yet. Type a new one."))}</div>`;
    // Sorotan: hasil teratas (sedang menyaring) atau nama yang sedang terpilih (daftar lengkap)
    sorot(q ? 0 : tampil.findIndex((o) => !o.baru && kunciAlnum(o.nama) === kini));
  }

  function buka(saring) {
    semua = opsi.daftar();
    daftar.setAttribute("aria-label", (isian.labels && isian.labels[0] ? isian.labels[0].textContent : isian.getAttribute("aria-label") || "").trim());
    daftar.classList.remove("d-none");
    /* Dibuka ke atas bila ruang di bawah kotaknya tidak cukup (kotak di
       dekat tepi bawah layar, papan ketik ponsel terbuka). */
    const r = isian.getBoundingClientRect();
    const bawah = window.innerHeight - r.bottom;
    wadah.classList.toggle("is-atas", bawah < 260 && r.top > bawah);
    wadah.classList.add("is-buka");
    isian.setAttribute("aria-expanded", "true");
    gambar(saring);
  }

  function tutup() {
    daftar.classList.add("d-none");
    wadah.classList.remove("is-buka");
    isian.setAttribute("aria-expanded", "false");
    isian.removeAttribute("aria-activedescendant");
    aktif = -1;
  }

  /* Ejaan lain dari nama yang sudah ada disamakan ke ejaan bakunya (diketik
     sendiri, atau dari impor dokumen) */
  function samakan() {
    const rapi = rapikan(isian.value);
    isian.value = opsi.ejaan(rapi) || rapi;
  }

  function pilih(i) {
    const o = tampil[i];
    if (!o) return;
    isian.value = o.nama;
    tutup();
    // Seperti diketik lalu ditinggalkan: aturan form lain ikut
    memilih = true;
    try {
      isian.dispatchEvent(new Event("input", { bubbles: true }));
      isian.dispatchEvent(new Event("change", { bubbles: true }));
    } finally {
      memilih = false;
    }
    if (opsi.dipilih) opsi.dipilih();
  }

  isian.addEventListener("click", () => {
    if (!terbuka() && !isian.readOnly && !isian.disabled) buka("");
  });
  isian.addEventListener("input", () => {
    if (memilih) return;
    if (terbuka()) gambar(isian.value);
    else if (document.activeElement === isian) buka(isian.value); // bukan isian yang diisi kode
  });
  isian.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!terbuka()) buka("");
      else sorot(e.key === "ArrowDown" ? aktif + 1 : Math.max(0, aktif - 1));
    } else if (e.key === "Enter" && terbuka() && aktif >= 0) {
      /* Nama yang disorot dipilih; Enter yang sama tetap memindahkan
         kursor ke isian berikutnya (ui/fokus.js) -- seperti kotak
         bersaran lain. */
      pilih(aktif);
    } else if (e.key === "Escape" && terbuka()) {
      e.preventDefault();
      e.stopPropagation();
      tutup();
    } else if (e.key === "Tab") tutup();
  });
  panah.addEventListener("click", () => {
    if (terbuka()) tutup();
    else buka("");
    isian.focus();
  });
  // Klik di panah & daftar tidak memindahkan fokus dari kotaknya
  [panah, daftar].forEach((el) => el.addEventListener("mousedown", (e) => e.preventDefault()));
  daftar.addEventListener("click", (e) => {
    const el = e.target.closest(".pilih-pihak-opsi");
    if (el) pilih(Number(el.dataset.i));
  });
  // Nama yang lebih panjang dari kotaknya terpotong: selengkapnya saat ditunjuk
  wadah.addEventListener("pointerenter", () => (isian.title = isian.value));
  wadah.addEventListener("focusout", (e) => {
    if (!wadah.contains(e.relatedTarget)) tutup();
  });
  /* Fase tangkap di wadahnya -- jalan SEBELUM pendengar `change` di
     kotaknya sendiri, yang lalu membaca nama yang sudah rapi */
  wadah.addEventListener("change", (e) => {
    if (e.target === isian) samakan();
  }, true);

  return { tutup, samakan };
}
