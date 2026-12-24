#!/bin/sh
# Rebuild the portable runtime from the root's tracked code and assets.
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist/assets/design dist/assets/audio dist/assets/mystic-index dist/ui dist/js
for file in index.html assets/three.min.js assets/design/*.webp assets/design/*.svg assets/design/*.png assets/audio/*.m4a assets/mystic-index/*.json ui/*.js ui/*.css js/*.js; do
  test -f "$file" || continue
  test -s "$file"
  cp "$file" "dist/$file"
done
printf '{"routes":[]}\n' > dist/ws-resources.json
(cd dist && find . -type f ! -name CHECKSUMS.sha256 -printf '%P\n' | LC_ALL=C sort | xargs sha256sum > CHECKSUMS.sha256 && sha256sum -c CHECKSUMS.sha256)
