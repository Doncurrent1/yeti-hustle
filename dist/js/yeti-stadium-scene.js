/* Original alpine stadium cutaway and west-facing exterior. No admission, economy,
   settlement or gameplay effects. Fixture state is injected by host. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiStadiumScene=api;})(globalThis,function(){
'use strict';
const EXTERIOR=Object.freeze({center:[21.5,20.5],door:[13.48,20.5],w:13,d:15,yaw:-Math.PI/2});
const ROOM=Object.freeze({sx:1.5,sz:1.625,entry:[.5,2.6],exit:[.5,3],booth:[-3.52,1.5],concessions:[3.5,-.5],homeChanging:[-3.5,-2.5],awayChanging:[3.5,-2.5],practice:[-3.5,-.5]});
const ink=0x23464e,metal=0x517982,snow=0xf4ebf1,ice=0x87bdce,teal=0x277d83,pine=0x774b36,wood=0xb5804f,amber=0xffbc65;
// Preserve exact approved rig geometry/colors while reducing stadium NPC draw calls.
 // Merge visible triangles in each animated bone's local coordinates; no cloning of
 // the player, no appearance changes, no shared-material disposal.
function compactRig(T,rig){
 const root=rig.group,parts=rig.parts||{},bones=new Set([root,parts.head,parts.torso,parts.legL,parts.legR,parts.armL,parts.armR].filter(Boolean));
 root.updateMatrixWorld(true);const buckets=new Map(),all=[];
 root.traverse(o=>{if(o.isMesh)all.push(o);});
 root.traverseVisible(o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position||Array.isArray(o.material)||!o.material?.color)return;
  let bone=o.parent;while(bone&&!bones.has(bone))bone=bone.parent;if(!bone)return;
  const ge=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();ge.applyMatrix4(new T.Matrix4().multiplyMatrices(bone.matrixWorld.clone().invert(),o.matrixWorld));
  if(!ge.attributes.normal)ge.computeVertexNormals();let b=buckets.get(bone);if(!b){b={p:[],n:[],c:[]};buckets.set(bone,b);}
  const pos=ge.attributes.position,normal=ge.attributes.normal,color=o.material.color;
  for(let i=0;i<pos.count;i++){b.p.push(pos.getX(i),pos.getY(i),pos.getZ(i));b.n.push(normal.getX(i),normal.getY(i),normal.getZ(i));b.c.push(color.r,color.g,color.b);}
  ge.dispose();
 });
 if(!buckets.size)return 0;
 const disposed=new Set();for(const mesh of all){mesh.removeFromParent();if(!disposed.has(mesh.geometry)){mesh.geometry.dispose();disposed.add(mesh.geometry);}}
 for(const [bone,b] of buckets){const ge=new T.BufferGeometry();ge.setAttribute('position',new T.Float32BufferAttribute(b.p,3));ge.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));ge.setAttribute('color',new T.Float32BufferAttribute(b.c,3));const mesh=new T.Mesh(ge,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.8}));mesh.name='stadium-merged-original-bone';bone.add(mesh);}
 return buckets.size;
}
function fixtureColor(team,fallback){return typeof team?.color==='string'&&/^#[0-9a-f]{6}$/i.test(team.color)?parseInt(team.color.slice(1),16):fallback;}
function kit(T,parent){
 const batch={},geom={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,12),ico:new T.IcosahedronGeometry(.5,1)};
 let interactive=0;
 function part(kind,x,y,z,w,h,d,color,ry=0,em=false,tag=null){
 const k=kind+(em?'Glow':'');if(tag){const mesh=new T.Mesh(geom[kind].clone(),new T.MeshStandardMaterial({color,flatShading:true,roughness:.8,emissive:em?color:0,emissiveIntensity:em?.55:0}));mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.y=ry;Object.assign(mesh.userData,tag);parent.add(mesh);interactive++;return mesh;}
 (batch[k]??=[]).push({kind,x,y,z,w,h,d,color,ry,em});}
 function box(w,h,d,color,x,y,z,tag=null,em=false,ry=0){return part('box',x,y,z,w,h,d,color,ry,em,tag);}
 function cyl(w,h,d,color,x,y,z,tag=null){return part('cyl',x,y,z,w,h,d,color,0,false,tag);}
 function finish(){const dummy=new T.Object3D(),co=new T.Color();let pieces=0;
 for(const [k,rows] of Object.entries(batch)){const a=rows[0],m=new T.InstancedMesh(geom[a.kind],new T.MeshStandardMaterial({color:0xffffff,roughness:.84,flatShading:true,emissive:a.em?0xe8b36b:0,emissiveIntensity:a.em?.31:0}),rows.length);m.name='stadium-'+k;m.frustumCulled=false;rows.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.w,p.h,p.d);dummy.rotation.set(0,p.ry,0);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,co.setHex(p.color));});m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;parent.add(m);pieces+=rows.length;}
 return {pieces,batches:Object.keys(batch).length,interactive};}
 return {box,cyl,part,finish};
}
function sign(signPlane,parent,text,x,y,z,w,h=.28){if(!signPlane)return;const s=signPlane(text,'#23464e','#fff1cf',w,h);s.position.set(x,y,z);parent.add(s);return s;}
// Full-span lightweight faceted barrel canopy. Opaque snow eaves and structural
// ribs on the exterior; the playable indoor shell is X-ray glazed, so the camera
// can pass through it without hiding the pitch, spectators or interaction points.
function arenaCanopy(T,parent,{width,depth,eave,rise,interior=false}){
 const half=width/2,segments=10,zExtent=depth/2;
 const roofY=x=>eave+rise*Math.sqrt(Math.max(0,1-(x/half)**2));
 const strips=[],frame=[];
 for(let i=0;i<segments;i++){
  const x0=-half+width*i/segments,x1=-half+width*(i+1)/segments,y0=roofY(x0),y1=roofY(x1);
  const angle=Math.atan2(y1-y0,x1-x0),length=Math.hypot(x1-x0,y1-y0);
  const edge=i<2||i>=segments-2;
  strips.push({x:(x0+x1)/2,y:(y0+y1)/2,z:0,w:length+.018,h:interior?.035:.10,d:depth,rz:angle,edge});
  // The indoor ribs remain on the far end only; thin transparent roofing still
  // spans the entire arena. Exterior ribs form a recognizable stadium vault.
  for(const z of (interior?[-zExtent+.075]:[-zExtent+.08,-depth/4,0,depth/4,zExtent-.08])){
   frame.push({x:(x0+x1)/2,y:(y0+y1)/2+.10,z,w:length+.055,h:interior?.08:.14,d:interior?.11:.21,rz:angle});
  }
 }
 for(const side of [-1,1]){
  frame.push({x:side*half,y:eave,z:0,w:.20,h:.22,d:depth+.05,rz:0});
  // Raised perimeter fascia and full roof eaves, without widening collision footprint.
 }
 const dummy=new T.Object3D(),geometry=new T.BoxGeometry(1,1,1);
 function batch(name,rows,mat){
  if(!rows.length)return;
  const m=new T.InstancedMesh(geometry,mat,rows.length);m.name=name;
  rows.forEach((v,i)=>{dummy.position.set(v.x,v.y,v.z);dummy.rotation.set(0,0,v.rz);dummy.scale.set(v.w,v.h,v.d);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);});
  m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();m.castShadow=false;m.receiveShadow=false;
  // Indoors a canopy is never a tap target. Outdoors retain raycasting
  // for the existing camera occlusion fade when the player is behind it.
  if(interior)m.raycast=()=>{};parent.add(m);return m;
 }
 let edgeMaterial=new T.MeshStandardMaterial({color:interior?0x91bcc4:0xe5eff1,roughness:.74,transparent:interior,opacity:interior?.12:1,depthWrite:!interior});
 let glassMaterial=new T.MeshStandardMaterial({color:0x77bbcc,roughness:.36,transparent:true,opacity:interior?.10:.58,depthWrite:false});
 let frameMaterial=new T.MeshStandardMaterial({color:interior?0xb4d5db:0x456775,roughness:.78,transparent:interior,opacity:interior?.24:1,depthWrite:!interior});
 batch('stadium-vault-snow-eaves',strips.filter(v=>v.edge),edgeMaterial);
 batch('stadium-vault-glazed-canopy',strips.filter(v=>!v.edge),glassMaterial);
 batch('stadium-vault-structural-ribs',frame,frameMaterial);
 return {width,depth,eave,rise,covered:true,transparent:interior,ribs:frame.length,panels:strips.length};
}
function exterior(o){
 const T=o.THREE,g=new T.Group();g.name='alpine-stadium-exterior';const k=kit(T,g),b=k.box;
 // Broad stadium bowl: 13 local transverse × 15 longitudinal, west gate.
 b(12.8,.32,14.8,metal,0,.16,0);b(12.55,.10,14.55,0x7b9c93,0,.37,0);
 b(8.8,.08,10.0,0x4f9361,0,.46,0);
 // The pitch remains identifiable through the exterior skylight.
 for(let i=0;i<8;i++)b(8.60,.012,1.19,i%2?0x5a9b6a:0x6ba576,0,.506,-4.165+i*1.19);
 b(8.52,.012,.055,snow,0,.52,0);
 [-1,1].forEach(q=>{
  b(.055,.012,9.55,snow,q*4.26,.52,0);
  b(8.52,.012,.055,snow,0,.52,q*4.775);
  b(4.18,.012,.055,snow,0,.52,q*3.30);
  [-1,1].forEach(v=>{
   b(.055,.012,1.50,snow,v*2.09,.52,q*4.05);
   b(.095,1.13,.095,snow,v*1.02,1.07,q*4.78);
  });
  b(2.14,.095,.095,snow,0,1.63,q*4.78);
 });
 const centerLine=new T.Mesh(new T.RingGeometry(.94,1.01,32),new T.MeshBasicMaterial({color:snow,side:T.DoubleSide}));
 centerLine.rotation.x=-Math.PI/2;centerLine.position.y=.525;centerLine.raycast=()=>{};g.add(centerLine);
 [-1,1].forEach(side=>{
   b(.42,3.4,14.4,ink,side*6.22,1.92,0);b(.9,.20,14.5,snow,side*6.03,3.72,0);
   for(let i=0;i<4;i++){let x=side*(4.7+i*.38);b(.42,.34+i*.38,11.5,metal,x,.45+(i*.38)/2,0);b(.32,.13,11.3,i%2?ice:teal,x,.73+i*.38,0);}
   b(5.0,2.6,.50,ink,side*3.65,1.58,7.16);b(4.95,.20,.9,snow,side*3.65,3.02,7.16);
   b(3.9,.63,.08,ice,side*3.65,1.40,7.44,null,true);
   b(.32,2.72,.48,wood,side*1.23,1.55,7.17);
   for(let i=0;i<4;i++)b(.15,1.4,.35,metal,side*(2.0+i*.95),1.15,7.48);
 });
 b(12.5,3.35,.40,ink,0,1.90,-7.15);b(12.7,.20,.72,snow,0,3.69,-7.15);
 b(2.75,.36,1.02,wood,0,3.11,7.18);b(2.95,.20,1.14,snow,0,3.42,7.18);b(2.55,.04,.78,amber,0,.44,7.35);
 sign(o.signPlane,g,'YETI STADIUM',0,3.03,7.73,2.65,.38);
 sign(o.signPlane,g,'TICKETS · 0.25 CASH',-3.65,.91,7.54,3.45,.32);
 sign(o.signPlane,g,'ALPINE LEAGUE',3.65,.91,7.54,3.45,.32);
 [-1,1].forEach(a=>[-1,1].forEach(c=>{b(.22,5.35,.22,metal,a*5.68,2.87,c*6.62);b(1.25,.52,.35,ink,a*5.68,5.72,c*6.62);for(let j=0;j<3;j++)b(.32,.30,.05,amber,a*5.68-.38+j*.38,5.72,c*6.62+.21,null,true);}));
 // A broad glazed barrel vault covers the spectator bowl and pitch, rather
 // than leaving the building looking like a small uncovered training court.
 const canopy=arenaCanopy(T,g,{width:12.9,depth:14.85,eave:3.77,rise:2.65});
 // Elevated curved-end fascia and strong gate framing reinforce arena scale.
 b(2.95,.22,.29,metal,0,4.10,7.43);
 [-1,1].forEach(side=>{b(.22,1.05,.28,metal,side*1.32,3.72,7.42);b(4.25,.20,.24,teal,side*3.65,3.34,7.43);});
 g.userData.stadiumExterior={...EXTERIOR,canopy,...k.finish()};g.rotation.y=EXTERIOR.yaw;return g;
}
function build(o){
 if(!o?.THREE||!o.room)return false;
 const T=o.THREE,r=o.room,g=new T.Group();g.name='stadium-cutaway';r.add(g);
 r.userData.obstacles??=[];r.userData.seats??=[];r.userData.sx=ROOM.sx;r.userData.sz=ROOM.sz;r.scale.set(ROOM.sx,1,ROOM.sz);
 const k=kit(T,g),b=k.box,ob=(x,z,w,d)=>r.userData.obstacles.push([x,z,w,d]);
 const home=fixtureColor(o.fixture?.home,0x6bd8ff),away=fixtureColor(o.fixture?.away,0xcf5350);
 // Ground plane, accessible concourse and low ice boards.
 b(10,.42,8,0x74665a,0,-.21,0);b(9.96,.05,7.96,0xb58b58,0,.025,0);
 // Warm staggered planks make the walkable concourse feel like continuous architecture.
 for(let i=0;i<25;i++){let z=-3.84+i*.32;b(9.94,.011,.302,[0xb48a59,0xa77c4d,0xbe9868,0x9b744e][i%4],0,.054,z);for(let j=0;j<4;j++)b(.019,.012,.30,0x795a40,-4.22+j*2.45+(i%2)*.55,.059,z);}
 // Stone plinth and apron are continuous, not a floating thin platform.
 b(10,.36,.24,0x867b6a,0,-.12,3.94);b(.24,.36,8,0x867b6a,-4.94,-.12,0);b(.24,.36,8,0x867b6a,4.94,-.12,0);
 // Pitch surface is a physical protected football field with grass stripes.
 const pitch={minX:-3.04,maxX:3.04,minZ:-2.42,maxZ:1.54,y:.154,goalAxis:'x'};
 const line=0xf3f4da,turf=0x548e51,turf2=0x6ca160,pz=-.44;
 b(6.22,.075,4.13,turf,0,.08,pz);for(let i=0;i<8;i++)b(.755,.014,4.02,i%2?turf:turf2,-2.6425+i*.755,.127,pz);
 ob(0,pz,6.34,4.24);
 b(.033,.014,3.96,line,0,.146,pz);
 [-1,1].forEach(side=>{b(.033,.014,3.96,line,side*3.04,.146,pz);b(6.08,.014,.033,line,0,.146,pz+side*1.98);});
 function ring(r,th,x,z,start=0,sweep=Math.PI*2){const m=new T.Mesh(new T.RingGeometry(r-th,r,24,1,start,sweep),new T.MeshBasicMaterial({color:line,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.set(x,.158,z);g.add(m);}
 ring(.57,.035,0,pz);k.cyl(.055,.016,.055,line,0,.151,pz);
 [-1,1].forEach(side=>{
   for(const [depth,width] of [[.88,2.28],[.36,1.15]]){let x=side*(3.04-depth);b(.034,.015,width,line,x,.147,pz);[-1,1].forEach(q=>b(depth,.015,.034,line,side*(3.04-depth/2),.147,pz+q*width/2));}
   k.cyl(.055,.016,.055,line,side*2.30,.153,pz);
   // Goal posts and visible net rods; no unbounded textures nor dynamic lights.
   const gx=side*3.04,back=gx-side*.32;
   [-1,1].forEach(q=>{b(.047,.56,.047,snow,gx,.43,pz+q*.44);b(.28,.034,.034,snow,gx-side*.15,.70,pz+q*.44);b(.047,.56,.047,snow,back,.43,pz+q*.44);});
   b(.047,.047,.91,snow,gx,.70,pz);b(.047,.047,.91,snow,back,.70,pz);
   for(let j=0;j<9;j++)b(.018,.52,.018,0xc9dfd5,back,.43,pz-.44+j*.11);
   for(let j=0;j<5;j++)b(.018,.018,.88,0xc9dfd5,back,.19+j*.13,pz);
   for(let j=0;j<4;j++)b(.28,.018,.018,0xc9dfd5,gx-side*.15,.70,pz-.42+j*.28);
   [-1,1].forEach(q=>{const z=pz+q*1.98;ring(.22,.032,gx,z,side>0?(q>0?Math.PI/2:Math.PI):q>0?0:Math.PI*1.5,Math.PI/2);b(.026,.55,.026,snow,gx,.44,z);b(.19,.13,.025,amber,gx+side*.085,.69,z);});
 });
 // Segmented LED edge boards on long sides, opening clear goal ends.
 [-2.60,1.72].forEach(z=>{for(let i=0;i<8;i++){const x=-2.70+i*.77;b(.72,.31,.10,ink,x,.28,z);b(.66,.19,.035,i%3===0?amber:teal,x,.31,z+.06,null,true);}});
 // Substitutes' shelters behind the rear pitch edge, with team seats and glazing ribs.
 [-1,1].forEach(side=>{const x=side*2.1,col=side<0?home:away;b(1.46,.08,.49,col,x,.38,-2.91);b(1.48,.48,.08,ink,x,.30,-3.12);b(1.58,.11,.58,ice,x,.91,-2.94);[-1,1].forEach(q=>b(.07,.88,.08,metal,x+q*.72,.46,-2.94));const glazing=new T.Mesh(new T.BoxGeometry(1.44,.48,.025),new T.MeshStandardMaterial({color:0xa1cbd2,transparent:true,opacity:.32,roughness:.3,depthWrite:false}));glazing.position.set(x,.68,-2.68);g.add(glazing);});
 // Real enclosed alpine hall, roof deliberately cut away along the camera-facing edge.
 const timber=0x774e31,beamColor=0x68452c,wallWood=0xa47a50,stone=0x817c70;
 b(10,1.42,.28,stone,0,.71,-3.95);b(10,.14,.36,timber,0,1.48,-3.93);
 for(let row=0;row<4;row++)for(let i=0;i<12;i++){let x=-4.62+i*.83+((row%2)*.36);if(x<4.92)b(.79,.31,.028,[0x898477,0x999183,0x77766c,0x8c8273][(i+row)%4],x,.20+row*.34,-3.79);}
 // Upper back wall planks and real window recesses with snowy mountain silhouettes.
 b(10,1.85,.22,wallWood,0,2.45,-3.95);
 for(let i=0;i<31;i++)b(.024,1.75,.035,0x805c3c,-4.85+i*.32,2.43,-3.81);
 for(const x of [-3.4,-1.17,1.17,3.4]){
  b(1.90,1.30,.06,0x758f99,x,3.72,-3.91);
  b(1.76,1.16,.045,0xd9e9e8,x,3.72,-3.865);
  for(let j=0;j<3;j++){let xx=x-.55+j*.55,yy=3.52+(j%2)*.17;k.part('ico',xx,yy,-3.815,.52,.76,.055,0x67918a);k.part('ico',xx-.02,yy+.15,-3.78,.40,.51,.04,snow);}
  b(1.91,.11,.15,timber,x,3.09,-3.74);b(1.91,.11,.15,timber,x,4.35,-3.74);
  b(.11,1.32,.15,timber,x-.95,3.72,-3.74);b(.11,1.32,.15,timber,x+.95,3.72,-3.74);b(.073,1.27,.13,timber,x,3.72,-3.72);
 }
 for(const x of [-4.82,-2.3,0,2.3,4.82])b(.23,4.66,.29,beamColor,x,2.35,-3.61);
 b(9.94,.25,.32,beamColor,0,4.51,-3.65);
 // Visible end wall on the far/left side, camera-facing right/front kept low cutaway.
 b(.26,1.26,6.72,stone,-4.94,.63,-.47);b(.30,.13,6.70,timber,-4.94,1.32,-.47);
 b(.21,1.54,3.0,wallWood,-4.95,2.15,-2.47);
 for(let j=0;j<3;j++){let z=-3.44+j*.93;b(.05,.86,.78,0xdce8e8,-4.82,2.62,z);b(.10,.08,.86,timber,-4.78,2.17,z);b(.10,.08,.86,timber,-4.78,3.09,z);b(.10,.96,.08,timber,-4.78,2.62,z-.43);b(.10,.96,.08,timber,-4.78,2.62,z+.43);}
 for(const z of [-3.72,-1.90,.30,2.70])b(.21,2.1,.21,beamColor,-4.78,1.05,z);
 // Timber gable and snow-shingled partial roof shelter the upper rear stands.
 // The near roof half is cut away; all sight lines into the pitch remain open.
 const beams=[];function beam(a,c,width=.16){beams.push({a,c,width});}
 beam([-4.85,4.55,-3.55],[0,5.6,-3.55],.28);beam([0,5.6,-3.55],[4.85,4.55,-3.55],.28);
 beam([-4.85,4.55,-3.55],[4.85,4.55,-3.55],.20);beam([0,4.55,-3.55],[0,5.6,-3.55],.18);
 for(const z of [-3.78,-3.05,-2.54]){beam([-4.88,4.55,z],[0,5.60,z],.21);beam([0,5.60,z],[4.88,4.55,z],.21);}
 for(const x of [-4.85,-3.2,-1.6,0,1.6,3.2,4.85]){let y=5.60-Math.abs(x)*1.05/4.85;beam([x,y,-3.98],[x,y,-2.48],.14);}
 // Two sloped shell panels, narrow shingle strips and snow caps in a single
 // color-instanced batch. No new lights/shadows/textures. Cutaway depth 1.34u.
 const roofRows=[],roofSlope=Math.atan2(1.05,4.94),roofHeight=x=>5.60-Math.abs(x)*1.05/4.94;
 for(const side of [-1,1]){
  const x=side*2.47,rz=-side*roofSlope;
  roofRows.push({x,y:roofHeight(x)+.055,z:-3.35,w:5.08,h:.15,d:1.42,c:0x65452f,rz});
  for(let j=0;j<6;j++){const sx=side*(.43+j*.83);roofRows.push({x:sx,y:roofHeight(sx)+.16,z:-3.36,w:.86,h:.10,d:1.43,c:[0x806044,0x77553c,0x8e6749][j%3],rz});}
  for(let j=0;j<5;j++){const sx=side*(.48+j*.90);roofRows.push({x:sx,y:roofHeight(sx)+.225,z:-3.75,w:.86,h:.065,d:.54,c:j%2?0xf1f4fa:0xdce6ed,rz});}
 }
 roofRows.push({x:0,y:5.79,z:-3.36,w:.22,h:.12,d:1.46,c:0xf1f4fa,rz:0});
 const roofDeck=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0xffffff,roughness:.92,flatShading:true}),roofRows.length),roofDummy=new T.Object3D(),roofColor=new T.Color();
 roofRows.forEach((v,i)=>{roofDummy.position.set(v.x,v.y,v.z);roofDummy.rotation.set(0,0,v.rz);roofDummy.scale.set(v.w,v.h,v.d);roofDummy.updateMatrix();roofDeck.setMatrixAt(i,roofDummy.matrix);roofDeck.setColorAt(i,roofColor.setHex(v.c));});
 roofDeck.name='arena-pitched-snow-roof-cutaway';roofDeck.castShadow=false;roofDeck.receiveShadow=false;roofDeck.instanceMatrix.needsUpdate=true;roofDeck.instanceColor.needsUpdate=true;roofDeck.computeBoundingSphere();g.add(roofDeck);
 const bm=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:beamColor,roughness:.9}),beams.length),dummy=new T.Object3D(),up=new T.Vector3(0,1,0);
 beams.forEach(({a,c,width},i)=>{let A=new T.Vector3(...a),C=new T.Vector3(...c),v=C.clone().sub(A);dummy.position.copy(A).add(C).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(up,v.clone().normalize());dummy.scale.set(width,v.length(),width);dummy.updateMatrix();bm.setMatrixAt(i,dummy.matrix);});bm.name='arena-timber-trusses';g.add(bm);
 // Full-length X-ray canopy above the existing warm rear timber shingle
 // section. The exterior remains fully covered; inside it is deliberately
 // transparent and non-pickable, allowing the camera to reveal the match.
 const canopy=arenaCanopy(T,g,{width:9.94,depth:7.98,eave:4.58,rise:1.15,interior:true});
 // Warm hanging fixtures under roof line; additive lighting capped at two.
 for(const x of [-3.3,-1.1,1.1,3.3]){b(.055,.36,.055,beamColor,x,4.28,-2.88);k.cyl(.25,.19,.25,0x363c39,x,4.07,-2.88);k.cyl(.23,.045,.23,amber,x,3.96,-2.88); }
 if(T.PointLight)for(const x of [-2.4,2.4]){let l=new T.PointLight(0xffd7a3,.62,7.5,2);l.position.set(x,3.77,-2.45);l.castShadow=false;g.add(l);}
 b(4.6,1.10,.20,ink,0,3.03,-3.59);
 const board=sign(o.signPlane,g,'MATCH DAY',0,3.05,-3.43,4.30,.85);let boardCanvas=null,boardCtx=null,boardTex=null,boardMesh=null;
 if(typeof document!=='undefined'&&document.createElement){boardCanvas=document.createElement('canvas');boardCanvas.width=1024;boardCanvas.height=256;boardCtx=boardCanvas.getContext('2d');
  if(boardCtx){boardTex=new T.CanvasTexture(boardCanvas);if(T.SRGBColorSpace)boardTex.colorSpace=T.SRGBColorSpace;boardMesh=new T.Mesh(new T.PlaneGeometry(4.30,.95),new T.MeshBasicMaterial({map:boardTex}));boardMesh.position.set(0,3.03,-3.40);g.add(boardMesh);if(board)board.visible=false;}}
 const scoreFlashMesh=new T.Mesh(new T.BoxGeometry(4.34,.11,.075),new T.MeshStandardMaterial({color:0x23464e,emissive:0x23464e,emissiveIntensity:.08}));scoreFlashMesh.position.set(0,3.61,-3.36);g.add(scoreFlashMesh);
 function scoreboardFlash(side,on){const c=on?(side==='home'?home:away):ink;scoreFlashMesh.material.color.setHex(c);scoreFlashMesh.material.emissive.setHex(c);scoreFlashMesh.material.emissiveIntensity=on?.56:.08;}
 let scoreboard=null,lastLabel='';
 function setScore(s){scoreboard=s||null;r.userData.stadiumScore=scoreboard;const a=s?.home,c=s?.away;const h=Number.isInteger(s?.homeScore)?s.homeScore:null,v=Number.isInteger(s?.awayScore)?s.awayScore:null;const label=a&&c?String(a.short)+' '+(h??'–')+' : '+(v??'–')+' '+String(c.short)+' '+(Number.isInteger(s.minute)?s.minute+"'":''):'MATCH DAY';
 if(label===lastLabel)return;lastLabel=label;if(!boardCtx)return;const cx=boardCtx;cx.fillStyle='#102e34';cx.fillRect(0,0,1024,256);cx.textAlign='center';cx.fillStyle='#ffc477';cx.font='bold 36px sans-serif';cx.fillText('ALPINE LEAGUE · '+(Number.isInteger(s?.minute)?s.minute+'′':'MATCH DAY'),512,48);cx.font='bold 76px sans-serif';cx.fillStyle=a?.color||'#d8ebeb';cx.fillText(a?.short||'HOME',200,134);cx.fillStyle='#fff4df';cx.fillText(h===null?'—':h+' : '+v,512,134);cx.fillStyle=c?.color||'#d8ebeb';cx.fillText(c?.short||'AWAY',824,134);cx.font='27px sans-serif';cx.fillStyle='#e3f2f2';cx.fillText(a?.name||'Awaiting fixture',220,211);cx.fillText(c?.name||'Awaiting fixture',805,211);boardTex.needsUpdate=true;}
 setScore(o.scoreboard||null);
 // Back team benches and changing alcoves, all physical furniture. Separate staff-only access.
 [-1,1].forEach(side=>{let x=side*3.74,col=side<0?home:away;b(1.45,.68,.61,wood,x,.34,-2.94);ob(x,-2.94,1.42,.62);
  for(let i=0;i<3;i++){let xx=x-.44+i*.44;b(.39,1.21,.28,ink,xx,.61,-3.48);b(.29,1.04,.045,col,xx,.63,-3.31);b(.04,.13,.03,amber,xx+.1,.60,-3.27);}ob(x,-3.48,1.44,.3);
  sign(o.signPlane,g,side<0?'HOME CHANGING':'AWAY CHANGING',x,1.65,-3.27,1.57,.25);});
 // Concession stall at right concourse, ticket/check kiosk at front-left.
 b(.86,.66,1.13,wood,4.32,-.0+.33,-.24,{stadiumAction:'concession'});b(.97,.11,1.26,teal,4.32,.72,-.24,{stadiumAction:'concession'});ob(4.32,-.24,.86,1.13);b(.08,1.9,1.16,metal,4.70,.95,-.24);sign(o.signPlane,g,'CONCESSIONS',4.28,1.68,.39,1.20,.24);
 for(let i=0;i<3;i++)k.cyl(.12,.20,.12,i%2?amber:snow,4.30,.88,-.63+i*.29);
 b(.92,.68,.74,wood,-3.77,.34,2.77,{stadiumAction:'ticket'});b(1.03,.10,.83,teal,-3.77,.73,2.77,{stadiumAction:'ticket'});ob(-3.77,2.77,.92,.74);
 b(.32,.33,.18,ink,-3.77,.91,2.77);b(.27,.20,.024,ice,-3.77,.94,2.88,null,true);sign(o.signPlane,g,'TICKET CHECK',-3.74,1.31,3.18,1.46,.22);sign(o.signPlane,g,'0.25 CASH · IN-GAME',-3.73,.38,3.19,1.4,.18);
 // Four playable front-row spectator seats, all use real host sit/stand system.
 const seats=[];
 [-2.1,-.95,1.62,2.75].forEach((x,i)=>{const z=2.34,col=i<2?home:away,seat={local:[x,z],height:.41,yaw:Math.PI,approach:[x,3.12]};r.userData.seats.push(seat);seats.push(seat);ob(x,z,.68,.66);b(.68,.16,.66,timber,x,.18,z,{seat});b(.64,.12,.59,col,x,.35,z,{seat});b(.67,.52,.16,wood,x,.58,z+.30,{seat});b(.085,.30,.60,timber,x-.36,.38,z);b(.085,.30,.60,timber,x+.36,.38,z);});
 // Tiered stone/timber spectator terraces and guardrails within existing protected rear strip.
 const crowdPalette=[0xa55b45,0x65959b,0x9b8052,0x6d9c83,0x8b6f9d,0x557b9e,0xc48065,0x9a6c4f];let staticSpectators=0;
 function spectator(x,z,y,i,rot=0){const c=crowdPalette[i%crowdPalette.length],fur=[0xeae9df,0xf1f2ec,0xd6d8d7][i%3];let sx=Math.sin(rot),sz=Math.cos(rot);
  b(.32,.30,.24,c,x,y+.20,z,null,false,rot);k.part('ico',x,y+.49,z,.29,.31,.27,fur,rot);
  b(.21,.11,.035,0x94b9ba,x+sx*.13,y+.47,z+sz*.13,null,false,rot);b(.28,.085,.07,i%4===0?amber:c,x+sx*.15,y+.35,z+sz*.15,null,false,rot);
  for(const side of [-1,1]){b(.09,.25,.11,fur,x+Math.cos(rot)*side*.18,y+.22,z-Math.sin(rot)*side*.18,null,false,rot);b(.12,.14,.26,0x4a504e,x+Math.cos(rot)*side*.08,y+.035,z+sz*.115,null,false,rot);}
  staticSpectators++;
 }
 // Preserve original rear access exclusion; no decorative crowd in walkable aisle.
 for(let i=0;i<3;i++){const z=-2.89-i*.39,y=.23+i*.29;b(5.38,.27+i*.28,.38,stone,0,y/2,z);b(5.42,.09,.40,wood,0,y+.08,z);for(let j=0;j<10;j++){let x=-2.43+j*.54;if(i!==1)spectator(x,z-.02,y+.12,i*10+j,0);}}
 ob(0,-3.11,5.5,.83);
 // Rails and timber treads at back terrace edge (outside the player concourse).
 for(const x of [-2.65,-1.32,0,1.32,2.65])b(.075,.54,.075,timber,x,1.08,-3.73);
 b(5.46,.095,.12,wood,0,1.32,-3.73);
 // Side galleries wrapped round both ends. Front cutaway stays low and entry not blocked.
 for(const side of [-1,1]){let x=side*4.50;ob(x,2.75,.65,.84);
  for(let j=0;j<2;j++){let z=2.54+j*.43,h=.19+j*.23;b(.65,h,.40,stone,x,h/2,z);b(.65,.10,.40,wood,x,h+.05,z);spectator(x,z,h+.10,36+j+(side>0?8:0),Math.PI);}
  // Balcony crowd high above actual changing booths; no new collision surface in concourse.
  b(1.45,.14,.64,stone,side*3.74,1.38,-3.00);b(1.48,.09,.67,wood,side*3.74,1.48,-3.00);
  for(let j=0;j<3;j++){let xx=side*3.74-.49+j*.48;spectator(xx,-3.03,1.54,48+j+(side>0?3:0));b(.06,.44,.065,timber,xx,1.70,-2.68);}
  b(1.50,.10,.10,wood,side*3.74,1.94,-2.68);
 }
 // Near-side two-tier bleachers outside the collision boundary. The broad central
 // entry and four real seat approaches remain clear. Low front cutaway keeps view open.
 for(const side of [-1,1]){const xs=side<0?[-4.18,-3.72,-3.26,-2.80,-2.34,-1.88,-1.42,-.96]:[1.67,2.13,2.59,3.05,3.51,3.97,4.43];
  for(let row=0;row<2;row++){const z=3.53+row*.34,h=.19+row*.24;let lo=xs[0]-.22,hi=xs[xs.length-1]+.22;
   b(hi-lo,h,.31,stone,(lo+hi)/2,h/2,z);b(hi-lo,.085,.31,wood,(lo+hi)/2,h+.045,z);
   // alternating occupied / empty seats preserve real visual variety and sightlines.
   for(let j=0;j<xs.length;j++){if((j+row)%5!==4)spectator(xs[j],z,h+.09,60+j+row*8+(side>0?20:0),Math.PI);}
  }}
 // Near corners timber rails do not cross the exit.
 for(const side of [-1,1]){b(1.25,.10,.10,wood,side*4.24,.52,3.93);for(let j=0;j<4;j++)b(.07,.48,.07,timber,side*(3.67+j*.37),.27,3.93);}
 b(1.45,.035,.55,amber,.5,.06,3.54);sign(o.signPlane,g,'EXIT',.5,.24,3.72,1.2,.22);
 // Free, separate timing-shot practice lane on the concourse. Rink stays blocked.
 const laneX=-4.47,laneZ=-.12;
 b(.81,.06,2.20,ice,laneX,.08,laneZ,{stadiumAction:'practice'});ob(laneX,laneZ,.81,2.20);
 b(.06,.26,2.20,teal,-4.89,.19,laneZ);b(.80,.30,.06,ink,laneX,.23,-1.25);
 const target=new T.Mesh(new T.RingGeometry(.20,.255,24),new T.MeshBasicMaterial({color:0xffcc69,side:T.DoubleSide}));target.position.set(laneX,.50,-1.21);target.userData.stadiumAction='practice';g.add(target);
 const practicePuck=new T.Mesh(new T.SphereGeometry(.075,12,8),new T.MeshStandardMaterial({color:0xf1f0dc}));practicePuck.position.set(laneX,.145,.84);practicePuck.userData.stadiumAction='practice';g.add(practicePuck);
 // One lightweight net line mesh; goal frame lies entirely inside protected practice lane.
 const practiceNet=new T.Group();practiceNet.position.set(laneX,.48,-1.20);const netVertices=[];
 for(let j=0;j<=6;j++){const x=-.34+j*.68/6;netVertices.push(x,-.30,0,x,.26,0);}
 for(let j=0;j<=5;j++){const y=-.30+j*.56/5;netVertices.push(-.34,y,0,.34,y,0);}
 const netGeo=new T.BufferGeometry();netGeo.setAttribute('position',new T.Float32BufferAttribute(netVertices,3));practiceNet.add(new T.LineSegments(netGeo,new T.LineBasicMaterial({color:0xeaf7ef,transparent:true,opacity:.72})));g.add(practiceNet);
 [-1,1].forEach(side=>b(.045,.64,.045,snow,laneX+side*.35,.48,-1.18));b(.74,.045,.045,snow,laneX,.79,-1.18);
 sign(o.signPlane,g,'FREE PRACTICE',laneX,1.03,-1.23,1.07,.19);
 const practiceEffect=globalThis.YetiStadiumMatchMotion?.practice({THREE:T,puck:practicePuck,target,net:practiceNet,start:{x:laneX,y:.145,z:.84},end:{x:laneX,y:.145,z:-1.11},missOffset:.28,lateralAxis:'x'});
 const clock=()=>typeof performance!=='undefined'?performance.now():Date.now();
 let practiceState={mode:'idle',start:0,shot:0,accuracy:null,hit:null},practiceEndpoint=laneX;
 function beginPractice(now=clock()){if(practiceState.mode==='shot')return false;practiceEffect?.reset();practicePuck.position.set(laneX,.145,.84);target.material.color.setHex(0xffcc69);practiceState={mode:'aim',start:now,shot:0,accuracy:null,hit:null};return true;}
 function timing(now=clock()){return practiceState.mode==='aim'?.5+.5*Math.sin((Math.max(0,now-practiceState.start)/1600)*Math.PI*2-Math.PI/2):null;}
 function shootPractice(now=clock()){if(practiceState.mode!=='aim')return null;const value=timing(now),accuracy=1-Math.abs(.5-value)*2,hit=accuracy>=.76;practiceEndpoint=laneX+(hit?0:value>.5?.28:-.28);practiceState={mode:'shot',start:practiceState.start,shot:now,accuracy,hit};return {accuracy,hit};}
 function tickPractice(now=clock(),reduced=false){practiceEffect?.update(now,practiceState,reduced);if(practiceState.mode!=='shot')return;const f=reduced?1:Math.min(1,Math.max(0,(now-practiceState.shot)/650));if(!practiceEffect)practicePuck.position.set(laneX+(practiceEndpoint-laneX)*f,.145+Math.sin(f*Math.PI)*.12,.84+(-1.11-.84)*f);if(f>=1){practiceState.mode='result';target.material.color.setHex(practiceState.hit?0x4edba7:0xff8467);}}
 function cancelPractice(){practiceEffect?.reset();practiceState={mode:'idle',start:0,shot:0,accuracy:null,hit:null};practicePuck.position.set(laneX,.145,.84);target.material.color.setHex(0xffcc69);}
 const practice={begin:beginPractice,shoot:shootPractice,timing,tick:tickPractice,cancel:cancelPractice,snapshot:()=>({...practiceState})};
 // Limited real-rig match actors behind protective boards; no collision/score side effects.
 const actors=[],crowd=[];const make=o.buildYeti;
 function character(x,z,y,color,kind,i){
   if(!make)return null;const rig=make(kind==='player'?.28:.25),v=rig?.group;if(!v)return null;
   // Counter-scale horizontal component so all original rig proportions survive room scale.
   v.scale.x/=ROOM.sx;v.scale.z/=ROOM.sz;v.position.set(x,y,z);g.add(v);v.rotation.y=kind==='player'?(i%2?Math.PI/2:-Math.PI/2):0;
   // Only this arena actor's scarf is recolored; clone materials to protect original hero and shared cache.
   rig.parts?.conceptScarf?.traverseVisible(mesh=>{if(mesh.isMesh&&mesh.material?.color){const colorMat=mesh.material.clone();colorMat.color.setHex(color);mesh.material=colorMat;}});
   if(rig.parts?.torso){const jersey=new T.Mesh(new T.BoxGeometry(1.34,.75,.12),new T.MeshStandardMaterial({color,roughness:.9,flatShading:true}));jersey.position.set(0,.65,.56);rig.parts.torso.add(jersey);}
   const compacted=compactRig(T,rig);return {group:v,parts:rig.parts,x,z,y,i,compacted};
 }
 // Five per side: a yellow keeper, two defenders and two attackers in distinct lanes.
 const formation=[[2.70,0],[1.90,-.90],[1.90,.90],[.72,-.45],[.72,.45]];
 for(let i=0;i<10;i++){const side=i<5?-1:1,n=i%5,spot=formation[n],a=character(side*spot[0],pz+spot[1],pitch.y,n===0?0xeecb46:side<0?home:away,'player',i);if(a){a.team=side<0?'home':'away';a.role=n===0?'goalie':'field';actors.push(a);}}
 for(let i=0;i<7;i++){const a=character(-2.34+i*.78,-3.22,.53,i<3?home:away,'crowd',i);if(a){a.team=i<3?'home':'away';a.group.rotation.y=0;if(a.parts?.legL){a.parts.legL.rotation.x=-Math.PI/2;a.parts.legR.rotation.x=-Math.PI/2;}crowd.push(a);}}
 const puck=new T.Mesh(new T.SphereGeometry(.095,12,8),new T.MeshStandardMaterial({color:0xf1f0dc}));puck.name='stadium-match-ball';puck.position.set(0,.24,pz);g.add(puck);const motion=globalThis.YetiStadiumMatchMotion?.create({THREE:T,actors,crowd,ball:puck,pitch,scoreboardFlash});
 function update(t,reduced=false){
  tickPractice(clock(),reduced);if(motion){motion.update(t,{scoreboard,fixture:o.fixture,reducedMotion:reduced,visible:typeof document==='undefined'||document.visibilityState==='visible'});return;}if(reduced)return;
  actors.forEach(a=>{a.group.position.x=a.x+Math.sin(t*.8+a.i*1.6)*.28;a.group.position.z=a.z+Math.cos(t*.72+a.i)*.18;if(a.parts?.legL){const stride=Math.sin(t*7+a.i)*.46;a.parts.legL.rotation.x=stride;a.parts.legR.rotation.x=-stride;a.parts.armL.rotation.x=-stride*.6;a.parts.armR.rotation.x=stride*.6;}});
  puck.position.set(Math.sin(t*.83)*1.75,.24,pz+Math.cos(t*.94)*.82);
  crowd.forEach(a=>{if(!a.parts?.armR)return;const cheer=scoreboard?.crowd==='home-cheer'&&a.i<2||scoreboard?.crowd==='away-cheer'&&a.i>=2;a.parts.armR.rotation.x=cheer?-1.25+Math.sin(t*6+a.i)*.19:.08+Math.sin(t*.8+a.i)*.05;});
 }
 r.userData.stadium={room:ROOM,canopy,pitch,seats,practice,actorsList:actors,crowdList:crowd,ball:puck,fixture:o.fixture||null,actors:actors.length,crowd:crowd.length,staticSpectators,actorDrawGroups:[...actors,...crowd].reduce((n,a)=>n+a.compacted,0),stats:k.finish(),update,setScore};
 r.userData.roomPropInventory={name:'stadium',pitch:true,changingAlcoves:2,concessions:1,ticketCheck:1,practiceLane:true,playerSeats:seats.length,visualSpectators:crowd.length+staticSpectators};return true;
}
return {EXTERIOR,ROOM,exterior,build};
});
