# ERD — SITELUR

Dokumen ini memakai kembali sumber skema yang sesungguhnya ada di
`apps/api/migrations/`. Bila ada ketidaksesuaian antara dokumen ini dan migrasi,
**yang benar adalah migrasi** — perbarui dokumen ini.

## Ringkasan relasi

```
users ──< populasi ──< produksi
  │          │           │
  │          │           └─< (ledger stok via ref_tipe='produksi')
  │          │
  │          └──────────< (ledger stok via ref_tipe='saldo_awal')
  │
  ├──< stok_ledger
  ├──< pesanan ──< penjualan
  ├──< koreksi
  └──< audit_log
```

`stok_ledger` adalah buku besar append-only: setiap baris menyimpan `delta_kg`
(perubahan stok) dan `saldo_setelah` (saldo stok sesudah perubahan itu). Stok
tidak pernah disimpan di tabel terpisah yang dapat diubah, sehingga selisih
antara stok fisik dan stok sistem selalu dapat direkonsiliasi tanpa menghapus
bukti.

Modul analitik (M-10) tidak menambah tabel atau kolom baru: seluruh insight
diturunkan dari `produksi`, `stok_ledger`, `pesanan`, dan `penjualan` yang
sudah ada, dihitung pada lapisan aplikasi (`apps/api/src/analitik/`).

## Entitas

### users

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGSERIAL | PK |
| username | VARCHAR(50) | UNIQUE, wajib |
| nama_pengguna | VARCHAR(100) | Nama lengkap untuk tampilan |
| kata_sandi_hash | TEXT | Hash Argon2id (PHC) |
| peran | peran | `petugas` / `pengurus` / `admin` |
| aktif | BOOLEAN | Nonaktifkan tanpa menghapus riwayat |
| dibuat_pada / diperbarui_pada | TIMESTAMPTZ | Waktu kedaluwarsa |

### populasi

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGSERIAL | PK |
| tanggal | DATE | Tanggal pencatatan populasi |
| jumlah_ayam | INTEGER | >= 1 |
| catatan | TEXT | Keterangan bebas |
| dicatat_oleh | BIGINT | FK → users(id) |

### produksi

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGSERIAL | PK |
| tanggal | DATE | Tanggal produksi |
| jumlah_butir | INTEGER | >= 0 |
| berat_total_kg | NUMERIC(12,3) | >= 0 |
| berat_rusak_kg | NUMERIC(12,3) | <= berat_total_kg (BR-03) |
| berat_layak_jual_kg | NUMERIC(12,3) | **GENERATED**: total − rusak |
| populasi_ayam | INTEGER | Denominator produktivitas |
| produktivitas_pct | NUMERIC(6,2) | **GENERATED**: butir / populasi × 100 |
| populasi_id | BIGINT | FK → populasi(id), opsional |
| dicatat_oleh | BIGINT | FK → users(id) |

Boleh ada lebih dari satu entri produksi per hari (asumsi A-05); agregasi
dilakukan per tanggal pada query laporan, bukan dibatasi index unik.

### stok_ledger

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGSERIAL | PK |
| tanggal | DATE | Tanggal transaksi stok |
| jenis | jenis_ledger | `saldo_awal` / `masuk` / `keluar` / `koreksi` |
| ref_tipe | ref_tipe | `saldo_awal` / `produksi` / `penjualan` / `koreksi` |
| ref_id | BIGINT | Id baris acuan |
| delta_kg | NUMERIC(12,3) | Bertanda: + menambah, − mengurangi |
| saldo_setelah | NUMERIC(12,3) | Saldo stok setelah delta ini |
| keterangan | TEXT | Keterangan |
| dicatat_oleh | BIGINT | FK → users(id) |

Constraint: baris selain `koreksi` wajib punya `ref_tipe` dan `ref_id`.

### pesanan

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGSERIAL | PK |
| kode | VARCHAR(20) | UNIQUE, contoh `PSN-2026-0001` |
| tanggal_pesanan | DATE | |
| tanggal_perkiraan | DATE | Tanggal serah terima rencana |
| pelanggan_kode | VARCHAR(20) | Kode pelanggan, opsional |
| berat_pesanan_kg | NUMERIC(12,3) | > 0 |
| harga_per_kg | NUMERIC(14,2) | > 0 |
| total | NUMERIC(16,2) | **GENERATED**: berat × harga |
| status | status_pesanan | `draft`/`menunggu`/`diserahkan`/`lunas`/`batal` |
| dibuat_oleh | BIGINT | FK → users(id) |

### penjualan

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGSERIAL | PK |
| tanggal | DATE | Tanggal penjualan |
| pesanan_id | BIGINT | FK → pesanan(id), opsional (penjualan langsung) |
| berat_diserahkan_kg | NUMERIC(12,3) | > 0 |
| harga_per_kg | NUMERIC(14,2) | > 0 |
| total | NUMERIC(16,2) | **GENERATED** |
| dibuat_oleh | BIGINT | FK → users(id) |

Penjualan dengan `pesanan_id` terisi ikut menurunkan status pesanan
(`diserahkan` → `lunas`).

### koreksi

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGSERIAL | PK |
| tanggal | DATE | |
| stok_fisik_kg | NUMERIC(12,3) | Hasil timbang fisik |
| saldo_sistem_kg | NUMERIC(12,3) | Saldo sistem saat pengusulan |
| selisih_kg | NUMERIC(12,3) | **GENERATED**: fisik − sistem |
| alasan | TEXT | Wajib, minimal 5 karakter |
| status | status_koreksi | `usulan`/`diterima`/`ditolak`/`dibatalkan` |
| alasan_penolakan | TEXT | Wajib bila status `ditolak` |
| usulan_oleh | BIGINT | FK → users(id) |
| disetujui_oleh | BIGINT | FK → users(id) |
| diproses_pada | TIMESTAMPTZ | |

Stok baru terpengaruh setelah koreksi berstatus `diterima`.

### referensi_alasan_koreksi

Kode dan label alasan koreksi yang sudah disertai (6 butir bawaan). Dipakai
frontend untuk mengisi dropdown alasan.

### audit_log

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGSERIAL | PK |
| pengguna_id | BIGINT | FK → users(id) |
| aksi | VARCHAR(30) | `create`/`update`/`delete`/`login`/`approve`/… |
| entitas | VARCHAR(40) | Nama tabel/entitas |
| entitas_id | BIGINT | Id baris |
| data_lama / data_baru | JSONB | Potret sebelum dan sesudah |
| alamat_ip | VARCHAR(64) | |
| dibuat_pada | TIMESTAMPTZ | |

## Index

| Tabel | Index | Fungsi |
|---|---|---|
| populasi | `ix_populasi_tanggal (tanggal DESC)` | Daftar populasi terbaru |
| produksi | `ix_produksi_tanggal (tanggal DESC, id DESC)` | Rekap harian/bulanan |
| stok_ledger | `ix_stok_ledger_tanggal (tanggal, id)` | Ledger per tanggal |
| stok_ledger | `ix_stok_ledger_jenis (jenis, tanggal DESC)` | Rekap per jenis |
| pesanan | `ix_pesanan_status_tanggal (status, tanggal_pesanan DESC)` | Antrean pesanan |
| penjualan | `ix_penjualan_tanggal (tanggal DESC, id DESC)` | Laporan penjualan |
| koreksi | `ix_koreksi_status_tanggal (status, tanggal DESC)` | Antrean persetujuan |
| audit_log | `ix_audit_log_entitas (entitas, entitas_id)` | Riwayat satu entitas |
| audit_log | `ix_audit_log_waktu (dibuat_pada DESC)` | Audit terbaru |

## Keputusan desain yang perlu dijelaskan saat presentasi

1. **Buku besar append-only, bukan tabel stok mutable.** Kolom `stok_setelah`
   pada tabel stok biasa akan menimpa jejak perubahan. Dengan ledger, koreksi
   selalu menjadi baris baru sehingga bukti selisih tetap utuh.
2. **Kolom GENERATED untuk angka turunan.** `berat_layak_jual_kg`,
   `produktivitas_pct`, `total`, dan `selisih_kg` tidak bisa salah tulis karena
   dihitung database, bukan aplikasi.
3. **Batasan CHECK di level database.** Aturan seperti "telur rusak tidak boleh
   melebihi berat total" dan "alasan koreksi minimal 5 karakter" tetap berlaku
   walaupun ada operasi di luar aplikasi (mis. perbaikan manual via psql).
4. **Tidak ada index unik pada `produksi (tanggal, dicatat_oleh)`** karena
   asumsi A-05 memperbolehkan lebih dari satu entri produksi per hari.
