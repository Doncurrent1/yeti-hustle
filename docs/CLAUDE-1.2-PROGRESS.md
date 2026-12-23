# Muse 1.2 gameplay slice
Branch: muse/gameplay. Main untouched. No deployment.
Reviewed: Notion 1.2 handoff, implementation rules, rules.json, Core ZIP (text), Opening ZIP listed. Archive code was not run.
Implemented: save v2 with v1 backup + energy map 0/1/2/3 to 0/33/67/100, v2 bypass, staged atomic local write, 100% energy + phase thresholds, costs bank/shop 5, trade/hangout/upgrade/phone 10, gym 15, jobs 15-25, After Dark 20, day-1 Create a meme guaranteed, job receipts with duplicate-payment protection across reload, settlement stored before summary and re-entry shows stored rows without reapplying, weather persisted daily, final Cash copy fix.
Tests: node tests/gameplay.test.cjs; inline script node --check.
Conflicts/not yet: Codex owns final HUD/UI (bar here is functional placeholder), meme caption matching/gallery, desk/outdoor job routes, active-job accept/cancel, full phone special effects, badge transport/zkLogin config empty, Walrus not integrated, browser/device QA 68 cases untested.
