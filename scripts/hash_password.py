"""Buat hash Argon2id untuk seed data SITELUR.

Parameter harus sama dengan `argon2::Argon2::default()` yang dipakai backend Rust:
  variant = Argon2id, version = 19, m = 19456 KiB, t = 2, p = 1, output = 32 byte

Penggunaan:
    python scripts/hash_password.py <kata_sandi> [<kata_sandi> ...]
"""

import sys

from argon2 import PasswordHasher
from argon2.low_level import Type

HASHER = PasswordHasher(
    time_cost=2,
    memory_cost=19456,
    parallelism=1,
    hash_len=32,
    salt_len=16,
    type=Type.ID,
)


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 1
    for password in sys.argv[1:]:
        print(HASHER.hash(password))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
