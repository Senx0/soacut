#!/usr/bin/env bash
# Runs SOACUT inside GitHub Actions. In a pull request it compares with the base, elsewhere it checks the folder.
set -euo pipefail

(cd "$SOACUT_HOME" && npm ci --silent && npm run --silent build -w @soacut/cli)
soacut() { node "$SOACUT_HOME/packages/cli/dist/soacut.mjs" "$@"; }

if [ -z "${BASE:-}" ]; then
  soacut check "$FOLDER" --format github --fail-on "$FAIL_ON"
  exit
fi

git fetch --quiet --depth=1 origin "$BASE"
if ! git cat-file -e "$BASE:$FOLDER/org.yaml" 2>/dev/null; then
  echo "First time these ISMS files appear, nothing to compare with yet"
  soacut check "$FOLDER" --format github --fail-on never
  exit
fi

BEFORE="$(mktemp -d)"
git archive "$BASE" "$FOLDER" | tar -x -C "$BEFORE"
soacut diff "$BEFORE/$FOLDER" "$FOLDER" --format github
