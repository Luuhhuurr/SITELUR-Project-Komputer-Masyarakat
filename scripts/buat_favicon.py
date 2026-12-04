"""Membuat `apps/web/public/favicon.ico` dari bentuk yang sama dengan favicon.svg.

Berkas ICO berisi satu gambar PNG 32x32. Seluruh penggambaran dilakukan dengan
aritmetika sederhana (super-sampling 4x) agar tepi lengkung tidak bergerigi,
sehingga tidak perlu pustaka gambar pihak ketiga.

 usage: python scripts/buat_favicon.py
"""

import struct
import sys
import zlib
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

UKURAN = 32
SAMPEL = 4  # sisi super-sampling
WARNA_HIJAU = (0x04, 0x78, 0x57)
WARNA_PUTIH = (0xFF, 0xFF, 0xFF)
JARI_JARI = 8.0
TELUR = (16.0, 15.0, 7.4, 10.1)  # cx, cy, rx, ry


def di_dalam_persegi_bulat(x: float, y: float) -> bool:
    """Sudut Belok dibulatkan."""
    nx = min(max(x, JARI_JARI), UKURAN - JARI_JARI)
    ny = min(max(y, JARI_JARI), UKURAN - JARI_JARI)
    return (x - nx) ** 2 + (y - ny) ** 2 <= JARI_JARI**2


def di_dalam_telur(x: float, y: float) -> bool:
    cx, cy, rx, ry = TELUR
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0


def warna_piksel(x: float, y: float) -> tuple[int, int, int, int]:
    if not di_dalam_persegi_bulat(x, y):
        return (0, 0, 0, 0)
    if di_dalam_telur(x, y):
        return (*WARNA_PUTIH, 255)
    return (*WARNA_HIJAU, 255)


def susun_piksel() -> list[list[tuple[int, int, int, int]]]:
    """Rata-rata warna per piksel dari SAMPEL x SAMPEL titik contoh."""
    piksel: list[list[tuple[int, int, int, int]]] = []
    for py in range(UKURAN):
        baris = []
        for px in range(UKURAN):
            total = [0, 0, 0, 0]
            for sy in range(SAMPEL):
                for sx in range(SAMPEL):
                    x = px + (sx + 0.5) / SAMPEL
                    y = py + (sy + 0.5) / SAMPEL
                    r, g, b, a = warna_piksel(x, y)
                    total[0] += r * a
                    total[1] += g * a
                    total[2] += b * a
                    total[3] += a
            n = SAMPEL * SAMPEL
            if total[3] == 0:
                baris.append((0, 0, 0, 0))
            else:
                baris.append(
                    (
                        round(total[0] / total[3]),
                        round(total[1] / total[3]),
                        round(total[2] / total[3]),
                        round(total[3] / n),
                    )
                )
        piksel.append(baris)
    return piksel


def tulis_png(piksel: list[list[tuple[int, int, int, int]]]) -> bytes:
    """Rakit PNG RGBA 8-bit tanpa dependensi eksternal."""
    baris_bersih = b"".join(b"\x00" + bytes(v for px in baris for v in px) for baris in piksel)

    def potongan(jenis: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + jenis
            + data
            + struct.pack(">I", zlib.crc32(jenis + data) & 0xFFFFFFFF)
        )

    return (
        b"\x89PNG\r\n\x1a\n"
        + potongan(b"IHDR", struct.pack(">IIBBBBB", UKURAN, UKURAN, 8, 6, 0, 0, 0))
        + potongan(b"IDAT", zlib.compress(baris_bersih, 9))
        + potongan(b"IEND", b"")
    )


def tulis_ico(png: bytes) -> bytes:
    """Bungkus PNG sebagai satu entri ICO (32x32)."""
    header = struct.pack("<HHH", 0, 1, 1)
    entri = struct.pack(
        "<BBBBHHII",
        UKURAN,
        UKURAN,
        0,
        0,
        1,
        32,
        len(png),
        6 + 16,
    )
    return header + entri + png


def main() -> int:
    tujuan = Path(__file__).resolve().parent.parent / "apps" / "web" / "public" / "favicon.ico"
    tujuan.parent.mkdir(parents=True, exist_ok=True)
    tujuan.write_bytes(tulis_ico(tulis_png(susun_piksel())))
    print(f"Ditulis: {tujuan} ({tujuan.stat().st_size} byte)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
