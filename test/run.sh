#!/bin/bash
# 瀏覽器實跑排隊：test/run.sh <輸出> <寬> <高> [網址參數] [腳本]
cd "$(dirname "$0")/.."; L=/tmp/oece_blender.lock
for i in $(seq 40); do mkdir $L 2>/dev/null && { OK=1; break; }; P=$(cat $L/pid 2>/dev/null); [ -n "$P" ] && ! kill -0 $P 2>/dev/null && rm -rf $L; sleep 2; done
[ -z "$OK" ] && { echo "排隊逾時"; exit 4; }; echo $$ > $L/pid; trap 'rm -rf $L' EXIT
node test/shot.mjs "$@" </dev/null & N=$!; (sleep ${LIMIT:-85}; kill $N 2>/dev/null) </dev/null >/dev/null 2>&1 & K=$!; wait $N; R=$?; pkill -P $K 2>/dev/null; wait $K 2>/dev/null; exit $R
