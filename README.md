# Yeti Hustle

**A cozy, isometric crypto survival and lifestyle sim.** Make it through a 30-day season in Alpine Valley by completing gigs, making sensible money choices, avoiding suspicious offers, and managing your Yeti’s energy and wellbeing.

**Play:** https://doncurrent1.github.io/yeti-hustle/ — browser, guest-first, no wallet required. Built for the CLAY Hackathon (Lofi x Sui), as a milestone in a longer-term game.

## Living World V16.3 public playtest

- Start a season with your own named, customizable Yeti. Browse live Mystic collection metadata or search by exact collection number. Four verified featured looks load immediately, and a dated, lazy-sharded index covers all 5,555 serials; optional live refresh verifies the selected record. No NFT artwork or ownership check. Nori's optional, action-gated First Steps guide teaches movement, navigation, gigs, earnings, sleeping and the Day 2 phone choice.
- Explore the alpine town with tap/click-to-move, keyboard, joystick or supported gamepad. Follow terrain-aware routes over bridges and use the map to find destinations. Walk up to a door and tap the nearby building or its entry action; selecting the same location nearby takes the shortest safe approach. Manual and automatic walking are about 25% slower, with a wider clear road and forecourt for the Bank. Mobile controls default to the right for new preferences, with left/right position, normal/large joystick or directional pad, gentle cardinal assistance, and visible camera zoom buttons. A skippable Next Objective tracker offers directions without forcing quests; portrait guidance sits below the top HUD, above the movement and interaction controls.
- Accept digital gigs without spending energy; finish them successfully for a single receipt and fictional Cash. Create memes on your home computer; sell fish and crafted ornaments at Market or work a café shift.
- Meet residents in town, at the café, shops, bank and fishing shore. Children play on swings, customers browse and order, workers serve, bank and market visitors queue at three staffed counters on capable devices (adaptive density on slower devices), bank visitors use terminals, and conversations have contextual follow-ups. Café shifts use matching customer orders; fishing offers optional timing.
- Sit for meals, recover at the fireplace, train in the gym, change outfits, decorate your home, and watch or practice football in the stadium. A full-span glazed stadium roof covers the arena while retaining pitch visibility. A stadium ticket costs 0.25 in-game Cash; practice is free and no wagering is available.
- A 12-minute visual day moves through morning, afternoon, evening and night (3 active minutes each). The visual clock pauses when idle/backgrounded or blocked by menus. Only choosing to sleep performs nightly settlement. Energy remains a separate 0–100% resource; free walking continues at zero energy.
- Bank, market and financial decisions are simulated. Read-only Sui market/collection metadata, where available, is informational and does not initiate transactions or confer NFT ownership. All playable cosmetic meshes are original recreations; no NFT artwork is included.

## Survival and economy

Guest seasons start with 12.50 or 7.50 fictional Cash. Nightly rent and food cost 0.40 Cash. Cash, savings, debt, reputation, Heat, Mood and energy determine outcomes. A player with zero energy can return home and sleep; zero energy is not bankruptcy. Final settlement occurs at Day 30, never Day 31. Local guest saves and receipts persist on the same browser/origin.

The playtest includes daily-capped side activities: fishing costs 10% energy and sells for 0.35 Cash; crafting costs 15% and sells for 0.50; a café shift costs 15% and earns 0.45. One free fireplace break restores up to 8% energy and +2 Mood, or a 0.15 Cash meal restores up to 12% and +3 Mood; only one shared recovery per day. Original gig, debt and settlement rules remain in place. Values are fictional and subject to playtest balancing.

## Web3 and roadmap

Guest badges and Survival Card are local. Guest players can optionally create an encrypted Walrus Testnet recovery code in Settings and restore it at the welcome screen. The existing public Testnet publisher sponsors test storage; no wallet or payment is required. Backups are experimental, expire or may disappear if Testnet resets, and are not a substitute for a private local backup file. No keys are sent to the publisher. Wallet connection, zkLogin, live on-chain badge minting and Mainnet storage remain deferred to V2. No real-money trades, deposits, payments, wagering or token rewards. All NPCs are simulated rather than multiplayer participants.

Future work includes deeper resident relationships, additional lifestyle activities, better progression, new districts, and physical-device performance tuning. No private design PDFs or source reference sheets are bundled.

## Playtest analytics

The game uses approximate aggregate visit and game-launch counters without individual IDs, cookies, or save content. Disable them at the welcome screen or Settings; browser DNT/GPC preferences are honored. Separately, players may opt in to share coarse browser/device type, sessions, active playtime and gameplay milestones. No name, wallet address, balance, save contents, receipt or recovery code is sent. Consent is off initially and can be withdrawn. The private dashboard separates approximate aggregate volumes from consenting browser measurements; neither is a unique-person or historical player total. See [analytics notes](services/analytics/README.md) for limits, retention and verification.

## Run and verify

Static Three.js browser application; serve the repository root with any local HTTP server. The source files in the root and packaged `dist/` are synchronized by `sh scripts/build-dist.sh`. Verify the packaged files with `cd dist && sha256sum -c CHECKSUMS.sha256`.

See [PLAYTEST.md](PLAYTEST.md) for a quick verification route, [release notes](docs/LIVING-WORLD-V16-RELEASE.md) for evidence and limitations, and [audio credits](AUDIO-CREDITS.md) for existing original project audio. Local imported music stays with the player; no third-party music is distributed. `staging` is the integration branch; `main` serves the public preview.
