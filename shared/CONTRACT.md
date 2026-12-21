# Kontrak API SITELUR — v1

Sumber kebenaran bersama antara `apps/api` (Rust) dan `apps/web` (React).
Seluruh endpoint berawalan `/api/v1`. Semua body memakai `application/json`.

## Aturan umum

| Aspek | Ketentuan |
|---|---|
| Autentikasi | Header `Authorization: Bearer <token>` pada semua endpoint kecuali `/auth/login`, `/auth/refresh`, `/health`, `/ready`, `/docs`, dan `/api/v1/openapi.json`. |
| Token | JWT berumur 8 jam, memuat `sub` (id user), `peran`, `nama`, `exp`, `iat`, `jti`. |
| Role | `petugas` (input harian), `pengurus` (monitor + koreksi + kelola pengguna), `admin` (semua). |
| Tanggal | `"YYYY-MM-DD"`. Timestamp: ISO-8601 dengan `Z`. |
| Angka | `numeric` Postgres dikirim sebagai JSON **number** (bukan string). |
| Pagination | Query `halaman` (1-based) dan `per_halaman` (default 25, maks 100). |

### Bentuk respons sukses

```jsonc
// tunggal
{ "data": { ... } }

// daftar
{ "data": [ ... ], "meta": { "total": 128, "halaman": 1, "per_halaman": 25 } }
```

### Bentuk respons error

```json
{
  "kode": "VALIDASI_GAGAL",
  "pesan": "Data yang dikirim tidak valid.",
  "detail": { "berat_rusak_kg": ["Berat telur rusak tidak boleh melebihi berat total."] }
}
```

| `kode` | HTTP | Kapan |
|---|---|---|
| `VALIDASI_GAGAL` | 422 | Field tidak valid (pesan per-field ada di `detail`). |
| `TIDAK_DITEMUKAN` | 404 | Entitas tidak ada. |
| `KONFLIK` | 409 | Aturan bisnis dilanggar (mis. penjualan melebihi stok, popup sudah direalisasikan). |
| `AKSES_DITOLAK` | 403 | Role tidak berwenang. |
| `TIDAK_TERAUTENTIKASI` | 401 | Token hilang, kedaluwarsa, atau login gagal. |
| `KESALAHAN_SERVER` | 500 | Error tak terduga (isi `pesan` generik). |

### Konvensi kolom "Role"

| Nilai | Arti |
|---|---|
| `semua` | Semua pengguna yang sudah login (petugas, pengurus, admin). |
| `petugas+` | Petugas, pengurus, atau admin. |
| `pengurus` | Pengurus atau admin. |
| `admin` | Hanya admin. |
| `—` | Tanpa autentikasi. |

## Ringkasan endpoint

| Metode | Path | Role | Keterangan |
|---|---|---|---|
| POST | `/auth/login` | — | Login. |
| POST | `/auth/refresh` | semua | Token baru. |
| POST | `/auth/logout` | semua | Logout sisi klien. |
| GET | `/auth/me` | semua | Profil pengguna aktif. |
| POST | `/auth/change-password` | semua | Ganti kata sandi. |
| GET | `/pengguna` | pengurus | Daftar pengguna. |
| POST | `/pengguna` | pengurus | Buat pengguna. |
| PATCH | `/pengguna/{id}` | pengurus | Ubah peran/status/nama. |
| POST | `/pengguna/{id}/reset-password` | pengurus | Reset kata sandi. |
| GET | `/populasi` | semua | Riwayat populasi. |
| POST | `/populasi` | petugas+ | Catat populasi. |
| GET | `/produksi` | semua | Daftar produksi. |
| POST | `/produksi` | petugas+ | Catat produksi (menambah stok). |
| GET | `/produksi/{id}` | semua | Detail produksi. |
| PUT | `/produksi/{id}` | pengurus | Koreksi produksi (menyesuaikan ledger). |
| DELETE | `/produksi/{id}` | pengurus | Batalkan produksi (ledger pembalik). |
| GET | `/persediaan/stok` | semua | Saldo stok saat ini. |
| GET | `/persediaan/ledger` | semua | Buku besar stok. |
| POST | `/persediaan/saldo-awal` | pengurus | Set stok awal periode. |
| POST | `/persediaan/rekonsiliasi` | petugas+ | Usulan koreksi stok. |
| GET | `/persediaan/koreksi` | semua | Daftar koreksi. |
| POST | `/persediaan/koreksi/{id}/setujui` | pengurus | Terapkan koreksi. |
| POST | `/persediaan/koreksi/{id}/tolak` | pengurus | Tolak koreksi. |
| GET | `/persediaan/ringkasan` | semua | Rekap persediaan per periode. |
| GET | `/pesanan` | semua | Daftar pesanan. |
| POST | `/pesanan` | petugas+ | Buat pesanan (tidak menyentuh stok). |
| GET | `/pesanan/{id}` | semua | Detail pesanan + realisasinya. |
| PATCH | `/pesanan/{id}` | petugas+ | Ubah pesanan (hanya draft/menunggu). |
| POST | `/pesanan/{id}/batal` | pengurus | Batalkan pesanan. |
| POST | `/pesanan/{id}/realisasi` | petugas+ | Serahkan telur (memotong stok). |
| GET | `/penjualan` | semua | Daftar transaksi penjualan. |
| GET | `/penjualan/omzet` | semua | Rekap omzet. |
| GET | `/dashboard/ringkasan` | semua | KPI ringkas. |
| GET | `/dashboard/produksi-grafik` | semua | Deret waktu produksi. |
| GET | `/laporan/produksi` | semua | Rekap produksi. |
| GET | `/laporan/persediaan` | semua | Rekap persediaan. |
| GET | `/laporan/penjualan` | semua | Rekap penjualan + omzet. |
| GET | `/laporan/kelengkapan` | semua | Persentase hari yang tercatat. |
| GET | `/laporan/export` | semua | Ekspor CSV (`jenis` = produksi\|persediaan\|penjualan). |
| GET | `/analitik/insight` | semua | Insight operasional: tren, proyeksi stok, anomali, kelengkapan, skor kesehatan. |
| GET | `/audit` | pengurus | Riwayat perubahan. |
| GET | `/referensi/alasan-koreksi` | semua | Master alasan koreksi. |

Endpoint di luar prefiks `/api/v1`:

| Metode | Path | Role | Keterangan |
|---|---|---|---|
| GET | `/health` | — | Health check (juga tersedia di `/api/v1/health`). |
| GET | `/ready` | — | Readiness check. |
| GET | `/api/v1/openapi.json` | — | Dokumen OpenAPI 3.1. |
| GET | `/docs` | — | Swagger UI interaktif. |

Total: **35 jalur unik** dan **42 operasi HTTP** di bawah `/api/v1`, ditambah
`/health` dan `/ready` — seluruhnya terdokumentasi di `/api/v1/openapi.json`.

## Payload detail

### Auth

```jsonc
// POST /auth/login
{ "username": "petugas", "kata_sandi": "rahasia123" }

// 200
{ "data": {
  "token": "eyJhbGciOi...",
  "token_type": "bearer",
  "expires_in": 28800,
  "user": { "id": 1, "username": "petugas", "nama_pengguna": "Petugas ABK", "peran": "petugas" }
} }

// POST /auth/change-password
{ "kata_sandi_lama": "rahasia123", "kata_sandi_baru": "rahasia456" }

// POST /auth/logout — pencatatan sisi klien; token dibuang di browser.
// 200
{ "data": { "pesan": "Berhasil keluar." } }
```

### Pengguna

```jsonc
// POST /pengguna
{ "username": "operator", "nama_pengguna": "Operator Warung",
  "kata_sandi": "rahasia456", "peran": "petugas" }

// 201
{ "data": { "id": 4, "username": "operator", "nama_pengguna": "Operator Warung",
  "peran": "petugas", "aktif": true, "dibuat_pada": "2026-11-24T08:00:00Z" } }

// PATCH /pengguna/{id} — semua field opsional, hanya yang dikirim yang berubah
{ "nama_pengguna": "Operator Warung 2", "peran": "pengurus", "aktif": false }

// POST /pengguna/{id}/reset-password
{ "kata_sandi": "rahasia456" }
```

### Populasi

```jsonc
// POST /populasi
{ "tanggal": "2026-11-01", "jumlah_ayam": 2000, "catatan": "Penempatan ayam batch kedua" }

// GET /populasi -> data: [{ id, tanggal, jumlah_ayam, catatan, dicatat_oleh, dibuat_pada }]
```

### Produksi

```jsonc
// POST /produksi
{ "tanggal": "2026-11-24", "jumlah_butir": 1180,
  "berat_total_kg": 73.5, "berat_rusak_kg": 1.25,
  "populasi_ayam": 2000, "catatan": "Pengumpulan pagi dan sore digabung." }

// 201
{ "data": {
  "id": 42, "tanggal": "2026-11-24", "jumlah_butir": 1180,
  "berat_total_kg": 73.5, "berat_rusak_kg": 1.25,
  "berat_layak_jual_kg": 72.25, "populasi_ayam": 2000,
  "produktivitas_pct": 59, "catatan": null,
  "dicatat_oleh": { "id": 3, "nama": "Petugas ABK" },
  "dibuat_pada": "2026-11-24T09:12:00Z",
  "stok_setelah": 122.25
} }
```

Query list: `dari`, `sampai` (YYYY-MM-DD), `halaman`, `per_halaman`.

### Persediaan

```jsonc
// GET /persediaan/stok
{ "data": { "saldo_kg": 123, "tanggal_terakhir": "2026-11-30" } }

// POST /persediaan/saldo-awal   (pengurus)
{ "tanggal": "2026-06-01", "jumlah_kg": 50, "catatan": "Saldo awal periode" }

// POST /persediaan/rekonsiliasi
// `catatan` opsional digabung klien ke dalam `alasan` (tabel `koreksi` hanya
// menyimpan satu kolom teks penjelasan).
{ "tanggal": "2026-11-30", "stok_fisik_kg": 123,
  "alasan": "Telur rusak pecah saat pengangkutan." }

// 201
{ "data": {
  "id": 7, "tanggal": "2026-11-30", "stok_fisik_kg": 123,
  "saldo_sistem_kg": 124, "selisih_kg": -1,
  "alasan": "Telur rusak pecah saat pengangkutan.", "status": "usulan",
  "usulan_oleh": { "id": 3, "nama": "Petugas ABK" },
  "disetujui_oleh": null, "dibuat_pada": "2026-11-30T10:00:00Z", "diproses_pada": null
} }

// GET /persediaan/ledger -> data: [
//   { id, tanggal, jenis, ref_tipe, ref_id, delta_kg, saldo_setelah, keterangan,
//     dicatat_oleh: { id, nama }, dibuat_pada }
// ]

// POST /persediaan/koreksi/{id}/tolak
{ "alasan_penolakan": "Selisih akan dihitung ulang minggu depan." }

// GET /persediaan/ringkasan?dari=&sampai=
{ "data": { "saldo_awal_kg": 50, "total_masuk_kg": 104, "total_keluar_kg": 30,
            "total_koreksi_kg": -1, "saldo_akhir_kg": 123,
            "per_bulan": [ { "bulan": "2026-11", "masuk_kg": 104, "keluar_kg": 30, "koreksi_kg": -1, "saldo_akhir_kg": 123 } ] } }
```

### Penjualan

```jsonc
// POST /pesanan
// `status` opsional: "draft" atau "menunggu". Bila tidak dikirim, backend memakai "menunggu".
{ "tanggal_pesanan": "2026-11-24", "tanggal_perkiraan": "2026-11-26",
  "pelanggan_kode": "P-001", "berat_pesanan_kg": 30, "harga_per_kg": 28000,
  "status": "menunggu", "catatan": "Dikirim pagi" }

// 201
{ "data": { "id": 5, "kode": "PSN-20261124-001", "tanggal_pesanan": "2026-11-24",
  "tanggal_perkiraan": "2026-11-26", "pelanggan_kode": "P-001",
  "berat_pesanan_kg": 30, "harga_per_kg": 28000, "total": 840000,
  "status": "menunggu", "catatan": "Dikirim pagi",
  "dibuat_oleh": { "id": 3, "nama": "Petugas ABK" }, "dibuat_pada": "2026-11-24T11:00:00Z",
  "realisasi": [] } }

// POST /pesanan/{id}/realisasi
{ "tanggal": "2026-11-26", "berat_diserahkan_kg": 30, "harga_per_kg": 28000, "catatan": null }

// 201
{ "data": { "id": 12, "tanggal": "2026-11-26", "pesanan_id": 5,
  "berat_diserahkan_kg": 30, "harga_per_kg": 28000, "total": 840000,
  "catatan": null, "dibuat_oleh": { "id": 3, "nama": "Petugas ABK" },
  "dibuat_pada": "2026-11-26T08:00:00Z", "stok_setelah": 94 } }

// GET /pesanan?status=menunggu&dari=&sampai=
// GET /penjualan?dari=&sampai= -> data: [{ id, tanggal, pesanan_id, berat_diserahkan_kg,
//   harga_per_kg, total, catatan, dibuat_oleh, dibuat_pada }]

// GET /penjualan/omzet?dari=&sampai=
{ "data": { "total_omzet": 840000, "total_kg": 30, "jumlah_transaksi": 1,
            "harian": [ { "tanggal": "2026-11-26", "omzet": 840000, "kg": 30 } ] } }
```

### Dashboard

```jsonc
// GET /dashboard/ringkasan
{ "data": {
  "populasi_ayam": 2000, "populasi_tanggal": "2026-11-01",
  "produksi_30_hari": { "butir": 35400, "kg": 2205, "hari_tercatat": 30 },
  "produktivitas_pct": 59,
  "stok_kg": 123,
  "omzet_30_hari": 840000, "omzet_bulan_ini": 840000,
  "pesanan_menunggu": 1, "koreksi_menunggu": 1
} }

// GET /dashboard/produksi-grafik?rentang=30
{ "data": [ { "tanggal": "2026-11-01", "butir": 1180, "kg": 73.5, "produktivitas_pct": 59 } ] }
```

### Laporan

```jsonc
// GET /laporan/produksi?dari=&sampai=
{ "data": { "total_butir": 35400, "total_kg": 2205, "total_rusak_kg": 37.5,
  "rata_rata_produktivitas_pct": 59, "hari_tercatat": 30, "total_hari": 30,
  "per_bulan": [ { "bulan": "2026-11", "butir": 35400, "kg": 2205,
    "rusak_kg": 37.5, "rata_produktivitas_pct": 59, "hari_tercatat": 30 } ] } }

// GET /laporan/persediaan?dari=&sampai=  -> sama seperti /persediaan/ringkasan

// GET /laporan/penjualan?dari=&sampai=
{ "data": { "total_omzet": 840000, "total_kg": 30, "jumlah_transaksi": 1,
  "per_bulan": [ { "bulan": "2026-11", "omzet": 840000, "kg": 30, "transaksi": 1 } ] } }

// GET /laporan/kelengkapan?dari=&sampai=
{ "data": { "total_hari": 30, "hari_tercatat": 28, "persentase": 93.33, "hari_kosong": [ "2026-11-12" ] } }
```

### Analitik

```jsonc
// GET /analitik/insight?dari=2026-11-01&sampai=2026-11-30
{ "data": {
  "periode": { "dari": "2026-11-01", "sampai": "2026-11-30",
                "total_hari": 30, "hari_tercatat": 28 },
  "produksi": { "total_butir": 33040, "total_kg": 2059.5,
                "rata_butir_harian": 1180, "rata_kg_harian": 73.55,
                "perubahan_pct": -4.2, "arah_tren": "menurun",
                "titik": [ { "tanggal": "2026-11-01", "butir": 1180, "kg": 73.5,
                             "rata_berjalan_7": 1172.4 } ] },
  "stok": { "saldo_kg": 123.5, "kg_masuk_harian": 73.55, "kg_keluar_harian": 30,
            "hari_pasok": 4.1, "perkiraan_habis_pada": "2026-12-04",
            "status": "memadai" },
  "anomali": [ { "tanggal": "2026-11-12", "jenis": "produksi_tinggi",
                 "nilai": 1620, "deviasi": 2.4, "keterangan": null, "kg": 99.5 } ],
  "kelengkapan": { "persentase": 93.33, "hari_tercatat": 28, "total_hari": 30,
                   "hari_kosong": [ "2026-11-12" ] },
  "kesehatan": { "skor": 78.4, "mutu": "cukup",
                 "komponen": [ { "nama": "Produktivitas", "skor": 82.0,
                                 "bobot": 0.3, "catatan": null } ] } } }
```

Semua perhitungan bersifat deterministik: tren memakai rata-rata bergerak 7 hari,
proyeksi stok memakai asumsi laju keluar rata-rata, anomali memakai z-score
ambang 2, dan skor kesehatan menjumlahkan empat komponen berbobot (tren produksi
0,35 · kecukupan stok 0,30 · kelengkapan pencatatan 0,20 · konsistensi
penjualan 0,15).

### Audit & referensi

```jsonc
// GET /audit?entitas=produksi&entitas_id=42
{ "data": [ { "id": 1, "pengguna": { "id": 3, "nama": "Petugas ABK" },
  "aksi": "create", "entitas": "produksi", "entitas_id": 42,
  "data_lama": null, "data_baru": { "jumlah_butir": 1180 },
  "alamat_ip": "127.0.0.1", "dibuat_pada": "2026-11-24T09:12:00Z" } ],
  "meta": { "total": 1, "halaman": 1, "per_halaman": 25 } }

// GET /referensi/alasan-koreksi
{ "data": [ { "kode": "telur_rusak", "label": "Telur rusak pecah atau tidak layak jual" } ] }

// GET /health
{ "data": { "status": "ok", "versi": "0.2.0", "database": "ok" } }
```

## Aturan bisnis yang harus dijalankan server

| ID | Aturan |
|---|---|
| BR-01 | `populasi_ayam >= 1` pada produksi. |
| BR-02 | `berat_layak_jual = berat_total_kg - berat_rusak_kg`. |
| BR-03 | `berat_layak_jual >= 0`. |
| BR-04 | Produksi menambah stok sebesar `berat_layak_jual`. |
| BR-05 | Realisasi penjualan mengurangi stok sebesar `berat_diserahkan_kg`. |
| BR-06 | `saldo_akhir = saldo_awal + Σ masuk - Σ keluar + Σ koreksi`. |
| BR-07 | `produktivitas_pct = jumlah_butir / populasi_ayam * 100` (2 desimal). |
| BR-08 | `selisih = stok_fisik - saldo_sistem`. |
| BR-09 | Koreksi menyamakan saldo sistem dengan stok fisik. |
| BR-10 | `total = berat * harga_per_kg`, dibulatkan ke rupiah terdekat. |
| BR-11 | Pesanan `draft`/`menunggu`/`batal` **tidak** mengubah stok. |
| BR-12 | Penjualan melebihi stok tersedia → `KONFLIK` (409). |
| BR-13 | Koreksi tanpa alasan (min. 5 karakter) → `VALIDASI_GAGAL`. |
| BR-14 | Koreksi hanya berpengaruh ke stok setelah status `diterima`. |
| BR-15 | Semua penulisan (data + ledger + audit) dalam **satu transaksi** DB. |

## Query parameter common

| Parameter | Tipe | Default |
|---|---|---|
| `dari`, `sampai` | tanggal `YYYY-MM-DD` | — |
| `halaman` | integer ≥ 1 | 1 |
| `per_halaman` | integer 1..100 | 25 |
