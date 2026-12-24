"use strict";

/* ==================================================================
   JARAK DI KANAN DAFTAR PILIHAN (23 Des 2026, permintaan pengguna)

   Daftar <select> digambar peramban selebar teks terpanjangnya, jadi
   hurufnya menempel di tepi kanan; padding CSS pada <option> tidak
   dipakai di sana. Tepat sebelum daftarnya terbuka, LABEL tiap pilihan
   diberi spasi tetap di belakangnya; teks & nilainya tidak disentuh, dan
   labelnya dilepas lagi begitu pilihannya diganti atau ditinggalkan.
   Lebar kotaknya dikunci selama itu: kotak yang selebar isinya (status di
   papan) tidak ikut melebar saat dibuka.
   Layar sentuh memakai daftar bawaan ponsel yang sudah berjarak.
   ================================================================== */

const JARAK_PILIHAN = "\u00a0".repeat(4);
let pilihanBerjarak = null; // { el, lebar: style.width semula, opsi }

function lepasJarakPilihan() {
  if (!pilihanBerjarak) return;
  pilihanBerjarak.opsi.forEach((o) => o.removeAttribute("label"));
  pilihanBerjarak.el.style.width = pilihanBerjarak.lebar;
  pilihanBerjarak = null;
}
function beriJarakPilihan(el) {
  lepasJarakPilihan();
  if (!el || el.tagName !== "SELECT" || el.disabled || el.multiple || el.size > 1) return;
  pilihanBerjarak = { el, lebar: el.style.width, opsi: [...el.options].filter((o) => !o.hasAttribute("label")) };
  el.style.width = `${el.offsetWidth}px`;
  pilihanBerjarak.opsi.forEach((o) => (o.label = o.text + JARAK_PILIHAN));
}

document.addEventListener("pointerdown", (e) => beriJarakPilihan(e.pointerType === "touch" ? null : e.target), true);
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "SELECT" && [" ", "Enter", "ArrowDown", "ArrowUp", "F4"].includes(e.key)) beriJarakPilihan(e.target);
}, true);
["change", "focusout"].forEach((jenis) => document.addEventListener(jenis, lepasJarakPilihan, true));
