# Yeti Hustle alpha: consolidated playtest implementation

Base: live guest public main 8b866a6 (staging 976d7ad matched the base file tree). This is an isolated development candidate, not main or a public deployment. Preserve the 30-day game, existing prices, 100% energy and 100–66/65–31/30–0 thresholds, guest saves and exactly-once receipts. No real wallet, on-chain mint, Walrus, multiplayer or new revenue/energy model claimed.

## P0 fixes
- All destination routes now exit the old indoor room before solving outdoor navigation. Same-location requests retain appropriate interaction; stale room dock/route and manual velocity clear. Dry collision checks still apply to each bounded movement substep. The actual 1280 Hub→Bank regression exposed a rotated building corner missed by coarse route sampling; continuous segment-vs-footprint/prop checks now align planning and movement; waypoint completion reaches the exact collision-checked target.
- Independent manual vs automatic speeds (outdoor 5.4 vs 4.8, indoor 2.4 vs 2.3); shorter release damping, capped 0.25-second catch-up with <=1/30-second collision steps. Keyboard, touch and controller still use common guards; Escape cancels a world route.
- Camera projection holds stable through ordinary travel/waypoints/approach; intentional fitting/gym/seat context remains. Device-aware DPR caps, mobile shadow size, manual High/Lite and Auto quality (sustained slow-render downshift) and throttled overlay positioning. No physical-device FPS claimed.
- Amber/dark player-only world ring, similar outlined map YOU arrow, direction, named expanded map places, actual route, indoor location and new-board indicator. Clear active goal and optional first-gig/rest/Day 2 guide. Indoors the compact mini-map remains while the optional guide buttons move into the expanded panel to avoid covering staff.
- Wrong meme pairing shows persistent inline feedback, disabled control explanation and free retry. Correct receipt/payment flow untouched; user-visible receipt success no longer exposes technical ID. Actual injected primary-storage-write failure prompted versioned validated local recovery store and persistent Retry/Export status; no claim of saved if only in memory. Legacy migration/application receipts unchanged.
- Honest fallback navigation status is non-intercepting; phone, continuous energy phase and Mood/Heat hints; existing audio buses/controls and mute remain intact. No new audio composition.

## P1 integrated
Optional greeting/advice/dialogue from actual staff/NPC route hits or close contextual prompts; opens existing service only after explicit choice. Existing direct terminals retain priority. Free contextual reading/held book, fireplace warmth pose, plants, actual Hub stair interactions and small expression accents. No new balance, relationship counters or rewards. The welcome card uses the existing approved Concept C artwork, and Day 1 optional guide links to real Gig Board/computer/sleep and Day 2 phone UI. Quick Guide remains skippable/replayable; no forced spend. Existing Home/Bank/Market/Hub art remains from Living World and owner references; full prototype-art sculpt, outfits, weather and furnishings parity is still pending.

## P2 foundations only
New independently tested content catalogue, placement/occupancy/save-safe optional namespace, Three decor rendering, seasonal/cosmetic and activity extension gates. Packaged but not automatically enabled in gameplay; no new prices, items for real funds, purchases, rewards, online systems or weather penalties. Standalone fixtures are not runtime activation. Existing owner art is not redistributed.

## Verification
- Existing 20 + new context, controller and product suites and save-store fault suite; use `for f in tests/*.test.cjs; do node "$f"; done`. Energy alternative is an offline what-if test, not production balance.
- `sh scripts/build-dist.sh` regenerates checksummed portable game.
- `CHROMIUM=… python tests/alpha-navigation-steps-browser.py` uses a real browser and genuine UI controls, paused draw loop plus deterministic 60 Hz route stepping on the software renderer. It verifies physical route segments and arrival callbacks, not hardware frame rate. `SHOT=1` attempts actual screenshots (software compositor may time out).
- `CHROMIUM=… python tests/alpha-p0-browser.py`: full normal WebGL browser UI test; shared software-rendering host can be slow, do not claim an uncompleted run.
- `ENTRY=/absolute/path/dist/index.html CHROMIUM=… python tests/alpha-economy-browser.py`, `alpha-economy-edges.py`, `alpha-save-recovery-browser.py` use actual fallback guest UI. Fallback verification is not 3D or physical-device evidence.
- `node tests/alpha-energy-experiments.cjs` simulates proposed cost and bounded recovery alternatives; no production values changed.

## Skills reference
Local repository-specific user-reported skills were unavailable in this attached environment. Reviewed source documentation (not installed or executed) for authorized public jakubkrehel/skills better-accessibility, better-motion, viewport-audit and state-machine. Applied native accessible buttons/actions, static status versus color alone, removal of unnecessary movement zoom, and named viewport checks with factual distinction between observed and predicted defects. No dependencies added to game.

Further visual-reference work remains progressive: exact concept pose/material parity, advanced decor editor/wardrobe unlocks and activities require separate approved product/balance decisions. Hardware FPS, iPhone/Android audio and physical controller remain unverified. Do not promote main until the owner explicitly approves a proved staging candidate.
