//! Aturan bisnis murni (BR-01..BR-15) — tanpa akses database sehingga mudah diuji.

use rust_decimal::Decimal;

use crate::error::{AppError, AppResult};

/// BR-01: populasi ayam minimal satu ekor.
pub fn validasi_populasi(populasi_ayam: i32) -> AppResult<()> {
    if populasi_ayam < 1 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "populasi_ayam",
            "Populasi ayam minimal 1 ekor.",
        ));
    }
    Ok(())
}

/// BR-02 & BR-03: berat layak jual = total - rusak dan tidak boleh negatif.
pub fn berat_layak_jual(berat_total: Decimal, berat_rusak: Decimal) -> AppResult<Decimal> {
    if berat_total < Decimal::ZERO {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "berat_total_kg",
            "Berat total tidak boleh negatif.",
        ));
    }
    if berat_rusak < Decimal::ZERO {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "berat_rusak_kg",
            "Berat telur rusak tidak boleh negatif.",
        ));
    }
    if berat_rusak > berat_total {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "berat_rusak_kg",
            "Berat telur rusak tidak boleh melebihi berat total.",
        ));
    }
    Ok(berat_total - berat_rusak)
}

/// BR-07: produktivitas = jumlah butir / populasi ayam * 100 (2 desimal).
pub fn produktivitas_pct(jumlah_butir: i32, populasi_ayam: i32) -> AppResult<Decimal> {
    if jumlah_butir < 0 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "jumlah_butir",
            "Jumlah butir tidak boleh negatif.",
        ));
    }
    validasi_populasi(populasi_ayam)?;
    let hasil = Decimal::from(jumlah_butir)
        .checked_div(Decimal::from(populasi_ayam))
        .ok_or_else(|| AppError::internal("Perhitungan produktivitas gagal."))?
        * Decimal::from(100);
    Ok(hasil.round_dp(2))
}

/// BR-10: total = berat * harga per kg, dibulatkan ke rupiah terdekat.
pub fn total_harga(berat: Decimal, harga: Decimal) -> AppResult<Decimal> {
    if berat <= Decimal::ZERO {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "berat_pesanan_kg",
            "Berat harus lebih besar dari nol.",
        ));
    }
    if harga <= Decimal::ZERO {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "harga_per_kg",
            "Harga per kg harus lebih besar dari nol.",
        ));
    }
    let total = berat
        .checked_mul(harga)
        .ok_or_else(|| AppError::internal("Perhitungan total gagal."))?;
    Ok(total.round_dp(0))
}

/// BR-08: selisih = stok fisik - saldo sistem.
pub fn selisih_stok(stok_fisik: Decimal, saldo_sistem: Decimal) -> Decimal {
    stok_fisik - saldo_sistem
}

/// BR-13: alasan koreksi minimal 5 karakter setelah trimming.
pub fn validasi_alasan(alasan: &str) -> AppResult<()> {
    if alasan.trim().chars().count() < 5 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "alasan",
            "Alasan koreksi wajib diisi minimal 5 karakter.",
        ));
    }
    Ok(())
}

/// BR-12: penjualan tidak boleh melebihi stok tersedia.
pub fn cek_stok_cukup(saldo: Decimal, akan_dikurangi: Decimal) -> AppResult<()> {
    if akan_dikurangi > saldo {
        return Err(AppError::konflik(format!(
            "Stok tidak mencukupi. Saldo saat ini {saldo} kg, permintaan {akan_dikurangi} kg."
        )));
    }
    Ok(())
}

/// Ubah angka desimal dari JSON menjadi `Decimal` tanpa kehilangan presisi wajar.
pub fn desimal_dari_f64(nilai: f64, field: &str, pesan: &str) -> AppResult<Decimal> {
    if !nilai.is_finite() {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            field,
            pesan,
        ));
    }
    Decimal::from_f64_retain(nilai)
        .ok_or_else(|| AppError::validasi_field("Data yang dikirim tidak valid.", field, pesan))
}

#[cfg(test)]
mod tests {
    use super::*;
    use rust_decimal::prelude::*;

    fn d(nilai: &str) -> Decimal {
        Decimal::from_str(nilai).unwrap()
    }

    #[test]
    fn berat_layak_jual_mengurangi_rusak() {
        assert_eq!(berat_layak_jual(d("73.5"), d("1.25")).unwrap(), d("72.25"));
    }

    #[test]
    fn berat_rusak_melebihi_total_ditolak() {
        let galat = berat_layak_jual(d("10"), d("11")).unwrap_err();
        assert_eq!(galat.kode, "VALIDASI_GAGAL");
    }

    #[test]
    fn populasi_nol_ditolak() {
        let galat = validasi_populasi(0).unwrap_err();
        assert_eq!(galat.kode, "VALIDASI_GAGAL");
    }

    #[test]
    fn produktivitas_dihitung_dengan_dua_desimal() {
        // 1180 butir / 2000 ayam * 100 = 59.00
        assert_eq!(produktivitas_pct(1180, 2000).unwrap(), d("59.00"));
        // 1000 / 3000 * 100 = 33.333... -> 33.33
        assert_eq!(produktivitas_pct(1000, 3000).unwrap(), d("33.33"));
    }

    #[test]
    fn total_harga_dibulatkan_ke_rupiah() {
        // 30 kg x 28.333,33 -> 850.000 (dibulatkan)
        assert_eq!(total_harga(d("30"), d("28333.33")).unwrap(), d("850000"));
        assert_eq!(total_harga(d("30"), d("28000")).unwrap(), d("840000"));
    }

    #[test]
    fn total_harga_nol_ditolak() {
        assert!(total_harga(d("0"), d("28000")).is_err());
        assert!(total_harga(d("30"), d("0")).is_err());
    }

    #[test]
    fn selisih_negatif_bila_stok_fisik_kurang() {
        assert_eq!(selisih_stok(d("123"), d("124")), d("-1"));
    }

    #[test]
    fn alasan_pendek_ditolak() {
        assert!(validasi_alasan("abc").is_err());
        assert!(validasi_alasan("  abcd  ").is_err());
        assert!(validasi_alasan("abcde").is_ok());
    }

    #[test]
    fn stok_tidak_cukup_ditolak() {
        assert!(cek_stok_cukup(d("10"), d("11")).is_err());
        assert!(cek_stok_cukup(d("10"), d("10")).is_ok());
    }
}
