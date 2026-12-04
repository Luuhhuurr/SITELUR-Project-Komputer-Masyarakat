use sqlx::PgPool;
use std::sync::Arc;

use crate::config::Config;

/// State bersama yang disalin ke setiap handler.
#[derive(Clone)]
pub struct AppState {
    pub pool: PgPool,
    pub config: Arc<Config>,
}

impl AppState {
    pub fn baru(pool: PgPool, config: Config) -> Self {
        Self {
            pool,
            config: Arc::new(config),
        }
    }
}
