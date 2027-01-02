"use strict";

/* ------------------------------------------------------------------
   NO. KENDARAAN JADWAL DARI SURAT JALANNYA (2 Jan 2027)

   Jadwal Export & Local Sale yang No. Kendaraan-nya belum diisi memakai
   nomor mobil di surat jalan yang ditautkan ke jadwal itu: nomornya saja
   tanpa sopir, beberapa mobil = "B 1234 XXX, B 3124 KJL". Beberapa surat
   jalan untuk satu jadwal: semua mobilnya, urut terbit. Surat jalan Retur
   tidak dihitung -- itu mobil yang membawa barangnya kembali.

   TIDAK DISALIN ke jadwalnya: surat jalan yang diubah langsung ikut, dan
   begitu kotaknya diisi sendiri, isian itulah yang dipakai. Semua tampilan
   membacanya lewat nopolJadwal(s), bukan s.vehicleNo.

   Dimuat di latar sesudah papan tergambar (loadShipments), dan dibaca
   ulang tiap surat jalan terbit, diubah, atau dihapus (docnum-view.js).
------------------------------------------------------------------ */

/* Nomor mobil di sebuah isian, boleh beberapa ("B 9123 KXT / E 8812 AB"):
   [{ kunci, teks }]. Spasi, titik & tanda hubung tidak membedakan. */
function nopolDari(isian) {
  const teks = String(isian == null ? "" : isian).toUpperCase().replace(/\([^)]*\)/g, " ");
  const plat = [...teks.matchAll(/\b([A-Z]{1,2})[\s.-]*(\d{1,4})[\s.-]*([A-Z]{1,3})\b/g)].map((m) => m.slice(1, 4).join(" "));
  // Bukan bentuk plat biasa: dipisah tanda bacanya
  const daftar = plat.length ? plat : teks.split(/[/,;|&+\r\n]+/).map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => /\d/.test(x) && kunciAlnum(x).length >= 4);
  return [...new Map(daftar.map((x) => [kunciAlnum(x), { kunci: kunciAlnum(x), teks: x }])).values()];
}

let nopolSj = new Map(); // id jadwal -> nomor mobil di surat jalannya, "B 1234 XXX, B 3124 KJL"
const nopolDariSj = (s) => (hasMeaningfulValue(s.vehicleNo) ? "" : nopolSj.get(String(s.id)) || "");
const nopolJadwal = (s) => nopolDariSj(s) || s.vehicleNo || "";

let nopolPermintaan = 0;
async function nopolMuat() {
  const ke = ++nopolPermintaan;
  const { data: baris, error } = await ambilSemuaBaris((opsi) =>
    supabaseClient
      .from("document_numbers")
      .select("jadwal:payload->>shipmentId, jenis:payload->>doKind, mobil:payload->>vehicle, lain:payload->vehicleExtra", opsi)
      .like("doc_type", "do%")
      .not("payload->>shipmentId", "is", null)
      .order("created_at")
      .order("id"),
  );
  if (ke !== nopolPermintaan) return; // sudah ada permintaan yang lebih baru
  if (error) return console.warn("Nomor mobil di surat jalan tidak terbaca:", error.message || error);

  const per = new Map();
  baris.forEach((b) => {
    if (b.jenis === "Retur") return;
    const mobil = per.get(b.jadwal) || new Map();
    [].concat(b.mobil || [], b.lain || []).flatMap(nopolDari).forEach((x) => mobil.set(x.kunci, x.teks));
    if (mobil.size) per.set(b.jadwal, mobil);
  });
  const lama = nopolSj;
  nopolSj = new Map([...per].map(([id, mobil]) => [id, [...mobil.values()].join(", ")]));

  const kena = semuaKiriman().filter((s) => !hasMeaningfulValue(s.vehicleNo) && nopolSj.get(String(s.id)) !== lama.get(String(s.id)));
  if (!kena.length) return;
  const diForm = kena.find((s) => String(s.id) === String(rtIdFormJadwal()));
  if (diForm) nopolIsiForm(diForm);
  rtSegarkanTampilanJadwal(new Set(kena.filter((s) => s !== diForm).map((s) => String(s.id))));
}

/* ---------- form jadwal ---------- */

/* Kotak yang belum diisi menampilkan nomor mobil surat jalannya, dengan
   keterangannya (data-dari-sj = isian mesin itu). Yang masih sama persis
   dengannya tidak ikut disimpan ke jadwalnya (nopolForm). */
function nopolIsiForm(s) {
  const el = $("#fVehicleNo");
  const mesin = s ? nopolDariSj(s) : "";
  if (el.value.trim() === (el.dataset.dariSj || "")) el.value = mesin;
  el.dataset.dariSj = mesin;
  nopolKetForm();
}
const nopolMasihMesin = (el) => !!el.dataset.dariSj && el.value.trim() === el.dataset.dariSj;
const nopolKetForm = () => ($("#fVehicleNoKet").hidden = !nopolMasihMesin($("#fVehicleNo")));
const nopolForm = () => (nopolMasihMesin($("#fVehicleNo")) ? "" : $("#fVehicleNo").value.trim());
document.getElementById("fVehicleNo").addEventListener("input", nopolKetForm);
