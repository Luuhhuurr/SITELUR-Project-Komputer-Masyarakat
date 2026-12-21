# Kebijakan Keamanan

SITELUR (Sistem Informasi Pengelolaan Telur) adalah sistem informasi untuk
BUMDes Guyub Rukun, Desa Telgawah. Dokumen ini menjelaskan cara melaporkan
kerentanan pada repositori ini, versi yang mendapat dukungan, dan bagaimana
insiden ditangani.

---

## 1. Melaporkan Kerentanan

**Jangan membuka issue publik untuk melaporkan kerentanan.** Issue publik
memberi tahu orang lain bahwa masalahnya ada sebelum ada perbaikannya.

Gunakan salah satu cara berikut:

1. **Issue privat** pada repositori ini: buka tab Issues, tekan tombol
   "New issue", lalu pilih "New security advisory" (Security issue) dan
   isi formulirnya. Isi hanya ringkasan singkat, dampak, dan langkah
   reproduksi.
2. **GitHub Private Vulnerability Reporting**, bila fitur itu belum aktif
   pada repositori: hubungi maintainer secara pribadi (alamat surel
   tercantum pada profil GitHub `@Luuhhuurr`) untuk meminta tautan
   pelaporan.

Yang perlu disertakan:

| Bagian | Isi |
|---|---|
| Ringkasan | Apa yang salah dan di mana letaknya |
| Dampak | Bagaimana kerentanan itu berulang pada kondisi nyata |
| Langkah reproduksi | Langkah yang dapat diikuti orang lain |
| Saran perbaikan | Usulan solusi, bila ada |

Yang tidak perlu disertakan: data warga, data pelanggan nyata, atau kredensial
yang dipakai pada sistem yang berjalan. Cukup deskripsi minimal yang
memungkinkan validasi.

Respons yang diharapkan:

| Waktu | Tindakan |
|---|---|
| 1 sampai 3 hari kerja | Konfirmasi penerimaan laporan |
| 7 hari kerja | Tanggapan awal berisi penilaian awal dan rencana penanganan |
| Setelah perbaikan | Perbaikan dipublikasikan beserta kredit |
| Tidak dapat ditindaklanjuti | Penjelasan singkat alasan penolakan |

---

## 2. Versi yang Didukung

| Versi | Status | Jalur Dukungan |
|---|---|---|
| 0.1.x (branch `main`) | Didukung | Perbaikan keamanan dan perbaikan bug |

Belum ada rilis jangka panjang. Karena repositori ini masih tahap prototipe
akademik, seluruh perbaikan keamanan yang masuk akan diterapkan ke branch
`main`.

---

## 3. Ruang Lingkup Keamanan

Hal yang dianggap kerentanan:

- Otorisasi yang tidak tepat, misalnya pengguna dengan peran tertentu dapat
  mengakses data atau endpoint di luar haknya (pelanggaran matriks hak akses
  pada PRD bagian 3.2).
- Kebocoran data sensitif: kata sandi yang dapat dibaca kembali, data warga
  atau pelanggan nyata yang bocor ke log, respons API, atau tangkapan layar.
- Pengabaian aturan bisnis yang berdampak pada integritas data stok, misalnya
  manipulasi stok tanpa jejak audit, atau pendaftaran penjualan melebihi stok
  tersedia.
- Injeksi SQL, path traversal, atau benturan sesi pada endpoint yang dapat
  dijangkau pengguna.
- Konfigurasi bawaan yang lemah pada berkas yang pernah masuk ke repositori,
  misalnya `JWT_SECRET` pada berkas contoh.

Hal yang **tidak** dianggap kerentanan pada tahap ini:

- Performa lambat atau penggunaan sumber daya yang boros, selama tidak
  menghentikan layanan.
- Denial of service yang membutuhkan sumber daya besar tanpa batas.
- Temuan pada dependensi yang sudah dilaporkan ke maintainer upstream.
- Keluhan usability atau kebenaran laporan.

---

## 4. Penanganan Insiden

1. **Konfirmasi** laporan dan nilai dampaknya.
2. **Terapkan mitigasi** sementara bila dampak besar, misalnya menonaktifkan
   endpoint terkait.
3. **Perbaiki** pada branch terpisah, lengkapi dengan regression test.
4. **Tinjau** perubahan terhadap bagian 3 (ruang lingkup) dan bagian 11
   (keamanan) pada PRD.
5. **Rilis** perbaikan ke branch `main` dan catat perubahannya pada
   `CHANGELOG.md`.
6. **Publikasikan** ringkasan tanpa detail yang bisa dipakai penyerang,
   bila kerentanan sudah berasal dari kode yang publik.

---

## 5. Catatan Penting

- **Proyek pendidikan.** SITELUR adalah prototipe untuk proposal proyek akhir
  mahasiswa, bukan produk produksi. Kode dan dokumentasi di sini belum
  pernah diaudit keamanan secara independen, dan belum memenuhi standar
sertifikasi untuk penggunaan produksi.
- **Data demo bersifat fiktif.** Seluruh data pada `seed` adalah data
  rekaan. Jangan memasukkan data warga, data pelanggan, atau data keuangan
  nyata ke dalam repositori.
- **Kredensial.** `JWT_SECRET` pada berkas contoh `.env.example` hanya
  untuk pengembangan lokal. Ganti nilainya pada setiap lingkungan yang
  dapat diakses orang lain.
- **Akses database.** Gunakan akun PostgreSQL dengan hak paling kecil yang
  diperlukan. Jangan memakai akun `postgres` superuser untuk aplikasi.
- **Cadangan data.** Lakukan pencadangan `pg_dump` secara berkala. chiffrage
  volume cadangan dengan mekanisme yang disediakan penyedia hosting.

---

## 6. Pengakuan

Laporan yang valid, terperinci, dan disertai bukti) akan diakui dalam
`CHANGELOG.md` pada rilis perbaikan terkait, kecuali bila pelapor memilih
tetap anonim.
