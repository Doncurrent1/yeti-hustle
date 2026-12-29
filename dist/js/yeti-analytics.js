/* Aggregate counters + optional detailed playtest measurement; never send save data. */
(function(root,factory){
 const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.YetiAnalytics=api;
})(typeof window!=='undefined'?window:null,function(){
 const KEY='yeti-analytics-consent-v1', IDKEY='yeti-analytics-browser-v1', COUNT_KEY='yeti-anonymous-counts-v1';
 const ENDPOINT='https://yeti-hustle-analytics.yeti-cf-deploy.workers.dev/events'; // Verified HTTPS collector; sends only after explicit player opt-in.
 function createCounts({storage,send,endpoint,privacySignal=()=>false}={}){
   const configured=typeof endpoint==='string'&&/^https:\/\//.test(endpoint);
   const sent=new Set();let localOff=false;
   function enabled(){if(!configured||localOff||privacySignal())return false;try{return storage.getItem(COUNT_KEY)!=='no'}catch{return false}}
   function setEnabled(on){localOff=!on;try{storage.setItem(COUNT_KEY,on?'yes':'no')}catch{localOff=true}return enabled()}
   function count(type){
    if(!enabled()||!['visit','launch'].includes(type)||sent.has(type))return false;
    sent.add(type); // no retries: approximate aggregate volume, never duplicate on network retry
    try{Promise.resolve(send(endpoint,{type})).catch(()=>{})}catch{}
    return true;
   }
   return {configured,enabled,setEnabled,count};
 }
 function create({storage,send,uuid,now=Date.now,endpoint=ENDPOINT,device=()=> 'desktop'}={}){
   const configured=typeof endpoint==='string'&&/^https:\/\//.test(endpoint);
   let enabled=false,id=null, session=null,last=null,running=false,pending=[],busy=false,lastInput=0,activeSeconds=0,previous=0;
   const seen=new Set();
   function get(k){try{return storage.getItem(k)}catch{return null}}
   function put(k,v){try{storage.setItem(k,v);return true}catch{return false}}
   function remove(k){try{storage.removeItem(k)}catch{}}
   enabled=configured&&get(KEY)==='yes'&&typeof uuid==='function';
   function establish(){
    if(!enabled)return false;
    let saved;try{saved=JSON.parse(get(IDKEY)||'null')}catch{}
    const month=new Date(now()).toISOString().slice(0,7);
    id=saved?.month===month&&/^[0-9a-f-]{36}$/i.test(saved.id)?saved.id:uuid();
    if(!put(IDKEY,JSON.stringify({month,id})))return false;
    session=uuid();seen.clear();activeSeconds=0;previous=0;lastInput=now();return true;
   }
   function stopLocal(){enabled=false;pending=[];id=session=null;last=null;seen.clear();activeSeconds=0;}
   function consentStillOn(){
    // A setting changed in another tab must stop future sends here too.
    if(enabled&&get(KEY)!=='yes')stopLocal();
    return enabled;
   }
   function emit(type,once=true){
    if(!consentStillOn()||!id||!session||!configured)return false;
    if(once&&seen.has(type))return false;
    if(once)seen.add(type);
    if(pending.length>=24)pending.shift();
    pending.push({v:1,id:uuid(),browser:id,session,type,device:device()==='touch'?'touch':'desktop'});
    void flush();return true;
   }
   async function flush(){
    if(busy||!consentStillOn()||!pending.length||!id)return;
    let batch=pending.slice(0,12);busy=true;
    try{if(await send(endpoint,batch))pending=pending.filter(x=>!batch.some(y=>y.id===x.id));}catch{}
    finally{busy=false;}
   }
   function setConsent(on,state){
    enabled=!!on&&configured&&typeof uuid==='function';
    if(!enabled){put(KEY,'no');remove(IDKEY);stopLocal();return false;}
    if(!put(KEY,'yes')||!establish()){enabled=false;return false;}
    emit('visit');if(running){if(state)last=flags(state);emit('guest_open');}return enabled;
   }
   function begin(fresh,state){
    running=true;last=flags(state);lastInput=now();
    if(enabled){if(!id)establish();emit('guest_open');if(fresh)emit('season_start',false);}
   }
   function flags(s){return {gigs:Number(s?.stats?.gigs)||0,day:Number(s?.day)||0,over:!!s?.over,finished:s?.finishedSeason===true};}
   function observe(s){
    if(!running)return;
    const next=flags(s);
    consentStillOn();
    if(!last){last=next;return;}
    if(enabled){
     if(last.gigs===0&&next.gigs>0)emit('first_gig');
     if(last.day===1&&next.day===2)emit('day2');
     if(!last.over&&next.over)emit(next.finished?'survived':'bankrupt');
    }
    last=next;
   }
   function input(){lastInput=now();}
   function tick(visible,playing){
    const t=now();if(enabled&&id&&session&&visible&&playing&&running&&t-lastInput<=60000&&previous>0&&t-previous<=20000){activeSeconds+=(t-previous)/1000;if(activeSeconds>=60){activeSeconds-=60;emit('active_minute',false);}}
    previous=t;
    void flush();
   }
   if(enabled&&establish())emit('visit');
   return {configured,enabled:consentStillOn,setConsent,begin,observe,input,tick,flush};
 }
 function mount(win,doc){
  let storage;try{storage=win.localStorage;if(!win.crypto?.randomUUID)return null}catch{return null}
  const aggregate=createCounts({storage,endpoint:ENDPOINT.replace(/\/events$/,'/counts'),privacySignal:()=>win.navigator.globalPrivacyControl===true||win.navigator.doNotTrack==='1'||win.doNotTrack==='1',send:async(endpoint,payload)=>{await win.fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive:true,signal:AbortSignal.timeout(8000)})}});
  const service=create({storage,uuid:()=>win.crypto.randomUUID(),device:()=>win.matchMedia('(pointer:coarse)').matches?'touch':'desktop',send:async(endpoint,events)=>{
   const r=await win.fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({events}),keepalive:true,signal:AbortSignal.timeout(8000)});
   return r.ok;
  }});
  const begin=service.begin;service.begin=(fresh,state)=>{aggregate.count('launch');begin(fresh,state)};service.aggregate=aggregate;
  if(!service.configured)return service;
  win.setTimeout(()=>aggregate.count('visit'),500);
  ['pointerdown','keydown'].forEach(type=>doc.addEventListener(type,service.input,{passive:true}));
  win.setInterval(()=>service.tick(doc.visibilityState==='visible',!!win.playing&&!win.S?.over),10000);
  doc.addEventListener('visibilitychange',()=>service.tick(false,false));
  return service;
 }
 return {create,createCounts,mount};
});
