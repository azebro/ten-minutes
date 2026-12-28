#!/bin/sh
# Consistent copy of the database into <dest> via VACUUM INTO (TM-08).
# Uses TM_DB_PATH when set, else /data/ten-minutes.db (TM-10).
set -eu
dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
while [ ! -f "$dir/dist/server/db-cli.js" ] && [ "$dir" != / ]; do
	dir=$(dirname "$dir")
done
exec node "$dir/dist/server/db-cli.js" snapshot "$@"