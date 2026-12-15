#!/bin/sh
set -eu

: "${PG_DATABASE_URL:?PG_DATABASE_URL is required}"
attempt=0
while :; do
    if state=$(PGCONNECT_TIMEOUT=3 psql -X -w -Atq -d "$PG_DATABASE_URL" -c 'SHOW transaction_read_only' 2>/dev/null) && [ "$state" = off ]; then
        break
    fi
    if [ $((attempt % 15)) -eq 0 ]; then
        echo "[nexo] Waiting for writable PostgreSQL (attempt $((attempt + 1)))..."
    fi
    attempt=$((attempt + 1))
    sleep 2
done
echo "[nexo] PostgreSQL ready for writes after $attempt retries."
exec /app/entrypoint.sh "$@"
