#!/usr/bin/env bash
# Replaces the local dev database with a copy of the production database,
# sets every user's password to "password", and removes the sessions.
# Requires Tailscale, so that PROD_DB_URL in apps/server/.env works.
set -euo pipefail

cd "$(dirname "$0")/.."

env_file=apps/server/.env
if [[ ! -f "$env_file" ]]; then
  echo "$env_file is missing, see apps/server/.env.example" >&2
  exit 1
fi

# Reads a variable from the .env file, removing optional surrounding quotes.
env_value() {
  sed -n "s/^$1=//p" "$env_file" | tail -n 1 | sed -e 's/^["'\'']//' -e 's/["'\'']$//'
}

prod_url="$(env_value PROD_DB_URL)"
# The same default as in apps/server/src/config.ts.
dev_url="$(env_value DATABASE_URL)"
dev_url="${dev_url:-postgres://toonhouse:toonhouse@localhost:10732/toonhouse}"
if [[ -z "$prod_url" ]]; then
  echo "PROD_DB_URL must be set in $env_file" >&2
  exit 1
fi
if [[ "$dev_url" != *@localhost:* && "$dev_url" != *@127.0.0.1:* ]]; then
  echo "DATABASE_URL does not point to localhost, refusing to overwrite it" >&2
  exit 1
fi

# Checks that a database answers, before anything is changed.
check_connection() {
  if ! psql --quiet --no-psqlrc --tuples-only --command='SELECT 1' "$2" >/dev/null; then
    echo "Cannot connect to $1" >&2
    exit 1
  fi
}
echo "Checking database connections"
check_connection "production database (PROD_DB_URL)" "$prod_url"
check_connection "local database (DATABASE_URL)" "$dev_url"

dump_dir="$(mktemp -d)"
trap 'rm -rf "$dump_dir"' EXIT
dump_file="$dump_dir/toonhouse.sql"

echo "Dumping production database"
pg_dump --no-owner --no-acl --file="$dump_file" "$prod_url"

echo "Replacing local database"
psql --quiet --set=ON_ERROR_STOP=1 "$dev_url" <<'SQL'
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
SQL
psql --quiet --set=ON_ERROR_STOP=1 --file="$dump_file" "$dev_url" >/dev/null

# Argon2id hash of "password", made with apps/server/src/auth/password.ts.
# The production sessions are removed, so that their cookies don't log in here.
password_hash='$argon2id$v=19$m=65536,t=3,p=4$7iEX1fQFXrE_zAOvG9vHmQ$DftslMFhpBfFMQKQ8iVpYfyonyNoVmnm9bC0GFUrGa4'
psql --quiet --set=ON_ERROR_STOP=1 --set=hash="$password_hash" "$dev_url" <<'SQL'
UPDATE users SET password_hash = :'hash', password_changed_at = now();
DELETE FROM sessions;
SQL

# A restored database has no planner statistics and an empty visibility map,
# so collect the statistics and vacuum to allow index-only scans.
echo "Vacuuming and analyzing local database"
psql --quiet --set=ON_ERROR_STOP=1 --command='VACUUM ANALYZE' "$dev_url"

echo "Done. Every user's password is now \"password\"."
