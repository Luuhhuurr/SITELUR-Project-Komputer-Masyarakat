# PRD — SITELUR
## Sistem Informasi Pengelolaan Telur
### Produk: Produksi, Persediaan, dan Penjualan Telur Berbasis Web
### BUMDes Guyub Rukun, Desa Telgawah, Kecamatan Gunem, Kabupaten Rembang, Jawa Tengah

| Atribut | Nilai |
|---|---|
| Versi dokumen | 1.0 (draft untuk pengumpulan data) |
| Status | Final untuk implementasi — telah diselaraskan dengan kode pada repositori ini |
| Jenis | Perancangan Sistem Informasi / Proposal Proyek Akhir |
| Program studi | S1 Teknik Informatika, FMIPA, Universitas Negeri Semarang (UNNES) |
| Produk | SITELUR (Sistem Informasi Pengelolaan Telur) |
| Jumlah | 8 halaman (1 cover + 7 isi) |
| Tanggal dokumen | Desember 2026 |

---

## 1. Ringkasan Eksekutif

### 1.1 Masalah

BUMDes Guyub Rukun mengoperasikan usaha ayam petelur di Desa Telgawah. Berdasarkan hasil wawancara tertulis melalui WhatsApp dengan Ketua BUMDes (melalui Bendahara) pada 20 dan 24 November 2026, pencatatan operasional selama ini dilakukan di buku tulis:

- produksi telur dicatat harian dalam satuan **butir**, lalu ditimbang dalam satuan **kg**;
- telur disortir, lalu dicatat (telur rusak dipisahkan dari telur layak jual);
- stok dihitung **manual**, dan **pernah terjadi selisih stok**;
- penjualan dicatat sesuai pesanan (kg), dan **produksi berubah-ubah** sehingga rekap bulanan sulit ditelusuri;
- pencatatan dilakukan oleh Petugas (**ABK**) menggunakan HP; tersedia HP dan internet di lokasi.

Dampak langsung: rekap lambat, selisih stok tidak dapat direkonsiliasi, dan keputusan diambil berdasarkan catatan yang tidak dapat diverifikasi.

### 1.2 Solusi

SITELUR — aplikasi web internal yang mengintegrasikan **produksi**, **persediaan**, **penjualan**, dan **laporan** untuk telur. Seluruh transaksi operasional dicatat melalui satu antarmuka, stok dihitung otomatis dari buku besar (ledger) yang dapat diaudit, dan selisih stok fisik direkonsiliasi sebagai **koreksi beralasan** — bukan sekadar angka yang diubah.

### 1.3 Sasaran

| # | Sasaran | Ukuran keberhasilan |
|---|---|---|
| S1 | Menyamakan pencatatan produksi, persediaan, dan penjualan pada satu sumber data | 1 sumber data tunggal, 0 buku tulis paralel setelah adopsi |
| S2 | Menghilangkan selisih stok tanpa jejak | 100% selisih memiliki alasan, tanggal, dan petugas |
| S3 | Mempercepat rekap | rekap ≤ 30 detik (dari estimasi ±5 menit manual) |
| S4 | Menjaga kualitas data | ≥ 90% hari dengan pencatatan produksi |
| S5 | Menjaga privasi warga | 0 data pribadi (NIK/nama pelanggan/telepon/wajah) di prototipe |

### 1.4 Non-Tujuan (Non-Goals)

SITELUR **bukan** sistem akuntansi, e-commerce, atau alat analisis prediktif. Batasan ini menjaga ruang lingkup tetap dapat diselesaikan pada skala satu proposal proyek akhir. Daftar lengkap ada di [§4.3](#43-non-goals-batasan-lingkup).

---

## 2. Definisi Istilah

| Istilah | Definisi |
|---|---|
| **Produksi** | Telur yang dikumpulkan dari kandang pada satu tanggal: jumlah butir, berat total, dan berat telur rusak. |
| **Telur layak jual** | Berat total telur dikurangi berat telur rusak. Inilah satuan yang menambah stok. |
| **Populasi** | Jumlah ayam hidup yang tercatat pada satu periode/ tanggal. |
| **Produktivitas** | Rasio jumlah telur (butir) terhadap populasi ayam, dalam persen. |
| **Pesanan** | Permintaan pelanggan beserta berat dan harga. **Belum** mengurangi stok. |
| **Penjualan/Realisasi** | Penyerahan telur kepada pelanggan. **Inilah** yang mengurangi stok. |
| **Stok Fisik** | Berat telur yang benar-benar ada di gudang/embung pada saat penimbangan. |
| **Saldo Sistem** | Stok menurut perhitungan SITELUR. |
| **Selisih** | Selisih = Stok Fisik − Saldo Sistem. |
| **Koreksi** | Penyesuaian saldo sistem agar sama dengan stok fisik, disertai alasan. |
| **Petugas** | Petugas yang melakukan pencatatan harian (kandang/pengawasan). |
| **Pengurus** | Pengurus/pengelola BUMDes yang memantau, memverifikasi, dan mengurus aplikasi. |
| **Periode** | Rentang tanggal untuk laporan (default: bulan berjalan). |
| **BUMDes** | Badan Usaha Milik Desa. |

---

## 3. Pengguna dan Peran

### 3.1 Persona

**P1 — Petugas / ABK**
- Context: mencatat produksi setiap hari setelah pengumpulan telur, menimbang, dan sortir.
- Kebutuhan utama: form input cepat di HP; tidak perlu login ulang berkali-kali; toleransi terhadap salah input harus rendah (sistem menolak).
- Kendala: perangkat HP, jaringan tidak selalu stabil, terbiasa dengan buku tulis.
- Sasaran: pencatatan selesai < 2 menit/hari, tidak perlu menghitung manual.

**P2 — Pengurus BUMDes**
- Context: meninjau laporan harian/bulanan, memeriksa selisih stok, dan mengambil keputusan.
- Kebutuhan utama: dashboard cepat; rekap per periode; jejak audit; koreksi stok harus melalui persetujuan pengurus.
- Kendala: waktu belajar terhadap sistem terbatas; akan memakai aplikasi dari HP atau komputer.
- Sasaran: rekap ≤ 30 detik; semua selisih stok terlihat dan teralasan.

**P3 — Administrator Teknis (kelompok/tim pengembang)**
- Context: pemeliharaan aplikasi, deployment, backup, dan troubleshooting.
- Kebutuhan utama: seed data demo, migrasi database, backup, log.

### 3.2 Matriks Hak Akses (RBAC)

| Aksi | Petugas | Pengurus | Admin |
|---|:--:|:--:|:--:|
| Melihat dashboard & ringkasan | ✔ | ✔ | ✔ |
| Input data produksi | ✔ | ✔ | ✔ |
| Input stok awal (saldo awal periode) | ✘ | ✔ | ✔ |
| Input stok fisik & mengusulkan koreksi | ✔ | ✔ | ✔ |
| **Mengonfirmasi/menolak koreksi stok** | ✘ | ✔ | ✔ |
| Input pesanan & merealisasikan penjualan | ✔ | ✔ | ✔ |
| Membatalkan pesanan | ✘ | ✔ | ✔ |
| Melihat laporan periode | ✔ | ✔ | ✔ |
| Mengelola pengguna & reset kata sandi | ✘ | ✔ | ✔ |
| Melihat riwayat perubahan (audit log) | ✘ | ✔ | ✔ |
| Mengekspor laporan | ✔ | ✔ | ✔ |
| Menghapus/mengoreksi data produksi & penjualan | ✘ | ✔ | ✔ |

Keputusan: **koreksi stok oleh Petugas selalu berupa usulan**, dan baru berlaku terhadap stok setelah **disetujui Pengurus**. Ini menjaga "pemeriksaan penyesuaian stok" oleh pengurus seperti tertulis di Bab I.

### 3.3 Kebutuhan Non-Fungsional per Persona

- **P1**: Bahasa Indonesia, langkah sesedikit mungkin, input angka dengan keypad numerik, simpan draft lokal bila koneksi putus.
- **P2**: Tampilan tabel yang bisa difilter dan diekspor, grafik yang terbaca di layar HP.
- **P3**: lingkungan dapat direproduksi ulang dengan Docker Compose; data demo dapat di-seed ulang dengan aman; migrasi database ter-versioning.

---

## 4. Ruang Lingkup Produk

### 4.1 Modul Fungsional

| ID | Modul | Fungsi | Prioritas |
|---|---|---|---|
| M-01 | **Autentikasi & Pengguna** | Login, sesi, ganti kata sandi, manajemen peran & pengguna | Must |
| M-02 | **Produksi** | Catat jumlah butir, berat total, berat telur rusak, populasi ayam; hitung produktivitas otomatis | Must |
| M-03 | **Persediaan (Ledger Stok)** | Buku besar stok (saldo awal, masuk, keluar, koreksi), stok fisik, selisih, alasan koreksi | Must |
| M-04 | **Penjualan** | Catat pesanan; merealisasikan penyerahan; harga/kg; total; potong stok | Must |
| M-05 | **Dashboard** | Ringkasan populasi, produksi, produktivitas, stok, penjualan + grafik produksi | Must |
| M-06 | **Laporan** | Rekap produksi, persediaan, penjualan, omzet per periode; ekspor | Must |
| M-07 | **Audit Log** | Riwayat perubahan seluruh entitas data | Should |
| M-08 | **Manajemen Populasi** | Riwayat populasi ayam per tanggal sebagai rujukan produktivitas | Should |
| M-09 | **Referensi** | Master alasan koreksi, satuan, harga default | Could |
| M-10 | **Analitik** | Tren produksi (rata-rata bergerak), proyeksi stok, deteksi anomali, kelengkapan pencatatan, skor kesehatan bisnis | Should |

### 4.2 Peta Modul → Layar (terkait rancangan 5 layar pada proposal Bab III)

| Layar | Modul | Isi utama |
|---|---|---|
| Login | M-01 | Nama pengguna + kata sandi |
| Dashboard | M-05 | KPI: populasi, produksi 7/30 hari, produktivitas, stok akhir, omzet; grafik produksi |
| Produksi | M-02 | Form pencatatan harian + riwayat + perhitungan otomatis |
| Persediaan | M-03 | Kartu stok sistem vs stok fisik + input rekonsiliasi + ledger |
| Penjualan | M-04 | Form pesanan & realisasi + daftar transaksi |
| Laporan | M-06 | Rekap per periode + ekspor |
| Analitik | M-10 | Tren produksi, proyeksi stok, anomali, skor kesehatan |
| Pengguna/Audit | M-01, M-07 | *(tambahan terhadap rancangan awal)* |

> **Catatan terhadap proposal:** proposal menyebut lima layar utama. Modul autentikasi, manajemen pengguna, dan audit log merupakan tambahan yang **diperlukan** oleh rumusan sendiri proposal pada Bab IV butir 4.3 ("akun individual, kata sandi yang disimpan secara aman, HTTPS, pembatasan hak akses, riwayat perubahan"). Tanpa modul ini, syarat tersebut tidak dapat dibuktikan pada prototipe.

### 4.3 Non-Goals (Batasan Lingkup)

Tidak akan dibangun dalam versi ini:

1. **Akuntansi lengkap** — buku besar, beban, laba, piutang, pajak. Laporan terbatas pada rekap operasional dan omzet.
2. **Pembayaran & marketplace daring** — tidak ada gateway pembayaran, ongkos kirim, katalog produk publik.
3. **Manajemen pelanggan & pemasaran** — data pelanggan bersifat opsional dan dianonimkan.
4. **Manajemen pakan dan kesehatan ayam** - pakan, kesehatan ayam, DOC (day-old chick), vaksinasi, mortalitas, sensor IoT.
5. **Aplikasi mobile native** — khusus mobile tidak dibuat; hanya PWA responsif.
6. **Multi-tenant / multi-cabang / multi-desa.**
7. **Prediksi, machine learning, dan analisis lanjutan.** Modul M-10 yang
   diimplementasikan adalah **statistik deterministik** (rata-rata bergerak,
   proyeksi linear, z-score, pembobotan skor) — bukan model prediktif yang
   dilatih dari data. Batas ini tetap berlaku: tidak ada pustaka machine
   learning, tidak ada pelatihan model, dan tidak ada klaim akurasi prediksi.
8. **Integrasi API pemerintah** (SIMDES, e-Pupu, DJP).
9. **Surat-menyurat & persetujuan dokumen resmi.**
10. **Mode offline penuh** — lihat [§11.4](#114-mode-offline--sinkronisasi) untuk batasan minimalnya.

---

## 5. Aturan Bisnis

Bagian ini adalah **kontrak** antara Bisnis & Sistem. Seluruh aturan di sini harus dieksekusi di lapisan *service* (bukan hanya di UI), dan diuji otomatis.

### 5.1 Formulasi Inti

```
BR-01  Populasi_ayam  ≥ 1                 (wajib; nilai 0 ditolak)
BR-02  Berat_layak_jual = Berat_total − Berat_rusak
BR-03  Berat_layak_jual ≥ 0                (BR-02 tidak boleh negatif)
BR-04  Stok_masuk_kg  = Berat_layak_jual dari entri produksi pada tanggal tersebut
BR-05  Stok_keluar_kg = Berat_diserahkan dari penjualan berstatus "diserahkan"
BR-06  Saldo_akhir_kg  = Saldo_awal + Σ Stok_masuk − Σ Stok_keluar + Σ Koreksi
BR-07  Produktivitas_% = (Jumlah_butir ÷ Populasi_ayam) × 100   → 2 desimal
BR-08  Selisih_kg      = Stok_fisik_kg − Saldo_sistem_kg
BR-09  Koreksi_kg      = Selisih_kg  →  Saldo_baru = Stok_fisik_kg
BR-10  Total_transaksi = Berat_diserahkan_kg × Harga_per_kg → pembulatan rupiah terdekat
```

### 5.2 Validasi

| ID | Aturan | Pesan galat (id-ID) |
|---|---|---|
| V-01 | Seluruh nilai numerik ≥ 0; data negatif ditolak | "Nilai tidak boleh negatif." |
| V-02 | Populasi ayam ≥ 1 pada pencatatan produksi | "Populasi ayam harus minimal 1 ekor." |
| V-03 | Berat telur rusak ≤ berat total | "Berat telur rusak tidak boleh melebihi berat total." |
| V-04 | Penjualan tidak boleh melebihi stok tersedia (saldo sistem pada tanggal) | "Penjualan melebihi stok tersedia (sisa X kg)." |
| V-05 | Koreksi wajib disertai alasan (min. 5 karakter) | "Alasan koreksi wajib diisi." |
| V-06 | Harga per kg > 0 pada penjualan | "Harga per kg harus lebih dari 0." |
| V-07 | Tanggal transaksi tidak boleh melebihi hari ini | "Tanggal tidak boleh melebihi hari ini." |
| V-08 | Jumlah butir ≤ 1.000.000; berat ≤ 99.999,999 kg (anti-salah ketik) | "Nilai di luar batas wajar." |
| V-09 | Stok fisik ≥ 0 | "Stok fisik tidak boleh negatif." |

### 5.3 Aturan State (Siklus Hidup Entitas)

**Pesanan → Realisasi (M-04)**

```
DRAFT ──submit──▶ MENUNGGU ──serah-terima──▶ DISERAHKAN (potong stok) ──lunas──▶ LUNAS
   │                  │
   └──batal──▶ BATAL │──batal──▶ BATAL
```

- Hanya status `DISERAHKAN` dan `LUNAS` yang **mengurangi stok**.
- Pesanan `DRAFT`/`MENUNGGU`/`BATAL` **tidak** mengubah stok sama sekali.
- Realisasi boleh sebagian (bobot kg sebagian) sehingga satu pesanan dapat menjadi beberapa baris penjualan.
- Pembatalan setelah `DISERAHKAN` **tidak** diizinkan; koreksi dilakukan lewat transaksi pembalik pada ledger dengan alasan (prinsip *append-only*).

**Koreksi Stok (M-03)**

```
USULAN (oleh Petugas) ──setujui──▶ DITERIMA  → diterapkan ke ledger, saldo = stok fisik
       │                         └──tolak──▶ DITOLAK (alasan penolakan wajib)
       └──batal oleh petugas──▶ DIBATALKAN
```

- Koreksi **hanya** dapat dicatat saat stok fisik ditimbang (rekonsiliasi berkala, mis. mingguan).
- Koreksi **tidak** pernah menggantikan penghitungan fisik: sistem tetap menyimpan kedua angka (saldo sistem & stok fisik) beserta selisihnya.

### 5.4 Aturan Privasi & Data

| ID | Aturan |
|---|---|
| D-01 | Prototipe dan data demo **wajib** tanpa NIK, nama pelanggan nyata, alamat pribadi, nomor telepon, dan wajah warga. |
| D-02 | Kolom identitas pelanggan bersifat **opsional**; bila diisi, ditampilkan sebagai kode (mis. "P-001"). |
| D-03 | Log aplikasi **tidak** memuat data sensitif maupun kredensial. |
| D-04 | Halaman daftar pengguna hanya menampilkan peran dan status; kata sandi tidak pernah dapat dibaca kembali. |
| D-05 | Data hanya disimpan seperlunya untuk kebutuhan operasional; masa retensi ditetapkan pada [§12.4](#124-retensi-data--pemusnahan). |

---

## 6. Model Data

### 6.1 ERD

```mermaid
erDiagram
    users ||--o{ produksi : "mencatat"
    users ||--o{ stok_ledger : "mencatat"
    users ||--o{ pesanan : "membuat"
    users ||--o{ penjualan : "merealisasikan"
    users ||--o{ koreksi : "mengusulkan"
    users ||--o{ koreksi : "menyetujui"
    users ||--o{ audit_log : "memicat"
    populasi ||--o{ produksi : "referensi"
    pesanan ||--o{ penjualan : "direalisasikan"
    pesanan ||--o{ koreksi : "referensi"

    users {
        bigserial id PK
        varchar username UK
        varchar nama_pengguna
        varchar kata_sandi_hash
        varchar peran "petugas|pengurus|admin"
        boolean aktif
        timestamptz dibuat_pada
        timestamptz diperbarui_pada
    }
    populasi {
        bigserial id PK
        date tanggal
        int jumlah_ayam
        varchar catatan
        timestamptz dicatat_oleh FK
    }
    produksi {
        bigserial id PK
        date tanggal
        int jumlah_butir
        numeric(12,3) berat_total_kg
        numeric(12,3) berat_rusak_kg
        numeric(12,3) berat_layak_jual_kg "GENERATED"
        int populasi_ayam
        numeric(6,2) produktivitas_pct "GENERATED"
        bigint populasi_id FK
        bigint dicatat_oleh FK
        text catatan
        timestamptz dibuat_pada
    }
    stok_ledger {
        bigserial id PK
        date tanggal
        varchar jenis "SALDO_AWAL|MASUK|KELUAR|KOREKSI"
        varchar ref_tipe "nullable"
        bigint ref_id "nullable"
        numeric(12,3) delta_kg
        numeric(12,3) saldo_setelah
        varchar keterangan
        bigint dicatat_oleh FK
        timestamptz dibuat_pada
    }
    pesanan {
        bigserial id PK
        varchar kode UK
        date tanggal_pesanan
        date tanggal_perkiraan "nullable"
        varchar pelanggan_kode "nullable, anonim"
        numeric(12,3) berat_pesanan_kg
        numeric(14,2) harga_per_kg
        numeric(16,2) total "GENERATED"
        varchar status "DRAFT|MENUNGGU|DISERAHKAN|LUNAS|BATAL"
        text catatan
        bigint dibuat_oleh FK
    }
    penjualan {
        bigserial id PK
        date tanggal
        bigint pesanan_id FK "nullable"
        numeric(12,3) berat_diserahkan_kg
        numeric(14,2) harga_per_kg
        numeric(16,2) total "GENERATED"
        bigint dibuat_oleh FK
        text catatan
    }
    koreksi {
        bigserial id PK
        date tanggal
        numeric(12,3) stok_fisik_kg
        numeric(12,3) saldo_sistem_kg
        numeric(12,3) selisih_kg "GENERATED"
        varchar alasan
        varchar status "USULAN|DITERIMA|DITOLAK|DIBATALKAN"
        text alasan_penolakan "nullable"
        bigint usulan_oleh FK
        bigint disetujui_oleh FK "nullable"
        timestamptz dibuat_pada
        timestamptz diproses_pada "nullable"
    }
    audit_log {
        bigserial id PK
        bigint pengguna_id FK
        varchar aksi "create|update|delete|approve|reject"
        varchar entitas
        bigint entitas_id
        jsonb data_lama "nullable"
        jsonb data_baru "nullable"
        varchar alamat_ip
        timestamptz dibuat_pada
    }
```

### 6.2 Penjelasan Tabel Kunci

| Tabel | Peran | Catatan desain |
|---|---|---|
| `users` | Akun aplikasi | Kata sandi disimpan sebagai hash **Argon2id**. Peran disimpan sebagai enum DB agar filtering dapat di-index. |
| `populasi` | Riwayat populasi ayam | Dipakai sebagai referensi produktivitas; entri baru: default = populasi terakhir ≤ tanggal. |
| `produksi` | Catatan produksi harian | `berat_layak_jual_kg` dan `produktivitas_pct` **GENERATED** di DB agar tidak bisa berbeda dari input (satu sumber kebenaran di tingkat data). |
| `stok_ledger` | Buku besar stok | **Append-only**. Setiap baris adalah delta kg + saldo setelah. Semua perubahan saldo dapat direkonstruksi. |
| `pesanan` | Permintaan pelanggan | Tidak memengaruhi stok. Mendukung pemecahan (satu pesanan → banyak realisasi). |
| `penjualan` | Realisasi penyerahan | Setiap baris memaksa baris `stok_ledger` bertipe `KELUAR`. |
| `koreksi` | Rekonsiliasi stok fisik | Menyimpan ketiga angka (sistem, fisik, selisih) + alasan + status persetujuan. |
| `audit_log` | Jejak perubahan | Ditulis di dalam transaksi DB yang sama dengan perubahan data (atomic). |

### 6.3 Index & Constraint Penting

```sql
CREATE INDEX ix_populasi_tanggal              ON populasi (tanggal DESC);
CREATE INDEX ix_produksi_tanggal              ON produksi (tanggal DESC, id DESC);
CREATE INDEX ix_stok_ledger_tanggal           ON stok_ledger (tanggal, id);
CREATE INDEX ix_stok_ledger_jenis             ON stok_ledger (jenis, tanggal DESC);
CREATE INDEX ix_pesanan_status_tanggal        ON pesanan (status, tanggal_pesanan DESC);
CREATE INDEX ix_penjualan_tanggal             ON penjualan (tanggal DESC, id DESC);
CREATE INDEX ix_koreksi_status_tanggal        ON koreksi (status, tanggal DESC);
CREATE INDEX ix_audit_log_entitas             ON audit_log (entitas, entitas_id);
-- Peluang dari tabel non-partisi: pertimbangkan partitioning stok_ledger per tahun bila data > 5 tahun.
```

> **Catatan (asumsi A-05):** TIDAK ada index unik pada `produksi (tanggal, dicatat_oleh)`. Satu petugas boleh mencatat lebih dari satu entri produksi pada tanggal yang sama; agregasi produksi dilakukan per tanggal saat penyusunan laporan, bukan dibatasi oleh constraint database.

> **Keputusan arsitektur data:** `stok_ledger` memakai model *append-only* (delta + running balance), **bukan** tabel `stok` dengan saldo yang di-`UPDATE`. Alasannya: (a) selisih stok adalah masalah yang *dihapus* pada domain ini — dengan ledger, selisih dapat direkonsiliasi tanpa menghapus bukti; (b) audit trail diperoleh secara gratis; (c) performance di dataset realistis (±1.000 transaksi/bulan) sepenuhnya layak.

---

## 7. Arsitektur Teknis

### 7.1 Prinsip Arsitektur

1. **Domain-first** — logika bisnis (BR-01…BR-15) berada di lapisan *service*, terisolasi dari HTTP dan SQL.
2. **Type-safe end-to-end** — Rust backend dengan tipe kuat; kontrak API didefinisikan sekali di `shared/CONTRACT.md` dan dicerminkan pada tipe TypeScript di `apps/web/src/types/api.ts`, sehingga tidak ada kemungkinan *drift* antara server dan client. Kedua sisi di-*review* manual pada setiap perubahan endpoint.
3. **Testable** — aturan bisnis dapat diuji tanpa HTTP dan tanpa database (unit test pada fungsi domain).
4. **Replaceable** — *layer* DB, HTTP, dan UI dapat diganti tanpa menyentuh *use case*.
5. **Pragmatis untuk skala desa** — satu server, satu database, biaya hosting seminimal mungkin.

### 7.2 Diagram Arsitektur

```mermaid
flowchart LR
    subgraph Client["Perangkat Petugas / Pengurus"]
        WEB["React + TypeScript<br/>(Vite, Tailwind)"]
    end

    subgraph Server["Server (Rust)"]
        AXUM["Axum HTTP Server<br/>Tokio runtime"]
        MW["tower-http<br/>Trace • CORS • Compression"]
        HANDLER["Handler Layer<br/>(DTO ↔ JSON)"]
        SVC["Service Layer<br/>ATURAN BISNIS (BR-01…BR-15)"]
        REPO["Repository Layer<br/>(SQLx, parameterized queries)"]
        AUTH["AuthN/AuthZ<br/>Argon2id • JWT • RBAC guard"]
        DOC["Kontrak API<br/>shared/CONTRACT.md"]
    end

    subgraph Data["Data & Ops"]
        PG[("PostgreSQL 16")]
        FS[("Volume: backup pg_dump")]
    end

    WEB -- "HTTPS / JSON REST" --> AXUM
    AXUM --> MW --> HANDLER --> SVC --> REPO --> PG
    AXUM --> AUTH
    AXUM -. "mengikuti" .-> DOC
    SVC -. "audit_log (same transaction)" .-> REPO
```

### 7.3 Tumpukan Teknologi

**Backend — Rust**

| Komponen | Pilihan | Alasan |
|---|---|---|
| Runtime | **Tokio** (async) | Standar de facto; I/O database & HTTP non-blocking. |
| Web framework | **Axum 0.8** | Ekosistem Tokio, middleware `tower` yang reusable, `Extractor` ergonomis, typing handler yang ketat. |
| Validasi | **serde** + validasi field di DTO | Deserialisasi + pemeriksaan nilai di boundary; galat dikembalikan sebagai `VALIDASI_GAGAL` (422). |
| Database | **SQLx 0.8** (PostgreSQL 16) | Query parameterized (`sqlx::query`) yang diverifikasi saat runtime, sehingga build tidak memerlukan akses ke basis data; prepared statement otomatis. |
| Migrasi | **sqlx-cli** (`sqlx migrate`) | Versi-terbaca, dapat diulang, cocok untuk CI. |
| Autentikasi | **argon2** + **jsonwebtoken** | Hash modern (argon2id) + JWT claims ber-*role*; tidak perlu stateful session store. |
| Dokumentasi | **`shared/CONTRACT.md`** | Kontrak API tunggal: 42 operasi HTTP di bawah `/api/v1`, bentuk payload, kode error, dan matriks peran. Dokumen OpenAPI 3.1 tersedia di `/api/v1/openapi.json` dengan Swagger UI di `/docs`. |
| Middleware | **tower-http** | CORS, tracing, compression. |
| Observabilitas | **tracing** + **tracing-subscriber** | Log terstruktur JSON, `trace_id` per request. |
| Error | enum `AppError` → HTTP status | Satu tipe error, pemetaan status HTTP yang seragam. |
| Testing | `cargo test`, `#[sqlx::test]` | Test integrasi dengan DB terisolasi per-test. |
| Lint/Format | `clippy` + `rustfmt` | Gate wajib di CI. |

**Frontend — TypeScript**

| Komponen | Pilihan | Alasan |
|---|---|---|
| Framework | **React 19 + TypeScript 5** | Ekosistem yang paling matang untuk SPA dasbor. |
| Build | **Vite 7** | Dev server cepat, build ESM modern. |
| Styling | **Tailwind CSS 4** | Sistem design konsisten & cepat, tanpa CSS framework berat. |
| Komponen UI | **Komponen kustom** (Tailwind + helper `cn`) | Source code di repo (bukan dependency) → tema dapat disesuaikan tanpa menambah bobot bundle. |
| Server state | **TanStack Query v5** | Cache, invalidasi, dan sinkronisasi setelah mutasi (pola mutate→invalidate→refetch). |
| Routing | **React Router 7** | Rute terproteksi per peran. |
| Form | **React Hook Form + Zod** | Validasi client yang sama dengan aturan server (Zod schema = satu sumber di frontend). |
| Grafik | **Recharts** | Grafik produksi & penjualan; komponen React, gaya konsisten Tailwind. |
| Table | **TanStack Table** | Sort/filter/paginasi server-side untuk tabel laporan. |
| Date | **date-fns** | Format tanggal id-ID. |
| PWA | **vite-plugin-pwa** (rencana) | Install di HP, cache aset, aplikasi tetap tampil saat offline — masuk backlog iterasi berikutnya. |
| Test | **Vitest + Testing Library**, verifikasi E2E peramban (skrip CDP) | Meningkatkan kualitas. |

**Infrastruktur**

| Komponen | Pilihan | Alasan |
|---|---|---|
| DB | **PostgreSQL 16** (Docker Compose lokal) | Stabil, tipe `numeric` presisi untuk kg & rupiah, `generated` column, JSONB untuk audit. |
| Compose | **Docker Compose** | `db` + `seed` + `api` + `web` dalam satu perintah; image/app reproducible dan akun demo selalu terbentuk otomatis. |
| CI | **GitHub Actions** | Build, test, clippy, fmt, migrasi, build image. |
| Hosting (prototipe/portofolio) | **Railway / Render / Fly.io** + **Neon / Supabase Postgres** | Free tier / low-cost, domain opsional; sesuai Tabel 2 pada proposal (Rp150.000 domain + Rp300.000 hosting). |
| Reverse proxy | **Caddy** atau Nginx | TLS otomatis (Let's Encrypt) → HTTPS wajib (Bab IV §4.3). |

### 7.4 Struktur Repositori (Monorepo)

```
SITELUR/
├── apps/
│   ├── api/                       # Rust — REST API
│   │   ├── Cargo.toml
│   │   ├── migrations/            # sqlx migrations (versioned)
│   │   ├── tests/                 # uji integrasi rute & validasi service
│   │   └── src/
│   │       ├── main.rs            # bootstrap: config, db, router, trace
│   │       ├── lib.rs             # library untuk integrasi test
│   │       ├── config.rs          # loader konfigurasi dari environment
│   │       ├── state.rs           # AppState (pool + config)
│   │       ├── error.rs           # AppError -> Response
│   │       ├── auth.rs            # argon2, jwt, extractor, guard rbac
│   │       ├── ratelimit.rs       # pembatas laju endpoint login
│   │       ├── util.rs            # pembantu bersama (parsing tanggal, id)
│   │       ├── dto.rs             # request/response structs + validasi field
│   │       ├── domain.rs          # invariant murni (produktivitas, berat layak jual, …)
│   │       ├── api.rs             # perakitan router
│   │       ├── openapi.rs         # dokumen OpenAPI (kumpulan handler + skema)
│   │       ├── handler/           # HTTP handlers per modul (tipis: parse & map respons)
│   │       │   ├── auth.rs  produksi.rs  persediaan.rs
│   │       │   ├── penjualan.rs  laporan.rs  dashboard.rs
│   │       │   ├── pengguna.rs  audit.rs  referensi.rs
│   │       │   ├── analitik.rs  health.rs
│   │       ├── service/           # orkestrasi use case + batas transaksi
│   │       │   ├── produksi.rs  persediaan.rs  penjualan.rs
│   │       ├── repo/              # SQLx queries parameterized (murni SQL)
│   │       ├── analitik/          # perhitungan murni: tren, proyeksi, anomali, skor
│   │       └── bin/               # migrate, seed
│   └── web/                       # React + TS
│       ├── vite.config.ts
│       ├── src/
│       │   ├── main.tsx           # bootstrap aplikasi + router
│       │   ├── components/        # layout, forms, charts, primitif UI
│       │   ├── context/           # AuthContext (sesi & peran)
│       │   ├── hooks/             # hooks data (TanStack Query)
│       │   ├── lib/               # api client, utils
│       │   ├── pages/             # route-level pages
│       │   └── types/             # cerminan kontrak API
│       └── e2e/                   # spesifikasi E2E (Playwright, belum dijalankan)
├── shared/CONTRACT.md             # kontrak API (sumber kebenaran bersama)
├── docs/
│   ├── PRD.md                     # dokumen ini
│   ├── ERD.md                     # narasi ERD + diagram
│   ├── RUNBOOK.md                 # panduan operasi
│   ├── adr/                       # Architecture Decision Record
│   └── screenshots/               # tangkapan layar prototipe (Gambar 4–8)
├── deploy/
│   └── Caddyfile
├── .github/workflows/ci.yml       # pipeline CI (test + acceptance + coverage)
├── .github/workflows/codeql.yml   # pemindaian keamanan
├── scripts/                       # utilitas repo (hash, seed, verifikasi peramban, skenario uji)
├── docker-compose.yml
├── Makefile / justfile
├── .env.example
├── .gitignore
└── README.md
```

### 7.5 Aliran Request (Contoh: Pencatatan Produksi)

```
POST /api/v1/produksi  { tanggal, jumlah_butir, berat_total_kg, berat_rusak_kg, populasi_ayam }
  │
  ├─ 1. MW: trace, CORS, auth (JWT valid?), RBAC guard (peran petugas|pengurus|admin)
  ├─ 2. Handler: deserialize DTO → validasi field (V-01..V-09)
  ├─ 3. Service:
  │      • BR-01 populasi ≥ 1
  │      • BR-02/BR-03 berat_layak_jual = total − rusak ≥ 0
  │      • BR-07 produktivitas = butir ÷ populasi × 100  (dihitung ulang di DB sebagai GENERATED)
  │      • BR-04 stok naik sebesar berat_layak_jual → tulis stok_ledger (jenis=MASUK)
  │      • audit_log (create) dalam transaksi yang sama
  └─ 4. Repository: INSERT ... RETURNING (dalam 1 transaksi SQL) → COMMIT
  └─ 5. Response 201 { produksi: {...}, stok_setelah: 154.0 }
```

Semua penulisan data **wajib** dalam satu transaksi DB: data + ledger + audit. Tidak ada keadaan setengah jadi.

### 7.6 Keputusan Arsitektur & Alternatif yang Ditolak

| # | Keputusan | Alternatif | Alasan pilihan |
|---|---|---|---|
| AD-01 | Backend Rust/Tokio + Axum | Actix-web | Axum lebih idiomatis dengan Tokio, `tower` reuse, dokumentasi lebih baik; Actix hanya memberi keuntungan marginal. |
| AD-02 | SQLx + SQL eksplisit | SeaORM / Diesel | SQLx memberi parameterisasi yang aman dan transparansi SQL; SQL eksplisit menampilkan desain basis data secara terbuka di portofolio. Query diverifikasi saat *runtime* (bukan saat compile) agar build tidak bergantung pada database. |
| AD-03 | PostgreSQL | MySQL / SQLite | PG: `numeric` presisi, kolom `GENERATED`, JSONB, partisi untuk ledger. SQLite tidak cocok untuk multi-user konkuren. |
| AD-04 | REST + kontrak API terpusat | GraphQL / gRPC | REST mudah diuji dengan curl dan cepat dipahami; satu dokumen kontrak yang dirujuk backend dan frontend mencegah drift. |
| AD-05 | React + TypeScript | Leptos (Rust/WASM), HTMX + template | React dipilih karena: (a) ekosistem komponen siap pakai sehingga fokus ke domain, bukan membangun UI dari nol; (b) paling mudah direview dan direkrut; (c) risiko teknis terendah dalam tenggat proposal. **Leptos dicatat sebagai opsi stretch** (lihat §7.7) bila stack ingin "100% Rust". |
| AD-06 | Monorepo `apps/api` + `apps/web` | Dua repo terpisah | Satu repo → satu pipeline, satu versioning, dokumentasi tunggal; tetap pemisahan jelas per aplikasi. |
| AD-07 | JWT stateless + peran dalam token | Session di Redis | Skala pengguna kecil (1–5 orang); menambah Redis menambah beban operasional tanpa manfaat nyata. |
| AD-08 | Append-only ledger stok | Tabel stok dengan `UPDATE` saldo | Selisih dapat direkonsiliasi tanpa menghapus bukti; audit trail otomatis; lihat §6.2. |

### 7.7 Opsi Stretch: Leptos (Frontend Rust)

Bila tetap ingin "100% Rust" di frontend, Leptos (SSR + hydration + WASM) adalah opsi paling matang. **Tradeoff:** waktu belajar pola *signals* dan async framework menambah 2–3 minggu, komponen UI siap pakai jauh lebih sedikit (harus dibangun sendiri), dan risikonya nyata: prototipe bisa selesai lebih lambat. Rekomendasi: **kerjakan React dulu sampai prototipe lengkap**, lalu jika waktu memungkinkan portofolio tambahan yang menampilkan sebagai "eksperimen Rust full-stack" — bukan mengganti inti yang sudah jadi.

---

## 8. Desain API

### 8.1 Konvensi

- Base path: `/api/v1`
- Content-Type: `application/json` (kecuali ekspor → `text/csv`)
- Autentikasi: `Authorization: Bearer <JWT>` (seluruh endpoint terproteksi kecuali `/auth/*` dan `/health`)
- Format error (RFC 9457 disederhanakan):

```json
{
  "kode": "VALIDASI_GAGAL",
  "pesan": "Data yang dikirim tidak valid.",
  "detail": { "berat_rusak_kg": ["Berat telur rusak tidak boleh melebihi berat total."] }
}
```

- Format sukses: `{ "data": ... }` untuk payload tunggal, `{ "data": [...], "meta": { "total": 128, "halaman": 1, "per_halaman": 25 } }` untuk daftar.
- Format angka: `numeric` dikirim sebagai **number** (bukan string) agar langsung bisa dihitung di frontend.
- Tanggal: `YYYY-MM-DD` (tanpa zona waktu); timestamp: ISO-8601 UTC.

### 8.2 Daftar Endpoint

**Autentikasi & Pengguna**

| Method | Path | Peran | Keterangan |
|---|---|---|---|
| POST | `/auth/login` | publik | Login, mengembalikan token + profil |
| POST | `/auth/refresh` | publik | Perbarui access token |
| POST | `/auth/logout` | semua | Cabut sesi sisi klien (token invalidated via jti blocklist opsional) |
| GET | `/auth/me` | semua | Profil pengguna saat ini |
| POST | `/auth/change-password` | semua | Ganti kata sandi (wajib lama) |
| GET | `/pengguna` | pengurus | Daftar pengguna + paginasi |
| POST | `/pengguna` | pengurus | Buat pengguna |
| PATCH | `/pengguna/{id}` | pengurus | Ubah peran/status/nama |
| POST | `/pengguna/{id}/reset-password` | pengurus | Reset kata sandi (token sekali pakai) |

**Produksi & Populasi**

| Method | Path | Peran | Keterangan |
|---|---|---|---|
| GET | `/produksi` | semua | Daftar dengan filter tanggal/populasi |
| POST | `/produksi` | petugas+ | Catat produksi; menambah stok; mengembalikan stok setelah |
| GET | `/produksi/{id}` | semua | Detail satu entri |
| PUT | `/produksi/{id}` | pengurus | Koreksi entri (menghitung ulang ledger) |
| DELETE | `/produksi/{id}` | pengurus | Hapus/batalkan (ledger pembalik) |
| GET | `/populasi` | semua | Riwayat populasi |
| POST | `/populasi` | petugas+ | Catat populasi baru |

**Persediaan**

| Method | Path | Peran | Keterangan |
|---|---|---|---|
| GET | `/persediaan/stok` | semua | Saldo stok saat ini + saldo awal periode |
| GET | `/persediaan/ledger` | semua | Buku besar (filter tanggal, jenis) |
| POST | `/persediaan/saldo-awal` | pengurus | Set stok awal periode |
| POST | `/persediaan/rekonsiliasi` | petugas+ | Catat stok fisik → membuat koreksi berstatus USULAN |
| GET | `/persediaan/koreksi` | semua | Daftar koreksi + status |
| POST | `/persediaan/koreksi/{id}/setujui` | pengurus | Terapkan koreksi ke ledger |
| POST | `/persediaan/koreksi/{id}/tolak` | pengurus | Tolak dengan alasan |
| GET | `/persediaan/ringkasan` | semua | Ringkasan per bulan (stok masuk/keluar/koreksi) |

**Penjualan**

| Method | Path | Peran | Keterangan |
|---|---|---|---|
| GET | `/pesanan` | semua | Daftar pesanan (filter status, tanggal) |
| POST | `/pesanan` | petugas+ | Buat pesanan (tidak menyentuh stok) |
| GET | `/pesanan/{id}` | semua | Detail pesanan + realisasinya |
| PATCH | `/pesanan/{id}` | petugas+ | Ubah pesanan yang belum direalisasikan |
| POST | `/pesanan/{id}/batal` | pengurus | Batalkan pesanan |
| POST | `/pesanan/{id}/realisasi` | petugas+ | Serahkan telur (potong stok, buat baris `penjualan`) |
| GET | `/penjualan` | semua | Daftar transaksi penjualan |
| GET | `/penjualan/omzet` | semua | Rekap omzet per periode |

**Dashboard & Laporan**

| Method | Path | Peran | Keterangan |
|---|---|---|---|
| GET | `/dashboard/ringkasan` | semua | KPI ringkas (populasi, produksi, produktivitas, stok, omzet) |
| GET | `/dashboard/produksi-grafik` | semua | Deret waktu produksi (harian/mingguan/bulanan) |
| GET | `/laporan/produksi` | semua | Rekap produksi per periode |
| GET | `/laporan/persediaan` | semua | Rekap persediaan per periode |
| GET | `/laporan/penjualan` | semua | Rekap penjualan & omzet per periode |
| GET | `/laporan/kelengkapan` | pengurus | % hari dengan pencatatan (metrik evaluasi) |
| GET | `/laporan/export` | semua | Ekspor CSV (produksi/persediaan/penjualan) |

**Audit, Referensi & Sistem**

| Method | Path | Peran | Keterangan |
|---|---|---|---|
| GET | `/audit` | pengurus | Daftar riwayat perubahan (filter entitas, tanggal) |
| GET | `/referensi/alasan-koreksi` | semua | Master alasan koreksi |
| GET | `/health` | publik | Health check (DB, versi) — 503 bila DB tidak terjangkau |
| GET | `/ready` | publik | Readiness check |

**Analitik (M-10)**

| Method | Path | Peran | Keterangan |
|---|---|---|---|
| GET | `/analitik/insight` | semua | Tren produksi (rata-rata bergerak 7 hari), proyeksi stok, anomali (z-score), kelengkapan pencatatan, skor kesehatan berbobot |

> Endpoint di atas berada di bawah prefiks `/api/v1`. Dokumentasi OpenAPI
> dihasilkan otomatis dari anotasi kode di `apps/api/src/handler/` dan
> disajikan sebagai JSON di `/api/v1/openapi.json` serta Swagger UI di
> `/docs`. Jumlah operasi HTTP di bawah `/api/v1` adalah **42** pada 35 jalur
> unik, ditambah `/health` dan `/ready`.

### 8.3 Contoh Payload

**Request — catat produksi**
```json
{
  "tanggal": "2026-11-24",
  "jumlah_butir": 1180,
  "berat_total_kg": 73.500,
  "berat_rusak_kg": 1.250,
  "populasi_ayam": 2000,
  "catatan": "Pengumpulan pagi dan sore digabung."
}
```

**Response — 201 Created**
```json
{
  "data": {
    "id": 42,
    "tanggal": "2026-11-24",
    "jumlah_butir": 1180,
    "berat_total_kg": 73.5,
    "berat_rusak_kg": 1.25,
    "berat_layak_jual_kg": 72.25,
    "populasi_ayam": 2000,
    "produktivitas_pct": 59.0,
    "stok_setelah": 122.25,
    "dicatat_oleh": { "id": 3, "nama": "Petugas ABK" },
    "dibuat_pada": "2026-11-24T09:12:00Z"
  }
}
```

**Response — koreksi stok usulan**
```json
{
  "data": {
    "tanggal": "2026-11-30",
    "stok_fisik_kg": 123.0,
    "saldo_sistem_kg": 124.0,
    "selisih_kg": -1.0,
    "alasan": "Telur rusak pecah saat pengangkutan, tidak ditemukan saat penimbangan.",
    "status": "USULAN"
  }
}
```

---

## 9. Rancangan Layar (Detail)

> Berkas pada proposal Bab III (Gambar 4–8) berisi **data simulasi**. Menurut permintaan pada proposal sendiri, gambar-gambar tersebut harus **diganti dengan tangkapan layar prototipe aktual** sebelum pengumpulan. Checklist deliverables screenshot ada di [§13.5](#135-deliverables-akhir).

### 9.1 Login
- Nama pengguna, kata sandi, tombol masuk, pesan galat.
- Teks bantuan Bahasa Indonesia; tautan "Hubungi pengurus" untuk reset kata sandi.

### 9.2 Dashboard
- **KPI (5 kartu)**: Populasi (ekor), Produksi 30 hari (butir & kg), Produktivitas (%), Stok akhir (kg), Omzet 30 hari (Rp).
- **Grafik produksi**: batang harian (butir) + garis produktivitas (%), rentang 7/30/90 hari.
- **Grafik penjualan**: omzet vs target (jika target ditetapkan kemudian).
- **Kartu peringatan**: hari tanpa pencatatan, koreksi menunggu persetujuan, pesanan menunggu penyerahan.
- **Aksi cepat**: "Catat Produksi Hari Ini", "Catat Penjualan".

### 9.3 Produksi
- Form: tanggal (default hari ini), jumlah butir, berat total (kg), berat rusak (kg), populasi (pre-fill dari populasi terakhir), catatan.
- **Panel hasil langsung**: berat layak jual, produktivitas, dan pratinjau stok — dihitung sebelum disimpan.
- Riwayat: tabel tanggal, butir, kg, rusak, produktivitas, stok setelah, petugas. Filter tanggal.

### 9.4 Persediaan
- **Kartu utama**: Stok Sistem (kg) vs Stok Fisik (input terakhir) → Selisih + tombol "Rekonsiliasi".
- **Tabel ledger**: tanggal, jenis, delta, saldo setelah, keterangan, petugas.
- **Form rekonsiliasi**: tanggal, stok fisik (kg), alasan (dropdown master alasan + catatan), status usulan.
- **Daftar koreksi menunggu persetujuan** (khusus pengurus): tombol Setujui / Tolak.

### 9.5 Penjualan
- Tab 1 **Pesanan**: form (tanggal, pelanggan opsional/anonim, berat, harga/kg) → hitung total otomatis; daftar pesanan per status.
- Tab 2 **Realisasi**: pilih pesanan → input berat diserahkan (validasi ≤ sisa berat pesanan dan ≤ stok tersedia) → simpan & potong stok.
- Kartu ringkas: omzet hari ini, omzet bulan ini, jumlah pesanan aktif.

### 9.6 Laporan
- Pemilih periode (rentang tanggal, preset bulan ini / bulan lalu / kustom).
- Tab: Produksi | Persediaan | Penjualan & Omzet | Kelengkapan.
- **Tabel rekap per bulan**: jumlah hari tercatat, total butir, total kg, rata-rata produktivitas, stok masuk, stok keluar, koreksi, omzet.
- Tombol **Ekspor CSV** + tombol **Cetak (print-friendly)**.

### 9.7 Pengguna & Audit (tambahan)
- Manajemen pengguna: daftar, ubah peran, nonaktifkan, reset kata sandi.
- Audit log: tabel waktu, aksi, entitas, perubahan (before → after), pelaku.

### 9.8 Analitik (tambahan — M-10)
- Pemilih periode (preset 7 / 30 / 90 hari, atau rentang khusus).
- **Kartu tren produksi**: rata-rata harian, perubahan persen antar periode,
  dan arah tren (naik / turun / stabil).
- **Grafik tren**: garis jumlah butir harian disandingkan dengan rata-rata
  bergerak 7 hari.
- **Kartu proyeksi stok**: saldo saat ini, kg keluar per hari, perkiraan
  hari pasok, dan perkiraan tanggal habis — selalu disertai asumsi.
- **Daftar anomali**: tanggal, jenis, nilai, deviasi (z-score), keterangan.
- **Kartu kelengkapan**: persentase hari tercatat dan daftar hari kosong.
- **Skor kesehatan bisnis**: nilai 0–100, mutu (baik / cukup / perlu
  perhatian), dan rincian empat komponen berbobot — tren produksi 35 %,
  kecukupan stok 30 %, kelengkapan pencatatan 20 %, konsistensi penjualan 15 %.

---

## 10. Persyaratan Non-Fungsional

| ID | Kategori | Persyaratan |
|---|---|---|
| NFR-01 | Bahasa | Seluruh antarmuka berbahasa Indonesia; istilah teknis diterjemahkan (mis. "Saldo" bukan "Balance"). |
| NFR-02 | Responsif | Layout berfungsi pada lebar 360 px – 1440 px tanpa scroll horizontal; tabel berubah menjadi kartu pada layar sempit. |
| NFR-03 | Usability | Target sentuh ≥ 44×44 px; form produksi selesai ≤ 5 field yang terlihat; field dengan `inputmode="numeric"`. |
| NFR-04 | Performa API | p95 < 300 ms untuk daftar/filter; dashboard p95 < 500 ms (jaringan lokal). |
| NFR-05 | Performa UI | Dashboard tampil < 2 detik pada koneksi 3G; skeleton loading selama pemuatan. |
| NFR-06 | Kapasitas | ≥ 2.000 entri produksi/tahun, ≥ 5.000 transaksi penjualan/tahun, hingga 10 pengguna konkuren. |
| NFR-07 | Keandalan | Uptime ≥ 99% pada jam operasional (07.00–17.00 WIB); error 5xx < 1%. |
| NFR-08 | Pemulihan | Backup harian otomatis (pg_dump), retensi 30 hari; RPO 24 jam, RTO 4 jam. |
| NFR-09 | Kompatibilitas | Chrome/Edge/Firefox/Safari (2 versi terakhir), Android Chrome & WebView 2+, iOS Safari 15+. |
| NFR-10 | Aksesibilitas | Kontras teks ≥ 4.5:1, seluruh field ber-label, navigasi keyboard, pesan galat terasosiasi dengan field (`aria-describedby`). |
| NFR-11 | Observabilitas | Log terstruktur JSON dengan `request_id`; halaman `/health` untuk uptime check; log tidak memuat PII (D-03). |
| NFR-12 | Kualitas | Coverage unit+integration test ≥ 70% pada modul `domain` & `service`; `clippy -D warnings` dan `rustfmt --check` wajib lolos di CI. |
| NFR-13 | Konfigurasi | Seluruh parameter (DSN, JWT secret, TZ, port) via environment variable; `.env.example` terdokumentasi. |
| NFR-14 | Timezone | Satu zona waktu aplikasi (`Asia/Jakarta`); input tanggal tanpa zona waktu agar tidak ambigu. |
| NFR-15 | Offline | Aset aplikasi ter-cache (PWA) sehingga aplikasi tetap tampil saat jaringan putus; input tersimpan lokal dan dikirim ulang. **Batasan:** transaksi offline tidak tersedia pada versi prototipe (lihat §11.4). |

---

## 11. Keamanan, Privasi, dan Ops

### 11.1 Kontrol Autentikasi
- Kata sandi di-hash dengan **Argon2id** (parameter minimal: m=19 MiB, t=2, p=1) — `argon2` crate.
- Token **JWT** akses berumur pendek (default 8 jam, dapat dikonfigurasi) berisi `sub`, `peran`, `nama`, `jti`.
- HTTPS diwajibkan pada deployment (Caddy/Let's Encrypt); HSTS diaktifkan.
- Rate limit endpoint login (mis. 5 percobaan / 15 menit per IP) untuk menahan serangan tebak kata sandi.
- Login gagal tidak membocorkan apakah nama pengguna ada.
- Sesi: token disimpan di `localStorage` (stateful app) dengan logout yang menghapus token + cache query.

### 11.2 Kontrol Otorisasi
- Otorisasi ditegakkan di **server** pada setiap handler melalui extractor peran (`RequireRole`).
- Menyembunyikan tombol di UI **bukan** kontrol keamanan — hanya membantu UX (bukan kontrol keamanan).
- Semua endpoint didefinisikan eksplisit pada router; tidak ada wildcard yang membuka data.

### 11.3 Kontrol Input & Database
- Seluruh query memakai **prepared statement** (parameterized) → tidak ada risiko SQL injection.
- Validasi berlapis: DTO (validasi field) → aturan domain (service) → constraint database (`CHECK`, `NOT NULL`, `FK`).
- `CHECK (berat_total_kg >= 0)`, `CHECK (populasi_ayam >= 1)`, `CHECK (jumlah_butir >= 0)` dan sejenisnya pada tabel.
- Rate limit global pada body request (mis. 1 MB) untuk mencegah payload berlebihan.
- Header keamanan: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`.

### 11.4 Mode Offline & Sinkronisasi
**Batasan yang dinyatakan terbuka.** Meskipun tidak ada penyimpanan lokal di dalam browser, sinkronisasi aman multi-perangkat (ID yang sama, urutan konkurensi) menambah kompleksitas besar. Untuk versi prototipe:
- **Wajib:** aset ter-cache via service worker → aplikasi tampil dan bisa dibaca saat offline.
- **Tidak ada:** input transaksi offline yang belum tersinkron.
- **Arah lanjutan (dicatat di proposal Bab IV):** antrean transaksi lokal dengan antarmuka IndexedDB, sinkron saat online, penanganan konflik last-write-wins per entitas dengan penandaan untuk ditinjau manusia.

### 11.5 Retensi Data & Pemusnahan
- Retensi transaksi operasional: **5 tahun** (rekayasa informasi untuk laporan tahunan).
- Audit log: **2 tahun**.
- Akun nonaktif: kredensial dinonaktifkan permanen (hash tetap disimpan agar jejak audit tetap valid).
- Foto/dokumentasi lapangan: tidak diunggah ke aplikasi (hanya sebagai lampiran proposal, sudah dipotong pada proposal).

### 11.6 Pelindungan Data (ringkasan dari proposal Bab IV §4.3)
- Prototipe hanya memakai **data contoh**; tidak ada NIK, nama pelanggan nyata, alamat, nomor telepon, maupun wajah warga.
- Foto bukti kegiatan dipotong untuk menyembunyikan wajah dan pelat kendaraan.
- Pada penerapan nyata: akun individual, kata sandi aman, HTTPS, pembatasan hak akses, riwayat perubahan, pencadangan berkala.
- Data dibatasi pada kebutuhan operasional; pengurus bertanggung jawab atas izin akses dan penanganan insiden.
- SOP: administrator diberi tahu bila terjadi insiden akses data — untuk versi prototipe, insiden ditangani oleh maintainer proyek.

### 11.7 Operasional
- **Pipeline CI** (GitHub Actions): `fmt` → `clippy` → `cargo test` → build image → migrasi terhadap DB sementara.
- **Backup**: `pg_dump` harian cron pada host, dienkripsi bila memungkinkan, retensi 30 hari.
- **Pemulihan**: dokumen runbook 1–2 halaman di `docs/RUNBOOK.md` (restore, reset password admin, restore backup, pemeliharaan rutin).
- **Monitoring**: uptime monitor pada `/health`; alerting ke kanal notifikasi bila endpoint down.

---

## 12. Metrik Keberhasilan & Evaluasi

### 12.1 Indikator Utama (KPI)

| ID | Indikator | Cara Ukur | Target | Baseline |
|---|---|---|---|---|
| SM-01 | Kelengkapan catatan harian | % hari dengan ≥1 entri produksi pada bulan berjalan | ≥ 90% | manual: tidak terukur |
| SM-02 | Akurasi stok | \|Selisih\| ÷ total volume stok per bulan | ≤ 1% | manual: sering ada selisih |
| SM-03 | Kecepatan rekap | Waktu dari buka aplikasi → rekap omzet bulanan tampil | ≤ 30 detik | ± 5 menit (estimasi manual) |
| SM-04 | Keterlacakan perubahan | % perubahan data yang memiliki baris audit log | 100% | 0% (buku tulis) |
| SM-05 | Kepuasan pengguna | Skala 1–5 pada 5 pertanyaan evaluasi | ≥ 4,0 | belum diukur |
| SM-06 | Insiden privasi | Jumlah insiden akses data | 0 | 0 |
| SM-07 | Adopsi | % transaksi yang tercatat di aplikasi vs manual | ≥ 80% setelah 1 bulan uji coba | 0% |

### 12.2 Instrumen Evaluasi (sesuai proposal §4.3)
1. **Kelengkapan catatan harian** — laporan `GET /laporan/kelengkapan`.
2. **Ketepatan rekap terhadap stok fisik** — bandingkan saldo sistem vs hasil timbangan, catat selisih + alasannya.
3. **Waktu pencarian laporan** — stopwatch saat pengguna membuka rekap omzet bulanan.
4. **Umpan balik pengguna** — kuesioner 5 pertanyaan (skala Likert 1–5) pada Petugas dan Pengurus setelah uji coba terbatas.

### 12.3 Metode Uji Coba (Uji Coba Terbatas)
- Durasi: **4 minggu** (1 minggu pelatihan + 3 minggu pemakaian nyata).
- Pelaksanaan: Petugas mencatat harian secara paralel di aplikasi **dan** buku (fase 1), lalu berhenti memakai buku (fase 2) — untuk mengukur penghematan waktu dan akurasi.
- Prasyarat: satu komputer sudah cukup untuk kebutuhan peninjauan laporan.
- Evaluasi tengah periode pada minggu ke-2 untuk koreksi kecil.
- Instrumen: kuesioner, catatan waktu, dan audit log aplikasi.

### 12.4 Retensi Data & Pemusnahan *(merujuk §11.5)*
Transaksi 5 tahun, audit log 2 tahun, akun nonaktif tidak dapat login tetapi tetap tercatat.

### 12.5 Kriteria Kelayakan Proyek
Proyek dinyatakan berhasil bila:
1. Kelima layar utama terimplementasi dan berfungsi dengan data demo yang konsisten.
2. Seluruh aturan bisnis BR-01…BR-15 tercermin dalam kode **dan** memiliki test otomatis.
3. Uji skenario simulasi proposal (50 + 104 − 30 = 124; fisik 123; koreksi −1 → 123) **lulus**.
4. Audit log berfungsi dan dapat ditelusuri oleh pengurus.
5. Laporan dapat diekspor ke CSV.
6. Dokumentasi (README, PRD, ERD, runbook) lengkap.

---

## 13. Rencana Implementasi

### 13.1 Milestone

| Milestone | Deliverable | Estimasi |
|---|---|---|
| **M0 — Fondasi** | Toolchain (Rust stable, rustup, Node, Docker), repo monorepo, `docker-compose` (Postgres), konfigurasi `.env`, CI dasar, health check | 2–3 hari |
| **M1 — Identitas** | Migration `users`, login, JWT, guard peran, middleware, halaman login, manajemen pengguna | 3–4 hari |
| **M2 — Produksi** | Migration `populasi` & `produksi`, domain & service produksi, form UI, validasi, kolom GENERATED di DB | 3–4 hari |
| **M3 — Persediaan** | Migration `stok_ledger` & `koreksi`, service ledger + rekonsilisasi + approval, halaman persediaan | 4–5 hari |
| **M4 — Penjualan** | Migration `pesanan` & `penjualan`, state machine pesanan, service penjualan, halaman penjualan | 3–4 hari |
| **M5 — Dashboard & Laporan** | Query agregasi, KPI, grafik, halaman laporan + ekspor CSV | 3–4 hari |
| **M6 — Polish** | Seed data demo realistis, PWA + cache, loading/empty/error state, i18n id-ID, responsif HP | 3 hari |
| **M7 — Dokumentasi & Deploy** | README, ERD, runbook, screenshot (Gambar 4–8), deploy demo, video demo, slide presentasi | 2–3 hari |
| **Total estimatif** | | **23–30 hari kerja** |

### 13.2 Urutan Prioritas Penyelesaian (jika waktu mepet)
1. M0 → M1 → M2 → M3 → M4 → M5 (inti nilai: data masuk, stok benar, penjualan tercatat).
2. M6 → M7 (penyempurnaan & materi presentasi).
3. Yang boleh terpotong: PWA/offline (NFR-15), ekspor CSV, grafik lanjutan, manajemen pengguna lanjutan.

### 13.3 Risiko & Mitigasi

| ID | Risiko | Dampak | Mitigasi | Contingency |
|---|---|---|---|---|
| R-01 | Data produksi tidak lengkap/tidak akurat dari lapangan | Tinggi | Form pendek + validasi ketat + ringkasan kelengkapan harian | Cadangan: rekap manual sementara dan tandai hari kosong |
| R-02 | Penyimpangan requirement (mis. format rekap bulanan) | Sedang | Asumsi eksplisit di §14 | Konfirmasi ke Ketua BUMDes sebelum M5 |
| R-03 | Keamanan data & akses | Tinggi | Argon2id, RBAC server-side, HTTPS, audit log, tanpa PII | Menonaktifkan akun yang terindikasi bocor; reset password via prosedur |
| R-04 | Tim belum mahir Rust | Sedang | Sprint belajar 3 hari (async, error handling, SQLx, Axum) + template CRUD | M2/M3 disederhanakan; pengurangan kompleksitas diarahkan ke M6 |
| R-05 | Jaringan di lokasi tidak stabil | Sedang | Ringkas payload, retry, cache PWA, input offline terbatas | Tulis manual + input susulan saat jaringan pulih |
| R-06 | Biaya domain/hosting | Rendah | Hosting free/low-cost, domain opsional | Pakai subdomain free; domain dibeli setelah prototipe lolos |
| R-07 | Resistensi pengguna (buku tulis terasa lebih cepat) | Sedang | Bahasa Indonesia, form ≤ 5 field, pelatihan 1 minggu, pendampingan | Uji coba terbatas; umpan balik berbentuk formulir |
| R-08 | Volume data transaksi tidak realistis | Rendah | Pagination, index, agregasi SQL | Partisi `stok_ledger` per tahun bila diperlukan |
| R-09 | Waktu dan browser terbatas | Tinggi | Prioritas di §13.2; definisikan "Must" secara ketat | Sederhanakan grafik dan ekspor, fokus demo alur inti |

### 13.4 Prasyarat (Needs to Confirm)

- [ ] Konfirmasi peran dan wewenang dari pemangku (Ketua BUMDes) tentang **[blocking untuk M1]**
- [ ] Konfirmasi cara rekap yang diinginkan (mingguan/bulanan, format, ekspor) → **[blocking untuk M5]**
- [ ] Konfirmasi apakah data pelanggan (anonim) diperlukan di sistem → **[blocking untuk M4]**
- [ ] Konfirmasi sumber & mekanisme provisioning data demo → sebelum M6
- [ ] Konfirmasi ketersediaan domain/hosting & persetujuan biaya → sebelum M7
- [ ] Ketersediaan instance untuk uji coba terbatas 4 minggu → sebelum M6

### 13.5 Deliverables Akhir

| # | Deliverable | Artefak |
|---|---|---|
| 1 | Kode sumber | Repo GitHub (monorepo, history bersih) |
| 2 | Database | Skema + migrasi database ter-versioning + `seed.sql` data demo |
| 3 | Dokumentasi API | Kontrak API terpusat (`shared/CONTRACT.md`) — 42 operasi HTTP, payload, kode error, matriks peran. Dokumen OpenAPI 3.1 (`/api/v1/openapi.json`) dan Swagger UI (`/docs`) telah tersedia. |
| 4 | Dokumen proyek | README (arsitektur, cara menjalankan), PRD (dokumen ini), ERD, RUNBOOK |
| 5 | Uji otomatis | Test Rust (unit domain) + skenario acceptance AT-01…AT-12 terhadap API sungguhan + Vitest + verifikasi E2E di peramban sungguhan (`scripts/browser_check.mjs`) |
| 6 | Screenshot | Gambar 4–8 pada proposal diganti tangkapan layar prototipe aktual |
| 7 | Video demo | Rekaman 3–5 menit alur: login → produksi → stok → penjualan → laporan |
| 8 | Laporan uji coba | Hasil evaluasi awal (kelengkapan, akurasi stok, waktu rekap, kuesioner) |
| 9 | Demo daring | URL publik (opsional; dapat dimatikan setelah selesai) |
| 10 | Slide presentasi | Ringkasan masalah → solusi → demo → kesimpulan |

---

## 14. Asumsi & Pertanyaan Terbuka

> Transparansi ini wajib: beberapa hal **belum** dijawab oleh narasumber dan dicatat sebagai **asumsi kerja**, bukan fakta. Sinkronisasi dengan kelompok, pengurus, dan dosen perlu dilakukan sebelum M5.

### 14.1 Asumsi Kerja

| ID | Asumsi | Dasar | Dampak bila salah |
|---|---|---|---|
| A-01 | Harga jual per kg dicatat **per transaksi** (bukan satu harga tetap) | Wawancara 20 Nov: "sesuai pesanan (kg)" | Modul harga master berubah kecil; tabel `penjualan` tetap |
| A-02 | Populasi ayam 2.000 ekor (Nov 2026) relatif stabil | Wawancara 24 Nov | Modul populasi sudah mendukung riwayat, jadi aman |
| A-03 | Telur disortir harian; telur rusak dicatat terpisah | Dokumentasi foto (Gambar 1) | Bila sortir mingguan, tanggal masuk stok berubah → perlu penyesuaian tanggal |
| A-04 | Rekonsiliasi stok fisik dilakukan **mingguan** | Praktik umum manajemen stok | Frekuensi menjadi parameter, bukan perubahan kode |
| A-05 | Petugas mencatat **1 entri produksi per hari** | Wawancara: "dicatat harian dalam butir" | Sistem mengizinkan beberapa entri per hari; agregasi per tanggal |
| A-06 | Data pelanggan tidak wajib; cukup kode/anonim | Prinsip privasi (D-01) | Jika dibutuhkan, menambah kolom opsional + kebijakan retensi |
| A-07 | Biaya hosting dapat dimulai dengan free tier | Tabel 2 proposal | Host berbayar (±Rp300.000/tahun) |
| A-08 | Rekap bulanan otomatis dengan filter periode | Praktik standar laporan | Jika manual, menambah halaman rekap kustom |

### 14.2 Pertanyaan Terbuka untuk Dikonfirmasi

| # | Pertanyaan | Untuk siapa | Blocking |
|---|---|---|---|
| Q-01 | Bagaimana rekap bulanan yang dikehendaki: ringkasan per bulan, per minggu, atau per hari? Ekspor apa yang dibutuhkan (PDF/Excel/CSV)? | Pengurus BUMDes | M5 |
| Q-02 | Fitur apa yang paling dibutuhkan **(prioritas)** di tahap pertama: yang mana boleh ditunda? | Pengurus & petugas | Priorisasi |
| Q-03 | Apakah kode/label pelanggan diperlukan, atau cukup "Umum"? | Pengurus | M4 |
| Q-04 | Siapa yang berhak menyetujui koreksi stok — Ketua, Bendahara, atau semuanya? | Ketua BUMDes | M3 |
| Q-05 | Apakah produksi perlu dipecah per sore dan malam (2 kali pengumpulan)? | Petugas | M2 |
| Q-06 | Apakah stok ditimbang dalam satuan kg selalu, atau ada grade/ukuran lain (rack, lusin)? | Petugas | M3 |
| Q-07 | Berapa lama data historis perlu disimpan? | Pengurus | §11.5 |
| Q-08 | Apakah tersedia perangkat komputer bersama di desa, atau seluruh akses via HP? | Sekretariat (materi cetak) | NFR-02/03 |

### 14.3 Risiko Etika & Sosio-Teknis yang Perlu Dijaga
- **Tidak memaksa adopsi:** sistem mendukung proses manual sebagai cadangan; mendorong perpindahan paksa akan merusak kepercayaan.
- **Jejak audit bukan alat persetujuan perubahan data:** akses ke audit log dibatasi kepada pengurus; dokumentasikan tujuan akses.
- **Transparansi koreksi:** alasan koreksi tampil pada laporan agar selisih terbaca sebagai **pemantauan**, bukan penalti.
- **Pelatihan minimum:** tanpa pelatihan, kualitas data turun dan sistem akan disalahkan atas masalah lama.

---

## 15. Lampiran

### 15.1 Skenario Uji Acceptance (berdasarkan simulasi pada proposal §3.2)

| # | Skenario | Data Masukan | Expected |
|---|---|---|---|
| AT-01 | Stok awal | Saldo awal 50 kg | Saldo sistem = 50 kg |
| AT-02 | Produksi | 105 kg total, 1 kg rusak | Stok masuk = 104 kg → saldo 154 kg |
| AT-03 | Penjualan | 30 kg pada harga Rp28.000/kg | Stok keluar 30 kg → saldo 124 kg; total Rp840.000 |
| AT-04 | Rekonsiliasi | Stok fisik 123 kg | Selisih = 123 − 124 = **−1 kg** |
| AT-05 | Koreksi | Usulan −1 kg, alasan diisi | Setelah disetujui → saldo = 123 kg |
| AT-06 | Produktivitas | 1.180 butir ÷ 2.000 ayam | 59,00 % |
| AT-07 | Validasi negatif | berat total −5 kg | Ditolak (V-01) |
| AT-08 | Populasi nol | populasi = 0 | Ditolak (V-02) |
| AT-09 | Penjualan melebihi stok | jual 200 kg saat stok 124 kg | Ditolak (V-04) |
| AT-10 | Pesanan belum diserahkan | buat pesanan 20 kg | Stok **tidak** berubah |
| AT-11 | Koreksi tanpa alasan | alasan kosong | Ditolak (V-05) |
| AT-12 | RBAC | Petugas mencoba menyetujui koreksi | 403 Forbidden |

### 15.2 Data Demo (Seed) — Sifatnya Fiktif
Sesuai proposal: "Semua angka transaksi, produksi, dan harga pada contoh ini bersifat fiktif untuk demonstrasi, bukan data operasional BUMDes."

- Periode: 2026-06 s.d. 2026-11 (6 bulan) agar grafik & laporan terlihat berisi.
- Populasi: 2.000 ekor (referensi A-02).
- 3 pengguna: `petugas` (Petugas ABK), `pengurus` (Pengurus BUMDes), `admin` (Admin Sistem).
- 1 pesanan berstatus `MENUNGGU`, 2 koreksi (1 `DITERIMA`, 1 `USULAN`) — untuk mendemokan alur persetujuan.
- Semua nama pelanggan memakai kode (`P-001`).

### 15.3 Glosarium Singkat
Lihat [§2](#2-definisi-istilah).

### 15.4 Referensi
Proposal Proyek Akhir "Perancangan Sistem Informasi Produksi, Persediaan, dan Penjualan Telur Berbasis Web pada BUMDes Guyub Rukun Desa Telgawah" (2026), Bab I–IV.
Literatur pendukung (lihat Daftar Pustaka proposal): Ampri (2025); Nelfira et al. (2024); Rezkiawati et al. (2026); Aula et al. (2026); Pamungkas & Karyanto (2020).

---

### LampIRAN B — Checklist Review PRD

| # | Item | Status | Catatan |
|---|---|---|---|
| 1 | Masalah & bukti pendukung terdokumentasi | ✔ | Bab I–II proposal + wawancara WhatsApp |
| 2 | Pengguna & peran terdefinisi | ✔ | §3 |
| 3 | Ruang lingkup & non-goals | ✔ | §4.1 / §4.3 |
| 4 | Aturan bisnis formal & dapat diuji | ✔ | §5 (BR-01…BR-15, V-01…V-09) |
| 5 | Model data & relasi | ✔ | §6 |
| 6 | Arsitektur & stack beserta alasan | ✔ | §7 |
| 7 | Desain API | ✔ | §8 |
| 8 | Rancangan layar | ✔ | §9 |
| 9 | Persyaratan non-fungsional | ✔ | §10 |
| 10 | Keamanan & privasi | ✔ | §11 |
| 11 | Operasional & pemeliharaan | ✔ | §11.7 |
| 12 | Metrik & evaluasi | ✔ | §12 |
| 13 | Rencana implementasi & risiko | ✔ | §13 |
| 14 | Asumsi & pertanyaan terbuka | ✔ | §14 |
| 15 | Uji acceptance | ✔ | §15.1 |

> **Status review:** Draft v1.0 — menunggu jawaban atas Q-01…Q-08 (blocking: M1, M3, M4, M5) sebelum pengumpulan proposal final.
