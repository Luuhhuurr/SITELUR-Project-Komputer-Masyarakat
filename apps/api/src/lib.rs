//! SITELUR — Sistem Informasi Pengelolaan Telur.
//!
//! Library utama REST API. Struktur berlapis:
//! `handler` (HTTP) → `service` (orkestrasi use case) → `repo` (SQLx) → PostgreSQL.
//! Aturan bisnis murni yang dapat diuji tanpa basis data berada di `domain`,
//! sedangkan perhitungan analitik berada di `analitik`.

pub mod analitik;
pub mod api;
pub mod auth;
pub mod config;
pub mod domain;
pub mod dto;
pub mod error;
pub mod handler;
pub mod laporan;
pub mod openapi;
pub mod ratelimit;
pub mod repo;
pub mod service;
pub mod state;
pub mod util;

pub use config::Config;
pub use error::{AppError, AppResult};
pub use state::AppState;
