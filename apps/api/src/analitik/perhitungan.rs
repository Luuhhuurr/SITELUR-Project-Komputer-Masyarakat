//! Perhitungan analitik murni — tanpa akses database sehingga mudah diuji.
//!
//! Seluruh fungsi di sini deterministik: masukan yang sama selalu menghasilkan
//! keluaran yang sama. Ini yang membedakan modul analitik dari sekadar
//! menjumlah kolom di SQL.

/// Arah tren produksi berdasarkan perubahan persentase antar periode.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ArahTren {
    Naik,
    Turun,
    Stabil,
}

impl ArahTren {
    pub fn label(self) -> &'static str {
        match self {
            ArahTren::Naik => "naik",
            ArahTren::Turun => "turun",
            ArahTren::Stabil => "stabil",
        }
    }
}

/// Klasifikasi kondisi stok terhadap proyeksi kebutuhan.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum StatusStok {
    /// Stok cukup jauh melampaui kebutuhan harian.
    Aman,
    /// Stok menipis dan perlu perhatian.
    Waspada,
    /// Stok diperkirakan habis dalam waktu dekat.
    Kritis,
}

impl StatusStok {
    pub fn label(self) -> &'static str {
        match self {
            StatusStok::Aman => "aman",
            StatusStok::Waspada => "waspada",
            StatusStok::Kritis => "kritis",
        }
    }
}

/// Mutu kelengkapan pencatatan.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MutuData {
    Baik,
    Waspada,
    Kritis,
}

impl MutuData {
    pub fn label(self) -> &'static str {
        match self {
            MutuData::Baik => "baik",
            MutuData::Waspada => "waspada",
            MutuData::Kritis => "kritis",
        }
    }
}

/// Rata-rata dari sebuah deret. `None` bila deret kosong.
pub fn rata_rata(data: &[f64]) -> Option<f64> {
    if data.is_empty() {
        return None;
    }
    Some(data.iter().sum::<f64>() / data.len() as f64)
}

/// Median dari sebuah deret. Untuk deret genap, rata-rata dua nilai tengah.
pub fn median(data: &[f64]) -> Option<f64> {
    if data.is_empty() {
        return None;
    }
    let mut urut = data.to_vec();
    urut.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    let tengah = urut.len() / 2;
    Some(if urut.len() % 2 == 1 {
        urut[tengah]
    } else {
        (urut[tengah - 1] + urut[tengah]) / 2.0
    })
}

/// Persentil ke-`p` (0..=1) dengan interpolasi linear.
pub fn persentil(data: &[f64], p: f64) -> Option<f64> {
    if data.is_empty() {
        return None;
    }
    let mut urut = data.to_vec();
    urut.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    let p = p.clamp(0.0, 1.0);
    let posisi = p * (urut.len() as f64 - 1.0);
    let bawah = posisi.floor() as usize;
    let atas = posisi.ceil() as usize;
    if bawah == atas {
        return Some(urut[bawah]);
    }
    let bobot = posisi - bawah as f64;
    Some(urut[bawah] * (1.0 - bobot) + urut[atas] * bobot)
}

/// Rata-rata bergerak (moving average) dengan jendela `n` hari.
///
/// Nilai `None` pada awal deret menandai periode yang belum cukup panjang untuk
/// membentuk jendela penuh, sehingga grafik tidak menampilkan rata-rata parsial
/// yang menyesatkan.
pub fn rata_berjalan(data: &[f64], n: usize) -> Vec<Option<f64>> {
    if n == 0 {
        return vec![None; data.len()];
    }
    data.iter()
        .enumerate()
        .map(|(i, _)| {
            if i + 1 < n {
                None
            } else {
                let mulai = i + 1 - n;
                Some(data[mulai..=i].iter().sum::<f64>() / n as f64)
            }
        })
        .collect()
}

/// Deviasi absolut median (MAD) — nilai khas yang tahan terhadap pencilan.
///
/// Median dari deviasi absolut, bukan rata-ratanya: pencilan tidak menggeser
/// nilai khas sehingga ambang deteksi anomali tidak ikut bergeser.
pub fn deviasi_median(data: &[f64]) -> Option<f64> {
    let tengah = median(data)?;
    let deviasi: Vec<f64> = data.iter().map(|v| (v - tengah).abs()).collect();
    median(&deviasi)
}

/// Deviasi absolut rata-rata — dipakai sebagai cadangan bila MAD bernilai nol.
fn deviasi_absolut_rata_rata(data: &[f64]) -> Option<f64> {
    let tengah = median(data)?;
    Some(data.iter().map(|v| (v - tengah).abs()).sum::<f64>() / data.len() as f64)
}

/// Nilai-z modifikasi (modified z-score) untuk satu titik data.
///
/// Skala ini dipilih karena memakai MAD sehingga robust terhadap pencilan.
/// `None` berarti seluruh data identik sehingga z-score tidak dapat dihitung.
pub fn z_modifikasi(nilai: f64, data: &[f64]) -> Option<f64> {
    let tengah = median(data)?;

    // MAD bernilai nol bila hampir semua nilai sama. Deviasi absolut rata-rata
    // dipakai sebagai pengganti supaya z-score tetap dapat dihitung.
    let skala = match deviasi_median(data)? {
        mad if mad.abs() >= f64::EPSILON => mad,
        _ => deviasi_absolut_rata_rata(data)?,
    };
    if skala.abs() < f64::EPSILON {
        return None;
    }

    Some(0.6745 * (nilai - tengah) / skala)
}

/// Perubahan persentase antara dua nilai.
///
/// `None` bila nilai sebelumnya nol karena persentase perubahan terhadap nol
/// tidak bermakna.
pub fn perubahan_pct(sekarang: f64, sebelumnya: f64) -> Option<f64> {
    if sebelumnya.abs() < f64::EPSILON {
        return None;
    }
    Some((sekarang - sebelumnya) / sebelumnya.abs() * 100.0)
}

/// Terjemahkan perubahan persentase menjadi arah tren.
///
/// Ambang 5% dipilih karena fluktuasi produksi telur harian normal berada di
/// bawah angka tersebut akibat pengaruh cuaca dan pola pengumpulan telur.
pub fn arah_tren(perubahan: Option<f64>) -> ArahTren {
    match perubahan {
        None => ArahTren::Stabil,
        Some(p) if p > 5.0 => ArahTren::Naik,
        Some(p) if p < -5.0 => ArahTren::Turun,
        Some(_) => ArahTren::Stabil,
    }
}

/// Estimasi jumlah hari stok bisa menutupi kebutuhan.
///
/// Mengembalikan `None` bila aliran bersih tidak negatif (produksi menutup
/// permintaan, sehingga stok diperkirakan tidak habis) atau bila tidak ada penjualan
/// sama sekali.
pub fn hari_pasok(saldo_kg: f64, produksi_harian: f64, penjualan_harian: f64) -> Option<f64> {
    if penjualan_harian <= 0.0 {
        return None;
    }
    let bersih = penjualan_harian - produksi_harian;
    if bersih <= 0.0 {
        return None;
    }
    if saldo_kg <= 0.0 {
        return Some(0.0);
    }
    Some(saldo_kg / bersih)
}

/// Klasifikasi kondisi stok berdasarkan hari pasok.
///
/// - lebih dari 14 hari: aman
/// - 7 sampai 14 hari: waspada
/// - di bawah 7 hari: kritis
pub fn status_stok(hari_pasok: Option<f64>) -> StatusStok {
    match hari_pasok {
        None => StatusStok::Aman,
        Some(h) if h < 7.0 => StatusStok::Kritis,
        Some(h) if h <= 14.0 => StatusStok::Waspada,
        Some(_) => StatusStok::Aman,
    }
}

/// Skor 0..100 untuk kelengkapan pencatatan.
pub fn skor_kelengkapan(hari_tercatat: i64, total_hari: i64) -> f64 {
    if total_hari <= 0 {
        return 0.0;
    }
    ((hari_tercatat as f64 / total_hari as f64) * 100.0).clamp(0.0, 100.0)
}

/// Skor 0..100 untuk konsistensi penjualan harian.
///
/// Mengukur seberapa stabil volume penjualan harian. Deviasi baku yang besar
/// berarti penjualan naik-turun tajam sehingga sulit merencanakan stok.
pub fn skor_konsistensi(data: &[f64]) -> f64 {
    if data.len() < 2 {
        return 100.0;
    }
    let mean = match rata_rata(data) {
        Some(m) if m > f64::EPSILON => m,
        _ => return 0.0,
    };
    let varians = data.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / data.len() as f64;
    let deviasi = varians.sqrt();
    // Koefisien variasi 0 berarti sangat stabil (skor 100), 1 berarti deviasi
    // sebesar nilai rata-rata (skor 0).
    let koefisien = (deviasi / mean).clamp(0.0, 1.0);
    ((1.0 - koefisien) * 100.0).clamp(0.0, 100.0)
}

/// Skor 0..100 untuk kecukupan stok.
///
/// Skor penuh ketika stok menutup kebutuhan minimal 14 hari ke depan.
pub fn skor_kecukupan_stok(hari_pasok: Option<f64>) -> f64 {
    match hari_pasok {
        None => 100.0,
        Some(h) => ((h / 14.0) * 100.0).clamp(0.0, 100.0),
    }
}

/// Skor 0..100 untuk tren produksi.
///
/// Tren naik mendapat skor penuh, tren turun diskon proporsional hingga 0
/// pada penurunan 50% atau lebih.
pub fn skor_tren_produksi(perubahan: Option<f64>) -> f64 {
    match perubahan {
        None => 50.0,
        Some(p) if p >= 0.0 => 100.0,
        Some(p) => (((1.0 + p / 100.0) * 2.0 - 1.0) * 100.0).clamp(0.0, 100.0),
    }
}

/// Gabungan komponen skor menjadi skor kesehatan tunggal berbobot.
pub fn skor_kesehatan(komponen: &[(f64, f64)]) -> f64 {
    let total_bobot: f64 = komponen.iter().map(|(_, b)| *b).sum();
    if total_bobot <= f64::EPSILON {
        return 0.0;
    }
    let jumlah: f64 = komponen.iter().map(|(s, b)| s * b).sum();
    (jumlah / total_bobot).clamp(0.0, 100.0)
}

/// Mutu keseluruhan dari skor kesehatan.
pub fn mutu_kesehatan(skor: f64) -> MutuData {
    if skor >= 75.0 {
        MutuData::Baik
    } else if skor >= 50.0 {
        MutuData::Waspada
    } else {
        MutuData::Kritis
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mendekati(a: f64, b: f64) {
        assert!((a - b).abs() < 1e-6, "harapan {b}, didapat {a}");
    }

    #[test]
    fn rata_rata_kosong_kosong() {
        assert_eq!(rata_rata(&[]), None);
        assert_eq!(rata_rata(&[2.0, 4.0]), Some(3.0));
    }

    #[test]
    fn median_genap_rata_dua_tengah() {
        assert_eq!(median(&[1.0, 2.0, 3.0, 4.0]), Some(2.5));
        assert_eq!(median(&[3.0, 1.0, 2.0]), Some(2.0));
        assert_eq!(median(&[]), None);
    }

    #[test]
    fn persentil_interpolasi_linear() {
        assert_eq!(persentil(&[1.0, 2.0, 3.0, 4.0], 0.0), Some(1.0));
        assert_eq!(persentil(&[1.0, 2.0, 3.0, 4.0], 0.5), Some(2.5));
        assert_eq!(persentil(&[1.0, 2.0, 3.0, 4.0], 1.0), Some(4.0));
    }

    #[test]
    fn rata_berjalan_menandai_jendela_penuh() {
        let hasil = rata_berjalan(&[10.0, 20.0, 30.0, 40.0], 2);
        assert_eq!(hasil[0], None);
        assert_eq!(hasil[1], Some(15.0));
        assert_eq!(hasil[2], Some(25.0));
        assert_eq!(hasil[3], Some(35.0));
    }

    #[test]
    fn deviasi_median_tahan_pencilan() {
        let data = [10.0, 12.0, 11.0, 9.0, 100.0];
        let mad = deviasi_median(&data).unwrap();
        // Pencilan tidak menggeser MAD: tanpa nilai 100, MAD tetap bernilai sama.
        let tanpa_pencilan = deviasi_median(&[10.0, 12.0, 11.0, 9.0]).unwrap();
        assert!((mad - tanpa_pencilan).abs() < f64::EPSILON);
        // z-score modifikasi menandai nilai 100 sebagai anomali.
        let z = z_modifikasi(100.0, &data).unwrap();
        assert!(z > 3.5, "z-score tidak menandai anomali: {z}");
        // Nilai normal tidak ditandai.
        assert!(z_modifikasi(11.0, &data).unwrap().abs() < 1.0);
    }

    #[test]
    fn deviasi_median_mengikuti_definisi_median() {
        // Median dari deviasi absolut, bukan rata-ratanya.
        assert_eq!(deviasi_median(&[1.0, 2.0, 3.0, 4.0, 100.0]), Some(1.0));
    }

    #[test]
    fn z_modifikasi_kosong_bila_mad_nol() {
        assert_eq!(z_modifikasi(5.0, &[5.0, 5.0, 5.0]), None);
    }

    #[test]
    fn perubahan_pct_terhadap_nol_tidak_dihitung() {
        assert_eq!(perubahan_pct(10.0, 0.0), None);
        mendekati(perubahan_pct(120.0, 100.0).unwrap(), 20.0);
        mendekati(perubahan_pct(80.0, 100.0).unwrap(), -20.0);
    }

    #[test]
    fn arah_tren_menggunakan_ambang_lima_persen() {
        assert_eq!(arah_tren(Some(12.0)), ArahTren::Naik);
        assert_eq!(arah_tren(Some(-12.0)), ArahTren::Turun);
        assert_eq!(arah_tren(Some(2.0)), ArahTren::Stabil);
        assert_eq!(arah_tren(None), ArahTren::Stabil);
    }

    #[test]
    fn hari_pasok_hanya_ada_bila_aliran_bersih_negatif() {
        // Produksi 10 kg/hari, penjualan 12 kg/hari, saldo 30 kg -> 15 hari.
        mendekati(hari_pasok(30.0, 10.0, 12.0).unwrap(), 15.0);
        // Produksi menutup permintaan -> stok tidak akan habis.
        assert_eq!(hari_pasok(30.0, 20.0, 12.0), None);
        // Tanpa penjualan -> tidak ada kebutuhan yang harus ditutup.
        assert_eq!(hari_pasok(30.0, 5.0, 0.0), None);
        // Saldo habis -> nol hari.
        assert_eq!(hari_pasok(0.0, 10.0, 12.0), Some(0.0));
    }

    #[test]
    fn status_stok_mengikuti_ambang_hari_pasok() {
        assert_eq!(status_stok(Some(3.0)), StatusStok::Kritis);
        assert_eq!(status_stok(Some(10.0)), StatusStok::Waspada);
        assert_eq!(status_stok(Some(30.0)), StatusStok::Aman);
    }

    #[test]
    fn skor_kelengkapan_menghitung_proporsi_hari() {
        mendekati(skor_kelengkapan(28, 30), 93.33333333333333);
        assert_eq!(skor_kelengkapan(0, 30), 0.0);
        assert_eq!(skor_kelengkapan(5, 0), 0.0);
    }

    #[test]
    fn skor_konsistensi_menurun_bila_penjualan_naik_turun() {
        let stabil = skor_konsistensi(&[10.0, 10.0, 10.0, 10.0]);
        assert!(stabil > 99.0, "stabil seharusnya mendekati 100: {stabil}");
        let tidak_stabil = skor_konsistensi(&[2.0, 30.0, 4.0, 25.0]);
        assert!(tidak_stabil < stabil);
    }

    #[test]
    fn skor_tren_produksi_menurun_untuk_tren_turun() {
        mendekati(skor_tren_produksi(Some(10.0)), 100.0);
        mendekati(skor_tren_produksi(Some(-25.0)), 50.0);
        mendekati(skor_tren_produksi(Some(-100.0)), 0.0);
    }

    #[test]
    fn skor_kesehatan_menjumlahkan_berbobot() {
        let skor = skor_kesehatan(&[(100.0, 0.5), (0.0, 0.5)]);
        mendekati(skor, 50.0);
        assert_eq!(mutu_kesehatan(80.0), MutuData::Baik);
        assert_eq!(mutu_kesehatan(60.0), MutuData::Waspada);
        assert_eq!(mutu_kesehatan(20.0), MutuData::Kritis);
    }
}
