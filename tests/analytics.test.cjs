const {randomUUID}=require('node:crypto');
const assert=require('node:assert/strict');const {create,createCounts}=require('../js/yeti-analytics');
const {DatabaseSync}=require('node:sqlite');const fs=require('node:fs');
(async()=>{
 const store=new Map(),sent=[];let time=Date.UTC(2026,11,28,18);
 const storage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const env={storage,uuid:randomUUID,now:()=>time,endpoint:'https://example.test/events',device:()=> 'touch',send:async(_,batch)=>{sent.push(...batch);return true;}};
 const a=create(env);a.begin(true,{day:1,stats:{gigs:0}});await a.flush();assert.equal(sent.length,0);assert.equal(store.size,0);
 assert.equal(a.setConsent(true),true);await new Promise(r=>setImmediate(r));await a.flush();
 a.begin(true,{day:1,stats:{gigs:0}});a.observe({day:1,stats:{gigs:1}});a.observe({day:1,stats:{gigs:1}});a.observe({day:2,stats:{gigs:1}});a.observe({day:30,stats:{gigs:1},over:true,finishedSeason:true});
 for(let i=0;i<8;i++){await new Promise(r=>setImmediate(r));await a.flush();}
 assert.equal(sent.filter(e=>e.type==='first_gig').length,1);assert.equal(sent.filter(e=>e.type==='day2').length,1);assert.equal(sent.filter(e=>e.type==='survived').length,1);
 a.tick(true,true);for(let i=0;i<6;i++){time+=10000;a.input();a.tick(true,true);}
 await new Promise(r=>setImmediate(r));await a.flush();assert.equal(sent.filter(e=>e.type==='active_minute').length,1);
 assert.ok(sent.every(e=>Object.keys(e).sort().join(',')==='browser,device,id,session,type,v'));
 a.setConsent(false);let n=sent.length;a.begin(true,{day:1});a.observe({day:2,stats:{gigs:1}});await a.flush();assert.equal(sent.length,n);assert.equal(store.size,1);
 const b=create({...env,endpoint:''});assert.equal(b.setConsent(true),false);
 const c=create(env);c.setConsent(true);c.begin(false,{day:17,stats:{gigs:20},over:true});c.observe({day:17,stats:{gigs:20},over:true});
 await new Promise(r=>setImmediate(r));await c.flush();assert.equal(sent.filter(e=>e.type==='survived').length,1);
 const other=create(env);other.begin(false,{day:1,stats:{gigs:0}});c.setConsent(false);let beforeOptOut=sent.length;
 other.observe({day:2,stats:{gigs:1}});await other.flush();assert.equal(other.enabled(),false);assert.equal(sent.length,beforeOptOut);
 const aggregateSent=[];let privacy=false;const anonStorage=new Map();const anonymous=createCounts({storage:{getItem:k=>anonStorage.get(k),setItem:(k,v)=>anonStorage.set(k,v)},endpoint:'https://example.test/counts',privacySignal:()=>privacy,send:async(_,data)=>aggregateSent.push(data)});
 assert.equal(anonymous.count('visit'),true);assert.equal(anonymous.count('visit'),false);assert.equal(anonymous.count('launch'),true);assert.equal(anonymous.count('launch'),false);assert.deepEqual(aggregateSent,[{type:'visit'},{type:'launch'}]);assert.equal(anonStorage.size,0);anonymous.setEnabled(false);assert.equal(anonymous.enabled(),false);anonymous.setEnabled(true);privacy=true;assert.equal(anonymous.enabled(),false);
 const worker=(await import('../services/analytics/worker.mjs')).default;
 const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync(require('node:path').join(__dirname,'../services/analytics/schema.sql'),'utf8'));
 function prep(sql){let args=[];return {bind(...a){args=a;return this},run(){return db.prepare(sql).run(...args)},first(){return db.prepare(sql).get(...args)},all(){return {results:db.prepare(sql).all(...args)}}}}
 const E={DB:{prepare:prep,batch:list=>list.map(s=>s.run())},DASHBOARD_SECRET:'long-test-password-only-test'};
 function request(events,origin='https://doncurrent1.github.io'){return new Request('https://example.test/events',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({events})});}
 assert.equal((await worker.fetch(request(sent.slice(0,8),'https://evil.test'),E)).status,403);
 assert.equal((await worker.fetch(request([{...sent[0],wallet:'do-not-accept'}]),E)).status,400);
 let res=await worker.fetch(request(sent.slice(0,8)),E);assert.equal(res.status,204);
 let count=db.prepare('SELECT count(*) AS n FROM events').get().n;assert.ok(count>0);
 assert.equal((await worker.fetch(request(sent.slice(0,8)),E)).status,204);assert.equal(db.prepare('SELECT count(*) AS n FROM events').get().n,count);
 const countReq=(payload,origin='https://doncurrent1.github.io')=>new Request('https://example.test/counts',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(payload)});
 assert.equal((await worker.fetch(countReq({type:'visit'},'https://evil.test'),E)).status,403);assert.equal((await worker.fetch(countReq({type:'visit',id:'anything'}),E)).status,400);
 assert.equal((await worker.fetch(countReq({type:'visit'}),E)).status,204);assert.equal((await worker.fetch(countReq({type:'launch'}),E)).status,204);assert.equal((await worker.fetch(countReq({type:'launch'}),E)).status,204);
 assert.deepEqual({...db.prepare('SELECT visits,launches FROM aggregate_counts').get()},{visits:1,launches:2});
 let dashboard=await worker.fetch(new Request('https://example.test/'),E);assert.equal(dashboard.status,401);
 dashboard=await worker.fetch(new Request('https://example.test/',{headers:{Authorization:'Basic '+btoa('admin:'+E.DASHBOARD_SECRET)}}),E);
 assert.equal(dashboard.status,200);let html=await dashboard.text();assert.match(html,/Player Analytics/);assert.match(html,/Measured opt-in browsers/);assert.match(html,/Anonymous game launches/);assert.ok(!html.includes(sent[0].browser));
 db.prepare('INSERT INTO aggregate_counts VALUES(?,?,?)').run('2000-01-01',5,3);db.prepare('INSERT INTO events VALUES(?,?,?,?,?,?,?)').run(randomUUID(),'2000-01-01',randomUUID(),randomUUID(),'visit','desktop',0);await worker.scheduled({},E);assert.equal(db.prepare("SELECT count(*) AS n FROM events WHERE day='2000-01-01'").get().n,0);assert.equal(db.prepare("SELECT count(*) AS n FROM aggregate_counts WHERE day='2000-01-01'").get().n,0);
 console.log('Analytics: consent, actual transitions, active time, no private payload, opt-out, dedup, CORS, authenticated aggregate dashboard and retention passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
