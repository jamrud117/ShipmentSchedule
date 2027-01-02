/* ==================================================================
   JEMBATAN HOST TO HOST CEISA 4.0 -- Supabase Edge Function "ceisa"

   Aplikasinya berjalan di peramban (GitHub Pages), jadi kata sandi portal
   Beacukai dan API key tidak boleh ada di sana. Fungsi kecil inilah yang
   memegangnya: aplikasi -> fungsi ini -> Open API CEISA 4.0.

   MEMASANG (sekali saja, di dasbor Supabase)
     1. Edge Functions > Deploy a new function > Via Editor
     2. Nama fungsinya: ceisa. Ganti seluruh isinya dengan berkas ini, lalu Deploy.
     3. Edge Functions > Secrets, isi SENDIRI (jangan dikirim ke siapa pun):
          CEISA_USERNAME     username portal Beacukai
          CEISA_PASSWORD     kata sandinya
          CEISA_API_KEY      API key dari portal Beacukai
          CEISA_LINGKUNGAN   uji (bawaan) atau produksi
          APLIKASI_ASAL      alamat aplikasi, mis. https://nama.github.io (boleh kosong)
     4. Di aplikasi: Kawasan Berikat > Koneksi CEISA > Uji Sambungan
     Dijawab 401: matikan Verify JWT di pengaturan fungsi ini. Akunnya tetap
     diperiksa di sini (periksaPemanggil).

   YANG DIJAGA DI SINI
     - hanya akun Exim yang sedang masuk (diperiksa ke Supabase setiap kali);
     - dokumen final hanya terkirim bila statusnya masih Draft / Ditolak dan
       nomor ajunya sama dengan dokumen yang tersimpan;
     - lingkungan uji / produksi ditentukan di Secrets, tidak dari aplikasi;
     - setiap pengiriman dicatat di kb_log.

   Alamat & bentuk kirimannya mengikuti penjelasan umum Open API CEISA 4.0.
   CEISA bisa mengubahnya: coba dulu di lingkungan uji, dan sesuaikan JALUR
   di bawah bila petunjuk resminya berbeda.
================================================================== */
const HOST: Record<string, string> = {
  uji: "https://apisdev-gw.beacukai.go.id",
  produksi: "https://apis-gw.beacukai.go.id",
};
const JALUR = {
  masuk: "/nle-oauth/v1/user/login",
  dokumen: "/openapi/document",
  status: "/openapi/status/",
};
const KEPALA_API_KEY = "Beacukai-Api-Key";
const BATAS_MS = 60_000;

const env = (nama: string) => (Deno.env.get(nama) || "").trim();
const lingkungan = () => (env("CEISA_LINGKUNGAN").toLowerCase() === "produksi" ? "produksi" : "uji");

// Kalimat untuk pengguna: [Indonesia, Inggris], atau jawaban CEISA apa adanya
type Kalimat = string | [string, string];
class Tolak extends Error {
  status: number;
  kalimat: Kalimat;
  rincian: unknown;
  constructor(status: number, kalimat: Kalimat, rincian?: unknown) {
    super(typeof kalimat === "string" ? kalimat : kalimat[0]);
    this.status = status;
    this.kalimat = kalimat;
    this.rincian = rincian;
  }
}
// Alamat aplikasi boleh ditulis lengkap dengan foldernya: yang dicocokkan peramban hanya asalnya
function asalAplikasi() {
  try {
    return new URL(env("APLIKASI_ASAL")).origin;
  } catch {
    return "*";
  }
}

/* ---------- Supabase: siapa pemanggilnya, dokumennya, lognya ---------- */

// Kunci baru berbentuk JSON {"default": "..."}; kunci lama satu teks
function kunciSupabase(baru: string, lama: string) {
  try {
    const isi = JSON.parse(env(baru) || "{}");
    if (isi.default) return String(isi.default);
  } catch {
    /* bukan JSON: pakai kunci lama */
  }
  return env(lama);
}
async function supabase(jalur: string, token: string, apikey: string, opsi: RequestInit = {}) {
  const r = await fetch(env("SUPABASE_URL") + jalur, {
    ...opsi,
    headers: { apikey, ...(token ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": "application/json", ...(opsi.headers || {}) },
  });
  const teks = await r.text();
  if (r.status === 401) throw new Tolak(401, ["Sesi aplikasi berakhir. Masuk lagi.", "Your app session has ended. Sign in again."]);
  if (!r.ok) throw new Tolak(502, ["Database Supabase menolak permintaannya.", "The Supabase database rejected the request."], teks.slice(0, 300));
  return teks ? JSON.parse(teks) : null;
}
async function periksaPemanggil(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const apikey = req.headers.get("apikey") || kunciSupabase("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
  if (!token) throw new Tolak(401, ["Masuk dulu ke aplikasinya.", "Sign in to the app first."]);
  const akun = await supabase("/auth/v1/user", token, apikey);
  const profil = await supabase(`/rest/v1/profiles?id=eq.${encodeURIComponent(akun.id)}&select=role,full_name,username`, token, apikey);
  if (!profil || !profil[0] || profil[0].role !== "exim") throw new Tolak(403, ["Hanya role Exim yang boleh berhubungan dengan CEISA.", "Only the Exim role may use the CEISA connection."]);
  return { token, apikey, id: akun.id as string, nama: String(profil[0].full_name || profil[0].username || "") };
}
async function catat(siapa: { id: string; nama: string }, nomorAju: string, ubahan: unknown) {
  const kunci = kunciSupabase("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  if (!kunci) return;
  const lama = !kunci.startsWith("sb_"); // kunci lama adalah JWT dan ikut di Authorization
  try {
    await supabase("/rest/v1/kb_log", lama ? kunci : "", kunci, {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ tabel: "kb_dokumen", kunci: nomorAju, aksi: "kirim", ubahan, oleh: siapa.id, nama: siapa.nama }),
    });
  } catch (e) {
    console.error("Log tidak tercatat:", e); // pengirimannya sendiri sudah terjadi
  }
}

/* ---------- CEISA ---------- */

let sesi: { token: string; habis: number } | null = null;
async function masukCeisa(paksa = false) {
  if (!paksa && sesi && sesi.habis > Date.now()) return sesi.token;
  const kurang = ["CEISA_USERNAME", "CEISA_PASSWORD", "CEISA_API_KEY"].filter((k) => !env(k));
  if (kurang.length) throw new Tolak(409, [`Belum diisi di Supabase > Edge Functions > Secrets: ${kurang.join(", ")}.`, `Not filled in under Supabase > Edge Functions > Secrets: ${kurang.join(", ")}.`]);
  const j = await panggilCeisa(JALUR.masuk, { method: "POST", body: JSON.stringify({ username: env("CEISA_USERNAME"), password: env("CEISA_PASSWORD") }) }, "");
  const token = j.isi && ((j.isi.item && j.isi.item.access_token) || j.isi.access_token);
  if (!j.ok || !token) throw new Tolak(401, ["CEISA menolak username, kata sandi, atau API key-nya.", "CEISA rejected the username, password or API key."], j.isi);
  // Token CEISA berumur pendek (±5 menit): dipakai paling lama 4 menit
  sesi = { token, habis: Date.now() + 4 * 60_000 };
  return token as string;
}
async function panggilCeisa(jalur: string, opsi: RequestInit, token: string) {
  let r: Response;
  try {
    r = await fetch(HOST[lingkungan()] + jalur, {
      ...opsi,
      headers: { "Content-Type": "application/json", Accept: "application/json", [KEPALA_API_KEY]: env("CEISA_API_KEY"), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(BATAS_MS),
    });
  } catch (e) {
    throw new Tolak(504, ["CEISA tidak menjawab. Coba lagi beberapa menit lagi.", "CEISA did not answer. Try again in a few minutes."], String(e));
  }
  const teks = await r.text();
  let isi;
  try {
    isi = JSON.parse(teks);
  } catch {
    isi = { message: teks.slice(0, 500) };
  }
  return { ok: r.ok, status: r.status, isi };
}
// Token yang kedaluwarsa di tengah jalan: masuk ulang sekali
async function ceisa(jalur: string, opsi: RequestInit = {}) {
  let j = await panggilCeisa(jalur, opsi, await masukCeisa());
  if (j.status === 401) j = await panggilCeisa(jalur, opsi, await masukCeisa(true));
  return j;
}
const AJU = /^\d{6}[A-Z0-9]{6}\d{14}$/;
const AJU_SALAH: Kalimat = ["Nomor aju harus 26 karakter.", "The AJU number must be 26 characters."];

/* ---------- permintaan dari aplikasi ---------- */

type Siapa = Awaited<ReturnType<typeof periksaPemanggil>>;
const AKSI: Record<string, (isi: Record<string, any>, siapa: Siapa) => Promise<unknown>> = {
  // Sambungan, username, kata sandi & API key diperiksa tanpa mengirim dokumen apa pun
  async uji() {
    await masukCeisa(true);
    return { lingkungan: lingkungan() };
  },

  async kirim({ dokumen_id, muatan, final }, siapa) {
    const nomorAju = String((muatan || {}).nomorAju || "");
    if (!AJU.test(nomorAju)) throw new Tolak(422, AJU_SALAH);
    const baris = await supabase(`/rest/v1/kb_dokumen?id=eq.${encodeURIComponent(String(dokumen_id))}&select=id,nomor_aju,status,jenis`, siapa.token, siapa.apikey);
    const dok = baris && baris[0];
    if (!dok || dok.nomor_aju !== nomorAju || String(Number(muatan.kodeDokumen)) !== String(Number(dok.jenis))) throw new Tolak(409, ["Dokumen ini belum tersimpan, atau nomor ajunya sudah diganti. Simpan dulu, lalu kirim.", "This document is not saved yet, or its AJU number has changed. Save it first, then send it."]);
    if (!["draft", "ditolak"].includes(dok.status)) throw new Tolak(409, ["Dokumen ini sudah pernah dikirim.", "This document has already been sent."]);
    const j = await ceisa(`${JALUR.dokumen}?isFinal=${final ? "true" : "false"}`, { method: "POST", body: JSON.stringify(muatan) });
    const diterima = j.ok && !/^(error|gagal|failed)/i.test(String(j.isi.status || ""));
    await catat(siapa, nomorAju, { lingkungan: lingkungan(), final: !!final, diterima, pesan: String(j.isi.message || j.isi.status || "").slice(0, 300) });
    if (!diterima) throw new Tolak(422, j.isi.message ? String(j.isi.message) : ["CEISA menolak dokumennya.", "CEISA rejected the document."], j.isi);
    const sesudah = { id_header: j.isi.idHeader || null, respon: { kirim: j.isi, lingkungan: lingkungan() }, ...(final ? { status: "terkirim" } : {}) };
    try {
      await supabase(`/rest/v1/kb_dokumen?id=eq.${dok.id}`, siapa.token, siapa.apikey, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(sesudah) });
    } catch (e) {
      throw new Tolak(502, ["Dokumennya sudah diterima CEISA, tapi statusnya belum tersimpan di aplikasi. Jangan dikirim lagi, tekan Catat Status.", "CEISA accepted the document, but its status was not saved in the app. Do not send it again; press Record Status."], String(e));
    }
    return { lingkungan: lingkungan(), jawaban: j.isi };
  },

  async status({ nomor_aju }) {
    if (!AJU.test(String(nomor_aju || ""))) throw new Tolak(422, AJU_SALAH);
    const j = await ceisa(JALUR.status + nomor_aju);
    if (!j.ok) throw new Tolak(j.status === 404 ? 404 : 502, j.isi.message ? String(j.isi.message) : ["Statusnya belum ada di CEISA.", "CEISA has no status for it yet."], j.isi);
    return { lingkungan: lingkungan(), jawaban: j.isi };
  },
};

Deno.serve(async (req: Request) => {
  const kepala: Record<string, string> = {
    "Access-Control-Allow-Origin": asalAplikasi(),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  const jawab = (status: number, isi: unknown) => new Response(JSON.stringify(isi), { status, headers: { ...kepala, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: kepala });
  const isi = (await req.json().catch(() => null)) || {};
  const teks = (k: Kalimat) => (typeof k === "string" ? k : k[isi.bahasa === "en" ? 1 : 0]);
  try {
    const siapa = await periksaPemanggil(req);
    const aksi = Object.hasOwn(AKSI, isi.aksi) ? AKSI[isi.aksi] : null;
    if (!aksi) throw new Tolak(400, ["Permintaan tidak dikenal.", "Unknown request."]);
    return jawab(200, { ok: true, ...((await aksi(isi, siapa)) as object) });
  } catch (e) {
    /* 200 dengan ok:false untuk tolakan yang sudah dikenal: supabase-js
       menelan isi jawaban berstatus galat, padahal pesannya yang dibutuhkan */
    if (e instanceof Tolak) return jawab(200, { ok: false, status: e.status, pesan: teks(e.kalimat), rincian: e.rincian, lingkungan: lingkungan() });
    console.error(e);
    return jawab(200, { ok: false, status: 500, pesan: teks(["Jembatan CEISA mengalami galat. Lihat lognya di Supabase > Edge Functions > ceisa > Logs.", "The CEISA bridge hit an error. See its log in Supabase > Edge Functions > ceisa > Logs."]) });
  }
});
