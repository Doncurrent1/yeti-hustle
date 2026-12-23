# Yeti Hustle • alpine UI

Visual layer for Muse gameplay 76d62df. Apply on staging with both branches present. The integrator adds this line once after the inline game script immediately before closing body in index.html.

```html
<script src="ui/alpine.js"></script>
```

Keep alpine.css beside the loader. Remove that single script to revert. No changes to state, save keys, rules, input handlers, login configuration or payment code. No new runtime dependency. Guest works without credentials. Google, Sui badges and Walrus remain Muse integrations. The existing Survival Card PNG exporter and copy handlers stay intact.

The view listens to energyPct changes after updateHUD, uses phaseForEnergy and reads weather. It uses Muse's current script globals because shared/hud-model.mjs is absent at this commit. Keep the original IDs, nav order and panel DOM. The renderer adds a foreground pass for the animated player, adapts the camera and filters projected labels. Recheck if the Three.js renderer or rig changes. NPC speech bubbles are suppressed to protect the play area. Gym stays within Shop + Hangout. The first scripted phone choice is due on day 2.

## Local verification

Run from the repository root with Python Playwright and Chromium available.

```sh
node --check ui/alpine.js
node tests/gameplay.test.cjs
python tests/ui-alpine.py
```

Set CHROMIUM to an installed browser executable if needed. SHOTS selects an output directory. The test symlinks assets and ui into a temporary fixture, inserts the loader in a disposable copy and blocks remote fonts. Screens include fixture energy values, a day 2 event and a simulated early season end. Test saves are isolated. For manual staging QA, check guest and resume, walk behind each roof, perform a gig and reload, attempt a duplicate payout, settle a day twice, inspect both badge states and download the final card. Test touch, browser font loading and performance on real devices before release.
