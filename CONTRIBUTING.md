# Kontribusi untuk SITELUR

SITELUR (Sistem Informasi Pengelolaan Telur) adalah sistem informasi untuk
BUMDes Guyub Rukun, Desa Telgawah. Repositori ini merupakan proyek pendidikan
untuk proposal proyek akhir sekaligus portofolio publik, sehingga kualitas
kode, dokumentasi, dan ease of reproduction menjadi hal yang diprioritaskan.

Terima kasih sudah ingin membantu. Kontribusi sekecil apa pun sangat dihargai, termasuk perbaikan salah ketik pada dokumentasi.

---

## 1. Persiapan Lingkungan

Prasyarat:

| Kebutuhan | Versi minimum | Keterangan |
|---|---|---|
| Rust | 1.89 (edition 2021) | `rustup` dengan komponen `rustfmt` dan `clippy` |
| Node.js | 22 | Dipakai oleh frontend React (Vite) |
| PostgreSQL | 16 | Dapat dijalankan lewat Docker Compose |
| Docker dan Compose | 24 dan v2 | Menjalankan DB, migrasi, seed, API, serta web sekaligus |
| Bash | 4 atau lebih baru | Untuk `scripts/run_acceptance.sh` (Git Bash pada Windows juga dapat) |

Ikuti `.env.example` sebagai contoh konfigurasi. Salin berkas itu menjadi
`.env` di akar repositori, lalu isi `DATABASE_URL` dan `JWT_SECRET` dengan
nilai lokal. Jangan pernah meng-commit `.env`.

```bash
cp .env.example .env
```

### 1.1 Menjalankan backend (`apps/api`)

```bash
cd apps/api
cargo run --bin migrate   # menjalankan migrasi sqlx
cargo run                 # menjalankan server API
```

Server API berjalan di `http://localhost:8080`. Endpoint kesehatan tersedia
di `GET /health`.

Untuk mengisi data demo (akun petugas, pengurus, admin, dan data telur
fiktif):

```bash
cd apps/api
cargo run --bin seed
```

### 1.2 Menjalankan frontend (`apps/web`)

```bash
cd apps/web
npm install
npm run dev
```

Dev server berjalan di `http://localhost:5173` dan mem-proxy permintaan
`/api` ke backend. Bila port 5173 atau 8080 bentrok di komputer Anda,
ubah port pada `apps/web/vite.config.ts` dan variabel `PORT` di `.env`.

### 1.3 Menjalankan semuanya lewat Docker

```bash
docker compose up -d
docker compose logs -f
```

Compose menjalankan layanan `db`, `seed`, `api` (port 8080), dan `web`
(port 8081).

---

## 2. Alur Kontribusi

1. **Cari isu atau buat isu** pada tab Issues. Baca bagian ini dan
   `docs/PRD.md` supaya perubahan tidak melanggar aturan bisnis.
2. **Pahami masalahnya.** Untuk isu bertanda "good first issue", tulis
   komentar singkat bahwa Anda akan mengerjakannya.
3. **Buat branch** dengan pola nama berikut:

   ```
   feature/nama-fitur
   fix/nama-perbaikan
   docs/nama-dokumen
   chore/nama-pekerjaan
   ```

4. **Kerjakan perubahan secara kecil.** Satu pull request sebaiknya
   menyelesaikan satu isu saja.
5. **Jalankan pemeriksaan lokal** (lihat bagian 3).
6. **Commit dengan pesan yang jelas** (lihat bagian 4).
7. **Buka pull request** ke branch `main` dan isi templat pull request.
8. **Tinjau hasil tinjauan.** Maintainer akan memberi komentar; perbaiki
   sesuai masukan, lalu minta tinjauan ulang.

### 2.1 Apa yang diharapkan dari kontributor

- Perubahan dapat ditinjau dengan mudah: diff kecil dan fokus.
- Setiap aturan bisnis yang disentuh disertai test otomatis.
- Dokumentasi diperbarui bila perilaku yang terlihat pengguna berubah.
- Tidak ada data pribadi warga atau pelanggan nyata di dalam kode, log,
  tangkapan layar, maupun data seed.

---

## 3. Menjalankan Test dan Pemeriksaan

Semua perintah berikut dijalankan dari akar repositori kecuali yang
ditandai.

### 3.1 Backend (Rust)

```bash
cd apps/api
cargo fmt --check          # pemeriksaan format
cargo clippy --all-targets -- -D warnings
cargo test --all-targets   # unit test dan integration test
```

### 3.2 Frontend (TypeScript)

```bash
cd apps/web
npm run lint               # tsc --noEmit, pemeriksaan tipe
npm test                   # Vitest
npm run build              # tsc -b dan vite build
```

### 3.3 Skenario acceptance

```bash
bash scripts/run_acceptance.sh
```

Skrip ini menjalankan skenario AT-01 sampai AT-12 terhadap instance
PostgreSQL, termasuk migrasi, seed, pencatatan produksi, penjualan,
koreksi stok, dan audit.

### 3.4 Pemeriksaan otomatis di CI

Setiap push dan pull request menjalankan pipeline pada
`.github/workflows/ci.yml`: job backend, job frontend, job image Docker,
pemeriksaan keamanan CodeQL, serta pengukuran cakupan kode (coverage).

---

## 4. Standar Commit

Pesan commit mengikuti [Conventional Commits](https://www.conventionalcommits.org/):

```
<tipe>(<cakupan>): <deskripsi singkat>

[body]

[footer]
```

Tipe yang dipakai:

| Tipe | Kegunaan |
|---|---|
| `feat` | Fitur baru, contoh `feat(produksi): tambah filter rentang tanggal` |
| `fix` | Perbaikan bug, contoh `fix(stok): kunci advisory saat pencatatan produksi` |
| `refactor` | Perubahan struktur tanpa mengubah perilaku |
| `docs` | Perubahan dokumentasi saja |
| `test` | Menambah atau memperbaiki test |
| `chore` | Pemeliharaan, dependensi, konfigurasi CI |
| `build` | Perubahan build system dan dependensi utama |

Contoh pesan yang baik:

```
feat(laporan): tambah ekspor CSV rekap penjualan

Menambahkan endpoint GET /api/v1/laporan/penjualan/export yang mengembalikan
rekap penjualan per bulan dalam format CSV. Menutup bagian 6 pada PRD dan
memperbarui shared/CONTRACT.md.

Ref: BR-05, BR-10
```

Aturan tambahan:

- Gunakan bentuk lampau ("tambah", bukan "menambahkan") pada deskripsi.
- Baris pertama maksimal 72 karakter.
- Tulis body hanya bila perlu menjelaskan alasan, bukan isi perubahan.
- Jangan menulis "perbaiki", "update", atau "fix saja" sebagai deskripsi.

---

## 5. Proses Pull Request

1. Pastikan branch berbasis pada `main` terbaru:

   ```bash
   git fetch origin
   git rebase origin/main
   ```

2. Pastikan pipeline CI hijau.
3. Isi templat `.github/pull_request_template.md` secara lengkap,
   terutama bagian aturan bisnis yang terdampak.
4. Bila perubahan menyentuh endpoint, perbarui `shared/CONTRACT.md` dan
   anotasi OpenAPI pada `apps/api/src/handler/` yang bersesuaian.
5. Bila perubahan menyentuh basis data, tambahkan migrasi sqlx baru — migrasi
   lama tidak boleh diubah setelah masuk ke branch `main`.
6. Bila perubahan menyentuh keputusan desain yang berdampak luas, tulis ADR baru
   di `docs/adr/` mengikuti kerangka pada `docs/adr/README.md`.
7. Bila perubahan menyentuh tampilan, lampirkan tangkapan layar baru di
   `docs/screenshots/`.
8. Minimal satu tinjauan diperlukan sebelum merge. Perubahan besar atau
   yang menyentuh keamanan perlu dua tinjauan.
9. Gunakan squash merge dengan pesan berformat Conventional Commits.

---

## 6. Gaya Kode

### 6.1 Rust

- Format dengan `cargo fmt` (konfigurasi `rustfmt.toml` di akar repositori).
- Linting dengan `clippy --all-targets -- -D warnings`; warning diperlakukan
  sebagai error.
- Alur error ditangani lewat satu tipe `AppError` pada `apps/api/src/error.rs`
  yang memetakan ke status HTTP.
- Nama fungsi dan variabel memakai Bahasa Indonesia yang konsisten dengan
  domain telur, mengikuti pola yang sudah dipakai pada kode yang ada.
- Komentar ditulis dalam Bahasa Indonesia dan menjelaskan alasan, bukan
  mengulang isi kode.

### 6.2 TypeScript dan React

- Mode `strict` aktif pada `apps/web/tsconfig.json`; jangan menambahkan
  `any` tanpa alasan yang ditulis pada komentar.
- Format dengan Prettier (`.prettierrc.json`): dua spasi, tanpa titik koma,
  kutip tunggal, lebar baris 100.
- Validasi formulir memakai Zod agar aturannya sama dengan sisi server.
- Pengambilan data memakai TanStack Query; mutasi selalu diikuti invalidasi
  dan pengambilan ulang data.

### 6.3 Basis data

- Query memakai SQLx dengan parameter terikat; jangan menyusun SQL dengan
  format string dari masukan pengguna.
- Migrasi sqlx bersifat berurutan dan hanya boleh ditambah, tidak boleh
  diubah setelah masuk ke branch `main`.

### 6.4 Umum

- Berkas teks memakai akhir baris LF, UTF-8, dan diakhiri satu baris baru
  (lihat `.editorconfig` dan `.gitattributes`).
- Indentasi dua spasi, kecuali berkas Rust memakai empat spasi.

---

## 7. Kode Etika

Proyek ini adalah coursework. Dengan kontribusi apa pun, Anda menyetujui
ketentuan untuk menjaga privasi warga Desa Telgawah serta sopan santun di
ruang diskusi proyek.

---

## 8. Pertanyaan

Jika masih ada pertanyaan, buat isu bertipe "Permintaan Fitur" atau
tanyakan langsung kepada maintainer repositori.
