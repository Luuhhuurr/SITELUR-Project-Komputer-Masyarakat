//! Uji integrasi lapis HTTP untuk SITELUR.
//!
//! Pengujian ini tidak memerlukan database yang hidup: rute yang diperiksa
//! hanya dokumentasi, halaman Swagger, serta pemeriksaan kesehatan.

use std::time::Duration;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use sqlx::postgres::PgPoolOptions;
use tower::ServiceExt;

use sitelur_api::api::router;
use sitelur_api::config::{Config, LogFormat};
use sitelur_api::state::AppState;

/// Porta yang pasti tidak dipakai, sehingga pemeriksaan database gagal cepat.
const PORTA_MATI: u16 = 1;

fn state() -> AppState {
    let pool = PgPoolOptions::new()
        .max_connections(1)
        .acquire_timeout(Duration::from_millis(200))
        .connect_lazy(&format!(
            "postgres://postgres:postgres@127.0.0.1:{PORTA_MATI}/sitelur"
        ))
        .expect("koneksi malas harus berhasil dibuat");

    let config = Config {
        database_url: format!("postgres://postgres:postgres@127.0.0.1:{PORTA_MATI}/sitelur"),
        port: 8090,
        cors_origin: vec!["http://localhost:5174".to_string()],
        jwt_secret: "kunci-rahasia-uji-yang-cukup-panjang-sekitar-32".to_string(),
        jwt_expires_hours: 8,
        argon2_memory_kib: 19456,
        argon2_iterations: 2,
        argon2_parallelism: 1,
        jalankan_migrasi: false,
        login_rate_limit: 10,
        login_rate_limit_window_secs: 300,
        log_format: LogFormat::Text,
    };

    AppState::baru(pool, config)
}

async fn panggil(method: &str, uri: &str) -> (StatusCode, String) {
    let permintaan = Request::builder()
        .method(method)
        .uri(uri)
        .body(Body::empty())
        .expect("permintaan harus valid");
    let respons = router(state())
        .oneshot(permintaan)
        .await
        .expect("router harus menjawab");
    let status = respons.status();
    let koleksi = respons.into_body().collect().await.expect("badan terbaca");
    let teks = String::from_utf8_lossy(&koleksi.to_bytes()).to_string();
    (status, teks)
}

#[tokio::test]
async fn dokumen_openapi_tersedia_dengan_path_lengkap() {
    let (status, badan) = panggil("GET", "/api/v1/openapi.json").await;
    assert_eq!(status, StatusCode::OK);

    let json: serde_json::Value = serde_json::from_str(&badan).expect("badan harus JSON valid");
    assert!(
        json["openapi"]
            .as_str()
            .unwrap_or_default()
            .starts_with("3."),
        "dokumen bukan spesifikasi OpenAPI 3"
    );
    let paths = json["paths"].as_object().expect("paths harus berupa objek");
    assert!(paths.contains_key("/api/v1/auth/login"));
    assert!(paths.contains_key("/api/v1/analitik/insight"));
    assert!(paths.contains_key("/api/v1/produksi/{id}"));
    assert!(paths.contains_key("/health"));
}

#[tokio::test]
async fn swagger_ui_tersedia_di_halaman_docs() {
    let (status, badan) = panggil("GET", "/docs/").await;
    assert_eq!(status, StatusCode::OK);
    assert!(
        badan.to_lowercase().contains("swagger"),
        "halaman /docs harus memuat antarmuka Swagger"
    );
}

#[tokio::test]
async fn health_melaporkan_kegagalan_koneksi_database() {
    let (status, badan) = panggil("GET", "/health").await;
    assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE);

    let json: serde_json::Value = serde_json::from_str(&badan).expect("badan harus JSON valid");
    assert_eq!(json["data"]["database"], "error");
    assert_eq!(json["data"]["status"], "degraded");
}

#[tokio::test]
async fn readiness_menandai_layanan_belum_siap() {
    let (status, badan) = panggil("GET", "/ready").await;
    assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE);

    let json: serde_json::Value = serde_json::from_str(&badan).expect("badan harus JSON valid");
    assert_eq!(json["data"]["siap"], false);
}

#[tokio::test]
async fn rute_tidak_dikenal_mengembalikan_404() {
    let (status, _badan) = panggil("GET", "/api/v1/tidak-ada").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn permintaan_tanpa_token_ditolak_401() {
    let (status, badan) = panggil("GET", "/api/v1/produksi").await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let json: serde_json::Value = serde_json::from_str(&badan).expect("badan harus JSON valid");
    assert_eq!(
        json["kode"].as_str(),
        Some("TIDAK_TERAUTENTIKASI"),
        "kode kesalahan tidak sesuai"
    );
    assert!(
        json["pesan"].as_str().is_some(),
        "respons kesalahan harus memuat pesan"
    );
}
