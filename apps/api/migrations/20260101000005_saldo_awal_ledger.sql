-- 005_saldo_awal_ledger.sql — izinkan baris ledger `saldo_awal` tanpa `ref_id`
--
-- Baris saldo awal tidak merujuk pada tabel lain (tidak ada entitas "saldo awal"),
-- sehingga `ref_id` dikosongkan. Batasan sebelumnya hanya mengizinkan baris tanpa
-- rujukan untuk jenis `koreksi`.

ALTER TABLE stok_ledger DROP CONSTRAINT ck_ledger_ref;

ALTER TABLE stok_ledger ADD CONSTRAINT ck_ledger_ref CHECK (
    jenis IN ('koreksi', 'saldo_awal')
    OR (ref_tipe IS NOT NULL AND ref_id IS NOT NULL)
);
