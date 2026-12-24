const assert=require('node:assert/strict');
const C=require('../js/yeti-context-dialogue.js'),W=require('../js/yeti-world-interactions.js');
require('../assets/three.min.js');const T=global.THREE;
const H=require('../js/yeti-room-home-commercial.js'),L=require('../js/yeti-room-lifestyle.js');

// Actual room builders, actual local coordinate/scale, and the game's .5
// grid / height-step constraints. Reject any target without a traversable
// candidate rather than inventing a teleport.
function free(r,x,z){const px=.20/r.userData.sx,pz=.20/r.userData.sz;return x>=-4.25&&x<=4.25&&z>=-3.15&&z<=3.35&&!r.userData.obstacles.some(v=>Math.abs(x-v[0])<v[2]/2+px&&Math.abs(z-v[1])<v[3]/2+pz);}
function canRoute(r,goal){const cells=[];for(let x=-4;x<=4;x+=.5)for(let z=-3;z<=3;z+=.5)if(free(r,x,z))cells.push([x,z]);
 const nearest=p=>cells.reduce((best,c)=>!best||Math.hypot(c[0]-p[0],c[1]-p[1])<Math.hypot(best[0]-p[0],best[1]-p[1])?c:best,null),h=(x,z)=>r.userData.floorHeight?.(x,z)||0,key=p=>p.join(','),start=nearest([.5,2.6]),end=nearest(goal);
 if(!start||!end||Math.hypot((end[0]-goal[0])*r.userData.sx,(end[1]-goal[1])*r.userData.sz)>.65)return false;
 const q=[start],seen=new Set([key(start)]),by=new Map(cells.map(c=>[key(c),c]));while(q.length){const p=q.shift();if(key(p)===key(end))return true;
  for(const [dx,dz] of [[.5,0],[-.5,0],[0,.5],[0,-.5]]){const n=by.get(key([p[0]+dx,p[1]+dz]));if(!n||seen.has(key(n)))continue;let clear=true,last=h(...p);for(let i=1;i<=5;i++){const x=p[0]+dx*i/5,z=p[1]+dz*i/5,y=h(x,z);if(!free(r,x,z)||Math.abs(y-last)>.24)clear=false;last=y;}if(clear){seen.add(key(n));q.push(n);}}
 }return false;}
function room(id,tier,floor=1){const r=new T.Group(),sx=id==='home'?(tier>=3?1.08:tier>=2?.99:.82):id==='hangout'?(floor===1?1.05:1.25):1.14,sz=id==='home'?(tier>=3?1:tier>=2?.96:.84):id==='hangout'&&floor===1?.95:1;
 r.userData={id,floor,sx,sz,obstacles:[],seats:[]};r.position.set(12,0,-7);r.scale.set(sx,1,sz);
 assert((id==='hangout'?L:H).build({THREE:T,room:r,id,homeTier:tier,floor}));return r;}
for(const [id,tier,floor] of [['home',0,1],['home',2,1],['home',3,1],['hangout',0,1],['hangout',0,2]]){
 const r=room(id,tier,floor),ts=W.targets(r,tier);assert(ts.length>0);
 for(const t of ts){const [x,z,w,d,lo,hi]=t.box,hit={point:{x:r.position.x+x*r.userData.sx,z:r.position.z+z*r.userData.sz,y:(lo+hi)/2},object:{userData:{}}};
  assert.equal(W.pick(r,tier,hit)?.id,t.id);
  assert.equal(W.pick(r,tier,{...hit,object:{userData:{seat:{}}}}),null);
  const a=W.approaches(t,(x,z)=>free(r,x,z),{x:.5,z:2.6});
  assert(a.some(p=>canRoute(r,p)),id+' '+tier+' '+floor+' no path '+t.id+' '+JSON.stringify(a));
  // Real Three ray intersection against the actual authored meshes, not only
  // arithmetic bounds. This verifies some unobscured isometric ray reaches
  // each context target without bypassing existing seat/terminal precedence.
  r.updateMatrixWorld(true);
  const cam=new T.OrthographicCamera(-10,10,10,-10,.1,120);cam.position.copy(r.position.clone().add(new T.Vector3(19,19.5,19)));cam.lookAt(r.position.clone().add(new T.Vector3(0,.6,0)));cam.updateMatrixWorld(true);
  let realHit=false;
  outer:for(const xx of [0,-.45,.45,-.8,.8])for(const zz of [0,-.45,.45,-.8,.8])for(const yy of [(lo+hi)/2,lo+.1,hi-.1,lo+(hi-lo)*.33,lo+(hi-lo)*.66]){
   const v=new T.Vector3(r.position.x+(x+xx*w)*r.userData.sx,yy,r.position.z+(z+zz*d)*r.userData.sz).project(cam),ray=new T.Raycaster();ray.setFromCamera({x:v.x,y:v.y},cam);
   const hits=ray.intersectObjects(r.children,true);if(!hits.some(h=>h.object.userData.seat||h.object.userData.directSection)&&W.pick(r,tier,hits[0])?.id===t.id){realHit=true;break outer;}
  }
  assert(realHit,'No actual unobscured geometry ray for '+t.id);
  console.log(id,tier,floor,t.id,'reachable:',a.filter(p=>canRoute(r,p)),'actual 3D ray OK');
 }
}
for(const [roomId,floor,section] of [['bank',1,'bank'],['market',1,'market'],['hangout',1,'shop'],['hangout',1,'crew'],['hangout',2,'gym'],['hangout',2,'football'],['hangout',2,'games'],['gigs',1,'gigs']]){
 const ctx={room:roomId,floor,section};assert(C.model(ctx).service);assert.equal(C.model(ctx).service.section,section);assert.equal(C.serviceFor({...ctx,room:'home'}),null);
 if(roomId==='hangout')assert.equal(C.serviceFor({...ctx,floor:3-floor}),null);
}
assert.equal(C.model({role:'guest'}).service,null);
assert.notEqual(C.model({role:'courier'}).speaker,C.model({role:'trainer'}).speaker);
assert.match(C.model({role:'guest',weather:'Freezing'}).greeting,/freezing/i);
const limiter=C.createLimiter();assert(limiter.offer({role:'banker',room:'bank',day:1},100));assert(!limiter.offer({role:'banker',room:'bank',day:1},200));assert(limiter.offer({role:'banker',room:'bank',day:2},300));assert(limiter.offer({role:'banker',room:'bank',day:2},20000));
let r=room('home',2),p={x:.5,z:2.6},callback,acted=0,blocked=false;
const it=W.create({getRoom:()=>r,getTier:()=>2,getPosition:()=>p,isFree:(x,z)=>free(r,x,z),walk:(x,z,fn)=>{callback=fn;return true;},act:()=>acted++,blocked:()=>blocked});
assert(it.start('home-warm'));callback();assert.equal(acted,0,'far-away fake arrival denied');
assert(it.start('home-warm'));let target=W.targets(r,2).find(t=>t.id==='home-warm');let approach=W.approaches(target,(x,z)=>free(r,x,z),p)[0];p={x:approach[0],z:approach[1]};callback();callback();assert.equal(acted,1,'duplicate arrival suppressed');
assert(it.start('home-warm'));it.cancel();callback();assert.equal(acted,1,'cancelled route rejected');assert(it.start('home-warm'));r=room('home',2);callback();assert.equal(acted,1,'stale room rejected');
blocked=true;assert(!it.start('home-warm'));assert(W.bookFor(1)[1].length>20);assert.notDeepEqual(W.bookFor(1),W.bookFor(2));
const parts={armL:{rotation:{}},armR:{rotation:{}},head:{rotation:{}}};assert(W.applyPose(parts,'read',1,false));assert(parts.head.rotation.x>0);W.resetPose(parts);assert.equal(parts.head.rotation.x,0);assert.equal(parts.armL.rotation.z,-.27);assert(!W.applyPose(parts,'unknown'));
const rig={torso:new T.Group(),eyes:[new T.Group(),new T.Group()]};const book=W.readingProp(T,rig,true);assert(book.visible&&book.children.length>4);assert.equal(W.readingProp(T,rig,true),book);assert.equal(W.readingProp(T,rig,false).visible,false);assert(W.applyExpression(rig,'tired'));assert.equal(rig.eyes[0].scale.y,.46);W.resetPose(rig);assert.equal(rig.eyes[0].rotation.z,0);
console.log('Context interaction tests PASS: actual feasible room approaches, existing ray priority, free dialogue authorization, cooldown, arrival/cancel/room/duplicate guards, pose helpers');
