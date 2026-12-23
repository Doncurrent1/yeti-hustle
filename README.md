# Yeti Hustle

A blocky Lofi lifestyle sim: survive 30 days in a little crypto town on Sui, where every money choice, and every scam, has consequences.

Built for the **CLAY Hackathon (Code Like a Yeti, Lofi x Sui)**, track: *Build a mini-game featuring Lofi*.

## Play

Guest mode first, no wallet needed. Optional Continue with Google (zkLogin) on Sui testnet for milestone badges is planned and never blocks guest play. Phone-playable in the browser with tap-to-move.

Public guest-mode preview: https://doncurrent1.github.io/yeti-hustle/
`staging` is the integration and release-testing branch. Guest 1.2 is a playable preview; wallet authentication, on-chain badge claims and Walrus hosting are not live.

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
