//! Perakitan router REST API.

use axum::http::{header, HeaderValue, Method};
use axum::routing::{delete, get, patch, post, put};
use axum::Router;
use tower_http::compression::CompressionLayer;
use tower_http::cors::CorsLayer;
use tower_http::request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer};
use tower_http::trace::TraceLayer;

use utoipa::OpenApi;

use crate::handler;
use crate::openapi::ApiDoc;
use crate::state::AppState;

/// Susun seluruh rute aplikasi.
pub fn router(state: AppState) -> Router {
    let api = Router::new()
        // --- Auth ---
        .route("/auth/login", post(handler::auth::login))
        .route("/auth/refresh", post(handler::auth::refresh))
        .route("/auth/logout", post(handler::auth::logout))
        .route("/auth/me", get(handler::auth::profil))
        .route("/auth/change-password", post(handler::auth::ubah_sandi))
        // --- Pengguna ---
        .route("/pengguna", get(handler::pengguna::list))
        .route("/pengguna", post(handler::pengguna::buat))
        .route("/pengguna/{id}", patch(handler::pengguna::ubah))
        .route(
            "/pengguna/{id}/reset-password",
            post(handler::pengguna::reset_sandi),
        )
        // --- Populasi ---
        .route("/populasi", get(handler::populasi::list))
        .route("/populasi", post(handler::populasi::buat))
        // --- Produksi ---
        .route("/produksi", get(handler::produksi::list))
        .route("/produksi", post(handler::produksi::buat))
        .route("/produksi/{id}", get(handler::produksi::detail))
        .route("/produksi/{id}", put(handler::produksi::ubah))
        .route("/produksi/{id}", delete(handler::produksi::hapus))
        // --- Persediaan ---
        .route("/persediaan/stok", get(handler::persediaan::stok))
        .route("/persediaan/ledger", get(handler::persediaan::ledger))
        .route(
            "/persediaan/saldo-awal",
            post(handler::persediaan::saldo_awal),
        )
        .route(
            "/persediaan/rekonsiliasi",
            post(handler::persediaan::rekonsiliasi),
        )
        .route(
            "/persediaan/koreksi",
            get(handler::persediaan::list_koreksi),
        )
        .route(
            "/persediaan/koreksi/{id}/setujui",
            post(handler::persediaan::setujui),
        )
        .route(
            "/persediaan/koreksi/{id}/tolak",
            post(handler::persediaan::tolak),
        )
        .route("/persediaan/ringkasan", get(handler::persediaan::ringkasan))
        // --- Pesanan & penjualan ---
        .route("/pesanan", get(handler::penjualan::list_pesanan))
        .route("/pesanan", post(handler::penjualan::buat_pesanan))
        .route("/pesanan/{id}", get(handler::penjualan::detail_pesanan))
        .route("/pesanan/{id}", patch(handler::penjualan::ubah_pesanan))
        .route(
            "/pesanan/{id}/batal",
            post(handler::penjualan::batal_pesanan),
        )
        .route(
            "/pesanan/{id}/realisasi",
            post(handler::penjualan::realisasi),
        )
        .route("/penjualan", get(handler::penjualan::list_penjualan))
        .route("/penjualan/omzet", get(handler::penjualan::omzet))
        // --- Dashboard ---
        .route("/dashboard/ringkasan", get(handler::dashboard::ringkasan))
        .route(
            "/dashboard/produksi-grafik",
            get(handler::dashboard::grafik_produksi),
        )
        // --- Laporan ---
        .route("/laporan/produksi", get(handler::laporan::produksi))
        .route("/laporan/persediaan", get(handler::laporan::persediaan))
        .route("/laporan/penjualan", get(handler::laporan::penjualan))
        .route("/laporan/kelengkapan", get(handler::laporan::kelengkapan))
        .route("/laporan/export", get(handler::laporan::export))
        // --- Analitik ---
        .route("/analitik/insight", get(handler::analitik::insight))
        // --- Audit & referensi ---
        .route("/audit", get(handler::audit::list))
        .route(
            "/referensi/alasan-koreksi",
            get(handler::referensi::alasan_koreksi),
        );

    let origins: Vec<HeaderValue> = state
        .config
        .cors_origin
        .iter()
        .filter_map(|o| HeaderValue::from_str(o).ok())
        .collect();

    let cors = CorsLayer::new()
        .allow_origin(origins)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::PATCH,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE, header::ACCEPT])
        .expose_headers([header::CONTENT_DISPOSITION]);

    Router::new()
        .route("/health", get(handler::health::health))
        .route("/ready", get(handler::health::siap))
        .nest("/api/v1", api)
        // Dokumentasi OpenAPI: JSON untuk perkakas, Swagger UI untuk manusia.
        .merge(
            utoipa_swagger_ui::SwaggerUi::new("/docs")
                .url("/api/v1/openapi.json", ApiDoc::openapi()),
        )
        .layer(cors)
        .layer(CompressionLayer::new())
        .layer(TraceLayer::new_for_http())
        // Request ID: dipakai klien bila ada, atau dibuat otomatis bila tidak.
        .layer(PropagateRequestIdLayer::x_request_id())
        .layer(SetRequestIdLayer::x_request_id(MakeRequestUuid))
        .with_state(state)
}

/// Nilai `Content-Type` bawaan untuk respons JSON.
pub const APLIKASI_JSON: HeaderValue = HeaderValue::from_static("application/json");
