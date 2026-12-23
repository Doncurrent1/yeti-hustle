# Yeti Hustle release blockers: Sui Testnet badges/auth + Walrus

Checked Wed 2026-12-23 (Africa/Lagos) on branch `muse/release-fix-1.2`
(base `adb7b47`, from `codex/design-takeover`). Read-only verification only:
nothing deployed, published, minted, or spent. No secrets in this file.
`index.html` / `ui/` were not edited (parent patch in progress).

## Verdict

Guest play is the only live entry. Google login, badge minting, and the
Walrus playable link are **not live** and cannot go live until the
credential/config items below are supplied. Per the locked deadline rule
(`docs/ZKLOGIN-WALRUS-SETUP.md`): if Google login + one badge mint is not
working by end of Dec 23, ship guest play with badge previews and say so.

## Evidence (what was actually verified)

- `ZK_CONFIG` in `index.html` (line ~345):
  `googleClientId: ""`, `enokiApiKey: ""`, `badgePackageId: ""`,
  `badgeRegistryId: ""`, `network: "testnet"`. All four values empty, so
  the Google button can only show the setup state and route to guest play.
- Move package `move/yeti_hustle_badges/`:
  - `Move.toml`: edition `2024.beta`, Sui framework dep pinned to
    `framework/testnet`, named address `yeti_hustle = "0x0"` (placeholder,
    unpublished).
  - `sources/badges.move`: module `yeti_hustle::badges`; `init` claims
    Publisher and shares a `Registry`; `claim_badge` is a public entry
    function, one claim per badge ID per address (`EAlreadyClaimed`),
    badge IDs 1-6 only (`EUnknownBadge` otherwise), emits `BadgeClaimed`;
    `create_display` (entry) builds Display via `display_registry` and
    shares it. Badges are labelled souvenirs, not proof of skill.
  - Gaps vs the game: the game defines 12 badge IDs in `BADGES`
    (firstSave, scamDodger, gigWorker, diamond, social, fashion, lender,
    rich, iceCold, afterDark, suiOg, survivor) but Move only knows IDs
    1-6, and no ID mapping exists in config. `image_url` in Move points at
    the site root (`https://doncurrent1.github.io/yeti-hustle/`), not a
    badge image. Both need a decision before publish, or publish as-is
    with only 6 claimable badges and root image URL.
- `docs/WALRUS-MANIFEST.md`: every row still `pending` / `pending
  approval`. No blob ID, object ID, or expiry recorded. No `dist/`
  directory exists in this worktree yet.
- Tooling: `~/workspace/yeti-hustle-tools/` contains only the `suiup`
  installer binary. `sui`, `suiup`, and `walrus`/`site-builder` are not on
  PATH. The Sui CLI is therefore **not installed/usable yet**, and Move
  compile is unverified (the `display_registry` API surface in
  `badges.move` is exactly the kind of thing compile must confirm).
- Current static bundle inputs (from `index.html` references):
  `index.html`, `assets/three.min.js`,
  `assets/design/concept-c-approved-entry.webp` (title art). The setup
  doc's older bundle list (`index.html`, `assets/three.min.js`,
  `ws-resources.json`) predates the Concept C title art and any `ui/`
  references the parent patch adds, so the bundle file list must be
  re-derived from the final `index.html` after the parent patch lands.

## Not done in this pass (needs explicit go-ahead)

An execution-risk check flagged this worktree's content, so the following
were **not** run and need Ikechukwu's plain approval before anyone runs
them in this worktree:

1. Installing/running the Sui CLI via `suiup` and compiling the Move
   package (`sui move build` in `move/yeti_hustle_badges/`, no publish,
   no spend).
2. Assembling the local Walrus bundle in `dist/` (copying the files
   listed above plus a fresh `ws-resources.json` placeholder) and
   generating its SHA-256 checksum manifest, e.g.
   `cd dist && sha256sum index.html assets/three.min.js assets/design/concept-c-approved-entry.webp > CHECKSUMS.sha256`
   (extend the file list to match final references; keep
   `ws-resources.json` out of the checksum list or regenerate after
   deploy, since site-builder rewrites it).

Until then: no compile result, no bundle, no checksums exist. Do not
claim otherwise.

## Blockers, in dependency order

### 1. Final live address (decide first)
Google OAuth origins, Enoki allowed origins, and Move `image_url` /
`project_url` all depend on it.
- Fallback (already the documented route): GitHub Pages,
  `https://doncurrent1.github.io/yeti-hustle/`.
- Walrus: `https://<name>.wal.app` once a SuiNS name is linked (item 6).
- Register **both** origins in Google/Enoki if both will serve the game,
  and test login on the live address, not only locally.

### 2. Google OAuth client (Ikechukwu action)
- Accept the updated Google Cloud terms first (known blocker from
  Dec 22; nothing was accepted and Enoki was not signed in).
- Create an OAuth 2.0 **Web application** client.
- Authorized JavaScript origins + redirect URIs: the exact live
  address(es) from item 1.
- Deliverable: the client ID (public value) into
  `ZK_CONFIG.googleClientId`. The client secret is never used by this
  static game and must not enter the repo.

### 3. Enoki app + keys (Ikechukwu action)
- Create an Enoki app for **testnet**, with the Google client ID from
  item 2 and the live origins from item 1 allowlisted.
- Public key goes into `ZK_CONFIG.enokiApiKey`.
- Private key stays **only** on a backend sponsor endpoint; a static
  Walrus/GitHub Pages site cannot hold it. Never in public code/repo.
- If sponsored mints are wanted: sponsor allowlist must include the
  Move target `<badgePackageId>::badges::claim_badge`, with a budget cap
  approved in USD. Otherwise each player pays their own testnet SUI gas
  (faucet-funded), which is the simpler Dec 23 path.
- Open verification: filling `ZK_CONFIG` alone may not be sufficient.
  After the parent patch, confirm the `googleBtn` handler actually
  implements the Enoki zkLogin flow (salt/proof/address derivation) and
  a `claim_badge` transaction builder, not just the empty-config setup
  message. If it is a stub, that implementation is itself a blocker.

### 4. Badge package publish on testnet (needs items: Sui CLI + faucet SUI)
- Install Sui CLI (via `suiup`, item "Not done" #1), create/import a
  **testnet** deployer address. Back the key up outside the repo.
- Fund it with **more than 1 testnet SUI** from the faucet: the
  protocol-143 publish charge applies on testnet too
  (`docs/ZKLOGIN-WALRUS-SETUP.md`). Set gas budget above the charge and
  dry-run first. Testnet SUI has no USD cost.
- Decide the 12-vs-6 badge ID mapping and the badge `image_url` before
  publishing (see Evidence); republishing later changes the package ID.
- Publish `move/yeti_hustle_badges/`, then record from the publish
  output: **package ID** -> `ZK_CONFIG.badgePackageId`, **shared
  Registry object ID** -> `ZK_CONFIG.badgeRegistryId`, Publisher object
  ID (keep for Display/upgrade), and the publish tx digest.
- Call `create_display` with the Publisher + DisplayRegistry, then make
  **one test claim** of `claim_badge` from a fresh address and confirm:
  Badge object received, `BadgeClaimed` event emitted, and a second
  claim of the same badge ID aborts with `EAlreadyClaimed`.
- Only after that test claim: fill `ZK_CONFIG`, redeploy the static
  site, and test Google login + one mint end-to-end on the live address.

### 5. Walrus bundle (local, no spend)
- After the parent `index.html`/`ui` patch lands, assemble `dist/` from
  the final referenced files (at minimum `index.html`,
  `assets/three.min.js`, `assets/design/concept-c-approved-entry.webp`,
  plus `ui/alpine.js` / `ui/alpine.css` if the final page references
  them) and a `ws-resources.json`.
- Generate `dist/CHECKSUMS.sha256` (see "Not done" #2) and sanity-check
  the bundle by serving `dist/` locally: guest play loads, title art
  and Three.js resolve, no 404s.
- Storage estimate from Dec 22 research: roughly 1.1 MB bundle, under
  $0.01 for 10 epochs. Re-price at deploy time; do not treat as a quote.

### 6. Walrus mainnet deploy + SuiNS (spend approval required)
- Install Walrus `site-builder`; create a mainnet deployer wallet and
  back its key up outside the repo (losing it means the site can never
  be updated).
- Funding per Dec 22 estimates (re-quote before spending): 1 SUI + 5 WAL
  in the deployer wallet; WAL must be bought/swapped on mainnet (no
  faucet route). Total approval: **about $12.30 maximum** if a new
  5+ character SuiNS name is registered for one year (20 SUI) plus gas
  buffer and WAL; **about $0.65** if an existing SuiNS name can link to
  the site. Ikechukwu must approve the name and the spend first.
- Deploy (only after approval + funding):
  `site-builder --context=mainnet deploy --epochs 10 ./dist`
- Keep the updated `dist/ws-resources.json` (later deploys update the
  same site object, so the SuiNS link persists). Record blob ID, site
  object ID, epochs, and expiry/renewal check in
  `docs/WALRUS-MANIFEST.md`; blob expiry is silent.
- Link the SuiNS name to the site object (name can stay in
  Ikechukwu's own wallet), confirm `https://<name>.wal.app` serves the
  game, then add that origin to Google OAuth + Enoki (items 2-3) and
  re-test login there.
- Never put JWTs, salts, private keys, emails, or personal data in any
  Walrus blob; blobs are public.

## What "ready" looks like

- [ ] Live address(es) settled; origins registered in Google + Enoki.
- [ ] `googleClientId` + Enoki public key in `ZK_CONFIG`; private key
      only on a sponsor backend (or player-pays-gas chosen).
- [ ] Move package compiled clean, published on testnet, Display
      created, one test claim + duplicate-claim abort verified.
- [ ] `badgePackageId` + `badgeRegistryId` in `ZK_CONFIG`; Google login
      + one mint verified on the live address.
- [ ] `dist/` bundle assembled from final files with
      `CHECKSUMS.sha256`, local serve check passed.
- [ ] Walrus deploy approved/funded/deployed, SuiNS linked,
      `WALRUS-MANIFEST.md` filled with IDs + expiry check.
- [ ] If any box is unchecked at end of Dec 23: ship guest play with
      badge previews and state plainly that Google/badges/Walrus are
      not live yet.
