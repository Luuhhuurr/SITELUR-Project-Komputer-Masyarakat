use std::net::SocketAddr;

use sqlx::postgres::PgPoolOptions;
use tracing_subscriber::EnvFilter;

use sitelur_api::api;
use sitelur_api::config::{Config, LogFormat};
use sitelur_api::state::AppState;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();

    let config = Config::dari_env()?;
    init_logging(config.log_format);

    let pool = PgPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(std::time::Duration::from_secs(10))
        .connect(&config.database_url)
        .await?;

    if config.jalankan_migrasi {
        tracing::info!("Menjalankan migrasi basis data...");
        sqlx::migrate!("./migrations").run(&pool).await?;
        tracing::info!("Migrasi selesai.");
    }

    let port = config.port;
    let state = AppState::baru(pool, config);
    let aplikasi = api::router(state);

    let alamat = SocketAddr::from(([0, 0, 0, 0], port));
    let listener = tokio::net::TcpListener::bind(alamat).await?;
    tracing::info!("SITELUR API berjalan di http://{alamat}/api/v1");
    tracing::info!("Dokumentasi OpenAPI tersedia di http://{alamat}/docs");

    axum::serve(listener, aplikasi)
        .with_graceful_shutdown(shutdown_signal())
        .await?;

    Ok(())
}

/// Siapkan subscriber log sesuai format yang diminta.
///
/// Format `json` dipakai saat log dikirim ke pengumpul log terpusat;
/// format `text` lebih enak dibaca saat pengembangan lokal.
fn init_logging(format: LogFormat) {
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("info,sqlx=warn,tower_http=info"));

    match format {
        LogFormat::Json => tracing_subscriber::fmt()
            .with_env_filter(filter)
            .json()
            .with_current_span(true)
            .flatten_event(true)
            .init(),
        LogFormat::Text => tracing_subscriber::fmt().with_env_filter(filter).init(),
    }
}

/// Tunggu sinyal SIGINT/SIGTERM untuk berhenti dengan rapi.
async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut stream) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            stream.recv().await;
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }

    tracing::info!("Mematikan server...");
}
