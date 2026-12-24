const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
require('../assets/three.min.js');const THREE=global.THREE,NPC=require('../js/yeti-npcs.js');
const html=fs.readFileSync('index.html','utf8'),noop=()=>{};
const ctx=vm.createContext({THREE,console,document:{createElement(){return {getContext:()=>new Proxy({}, {get(_,key){if(key==='createRadialGradient')return ()=>({addColorStop:noop});return noop;},set(){return true;}})}}},window:{},S:{equipped:[],homeTier:0},OUTFITS:['cap','scarf','shades','chain','crown'].map(id=>({id})),rand:(a,b)=>(a+b)/2,pick:a=>a[0]});
require('./geometry-runtime.cjs')(ctx);
vm.runInContext(html.slice(html.indexOf('/* ---------------- Three.js town'),html.indexOf('function initScene()')),ctx);
vm.runInContext('scene=new THREE.Scene();buildTown();',ctx);
function colors(g){let vals=new Set();g.traverseVisible(m=>{if(m.isMesh&&m.material?.color)vals.add(m.material.color.getHex());});return vals;}
function meshes(g){let n=0;g.traverseVisible(m=>{if(m.isMesh)n++;});return n;}
const hero=ctx.yeti,base=colors(hero);assert(base.has(0xe95c21)&&base.has(0xf6f3fc)&&base.has(0xe5e0ef),'Hero original scarf and layered white fur intact');
const opts={THREE,scene:ctx.scene,makeModel:ctx.buildYeti,scale:ctx.CANONICAL_YETI_SCALE,locations:()=>ctx.LOCATIONS,pathFor:ctx.locationPath,surfaceHeight:ctx.surfaceHeight,viewportWidth:()=>1280};
const manager=NPC.create(opts),env={playing:true,day:1,phase:'morning',weather:'Snow',room:null,player:{x:-8,z:0},reducedMotion:true};
manager.update(.016,env);let active=manager.actorGroups();assert(active.length>=5);
const paletteNames=new Set(active.map(g=>g.userData.npc.palette)),wardrobe=new Set(active.map(g=>g.userData.npc.wardrobe));assert.equal(paletteNames.size,active.length);assert(wardrobe.size>=3);
const expected={ice:[0xadd7e4,0x6b9ab7,0x93c2d5],lilac:[0xd1bae9,0x9a80b3,0xc3a9dd],amber:[0xf1d69d,0xb79159,0xe3c38b],rose:[0xe9b3c8,0xb2769b,0xd8a0b6],mint:[0xa4d3c0,0x628d8e,0x8cbeae],slate:[0xb3bdd1,0x75829e,0xa1acc4],cream:[0xf7e8d4,0xccb8a8,0xe6d3bb]};
for(const g of active){const c=colors(g),m=g.userData.npc;for(const tint of expected[m.palette])assert(c.has(tint),m.palette+' missing actual tuft or fringe '+tint.toString(16));assert(!c.has(0xe95c21)&&!c.has(0xf6f3fc)&&!c.has(0xe5e0ef),'No hero scarf or legacy white tufts on NPC');assert.equal(g.scale.x,.227);assert(meshes(g)<meshes(hero));}
const stable=new Map(active.map(g=>[g,g.userData.npc.palette]));
for(const [id,floor,kind] of [['bank',1,'vest'],['market',1,'apron'],['hangout',2,'jersey']]){
 vm.runInContext('enterRoom('+JSON.stringify(id)+','+floor+')',ctx);env.room=ctx.activeRoom;env.player=ctx.yeti.position;manager.update(.016,env);
 const roles=manager.actorGroups();assert(roles.some(g=>g.userData.npc.wardrobe===kind));for(const g of roles){if(stable.has(g))assert.equal(g.userData.npc.palette,stable.get(g));assert.equal(g.scale.x,.227);}
}
assert.deepEqual(colors(hero),base,'NPC styling cannot mutate hero material colors');
manager.dispose();
console.log('Resident variation PASS:',[...paletteNames], [...wardrobe], 'real tuft/fringe materials, role silhouette, stable pool palette, hero unchanged');
