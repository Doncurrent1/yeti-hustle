# Yeti Hustle: zkLogin and Walrus setup

Status on Tue 2026-12-22: guest play is open. Google login and badge minting are
not live yet. No login, mint, or deploy is claimed without evidence.

## Google login on Sui Testnet

The game entry screen has Continue with Google as the primary button and
Play as Guest as the secondary button. Config lives in `ZK_CONFIG` in
`index.html`: `googleClientId`, `enokiApiKey`, `badgePackageId`,
`badgeRegistryId`, network `testnet`. While those values are empty, the Google
button explains the setup state and sends the player to guest play. Badge
previews are shown at Home. Badges are open-claim souvenirs, one per badge per
address, and never proof of skill.

Move package draft: `move/yeti_hustle_badges/`. It still needs Sui CLI
compile, testnet publish, Display creation, and one test claim. Protocol 143
publish charge applies on testnet too, so the publishing address needs more
than 1 testnet SUI before the first publish attempt. Set the gas budget above
the charge and dry-run first.

Deadline rule from Ikechukwu: if Google login plus one badge mint is not
working by the end of Dec 23, ship guest play with badge previews and say so
right away.

## Walrus mainnet playable link

Research checked Tue 2026-12-22. Storage for the roughly 1.1 MB bundle is
under one cent for 10 epochs. The real cost is a SuiNS name, because the
public wal.app portal serves named sites, for example
`https://yetihustle.wal.app`, not raw object ID subdomains.

Estimated approval needed before spending:

- About $12.30 maximum if a new 5+ character SuiNS name is registered for one
  year at 20 SUI, plus gas buffer and a few WAL.
- About $0.65 if Ikechukwu already owns a SuiNS name that can link to the site.
- Deployer wallet funding: 1 SUI plus 5 WAL. The SuiNS name can stay in his
  own wallet and link to the site object ID.
- WAL on mainnet must be bought or swapped. The testnet faucet route does not
  fund mainnet storage.

Deploy bundle is prepared in `dist/` with `index.html`,
`assets/three.min.js`, and `ws-resources.json`. Deploy command after funding
and approval:

```bash
site-builder --context=mainnet deploy --epochs 10 ./dist
```

Keep the updated `dist/ws-resources.json`. Later deploys update the same site
object, so the SuiNS link persists. Back up the deployer key outside the repo.
Losing it means the site can never be updated.

Fallback link: enable GitHub Pages for `Doncurrent1/yeti-hustle`, branch
`main`, root folder. Expected URL:
`https://doncurrent1.github.io/yeti-hustle/`. This is independent of Walrus
and updates on every push.

## Stadium gate

Stadium, betting, and training start only if every must-have works by the end
of Dec 25. New features stop at the end of Dec 26. QA freeze starts Dec 27.
Submit Tue Dec 29.

## Don Bot guardrails, Tue 2026-12-22

- Gym must help without stadium: workout gives Pumped moodlet, Mood lift, and
  +10% on the next gig. Implemented in Shop + Hangout.
- Betting must never leave the player below 0.40 Cash needed for that night.
- Google login checks first: proving service accepts the Google client ID on
  testnet, a new player address can pay badge mint gas or the mint is
  sponsored, and any sponsor key stays out of public code.
- Settle the Walrus address early because Google login return addresses must
  be registered. Test login on the live address, not only locally.
- Core loop before polish: Burner Phone and trap, then Mood and Heat, then
  hop animation and NPC bubbles.
- Random start last. Skip it if it is late on Dec 25. Implemented early:
  Airdrop Baby 12.50 Cash, Rekt Baby 7.50 Cash with Pro in 2 gym sessions.
- Dec 27 to 28: QA, final deploy, and demo only.

## Mainnet, USDC gasless, Enoki, and t2000 check

Login itself has no fee on testnet or mainnet. A badge mint is a Move call
that writes an object, so Sui gasless USDC does not apply. Gasless stablecoin
transfers cover allowlisted `send_funds` transfers only, with no object
writes. Badge mint gas must be paid in SUI by the player or by a sponsor.

Enoki can handle salt, proof, and sponsored transactions on testnet and
mainnet. Sponsorship needs a private key on a backend, an allowlist of Move
targets, and budget caps. A static Walrus site cannot hold that key. Options:
small serverless sponsor endpoint, or player pays SUI gas. Sponsor key never
goes in public code.

t2000 does not solve badge mint gas and does not embed directly as the game
login. Its docs place sponsored gas for consumer apps with the host through
Enoki or zkLogin. Optional later leverage only: USDC rewards or payments,
agent identity, x402. No t2000 dependency before Dec 29.

What Ikechukwu must create or approve for live Google badges:

1. Google OAuth client, with the live game address registered as a return
   address. Settle Walrus or fallback address first.
2. Enoki app and keys, public key in game config, private key only on a
   backend sponsor endpoint.
3. Sponsor budget approval in USD, with Move target allowlist and caps.
4. Badge package publish funding. Testnet can use faucet SUI. Mainnet publish
   charge is about 1.03 SUI before gas, roughly $0.58 at SUI $0.558, plus
   sponsored mint gas per badge.

Recommendation: testnet Enoki sponsored mint first by Dec 23. Move badges to
mainnet only if the same flow works on the live address and sponsor budget is
approved. Guest play stays open either way.

## Store everything feasible on Walrus

Instruction Tue 2026-12-22: everything will be stored to Walrus as well.

Plan, subject to spend approval:

- Game site bundle on Walrus mainnet, 10 epochs first, roughly 140 days.
  Renew before expiry if judging or Season 2 needs it. Blob expiry is silent,
  so record epoch end and set a renewal check.
- Art and assets used by the game, badge metadata and badge images, demo and
  submission assets where feasible. Record blob IDs, object IDs, epochs, and
  fallback links in the repo and Notion.
- Player save snapshots only if quick, opt-in, and privacy-safe. Walrus blobs
  are public. Never store JWTs, salts, private keys, emails, or personal
  data. Local save remains the source for guest play. Judges are never blocked
  if a Walrus read fails.
- Cost before spend: site storage under one cent for 10 epochs at current
  size, plus SUI gas cents, plus SuiNS name about $11.16 if a new name is
  needed. Extra asset blobs are also cents at this scale. No unapproved spend.
