# ADR-0001 — Buku besar stok append-only

- Status: Diterima
- Tanggal: 2026-11-24
- Penentu: Tim Pengembang (proposal proyek akhir Bab II)

## Konteks

BUMDes mencatat telur setiap hari: produksi menambah stok, penjualan
(realisasi pesanan) mengurangi stok, dan sesekali ada selisih fisik karena
telur rusak di perjalanan. Proses lama menyimpan stok sebagai satu angka pada
tabelringkasan yang kemudian di-`UPDATE` setiap kali ada transaksi.

Model "satu angka yang selalu berubah" menimbulkan tiga masalah nyata:

1. Selisih stok tidak dapat direkonsiliasi. Angka saat ini hanya menyatakan
   "sekarang ada 123 kg", tidak pernah menjelaskan mengapa berubah dari 120 kg.
2. Jejak audit harus dibuat manual pada tabel terpisah (`audit_log`), dan
   bisa tidak sinkron dengan perubahan stok bila penulisan gagal di tengah jalan.
3. Riwayat produksi yang dikoreksi menghapus bukti asal. Setelah koreksi,
   tidak ada cara mengetahui produksi berapa kg pada hari itu sebelum koreksi.

## Keputusan

Stok tidak disimpan sebagai nilai yang dapat diubah. Setiap perubahan stok
menambah satu baris baru pada tabel `stok_ledger` yang memuat:

| Kolom | Isi |
|---|---|
| `delta_kg` | Selisih berat (boleh negatif) |
| `saldo_setelah` | Saldo stok sesudah baris ini diterapkan |
| `jenis` | Sumber perubahan: `produksi`, `penjualan`, `koreksi`, `saldo_awal`, `pembatalan` |
| `ref_tipe`, `ref_id` | Rujukan ke dokumen asal (produksi, pesanan, koreksi) |
| `dibuat_pada`, `dicatat_oleh` | Jejak audit dasar |

Saldo saat ini bukan kolom yang disimpan, melainkan hasil penjumlahan seluruh
`delta_kg`. Kolom `saldo_setelah` disimpan sebagai denormalisasi supaya
histori saldo dapat dibaca tanpa menggulung seluruh tabel, dan diverifikasi
kepada pembanding saat penulisan.

Penulisan ledger dikunci dengan `pg_advisory_xact_lock(20260101)` agar dua
transaksi bersamaan tidak menghitung `saldo_setelah` dari basis yang sama.

## Konsekuensi

**Positif**

- Selisih stok dapat direkonsiliasi: kointegrasi difference antara saldo
  fisik dan jumlah seluruh delta.
- Jejak audit diperoleh gratis — setiap perubahan stok sudah memiliki baris
  yang menimestamp siapa dan kapan.
- Riwayat tidak dapat "dihapus diam-diam" karena tabel tidak pernah di-`UPDATE`.
- Pembatalan produksi atau pesanan cukup menambah baris pembalik, bukan
  menghapus baris asal.

**Negatif**

- Tabel `stok_ledger` tumbuh cepat. Untuk satu BUMDes dengan 2.000 ayam,
  volume tahunan realistis berada di beberapa ribu baris — masih sangat kecil
  dibanding kapasitas PostgreSQL.
- Setiap pembacaan saldo_current perlu menjumlahkan baris. INDEX parsial pada
  `tanggal` membuat penjumlahan ini tetap cepat; bila dataset tumbuh sampai
  ratusan ribu baris, pertimbangkan tabel saldo harian sebagai cache.
- Aplikasi harus lebih teliti dalam menentukan "baris pembalik" — kode tidak
  boleh menghapus baris yang pernah ditulis.

## Alternatif yang ditolak

| Alternatif | Alasan ditolak |
|---|---|
| Kolom `stok_kg` pada tabel produksi, di-`UPDATE` | Hilang jejak alasan selisih; koreksi menghapus bukti. |
| Tabel saldo harian plus tabel mutasi | Dua sumber kebenaran; harus dijaga sinkron secara manual dan rawan berbeda. |
| Trigger database untuk mutasi | Logika bisnis tersembunyi di dalam DB, sulit diuji, dan tidak konsisten dengan aturan BR-01…BR-15 di service. |

## Referensi

- PRD §5 (Aturan Bisnis) BR-04, BR-05, BR-06, BR-09, BR-14
- PRD §6.3 (Index & Constraint Penting)
- `apps/api/src/service/persediaan.rs` — penerapan aturan ledger
