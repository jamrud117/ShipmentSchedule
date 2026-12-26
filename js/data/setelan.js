"use strict";

/* PENGATURAN BERSAMA: tabel report_settings (kunci -> value JSON), dibaca
   semua peran & ditulis EXIM (RLS). Satu pintu untuk semua modul yang
   menyimpan pengaturannya di sana.

   setelanBaca(kunci) -> value, atau null bila belum pernah disimpan.
   Kunci yang diminta berdekatan (halaman Nomor Dokumen memuat ±10 pengaturan
   sekaligus) dikirim sebagai SATU permintaan. Galat dilempar ke pemanggilnya:
   dia yang tahu harus memakai bawaan atau memberi tahu pengguna. */
let setelanAntre = null; // { kunci: Set, janji: Promise<Map> } yang belum dikirim
function setelanBaca(kunci) {
  if (!setelanAntre) {
    const antre = { kunci: new Set() };
    setelanAntre = antre;
    antre.janji = new Promise((siap) => setTimeout(siap, 0)).then(async () => {
      setelanAntre = null;
      const { data: baris, error } = await supabaseClient.from("report_settings").select("key, value").in("key", [...antre.kunci]);
      if (error) throw error;
      return new Map((baris || []).map((b) => [b.key, b.value]));
    });
  }
  setelanAntre.kunci.add(kunci);
  return setelanAntre.janji.then((peta) => (peta.has(kunci) ? peta.get(kunci) : null));
}
async function setelanSimpan(kunci, value) {
  const { error } = await supabaseClient.from("report_settings").upsert({ key: kunci, value, updated_by: authState.user ? authState.user.id : null });
  if (error) throw error;
}
