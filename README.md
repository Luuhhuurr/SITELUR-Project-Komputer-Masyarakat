# SITELUR

[![CI](https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/actions/workflows/ci.yml/badge.svg)](https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/actions/workflows/ci.yml)

**Si**stem **In**formasi **Telur** — sistem informasi pengelolaan produksi, persediaan,
dan penjualan telur untuk BUMDes Guyub Rukun, Desa Telgawah, Kabupaten Kendal.

Dibangun sebagai proyek portofolio mahasiswa Teknik Informatika UNNES: satu aplikasi
web full-stack dengan backend Rust dan frontend React, disertai PRD lengkap, skema
basis data, pengujian otomatis, dan pipeline CI.

---

## Ringkasan

| Aspek | Pilihan |
|---|---|
| Backend | Rust 1.89+ · Axum 0.8 · Tokio · SQLx 0.8 · PostgreSQL 16 |
| Frontend | React 19 · TypeScript 5 · Vite 7 · Tailwind CSS v4 · TanStack Query/Table |
| Autentikasi | Argon2id + JWT (HS256) · RBAC tiga peran |
| Dokumentasi | Kontrak API terpusat di [`shared/CONTRACT.md`](shared/CONTRACT.md) |
| Pengujian | `cargo test` (unit domain) · Vitest + Testing Library · skenario acceptance AT-01…AT-12 |

Dokumen pendukung:

| Berkas | Isi |
|---|---|
| [`docs/PRD.md`](docs/PRD.md) | Product Requirements Document v1.0 — 15 bagian, aturan bisnis BR-01…BR-15, 12 skenario acceptance |
| [`docs/ERD.md`](docs/ERD.md) | Entitas, kolom, index, dan keputusan desain basis data |
| [`docs/RUNBOOK.md`](docs/RUNBOOK.md) | Panduan operasi: menjalankan, mencadangkan, memulihkan |
| [`shared/CONTRACT.md`](shared/CONTRACT.md) | Kontrak API yang menjadi sumber kebenaran bersama backend & frontend |

---

## Cara menjalankan

### Cara tercepat — Docker Compose

```bash
cp .env.example .env
# ganti JWT_SECRET di .env dengan nilai acak minimal 32 karakter
docker compose up --build
```

| Layanan | Alamat |
|---|---|
| Aplikasi web | http://localhost:8081 |
| API | http://localhost:8080/api/v1 |
| Health check | http://localhost:8080/health |
| PostgreSQL | `localhost:5432` (`sitelur` / `sitelur` / db `sitelur`) |

Compose menjalankan tiga layanan secara berurutan: `seed` (migrasi skema + mengisi
akun demo dan data operasional), lalu `api` yang menunggu `seed` selesai, lalu `web`
yang menunggu `api` lolos health check. Seed bersifat idempoten, jadi `docker compose
up` berulang kali tidak menggandakan data.

### Cara lokal (backend & frontend terpisah)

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

Vite mem-proxy `/api` ke `http://localhost:8080`, jadi tidak perlu konfigurasi CORS
saat pengembangan. Bila porta API atau web perlu diganti (mis. porta sudah dipakai
proses lain), setel `VITE_API_PROXY_TARGET` untuk target proxy dan `PORT` untuk API:

```bash
# backend pada porta 8090
PORT=8090 CORS_ORIGIN=http://localhost:5174 cargo run

# frontend pada porta 5174, mengarahkan proxy /api ke API porta 8090
VITE_API_PROXY_TARGET=http://localhost:8090 npx vite --port 5174
```

`VITE_API_PROXY_TARGET` hanya berlaku untuk server pengembangan Vite; pada build
produksi `VITE_API_URL` yang menentukan alamat API yang dipanggil browser.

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

Seed membuat tiga pengguna. Seluruh kata sandi memenuhi aturan minimal yang
disyaratkan dan **hanya untuk keperluan demonstrasi**.

| Peran | Username | Kata sandi | Hak akses |
|---|---|---|---|
| Petugas | `petugas` | `petugas123` | Catat produksi, populasi, pesanan, realisasi penjualan, mengusulkan koreksi stok |
| Pengurus | `pengurus` | `pengurus123` | Semua hak petugas + setujui/tolak koreksi, saldo awal, batalkan pesanan, koreksi produksi, kelola pengguna, lihat jejak audit |
| Admin | `admin` | `admin123` | Sama dengan pengurus; disiapkan sebagai akun operator teknis (seed, migrasi, backup, troubleshooting) |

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

- **handler** — parsing HTTP, validasi DTO, pemetaan status ke envelope respons.
- **service** — orkestrasi transaksi; seluruh aturan bisnis BR-01…BR-15 ditegakkan di sini.
- **repository** —query SQL murni; tidak pernah memuat aturan bisnis.
- **domain** — fungsi murni yang dapat diuji tanpa basis data (perhitungan produktivitas,
  berat layak jual, saldo ledger, validasi koreksi).

### Keputusan desain yang perlu dijelaskan saat presentasi

1. **Buku besar stok append-only.** Stok tidak disimpan di tabel yang dapat di-`UPDATE`.
   Setiap perubahan menambah baris `stok_ledger` berisi `delta_kg` + `saldo_setelah`.
   Konsekuensinya: selisih stok dapat direkonsiliasi tanpa menghapus bukti, dan jejak
   audit diperoleh gratis.
2. **Angka turunan dihitung database.** `berat_layak_jual_kg`, `produktivitas_pct`,
   `total`, dan `selisih_kg` adalah kolom `GENERATED ALWAYS AS … STORED`, sehingga tidak
   bisa salah tulis.
3. **Aturan bisnis ditegakkan berlapis.** Validasi di DTO (422), invariant di database
   (`CHECK`), dan authorization di service (403) — bukan hanya di UI.
4. **Kontrak API tunggal.** `shared/CONTRACT.md` mendefinisikan 39 endpoint beserta bentuk
   payload; `apps/web/src/types/api.ts` mencerminkannya. Keduanya di-review manual agar
   tidak menyimpang.

---

## Struktur repositori

```
SITELUR/
├── apps/
│   ├── api/            # Backend Rust
│   │   ├── migrations/ # Skema PostgreSQL (versi bernomor)
│   │   └── src/        # handler · service · repository · domain · auth
│   └── web/            # Frontend React
│       └── src/        # pages · components · context · hooks · lib
├── docs/               # PRD, ERD, runbook
├── shared/             # Kontrak API
├── scripts/            # utilitas repo (pemindai teks, skenario uji, verifikasi peramban)
├── docker-compose.yml
└── Makefile
```

---

## Pengujian

```bash
cd apps/api && cargo test     # unit domain (9 test: perhitungan & aturan dasar)
cd apps/web && npm test       # Vitest + Testing Library (24 test)
bash scripts/run_acceptance.sh # skenario acceptance AT-01…AT-12 terhadap API yang berjalan
```

Pengujian unit domain berjalan tanpa basis data. Skenario acceptance dijalankan
terhadap API sungguhan dengan basis data uji tersendiri, sehingga dapat
memverifikasi aturan bisnis yang melibatkan transaksi, ledger stok, dan RBAC.

### Verifikasi di peramban sungguhan

Dua skrip di `scripts/` menjalankan verifikasi menyeluruh tanpa bergantung pada
paket npm tambahan:

| Skrip | Fungsi |
|---|---|
| `scripts/run_acceptance.sh` | Menyiapkan basis data uji baru (migrasi + akun awal), menyalakan API, lalu menjalankan 12 skenario acceptance (AT-01…AT-12) melalui `scripts/e2e_acceptance.py`. Basis data uji tidak pernah dihapus otomatis. |
| `scripts/browser_check.mjs` | Menjalankan Microsoft Edge headless lewat Chrome DevTools Protocol, masuk ke aplikasi, memverifikasi lima halaman, dan menyimpan tangkapan layar ke `docs/screenshots/`. |

```bash
bash scripts/run_acceptance.sh          # skenario penerimaan end-to-end
node scripts/browser_check.mjs          # verifikasi peramban + tangkapan layar
```

Keduanya memakai pustaka standar saja (`urllib` pada Python, `fetch` + `WebSocket`
bawaan Node), sehingga dapat dijalankan pada lingkungan tanpa akses registries.

---

## Lisensi

Dibuat sebagai tugas besar (proposal proyek akhir) untuk keperluan portofolio
pendidikan.
