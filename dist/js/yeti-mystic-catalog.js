/* Mystic Yetis selection: issuer-verified type; metadata only, no ownership,
   media loading, wallet, transactions, economy or gameplay dependencies. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiMysticCatalog=api;})(globalThis,function(){
'use strict';
const TYPE='0xb07b09b016d28f989b6adda8069096da0c0a0ff6490f6e0866858c023b061bee::mystic_yeti::MysticYeti';
const URL='https://graphql.mainnet.sui.io/graphql', LIMIT=12, PAGES=500, CACHE_PAGES=10, TTL=300000, STALE=1800000;
const FEATURED=Object.freeze([
'0xbbd7f5555106980117ac862f32b3fe2d4749c589c18f6d57f186bbf032790288',
'0x9dd3fef870789353a6468c54d0e33448ac76c9a3b34b0d027269393b0bcda836',
'0x46c59930caef00b94186f3c56e1fddf947ed8241a7089c56ace255cc2582cf0c',
'0x58d368caf85b718174e4c13878477048e97d52594ad37af21296f31d49a3df93']);
// Private fallback: four exact type-verified public metadata records from
// ordinary TLS HTTP 200 on 24 Dec 2026. No current ownership, art or live claims.
const FEATURED_SNAPSHOT=Object.freeze({"verifiedAt":"2026-12-24T12:43:54.000Z","rows":[{"id":"0xbbd7f5555106980117ac862f32b3fe2d4749c589c18f6d57f186bbf032790288","number":1318,"name":"Mystic Yeti #1318","traits":{"Accessories":"Tribal Bone Necklace","Head Gear":"Spinner Hat","Eyes":"Blank White","Mouth":"Purple Cigar","Face Pads":"Blue","Fur":"Ice"}},{"id":"0x9dd3fef870789353a6468c54d0e33448ac76c9a3b34b0d027269393b0bcda836","number":4049,"name":"Mystic Yeti #4049","traits":{"Accessories":"Sui Basketball Jersey","Head Gear":"Lofi Bucket Hat","Eyes":"Bloodshot","Mouth":"Purple Smile","Face Pads":"Pink","Fur":"Fuscia"}},{"id":"0x46c59930caef00b94186f3c56e1fddf947ed8241a7089c56ace255cc2582cf0c","number":782,"name":"Mystic Yeti #782","traits":{"Accessories":"Trump Iconic Suit","Head Gear":"Snakeskin Bucket Hat","Eyes":"Crossed","Mouth":"Purple Smirk","Face Pads":"Pink","Fur":"Orange"}},{"id":"0x58d368caf85b718174e4c13878477048e97d52594ad37af21296f31d49a3df93","number":2230,"name":"Mystic Yeti #2230","traits":{"Accessories":"Lofi Snowboard","Head Gear":"Lofi Bucket Hat","Eyes":"Bloodshot","Mouth":"Purple Smirk","Face Pads":"Pink","Fur":"Light Purple"}}]});
const FEATURE_QUERY='{'+FEATURED.map((id,i)=>'a'+i+':object(address:"'+id+'"){address asMoveObject{contents{type{repr} json}}}').join(' ')+'}';
const QUERY='query Catalog($type:String!,$first:Int!,$after:String){objects(filter:{type:$type},first:$first,after:$after){pageInfo{hasNextPage endCursor} nodes{address asMoveObject{contents{type{repr} json}}}}}';
const objectId=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v);
const safe=v=>typeof v==='string'&&v.length<=100&&!/[\p{Cc}\p{Cf}<>]/u.test(v)?v:null;
const FURS=Object.freeze({'White':'classic','Off-Yeti White':'classic','Ice':'glacier','Light Blue':'glacier','Blue':'glacier','Light Purple':'dusk','Purple':'dusk','Brown':'cocoa','Tan':'cocoa','Emerald':'mint','Green':'mint','Mint':'mint','Fuscia':'rose','Fuchsia':'rose','Orange':'ember','Gray':'gray','Grey':'gray'});
const KEYS=['Fur','Face Pads','Eyes','Mouth','Head Gear','Accessories','Mystic  Yeti','Mystic Yeti'];
function normalize(node){
 const c=node?.asMoveObject?.contents,j=c?.json;
 if(c?.type?.repr!==TYPE||!objectId(node.address)||!j||j.id!==node.address)return null;
 const m=/^Mystic Yeti #(\d{1,4})$/.exec(j.name),frozen=j.name==='Mystic Yeti Frozen',serial=String(j.number),number=/^[1-9]\d{0,3}$/.test(serial)?Number(serial):0;
 if(!number||number>5555||(!frozen&&(!m||Number(m[1])!==number||j.name!=='Mystic Yeti #'+number)))return null;
 const a=j.attributes?.map?.contents;if(!Array.isArray(a)||a.length>40)return null;
 const traits={};for(const x of a){if(KEYS.includes(x?.key)&&safe(x.value)&&!Object.hasOwn(traits,x.key))traits[x.key]=x.value;}
 const fur=traits.Fur,mapped=Object.hasOwn(FURS,fur),palette=mapped?FURS[fur]:'classic';
 const style={};if(['Blue','Pink','Purple'].includes(traits['Face Pads']))style.face=traits['Face Pads'].toLowerCase();if(traits.Accessories==='Sui Basketball Jersey')style.jersey='sport';
 return {id:node.address,number,name:'Mystic Yeti #'+number,traits,palette,mapped,style,...(frozen?{frozen:true}:{})};
}
function featuredSnapshot(){
 const rows=FEATURED_SNAPSHOT.rows.map(r=>{
  if(!FEATURED.includes(r.id))return null;
  const attributes={map:{contents:Object.entries(r.traits).map(([key,value])=>({key,value}))}};
  const json={id:r.id,number:String(r.number),name:r.name,attributes};
  return normalize({address:r.id,asMoveObject:{contents:{type:{repr:TYPE},json}}});
 }).filter(Boolean);
 return {status:'snapshot',rows,next:null,verifiedAt:FEATURED_SNAPSHOT.verifiedAt};
}

const INDEX_SHARD_SIZE=500;
function parseNumber(value){const m=/^(?:mystic(?: yeti)?\s*)?#?\s*([1-9]\d{0,3})$/i.exec(String(value||'').trim());const n=m?Number(m[1]):0;return n>=1&&n<=5555?n:null;}
function snapshotTime(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value));}
function dateLabel(value){return snapshotTime(value)?new Date(value).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'}).replace(',',''):'date unavailable';}
function indexPath(n){return 'assets/mystic-index/part-'+String(Math.floor((n-1)/INDEX_SHARD_SIZE)).padStart(2,'0')+'.json';}
function indexRow(payload,n){
 const shard=Math.floor((n-1)/INDEX_SHARD_SIZE);
 if(!payload||payload.version!==1||payload.type!==TYPE||payload.shard!==shard||!snapshotTime(payload.verifiedAt)||!payload.rows||typeof payload.rows!=='object')return {status:'unavailable',rows:[]};
 const row=payload.rows[String(n)];if(!row)return {status:payload.exhaustive===true?'not-found':'unavailable',rows:[]};
 if(!Array.isArray(row)||!objectId(row[0])||!row[1]||typeof row[1]!=='object'||Array.isArray(row[1])||![0,1].includes(row[2]))return {status:'unavailable',rows:[]};
 const attributes={map:{contents:Object.entries(row[1]).filter(([key,value])=>KEYS.includes(key)&&safe(value)).map(([key,value])=>({key,value}))}};
 const typed=normalize({address:row[0],asMoveObject:{contents:{type:{repr:TYPE},json:{id:row[0],name:row[2]?'Mystic Yeti Frozen':'Mystic Yeti #'+n,number:String(n),attributes}}}});
 return typed?{status:'index',rows:[typed],verifiedAt:payload.verifiedAt,next:null}:{status:'unavailable',rows:[]};
}
function makeIndex(options={}){
 const fetcher=options.fetch||globalThis.fetch;const cache=new Map(),pending=new Map();
 async function search(input){const n=parseNumber(input);if(n===null)return {status:'invalid',rows:[]};const key=indexPath(n);if(cache.has(key))return indexRow(cache.get(key),n);
  if(!pending.has(key)){const p=(async()=>{const controller=new AbortController();let timer;
   try{const request=(async()=>{const r=await fetcher(key,{headers:{Accept:'application/json'},signal:controller.signal,credentials:'omit'});if(!r.ok)throw Error('HTTP');const raw=await r.text();if(raw.length>350000)throw Error('size');return JSON.parse(raw)})();
    const payload=await Promise.race([request,new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('timeout'));},6500);})]);
    if(payload?.version===1&&payload?.type===TYPE&&payload?.shard===Math.floor((n-1)/INDEX_SHARD_SIZE)&&snapshotTime(payload?.verifiedAt)){cache.set(key,payload);while(cache.size>4)cache.delete(cache.keys().next().value);return payload;}return null;
   }catch(_){return null;}finally{clearTimeout(timer);pending.delete(key);}})();pending.set(key,p);}
  const payload=await pending.get(key);return payload?indexRow(payload,n):{status:'unavailable',rows:[]};
 }
 return {search};
}

function create(options={}){
 const fetcher=options.fetch||globalThis.fetch, now=options.now||Date.now;let cache=new Map(),pending=new Map(),attempts=new Map();
 async function load(cursor=null,page=0,featured=false){
  if(!Number.isInteger(page)||page<0||page>=PAGES||!(cursor===null||typeof cursor==='string'&&cursor.length<=1024))return {status:'unavailable',rows:[],next:null};
  const key=featured?'featured':cursor||'', old=cache.get(key), at=now();
  if(old&&at-old.fetched<TTL)return {...old,status:'cached'};
  if(pending.has(key))return pending.get(key);
  if(attempts.has(key)&&at-attempts.get(key)<60000)return old&&at-old.fetched<STALE?{...old,status:'stale'}:{status:'unavailable',rows:[],next:null};
  attempts.set(key,at);while(attempts.size>CACHE_PAGES)attempts.delete(attempts.keys().next().value);
  const promise=(async()=>{
   const ctl=new AbortController();let timer;
   try{
    const task=(async()=>{const r=await fetcher(URL,{method:'POST',headers:{'Content-Type':'application/json'},mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:ctl.signal,body:JSON.stringify(featured?{query:FEATURE_QUERY}:{query:QUERY,variables:{type:TYPE,first:LIMIT,after:cursor}})});
    if(!r.ok)throw Error('HTTP');
    const raw=await r.text();if(raw.length>262144)throw Error('too large');return JSON.parse(raw);})();
    const payload=await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>{ctl.abort();reject(Error('timeout'));},8000);})]);
    const result=featured?{nodes:FEATURED.map((id,i)=>{const n=payload?.data?.['a'+i];return n?.address===id?n:null;}).filter(Boolean),pageInfo:{hasNextPage:false}}:payload?.data?.objects;if(payload.errors?.length||!Array.isArray(result?.nodes)||result.nodes.length>LIMIT)throw Error('schema');
    const rows=[],seen=new Set();for(const node of result.nodes){const row=normalize(node);if(row&&!seen.has(row.id)){seen.add(row.id);rows.push(row);}}
    const pi=result.pageInfo,next=page+1<PAGES&&pi?.hasNextPage===true&&typeof pi.endCursor==='string'&&pi.endCursor.length<=1024&&pi.endCursor!==cursor?pi.endCursor:null;
    const value={status:'live',rows,next,fetched:now()};cache.set(key,value);while(cache.size>CACHE_PAGES)cache.delete(cache.keys().next().value);return value;
   }catch(_){return old&&now()-old.fetched<STALE?{...old,status:'stale'}:{status:'unavailable',rows:[],next:null};}finally{clearTimeout(timer);pending.delete(key);}
  })();pending.set(key,promise);return promise;
 }
 async function lookup(id,number){if(!objectId(id)||!Number.isInteger(number)||number<1||number>5555)return {status:'unavailable',rows:[]};const ctl=new AbortController();let timer;
  try{const task=(async()=>{const query='query One($address:SuiAddress!){object(address:$address){address asMoveObject{contents{type{repr} json}}}}';const resp=await fetcher(URL,{method:'POST',headers:{'Content-Type':'application/json'},mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:ctl.signal,body:JSON.stringify({query,variables:{address:id}})});if(!resp.ok)throw Error('HTTP');const raw=await resp.text();if(raw.length>32000)throw Error('size');return JSON.parse(raw)})();const payload=await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>{ctl.abort();reject(Error('timeout'))},8000)})]);const row=normalize(payload?.data?.object);return !payload.errors?.length&&row?.id===id&&row.number===number?{status:'live',rows:[row]}:{status:'unavailable',rows:[]};}catch(_){return {status:'unavailable',rows:[]};}finally{clearTimeout(timer);}
 }
 return {load,featured:()=>load(null,0,true),lookup};
}
const service=create(),numberIndex=makeIndex();
function mount(host,{onSelect,client=service,index=numberIndex}={}){
 const d=host.ownerDocument,details=d.createElement('details');details.className='ymystic';const add=(tag,text,parent=details)=>{const e=d.createElement(tag);if(text)e.textContent=text;parent.append(e);return e;};
 add('summary','Mystic Yetis · find your collection number');
 add('p','Search a Mystic number or browse metadata-inspired looks. Cosmetic recreations only; no NFT ownership, artwork or wallet required.');
 const form=add('form','');form.className='ymystic-search';const lab=add('label','Find by number',form),input=add('input','',lab);input.type='text';input.inputMode='numeric';input.maxLength=24;input.placeholder='e.g. 1691';input.autocomplete='off';input.setAttribute('aria-label','Mystic collection number');const find=add('button','Search',form);find.type='submit';
 const status=add('p','Featured looks are ready.');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const filter=add('div','');filter.className='ymystic-tabs';const feature=add('button','Featured looks',filter),browse=add('button','Browse pages',filter);feature.type=browse.type='button';
 const list=add('div','');list.className='ymystic-list';
 const nav=add('div','');const prev=add('button','Previous',nav),next=add('button','Next',nav);prev.type=next.type='button';prev.disabled=next.disabled=true;
 let page=0,cursors=[null],loaded=false,seq=0,dead=false,mode='featured',fallback=featuredSnapshot(),prefetch=null,displayedResult=null;
 function render(r,label){if(dead)return;displayedResult=r;status.textContent=label;list.replaceChildren();
  for(const row of r.rows){const item=add('details','',list);item.className='ymystic-item';add('summary',row.name+(row.frozen?' · Frozen':' · '+(row.traits.Fur||row.traits['Mystic  Yeti']||'Original palette')),item);
   const meta=add('small',row.id,item);meta.className='ymystic-id';if(row.frozen)add('p','On-chain name: Mystic Yeti Frozen. Original rig used when a trait is unavailable.',item);
   add('p',row.mapped?'Fur mapped to an approximate playable palette: '+row.palette:'Fur or special style unavailable; original Classic Alpine fallback.',item);
   const btn=add('button','Use playable recreation',item);btn.type='button';btn.addEventListener('click',()=>{const display=displayedResult||r,chosen=display.rows.find(v=>v.id===row.id)||row;onSelect?.({palette:chosen.palette,source:(display.status==='snapshot'||display.status==='index')?{...chosen,snapshotAt:display.verifiedAt}:chosen});status.textContent=label+' '+chosen.name+' selected as approximate cosmetic; no ownership claimed.';});
   for(const [key,value] of Object.entries(row.traits))add('p',key+': '+value+(key==='Fur'&&row.mapped?' (approximate color)':key==='Face Pads'&&row.style?.face?' (approximate original face-pad color)':key==='Accessories'&&row.style?.jersey?' (approximate original unbranded jersey)':' (metadata only)'),item);
  }
  if(mode==='search'&&r.rows.length===1){list.firstElementChild.open=true;list.scrollIntoView({block:'nearest',behavior:'auto'});}
  prev.disabled=mode!=='browse'||page===0;next.disabled=mode!=='browse'||!r.next;if(mode==='browse'&&r.next)cursors[page+1]=r.next;
 }
 function snapshotLabel(){return 'Verified featured snapshot ('+dateLabel(fallback.verifiedAt)+') · 4 instant looks. Browse pages for live data.';}
 function showFeatured(){mode='featured';seq++;nav.hidden=true;render(fallback,snapshotLabel());}
 async function showBrowse(){mode='browse';const t=++seq;nav.hidden=false;prev.disabled=next.disabled=true;status.textContent='Loading live collection metadata…';list.replaceChildren();let r=await client.load(cursors[page],page);if(dead||t!==seq)return;
  if(r.status==='unavailable'&&page===0){render(fallback,'Live browse unavailable. Showing 4 verified featured looks ('+dateLabel(fallback.verifiedAt)+'). Try Browse pages again shortly or search a number.');return;}
  render(r,r.status==='unavailable'?'Live page unavailable. Try Previous or browse again.':(r.status==='stale'?'Cached metadata (stale). ':r.status==='cached'?'Cached Sui metadata. ':'Read-only Sui mainnet metadata. ')+r.rows.length+' verified entries · page '+(page+1));
 }
 async function search(){const n=parseNumber(input.value);mode='search';nav.hidden=true;const t=++seq;prev.disabled=next.disabled=true;list.replaceChildren();if(n===null){status.textContent='Enter a collection number from 1 to 5555, e.g. #1691.';return;}
  status.textContent='Finding Mystic Yeti #'+n+'…';let r=await index.search(n);if(dead||seq!==t)return;
  if(r.status!=='index'){const row=fallback.rows.find(v=>v.number===n);if(row)r={status:'snapshot',rows:[row],verifiedAt:fallback.verifiedAt};}
  if(!r.rows.length){status.textContent=r.status==='not-found'?'No verified record for #'+n+' in this collection snapshot. Browse pages or try another number.':'Number lookup is unavailable. Try again or browse live pages.';return;}
  render(r,'Mystic #'+n+' · verified metadata snapshot ('+dateLabel(r.verifiedAt)+'). Checking live data in the background.');
  // Never block selection or replace an already selected/open row with a delayed answer.
  if(typeof client.lookup==='function'){const live=await client.lookup(r.rows[0].id,n);if(dead||seq!==t||!details.open)return;if(live.rows.length){const text='Mystic #'+n+' · live Sui metadata verified. Cosmetic recreation only.';if(JSON.stringify(live.rows[0])===JSON.stringify(r.rows[0])){displayedResult=live;status.textContent=text;}else render(live,text);}else status.textContent='Mystic #'+n+' · verified metadata snapshot ('+dateLabel(r.verifiedAt)+'). Live refresh unavailable; playable look still works.';}
 }
 function open(){details.open=true;if(!loaded){loaded=true;showFeatured();prefetch=client.load(null,0).catch(()=>null);}}
 details.addEventListener('toggle',()=>{if(details.open)open();});
 form.addEventListener('submit',e=>{e.preventDefault();search();});feature.onclick=showFeatured;browse.onclick=()=>{page=0;showBrowse();};prev.onclick=()=>{if(mode==='browse'&&page>0){page--;showBrowse();}};next.onclick=()=>{if(mode==='browse'&&cursors[page+1]){page++;showBrowse();}};
 host.append(details);return {destroy(){dead=true;seq++;details.remove();},panel:details,open};
}
return {TYPE,URL,LIMIT,PAGES,FEATURED,normalize,featuredSnapshot,parseNumber,indexPath,indexRow,makeIndex,create,mount};
});
