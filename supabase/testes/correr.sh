#!/usr/bin/env bash
# Corre os testes SQL (ver correr.py). Precisa de um PostgreSQL 16 e de psql.
set -euo pipefail
cd "$(dirname "$0")/../.."
exec python3 supabase/testes/correr.py "$@"
