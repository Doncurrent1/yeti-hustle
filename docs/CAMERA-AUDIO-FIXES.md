# Camera, audio and world-scale correction candidate

Isolated local candidate derived from PR #2 commit `b879179792e8c2668ec3070cbdf4096e7aac670f`. Main, staging, Cursor and Muse branches remain unchanged. This is not release or deployment approval.

The Scope is the seven fixes and architecture calibration from the approved 1.2 Notion handoff (Section I and Building Scale appendix). Runtime geometry remains Concept C and the five approved destinations. Gameplay/economy/save mechanics are not expanded. Character size is canonical world-space; camera determines projected size, not per-room scaling.

Audio uses one context, idempotent unlock, changed-only weather/phase/location layers and independent user/duck/environment gains. Phone opening triggers once and settlement cue derives from recorded net-worth change; stale scheduled ticks are canceled before continuing. Reduced motion and Master Mute are immediate and persistent. Destination markers are 48px safe-edge slots with icon/arrow and a real button target. Building and tree fades isolate material state; fade timings include both fade-in and fade-out and reject reentry. The exact approved entry art missing in PR #2 is restored from earlier approved design takeover.

Build and verify the portable runtime:

```
./scripts/build-dist.sh
(cd dist && sha256sum -c CHECKSUMS.sha256)
```

Regression: `for f in tests/*.test.cjs; do node "$f" || exit; done`. Browser acceptance fixture `tests/camera-audio-acceptance.py` uses the independently packaged entry; set `CHROMIUM` to a local real headless Chrome executable and pass `1280x800`, `390x844` or `360x640`. Set `VIDEO=1` if Playwright's FFmpeg is installed. Marker tests use a seeded corner coordinate followed by real pointer hits; route/room tests use actual navigation controls. The three repeated Market transition probes start at the door to isolate transition state. External network is blocked in the fixture, and no autoplay override is used. Videos show rendered gameplay, not device audio.

Physical iPhone Safari/Android Chrome, real controller hardware, actual listening/LUFS, full 30-day unseeded QA, hosted/Walrus/zkLogin and final user approval remain separate release checks.

## Contextual camera follow-up

The selected view remains the baseline. Outdoor travel pulls back 16% and indoor travel 13%, then smoothly restores the selected stationary view; nearby doors receive a small approach bias, while larger public interiors retain slightly wider framing than Home. Explicit Overview stays broad, and reduced motion disables automatic travel/approach/interaction zoom. All transitions use one absolute timing budget to avoid compounded delayed timeouts. The hero's world scale remains unchanged. `tests/contextual-zoom.test.cjs` covers bounded monotonic damping and presets; `tests/contextual-camera-browser.py` exercises actual pointer movement and room interaction with measured camera targets and timer durations.
