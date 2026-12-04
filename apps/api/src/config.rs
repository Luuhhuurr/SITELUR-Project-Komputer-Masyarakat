use std::env;

/// Konfigurasi runtime yang dibaca dari environment (lihat `.env.example`).
#[derive(Clone, Debug)]
pub struct Config {
    pub database_url: String,
    pub port: u16,
    pub cors_origin: Vec<String>,
    pub jwt_secret: String,
    pub jwt_expires_hours: i64,
    pub argon2_memory_kib: u32,
    pub argon2_iterations: u32,
    pub argon2_parallelism: u32,
    pub jalankan_migrasi: bool,
}

impl Config {
    pub fn dari_env() -> anyhow::Result<Self> {
        let database_url = wajib("DATABASE_URL")?;
        let jwt_secret = wajib("JWT_SECRET")?;

        if jwt_secret.len() < 32 {
            anyhow::bail!("JWT_SECRET minimal 32 karakter agar token tidak dapat ditebak.");
        }

        Ok(Self {
            database_url,
            port: opsional_u16("PORT", 8080)?,
            cors_origin: opsional("CORS_ORIGIN", "http://localhost:5173")
                .split(',')
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect(),
            jwt_secret,
            jwt_expires_hours: opsional_i64("JWT_EXPIRES_HOURS", 8)?,
            argon2_memory_kib: opsional_u32("ARGON2_MEMORY_KIB", 19456)?,
            argon2_iterations: opsional_u32("ARGON2_ITERATIONS", 2)?,
            argon2_parallelism: opsional_u32("ARGON2_PARALLELISM", 1)?,
            jalankan_migrasi: matches!(
                opsional("RUN_MIGRATIONS", "true").as_str(),
                "true" | "1" | "ya"
            ),
        })
    }

    /// Durasi token dalam detik.
    pub fn jwt_expires_secs(&self) -> i64 {
        self.jwt_expires_hours * 3600
    }
}

fn wajib(kunci: &str) -> anyhow::Result<String> {
    env::var(kunci).map_err(|_| anyhow::anyhow!("Environment variable `{kunci}` wajib diisi."))
}

fn opsional(kunci: &str, bawaan: &str) -> String {
    env::var(kunci)
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| bawaan.to_string())
}

fn opsional_u16(kunci: &str, bawaan: u16) -> anyhow::Result<u16> {
    opsional(kunci, &bawaan.to_string())
        .parse()
        .map_err(|_| anyhow::anyhow!("`{kunci}` harus berupa bilangan bulat."))
}

fn opsional_u32(kunci: &str, bawaan: u32) -> anyhow::Result<u32> {
    opsional(kunci, &bawaan.to_string())
        .parse()
        .map_err(|_| anyhow::anyhow!("`{kunci}` harus berupa bilangan bulat."))
}

fn opsional_i64(kunci: &str, bawaan: i64) -> anyhow::Result<i64> {
    opsional(kunci, &bawaan.to_string())
        .parse()
        .map_err(|_| anyhow::anyhow!("`{kunci}` harus berupa bilangan bulat."))
}
