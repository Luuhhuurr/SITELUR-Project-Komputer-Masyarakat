use sqlx::PgPool;
use std::sync::Arc;
use std::time::Duration;

use crate::config::Config;
use crate::ratelimit::RateLimiter;

/// State bersama yang disalin ke setiap handler.
#[derive(Clone)]
pub struct AppState {
    pub pool: PgPool,
    pub config: Arc<Config>,
    /// Pembatas percobaan login, dipakai handler auth.
    pub rate_limit: Arc<RateLimiter>,
    /// Hash sekali pakai untuk menyamakan waktu respons login gagal.
    pub hash_dummy: String,
}

impl AppState {
    pub fn baru(pool: PgPool, config: Config) -> Self {
        let rate_limit = RateLimiter::baru(
            config.login_rate_limit,
            Duration::from_secs(config.login_rate_limit_window_secs),
        );
        let hash_dummy = crate::auth::hash_dummy(&config);
        Self {
            pool,
            config: Arc::new(config),
            rate_limit: Arc::new(rate_limit),
            hash_dummy,
        }
    }
}
