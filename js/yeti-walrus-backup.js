/* Experimental wallet-free Testnet-only recovery. No telemetry, keys or cleartext
   sent to Walrus. Each independently encrypted snapshot is a Quilt patch.
   This module does not make changes to game state or spend real tokens. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiWalrusBackup=api;})(globalThis,function(root){
'use strict';
const publisher='https://publisher.walrus-testnet.walrus.space',aggregator='https://aggregator.walrus-testnet.walrus.space';
const version='YH1T', maxBytes=512*1024, aad=new TextEncoder().encode('Yeti Hustle guest snapshot v1 / testnet');
const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
function from64(value){if(typeof value!=='string'||!/^[A-Za-z0-9_-]+$/.test(value))throw Error('Invalid recovery code.');return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));}
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
function safeTree(v,depth=0){if(depth>30)return false;if(v===null||typeof v==='string'||typeof v==='boolean')return true;if(typeof v==='number')return Number.isFinite(v);if(Array.isArray(v))return v.every(x=>safeTree(x,depth+1));return obj(v)&&Object.keys(v).every(k=>!['__proto__','prototype','constructor'].includes(k)&&safeTree(v[k],depth+1));}
function validate(snapshot){
 const s=snapshot?.state, a=snapshot?.avatar;
 if(!obj(snapshot)||snapshot.format!==1||!obj(s)||!obj(a)||!safeTree(snapshot)||s.version!==2||
 !Number.isInteger(s.day)||s.day<1||s.day>30||typeof s.runId!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(s.runId)||
 !Number.isSafeInteger(s.saveRevision)||s.saveRevision<1||s.saveRevision>=Number.MAX_SAFE_INTEGER-10||
 !Number.isInteger(s.energy)||s.energy<0||s.energy>100||!Number.isFinite(s.wallet)||!Number.isFinite(s.savings)||
 !['receipts','gigs','usedEvents','badges','outfits','equipped','memeGallery','priceHistory','moodlets'].every(k=>Array.isArray(s[k]))||
 !obj(s.settlements)||!obj(s.stats)||!obj(s.stadium)||!obj(s.gym)||typeof s.over!=='boolean'||
 !Number.isInteger(s.homeTier)||s.homeTier<0||s.homeTier>3||
 !s.receipts.every(x=>obj(x)&&typeof x.id==='string')||!s.gigs.every(x=>obj(x)&&typeof x.id==='string'&&typeof x.name==='string')||
 !s.moodlets.every(x=>obj(x)&&typeof x.name==='string'&&Number.isFinite(x.delta)&&Number.isInteger(x.untilDay))||
 !s.priceHistory.every(Number.isFinite)||!s.badges.every(x=>typeof x==='string')||!s.outfits.every(x=>typeof x==='string')||!s.equipped.every(x=>typeof x==='string')||
 !Object.values(s.settlements).every(x=>obj(x)&&typeof x.title==='string'&&Array.isArray(x.rows)&&x.rows.every(r=>Array.isArray(r)&&r.length>=2&&r.length<=3))||
 !['rep','heat','moodBase','tokenPrice','tokenUnits','loan','homeTier'].every(k=>Number.isFinite(s[k]))||
 !['Rain','Snow','Freezing'].includes(s.weather)||!['airdrop','rekt'].includes(s.startType)||
 typeof a.palette!=='string'||typeof a.name!=='string')throw Error('Unsupported or invalid season backup.');
 const bytes=new TextEncoder().encode(JSON.stringify(snapshot));if(bytes.length>maxBytes)throw Error('Backup is too large for this preview.');
 return snapshot;
}
function createSnapshot(state,avatar){return validate(JSON.parse(JSON.stringify({format:1,state,avatar})));}
async function encrypt(snapshot){
 validate(snapshot);
 const key=root.crypto.getRandomValues(new Uint8Array(32)),iv=root.crypto.getRandomValues(new Uint8Array(12));
 const handle=await root.crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt']);
 const clear=new TextEncoder().encode(JSON.stringify(snapshot));
 const cipher=new Uint8Array(await root.crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},handle,clear));
 const bytes=new Uint8Array(iv.length+cipher.length);bytes.set(iv);bytes.set(cipher,iv.length);
 return {identifier:'save-'+b64(root.crypto.getRandomValues(new Uint8Array(16))),key,bytes};
}
async function decrypt(bytes,key){
 if(!(bytes instanceof Uint8Array)||bytes.length<29||bytes.length>maxBytes+28||key.length!==32)throw Error('Invalid encrypted backup.');
 let clear;
 try{const handle=await root.crypto.subtle.importKey('raw',key,'AES-GCM',false,['decrypt']);clear=await root.crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:aad},handle,bytes.slice(12));}
 catch(_){throw Error('Recovery code does not match this backup or its data is corrupt.');}
 let snapshot;try{snapshot=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(clear));}catch(_){throw Error('Invalid backup data.');}
 return validate(snapshot);
}
const validPatch=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{48,150}$/.test(id);
function makeCode(patch,key){if(!validPatch(patch)||key.length!==32)throw Error('Invalid backup reference.');return version+'.'+patch+'.'+b64(key);}
function parseCode(code){const [tag,patch,k,...rest]=String(code).trim().split('.');if(tag!==version||!validPatch(patch)||rest.length||!k||k.length!==43)throw Error('Invalid Testnet recovery code.');const key=from64(k);if(key.length!==32||b64(key)!==k)throw Error('Invalid recovery code.');return {patch,key};}
async function fetchTimeout(fetcher,url,options={},ms=45000){return fetcher(url,{...options,credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(ms)});}
async function storeBatch(encrypted,{fetcher=root.fetch,epochs=53}={}){
 if(!Array.isArray(encrypted)||encrypted.length<1||encrypted.length>32||!Number.isInteger(epochs)||epochs<1||epochs>53)throw Error('Invalid backup batch.');
 const form=new FormData(),seen=new Set();
 for(const item of encrypted){if(!/^save-[A-Za-z0-9_-]{22}$/.test(item.identifier)||seen.has(item.identifier)||!(item.bytes instanceof Uint8Array)||item.bytes.length>maxBytes+28||item.bytes.length<29)throw Error('Invalid encrypted patch.');seen.add(item.identifier);form.append(item.identifier,new Blob([item.bytes],{type:'application/octet-stream'}),item.identifier+'.bin');}
 const res=await fetchTimeout(fetcher,publisher+'/v1/quilts?epochs='+epochs,{method:'PUT',body:form});
 if(!res.ok)throw Error('Testnet publisher unavailable (HTTP '+res.status+'). Local progress is safe.');
 const result=await res.json(),store=result.blobStoreResult,blob=store?.newlyCreated?.blobObject,cert=store?.alreadyCertified;
 const expiry=blob?.storage?.endEpoch??cert?.endEpoch,quiltId=blob?.blobId??cert?.blobId;
 if(!Number.isSafeInteger(expiry)||!quiltId||!Array.isArray(result.storedQuiltBlobs)||result.storedQuiltBlobs.length!==encrypted.length)throw Error('Publisher response was incomplete; backup not confirmed.');
 const ids=new Set();
 const patches=encrypted.map(item=>{const match=result.storedQuiltBlobs.filter(r=>r.identifier===item.identifier);if(match.length!==1||!validPatch(match[0].quiltPatchId)||ids.has(match[0].quiltPatchId))throw Error('Publisher patch mapping was invalid.');ids.add(match[0].quiltPatchId);return {identifier:item.identifier,patch:match[0].quiltPatchId};});
 return {quiltId,expiry,patches,objectId:blob?.id??null,certifiedEpoch:blob?.certifiedEpoch??null};
}
async function retrieve(patch,{fetcher=root.fetch,attempts=4}={}){
 if(!validPatch(patch))throw Error('Invalid backup reference.');
 for(let i=0;i<attempts;i++){
  const res=await fetchTimeout(fetcher,aggregator+'/v1/blobs/by-quilt-patch-id/'+encodeURIComponent(patch),{},20000);
  if(res.ok){const length=Number(res.headers.get('content-length'));if(length>maxBytes+28)throw Error('Invalid backup size.');if(!res.body)throw Error('Invalid backup data.');const reader=res.body.getReader(),chunks=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes+28){await reader.cancel();throw Error('Invalid backup size.');}chunks.push(value);}}finally{reader.releaseLock();}const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return bytes;}
  if(![404,429,502,503,504].includes(res.status)||i===attempts-1)throw Error('Backup unavailable (HTTP '+res.status+'). It may have expired or Testnet may have reset.');
  await new Promise(resolve=>setTimeout(resolve,1000*(2**i)));
 }
}
async function restore(code,opts={}){const {patch,key}=parseCode(code);
 if(opts.bridge){const res=await fetchTimeout(opts.fetcher||root.fetch,'/api/walrus/patch/'+encodeURIComponent(patch),{},45000);if(!res.ok)throw Error('Backup unavailable. It may have expired or Testnet may have reset.');return decrypt(new Uint8Array(await res.arrayBuffer()),key);}
 return decrypt(await retrieve(patch,opts),key);}
async function backup(snapshot,opts={}){const item=await encrypt(snapshot);let stored,patch;
 if(opts.bridge){const res=await fetchTimeout(opts.fetcher||root.fetch,'/api/walrus/backup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifier:item.identifier,cipher:b64(item.bytes)})},90000);if(!res.ok)throw Error('Backup service unavailable. Local progress is safe.');stored=await res.json();patch=stored.patch;if(!Number.isSafeInteger(stored.expiry))throw Error('Backup expiry not verified.');}
 else{stored=await storeBatch([item],opts);patch=stored.patches[0].patch;}
 const code=makeCode(patch,item.key);
 const roundtrip=await restore(code,opts);if(JSON.stringify(roundtrip)!==JSON.stringify(snapshot))throw Error('Backup verification failed. Local progress is safe.');
 return {code,expiry:stored.expiry,quiltId:stored.quiltId,patch};}
function checkReplacement(current,incoming){validate(incoming);
 if(current?.runId===incoming.state.runId&&(current.over&&(!incoming.state.over||incoming.state.finishedSeason!==current.finishedSeason)||Number(current.saveRevision||0)>incoming.state.saveRevision))throw Error('This backup is older than your current season. Restore on a fresh device, or use a newer backup.');
 return true;}
return {createSnapshot,validate,encrypt,decrypt,makeCode,parseCode,storeBatch,retrieve,restore,backup,checkReplacement};
});
