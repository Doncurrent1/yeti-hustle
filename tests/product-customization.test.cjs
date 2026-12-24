'use strict';
const assert=require('node:assert/strict');
require('../assets/three.min.js');
const T=global.THREE;
const Home=require('../js/yeti-room-home-commercial.js');
const Content=require('../js/yeti-product-content.js');
const Model=require('../js/yeti-decor-model.js');
const Render=require('../js/yeti-decor-render.js');
const take=result=>{assert.equal(result.ok,true,JSON.stringify(result));return result.state;};
const clone=o=>JSON.parse(JSON.stringify(o));
const legacy={version:2,runId:'run-existing',day:12,energy:45,wallet:8.33,savings:2.36,loan:1,homeTier:2,
  outfits:['cap'],equipped:['cap'],receipts:[{id:'job:d11:create-a-meme'}],settlements:{11:{settled:true}},pendingNextDay:true};
const old=clone(legacy);
const initial=Content.readNamespace(legacy);
assert(initial.ok&&initial.missing);assert.deepEqual(initial.state,Content.empty());
assert.deepEqual(legacy,old);
let state=initial.state;
for(const id of Object.keys(Content.DECOR))state=take(Content.acceptEntitlement(state,'decor',id));
assert.equal(state.ownedDecor.length,Object.keys(Content.DECOR).length);
assert.deepEqual(take(Content.acceptEntitlement(state,'decor','alpine-plant')),state,'duplicate grant is idempotent');
assert.equal(Content.acceptEntitlement(state,'decor','not-an-item').ok,false);
assert.equal(Content.equip(state,'head','creator-headphones').ok,false,'unowned cosmetic cannot equip');
const apparel=take(Content.acceptEntitlement(state,'wardrobe','creator-headphones'));
assert.equal(Content.equip(apparel,'body','creator-headphones').ok,false);
const equipped=take(Content.equip(apparel,'head','creator-headphones'));
assert.equal(equipped.wardrobe.head,'creator-headphones');
assert.deepEqual(take(Content.equip(equipped,'head',null)).wardrobe,{});
assert.equal(Content.deserialize('{bad').ok,false);
assert.equal(Content.readNamespace({...legacy,[Content.KEY]:{version:99}}).reason,'unsupported-version');
assert.equal(Content.withNamespace({...legacy,[Content.KEY]:{version:99}},state).ok,false);
assert.equal(Content.withNamespace({...legacy,[Content.KEY]:null},state).ok,false);
assert.equal(Content.validate({...state,ownedDecor:['alpine-plant','alpine-plant']}).ok,false);
assert.equal(Content.validate({...state,placements:[{id:'x',item:'unknown',turn:0,x:0,z:0}]}).ok,false);
assert.equal(Content.validate({...state,placements:[{id:'x',item:'alpine-plant',turn:4,x:0,z:0}]}).ok,false);
assert.equal(Content.validate({...state,placements:[{id:'x',item:'alpine-plant',turn:0,x:NaN,z:0}]}).ok,false);
assert.equal(Content.setSeason(state,'pay-to-win').ok,false);
state=take(Content.setSeason(state,'winter-holiday'));
const staged=Content.withNamespace(legacy,state);
assert(staged.ok);assert.deepEqual(legacy,old);
const {productCustomization,...unchanged}=staged.save;
assert.deepEqual(unchanged,old,'guest save, settlement, wallet, energy and original wardrobe unaffected');
assert.deepEqual(Content.readNamespace(staged.save).state,state);
assert.deepEqual(Content.deserialize(Content.serialize(state).json).state,state);
assert.notEqual(state,Content.deserialize(Content.serialize(state).json).state);
console.log('Optional namespace roundtrip, entitlement/slot guards, legacy and future save protection PASS');

function roomFor(tier){
 const r=new T.Group();r.userData={id:'home',sx:tier>=3?1.08:tier>=2?.99:.82,sz:tier>=3?1:tier>=2?.96:.84,obstacles:[],seats:[]};
 assert(Home.build({THREE:T,room:r,id:'home',homeTier:tier}));return r;
}
function findPlacement(s,layout,item,id){
 for(let x=-4;x<=4;x+=.5)for(let z=-3;z<=3;z+=.5){
   let p={id,item,x,z,turn:0};const result=Model.place(s,layout,p);
   if(result.ok)return {p,state:result.state,obstacles:result.obstacles};
 }
 return null;
}
for(const tier of [0,1,2,3]){
 const room=roomFor(tier),layoutResult=Model.layoutFromRoom(room);
 assert(layoutResult.ok);
 const layout=layoutResult.layout,baseRows=room.userData.obstacles.slice(),baseCount=room.children.length;
 assert(Model.reachable(layout,layout.obstacles).ok);
 const p0={id:'plant',item:'alpine-plant',x:.5,z:3,turn:0};
 assert.equal(Model.place(state,layout,p0).reason,'reserved-approach','entrance blocked');
 assert.equal(Model.place(state,layout,{...p0,x:2.1,z:-.5}).ok,false,'desk blocked or off-grid');
 assert.equal(Model.place(state,layout,{...p0,x:2,z:-.5}).reason,'reserved-approach','desk protected');
 assert.equal(Model.place(state,layout,{...p0,x:5,z:0}).ok,false);
 assert.equal(Model.place(state,layout,{...p0,x:0,z:-3.25}).reason,'occupied','hearth footprint');
 assert.equal(Model.place(state,layout,{...p0,x:0.1,z:0}).ok,false,'off grid');
 assert.equal(Model.place(Content.empty(),layout,{...p0,x:0,z:0}).ok,false,'unowned');
 if(tier===3){
   assert.equal(Model.place(state,layout,{...p0,x:-3,z:1.5}).ok,false,'loft stair lane');
   assert.equal(Model.place(state,layout,{...p0,x:-3,z:-3}).ok,false,'raised sleeping platform');
 }
 let found=findPlacement(state,layout,'alpine-plant','plant');
 assert(found,'plant has at least one genuinely valid placement at tier '+tier);
 let first=found.state;
 assert.equal(Model.place(first,layout,{...found.p,id:'another'}).reason,'already-placed');
 assert.equal(Model.place(first,layout,{...found.p,item:'cedar-side-table'}).reason,'instance-item-immutable');
 assert.equal(Model.place(first,layout,{...found.p,id:'table',item:'cedar-side-table'}).reason,'occupied');
 let second=findPlacement(first,layout,'amber-floor-lamp','lamp');
 assert(second,'lamp can join plant at tier '+tier);
 let final=second.state;
 assert(Model.reachable(layout,layout.obstacles.concat(second.obstacles)).ok);
 const preview=Render.preview({THREE:T,state:final,layout,proposal:{...found.p,turn:1}});
 assert(preview.ok);assert.equal(preview.group.rotation.y,Math.PI/2);
 assert.equal(room.userData.obstacles.length,baseRows.length,'preview has no collision mutation');
 preview.dispose();
 const mounted=Render.mount({THREE:T,room,state:final});
 assert(mounted.ok);assert.equal(mounted.placed.length,2);assert.equal(mounted.suspended.length,0);
 assert(room.children.length>baseCount&&mounted.meshCount<32,'bounded instanced visual groups');
 assert.equal(room.userData.obstacles.length,baseRows.length+2);
 assert(baseRows.every(row=>room.userData.obstacles.includes(row)),'authored rows preserved');
 const editLayout=Render.layoutForEdit(room);assert(editLayout.ok);
 assert.equal(editLayout.layout.obstacles.length,baseRows.length,'ignore only own decor');
 // Remount must not double-obstruct, and stale mount handles cannot remove new data.
 const mountedAgain=Render.mount({THREE:T,room,state:take(Content.setSeason(final,'none'))});
 assert(mountedAgain.ok);assert.equal(room.userData.obstacles.length,baseRows.length+2);
 assert.equal(mounted.detach(),false);assert.equal(room.userData.obstacles.length,baseRows.length+2);
 assert(mountedAgain.detach());assert.deepEqual(room.userData.obstacles,baseRows);assert.equal(room.children.length,baseCount);
 assert.equal(Render.detach(room),false);
 const removed=take(Model.remove(final,'plant'));assert.equal(removed.placements.length,1);assert(removed.ownedDecor.includes('alpine-plant'));
 // A player or another occupant at the candidate placement invalidates this item.
 const occupiedLayout=Model.layoutFromRoom(room,{occupied:[[found.p.x,found.p.z]]}).layout;
 assert.equal(Model.place(state,occupiedLayout,found.p).reason,'reserved-approach');
 console.log('Home tier',tier,'valid placements',final.placements.map(p=>p.item+'@'+p.x+','+p.z).join(' '),'season + decor draw groups',mounted.meshCount);
}
const small=roomFor(0),large=roomFor(3),smallLayout=Model.layoutFromRoom(small).layout,largeLayout=Model.layoutFromRoom(large).layout;
let oldPlace=null;
outer:for(let x=-4;x<-1.5;x+=.5)for(let z=-3;z<=2.5;z+=.5){const p={id:'old',item:'alpine-plant',turn:0,x,z};const r=Model.place(state,smallLayout,p);if(r.ok&&!Model.place(state,largeLayout,p).ok){oldPlace=r.state;break outer;}}
assert(oldPlace,'fixture for placement suspended by loft upgrade');
const beforeUpgrade=clone(oldPlace),replan=Model.planForRoom(oldPlace,largeLayout);
assert(replan.ok&&replan.suspended.length===1&&replan.state.placements.length===0);assert.deepEqual(oldPlace,beforeUpgrade,'layout transition never deletes saved decor');assert(replan.state.ownedDecor.includes('alpine-plant'));
const rect=Model.footprint({item:'bookcase-low',x:0,z:0,turn:1});assert.deepEqual(rect,[0,0,.38,.87]);
assert.equal(Model.reachable(smallLayout,smallLayout.obstacles.concat([[0,0,9,.5]])).reason,'route-blocked','synthetic full partition catches connectivity loss');
assert.equal(Model.layoutFromRoom({userData:{id:'bank',sx:1,sz:1,obstacles:[]}}).ok,false);
assert.equal(Render.mount({THREE:T,room:new T.Group(),state}).ok,false);
console.log('All current Home tier placement, preview, seasonal render, removal, path/occupancy and tier-transition checks PASS');
