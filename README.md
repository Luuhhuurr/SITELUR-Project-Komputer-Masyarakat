# SITELUR

[![CI](https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/actions/workflows/ci.yml/badge.svg)](https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/actions/workflows/codeql.yml/badge.svg)](https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/actions/workflows/codeql.yml)
[![Lisensi: MIT](https://img.shields.io/badge/Lisensi-MIT-hijau.svg)](LICENSE)

**Si**stem **In**formasi **Telur** — sistem informasi pengelolaan produksi,
persediaan, dan penjualan telur untuk BUMDes Guyub Rukun, Desa Telgawah,
Kabupaten Kendal.

Aplikasi web full-stack untuk operasional telur harian: pencatatan produksi,
pemantauan stok, pemrosesan pesanan, laporan, dan analitik. Dibangun sebagai
proyek portofolio mahasiswa Teknik Informatika UNNES dengan PRD lengkap, skema
basis data, dokumentasi OpenAPI, pengujian otomatis, dan pipeline CI.

| | |
|---|---|
| **Backend** | Rust 1.89+ · Axum 0.8 · Tokio · SQLx 0.8 · PostgreSQL 16 |
| **Frontend** | React 19 · TypeScript 5 (strict) · Vite 7 · Tailwind CSS v4 · TanStack Query/Table |
| **Autentikasi** | Argon2id + JWT (HS256) · RBAC tiga peran |
| **Dokumentasi API** | OpenAPI 3.1 · Swagger UI di `/docs` |
| **Pengujian** | 47 test Rust · 27 test Vitest · 12 skenario acceptance |
| **Ukuran** | ~7.000 baris Rust · ~7.500 baris TypeScript · 169 baris SQL |

---

## Tangkapan layar

| Dashboard | Produksi |
|---|---|
| ![Dashboard](docs/screenshots/gambar-4-dashboard.png) | ![Produksi](docs/screenshots/gambar-5-produksi.png) |

| Persediaan | Penjualan | Laporan |
|---|---|---|
| ![Persediaan](docs/screenshots/gambar-6-persediaan.png) | ![Penjualan](docs/screenshots/gambar-7-penjualan.png) | ![Laporan](docs/screenshots/gambar-8-laporan.png) |

*Tangkapan layar aktual dari aplikasi yang berjalan, dihasilkan otomatis oleh
`scripts/browser_check.mjs`. Lihat [`docs/screenshots/README.md`](docs/screenshots/README.md).*

---

## Fitur

### Operasional harian

- **Populasi** — pencatatan jumlah ayam per batch dengan riwayat.
- **Produksi** — pencatatan telur per hari (jumlah butir, berat total, berat
  rusak) dengan perhitungan otomatis berat layak jual dan produktivitas.
- **Persediaan** — saldo stok real-time, buku besar (ledger) append-only,
  saldo awal periode, dan usulan koreksi stok dua tahap (usul → setujui).
- **Penjualan** — siklus pesanan lengkap: buat pesanan, ubah, batalkan,
  realisasikan penyerahan telur, dan pantau omzet harian.
- **Laporan** — rekap produksi, persediaan, penjualan, kelengkapan pencatatan,
  dan ekspor CSV.

### Analitik

Halaman **Analitik** menjawab pertanyaan yang biasanya muncul saat rapat
pengurus: produksi sedang naik atau turun, kapan stok habis, dan hari mana yang
anomali.

| Ukuran | Metode |
|---|---|
| Tren produksi | Rata-rata bergerak 7 hari, perubahan persen antar periode |
| Proyeksi stok | Linear extrapolation dari laju keluar rata-rata, dengan asumsi eksplisit |
| Anomali | Z-score ambang 2 terhadap rata-rata harian |
| Kelengkapan | Persentase hari yang memiliki catatan produksi |
| Skor kesehatan | Empat komponen berbobot: tren 35 %, kecukupan stok 30 %, kelengkapan 20 %, konsistensi penjualan 15 % |

Semua perhitungan bersifat deterministik dan resides di
`apps/api/src/analitik/perhitungan.rs` sebagai fungsi murni tanpa I/O — bukan
model prediktif, sesuai batasan lingkup di [PRD §4.3](docs/PRD.md).

### Platform

- **Dokumentasi OpenAPI** — 42 operasi HTTP di bawah `/api/v1` (35 jalur unik)
  terdokumentasi lengkap dengan skema request/respons, ditambah `/health` dan
  `/ready`; Swagger UI interaktif tersedia di `/docs`.
- **Jejak audit** — setiap perubahan data tercatat dengan nilai lama, nilai
  baru, pelaku, dan alamat IP.
- **Role-based access control** — petugas (input harian), pengurus (koreksi
  dan kelola pengguna), admin (operator teknis).
- **Hardening** — rate limit pada endpoint login, `request_id` per permintaan,
  log terstruktur JSON, health check yang membedakan 200 dan 503.

---

## Arsitektur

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

Lapisan backend:

| Lapisan | Tanggung jawab | Larangan |
|---|---|---|
| `handler` | Parsing HTTP, pemetaan status & envelope respons | Tidak menjalankan SQL |
| `service` | Orkestrasi use case, **batas transaksi**, audit | Tidak bergantung pada Axum |
| `repo` | Kueri SQL murni, pemetaan baris | Tidak memuat aturan bisnis |
| `domain` | Fungsi murni: produktivitas, ledger, validasi | Tidak melakukan I/O |

### Empat keputusan desain

Rincian lengkap, konsekuensi, dan alternatif yang ditolak ada di
[`docs/adr/`](docs/adr/README.md).

1. **Buku besar stok append-only** — stok tidak pernah di-`UPDATE`; setiap
   perubahan menambah baris `stok_ledger` berisi `delta_kg` dan
   `saldo_setelah`. Selisih dapat direkonsiliasi, jejak audit diperoleh gratis,
   dan pembatalan cukup menambah baris pembalik.
2. **Angka turunan dihitung di database** — `berat_layak_jual_kg`,
   `produktivitas_pct`, `selisih_kg`, dan `total` adalah kolom
   `GENERATED ALWAYS AS … STORED`, sehingga mustahil salah tulis.
3. **Aturan bisnis ditegakkan berlapis** — validasi di DTO (422), invariant di
   database (`CHECK`), otorisasi di service (403), bukan hanya di UI.
4. **Analitik deterministik, bukan machine learning** — statistik murni yang
   dapat diuji dan dijelaskan ke pengguna, dan tetap selaras dengan data satu
   BUMDes.

---

## Menjalankan

### Docker Compose (paling cepat)

```bash
cp .env.example .env
# ganti JWT_SECRET di .env dengan nilai acak minimal 32 karakter
docker compose up --build
```

| Layanan | Alamat |
|---|---|
| Aplikasi web | http://localhost:8081 |
| API | http://localhost:8080/api/v1 |
| Swagger UI | http://localhost:8080/docs |
| Health check | http://localhost:8080/health |
| PostgreSQL | `localhost:5432` (`sitelur` / `sitelur` / db `sitelur`) |

Compose menjalankan tiga layanan berurutan: `seed` (migrasi skema + akun demo
+ data operasional), lalu `api` yang menunggu `seed` selesai, lalu `web` yang
menunggu `api` lolos health check. Seed bersifat idempoten.

### Lokal (backend & frontend terpisah)

**Prasyarat:** Rust 1.89+, Node.js 20+, PostgreSQL 16 (atau `docker compose up -d db`).

```bash
# 1. Database
docker compose up -d db
cp .env.example .env

# 2. Backend
cd apps/api
cargo run --bin migrate     # terapkan skema
cargo run --bin seed        # isi data demo (opsional)
cargo run                   # jalankan API di :8080

# 3. Frontend (terminal terpisah)
cd apps/web
npm install
npm run dev                 # jalankan di :5173
```

Vite mem-proxy `/api` ke `http://localhost:8080`, jadi CORS tidak perlu
dikonfigurasi saat pengembangan. Bila porta API atau web perlu diganti:

```bash
# backend pada porta 8090
PORT=8090 CORS_ORIGIN=http://localhost:5174 cargo run

# frontend pada porta 5174, mengarahkan proxy /api ke API porta 8090
VITE_API_PROXY_TARGET=http://localhost:8090 npx vite --port 5174
```

`VITE_API_PROXY_TARGET` hanya berlaku untuk server pengembangan Vite; pada
build produksi `VITE_API_URL` yang menentukan alamat API yang dipanggil
browser.

### Perintah pintasan

`make help` menampilkan seluruh target. Yang paling sering dipakai:

```bash
make setup     # pasang dependensi backend & frontend
make db-up     # nyalakan PostgreSQL
make migrate   # terapkan migrasi
make seed      # isi data demo
make test      # cargo test + vitest
make lint      # cargo fmt/clippy + tsc
make build     # build produksi
```

---

## Akun demo

Seed membuat tiga pengguna. Seluruh kata sandi memenuhi aturan minimal dan
**hanya untuk keperluan demonstrasi**.

| Peran | Username | Kata sandi | Hak akses |
|---|---|---|---|
| Petugas | `petugas` | `petugas123` | Catat produksi, populasi, pesanan, realisasi penjualan, mengusulkan koreksi stok |
| Pengurus | `pengurus` | `pengurus123` | Semua hak petugas + setujui/tolak koreksi, saldo awal, batalkan pesanan, koreksi produksi, kelola pengguna, lihat jejak audit |
| Admin | `admin` | `admin123` | Sama dengan pengurus; disiapkan sebagai akun operator teknis (seed, migrasi, backup, troubleshooting) |

---

## Pengujian

```bash
cd apps/api && cargo test      # 47 test: unit domain/analitik + integrasi rute
cd apps/web && npm test        # 27 test: Vitest + Testing Library
bash scripts/run_acceptance.sh # 12 skenario acceptance AT-01…AT-12
```

| Lapisan pengujian | Cakupan | Berkas |
|---|---|---|
| Unit Rust | Perhitungan domain, ledger, validasi, analitik | `apps/api/src/**` |
| Integrasi rute | Health, readiness, 404, 401, spec OpenAPI, Swagger UI | `apps/api/tests/api_routes.rs` |
| Validasi service | 7 kasus penolakan sebelum menyentuh basis data | `apps/api/tests/validasi_service.rs` |
| Komponen React | Button, Login, Analitik, dan format utilitas | `apps/web/src/**/*.test.tsx` |
| Acceptance end-to-end | 12 skenario bisnis terhadap API sungguhan | `scripts/e2e_acceptance.py` |
| Peramban | 5 halaman diverifikasi, tangkapan layar diambil | `scripts/browser_check.mjs` |

CI menjalankan pengujian backend, frontend, skenario acceptance, build image
Docker, penghitungan cakupan (`cargo-llvm-cov` dan `@vitest/coverage-v8`),
serta pemindaian keamanan CodeQL untuk Rust dan JavaScript/TypeScript.

---

## Struktur repositori

```
SITELUR/
├── apps/
│   ├── api/            # Backend Rust
│   │   ├── migrations/ # Skema PostgreSQL (versi bernomor)
│   │   ├── src/        # handler · service · repo · domain · analitik · auth
│   │   └── tests/      # Uji integrasi rute & validasi service
│   └── web/            # Frontend React
│       └── src/        # pages · components · context · hooks · lib
├── docs/               # PRD, ERD, ADR, runbook, tangkapan layar
├── shared/             # Kontrak API (sumber kebenaran bersama)
├── scripts/            # Utilitas repo (pemindai teks, acceptance, verifikasi peramban)
├── .github/            # Workflow CI & CodeQL, templat issue & pull request
├── docker-compose.yml
└── Makefile
```

---

## Dokumentasi

| Berkas | Isi |
|---|---|
| [`docs/PRD.md`](docs/PRD.md) | Product Requirements Document v1.0 — 15 bagian, aturan bisnis BR-01…BR-15, 12 skenario acceptance |
| [`docs/ERD.md`](docs/ERD.md) | Entitas, kolom, index, dan keputusan desain basis data |
| [`docs/adr/`](docs/adr/README.md) | Empat Architecture Decision Record beserta konsekuensi dan alternatif yang ditolak |
| [`docs/RUNBOOK.md`](docs/RUNBOOK.md) | Panduan operasional: menjalankan, mencadangkan, memulihkan |
| [`shared/CONTRACT.md`](shared/CONTRACT.md) | Kontrak API yang menjadi sumber kebenaran bersama backend & frontend |
| [`CHANGELOG.md`](CHANGELOG.md) | Riwayat perubahan mengikuti Keep a Changelog |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Panduan kontribusi dan alur pull request |
| [`SECURITY.md`](SECURITY.md) | Pelaporan kerentanan |

---

## Lisensi

MIT — lihat [`LICENSE`](LICENSE).

Proyek ini dibuat sebagai tugas besar (proposal proyek akhir) untuk keperluan
portofolio pendidikan.
