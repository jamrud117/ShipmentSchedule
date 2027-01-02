"use strict";

/* ==================================================================
   MENU KARTU -- memilih jenis di kepala sebuah halaman: satu kartu per
   jenis (ikon, nama, keterangan), dikelompokkan. Dipakai Nomor Dokumen
   (#docNumTabs), Cek Dokumen (#cekMenu), Banding Quotation (#bqTabs) &
   Kawasan Berikat (#kbTabs), jadi semuanya selalu serupa. Modul tunda.

   Semua kartu sama lebar; kelompoknya turun baris utuh bila tempatnya
   sempit. Di ponsel hanya jenis yang dibuka yang tampak: menekannya membuka
   daftarnya. Pola tablist: satu perhentian Tab, tombol panah / Home / End
   berpindah jenis, Esc menutup daftarnya. Gayanya .menu-kartu
   (css/components.css).

   menuKartu(wadah, opsi) -> { gambar }. opsi:
     kelompok     { kunci: [id, en] }, berurutan
     butir        { kunci: { kelompok, ikon, nama: [id, en], ket: [id, en] } }, berurutan
     data         nama atribut kartunya: "cek-menu" -> data-cek-menu="<kunci>"
     label        [id, en] sebutan daftarnya untuk pembaca layar
     aktif()      kunci jenis yang sedang dibuka
     pilih(k)     membuka jenis itu (menggambar ulang menunya lewat gambar());
                  jenis lain yang DIKLIK = satu langkah: Kembali pulang ke
                  jenis sebelumnya (jejakLangkah, ui/jejak.js)
     alamat(k)    pengganti pilih(k) bila tiap jenis punya alamat sendiri:
                  router yang membuka halamannya & mencatat langkahnya
     boleh(k)     (pilihan) false = kartunya tidak ditampilkan (hak akses)
     tanda(k)     (pilihan) { kelas, teks } pengganti keterangannya, atau null
     panel(k)     (pilihan) id panel yang dibukanya
     sesudahKlik  (pilihan) dipanggil sesudah kartunya DIKLIK, menggantikan
                  fokus yang kembali ke kartunya
================================================================== */
function menuKartu(wadah, opsi) {
  const el = (akhiran) => document.getElementById(wadah.id + akhiran);
  const terbuka = () => wadah.classList.contains("is-terbuka");
  const buka = (ya) => {
    wadah.classList.toggle("is-terbuka", ya);
    el("Buka").setAttribute("aria-expanded", String(ya));
  };

  const isi = (k) => {
    const { ikon, nama, ket } = opsi.butir[k];
    const { kelas, teks } = (opsi.tanda && opsi.tanda(k)) || { kelas: "", teks: tt(...ket) };
    return `<span class="menu-kartu-ikon" aria-hidden="true"><i class="bi ${ikon}"></i></span><span class="menu-kartu-teks"><b>${escapeHtml(tt(...nama))}</b><small class="${kelas}">${escapeHtml(teks)}</small></span>`;
  };
  const kartu = (k, kini) =>
    `<button type="button" class="menu-kartu-butir${k === kini ? " active" : ""}" role="tab" id="${wadah.id}-${k}" data-${opsi.data}="${k}" aria-selected="${k === kini}"${opsi.panel ? ` aria-controls="${opsi.panel(k)}"` : ""} tabindex="${k === kini ? 0 : -1}">${isi(k)}</button>`;

  function gambar() {
    const kini = opsi.aktif();
    const boleh = Object.keys(opsi.butir).filter((k) => !opsi.boleh || opsi.boleh(k));
    const fokus = wadah.contains(document.activeElement) ? document.activeElement.id : "";
    wadah.innerHTML = `<button type="button" class="menu-kartu-buka" id="${wadah.id}Buka" aria-expanded="${terbuka()}" aria-controls="${wadah.id}Daftar">${isi(kini)}<i class="bi bi-chevron-down menu-kartu-panah" aria-hidden="true"></i></button>
      <div class="menu-kartu-daftar" id="${wadah.id}Daftar" role="tablist" aria-label="${escapeAttr(tt(...opsi.label))}">${Object.keys(opsi.kelompok)
        .map((g) => [g, boleh.filter((k) => opsi.butir[k].kelompok === g)])
        .filter(([, daftar]) => daftar.length)
        .map(
          ([g, daftar]) => `<div class="menu-kartu-grup" role="presentation" style="--n:${daftar.length}">
          <span class="menu-kartu-judul" aria-hidden="true">${escapeHtml(tt(...opsi.kelompok[g]))}</span>
          <div class="menu-kartu-isi" role="presentation">${daftar.map((k) => kartu(k, kini)).join("")}</div>
        </div>`,
        )
        .join("")}</div>`;
    if (fokus && document.getElementById(fokus)) document.getElementById(fokus).focus();
  }

  const kunci = (b) => b.getAttribute("data-" + opsi.data);
  const pilih = (k, diklik) => {
    // Di ponsel daftarnya tertutup lagi sesudah memilih: fokusnya ke tombol pembukanya
    const tujuan = terbuka() ? "Buka" : `-${k}`;
    buka(false);
    if (opsi.alamat) location.hash = opsi.alamat(k);
    else if (diklik && k !== opsi.aktif()) jejakLangkah(() => opsi.pilih(k));
    else opsi.pilih(k);
    if (diklik && opsi.sesudahKlik) opsi.sesudahKlik();
    else el(tujuan).focus();
  };
  wadah.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b === el("Buka")) buka(!terbuka());
    else pilih(kunci(b), true);
  });
  wadah.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && terbuka()) {
      buka(false);
      return void el("Buka").focus();
    }
    const arah = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if ((!arah && e.key !== "Home" && e.key !== "End") || !e.target.matches(".menu-kartu-butir")) return;
    e.preventDefault();
    const urut = [...wadah.querySelectorAll(".menu-kartu-butir")].map(kunci);
    const i = urut.indexOf(opsi.aktif());
    pilih(urut[e.key === "Home" ? 0 : e.key === "End" ? urut.length - 1 : (i + arah + urut.length) % urut.length]);
  });
  return { gambar };
}
