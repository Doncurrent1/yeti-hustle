#!/bin/sh
# Rebuild the portable browser-game dist from tracked runtime sources.
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist/assets/design dist/ui dist/js
for file in index.html assets/three.min.js assets/design/concept-c-approved-entry.webp assets/design/concept-c-entry.svg ui/alpine.js ui/alpine.css js/yeti-camera.js js/yeti-audio.js js/yeti-npcs.js js/yeti-world-weather.js js/yeti-world-props.js js/yeti-room-props.js js/yeti-room-home-commercial.js js/yeti-room-lifestyle.js js/yeti-gym-poses.js js/yeti-outdoor-routes.js js/yeti-navigation-ui.js js/yeti-context-dialogue.js js/yeti-world-interactions.js js/yeti-context-runtime.js js/yeti-save-store.js js/yeti-decor-model.js js/yeti-decor-render.js js/yeti-product-content.js js/yeti-market-reference.js js/yeti-market-reference-ui.js ui/navigation.css ui/tutorial.css ui/market-reference.css js/yeti-radio.js ui/radio.css js/yeti-avatar.js ui/avatar.css; do
  test -s "$file"
  cp "$file" "dist/$file"
done
printf '{"routes":[]}\n' > dist/ws-resources.json
(cd dist && sha256sum index.html assets/three.min.js assets/design/concept-c-approved-entry.webp assets/design/concept-c-entry.svg ui/alpine.js ui/alpine.css js/yeti-camera.js js/yeti-audio.js js/yeti-npcs.js js/yeti-world-weather.js js/yeti-world-props.js js/yeti-room-props.js js/yeti-room-home-commercial.js js/yeti-room-lifestyle.js js/yeti-gym-poses.js js/yeti-outdoor-routes.js js/yeti-navigation-ui.js js/yeti-context-dialogue.js js/yeti-world-interactions.js js/yeti-context-runtime.js js/yeti-save-store.js js/yeti-decor-model.js js/yeti-decor-render.js js/yeti-product-content.js js/yeti-market-reference.js js/yeti-market-reference-ui.js ui/navigation.css ui/tutorial.css ui/market-reference.css js/yeti-radio.js ui/radio.css js/yeti-avatar.js ui/avatar.css ws-resources.json > CHECKSUMS.sha256 && sha256sum -c CHECKSUMS.sha256)
