#!/usr/bin/env bash
set -euo pipefail

echo "[1/3] A subir serviços locais..."
docker compose up -d

echo "[2/3] A verificar estado..."
docker compose ps

echo "[3/3] Ambiente pronto."
echo "PostgreSQL: localhost:5432"
echo "Redis: localhost:6379"
echo "Typesense: localhost:8108"
