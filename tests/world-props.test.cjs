// Actual approved outdoor module integrated with current buildTown/Three.js.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('../assets/three.min.js');const T=global.THREE, Props=require('../js/yeti-world-props.js');
const html=fs.readFileSync('index.html','utf8');const noop=()=>{};
const mkctx=()=>new Proxy({}, {get(_,key){if(key==='createRadialGradient')return ()=>({addColorStop:noop});return noop;},set(){return true;}});
function build(width){
 const ctx=vm.createContext({THREE:T,YetiWorldProps:Props,innerWidth:width,console,document:{createElement(){return {getContext:mkctx}}},window:{YetiWorldProps:Props},S:{equipped:[],homeTier:0},OUTFITS:['cap','scarf','shades','chain','crown'].map(id=>({id})),rand:(a,b)=>(a+b)/2,pick:a=>a[0]});
 require('./geometry-runtime.cjs')(ctx);
vm.runInContext(html.slice(html.indexOf('/* ---------------- Three.js town'),html.indexOf('function initScene()')),ctx);
 vm.runInContext('scene=new THREE.Scene();buildTown();',ctx);
 return ctx;
}
const sample=points=>new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p[0],0,p[1]))).getPoints(Math.max(40,points.length*15)).map(v=>({x:v.x,z:v.z}));
const lineDistance=(x,z,line)=>Math.min(...line.slice(1).map((b,i)=>Props.segmentDistance(x,z,line[i],b)));
const river=sample([[-18,-24],[-16,-20],[-15,-15],[-9,-9],[-6,1],[-10,10],[-6,24]]);
const variants={planter:3,hangingSign:2};
for(const width of [390,1280]){
 const ctx=build(width),ctl=ctx.window.__worldProps,state=ctl.debugState(),town=ctx.window.__alpineTown;
 assert.equal(ctl.root.parent,town);assert.equal(ctl.root.name,'approved-outdoor-prop-accents');assert(ctl.root.userData.decorativeOnly);
 assert.equal(state.batches,7);assert.equal(ctl.root.children.length,state.batches+1);assert(state.instances<1100 && state.instances>500);
 assert.equal(state.placements.length,Object.values(state.manifest).reduce((a,b)=>a+b.placed,0));
 assert.deepEqual(Object.keys(state.manifest).sort(),Object.keys(Props.reference).sort());
 for(const [kind,row] of Object.entries(state.manifest)){assert(row.placed>0,`${width} missing ${kind}`);assert(row.reference.includes('art/'));if(variants[kind])assert.equal(row.variants.length,variants[kind]);}
 const routes=Array.from(ctx.LOCATIONS.filter(l=>!l.openArea),loc=>sample(ctx.locationPath(loc)));
 const solid=state.placements.filter(p=>p.r>0);
 for(const p of solid){
  assert(p.status==='decorative-3d');
  for(const route of routes)assert(lineDistance(p.x,p.z,route)>=p.r+.875,`route clearance: ${p.kind}`);
  assert(lineDistance(p.x,p.z,river)>=p.r+.95+.175,`river clearance: ${p.kind}`);
  assert(Math.hypot((p.x-12)/(3.7+p.r+.1),(p.z+7)/(2.775+p.r+.1))>=.999,`lake clearance: ${p.kind}`);
  for(const loc of ctx.LOCATIONS.filter(l=>!l.openArea)){const fp=loc.footprint,dx=p.x-loc.pos[0],dz=p.z-loc.pos[1],lx=Math.cos(fp.yaw)*dx-Math.sin(fp.yaw)*dz,lz=Math.sin(fp.yaw)*dx+Math.cos(fp.yaw)*dz, w=loc.id==='home'?6.1:fp.w,d=loc.id==='home'?6.1:fp.d;assert(Math.abs(lx)>=w/2+p.r+.295||Math.abs(lz)>=d/2+p.r+.295,`facade clearance: ${p.kind} ${loc.id}`);assert(Math.hypot(p.x-loc.door[0],p.z-loc.door[1])>=p.r+.995);}
  for(const bench of [[5.5,6],[8,-5],[-3,9]])assert(Math.hypot(p.x-bench[0],p.z-bench[1])>=p.r+1.615,`bench reserve: ${p.kind}`);
 }
 for(let i=0;i<solid.length;i++)for(let j=0;j<i;j++){const a=solid[i],b=solid[j];assert(Math.hypot(a.x-b.x,a.z-b.z)>=a.r+b.r+.115,`overlap: ${a.kind}/${b.kind}`);}
 for(const mesh of ctl.root.children.filter(m=>m.isInstancedMesh)){assert(mesh.isInstancedMesh&&mesh.count>0);assert(mesh.userData.decorativeOnly);assert(mesh.boundingSphere&&mesh.boundingSphere.radius>0);}
 const landscape=ctl.root.getObjectByName('approved-landscape-composition');
 assert(landscape&&landscape.userData.decorativeOnly);
 assert.equal(landscape.geometry.attributes.position.count,state.compositionTriangles*3);
 assert(state.compositionTriangles<3000);
 for(const [kind,count] of Object.entries(state.composition))assert(count>0,`missing composition: ${kind}`);
 const positions=landscape.geometry.attributes.position;
 for(let i=0;i<positions.count;i++)assert(Number.isFinite(positions.getX(i))&&Number.isFinite(positions.getY(i))&&Number.isFinite(positions.getZ(i)));
 console.log(width,JSON.stringify(state.composition),state.compositionTriangles,'triangles in one additional draw');
 const fresh=build(width);assert.deepEqual(fresh.window.__worldProps.debugState().placements,state.placements,'deterministic placement independent of random model UUIDs');
 ctl.dispose();assert(!town.getObjectByName('approved-outdoor-prop-accents'));ctl.dispose();fresh.window.__worldProps.dispose();
 console.log(`${width}px outdoor prop regression: ${state.placements.length} clusters, ${state.instances} components, ${state.batches} instanced geometry draws, all ${Object.keys(state.manifest).length} categories represented, route/door/bench/water clearances passed`);
}
