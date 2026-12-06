"use strict";

/* ==================================================================
   RIWAYAT PERUBAHAN JADWAL -- isi lipatan "Riwayat Perubahan" di panel
   detail (kerangkanya riwayatJadwalKerangka, views/detail-view.js).

   Catatannya ditulis DATABASE (pemicu di migration-riwayat-jadwal.sql),
   bukan aplikasi: setiap tambah / ubah jadwal -- dari form, kartu, Bulk
   Import, atau langsung di database -- tercatat dengan siapa, kapan,
   dan isian apa dari nilai berapa ke berapa. Di sini hanya dibaca
   (RLS: semua peran aktif membaca, tidak ada yang bisa menulis).

   Tabelnya belum ada (migrasi belum dijalankan): EXIM diberi tahu nama
   berkasnya, peran lain cukup "belum diaktifkan".
================================================================== */

const RIWAYAT_BATAS = 40;
const BERKAS_MIGRASI_RIWAYAT = "migration-riwayat-jadwal.sql";

const riwayatTabelBelumAda = (e) =>
  !!e &&
  (e.code === "42P01" ||
    e.code === "PGRST205" ||
    (/riwayat_jadwal/.test(e.message || "") && /does not exist|could not find the table/i.test(e.message || "")));

async function isiRiwayatJadwal(el) {
  const isi = el && el.querySelector(".dv-riwayat-isi");
  if (!isi) return;
  const id = el.dataset.riwayatId;
  let hasil;
  try {
    hasil = await supabaseClient
      .from("riwayat_jadwal")
      .select("id,pada,oleh_nama,aksi,ubahan")
      .eq("shipment_id", String(id))
      .order("pada", { ascending: false })
      .limit(RIWAYAT_BATAS);
  } catch (e) {
    hasil = { data: null, error: e };
  }
  // Panel sudah pindah ke jadwal lain / ditutup selagi menunggu
  if (!el.isConnected || el.dataset.riwayatId !== String(id)) return;
  const { data, error } = hasil || {};
  if (error) {
    console.warn("Riwayat jadwal:", error);
    isi.innerHTML = `<div class="form-text-note">${escapeHtml(
      riwayatTabelBelumAda(error)
        ? typeof canEdit === "function" && canEdit()
          ? tt(`Riwayat belum aktif: jalankan ${BERKAS_MIGRASI_RIWAYAT} di Supabase (SQL Editor) sekali. Perubahan sesudahnya tercatat di sini.`,
              `History is not enabled yet: run ${BERKAS_MIGRASI_RIWAYAT} in Supabase (SQL Editor) once. Changes after that are listed here.`)
          : tt("Riwayat perubahan belum diaktifkan.", "Change history is not enabled yet.")
        : tt("Riwayat tidak bisa dimuat (koneksi terputus?).", "The history could not be loaded (connection lost?)."),
    )}</div>`;
    return;
  }
  const s = typeof kirimanDenganId === "function" ? kirimanDenganId(id) : null;
  isi.innerHTML = riwayatDaftarHtml(data || [], (s && s.mode) || activeMode);
}

/* Isi daftar A dikurangi isi daftar B (per kemunculan): "MOLD A · 2" yang
   berubah jadi "MOLD A · 3" tampil sebagai satu dibuang + satu ditambah. */
function riwayatSelisih(a, b) {
  const sisa = new Map();
  (b || []).forEach((x) => sisa.set(x, (sisa.get(x) || 0) + 1));
  return (a || []).filter((x) => {
    const n = sisa.get(x) || 0;
    if (!n) return true;
    sisa.set(x, n - 1);
    return false;
  });
}

function riwayatDaftarUbahHtml(judul, lama, baru) {
  const buang = riwayatSelisih(lama, baru);
  const tambah = riwayatSelisih(baru, lama);
  const potong = (arr, tanda, kelas) => {
    const tampil = arr.slice(0, 3).map((x) => `<span class="${kelas}" data-tanpa-judul>${tanda} ${escapeHtml(x)}</span> `);
    if (arr.length > 3) tampil.push(`<span class="rw-ket">${escapeHtml(tt(`+${arr.length - 3} lainnya`, `+${arr.length - 3} more`))}</span> `);
    return tampil.join("");
  };
  let isi;
  if (lama && baru && !buang.length && !tambah.length) {
    isi = `<span class="rw-ket">${escapeHtml(tt("urutan / isian lain diubah", "order / other fields changed"))}</span>`;
  } else {
    isi = potong(buang, "−", "rw-lama") + potong(tambah, "+", "rw-baru");
    if (lama && baru) isi += `<span class="rw-ket">${escapeHtml(tt(`${lama.length} → ${baru.length} baris`, `${lama.length} → ${baru.length} rows`))}</span>`;
  }
  return `<li><span class="rw-label">${escapeHtml(judul)}</span> <span class="rw-daftar">${isi}</span></li>`;
}

function riwayatUbahanHtml(ubahan, mode) {
  const u = ubahan || {};
  const baris = [];
  Object.keys(u)
    .filter((k) => !/^(barang|transit)_(lama|baru)$/.test(k) && k !== "_salinan" && k !== "mode")
    .sort((a, b) => labelKolomJadwal(a, mode).localeCompare(labelKolomJadwal(b, mode)))
    .forEach((k) => {
      const v = u[k];
      const label = escapeHtml(labelKolomJadwal(k, mode));
      if (!Array.isArray(v)) {
        baris.push(`<li><span class="rw-label">${label}</span> <span class="rw-ket">${escapeHtml(tt("diubah", "changed"))}</span></li>`);
        return;
      }
      baris.push(
        `<li><span class="rw-label">${label}</span> <span class="rw-lama" data-tanpa-judul>${escapeHtml(nilaiKolomTampil(k, v[0]))}</span> <span class="rw-panah" aria-hidden="true">→</span><span class="visually-hidden">${escapeHtml(tt("menjadi", "to"))}</span> <span class="rw-baru" data-tanpa-judul>${escapeHtml(nilaiKolomTampil(k, v[1]))}</span></li>`,
      );
    });
  if (u.barang_lama || u.barang_baru) baris.push(riwayatDaftarUbahHtml(labelKolomJadwal("items", mode), u.barang_lama, u.barang_baru));
  if (u.transit_lama || u.transit_baru) baris.push(riwayatDaftarUbahHtml(labelKolomJadwal("routeStops", mode), u.transit_lama, u.transit_baru));
  return baris.length ? `<ul class="rw-ubahan">${baris.join("")}</ul>` : "";
}

function riwayatDaftarHtml(rows, mode) {
  if (!rows.length) {
    return `<div class="form-text-note">${escapeHtml(tt("Belum ada perubahan yang tercatat sejak riwayat diaktifkan.", "No changes recorded since the history was enabled."))}</div>`;
  }
  const AKSI = { tambah: tt("Membuat jadwal", "Created the schedule"), ubah: tt("Mengubah", "Changed"), hapus: tt("Menghapus jadwal", "Deleted the schedule") };
  const item = rows
    .map((r) => {
      const siapa = String(r.oleh_nama || "").trim() || tt("Sistem / database", "System / database");
      return `<li class="rw-item">
        <div class="rw-kepala"><b data-tanpa-judul>${escapeHtml(siapa)}</b> <span class="rw-aksi">${escapeHtml(AKSI[r.aksi] || r.aksi)}</span> <time datetime="${escapeAttr(String(r.pada || ""))}">${escapeHtml(fmtWaktuJadwal(r.pada))}</time></div>
        ${r.aksi === "ubah" ? riwayatUbahanHtml(r.ubahan, mode) : ""}
      </li>`;
    })
    .join("");
  const lebih = rows.length >= RIWAYAT_BATAS
    ? `<div class="form-text-note">${escapeHtml(tt(`${RIWAYAT_BATAS} perubahan terakhir.`, `Last ${RIWAYAT_BATAS} changes.`))}</div>`
    : "";
  return `<ol class="rw-daftar-utama">${item}</ol>${lebih}`;
}
