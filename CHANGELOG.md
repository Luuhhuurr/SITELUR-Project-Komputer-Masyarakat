# Changelog

Semua perubahan penting pada SITELUR dicatat di berkas ini.

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/),
dan proyek ini memakai [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> Versi mengikuti siklus proposal proyek akhir. `0.1.0` adalah baseline
> yang dipresentasikan. Versi `0.2.0` di bawah merangkum penyempurnaan
> arsitektur dan dokumentasi yang dilakukan setelah umpan balik dari dosen
> pembimbing.

## [Belum Rilis] — 0.2.0 (disiapkan)

### Ditambahkan

- **Modul analitik** (`GET /api/v1/analitik/insight`) yang menghitung tren
  produksi dengan rata-rata bergerak 7 hari, proyeksi stok dengan asumsi laju
  konstan, deteksi anomali berbasis z-score, kelengkapan pencatatan, dan
  skor kesehatan bisnis berbobot.
- **Lapisan service** pada backend: handler → service → repository, sehingga
  aturan bisnis dapat diuji tanpa menjalankan server.
- **Dokumentasi OpenAPI 3.1** lengkap dengan Swagger UI interaktif di
  `/docs` dan spec JSON di `/api/v1/openapi.json`. Seluruh 42 operasi HTTP
  terdokumentasi beserta skema request dan responsnya.
- **Pengujian integrasi** memakai `tower::Service::oneshot` untuk memverifikasi
  rute, health check, readiness, dan penolakan akses tanpa token.
- **Pengujian validasi service** yang memeriksa 7 kasus validasi sebelum
  menyentuh basis data.
- **Halaman Analitik** pada frontend dengan grafik tren, proyeksi stok,
  daftar anomali, dan kartu skor kesehatan.
- **Dokumentasi keputusan arsitektur** (`docs/adr/`) berisi empat ADR:
  buku besar stok append-only, angka turunan dihitung di database, pembagian
  lapisan handler/service/repository, dan modul analitik deterministik.
- **Changelog, templat pull request, dan CONTRIBUTING** yang diperbarui.
- **Cakupan pengujian pada CI** (cargo-llvm-cov dan @vitest/coverage-v8)
  beserta unggahan laporan cakupan sebagai artefak.
- **Pemindaian CodeQL** untuk Rust dan JavaScript/TypeScript.

### Diperbaiki

- Tombol "Muat ulang" pada dasbor sebelumnya tidak memiliki penangan
  klik sehingga tidak melakukan apa pun.
- **Komponen Tab** kini memakai konteks untuk menyusun `id` dan
  `aria-labelledby`, sehingga beberapa grup tab pada satu halaman tidak lagi
  saling tumpang tindih.
- **Dialog Modal** kini mengunci fokus di dalam dialog, mengembalikan fokus
  ke pemicu saat ditutup, dan dapat ditutup dengan tombol Escape.
- **Halaman Persediaan** kini meminta konfirmasi sebelum menyetujui usulan
  koreksi stok, lengkap dengan ringkasan tanggal, stok fisik, saldo sistem,
  selisih, dan alasan.
- **Halaman Pengguna** kini memberi peringatan bahwa reset sandi langsung
  mencabut kata sandi lama.
- Grafik produksi dan omzet kini menyertakan ringkasan teks untuk pembaca
  layar, dan elemen visual grafik ditandai `aria-hidden`.
- Pemetaan galat SQL PostgreSQL ke kode galat aplikasi yang lebih informatif.

### Keamanan

- Pembatasan laju pada endpoint login untuk memperlambat serangan tebak
  kata sandi.
- `request_id` pada setiap permintaan dan log terstruktur dalam format JSON.
- Endpoint health mengembalikan 503 ketika basis data tidak dapat dijangkau.
- **Pemisahan akun**: akun demo dipisahkan dari akun produksi.

## [0.1.0] — 2026-11-24

### Ditambahkan

- Rilis pertama SITELUR: backend Rust/Axum dengan PostgreSQL, frontend
  React/TypeScript, modul produksi, persediaan, penjualan, laporan,
  dashboard, pengguna, dan audit.
- PRD v1.0, ERD, runbook operasional, dan kontrak API terpusat.
- 12 skenario acceptance (AT-01…AT-12) plus verifikasi peramban headless.

[Belum Rilis]: https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/compare/v0.2.0...HEAD
[0.1.0]: https://github.com/Luuhhuurr/SITELUR-Project-Komputer-Masyarakat/releases/tag/v0.1.0
