/* Ground-floor home decor layout in room-local coordinates, preserving actual
   obstacle and floor metadata. Preview validation is pure; no economy mutations. */
(function(root){'use strict';
const Content=root.YetiProductContent||(typeof module!=='undefined'&&module.exports?require('./yeti-product-content.js'):null);
const finite=Number.isFinite,point=p=>Array.isArray(p)&&p.length===2&&p.every(finite);
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(finite)&&r[2]>0&&r[3]>0;
const fail=(reason,detail)=>({ok:false,reason,detail});
const pass=(state,obstacles)=>({ok:true,state,obstacles});
const overlaps=(a,b,padX=0,padZ=padX)=>Math.abs(a[0]-b[0])<(a[2]+b[2])/2+padX-1e-9&&Math.abs(a[1]-b[1])<(a[3]+b[3])/2+padZ-1e-9;
function footprint(p){
  const d=Content.DECOR[p.item];if(!d)return null;
  return [p.x,p.z,p.turn%2?d.d:d.w,p.turn%2?d.w:d.d];
}
function layoutFromRoom(room,options={}){
  const data=room?.userData;
  if(!data||data.id!=='home'||!finite(data.sx)||data.sx<=0||!finite(data.sz)||data.sz<=0||!Array.isArray(data.obstacles)||!data.obstacles.every(rect))return fail('invalid-home-layout');
  const sx=data.sx,sz=data.sz;
  const obstacles=data.obstacles.map(r=>r.slice());
  const floorHeight=typeof data.floorHeight==='function'?data.floorHeight:()=>0;
  const bed=data.bed?.approach||[-2.9,1.65];
  if(!point(bed))return fail('invalid-home-layout');
  const required=[[.5,2.6],[.5,3.0],[2.1,-.5],bed.slice()];
  if(data.composition?.name==='Alpine Retreat'||typeof data.floorHeight==='function')required.push([-2.9,2.5],[-2.9,.5],[2.48,1.25]);
  const extraPoints=options.requiredPoints||[],extraRects=options.reservedRects||[],occupied=options.occupied||[];
  if(!Array.isArray(extraPoints)||!extraPoints.every(point)||!Array.isArray(extraRects)||!extraRects.every(rect)||!Array.isArray(occupied)||!occupied.every(point))return fail('invalid-reservations');
  required.push(...extraPoints.map(p=>p.slice()));
  const reserved=required.map(p=>[p[0],p[1],1.5/sx,1.5/sz]);
  // Same entrance and stair regions as the existing room/seat routing metadata.
  reserved.push([.5,2.95,2.3,1.4]); // doorway / arrival turning zone
  if(typeof data.floorHeight==='function')reserved.push([-3.07,-.45,3.30,6.35]); // entire loft & stair lane
  reserved.push(...extraRects.map(r=>r.slice()),...occupied.map(p=>[p[0],p[1],.80/sx,.80/sz]));
  return {ok:true,layout:{sx,sz,obstacles,reserved,required,floorHeight}};
}
function free(layout,obs,x,z){
  if(x< -4.25||x>4.25||z< -3.15||z>3.35)return false;
  return !obs.some(r=>Math.abs(x-r[0])<r[2]/2+.20/layout.sx&&Math.abs(z-r[1])<r[3]/2+.20/layout.sz);
}
function segment(layout,obs,a,b){
  const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.10));
  let last=layout.floorHeight(...a);if(!finite(last))return false;
  for(let i=1;i<=n;i++){const f=i/n,x=a[0]+(b[0]-a[0])*f,z=a[1]+(b[1]-a[1])*f,h=layout.floorHeight(x,z);if(!finite(h)||Math.abs(h-last)>.24||!free(layout,obs,x,z))return false;last=h;}
  return true;
}
/* Grid and collision margin intentionally match index.html roomWalk. A valid
   placement must keep real gameplay approaches reachable, not merely look clear. */
function reachable(layout,obs){
  let cells=[];
  for(let x=-4;x<=4;x+=.5)for(let z=-3;z<=3;z+=.5)if(free(layout,obs,x,z))cells.push([x,z]);
  const key=p=>p.join(','),by=new Map(cells.map(p=>[key(p),p]));
  // Match the shipped roomWalk nearest-cell selection and world-space goal
  // tolerance; additionally require a safe real-segment from the home spawn.
  const nearest=p=>cells.reduce((a,b)=>!a||Math.hypot(b[0]-p[0],b[1]-p[1])<Math.hypot(a[0]-p[0],a[1]-p[1])?b:a,null);
  const start=nearest(layout.required[0]);if(!start||!segment(layout,obs,layout.required[0],start))return fail('route-blocked','entrance');
  let queue=[start],visited=new Set([key(start)]),at=0;
  while(at<queue.length){
    const c=queue[at++];
    for(const d of [[.5,0],[-.5,0],[0,.5],[0,-.5]]){
      const k=key([c[0]+d[0],c[1]+d[1]]),v=by.get(k);
      if(v&&!visited.has(k)&&segment(layout,obs,c,v)){visited.add(k);queue.push(v);}
    }
  }
  for(const p of layout.required){
    const n=nearest(p);
    if(!n||!visited.has(key(n))||Math.hypot((p[0]-n[0])*layout.sx,(p[1]-n[1])*layout.sz)>.65)return fail('route-blocked',p.slice());
  }
  return {ok:true};
}
function check(state,layout){
  const checked=Content.validate(state);if(!checked.ok)return checked;
  if(!layout||!Array.isArray(layout.obstacles)||!Array.isArray(layout.reserved)||!Array.isArray(layout.required)||!layout.required.length||typeof layout.floorHeight!=='function')return fail('invalid-home-layout');
  const s=checked.state,added=[];
  for(const p of s.placements){
    const f=footprint(p);
    if(!f||f[0]-f[2]/2<-4.60||f[0]+f[2]/2>4.60||f[1]-f[3]/2< -3.65||f[1]+f[3]/2>3.55)return fail('outside-room',p.id);
    // Conservative ground-only first release. Height at all corners/centre must be 0.
    for(const dx of [-f[2]/2,0,f[2]/2])for(const dz of [-f[3]/2,0,f[3]/2])if(layout.floorHeight(f[0]+dx,f[1]+dz)!==0)return fail('raised-floor',p.id);
    if(layout.reserved.some(r=>overlaps(f,r)))return fail('reserved-approach',p.id);
    if(layout.obstacles.some(r=>overlaps(f,r,.06,.06))||added.some(r=>overlaps(f,r,.09,.09)))return fail('occupied',p.id);
    added.push(f);
  }
  const route=reachable(layout,layout.obstacles.concat(added));
  return route.ok?pass(s,added):route;
}
function place(state,layout,proposal){
  const checked=Content.validate(state);if(!checked.ok)return checked;const s=checked.state;
  if(!proposal||!Content.idOk(proposal.id)||!s.ownedDecor.includes(proposal.item)||!Content.validCoordinate(proposal.x)||!Content.validCoordinate(proposal.z)||!Content.turnOk(proposal.turn))return fail('invalid-or-unowned-placement');
  const prior=s.placements.find(p=>p.id===proposal.id);
  if(prior&&prior.item!==proposal.item)return fail('instance-item-immutable');
  if(s.placements.some(p=>p.id!==proposal.id&&p.item===proposal.item))return fail('already-placed');
  const next={id:proposal.id,item:proposal.item,x:proposal.x,z:proposal.z,turn:proposal.turn};
  s.placements=prior?s.placements.map(p=>p.id===proposal.id?next:p):s.placements.concat(next);
  return check(s,layout);
}
function remove(state,id){
  const checked=Content.validate(state);if(!checked.ok)return checked;
  if(!Content.idOk(id))return fail('invalid-id');
  checked.state.placements=checked.state.placements.filter(p=>p.id!==id);
  return pass(checked.state,[]);
}
/* Room geometry changes after an upgrade. Revalidate loaded positions as a
   preview, suspending unsafe pieces in inventory instead of losing ownership or
   blocking a new layout. The save remains untouched until user confirms edits. */
function planForRoom(state,layout){
  const checked=Content.validate(state);if(!checked.ok)return checked;
  let current={...checked.state,placements:[]},suspended=[],obstacles=[];
  const baseline=check(current,layout);if(!baseline.ok)return baseline;
  for(const p of checked.state.placements){
    const r=place(current,layout,p);
    if(r.ok){current=r.state;obstacles=r.obstacles;}
    else suspended.push({placement:p,reason:r.reason});
  }
  return {ok:true,state:current,obstacles,suspended};
}
const api=Object.freeze({layoutFromRoom,footprint,check,place,remove,planForRoom,reachable});
root.YetiDecorModel=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
