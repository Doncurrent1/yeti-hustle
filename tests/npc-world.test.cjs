// Living NPC visual simulation against actual approved scene, not synthetic movement mocks.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
require('../assets/three.min.js');const THREE=global.THREE,NPC=require('../js/yeti-npcs.js');
const html=fs.readFileSync('index.html','utf8'),noop=()=>{};
const ctx=vm.createContext({THREE,console,document:{createElement(){return {getContext:()=>new Proxy({}, {get(_,key){if(key==='createRadialGradient')return ()=>({addColorStop:noop});return noop;},set(){return true;}})}}},window:{},S:{equipped:[],homeTier:0},OUTFITS:['cap','scarf','shades','chain','crown'].map(id=>({id})),rand:(a,b)=>(a+b)/2,pick:a=>a[0]});
require('./geometry-runtime.cjs')(ctx);
vm.runInContext(html.slice(html.indexOf('/* ---------------- Three.js town'),html.indexOf('function initScene()')),ctx);vm.runInContext('scene=new THREE.Scene();buildTown();',ctx);
const opts={THREE,scene:ctx.scene,makeModel:ctx.buildYeti,scale:ctx.CANONICAL_YETI_SCALE,locations:()=>ctx.LOCATIONS,pathFor:ctx.locationPath,surfaceHeight:ctx.surfaceHeight,viewportWidth:()=>390};
const manager=NPC.create(opts);let state={playing:true,day:1,phase:'morning',weather:'Snow',room:null,player:{x:-8,z:0},reducedMotion:false};
for(const loc of ctx.LOCATIONS){let trail=NPC.safeTrail(ctx.locationPath(loc),ctx.LOCATIONS);assert(trail.length>=3,loc.id);for(let i=1;i<trail.length;i++)assert(NPC.clearSegment(trail[i-1],trail[i],p=>NPC.outsideFree(p,ctx.LOCATIONS)));}
manager.update(.016,state);let snap=manager.snapshot();assert(snap.active.length>=2&&snap.active.length<=4);assert(snap.active.some(a=>a.activity==='walk'));assert(snap.active.some(a=>a.role==='courier'));
const pedestrian=manager.actorGroups().find(g=>g.userData.npc.activity==='walk');ctx.scene.updateMatrixWorld(true);let pr=new THREE.Raycaster(pedestrian.position.clone().add(new THREE.Vector3(0,3,0)),new THREE.Vector3(0,-1,0));let picked=manager.interact(pr);assert(picked&&picked.section===null&&picked.world.length===2);assert(!manager.greet(picked,{x:99,z:99}));assert(manager.greet(picked,{x:picked.world[0]+.5,z:picked.world[1]}));
let before=snap.active.map(a=>[a.x,a.z]);for(let i=0;i<100;i++)manager.update(.016,state);snap=manager.snapshot();assert(snap.active.some((a,i)=>a.activity==='walk'&&Math.hypot(a.x-before[i][0],a.z-before[i][1])>.15));
for(const a of snap.active.filter(a=>a.activity==='walk')){assert(NPC.outsideFree(a,ctx.LOCATIONS));assert(Math.abs(a.y-ctx.surfaceHeight(a.x,a.z))<.06);}
function visibleMeshes(g){let n=0;g.traverseVisible(o=>{if(o.isMesh)n++;});return n;}
const heroDraws=visibleMeshes(ctx.yeti),npcDraws=manager.actorGroups().map(visibleMeshes);assert(npcDraws.every(n=>n<heroDraws),`${npcDraws} vs ${heroDraws}`);
console.log('hero visible meshes',heroDraws,'NPC visible meshes',npcDraws);
state.weather='Rain';manager.update(.016,state);assert(manager.snapshot().active.length<=3);state.phase='night';manager.update(.016,state);assert(manager.snapshot().active.some(a=>a.role==='nightWatch'));
state.reducedMotion=true;let paused=manager.snapshot().active.map(a=>[a.x,a.z]);for(let i=0;i<50;i++)manager.update(.016,state);assert.deepEqual(manager.snapshot().active.map(a=>[a.x,a.z]),paused);state.reducedMotion=false;
for(const [id,floor] of [['market',1],['bank',1],['hangout',1],['hangout',2],['home',1]]){
 vm.runInContext(`enterRoom('${id}',${floor})`,ctx);state.room=ctx.activeRoom;state.player=ctx.yeti.position;manager.update(.016,state);snap=manager.snapshot();assert.equal(snap.room,id);assert(snap.active.length<=(['bank','market'].includes(id)?6:id==='hangout'&&floor===1?4:3));
 if(id==='home'){assert.equal(snap.active.length,0);}else{assert(snap.active.length>=2);assert(manager.actorGroups().every(g=>Math.abs(g.scale.x-.227)<1e-8&&g.parent!==ctx.activeRoom));}
 if(id==='market'||id==='bank'||id==='hangout'&&floor===1){let attendant=manager.actorGroups().find(g=>g.userData.npc.section);assert(attendant);if(id==='market'||id==='bank')assert(Math.abs(attendant.position.y-.24)<1e-6);ctx.scene.updateMatrixWorld(true);let origin=attendant.position.clone().add(new THREE.Vector3(0,3,0)),ray=new THREE.Raycaster(origin,new THREE.Vector3(0,-1,0));let found=manager.interact(ray);assert(found,`${id} attendant must be ray-hittable`);assert(found.approach.length===2);}
 if(id==='hangout'&&floor===2){assert(snap.active.some(a=>a.activity==='treadmill'));assert(snap.active.some(a=>a.role==='supporter'&&a.stage));let target=manager.reserveGym();assert(target&&NPC.roomFree(ctx.activeRoom,{x:target[0],z:target[1]},.20));assert(manager.snapshot().reserved);const wp=NPC.localToWorld(ctx.activeRoom,{x:target[0],z:target[1]});assert(manager.snapshot().active.every(a=>Math.hypot(a.x-wp.x,a.z-wp.z)>=.65));manager.releaseEquipment();assert(!manager.snapshot().reserved);let cardio=manager.reserveEquipment(ctx.activeRoom,'treadmill');assert(cardio&&NPC.roomFree(ctx.activeRoom,{x:cardio[0],z:cardio[1]},.20));assert.equal(manager.snapshot().reserved,'treadmill');assert(!manager.snapshot().active.some(a=>a.activity==='treadmill'));manager.releaseEquipment();assert(manager.snapshot().active.some(a=>a.activity==='treadmill'));}
 vm.runInContext('leaveRoom()',ctx);state.room=null;state.player=ctx.yeti.position;manager.update(.016,state);assert.equal(manager.snapshot().room,null);
}
// Severe-load two-person indoor schedules: real route progression, no collisions,
// no queueing on the central player entry, actual seat mount/rotation and return.
for(const [id,floor] of [['market',1],['bank',1],['hangout',2]]){
 vm.runInContext(`enterRoom('${id}',${floor})`,ctx);const room=ctx.activeRoom,sim=NPC.create(opts),env={playing:true,day:1,phase:'morning',weather:'Snow',room,player:ctx.yeti.position,reducedMotion:false,frameDt:.08};
 for(let i=0;i<5;i++)sim.update(.05,env);assert.equal(sim.snapshot().cap,2);
 const visits=new Set(),seats=new Set();let last=null;
 for(let i=0;i<1350;i++){
  sim.update(.05,env);const a=sim.snapshot().active.find(v=>v.stage);assert(a,`${id} must have moving visitor at cap2`);const local=NPC.worldToLocal(room,a);visits.add(a.stage+'/'+a.mode);
  if(a.mode==='walk'||a.mode==='dwell'){assert(NPC.roomFree(room,local,.22),`${id} visitor clips furniture at ${JSON.stringify(local)}`);assert(Math.hypot(a.x-env.player.x,a.z-env.player.z)>=.62,'Visitor overlaps player entry');if(last&&last.mode==='walk'&&!last.exited)assert(Math.hypot(a.x-last.x,a.z-last.z)<.14,'Visitor teleported while walking');}
  if(a.mode==='seated'){assert(a.seat&&NPC.roomDistance(room,local,{x:a.seat[0],z:a.seat[1]})<.025);assert(Math.abs(a.y-(.40-.90*.227))<.03);seats.add(a.seat.join(','));}
  last=a;
 }
 assert(visits.has('arrive/dwell')&&visits.has('depart/departed'),`${id} must actually arrive and leave: ${[...visits]}`);
 if(id==='bank'||id==='market'){assert(visits.has('queue/dwell'));assert(visits.has(id==='bank'?'statement/dwell':'trade/dwell'));if(id==='market')assert(visits.has('browse/dwell'));}
 if(id==='hangout'){assert(visits.has('seat/seated')&&visits.has('seat/unmount'),`${id}/${floor} never occupied and left chair`);assert(seats.size>=2,`No rotating chair: ${[...seats]}`);}
 console.log('indoor schedule',id,floor,[...visits],`seats=${[...seats]}`);sim.dispose();vm.runInContext('leaveRoom()',ctx);
}
// Ground-floor traffic now reserves the two lowest-budget slots for staff.
// At normal mobile cap4, two staggered visitors use actual authored itineraries.
ctx.window.YetiRoomLifestyle=require('../js/yeti-room-lifestyle.js');
vm.runInContext("enterRoom('hangout',1)",ctx);
{
 const room=ctx.activeRoom,sim=NPC.create(opts),env={playing:true,day:1,phase:'morning',weather:'Snow',room,player:ctx.yeti.position,reducedMotion:false,frameDt:.016};
 sim.update(.05,env);assert.equal(sim.snapshot().cap,4);let seen=new Set(),seats=new Set(),last=new Map(),ordered=false;
 for(let i=0;i<3600;i++){sim.update(.05,env);const snap=sim.snapshot();assert(snap.active.length<=4);
  for(const a of snap.active.filter(v=>v.flow&&!v.exited)){const key=snap.active.indexOf(a)+'/'+a.flow+'/'+a.visit,local=NPC.worldToLocal(room,a);seen.add(a.stage+'/'+a.mode);ordered||=a.ordered;
   if(a.mode==='walk'||a.mode==='dwell'){assert(NPC.roomFree(room,local,.22),'shop/cafe visitor clips furniture');assert(Math.hypot(a.x-env.player.x,a.z-env.player.z)>=.62,'visitor overlaps entry');const p=last.get(key);if(p&&p.mode==='walk')assert(Math.hypot(a.x-p.x,a.z-p.z)<.14,'visitor teleported while walking '+JSON.stringify([p,a]));}
   if(a.mode==='seated'){assert(a.seat&&NPC.roomDistance(room,local,{x:a.seat[0],z:a.seat[1]})<.025);seats.add(a.seat.join(','));}
   last.set(key,a);
  }
 }
 const flow=sim.customerFlowSnapshot();assert(flow.arrivalCount>1&&flow.departureCount>0&&flow.completedOrders>0,JSON.stringify(flow));assert(ordered&&seats.size>=1,JSON.stringify([...seen]));
 // Reserve an occupied real chair only after visible departure, and maintain
 // reservation across weather changes. Normal mobile budget remains four.
 let found=null;for(let i=0;i<2400;i++){sim.update(.05,env);found=sim.snapshot().active.find(a=>a.mode==='seated'&&a.seat);if(found)break;}assert(found);const seat=found.seat.slice();assert.equal(sim.reserveSeat(room,seat),false,'Cannot reserve occupied chair');
 let accepted=false;for(let i=0;i<180;i++){sim.update(.05,env);if(sim.reserveSeat(room,seat)){accepted=true;break;}}assert(accepted,'Seat did not become free');assert.deepEqual(Array.from(sim.snapshot().seatReserved),Array.from(seat));
 env.weather='Rain';for(let i=0;i<800;i++){sim.update(.05,env);assert(!sim.snapshot().active.some(a=>a.seat&&a.seat[0]===seat[0]&&a.seat[1]===seat[1]),'Reserved seat reoccupied');}sim.releaseSeat();assert(!sim.snapshot().seatReserved);
 const before=sim.customerFlowSnapshot();for(let i=0;i<5;i++)sim.update(.05,{...env,frameDt:.18});assert.equal(sim.snapshot().cap,2);assert(sim.snapshot().active.every(a=>a.section&&!a.flow),'severe load retains staff and drops visitors');assert.equal(sim.customerFlowSnapshot().departureCount,before.departureCount,'quality drop is not fabricated departure');
 console.log('Ground-floor actual traffic',flow,[...seats]);sim.dispose();vm.runInContext('leaveRoom()',ctx);
}
delete ctx.window.YetiRoomLifestyle;
const outdoorSeat=NPC.create(opts),outsideState={playing:true,day:1,phase:'morning',weather:'Snow',room:null,player:{x:-8,z:0},frameDt:.016};outdoorSeat.update(.016,outsideState);assert(!outdoorSeat.reserveOutdoorSeat({x:5.5,z:6}));assert(outdoorSeat.reserveOutdoorSeat({x:8,z:-5}));outdoorSeat.releaseSeat();outdoorSeat.dispose();
// Desktop seven-slot rebuild uses unique roles and clear starts even when paths are shared.
const desktop=NPC.create(Object.assign({},opts,{viewportWidth:()=>1280}));desktop.update(.016,Object.assign({},state,{day:1,phase:'morning',weather:'Snow',room:null,player:{x:-8,z:0}}));const da=desktop.snapshot().active;assert(da.length>=5);assert.equal(new Set(da.map(a=>a.role)).size,da.length);for(let i=0;i<da.length;i++)for(let j=i+1;j<da.length;j++)assert(Math.hypot(da[i].x-da[j].x,da[i].z-da[j].z)>=.79,JSON.stringify([da[i],da[j]]));desktop.dispose();
// Actual raw frame timing makes severe slowdown degrade within five slow frames.
const fast=NPC.create(opts),perfState=Object.assign({},state,{day:1,phase:'morning',weather:'Snow',room:null,player:{x:-8,z:0},frameDt:.016});fast.update(.016,perfState);assert.equal(fast.snapshot().cap,4);fast.actorGroups().forEach(g=>g.traverseVisible(o=>{if(o.isMesh)assert.equal(o.castShadow,false)}));
for(let i=0;i<5;i++)fast.update(.025,Object.assign({},perfState,{frameDt:.18}));assert.equal(fast.snapshot().cap,2);assert.equal(fast.snapshot().active.length,2);assert.equal(fast.snapshot().qualityLevel,2);
// Cull only rendering, never actor occupancy or route advancement, then show them again.
const camera=new THREE.OrthographicCamera(-2,2,2,-2,.1,100);camera.position.set(100,5,100);camera.lookAt(105,0,105);camera.updateProjectionMatrix();camera.updateMatrixWorld();
const beforeCull=fast.snapshot().active.map(a=>[a.x,a.z]);for(let i=0;i<20;i++)fast.update(.025,Object.assign({},perfState,{frameDt:.025,camera}));assert.equal(fast.snapshot().active.length,2);assert.equal(fast.snapshot().renderedCount,0);assert.equal(fast.actorGroups().length,0);assert(fast.snapshot().active.some((a,i)=>Math.hypot(a.x-beforeCull[i][0],a.z-beforeCull[i][1])>.08));
const target=fast.snapshot().active[0];camera.position.set(target.x+5,target.y+5,target.z+5);camera.lookAt(target.x,target.y+.5,target.z);camera.updateMatrixWorld();for(let i=0;i<10;i++)fast.update(.026,Object.assign({},perfState,{frameDt:.026,camera}));assert(fast.snapshot().renderedCount>=1);assert(fast.actorGroups().length>=1);
for(let i=0;i<375;i++)fast.update(.016,perfState);assert(fast.snapshot().qualityLevel<2,'Recovery takes several seconds of healthy frames');fast.dispose();
const maxPool=manager.snapshot().pool;for(let i=0;i<300;i++)manager.update(.055,state);assert(manager.snapshot().cap<=3);assert(manager.snapshot().pool<=Math.max(4,maxPool));state.playing=false;manager.update(.016,state);assert.equal(manager.actorGroups()[0]?.parent.visible,false);manager.dispose();assert.equal(manager.snapshot().pool,0);
console.log('NPC world PASS: authored terrain routes, movement, phase/weather, Concept C mesh batching, public room activities, attendant ray interaction, equipment reservation, private Home and lifecycle cleanup');

// Full 5-actor desktop rotation: cardio pauses, weights, safe floor exercise,
// spectator reactions, and persistent mutual exclusion of reserved equipment.
vm.runInContext("enterRoom('hangout',2)",ctx);const fullGym=NPC.create({...opts,viewportWidth:()=>1280});const gymRoom=ctx.activeRoom,gymEnv={playing:true,day:2,phase:'afternoon',weather:'Snow',room:gymRoom,player:ctx.yeti.position,frameDt:.016};let gymActivities=new Set(),fanActivities=new Set();for(let i=0;i<2000;i++){fullGym.update(.05,gymEnv);for(const a of fullGym.snapshot().active){if(a.equipment)gymActivities.add(a.activity);if(a.role==='supporter')fanActivities.add(a.activity);}
 const prone=fullGym.actorGroups().find(g=>g.userData.npc.activity==='pushup');if(prone){ctx.scene.updateMatrixWorld(true);/* Box3.setFromObject(rig) includes hidden pooled accessories. Check the actual rendered pose against every solid furniture obstacle, keeping the collision assertion. */ const bounds=new THREE.Box3();prone.traverseVisible(o=>{if(o.isMesh)bounds.union(new THREE.Box3().setFromObject(o))});assert(!bounds.isEmpty(),'Prone must have visible geometry');const lo=NPC.worldToLocal(gymRoom,bounds.min),hi=NPC.worldToLocal(gymRoom,bounds.max);for(const [x,z,w,d] of gymRoom.userData.obstacles){assert(!(lo.x<x+w/2&&hi.x>x-w/2&&lo.z<z+d/2&&hi.z>z-d/2),`Prone pose intersects furniture: ${JSON.stringify([lo,hi,x,z,w,d])}`);}}
}for(const action of ['treadmill','strength','stretch','rest','pushup'])assert(gymActivities.has(action),`Missing gym rotation ${action}: ${[...gymActivities]}`);for(const action of ['cheer','celebrate','disappointed'])assert(fanActivities.has(action),`Missing fan reaction ${action}`);
for(const kind of ['strength','treadmill']){assert(fullGym.reserveEquipment(gymRoom,kind));for(let i=0;i<250;i++){fullGym.update(.05,gymEnv);assert(!fullGym.snapshot().active.some(a=>a.equipment===kind),`Reserved equipment occupied ${kind}`);}fullGym.releaseEquipment();}
console.log('Gym rotation:',[...gymActivities],'spectator:',[...fanActivities]);fullGym.dispose();vm.runInContext('leaveRoom()',ctx);
for(const id of ['bank','market']){vm.runInContext(`enterRoom('${id}',1)`,ctx);const sim=NPC.create(opts),env={playing:true,day:1,phase:'morning',weather:'Snow',room:ctx.activeRoom,player:ctx.yeti.position,frameDt:.08};let carried=false;for(let i=0;i<700;i++){sim.update(.05,env);if(sim.snapshot().active.some(a=>a.carrying&&a.stage==='depart'))carried=true;}assert(carried,`${id} customer fails to carry after trade`);sim.dispose();vm.runInContext('leaveRoom()',ctx);}

// Adverse-weather trips reach an actual public calibrated doorway before a visual indoor pause.
const sheltered=NPC.create({...opts,viewportWidth:()=>1280}),rainEnv={playing:true,day:1,phase:'morning',weather:'Rain',room:null,player:{x:-8,z:0},frameDt:.016};let sawShelter=false,sawReturn=false,priorSheltered=new Set();for(let i=0;i<2600;i++){sheltered.update(.05,rainEnv);for(const a of sheltered.snapshot().active){if(a.sheltering){sawShelter=true;priorSheltered.add(a.role);assert(a.exited);assert(ctx.LOCATIONS.some(l=>['bank','market','hangout'].includes(l.id)&&Math.hypot(l.door[0]-a.x,l.door[1]-a.z)<.35));}else if(priorSheltered.has(a.role)&&!a.exited)sawReturn=true;}}assert(sawShelter&&sawReturn,'Weather shelter needs actual doorway arrival and return');sheltered.dispose();
const social=NPC.create({...opts,viewportWidth:()=>1280});social.update(.016,{...rainEnv,weather:'Snow',phase:'afternoon'});const groups=social.snapshot().active.filter(a=>a.role.startsWith('socialGuest'));assert.equal(groups.length,2,'Paired outdoor social group must fit approved plaza');assert(Math.hypot(groups[0].x-groups[1].x,groups[0].z-groups[1].z)>.8);social.dispose();

// Busy commercial halls: three distinctly staffed stations and staggered visits;
// actual room geometry, with side queues leaving the centre service lane open.
ctx.window.YetiRoomHomeCommercial=require('../js/yeti-room-home-commercial.js');
for(const width of [390,1280])for(const id of ['bank','market']){
 vm.runInContext(`enterRoom('${id}',1)`,ctx);const room=ctx.activeRoom,sim=NPC.create({...opts,viewportWidth:()=>width}),env={playing:true,day:1,phase:'morning',weather:'Snow',room,player:ctx.yeti.position,frameDt:.016};
 sim.update(.05,env);const staff=sim.serviceCounters();assert.equal(staff.length,3);assert.equal(new Set(staff.map(a=>a.approach[0])).size,3);assert.equal(sim.snapshot().cap,width<768?6:7);
 let busy=false,peak=0,queue=false,served=false;
 for(let i=0;i<2300;i++){sim.update(.05,env);const snap=sim.snapshot(),visible=snap.active.filter(a=>!a.exited);peak=Math.max(peak,visible.length);busy||=sim.serviceCounters().some(a=>a.busy);queue||=visible.some(a=>a.stage==='queue'&&a.mode==='dwell');served||=visible.some(a=>a.stage===(id==='bank'?'statement':'trade')&&a.mode==='dwell');for(const a of visible.filter(v=>v.flow&&['walk','dwell'].includes(v.mode)))assert(NPC.roomFree(room,NPC.worldToLocal(room,a),.22));}
 assert(peak>=5&&busy&&queue&&served,JSON.stringify({width,id,peak,busy,queue,served}));assert(!sim.serviceCounters().find(a=>a.approach[0]===0).busy,'central counter kept clear');
 for(let i=0;i<5;i++)sim.update(.05,{...env,frameDt:.18});assert.equal(sim.snapshot().cap,2);assert.equal(sim.serviceCounters().length,1);
 console.log('Commercial service lanes',width,id,{peak,busy,queue,served});sim.dispose();vm.runInContext('leaveRoom()',ctx);
}
