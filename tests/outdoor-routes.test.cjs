const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');require('../assets/three.min.js');const THREE=global.THREE,Routes=require('../js/yeti-outdoor-routes.js');
const html=fs.readFileSync('index.html','utf8'),noop=()=>{},Props=require('../js/yeti-world-props.js');
const ctx=vm.createContext({THREE,console,innerWidth:1280,document:{createElement(){return {getContext:()=>new Proxy({}, {get(_,key){if(key==='createRadialGradient')return ()=>({addColorStop:noop});return noop;},set(){return true;}})}}},YetiWorldProps:Props,window:{YetiWorldProps:Props},S:{equipped:[],homeTier:0},OUTFITS:['cap','scarf','shades','chain','crown'].map(id=>({id})),rand:(a,b)=>(a+b)/2,pick:a=>a[0]});
require('./geometry-runtime.cjs')(ctx);
vm.runInContext(html.slice(html.indexOf('/* ---------------- Three.js town'),html.indexOf('function initScene()')),ctx);vm.runInContext('scene=new THREE.Scene();buildTown();',ctx);
const kinds=new Set(['pine','birch','boulder','planter','mailbox','bins','mapKiosk','hangingSign','curvedBench','cafe','bollards','bikeRack','lantern','campfire','delivery','woodcutting','chest','signpost']);const solids=ctx.window.__worldProps.debugState().placements.filter(p=>p.r>=.4&&kinds.has(p.kind)).map(p=>({x:p.x,z:p.z,r:p.r,kind:p.kind}));ctx.window.__forestPositions.forEach(p=>solids.push({x:p.x,z:p.z,r:Math.min(.43,p.r*.45),kind:'tree trunk'}));ctx.window.__outdoorBenches.forEach(g=>{let p=g.userData.bench;solids.push({x:p.x,z:p.z,w:1.70,d:.48,yaw:p.yaw,kind:'bench'});});solids.push(...ctx.window.__townExpansion.solids);const router=Routes.create({bound:ctx.WORLD_WALK_BOUND,locations:()=>ctx.LOCATIONS,riverSamples:ctx.riverWaterSamples,bridges:ctx.bridgeSurfaces,obstacles:solids});assert(solids.length>20);for(const p of solids)assert(!router.free(p.x,p.z),'solid must block center '+p.kind);
const points=ctx.LOCATIONS.map(l=>({id:l.id,x:l.door[0],z:l.door[1]}));
assert(router.free(-8,0),'guest spawn dry');assert(!router.waterFree(12,-7),'lake interior blocked');assert(router.dockAt(12,-6.45)&&router.waterFree(12,-6.45),'approved dock walkable');
const wet=ctx.riverWaterSamples.find(v=>Math.abs(v.x)<17&&Math.abs(v.z)<17&&!router.bridgeAt(v.x,v.z));assert(wet&&!router.waterFree(wet.x,wet.z));assert.equal(router.plan({x:-8,z:0},wet,false),null);
for(const b of ctx.bridgeSurfaces){assert(router.bridgeAt(b.x,b.z)&&router.waterFree(b.x,b.z));assert(ctx.surfaceHeight(b.x,b.z)>=b.y+.37);}
for(const a of points)for(const b of points){if(a===b)continue;const route=router.plan(a,b,false);assert(route&&route.length, a.id+' → '+b.id);let prev=a;for(const p of route){assert(router.free(p.x,p.z));assert(router.clearSegment(prev,p),'route crosses water/building '+a.id+' → '+b.id);prev=p;}assert(Math.hypot(prev.x-b.x,prev.z-b.z)<.60);}
for(const l of ctx.LOCATIONS){const raw=ctx.locationPath(l);const path=router.route(raw[0],raw.slice(1),false);assert(path,'authored route '+l.id);let prev=raw[0];for(let p of path){assert(router.clearSegment(prev,p));prev=p;}}
assert(!router.waterSegment({x:8.8,z:-7},{x:15.2,z:-7}),'direct lake walk must be rejected');for(const g of ctx.window.__outdoorBenches){let p=g.userData.bench;assert(router.free(p.x+Math.sin(p.yaw)*.95,p.z+Math.cos(p.yaw)*.95),'bench approach remains free');}
console.log('Outdoor route PASS: all 56 destination pairs + authored eight approaches, river/lake rejection, real bridge and dock clearance, dry segments');

// The actual Hub-upstairs exit restores the outside Hub doorway, then the
// shortcut concatenates the reversed Hub path and the Bank approach. This
// exact desktop path originally grazed a rotated building corner missed by
// the lengthy route's .15 sample spacing but hit by frame-sized movement.
const hub=ctx.LOCATIONS.find(l=>l.id==='hangout'),bank=ctx.LOCATIONS.find(l=>l.id==='bank');
let at={x:hub.door[0],z:hub.door[1]},pointsToBank=ctx.locationPath(hub).slice(0,-1).reverse().concat(ctx.locationPath(bank).slice(1));
if(Math.hypot(at.x-pointsToBank[0][0],at.z-pointsToBank[0][1])<.8)pointsToBank.shift();
const bankRoute=router.route(at,pointsToBank,false);assert(bankRoute&&bankRoute.length);let speed=0;
for(let i=0;i<bankRoute.length;i++){const target=bankRoute[i];let n=0;while(Math.hypot(target.x-at.x,target.z-at.z)>.005&&n++<3000){const dx=target.x-at.x,dz=target.z-at.z,d=Math.hypot(dx,dz),max=3.0,desired=i<bankRoute.length-1?max:Math.min(max,Math.max(.55,Math.sqrt(2*12*d)));speed+=(desired-speed)*(1-Math.exp(-1/60*8.5));const step=Math.min(d,Math.max(.12,speed)/60),next={x:at.x+dx/d*step,z:at.z+dz/d*step};assert(router.clearSegment(at,next),'desktop Hub→Bank movement step blocked '+JSON.stringify([at,next]));assert(router.free(next.x,next.z));at=next;}assert(n<3000);}
assert(Math.hypot(at.x-bank.door[0],at.z-bank.door[1])<.01);console.log('Desktop authored Hub→Bank route, actual 60 Hz movement-sized dry segments: PASS',bankRoute.length);
// New approach leaves room for players side-by-side on the bank road.
assert.equal(bank.pos[1],-17.5);
for(const x of [.4,1.4,2.4])assert(router.free(x,-12.2),'bank forecourt must be open '+x);
assert(ctx.MOVEMENT_PACE.manualOutdoor<=2.5&&ctx.MOVEMENT_PACE.autoOutdoor<=2.3);
assert(ctx.MOVEMENT_PACE.manualIndoor<=1.25&&ctx.MOVEMENT_PACE.autoIndoor<=1.15);
assert(ctx.MOVEMENT_PACE.segmentTimeout>=Math.hypot(60,60)/ctx.MOVEMENT_PACE.autoOutdoor);
console.log('Bank approach + slower movement caps PASS');
const corner=Routes.create({bound:10,locations:[{pos:[0,0],footprint:{w:2,d:2,yaw:Math.PI/4}}]});assert(!corner.clearSegment({x:-2,z:1.6},{x:2,z:1.6}),'continuous check catches narrow rotated building corner');

assert(!corner.clearSegment({x:NaN,z:0},{x:0,z:0}));const circle=Routes.create({bound:10,obstacles:[{x:0,z:0,r:.2}]});assert(!circle.clearSegment({x:-3,z:.3799},{x:3,z:.3799}),'continuous circle check catches shallow tangency');
