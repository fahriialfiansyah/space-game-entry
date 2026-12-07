#!/usr/bin/env bash
# Renders the four screenshot scenes listed in shots.json with headless Chromium and writes them to
# screenshots/ as JPEGs under the 256 KiB cap. Serve game/ first: node serve.ts --port 8091
set -euo pipefail
cd "$(dirname "$0")/.."
port="${1:-8091}"
tmp="$(mktemp -d)"
node=~/.nvm/versions/node/v22.23.5/bin/node
python3 - "$tmp" <<'PY' > "$tmp/list"
import json, sys
for shot in json.load(open('shots.json')):
    scene = shot['query'].split('shot=')[1].split('&')[0]
    print(scene, shot['name'])
PY
while read -r scene name; do
  "$node" tools/capture.mjs shot "$scene" "$tmp/$scene.png" "$port" &
done < "$tmp/list"
wait
rm -f screenshots/*
while read -r scene name; do
  python3 -c "
import sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
for q in (92, 88, 84, 80, 75):
    im.save(dst, quality=q, optimize=True, progressive=True)
    import os
    if os.path.getsize(dst) <= 250 * 1024: break
print(dst, im.size, os.path.getsize(dst))
" "$tmp/$scene.png" "screenshots/$name"
done < "$tmp/list"
rm -rf "$tmp"
