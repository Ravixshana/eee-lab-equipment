#!/usr/bin/env bash
# Tests the database rules (schema, triggers, Row Level Security, storage
# policies) on a throwaway local PostgreSQL server. Nothing is installed and
# no real Supabase project is touched.
#
# Needs PostgreSQL server binaries (initdb, pg_ctl, psql), version 14 or newer.
#   Debian/Ubuntu: sudo apt install postgresql
#   macOS:         brew install postgresql@16
# Set PG_BIN to the folder that contains them if they are not found.
set -euo pipefail
cd "$(dirname "$0")/.."

PG_BIN="${PG_BIN:-}"
if [ -z "$PG_BIN" ]; then
  for d in /usr/lib/postgresql/*/bin /opt/homebrew/opt/postgresql@*/bin /usr/local/opt/postgresql@*/bin; do
    [ -x "$d/initdb" ] && PG_BIN="$d"
  done
fi
if [ -z "$PG_BIN" ] || [ ! -x "$PG_BIN/initdb" ]; then
  echo "PostgreSQL server binaries not found. Install PostgreSQL or set PG_BIN." >&2
  exit 2
fi

WORK="$(mktemp -d)"
PORT="${PGPORT:-54329}"
RUN=""
if [ "$(id -u)" = "0" ]; then
  # PostgreSQL refuses to run as root, so use the postgres user when we are root.
  chown postgres "$WORK"
  RUN="runuser -u postgres --"
fi

cleanup() {
  $RUN "$PG_BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

$RUN "$PG_BIN/initdb" -D "$WORK/data" -A trust -U postgres >/dev/null
$RUN "$PG_BIN/pg_ctl" -D "$WORK/data" -w -l "$WORK/server.log" \
  -o "-p $PORT -c listen_addresses=127.0.0.1 -c fsync=off" start >/dev/null

PSQL=("$PG_BIN/psql" -h 127.0.0.1 -p "$PORT" -U postgres -d postgres -X -q -v ON_ERROR_STOP=1)

echo "Applying Supabase test stand-in, migrations and seed data..."
"${PSQL[@]}" -f supabase/tests/00_supabase_stub.sql >/dev/null
for f in supabase/migrations/*.sql; do
  echo "  $f"
  "${PSQL[@]}" -f "$f" >/dev/null
done
"${PSQL[@]}" -f supabase/seed.sql >/dev/null
"${PSQL[@]}" -f supabase/seed_demo.sql >/dev/null

echo "Running access-rule tests..."
# Results go to stdout (discarded); the "ok - ..." lines and any error go to stderr.
"${PSQL[@]}" -f supabase/tests/01_rules_test.sql 2>&1 >/dev/null \
  | sed -e 's/^psql:[^ ]* //' -e 's/^NOTICE:  //' | grep -v '^$'
echo "All database tests passed."
