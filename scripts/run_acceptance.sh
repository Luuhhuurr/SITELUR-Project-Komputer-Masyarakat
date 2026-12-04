#!/usr/bin/env bash
# Menjalankan skenario uji penerimaan AT-01…AT-12 terhadap basis data kosong.
#
#     bash scripts/run_acceptance.sh
#
# Skrip membuat basis data uji baru (nama acak), menjalankan migrasi, mengisi
# akun awal, menyalakan API di porta 8081, lalu menjalankan skenario. Basis
# data uji tidak pernah dihapus otomatis agar tidak ada data yang hilang tanpa
# sepengetahuan; hapus manual bila sudah tidak diperlukan.

set -euo pipefail

AKAR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$AKAR"

# Jalur cargo bawaan Windows (Git Bash); di Linux/WSL tidak diperlukan.
if [ -d "/c/Users/M S I/.cargo/bin" ]; then
  export PATH="/c/Users/M S I/.cargo/bin:/c/msys64/ucrt64/bin:$PATH"
fi
export JWT_SECRET="${JWT_SECRET:-$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | cut -c1-48)}"
export PORT="${PORT:-8081}"
export CORS_ORIGIN="${CORS_ORIGIN:-http://localhost:5173}"
export RUN_MIGRATIONS=false

KONTENER="${KONTENER_DB:-sitelur-db}"
PENGGUNA_DB="${PENGGUNA_DB:-sitelur}"
SANDERA_DB="${SANDERA_DB:-sitelur}"
SUDAH="$(date +%s)"
NAMA_DB="sitelur_uji_${SUDAH}"

echo "==> Basis data uji: ${NAMA_DB}"
# Pembuatan basis data memakai `psql` bila tersedia (lingkungan CI), atau
# `docker exec` ke kontener PostgreSQL pada pengembangan lokal.
if command -v psql >/dev/null 2>&1; then
  PGPASSWORD="${PGPASSWORD:-$SANDERA_DB}" \
    psql "postgres://${PENGGUNA_DB}@localhost:5432/postgres" \
    -c "CREATE DATABASE ${NAMA_DB};" >/dev/null
else
  docker exec "$KONTENER" psql -U "$PENGGUNA_DB" -d postgres \
    -c "CREATE DATABASE ${NAMA_DB};" >/dev/null
fi

export DATABASE_URL="postgres://${SANDERA_DB}:${SANDERA_DB}@localhost:5432/${NAMA_DB}"

echo "==> Migrasi"
(cd apps/api && cargo run --quiet --bin migrate)

echo "==> Seed akun awal"
(cd apps/api && cargo run --quiet --bin seed -- --pengguna-saja)

echo "==> Menjalankan API pada porta ${PORT}"
(cd apps/api && cargo run --quiet --bin sitelur-api) &
PID_API=$!
trap 'kill "$PID_API" 2>/dev/null || true' EXIT

for _ in $(seq 1 60); do
  if [ "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:${PORT}/health")" = "200" ]; then
    break
  fi
  sleep 1
done

echo "==> Skenario uji penerimaan"
python3 -I scripts/e2e_acceptance.py "http://localhost:${PORT}/api/v1"
