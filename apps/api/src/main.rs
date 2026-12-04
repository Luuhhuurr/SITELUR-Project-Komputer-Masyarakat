use std::net::SocketAddr;

use sqlx::postgres::PgPoolOptions;
use tracing_subscriber::EnvFilter;

use sitelur_api::api;
use sitelur_api::config::Config;
use sitelur_api::state::AppState;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();

    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("info,sqlx=warn,tower_http=info")),
        )
        .init();

    let config = Config::dari_env()?;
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

    axum::serve(listener, aplikasi)
        .with_graceful_shutdown(shutdown_signal())
        .await?;

    Ok(())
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
