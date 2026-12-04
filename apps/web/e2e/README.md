# Skenario E2E (Playwright)

Spesifikasi alur utama SITELUR dalam bentuk Playwright. Berkas ini **belum
dijalankan** pada repositori ini karena paket `@playwright/test` belum
terpasang; tracked test yang aktif untuk verifikasi peramban adalah
`scripts/browser_check.mjs` (Chrome DevTools Protocol, tanpa dependensi npm).

## Menjalankan

```bash
cd apps/web
npm install --save-dev @playwright/test
npx playwright install chromium
npx playwright test
```

Prasyarat lain: API dan web sudah berjalan serta basis data sudah dimuat data
demo (`petugas`/`petugas123`, `pengurus`/`pengurus123`, `admin`/`admin123`).
Alamat web dapat diganti lewat `E2E_BASE_URL`.

## Isi skenario

| Berkas | Skenario |
|---|---|
| `alur-utama.spec.ts` | Petugas mencatat produksi dan stok bertambah; pengurus menyetujui usulan koreksi stok; halaman terlarang menolak petugas. |
