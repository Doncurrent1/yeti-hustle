// Structural smoke test of actual Three geometries without a WebGL context.
const fs=require('fs'), vm=require('vm'), assert=require('node:assert/strict');
require('../assets/three.min.js');const THREE=global.THREE;
const html=fs.readFileSync('index.html','utf8');
const noop=()=>{};
const mkctx=()=>new Proxy({}, {get(_,key){if(key==='createRadialGradient')return ()=>({addColorStop:noop});return noop;},set(){return true;}});
const doc={createElement(){return {getContext:mkctx}}};
const ctx=vm.createContext({THREE,console,document:doc,window:{},S:{equipped:[],homeTier:0},OUTFITS:['cap','scarf','shades','chain','crown'].map(id=>({id})),rand:(a,b)=>(a+b)/2,pick:a=>a[0]});
const visual=html.slice(html.indexOf('/* ---------------- Three.js town'),html.indexOf('function initScene()'));
vm.runInContext(visual,ctx);
vm.runInContext('scene=new THREE.Scene();buildTown();',ctx);
assert.equal(ctx.LOCATIONS.length,5);
assert.deepEqual([...ctx.LOCATIONS.map(l=>l.id)],['home','gigs','bank','market','hangout']);
const hero=ctx.yeti;
assert(hero.isGroup);
for(const name of ['head','torso','legL','legR','armL','armR','flame','sparks','conceptScarf'])assert(ctx.yetiParts[name]?.isGroup,name);
const meshes=[];
hero.traverse(x=>{if(x.isMesh)meshes.push(x)});
assert(meshes.some(m=>m.geometry.type==='IcosahedronGeometry'));
assert(meshes.some(m=>m.geometry.type==='BufferGeometry'));
assert(meshes.length>=70);
const town=ctx.window.__alpineTown;
assert(town.visible);
assert.equal(ctx.window.__homeModels.length,3);
for(let i=0;i<3;i++)assert(ctx.window.__homeModels[i].children.length>10);
assert.equal(ctx.terrainHeight(-12,-3),1.85);assert.equal(ctx.terrainHeight(-2,-15),2.5);assert.equal(ctx.terrainHeight(3,4),0);assert(ctx.terrainHeight(-7,-3)>0&&ctx.terrainHeight(-7,-3)<1.85);assert(ctx.groundMesh.geometry.attributes.position.count>1000);
const before=hero.position.clone();
for(const room of ['home','bank','market','hangout']){
 vm.runInContext('enterRoom('+JSON.stringify(room)+')',ctx);
 assert(ctx.activeRoom?.isGroup);assert(!town.visible);
 assert(ctx.activeRoom.children.length>20);
 vm.runInContext('leaveRoom()',ctx);
 assert(town.visible);
 assert.equal(hero.position.distanceTo(before),0);
}
vm.runInContext('enterRoom("home");enterRoom("gigs")',ctx);assert.equal(ctx.activeRoom,null);assert(town.visible);
vm.runInContext('S.equipped=["scarf"];refreshOutfitVisuals()',ctx);
assert(ctx.yetiParts.outfits.scarf.visible);assert(!ctx.yetiParts.conceptScarf.visible);
console.log('design-models.test.cjs: actual Three geometry, five targets, three cabin models, room transitions and clothing assertion passed (no browser/render claim)');
