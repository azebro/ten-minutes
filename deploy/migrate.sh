#!/bin/sh
# Repository hook for the migrator shipped in the image (src/scripts/migrate.sh).
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec "$here/../src/scripts/migrate.sh" "$@"
