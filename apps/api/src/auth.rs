use argon2::password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString};
use argon2::{Algorithm, Argon2, Params, Version};
use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use chrono::{Duration, Utc};
use jsonwebtoken::{
    decode, encode, Algorithm as JwtAlgorithm, DecodingKey, EncodingKey, Header, Validation,
};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use uuid::Uuid;

use crate::config::Config;
use crate::error::{AppError, AppResult};
use crate::state::AppState;

/// Peran pengguna sesuai enum PostgreSQL `peran`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Peran {
    Petugas,
    Pengurus,
    Admin,
}

impl Peran {
    pub fn as_str(self) -> &'static str {
        match self {
            Peran::Petugas => "petugas",
            Peran::Pengurus => "pengurus",
            Peran::Admin => "admin",
        }
    }

    pub fn dari_str(value: &str) -> Option<Self> {
        match value {
            "petugas" => Some(Peran::Petugas),
            "pengurus" => Some(Peran::Pengurus),
            "admin" => Some(Peran::Admin),
            _ => None,
        }
    }
}

/// Pengguna yang sudah terautentikasi.
#[derive(Clone, Debug)]
pub struct Pengguna {
    pub id: i64,
    pub username: String,
    pub nama_pengguna: String,
    pub peran: Peran,
}

/// Isi token JWT.
#[derive(Serialize, Deserialize)]
pub struct Klaim {
    pub sub: i64,
    pub username: String,
    pub nama: String,
    pub peran: String,
    pub exp: i64,
    pub iat: i64,
    pub jti: String,
}

/// Parameter hashing kata sandi (Argon2id).
pub fn argon2_params(config: &Config) -> AppResult<Params> {
    Params::new(
        config.argon2_memory_kib,
        config.argon2_iterations,
        config.argon2_parallelism,
        Some(32),
    )
    .map_err(AppError::internal)
}

/// Hash kata sandi dengan Argon2id dan salt acak.
pub fn hash_kata_sandi(kata_sandi: &str, config: &Config) -> AppResult<String> {
    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, argon2_params(config)?);
    let salt = SaltString::generate(&mut argon2::password_hash::rand_core::OsRng);
    let hash = argon2
        .hash_password(kata_sandi.as_bytes(), &salt)
        .map_err(AppError::from)?;
    Ok(hash.to_string())
}

/// Verifikasi kata sandi terhadap hash tersimpan.
///
/// Parameter Argon2 diambil dari string PHC itu sendiri, sehingga hash yang
/// dibuat dengan parameter berbeda tetap dapat diverifikasi.
pub fn verifikasi_kata_sandi(hash: &str, kata_sandi: &str, config: &Config) -> bool {
    let Ok(parsed) = PasswordHash::new(hash) else {
        return false;
    };
    let params = argon2_params(config).unwrap_or_default();
    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);
    argon2
        .verify_password(kata_sandi.as_bytes(), &parsed)
        .is_ok()
}

/// Hash dummy untuk menyamakan waktu respons saat username tidak ditemukan.
pub fn hash_dummy(config: &Config) -> String {
    let params = argon2_params(config).unwrap_or_default();
    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);
    let salt = SaltString::generate(&mut argon2::password_hash::rand_core::OsRng);
    argon2
        .hash_password(b"placeholder", &salt)
        .map(|h| h.to_string())
        .unwrap_or_else(|_| String::new())
}

/// Terbitkan token JWT untuk pengguna.
pub fn buat_token(pengguna: &Pengguna, config: &Config) -> AppResult<String> {
    let sekarang = Utc::now();
    let klaim = Klaim {
        sub: pengguna.id,
        username: pengguna.username.clone(),
        nama: pengguna.nama_pengguna.clone(),
        peran: pengguna.peran.as_str().to_string(),
        exp: (sekarang + Duration::seconds(config.jwt_expires_secs())).timestamp(),
        iat: sekarang.timestamp(),
        jti: Uuid::new_v4().to_string(),
    };
    let token = encode(
        &Header::new(JwtAlgorithm::HS256),
        &klaim,
        &EncodingKey::from_secret(config.jwt_secret.as_bytes()),
    )
    .map_err(AppError::internal)?;
    Ok(token)
}

/// Baca dan validasi token JWT.
pub fn baca_token(token: &str, config: &Config) -> AppResult<Klaim> {
    let mut validasi = Validation::new(JwtAlgorithm::HS256);
    validasi.validate_exp = true;
    decode::<Klaim>(
        token,
        &DecodingKey::from_secret(config.jwt_secret.as_bytes()),
        &validasi,
    )
    .map(|data| data.claims)
    .map_err(|_| AppError::tidak_terautentikasi("Token tidak valid atau sudah kedaluwarsa."))
}

/// Pastikan pengguna memiliki salah satu peran yang diizinkan.
pub fn butuh_peran(pengguna: &Pengguna, diperbolehkan: &[Peran]) -> AppResult<()> {
    if diperbolehkan.contains(&pengguna.peran) {
        Ok(())
    } else {
        Err(AppError::akses_ditolak(
            "Peran Anda tidak memiliki izin untuk tindakan ini.",
        ))
    }
}

impl FromRequestParts<AppState> for Pengguna {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let header = parts
            .headers
            .get(axum::http::header::AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .ok_or_else(|| AppError::tidak_terautentikasi("Token tidak ditemukan."))?;

        let token = header
            .strip_prefix("Bearer ")
            .or_else(|| header.strip_prefix("bearer "))
            .ok_or_else(|| AppError::tidak_terautentikasi("Format token tidak valid."))?
            .trim();

        let klaim = baca_token(token, &state.config)?;

        let row = sqlx::query(
            "SELECT id, username, nama_pengguna, peran::text AS peran, aktif FROM users WHERE id = $1",
        )
        .bind(klaim.sub)
        .fetch_optional(&state.pool)
        .await
        .map_err(AppError::from)?;

        let row = row.ok_or_else(|| {
            AppError::tidak_terautentikasi("Pengguna pada token tidak lagi terdaftar.")
        })?;

        let aktif: bool = row.get("aktif");
        if !aktif {
            return Err(AppError::akses_ditolak("Akun Anda dinonaktifkan."));
        }

        let peran = Peran::dari_str(&row.get::<String, _>("peran"))
            .ok_or_else(|| AppError::tidak_terautentikasi("Peran pada token tidak dikenali."))?;

        Ok(Pengguna {
            id: row.get("id"),
            username: row.get("username"),
            nama_pengguna: row.get("nama_pengguna"),
            peran,
        })
    }
}
