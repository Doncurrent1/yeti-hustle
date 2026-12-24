// Actual Three geometry, approved local bounds, door sizes and route safety.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
require('../assets/three.min.js');const THREE=global.THREE;
const html=fs.readFileSync('index.html','utf8'),noop=()=>{};
const mkctx=()=>new Proxy({}, {get(_,key){if(key==='createRadialGradient')return ()=>({addColorStop:noop});return noop;},set(){return true;}});
const doc={createElement(){return {getContext:mkctx}}};
const ctx=vm.createContext({THREE,console,document:doc,window:{YetiRoomHomeCommercial:require('../js/yeti-room-home-commercial.js'),YetiRoomLifestyle:require('../js/yeti-room-lifestyle.js')},S:{equipped:[],homeTier:0},OUTFITS:['cap','scarf','shades','chain','crown'].map(id=>({id})),rand:(a,b)=>(a+b)/2,pick:a=>a[0],doorTransitionActive:false,toast(){throw Error('Route blocked')},walkTo(x,z){ctx.walkTarget={x,z}}});
require('./geometry-runtime.cjs')(ctx);
vm.runInContext(html.slice(html.indexOf('/* ---------------- Three.js town'),html.indexOf('function initScene()')),ctx);
vm.runInContext(html.slice(html.indexOf('function refreshHomeVariant()'),html.indexOf('function panelHome(')),ctx);
vm.runInContext('scene=new THREE.Scene();buildTown();',ctx);
function near(a,b,eps=.015){assert(Math.abs(a-b)<=eps,`Actual ${a} not within ${eps} of ${b}`)}
function dims(o){return new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3())}
function neutral(group,fn){const rot=group.rotation.clone();const homeParent=group.parent===ctx.window.__homeGroup;const parentRot=homeParent?group.parent.rotation.clone():null;if(homeParent)group.parent.rotation.set(0,0,0);group.rotation.set(0,0,0);ctx.scene.updateMatrixWorld(true);try{return fn()}finally{group.rotation.copy(rot);if(homeParent)group.parent.rotation.copy(parentRot);ctx.scene.updateMatrixWorld(true)}}
function envelope(group,expected){neutral(group,()=>{const d=dims(group);[d.x,d.z,d.y].forEach((v,i)=>near(v,expected[i],.02))})}
function measuredDoor(group,geometrySize,expected){
 const door=group.children.find(o=>o.isMesh&&o.geometry?.parameters?.width===geometrySize[0]&&o.geometry.parameters.height===geometrySize[1]&&o.geometry.parameters.depth===geometrySize[2]);assert(door,'Door mesh not found');
 ctx.scene.updateMatrixWorld(true);
 const point=door.localToWorld(new THREE.Vector3()),width=point.distanceTo(door.localToWorld(new THREE.Vector3(geometrySize[0],0,0))),height=point.distanceTo(door.localToWorld(new THREE.Vector3(0,geometrySize[1],0)));
 near(width,expected[0]);near(height,expected[1]);
}
const hero=ctx.yeti;near(hero.scale.x,.227,.000001);const yaw=hero.rotation.y;hero.rotation.y=0;ctx.scene.updateMatrixWorld(true);near(dims(hero).y,1,.02);hero.rotation.y=yaw;
const f=ctx.window.__benchmarkFacades;
for(const [id,expected,doorGeom,doorSize] of [
 ['gigs',[3.5,1,3],null,null],['bank',[7,6,5],[.8,1.7,.12],[1.75,2]],['market',[8,6,5.5],[.87,1.68,.16],[2,2]],['hangout',[7.5,8,6.5],[.86,1.75,.16],[2,2]]
]){envelope(f[id],expected);if(doorGeom)measuredDoor(f[id],doorGeom,doorSize)}
for(const [i,expected] of [[0,[3.5,4,3.75]],[1,[6,5,5]],[2,[5.5,6,6.5]]]){const m=ctx.window.__homeModels[i];envelope(m,expected);measuredDoor(m,[.85,1.6,.16],[1,1.5]);}
const saved=hero.position.clone();
for(const [id,floor,targets] of [
 ['home',1,[[2.1,-.5],[-2.9,1.65],[.5,3]]],['market',1,[[0,-.15],[.5,3]]],['bank',1,[[0,-.15],[.5,3]]],['hangout',1,[[-2,0],[2.5,0],[3.5,-1],[.5,3]]],['hangout',2,[[-2,-.75],[0,1.65],[2.25,1.25],[3.7,3],[.5,3]]]
]){
 vm.runInContext(`enterRoom('${id}',${floor})`,ctx);near(hero.scale.x,.227,.000001);
 const r=ctx.activeRoom,spec=ctx.WORLD_BENCHMARK[id];near(r.scale.x,id==='hangout'?(floor===1?1.05:1.25):id==='market'||id==='bank'?1.14:id==='home'?.82:1);near(r.scale.z,id==='hangout'&&floor===1?.95:id==='home'?.84:1);assert(r.userData.roomPropInventory);
 for(const [x,z] of targets){vm.runInContext(`roomWalk(${x},${z},()=>{})`,ctx);const last=ctx.routeQueue.at(-1)||ctx.walkTarget;assert(last);const local=ctx.roomLocal(last.x,last.z);assert(ctx.roomFree(local.x,local.z),`Blocked route goal ${id} ${x},${z}`);hero.position.x=last.x;hero.position.z=last.z;}
 vm.runInContext('leaveRoom()',ctx);near(hero.position.distanceTo(saved),0,.00001);near(hero.scale.x,.227,.000001);
}
for(const tier of [2,3,0]){ctx.S.homeTier=tier;vm.runInContext('refreshHomeVariant()',ctx);const loc=ctx.LOCATIONS.find(l=>l.id==='home'),n=tier>=3?2:tier>=2?1:0,spec=ctx.HOME_BENCHMARKS[n];assert.equal(loc.footprint,spec);assert(ctx.window.__homeModels[n].visible);assert(ctx.window.__benchmarkFacades.home===ctx.window.__homeModels[n]);vm.runInContext('enterRoom("home")',ctx);near(ctx.activeRoom.scale.x,tier>=3?1.08:tier>=2?.99:.82);near(ctx.activeRoom.scale.z,tier>=3?1:tier>=2?.96:.84);assert(ctx.activeRoom.userData.roomPropInventory);near(hero.scale.x,.227);vm.runInContext('leaveRoom()',ctx);}
console.log('World scale regression: actual 1Y hero, all seven exterior tiers/envelopes, six exact door panels, free room routes and repeated transitions PASS');
