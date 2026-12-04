-- 004_audit.sql — riwayat perubahan (audit log)

CREATE TABLE audit_log (
    id          BIGSERIAL PRIMARY KEY,
    pengguna_id BIGINT      REFERENCES users (id),
    aksi        VARCHAR(30) NOT NULL,
    entitas     VARCHAR(40) NOT NULL,
    entitas_id  BIGINT,
    data_lama   JSONB,
    data_baru   JSONB,
    alamat_ip   VARCHAR(64),
    dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_audit_log_entitas ON audit_log (entitas, entitas_id);
CREATE INDEX ix_audit_log_waktu ON audit_log (dibuat_pada DESC);
