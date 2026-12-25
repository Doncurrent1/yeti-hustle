# V16.2 — Dec 25 owner playtest patch

- Manual approach to a physical entrance reveals an actionable Enter button. Selecting the nearby same destination uses a collision-checked final leg; a fully reached door enters without a detour. The existing delivery final proximity and Stadium admission remain authoritative. Every nearby entrance is retained by the screen declutter rule.
- Mobile portrait Nori and Next Objective move below the HUD, out of the lower controls. New touch preferences default right; saved explicit Left stays Left, with existing handedness, size, stick/D-pad and zoom settings.
- Three visibly staffed bank/market stations, queue floor marks and staggered visitors. Busy counters offer a line and free attendants open existing dialogue/service panels. Indoor budget is up to six NPCs at mobile width and seven desktop, with adaptive reductions on slower devices; no changes to currency, jobs or daily settlement.

## Verification

Integrated packaged 3D browser emulation, 375×812, 390×844 and 1280×800: all nine admissions (Home, Bank, Market), near-door route distances did not increase, no invalid terrain or Cash/Energy/day/receipt changes, no JavaScript exceptions. Portrait guidance and door prompt disjoint from HUD/map/joystick/locations. 390/1280 ergonomics passed default/right and saved Left preference, size/D-pad, zoom, input cancellation and free movement. Actual Bank and Market at both 390×844 and 1280×800: three staffed stations, busy queue/free-counter flows, real dialogue and service panels, no financial state mutation or page errors. All 38 Node regression suites and 77 packaged runtime checksums passed. Browser software 3D emulation only, not physical iPhone or controller hardware. No wallet integration.
