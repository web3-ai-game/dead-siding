#!/bin/bash
# 打包上線用的檔案：bash deploy/pack.sh 輸出.tgz
set -euo pipefail
cd "$(dirname "$0")/.."; out="$1"; tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
node server/build.mjs; echo '{"type":"module"}' > "$tmp/package.json"
COPYFILE_DISABLE=1 tar --no-xattrs -czf "$out" dist dist.json server deploy web/js/sim/profile.js web/data/feel.json -C "$tmp" package.json
