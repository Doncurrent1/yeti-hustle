const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const core=html.split('/*CORE-START*/')[1].split('/*CORE-END*/')[0];
eval(core);
// phase boundaries 66/65,31/30
assert.equal(phaseForEnergy(100),'morning');assert.equal(phaseForEnergy(66),'morning');
assert.equal(phaseForEnergy(65),'afternoon');assert.equal(phaseForEnergy(31),'afternoon');
assert.equal(phaseForEnergy(30),'night');assert.equal(phaseForEnergy(0),'night');
// v1 migration, v2 bypass
assert.deepEqual([0,1,2,3].map(migrateEnergyV1),[0,33,67,100]);
assert.equal(migrateSaveV2({energy:2}).energy,67);
assert.equal(migrateSaveV2({version:2,energy:2}).energy,2);
assert.equal(migrateSaveV2({version:2,energy:150}).energy,100);
// duplicate job payment: one debit, one reward, receipt persisted in state
let s={day:1,energy:100,wallet:12.5,stats:{gigs:0,earned:0},receipts:[]};
let gig={name:'Create a meme',cost:20,done:false};
let r=applyJobPayment(s,gig,1.2);assert(r&&r.id==='job:d1:create-a-meme');
assert.equal(s.energy,80);assert.equal(s.wallet,13.7);assert.equal(s.stats.gigs,1);
assert.equal(applyJobPayment(s,gig,1.2),null);assert.equal(s.wallet,13.7);assert.equal(s.energy,80);
// reload simulation: fresh gig object, same receipts
assert.equal(applyJobPayment(s,{name:'Create a meme',cost:20,done:false},1.2),null);
// unaffordable: no debit/pay
let s2={day:1,energy:10,wallet:5,stats:{gigs:0,earned:0},receipts:[]};
assert.equal(applyJobPayment(s2,{name:'Create a meme',cost:20},1.2),null);
assert.equal(s2.energy,10);assert.equal(s2.wallet,5);
// settlement guard
assert.equal(settlementAlreadyApplied({settlements:{1:{rows:[]}}},1),true);
assert.equal(settlementAlreadyApplied({settlements:{}},1),false);
// static guards: no legacy scale copy/guards
for(const bad of ['energy: 3','S.energy = 3','3 energy','spendEnergy(1)','clamp(S.energy + out.energy, 0, 3)']) assert(!html.includes(bad),bad);
assert(html.includes('yeti-hustle-v2')&&html.includes('SAVE_BACKUP_KEY'));
console.log('gameplay.test.cjs: all assertions passed');
