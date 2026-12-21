## Ringkasan

<!-- Jelaskan perubahan ini dalam 2-4 kalimat. -->

## Jenis perubahan

- [ ] Perbaikan galat (bug fix)
- [ ] Fitur baru
- [ ] Refactor (tanpa perubahan perilaku)
- [ ] Dokumentasi
- [ ] Infrastruktur / CI

## Area yang terdampak

- [ ] `apps/api` — backend Rust
- [ ] `apps/web` — frontend React
- [ ] `apps/api/migrations` — skema basis data
- [ ] `shared/CONTRACT.md` — kontrak API
- [ ] `docs/` — PRD, ERD, ADR, runbook
- [ ] Infrastruktur (Docker, CI, skrip)

## Verifikasi

Centang yang benar-benar dijalankan:

- [ ] `cd apps/api && cargo test`
- [ ] `cd apps/api && cargo clippy --all-targets -- -D warnings`
- [ ] `cd apps/web && npm test`
- [ ] `cd apps/web && npm run build`
- [ ] `cd apps/web && npm run lint`
- [ ] `bash scripts/run_acceptance.sh`
- [ ] `node scripts/browser_check.mjs`

Bila perubahan menyentuh migrasi basis data, sebutkan cara memverifikasi
kompabilitas ke belakang (data lama tetap terbaca?):

<!-- Tulis di sini. -->

## Aturan bisnis yang terpengaruh

Sebutkan nomor BR-01…BR-15 yang berkaitan, atau "tidak ada" bila tidak ada.
Bila aturan berubah, jelaskan juga apakah PRD dan `shared/CONTRACT.md` sudah
diperbarui pada PR yang sama.

<!-- Tulis di sini. -->

## Tangkapan layar

<!-- Wajib untuk perubahan UI. Sisipkan tangkapan layar sebelum/sesudah. -->

## ChecklistPull request

- [ ] Kode mengikuti gaya yang berlaku di berkas (`cargo fmt`, `npm run lint`)
- [ ] Pengujian ditambahkan atau diperbarui bila perilakunya berubah
- [ ] Dokumentasi diperbarui (PRD, ERD, ADR, CONTRACT, README) bila relevan
- [ ] Tidak ada data demo, token, atau kata sandi yang ikut ter-commit
- [ ] Migrasi baru bersifat idempoten bila dapat dijalankan berulang kali
