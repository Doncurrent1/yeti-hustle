const assert=require('node:assert/strict');
const Cam=require('../js/yeti-camera.js');
require('../assets/three.min.js');const THREE=global.THREE;
for(const viewport of [{width:360,height:640},{width:390,height:844}]) {
 const safe=Cam.safeRect(viewport,{bottom:115},{top:viewport.height-120});
 const ids=['home','gigs','bank','market','hangout'];
 const corners=[[-800,-800],[900,-800],[-800,150],[900,viewport.height+100]];
 for(const [x,y] of corners){
  const dest=ids.map(id=>({id,x,y}));
  const results=Cam.layoutDestinationChevrons(dest,viewport,safe);
  assert.equal(results.filter(r=>r.visible).length,5);
  assert.deepEqual(results.map(r=>r.id),ids);
  for(const r of results){
   assert(r.x-24>=0&&r.x+24<=viewport.width);
   assert(r.y-24>=safe.top&&r.y+24<=safe.bottom);
   assert(Cam.destinationIcon(r.id).includes('<svg'));
  }
  for(let i=0;i<results.length;i++)for(let j=i+1;j<results.length;j++)assert(Math.abs(results[i].x-results[j].x)>=55.9||Math.abs(results[i].y-results[j].y)>=55.9, 'Touch targets overlap');
 }
}
const reduced=Cam.createState();reduced.leadX=1.1;reduced.leadZ=.8;
let result=Cam.updateFollow(reduced,{dt:.016,yetiX:2,yetiZ:3,camX:0,camZ:0,reducedMotion:true,indoors:false,viewH:31,aspect:.56});
assert.equal(result.leadX,0);assert.equal(result.leadZ,0);
for(const reducedMotion of [true,false]){const t=Cam.doorTiming(reducedMotion);assert(Math.abs(t.total-(2*t.fade+t.hold))<1e-8);assert(t.total<.6);}
// Shared materials keep their original opacity and reference when an individual group fades.
const shared=new THREE.MeshBasicMaterial({opacity:.55,transparent:true,depthWrite:false});
const opaque=new THREE.MeshBasicMaterial({opacity:.9,transparent:false});
const geometry=new THREE.BoxGeometry(1,1,1),group=new THREE.Group();
const mesh=new THREE.Mesh(geometry,[shared,opaque]);group.add(mesh);
const outside=new THREE.Mesh(geometry,shared);const rec={group};
Cam.setOccluderOpacity(rec,.35);
assert.equal(outside.material,shared);assert.equal(shared.opacity,.55);assert.equal(opaque.transparent,false);
assert.notEqual(mesh.material[0],shared);assert(Math.abs(mesh.material[0].opacity-.1925)<1e-10);assert.equal(mesh.material[0].transparent,true);
Cam.setOccluderOpacity(rec,1);
assert.equal(mesh.material[0],shared);assert.equal(mesh.material[1],opaque);assert.equal(opaque.opacity,.9);assert.equal(rec._fadeMeshes,null);
// Forest geometry uses per-instance ghost, never global instanced material opacity.
const batch=new THREE.InstancedMesh(geometry,opaque,2);
const first=new THREE.Matrix4().makeTranslation(2,3,4),second=new THREE.Matrix4().makeTranslation(7,8,9);
batch.setMatrixAt(0,first);batch.setMatrixAt(1,second);const tree={index:0};
Cam.setTreeOccluderOpacity(tree,.4,[batch],THREE);
let m=new THREE.Matrix4();batch.getMatrixAt(1,m);assert(m.equals(second));assert.equal(batch.material.opacity,.9);
assert.equal(batch.children.length,1);assert(Math.abs(batch.children[0].material.opacity-.36)<1e-10);
Cam.setTreeOccluderOpacity(tree,1,[batch],THREE);
batch.getMatrixAt(0,m);assert(m.equals(first));assert.equal(batch.children.length,0);
assert.deepEqual(Cam.occludedTreeIndices({x:0,y:2,z:0},{x:10,y:2,z:0},[{x:5,y:2,z:0,r:.5},{x:15,y:2,z:0,r:1},{x:6,y:2,z:3,r:.5}]),[0]);
console.log('Camera UI regression: stable portrait hits, immediate reduced motion, true fade timing, private materials, individual tree masks PASS');
