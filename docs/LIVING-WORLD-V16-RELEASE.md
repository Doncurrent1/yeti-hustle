# Living World V16 consolidated playtest

Owner authorized a single public release on 24 December 2026. December 29 is the team's internal target. This is not a completed release of V2 or a claim that every long-term feature exists.

- Integration baseline: `7747a837d2ad1e98390f19e5d7c66a2eb1ec15bb` (staging). Prior public rollback baseline: `8b866a6a2d87995e3f896b166b2dbfa784ae445f`.
- Verified living-world candidate: `6093e20e6a71cdd86e361e8b3d83c5cf93d2d711` (local, runtime-derived). Public release packages actual runtime, not private source reference sheets, development artifacts, or saved user data.
- Includes the V16 guest tutorial, frosted glass UI, active three-minute-per-phase visual clock, expanded town, football stadium, contextual dialogue, adaptive customers, fishing, and bounded side activities. Wallet integrations deferred.
- Before release: verify package checksums, old-save migration, desktop/mobile browser layout, positive and negative survival, side receipt idempotency and daily limits. Physical hardware tests and subjective audio are still separate from emulation.

## Verified candidate evidence

- 6093e20 actual browser-emulated 390×844 guest season completed without injected gameplay state: 7 paid gigs, 14 story choices, 30 settlements, final 17.07 Cash net worth, 1091 points, grade B, five badges and precisely one Survivor. Day 10/30 reload passed, no Day 31. Seeded early and final bankruptcy, asset-backed success, legacy v1 migration, final report lock/replay and duplicate receipt prevention passed. These are fallback UI survival tests, not device performance proof.
- 6093e20 real WebGL 375×812, 390×844 and 1280×800 entry, eight core tutorial dots, real touch joystick/desktop keyboard, bridge route to Bank, zero collision-invalid samples. Old public save continued at the same origin across all three widths: run, balance, savings, receipts, badges and settings unchanged; Day 2 settlement exactly once. No JavaScript errors.
- `e36c745` cafe and fishing activity source plus `4268e5f` visitor visuals, tested in integrated 390 and 1280 WebGL: binding real queued customer, wrong drink free retry, hold and prepare, serve once for +0.45/−15% E; actual customer collects, no duplicate payment. Optional fish timing miss has no charge, one successful catch costs 10% E (sale separately). Existing steady reel remains available. Physical tray, plate and steam rendered; reduced motion suppresses steam, not state transitions.
- Three-minute clock test verifies all four phase boundaries, migration of earlier elapsed time, blocked/background pause and next-day reset independently of the economy.
- `d089fa8` bank NPC source: adaptive staff, real bank visitor itineraries, readable cues, queue/terminal/seating/statement/departure; simulated 390 browser 8 arrivals and 6 departures; 1280 11/9; no blocked service approach, furniture collision or financial mutation. Activity animation ticks accelerated for testing, not real-device performance.

Physical iPhone/Android, controller hardware, sound mix, human onboarding time, and actual sustained FPS are not verified. Further balance review is useful based on public feedback.

Final consolidated runtime: 61 package checksums passed and 35/35 Node regression suites passed, including the expanded gym/visible geometry, Bank traffic and full route checks.
