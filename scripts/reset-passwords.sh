#!/usr/bin/env bash
# Sets every user's password in the local dev database to "password", and
# removes the sessions.
set -euo pipefail

cd "$(dirname "$0")/.."

env_file=apps/server/.env
dev_url=""
if [[ -f "$env_file" ]]; then
  # The last DATABASE_URL line, without optional surrounding quotes.
  dev_url="$(sed -n 's/^DATABASE_URL=//p' "$env_file" | tail -n 1 | sed -e 's/^["'\'']//' -e 's/["'\'']$//')"
fi
# The same default as in apps/server/src/config.ts.
dev_url="${dev_url:-postgres://toonhouse:toonhouse@localhost:10732/toonhouse}"
if [[ "$dev_url" != *@localhost:* && "$dev_url" != *@127.0.0.1:* ]]; then
  echo "DATABASE_URL does not point to localhost, refusing to change it" >&2
  exit 1
fi

# Argon2id hash of "password", made with apps/server/src/auth/password.ts.
# The sessions are removed, as a new password ends the logins.
password_hash='$argon2id$v=19$m=65536,t=3,p=4$7iEX1fQFXrE_zAOvG9vHmQ$DftslMFhpBfFMQKQ8iVpYfyonyNoVmnm9bC0GFUrGa4'
psql --quiet --set=ON_ERROR_STOP=1 --set=hash="$password_hash" "$dev_url" <<'SQL'
UPDATE users SET password_hash = :'hash', password_changed_at = now();
DELETE FROM sessions;
SQL

echo "Every user's password is now \"password\"."
