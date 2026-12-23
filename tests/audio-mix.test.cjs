const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Audio = require('../js/yeti-audio.js');

// Approved controls remain user-facing gain trims, not compensation knobs.
assert.deepEqual(Audio.BUS_DB, { music: -14, ambience: -18, sfx: -8, ui: -10 });
assert.deepEqual(Audio.DEFAULTS, { music: 70, ambience: 60, sfx: 80, muted: false });
assert.equal(Audio.LIMITER.threshold, -3);
assert.equal(Audio.LIMITER.ratio, 20);
assert.equal(Audio.LIMITER.ceiling, -1);
for (const level of [...Object.values(Audio.AMBIENCE_SOURCE_GAIN), ...Object.values(Audio.MUSIC_SOURCE_GAIN)]) {
  assert(level > 0 && level <= Audio.SOURCE_MAX);
}
for (const cue of Audio.recipes()) for (const kind of ['tone', 'noise']) {
  for (const variation of [0.84, 1, 1.19]) for (const input of [0, 0.025, 0.08, 0.2, 1, 5]) {
    const actual = Audio.cueSourceGain(cue, kind, input, variation);
    assert(Number.isFinite(actual) && actual >= 0 && actual <= Audio.SOURCE_MAX, `${cue} ${kind}: ${actual}`);
  }
}
assert(Audio.cueSourceGain('cash', 'tone', .055, 1) > Audio.cueSourceGain('hover', 'tone', .025, 1));
assert(Audio.cueSourceGain('stepSnow', 'noise', .035, 1) > Audio.cueSourceGain('paper', 'noise', .035, 1));
const knee = Audio.dbToGain(-3), ceiling = Audio.dbToGain(-1);
assert.equal(Audio.ceilingSample(knee), knee);
assert.equal(Audio.ceilingSample(-.5), -.5);
for (let i = 0, prev = 0; i <= 1000; i++) {
  const sample = i / 100;
  const v = Audio.ceilingSample(sample);
  assert(v >= prev && v <= ceiling + 1e-12);
  assert(Math.abs(v + Audio.ceilingSample(-sample)) < 1e-12);
  prev = v;
}
const curve = Audio.makeCeilingCurve();
assert.equal(curve[Math.floor(curve.length / 2)], 0);
assert(Math.max(...curve.map(Math.abs)) <= ceiling + 1e-6);

// Drive each actual recipe and the music scheduler in an instrumented WebAudio
// mock. Inspect newly allocated GainNode values, not just the pure cap helper.
const source = fs.readFileSync(path.join(__dirname, '../js/yeti-audio.js'), 'utf8');
let gains = [], intervals = [], graphEdges = [];
function param() {
  return { history: [], _value: 0, get value() { return this._value; }, set value(v) { this._value = v; this.history.push(v); },
    setTargetAtTime(v) { this.value = v; }, setValueAtTime(v) { this.value = v; }, exponentialRampToValueAtTime(v) { this.value = v; } };
}
function node() {
  return { gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), pan: param(), playbackRate: param(),
    connect(to) { graphEdges.push([this, to]); }, disconnect() {}, start() {}, stop() {}, getByteTimeDomainData(a) { a.fill(128); } };
}
const ctx = {
  Math, Date, Number, Promise, Uint8Array, Float32Array,
  setTimeout() { return 0; }, clearTimeout() {}, setInterval(fn) { intervals.push(fn); return intervals.length; }, clearInterval() {},
  localStorage: { getItem() { return null; }, setItem() {} }, document: { hidden: false, addEventListener() {} }, navigator: { userAgent: 'Test' }, innerWidth: 390,
  AudioContext: class {
    constructor() { this.state = 'running'; this.currentTime = 1; this.sampleRate = 8000; this.destination = node(); }
    createGain() { const n = node(); gains.push(n.gain); return n; } createDynamicsCompressor() { return node(); } createWaveShaper() { return node(); } createAnalyser() { return node(); }
    createBiquadFilter() { return node(); } createBuffer(c,n) { return { getChannelData: () => new Float32Array(n) }; }
    createBufferSource() { return node(); } createOscillator() { return node(); } createStereoPanner() { return node(); }
    resume() { this.state = 'running'; return Promise.resolve(); }
  },
};
ctx.window = ctx;
vm.createContext(ctx); vm.runInContext(source, ctx);
const runtime = ctx.YetiAudio;
runtime.unlock();
const graph = runtime.graph();
assert.equal(graph.master.gain.value, 1, 'master remains unity when enabled');
assert(graph.ceiling && graphEdges.some(([a,b]) => a === graph.limiter && b === graph.ceiling), 'sample ceiling follows compressor');
for (const [key, expected] of [['music', -14], ['ambience', -18], ['sfx', -8]]) {
  assert(Math.abs(graph[key].gain.gain.value - Audio.dbToGain(expected) * Audio.sliderToGain(Audio.DEFAULTS[key])) < 1e-10);
}
gains = [];
runtime.setWorld({ playing: true, weather: 'Rain', phase: 'morning', indoors: false });
for (const gain of gains) for (const v of gain.history) assert(v >= 0 && v <= Audio.SOURCE_MAX);
assert(gains.some(gain => gain.history.some(v => v >= .7)), 'filtered ambient source reaches calibrated range');
assert.equal(intervals.length, 1);
gains = [];
for (let i = 0; i < 16; i++) { runtime.context().currentTime += .25; intervals[0](); }
assert(gains.some(gain => gain.history.some(v => v >= .3)), 'music scheduler produces calibrated bass/drum sources');
for (const gain of gains) for (const v of gain.history) assert(Number.isFinite(v) && v >= 0 && v <= Audio.SOURCE_MAX, `music source ${v}`);
gains = [];
for (const cue of Audio.recipes()) runtime.sfx(cue, { coins: 5 });
assert(gains.some(gain => gain.history.some(v => v >= .4)), 'reward and gameplay cue gains reach audible source range');
for (const gain of gains) for (const v of gain.history) assert(Number.isFinite(v) && v >= 0 && v <= Audio.SOURCE_MAX, `cue source ${v}`);
console.log('audio-mix.test.cjs: source gains, bus trims, compressor and post-limiter ceiling passed');
