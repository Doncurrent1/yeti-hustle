const assert=require('node:assert/strict'), fs=require('node:fs'),W=require('../js/yeti-walrus-backup'),store=require('../js/yeti-save-store');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const fresh=new Function('function pick(x){return x[0]}\n'+html.slice(html.indexOf('function freshState()'),html.indexOf('var S = freshState();'))+';return freshState')();
const {applyJobPayment}=new Function(html.split('/*CORE-START*/')[1].split('/*CORE-END*/')[0]+';return {applyJobPayment}')();
function synthetic(n,completed=false){
 const s=fresh();s.runId='synthetic-'+n;s.saveRevision=10;s.day=completed?30:2;s.over=false;s.finishedSeason=null;
 const job={id:'synthetic-job-'+n,name:'Create a meme',cost:20,done:false};s.gigs=[job];assert(applyJobPayment(s,job,1.09));s.over=completed;s.finishedSeason=completed?true:null;
 return W.createSnapshot(s,{name:'Test Yeti '+n,palette:'classic'});
}
(async()=>{
 const a=synthetic(1),b=synthetic(2,true),ea=await W.encrypt(a),eb=await W.encrypt(b);assert(!Buffer.from(ea.bytes).includes(Buffer.from('Test Yeti')));assert.notDeepEqual(ea.key,eb.key);
 assert.deepEqual(await W.decrypt(ea.bytes,ea.key),a);await assert.rejects(W.decrypt(ea.bytes,eb.key),/does not match/);
 const corrupt=ea.bytes.slice();corrupt[15]^=1;await assert.rejects(W.decrypt(corrupt,ea.key),/corrupt/);
 assert.throws(()=>W.validate({...a,state:{...a.state,day:31}}));assert.throws(()=>W.validate({...a,state:{...a.state,receipts:null}}));
 const dangerous=JSON.parse(JSON.stringify(a).replace('"format":1','"format":1,"__proto__":{}'));assert.throws(()=>W.validate(dangerous));
 const patch='A'.repeat(50),code=W.makeCode(patch,ea.key);assert.equal(W.parseCode(code).patch,patch);assert.throws(()=>W.parseCode('YH1M.'+code.split('.').slice(1).join('.')));
 assert.throws(()=>W.checkReplacement({...a.state,saveRevision:11},a),/older/);
 assert.throws(()=>W.checkReplacement({...a.state,over:true,finishedSeason:true},a),/older/);
 const mm=new Map(),storage={getItem:k=>mm.get(k)??null,setItem:(k,v)=>mm.set(k,v),removeItem:k=>mm.delete(k)};
 let restored=await W.decrypt(ea.bytes,ea.key);assert(store.create(storage,'save').save(restored.state).committed);
 const loaded=store.create(storage,'save').load().state;assert.equal(loaded.receipts.length,1);const before=loaded.wallet;assert.equal(applyJobPayment(loaded,{...loaded.gigs[0],done:false},1.09),null);assert.equal(loaded.wallet,before);
 assert.equal((await W.decrypt(eb.bytes,eb.key)).state.over,true);
 let remote=new Map(),fake=async(url,opts)=>{if(url.includes('/v1/quilts?')){const objects=[];for(const [name,blob] of opts.body.entries()){const id=(objects.length?'B':'A').repeat(50);remote.set(id,new Uint8Array(await blob.arrayBuffer()));objects.push({identifier:name,quiltPatchId:id});}return new Response(JSON.stringify({blobStoreResult:{newlyCreated:{blobObject:{blobId:'synthetic-quilt',certifiedEpoch:1,storage:{endEpoch:54}}}},storedQuiltBlobs:objects}));}return new Response(remote.get(url.split('/').at(-1)));};
 let batched=await W.storeBatch([ea,eb],{fetcher:fake});assert.equal(batched.patches.length,2);assert.deepEqual(await W.restore(W.makeCode(batched.patches[0].patch,ea.key),{fetcher:fake}),a);assert.deepEqual(await W.restore(W.makeCode(batched.patches[1].patch,eb.key),{fetcher:fake}),b);
 console.log('PASS independent encryption, tamper/wrong key rejection, schema, older/completed run guard, real save-store and duplicate receipt, mock Quilt mapping and restore.');
 if(process.env.LIVE_TESTNET==='1'){
  const q=await W.storeBatch([ea,eb],{epochs:53});
  const out1=await W.restore(W.makeCode(q.patches[0].patch,ea.key)),out2=await W.restore(W.makeCode(q.patches[1].patch,eb.key));
  assert.deepEqual(out1,a);assert.deepEqual(out2,b);assert.equal(applyJobPayment(out1.state,{...out1.state.gigs[0],done:false},1.09),null);
  console.log('LIVE TESTNET PASS',JSON.stringify({quiltId:q.quiltId,expiryEpoch:q.expiry,objectId:q.objectId,certifiedEpoch:q.certifiedEpoch,patches:q.patches.map(x=>x.patch),syntheticOnly:true,recovered:2}));
 }
})().catch(e=>{console.error(e.message,e.cause?.code||'');process.exitCode=1});
