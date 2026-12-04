# ---------- Build ----------
FROM rust:1.90-bookworm AS builder
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends pkg-config libssl-dev \
    && rm -rf /var/lib/apt/lists/*

COPY Cargo.toml Cargo.lock* ./
COPY migrations ./migrations
COPY src ./src

RUN cargo build --release --bin sitelur-api --bin seed --bin migrate

# ---------- Runtime ----------
FROM debian:bookworm-slim
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/target/release/sitelur-api /usr/local/bin/sitelur-api
COPY --from=builder /app/target/release/seed /usr/local/bin/sitelur-seed
COPY --from=builder /app/target/release/migrate /usr/local/bin/sitelur-migrate
COPY --from=builder /app/migrations ./migrations

ENV RUST_LOG=sitelur_api=info,tower_http=info
EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
    CMD curl -fsS http://localhost:8080/health || exit 1

CMD ["sitelur-api"]
