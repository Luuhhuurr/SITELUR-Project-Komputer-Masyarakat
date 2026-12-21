//! Pembantu umum lintas lapisan.

/// Ringkas teks bebas: potong spasi di tepi, kosongkan bila tanpa isi, dan
/// batasi panjangnya agar tidak menabrak batas kolom basis data.
pub fn teks_bersih(nilai: Option<String>) -> Option<String> {
    nilai
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
        .map(|v| v.chars().take(500).collect())
}

/// Versi ringkas untuk nilai `&str`.
pub fn bersih(nilai: &str) -> Option<String> {
    teks_bersih(Some(nilai.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn teks_kosong_menghasilkan_none() {
        assert_eq!(teks_bersih(Some("   ".to_string())), None);
        assert_eq!(teks_bersih(None), None);
    }

    #[test]
    fn teks_dipangkas_dan_dipangkas_spasi() {
        assert_eq!(
            teks_bersih(Some("  hello  ".to_string())),
            Some("hello".into())
        );
    }

    #[test]
    fn teks_panjang_dibatasi_lima_ratus_karakter() {
        let panjang = "a".repeat(600);
        let hasil = teks_bersih(Some(panjang)).unwrap();
        assert_eq!(hasil.chars().count(), 500);
    }
}
