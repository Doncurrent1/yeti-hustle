const assert = require("assert");
const fs = require("fs");
const Cam = require("../js/yeti-camera.js");
const Audio = require("../js/yeti-audio.js");

// Frame-rate independent damping: same wall time, similar result at 30/60/120 Hz.
function simulate(hz) {
  let x = 0;
  const dt = 1 / hz;
  for (let t = 0; t < 0.5; t += dt) x = Cam.damp(x, 10, dt, 5);
  return x;
}
const a30 = simulate(30), a60 = simulate(60), a120 = simulate(120);
assert(Math.abs(a30 - a60) < 0.15, "30 vs 60 damping " + a30 + " " + a60);
assert(Math.abs(a60 - a120) < 0.08, "60 vs 120 damping " + a60 + " " + a120);
assert(Cam.expAlpha(1 / 60, 5) > 0 && Cam.expAlpha(1 / 60, 5) < 1);

// Deadzone holds idle camera still, then follows once Yeti leaves the ellipse.
const idle = Cam.applyDeadzone(0, 0, 0.2, 0.1);
assert.strictEqual(idle.inside, true);
assert.strictEqual(idle.x, 0);
const pulled = Cam.applyDeadzone(0, 0, 2.4, 0);
assert.strictEqual(pulled.inside, false);
assert(pulled.x > 1.4 && pulled.x < 2.4);

// Look-ahead is capped and scales with velocity.
const lead = Cam.lookAhead(6.4, 0);
assert(Math.abs(lead.x - 1.152) < 0.01);
const capped = Cam.lookAhead(20, 0);
assert(Math.abs(capped.x - Cam.LOOKAHEAD_CAP) < 1e-9);
const follow = Cam.updateFollow(Cam.createState(), {
  dt: 1 / 60, yetiX: 3, yetiZ: 0, camX: 0, camZ: 0,
  reducedMotion: true, indoors: false, viewH: 23, aspect: 1.6
});
assert.strictEqual(follow.leadX, 0, "reduced motion clears look-ahead");

// Portrait view height is taller so more of the town reads on a phone.
assert.strictEqual(Cam.viewHeight(1.6, 1), 23);
assert.strictEqual(Cam.viewHeight(0.46, 1), 31);
assert.strictEqual(Cam.viewHeight(1.1, 1), 21.5);
assert(Cam.viewHeight(0.46, 1.26) > 38);

// Soft world clamp keeps the frustum inside terrain plus snow margin.
const limits = Cam.frustumLimits(23, 1.6);
assert(limits.max < Cam.WORLD_BOUND + Cam.SNOW_MARGIN);
assert.strictEqual(Cam.softClampTarget(40, limits.min, limits.max), limits.max);

// Safe-rect framing and portrait chevrons.
const safe = Cam.safeRect({ width: 390, height: 844 }, { bottom: 96 }, { top: 700 });
const want = Cam.desiredYetiScreen(safe);
assert.strictEqual(want.x, 195);
assert(want.y > 96 && want.y < 700);
const on = Cam.chevronForDestination({ x: 200, y: 400 }, { width: 390, height: 844 }, safe);
assert.strictEqual(on.visible, false);
const off = Cam.chevronForDestination({ x: -40, y: 400 }, { width: 390, height: 844 }, safe);
assert.strictEqual(off.visible, true);
assert(off.x >= 26);

// Approach framing and door timing stay inside the 0.6 s budget.
const approach = Cam.approachBias({ x: -9.2, z: -1.0 }, { door: [-9.5, -1.1], r: 3 });
assert.strictEqual(approach.active, true);
assert(approach.zoom > 1 && approach.zoom <= 1.12);
assert(Cam.doorTiming(false).total < 0.6);
assert(Cam.doorTiming(true).fade <= 0.12);

// Audio prefs, buses, limiter, cue coverage and surface footsteps.
assert.strictEqual(Audio.DEFAULTS.music, 70);
assert.strictEqual(Audio.LIMITER.threshold, -3);
assert.strictEqual(Audio.LIMITER.ratio, 20);
assert(Math.abs(Audio.dbToGain(-6) - 0.501187) < 0.001);
assert.strictEqual(Audio.sliderToGain(50), 0.5);
assert.deepStrictEqual(Audio.deepestDuck([{ music: -4, ambience: -2 }, { music: -9, ambience: -6, lowpass: 1200 }]), { music: -9, ambience: -6, lowpass: 1200 });
assert.strictEqual(Audio.surfaceFromWorld(0, 0, { id: "home" }, "Snow", []), "wood");
assert.strictEqual(Audio.surfaceFromWorld(3, 4, null, "Snow", []), "stone");
assert.strictEqual(Audio.surfaceFromWorld(-12, 8, null, "Snow", []), "snow");
assert.strictEqual(Audio.surfaceFromWorld(-12, 8, null, "Rain", []), "slush");
assert.strictEqual(Audio.surfaceFromWorld(-12, 8, null, "Freezing", []), "ice");
assert.strictEqual(Audio.surfaceFromWorld(0, 0, null, "Snow", [{ x: 0, z: 0, angle: 0 }]), "wood");
["coin", "good", "bad", "pop", "badge", "sleep", "step"].forEach(function (name) {
  assert(Audio.CUE_ALIAS[name], "legacy cue alias " + name);
});
Audio.MUST_CUES.forEach(function (cue) {
  assert(Audio.recipes().includes(cue), "missing recipe " + cue);
});
assert(Audio.MUST_CUES.length >= 40);

const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
assert(html.includes('src="js/yeti-camera.js"'));
assert(html.includes('src="js/yeti-audio.js"'));
assert(html.includes("YetiCamera.updateFollow"));
assert(html.includes("destChevrons"));
assert(html.includes("doorFade"));
assert(html.includes('slider("Music","music")'));
assert(html.includes("prefers-reduced-motion"));
assert(html.includes("YETI_AUDIO_CONFIG") || fs.readFileSync(__dirname + "/../js/yeti-audio.js", "utf8").includes("YETI_AUDIO_CONFIG"));
assert(fs.existsSync(__dirname + "/../AUDIO-CREDITS.md"));
assert(!fs.readFileSync(__dirname + "/../AUDIO-CREDITS.md", "utf8").toLowerCase().includes("nozomi world track"));

console.log("camera-audio.test.cjs: all assertions passed");
