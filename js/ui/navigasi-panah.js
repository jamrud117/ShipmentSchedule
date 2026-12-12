"use strict";

/* ==================================================================
   MODE NAVIGASI PANAH -- Ctrl+` (Des 2026)

   Ctrl+` (tombol di kiri angka 1) menyalakan mode ini; Ctrl+` lagi
   mematikannya. Toast di atas mengabarkan keadaannya, dan selama
   menyala kotak yang difokus bercincin oranye (body.mode-panah).

   Selama menyala, tombol panah memindahkan kursor ANTARKOTAK isian --
   seperti sel spreadsheet -- bukan menggeser kursor teks / mengganti
   pilihan:
     ← →  kotak sebelumnya / berikutnya di BARIS yang sama (tabel);
     ↑ ↓  kotak di KOLOM yang sama pada baris di atas / di bawahnya --
          kolomnya dikenali dari data-f (tabel barang), data-fl-f
          (Rincian Biaya), nama, atau urutan selnya; baris yang tidak
          punya kolom itu (panel fasilitas) dilewati.
   Di luar tabel (form biasa, kotak dialog) keempat panah berjalan
   menurut urutan isian: ←/↑ sebelumnya, →/↓ berikutnya. Isi kotak
   tujuan tersorot, jadi langsung bisa ditimpa.

   Hanya kotak yang bisa diisi (bisaDiisi, fokus.js): yang tersembunyi,
   terkunci (Subtotal, CBM), atau dinonaktifkan dilewati. Panah dengan
   Ctrl / Shift / Alt tetap milik peramban (memilih teks dst.).
================================================================== */

let modePanah = false;

const KOTAK_PANAH = "input, select, textarea";

function isianPanah(akar) {
  return [...akar.querySelectorAll(KOTAK_PANAH)].filter((el) => !el.matches('[type="checkbox"], [type="radio"], [type="file"], [type="hidden"]') && bisaDiisi(el));
}

// Kunci kolom sebuah kotak di barisnya
function kolomPanah(el) {
  const d = el.dataset || {};
  if (d.f) return "f:" + d.f;
  if (d.flF) return "fl:" + d.flF;
  if (d.fac) return "fac:" + d.fac + ":" + (d.skidx || "");
  if (el.name) return "n:" + el.name;
  const td = el.closest("td, th");
  return td ? "i:" + td.cellIndex : "";
}

/* Kotak tujuan satu panah dari `el`, atau null (diam di tempat). */
function tujuanPanah(el, arah) {
  const tr = el.closest("tr");
  const tbody = tr && tr.parentElement;
  if (tr && tbody && tbody.closest("table")) {
    if (arah === "kiri" || arah === "kanan") {
      const baris = isianPanah(tr);
      const i = baris.indexOf(el);
      return i < 0 ? null : baris[i + (arah === "kanan" ? 1 : -1)] || null;
    }
    const kunci = kolomPanah(el);
    const semua = [...tbody.children].filter((x) => x.tagName === "TR");
    const langkah = arah === "bawah" ? 1 : -1;
    for (let i = semua.indexOf(tr) + langkah; i >= 0 && i < semua.length; i += langkah) {
      const kandidat = isianPanah(semua[i]).find((x) => kolomPanah(x) === kunci);
      if (kandidat) return kandidat;
    }
    return null;
  }
  const wadah = el.closest(".modal.show, .dialog-lapis:not([hidden]), form, [data-tabpane], main") || document.body;
  const daftar = isianPanah(wadah);
  const i = daftar.indexOf(el);
  if (i < 0) return null;
  return daftar[i + (arah === "kanan" || arah === "bawah" ? 1 : -1)] || null;
}

function setelModePanah(nyala) {
  modePanah = !!nyala;
  document.body.classList.toggle("mode-panah", modePanah);
  showToast(
    modePanah
      ? tt("Mode Navigasi Panah AKTIF — ← → ↑ ↓ pindah antarkotak isian. Tekan Ctrl+` lagi untuk mematikan.", "Arrow Navigation Mode ON — ← → ↑ ↓ move between fields. Press Ctrl+` again to turn it off.")
      : tt("Mode Navigasi Panah NONAKTIF — tombol panah kembali menggeser kursor teks.", "Arrow Navigation Mode OFF — the arrow keys move the text cursor again."),
    modePanah ? "info" : "success",
    { judul: modePanah ? tt("Navigasi Panah Aktif", "Arrow Navigation On") : tt("Navigasi Panah Nonaktif", "Arrow Navigation Off") },
  );
}

const ARAH_PANAH = { ArrowLeft: "kiri", ArrowRight: "kanan", ArrowUp: "atas", ArrowDown: "bawah" };

document.addEventListener(
  "keydown",
  (e) => {
    if (e.isComposing) return;
    // Ctrl+` (bukan ⌘+` -- itu pindah jendela di Mac)
    if (e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && (e.code === "Backquote" || e.key === "`")) {
      e.preventDefault();
      setelModePanah(!modePanah);
      return;
    }
    if (!modePanah || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const arah = ARAH_PANAH[e.key];
    const el = e.target;
    if (!arah || !el || !el.matches || !el.matches(KOTAK_PANAH)) return;
    const tujuan = tujuanPanah(el, arah);
    // Tidak ada tujuan (ujung tabel): panah tetap dicegah supaya isian tidak berubah tanpa sengaja (pilihan <select>)
    e.preventDefault();
    e.stopPropagation();
    if (!tujuan) return;
    tujuan.focus({ preventScroll: false });
    if (typeof tujuan.select === "function" && tujuan.tagName !== "SELECT") {
      try {
        tujuan.select();
      } catch (err) {
        /* kotak tanpa seleksi */
      }
    }
  },
  true,
);
