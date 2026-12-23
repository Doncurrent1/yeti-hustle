# 1.2 design implementation pass (review candidate, not release)

Branch derives from codex/design 56119975adaf9d453c40953e449eb3ffbb0df4ee, reconciled to the reviewed staging content snapshot 0eeed4d6e7ec2f567a21ecc99a5b8059fee36608. Staging has divergent ancestry, so no merge was fabricated. Muse gameplay ref inspected 76d62dfb8fbad84a73305bdac832475648641b8c.

The approved 1.2 archive was recovered and its exact SHA-256 independently matched the published handoff: ee5db5bfa5e4d34dbc933f5adcae34b4cf4bc16d262637633d8b366d54f87c1a. It includes 34 approved sheets, master and architecture PDFs, reference checks, rules, QA. Archive code not executed. Only an approved turnaround illustration crop is committed as an entry image. Actual in-game character, town and interiors are Three.js geometry.

Implemented this pass:
- Model: faceted tapered fur, layered mane, blue mask/paws, eyes, horns, orange scarf and clasp, rig parts and existing clothing slots. Removes legacy cube body and dollar eyes. Exact likeness, expressions for all conditions and full wardrobe not browser verified.
- Map: continuous expanded snow terrain with five targets arranged following master composition, paths, river, bridges, frozen lake, individual wooden/stone building geometry and three distinct sequential home models. Original standalone stadium remains disabled in candidate, consistent with 1.2.
- Live room cutaways for home and workstation, hub gym/viewing/games, reserve and market desks; existing action handlers retained. Room interaction still uses action panels, not all approved freely navigable interior interaction points.
- Guest-first entry, compact HUD/action panels, follow camera, keyboard movement and contextual E; display/sound/help/save export settings. Three-phase lighting and existing weather persistence preserved. No new wagering or real-value mechanics.
- First meme offered on day one; free accept, home computer opens matching dialog, wrong match retry free, pay and energy spent via existing receipt function; gallery metadata written before save. Other job routes, full authored story effects, mobile tuning, full 68-case QA, physical-device and authentication/badge/Walrus acceptance remain open.

Executed Node gameplay/receipt tests and Three.js model smoke test. Browser runtime blocked: packaged Chromium executable absent; Playwright Chromium download returned HTTP 403; local cloud UI could not connect to the test server. No rendered screenshot, side-by-side fidelity claim or playable-browser acceptance yet. Do not merge or deploy without visual and gameplay acceptance. Main untouched.
