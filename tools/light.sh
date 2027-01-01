#!/bin/sh
# 光線追蹤烘焙：tools/light.sh <暫存前綴> [品質倍率]
cd "$(dirname "$0")/.." && ROOT=../ PAGE=tools/light.html WAIT=1900 LIMIT=${LIMIT:-600} test/run.sh "$1" 800 600 "q=${2:-1}" tools/light.pull.js
