//! Dokumentasi OpenAPI untuk REST API SITELUR.
//!
//! Dokumen dibangun dari anotasi `#[utoipa::path]` pada setiap handler, lalu
//! disajikan sebagai JSON di `/api/v1/openapi.json` dan sebagai Swagger UI
//! interaktif di `/docs`.

use utoipa::OpenApi;
use utoipa::ToSchema;

use crate::dto;
use crate::handler;

/// Amplop respons untuk satu objek: `{ "data": { ... } }`.
#[derive(ToSchema)]
pub struct AmplopData<T: ToSchema> {
    pub data: T,
}

/// Amplop respons untuk daftar_objek berpaginasi.
#[derive(ToSchema)]
pub struct AmplopDaftar<T: ToSchema> {
    pub data: Vec<T>,
    pub meta: MetaPaginasi,
}

/// Metadata paginasi yang menyertai daftar.
#[derive(ToSchema)]
pub struct MetaPaginasi {
    pub total: i64,
    pub halaman: i64,
    pub per_halaman: i64,
}

#[derive(OpenApi)]
#[openapi(
    info(
        title = "SITELUR API",
        version = "1.0.0",
        description = "REST API Sistem Informasi Pengelolaan Telur BUMDes Guyub Rukun.\n\n\
            Semua endpoint berada di bawah prefiks `/api/v1` kecuali `/health` dan `/ready`.\n\
            Autentikasi memakai bearer token JWT yang diperoleh dari `POST /api/v1/auth/login`.",
        license(name = "MIT"),
    ),
    paths(
        handler::auth::login,
        handler::auth::refresh,
        handler::auth::logout,
        handler::auth::profil,
        handler::auth::ubah_sandi,
        handler::pengguna::list,
        handler::pengguna::buat,
        handler::pengguna::ubah,
        handler::pengguna::reset_sandi,
        handler::populasi::list,
        handler::populasi::buat,
        handler::produksi::list,
        handler::produksi::detail,
        handler::produksi::buat,
        handler::produksi::ubah,
        handler::produksi::hapus,
        handler::persediaan::stok,
        handler::persediaan::ledger,
        handler::persediaan::saldo_awal,
        handler::persediaan::rekonsiliasi,
        handler::persediaan::list_koreksi,
        handler::persediaan::setujui,
        handler::persediaan::tolak,
        handler::persediaan::ringkasan,
        handler::penjualan::list_pesanan,
        handler::penjualan::detail_pesanan,
        handler::penjualan::buat_pesanan,
        handler::penjualan::ubah_pesanan,
        handler::penjualan::batal_pesanan,
        handler::penjualan::realisasi,
        handler::penjualan::list_penjualan,
        handler::penjualan::omzet,
        handler::dashboard::ringkasan,
        handler::dashboard::grafik_produksi,
        handler::laporan::produksi,
        handler::laporan::persediaan,
        handler::laporan::penjualan,
        handler::laporan::kelengkapan,
        handler::laporan::export,
        handler::analitik::insight,
        handler::audit::list,
        handler::referensi::alasan_koreksi,
        handler::health::health,
        handler::health::siap,
    ),
    components(schemas(
        AmplopData<dto::LoginResponse>,
        AmplopData<dto::ProfilPengguna>,
        AmplopData<dto::Pesan>,
        AmplopData<dto::Pengguna>,
        AmplopData<dto::Populasi>,
        AmplopData<dto::Produksi>,
        AmplopData<dto::EntriLedger>,
        AmplopData<dto::Koreksi>,
        AmplopData<dto::RingkasanStok>,
        AmplopData<dto::RingkasanPersediaan>,
        AmplopData<dto::HasilSaldoAwal>,
        AmplopData<dto::Pesanan>,
        AmplopData<dto::Penjualan>,
        AmplopData<dto::RingkasanDashboard>,
        AmplopData<Vec<dto::TitikProduksiGrafik>>,
        AmplopData<dto::LaporanProduksi>,
        AmplopData<dto::LaporanPenjualan>,
        AmplopData<dto::LaporanOmzet>,
        AmplopData<dto::LaporanKelengkapan>,
        AmplopData<dto::InsightAnalitik>,
        AmplopData<dto::HealthStatus>,
        AmplopData<dto::StatusSiap>,
        AmplopData<Vec<dto::Populasi>>,
        AmplopData<Vec<dto::EntriLedger>>,
        AmplopData<Vec<dto::Koreksi>>,
        AmplopData<Vec<dto::AlasanKoreksi>>,
        AmplopDaftar<dto::Pengguna>,
        AmplopDaftar<dto::Produksi>,
        AmplopDaftar<dto::Pesanan>,
        AmplopDaftar<dto::Penjualan>,
        AmplopDaftar<dto::AuditLog>,
        MetaPaginasi,
        dto::LoginRequest,
        dto::UbahSandiRequest,
        dto::BuatPenggunaRequest,
        dto::UbahPenggunaRequest,
        dto::ResetSandiRequest,
        dto::CatatPopulasiRequest,
        dto::CatatProduksiRequest,
        dto::SaldoAwalRequest,
        dto::RekonsiliasiRequest,
        dto::TolakKoreksiRequest,
        dto::BuatPesananRequest,
        dto::UbahPesananRequest,
        dto::RealisasiRequest,
    ))
)]
pub struct ApiDoc;

#[cfg(test)]
mod tests {
    use super::*;

    /// Jumlah jalur unik di bawah prefiks `/api/v1` yang didokumentasikan.
    const JUMLAH_JALUR_API: usize = 35;

    /// Jumlah operasi HTTP (metode per jalur) di bawah prefiks `/api/v1`.
    const JUMLAH_OPERASI_API: usize = 42;

    #[test]
    fn dokumen_mencakup_seluruh_endpoint() {
        let doc = ApiDoc::openapi();
        let paths = &doc.paths.paths;
        let jalur_api: Vec<&String> = paths
            .keys()
            .filter(|path| path.starts_with("/api/v1/"))
            .collect();
        assert_eq!(
            jalur_api.len(),
            JUMLAH_JALUR_API,
            "sejumlah jalur tidak terdaftar di dokumen OpenAPI"
        );

        let operasi_api: usize = paths
            .iter()
            .filter(|(path, _)| path.starts_with("/api/v1/"))
            .map(|(_, item)| {
                item.get.as_ref().is_some() as usize
                    + item.post.as_ref().is_some() as usize
                    + item.put.as_ref().is_some() as usize
                    + item.patch.as_ref().is_some() as usize
                    + item.delete.as_ref().is_some() as usize
            })
            .sum();
        assert_eq!(
            operasi_api, JUMLAH_OPERASI_API,
            "sejumlah operasi HTTP tidak terdaftar di dokumen OpenAPI"
        );

        assert!(paths.contains_key("/health"));
        assert!(paths.contains_key("/ready"));
    }

    #[test]
    fn parameter_kueri_dan_jalur_terdeteksi_otomatis() {
        let doc = ApiDoc::openapi();
        let json = serde_json::to_value(&doc).expect("dokumen harus dapat diserialisasi");

        let parameter_produksi = &json["paths"]["/api/v1/produksi"]["get"]["parameters"];
        let nama_parameter: Vec<&str> = parameter_produksi
            .as_array()
            .expect("parameter produksi harus berupa larik")
            .iter()
            .filter_map(|p| p.get("name").and_then(|n| n.as_str()))
            .collect();
        assert!(
            nama_parameter.contains(&"dari") && nama_parameter.contains(&"per_halaman"),
            "parameter kueri produksi tidak terdeteksi: {nama_parameter:?}"
        );

        let parameter_detail = &json["paths"]["/api/v1/produksi/{id}"]["get"]["parameters"];
        let ada_id = parameter_detail
            .as_array()
            .map(|daftar| {
                daftar
                    .iter()
                    .any(|p| p.get("name").and_then(|n| n.as_str()) == Some("id"))
            })
            .unwrap_or(false);
        assert!(ada_id, "parameter jalur id tidak terdeteksi");
    }

    #[test]
    fn amplop_respons_terdaftar_sebagai_komponen() {
        let doc = ApiDoc::openapi();
        let json = serde_json::to_value(&doc).expect("dokumen harus dapat diserialisasi");
        let skema = &json["components"]["schemas"];
        assert!(skema.get("Produksi").is_some(), "skema Produksi hilang");
        assert!(
            skema
                .as_object()
                .map(|o| o.keys().any(|k| k.starts_with("AmplopData")))
                .unwrap_or(false),
            "skema amplop data tidak terdaftar"
        );
    }
}
