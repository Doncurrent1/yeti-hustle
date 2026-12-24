/* Yeti Hustle 1.2 interactive audio engine.
   Original procedural Web Audio only. No copyrighted reference audio. */
(function (root) {
  "use strict";

  var PREFS_KEY = "yeti-display";
  var DEFAULTS = { music: 70, ambience: 60, sfx: 80, muted: false };
  var LIMITER = { threshold: -3, ceiling: -1, knee: 0, ratio: 20, attack: 0.003, release: 0.12 };
  var BUS_DB = { music: -14, ambience: -18, sfx: -8, ui: -10 };
  var MUST_CUES = [
    "title", "unlock", "guest", "select", "open", "close", "confirm", "error", "slider",
    "stepSnow", "stepStone", "stepWood", "doorOpen", "doorClose", "indoorFilter",
    "wind", "rain", "snow", "freezing", "night",
    "computer", "type", "memeWrong", "memeSuccess", "sleep", "wake",
    "gigBoard", "gigAccept", "gigSuccess", "gigFail", "cash", "receipt", "badge",
    "bankDeposit", "bankWithdraw", "marketBuy", "marketSell", "tradeBlocked",
    "phone", "phoneOpen", "storyChoice", "storyGood", "storyBad",
    "lowEnergy", "endDay", "settleTick", "settleGain", "settleLoss", "seasonWin", "seasonLose"
  ];
  // Normalize the authored procedural sources, not the master or bus trims. Filtered
  // noise needs more source gain than a tonal oscillator; incidental UI sounds
  // stay quieter than confirmations, phone warnings, and reward stingers.
  var CUE_LEVELS = {
    subtle: { tone: 5, noise: 8 }, interaction: { tone: 8, noise: 13 },
    foot: { tone: 8, noise: 18 }, feedback: { tone: 9.5, noise: 16 },
    reward: { tone: 10.5, noise: 16 }
  };
  var CUE_GROUP = {
    hover: "subtle", slider: "subtle", proximity: "subtle", paper: "subtle", type: "subtle", snowPat: "subtle", settleTick: "subtle",
    stepSnow: "foot", stepStone: "foot", stepWood: "foot", stepSlush: "foot", stepIce: "foot", stairs: "foot",
    confirm: "feedback", error: "feedback", gigFail: "feedback", memeWrong: "feedback", tradeBlocked: "feedback", phone: "feedback", scamPing: "feedback", storyBad: "feedback", lowEnergy: "feedback", settleLoss: "feedback", seasonLose: "feedback",
    guest: "reward", cash: "reward", receipt: "reward", gigSuccess: "reward", memeSuccess: "reward", rareMeme: "reward", storyGood: "reward", badge: "reward", settleGain: "reward", seasonWin: "reward"
  };
  var AMBIENCE_SOURCE_GAIN = { wind: 0.82, air: 0.48, rain: 0.74, snow: 0.55, freezing: 0.78, morning: 0.42, night: 0.62, room: 0.42 };
  var MUSIC_SOURCE_GAIN = { kick: 0.72, snare: 0.58, hat: 0.24, keys: 0.21, bass: 0.54, motif: 0.16, texture: 0.14 };
  var SOURCE_MAX = 0.88;
  var activeCue = "";
  function cappedSourceGain(value) { return clamp(Number.isFinite(value) ? value : 0, 0, SOURCE_MAX); }
  function cueSourceGain(cue, kind, value, variation) {
    var levels = CUE_LEVELS[CUE_GROUP[cue] || "interaction"];
    return cappedSourceGain(value * levels[kind === "noise" ? "noise" : "tone"] * (variation == null ? 1 : variation));
  }
  // The compressor is retained at the approved trims. A post-compressor soft
  // sample ceiling is transparent below -3 dBFS and only catches excursions.
  function ceilingSample(sample) {
    var knee = dbToGain(LIMITER.threshold), max = dbToGain(LIMITER.ceiling), magnitude = Math.abs(sample);
    if (magnitude <= knee) return sample;
    var limited = knee + (max - knee) * Math.tanh((magnitude - knee) / (max - knee));
    return Math.sign(sample) * Math.min(max, limited);
  }
  function makeCeilingCurve() {
    var curve = new Float32Array(4097);
    for (var i = 0; i < curve.length; i++) curve[i] = ceilingSample(2 * i / (curve.length - 1) - 1);
    return curve;
  }
  var CUE_ALIAS = {
    coin: "cash", good: "confirm", bad: "error", pop: "select",
    step: "stepSnow", sleep: "sleep", badge: "badge"
  };

  function dbToGain(db) { return Math.pow(10, db / 20); }
  function sliderToGain(v) { return Math.max(0, Math.min(1, (v == null ? 0 : v) / 100)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function jitter(pct) { return 1 + (Math.random() * 2 - 1) * (pct || 0.045); }
  function gainJitter() { return dbToGain((Math.random() * 3) - 1.5); }

  function isMobile() {
    if (typeof navigator === "undefined") return false;
    return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || "") ||
      (typeof window !== "undefined" && window.innerWidth < 820);
  }

  function voiceCap() { return isMobile() ? 16 : 24; }

  function loadPrefs() {
    var prefs = {};
    try { prefs = JSON.parse((root.localStorage && localStorage.getItem(PREFS_KEY)) || "{}"); } catch (e) { prefs = {}; }
    return {
      music: prefs.music == null ? DEFAULTS.music : clamp(+prefs.music, 0, 100),
      ambience: prefs.ambience == null ? DEFAULTS.ambience : clamp(+prefs.ambience, 0, 100),
      sfx: prefs.sfx == null ? DEFAULTS.sfx : clamp(+prefs.sfx, 0, 100),
      muted: !!prefs.muted,
      shadows: prefs.shadows,
      motion: prefs.motion,
      camera: prefs.camera
    };
  }

  function saveAudioPrefs( partial ) {
    var prefs = {};
    try { prefs = JSON.parse((root.localStorage && localStorage.getItem(PREFS_KEY)) || "{}"); } catch (e) { prefs = {}; }
    if (partial.music != null) prefs.music = clamp(+partial.music, 0, 100);
    if (partial.ambience != null) prefs.ambience = clamp(+partial.ambience, 0, 100);
    if (partial.sfx != null) prefs.sfx = clamp(+partial.sfx, 0, 100);
    if (partial.muted != null) prefs.muted = !!partial.muted;
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {}
    return prefs;
  }

  function deepestDuck(list) {
    var music = 0, ambience = 0, lowpass = 20000;
    (list || []).forEach(function (d) {
      if (!d) return;
      if (d.music < music) music = d.music;
      if (d.ambience < ambience) ambience = d.ambience;
      if (d.lowpass && d.lowpass < lowpass) lowpass = d.lowpass;
    });
    return { music: music, ambience: ambience, lowpass: lowpass };
  }

  var DUCKS = {
    cash: { music: -4, ambience: -2, attack: 0.06, release: 0.5 },
    receipt: { music: -4, ambience: -2, attack: 0.06, release: 0.5 },
    modal: { music: -6, ambience: -4, lowpass: 2500, attack: 0.12, release: 0.6 },
    settlement: { music: -8, ambience: -6, attack: 0.2, release: 1.2 },
    lowEnergy: { music: -6, ambience: -3, lowpass: 1200, attack: 0.08, release: 0.8 },
    badge: { music: -9, ambience: -6, attack: 0.04, release: 0.7 },
    sleep: { music: -60, ambience: -14, attack: 1.5, release: 1.2 }
  };

  var audioCtx = null;
  var graph = null;
  var unlocked = false;
  var prefs = loadPrefs();
  var muted = !!prefs.muted;
  var voices = [];
  var lastPlay = {};
  var lastVariant = {};
  var noiseBuf = null;
  var musicTimer = null;
  var musicStep = 0;
  var musicNext = 0;
  var musicVoices = [];
  var ambienceNodes = Object.create(null);
  var resumePending = null;
  var officialUrl = null;
  var lifecycle = { unlocks: 0, loopStarts: 0, loopStops: 0, musicStarts: 0 };
  var weatherKind = "Snow";
  var indoors = false;
  var phase = "morning";
  var playingWorld = false;
  var officialEl = null;
  var officialSrc = null;
  var radioMusicHolds = 0;
  var activeDucks = {};
  var log = [];
  var peak = 0;
  var analyser = null;
  var stepAge = 1;
  var lastPhone = 0;
  var lastLowEnergy = 0;
  var computerHum = null;

  function now() { return audioCtx ? audioCtx.currentTime : 0; }

  function pushLog(entry) {
    log.push(entry);
    if (log.length > 400) log.shift();
    root.__audioLog = log;
  }

  function makeNoise(ctx) {
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function ensureGraph() {
    if (graph || !audioCtx) return graph;
    var master = audioCtx.createGain();
    master.gain.value = muted ? 0 : 1;
    var limiter = audioCtx.createDynamicsCompressor();
    limiter.threshold.value = LIMITER.threshold;
    limiter.knee.value = LIMITER.knee;
    limiter.ratio.value = LIMITER.ratio;
    limiter.attack.value = LIMITER.attack;
    limiter.release.value = LIMITER.release;
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    master.connect(limiter);
    var ceiling = null;
    if (audioCtx.createWaveShaper) {
      ceiling = audioCtx.createWaveShaper();
      ceiling.curve = makeCeilingCurve();
      ceiling.oversample = "none";
      limiter.connect(ceiling); ceiling.connect(analyser);
    } else limiter.connect(analyser);
    analyser.connect(audioCtx.destination);

    function bus(db) {
      var g = audioCtx.createGain();
      g.gain.value = dbToGain(db);
      var duck = audioCtx.createGain();
      duck.gain.value = 1;
      var filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 18000;
      g.connect(duck);
      duck.connect(filter);
      filter.connect(master);
      return { gain: g, duck: duck, filter: filter };
    }

    var music = bus(BUS_DB.music);
    var ambience = bus(BUS_DB.ambience);
    var sfx = bus(BUS_DB.sfx);
    var ui = audioCtx.createGain();
    ui.gain.value = dbToGain(BUS_DB.ui - BUS_DB.sfx);
    ui.connect(sfx.gain);

    var musicEq = audioCtx.createBiquadFilter();
    musicEq.type = "highshelf";
    musicEq.frequency.value = 8000;
    musicEq.gain.value = -3;
    var musicDip = audioCtx.createBiquadFilter();
    musicDip.type = "peaking";
    musicDip.frequency.value = 3000;
    musicDip.Q.value = 0.9;
    musicDip.gain.value = -2.5;
    musicEq.connect(musicDip);
    musicDip.connect(music.gain);

    var ambHp = audioCtx.createBiquadFilter();
    ambHp.type = "highpass";
    ambHp.frequency.value = 150;
    var ambLp = audioCtx.createBiquadFilter();
    ambLp.type = "lowpass";
    ambLp.frequency.value = 5600;
    // Environmental filtering/attenuation is independent of cue ducking.
    var ambEnvironment = audioCtx.createGain();
    ambEnvironment.gain.value = 1;
    ambHp.connect(ambLp);
    ambLp.connect(ambEnvironment);
    ambEnvironment.connect(ambience.gain);

    graph = {
      master: master, limiter: limiter, ceiling: ceiling, music: music, ambience: ambience, sfx: sfx, ui: ui,
      musicIn: musicEq, ambIn: ambHp, ambLp: ambLp, ambEnvironment: ambEnvironment
    };
    applyBusGains(true);
    applyDucks();
    applyEnvironment();
    noiseBuf = makeNoise(audioCtx);
    return graph;
  }

  function applyBusGains(immediate) {
    if (!graph) return;
    var t = now();
    var fade = immediate ? 0.001 : 0.08;
    graph.music.gain.gain.setTargetAtTime(dbToGain(BUS_DB.music) * sliderToGain(prefs.music), t, fade);
    graph.ambience.gain.gain.setTargetAtTime(dbToGain(BUS_DB.ambience) * sliderToGain(prefs.ambience), t, fade);
    graph.sfx.gain.gain.setTargetAtTime(dbToGain(BUS_DB.sfx) * sliderToGain(prefs.sfx), t, fade);
    graph.master.gain.setTargetAtTime(muted ? 0 : 1, t, muted ? 0.03 : 0.05);
  }

  function applyEnvironment() {
    if (!graph) return;
    graph.ambLp.frequency.setTargetAtTime(indoors ? 800 : 5600, now(), 0.25);
    graph.ambEnvironment.gain.setTargetAtTime(indoors ? dbToGain(-9) : 1, now(), 0.25);
  }

  function applyDucks() {
    if (!graph) return;
    var keys = Object.keys(activeDucks);
    var deep = deepestDuck(keys.map(function (k) { return activeDucks[k]; }));
    // The radio deliberately uses the Music bus. Its own modal must not dim
    // that source; preserve all other ducks and normal ambience/FX behavior.
    var musicDeep = radioMusicHolds ? deepestDuck(keys.filter(function(k){return k!=="modal";}).map(function(k){return activeDucks[k];})) : deep;
    var t = now();
    graph.music.duck.gain.setTargetAtTime(dbToGain(musicDeep.music), t, 0.08);
    graph.ambience.duck.gain.setTargetAtTime(dbToGain(deep.ambience), t, 0.08);
    graph.music.filter.frequency.setTargetAtTime(musicDeep.lowpass, t, 0.1);
  }

  function duck(name, holdMs) {
    var spec = DUCKS[name];
    if (!spec) return;
    activeDucks[name] = spec;
    applyDucks();
    clearTimeout(duck.timers && duck.timers[name]);
    duck.timers = duck.timers || {};
    if (holdMs === Infinity) return;
    duck.timers[name] = setTimeout(function () { unduck(name); }, holdMs == null ? Math.round((spec.release + 0.2) * 1000) : holdMs);
  }

  function unduck(name) {
    if (duck.timers) { clearTimeout(duck.timers[name]); delete duck.timers[name]; }
    if (activeDucks[name]) { delete activeDucks[name]; applyDucks(); }
  }

  function stealVoice() {
    if (voices.length < voiceCap()) return;
    voices.sort(function (a, b) { return (a.gain - b.gain) || (a.t - b.t); });
    var victim = voices.shift();
    try { victim.stop(); } catch (e) {}
  }

  function trackVoice(node, gain, dur, cat) {
    stealVoice();
    var rec = {
      t: now(), gain: gain, cat: cat,
      stop: function () { try { node.stop(); } catch (e) {} }
    };
    voices.push(rec);
    setTimeout(function () {
      voices = voices.filter(function (v) { return v !== rec; });
    }, Math.ceil((dur + 0.05) * 1000));
  }

  function categoryCount(cat) {
    return voices.filter(function (v) { return v.cat === cat; }).length;
  }

  function connectOut(node, busName, pan) {
    var g = graph;
    var dest = busName === "music" ? g.musicIn : busName === "ambience" ? g.ambIn : busName === "ui" ? g.ui : g.sfx.gain;
    if (pan != null && audioCtx.createStereoPanner) {
      var p = audioCtx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      node.connect(p); p.connect(dest);
    } else node.connect(dest);
  }

  function envGain(vol, t0, dur) {
    var g = audioCtx.createGain(), attack = Math.min(0.012, dur * 0.2), hold = dur * 0.35;
    vol = Math.max(0.0002, cappedSourceGain(vol));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(vol * 0.68, t0 + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    return g;
  }

  function tone(opts) {
    if (!audioCtx || !graph) return;
    var t0 = now() + (opts.delay || 0);
    var dur = opts.dur || 0.12;
    var o = audioCtx.createOscillator();
    o.type = opts.type || "triangle";
    o.frequency.setValueAtTime((opts.freq || 440) * (opts.jitter === false ? 1 : jitter(opts.pitch || 0.04)), t0);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, opts.slide), t0 + dur);
    var hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = opts.hp || 180;
    var level = cueSourceGain(activeCue, "tone", opts.vol == null ? 0.08 : opts.vol, gainJitter());
    var g = envGain(level, t0, dur);
    o.connect(hp); hp.connect(g);
    connectOut(g, opts.bus || "sfx", opts.pan);
    o.start(t0); o.stop(t0 + dur + 0.03);
    trackVoice(o, level, dur + (opts.delay || 0), opts.cat || "ui");
  }

  function noiseBurst(opts) {
    if (!audioCtx || !graph || !noiseBuf) return;
    var t0 = now() + (opts.delay || 0);
    var dur = opts.dur || 0.1;
    var src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    src.playbackRate.value = jitter(0.05);
    var f = audioCtx.createBiquadFilter();
    f.type = opts.filter || "bandpass";
    f.frequency.value = (opts.freq || 1200) * jitter(0.04);
    f.Q.value = opts.q || 0.8;
    var level = cueSourceGain(activeCue, "noise", opts.vol == null ? 0.05 : opts.vol, gainJitter());
    var g = envGain(level, t0, dur);
    src.connect(f); f.connect(g);
    connectOut(g, opts.bus || "sfx", opts.pan);
    src.start(t0); src.stop(t0 + dur + 0.03);
    trackVoice(src, level, dur + (opts.delay || 0), opts.cat || "sfx");
  }

  function chord(freqs, opts) {
    freqs.forEach(function (f, i) {
      tone({ freq: f, dur: opts.dur || 0.4, type: opts.type || "triangle", vol: (opts.vol || 0.06) / Math.sqrt(freqs.length), delay: (opts.delay || 0) + i * 0.012, bus: opts.bus || "ui", cat: opts.cat || "ui", hp: opts.hp });
    });
  }

  function cooled(name, ms) {
    var t = Date.now();
    if (lastPlay[name] && t - lastPlay[name] < ms) return false;
    lastPlay[name] = t;
    return true;
  }

  function nextVariant(name, n) {
    var prev = lastVariant[name];
    var v = Math.floor(Math.random() * n);
    if (n > 1 && v === prev) v = (v + 1) % n;
    lastVariant[name] = v;
    return v;
  }

  function surfaceFromWorld(x, z, room, weather, bridges) {
    if (room) return "wood";
    if (bridges && bridges.some(function (b) {
      var dx = x - b.x, dz = z - b.z;
      var a = Math.cos(b.angle) * dx - Math.sin(b.angle) * dz;
      var c = Math.sin(b.angle) * dx + Math.cos(b.angle) * dz;
      return Math.abs(a) < 2.05 && Math.abs(c) < 0.92;
    })) return "wood";
    if (Math.hypot(x - 3, z - 4) < 4.2 || Math.hypot(x + 2, z + 15) < 4) return "stone";
    if (weather === "Rain" || weather === "Freezing") return weather === "Freezing" ? "ice" : "slush";
    return "snow";
  }

  var RECIPES = {
    title: function () { noiseBurst({ dur: 1.6, freq: 420, vol: 0.04, bus: "ambience", cat: "ambience", filter: "lowpass" }); tone({ freq: 784, dur: 0.7, type: "sine", vol: 0.05, bus: "ui", delay: 0.2 }); },
    unlock: function () {},
    guest: function () { tone({ freq: 523, dur: 0.16, type: "triangle", vol: 0.08, bus: "ui" }); tone({ freq: 784, dur: 0.22, type: "triangle", vol: 0.08, bus: "ui", delay: 0.12 }); noiseBurst({ dur: 0.12, freq: 900, vol: 0.04, delay: 0.05 }); },
    paper: function () { noiseBurst({ dur: 0.14, freq: 2400, vol: 0.035, bus: "ui", filter: "highpass" }); },
    hover: function () { if (!cooled("hover", 60)) return; tone({ freq: 920, dur: 0.04, type: "triangle", vol: 0.025, bus: "ui" }); },
    select: function () { if (!cooled("select", 70)) return; tone({ freq: 560, dur: 0.08, type: "sine", vol: 0.07, bus: "ui" }); },
    snowPat: function () { noiseBurst({ dur: 0.06, freq: 700, vol: 0.03, cat: "sfx" }); },
    proximity: function () { if (!cooled("proximity", 900)) return; tone({ freq: 988, dur: 0.18, type: "sine", vol: 0.04, bus: "ui" }); tone({ freq: 1318, dur: 0.22, type: "sine", vol: 0.03, bus: "ui", delay: 0.08 }); },
    open: function () { noiseBurst({ dur: 0.18, freq: 600, vol: 0.04, bus: "ui", filter: "lowpass" }); tone({ freq: 240, dur: 0.16, type: "triangle", vol: 0.04, bus: "ui", slide: 420 }); duck("modal", 800); },
    close: function () { noiseBurst({ dur: 0.16, freq: 480, vol: 0.035, bus: "ui", filter: "lowpass" }); tone({ freq: 360, dur: 0.14, type: "triangle", vol: 0.035, bus: "ui", slide: 180 }); },
    settings: function () { tone({ freq: 700, dur: 0.05, type: "triangle", vol: 0.04, bus: "ui" }); noiseBurst({ dur: 0.1, freq: 300, vol: 0.03, bus: "ui" }); },
    confirm: function () { tone({ freq: 523, dur: 0.12, type: "triangle", vol: 0.08, bus: "ui" }); tone({ freq: 659, dur: 0.16, type: "triangle", vol: 0.08, bus: "ui", delay: 0.1 }); },
    error: function () { if (!cooled("error", 400)) return; tone({ freq: 196, dur: 0.12, type: "triangle", vol: 0.07, bus: "ui" }); tone({ freq: 165, dur: 0.16, type: "triangle", vol: 0.07, bus: "ui", delay: 0.12 }); },
    slider: function () { if (!cooled("slider", 120)) return; tone({ freq: 640, dur: 0.07, type: "sine", vol: 0.05, bus: "ui" }); },
    stepSnow: function () { stepCue("snow"); },
    stepStone: function () { stepCue("stone"); },
    stepWood: function () { stepCue("wood"); },
    stepSlush: function () { stepCue("slush"); },
    stepIce: function () { stepCue("ice"); },
    stairs: function () { for (var i = 0; i < 3; i++) noiseBurst({ dur: 0.09, freq: 380, vol: 0.04, delay: i * 0.12, cat: "foot" }); },
    doorOpen: function (opts) { doorCue(opts && opts.place, true); },
    doorClose: function () { noiseBurst({ dur: 0.18, freq: 220, vol: 0.06, filter: "lowpass" }); tone({ freq: 140, dur: 0.16, type: "sine", vol: 0.04 }); noiseBurst({ dur: 0.28, freq: 500, vol: 0.025, delay: 0.08, bus: "ambience", filter: "lowpass" }); },
    indoorFilter: function () { setIndoors(true); },
    happy: function () { tone({ freq: 620, dur: 0.12, type: "sine", vol: 0.05, slide: 780 }); },
    sad: function () { noiseBurst({ dur: 0.35, freq: 400, vol: 0.035, filter: "lowpass" }); },
    tired: function () { noiseBurst({ dur: 0.5, freq: 280, vol: 0.03, filter: "lowpass" }); },
    computer: function () { tone({ freq: 180, dur: 0.4, type: "sine", vol: 0.04, slide: 240 }); tone({ freq: 880, dur: 0.12, type: "sine", vol: 0.04, delay: 0.28, bus: "ui" }); startComputerHum(); },
    type: function () { if (categoryCount("type") >= 3) return; var v = nextVariant("type", 6); noiseBurst({ dur: 0.035, freq: 1800 + v * 90, vol: 0.03, cat: "type", filter: "highpass" }); },
    shutter: function () { noiseBurst({ dur: 0.07, freq: 2600, vol: 0.04, bus: "ui", filter: "highpass" }); },
    memeWrong: function () { tone({ freq: 392, dur: 0.12, type: "triangle", vol: 0.07, bus: "ui" }); tone({ freq: 311, dur: 0.16, type: "triangle", vol: 0.07, bus: "ui", delay: 0.12 }); },
    memeSuccess: function () { noiseBurst({ dur: 0.22, freq: 1400, vol: 0.04, bus: "ui", filter: "highpass" }); tone({ freq: 784, dur: 0.12, type: "sine", vol: 0.05, bus: "ui", delay: 0.18 }); tone({ freq: 1174, dur: 0.18, type: "sine", vol: 0.05, bus: "ui", delay: 0.28 }); },
    rareMeme: function () { chord([523, 659, 784, 1046], { dur: 0.7, vol: 0.08, bus: "ui" }); duck("badge", 900); },
    sleep: function () { duck("sleep", 2200); tone({ freq: 392, dur: 0.28, type: "sine", vol: 0.05, bus: "ui" }); tone({ freq: 330, dur: 0.32, type: "sine", vol: 0.05, bus: "ui", delay: 0.28 }); tone({ freq: 262, dur: 0.5, type: "sine", vol: 0.045, bus: "ui", delay: 0.58 }); noiseBurst({ dur: 0.3, freq: 500, vol: 0.025, delay: 0.2, filter: "lowpass" }); },
    wake: function () { unduck("sleep"); tone({ freq: 523, dur: 0.2, type: "sine", vol: 0.05, bus: "ui" }); tone({ freq: 659, dur: 0.28, type: "sine", vol: 0.05, bus: "ui", delay: 0.16 }); noiseBurst({ dur: 0.35, freq: 700, vol: 0.02, delay: 0.1, filter: "lowpass" }); },
    gigBoard: function () { noiseBurst({ dur: 0.22, freq: 900, vol: 0.04, bus: "ui" }); },
    gigAccept: function () { noiseBurst({ dur: 0.1, freq: 280, vol: 0.06 }); tone({ freq: 659, dur: 0.16, type: "triangle", vol: 0.06, bus: "ui", delay: 0.08 }); },
    parcel: function () { noiseBurst({ dur: 0.1, freq: 500, vol: 0.04 }); tone({ freq: 740, dur: 0.08, type: "triangle", vol: 0.04, bus: "ui", delay: 0.08 }); },
    gigSuccess: function () { [523, 659, 784].forEach(function (f, i) { tone({ freq: f, dur: 0.16, type: "triangle", vol: 0.07, bus: "ui", delay: i * 0.1 }); }); },
    gigFail: function () { tone({ freq: 392, dur: 0.18, type: "triangle", vol: 0.06, bus: "ui" }); tone({ freq: 311, dur: 0.24, type: "triangle", vol: 0.06, bus: "ui", delay: 0.16 }); },
    cash: function (opts) {
      duck("cash", 700);
      var n = clamp(opts && opts.coins || 3, 1, 5);
      if (categoryCount("coin") >= 4) n = 1;
      for (var i = 0; i < n; i++) {
        tone({ freq: 988 * jitter(0.04), dur: 0.1, type: "triangle", vol: 0.055, bus: "ui", delay: i * 0.06, cat: "coin", hp: 220, jitter: false });
        tone({ freq: 1318 * jitter(0.03), dur: 0.12, type: "sine", vol: 0.04, bus: "ui", delay: i * 0.06 + 0.03, cat: "coin", hp: 220, jitter: false });
      }
    },
    receipt: function () { duck("receipt", 700); noiseBurst({ dur: 0.28, freq: 1800, vol: 0.035, bus: "ui", filter: "highpass" }); noiseBurst({ dur: 0.12, freq: 900, vol: 0.03, bus: "ui", delay: 0.3 }); },
    energy: function () { tone({ freq: 420, dur: 0.28, type: "sine", vol: 0.04, bus: "ui", slide: 180 }); },
    badge: function () { duck("badge", 1000); [523, 659, 784, 1046].forEach(function (f, i) { tone({ freq: f, dur: 0.2, type: "triangle", vol: 0.08, bus: "ui", delay: i * 0.09 }); }); tone({ freq: 1568, dur: 0.4, type: "sine", vol: 0.03, bus: "ui", delay: 0.4 }); },
    pumped: function () { tone({ freq: 196, dur: 0.28, type: "triangle", vol: 0.06, slide: 392 }); },
    bankDeposit: function () { tone({ freq: 220, dur: 0.16, type: "triangle", vol: 0.06 }); tone({ freq: 880, dur: 0.1, type: "sine", vol: 0.04, delay: 0.18, bus: "ui" }); noiseBurst({ dur: 0.12, freq: 1400, vol: 0.03, delay: 0.22 }); },
    bankWithdraw: function () { tone({ freq: 660, dur: 0.08, type: "sine", vol: 0.04, bus: "ui" }); tone({ freq: 988, dur: 0.12, type: "triangle", vol: 0.05, delay: 0.1, bus: "ui" }); },
    marketBuy: function () { tone({ freq: 1174, dur: 0.18, type: "sine", vol: 0.06, bus: "ui", hp: 300 }); tone({ freq: 1568, dur: 0.12, type: "sine", vol: 0.03, bus: "ui", delay: 0.08 }); },
    marketSell: function () { tone({ freq: 784, dur: 0.1, type: "triangle", vol: 0.05, bus: "ui" }); tone({ freq: 1174, dur: 0.16, type: "sine", vol: 0.05, bus: "ui", delay: 0.1 }); },
    tradeBlocked: function () { RECIPES.error(); },
    phone: function () {
      if (Date.now() - lastPhone < 20000 && lastPhone) return;
      lastPhone = Date.now();
      noiseBurst({ dur: 0.08, freq: 180, vol: 0.05, bus: "ui" });
      noiseBurst({ dur: 0.08, freq: 180, vol: 0.05, bus: "ui", delay: 0.16 });
      tone({ freq: 880, dur: 0.1, type: "sine", vol: 0.05, bus: "ui", delay: 0.28 });
    },
    phoneOpen: function () { tone({ freq: 740, dur: 0.08, type: "triangle", vol: 0.04, bus: "ui" }); duck("modal", 1200); },
    scamPing: function () { noiseBurst({ dur: 0.08, freq: 160, vol: 0.05, bus: "ui" }); tone({ freq: 740, dur: 0.12, type: "sine", vol: 0.045, bus: "ui", delay: 0.18 }); tone({ freq: 698, dur: 0.14, type: "sine", vol: 0.04, bus: "ui", delay: 0.3 }); },
    storyChoice: function () { tone({ freq: 480, dur: 0.07, type: "triangle", vol: 0.05, bus: "ui" }); },
    storyGood: function () { chord([392, 494, 587], { dur: 0.45, vol: 0.07, bus: "ui" }); },
    storyBad: function () { duck("badge", 1200); tone({ freq: 220, dur: 0.5, type: "sawtooth", vol: 0.03, bus: "ui", slide: 80, hp: 120 }); noiseBurst({ dur: 0.3, freq: 200, vol: 0.05, filter: "lowpass" }); },
    heat: function () { noiseBurst({ dur: 0.22, freq: 900, vol: 0.035, filter: "bandpass" }); },
    gym: function () { for (var i = 0; i < 3; i++) { noiseBurst({ dur: 0.08, freq: 240, vol: 0.05, delay: i * 0.28 }); noiseBurst({ dur: 0.12, freq: 500, vol: 0.025, delay: i * 0.28 + 0.08, filter: "lowpass" }); } },
    lounge: function () { noiseBurst({ dur: 1.1, freq: 400, vol: 0.03, filter: "lowpass" }); tone({ freq: 880, dur: 0.12, type: "square", vol: 0.02, delay: 0.4, hp: 400 }); },
    games: function () { [660, 880, 990, 1320].forEach(function (f, i) { tone({ freq: f, dur: 0.08, type: "triangle", vol: 0.04, bus: "ui", delay: i * 0.12 }); }); },
    outfit: function () { noiseBurst({ dur: 0.18, freq: 1200, vol: 0.03 }); tone({ freq: 1174, dur: 0.16, type: "sine", vol: 0.05, bus: "ui", delay: 0.16 }); },
    hangout: function () { noiseBurst({ dur: 0.7, freq: 500, vol: 0.025, filter: "lowpass" }); tone({ freq: 523, dur: 0.12, type: "sine", vol: 0.03, delay: 0.3 }); },
    lowEnergy: function () {
      if (Date.now() - lastLowEnergy < 1500) return;
      lastLowEnergy = Date.now();
      duck("lowEnergy", 2200);
      tone({ freq: 70, dur: 0.16, type: "sine", vol: 0.08, hp: 50 });
      tone({ freq: 70, dur: 0.16, type: "sine", vol: 0.07, delay: 0.28, hp: 50 });
    },
    heartbeat: function () { if (!cooled("heartbeat", 8000)) return; tone({ freq: 68, dur: 0.14, type: "sine", vol: 0.05, hp: 50 }); },
    moodUp: function () { tone({ freq: 880, dur: 0.12, type: "sine", vol: 0.04, bus: "ui", slide: 1174 }); },
    moodDown: function () { tone({ freq: 392, dur: 0.16, type: "sine", vol: 0.04, bus: "ui", slide: 294 }); },
    endDay: function () { tone({ freq: 880, dur: 0.06, type: "triangle", vol: 0.04, bus: "ui" }); tone({ freq: 196, dur: 0.5, type: "sine", vol: 0.06, bus: "ui", delay: 0.18 }); duck("settlement", 2400); },
    settleTick: function (opts) { var row = (opts && opts.row) || 0; tone({ freq: 520 + row * 28, dur: 0.06, type: "triangle", vol: 0.04, bus: "ui", jitter: false }); },
    settleGain: function () { chord([523, 659, 784], { dur: 0.45, vol: 0.07, bus: "ui" }); },
    settleLoss: function () { chord([392, 330, 262], { dur: 0.45, vol: 0.06, bus: "ui" }); },
    seasonWin: function () { duck("badge", 3200); [392, 494, 587, 784, 988].forEach(function (f, i) { tone({ freq: f, dur: 0.35, type: "triangle", vol: 0.07, bus: "ui", delay: i * 0.16 }); }); },
    seasonLose: function () { [392, 349, 311, 262].forEach(function (f, i) { tone({ freq: f, dur: 0.4, type: "sine", vol: 0.05, bus: "ui", delay: i * 0.28 }); }); noiseBurst({ dur: 1.4, freq: 300, vol: 0.03, bus: "ambience", filter: "lowpass", delay: 0.4 }); },
    wind: function () {}, rain: function () {}, snow: function () {}, freezing: function () {}, night: function () {}
  };

  function stepCue(kind) {
    if (stepAge < 0.06) return;
    if (categoryCount("foot") >= 2) return;
    stepAge = 0;
    var v = nextVariant("step" + kind, kind === "slush" || kind === "ice" ? 3 : 4);
    if (kind === "snow") noiseBurst({ dur: 0.1 + v * 0.01, freq: 700 + v * 40, vol: 0.035, cat: "foot", filter: "lowpass" });
    else if (kind === "stone") { noiseBurst({ dur: 0.07, freq: 1600 + v * 80, vol: 0.03, cat: "foot" }); tone({ freq: 210 + v * 8, dur: 0.05, type: "triangle", vol: 0.02, cat: "foot" }); }
    else if (kind === "wood") { tone({ freq: 180 + v * 12, dur: 0.08, type: "triangle", vol: 0.035, cat: "foot" }); noiseBurst({ dur: 0.06, freq: 600, vol: 0.02, cat: "foot" }); }
    else if (kind === "slush") noiseBurst({ dur: 0.12, freq: 500 + v * 50, vol: 0.035, cat: "foot", filter: "lowpass" });
    else noiseBurst({ dur: 0.11, freq: 2200 + v * 70, vol: 0.028, cat: "foot", filter: "highpass" });
  }

  function doorCue(place, open) {
    if (!open) { RECIPES.doorClose(); return; }
    if (place === "bank") { noiseBurst({ dur: 0.28, freq: 180, vol: 0.06, filter: "lowpass" }); tone({ freq: 110, dur: 0.22, type: "sine", vol: 0.05 }); }
    else if (place === "market") { tone({ freq: 1318, dur: 0.16, type: "sine", vol: 0.05, bus: "ui" }); tone({ freq: 1760, dur: 0.12, type: "sine", vol: 0.03, bus: "ui", delay: 0.08 }); noiseBurst({ dur: 0.16, freq: 400, vol: 0.03 }); }
    else { noiseBurst({ dur: 0.12, freq: 320, vol: 0.04 }); tone({ freq: 180, dur: 0.28, type: "triangle", vol: 0.035, slide: 140 }); }
  }

  function startLoopNoise(key, opts) {
    if (!audioCtx || !graph || !noiseBuf) return null;
    var src = audioCtx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    var f = audioCtx.createBiquadFilter();
    f.type = opts.filter || "bandpass";
    f.frequency.value = opts.freq || 400;
    f.Q.value = opts.q || 0.6;
    var g = audioCtx.createGain();
    g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(graph.ambIn);
    src.start();
    lifecycle.loopStarts++;
    g.gain.setTargetAtTime(cappedSourceGain(AMBIENCE_SOURCE_GAIN[key] || opts.vol || 0.04), now(), 0.4);
    src.onended = function () {
      try { src.disconnect(); f.disconnect(); g.disconnect(); } catch (e) {}
    };
    ambienceNodes[key] = { src: src, gain: g };
    return ambienceNodes[key];
  }

  function stopLoop(key) {
    var n = ambienceNodes[key];
    if (!n) return;
    delete ambienceNodes[key];
    lifecycle.loopStops++;
    try { n.gain.gain.setTargetAtTime(0, now(), 0.1); n.src.stop(now() + 0.35); } catch (e) {}
  }

  function stopAmbience() { Object.keys(ambienceNodes).forEach(stopLoop); }

  // Reconcile layers by identity; HUD refreshes and unchanged states allocate nothing.
  function startAmbience() {
    if (!audioCtx || !graph || !playingWorld || muted || !unlocked) return;
    var desired = {
      wind: { freq: 380, vol: 0.045, filter: "bandpass", q: 0.5 },
      air: { freq: 720, vol: 0.02, filter: "highpass", q: 0.4 }
    };
    if (!indoors) {
      if (weatherKind === "Rain") desired.rain = { freq: 1800, vol: 0.05, filter: "highpass", q: 0.3 };
      else if (weatherKind === "Snow") desired.snow = { freq: 2400, vol: 0.018, filter: "highpass", q: 0.4 };
      else if (weatherKind === "Freezing") desired.freezing = { freq: 1400, vol: 0.03, filter: "bandpass", q: 1.2 };
      if (phase === "morning") desired.morning = { freq: 3200, vol: 0.012, filter: "bandpass", q: 2 };
      if (phase === "night") desired.night = { freq: 260, vol: 0.02, filter: "lowpass", q: 0.7 };
    } else desired.room = { freq: 500, vol: 0.015, filter: "lowpass", q: 0.5 };
    Object.keys(ambienceNodes).forEach(function (key) { if (!desired[key]) stopLoop(key); });
    Object.keys(desired).forEach(function (key) { if (!ambienceNodes[key]) startLoopNoise(key, desired[key]); });
  }

  function startComputerHum() {
    stopComputerHum();
    if (!audioCtx || !graph) return;
    var o = audioCtx.createOscillator();
    o.type = "sine"; o.frequency.value = 92;
    var g = audioCtx.createGain(); g.gain.value = 0.052;
    o.connect(g); g.connect(graph.sfx.gain); o.start();
    computerHum = { o: o, g: g };
  }
  function stopComputerHum() {
    if (!computerHum) return;
    try { computerHum.g.gain.setTargetAtTime(0, now(), 0.08); computerHum.o.stop(now() + 0.2); } catch (e) {}
    computerHum = null;
  }

  var CHORDS = [
    [146.83, 174.61, 220.00, 261.63],
    [116.54, 146.83, 174.61, 220.00],
    [174.61, 220.00, 261.63, 329.63],
    [130.81, 164.81, 196.00, 246.94]
  ];
  var BASS = [73.42, 58.27, 87.31, 65.41];

  function layerGain(layer) {
    if (phase === "morning") return { drums: 0.55, keys: 0.9, bass: 0.7, texture: 0.45 }[layer];
    if (phase === "night") return { drums: 0.28, keys: 0.55, bass: 0.6, texture: 0.95 }[layer];
    return { drums: 0.8, keys: 0.75, bass: 0.8, texture: 0.55 }[layer];
  }

  function scheduleMusic() {
    if (!audioCtx || !graph || muted || !unlocked || !playingWorld || audioCtx.state !== "running" || isHidden()) return;
    var cfg = root.YETI_AUDIO_CONFIG || {};
    if (cfg.officialTrackUrl) return;
    var bpm = cfg.bpm || 82;
    var stepDur = 60 / bpm / 2;
    // After a suspended/throttled tab, skip missed beats instead of playing a backlog.
    if (musicNext < now() - stepDur) {
      var missed = Math.floor((now() - musicNext) / stepDur) + 1;
      musicStep += missed; musicNext += missed * stepDur;
    }
    while (musicNext < now() + 0.18) {
      var bar = Math.floor(musicStep / 8) % 4;
      var step = musicStep % 8;
      var t = musicNext;
      var indoorMul = indoors ? 0.45 : 1;
      if (step === 0 || step === 4) {
        drumHit(t, 70, MUSIC_SOURCE_GAIN.kick * layerGain("drums") * indoorMul, 0.21);
      }
      if (step === 2 || step === 6) noiseAt(t, 1800, MUSIC_SOURCE_GAIN.snare * layerGain("drums") * indoorMul, 0.11);
      if (step % 2 === 1) noiseAt(t, 6000, MUSIC_SOURCE_GAIN.hat * layerGain("drums") * indoorMul, 0.06);
      if (step === 0) {
        CHORDS[bar].forEach(function (f, i) {
          keyNote(t, f, MUSIC_SOURCE_GAIN.keys * layerGain("keys") * (indoors ? 1.15 : 1), stepDur * 7.75, i);
        });
        bassNote(t, BASS[bar], MUSIC_SOURCE_GAIN.bass * layerGain("bass"), stepDur * 7.75);
      }
      if (phase === "morning" && step === 3) keyNote(t, CHORDS[bar][3] * 2, MUSIC_SOURCE_GAIN.motif * layerGain("texture"), 0.45, 0);
      if (phase === "night" && step === 0) keyNote(t, CHORDS[bar][0] * 0.5, MUSIC_SOURCE_GAIN.motif * layerGain("texture"), 1.8, 0);
      if (step === 7) noiseAt(t, 4000, MUSIC_SOURCE_GAIN.texture * layerGain("texture"), 0.08);
      musicStep++;
      musicNext += stepDur;
    }
  }

  function trackMusicVoice(node) {
    musicVoices.push(node);
    node.onended = function () {
      musicVoices = musicVoices.filter(function (n) { return n !== node; });
      try { node.disconnect(); } catch (e) {}
    };
  }

  function drumHit(t, freq, vol, dur) {
    var o = audioCtx.createOscillator();
    o.type = "sine"; o.frequency.setValueAtTime(freq * 1.6, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.08);
    var g = audioCtx.createGain();
    g.gain.setValueAtTime(cappedSourceGain(vol), t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(graph.musicIn); trackMusicVoice(o); o.start(t); o.stop(t + dur + 0.02);
  }
  function noiseAt(t, freq, vol, dur) {
    var src = audioCtx.createBufferSource(); src.buffer = noiseBuf;
    var f = audioCtx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = freq;
    var g = audioCtx.createGain();
    g.gain.setValueAtTime(cappedSourceGain(vol), t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(graph.musicIn); trackMusicVoice(src); src.start(t); src.stop(t + dur + 0.02);
  }
  function sustainedMusicGain(vol, t, dur, attack, sustain) {
    var g = audioCtx.createGain();
    vol = Math.max(0.0002, cappedSourceGain(vol));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(attack, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(vol * sustain, t + dur * 0.70);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }
  function keyNote(t, freq, vol, dur) {
    var o = audioCtx.createOscillator(); o.type = "triangle"; o.frequency.value = freq;
    var o2 = audioCtx.createOscillator(); o2.type = "sine"; o2.frequency.value = freq * 2.01;
    var g = sustainedMusicGain(vol, t, dur, 0.03, 0.42);
    var harmonic = audioCtx.createGain(); harmonic.gain.value = 0.30;
    o.connect(g); o2.connect(harmonic); harmonic.connect(g); g.connect(graph.musicIn);
    trackMusicVoice(o); trackMusicVoice(o2); o.start(t); o2.start(t); o.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
  }
  function bassNote(t, freq, vol, dur) {
    var o = audioCtx.createOscillator(); o.type = "sine"; o.frequency.value = freq;
    var h = audioCtx.createOscillator(); h.type = "sine"; h.frequency.value = freq * 2;
    var g = sustainedMusicGain(vol, t, dur, 0.04, 0.55);
    var hg = audioCtx.createGain(); hg.gain.value = 0.35;
    o.connect(g); h.connect(hg); hg.connect(g); g.connect(graph.musicIn);
    trackMusicVoice(o); trackMusicVoice(h); o.start(t); h.start(t); o.stop(t + dur + 0.02); h.stop(t + dur + 0.02);
  }

  function startOfficialTrack(url) {
    if (!url || !audioCtx || !graph || (officialEl && officialUrl === url)) return;
    stopOfficialTrack();
    try {
      officialEl = new root.Audio(url);
      officialUrl = url;
      officialEl.loop = true;
      officialEl.crossOrigin = "anonymous";
      officialSrc = audioCtx.createMediaElementSource(officialEl);
      officialSrc.connect(graph.musicIn);
      officialEl.play().catch(function () {});
    } catch (e) { stopOfficialTrack(); }
  }
  function stopOfficialTrack() {
    if (officialEl) { try { officialEl.pause(); } catch (e) {} }
    if (officialSrc) { try { officialSrc.disconnect(); } catch (e) {} }
    officialEl = null; officialSrc = null; officialUrl = null;
  }

  function startMusic() {
    if (radioMusicHolds) return;
    var cfg = root.YETI_AUDIO_CONFIG || {};
    if (cfg.officialTrackUrl) {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
      startOfficialTrack(cfg.officialTrackUrl); return;
    }
    if (officialEl) stopOfficialTrack();
    if (musicTimer) return;
    lifecycle.musicStarts++;
    musicNext = now() + 0.05;
    musicTimer = setInterval(scheduleMusic, 40);
  }
  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    musicVoices.splice(0).forEach(function (node) { try { node.stop(); } catch (e) {} });
    stopOfficialTrack();
  }

  // A radio hold owns only the existing game music scheduler/official layer.
  // It never changes persistent sound preferences or touches environmental FX.
  function acquireRadioMusicHold() {
    radioMusicHolds++;
    if (radioMusicHolds === 1) { stopMusic(); applyDucks(); }
    var released=false;
    return function releaseRadioMusicHold(){
      if(released)return; released=true;
      radioMusicHolds=Math.max(0,radioMusicHolds-1);
      if(!radioMusicHolds){applyDucks();reconcilePlayback();}
    };
  }
  function isHidden() { return typeof document !== "undefined" && document.hidden; }
  function reconcilePlayback() {
    if (!unlocked || !audioCtx || !graph) return;
    if (muted || !playingWorld) { stopMusic(); stopAmbience(); stopComputerHum(); return; }
    if (isHidden() || audioCtx.state !== "running") return;
    if (!radioMusicHolds) startMusic(); startAmbience();
  }

  // Only one initialization/priming source. Later gestures can retry a suspended
  // context (e.g. Safari touchend) without rebuilding buses or restarting layers.
  function resumeAudio(fromGesture) {
    if (!unlocked || !audioCtx || isHidden()) return;
    if (audioCtx.state === "running") { reconcilePlayback(); return; }
    if (resumePending && !fromGesture) return;
    try {
      var pending = Promise.resolve(audioCtx.resume());
      resumePending = pending;
      pending.then(function () {
        if (resumePending === pending) resumePending = null;
        if (isHidden()) { audioCtx.suspend().catch(function () {}); return; }
        reconcilePlayback();
      }).catch(function () { if (resumePending === pending) resumePending = null; });
    } catch (e) {}
  }
  function unlock() {
    if (isHidden()) return false;
    if (!audioCtx) {
      try { audioCtx = new (root.AudioContext || root.webkitAudioContext)(); } catch (e) { return false; }
    }
    ensureGraph();
    if (!unlocked) {
      unlocked = true;
      lifecycle.unlocks++;
      try {
        var buf = audioCtx.createBuffer(1, 1, audioCtx.sampleRate);
        var src = audioCtx.createBufferSource();
        src.buffer = buf; src.connect(audioCtx.destination); src.start(0);
        src.onended = function () { try { src.disconnect(); } catch (e) {} };
      } catch (e) {}
      pushLog({ name: "unlock", bus: "master", time: now(), state: audioCtx.state });
    }
    resumeAudio(true);
    return true;
  }
  function ensureAudio() { resumeAudio(false); }

  function sfx(name, opts) {
    opts = opts || {};
    var cue = CUE_ALIAS[name] || name;
    if (name === "step" && opts.surface) cue = { snow: "stepSnow", stone: "stepStone", wood: "stepWood", slush: "stepSlush", ice: "stepIce" }[opts.surface] || "stepSnow";
    if (!unlocked || isHidden()) return;
    ensureAudio();
    if (!audioCtx || !graph || muted) {
      pushLog({ name: cue, bus: "sfx", time: now(), muted: true });
      return;
    }
    var recipe = RECIPES[cue] || RECIPES[name];
    if (!recipe) return;
    var previousCue = activeCue; activeCue = cue;
    try { recipe(opts); } finally { activeCue = previousCue; }
    pushLog({ name: cue, bus: cue.indexOf("step") === 0 ? "sfx" : "ui", time: now(), voices: voices.length });
  }

  function setMuted(value, persist) {
    var next = !!value, changed = next !== muted;
    muted = next; prefs.muted = next;
    if (persist !== false) saveAudioPrefs({ muted: next });
    if (!changed) return;
    applyBusGains(false);
    reconcilePlayback();
  }

  function setBus(name, value) {
    if (["music", "ambience", "sfx"].indexOf(name) < 0 || !Number.isFinite(+value)) return;
    var next = clamp(+value, 0, 100);
    if (prefs[name] === next) return;
    prefs[name] = next;
    var partial = {}; partial[name] = next;
    saveAudioPrefs(partial);
    applyBusGains(false);
  }

  function setWorld(state) {
    state = state || {};
    var changed = false, environmentChanged = false;
    if (state.weather && state.weather !== weatherKind) { weatherKind = state.weather; changed = true; }
    if (state.phase && state.phase !== phase) { phase = state.phase; changed = true; }
    if (state.indoors != null && !!state.indoors !== indoors) { indoors = !!state.indoors; changed = true; environmentChanged = true; }
    if (state.playing != null && !!state.playing !== playingWorld) { playingWorld = !!state.playing; changed = true; }
    if (environmentChanged) applyEnvironment();
    if (changed) reconcilePlayback();
  }

  function setIndoors(value) { setWorld({ indoors: value }); }

  function onVisibility() {
    if (!audioCtx || !unlocked) return;
    if (isHidden()) {
      audioCtx.suspend().then(function () { if (!isHidden()) resumeAudio(true); }).catch(function () {});
    } else resumeAudio(true);
  }

  function meterPeak() {
    if (!analyser) return 0;
    var data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);
    var max = 0;
    for (var i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i] - 128) / 128);
    peak = Math.max(peak * 0.96, max);
    root.__audioPeak = peak;
    return peak;
  }

  function tick(dt) {
    stepAge += dt || 0.016;
    if (analyser) meterPeak();
  }

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibility);
    var gesture = function () { unlock(); };
    ["pointerdown", "keydown", "touchend"].forEach(function (ev) {
      document.addEventListener(ev, gesture, { passive: true });
    });
  }

  var api = {
    DEFAULTS: DEFAULTS,
    LIMITER: LIMITER,
    BUS_DB: BUS_DB,
    SOURCE_MAX: SOURCE_MAX,
    CUE_LEVELS: CUE_LEVELS,
    AMBIENCE_SOURCE_GAIN: AMBIENCE_SOURCE_GAIN,
    MUSIC_SOURCE_GAIN: MUSIC_SOURCE_GAIN,
    cueSourceGain: cueSourceGain,
    cappedSourceGain: cappedSourceGain,
    ceilingSample: ceilingSample,
    makeCeilingCurve: makeCeilingCurve,
    MUST_CUES: MUST_CUES,
    CUE_ALIAS: CUE_ALIAS,
    DUCKS: DUCKS,
    dbToGain: dbToGain,
    sliderToGain: sliderToGain,
    jitter: jitter,
    voiceCap: voiceCap,
    isMobile: isMobile,
    loadPrefs: loadPrefs,
    saveAudioPrefs: saveAudioPrefs,
    deepestDuck: deepestDuck,
    surfaceFromWorld: surfaceFromWorld,
    unlock: unlock,
    ensureAudio: ensureAudio,
    sfx: sfx,
    setMuted: setMuted,
    setBus: setBus,
    setWorld: setWorld,
    setIndoors: setIndoors,
    duck: duck,
    unduck: unduck,
    acquireRadioMusicHold: acquireRadioMusicHold,
    lifecycle: function () { return Object.assign({}, lifecycle, { activeLoops: Object.keys(ambienceNodes), musicScheduled: !!musicTimer, radioMusicHolds: radioMusicHolds, officialMusicActive: !!officialEl }); },
    tick: tick,
    stopComputerHum: stopComputerHum,
    getPrefs: function () { return prefs; },
    isMuted: function () { return muted; },
    isUnlocked: function () { return unlocked; },
    context: function () { return audioCtx; },
    graph: function () { return graph; },
    log: function () { return log; },
    voices: function () { return voices.length; },
    peak: function () { return peak; },
    recipes: function () { return Object.keys(RECIPES); }
  };

  root.YetiAudio = api;
  root.YETI_AUDIO_CONFIG = root.YETI_AUDIO_CONFIG || { officialTrackUrl: "", officialTrackLicense: "", bpm: 82 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
