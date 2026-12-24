# Living World: contextual dialogue and object interaction integration

Codex P1 independent implementation, based on public 8b866a6. New modules only; no production economy/save logic, camera/audio ownership, or existing shared files modified. This is a source/module implementation, not proof that integrated runtime is complete.

## Files

- `js/yeti-context-dialogue.js`: role- and service-specific greeting/response options, existing panel handoff, no automatic transactions. Reuses actual modal/card, keyboard focus, Tab/arrow/Escape and Xbox A/B/D-pad handlers; per-role/day seller invitation cooldown. Genuine reading text with same modal (no reward).
- `js/yeti-world-interactions.js`: explicit semantic hit bounds and feasible approach lists on actual composed room geometry; rejects tagged seat/computer/terminal hit so existing interactions keep precedence. Existing route callback, same-room and physical-arrival checks, stale/cancelled/duplicate guards. Zero-cost cosmetic book, warm hearth, plants, café conversations and existing Hub floor transitions. Optional poses for free social / idle activities, single cached visual book and eye-group expression overrides for supported poses.
- `js/yeti-context-runtime.js`: small integration layer for existing game functions. Nearby contextual dock prompt only within proximity, no forced popup, ambient seller invitation once per approach/cooldown; direct raycast NPC and props, keyboard/controller interaction, pose lifecycle. No separate route engine or additional modal.
- `tests/context-interactions.test.cjs`: real Three room builders; all semantic approaches reachable under the current player room constraints; free dialogue routing whitelist, no unapproved actions, all arrival and cancellation guards.

## Required integration (main owner only)

1. Copy the three JS files (and tests/docs) from the isolated branch. Include them in the root `index.html` before the main inline script, in order dialogue, world-interactions, runtime. Add the same three paths to *both* file list and checksum list in `scripts/build-dist.sh`; regenerate dist. Keep existing CSS/HTML/modal styling.
2. Add `var worldContext=null;` alongside living state variables. Initialize after scene setup (or before navigation mount), when the existing DOM and callbacks are available:

```js
if(window.YetiContextRuntime)worldContext=YetiContextRuntime.create({
  THREE,card:$("modalCard"),scrim:$("modalScrim"),dock:$("homeDock"),
  getRoom:()=>activeRoom,getTier:()=>S.homeTier,getWorld:()=>yeti?.position,
  getLocal:()=>activeRoom&&yeti?roomLocal(yeti.position.x,yeti.position.z):null,
  isFree:roomFree,walk:roomWalk,
  unavailable:()=>!playing||S.over||doorTransitionActive||!!gymActivity||!!sleepActivity||!!phoneEventTimer,
  blocked:()=>!playing||S.over||modalOpen()||doorTransitionActive||!!gymActivity||!!sleepActivity||!!startRevealActive,
  day:()=>S.day,weather:()=>S.weather,actorGroups:()=>livingNPCs?.actorGroups?.()||[],
  greet:person=>livingNPCs?.greet?.(person,yeti),
  stopMovement:()=>{clearManual();cancelRoute();},
  face:world=>{if(world&&yeti)facing=Math.atan2(world[0]-yeti.position.x,world[1]-yeti.position.z);},
  toast,
  openModal:()=>{clearManual();$("modalScrim").classList.add("open");sfx("open");window.YetiAudio?.duck?.("modal",Infinity);},
  closeModal,
  openService:(room,section)=>{hideHomeDock();openPanel(room,true,section);},
  changeFloor:floor=>{sfx("stairs");enterRoom("hangout",floor);roomContext();}
});
```

Keep `unavailable` independent from the dialogue's own modal-open state so explicit service choice remains functional. The existing `blocked` controls new interactions. For a non-WebGL fallback, preserve ordinary lists and don't dereference a missing Yeti.

3. In `onGroundTap`, immediately after `var person=livingNPCs.interact(raycaster);if(person){`, insert `if(worldContext?.speak(person))return;`. Preserve existing fallback (including exterior Gig Board). Existing service terminals and chair/computer/bed ray hits remain unchanged. After existing seat and terminal checks, before outdoor bench/ground plane handling, add:
```js
if(activeRoom&&worldContext){
  var actual=raycaster.intersectObjects(activeRoom.children,true)[0];
  if(actual&&worldContext.propHit(actual))return;
}
```
Only nearest actual hit should be passed; do not blindly search behind floors or props.

4. `E` key and controller A outside a modal: before existing primary/door logic, `if(worldContext?.interactNearby())return;`. Preserve existing controls. In controller poll, before navigationUI branch, while contextual conversation/reading is open: clear movement and consume rising-edge gamepad A/B/D-pad selections:
```js
if(worldContext?.isOpen()){
  clearManual();
  gp.buttons.forEach((b,i)=>{if(b.pressed&&!padPrev[i])worldContext.handlePad(i);padPrev[i]=b.pressed;});
  return;
}
```
In existing Escape handler, before other modal handling, `if(worldContext?.isOpen()){worldContext.close();return;}`. Module captures focus-local Escape/Tab/arrows and leaves normal game controls unchanged.

5. Existing `cancelRoute()` and `leaveRoom()`: add `worldContext?.cancel();` to invalidate pending interaction requests, not after route assignment. Do not call cancellation while creating a new normal roomWalk. The existing route engine preserves no fake arrival.

6. In animation loop, before base pose writes, add `worldContext?.beforePose(yetiParts);`; after existing regular player pose updates and before gym/sleep updates, add:
```js
worldContext?.afterPose(yetiParts,dt,t,reducedMotion,moving,!!(gymActivity||sleepActivity||playerSeat||fittingMode));
worldContext?.updatePrompt(dt);
```
This is cosmetic and must not override actual gym, sleep, fitting, seated computer or movement. Reduced motion keeps static readable poses.

7. Existing service panels remain responsible for purchases, balances, Mood/Reputation, Gym and other cost gates. Café uses existing crew options (including cocoa for the crew), not an invented meal price. Reading, warming and viewing plants are cosmetic only; economic recovery/reward decisions are deferred. Existing dock and self-service terminal direct access remains functional, while staff clicks show an explicit conversation first.

## Acceptance

- On 375/390 portrait and desktop, guest approaches real visible counter/NPC; selectable natural greeting and advice; Back/Goodbye no state changes, bank or market service opens via explicit button. Actual transaction still uses pre-existing confirmation and costs; dialogue does not execute any purchase.
- Direct café click or near prompt, no forced modal or incidental purchase. Existing room context buttons still work.
- Contextual fireplace/bookshelf/plant/stairs: physically route to clear approach, require same room and <=.8 local units, actual existing floor transition for Hub. No teleport. Existing Retreat floor-height/stair lane, bed/computer remain unchanged; do not assert Hub staircase has continuous height-climb animation.
- Cancel route/leave with pending prop interaction; no late action or overlay. Xbox A/B/D-pad while dialogue open; keyboard Tab and Escape; focus returns where possible, portrait buttons remain usable. No energy, cash, Mood or reputation change for reading/greeting/warming/plant inspection.
- Retest currently used focused browser direct teller test: after NPC ray hit choose “View bank services” first, then use existing banking action. Self-service kiosk still goes directly to bank.
- New assets not included, no music/audio generated. Existing wardrobe, NPC palettes, roles, equipment pose work preserved; exact expression/wardrobe full art fidelity still pending; cached reading prop and eye-expression overrides are cosmetic only.
