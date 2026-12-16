#!/usr/bin/env bash
# Build one level headless: tools/blender/build-level.sh <levelId> [--previews]
# Writes public/assets/levels/<levelId>.glb and src/levels/data/<levelId>.markers.json,
# then validates both with check_level.py. Exits non-zero on any Python exception,
# missing/stale output, or failed check. Override the binary with BLENDER=/path/to/Blender.
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "usage: $0 <levelId> [--previews]" >&2
  exit 2
fi
LEVEL="$1"
shift

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
SCRIPT="$HERE/levels/$LEVEL.py"
GLB="$ROOT/public/assets/levels/$LEVEL.glb"
MARKERS="$ROOT/src/levels/data/$LEVEL.markers.json"

[[ -f "$SCRIPT" ]] || { echo "build-level: no level script at $SCRIPT" >&2; exit 2; }
[[ -x "$BLENDER" ]] || { echo "build-level: Blender not found at $BLENDER (set BLENDER=...)" >&2; exit 2; }

STAMP="$(mktemp -t sotgg-build.XXXXXX)"
trap 'rm -f "$STAMP"' EXIT
sleep 1  # make sure outputs written below are strictly newer than the stamp

"$BLENDER" --background --factory-startup --python-exit-code 1 --python "$SCRIPT" -- "$@"

for f in "$GLB" "$MARKERS"; do
  if [[ ! -s "$f" ]]; then echo "build-level: missing output $f" >&2; exit 1; fi
  if [[ ! "$f" -nt "$STAMP" ]]; then echo "build-level: stale output $f (not rewritten)" >&2; exit 1; fi
done

python3 "$HERE/check_level.py" "$LEVEL"
echo "build-level: $LEVEL OK"
