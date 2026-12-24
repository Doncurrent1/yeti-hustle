# Contextual first-season tutorial

Base staging df3f0037cb2b2cbd3037a461042480bc123948e5. Scope: navigation UI module + new scoped stylesheet, tests and this handoff. No game balance, save schema, gameplay systems, external analytics or deployment changes.

## Why the earlier guide was insufficient

The original optional five-page field guide described controls before the player could try them. The four-step map journal tracked real Accept/Earn/Sleep/Day 2 outcomes, but fresh entry offered an immediate auto-route, the field-guide/first-gig controls disappeared indoors, and skipping a gig until after Day 1 stalled the optional guided loop. Keep the useful existing map journal and exact game events; do not add a blocking second modal.

## What changed

- Fresh run gets a compact nonmodal 1–5 coach, anchored under HUD and left of the mini map. Active input remains free; touchscreen hints use selected tap/joystick/hybrid mode, desktop hints mention WASD, arrows, click and controller. Optional route assist is offered from the start. It does not synthesize input or teleport.
- Movement lesson observes **actual player x/z displacement** over samples in the same run/room, threshold 1 world unit; camera/facing motion, blocked states, fallback and large discontinuities do not count. Accessible no-WebGL bypass skips the impossible movement exercise without marking it completed.
- First gig, real active job, first receipt, Day 1 settlement and Day 2 story are projected only from real state. Direct existing menu controls are highlighted, never clicked by the tutor. Use the existing active delivery flow, not a generic destination route that would fail to deliver. The computer and bed are highlighted indoors; the coach hides during existing modal/door/settlement/sleep interactions. Read/choose the actual Day 2 story without a preselected outcome. If a guided player misses the first gig until after Day 2, the optional first-gig lesson remains available without resurrecting expired stories.
- Hide tips from any nonmodal coach stage or map; resume in the existing map journal. UI-only per-run preference stores started/moved/hidden in a bounded local eight-run record. No gameplay save field or payout/recovery. Legacy journal hide preference respected. No forced guidance on known old saves; see integration hook.
- Existing field guide remains opt-in reference and available indoors; no repeated forced text, focus capture or separate modal. No animation required; reduced motion respected.

## Minimal integration hooks (shared index owner)

1. Link `ui/tutorial.css` after `ui/navigation.css` and add new stylesheet to the distribution copy/checksum build manifest.
2. Add a non-save, UI-only variable in existing index, for example `var tutorialFreshRun=false;`. At the start of existing `startGame(fresh)`, set `tutorialFreshRun=!!fresh;`. Expose `tutorialFresh:tutorialFreshRun` on the returned `gameNavigationState()` object. This allows unknown continued runs to avoid automatically entering the coach. A run that previously started guidance resumes from its local preferences. Existing records use actual save events; new-run flags are never persisted as gameplay.
3. Keep existing `onGuideAction` callback, which routes gig/job to Gig Board, meme to home/computer, rest to home/bed, and phone to existing burner phone. Do not redirect parcel job to a plain map destination (the existing parcelRoute callback validates actual intermediate arrivals). Do not autoplay or replace any phone event.
4. Optional welcome reveal adjustment: label existing first-gig button “Guide me to first gig” and preserve “Explore myself” / existing dismiss action. No forced camera/UI lock after reveal. New coach will observe actual movement, including genuine route-assist movement.
5. Packaging: preserve all unrelated code and reuse the current navigation engine; run existing node/browser suites and new tutorial coach tests on exact staged package. The new browser fixture tests source with stylesheet injected so it does not edit shared HTML.

## Acceptance checklist

- New guest 375, 390 and desktop: first instruction visible without opening a modal; coach does not overlap HUD or map. On mobile touch joystick/tap, desktop keys/controller, actual movement is the progression gate; no energy/Cash costs. Camera-only motion must not advance. Fallback doesn't require WebGL movement.
- Hide and resume hints from map; reload continues correct lesson, no mandatory repeated first dialog or old save tutorial. Skip does not set a paid or story milestone.
- Real first route to board, actual accept (free), return computer/delivery through existing routes, correct meme submission once (wrong retry free), receipt and energy shown, rest and one real settlement, Day 2 simulated story. Existing choice retains ownership. Existing menu controls get contextual outline, not duplicate UI. No additional economic reward, action click, fake arrival or save mutation.
- Verify focus, touch targets, reduced motion and actual mobile hardware before claiming physical device performance. Use existing navigation regression for broader controller/collision. User still needs a real-device feel test.

## Comparative references

These sources describe features; all Yeti adaptations are original UX proposals:
- Roblox Creator Hub [onboarding techniques](https://create.roblox.com/docs/production/game-design/onboarding-techniques), [retention](https://create.roblox.com/docs/production/analytics/retention): contextual action-based feedback, persistent visual pointers, brief onboarding and fast first core loop; use 5 minutes as an observation target, not claimed performance.
- [Super Mario Odyssey](https://www.nintendo.com/au/games/nintendo-switch/super-mario-odyssey/): optional directional assistance.
- [Brawl Stars](https://supercell.com/brawlstars/en/blog/release-notes/optional-update-customizable-controls/): mobile controls configurable during training/settings.
- [Asphalt 9](https://www.gameloft.com/blog/players/asphalt-9-legends-in-one-minute): optional assisted route selection and alternative manual inputs.
- [Rocket League](https://www.rocketleague.com/news/season-7-changes-coming-to-custom-training?lang=en): repeatable selectable practice.
- [EA FC](https://help.ea.com/en/articles/ea-sports-fc/how-to-pass/): skill-by-skill practice before full matches.
- [The Last of Us Part II](https://www.playstation.com/en-us/games/the-last-of-us-part-ii/accessibility/): optional navigation assistance plus input, visual and audible accessibility alternatives.

## Movement behavior review

Source at df3f003: outdoor/indoor manual speed 5.4/2.4 world units per second; automatic 4.8/2.3. Manual acceleration and release response are 17/s and 42/s (analytic 90% acceleration about 0.135 s; release to 10% about 0.055 s). Collision steps max 1/30 s with bounded catch-up. Prior staging acceptance recorded 0.0872 world-unit release coast, bridge-only water crossing, and controller map/D-pad/B inputs in virtual browser. Current 375 guest emulation moved from (-8, 0) to (-7.174, -0.826), advancing the actual movement gate with zero energy or Cash expenditure. Earlier 375 capture also passed a 2.96-unit live movement gate. These are simulated steps, not physical-device input latency/FPS.

Remaining design checks (do not blindly retune existing speeds): consolidate compounded touch/engine deadzones (~19%) and analog/engine deadzones (~24.6%) only after a physical-controller and thumbstick feel test; controller polling currently ~90ms, which may feel laggy. Stable travel framing is implemented; room focus/entry intro still changes zoom, and explicit camera presets are not unrestricted free orbit/pinch. Add an optional route preview/confirmation and a clearly visible touch cancel where it improves navigation, while preserving instant click-to-move, manual cancel and Escape. Verify diagonal screen-relative consistency and target orientation during actual movement, not just camera yaw. Primary source examples: [Mario Kart controls](https://www.nintendo.com/jp/ichikara/aabpa/index_en.html), [Asphalt TouchDrive](https://www.gameloft.com/blog/players/asphalt-9-legends-in-one-minute), [Brawl Stars customizable controls](https://supercell.com/brawlstars/en/blog/release-notes/optional-update-customizable-controls/), [Zelda official guide](https://www.nintendo.com/jp/zelda/totk/guide/en/index.html), [TLOU Part II accessibility](https://www.playstation.com/en-us/games/the-last-of-us-part-ii/accessibility/).

The virtual-step browser fixture must update the live NPC module after room changes just as the real animation loop does; otherwise its room-specific seat reservation correctly rejects a stale outside-room state even when Home is private. The fixture accepts an ENTRY path for the exact integrated distribution and otherwise injects the scoped stylesheet into the isolated source. This is a test correction, not an economy or collision change.
