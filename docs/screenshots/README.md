# Tangkapan Layar Prototipe

Folder ini menampung tangkapan layar prototipe aktual yang menggantikan
**Gambar 4–8** pada proposal proyek akhir. Proposal menyatakan bahwa gambar
berisi data simulasi dan wajib diganti tangkapan layar aplikasi yang benar-benar
berjalan. Folder ini juga memuat tangkapan layar tambahan untuk halaman
Analitik yang ditambahkan pada versi 0.2.0.

> Berkas gambar di folder ini dihasilkan otomatis oleh `scripts/browser_check.mjs`
> dari aplikasi yang sedang berjalan. Jangan disunting manual — jalankan ulang
> skrip bila tampilan berubah.

| Nama berkas | Isi | Pengganti |
|---|---|---|
| `gambar-4-dashboard.png` | Dashboard: kartu KPI, grafik produksi, grafik omzet | Gambar 4 |
| `gambar-5-produksi.png` | Halaman produksi: form input + tabel riwayat | Gambar 5 |
| `gambar-6-persediaan.png` | Halaman persediaan: saldo stok, buku besar, form koreksi | Gambar 6 |
| `gambar-7-penjualan.png` | Halaman penjualan: daftar pesanan, form realisasi | Gambar 7 |
| `gambar-8-laporan.png` | Halaman laporan: rekap produksi, persediaan, penjualan | Gambar 8 |
| `gambar-9-analitik.png` | Halaman analitik: skor kesehatan, tren produksi, proyeksi, anomali | Tambahan |

## Cara menghasilkan tangkapan layar

Jalankan stack secara lokal (lihat `README.md`), lalu:

```bash
node scripts/browser_check.mjs http://localhost:5174 docs/screenshots
```

Skrip menjalankan Microsoft Edge headless, masuk memakai akun demo
`pengurus` / `pengurus123` (peran ini dapat melihat seluruh halaman tanpa
dibatasi), memverifikasi enam halaman, lalu menyimpan tangkapan layar dengan
nama di atas.

Bila ingin mengambil tangkapan layar secara manual:

1. Masuk memakai akun demo `pengurus` / `pengurus123` (peran ini dapat melihat
   seluruh halaman tanpa dibatasi).
2. Pastikan data seed sudah termuat (`make seed`), sehingga grafik dan tabel
   tidak kosong.
3. Gunakan zoom browser 100 % dan lebar jendela 1440 × 900 agar proporsi
   tampilan konsisten dengan gambar pada proposal.
4. Ambil tangkapan layar dengan alat yang biasa dipakai dan simpan ke folder ini
   dengan nama di atas.

## Daftar periksa sebelum pengumpulan

- [ ] Keenam berkas ada dan berukuran wajar (tidak 0 byte)
- [ ] Tampilan memakai Bahasa Indonesia dan data demo, bukan placeholder
- [ ] Tanggal pada tangkapan layar sesuai periode data seed
- [ ] Tidak ada token API atau kata sandi yang terlihat di layar
