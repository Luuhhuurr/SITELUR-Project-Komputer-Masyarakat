# ADR-0003 — Lapisan handler, service, dan repository

- Status: Diterima
- Tanggal: 2026-12-20
- Penentu: Tim Pengembang (perbaikan arsitektur sebelum publikasi portofolio)

## Konteks

Versi pertama aplikasi menaruh seluruh logika pada lapisan handler Axum:
handler menerima request, memvalidasi DTO, menjalankan kueri SQLx, dan
memetakan hasil ke respons HTTP. Hal ini terjadi karena proyek awalnya
dibangun untuk prototipe proposal.

Problemanya:

1. **Aturan bisnis tidak punya tempat tinggal.** Pemeriksaan "penjualan tidak
   boleh melebihi stok" tertanam di dalam closure handler, sehingga tidak
   dapat diuji tanpa Spin up server dan database.
2. **Batas transaksi tidak jelas.** Beberapa handler membuka beberapa
   transaksi terpisah untuk satu operasi bisnis, sehingga kondisi setengah
   selesai (data tertulis, ledger belum) bisa terjadi.
3. **Uji otomatis sulit.** Sebagian besar pengujian awal adalah uji manual
   lewat skenario acceptance shell, karena tidak ada unit test yang bisa
   memanggil aturan bisnis secara langsung.

## Keputusan

Backend dibagi menjadi empat lapisan dengan tanggung jawab tunggal:

```
handler  → service  → repository  → PostgreSQL
   ↓         ↓            ↓
 parsing   aturan      SQL murni
 DTO       bisnis      (tanpa aturan)
```

| Lapisan | Tanggung jawab | Larangan |
|---|---|---|
| `handler` | Parsing HTTP, ekstraksi path/query/body, pemetaan status & envelope respons, authorize guard. | Tidak boleh menjalankan SQL, tidak boleh memuat aturan bisnis. |
| `service` | Orkestrasi use case, **[batas transaksi](#batas-transaksi)**, pemanggilan domain & repository, audit. | Tidak boleh bergantung pada Axum (`HttpRequest`, `State`, `Path`). |
| `repo` | Kueri SQL, pemetaan baris ke struct. | Tidak boleh memuat aturan bisnis (tidak boleh menolak transaksi). |
| `domain` | Fungsi murni: produktivitas, berat layak jual, saldo ledger, validasi koreksi, perhitungan analitik. | Tidak boleh mengakses I/O apa pun. |

### Batas transaksi

Satu use case = satu transaksi. `service` membuka transaksi pada awal use case
dan menutupnya pada akhir. Seluruh effect — data utama, baris `stok_ledger`,
dan `audit_log` — ditulis dalam transaksi yang sama. Bila salah satu gagal,
semuanya dibatalkan.

Ini adalah implementasi langsung dari aturan bisnis BR-15 ("Semua penulisan
data + ledger + audit dalam satu transaksi DB").

### Keterbatasan yang disadari

- `service` tidak bergantung pada framework HTTP, tetapi `service` juga tidak
  murni: ia butuh `PgPool`. Uji service memakai database uji, bukan mock.
- Pemeriksaan validasi yang tidak butuh I/O (mis. "butir tidak boleh negatif")
  tetap ditulis sebagai fungsi `domain` murni agar dapat diuji tanpa database.

## Konsekuensi

**Positif**

- Aturan bisnis dapat diuji langsung: `apps/api/tests/validasi_service.rs`
  menguji 7 kasus validasi service tanpa menjalankan server.
- Konsistensi data terjamin oleh BR-15 yang sekarang ditegakkan di satu tempat.
- `handler` menjadi tipis dan mudah dibaca; Adding endpoint baru tidak
  berarti menulis ulang logika bisnis.
- Pertumbuhan endpoint (dari 39 ke 42) tidak menambah kompleksitas handler.

**Negatif**

- File dan modul bertambah; navigasi satu use case melewati beberapa berkas.
- Penambahan boilerplate: untuk operasi sederhana, menulis service +
  repository menimbulkan kode berulang yang sebelumnya satu fungsi.
- Pengalaman pengembangan lebih berat bagi kontributor baru yang belum
  membaca PRD.

## Alternatif yang ditolak

| Alternatif | Alasan ditolak |
|---|---|
| Tetap handler saja, tambah unit test handler | Handler memerlukan `State<PgPool>` dan middleware auth; uji menjadi integrasi, bukan unit. |
| Repository generik (`Repository<T>`) | Abstraksi berlebihan untuk 12 tabel dengan bentuk baris berbeda-beda. |
| Service sebagai trait + implementasi | Hanya satu implementasi; trait tidak menambah fleksibilitas nyata. |
| CQRS (perintah dan kueri terpisah) | Kompleksitas event sourcing tidak sepadan dengan skala satu BUMDes. |

## Referensi

- PRD §7.1 (Prinsip Arsitektur), §7.5 (Aliran Request), §8.2 (Daftar Endpoint)
- `apps/api/src/service/` — `produksi.rs`, `persediaan.rs`, `penjualan.rs`
- `apps/api/src/handler/` — lapisan HTTP tipis
- `apps/api/tests/validasi_service.rs` — uji validasi service
