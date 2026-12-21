//! Lapisan service — orkestrasi use case dan batas transaksi.
//!
//! Handler hanya menangani HTTP (parsing, autentikasi, pemetaan status).
//! Service menangani orkestrasi atas beberapa query dalam satu transaksi,
//! dan memanggil `domain` untuk aturan bisnis murni.

pub mod penjualan;
pub mod persediaan;
pub mod produksi;
