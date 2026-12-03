#!/bin/sh
# Macht Standbilder der Animation: dev/shots.sh <slug> "schritt,ms schritt,ms ..." <ausgabe.png>
# Jedes Standbild zeigt den Kampf an Schritt <schritt>, eingefroren <ms> Millisekunden nach dessen Beginn.
cd "$(dirname "$0")/.." || exit 1
.venv/bin/python render.py >/dev/null || exit 1
PORT=8765
( cd out/site && exec ../../.venv/bin/python -m http.server $PORT --bind 127.0.0.1 >/dev/null 2>&1 ) &
SRV=$!; sleep 1
FR=""; for s in $2; do FR="$FR<iframe src='http://127.0.0.1:$PORT/index.html?debug=$s#$1'></iframe>"; done
echo "<style>body{margin:0;background:#000;display:flex;flex-wrap:wrap}iframe{width:700px;height:640px;border:0;margin-top:-200px;clip-path:inset(200px 0 0 0)}</style>$FR" > out/site/_sheet.html
N=$(echo $2 | wc -w); COLS=3; ROWS=$(( (N + COLS - 1) / COLS ))
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --enable-unsafe-swiftshader --use-angle=swiftshader --hide-scrollbars --window-size=2100,$((ROWS*440)) \
  --virtual-time-budget=20000 --screenshot="$3" "http://127.0.0.1:$PORT/_sheet.html" >/dev/null 2>&1
kill $SRV; rm -f out/site/_sheet.html
ls -la "$3" | awk '{print $5" Bytes"}'
