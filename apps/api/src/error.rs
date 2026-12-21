use std::collections::BTreeMap;
use std::fmt::Display;

use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Serialize;
use serde_json::json;

/// Error aplikasi yang diterjemahkan langsung ke respons HTTP.
#[derive(Debug)]
pub struct AppError {
    pub status: StatusCode,
    pub kode: &'static str,
    pub pesan: String,
    pub detail: Option<BTreeMap<String, Vec<String>>>,
}

pub type AppResult<T> = Result<T, AppError>;

impl AppError {
    pub fn validasi(pesan: impl Into<String>, detail: BTreeMap<String, Vec<String>>) -> Self {
        Self {
            status: StatusCode::UNPROCESSABLE_ENTITY,
            kode: "VALIDASI_GAGAL",
            pesan: pesan.into(),
            detail: if detail.is_empty() {
                None
            } else {
                Some(detail)
            },
        }
    }

    pub fn validasi_field(
        pesan: impl Into<String>,
        field: &str,
        pesan_field: impl Into<String>,
    ) -> Self {
        let mut detail = BTreeMap::new();
        detail.insert(field.to_string(), vec![pesan_field.into()]);
        Self::validasi(pesan, detail)
    }

    pub fn tidak_ditemukan(pesan: impl Into<String>) -> Self {
        Self {
            status: StatusCode::NOT_FOUND,
            kode: "TIDAK_DITEMUKAN",
            pesan: pesan.into(),
            detail: None,
        }
    }

    pub fn konflik(pesan: impl Into<String>) -> Self {
        Self {
            status: StatusCode::CONFLICT,
            kode: "KONFLIK",
            pesan: pesan.into(),
            detail: None,
        }
    }

    pub fn akses_ditolak(pesan: impl Into<String>) -> Self {
        Self {
            status: StatusCode::FORBIDDEN,
            kode: "AKSES_DITOLAK",
            pesan: pesan.into(),
            detail: None,
        }
    }

    pub fn tidak_terautentikasi(pesan: impl Into<String>) -> Self {
        Self {
            status: StatusCode::UNAUTHORIZED,
            kode: "TIDAK_TERAUTENTIKASI",
            pesan: pesan.into(),
            detail: None,
        }
    }

    pub fn internal(nilai: impl Display) -> Self {
        tracing::error!("Kesalahan internal: {nilai}");
        Self {
            status: StatusCode::INTERNAL_SERVER_ERROR,
            kode: "KESALAHAN_SERVER",
            pesan: "Terjadi kesalahan pada server.".to_string(),
            detail: None,
        }
    }

    pub fn terlalu_banyak_permintaan(pesan: impl Into<String>) -> Self {
        Self {
            status: StatusCode::TOO_MANY_REQUESTS,
            kode: "TERLALU_BANYAK_PERMINTAAN",
            pesan: pesan.into(),
            detail: None,
        }
    }

    pub fn layanan_tidak_tersedia(pesan: impl Into<String>) -> Self {
        Self {
            status: StatusCode::SERVICE_UNAVAILABLE,
            kode: "LAYANAN_TIDAK_TERSEDIA",
            pesan: pesan.into(),
            detail: None,
        }
    }
}

impl Display for AppError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "[{}] {}", self.kode, self.pesan)
    }
}

impl std::error::Error for AppError {}

#[derive(Serialize)]
struct BentukError {
    kode: &'static str,
    pesan: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    detail: Option<BTreeMap<String, Vec<String>>>,
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let tubuh = BentukError {
            kode: self.kode,
            pesan: self.pesan,
            detail: self.detail,
        };
        (
            self.status,
            Json(json!({ "kode": tubuh.kode, "pesan": tubuh.pesan, "detail": tubuh.detail })),
        )
            .into_response()
    }
}

impl From<sqlx::Error> for AppError {
    fn from(err: sqlx::Error) -> Self {
        match &err {
            sqlx::Error::RowNotFound => Self::tidak_ditemukan("Data yang diminta tidak ditemukan."),
            sqlx::Error::Database(db) => match db.code().as_deref() {
                // unique_violation
                Some("23505") => Self::konflik("Data dengan nilai unik tersebut sudah ada."),
                // foreign_key_violation
                Some("23503") => Self::konflik("Data masih terkait dengan data lain."),
                // check_violation — aturantegrup database
                Some("23514") => Self::validasi(
                    "Nilai yang dikirim tidak memenuhi aturan data.",
                    BTreeMap::new(),
                ),
                // invalid_text_representation — mis. format tanggal atau enum salah
                Some("22P02") => Self::validasi(
                    "Format salah satu atau beberapa nilai yang dikirim tidak dikenali.",
                    BTreeMap::new(),
                ),
                // not_null_violation
                Some("23502") => {
                    Self::validasi("Ada kolom wajib yang belum diisi.", BTreeMap::new())
                }
                // serialization_failure / deadlock_detected — transient, aman dicoba ulang
                Some("40001") | Some("40P01") => Self::layanan_tidak_tersedia(
                    "Konflik transaksi sementara. Silakan ulangi permintaan Anda.",
                ),
                _ => Self::internal(err),
            },
            _ => Self::internal(err),
        }
    }
}

impl From<argon2::password_hash::Error> for AppError {
    fn from(err: argon2::password_hash::Error) -> Self {
        Self::internal(err)
    }
}
