# ADR-0004 — Modul analitik berbasis statistik deterministik

- Status: Diterima
- Tanggal: 2026-12-20
- Penentu: Tim Pengembang (perbaikan arsitektur sebelum publikasi portofolio)

## Konteks

PRD v1.0 §4.3 menyebut prediksi dan machine learning sebagai **non-goal**
(batasan lingkup), dengan alasan data operasional satu BUMDes belum cukup
untuk pelatihan model.

Gbarnlabs ini, aplikasi pada dasarnya hanya menampilkan rekap: berapa butir,
berapa kg, berapa omzet. Penguji dari proposal sering bertanya
"bagaimana kalau produksi turun?" dan "kapan stok habis?" — pertanyaan yang
jawabannya bisa dihitung dari data yang sudah ada, tanpa model prediktif.

## Keputusan

Menambahkan modul analitik yang menjawab pertanyaan tersebut dengan
**statistik deterministik**, bukan prediksi.

### Endpoint

`GET /api/v1/analitik/insight?dari=&sampai=` mengembalikan satu dokumen
berisi lima bagian:

| Bagian | Isi | Metode |
|---|---|---|
| `periode` | Rentang analisis, jumlah hari, jumlah hari tercatat | penjumlahan |
| `produksi` | Total butir/kg, rata-rata harian, perubahan persen antar periode, arah tren, deret waktu dengan rata-rata bergerak 7 hari | rata-rata bergerak |
| `stok` | Saldo, kg masuk/keluar per hari, **hari pasok**, perkiraan tanggal habis, status | linear extrapolation |
| `anomali` | Hari yang menyimpang dari rata-rata (nilai, deviasi, jenis) | z-score ambang 2 |
| `kelengkapan` | Persentase hari yang tercatat, daftar hari kosong | pencacahan |
| `kesehatan` | Skor 0–100 dari empat komponen berbobot | pembobotan |

### Prinsip

1. **Deterministik.** Input yang sama selalu menghasilkan output yang sama.
   Tidak ada model, tidak ada bobot yang dilatih, tidak ada keacakan.
2. **Terbaca.** Setiap angka disertai komponen atau keterangan sehingga
  .manusia dapat memeriksa bagaimana angka itu diperoleh.
3. **Dapat diuji.** Seluruh perhitungan berada di
   `apps/api/src/analitik/perhitungan.rs` sebagai fungsi murni tanpa I/O,
   dan diuji dengan unit test.
4. **Berlabel, bukan menyimpulkan.** "Proyeksi" selalu disebut proyeksi dan
   selalu menyebut asumsi ("dengan laju rata-rata 30 hari terakhir"), bukan
  ories.

### Skor kesehatan bisnis

| Komponen | Bobot | Dasar |
|---|---|---|
| Tren produksi | 0,35 | Perubahan rata-rata butir harian dibanding periode sebelumnya |
| Kecukupan stok | 0,30 | Hari pasok relatif terhadap target 14 hari |
| Kelengkapan pencatatan | 0,20 | Persentase hari yang punya catatan produksi |
| Konsistensi penjualan | 0,15 | Stabilitas volume penjualan harian (koefisien variasi) |

Skor akhir dipetakan ke mutu: `baik` (≥80), `cukup` (60–79,99),
`perlu perhatian` (<60).

## Konsekuensi

**Positif**

- Pertanyaan dari penguji ("bagaimana kalau produksi turun?") dapat dijawab
  secara terukur dan dapat ditunjukkan lewat antarmuka.
- Tidak ada ketergantungan baru: seluruhnya dihitung di Rust dengan pustaka
  standar.
- Non-goal "tidak ada ML" tetap terjaga, sehingga PRD dan implementasi tidak
  bertentangan.

**Negatif**

- Empat komponen skor tidak memakai produktivitas; produktivitas dilaporkan
  terpisah sebagai KPI utama karena nilainya bergantung pada populasi ayam,
  yang bisa berubah karena penempatan batch baru.
- Proyeksi stok memakai asumsi laju konstan sehingga kurang akurat bila
  pola penjualan berubah tajam. Karena itu hasilnya diberi label proyeksi
  dan accompanied asumsi eksplisit, bukan ditampilkan sebagai kepastian.
- Ambang z-score 2,0 adalah pilihan; pada data dengan banyak hari kosong,
  anomali dapat muncul lebih banyak dari yang diharapkan.
- Menambah satu endpoint dan satu halaman, sehingga jumlah endpoint naik dari
  39 ke 42.

## Alternatif yang ditolak

| Alternatif | Alasan ditolak |
|---|---|
| Regresi linear atau ARIMA untuk proyeksi | Data satu BUMDes terlalu sedikit dan tidak terversi; model menambah kompleksitas tanpa bukti manfaat. |
| Menambah pustaka ML (linfa, smartcore) | Melanggar non-goal PRD dan menambah dependensi berat. |
| Pustaka statistik eksternal (statrs) | Perhitungan yang dibutuhkan sederhana; implementasi sendiri lebih mudah diuji dan bebas dependensi. |

## Referensi

- PRD §4.3 (Non-Goals) — prediksi/ML tetap non-goal
- `apps/api/src/analitik/perhitungan.rs` — perhitungan murni + unit test
- `apps/api/src/handler/analitik.rs` — endpoint HTTP
- `apps/web/src/pages/AnalitikPage.tsx` — halaman antarmuka
