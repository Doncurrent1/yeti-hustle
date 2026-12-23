# Yeti Hustle 1.2 release-fix QA

Base: codex/design-takeover adb7b473. Branch: muse/release-fix-1.2.
Main untouched. No deployment, spend, secrets, or force push.

## Fixed (68-case audit failures)

- #21 Survivor: only awarded when solvent (net worth > 0.02 and wallet >= 0)
  after Day 30 settlement; bankrupt finish shows Bankrupt on Day 30, no badge.
- #22 follow-on: persisted Day 30 settlement resumes final report on reload
  (startGame), without recharging or re-awarding.
- #67 settlement pending: summary modal locked (Escape cannot dismiss);
  applyJobPayment, completeGig and spendEnergy all block paid actions while
  pendingNextDay/finalPending, preventing double rewards.
- #29/#30 follow-on: phone story not consumed on open; modal locked until a
  choice is made; usedEvents recorded only on choice.
- #18/#54 Day 28 trading freeze: buy/sell buttons disabled and callbacks
  guard tradingFrozen(S) in logic.
- #57/#64 SUI OG: Day 29 glory sets ogPending only; awarded on Day 30
  entrance if pre-cooling Heat <= 2, otherwise missed toast.
- #6 WebGL: guest fallback with location-list navigation, stub scene,
  panels/save/energy/gigs preserved; banner clear of nav.
- #60 parcel: three-stop delivery (Home porch, Bank steps, Lifestyle Hub
  door), no pay until stop 3, then once-only receipt.
- #12/#13/#62 meme gallery: rare frame at 3, Moon Rider at 5, Meme Lord
  title at 10 (title only, excluded from 12 scored badges), frames stored.
- #4 controller: gamepad poll, stick/dpad move, A interact/confirm,
  B close (respecting locks), X phone, Y end day.

## Evidence

- Node: gameplay, playtest-slice, design-models, release-fix suites pass.
  release-fix covers settlement block, once-only pay, solvent gate, freeze
  UI+logic, SUI OG deferral, phone lock, final resume, WebGL fallback,
  parcel, meme milestones, controller, 14 phone stories, 29+ choices,
  12 badges, energy phases, single alpine loader.
- Browser (headless Chromium, SwiftShader): seeded harness 15/15 PASS
  (guest, parcel no instant pay + stop 1, phone Escape blocked/not consumed,
  choice consumes, freeze disabled+logic, settlement blocks pay, SUI OG
  deferred then awarded Day 30, bankrupt no Survivor, summary locked,
  Escape blocked, final persisted, game over).
- Full season harness: PASS 30 days, 14/14 phone stories, Survivor solvent,
  zero-energy sleep on day 1, wallet 21.75 Cash at end (seeded 30 Cash).
- Screenshots: desktop entry/gameplay, mobile gameplay, mobile no-WebGL
  fallback captured in release QA folder.
- dist/ Walrus-ready bundle assembled locally with CHECKSUMS.sha256
  (index, three.min.js, entry webp, alpine js/css, ws-resources.json).
  Not deployed; see RELEASE-BLOCKERS.md.

## Remaining / not reverified

- #25 zkLogin/testnet badge claim: blocked, ZK_CONFIG empty (Google OAuth
  client, Enoki app, badge package/registry IDs unavailable). Guest +
  previews only. Move package unpublished, compile unverified (no Sui CLI).
- #59 exact Home reference fidelity: visual acceptance still Codex/Ikechukwu.
- Physical-device touch/performance and real controller hardware untested.
- Hosted Walrus/SuiNS and rollback untested; no spend without approval.
- Cases 2, 26, 28, 58 not reverified on this exact commit beyond suites
  above; prior 50-pass evidence was seeded, not unseeded end-to-end.
