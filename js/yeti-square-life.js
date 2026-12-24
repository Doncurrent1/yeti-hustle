/* Town Square ambience only: physical playground, original Concept C
 * residents and collision-checked walking. No rewards or gameplay actions. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiSquareLife=api;})(globalThis,function(){'use strict';
const PLAY=Object.freeze({x:4.3,z:14.7,w:2.55,d:2.15});
const C={wood:0x875e43,edge:0xb99067,metal:0x526f79,teal:0x438e91,amber:0xe7b16d,snow:0xe9f0fa};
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
function build({THREE:T,parent,terrainHeight,mat}){
 const group=new T.Group();group.name='Town Square playground and residents';parent.add(group);const y=terrainHeight(PLAY.x,PLAY.z),g=new T.Group();g.name='Square timber swings';g.position.set(PLAY.x,y+.04,PLAY.z);group.add(g);
 const rows=[],dummy=new T.Object3D(),up=new T.Vector3(0,1,0);
 function bar(a,b,w,d,c){const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A);rows.push({p:A.add(B).multiplyScalar(.5),q:new T.Quaternion().setFromUnitVectors(up,v.clone().normalize()),scale:[w,v.length(),d],c})}
 function block(x,y,z,w,h,d,c){rows.push({p:new T.Vector3(x,y,z),q:new T.Quaternion(),scale:[w,h,d],c})}
 // Soft play surface and visible snow-trimmed perimeter; board area remains intact.
 block(0,.025,0,2.48,.05,2.04,0x9ca999);
 for(const s of [-1,1]){block(s*1.22,.055,0,.075,.09,2.04,C.edge);block(0,.055,s*.99,2.46,.09,.075,C.edge);
  for(const z of [-.77,.77])bar([s*1.08,.10,z],[s*1.08,1.70,0],.13,.13,C.wood);block(s*1.08,.12,0,.22,.08,1.64,C.metal);block(s*1.08,.72,0,.10,.11,.91,C.edge)}
 block(0,1.73,0,2.47,.18,.20,C.wood);block(0,1.85,0,2.48,.07,.22,C.snow);
 const batch=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat(0xffffff,{flatShading:true}),rows.length),col=new T.Color();rows.forEach((r,i)=>{dummy.position.copy(r.p);dummy.quaternion.copy(r.q);dummy.scale.set(...r.scale);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);batch.setColorAt(i,col.setHex(r.c))});batch.instanceMatrix.needsUpdate=true;batch.instanceColor.needsUpdate=true;batch.computeBoundingSphere();batch.castShadow=false;batch.receiveShadow=true;g.add(batch);
 const pivots=[];
 for(const side of [-1,1]){const pivot=new T.Group();pivot.position.set(side*.53,1.64,0);pivot.name='Square swing '+(side<0?'left':'right');g.add(pivot);
  for(const x of [-.18,.18]){const chain=new T.Mesh(new T.BoxGeometry(.035,1.03,.035),mat(C.metal));chain.position.set(x,-.52,0);pivot.add(chain)}
  const seat=new T.Mesh(new T.BoxGeometry(.52,.095,.40),mat(side<0?C.teal:C.amber));seat.position.set(0,-1.065,0);pivot.add(seat);pivots.push(pivot)
 }
 const actorsGroup=new T.Group();actorsGroup.name='Square ambient resident pool';group.add(actorsGroup);
 const ball=new T.Mesh(new T.IcosahedronGeometry(.12,1),mat(0xe5b366,{flatShading:true}));ball.name='Square play ball (visual only)';actorsGroup.add(ball);ball.visible=false;
 let actors=[],router=null,clock=0,quality=0,slow=0,ready=false,residents=[],residentAge=.25;
 const palettes=[{blue:0xeaf1f8,dark:0x7882b4,lav:0x889bc6,fringe:0xf1f4fc},{blue:0xf1e3ef,dark:0x786eac,lav:0x997cae,fringe:0xf5eaf4},{blue:0xe0eef0,dark:0x658eaa,lav:0x82b1c3,fringe:0xf0f5f5},{blue:0xdde3f5,dark:0x6477a7,lav:0x8b9cc3,fringe:0xe9ecfa},{blue:0xf4e8d9,dark:0x7885aa,lav:0x9ba9c8,fringe:0xf7f0e6}];
 function makeActors(make,scale,nav,viewportWidth=900){if(ready||!make||!nav)return;ready=true;router=nav;
  for(const i of (viewportWidth<768?[0,1,3]:[0,1,2,3,4])){const child=i<3,rig=make(scale*(child?.72:1),palettes[i]);if(!rig?.group||!rig.parts)continue;const p=rig.parts;if(p.conceptScarf)p.conceptScarf.visible=false;if(p.outfits?.scarf)p.outfits.scarf.visible=true;if(child&&p.outfits?.cap)p.outfits.cap.visible=i!==1;const a={slot:i,g:rig.group,p,scale:scale*(child?.72:1),role:i<2?'swing child':i===2?'play child':i===3?'strolling adult':'social adult',route:[],at:0,dir:1,travel:0,draw:compact(T,rig),visible:false};a.g.name=a.role;a.g.visible=false;actors.push(a);
   if(i<2){pivots[i].add(a.g);a.g.position.set(0,-1.065-.9*a.scale+.055,0);a.g.rotation.y=0;if(p.legL)p.legL.rotation.x=-Math.PI/2;if(p.legR)p.legR.rotation.x=-Math.PI/2;if(p.armL)p.armL.rotation.x=-.65;if(p.armR)p.armR.rotation.x=-.65}
   else actorsGroup.add(a.g)
  }
  // Only authored dry collision-free routes. Keep swing envelope and entrances clear.
  const candidates=[[[9.3,17.2],[10.6,18.9],[12.4,18.6]],[[6.15,15.3],[5.9,16.5],[6.5,17.5]],[[5.2,17.2],[6.1,18.5],[7.8,19.3]]];
  function route(list){const pts=list.filter(p=>router.free(...p));if(pts.length<2)return [];let out=[{x:pts[0][0],z:pts[0][1]}];for(let k=1;k<pts.length;k++){const next=router.plan(out[out.length-1],pts[k],false);if(next)out.push(...next)}return out.length>1?out:[]}
  for(const a of actors.filter(v=>v.slot>=2)){a.route=route(candidates[a.slot-2]);if(a.route.length){const p=a.route[0];a.g.position.set(p.x,terrainHeight(p.x,p.z)+.06,p.z);a.at=1}}
 }
 function update(dt,state={}){if(!ready)return;const raw=Math.min(.35,Math.max(0,Number(state.frameDt)||dt||0)),near=state.player?.position&&Math.hypot(state.player.position.x-7.5,state.player.position.z-15.5)<10.5,active=!!state.playing&&!state.indoors&&!!near;
  actorsGroup.visible=active;const night=state.phase==='night',rain=state.weather==='Rain',cold=state.weather==='Freezing',reduced=!!state.reducedMotion;
  slow=raw>.065?Math.min(12,slow+1):Math.max(0,slow-.35);quality=slow>=5?2:slow>=3?1:0;const mobile=!!state.graphicsLow||state.width<768;
  if(active)clock+=Math.min(raw,.12);
  const player=state.player?.position;residentAge+=raw;if(active&&residentAge>=.25){residentAge=0;residents=typeof state.residents==='function'?state.residents():state.residents||[]}const others=residents;
  for(const a of actors){const i=a.slot,child=i<3,visible=active&&(i<2?!night&&(!rain||i===0)&&(!cold||i===0||!mobile):!!a.route.length&&(i===3||i===4&&!mobile&&!quality||i===2&&!night&&!rain&&!cold&&!mobile&&!quality));
   // Mobile keeps two children and one walking adult; poor weather/night
   // keeps one adult moving instead of spawning residents into shelters.
   a.g.visible=a.visible=visible;
   if(i<2){const amp=visible?(reduced||rain||cold?.10:.24):0;pivots[i].rotation.x=amp*Math.sin(clock*(reduced?1.1:1.9)+i*1.35);continue}
   if(!visible)continue;const target=a.route[a.at],pos=a.g.position;if(!target)continue;
   let dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz);
   if(d<.055){a.at+=a.dir;if(a.at>=a.route.length||a.at<0){a.dir=-a.dir;a.at=Math.max(0,Math.min(a.route.length-1,a.at))}continue}
   const speed=i===2?.62:.45,step=Math.min(d,Math.min(raw,.12)*speed*(reduced?.75:1)),next={x:pos.x+dx/d*step,z:pos.z+dz/d*step};
   const clear=router.clearSegment({x:pos.x,z:pos.z},next)&&(!player||Math.hypot(player.x-next.x,player.z-next.z)>.70)&&!others.some(o=>!o.exited&&Math.hypot(o.x-next.x,o.z-next.z)<.55)&&!actors.some(b=>b!==a&&b.visible&&b.route.length&&Math.hypot(b.g.position.x-next.x,b.g.position.z-next.z)<.54);
   if(clear){a.g.position.set(next.x,terrainHeight(next.x,next.z)+.06,next.z);a.g.rotation.y=Math.atan2(dx,dz);a.travel+=step}
   const swing=clear?Math.sin(a.travel*15)*(reduced?.2:.40):0;if(a.p.legL)a.p.legL.rotation.x=swing;if(a.p.legR)a.p.legR.rotation.x=-swing;if(a.p.armL)a.p.armL.rotation.x=-swing*.7;if(a.p.armR)a.p.armR.rotation.x=swing*.7;
  }
  const kid=actors.find(a=>a.slot===2);ball.visible=!!(kid?.visible&&!reduced);if(ball.visible){const p=kid.g.position;ball.position.set(p.x+Math.sin(clock*1.3)*.33,terrainHeight(p.x,p.z)+.16,p.z+.38)}
 }
 return {group,pivots,solids:[{kind:'square swing safety envelope',x:PLAY.x,z:PLAY.z,w:PLAY.w,d:PLAY.d,yaw:0}],activate:makeActors,update,snapshot:()=>({playing:actorsGroup.visible,swings:pivots.map(p=>p.rotation.x),actors:actors.map(a=>({role:a.role,visible:a.visible,position:a.g.getWorldPosition(new T.Vector3()).toArray(),draw:a.draw,path:a.route.length})),quality})};
}
return {PLAY,build};
});
