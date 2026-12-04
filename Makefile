# SITELUR — perintah pintasan pengembangan
# Gunakan `make <target>`. Butuh GNU Make; di Windows pakai WSL atau Git Bash.

SHELL := /bin/bash
API_DIR := apps/api
WEB_DIR := apps/web

.DEFAULT_GOAL := help
.PHONY: help setup db-up db-down db-logs migrate seed api web test test-api test-web test-acceptance verify-browser lint build ci clean

help: ## Tampilkan daftar perintah
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

setup: ## Pasang dependensi backend dan frontend
	cd $(API_DIR) && cargo fetch
	cd $(WEB_DIR) && npm install

db-up: ## Jalankan PostgreSQL lewat Docker Compose
	docker compose up -d db

db-down: ## Hentikan PostgreSQL
	docker compose down

db-logs: ## Lihat log PostgreSQL
	docker compose logs -f db

migrate: ## Terapkan migrasi skema
	cd $(API_DIR) && cargo run --bin migrate

seed: ## Isi data demo
	cd $(API_DIR) && cargo run --bin seed

api: ## Jalankan API untuk pengembangan
	cd $(API_DIR) && cargo run

web: ## Jalankan frontend untuk pengembangan
	cd $(WEB_DIR) && npm run dev

test: test-api test-web ## Jalankan seluruh pengujian

test-api: ## Pengujian backend
	cd $(API_DIR) && cargo test

test-web: ## Pengujian frontend
	cd $(WEB_DIR) && npm test

test-acceptance: ## Skenario acceptance AT-01..AT-12 terhadap API yang berjalan
	bash scripts/run_acceptance.sh

verify-browser: ## Verifikasi peramban sungguhan + tangkapan layar
	node scripts/browser_check.mjs

lint: ## Pemeriksaan tipe dan format
	cd $(API_DIR) && cargo fmt --check && cargo clippy -- -D warnings
	cd $(WEB_DIR) && npm run lint

build: ## Build produksi backend dan frontend
	cd $(API_DIR) && cargo build --release
	cd $(WEB_DIR) && npm run build

ci: lint test build ## Semua pemeriksaan yang dijalankan pipeline CI

clean: ## Hapus artefak build
	cd $(API_DIR) && cargo clean
	cd $(WEB_DIR) && rm -rf dist node_modules/.vite
