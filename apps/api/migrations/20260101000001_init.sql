-- 001_init.sql — enum, tabel pengguna, dan populasi ayam

CREATE TYPE peran AS ENUM ('petugas', 'pengurus', 'admin');
CREATE TYPE jenis_ledger AS ENUM ('saldo_awal', 'masuk', 'keluar', 'koreksi');
CREATE TYPE ref_tipe AS ENUM ('saldo_awal', 'produksi', 'penjualan', 'koreksi');
CREATE TYPE status_pesanan AS ENUM ('draft', 'menunggu', 'diserahkan', 'lunas', 'batal');
CREATE TYPE status_koreksi AS ENUM ('usulan', 'diterima', 'ditolak', 'dibatalkan');

CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    username        VARCHAR(50)  NOT NULL UNIQUE,
    nama_pengguna   VARCHAR(100) NOT NULL,
    kata_sandi_hash TEXT         NOT NULL,
    peran           peran        NOT NULL DEFAULT 'petugas',
    aktif           BOOLEAN      NOT NULL DEFAULT TRUE,
    dibuat_pada     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    diperbarui_pada TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE populasi (
    id           BIGSERIAL PRIMARY KEY,
    tanggal      DATE    NOT NULL,
    jumlah_ayam  INTEGER NOT NULL CHECK (jumlah_ayam >= 1),
    catatan      TEXT,
    dicatat_oleh BIGINT  NOT NULL REFERENCES users (id),
    dibuat_pada  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_populasi_tanggal ON populasi (tanggal DESC);
