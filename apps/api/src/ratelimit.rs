//! Pembatas laju permintaan (rate limiter) untuk endpoint sensitif.
//!
//! Login adalah endpoint yang paling sering diserang tebak-tebakan kata sandi,
//! sehingga percobaannya dibatasi per alamat IP. Implementasi memakai counter
//! window sederhana di memori: cukup untuk satu instance API di desa,
//! dan tidak menambah dependensi eksternal.

use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, Instant};

use tokio::sync::Mutex;

/// Penghitung percobaan dalam satu jendela waktu.
#[derive(Clone)]
pub struct RateLimiter {
    batas: u32,
    jendela: Duration,
    hitungan: Arc<Mutex<HashMap<String, (Instant, u32)>>>,
}

/// Hasil pemeriksaan batas laju.
#[derive(Debug, PartialEq, Eq)]
pub enum HasilBatas {
    /// Masih di bawah batas, `percobaan` adalah jumlah percobaan sejauh ini.
    Diizinkan { percobaan: u32 },
    /// Batas terlampaui, `sisa_detik` adalah lama jendela berikutnya.
    Terlampaui { sisa_detik: u64 },
}

impl RateLimiter {
    pub fn baru(batas: u32, jendela: Duration) -> Self {
        Self {
            batas,
            jendela,
            hitungan: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    /// Catat satu percobaan untuk kunci yang diberikan.
    pub async fn catat(&self, kunci: &str) -> HasilBatas {
        let mut hitungan = self.hitungan.lock().await;
        let sekarang = Instant::now();

        let (mulai, jumlah) = hitungan.entry(kunci.to_string()).or_insert((sekarang, 0));

        // Mulai jendela baru bila jendela sebelumnya sudah lewat.
        if sekarang.duration_since(*mulai) >= self.jendela {
            *mulai = sekarang;
            *jumlah = 0;
        }

        if *jumlah >= self.batas {
            let sisa = self.jendela.saturating_sub(sekarang.duration_since(*mulai));
            return HasilBatas::Terlampaui {
                sisa_detik: sisa.as_secs().max(1),
            };
        }

        *jumlah += 1;
        HasilBatas::Diizinkan { percobaan: *jumlah }
    }

    /// Hapus kunci yang jendela jendelanya sudah lewat agar map tidak tumbuh tanpa batas.
    pub async fn bersihkan(&self) {
        let mut hitungan = self.hitungan.lock().await;
        let sekarang = Instant::now();
        hitungan.retain(|_, (mulai, _)| sekarang.duration_since(*mulai) < self.jendela);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn mengizinkan_sampai_batas_terpenuhi() {
        let limiter = RateLimiter::baru(3, Duration::from_secs(60));
        for _ in 0..3 {
            assert!(matches!(
                limiter.catat("ip-a").await,
                HasilBatas::Diizinkan { .. }
            ));
        }
        assert!(matches!(
            limiter.catat("ip-a").await,
            HasilBatas::Terlampaui { .. }
        ));
    }

    #[tokio::test]
    async fn kunci_berbeda_tidak_saling_memengaruhi() {
        let limiter = RateLimiter::baru(1, Duration::from_secs(60));
        assert!(matches!(
            limiter.catat("ip-a").await,
            HasilBatas::Diizinkan { .. }
        ));
        assert!(matches!(
            limiter.catat("ip-b").await,
            HasilBatas::Diizinkan { .. }
        ));
        assert!(matches!(
            limiter.catat("ip-a").await,
            HasilBatas::Terlampaui { .. }
        ));
    }

    #[tokio::test]
    async fn jendela_baru_memulihkan_kuota() {
        let limiter = RateLimiter::baru(1, Duration::from_millis(30));
        assert!(matches!(
            limiter.catat("ip-a").await,
            HasilBatas::Diizinkan { .. }
        ));
        assert!(matches!(
            limiter.catat("ip-a").await,
            HasilBatas::Terlampaui { .. }
        ));
        tokio::time::sleep(Duration::from_millis(50)).await;
        assert!(matches!(
            limiter.catat("ip-a").await,
            HasilBatas::Diizinkan { .. }
        ));
    }

    #[tokio::test]
    async fn pembersihan_menghapus_kunci_kedaluwarsa() {
        let limiter = RateLimiter::baru(5, Duration::from_millis(30));
        limiter.catat("ip-a").await;
        tokio::time::sleep(Duration::from_millis(50)).await;
        limiter.bersihkan().await;
        assert!(limiter.hitungan.lock().await.is_empty());
    }
}
