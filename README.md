# SITELUR

[![CI](https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/actions/workflows/ci.yml/badge.svg)](https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/actions/workflows/codeql.yml/badge.svg)](https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/actions/workflows/codeql.yml)
[![Versi: 0.2.0](https://img.shields.io/badge/versi-0.2.0-hijau.svg)](CHANGELOG.md)
[![Lisensi: MIT](https://img.shields.io/badge/lisensi-MIT-hijau.svg)](LICENSE)

**SITELUR** — **Si**stem **In**formasi **Telur** — adalah aplikasi web full-stack
untuk mengelola produksi, persediaan, dan penjualan telur di **BUMDes Guyub
Rukun, Desa Telgawah, Kabupaten Kendal**. Dibangun sebagai proyek akhir Teknik
Informatika UNNES dan disiapkan sebagai portofolio: PRD, ERD, ADR, kontrak API,
pengujian otomatis, dan pipeline CI semuanya tersedia di repositori ini.

> **Coba dalam 30 detik:** jalankan `.\scripts\start-lokal.ps1` di PowerShell,
> lalu buka **http://localhost:8081/** dan masuk dengan `pengurus` /
> `pengurus123`. Skrip ini menyalakan Docker Desktop, menyiapkan container,
> dan membuka browser untuk Anda.

## Sorotan

- **Masalah domain nyata, bukan CRUD generik.** Alur lengkap:
  populasi ayam → produksi telur harian → buku besar stok → pesanan →
  realisasi penjualan → laporan dan analitik.
- **Arsitektur berlapis.** `handler → service → repo`, dengan batas transaksi
  di lapisan service. Aturan bisnis ditegakkan tiga kali: validasi DTO (422),
  constraint database (`CHECK`), dan otorisasi service (403).
- **Stok append-only.** Saldo tidak pernah di-`UPDATE`; setiap mutasi menulis
  `stok_ledger` berisi `delta_kg` dan `saldo_setelah`. Rekonsiliasi dan jejak
  audit menjadi gratis, pembatalan cukup menambah baris pembalik.
- **Analitik yang bisa dijelaskan.** Tren (rata-rata bergerak 7 hari),
  proyeksi stok, deteksi anomali (z-score), dan skor kesehatan berbobot
  dihitung sebagai fungsi murni yang deterministik — bukan model prediktif.
- **Dokumentasi sebagai bagian dari produk.** OpenAPI 3.1 + Swagger UI untuk
  42 operasi HTTP, empat ADR, ERD, kontrak API terpusat, dan runbook operasional.
- **Antarmuka hangat, berkarakter, dan interaktif.** Palet hijau emerald +
  amber telur dengan kanvas hangat, ilustrasi sarang telur buatan Doory,
  tema terang/gelap yang tersimpan, sidebar yang dapat diciutkan, pencarian
  cepat `Ctrl+K`, serta filter rentang 7/30/90 hari yang menyinkronkan grafik
  dan kelengkapan pencatatan.
- **Kualitas terjaga otomatis.** 74 test otomatis, 12 skenario acceptance,
  verifikasi peramban headless, pemindaian CodeQL, dan laporan cakupan di CI.

| | |
|---|---|
| **Backend** | Rust 1.89+ · Axum 0.8 · Tokio · SQLx 0.8 · PostgreSQL 16 |
| **Frontend** | React 19 · TypeScript 5 (strict) · Vite 7 · Tailwind CSS v4 · TanStack Query/Table |
| **Aset visual** | Ilustrasi vektor SITELUR dibuat di Doory → `apps/web/public/sitelur-hero-art.png` |
| **Autentikasi** | Argon2id + JWT (HS256) · RBAC tiga peran |
| **Dokumentasi API** | OpenAPI 3.1 · Swagger UI di `/docs` |
| **Pengujian** | 47 test Rust · 27 test Vitest · 12 skenario acceptance · 8 tangkapan layar peramban |
| **Skala kode** | ~6.600 baris Rust · ~7.200 baris TypeScript · ~150 baris SQL |

## Daftar isi

- [Tangkapan layar](#tangkapan-layar)
- [Fitur](#fitur)
- [Arsitektur dan keputusan desain](#arsitektur-dan-keputusan-desain)
- [Menjalankan di localhost](#menjalankan-di-localhost)
- [Akun demo](#akun-demo)
- [Pengujian dan kualitas](#pengujian-dan-kualitas)
- [Struktur repositori](#struktur-repositori)
- [Dokumentasi](#dokumentasi)
- [Lisensi](#lisensi)

---

## Tangkapan layar

| Masuk | Dashboard | Tema gelap |
|---|---|---|
| ![Masuk](docs/screenshots/gambar-3-masuk.png) | ![Dashboard](docs/screenshots/gambar-4-dashboard.png) | ![Tema gelap](docs/screenshots/gambar-10-tema-gelap.png) |

| Produksi | Persediaan | Penjualan |
|---|---|---|
| ![Produksi](docs/screenshots/gambar-5-produksi.png) | ![Persediaan](docs/screenshots/gambar-6-persediaan.png) | ![Penjualan](docs/screenshots/gambar-7-penjualan.png) |

| Laporan | Analitik |
|---|---|
| ![Laporan](docs/screenshots/gambar-8-laporan.png) | ![Analitik](docs/screenshots/gambar-9-analitik.png) |

*Tangkapan layar aktual dari aplikasi yang berjalan (tema hangat terang, gelap,
dan seluruh halaman utama), dihasilkan otomatis oleh
[`scripts/browser_check.mjs`](scripts/browser_check.mjs). Lihat
[`docs/screenshots/README.md`](docs/screenshots/README.md).*

---

## Fitur

### Operasional harian

- **Populasi** — pencatatan jumlah ayam per batch dengan riwayat penempatan.
- **Produksi** — pencatatan telur per hari (jumlah butir, berat total, berat
  rusak). Berat layak jual dan produktivitas dihitung otomatis di database.
- **Persediaan** — saldo stok terkini, buku besar append-only, saldo awal
  periode, dan usulan koreksi stok dua tahap (usul → setujui/tolak).
- **Penjualan** — siklus pesanan lengkap: buat, ubah, batalkan, realisasikan
  penyerahan telur, dan pantau omzet harian.
- **Laporan** — rekap produksi, persediaan, penjualan, kelengkapan pencatatan,
  dan ekspor CSV.

### Analitik

Halaman **Analitik** menjawab pertanyaan yang muncul saat rapat pengurus:
produksi sedang naik atau turun, kapan stok habis, dan hari mana yang anomali.

| Ukuran | Metode |
|---|---|
| Tren produksi | Rata-rata bergerak 7 hari dan perubahan persen antar periode |
| Proyeksi stok | Ekstrapolasi linear dari laju keluar rata-rata, dengan asumsi yang dinyatakan eksplisit |
| Anomali | Z-score dengan ambang 2 terhadap rata-rata harian |
| Kelengkapan | Persentase hari yang memiliki catatan produksi |
| Skor kesehatan | Empat komponen berbobot: tren 35 %, kecukupan stok 30 %, kelengkapan 20 %, konsistensi penjualan 15 % |

Seluruh perhitungan adalah fungsi murni tanpa I/O di
`apps/api/src/analitik/perhitungan.rs`, sehingga dapat diuji secara unit dan
dijelaskan kepada pengguna. Ini sengaja bukan machine learning, sesuai batasan
lingkup di [PRD §4.3](docs/PRD.md).

### Antarmuka

- **Identitas visual** — kanvas hangat, aksen hijau daun dan amber telur,
  ilustrasi telur & daun buatan Doory, serta tipografi Plus Jakarta Sans.
- **Interaksi cepat** — `Ctrl+K` / `Cmd+K` membuka palette pencarian halaman
  dengan navigasi keyboard, sidebar desktop dapat diciutkan, dan halaman masuk
  menyediakan isi cepat akun demo.
- **Tema terang & gelap** — pilihan tema tersimpan di `localStorage` dan
  diterapkan melalui token CSS, termasuk kontras teks pada pita hero dan grafik.
- **Dasbor informatif** — sapaan dan status operasional, kartu KPI dengan
  indikator tren dan sparkline, rentang 7/30/90 hari yang menyinkronkan grafik
  produksi, omzet, dan kelengkapan pencatatan, serta detail per hari saat
  batang grafik produksi diklik.
- **Grafik yang mudah dibaca** — tooltip bergaya kartu, gradien batang,
  sorotan titik aktif, skeleton saat memuat, dan state kosong yang jelas.

### Kualitas teknis

- **OpenAPI 3.1** — 42 operasi HTTP di bawah `/api/v1` (35 jalur unik)
  terdokumentasi beserta skema request/respons, ditambah `/health` dan
  `/ready`. Swagger UI interaktif di `/docs`.
- **Jejak audit** — setiap perubahan tercatat dengan nilai lama, nilai baru,
  pelaku, dan alamat IP.
- **RBAC** — petugas (input harian), pengurus (koreksi dan kelola pengguna),
  admin (operator teknis).
- **Hardening** — rate limit login, `request_id` per permintaan, log JSON
  terstruktur, dan health check yang membedakan 200 (siap) dan 503 (database
  tidak terjangkau).
- **Aksesibilitas** — label formulir, dialog dengan focus trap dan tombol
  Escape, tab dengan `aria-labelledby`, ringkasan teks untuk grafik, indikator
  fokus yang terlihat, serta dukungan `prefers-reduced-motion`.

---

## Arsitektur dan keputusan desain

```
┌──────────────┐        HTTPS/JSON        ┌─────────────────────────────┐
│  React SPA   │ ───────────────────────► │        Axum API            │
│  (Vite)      │ ◄─────────────────────── │  handler → service → repo  │
└──────────────┘      Bearer JWT           └──────────────┬──────────────┘
                                                             │ SQLx
                                                             ▼
                                               ┌─────────────────────────────┐
                                               │       PostgreSQL 16         │
                                               │  stok_ledger (append-only)  │
                                               └─────────────────────────────┘
```

| Lapisan | Tanggung jawab | Larangan |
|---|---|---|
| `handler` | Parsing HTTP, pemetaan status dan envelope respons | Tidak menjalankan SQL |
| `service` | Orkestrasi use case, **batas transaksi**, audit | Tidak bergantung pada Axum |
| `repo` | Kueri SQL murni, pemetaan baris | Tidak memuat aturan bisnis |
| `domain` | Fungsi murni: produktivitas, ledger, validasi | Tidak melakukan I/O |

Empat keputusan arsitektur yang paling berpengaruh:

1. **[Buku besar stok append-only](docs/adr/0001-buku-besar-stok-append-only.md)** —
   stok tidak pernah di-`UPDATE`; setiap perubahan menambah baris
   `stok_ledger` berisi `delta_kg` dan `saldo_setelah`.
2. **[Angka turunan dihitung di database](docs/adr/0002-angka-turunan-dihitung-di-database.md)** —
   `berat_layak_jual_kg`, `produktivitas_pct`, `selisih_kg`, dan `total`
   adalah kolom `GENERATED ALWAYS AS … STORED`, sehingga mustahil salah tulis.
3. **[Lapisan handler/service/repository](docs/adr/0003-lapisan-handler-service-repository.md)** —
   aturan bisnis dapat diuji tanpa menjalankan server, dan transaksi berada
   di satu tempat yang jelas.
4. **[Analitik statistik deterministik](docs/adr/0004-modul-analitik-statistik-deterministik.md)** —
   hasil dapat direproduksi dan dijelaskan, tetap selaras dengan data satu
   BUMDes.

Rincian konsekuensi dan alternatif yang ditolak ada di
[`docs/adr/README.md`](docs/adr/README.md).

---

## Menjalankan di localhost

### Satu perintah (Windows PowerShell)

```powershell
cd "b:\Latihan Golang,Rust\Project Komnas\SITELUR"
.\scripts\start-lokal.ps1
```

Skrip ini:

1. Menyalakan Docker Desktop bila belum berjalan dan menunggu hingga siap.
2. Menyiapkan override compose yang memetakan API ke porta **8090**
   (porta 8080 sengaja dilewati karena dapat dipakai proyek lain).
3. Menjalankan `db → seed → api → web` dan menunggu health check.
4. Membuka **http://localhost:8081/** di browser.

Opsi yang tersedia: `-Rebuild` (build ulang image), `-NoBrowser` (tanpa
membuka browser), dan `-ForceRestartDocker` (hanya jika GUI Docker macet;
menghentikan semua container sebentar).

### Docker Compose (lintas platform)

```bash
cp .env.example .env
# ganti JWT_SECRET dengan teks acak minimal 32 karakter
docker compose up --build
```

| Layanan | Alamat (compose standar) | Alamat (memakai `start-lokal.ps1`) |
|---|---|---|
| Aplikasi web | http://localhost:8081 | http://localhost:8081 |
| API | http://localhost:8080/api/v1 | http://localhost:8090/api/v1 |
| Swagger UI | http://localhost:8080/docs | http://localhost:8090/docs |
| Health check | http://localhost:8080/health | http://localhost:8090/health |
| PostgreSQL | `localhost:5432` | `localhost:5432` |

Kredensial database: `sitelur` / `sitelur`, nama database `sitelur`.

Compose menjalankan tiga layanan berurutan: `seed` (migrasi skema + akun demo
+ data operasional), lalu `api` yang menunggu `seed` selesai, lalu `web` yang
menunggu `api` lolos health check. Seed bersifat **idempoten** — menjalankan
ulang tidak menggandakan data.

Bila ingin tetap memakai porta 8090 tanpa skrip PowerShell, gunakan file
override (dibuat otomatis oleh skrip di `%LOCALAPPDATA%\Temp\sitelur-override.yml`):

```bash
docker compose -f docker-compose.yml -f "C:/Users/M S I/AppData/Local/Temp/sitelur-override.yml" up -d --build
```

### Tanpa Docker

**Prasyarat:** Rust 1.89+, Node.js 20+, PostgreSQL 16 (atau jalankan hanya
databasenya dengan `docker compose up -d db`).

```bash
# 1. Database
docker compose up -d db
cp .env.example .env

# 2. Backend
cd apps/api
cargo run --bin migrate     # terapkan skema
cargo run --bin seed        # isi data demo (opsional)
cargo run                   # API di :8080

# 3. Frontend (terminal terpisah)
cd apps/web
npm install
npm run dev                 # web di :5173
```

Vite mem-proxy `/api` ke `http://localhost:8080`, jadi CORS tidak perlu
diatur saat pengembangan. Untuk porta lain:

```bash
PORT=8090 CORS_ORIGIN=http://localhost:5174 cargo run
VITE_API_PROXY_TARGET=http://localhost:8090 npx vite --port 5174
```

`VITE_API_PROXY_TARGET` hanya berlaku untuk server pengembangan Vite; pada
build produksi yang dipakai adalah `VITE_API_URL`.

### Perintah pintasan

`make help` menampilkan seluruh target. Yang paling sering dipakai:

```bash
make setup     # pasang dependensi backend dan frontend
make db-up     # nyalakan PostgreSQL
make migrate   # terapkan migrasi
make seed      # isi data demo
make test      # cargo test + vitest
make lint      # cargo fmt/clippy + tsc
make build     # build produksi
```

---

## Akun demo

Seed membuat tiga pengguna. Kata sandi berikut **hanya untuk demonstrasi**.

| Peran | Username | Kata sandi | Hak akses |
|---|---|---|---|
| Petugas | `petugas` | `petugas123` | Catat produksi, populasi, pesanan, realisasi penjualan, usulkan koreksi stok |
| Pengurus | `pengurus` | `pengurus123` | Semua hak petugas + setujui/tolak koreksi, saldo awal, pembatalan pesanan, koreksi produksi, kelola pengguna, jejak audit |
| Admin | `admin` | `admin123` | Sama dengan pengurus; operator teknis untuk seed, migrasi, backup, dan troubleshooting |

Gunakan `pengurus` untuk melihat seluruh halaman tanpa pembatasan peran.

---

## Pengujian dan kualitas

```bash
cd apps/api && cargo test                  # 47 test: unit domain/analitik + integrasi
cd apps/web && npm test                    # 27 test: Vitest + Testing Library
bash scripts/run_acceptance.sh             # 12 skenario acceptance AT-01…AT-12
node scripts/browser_check.mjs http://localhost:8081 /tmp/sitelur-shots
python -I scripts/scan_teks.py .            # deteksi karakter asing di berkas teks
```

| Lapisan pengujian | Cakupan | Berkas |
|---|---|---|
| Unit Rust | Perhitungan domain, ledger, validasi, analitik | `apps/api/src/**` |
| Integrasi rute | Health, readiness, 404, 401, OpenAPI, Swagger UI | `apps/api/tests/api_routes.rs` |
| Validasi service | 7 kasus penolakan sebelum menyentuh database | `apps/api/tests/validasi_service.rs` |
| Komponen React | Button, Login, Analitik, dan utilitas format | `apps/web/src/**/*.test.tsx` |
| Acceptance end-to-end | 12 skenario bisnis terhadap API sungguhan | `scripts/e2e_acceptance.py` |
| Peramban | 8 tangkapan layar diverifikasi (masuk, 6 halaman, tema gelap) | `scripts/browser_check.mjs` |

CI menjalankan test backend dan frontend, skenario acceptance, build image
Docker, penghitungan cakupan (`cargo-llvm-cov` dan `@vitest/coverage-v8`),
serta pemindaian keamanan CodeQL untuk Rust dan JavaScript/TypeScript.

---

## Struktur repositori

```
SITELUR/
├── apps/
│   ├── api/                 # Backend Rust
│   │   ├── migrations/      # Skema PostgreSQL bernomor
│   │   ├── src/             # handler · service · repo · domain · analitik · auth
│   │   └── tests/           # Uji integrasi rute dan validasi service
│   └── web/                 # Frontend React
│       └── src/             # pages · components · context · hooks · lib
├── docs/
│   ├── adr/                 # Empat Architecture Decision Record
│   └── screenshots/         # Delapan tangkapan layar aktual
├── shared/                  # Kontrak API (sumber kebenaran bersama)
├── scripts/                 # start-lokal, browser_check, acceptance, scan_teks
├── deploy/                  # Caddyfile untuk reverse proxy HTTPS
├── .github/                 # Workflow CI & CodeQL, templat issue dan PR
├── docker-compose.yml
├── CARA-JALANKAN.md
└── Makefile
```

---

## Dokumentasi

| Berkas | Isi |
|---|---|
| [`docs/PRD.md`](docs/PRD.md) | Product Requirements Document v1.0 — 15 bagian, aturan bisnis BR-01…BR-15, 12 skenario acceptance |
| [`docs/ERD.md`](docs/ERD.md) | Entitas, kolom, index, dan keputusan desain basis data |
| [`docs/adr/`](docs/adr/README.md) | Empat ADR beserta konsekuensi dan alternatif yang ditolak |
| [`docs/RUNBOOK.md`](docs/RUNBOOK.md) | Panduan operasional: menjalankan, mencadangkan, memulihkan |
| [`shared/CONTRACT.md`](shared/CONTRACT.md) | Kontrak API yang menjadi sumber kebenaran backend dan frontend |
| [`CARA-JALANKAN.md`](CARA-JALANKAN.md) | Panduan singkat menjalankan aplikasi di lokal |
| [`CHANGELOG.md`](CHANGELOG.md) | Riwayat perubahan mengikuti Keep a Changelog |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Panduan kontribusi dan alur pull request |
| [`SECURITY.md`](SECURITY.md) | Pelaporan kerentanan |

---

## Pengembang

Dibangun oleh [@Luuhhuurr](https://github.com/Luuhhuurr) sebagai proyek akhir
Teknik Informatika, Universitas Negeri Semarang.

> Demo publik belum tersedia karena aplikasi memerlukan layanan API Rust, bukan
> hanya file statis. Untuk mencoba, jalankan lokal dengan
> [`scripts/start-lokal.ps1`](scripts/start-lokal.ps1) seperti di atas.

## Lisensi

MIT — lihat [`LICENSE`](LICENSE).
