/* Approved Alpine Valley enlarged Town Square, first slice. Physical scenery
   and map descriptors only; no economy, rewards, weather or Save changes. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiTownExpansion=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
const LAYOUT=Object.freeze({terrain:72,walk:30,map:31.5,square:{id:'square',center:[7.5,15.5],w:12,d:10,entry:[3.3,12.3],tree:[7.5,13.4],pad:{x:7.6,z:18,w:6,d:4},bench:{x:3.4,z:18.5,yaw:0},interimExclusion:{x:21.5,z:20.5,w:15,d:13}}});
function location(){const q=LAYOUT.square;return {id:q.id,name:'Town Square',shortName:'Square',color:'#f5c572',pos:q.center.slice(),door:q.entry.slice(),r:6,labelY:5.0,openArea:true,footprint:{w:q.w,d:q.d,yaw:0,h:0}};}
function inRect(x,z,c,pad=0){return Math.abs(x-c.x)<=c.w/2+pad&&Math.abs(z-c.z)<=c.d/2+pad;}
function inSquare(x,z){const q=LAYOUT.square;return inRect(x,z,{x:q.center[0],z:q.center[1],w:q.w,d:q.d})&&!inRect(x,z,q.interimExclusion,.18);}
function reserveForest(x,z){const q=LAYOUT.square;return inSquare(x,z)||inRect(x,z,q.interimExclusion,.7)||Math.hypot(x-q.entry[0],z-q.entry[1])<1.6;}
function backdrop(x,z,r){const f=(33+r)/Math.max(1,Math.abs(x),Math.abs(z));return [x*f,z*f];}
function extendRiver(samples){const p=[{x:-22,z:-36},{x:-20.5,z:-31},{x:-18,z:-24},...samples,{x:-6,z:24},{x:-4.4,z:30},{x:-3,z:36}];return p;}
function build(o){const T=o.THREE,town=o.town,height=o.terrainHeight,mat=o.mat;
 const root=new T.Group();root.name='Alpine Valley outer terrain and Town Square';town.add(root);
 const terrainM=mat(0xffffff,{vertexColors:true,flatShading:true}),terrainParts=[];
 // Keep original tessellated 48×48 central terrain. Four low-detail conforming
 // apron strips share vertices at the same analytical height; no render loop.
 for(const [cx,cz,w,d] of [[0,-30,72,12],[0,30,72,12],[-30,0,12,48],[30,0,12,48]]){
  const g=new T.PlaneGeometry(w,d,Math.ceil(w/1.5),Math.ceil(d/1.5));g.rotateX(-Math.PI/2);g.translate(cx,0,cz);
  const p=g.attributes.position,colors=[];for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),y=height(x,z);p.setY(i,y);const c=new T.Color(y>.55?0xd8e3ef:0xe7edf7);c.multiplyScalar(.96+.04*Math.sin(x*2.1+z*3.6));colors.push(c.r,c.g,c.b);}
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();terrainParts.push(g);
 }
 const utils=T.BufferGeometryUtils,merged=utils?.mergeGeometries?.(terrainParts,false),terrainMeshes=[];
 if(merged){const m=new T.Mesh(merged,terrainM);m.receiveShadow=true;m.name='Expanded walkable snow';root.add(m);terrainMeshes.push(m);terrainParts.forEach(g=>g.dispose());}
 else terrainParts.forEach(g=>{const m=new T.Mesh(g,terrainM);m.receiveShadow=true;root.add(m);terrainMeshes.push(m);});
 // Extensions start exactly at original river endpoints, independent of legacy
 // CatmullRom samples and bridges so old crossings cannot shift.
 const wverts=[],idx=[];function riverSegment(a,b){const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=-dz/len*.95,nz=dx/len*.95,k=wverts.length/3;for(const p of [a,b])wverts.push(p[0]+nx,height(p[0]+nx,p[1]+nz)+.075,p[1]+nz,p[0]-nx,height(p[0]-nx,p[1]-nz)+.075,p[1]-nz);idx.push(k,k+1,k+2,k+1,k+3,k+2);}
 for(const [a,b] of [[[-22,-36],[-20.5,-31]],[[-20.5,-31],[-18,-24]],[[-6,24],[-4.4,30]],[[-4.4,30],[-3,36]]])riverSegment(a,b);
 const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(wverts,3));rg.setIndex(idx);rg.computeVertexNormals();const water=new T.Mesh(rg,mat(0x51b9db,{side:T.DoubleSide,roughness:.30}));root.add(water);
 const buckets=new Map(),dummy=new T.Object3D();
 function part(type,c,x,y,z,w,h,d,ry=0){const key=type+':'+c,b=buckets.get(key)||{type,c,rows:[]};b.rows.push([x,y,z,w,h,d,ry]);buckets.set(key,b);}
 // Square open surface clips temporary stadium's north-east overlap until
 // separately approved arena relocation; preserve its existing exterior/route.
 function paving(x,z,w,d,c){part('box',c,x,height(x,z)+.035,z,w,.055,d);}
 paving(7.5,15.5,12,10,0xc9b7a0);
 const q=LAYOUT.square,p=q.pad;
 // Low stage pad is level walkable, no invented event rules or rewards.
 paving(p.x,p.z,p.w,p.d,0xa47b58);
 for(let i=0;i<6;i++)part('box',0xc99e72,p.x-2.5+i,height(p.x,p.z)+.068,p.z,.96,.025,3.94);
 const [tx,tz]=q.tree,ty=height(tx,tz);part('cyl',0x795336,tx,ty+.42,tz,.42,.84,.42);
 for(const [r,h,y] of [[1.1,2.0,1.55],[.85,1.85,2.68],[.53,1.7,3.78]]){part('cone',0x416e5d,tx,ty+y,tz,r*2,h,r*2);part('cone',0xf0f5fd,tx,ty+y+.19,tz,r*1.57,h*.72,r*1.57);}
 // Festive visual focal point only, no paid decoration or seasonal mechanic.
 for(let i=0;i<12;i++){const a=i*Math.PI*2/12,r=i%2?.58:.84,y=1.70+(i%2)*.87;part('sphere',i%2?0xe8bc64:0xc86c64,tx+Math.cos(a)*r,ty+y,tz+Math.sin(a)*r,.13,.13,.13);}
 part('sphere',0xf6c96b,tx,ty+4.65,tz,.29,.29,.29);
 // A single seat uses existing real bench factory/raycast/occupancy code.
 if(o.bench)o.bench(q.bench.x,q.bench.z,q.bench.yaw);
 for(const b of buckets.values()){
  const g=b.type==='box'?new T.BoxGeometry(1,1,1):b.type==='cyl'?new T.CylinderGeometry(.5,.5,1,8):b.type==='cone'?new T.ConeGeometry(.5,1,8):new T.IcosahedronGeometry(.5,0);
  const m=new T.InstancedMesh(g,mat(b.c,{flatShading:true}),b.rows.length);b.rows.forEach((r,i)=>{dummy.position.set(...r.slice(0,3));dummy.scale.set(...r.slice(3,6));dummy.rotation.y=r[6];dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);});m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();m.receiveShadow=true;m.castShadow=false;root.add(m);
 }
 const life=globalThis.YetiSquareLife?.build({THREE:T,parent:root,terrainHeight:height,mat});
 const solids=[{kind:'square focal tree',x:tx,z:tz,r:1.05},...(life?.solids||[])];
 return {root,terrainMeshes,solids,life,descriptor:{id:'square',center:q.center,w:q.w,d:q.d,entry:q.entry,tree:q.tree,pad:q.pad,bench:q.bench,openArea:true,excludedRect:q.interimExclusion},stats:{terrainTriangles:terrainMeshes.reduce((n,m)=>n+m.geometry.index.count/3,0),batches:buckets.size,meshes:root.children.length,instances:[...buckets.values()].reduce((n,b)=>n+b.rows.length,0)}};
}
function road(o){const T=o.THREE,v=[],idx=[],widths=[];for(let i=1;i<o.route.length;i++){const a=o.route[i-1],b=o.route[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.05)continue;
 let half=.18;for(const h of [.65,.45,.25]){if([-h,h].every(d=>o.router.clearSegment([a[0]-dz/l*d,a[1]+dx/l*d],[b[0]-dz/l*d,b[1]+dx/l*d]))){half=h;break;}}widths.push(half*2);
 const steps=Math.max(1,Math.ceil(l/.35)),offset=v.length/3;for(let j=0;j<=steps;j++){const x=a[0]+dx*j/steps,z=a[1]+dz*j/steps;for(const d of [-half,half]){const xx=x-dz/l*d,zz=z+dx/l*d;v.push(xx,o.terrainHeight(xx,zz)+.076,zz);}if(j){const k=offset+j*2;idx.push(k-2,k-1,k,k-1,k+1,k);}}
 }const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();const mesh=new T.Mesh(geo,o.mat(0xc6a788,{side:T.DoubleSide}));mesh.name='Actual square route pavement';mesh.receiveShadow=true;o.town.add(mesh);return {mesh,widths};}
 return {LAYOUT,location,inSquare,reserveForest,backdrop,extendRiver,build,road};
});
