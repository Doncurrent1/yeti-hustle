const assert=require('node:assert/strict');require('../assets/three.min.js');
const T=global.THREE,Home=require('../js/yeti-room-home-commercial.js'),NPC=require('../js/yeti-npcs.js');
function make(id,tier){let r=new T.Group();r.userData={id,sx:1.14,sz:1,obstacles:[],seats:[]};const signs=[];Home.build({THREE:T,room:r,id,homeTier:tier,signPlane:(text)=>{signs.push(text);return new T.Group();}});return {r,signs,inventory:r.userData.composition.families};}
for(const tier of [0,2,3]){const {inventory}=make('home',tier);assert(inventory[tier===0?'starter bed brass corner details':'hearth trailing greenery']);if(tier===3){assert(inventory['retreat loft shelving']);assert(inventory['retreat woven throw']);}}
const bank=make('bank',0);assert(bank.inventory['bank pediment gold crest']);assert(bank.inventory['bank printed statement']===2);assert(bank.inventory['bank account terminal rows']===18);assert(!bank.inventory['staff terminals'],'Bank should not show Market price charts');assert(bank.signs.includes('TELLER • SERVICES'));assert(bank.signs.filter(s=>s==='SELF-SERVICE').length===2);
for(const seat of bank.r.userData.seats){
 const [x,z]=seat.local;assert.equal(seat.height,.40);assert(Math.sign(Math.sin(seat.yaw))===-Math.sign(x));
 const approaches=[[x,z+1.02],[x-1.02,z],[x+1.02,z],[x,z-1.02]],near=approaches.find(p=>NPC.roomFree(bank.r,{x:p[0],z:p[1]},.23));assert(near,'No available seat approach');
 assert(NPC.roomPath(bank.r,{x:.5,z:2.6},{x:near[0],z:near[1]},[]).length>0,'No connected seat route');
 let tagged=0;bank.r.traverse(m=>{if(m.userData.seat===seat)tagged++;});assert(tagged>=2,'Missing seat geometry tags');
}
assert.equal(bank.r.userData.seats.length,2);
assert(NPC.roomPath(bank.r,{x:.5,z:2.6},{x:0,z:-.15},[]).length>0,'Teller inaccessible');
const market=make('market',0);assert(market.signs.includes('TRADING DESK'));assert(market.signs.includes('CHECKOUT'));assert(market.inventory['market illuminated gable panes']===3);assert(market.inventory['market paper bag']===2);
console.log('P1 visual props PASS: distinct home tiers, commercial signs, bank seat approach and existing teller connectivity');
