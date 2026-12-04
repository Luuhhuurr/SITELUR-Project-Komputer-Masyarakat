-- 002_produksi_stok.sql — pencatatan produksi dan buku besar stok (append-only)

CREATE TABLE produksi (
    id                BIGSERIAL PRIMARY KEY,
    tanggal           DATE           NOT NULL,
    jumlah_butir      INTEGER        NOT NULL CHECK (jumlah_butir >= 0),
    berat_total_kg    NUMERIC(12, 3) NOT NULL CHECK (berat_total_kg >= 0),
    berat_rusak_kg    NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (berat_rusak_kg >= 0),
    berat_layak_jual_kg NUMERIC(12, 3) GENERATED ALWAYS AS (berat_total_kg - berat_rusak_kg) STORED,
    populasi_ayam     INTEGER        NOT NULL CHECK (populasi_ayam >= 1),
    produktivitas_pct NUMERIC(6, 2) GENERATED ALWAYS AS (
        ROUND((jumlah_butir::NUMERIC / populasi_ayam::NUMERIC) * 100, 2)
    ) STORED,
    populasi_id       BIGINT         REFERENCES populasi (id),
    dicatat_oleh      BIGINT         NOT NULL REFERENCES users (id),
    catatan           TEXT,
    dibuat_pada       TIMESTAMPTZ    NOT NULL DEFAULT now(),
    diperbarui_pada   TIMESTAMPTZ    NOT NULL DEFAULT now(),

    -- BR-03: berat telur rusak tidak boleh melebihi berat total
    CONSTRAINT ck_produksi_rusak_le_total CHECK (berat_rusak_kg <= berat_total_kg)
);

CREATE INDEX ix_produksi_tanggal ON produksi (tanggal DESC, id DESC);

-- Buku besar stok: setiap baris adalah delta (+/-) dan saldo setelahnya.
-- Append-only: koreksi selalu menambah baris baru, tidak mengubah baris lama.
CREATE TABLE stok_ledger (
    id           BIGSERIAL PRIMARY KEY,
    tanggal      DATE          NOT NULL,
    jenis        jenis_ledger  NOT NULL,
    ref_tipe     ref_tipe,
    ref_id       BIGINT,
    delta_kg     NUMERIC(12, 3) NOT NULL,
    saldo_setelah NUMERIC(12, 3) NOT NULL,
    keterangan   TEXT,
    dicatat_oleh BIGINT        NOT NULL REFERENCES users (id),
    dibuat_pada  TIMESTAMPTZ   NOT NULL DEFAULT now(),

    -- Baris ledger selain koreksi harus punya rujukan sumber
    CONSTRAINT ck_ledger_ref CHECK (
        jenis = 'koreksi' OR (ref_tipe IS NOT NULL AND ref_id IS NOT NULL)
    )
);

CREATE INDEX ix_stok_ledger_tanggal ON stok_ledger (tanggal, id);
CREATE INDEX ix_stok_ledger_jenis ON stok_ledger (jenis, tanggal DESC);
