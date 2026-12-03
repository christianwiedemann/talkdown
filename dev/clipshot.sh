#!/bin/sh
# dev/clipshot.sh "<query>" out.png   z.B. "rig=u1&clips=Punch_Jab,Punch_Cross&n=10"
cd "$(dirname "$0")/.." || exit 1
mkdir -p out/devsrv/assets && cp assets/3d/*.glb out/devsrv/assets/ && cp dev/clips.html out/devsrv/
( cd out/devsrv && exec ../../.venv/bin/python -m http.server 8766 --bind 127.0.0.1 >/dev/null 2>&1 ) &
SRV=$!; sleep 1
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --enable-unsafe-swiftshader --use-angle=swiftshader --hide-scrollbars --window-size=${3:-1500,800} \
  --virtual-time-budget=15000 --screenshot="$2" "http://127.0.0.1:8766/clips.html?$1" >/dev/null 2>&1
kill $SRV 2>/dev/null; ls -la "$2" | awk '{print $5" Bytes"}'
