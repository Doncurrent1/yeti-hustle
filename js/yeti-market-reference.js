/* Read-only Sui Mainnet DeepBookV3 market reference. Official public GET
   endpoints; no credentials, wallet, trade, gameplay or save dependency.
   Data is indicative venue-specific last reported prices, NOT $LOFI Cash prices. */
(function(root){'use strict';
const SOURCE='https://deepbook-indexer.mainnet.mystenlabs.com';
const DOCS='https://docs.sui.io/onchain-finance/deepbook/deepbookv3/deepbookv3-indexer';
const FRESH_MS=300000,RETRY_MS=60000,MAX_STALE_MS=1800000,TIMEOUT_MS=10000,MAX_BYTES=262144,MAX_POOLS=100;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const string=(s,max)=>typeof s==='string'&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f]/.test(s);
const symbol=s=>string(s,32)&&/^[a-zA-Z0-9_.-]+$/.test(s);
const coinType=s=>typeof s==='string'&&/^(?:0x)?[a-f0-9]{1,64}::[a-z_][a-z0-9_]*::[a-z_][a-z0-9_]*$/i.test(s);
const poolId=s=>typeof s==='string'&&/^0x[a-f0-9]{1,64}$/i.test(s);
const pairName=s=>string(s,100)&&/^[a-zA-Z0-9_.-]+$/.test(s);
const dec=n=>Number.isInteger(n)&&n>=0&&n<=38;
const positive=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
const nonnegative=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
function poolValid(p){return obj(p)&&poolId(p.pool_id)&&pairName(p.pool_name)&&coinType(p.base_asset_id)&&coinType(p.quote_asset_id)&&symbol(p.base_asset_symbol)&&symbol(p.quote_asset_symbol)&&dec(p.base_asset_decimals)&&dec(p.quote_asset_decimals);}
function asset(p,prefix){
  return {symbol:p[prefix+'_asset_symbol'],type:p[prefix+'_asset_id'],name:string(p[prefix+'_asset_name'],160)?p[prefix+'_asset_name']:p[prefix+'_asset_symbol'],decimals:p[prefix+'_asset_decimals']};
}
function normalize(pools,ticker){
  if(!Array.isArray(pools)||!pools.length||pools.length>MAX_POOLS)throw new Error('pool-response-unavailable');
  if(ticker!==null&&(!obj(ticker)||Object.keys(ticker).length>MAX_POOLS*2))throw new Error('ticker-response-unavailable');
  const all=pools.filter(poolValid),seen=new Set(),counts=new Map(),idCounts=new Map();
  if(!all.length)throw new Error('invalid-pool-metadata');
  // Count duplicate names BEFORE deduplication because ticker is keyed only by
  // pool_name. Never attribute a quote to an ambiguous pool identity.
  for(const p of all){counts.set(p.pool_name,(counts.get(p.pool_name)||0)+1);const id=p.pool_id.toLowerCase();idCounts.set(id,(idCounts.get(id)||0)+1);}
  const rows=[];let matched=0;
  for(const p of all){
    const id=p.pool_id.toLowerCase();
    if(seen.has(id))continue;seen.add(id);
    const b=asset(p,'base'),q=asset(p,'quote'),t=ticker&&own(ticker,p.pool_name)&&obj(ticker[p.pool_name])?ticker[p.pool_name]:null;
    let status='unavailable',lastPrice=null,baseVolume=null,quoteVolume=null;
    if(counts.get(p.pool_name)>1||idCounts.get(id)>1)status='ambiguous';
    else if(t&&(t.isFrozen===0||t.isFrozen===1)){
      matched++;
      baseVolume=nonnegative(t.base_volume)?t.base_volume:null;
      quoteVolume=nonnegative(t.quote_volume)?t.quote_volume:null;
      // Zero price and zero volume are reported for some active pools; don't
      // display that placeholder as a real zero-valued trade or quote.
      const hasPrice=positive(t.last_price);
      if(t.isFrozen===1){status='inactive';lastPrice=hasPrice?t.last_price:null;}
      else if(hasPrice){status=baseVolume===0&&quoteVolume===0?'no-recent-volume':'reported';lastPrice=t.last_price;}
      else if(t.last_price===0&&baseVolume===0&&quoteVolume===0)status='no-recent-trade';
    }
    rows.push({id,name:p.pool_name,base:b,quote:q,status,lastPrice,baseVolume,quoteVolume});
  }
  // Show the principal venue pairs first when actually returned, then useful
  // price-bearing rows, then others. No hardcoded existence or price claims.
  const rank=r=>r.name==='SUI_USDC'?0:r.name==='DEEP_USDC'?1:r.name==='WAL_USDC'?2:r.status==='reported'&&r.quote.symbol==='USDC'?3:r.status==='reported'?4:5;
  rows.sort((a,b)=>rank(a)-rank(b)||a.base.symbol.localeCompare(b.base.symbol)||a.quote.symbol.localeCompare(b.quote.symbol)||a.id.localeCompare(b.id));
  return {rows,totalPools:rows.length,skippedPoolRecords:pools.length-rows.length,
    hasLofiSymbol:rows.some(r=>r.base.symbol.toUpperCase()==='LOFI'||r.quote.symbol.toUpperCase()==='LOFI'),
    partial:ticker===null||matched===0};
}
function formatPrice(value){
  if(!positive(value))return 'Unavailable';
  if(value<0.000001)return value.toExponential(3);
  return new Intl.NumberFormat('en-US',{maximumSignificantDigits:6}).format(value);
}
function utcTime(ms){
  return Number.isFinite(ms)&&ms>0?new Date(ms).toISOString().replace('T',' ').slice(0,19)+' UTC':'Unknown';
}
async function boundedJson(response){
  if(!response||!response.ok)throw new Error('http-unavailable');
  const length=Number(response.headers?.get?.('content-length'));
  if(Number.isFinite(length)&&length>MAX_BYTES)throw new Error('response-too-large');
  let payload='';
  if(response.body&&typeof response.body.getReader==='function'){
    const reader=response.body.getReader(),decoder=new TextDecoder();let bytes=0;
    try{
      while(true){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>MAX_BYTES){await reader.cancel();throw new Error('response-too-large');}payload+=decoder.decode(part.value,{stream:true});}
      payload+=decoder.decode();
    }finally{reader.releaseLock?.();}
  }else{
    payload=await response.text();if(new TextEncoder().encode(payload).length>MAX_BYTES)throw new Error('response-too-large');
  }
  return JSON.parse(payload);
}
function createService({fetchImpl=root.fetch?.bind(root),now=Date.now,timeoutMs=TIMEOUT_MS,freshMs=FRESH_MS,retryMs=RETRY_MS,maxStaleMs=MAX_STALE_MS}={}){
  let snapshot=null,inflight=null,attemptAt=null,failed=false;
  const clock=()=>Number(now());
  // Injected clock is for tests, not user-controlled. Fail closed on skew.
  function age(s){return s&&Number.isFinite(clock())?Math.max(0,clock()-s.fetchedAt):Infinity;}
  function getState(){
    const elapsed=age(snapshot);
    if(!snapshot||elapsed>maxStaleMs){
      if(snapshot&&elapsed>maxStaleMs)snapshot=null;
      return {kind:inflight?'loading':failed?'unavailable':'idle',rows:[],fetchedAt:null,hasLofiSymbol:null,lastAttemptAt:attemptAt};
    }
    const kind=failed||snapshot.partial||elapsed>freshMs?'stale':'live';
    return {...snapshot,kind:snapshot.partial?'partial':kind,lastAttemptAt:attemptAt,loading:!!inflight,rows:snapshot.rows.map(r=>({...r,base:{...r.base},quote:{...r.quote}}))};
  }
  async function get(path,signal){
    if(typeof fetchImpl!=='function')throw new Error('fetch-unavailable');
    // No wallet credentials, cookies, user headers, referral params or proxy.
    const response=await fetchImpl(SOURCE+path,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal,redirect:'error',headers:{Accept:'application/json'}});
    return boundedJson(response);
  }
  async function refresh(){
    if(inflight)return inflight;
    const t=clock();
    if(snapshot&&!snapshot.partial&&!failed&&age(snapshot)<freshMs)return getState();
    if(attemptAt!==null&&t-attemptAt<retryMs)return getState();
    attemptAt=t;
    const controller=new AbortController();
    const task=(async()=>{
      let timer;
      try{
        // The race also bounds a fetch stub/browser implementation that fails
        // to honor AbortSignal. Partial metadata is allowed, never price guesses.
        const result=await Promise.race([
          Promise.allSettled([get('/get_pools',controller.signal),get('/ticker',controller.signal)]),
          new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('timeout'));},timeoutMs);})
        ]);
        if(result[0].status!=='fulfilled')throw new Error('pool-unavailable');
        let data;
        if(result[1].status==='fulfilled'){
          try{data=normalize(result[0].value,result[1].value);}catch(_){data=normalize(result[0].value,null);}
        }else data=normalize(result[0].value,null);
        if(data.partial&&snapshot&&!snapshot.partial&&age(snapshot)<=maxStaleMs){failed=true;return;}
        snapshot={...data,fetchedAt:clock()};failed=data.partial;
      }catch(_){failed=true;}
      finally{clearTimeout(timer);controller.abort();}
    })();
    inflight=task.then(()=>{inflight=null;return getState();},()=>{inflight=null;failed=true;return getState();});
    return inflight;
  }
  return Object.freeze({getState,refresh});
}
const service=createService();
const api=Object.freeze({SOURCE,DOCS,FRESH_MS,RETRY_MS,MAX_STALE_MS,formatPrice,utcTime,normalize,createService,service});
root.YetiMarketReference=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
