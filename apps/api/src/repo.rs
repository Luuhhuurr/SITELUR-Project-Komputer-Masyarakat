//! Lapisan akses data (SQLx, kueri runtime-checked).

use chrono::{DateTime, NaiveDate, Utc};
use rust_decimal::prelude::*;
use rust_decimal::Decimal;
use serde_json::Value;
use sqlx::{Executor, PgPool, Postgres, QueryBuilder, Row, Transaction};

use crate::dto::*;
use crate::error::AppResult;

/// Ubah `Decimal` menjadi `f64` untuk dikirim sebagai angka JSON.
pub fn n(nilai: Decimal) -> f64 {
    nilai.to_f64().unwrap_or(0.0)
}

/// Kunci advisory agar penulisan stok tidak saling balapan.
pub async fn kunci_stok<'e, E>(executor: E) -> AppResult<()>
where
    E: Executor<'e, Database = Postgres>,
{
    sqlx::query("SELECT pg_advisory_xact_lock(20260101)")
        .execute(executor)
        .await?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Pengguna
// ---------------------------------------------------------------------------

pub struct UserDb {
    pub id: i64,
    pub username: String,
    pub nama_pengguna: String,
    pub kata_sandi_hash: String,
    pub peran: String,
    pub aktif: bool,
    pub dibuat_pada: DateTime<Utc>,
}

const KOLOM_USER: &str =
    "id, username, nama_pengguna, kata_sandi_hash, peran::text AS peran, aktif, dibuat_pada";

fn map_user(row: &sqlx::postgres::PgRow) -> UserDb {
    UserDb {
        id: row.get("id"),
        username: row.get("username"),
        nama_pengguna: row.get("nama_pengguna"),
        kata_sandi_hash: row.get("kata_sandi_hash"),
        peran: row.get("peran"),
        aktif: row.get("aktif"),
        dibuat_pada: row.get("dibuat_pada"),
    }
}

pub async fn user_by_username(pool: &PgPool, username: &str) -> AppResult<Option<UserDb>> {
    let row = sqlx::query(&format!(
        "SELECT {KOLOM_USER} FROM users WHERE username = $1"
    ))
    .bind(username)
    .fetch_optional(pool)
    .await?;
    Ok(row.as_ref().map(map_user))
}

pub async fn user_by_id(pool: &PgPool, id: i64) -> AppResult<Option<UserDb>> {
    let row = sqlx::query(&format!("SELECT {KOLOM_USER} FROM users WHERE id = $1"))
        .bind(id)
        .fetch_optional(pool)
        .await?;
    Ok(row.as_ref().map(map_user))
}

pub async fn daftar_user(
    pool: &PgPool,
    halaman: i64,
    per_halaman: i64,
) -> AppResult<(Vec<Pengguna>, i64)> {
    let total: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM users")
        .fetch_one(pool)
        .await?;
    let offset = (halaman - 1) * per_halaman;
    let rows = sqlx::query(&format!(
        "SELECT {KOLOM_USER} FROM users ORDER BY id ASC LIMIT $1 OFFSET $2"
    ))
    .bind(per_halaman)
    .bind(offset)
    .fetch_all(pool)
    .await?;
    Ok((
        rows.iter()
            .map(|r| Pengguna {
                id: r.get("id"),
                username: r.get("username"),
                nama_pengguna: r.get("nama_pengguna"),
                peran: r.get("peran"),
                aktif: r.get("aktif"),
                dibuat_pada: r.get("dibuat_pada"),
            })
            .collect(),
        total,
    ))
}

pub async fn insert_user(
    tx: &mut Transaction<'_, Postgres>,
    username: &str,
    nama_pengguna: &str,
    kata_sandi_hash: &str,
    peran: &str,
) -> AppResult<i64> {
    let hasil = sqlx::query(
        "INSERT INTO users (username, nama_pengguna, kata_sandi_hash, peran) VALUES ($1, $2, $3, $4::peran) RETURNING id",
    )
    .bind(username)
    .bind(nama_pengguna)
    .bind(kata_sandi_hash)
    .bind(peran)
    .fetch_one(&mut **tx)
    .await?;
    Ok(hasil.get::<i64, _>("id"))
}

pub async fn update_user(
    tx: &mut Transaction<'_, Postgres>,
    id: i64,
    nama_pengguna: Option<&str>,
    peran: Option<&str>,
    aktif: Option<bool>,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE users SET nama_pengguna = COALESCE($2, nama_pengguna),
                          peran = COALESCE($3::peran, peran),
                          aktif = COALESCE($4, aktif),
                          diperbarui_pada = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(nama_pengguna)
    .bind(peran)
    .bind(aktif)
    .execute(&mut **tx)
    .await?;
    Ok(())
}

pub async fn update_password(
    tx: &mut Transaction<'_, Postgres>,
    id: i64,
    kata_sandi_hash: &str,
) -> AppResult<()> {
    sqlx::query("UPDATE users SET kata_sandi_hash = $2, diperbarui_pada = now() WHERE id = $1")
        .bind(id)
        .bind(kata_sandi_hash)
        .execute(&mut **tx)
        .await?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Populasi
// ---------------------------------------------------------------------------

pub async fn daftar_populasi(pool: &PgPool) -> AppResult<Vec<Populasi>> {
    let rows = sqlx::query(
        "SELECT p.id, p.tanggal, p.jumlah_ayam, p.catatan, p.dibuat_pada,
                u.id AS u_id, u.nama_pengguna AS u_nama
         FROM populasi p JOIN users u ON u.id = p.dicatat_oleh
         ORDER BY p.tanggal DESC, p.id DESC",
    )
    .fetch_all(pool)
    .await?;
    Ok(rows
        .iter()
        .map(|r| Populasi {
            id: r.get("id"),
            tanggal: r.get("tanggal"),
            jumlah_ayam: r.get("jumlah_ayam"),
            catatan: r.get("catatan"),
            dicatat_oleh: PenggunaRingkas {
                id: r.get("u_id"),
                nama: r.get("u_nama"),
            },
            dibuat_pada: r.get("dibuat_pada"),
        })
        .collect())
}

pub async fn insert_populasi(
    tx: &mut Transaction<'_, Postgres>,
    tanggal: NaiveDate,
    jumlah_ayam: i32,
    catatan: Option<&str>,
    oleh: i64,
) -> AppResult<i64> {
    let hasil = sqlx::query(
        "INSERT INTO populasi (tanggal, jumlah_ayam, catatan, dicatat_oleh) VALUES ($1, $2, $3, $4) RETURNING id",
    )
    .bind(tanggal)
    .bind(jumlah_ayam)
    .bind(catatan)
    .bind(oleh)
    .fetch_one(&mut **tx)
    .await?;
    Ok(hasil.get::<i64, _>("id"))
}

// ---------------------------------------------------------------------------
// Produksi
// ---------------------------------------------------------------------------

const KOLOM_PRODUKSI: &str = "p.id, p.tanggal, p.jumlah_butir, p.berat_total_kg, p.berat_rusak_kg,
     p.berat_layak_jual_kg, p.populasi_ayam, p.produktivitas_pct, p.catatan,
     p.dibuat_pada, p.diperbarui_pada, u.id AS u_id, u.nama_pengguna AS u_nama";

fn map_produksi(r: &sqlx::postgres::PgRow) -> Produksi {
    Produksi {
        id: r.get("id"),
        tanggal: r.get("tanggal"),
        jumlah_butir: r.get("jumlah_butir"),
        berat_total_kg: n(r.get("berat_total_kg")),
        berat_rusak_kg: n(r.get("berat_rusak_kg")),
        berat_layak_jual_kg: n(r.get("berat_layak_jual_kg")),
        populasi_ayam: r.get("populasi_ayam"),
        produktivitas_pct: n(r.get("produktivitas_pct")),
        catatan: r.get("catatan"),
        dicatat_oleh: PenggunaRingkas {
            id: r.get("u_id"),
            nama: r.get("u_nama"),
        },
        dibuat_pada: r.get("dibuat_pada"),
        diperbarui_pada: r.get("diperbarui_pada"),
        stok_setelah: None,
    }
}

pub async fn daftar_produksi(
    pool: &PgPool,
    halaman: i64,
    per_halaman: i64,
    dari: Option<NaiveDate>,
    sampai: Option<NaiveDate>,
) -> AppResult<(Vec<Produksi>, i64)> {
    let mut hitung = QueryBuilder::<Postgres>::new("SELECT COUNT(*) FROM produksi WHERE TRUE");
    if let Some(d) = dari {
        hitung.push(" AND tanggal >= ").push_bind(d);
    }
    if let Some(s) = sampai {
        hitung.push(" AND tanggal <= ").push_bind(s);
    }
    let total: i64 = hitung.build_query_scalar().fetch_one(pool).await?;

    let mut qb = QueryBuilder::<Postgres>::new(format!(
        "SELECT {KOLOM_PRODUKSI} FROM produksi p JOIN users u ON u.id = p.dicatat_oleh WHERE TRUE"
    ));
    if let Some(d) = dari {
        qb.push(" AND p.tanggal >= ").push_bind(d);
    }
    if let Some(s) = sampai {
        qb.push(" AND p.tanggal <= ").push_bind(s);
    }
    qb.push(" ORDER BY p.tanggal DESC, p.id DESC LIMIT ")
        .push_bind(per_halaman)
        .push(" OFFSET ")
        .push_bind((halaman - 1) * per_halaman);
    let rows = qb.build().fetch_all(pool).await?;
    Ok((rows.iter().map(map_produksi).collect(), total))
}

pub async fn produksi_by_id(pool: &PgPool, id: i64) -> AppResult<Option<Produksi>> {
    let row = sqlx::query(&format!(
        "SELECT {KOLOM_PRODUKSI} FROM produksi p JOIN users u ON u.id = p.dicatat_oleh WHERE p.id = $1"
    ))
    .bind(id)
    .fetch_optional(pool)
    .await?;
    Ok(row.as_ref().map(map_produksi))
}

// Parameter fungsi repo mengikuti kolom tabel satu-per-satu agar pemetaan SQL
// tetap mudah diperiksa; service sudah memakai struct DTO sebagai antarmuka.
#[allow(clippy::too_many_arguments)]
pub async fn insert_produksi(
    tx: &mut Transaction<'_, Postgres>,
    tanggal: NaiveDate,
    jumlah_butir: i32,
    berat_total: Decimal,
    berat_rusak: Decimal,
    populasi_ayam: i32,
    catatan: Option<&str>,
    oleh: i64,
) -> AppResult<i64> {
    let hasil = sqlx::query(
        "INSERT INTO produksi (tanggal, jumlah_butir, berat_total_kg, berat_rusak_kg, populasi_ayam, catatan, dicatat_oleh)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
    )
    .bind(tanggal)
    .bind(jumlah_butir)
    .bind(berat_total)
    .bind(berat_rusak)
    .bind(populasi_ayam)
    .bind(catatan)
    .bind(oleh)
    .fetch_one(&mut **tx)
    .await?;
    Ok(hasil.get::<i64, _>("id"))
}

#[allow(clippy::too_many_arguments)]
pub async fn update_produksi(
    tx: &mut Transaction<'_, Postgres>,
    id: i64,
    tanggal: NaiveDate,
    jumlah_butir: i32,
    berat_total: Decimal,
    berat_rusak: Decimal,
    populasi_ayam: i32,
    catatan: Option<&str>,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE produksi SET tanggal = $2, jumlah_butir = $3, berat_total_kg = $4, berat_rusak_kg = $5,
                populasi_ayam = $6, catatan = $7, diperbarui_pada = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(tanggal)
    .bind(jumlah_butir)
    .bind(berat_total)
    .bind(berat_rusak)
    .bind(populasi_ayam)
    .bind(catatan)
    .execute(&mut **tx)
    .await?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Buku besar stok
// ---------------------------------------------------------------------------

/// Saldo stok terkini (baris ledger terakhir).
pub async fn saldo_stok<'e, E>(executor: E) -> AppResult<Decimal>
where
    E: Executor<'e, Database = Postgres>,
{
    let saldo: Option<Decimal> =
        sqlx::query_scalar("SELECT saldo_setelah FROM stok_ledger ORDER BY id DESC LIMIT 1")
            .fetch_optional(executor)
            .await?;
    Ok(saldo.unwrap_or(Decimal::ZERO))
}

/// Tambahkan baris ledger baru dan kembalikan saldo setelahnya.
#[allow(clippy::too_many_arguments)]
pub async fn insert_ledger(
    tx: &mut Transaction<'_, Postgres>,
    tanggal: NaiveDate,
    jenis: &str,
    ref_tipe: Option<&str>,
    ref_id: Option<i64>,
    delta: Decimal,
    keterangan: Option<&str>,
    oleh: i64,
) -> AppResult<Decimal> {
    let sebelumnya = saldo_stok(&mut **tx).await?;
    let saldo_baru = sebelumnya + delta;
    sqlx::query(
        "INSERT INTO stok_ledger (tanggal, jenis, ref_tipe, ref_id, delta_kg, saldo_setelah, keterangan, dicatat_oleh)
         VALUES ($1, $2::jenis_ledger, $3::ref_tipe, $4, $5, $6, $7, $8)",
    )
    .bind(tanggal)
    .bind(jenis)
    .bind(ref_tipe)
    .bind(ref_id)
    .bind(delta)
    .bind(saldo_baru)
    .bind(keterangan)
    .bind(oleh)
    .execute(&mut **tx)
    .await?;
    Ok(saldo_baru)
}

pub async fn daftar_ledger(pool: &PgPool) -> AppResult<Vec<EntriLedger>> {
    let rows = sqlx::query(
        "SELECT l.id, l.tanggal, l.jenis::text AS jenis, l.ref_tipe::text AS ref_tipe, l.ref_id,
                l.delta_kg, l.saldo_setelah, l.keterangan, l.dibuat_pada,
                u.id AS u_id, u.nama_pengguna AS u_nama
         FROM stok_ledger l JOIN users u ON u.id = l.dicatat_oleh
         ORDER BY l.tanggal DESC, l.id DESC",
    )
    .fetch_all(pool)
    .await?;
    Ok(rows
        .iter()
        .map(|r| EntriLedger {
            id: r.get("id"),
            tanggal: r.get("tanggal"),
            jenis: r.get("jenis"),
            ref_tipe: r.get("ref_tipe"),
            ref_id: r.get("ref_id"),
            delta_kg: n(r.get("delta_kg")),
            saldo_setelah: n(r.get("saldo_setelah")),
            keterangan: r.get("keterangan"),
            dicatat_oleh: PenggunaRingkas {
                id: r.get("u_id"),
                nama: r.get("u_nama"),
            },
            dibuat_pada: r.get("dibuat_pada"),
        })
        .collect())
}

// ---------------------------------------------------------------------------
// Koreksi stok
// ---------------------------------------------------------------------------

const KOLOM_KOREKSI: &str = "k.id, k.tanggal, k.stok_fisik_kg, k.saldo_sistem_kg, k.selisih_kg,
     k.alasan, k.status::text AS status, k.alasan_penolakan, k.dibuat_pada, k.diproses_pada,
     u1.id AS u1_id, u1.nama_pengguna AS u1_nama,
     u2.id AS u2_id, u2.nama_pengguna AS u2_nama";

fn map_koreksi(r: &sqlx::postgres::PgRow) -> Koreksi {
    let u2_id: Option<i64> = r.get("u2_id");
    Koreksi {
        id: r.get("id"),
        tanggal: r.get("tanggal"),
        stok_fisik_kg: n(r.get("stok_fisik_kg")),
        saldo_sistem_kg: n(r.get("saldo_sistem_kg")),
        selisih_kg: n(r.get("selisih_kg")),
        alasan: r.get("alasan"),
        status: r.get("status"),
        alasan_penolakan: r.get("alasan_penolakan"),
        usulan_oleh: PenggunaRingkas {
            id: r.get("u1_id"),
            nama: r.get("u1_nama"),
        },
        disetujui_oleh: u2_id.map(|id| PenggunaRingkas {
            id,
            nama: r.get("u2_nama"),
        }),
        dibuat_pada: r.get("dibuat_pada"),
        diproses_pada: r.get("diproses_pada"),
    }
}

pub async fn daftar_koreksi(pool: &PgPool) -> AppResult<Vec<Koreksi>> {
    let rows = sqlx::query(&format!(
        "SELECT {KOLOM_KOREKSI} FROM koreksi k
         JOIN users u1 ON u1.id = k.usulan_oleh
         LEFT JOIN users u2 ON u2.id = k.disetujui_oleh
         ORDER BY k.tanggal DESC, k.id DESC"
    ))
    .fetch_all(pool)
    .await?;
    Ok(rows.iter().map(map_koreksi).collect())
}

pub async fn koreksi_by_id<'e, E>(executor: E, id: i64) -> AppResult<Option<Koreksi>>
where
    E: Executor<'e, Database = Postgres>,
{
    let row = sqlx::query(&format!(
        "SELECT {KOLOM_KOREKSI} FROM koreksi k
         JOIN users u1 ON u1.id = k.usulan_oleh
         LEFT JOIN users u2 ON u2.id = k.disetujui_oleh
         WHERE k.id = $1"
    ))
    .bind(id)
    .fetch_optional(executor)
    .await?;
    Ok(row.as_ref().map(map_koreksi))
}

pub async fn insert_koreksi(
    tx: &mut Transaction<'_, Postgres>,
    tanggal: NaiveDate,
    stok_fisik: Decimal,
    saldo_sistem: Decimal,
    alasan: &str,
    oleh: i64,
) -> AppResult<i64> {
    let hasil = sqlx::query(
        "INSERT INTO koreksi (tanggal, stok_fisik_kg, saldo_sistem_kg, alasan, usulan_oleh)
         VALUES ($1, $2, $3, $4, $5) RETURNING id",
    )
    .bind(tanggal)
    .bind(stok_fisik)
    .bind(saldo_sistem)
    .bind(alasan)
    .bind(oleh)
    .fetch_one(&mut **tx)
    .await?;
    Ok(hasil.get::<i64, _>("id"))
}

pub async fn setujui_koreksi(
    tx: &mut Transaction<'_, Postgres>,
    id: i64,
    oleh: i64,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE koreksi SET status = 'diterima', disetujui_oleh = $2, diproses_pada = now() WHERE id = $1",
    )
    .bind(id)
    .bind(oleh)
    .execute(&mut **tx)
    .await?;
    Ok(())
}

pub async fn tolak_koreksi(
    tx: &mut Transaction<'_, Postgres>,
    id: i64,
    alasan_penolakan: &str,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE koreksi SET status = 'ditolak', alasan_penolakan = $2, diproses_pada = now() WHERE id = $1",
    )
    .bind(id)
    .bind(alasan_penolakan)
    .execute(&mut **tx)
    .await?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Pesanan & penjualan
// ---------------------------------------------------------------------------

const KOLOM_PESANAN: &str = "ps.id, ps.kode, ps.tanggal_pesanan, ps.tanggal_perkiraan,
     ps.pelanggan_kode, ps.berat_pesanan_kg, ps.harga_per_kg, ps.total, ps.status::text AS status,
     ps.catatan, ps.dibuat_pada, u.id AS u_id, u.nama_pengguna AS u_nama";

fn map_pesanan(r: &sqlx::postgres::PgRow) -> Pesanan {
    Pesanan {
        id: r.get("id"),
        kode: r.get("kode"),
        tanggal_pesanan: r.get("tanggal_pesanan"),
        tanggal_perkiraan: r.get("tanggal_perkiraan"),
        pelanggan_kode: r.get("pelanggan_kode"),
        berat_pesanan_kg: n(r.get("berat_pesanan_kg")),
        harga_per_kg: n(r.get("harga_per_kg")),
        total: n(r.get("total")),
        status: r.get("status"),
        catatan: r.get("catatan"),
        dibuat_oleh: PenggunaRingkas {
            id: r.get("u_id"),
            nama: r.get("u_nama"),
        },
        dibuat_pada: r.get("dibuat_pada"),
        realisasi: Vec::new(),
    }
}

pub async fn daftar_pesanan(
    pool: &PgPool,
    halaman: i64,
    per_halaman: i64,
    status: Option<&str>,
    dari: Option<NaiveDate>,
    sampai: Option<NaiveDate>,
) -> AppResult<(Vec<Pesanan>, i64)> {
    let mut hitung = QueryBuilder::<Postgres>::new("SELECT COUNT(*) FROM pesanan WHERE TRUE");
    if let Some(s) = status {
        hitung.push(" AND status::text = ").push_bind(s.to_string());
    }
    if let Some(d) = dari {
        hitung.push(" AND tanggal_pesanan >= ").push_bind(d);
    }
    if let Some(s) = sampai {
        hitung.push(" AND tanggal_pesanan <= ").push_bind(s);
    }
    let total: i64 = hitung.build_query_scalar().fetch_one(pool).await?;

    let mut qb = QueryBuilder::<Postgres>::new(format!(
        "SELECT {KOLOM_PESANAN} FROM pesanan ps JOIN users u ON u.id = ps.dibuat_oleh WHERE TRUE"
    ));
    if let Some(s) = status {
        qb.push(" AND ps.status::text = ").push_bind(s.to_string());
    }
    if let Some(d) = dari {
        qb.push(" AND ps.tanggal_pesanan >= ").push_bind(d);
    }
    if let Some(s) = sampai {
        qb.push(" AND ps.tanggal_pesanan <= ").push_bind(s);
    }
    qb.push(" ORDER BY ps.tanggal_pesanan DESC, ps.id DESC LIMIT ")
        .push_bind(per_halaman)
        .push(" OFFSET ")
        .push_bind((halaman - 1) * per_halaman);
    let rows = qb.build().fetch_all(pool).await?;
    let mut hasil: Vec<Pesanan> = rows.iter().map(map_pesanan).collect();
    lampirkan_realisasi(pool, &mut hasil).await?;
    Ok((hasil, total))
}

async fn lampirkan_realisasi(pool: &PgPool, pesanan: &mut [Pesanan]) -> AppResult<()> {
    if pesanan.is_empty() {
        return Ok(());
    }
    let ids: Vec<i64> = pesanan.iter().map(|p| p.id).collect();
    let mut qb = QueryBuilder::<Postgres>::new(
        "SELECT pj.id, pj.tanggal, pj.pesanan_id, pj.berat_diserahkan_kg, pj.harga_per_kg,
                pj.total, pj.catatan, pj.dibuat_pada, u.id AS u_id, u.nama_pengguna AS u_nama
         FROM penjualan pj JOIN users u ON u.id = pj.dibuat_oleh WHERE pj.pesanan_id IN (",
    );
    let mut terpisah = qb.separated(", ");
    for id in &ids {
        terpisah.push_bind(*id);
    }
    terpisah.push_unseparated(") ORDER BY pj.tanggal ASC, pj.id ASC");
    let rows = qb.build().fetch_all(pool).await?;

    for row in rows.iter() {
        let penjualan = Penjualan {
            id: row.get("id"),
            tanggal: row.get("tanggal"),
            pesanan_id: row.get("pesanan_id"),
            berat_diserahkan_kg: n(row.get("berat_diserahkan_kg")),
            harga_per_kg: n(row.get("harga_per_kg")),
            total: n(row.get("total")),
            catatan: row.get("catatan"),
            dibuat_oleh: PenggunaRingkas {
                id: row.get("u_id"),
                nama: row.get("u_nama"),
            },
            dibuat_pada: row.get("dibuat_pada"),
            stok_setelah: None,
        };
        let pesanan_id = penjualan.pesanan_id.unwrap_or_default();
        if let Some(p) = pesanan.iter_mut().find(|p| p.id == pesanan_id) {
            p.realisasi.push(penjualan);
        }
    }
    Ok(())
}

pub async fn pesanan_by_id(pool: &PgPool, id: i64) -> AppResult<Option<Pesanan>> {
    let row = sqlx::query(&format!(
        "SELECT {KOLOM_PESANAN} FROM pesanan ps JOIN users u ON u.id = ps.dibuat_oleh WHERE ps.id = $1"
    ))
    .bind(id)
    .fetch_optional(pool)
    .await?;
    let mut hasil = row.as_ref().map(map_pesanan);
    if let Some(p) = hasil.as_mut() {
        let slice = std::slice::from_mut(p);
        lampirkan_realisasi(pool, slice).await?;
    }
    Ok(hasil)
}

#[allow(clippy::too_many_arguments)]
pub async fn insert_pesanan(
    tx: &mut Transaction<'_, Postgres>,
    kode: &str,
    tanggal_pesanan: NaiveDate,
    tanggal_perkiraan: Option<NaiveDate>,
    pelanggan_kode: Option<&str>,
    berat: Decimal,
    harga: Decimal,
    status: &str,
    catatan: Option<&str>,
    oleh: i64,
) -> AppResult<i64> {
    let hasil = sqlx::query(
        "INSERT INTO pesanan (kode, tanggal_pesanan, tanggal_perkiraan, pelanggan_kode,
                              berat_pesanan_kg, harga_per_kg, status, catatan, dibuat_oleh)
         VALUES ($1, $2, $3, $4, $5, $6, $7::status_pesanan, $8, $9) RETURNING id",
    )
    .bind(kode)
    .bind(tanggal_pesanan)
    .bind(tanggal_perkiraan)
    .bind(pelanggan_kode)
    .bind(berat)
    .bind(harga)
    .bind(status)
    .bind(catatan)
    .bind(oleh)
    .fetch_one(&mut **tx)
    .await?;
    Ok(hasil.get::<i64, _>("id"))
}

pub async fn update_pesanan(
    tx: &mut Transaction<'_, Postgres>,
    id: i64,
    tanggal_perkiraan: Option<NaiveDate>,
    pelanggan_kode: Option<&str>,
    berat: Option<Decimal>,
    harga: Option<Decimal>,
    catatan: Option<&str>,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE pesanan SET tanggal_perkiraan = COALESCE($2, tanggal_perkiraan),
                pelanggan_kode = COALESCE($3, pelanggan_kode),
                berat_pesanan_kg = COALESCE($4, berat_pesanan_kg),
                harga_per_kg = COALESCE($5, harga_per_kg),
                catatan = COALESCE($6, catatan),
                diperbarui_pada = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(tanggal_perkiraan)
    .bind(pelanggan_kode)
    .bind(berat)
    .bind(harga)
    .bind(catatan)
    .execute(&mut **tx)
    .await?;
    Ok(())
}

pub async fn set_status_pesanan(
    tx: &mut Transaction<'_, Postgres>,
    id: i64,
    status: &str,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE pesanan SET status = $2::status_pesanan, diperbarui_pada = now() WHERE id = $1",
    )
    .bind(id)
    .bind(status)
    .execute(&mut **tx)
    .await?;
    Ok(())
}

/// Total berat yang sudah direalisasikan untuk sebuah pesanan.
pub async fn berat_ter_realisasi(
    tx: &mut Transaction<'_, Postgres>,
    pesanan_id: i64,
) -> AppResult<Decimal> {
    let total: Option<Decimal> = sqlx::query_scalar(
        "SELECT COALESCE(SUM(berat_diserahkan_kg), 0) FROM penjualan WHERE pesanan_id = $1",
    )
    .bind(pesanan_id)
    .fetch_one(&mut **tx)
    .await?;
    Ok(total.unwrap_or(Decimal::ZERO))
}

pub async fn insert_penjualan(
    tx: &mut Transaction<'_, Postgres>,
    tanggal: NaiveDate,
    pesanan_id: Option<i64>,
    berat: Decimal,
    harga: Decimal,
    catatan: Option<&str>,
    oleh: i64,
) -> AppResult<i64> {
    let hasil = sqlx::query(
        "INSERT INTO penjualan (tanggal, pesanan_id, berat_diserahkan_kg, harga_per_kg, catatan, dibuat_oleh)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
    )
    .bind(tanggal)
    .bind(pesanan_id)
    .bind(berat)
    .bind(harga)
    .bind(catatan)
    .bind(oleh)
    .fetch_one(&mut **tx)
    .await?;
    Ok(hasil.get::<i64, _>("id"))
}

pub async fn daftar_penjualan(
    pool: &PgPool,
    halaman: i64,
    per_halaman: i64,
    dari: Option<NaiveDate>,
    sampai: Option<NaiveDate>,
) -> AppResult<(Vec<Penjualan>, i64)> {
    let mut hitung = QueryBuilder::<Postgres>::new("SELECT COUNT(*) FROM penjualan WHERE TRUE");
    if let Some(d) = dari {
        hitung.push(" AND tanggal >= ").push_bind(d);
    }
    if let Some(s) = sampai {
        hitung.push(" AND tanggal <= ").push_bind(s);
    }
    let total: i64 = hitung.build_query_scalar().fetch_one(pool).await?;

    let mut qb = QueryBuilder::<Postgres>::new(
        "SELECT pj.id, pj.tanggal, pj.pesanan_id, pj.berat_diserahkan_kg, pj.harga_per_kg,
                pj.total, pj.catatan, pj.dibuat_pada, u.id AS u_id, u.nama_pengguna AS u_nama
         FROM penjualan pj JOIN users u ON u.id = pj.dibuat_oleh WHERE TRUE",
    );
    if let Some(d) = dari {
        qb.push(" AND pj.tanggal >= ").push_bind(d);
    }
    if let Some(s) = sampai {
        qb.push(" AND pj.tanggal <= ").push_bind(s);
    }
    qb.push(" ORDER BY pj.tanggal DESC, pj.id DESC LIMIT ")
        .push_bind(per_halaman)
        .push(" OFFSET ")
        .push_bind((halaman - 1) * per_halaman);
    let rows = qb.build().fetch_all(pool).await?;
    Ok((
        rows.iter()
            .map(|r| Penjualan {
                id: r.get("id"),
                tanggal: r.get("tanggal"),
                pesanan_id: r.get("pesanan_id"),
                berat_diserahkan_kg: n(r.get("berat_diserahkan_kg")),
                harga_per_kg: n(r.get("harga_per_kg")),
                total: n(r.get("total")),
                catatan: r.get("catatan"),
                dibuat_oleh: PenggunaRingkas {
                    id: r.get("u_id"),
                    nama: r.get("u_nama"),
                },
                dibuat_pada: r.get("dibuat_pada"),
                stok_setelah: None,
            })
            .collect(),
        total,
    ))
}

/// Ambil satu transaksi penjualan beserta nama pembuatnya.
pub async fn penjualan_by_id(pool: &PgPool, id: i64) -> AppResult<Option<Penjualan>> {
    let row = sqlx::query(
        "SELECT pj.id, pj.tanggal, pj.pesanan_id, pj.berat_diserahkan_kg, pj.harga_per_kg,
                pj.total, pj.catatan, pj.dibuat_pada, u.id AS u_id, u.nama_pengguna AS u_nama
         FROM penjualan pj JOIN users u ON u.id = pj.dibuat_oleh WHERE pj.id = $1",
    )
    .bind(id)
    .fetch_optional(pool)
    .await?;
    Ok(row.map(|r| Penjualan {
        id: r.get("id"),
        tanggal: r.get("tanggal"),
        pesanan_id: r.get("pesanan_id"),
        berat_diserahkan_kg: n(r.get("berat_diserahkan_kg")),
        harga_per_kg: n(r.get("harga_per_kg")),
        total: n(r.get("total")),
        catatan: r.get("catatan"),
        dibuat_oleh: PenggunaRingkas {
            id: r.get("u_id"),
            nama: r.get("u_nama"),
        },
        dibuat_pada: r.get("dibuat_pada"),
        stok_setelah: None,
    }))
}

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------

#[allow(clippy::too_many_arguments)]
pub async fn insert_audit(
    tx: &mut Transaction<'_, Postgres>,
    pengguna_id: Option<i64>,
    aksi: &str,
    entitas: &str,
    entitas_id: Option<i64>,
    data_lama: Option<Value>,
    data_baru: Option<Value>,
    alamat_ip: Option<&str>,
) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO audit_log (pengguna_id, aksi, entitas, entitas_id, data_lama, data_baru, alamat_ip)
         VALUES ($1, $2, $3, $4, $5, $6, $7)",
    )
    .bind(pengguna_id)
    .bind(aksi)
    .bind(entitas)
    .bind(entitas_id)
    .bind(data_lama)
    .bind(data_baru)
    .bind(alamat_ip)
    .execute(&mut **tx)
    .await?;
    Ok(())
}

pub async fn daftar_audit(
    pool: &PgPool,
    halaman: i64,
    per_halaman: i64,
    entitas: Option<&str>,
    entitas_id: Option<i64>,
) -> AppResult<(Vec<AuditLog>, i64)> {
    let mut hitung = QueryBuilder::<Postgres>::new("SELECT COUNT(*) FROM audit_log WHERE TRUE");
    if let Some(e) = entitas {
        hitung.push(" AND entitas = ").push_bind(e.to_string());
    }
    if let Some(i) = entitas_id {
        hitung.push(" AND entitas_id = ").push_bind(i);
    }
    let total: i64 = hitung.build_query_scalar().fetch_one(pool).await?;

    let mut qb = QueryBuilder::<Postgres>::new(
        "SELECT a.id, a.pengguna_id, a.aksi, a.entitas, a.entitas_id, a.data_lama, a.data_baru,
                a.alamat_ip, a.dibuat_pada, u.nama_pengguna AS u_nama
         FROM audit_log a LEFT JOIN users u ON u.id = a.pengguna_id WHERE TRUE",
    );
    if let Some(e) = entitas {
        qb.push(" AND a.entitas = ").push_bind(e.to_string());
    }
    if let Some(i) = entitas_id {
        qb.push(" AND a.entitas_id = ").push_bind(i);
    }
    qb.push(" ORDER BY a.dibuat_pada DESC, a.id DESC LIMIT ")
        .push_bind(per_halaman)
        .push(" OFFSET ")
        .push_bind((halaman - 1) * per_halaman);
    let rows = qb.build().fetch_all(pool).await?;
    Ok((
        rows.iter()
            .map(|r| {
                let pengguna_id: Option<i64> = r.get("pengguna_id");
                AuditLog {
                    id: r.get("id"),
                    pengguna: pengguna_id.map(|id| PenggunaRingkas {
                        id,
                        nama: r.get("u_nama"),
                    }),
                    aksi: r.get("aksi"),
                    entitas: r.get("entitas"),
                    entitas_id: r.get("entitas_id"),
                    data_lama: r.get("data_lama"),
                    data_baru: r.get("data_baru"),
                    alamat_ip: r.get("alamat_ip"),
                    dibuat_pada: r.get("dibuat_pada"),
                }
            })
            .collect(),
        total,
    ))
}

// ---------------------------------------------------------------------------
// Referensi
// ---------------------------------------------------------------------------

pub async fn daftar_alasan_koreksi(pool: &PgPool) -> AppResult<Vec<AlasanKoreksi>> {
    let rows =
        sqlx::query("SELECT kode, label FROM referensi_alasan_koreksi WHERE aktif ORDER BY id ASC")
            .fetch_all(pool)
            .await?;
    Ok(rows
        .iter()
        .map(|r| AlasanKoreksi {
            kode: r.get("kode"),
            label: r.get("label"),
        })
        .collect())
}
