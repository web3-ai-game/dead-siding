#!/bin/sh
# 試拍：test/sheet.sh <暫存前綴> <鏡號…> → 每鏡一張縮圖總表
P=$1; shift; for n in "$@"; do rm -rf "$P$n"; SHOT=$n STEP=${STEP:-18} LIMIT=75 test/run.sh "$P$n" 960 540 "dpr=1" test/film.js 2>&1 | grep -v 就緒; python3 - "$P$n" <<'PY'
import sys,glob
from PIL import Image
L=sorted(glob.glob(sys.argv[1]+'/*.jpg'))
if L:
    c=4;r=(len(L)+c-1)//c;o=Image.new('RGB',(c*480,r*270))
    for i,f in enumerate(L): o.paste(Image.open(f).resize((480,270),Image.LANCZOS),(i%c*480,i//c*270))
    o.save(sys.argv[1]+'.jpg',quality=90)
PY
done
