"""Uji penerimaan end-to-end terhadap API SITELUR yang sedang berjalan.

Menjalankan skenario AT-01…AT-12 dari Lampiran B PRD secara berurutan
terhadap instance yang baru dan bersih.

    python scripts/e2e_acceptance.py [BASE_URL]

Hanya memakai pustaka standar Python (`urllib`), tanpa dependensi tambahan.
"""

import json
import sys
import urllib.error
import urllib.request
from datetime import date, timedelta

BASE_URL = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080/api/v1").rstrip("/")
TIMEOUT = 30

lolos = 0
gagal = 0


class Respons:
    """Pembungkus respons HTTP agar seragam dengan idiom `requests`."""

    def __init__(self, status_code: int, body: bytes):
        self.status_code = status_code
        self.content = body

    @property
    def text(self) -> str:
        return self.content.decode("utf-8", errors="replace")

    def json(self):
        return json.loads(self.content.decode("utf-8"))


def http_panggil(metode: str, url: str, header: dict, badan=None) -> Respons:
    data = None
    if badan is not None:
        data = json.dumps(badan).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=header, method=metode)
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            return Respons(resp.status, resp.read())
    except urllib.error.HTTPError as e:
        return Respons(e.code, e.read())
    except urllib.error.URLError as e:
        return Respons(0, str(e).encode("utf-8"))


def cek(nama: str, syarat: bool, keterangan: str = "") -> None:
    global lolos, gagal
    if syarat:
        lolos += 1
        print(f"  LULUS  {nama}")
    else:
        gagal += 1
        print(f"  GAGAL  {nama}  {keterangan}")


headers = {}


def login(username: str, kata_sandi: str) -> str | None:
    respons = http_panggil(
        "POST",
        f"{BASE_URL}/auth/login",
        {"Content-Type": "application/json", "Accept": "application/json"},
        {"username": username, "kata_sandi": kata_sandi},
    )
    if respons.status_code != 200:
        return None
    return respons.json()["data"]["token"]


def panggil(metode: str, jalur: str, token: str | None = None, **kwargs):
    header = dict(headers)
    if token:
        header["Authorization"] = f"Bearer {token}"
    return http_panggil(metode, f"{BASE_URL}{jalur}", header, kwargs.get("json"))


def main() -> int:
    global headers
    headers = {"Content-Type": "application/json", "Accept": "application/json"}

    token_petugas = login("petugas", "petugas123")
    token_pengurus = login("pengurus", "pengurus123")
    token_admin = login("admin", "admin123")

    cek("Login petugas/pengurus/admin berhasil",
        bool(token_petugas and token_pengurus and token_admin))

    if not (token_petugas and token_pengurus):
        print("Tidak bisa melanjutkan tanpa token.")
        return 1

    hari_ini = date.today()
    t_saldo_awal = hari_ini - timedelta(days=60)
    t_produksi = hari_ini - timedelta(days=30)
    t_jual = hari_ini - timedelta(days=20)
    t_rekons = hari_ini - timedelta(days=10)

    # ---------- AT-01: stok awal ----------
    respons = panggil("POST", "/persediaan/saldo-awal", token_pengurus,
                      json={"tanggal": t_saldo_awal.isoformat(), "jumlah_kg": 50,
                            "catatan": "Saldo awal periode"})
    cek("AT-01 saldo awal 50 kg diterima", respons.status_code in (200, 201),
        f"status={respons.status_code} {respons.text[:160]}")

    respons = panggil("GET", "/persediaan/stok", token_petugas)
    saldo = respons.json()["data"]["saldo_kg"] if respons.status_code == 200 else None
    cek("AT-01 saldo sistem = 50 kg", saldo == 50, f"saldo={saldo}")

    # ---------- AT-02: produksi ----------
    respons = panggil("POST", "/produksi", token_petugas,
                      json={"tanggal": t_produksi.isoformat(), "jumlah_butir": 1180,
                            "berat_total_kg": 73.5, "berat_rusak_kg": 1.25,
                            "populasi_ayam": 2000, "catatan": "Pengumpulan pagi dan sore."})
    cek("AT-02 produksi 73,5 kg (1,25 kg rusak) diterima",
        respons.status_code in (200, 201), f"status={respons.status_code} {respons.text[:160]}")

    respons = panggil("GET", "/persediaan/stok", token_petugas)
    saldo = respons.json()["data"]["saldo_kg"] if respons.status_code == 200 else None
    cek("AT-02 stok masuk 72,25 kg -> saldo 122,25 kg", saldo == 122.25, f"saldo={saldo}")

    # ---------- AT-06: produktivitas ----------
    respons = panggil("GET", "/produksi?per_halaman=5", token_petugas)
    data = respons.json()["data"] if respons.status_code == 200 else []
    if data:
        cek("AT-06 produktivitas 1180/2000 = 59,00 %",
            data[0]["produktivitas_pct"] == 59, f"nilai={data[0]['produktivitas_pct']}")
    else:
        cek("AT-06 data produksi dapat diambil", False, "daftar kosong")

    # ---------- AT-03: penjualan ----------
    respons = panggil("POST", "/pesanan", token_petugas,
                      json={"tanggal_pesanan": t_jual.isoformat(),
                            "tanggal_perkiraan": (t_jual + timedelta(days=2)).isoformat(),
                            "pelanggan_kode": "P-001", "berat_pesanan_kg": 30,
                            "harga_per_kg": 28000, "catatan": "Dikirim pagi"})
    id_pesanan = None
    if respons.status_code in (200, 201):
        id_pesanan = respons.json()["data"]["id"]
    cek("AT-03 pesanan 30 kg @ Rp28.000 dibuat", id_pesanan is not None,
        f"status={respons.status_code} {respons.text[:160]}")

    # ---------- AT-10: pesanan belum diserahkan ----------
    respons = panggil("GET", "/persediaan/stok", token_petugas)
    saldo = respons.json()["data"]["saldo_kg"] if respons.status_code == 200 else None
    cek("AT-10 stok tidak berubah setelah membuat pesanan", saldo == 122.25, f"saldo={saldo}")

    if id_pesanan:
        respons = panggil("POST", f"/pesanan/{id_pesanan}/realisasi", token_petugas,
                          json={"tanggal": (t_jual + timedelta(days=2)).isoformat(),
                                "berat_diserahkan_kg": 30, "harga_per_kg": 28000,
                                "catatan": None})
        cek("AT-03 realisasi 30 kg diterima", respons.status_code in (200, 201),
            f"status={respons.status_code} {respons.text[:160]}")

    respons = panggil("GET", "/persediaan/stok", token_petugas)
    saldo = respons.json()["data"]["saldo_kg"] if respons.status_code == 200 else None
    cek("AT-03 stok keluar 30 kg -> saldo 92,25 kg", saldo == 92.25, f"saldo={saldo}")

    respons = panggil("GET", "/penjualan/omzet", token_petugas)
    data = respons.json()["data"] if respons.status_code == 200 else {}
    cek("AT-03 total omzet Rp840.000", data.get("total_omzet") == 840000,
        f"omzet={data.get('total_omzet')}")

    # ---------- AT-09: penjualan melebihi stok ----------
    respons = panggil("POST", "/pesanan/realisasi-langsung", token_petugas,
                      json={"tanggal": hari_ini.isoformat(), "berat_diserahkan_kg": 200,
                            "harga_per_kg": 28000})
    # Bila endpoint tersebut tidak tersedia, gunakan pesanan baru lalu realisasinya.
    if respons.status_code in (404, 405):
        respons = panggil("POST", "/pesanan", token_petugas,
                          json={"tanggal_pesanan": hari_ini.isoformat(),
                                "berat_pesanan_kg": 200, "harga_per_kg": 28000})
        if respons.status_code in (200, 201):
            id_baru = respons.json()["data"]["id"]
            respons = panggil("POST", f"/pesanan/{id_baru}/realisasi", token_petugas,
                              json={"tanggal": hari_ini.isoformat(),
                                    "berat_diserahkan_kg": 200, "harga_per_kg": 28000})
    cek("AT-09 penjualan melebihi stok ditolak (409)", respons.status_code == 409,
        f"status={respons.status_code} {respons.text[:160]}")

    # ---------- AT-04: rekonsiliasi ----------
    respons = panggil("GET", "/persediaan/stok", token_petugas)
    saldo = respons.json()["data"]["saldo_kg"] if respons.status_code == 200 else 0
    stok_fisik = round((saldo or 0) - 1, 3)

    respons = panggil("POST", "/persediaan/rekonsiliasi", token_petugas,
                      json={"tanggal": t_rekons.isoformat(),
                            "stok_fisik_kg": stok_fisik,
                            "alasan": "Telur rusak pecah saat pengangkutan."})
    id_koreksi = None
    if respons.status_code in (200, 201):
        id_koreksi = respons.json()["data"]["id"]
    cek("AT-04 usulan koreksi tercatat", id_koreksi is not None,
        f"status={respons.status_code} {respons.text[:160]}")

    if id_koreksi:
        respons = panggil("GET", f"/persediaan/koreksi?per_halaman=100", token_petugas)
        daftar = respons.json()["data"] if respons.status_code == 200 else []
        cocok = next((k for k in daftar if k["id"] == id_koreksi), None)
        cek("AT-04 selisih = -1 kg", cocok is not None and cocok["selisih_kg"] == -1,
            f"selisih={cocok['selisih_kg'] if cocok else None}")

        # ---------- AT-12: RBAC ----------
        respons = panggil("POST", f"/persediaan/koreksi/{id_koreksi}/setujui", token_petugas)
        cek("AT-12 petugas tidak boleh menyetujui koreksi (403)",
            respons.status_code == 403, f"status={respons.status_code}")

        # ---------- AT-05: koreksi disetujui ----------
        respons = panggil("POST", f"/persediaan/koreksi/{id_koreksi}/setujui", token_pengurus)
        cek("AT-05 pengurus menyetujui koreksi", respons.status_code in (200, 201),
            f"status={respons.status_code} {respons.text[:160]}")

        respons = panggil("GET", "/persediaan/stok", token_petugas)
        saldo = respons.json()["data"]["saldo_kg"] if respons.status_code == 200 else None
        cek("AT-05 saldo mengikuti stok fisik", saldo == stok_fisik,
            f"saldo={saldo} Fisik={stok_fisik}")

    # ---------- AT-07: validasi negatif ----------
    respons = panggil("POST", "/produksi", token_petugas,
                      json={"tanggal": hari_ini.isoformat(), "jumlah_butir": 10,
                            "berat_total_kg": -5, "berat_rusak_kg": 0,
                            "populasi_ayam": 2000})
    cek("AT-07 berat total negatif ditolak (422)", respons.status_code == 422,
        f"status={respons.status_code} {respons.text[:160]}")

    # ---------- AT-08: populasi nol ----------
    respons = panggil("POST", "/populasi", token_petugas,
                      json={"tanggal": hari_ini.isoformat(), "jumlah_ayam": 0})
    cek("AT-08 populasi 0 ditolak (422)", respons.status_code == 422,
        f"status={respons.status_code} {respons.text[:160]}")

    # ---------- AT-11: koreksi tanpa alasan ----------
    respons = panggil("POST", "/persediaan/rekonsiliasi", token_petugas,
                      json={"tanggal": hari_ini.isoformat(), "stok_fisik_kg": 10})
    cek("AT-11 koreksi tanpa alasan ditolak (422)", respons.status_code == 422,
        f"status={respons.status_code} {respons.text[:160]}")

    # ---------- Endpoint lain ----------
    for jalur in ("/dashboard/ringkasan", "/dashboard/produksi-grafik",
                  "/laporan/produksi", "/laporan/persediaan", "/laporan/penjualan",
                  "/referensi/alasan-koreksi", "/analitik/insight"):
        respons = panggil("GET", jalur, token_admin)
        cek(f"GET {jalur}", respons.status_code == 200, f"status={respons.status_code}")

    # `/health` dilayani di akar server, bukan di bawah /api/v1.
    akar = BASE_URL[: -len("/api/v1")] if BASE_URL.endswith("/api/v1") else BASE_URL
    respons = http_panggil("GET", f"{akar}/health", dict(headers))
    cek("GET /health", respons.status_code == 200, f"status={respons.status_code}")

    respons = panggil("GET", "/laporan/kelengkapan", token_admin)
    cek("GET /laporan/kelengkapan", respons.status_code == 200, f"status={respons.status_code}")

    respons = panggil("GET", "/audit", token_admin)
    cek("GET /audit", respons.status_code == 200, f"status={respons.status_code}")

    respons = panggil("GET", "/pengguna", token_admin)
    cek("GET /pengguna", respons.status_code == 200, f"status={respons.status_code}")

    respons = panggil("GET", "/auth/me", token_admin)
    cek("GET /auth/me", respons.status_code == 200, f"status={respons.status_code}")

    print(f"\nRingkasan: {lolos} lulus, {gagal} gagal")
    return 0 if gagal == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
