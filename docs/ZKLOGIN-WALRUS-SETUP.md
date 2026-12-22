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
