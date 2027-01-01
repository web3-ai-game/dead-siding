#!/bin/bash
# Blender 單一佇列＋記憶體護欄：./run.sh soldier
cd "$(dirname "$0")"; S=$1; shift; L=/tmp/oece_blender.lock
free() { memory_pressure -Q | awk '/percentage/{gsub("%","");print $NF}'; }
until mkdir $L 2>/dev/null; do P=$(cat $L/pid 2>/dev/null); [ -n "$P" ] && ! kill -0 $P 2>/dev/null && rm -rf $L; sleep 2; done; echo $$ > $L/pid; trap 'rm -rf $L' EXIT
[ "$(free)" -lt 15 ] && { echo "EXPORT- 記憶體不足 $(free)%"; exit 3; }
nice -n 5 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -t 8 -P blend/$S.py -- "$@" </dev/null 2>&1 | grep -E "EXPORT-|Error|line [0-9]+, in|rror:"
