use crate::openapi::AmplopData;
use axum::extract::State;
use axum::response::Response;
use axum::Json;

use crate::auth::{self, Pengguna as PenggunaAktif};
use crate::dto::{LoginRequest, LoginResponse, Pesan, ProfilPengguna, UbahSandiRequest};
use crate::error::{AppError, AppResult};
use crate::ratelimit::HasilBatas;
use crate::state::AppState;

use super::{ok, AlamatIp};

/// POST /auth/login
#[utoipa::path(
    post,
    path = "/api/v1/auth/login",
    tag = "Autentikasi",
    description = "Masuk dan memperoleh token JWT.",
    responses(
        (status = 200, description = "Token beserta profil pengguna", body = AmplopData<LoginResponse>),
        (status = 401, description = "Username atau kata sandi salah"),
        (status = 422, description = "Data permintaan tidak valid"),
        (status = 429, description = "Terlalu banyak percobaan login"),
        (status = 503, description = "Layanan sedang tidak tersedia"),
    )
)]
pub async fn login(
    ip: AlamatIp,
    State(state): State<AppState>,
    Json(req): Json<LoginRequest>,
) -> AppResult<Response> {
    let username = req.username.trim();
    if username.is_empty() || req.kata_sandi.is_empty() {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "username",
            "Username dan kata sandi wajib diisi.",
        ));
    }

    // Batasi percobaan login per alamat IP untuk memperlambat tebak-tebakan kata sandi.
    let kunci = ip.0.clone().unwrap_or_else(|| "tanpa-ip".to_string());
    match state.rate_limit.catat(&kunci).await {
        HasilBatas::Terlampaui { sisa_detik } => {
            tracing::warn!("Rate limit login untuk {kunci} terlampaui.");
            return Err(AppError::terlalu_banyak_permintaan(format!(
                "Terlalu banyak percobaan login. Coba lagi dalam {sisa_detik} detik."
            )));
        }
        HasilBatas::Diizinkan { percobaan } => {
            tracing::debug!("Percobaan login ke-{percobaan} dari {kunci}.");
        }
    }

    let user = crate::repo::user_by_username(&state.pool, username).await?;
    let user = match user {
        Some(u) => u,
        None => {
            // Verifikasi tetap dijalankan agar waktu respons tidak membocorkan
            // apakah username tersebut terdaftar.
            let _ = auth::verifikasi_kata_sandi(&state.hash_dummy, &req.kata_sandi, &state.config);
            return Err(AppError::tidak_terautentikasi(
                "Username atau kata sandi salah.",
            ));
        }
    };

    if !user.aktif {
        return Err(AppError::akses_ditolak("Akun Anda dinonaktifkan."));
    }

    if !auth::verifikasi_kata_sandi(&user.kata_sandi_hash, &req.kata_sandi, &state.config) {
        return Err(AppError::tidak_terautentikasi(
            "Username atau kata sandi salah.",
        ));
    }

    let profil = PenggunaAktif {
        id: user.id,
        username: user.username.clone(),
        nama_pengguna: user.nama_pengguna.clone(),
        peran: auth::Peran::dari_str(&user.peran)
            .ok_or_else(|| AppError::internal("Peran pengguna tidak dikenali."))?,
    };

    let token = auth::buat_token(&profil, &state.config)?;
    Ok(ok(LoginResponse {
        token,
        token_type: "bearer".to_string(),
        expires_in: state.config.jwt_expires_secs(),
        user: ProfilPengguna {
            id: profil.id,
            username: profil.username,
            nama_pengguna: profil.nama_pengguna,
            peran: profil.peran.as_str().to_string(),
        },
    }))
}

/// POST /auth/refresh — terbitkan token baru untuk pengguna yang sedang masuk.
#[utoipa::path(
    post,
    path = "/api/v1/auth/refresh",
    tag = "Autentikasi",
    description = "Terbitkan ulang token untuk pengguna yang sedang masuk.",
    responses(
        (status = 200, description = "Token baru", body = AmplopData<LoginResponse>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn refresh(
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
) -> AppResult<Response> {
    let token = auth::buat_token(&pengguna, &state.config)?;
    Ok(ok(LoginResponse {
        token,
        token_type: "bearer".to_string(),
        expires_in: state.config.jwt_expires_secs(),
        user: ProfilPengguna {
            id: pengguna.id,
            username: pengguna.username,
            nama_pengguna: pengguna.nama_pengguna,
            peran: pengguna.peran.as_str().to_string(),
        },
    }))
}

/// POST /auth/logout — pencatatan sisi klien, token dibuang di browser.
#[utoipa::path(
    post,
    path = "/api/v1/auth/logout",
    tag = "Autentikasi",
    description = "Keluar dari sesi; token dibuang di sisi klien.",
    responses(
        (status = 200, description = "Berhasil keluar", body = AmplopData<Pesan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn logout(_pengguna: PenggunaAktif) -> AppResult<Response> {
    Ok(ok(serde_json::json!({ "pesan": "Berhasil keluar." })))
}

/// GET /auth/me
#[utoipa::path(
    get,
    path = "/api/v1/auth/me",
    tag = "Autentikasi",
    description = "Ambil profil pengguna yang sedang masuk.",
    responses(
        (status = 200, description = "Profil pengguna", body = AmplopData<ProfilPengguna>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn profil(pengguna: PenggunaAktif) -> AppResult<Response> {
    Ok(ok(ProfilPengguna {
        id: pengguna.id,
        username: pengguna.username,
        nama_pengguna: pengguna.nama_pengguna,
        peran: pengguna.peran.as_str().to_string(),
    }))
}

/// POST /auth/change-password
#[utoipa::path(
    post,
    path = "/api/v1/auth/change-password",
    tag = "Autentikasi",
    description = "Ganti kata sandi milik sendiri.",
    responses(
        (status = 200, description = "Kata sandi diperbarui", body = AmplopData<Pesan>),
        (status = 401, description = "Kata sandi lama tidak sesuai"),
        (status = 422, description = "Kata sandi baru tidak valid"),
    )
)]
pub async fn ubah_sandi(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Json(req): Json<UbahSandiRequest>,
) -> AppResult<Response> {
    if req.kata_sandi_baru.chars().count() < 6 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "kata_sandi_baru",
            "Kata sandi baru minimal 6 karakter.",
        ));
    }

    let user = crate::repo::user_by_id(&state.pool, pengguna.id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Pengguna tidak ditemukan."))?;

    if !auth::verifikasi_kata_sandi(&user.kata_sandi_hash, &req.kata_sandi_lama, &state.config) {
        return Err(AppError::tidak_terautentikasi(
            "Kata sandi lama tidak sesuai.",
        ));
    }

    let hash = auth::hash_kata_sandi(&req.kata_sandi_baru, &state.config)?;
    let mut tx = state.pool.begin().await?;
    crate::repo::update_password(&mut tx, pengguna.id, &hash).await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
        "update",
        "pengguna",
        Some(pengguna.id),
        None,
        Some(serde_json::json!({ "kata_sandi": "[disembunyikan]" })),
        ip.0.as_deref(),
    )
    .await?;
    tx.commit().await?;

    Ok(ok(
        serde_json::json!({ "pesan": "Kata sandi berhasil diperbarui." }),
    ))
}
