#!/bin/sh
# Repository hook for the snapshot tool shipped in the image (src/scripts/snapshot.sh).
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec "$here/../src/scripts/snapshot.sh" "$@"
