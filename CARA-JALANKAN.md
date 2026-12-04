# Cara Menjalankan SITELUR

## Cara tercepat (Docker)

Butuh Docker Desktop yang sudah berjalan.

```bash
cd "b:/Latihan Golang,Rust/Project Komnas/SITELUR"
cp .env.example .env
```

Buka `.env`, ganti baris `JWT_SECRET` dengan teks acak minimal 32 karakter, lalu jalankan:

```bash
docker compose up --build
```

Tunggu sampai muncul log "SITELUR API berjalan di ...".

Compose menjalankan `seed` lebih dulu (migrasi skema + isi akun demo dan data
operasional), lalu menyalakan `api`, lalu `web`. Jadi tidak perlu menjalankan
seed manual — cukup tunggu sampai halaman terbuka.

Buka di browser:

| Halaman | Alamat |
|---|---|
| Aplikasi | http://localhost:8081 |
| API | http://localhost:8080/api/v1 |
| Cek server | http://localhost:8080/health |

Masuk dengan akun demo:

| Peran | Username | Kata sandi |
|---|---|---|
| Petugas | `petugas` | `petugas123` |
| Pengurus | `pengurus` | `pengurus123` |
| Admin | `admin` | `admin123` |

Gunakan akun `pengurus` agar semua halaman (termasuk Pengguna dan Jejak Audit) bisa dibuka.

**Menghentikan:** tekan `Ctrl+C` di terminal, atau `docker compose down`.

---

## Cara manual (kalau Docker tidak bisa dipakai)

Butuh Rust 1.89+, Node.js 20+, dan PostgreSQL 16.

**Terminal 1 — backend**

```bash
cd "b:/Latihan Golang,Rust/Project Komnas/SITELUR"
docker compose up -d db
cp .env.example .env
# ganti JWT_SECRET di .env (minimal 32 karakter)

cd apps/api
cargo run --bin seed
cargo run
```

**Terminal 2 — frontend**

```bash
cd "b:/Latihan Golang,Rust/Project Komnas/SITELUR/apps/web"
npm install
npm run dev
```

Buka http://localhost:5173, lalu masuk dengan akun demo di atas.

Vite mem-proxy permintaan `/api` ke API, jadi tidak perlu mengatur CORS saat pengembangan.

> Di Git Bash, `cargo` mungkin belum terbaca. Jalankan sekali:
> `export PATH="/c/Users/M S I/.cargo/bin:/c/msys64/ucrt64/bin:$PATH"`

> Kalau porta 8080 atau 5173 sudah dipakai proses lain, jalankan API di 8090 dan web di 5174:
> ```bash
> # terminal 1
> cd apps/api && PORT=8090 CORS_ORIGIN=http://localhost:5174 cargo run
> # terminal 2
> cd apps/web && VITE_API_PROXY_TARGET=http://localhost:8090 npx vite --port 5174
> ```
> Lalu buka http://localhost:5174.

---

## Kalau aplikasi berhenti sendiri

Aplikasi bisa mati mendadak tanpa error di log. Penyebabnya biasanya **prosesnya dijalankan dari sesi Claude Code**: saat sesi berakhir, proses latar ikut dibunuh. Ini bukan bug SITELUR.

**Cek dulu mana yang mati:**

```bash
curl -s -o /dev/null -w "web %{http_code}\n" http://localhost:5174/
curl -s http://localhost:8090/health
```

| Hasil | Arti | Yang harus dilakukan |
|---|---|---|
| web `000`, API `{"status":"ok"}` | Hanya frontend mati | Jalankan ulang dev server (satu perintah di bawah). |
| web `000`, API `000` | Keduanya mati | Jalankan ulang backend dan frontend. |
| API `{"status":"ok"}` tapi halaman kosong | Frontend hidup, proxy salah target | Pastikan `VITE_API_PROXY_TARGET` menunjuk porta API yang benar. |

**Restart frontend:**

```bash
cd "b:/Latihan Golang,Rust/Project Komnas/SITELUR/apps/web"
VITE_API_PROXY_TARGET=http://localhost:8090 npx vite --port 5174
```

**Restart backend** (terminal terpisah, `Ctrl+C` dulu bila masih ada instance lama):

```bash
cd "b:/Latihan Golang,Rust/Project Komnas/SITELUR/apps/api"
PORT=8090 CORS_ORIGIN=http://localhost:5174 cargo run
```

**Agar tidak terulang**, jalankan dari terminal Anda sendiri (bukan lewat sesi Claude), atau pakai `docker compose up -d` yang jalan di background dan tidak terpengaruh sesi apa pun.

**Membersihkan proses sisa.** API kadang masih hidup sebagai proses terpisah meski terminalnya sudah ditutup. Untuk melihat dan menghentikannya:

```bash
netstat -ano | grep ":8090"          # cari kolom PID terakhir
tasklist //FI "IMAGENAME eq sitelur-api.exe"
taskkill //PID <PID> //F
```

---

## Kalau ada yang gagal

| Gejala | Penyebab & solusi |
|---|---|
| `Environment variable JWT_SECRET wajib diisi` | `.env` belum dibuat atau `JWT_SECRET` kurang dari 32 karakter. |
| `Environment variable DATABASE_URL wajib diisi` | `.env` belum dibuat, atau jalankan perintah dari direktori yang salah. |
| `could not connect to server` saat start | PostgreSQL belum jalan: `docker compose up -d db`. |
| Halaman kosong / "Gagal memuat data" | API belum jalan. Cek http://localhost:8080/health. |
| `npm run dev` gagal | Jalankan `npm install` dulu di `apps/web`. |
| Perubahan kode tidak muncul | Vite sudah otomatis hot-reload; untuk Rust, hentikan proses (`Ctrl+C`) lalu `cargo run` ulang. |

---

## Perintah pintasan

`make help` menampilkan daftar lengkap. Yang sering dipakai:

```bash
make db-up        # nyalakan PostgreSQL
make migrate     # terapkan skema
make seed        # isi data demo
make test        # cargo test + vitest
make lint        # cek format & tipe
make build       # build versi produksi
```

## Struktur singkat

```
apps/api    -> backend Rust (Axum + SQLx + PostgreSQL)
apps/web    -> frontend React + TypeScript + Vite
shared/     -> kontrak API (sumber kebenaran bersama)
docs/       -> PRD, ERD, RUNBOOK, tangkapan layar
scripts/    -> skenario uji, verifikasi peramban, pemindai teks
```
