# Yeti Radio: integration foundation

Base: staging 644cc4f2d6f1ca9d3fb952daa0329e5f0e22081d. Scope: new module, scoped stylesheet, mock-engine test, real browser DOM test and this handoff. No tracks, audio generation, streaming, external services, account, prices, energy, rewards, or save changes. No external source or protected music acquired. The default stations are intentionally empty.

## User experience

- Compact teal/amber panel with native accessible station picker, volume slider, mute, previous, explicit Play/Pause, Next, and status. Alpine Chill, Hustle FM and After Dark honestly show “Station tracks not yet available” until a reviewed asset manifest is supplied.
- My Music takes a deliberate local multi-file selection. Select only audio the player owns or has permission to play. The picker accepts common audio file extensions and audio MIME types, limited to 20 nonempty files under 100 MB each. File chooser does not start playback; native decoder still determines actual support.
- The browser holds only references to user-selected Files and lazily makes one object URL for the active track when Play is pressed. No upload, network fetch, localStorage, IndexedDB, cache, persistence, filename logging, credential handling or external service. Leaving My Music clears its queue. Closing/destroying the radio clears references and removes the input and object URL. Skip while already playing needs a click; end-of-track stops cleanly (no surprise auto-advance). Local files never enter the game save.
- An interrupted tab pauses; no implicit restart on resume, keypress, station selection or returning to the game. Rejected Play visibly errors and can retry the same track. Browser/native codec, iOS physical device, actual audio routing and full game integration remain unverified.

## Integration: owner of shared index/audio code

Load **ui/radio.css** and **js/yeti-radio.js** before using the module. Add both to the release copy/checksum manifest. Instantiate one mounted panel from the existing burner phone's optional Radio action. A physical set can invoke the **same** open function; never mount a second concurrent player. Respect the current locked phone choice/campaign event: do not replace pending choice, don't auto-open Radio, do not change event timer or save behavior. If a story event takes precedence, destroy radio before the existing event flow begins.

Example interface (actual shared hooks belong to primary implementer):

```js
// Use a new host inside the existing phone modal and existing modal focus system.
let radio = null, watchedContext = null, onAudioState = null;
function forgetRadio() {
  if (watchedContext && onAudioState) {
    watchedContext.removeEventListener('statechange', onAudioState);
  }
  watchedContext = onAudioState = null;
  radio = null;
}
function closeRadioBeforeModalLeaves() {
  radio?.destroy(); // idempotent: removes panel, listeners and audio references
  forgetRadio();
}
function openRadio(host) {
  if (radio) return; // only one player
  // Use existing guards: do not replace locked phone event or pending story.
  radio = YetiRadio.mount(host, {
    // Omit manifest entirely until legally cleared bundled assets are reviewed.
    connectMedia: (el) => {
      // Runs synchronously when the user presses Play; never while opening.
      YetiAudio.unlock();
      const context = YetiAudio.context();
      const graph = YetiAudio.graph();
      if (!context || !graph) throw Error('Music bus unavailable');
      const node = context.createMediaElementSource(el);
      node.connect(graph.musicIn);
      // No second destination: the existing Music bus owns output/master gain.
      if (!watchedContext) {
        watchedContext = context;
        onAudioState = () => {
          if (context.state !== 'running') radio?.engine.pause();
        };
        context.addEventListener('statechange', onAudioState);
      }
      return () => node.disconnect();
    },
    acquireMusicHold: () => YetiAudio.acquireRadioMusicHold(),
    onDestroy: forgetRadio, // includes pagehide/bfcache teardown
    onClose: () => { closeModal(); }
  });
  radio.setGlobalAudio(YetiAudio.getPrefs());
}
// Also call closeRadioBeforeModalLeaves from modal dismissal, Escape, game
// teardown, story takeover, route/room transitions that close the modal, etc.
// Call radio?.setGlobalAudio(YetiAudio.getPrefs()) after existing settings
// changes, including master mute. The AudioContext Music bus supplies the
// actual global music level once; radio volume adds a local multiplier.
```

**Required bus hook** (the above acquireRadioMusicHold does not exist yet at this baseline): add an independently tracked radio token/hold to the existing audio engine. On first acquisition, call existing stopMusic() synchronously to suspend prior game background music/official media. Return one idempotent release function that decrements only this radio hold and calls the existing lifecycle reconciliation. In reconcilePlayback(), skip background startMusic while the radio hold exists (retain existing master-muted and visibility checks); keep ambience/SFX/UI lifecycle unchanged. Never use the old stop/startOfficialTrack for radio selection; it caches selected URL before a potentially rejected Play. Do not change saved Music slider or master mute to suppress another layer. Do not apply an existing duck to the whole Music bus because that would duck the radio too. Do not synthesize or create any new music. If the integration cannot provide a connected Music bus plus this independent hold, don't expose Radio as a second active game-audio layer; use standalone testing only until coordinated.

The controller API also allows `radio.engine.pause()`, `getState()` and `destroy()` for coordination. Outside the game, createEngine without connectMedia gives a standalone native output and applies external music volume directly.

## Approved bundled track manifest format

Only supply a manifest with a documented owner-approved asset list. The module denies absolute URLs, protocols, query strings, traversal, or sources outside `assets/radio/`. All entries require explicit approval and a nonempty rights note; the code cannot itself verify copyright or licenses. Never fetch protected music as a workaround. There are **no** actual assets or example audio bytes included. A release must contain only genuinely cleared assets, source files and rights evidence.

```js
// Schema only (placeholder path does not exist, do not ship it).
const manifest = {
  approved: true,
  tracks: [{
    station: 'alpine', approved: true,
    src: 'assets/radio/approved-track.mp3',
    title: 'Approved track title', rights: 'Documented approval / license source'
  }]
};
```

Station IDs: alpine, hustle, after-dark. Local is always user-selected; manifest cannot fill that station.

## QA evidence and release boundary

- `node tests/radio.test.cjs`: PASSED fake-media engine tests: blank stations, strict manifest local-source validation, explicit Play, one hold, effective mute and volume, pause/resume, skip, end, errors visible/same-track retry, stale event/promise rejection, detach-before-revoke, release-on-close.
- `YETI_CHROMIUM_EXECUTABLE=... python tests/radio-browser.py`: PASSED actual Chromium UI with inert fake media (1280×800, 375×812, 390×844). Open controls, select station, choose mock File, explicit Play, mute, next, pause, close. No page errors or network requests; all button hit boxes at least 44 px; panel does not overflow horizontally; no audio content. Optional screenshots via YETI_RADIO_ARTIFACTS.
- Acceptance after shared integration: full phone story and event priority, one audible authorized media source, no simultaneous background track, master mute and Music slider respected, no unintended restart with tab/lock/interrupt, route/room/game exit and modal dismissal release, actual physical device and legitimate codec availability. No physical device/audio playback or integrated game pass claimed here. Keep this feature out of public main until separately verified and approved.
