const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const nav=require('../js/yeti-navigation-ui.js');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
// Read the real town locations and dimensions, not a second hard-coded town.
const src=html.slice(html.indexOf('var WORLD_BENCHMARK='),html.indexOf('function mat(color, opts)'))
  .replace(/if\(outdoorRouter\)outdoorRouter\.invalidate\(\);npcRouteCache=\{\};/, '');
const ctx=vm.createContext({Math,outdoorRouter:null,npcRouteCache:{},bridgeSurfaces:[]});
vm.runInContext(src,ctx);
const state={playing:true,player:{x:3,z:4,facing:0},locations:ctx.LOCATIONS,paths:ctx.LOCATIONS.map(ctx.locationPath),
  riverSamples:[{x:-18,z:-24},{x:-6,z:1},{x:-10,z:10},{x:-6,z:24}],bridges:[{x:-7,z:2,angle:.3}],
  route:[{x:3,z:4}, {x:-7,z:2},{x:ctx.LOCATIONS[0].door[0],z:ctx.LOCATIONS[0].door[1]}],mode:'hybrid',activeJob:'paid-job',
  job:{name:'Deliver ice parcels',parcelStops:1}};
const m=nav.model(state);
assert.equal(m.locations.length,5);
assert.equal(m.locations.find(x=>x.id==='bank').name,'Frosty Finance Bank');
assert.equal(m.locations.find(x=>x.id==='home').w,3.5);
assert.equal(m.paths.length,5);
assert.equal(m.route.length,4);
assert.equal(m.selected.id,'home');
assert.equal(m.facing,180);
assert.equal(m.objective.id,'bank');
assert.match(m.objective.label,/Parcel 2 of 3/);
assert.equal(nav.model({...state,player:{x:3,z:4,facing:Math.PI/2}}).facing,90.00000000000001);
assert.equal(nav.activeObjective({name:'Create a meme'}).id,'home');
assert.equal(nav.activeObjective({name:'Deliver ice parcels',parcelStops:2}).id,'hangout');
assert.equal(nav.activeObjective({name:'Create a meme',done:true}),null);
assert.equal(nav.activeObjective({name:'Other work'}).id,'gigs');
const indoor=nav.model({...state,room:'bank',player:{x:1000,z:2000,facing:0}});
assert.equal(indoor.player.x,m.locations.find(l=>l.id==='bank').door.x);
assert.equal(indoor.route.length,0);
assert.equal(indoor.endpoint,null);
assert.equal(indoor.room.id,'bank');
assert.equal(nav.model({mode:'invalid'}).mode,'hybrid');
assert.equal(nav.model({mode:'tap'}).mode,'tap');
assert.equal(nav.model({mode:'joystick'}).mode,'joystick');
assert.deepEqual(nav.stickVector(0,0,0,0,30),{x:0,z:0,px:0,py:0});
const right=nav.stickVector(0,0,45,0,30);
assert.equal(right.x,1);assert.equal(right.z,0);assert.equal(right.px,30);
const diagonal=nav.stickVector(20,30,50,60,30);
assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.z)-1)<1e-8);
const dead=nav.stickVector(0,0,3,0,30);assert.equal(dead.x,0);
assert.equal(nav.pathData([{x:3,z:4},{x:-7,z:2}]),'M3,4 L-7,2');
assert.ok(nav.BOUNDS.minX<=-18&&nav.BOUNDS.maxZ>=18);
console.log('Navigation UI model: live locations, routes, POI, indoor anchor, facing and stick normalization passed');
const fresh={day:1,runId:'run-1',energy:100};
assert.equal(nav.journey(fresh).step,0);
assert.deepEqual(nav.journey(fresh).done,[false,false,false,false]);
assert.equal(nav.journey({...fresh,activeJob:'meme',job:{name:'Create a meme'}}).action,'meme');
assert.equal(nav.journey({...fresh,activeJob:'parcel',job:{name:'Deliver ice parcels'}}).action,'job');
const receipt={pay:1.25,energyCost:20};
assert.deepEqual(nav.journey({...fresh,firstPaid:true,firstReceipt:receipt}).done,[true,true,false,false]);
assert.equal(nav.journey({...fresh,firstPaid:true,firstReceipt:receipt}).action,'rest');
assert.equal(nav.journey({...fresh,day:2,firstPaid:true}).action,'phone');
assert.equal(nav.journey({...fresh,day:2,firstPaid:true,firstMessageRead:true}).finished,true);
assert.equal(nav.journey({...fresh,day:3}).name,'Your season continues');
assert.deepEqual(nav.journey({...fresh,day:3}).done,[false,false,true,false]);
console.log('First steps journal derives only actual job, receipt, day and phone milestones');
