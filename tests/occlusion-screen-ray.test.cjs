// Actual orthographic raycast must match the rendered Yeti screen projection.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
require('../assets/three.min.js');const THREE=global.THREE, YetiCamera=require('../js/yeti-camera.js');
const source=fs.readFileSync('index.html','utf8');
const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-8,8,8,-8,.1,100);camera.position.set(0,0,10);camera.lookAt(0,0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
const original=new THREE.MeshBasicMaterial({opacity:.6,transparent:true,depthWrite:false}),geometry=new THREE.BoxGeometry(.7,.7,.7);
function groupAt(x){const g=new THREE.Group(),m=new THREE.Mesh(geometry,original);g.userData.occluder=true;g.position.set(x,.54,5);g.add(m);scene.add(g);return {g,m}}
const actual=groupAt(4),falsePerspective=groupAt(2),batch=new THREE.InstancedMesh(geometry,original,2);
const matrix0=new THREE.Matrix4().makeTranslation(4,.54,3),matrix1=new THREE.Matrix4().makeTranslation(2,.54,3);
batch.setMatrixAt(0,matrix0);batch.setMatrixAt(1,matrix1);scene.add(batch);scene.updateMatrixWorld(true);
const ctx=vm.createContext({THREE,YetiCamera,camera,yeti:{position:new THREE.Vector3(4,0,0)},activeRoom:null,camRig:{faded:{}},treeFades:{},occlusionClock:0,occlusionRay:null,reducedMotion:true,window:{YetiCamera,__occluders:[actual.g,falsePerspective.g],__forestPositions:[{x:4,y:.54,z:3,r:.4},{x:2,y:.54,z:3,r:.4}],__forestBatches:[batch]}});
vm.runInContext(source.slice(source.indexOf('function updateOcclusion('),source.indexOf('function updateChevrons(')),ctx);
vm.runInContext('updateOcclusion(.11)',ctx);
assert.equal(ctx.camRig.faded[actual.g.uuid].target,.35);assert.equal(ctx.camRig.faded[falsePerspective.g.uuid].target,1);assert.notEqual(actual.m.material,original);assert.equal(falsePerspective.m.material,original);assert.equal(original.opacity,.6);assert(Math.abs(actual.m.material.opacity-.21)<1e-10);
assert(ctx.treeFades[0]);assert(!ctx.treeFades[1]);const measured=new THREE.Matrix4();batch.getMatrixAt(1,measured);assert(measured.elements.every((v,i)=>Math.abs(v-matrix1.elements[i])<1e-6));assert.equal(batch.children.length,1);
ctx.yeti.position.x=0;vm.runInContext('updateOcclusion(.11)',ctx);
assert.equal(actual.m.material,original);assert.equal(batch.children.length,0);batch.getMatrixAt(0,measured);assert(measured.elements.every((v,i)=>Math.abs(v-matrix0.elements[i])<1e-6));assert.equal(original.opacity,.6);
console.log('Actual orthographic screen-ray occlusion: only on-screen occluders fade, false camera-position hits avoided, original materials and tree instance restored');
