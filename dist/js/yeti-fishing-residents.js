/* Cosmetic lakeside resident visits. Physical dry-land routes and
 * rod poses only; never interact with the player fishing activity or rewards. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiFishingResidents=api;})(globalThis,function(){'use strict';
const PLAYER_STATION=Object.freeze([10.8,-10.35]),LAKE=Object.freeze([12,-7]);
const SHORE=[
 {spots:[[13.65,-10.15],[13.2,-10.55],[14.2,-9.9]],starts:[[15.9,-12.0],[16.1,-11.15],[15.3,-13.5]]},
 {spots:[[8.85,-9.85],[8.15,-8.75],[8.9,-10.2]],starts:[[7.15,-12.5],[7.1,-10.9],[6.7,-13.0]]}
];
function compact(T,rig){
 const root=rig.group,p=rig.parts,bones=new Set([root,p.head,p.torso,p.legL,p.legR,p.armL,p.armR].filter(Boolean)),buckets=new Map(),all=[];
 root.updateMatrixWorld(true);root.traverse(v=>{if(v.isMesh)all.push(v)});
 root.traverseVisible(v=>{if(!v.isMesh||!v.geometry.attributes.position||!v.material?.color||Array.isArray(v.material))return;let bone=v.parent;while(bone&&!bones.has(bone))bone=bone.parent;if(!bone)return;
  const g=v.geometry.index?v.geometry.toNonIndexed():v.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(bone.matrixWorld.clone().invert(),v.matrixWorld));if(!g.attributes.normal)g.computeVertexNormals();let b=buckets.get(bone);if(!b){b={p:[],n:[],c:[]};buckets.set(bone,b)}const pos=g.attributes.position,no=g.attributes.normal,c=v.material.color;for(let i=0;i<pos.count;i++){b.p.push(pos.getX(i),pos.getY(i),pos.getZ(i));b.n.push(no.getX(i),no.getY(i),no.getZ(i));b.c.push(c.r,c.g,c.b)}g.dispose();
 });
 if(!buckets.size)return 0;all.forEach(v=>v.removeFromParent());
 for(const [bone,b] of buckets){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.86,flatShading:true}));m.castShadow=false;m.name='square-compact-yeti-bone';bone.add(m)}
 return buckets.size;
}

function distanceToSegment(p,a,b){const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p[0]-a.x)*dx+(p[1]-a.z)*dz)/Math.max(1e-9,dx*dx+dz*dz)));return Math.hypot(p[0]-a.x-dx*t,p[1]-a.z-dz*t)}
function safeVisit(router,option,used=[]){
 for(const spot of option.spots)for(const start of option.starts){
  if(!router.free(...spot)||!router.free(...start)||Math.hypot(spot[0]-PLAYER_STATION[0],spot[1]-PLAYER_STATION[1])<1.5||used.some(s=>Math.hypot(spot[0]-s[0],spot[1]-s[1])<1.4))continue;
  const path=router.plan(start,spot,false);if(!path?.length)continue;const route=[{x:start[0],z:start[1]},...path],final=route[route.length-1];
  if(Math.hypot(final.x-spot[0],final.z-spot[1])>.08||route.some((q,i)=>i&&(!router.clearSegment(route[i-1],q)||distanceToSegment(PLAYER_STATION,route[i-1],q)<1.06)))continue;
  return {route,spot:spot.slice(),start:start.slice()};
 }
 return null;
}
function create({THREE:T,parent,router,makeModel,scale,surfaceHeight,mat,viewportWidth=900}){
 if(!T||!parent||!router||!makeModel)return null;
 const group=new T.Group();group.name='Lakeside ambient resident pool';group.visible=false;parent.add(group);
 const visits=[],used=[];for(const o of SHORE){const plan=safeVisit(router,o,used);if(plan){visits.push(plan);used.push(plan.spot)}}
 const cap=viewportWidth<768?1:2,pool=[],events=[];let local=0,slow=0,age=0,neighbors=[],key='';
 const palettes=[{blue:0xe2edf5,dark:0x677eaa,lav:0x88a5cb,fringe:0xf0f5fa},{blue:0xf3e4ed,dark:0x7d79a7,lav:0x9987b4,fringe:0xf7eefa}];
 function pose(p,k,v){if(p[k])p[k].rotation.x=v}
 function make(i){if(pool[i])return pool[i];const plan=visits[i];if(!plan)return null;const rig=makeModel(scale,palettes[i]);if(!rig?.group||!rig.parts)return null;const p=rig.parts,g=rig.group;if(p.conceptScarf)p.conceptScarf.visible=false;if(p.outfits?.scarf)p.outfits.scarf.visible=true;if(p.outfits?.cap)p.outfits.cap.visible=i===1;const draw=compact(T,rig);g.name='Lakeside visiting fisher '+(i+1);g.visible=false;group.add(g);
  const rod=new T.Group();rod.name='Fisher hand-held rod';rod.position.set(0,-1.03,.23);(p.armR||g).add(rod);
  const pole=new T.Mesh(new T.CylinderGeometry(.028,.042,2.45,6),mat(0x916c46));pole.position.y=1.02;pole.rotation.x=.25;rod.add(pole);
  const reel=new T.Mesh(new T.CylinderGeometry(.11,.11,.11,8),mat(0x6b8990));reel.rotation.z=Math.PI/2;reel.position.set(.09,.3,.06);rod.add(reel);
  const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0,2.24,.31),new T.Vector3(0,1.25,1.13),new T.Vector3(0,-.24,1.72)]),new T.LineBasicMaterial({color:0xd5e5eb}));rod.add(line);rod.traverse(o=>{o.castShadow=false});
  const a={i,g,p,rod,draw,route:plan.route,spot:plan.spot,state:'waiting',next:i*5+.3,index:0,travel:0,hold:0,pose:'idle'};pool[i]=a;return a;
 }
 function emit(a,type){events.push({actor:a.i,type,time:+local.toFixed(2),position:[a.g.position.x,a.g.position.z]});if(events.length>24)events.shift()}
 function setPos(a,q){a.g.position.set(q.x,surfaceHeight(q.x,q.z),q.z)}
 function move(a,dt,player,others,reduced){const p=a.g.position,q=a.route[a.index];if(!q)return false;const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);if(d<.055){setPos(a,q);a.index+=a.state==='arriving'?1:-1;return false}
  const n=Math.min(d,dt*(reduced?.52:.68)),next={x:p.x+dx/d*n,z:p.z+dz/d*n};
  if(!router.clearSegment({x:p.x,z:p.z},next)||Math.hypot(next.x-PLAYER_STATION[0],next.z-PLAYER_STATION[1])<1.04||player&&Math.hypot(next.x-player.x,next.z-player.z)<.75||others.some(o=>!o.exited&&Math.hypot(o.x-next.x,o.z-next.z)<.60)||pool.some(b=>b&&b!==a&&b.g.visible&&Math.hypot(next.x-b.g.position.x,next.z-b.g.position.z)<.68))return false;
  setPos(a,next);a.g.rotation.y=Math.atan2(dx,dz);a.travel+=n;return true
 }
 function depart(a){if(a.state==='departing')return;a.state='departing';a.index=Math.max(0,Math.min(a.route.length-2,a.index-1));a.pose='carry';emit(a,'departure-start')}
 function update(dt,state={}){const raw=Math.min(.35,Math.max(0,Number(state.frameDt)||dt||0)),player=state.player?.position,near=player&&Math.hypot(player.x-LAKE[0],player.z-LAKE[1])<=8.8,active=!!state.playing&&!state.indoors&&near;
  group.visible=!!active;if(!active)return;
  const elapsed=Math.min(.12,raw);local+=elapsed;age+=elapsed;slow=raw>.065?Math.min(10,slow+1):Math.max(0,slow-.3);if(age>=.25){age=0;neighbors=typeof state.residents==='function'?state.residents():state.residents||[]}
  const night=state.phase==='night',storm=state.weather==='Rain'||state.weather==='Freezing',reduced=!!state.reducedMotion,limit=night?0:storm||slow>=4||state.graphicsLow?Math.min(1,cap):cap;
  const nextKey=String(state.runId||'')+'|'+String(state.day||1);if(key&&nextKey!==key){for(const a of pool.filter(Boolean)){a.g.visible=false;a.state='waiting';a.next=local+a.i*5+.3;a.index=0;a.hold=0}}key=nextKey;
  for(let i=0;i<cap;i++){let a=pool[i];if(!a&&i<limit)a=make(i);if(!a)continue;
   if(a.state==='waiting'){a.g.visible=false;if(i>=limit||local<a.next)continue;const q=a.route[0];if(player&&Math.hypot(player.x-q.x,player.z-q.z)<.9||neighbors.some(n=>!n.exited&&Math.hypot(n.x-q.x,n.z-q.z)<.75))continue;setPos(a,q);a.index=1;a.state='arriving';a.g.visible=true;a.pose='carry';emit(a,'visit-start')}
   if(a.state==='arriving'||a.state==='departing'){
    if(a.state==='arriving'&&i>=limit){depart(a);continue}const moving=move(a,elapsed,player,neighbors,reduced),stride=moving?Math.sin(a.travel*14)*(reduced?.22:.42):0;pose(a.p,'legL',stride);pose(a.p,'legR',-stride);pose(a.p,'armL',-stride*.75);pose(a.p,'armR',-.35);a.rod.rotation.x=.28;
    if(a.state==='arriving'&&a.index>=a.route.length){a.state='fishing';a.hold=0;a.pose='cast';a.g.rotation.y=Math.atan2(LAKE[0]-a.g.position.x,LAKE[1]-a.g.position.z);emit(a,'arrival')}
    else if(a.state==='departing'&&a.index<0){a.state='waiting';a.g.visible=false;a.next=local+8+a.i*3;a.pose='idle';emit(a,'departed')}
   }else if(a.state==='fishing'){a.hold+=elapsed;if(i>=limit||a.hold>(storm?8:14+a.i*3)){depart(a);continue}const beat=a.hold%5,aPose=beat<.8?'cast':beat>3.8?'reel':'wait';a.pose=aPose;
    pose(a.p,'legL',0);pose(a.p,'legR',0);pose(a.p,'armL',aPose==='reel'?-.45:0);pose(a.p,'armR',aPose==='cast'?-.80-(reduced?.10:.29)*Math.sin(beat*Math.PI/.8):aPose==='reel'?-.93+(reduced?.04:.12)*Math.sin(beat*9):-.82);a.rod.rotation.x=aPose==='cast'?.15:aPose==='reel'?.08:.25;
   }
  }
 }
 return {group,update,snapshot:()=>({near:group.visible,cap,visits:visits.map(v=>({spot:v.spot,route:v.route.map(q=>[q.x,q.z])})),actors:pool.filter(Boolean).map(a=>({id:a.i,state:a.state,visible:group.visible&&a.g.visible,pose:a.pose,position:a.g.position.toArray(),arm:a.p.armR?.rotation.x,draw:a.draw,index:a.index})),events:events.slice()})};
}
return {PLAYER_STATION,LAKE,SHORE,safeVisit,create};
});
