#!/bin/sh
# Rebuild the portable browser-game dist from tracked runtime sources.
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist/assets/design dist/ui dist/js
for file in index.html assets/three.min.js assets/design/concept-c-approved-entry.webp assets/design/concept-c-entry.svg ui/alpine.js ui/alpine.css js/yeti-camera.js js/yeti-audio.js; do
  test -s "$file"
  cp "$file" "dist/$file"
done
printf '{"routes":[]}\n' > dist/ws-resources.json
(cd dist && sha256sum index.html assets/three.min.js assets/design/concept-c-approved-entry.webp assets/design/concept-c-entry.svg ui/alpine.js ui/alpine.css js/yeti-camera.js js/yeti-audio.js ws-resources.json > CHECKSUMS.sha256 && sha256sum -c CHECKSUMS.sha256)
