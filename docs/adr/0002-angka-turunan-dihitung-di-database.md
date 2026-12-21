# ADR-0002 — Angka turunan dihitung di database

- Status: Diterima
- Tanggal: 2026-11-24
- Penentu: Tim Pengembang (proposal proyek akhir Bab II)

## Konteks

Beberapa angka di aplikasi ini adalah hasil hitungan dari angka lain:

- `berat_layak_jual_kg = berat_total_kg - berat_rusak_kg`
- `produktivitas_pct = jumlah_butir / populasi_ayam * 100`
- `selisih_kg = stok_fisik_kg - saldo_sistem_kg`
- `total = berat * harga_per_kg`

Ada dua tempat natural untuk menghitungnya: di server (Rust) atau di basis data
(PostgreSQL).

## Keputusan

Angka turunan dihitung di database sebagai kolom
`GENERATED ALWAYS AS (...) STORED`, bukan dihitung di Rust dan dikirim
sebagai kolom biasa.

Contoh pada `apps/api/migrations/20260101000002_produksi_stok.sql`:

```sql
berat_layak_jual_kg numeric(12,3)
  GENERATED ALWAYS AS (berat_total_kg - berat_rusak_kg) STORED,
produktivitas_pct numeric(6,2)
  GENERATED ALWAYS AS (jumlah_butir::numeric / populasi_ayam * 100) STORED
```

Kolom `STORED` dipilih di atas `VIRTUAL` karena kolom ini perlu ikut di-`SELECT`
dan di-`ORDER BY`, dan `STORED` menghindari penulisan ulang tabel pada `VACUUM`.

## Konsekuensi

**Positif**

- Nilai turunan tidak bisa salah tulis. `UPDATE`/`INSERT` dengan nilai yang
  bertentangan dengan ekspresi akan ditolak PostgreSQL, bukan diterima diam-diam.
- Satu sumber kebenaran. Aplikasi lain (laporan SQL manual, integrasi masa
  depan) menghitung angka yang sama dengan cara yang sama.
- Aturan BR-02, BR-07, dan BR-08 ditegakkan di tingkat data, bukan hanya di
  service.

**Negatif**

- Kolom generasi menutupi sumber nilai aslinya saat men-debug. Bila rumus
  berubah, data lama harus dimigrasi (`ALTER TABLE ... DROP/RESTART`).
- Ekspresi `GENERATED` tidak boleh memanggil PL/pgSQL, sehingga logika
  turunan yang rumit tidak bisa dipindahkan ke PostgreSQL.
- `numeric` perlu dikonversi ke `f64` di sisi Rust saat serialisasi; konversi
  ini berada di satu tempat (`apps/api/src/dto.rs`) agar tidak tersebar.

## Alternatif yang ditolak

| Alternatif | Alasan ditolak |
|---|---|
| Hitung di Rust, simpan sebagai kolom biasa | Nilai bisa tidak sesuai dengan data yang meninjaunya. |
| Hitung di SQL di query (`SELECT x - y AS ...`) | Rumus tersebar di banyak query dan mudah berbeda antar laporan. |
| Hitung di frontend | Aturan bisnis bocor ke lapisan tampilan; laporan CSV dari backend akan berbeda dengan angka di layar. |

## Referensi

- PRD §5.1 (Formulasi Inti)
- `apps/api/migrations/20260101000002_produksi_stok.sql`
- `apps/api/migrations/20260101000003_penjualan_koreksi.sql`
