# V16.1 – mobile controls and Mystic lookup

Owner authorized this additional public playtest patch on December 24, 2026. It is a focused usability fix on main baseline `153d7868ae22a6c46ddf29cd2e681effc083f564` (tree `30f9486aa99a039c6f05924e6a617a7c689c3e3f`); it does not change cash/energy/settlement, wallet scope, the day clock, art design or the underlying map.

## Changes

- Left/right mobile control placement; normal/large pad (112/128px when space permits), optional directional pad, subtle cardinal assistance, persisted preferences, visible 44px camera plus/minus controls using existing .72/1/1.26 framing. Current route cancels on manual movement, collision and free movement rules unchanged.
- Optional 52px Next Objective chip after Nori Skip, hide/show controls and guarded route actions in Map Journal. Explicitly identifies Gig Board, home computer, accepted gig, bed and other relevant actual objectives; no forced activity or second tutorial. Existing eight-step guide and replay stay unchanged.
- Four featured metadata snapshot records rendered immediately on explicit Mystic tab. Live browse is prefetched asynchronously, with familiar Previous/Next. Search `#1691`, `1691` or `Mystic Yeti #1691` from a compact indexed shard, then nonblocking live verification by exact object ID. Original looks and guest play remain available without remote metadata.
- A complete one-time type-filtered public Sui GraphQL snapshot (112 cursor pages, max 50 per page) yielded 5,555 unique serials and object IDs, zero rejected records, 207 issuer-named Frozen objects. Snapshot recorded at `2026-12-24T19:59:32.308Z`; shards contain only IDs, known public trait text and a Frozen-name flag, not owners, keys, artwork or user records. Each numbered shard is ~106KB uncompressed (~28KB gzip); lazy lookup loads only one shard, no new network load on title/Originals. Frozen items are clearly labelled; missing or unsupported traits use the original rig/metadata disclosure. #1691 was verified on-chain, including blue fur and purple face pads, now approximated on the existing rig. Headwear/mouth/eyes not supported remain metadata-only. No NFT ownership claim, wallet, cost or financial benefit.

## Verification

- Actual combined 375×812, 390×844, 360×640 and 1280×800 browser emulation: zoom levels, both handedness/dimension preferences, D-pad input, modal hide, existing keyboard input and route cancellations, no collision or cash/energy/day/receipt mutation.
- Actual combined 375/390/1280 browser: Nori Skip → visible objective, hide/show, resume guide with 8 dots, free job acceptance, real route Home and workstation, no reward until submission.
- Actual 375/390/1280 static indexed #1691 selection, instant featured, one shard request, guest profile/reload, zero JS errors with external network disabled. Actual live Sui query p1/next/previous and direct #1691 verification also passed. Final local suite includes all 5,555 shard entries and uniqueness.
- Physical-device controller feel, frame rate and network performance require further playtest feedback. This patch is not V2 wallet integration.

Primary protocol reference: https://docs.sui.io/develop/accessing-data/graphql/graphql-rpc
