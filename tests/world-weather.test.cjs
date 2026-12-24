const assert = require('node:assert/strict');
require('../assets/three.min.js');
const T = global.THREE;
const Weather = require('../js/yeti-world-weather.js');
assert(T && Weather.create);
const weatherNames = ['Rain','Snow','Freezing'], phases = ['morning','afternoon','night'];
const profiles = new Set();
for (const weather of weatherNames) for (const phase of phases) {
  const p = Weather.visualProfile(weather, phase, false);
  assert(p.hemi[2] > 0 && p.sun[1] > 0 && p.rim[1] > 0);
  profiles.add(JSON.stringify(p));
}
assert.equal(profiles.size, 9, 'weather x time visually distinct, including sky hue and intensity');
assert(Weather.visualProfile('Snow','night',false).sun[1] < Weather.visualProfile('Snow','morning',false).sun[1]);
assert.equal(JSON.stringify(Weather.visualProfile('Rain','night',true)), JSON.stringify(Weather.visualProfile('Snow','morning',true)), 'interior lighting independent of outside weather');
assert.equal(Weather.seedFor(3,'Rain'), Weather.seedFor(3,'Rain'));
assert.notEqual(Weather.seedFor(3,'Rain'), Weather.seedFor(4,'Rain'));
assert.notEqual(Weather.seedFor(3,'Rain'), Weather.seedFor(3,'Snow'));
assert.equal(Weather.snowAccumulationTarget('Rain','night',3),0);
assert.equal(Weather.snowAccumulationTarget('Freezing','night',3),0);
assert(Weather.snowAccumulationTarget('Snow','night',3)>Weather.snowAccumulationTarget('Snow','afternoon',3));
assert(Weather.snowAccumulationTarget('Snow','afternoon',3)>Weather.snowAccumulationTarget('Snow','morning',3));
assert.equal(Weather.snowAccumulationTarget('Snow','night',3),Weather.snowAccumulationTarget('Snow','night',3));
function make(mobile){
  const scene = new T.Scene(), lights = { hemi:new T.HemisphereLight(0xffffff,0x888888,1.4),sun:new T.DirectionalLight(0xffffff,1.1),rim:new T.DirectionalLight(0xffffee,.4) };
  Object.values(lights).forEach(l=>scene.add(l));
  const player = new T.Group(); player.position.set(3,0,4);player.scale.setScalar(.227);scene.add(player);
  const npc = new T.Group();npc.position.set(4,0,5);npc.scale.setScalar(.227);scene.add(npc);
  const lamp=new T.Sprite(new T.SpriteMaterial({opacity:.9}));scene.add(lamp);
  const originalFog = new T.Fog(0x333333,30,90);scene.fog=originalFog;
  const controller=Weather.create({THREE:T,scene,lights,terrainHeight:(x,z)=>Math.sin(x*.1)*.2,surfaceHeight:()=>0,isMobile:mobile,lampGlows:[lamp],chimney:()=>new T.Vector3(-12,4,-3)});
  return {scene,player,npc,lamp,lights,controller,originalFog};
}
for (const mobile of [true,false]) {
  const f=make(mobile), c=f.controller, input={weather:'Snow',phase:'morning',day:7,indoors:false,playing:true,reducedMotion:false,player:f.player,npcActors:[f.npc]};
  const oldRand=Math.random;
  // Runtime visual effect updates must never consume the game's random draws.
  Math.random=()=>{throw new Error('weather consumed gameplay RNG');};
  try {
    c.update(.016,input);
    let s=c.debugState();assert(s.snowAccumulation<s.snowAccumulationTarget);assert.equal(s.weather,'Snow');assert.equal(s.day,7);assert.equal(s.counts.snow,mobile?90:155);assert.equal(s.counts.rain,0);assert(s.counts.breath>0);assert.equal(s.counts.smoke,8);
    const fx=f.scene.getObjectByName('ambient-weather-fx');assert.equal(fx.children.length,9,'nine reusable GPU batches (including snow and dust footfalls)');
    const childIds=fx.children.map(x=>x.uuid);
    for(let i=0;i<32;i++){f.player.position.x+=.06;c.update(.03,input);}
    s=c.debugState();assert(s.snowAccumulation>.08&&s.snowAccumulation<s.snowAccumulationTarget);assert.equal(s.counts.powderPatches,mobile?12:20);assert(s.counts.footprints>0);
    const beforeNpc=s.counts.footprints;for(let i=0;i<16;i++){f.npc.position.x+=.06;c.update(.02,input);}s=c.debugState();assert(s.counts.footprints>beforeNpc,'nearby moving NPC leaves bounded footprints');assert.equal(s.npcFootprintTrackCount,1);
    c.update(.016,{...input,npcActors:[]});assert.equal(c.debugState().npcFootprintTrackCount,0,'stale NPC track removed');f.npc.position.set(4,0,5);assert(s.counts.footprints<=(mobile?18:26));assert.deepEqual(fx.children.map(x=>x.uuid),childIds,'no additional scene objects per update');
    assert.equal(input.weather,'Snow');assert.equal(input.phase,'morning');assert.equal(input.day,7);assert.equal(f.npc.position.x,4);assert.equal(f.npc.position.z,5);
    c.update(.016,{...input,weather:'Rain',phase:'afternoon',day:8});s=c.debugState();assert(s.snowAccumulation>0&&s.snowAccumulationTarget===0,'weather change fades prior powder instead of teleporting it');assert.equal(s.counts.snow,0);assert.equal(s.counts.rain,mobile?90:155);assert(s.counts.ripples>0);assert.equal(s.counts.breath,0);assert.equal(s.counts.footprints,0);
    c.update(.016,{...input,weather:'Freezing',phase:'night',day:9});s=c.debugState();assert.equal(s.counts.snow,Math.floor((mobile?90:155)*.5));assert.equal(s.counts.rain,0);assert.equal(s.counts.ripples,0);assert(s.counts.breath>0);
    c.update(.1,{...input,weather:'Freezing',phase:'night',day:9,reducedMotion:true});s=c.debugState();assert.equal(s.counts.snow,0);assert.equal(s.counts.rain,0);assert.equal(s.counts.ripples,0);assert.equal(s.counts.breath,0);assert.equal(s.counts.smoke,0);assert.equal(s.counts.powderPatches,0,'reduced motion clears stale powder immediately');assert(Math.abs(s.sunIntensity-Weather.visualProfile('Freezing','night',false).sun[1])<1e-9);
    c.update(.1,{...input,weather:'Snow',phase:'afternoon',day:9,reducedMotion:true});s=c.debugState();assert.equal(s.snowAccumulation,s.snowAccumulationTarget);assert.equal(s.counts.powderPatches,mobile?12:20,'static reduced-motion powder');
    c.update(.1,{...input,indoors:true,weather:'Rain',phase:'night',day:10});s=c.debugState();assert(!s.visible);assert(Object.values(s.counts).every(x=>x===0));assert.equal(f.scene.fog,f.originalFog,'interior original fog restored');
    c.update(.1,{...input,weather:'Rain',phase:'night',day:10});assert(c.debugState().visible);assert.equal(c.debugState().counts.rain,mobile?90:155);
    c.update(.1,{...input,playing:false});assert(!c.debugState().visible);
  } finally { Math.random=oldRand; }
  c.dispose();assert(!f.scene.getObjectByName('ambient-weather-fx'));assert.equal(f.scene.fog,f.originalFog);assert.equal(f.lights.sun.intensity,1.1);assert.equal(f.lamp.material.opacity,.9);c.dispose();
}
console.log('world-weather.test.cjs: 9 distinct palettes, bounded precipitation/effects, reduced motion, room visibility and no gameplay RNG passed');
