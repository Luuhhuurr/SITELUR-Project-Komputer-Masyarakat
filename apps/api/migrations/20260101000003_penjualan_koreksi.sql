-- 003_penjualan_koreksi.sql — pesanan, realisasi penjualan, dan rekonsiliasi stok

CREATE TABLE pesanan (
    id                BIGSERIAL PRIMARY KEY,
    kode              VARCHAR(20)    NOT NULL UNIQUE,
    tanggal_pesanan   DATE           NOT NULL,
    tanggal_perkiraan DATE,
    pelanggan_kode    VARCHAR(20),
    berat_pesanan_kg  NUMERIC(12, 3) NOT NULL CHECK (berat_pesanan_kg > 0),
    harga_per_kg      NUMERIC(14, 2) NOT NULL CHECK (harga_per_kg > 0),
    total             NUMERIC(16, 2) GENERATED ALWAYS AS (ROUND(berat_pesanan_kg * harga_per_kg, 0)) STORED,
    status            status_pesanan NOT NULL DEFAULT 'draft',
    catatan           TEXT,
    dibuat_oleh       BIGINT         NOT NULL REFERENCES users (id),
    dibuat_pada       TIMESTAMPTZ    NOT NULL DEFAULT now(),
    diperbarui_pada   TIMESTAMPTZ    NOT NULL DEFAULT now()
);

CREATE INDEX ix_pesanan_status_tanggal ON pesanan (status, tanggal_pesanan DESC);

CREATE TABLE penjualan (
    id                  BIGSERIAL PRIMARY KEY,
    tanggal             DATE           NOT NULL,
    pesanan_id          BIGINT         REFERENCES pesanan (id),
    berat_diserahkan_kg NUMERIC(12, 3) NOT NULL CHECK (berat_diserahkan_kg > 0),
    harga_per_kg        NUMERIC(14, 2) NOT NULL CHECK (harga_per_kg > 0),
    total               NUMERIC(16, 2) GENERATED ALWAYS AS (ROUND(berat_diserahkan_kg * harga_per_kg, 0)) STORED,
    dibuat_oleh         BIGINT         NOT NULL REFERENCES users (id),
    catatan             TEXT,
    dibuat_pada         TIMESTAMPTZ    NOT NULL DEFAULT now()
);

CREATE INDEX ix_penjualan_tanggal ON penjualan (tanggal DESC, id DESC);

CREATE TABLE koreksi (
    id               BIGSERIAL PRIMARY KEY,
    tanggal          DATE           NOT NULL,
    stok_fisik_kg    NUMERIC(12, 3) NOT NULL CHECK (stok_fisik_kg >= 0),
    saldo_sistem_kg  NUMERIC(12, 3) NOT NULL,
    selisih_kg       NUMERIC(12, 3) GENERATED ALWAYS AS (stok_fisik_kg - saldo_sistem_kg) STORED,
    alasan           TEXT           NOT NULL CHECK (length(btrim(alasan)) >= 5),
    status           status_koreksi NOT NULL DEFAULT 'usulan',
    alasan_penolakan TEXT,
    usulan_oleh      BIGINT         NOT NULL REFERENCES users (id),
    disetujui_oleh   BIGINT         REFERENCES users (id),
    dibuat_pada      TIMESTAMPTZ    NOT NULL DEFAULT now(),
    diproses_pada     TIMESTAMPTZ
);

CREATE INDEX ix_koreksi_status_tanggal ON koreksi (status, tanggal DESC);

CREATE TABLE referensi_alasan_koreksi (
    id    BIGSERIAL PRIMARY KEY,
    kode  VARCHAR(30)  NOT NULL UNIQUE,
    label VARCHAR(150) NOT NULL,
    aktif BOOLEAN      NOT NULL DEFAULT TRUE
);

INSERT INTO referensi_alasan_koreksi (kode, label) VALUES
    ('telur_rusak', 'Telur rusak pecah atau tidak layak jual'),
    ('susut_alamiah', 'Susut alami (kulit telur, penguapan)'),
    ('selisih_timbang', 'Selisih timbangan'),
    ('pencurian', 'Diserahkan pihak lain tanpa pencatatan'),
    ('kerusakan_kendaraan', 'Kerusakan saat pengangkutan'),
    ('lainnya', 'Alasan lain');
