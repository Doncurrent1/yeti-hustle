# Yeti Hustle: private Walrus Testnet recovery candidate (2026-12-28)

Base: public V16.2 release 90aafdbad7b8850ef12483257e398545eecb92b0. Branch: codex/walrus-testnet-recovery. No public release, Mainnet spend, wallet connection, or analytics collection.

## Verified
- Official Testnet publisher accepted a single Quilt containing two independently AES-256-GCM-encrypted synthetic season snapshots, one active and one completed. Both were fetched by individual patch IDs, authenticated and decoded exactly. No player data, encryption keys, or recovery codes uploaded.
- Quilt ID: t45cT8u_AQoJA9ZoY8AoYuyh05F5mqZjimMVKYONubA
- Sui Testnet blob object ID returned by publisher: 0xd0d5c06fc4578be87ccbd882f5bd01c1017d5927fc94a92062040d4e0edabdd8
- Returned end epoch: 677 (53 epochs requested). Publisher response initially reported certifiedEpoch null; independent Sui Testnet GraphQL verified registered and certified epoch 624, end epoch 677, matching blob ID. Both patch reads matched exactly.
- Actual browser UI at 390x844 portrait through loopback encrypted queue server and independent desktop 1280x800 browser: synthetic Day 2, 9.23 Cash, 80 Energy, one paid receipt, Glacier character and name restored, continue/reload worked. The original 375x812 private build hid the feature. The V16.3 candidate makes the optional panel available by default on secure HTTPS browsers. Browser emulation, WebGL-off fallback. No physical phone test.
- Direct browser-to-public publisher and aggregator passed with the cloud browser network proxy configured; local server transport also passed. 39 Node regression suites pass (including crypto, wrong key/tamper, mock multi-patch receipt and duplicate guard, completed run guard, normal save-store compatibility).

## Run locally (development only)
Rebuild with `sh scripts/build-dist.sh`. Run `PORT=8765 node scripts/walrus-preview-server.cjs`, open `http://127.0.0.1:8765/?walrusPreview=1&walrusBridge=1` on that computer. Guest > Settings > Walrus backup > Create encrypted backup. Save code privately. Restore from welcome screen, review recovered Day/Cash/Energy and explicitly confirm. Existing normal local autosave remains unchanged. Do not expose loopback server to the public; it is not authenticated and has no production abuse protection. Feature flag is intentionally off by default.

The client sends already encrypted bytes and random identifiers only. Queue batches up to 16 requests within roughly four seconds (local proof only); each patch retains its own client key. Recovery codes are generated on the browser after successful read/decrypt verification. Same run older revisions and completed-run rollback are rejected in the current browser. Guest save state is not authoritative or cheat-proof across devices. Restoring does not mint badges, award real tokens, or grant NFT ownership. Tutorial/device preferences and practice personal bests use separate local storage; not all are part of version-1 backup.

## Before release
- Muse review of full schema/migration, settlement and restore conflict handling, multi-tab safeguards and backup of additional per-run local metadata. Validate hostile/invalid saves deeply; these remain client-controlled.
- Real authenticated, rate-limited batching backend with immutable expiry groups, strict per-user/code authorization, quotas, idempotency, durable job queue/retries, observable metrics and privacy notice; no open Mainnet publisher. Testnet is temporary and cannot promise availability. Verify published browser CORS/real iPhone and provide local downloadable fallback before any public opt-in backup launch.
- Live analytics dashboard is separate work; no tracking/collector enabled. Mainnet only after cost approval, independent verification and production wallet funding. No extra spending or Mainnet deployment approved; only the optional Testnet beta is in release scope.
- Official docs: https://docs.wal.app/docs/http-api/quilt-http-apis ; https://docs.wal.app/docs/testnet-reference ; https://docs.wal.app/docs/data-security

## Dec 28 public Testnet beta candidate
Optional manual backup and private local file export/restore, never automatic upload. Public Testnet publisher pays test fees; no Yeti wallet has been created or funded, no private key in game. Service may reset, expire or be unavailable, not production storage. Own authenticated hosted publisher remains separate work.
