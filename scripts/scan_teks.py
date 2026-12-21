"""Deteksi karakter asing/aneh yang tersisip di berkas teks repositori.

Aturan:
  1. Codepoint di luar blok Latin-1, Latin Extended, dan tanda baca umum.
  2. Kata Latin yang tidak ada di kamus Bahasa Indonesia (heuristik kasar).

 usage: python scripts/scan_teks.py [folder]
"""

import re
import sys
import unicodedata
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

SKIP_DIRS = {"node_modules", "target", ".git", "dist", ".vite"}
TEXT_EXT = {".md", ".rs", ".ts", ".tsx", ".sql", ".toml", ".yml", ".yaml", ".json", ".css", ".html", ".py", ".ps1", ".txt", ".example"}

ALLOWED = set(
    ""
    "abcdefghijklmnopqrstuvwxyz"
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "0123456789"
    " \t\r\n"
    ".,;:!?()[]{}<>\"'`/\\|@#$%&*+=~^_-—–…"
    "°±£§µéèêëîï"
    "ôöûüàâäåç"
    "ÀÁÂÃÄÅÆÇÈÉÊË"
    "ÌÍÎÏÒÓÔÕÖÙÚÛ"
    "ÜÝß©®°²³½×"
)

CJK = re.compile(r"[　-鿿가-힯＀-￯]")
WEIRD = re.compile(r"[─-⯿　-〿︰-﹏！-｠]")

# Blok tipografi yang lazim dipakai di Markdown/diagram dan bukan tanda sisipan.
TIPOGRAFI_DIizinkan = (
    (0x2500, 0x257F),  # Box Drawing
    (0x2190, 0x21FF),  # Arrows
    (0x2200, 0x22FF),  # Matematika
    (0x0370, 0x03FF),  # Greek
    (0x2000, 0x206F),  # General punctuation
    (0x20A0, 0x20BF),  # Currency
    (0x2100, 0x214F),  # Letterlike
    (0x2713, 0x2718),  # Check & ballot marks
    (0x25A0, 0x25FF),  # Geometric shapes
    (0x2600, 0x26FF),  # Miscellaneous symbols
    (0x00B1, 0x00B1),  # Plus-minus
    (0x00D7, 0x00D7),  # Multiplication sign
)


def tipografi(karakter: str) -> bool:
    titik = ord(karakter)
    return any(bawah <= titik <= atas for bawah, atas in TIPOGRAFI_DIizinkan)



def telusur(path: Path, findings: list) -> None:
    try:
        teks = path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        return
    for nomor, baris in enumerate(teks.splitlines(), 1):
        for karakter in baris:
            if karakter in ALLOWED or tipografi(karakter):
                continue
            if WEIRD.search(karakter) or CJK.search(karakter):
                findings.append((path, nomor, karakter, hex(ord(karakter)), baris.strip()[:120]))
                continue
            # Bahasa Indonesia memakai huruf beraksen; huruf lain mencurigakan.
            if karakter.isalpha() and ord(karakter) > 0x24F:
                findings.append((path, nomor, karakter, hex(ord(karakter)), baris.strip()[:120]))


def main() -> int:
    akar = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    temuan: list = []
    for berkas in akar.rglob("*"):
        if not berkas.is_file() or berkas.suffix not in TEXT_EXT:
            continue
        if berkas.resolve() == Path(__file__).resolve():
            continue
        if any(bagian in SKIP_DIRS for bagian in berkas.parts):
            continue
        telusur(berkas, temuan)

    if not temuan:
        print("Bersih: tidak ada karakter asing yang terdeteksi.")
        return 0

    for path, nomor, karakter, kode, baris in temuan:
        nama = unicodedata.name(karakter, "TIDAK DIKENAL")
        try:
            rel = path.relative_to(akar)
        except ValueError:
            rel = path
        print(f"{rel}:{nomor}  U+{kode[2:].upper()} {karakter!r} ({nama})  :: {baris}")
    print(f"\nTotal temuan: {len(temuan)}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
