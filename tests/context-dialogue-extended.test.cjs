const assert=require('node:assert/strict'),C=require('../dist/js/yeti-context-dialogue.js');
for(const role of Object.keys(C.roles)){
 const base={role,actorIndex:1,room:'outdoor',phase:'morning',weather:'Snow',day:1};const m=C.model(base),rain=C.model({...base,weather:'Rain',day:2}),night=C.model({...base,phase:'night',weather:'Freezing',day:3});
 assert(m.name&&m.speaker&&m.greeting&&m.topics.length===2,role);assert(m.name===rain.name&&rain.name===night.name,'stable actor identity');assert(m.topics[1].reply!==rain.topics[1].reply&&rain.topics[1].reply!==night.topics[1].reply,'actual weather/time variation');
 for(const t of m.topics){assert(t.label&&t.reply&&t.followups.length===2);assert(t.followups.every(f=>f.label&&f.reply)&&t.followups[0].reply!==t.followups[1].reply,role);}
 const variants=new Set(Array.from({length:8},(_,i)=>C.model({...base,actorIndex:i}).topics[0].reply));assert(variants.size>=2,'distinct same-role personal replies '+role);
}
for(const [section,service] of Object.entries(C.services)){const ctx={section,room:service.room,floor:service.floor||1,phase:'afternoon',weather:'Rain'};const m=C.model(ctx);assert.equal(m.service,service);assert.equal(C.serviceFor({...ctx,room:'outdoor'}),null);if(service.floor)assert.equal(C.serviceFor({...ctx,floor:3}),null);}
const a={role:'banker',room:'bank',section:'bank',actorIndex:2,day:1};const limiter=C.createLimiter(12000);assert(limiter.offer(a,0));assert(!limiter.offer(a,1000));assert(limiter.offer(a,13000));assert(limiter.offer({...a,day:2},14000));
console.log('PASS 19 role trees, two substantive branches/two replies each, stable identity + same-role variants, day/weather/location text, exact service guards and invitation limit');
