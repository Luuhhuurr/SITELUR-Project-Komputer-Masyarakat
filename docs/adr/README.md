# Architecture Decision Records

Catatan keputusan arsitektur (ADR) untuk SITELUR. ADR menyangkut satu
keputusan desain yang berdampak luas, beserta konsekuensi dan alternatif yang
ditolak — supaya alasan di balik kode tetap bisa ditelusuri saat presentasi
atau saat ada orang lain yang mengembangkan sistem yang sama.

## Daftar keputusan

| Nomor | Judul | Status | Tanggal |
|---|---|---|---|
| [ADR-0001](0001-buku-besar-stok-append-only.md) | Buku besar stok append-only | Diterima | 2026-11-24 |
| [ADR-0002](0002-angka-turunan-dihitung-di-database.md) | Angka turunan dihitung di database | Diterima | 2026-11-24 |
| [ADR-0003](0003-lapisan-handler-service-repository.md) | Lapisan handler, service, dan repository | Diterima | 2026-12-20 |
| [ADR-0004](0004-modul-analitik-statistik-deterministik.md) | Modul analitik berbasis statistik deterministik | Diterima | 2026-12-20 |

## Format

Setiap ADR mengikuti kerangka yang sama:

1. **Konteks** — masalah nyata yang terjadi, bukan sekadar praktik umum yang umum ditemui.
2. **Keputusan** — apa yang dipilih, dan bentuk persisnya di kode.
3. **Konsekuensi** — positif dan negatif, jujur tentang hal yang tidak enak.
4. **Alternatif yang ditolak** — opsi lain beserta alasan penolakannya.
5. **Referensi** — bagian PRD dan berkas kode terkait.

## Status

| Status | Arti |
|---|---|
| Usulan | Masih dibahas, belum diterapkan. |
| Diterima | Diterapkan dan menjadi pedoman. |
| Digantikan | Tidak berlaku lagi; lihat ADR penerus. |
| Ditolak | Dippertimbangkan tetapi tidak dipakai. |
