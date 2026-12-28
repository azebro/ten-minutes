#!/bin/sh
# Transactional, idempotent migrator keyed on PRAGMA user_version (TM-08).
# Uses TM_DB_PATH when set, else /data/ten-minutes.db (TM-10), plus the
# optional TM_MIGRATIONS_DIR from the environment.
set -eu
dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
while [ ! -f "$dir/dist/server/db-cli.js" ] && [ "$dir" != / ]; do
	dir=$(dirname "$dir")
done
exec node "$dir/dist/server/db-cli.js" migrate