use axum::extract::State;
use axum::response::Response;
use axum::Json;

use crate::auth::{self, Pengguna as PenggunaAktif};
use crate::dto::{LoginRequest, LoginResponse, ProfilPengguna, UbahSandiRequest};
use crate::error::{AppError, AppResult};
use crate::state::AppState;

use super::{ok, AlamatIp};

/// POST /auth/login
pub async fn login(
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

    let user = crate::repo::user_by_username(&state.pool, username).await?;
    let user = match user {
        Some(u) => u,
        None => {
            return Err(AppError::tidak_terautentikasi(
                "Username atau kata sandi salah.",
            ))
        }
    };

    if !user.aktif {
        return Err(AppError::akses_ditolak("Akun Anda dinonaktifkan."));
    }

    if !auth::verifikasi_kata_sandi(&user.kata_sandi_hash, &req.kata_sandi) {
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
        token_type: "bearer",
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
pub async fn refresh(
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
) -> AppResult<Response> {
    let token = auth::buat_token(&pengguna, &state.config)?;
    Ok(ok(LoginResponse {
        token,
        token_type: "bearer",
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
pub async fn logout(_pengguna: PenggunaAktif) -> AppResult<Response> {
    Ok(ok(serde_json::json!({ "pesan": "Berhasil keluar." })))
}

/// GET /auth/me
pub async fn profil(pengguna: PenggunaAktif) -> AppResult<Response> {
    Ok(ok(ProfilPengguna {
        id: pengguna.id,
        username: pengguna.username,
        nama_pengguna: pengguna.nama_pengguna,
        peran: pengguna.peran.as_str().to_string(),
    }))
}

/// POST /auth/change-password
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

    if !auth::verifikasi_kata_sandi(&user.kata_sandi_hash, &req.kata_sandi_lama) {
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
