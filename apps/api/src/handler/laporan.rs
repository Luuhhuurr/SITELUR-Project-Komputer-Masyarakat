use crate::openapi::AmplopData;
use axum::extract::{Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};

use crate::auth::Pengguna as PenggunaAktif;
use crate::dto::{
    EksporQuery, LaporanKelengkapan, LaporanPenjualan, LaporanProduksi, RentangQuery,
    RingkasanPersediaan,
};
use crate::error::AppResult;
use crate::state::AppState;

use super::ok;

fn rentang(query: &RentangQuery) -> (chrono::NaiveDate, chrono::NaiveDate) {
    let hari_ini = chrono::Utc::now().date_naive();
    let dari = query
        .dari
        .unwrap_or_else(|| hari_ini - chrono::Duration::days(29));
    let sampai = query.sampai.unwrap_or(hari_ini);
    (dari, sampai)
}

/// GET /laporan/produksi
#[utoipa::path(
    get,
    path = "/api/v1/laporan/produksi",
    tag = "Laporan",
    description = "Laporan rekap produksi telur beserta produktivitas.",
    params(RentangQuery),
    responses(
        (status = 200, description = "Laporan produksi", body = AmplopData<LaporanProduksi>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn produksi(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<RentangQuery>,
) -> AppResult<Response> {
    let (dari, sampai) = rentang(&query);
    let data = crate::laporan::laporan_produksi(&state.pool, dari, sampai).await?;
    Ok(ok(data))
}

/// GET /laporan/persediaan
#[utoipa::path(
    get,
    path = "/api/v1/laporan/persediaan",
    tag = "Laporan",
    description = "Laporan rekap mutasi dan saldo persediaan.",
    params(RentangQuery),
    responses(
        (status = 200, description = "Laporan persediaan", body = AmplopData<RingkasanPersediaan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn persediaan(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<RentangQuery>,
) -> AppResult<Response> {
    let (dari, sampai) = rentang(&query);
    let data = crate::laporan::ringkasan_persediaan(&state.pool, dari, sampai).await?;
    Ok(ok(data))
}

/// GET /laporan/penjualan
#[utoipa::path(
    get,
    path = "/api/v1/laporan/penjualan",
    tag = "Laporan",
    description = "Laporan rekap omzet penjualan.",
    params(RentangQuery),
    responses(
        (status = 200, description = "Laporan penjualan", body = AmplopData<LaporanPenjualan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn penjualan(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<RentangQuery>,
) -> AppResult<Response> {
    let (dari, sampai) = rentang(&query);
    let data = crate::laporan::laporan_penjualan(&state.pool, dari, sampai).await?;
    Ok(ok(data))
}

/// GET /laporan/kelengkapan
#[utoipa::path(
    get,
    path = "/api/v1/laporan/kelengkapan",
    tag = "Laporan",
    description = "Kelengkapan pencatatan harian dalam rentang tanggal.",
    params(RentangQuery),
    responses(
        (status = 200, description = "Laporan kelengkapan", body = AmplopData<LaporanKelengkapan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn kelengkapan(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<RentangQuery>,
) -> AppResult<Response> {
    let (dari, sampai) = rentang(&query);
    let data = crate::laporan::laporan_kelengkapan(&state.pool, dari, sampai).await?;
    Ok(ok(data))
}

/// GET /laporan/export — unduh CSV.
#[utoipa::path(
    get,
    path = "/api/v1/laporan/export",
    tag = "Laporan",
    description = "Unduh data terpilih dalam format CSV.",
    params(EksporQuery),
    responses(
        (status = 200, description = "Berkas CSV", content_type = "text/csv"),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 422, description = "Jenis laporan tidak dikenal"),
    )
)]
pub async fn export(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<EksporQuery>,
) -> AppResult<Response> {
    let jenis = query
        .jenis
        .as_deref()
        .map(|j| j.trim().to_lowercase())
        .unwrap_or_else(|| "produksi".to_string());
    let hari_ini = chrono::Utc::now().date_naive();
    let dari = query
        .dari
        .unwrap_or_else(|| hari_ini - chrono::Duration::days(29));
    let sampai = query.sampai.unwrap_or(hari_ini);

    let tabel = crate::laporan::data_ekspor(&state.pool, &jenis, dari, sampai).await?;
    let isi = ke_csv(&tabel);

    let mut headers = HeaderMap::new();
    headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("text/csv; charset=utf-8"),
    );
    headers.insert(
        header::CONTENT_DISPOSITION,
        HeaderValue::from_str(&format!(
            "attachment; filename=\"laporan-{jenis}-{dari}-{sampai}.csv\""
        ))
        .unwrap_or(HeaderValue::from_static("attachment")),
    );

    Ok((StatusCode::OK, headers, isi).into_response())
}

/// Susun tabel menjadi CSV dengan pemisah titik koma dan garis miring terbalik.
fn ke_csv(tabel: &[Vec<String>]) -> String {
    let mut isi = String::new();
    for (index, baris) in tabel.iter().enumerate() {
        if index > 0 {
            isi.push('\n');
        }
        isi.push('\u{feff}');
        isi.push_str(
            &baris
                .iter()
                .map(|sel| {
                    let bersih = sel.replace('"', "\"\"");
                    format!("\"{bersih}\"")
                })
                .collect::<Vec<String>>()
                .join(";"),
        );
    }
    isi
}
