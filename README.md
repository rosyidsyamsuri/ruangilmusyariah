# Ruang Ilmu Syariah — tampilan publik

Tampilan situs (GitHub) + Cloudflare Worker. Data artikel dan jumlah dilihat **tetap di Google Sheet + Google Doc** lewat Apps Script. Admin tetap di Apps Script.

```
pembaca → Cloudflare Worker (src/worker.js)
   ├─ /, /<slug>     → tampilan di folder public/
   ├─ /api/*         → Apps Script (Api.gs), di-cache beberapa menit
   ├─ /admin         → dialihkan ke Apps Script (admin tidak berubah)
   └─ /sitemap.xml, /robots.txt
```

## Langkah 1 — Apps Script (artikel & jumlah dilihat tidak disentuh)

1. Di editor Apps Script, klik **+** di samping "File" → **Skrip**, beri nama `Api`, tempel isi `apps-script/Api.gs`.
2. Di `Kode.gs`, fungsi `doGet`, tambahkan SATU baris tepat setelah `const p = (e && e.parameter) || {};`:

   ```js
   if (p.action) return api_(p);
   ```
3. **Terapkan → Kelola deployment → ikon pensil → Versi: Versi baru → Terapkan.** (Jangan "Deployment baru", supaya alamat `/exec` tidak berubah.)
4. Uji di peramban: `ALAMAT_EXEC_UTAMA?action=list` harus menampilkan data JSON artikel.
5. Salin alamat `/exec` utama (yang dipakai situs sekarang, BUKAN alamat formulir pertanyaan).

## Langkah 2 — GitHub

1. Buat repositori baru `ruangilmusyariah` (Private boleh).
2. **Add file → Upload files**, seret SELURUH isi folder ini (`public`, `src`, `wrangler.jsonc`, dll.) → **Commit**.
3. Buka `wrangler.jsonc` di GitHub (ikon pensil), ganti nilai `GAS_URL` dengan alamat `/exec` dari Langkah 1.

## Langkah 3 — Cloudflare (uji dulu, situs lama belum terganggu)

1. **Workers & Pages → Create → Import a repository** → pilih repo `ruangilmusyariah`.
2. Nama Worker harus sama dengan `name` di `wrangler.jsonc` (`ruangilmusyariah-baru`). Build command kosongkan, Deploy command `npx wrangler deploy`.
3. Setelah jadi, buka alamat `ruangilmusyariah-baru.<akun>.workers.dev`. Cek: beranda, buka artikel, jumlah dilihat bertambah, cari kata, ganti mode gelap, tampilan HP.

## Langkah 4 — Pindahkan domain (setelah semua cocok)

1. Worker lama `ruangilmusyariah` → **Settings → Domains & Routes** → hapus `ruangilmusyariah.my.id`.
2. Worker `ruangilmusyariah-baru` → **Settings → Domains & Routes → Add → Custom domain** → `ruangilmusyariah.my.id`.
3. **Kembali ke situs lama bila perlu:** lakukan kebalikannya (lepas dari baru, pasang ke lama). Worker lama tidak dihapus.

## Catatan

- Perubahan di admin (artikel baru/diedit) tampil di situs publik paling lambat sekitar 5 menit (cache).
- Jumlah dilihat dihitung setiap artikel dibuka (termasuk muat ulang). Robot mesin pencari dan pratinjau tidak dihitung.
- Tautan lama `ruangilmusyariah.my.id/<slug>` tetap berlaku; tautan bergaya lama `/?slug=xxx` dialihkan otomatis.
- `/admin` mengalihkan ke alamat Apps Script (`script.google.com/...?page=admin`).
- Kunci Gemini tetap di Script Properties Apps Script; tidak ada rahasia di repo ini.
