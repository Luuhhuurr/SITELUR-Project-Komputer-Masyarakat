//! Use case pesanan dan penjualan — BR-05, BR-10, BR-11, BR-12.

use rust_decimal::Decimal;
use sqlx::PgPool;

use crate::domain;
use crate::dto::{BuatPesananRequest, Penjualan, Pesanan, RealisasiRequest, UbahPesananRequest};
use crate::error::{AppError, AppResult};
use crate::util::{bersih, teks_bersih};

/// Buat pesanan — BR-11: pembuatan pesanan tidak menyentuh stok.
pub async fn buat_pesanan(
    pool: &PgPool,
    req: &BuatPesananRequest,
    oleh: i64,
    alamat_ip: Option<&str>,
) -> AppResult<Pesanan> {
    let berat = domain::desimal_dari_f64(
        req.berat_pesanan_kg,
        "berat_pesanan_kg",
        "Berat pesanan harus berupa angka.",
    )?;
    let harga = domain::desimal_dari_f64(
        req.harga_per_kg,
        "harga_per_kg",
        "Harga per kg harus berupa angka.",
    )?;
    domain::total_harga(berat, harga)?;

    let status = req
        .status
        .as_deref()
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "menunggu".to_string());
    if status != "draft" && status != "menunggu" {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "status",
            "Status pesanan hanya boleh `draft` atau `menunggu`.",
        ));
    }

    let pelanggan = teks_bersih(req.pelanggan_kode.clone());
    let catatan = teks_bersih(req.catatan.clone());

    let mut tx = pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;

    let kode = buat_kode_pesanan(&mut tx, req.tanggal_pesanan).await?;
    let id = crate::repo::insert_pesanan(
        &mut tx,
        &kode,
        req.tanggal_pesanan,
        req.tanggal_perkiraan,
        pelanggan.as_deref(),
        berat,
        harga,
        &status,
        catatan.as_deref(),
        oleh,
    )
    .await?;

    crate::repo::insert_audit(
        &mut tx,
        Some(oleh),
        "create",
        "pesanan",
        Some(id),
        None,
        Some(serde_json::json!({
            "kode": kode,
            "tanggal_pesanan": req.tanggal_pesanan.to_string(),
            "pelanggan_kode": pelanggan,
            "berat_pesanan_kg": req.berat_pesanan_kg,
            "harga_per_kg": req.harga_per_kg,
            "status": status,
            "catatan": catatan
        })),
        alamat_ip,
    )
    .await?;

    tx.commit().await?;

    crate::repo::pesanan_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Pesanan gagal dimuat setelah disimpan."))
}

/// Ubah pesanan yang belum direalisasikan.
pub async fn ubah_pesanan(
    pool: &PgPool,
    id: i64,
    req: &UbahPesananRequest,
    oleh: i64,
    alamat_ip: Option<&str>,
) -> AppResult<Pesanan> {
    let lama = crate::repo::pesanan_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Pesanan tidak ditemukan."))?;

    if lama.status != "draft" && lama.status != "menunggu" {
        return Err(AppError::konflik(format!(
            "Pesanan berstatus `{}` tidak dapat diubah.",
            lama.status
        )));
    }

    let berat = match req.berat_pesanan_kg {
        Some(v) => Some(domain::desimal_dari_f64(
            v,
            "berat_pesanan_kg",
            "Berat pesanan harus berupa angka.",
        )?),
        None => None,
    };
    let harga = match req.harga_per_kg {
        Some(v) => Some(domain::desimal_dari_f64(
            v,
            "harga_per_kg",
            "Harga per kg harus berupa angka.",
        )?),
        None => None,
    };
    if let (Some(b), Some(h)) = (berat, harga) {
        domain::total_harga(b, h)?;
    }

    let pelanggan = req.pelanggan_kode.as_deref().and_then(bersih);
    let catatan = req.catatan.as_deref().and_then(bersih);

    let mut tx = pool.begin().await?;
    crate::repo::update_pesanan(
        &mut tx,
        id,
        req.tanggal_perkiraan,
        pelanggan.as_deref(),
        berat,
        harga,
        catatan.as_deref(),
    )
    .await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(oleh),
        "update",
        "pesanan",
        Some(id),
        Some(serde_json::json!({
            "berat_pesanan_kg": lama.berat_pesanan_kg,
            "harga_per_kg": lama.harga_per_kg,
            "catatan": lama.catatan
        })),
        Some(serde_json::json!({
            "berat_pesanan_kg": req.berat_pesanan_kg,
            "harga_per_kg": req.harga_per_kg,
            "catatan": catatan
        })),
        alamat_ip,
    )
    .await?;
    tx.commit().await?;

    crate::repo::pesanan_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Pesanan gagal dimuat setelah diubah."))
}

/// Batalkan pesanan yang belum diserahkan.
pub async fn batal_pesanan(
    pool: &PgPool,
    id: i64,
    oleh: i64,
    alamat_ip: Option<&str>,
) -> AppResult<Pesanan> {
    let pesanan = crate::repo::pesanan_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Pesanan tidak ditemukan."))?;

    if pesanan.status == "batal" {
        return Err(AppError::konflik("Pesanan sudah dibatalkan."));
    }
    if pesanan.status == "diserahkan" || pesanan.status == "lunas" {
        return Err(AppError::konflik(
            "Pesanan yang sudah diserahkan tidak dapat dibatalkan.",
        ));
    }

    let mut tx = pool.begin().await?;
    crate::repo::set_status_pesanan(&mut tx, id, "batal").await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(oleh),
        "cancel",
        "pesanan",
        Some(id),
        Some(serde_json::json!({ "status": pesanan.status })),
        Some(serde_json::json!({ "status": "batal" })),
        alamat_ip,
    )
    .await?;
    tx.commit().await?;

    crate::repo::pesanan_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Pesanan gagal dimuat setelah dibatalkan."))
}

/// Realisasi penyerahan telur — BR-05, BR-12.
///
/// Realisasi boleh sebagian, sehingga satu pesanan dapat menjadi beberapa baris
/// penjualan. Stok dipotong sebesar berat yang diserahkan.
pub async fn realisasi(
    pool: &PgPool,
    id: i64,
    req: &RealisasiRequest,
    oleh: i64,
    alamat_ip: Option<&str>,
) -> AppResult<Penjualan> {
    let berat = domain::desimal_dari_f64(
        req.berat_diserahkan_kg,
        "berat_diserahkan_kg",
        "Berat yang diserahkan harus berupa angka.",
    )?;
    let harga = domain::desimal_dari_f64(
        req.harga_per_kg,
        "harga_per_kg",
        "Harga per kg harus berupa angka.",
    )?;
    domain::total_harga(berat, harga)?;

    let pesanan = crate::repo::pesanan_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Pesanan tidak ditemukan."))?;

    if pesanan.status != "draft" && pesanan.status != "menunggu" {
        return Err(AppError::konflik(format!(
            "Pesanan berstatus `{}` tidak dapat direalisasikan.",
            pesanan.status
        )));
    }

    let catatan = teks_bersih(req.catatan.clone());

    let mut tx = pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;

    let saldo = crate::repo::saldo_stok(&mut *tx).await?;
    domain::cek_stok_cukup(saldo, berat)?;

    let penjualan_id = crate::repo::insert_penjualan(
        &mut tx,
        req.tanggal,
        Some(id),
        berat,
        harga,
        catatan.as_deref(),
        oleh,
    )
    .await?;

    let stok_setelah = crate::repo::insert_ledger(
        &mut tx,
        req.tanggal,
        "keluar",
        Some("penjualan"),
        Some(penjualan_id),
        -berat,
        Some(&format!("Realisasi pesanan {}", pesanan.kode)),
        oleh,
    )
    .await?;

    // Pesanan ditandai selesai hanya setelah seluruh beratnya diserahkan.
    let sudah = crate::repo::berat_ter_realisasi(&mut tx, id).await?;
    let total_pesanan = Decimal::try_from(pesanan.berat_pesanan_kg).unwrap_or(Decimal::ZERO);
    if sudah >= total_pesanan {
        crate::repo::set_status_pesanan(&mut tx, id, "diserahkan").await?;
    }

    crate::repo::insert_audit(
        &mut tx,
        Some(oleh),
        "create",
        "penjualan",
        Some(penjualan_id),
        None,
        Some(serde_json::json!({
            "tanggal": req.tanggal.to_string(),
            "pesanan_id": id,
            "berat_diserahkan_kg": req.berat_diserahkan_kg,
            "harga_per_kg": req.harga_per_kg,
            "catatan": catatan
        })),
        alamat_ip,
    )
    .await?;

    tx.commit().await?;

    let mut penjualan = crate::repo::penjualan_by_id(pool, penjualan_id)
        .await?
        .ok_or_else(|| AppError::internal("Data penjualan gagal dimuat setelah disimpan."))?;
    penjualan.stok_setelah = Some(crate::repo::n(stok_setelah));

    Ok(penjualan)
}

/// Buat kode pesanan berurutan per hari: `PSN-YYYYMMDD-NNN`.
async fn buat_kode_pesanan(
    tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    tanggal: chrono::NaiveDate,
) -> AppResult<String> {
    let prefiks = format!("PSN-{}", tanggal.format("%Y%m%d"));
    let jumlah: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM pesanan WHERE kode LIKE $1")
        .bind(format!("{prefiks}%"))
        .fetch_one(&mut **tx)
        .await?;
    Ok(format!("{prefiks}-{:03}", jumlah + 1))
}
