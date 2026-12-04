//! SITELUR — Sistem Informasi Pengelolaan Telur.
//!
//! Library utama REST API. Struktur berlapis:
//! `handler` (HTTP) → `service`/logika bisnis → `repo` (SQLx) → PostgreSQL.

pub mod api;
pub mod auth;
pub mod config;
pub mod domain;
pub mod dto;
pub mod error;
pub mod handler;
pub mod laporan;
pub mod repo;
pub mod state;

pub use config::Config;
pub use error::{AppError, AppResult};
pub use state::AppState;
