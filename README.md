# Yeti Hustle

A blocky Lofi lifestyle sim: survive 30 days in a little crypto town on Sui, where every money choice, and every scam, has consequences.

Built for the **CLAY Hackathon (Code Like a Yeti, Lofi x Sui)**, track: *Build a mini-game featuring Lofi*.

## Play

Guest mode first, no wallet needed. Optional Continue with Google (zkLogin) on Sui testnet for milestone badges is planned and never blocks guest play. Phone-playable in the browser with tap-to-move, virtual joystick and an interactive mini-map; desktop keyboard/mouse and standard controller support.

Public guest-mode preview: https://doncurrent1.github.io/yeti-hustle/
`staging` is the integration and release-testing branch. Guest 1.2 Living World is a playable feedback preview; wallet authentication, on-chain badge claims and Walrus hosting are not live.

## How it works

You play a 30-day season with 100% energy per day: morning 100-66, afternoon 65-31, night 30-0. Walk the isometric town and choose how to spend each day across five places:

- **Gig Board** - accept gigs for free; successful completion charges energy and pays once
- **Frosty Finance Bank** - save for overnight yield, lend, or borrow
- **Market** - trade simulated $LOFI as prices swing overnight, with a chart
- **Shop + Hangout** - buy outfits, hang out for reputation, gym training
- **Home** - upgrades and milestone badges

Cash, $LOFI trades and bank yields are in-game simulations, not real-money transactions. Rent and food come out every night. Cash, reputation and energy carry through the season to a graded final score and Survival Card.

Woven through the loop are **14 Burner Phone crypto life events** from Day 2: a fake airdrop, an unlimited approval request, USDC with no gas, a friend asking for a loan, a seed-phrase request from "support". Each event gives choices, consequences, and a short teaching line.

## Current 1.2 guest preview

- Guest-first alpine HUD, foreground Yeti visible in town, responsive desktop/mobile panels (`ui/alpine.js`, `ui/alpine.css`)
- Save v2 guest save with v1 backup and energy migration, duplicate-payment protection, job receipts, day settlement guard
- 100% energy with phase bands and action costs, daily weather, Moodlets + Mood, Heat meter
- Day 1 guaranteed Create a meme job, first phone event Day 2
- Canonical Concept C Yeti scale, context-aware camera, five destinations and room interiors; desktop and portrait layouts
- Interactive original procedural music, weather ambience and action cues; persisted Music, Ambience, SFX and Master Mute controls
- Art reference / character sheet: `docs/art-reference.html`

## Branches

- `main` - protected production branch
- `staging` - combined gameplay + design integration and testing
- `muse/gameplay` - gameplay, saves, economy, Sui/Walrus integration
- `codex/design` - visual design, UI/UX, environment, character presentation

## Roadmap

- zkLogin (Continue with Google) on Sui testnet for on-chain milestone badges; guest play always open
- Optional Mystic Yetis character unlock (read-only mainnet check)
- Hosting on Walrus mainnet
- New locations, expanded simulated markets and finance mechanics are future scope; no real-money trading, wagering or deposits in 1.2

## Tech

Browser game, Three.js low-poly isometric town, procedural assets for fast loading, save state in localStorage. The game never needs a wallet to play. On-chain badges and character unlocks are planned; current guest saves and badge previews are local.

Automated tests: `for f in tests/*.test.cjs; do node "$f" || exit 1; done`. Packaged runtime: `scripts/build-dist.sh` and `dist/CHECKSUMS.sha256`. See `docs/CAMERA-AUDIO-FIXES.md` and `docs/RELEASE-QA-1.2.md` for test evidence and remaining device/chain checks.

## Note on IP

Blocky, toy-like styling is inspired by the genre; the character and world are our own, with no Roblox assets. Lofi is featured under the hackathon track brief.

## Playtest slice

Active-job accept/complete/cancel, meme caption matching + gallery, desk routes, Burner Phone quiet no-message days, double-Sleep guard, SUI OG decided at finale choice (Reckless moodlet if Heat too high), Heat 5 locks Shady Gigs 1 day and cools to 3, Heat as 5 blue flames, Survival Card 1600x900, badge previews labelled earned/locked. See `PLAYTEST.md` for the 2-minute test.

## Living World playtest preview
- This build adds a local, single-player populated world: NPC routes, role-specific clothing/props, shop/market/bank attendants, café guests, gym and lounge activity. NPCs are simulated, not other players.
- Tap a visible attendant/terminal or use the existing contextual action buttons. Close enough to a nearby pedestrian, tap to greet for free. Free travel and existing economy remain unchanged.
- Gym offers strength and treadmill choices; both award the existing once-daily 15% energy workout/Pumped benefit only after the activity finishes. Cancel or reload before completion without charging. Weather effects are visual only, with the same persisted daily weather and energy-driven phases.
- Adaptive NPC quality reduces population/render work on slower devices; reduced motion suppresses large weather effects/decorative animation. Physical device FPS and subjective audio remain unverified.
- No new wallet, real-money trade, wagering, zkLogin, badge minting or Walrus deployment is included.
- Verify: all `tests/*.test.cjs`, `sh scripts/build-dist.sh`, and `tests/living-world-browser.py` / `tests/living-world-visual-browser.py` with a Chromium executable. Weather visual fixtures are not progression evidence.
- Indoor visitors now follow bounded furniture-safe itineraries: entries, browsing, queues, visual counter visits, seated café/lounge rotation and departure/return. These are NPC animations, not transactions. Low-end caps preserve core attendants and a visitor instead of a crowd.
- Physical seats/benches can be occupied or temporarily reserved. Players can sit and stand for free; the computer and bed now have actual seated/lie-down poses. Bed cancellation does not settle a day. Existing job and sleep settlement logic remains authoritative.
- Tap physical furniture for the corresponding existing action; visual football display contains no betting or playable match. Indoor routing prefers clear NPC paths but never blocks essential free navigation on account of an NPC.

- Each new season reveals the actual saved starting roll: Airdrop Baby (12.50 Cash) or Rekt Baby (7.50 Cash, Pro after two workouts instead of three). Both start at 100% energy. Resuming never rerolls the start.
- Contextual mirror close-ups offer free outfit try-on; only explicit purchases change the wallet/wardrobe. Activity cameras keep the actual model scale fixed.
- Terrain-aware movement uses approved bridge crossings, water and large-obstacle blocking, destination routes, manual override and a dismissible beginner guide. The final report distinguishes failure and survival after settlement; confirmed replay starts a fresh season.

### Master prop implementation
The private approved 1.2 archive (Master pp24–41 / art/04–21) was inspected as reference data; no source PDFs or reference plates are distributed. The outdoor prop module adds all 29 of its tracked decorative categories using seven instanced batches with deterministic spacing around existing roads, doors, seats, water, and buildings. Room prop module adds tier-specific/interior furniture, accessories and approved action surfaces in all seven room/home-tier variants. The existing functional doors, computer, bed, benches, seats, trading/bank desks, gym, lounge and games use real geometry and unchanged gameplay. Arched bridge walking follows deck height.
Decorative objects are not new mechanics: campfire, fishing gear, crate, chest, logs, signs and like objects do not introduce rewards, wagering or real financial activity. The seven furnished cutaway scenes include the traversable Retreat sleeping loft, boutique/café, gym and viewing/games areas. Visual geometry remains a stylised approximation of the illustrated references. Exact artistic likeness, complete vegetation atlas, dynamic lake freezing and unsupported stadium/real multiplayer are not claimed complete.
