# Yeti Hustle

A blocky Lofi lifestyle sim: survive 30 days in a little crypto town on Sui, where every money choice, and every scam, has consequences.

Built for the **CLAY Hackathon (Code Like a Yeti, Lofi x Sui)**, track: *Build a mini-game featuring Lofi*.

## Play

Guest mode first, no wallet needed. Optional Continue with Google (zkLogin) on Sui testnet for milestone badges is planned and never blocks guest play. Phone-playable in the browser with tap-to-move.

Current public build (main): https://doncurrent1.github.io/yeti-hustle/
Combined 1.2 build is on the `staging` branch for testing and is not deployed yet.

## How it works

You play a 30-day season with 100% energy per day: morning 100-66, afternoon 65-31, night 30-0. Walk the isometric town and choose how to spend each day across five places:

- **Gig Board** - take gigs for pay, at an energy cost
- **Frosty Finance Bank** - save for overnight yield, lend, or borrow
- **Market** - trade simulated $LOFI as prices swing overnight, with a chart
- **Shop + Hangout** - buy outfits, hang out for reputation, gym training
- **Home** - upgrades and milestone badges

Cash, $LOFI trades and bank yields are in-game simulations, not real-money transactions. Rent and food come out every night. Cash, reputation and energy carry through the season to a graded final score and Survival Card.

Woven through the loop are **14 Burner Phone crypto life events** from Day 2: a fake airdrop, an unlimited approval request, USDC with no gas, a friend asking for a loan, a seed-phrase request from "support". Each event gives choices, consequences, and a short teaching line.

## Current 1.2 staging build

- Guest-first alpine HUD, foreground Yeti visible in town, responsive desktop/mobile panels (`ui/alpine.js`, `ui/alpine.css`)
- Save v2 guest save with v1 backup and energy migration, duplicate-payment protection, job receipts, day settlement guard
- 100% energy with phase bands and action costs, daily weather, Moodlets + Mood, Heat meter
- Day 1 guaranteed Create a meme job, first phone event Day 2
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
- Stadium/betting is Season 2 scope; exterior only for now

## Tech

Browser game, Three.js low-poly isometric town, procedural assets for fast loading, save state in localStorage. Onchain layer is badges/character select only; the game itself never needs a wallet to play.

Tests: `node tests/gameplay.test.cjs`, `node --check ui/alpine.js`, `python tests/ui-alpine.py` (see `ui/README.md`).

## Note on IP

Blocky, toy-like styling is inspired by the genre; the character and world are our own, with no Roblox assets. Lofi is featured under the hackathon track brief.

## Playtest slice (staging)

Active-job accept/complete/cancel, meme caption matching + gallery, desk routes, Burner Phone quiet no-message days, double-Sleep guard, SUI OG decided at finale choice (Reckless moodlet if Heat too high), Heat 5 locks Shady Gigs 1 day and cools to 3, Heat as 5 blue flames, Survival Card 1600x900, badge previews labelled earned/locked. See `PLAYTEST.md` for the 2-minute test.
