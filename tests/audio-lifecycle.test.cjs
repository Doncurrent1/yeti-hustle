const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '../js/yeti-audio.js'), 'utf8');
const counts = { contexts: 0, starts: 0, loops: 0, resumes: 0, suspends: 0, stops: 0 };
const storage = { 'yeti-display': JSON.stringify({ motion: true, camera: 0.72 }) };
const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; }, setValueAtTime(v) { this.value = v; }, exponentialRampToValueAtTime(v) { this.value = v; } });
function node() {
  return {
    gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(),
    attack: param(), release: param(), pan: param(), playbackRate: param(),
    connect() {}, disconnect() {},
    start() { counts.starts++; if (this.loop) counts.loops++; }, stop() { counts.stops++; },
    getByteTimeDomainData(arr) { arr.fill(128); },
  };
}
let timer = 0;
const intervals = new Map();
const listeners = {};
const doc = { hidden: false, addEventListener(name, fn) { listeners[name] = fn; } };
const ctx = {
  Math, Date, Promise, Uint8Array, Float32Array, Number,
  setTimeout: () => ++timer, clearTimeout() {},
  setInterval(fn) { const id = ++timer; intervals.set(id, fn); return id; }, clearInterval(id) { intervals.delete(id); },
  document: doc, navigator: { userAgent: 'iPhone' }, innerWidth: 390,
  localStorage: { getItem: k => storage[k] || null, setItem(k, v) { storage[k] = v; } },
  AudioContext: class {
    constructor() { counts.contexts++; this.state = 'suspended'; this.currentTime = 1; this.sampleRate = 8000; this.destination = {}; }
    createGain() { return node(); } createDynamicsCompressor() { return node(); } createAnalyser() { return node(); }
    createBiquadFilter() { return node(); } createBuffer(c,n) { return { getChannelData: () => new Float32Array(n) }; }
    createBufferSource() { return node(); } createOscillator() { return node(); } createStereoPanner() { return node(); }
    resume() { counts.resumes++; this.state = 'running'; return Promise.resolve(); }
    suspend() { counts.suspends++; this.state = 'suspended'; return Promise.resolve(); }
  },
};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(source, ctx);
const audio = ctx.YetiAudio;
const flush = () => new Promise(resolve => setImmediate(resolve));
const world = { playing: true, weather: 'Rain', phase: 'morning', indoors: false };
(async () => {
  audio.setWorld(world);
  audio.setMuted(false, false);
  assert.equal(counts.contexts, 0, 'no eager AudioContext before first gesture');
  listeners.pointerdown(); listeners.touchend(); audio.unlock();
  await flush();
  assert.equal(counts.contexts, 1);
  assert.equal(audio.lifecycle().unlocks, 1);
  assert.equal(audio.log().filter(x => x.name === 'unlock').length, 1);
  assert.equal(counts.loops, 4, 'one rain + morning ambience allocation');
  assert.equal(intervals.size, 1, 'one music scheduler');
  const before = counts.loops;
  for (let i = 0; i < 20; i++) {
    audio.setMuted(false, false); audio.setWorld(world); audio.ensureAudio(); audio.unlock();
  }
  assert.equal(counts.loops, before, 'unchanged HUD and gesture sync allocate no loops');
  audio.duck('settlement', Infinity);
  const expectedDuck = audio.dbToGain(-6);
  assert.equal(audio.graph().ambience.duck.gain.value, expectedDuck);
  audio.setIndoors(true);
  assert.equal(counts.loops, before + 1, 'only room layer starts, wind and air continue');
  assert.equal(audio.graph().ambience.duck.gain.value, expectedDuck, 'room attenuation leaves active duck alone');
  assert.equal(audio.graph().ambEnvironment.gain.value, audio.dbToGain(-9));
  audio.setMuted(false, false);
  audio.setWorld({ weather: 'Snow', phase: 'night', indoors: true, playing: true });
  assert.equal(counts.loops, before + 1, 'indoor weather/phase change not audible, no loop restart');
  audio.unduck('settlement');
  assert.equal(audio.graph().ambience.duck.gain.value, 1);
  audio.setIndoors(false);
  assert.equal(counts.loops, before + 3, 'only snow/night layers start');
  assert.equal(audio.graph().ambEnvironment.gain.value, 1);
  audio.setMuted(true);
  assert.equal(audio.lifecycle().activeLoops.length, 0);
  assert.equal(intervals.size, 0);
  audio.setBus('music', 22);
  const saved = JSON.parse(storage['yeti-display']);
  assert.equal(saved.muted, true, 'volume edit preserves persisted master mute');
  assert.equal(saved.music, 22);
  assert.equal(saved.motion, true);
  assert.equal(saved.camera, 0.72);
  assert.equal(audio.getPrefs().muted, true);
  audio.setMuted(false);
  const resumed = counts.loops;
  assert.equal(intervals.size, 1);
  doc.hidden = true; listeners.visibilitychange(); await flush();
  assert.equal(audio.context().state, 'suspended');
  audio.ensureAudio(); assert.equal(audio.context().state, 'suspended', 'hidden loop cannot resume context');
  doc.hidden = false; listeners.visibilitychange(); await flush();
  assert.equal(audio.context().state, 'running');
  assert.equal(counts.loops, resumed, 'visibility resume retains existing layers');
  // Explicit radio ownership suppresses existing BGM independently; music
  // settings and ambience remain identical. No audio bytes in this fake graph.
  audio.duck('modal',Infinity);
  const beforePrefs=JSON.stringify(audio.getPrefs()),beforeAmb=audio.lifecycle().activeLoops.slice();
  const releaseRadio=audio.acquireRadioMusicHold(),releaseSecond=audio.acquireRadioMusicHold();
  assert.equal(audio.lifecycle().radioMusicHolds,2);
  assert.equal(audio.lifecycle().musicScheduled,false);
  assert.equal(audio.graph().music.duck.gain.value,1,'radio modal does not duck radio Music bus');
  assert.equal(audio.graph().ambience.duck.gain.value,audio.dbToGain(-4));
  for(let i=0;i<5;i++){audio.ensureAudio();audio.unlock();audio.setWorld({playing:true});}
  assert.equal(audio.lifecycle().musicScheduled,false);
  assert.deepEqual(audio.lifecycle().activeLoops,beforeAmb);
  assert.equal(JSON.stringify(audio.getPrefs()),beforePrefs);
  releaseRadio();releaseRadio();assert.equal(audio.lifecycle().radioMusicHolds,1);
  assert.equal(audio.lifecycle().musicScheduled,false);
  releaseSecond();assert.equal(audio.lifecycle().radioMusicHolds,0);
  assert.equal(audio.lifecycle().musicScheduled,true);
  assert.equal(audio.graph().music.duck.gain.value,audio.dbToGain(-6),'normal modal duck restored');
  audio.unduck('modal');
  audio.setWorld({ playing: false });
  assert.equal(audio.lifecycle().activeLoops.length, 0);
  assert.equal(intervals.size, 0, 'leaving game stops the soundtrack');
  console.log('audio-lifecycle.test.cjs: all assertions passed');
})().catch(err => { console.error(err); process.exitCode = 1; });
