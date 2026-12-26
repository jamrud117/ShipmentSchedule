/* ==================================================================
   INTI HITUNGAN PEMBACA TULISAN TANGAN (WebAssembly SIMD)

   Sumber dari TT_INTI di js/import/tulis-tangan.js -- berkas ini tidak
   dimuat peramban. Isinya satu lapis jaringan: konvolusi, ditambah sisa
   (x) bila diminta, lalu nilai negatif dijadikan 0. Fungsi yang sama
   dalam JavaScript: ttKonvJs (dipakai bila WebAssembly tidak tersedia).

   Membangun ulang (Zig sebagai penyusun C):
     zig cc -target wasm32-freestanding -O3 -msimd128 -nostdlib
       -Wl,--no-entry -Wl,--strip-all -o inti.wasm tulis-tangan-inti.c
     base64 -w0 inti.wasm
================================================================== */
#include <wasm_simd128.h>

/* x [masuk][h][w] -> y [keluar][lipat ? 1 : h][w]. Inti ti x li; tepi = 0.
   lipat: inti setinggi gambarnya (ti = h), hasilnya satu baris.
   bantal: penyangga [masuk][h][w + li + 15], salinan x berbantalan supaya
   tidak ada pemeriksaan tepi di bagian terdalam. */
__attribute__((export_name("konv")))
void konv(const float *x, float *y, const float *bobot, const float *bias, int masuk, int keluar, int h, int w, int ti, int li, int lipat, int sisa, int positif, float *bantal) {
  const int rt = ti >> 1, rl = li >> 1, langkah = w + li + 15, hasil = lipat ? 1 : h;
  for (int c = 0; c < masuk; c++) {
    for (int r = 0; r < h; r++) {
      float *b = bantal + (c * h + r) * langkah;
      const float *a = x + (c * h + r) * w;
      for (int q = 0; q < rl; q++) b[q] = 0;
      for (int q = 0; q < w; q++) b[rl + q] = a[q];
      for (int q = rl + w; q < langkah; q++) b[q] = 0;
    }
  }
  const v128_t nol = wasm_f32x4_splat(0);
  for (int k = 0; k < keluar; k++) {
    for (int r = 0; r < hasil; r++) {
      float *o = y + (k * hasil + r) * w;
      for (int q = 0; q < w; q += 16) {
        v128_t s0 = wasm_f32x4_splat(bias[k]), s1 = s0, s2 = s0, s3 = s0;
        for (int c = 0; c < masuk; c++) {
          for (int i = 0; i < ti; i++) {
            const int rr = lipat ? i : r + i - rt;
            if (rr < 0 || rr >= h) continue;
            const float *b = bantal + (c * h + rr) * langkah + q, *f = bobot + ((k * masuk + c) * ti + i) * li;
            for (int j = 0; j < li; j++) {
              const v128_t g = wasm_f32x4_splat(f[j]);
              s0 = wasm_f32x4_add(s0, wasm_f32x4_mul(g, wasm_v128_load(b + j)));
              s1 = wasm_f32x4_add(s1, wasm_f32x4_mul(g, wasm_v128_load(b + j + 4)));
              s2 = wasm_f32x4_add(s2, wasm_f32x4_mul(g, wasm_v128_load(b + j + 8)));
              s3 = wasm_f32x4_add(s3, wasm_f32x4_mul(g, wasm_v128_load(b + j + 12)));
            }
          }
        }
        if (sisa) {
          const float *b = bantal + (k * h + r) * langkah + q + rl;
          s0 = wasm_f32x4_add(s0, wasm_v128_load(b));
          s1 = wasm_f32x4_add(s1, wasm_v128_load(b + 4));
          s2 = wasm_f32x4_add(s2, wasm_v128_load(b + 8));
          s3 = wasm_f32x4_add(s3, wasm_v128_load(b + 12));
        }
        if (positif) {
          s0 = wasm_f32x4_pmax(nol, s0);
          s1 = wasm_f32x4_pmax(nol, s1);
          s2 = wasm_f32x4_pmax(nol, s2);
          s3 = wasm_f32x4_pmax(nol, s3);
        }
        float t[16];
        wasm_v128_store(t, s0);
        wasm_v128_store(t + 4, s1);
        wasm_v128_store(t + 8, s2);
        wasm_v128_store(t + 12, s3);
        for (int z = 0; z < 16 && q + z < w; z++) o[q + z] = t[z];
      }
    }
  }
}
