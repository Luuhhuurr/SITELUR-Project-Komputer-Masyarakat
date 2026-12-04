use axum::extract::{Path, Query, State};
use axum::response::Response;
use axum::Json;
use rust_decimal::Decimal;

use crate::auth::{self, Pengguna as PenggunaAktif, Peran};
use crate::domain;
use crate::dto::{CatatProduksiRequest, ProduksiQuery};
use crate::error::{AppError, AppResult};
use crate::state::AppState;

use super::{daftar, dibuat, ok, teks_bersih, AlamatIp};

const PETUGAS: &[Peran] = &[Peran::Petugas, Peran::Pengurus, Peran::Admin];
const PENGURUS: &[Peran] = &[Peran::Pengurus, Peran::Admin];

/// GET /produksi
pub async fn list(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<ProduksiQuery>,
) -> AppResult<Response> {
    let (halaman, per_halaman) = crate::dto::HalamanQuery {
        halaman: query.halaman,
        per_halaman: query.per_halaman,
    }
    .ambil();
    let (data, total) =
        crate::repo::daftar_produksi(&state.pool, halaman, per_halaman, query.dari, query.sampai)
            .await?;
    Ok(daftar(data, total, halaman, per_halaman))
}

/// GET /produksi/{id}
pub async fn detail(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    let produksi = crate::repo::produksi_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Data produksi tidak ditemukan."))?;
    Ok(ok(produksi))
}

/// POST /produksi — BR-02, BR-03, BR-04, BR-07.
pub async fn buat(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Json(req): Json<CatatProduksiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PETUGAS)?;

    domain::validasi_populasi(req.populasi_ayam)?;
    if req.jumlah_butir < 0 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "jumlah_butir",
            "Jumlah butir tidak boleh negatif.",
        ));
    }

    let berat_total = domain::desimal_dari_f64(
        req.berat_total_kg,
        "berat_total_kg",
        "Berat total harus berupa angka.",
    )?;
    let berat_rusak = match req.berat_rusak_kg {
        Some(v) => {
            domain::desimal_dari_f64(v, "berat_rusak_kg", "Berat rusak harus berupa angka.")?
        }
        None => Decimal::ZERO,
    };
    let layak = domain::berat_layak_jual(berat_total, berat_rusak)?;
    let _produktivitas = domain::produktivitas_pct(req.jumlah_butir, req.populasi_ayam)?;
    let catatan = teks_bersih(req.catatan);

    let mut tx = state.pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;

    let id = crate::repo::insert_produksi(
        &mut tx,
        req.tanggal,
        req.jumlah_butir,
        berat_total,
        berat_rusak,
        req.populasi_ayam,
        catatan.as_deref(),
        pengguna.id,
    )
    .await?;

    let stok_setelah = crate::repo::insert_ledger(
        &mut tx,
        req.tanggal,
        "masuk",
        Some("produksi"),
        Some(id),
        layak,
        catatan.as_deref(),
        pengguna.id,
    )
    .await?;

    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
        "create",
        "produksi",
        Some(id),
        None,
        Some(serde_json::json!({
            "tanggal": req.tanggal.to_string(),
            "jumlah_butir": req.jumlah_butir,
            "berat_total_kg": req.berat_total_kg,
            "berat_rusak_kg": req.berat_rusak_kg,
            "populasi_ayam": req.populasi_ayam,
            "catatan": catatan
        })),
        ip.0.as_deref(),
    )
    .await?;

    tx.commit().await?;

    let mut produksi = crate::repo::produksi_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Data produksi gagal dimuat setelah disimpan."))?;
    produksi.stok_setelah = Some(crate::repo::n(stok_setelah));

    Ok(dibuat(produksi))
}

/// PUT /produksi/{id} — koreksi data produksi oleh pengurus (menyesuaikan ledger).
pub async fn ubah(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
    Json(req): Json<CatatProduksiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;

    let lama = crate::repo::produksi_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Data produksi tidak ditemukan."))?;

    domain::validasi_populasi(req.populasi_ayam)?;
    let berat_total = domain::desimal_dari_f64(
        req.berat_total_kg,
        "berat_total_kg",
        "Berat total harus berupa angka.",
    )?;
    let berat_rusak = match req.berat_rusak_kg {
        Some(v) => {
            domain::desimal_dari_f64(v, "berat_rusak_kg", "Berat rusak harus berupa angka.")?
        }
        None => Decimal::ZERO,
    };
    let layak = domain::berat_layak_jual(berat_total, berat_rusak)?;
    let catatan = teks_bersih(req.catatan);

    let selisih = layak - Decimal::try_from(lama.berat_layak_jual_kg).unwrap_or(Decimal::ZERO);

    let mut tx = state.pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;

    crate::repo::update_produksi(
        &mut tx,
        id,
        req.tanggal,
        req.jumlah_butir,
        berat_total,
        berat_rusak,
        req.populasi_ayam,
        catatan.as_deref(),
    )
    .await?;

    if !selisih.is_zero() {
        let (jenis, keterangan) = if selisih > Decimal::ZERO {
            ("masuk", "Penyesuaian koreksi data produksi")
        } else {
            ("keluar", "Penyesuaian koreksi data produksi")
        };
        crate::repo::insert_ledger(
            &mut tx,
            req.tanggal,
            jenis,
            Some("produksi"),
            Some(id),
            selisih,
            Some(keterangan),
            pengguna.id,
        )
        .await?;
    }

    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
        "update",
        "produksi",
        Some(id),
        Some(serde_json::json!({
            "tanggal": lama.tanggal.to_string(),
            "jumlah_butir": lama.jumlah_butir,
            "berat_total_kg": lama.berat_total_kg,
            "berat_rusak_kg": lama.berat_rusak_kg,
            "populasi_ayam": lama.populasi_ayam,
            "catatan": lama.catatan
        })),
        Some(serde_json::json!({
            "tanggal": req.tanggal.to_string(),
            "jumlah_butir": req.jumlah_butir,
            "berat_total_kg": req.berat_total_kg,
            "berat_rusak_kg": req.berat_rusak_kg,
            "populasi_ayam": req.populasi_ayam,
            "catatan": catatan
        })),
        ip.0.as_deref(),
    )
    .await?;

    tx.commit().await?;

    let produksi = crate::repo::produksi_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Data produksi gagal dimuat setelah diubah."))?;
    Ok(ok(produksi))
}

/// DELETE /produksi/{id} — pembatalan produksi oleh pengurus (ledger pembalik).
pub async fn hapus(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;

    let lama = crate::repo::produksi_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Data produksi tidak ditemukan."))?;

    let berat = Decimal::try_from(lama.berat_layak_jual_kg).unwrap_or(Decimal::ZERO);

    let mut tx = state.pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;

    sqlx::query("DELETE FROM produksi WHERE id = $1")
        .bind(id)
        .execute(&mut *tx)
        .await?;

    if !berat.is_zero() {
        crate::repo::insert_ledger(
            &mut tx,
            lama.tanggal,
            "keluar",
            Some("produksi"),
            Some(id),
            -berat,
            Some("Pembatalan data produksi"),
            pengguna.id,
        )
        .await?;
    }

    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
        "delete",
        "produksi",
        Some(id),
        Some(serde_json::json!({
            "tanggal": lama.tanggal.to_string(),
            "jumlah_butir": lama.jumlah_butir,
            "berat_layak_jual_kg": lama.berat_layak_jual_kg
        })),
        None,
        ip.0.as_deref(),
    )
    .await?;

    tx.commit().await?;

    Ok(ok(
        serde_json::json!({ "pesan": "Data produksi berhasil dibatalkan." }),
    ))
}
