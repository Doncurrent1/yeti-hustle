const fs=require('fs'),assert=require('assert/strict'),store=require('../js/yeti-save-store');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const {applyJobPayment}=new Function(html.split('/*CORE-START*/')[1].split('/*CORE-END*/')[0]+';return {applyJobPayment}')();
const key='yeti-hustle-v2', tmp=key+'.tmp';
function memory(initial={}) {
 const map=new Map(Object.entries(initial));
 return { map, failures:new Set(), quietFailures:new Set(), readFailure:false, removeFailure:false,
  getItem(k){if(this.readFailure)throw Error('read denied');return map.has(k)?map.get(k):null;},
  setItem(k,v){if(this.failures.has(k))throw Error('quota');if(this.quietFailures.has(k))return;map.set(k,String(v));},
  removeItem(k){if(this.removeFailure)throw Error('remove denied');map.delete(k);} };
}
function fresh(overrides={}){return Object.assign({version:2,runId:'run-old',day:1,energy:100,wallet:12.5,savings:0,receipts:[],gigs:[],badges:[],usedEvents:[],settlements:{},stats:{gigs:0,earned:0}},overrides);}
function raw(s){return JSON.stringify(s);}
let m=memory(),s=fresh(),a=store.create(m,key);
assert(a.save(s).committed);assert.equal(s.saveRevision,1);assert.equal(m.getItem(tmp),null);
assert.deepEqual(a.load().state,s);
// A validated staging copy survives primary-key quota failure, even when the
// browser/session and JS store restart. Existing receipt, balance, energy and
// game accounting survive exactly; retrying the paid job cannot pay again.
let job={id:'job:d1:create-a-meme',name:'Create a meme',cost:20,done:false};
s.gigs=[job];assert(applyJobPayment(s,job,1.2));s.memeGallery=[{jobId:job.id}];
m.failures.add(key);const staged=a.save(s);
assert(staged.ok&&staged.recoverable&&!staged.committed);assert.equal(staged.reason,'primary-write-failed');assert.equal(s.saveRevision,2);assert.equal(JSON.parse(m.getItem(key)).receipts.length,0);assert.equal(JSON.parse(m.getItem(tmp)).receipts.length,1);
let restarted=store.create(m,key),pending=restarted.load();
assert(pending.recoverable&&!pending.committed);assert.equal(pending.state.receipts.length,1);assert.equal(pending.state.energy,80);assert.equal(pending.state.wallet,13.7);assert.equal(pending.state.memeGallery[0].jobId,job.id);assert.equal(applyJobPayment(pending.state,{...job,done:false},1.2),null);
m.failures.clear();const recovered=store.create(m,key).load();
assert(recovered.committed&&recovered.source==='recovered-stage');assert.equal(recovered.state.receipts.length,1);assert.equal(m.getItem(tmp),null);assert.equal(JSON.parse(m.getItem(key)).saveRevision,2);
// Fresh run after reset keeps monotonically newer revisions, even when the
// caller omits the field or changes run ID. A failed write cannot resurface
// the previous run.
const newRun=fresh({runId:'run-new'});m.failures.add(key);let r=restarted.save(newRun);assert(r.recoverable);assert.equal(newRun.saveRevision,3);
m.failures.clear();assert.equal(store.create(m,key).load().state.runId,'run-new');
// Stage-write failure preserves last good snapshot, and reports no success.
m.failures.add(tmp);r=store.create(m,key).save(fresh({runId:'never-durable',wallet:4}));assert(!r.ok&&!r.committed&&!r.recoverable);assert.equal(r.reason,'stage-write-failed');assert.equal(JSON.parse(m.getItem(key)).runId,'run-new');m.failures.clear();
// Silent primary failure is detected by byte verification; staging is recoverable.
m.quietFailures.add(key);r=store.create(m,key).save(fresh({runId:'quiet-fail'}));assert(r.recoverable&&!r.committed);m.quietFailures.clear();assert.equal(store.create(m,key).load().state.runId,'quiet-fail');
// Removal failure: equal revision stage is not rolled back or replayed.
m.removeFailure=true;r=store.create(m,key).save(fresh({runId:'same-stage'}));assert(r.committed);assert(m.getItem(tmp));assert.equal(store.create(m,key).load().source,'primary');m.removeFailure=false;
// Unversioned and corrupt tmp cannot displace a valid old primary.
let old=fresh({wallet:8.33,day:12});m=memory({[key]:raw(old),[tmp]:raw({...old,wallet:99})});assert.deepEqual(store.create(m,key).load().state,old);
m.setItem(tmp,'{bad');assert.equal(store.create(m,key).load().state.wallet,8.33);
m=memory({[key]:raw(fresh({saveRevision:5})),[tmp]:raw(fresh({wallet:99,saveRevision:4}))});assert.equal(store.create(m,key).load().state.wallet,12.5);
m.setItem(tmp,raw(fresh({wallet:99,saveRevision:5})));assert.equal(store.create(m,key).load().source,'primary');
// Corrupt primary can recover a valid staged v2 snapshot.
m=memory({[key]:'{bad',[tmp]:raw(fresh({saveRevision:7,wallet:4.25}))});assert.equal(store.create(m,key).load().state.wallet,4.25);assert.equal(m.getItem(tmp),null);
// Neither invalid stage nor no-storage errors may report durable success.
m=memory({[key]:'{bad',[tmp]:'{}'});assert.equal(store.create(m,key).load().state,null);
m=memory();m.readFailure=true;assert(!store.create(m,key).save(fresh()).ok);assert.equal(store.create(m,key).load().reason,'storage-read-failed');
assert.equal(store.create(()=>{throw Error('sandbox')},key).load().reason,'storage-read-failed');
// v1 primary records are only read, not converted/discarded by this module;
// game loadSave retains the existing migration and backup rules.
const legacy={version:1,day:12,energy:2,wallet:8.33};m=memory({[key]:raw(legacy)});assert.deepEqual(store.create(m,key).load().state,legacy);
console.log('PASS stage verification, primary quota/silent failure recovery across reload, duplicate receipt guard, new-run revision, failed temp preserves primary, stale/corrupt stage ignored, corrupt primary recovery, cleanup failure, unavailable storage, legacy pass-through');
