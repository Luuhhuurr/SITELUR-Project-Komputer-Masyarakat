# Runbook — SITELUR

Panduan operasional untuk caretaker (pengurus BUMDes yang mengelola server) dan
pengembang. Tulisannya sengaja sederhana agar dapat diikuti tanpa latar belakang
teknis yang mendalam.

---

## 1. Menjalankan layanan

### Docker Compose (lingkungan produksi)

```bash
cd /opt/sitelur
docker compose up -d
docker compose ps          # pastikan db healthy, seed Exited(0), api & web Up
docker compose logs -f api # lihat log API
```

Layanan berjalan berurutan: `seed` (migrasi + isi data demo, lalu keluar dengan
kode 0), `api` (menunggu seed selesai), lalu `web` (menunggu API sehat). Status
`seed: Exited (0)` adalah normal, bukan kegagalan.

Perintah yang sering dipakai:

| Tujuan | Perintah |
|---|---|
| Restart API setelah perubahan env | `docker compose restart api` |
| Lihat log 200 baris terakhir | `docker compose logs --tail=200 api` |
| Rebuild image setelah update kode | `docker compose up -d --build` |
| Hentikan semua (data tetap aman di volume) | `docker compose down` |

Volume `pgdata` menyimpan basis data. `docker compose down -v` **menghapus** basis
data — jangan pernah memakai `-v` tanpa backup terlebih dahulu.

### Lokal (pengembangan)

```bash
docker compose up -d db
cd apps/api && cargo run --bin migrate && cargo run
cd apps/web && npm install && npm run dev
```

---

## 2. Membuat cadangan (backup)

Basis data adalah satu-satunya aset yang tidak bisa dibangun ulang. Backup harian
disarankan.

```bash
# Dump seluruh basis data
docker compose exec -T db pg_dump -U sitelur -d sitelur | gzip > backup-$(date +%F).sql.gz

# Periksa file backup: pastikan ukurannya wajar (tidak 0 byte)
ls -lh backup-*.sql.gz
```

Menjalankan backup otomatis setiap malam (crontab user `postgres`/root):

```bash
0 1 * * * cd /opt/sitelur && docker compose exec -T db pg_dump -U sitelur -d sitelur | gzip > /opt/sitelur/backup-$(date +\%F).sql.gz
```

Politika retensi yang disarankan: simpan 30 hari terakhir, hapus yang lebih lama.

### Memulihkan dari cadangan

```bash
gunzip -c backup-2026-11-30.sql.gz | docker compose exec -T db psql -U sitelur -d sitelur
```

Pastikan API sedang berhenti selama pemulihan agar tidak ada penulisan yang bentrok.

---

## 3. Memulihkan dari kegagalan

| Gejala | Langkah |
|---|---|
| Container db tidak healthy | `docker compose logs db` — cek volume disk; `docker compose restart db` |
| API error saat start | `docker compose logs api` — biasanya `DATABASE_URL` salah atau migrasi belum dijalankan |
| "password authentication failed" | Pastikan `POSTGRES_PASSWORD` di `docker-compose.yml` sama dengan yang dipakai `DATABASE_URL` |
| Frontend 502 / proxy error | API belum siap; cek `docker compose ps` |
| Tampilan data lama setelah update | Hard reload browser (cache service worker) lalu logout/login |

---

## 4. Operasional harian

### Menambah pengguna

Gunakan menu **Pengguna** di aplikasi (peran admin). Bila akses admin
hilang, buat pengguna lewat SQL:

```bash
docker compose exec db psql -U sitelur -d sitelur
```

Buat hash Argon2id terlebih dahulu di mesin pembangun:

```bash
python scripts/hash_password.py "kata-sandi-baru"
```

Lalu masukkan hash ke `users`:

```sql
INSERT INTO users (username, nama_pengguna, kata_sandi_hash, peran)
VALUES ('operator', 'Operator Warung', '<HASH>', 'petugas');
```

Menonaktifkan pengguna (tanpa menghapus riwayat): `UPDATE users SET aktif = false WHERE username = '...';`

### Rekonsiliasi stok

1. Petugas mencatat stok fisik di menu **Persediaan** dan mengusulkan koreksi,
   disertai alasan.
2. Pengurus menyetujui lewat menu koreksi.
3. Setelah disetujui, backend menulis baris baru ke `stok_ledger` bertipe
   `koreksi` sehingga saldo sistem mengikuti stok fisik.
4. Selisih **tidak pernah dihapus** — baris ledger lama tetap ada sebagai bukti.


### Mengoreksi kesalahan input produksi atau penjualan

Data produksi dan penjualan **tidak dapat dihapus** — itu disengaja untuk menjaga
integritas riwayat. Yang dilakukan adalah mencatat koreksi stok yang
memperbaiki saldo, atau melakukan penyesuaian pada periode berikutnya.

---

## 5. Pemeliharaan berkala

| Frekuensi | Pekerjaan |
|---|---|
| Harian | Pastikan backup basis data berhasil (periksa ukuran file) |
| Mingguan | Tinjau `docker compose logs` untuk galat berulang; rotasi log |
| Bulanan | `docker image prune -f`; perbarui image Postgres bila ada tambalan keamanan |
| Semester | Uji pemulihan backup di mesin terpisah (restore drill) |

---

## 6. Pemantauan

Titik pemeriksaan yang tersedia:

```bash
curl -fsS http://localhost:8080/api/v1/health
# {"data":{"status":"ok","versi":"0.1.0","database":"ok"}}
```

Status `degraded` berarti API hidup tetapi basis data tidak dapat dijangkau —
periksa kontainer db.

---

## 7. Eskalasi

| Masalah | Tindakan |
|---|---|
| Basis data tidak dapat dijangkau | Cek kontainer db dan `docker compose logs db`; bila volume rusak, pulihkan dari backup. |
| Selisih stok tidak cocok | Bandingkan saldo sistem di menu Persediaan dengan hasil timbang; ajukan koreksi lewat menu koreksi. |
| Pengguna terkunci | Admin dapat mengatur ulang kata sandi lewat menu Pengguna. |
| Aplikasi tidak dapat diakses | `docker compose ps`, lalu `docker compose logs api`. |

## 8. Pengaman

- Ganti `JWT_SECRET` pada setiap lingkungan; minimal 32 karakter acak.
  ```bash
  openssl rand -base64 48
  ```
- Jangan pernah memasukkan `.env` ke repositori; berkas `.env` sudah masuk `.gitignore`.
- Batasi akses port PostgreSQL ke jaringan internal; di produksi jangan
  mempublikasikan `5432` ke internet.
- Pengguna yang berhenti bekerja: set `aktif = false`, jangan menghapus barisnya.
- Rotasi kata sandi minimal tiap 6 bulan atau saat ada dugaan kebocoran.
