/* Paid stadium exhibition: owner-approved +3 Match day Mood for today,
 * once per run/day, only after 45 actual foreground seated seconds.
 * No Cash, energy, reputation, score, prizes, or other state changes. */
(function(root,factory){
 var api=typeof module==='object'&&module.exports ? factory(require('./yeti-stadium-admission.js'),require('./yeti-stadium-fixtures.js')) : factory(root.YetiStadiumAdmission,root.YetiStadiumFixtures);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiStadiumWatch=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(Admission,Fixtures){
 'use strict';
 var KEY='stadiumWatch',NAME='Match day',DELTA=3,SECONDS=45,MAX_FRAME_MS=80,MAX_GAP_MS=250;
 function day(d){return Number.isSafeInteger(d)&&d>=1&&d<=30;}
 function mood(s){var m=s.moodBase||60;(s.moodlets||[]).forEach(x=>m+=x.delta);return Math.max(0,Math.min(100,Math.round(m)));}
 function read(s){
  if(!s||typeof s.runId!=='string'||!s.runId||!day(s.day)||!Array.isArray(s.moodlets))return {ok:false,reason:'invalid-run'};
  var v=s[KEY],empty={version:1,runId:s.runId,awards:[]};
  if(v===undefined){if(s.moodlets.some(x=>x.name===NAME))return {ok:false,reason:'unverified-moodlet'};return {ok:true,ledger:empty};}
  if(!v||v.version!==1||v.runId!==s.runId||!Array.isArray(v.awards)||v.awards.length>30)return {ok:false,reason:'invalid-awards'};
  var tickets=Admission.history(s),seen=new Set();
  for(var a of v.awards){var f=Fixtures.fixture(a?.day,s.runId),t=tickets.find(t=>t.id===a?.ticketId&&t.day===a.day);
   if(!a||!day(a.day)||a.day>s.day||seen.has(a.day)||!f||!t||a.fixtureId!==f.id||a.delta!==DELTA||!Number.isInteger(a.before)||!Number.isInteger(a.after)||a.before<0||a.before>100||a.after<a.before||a.after>Math.min(100,a.before+DELTA))return {ok:false,reason:'invalid-award'};seen.add(a.day);}
  var today=v.awards.find(a=>a.day===s.day)||null,ml=s.moodlets.filter(x=>x.name===NAME);
  if(today){if(ml.length!==1||ml[0].delta!==DELTA||ml[0].untilDay!==s.day)return {ok:false,reason:'invalid-moodlet'};}
  else if(ml.length)return {ok:false,reason:'unverified-moodlet'};
  return {ok:true,ledger:v,today};
 }
 function status(s){var r=read(s);return {ok:r.ok,awarded:!!r.today,receipt:r.today||null,reason:r.reason||null};}
 function create(opts){
  if(!opts||typeof opts.getState!=='function'||typeof opts.observe!=='function'||typeof opts.persist!=='function'||typeof opts.setState!=='function')throw Error('Watch host required');
  var now=opts.now||(()=>performance.now()),active=null,last=null,elapsed=0,lastEligible=false,failed=false,complete=false;
  function reset(){active=null;last=null;elapsed=0;lastEligible=false;failed=false;complete=false;}
  function pause(){last=null;lastEligible=false;}
  function observation(){
   var s=opts.getState(),c=opts.observe()||{},a=Admission.access(s,opts.config),f=Fixtures.fixture(s?.day,s?.runId);
   var valid=!!(a.admitted&&f&&c.fixtureId===f.id&&c.roomToken&&c.inRoom===true&&!s.over&&!s.pendingNextDay&&!s.finalPending&&s.sleepingDay!==s.day);
   return {s,c,a,f,valid,eligible:valid&&c.seated===true&&c.foreground===true&&c.unobstructed===true};
  }
  function snapshot(){return {seconds:elapsed/1000,minute:Math.min(90,Math.floor(elapsed/500)),fullTime:elapsed>=SECONDS*1000,failed,complete};}
  function same(o){return active&&o.valid&&active.room===o.c.roomToken&&active.ticket===o.a.receipt.id&&active.fixture===o.f.id&&active.day===o.s.day&&active.run===o.s.runId;}
  function award(o){
   if(!same(o)||!o.eligible||elapsed<SECONDS*1000)return {ok:false,reason:'not-qualified'};
   var s=o.s,r=read(s);if(!r.ok)return {ok:false,reason:r.reason};
   if(r.today){complete=true;failed=false;return {ok:true,changed:false,receipt:r.today};}
   var before=mood(s),next=Object.assign({},s,{moodlets:s.moodlets.concat([{name:NAME,delta:DELTA,untilDay:s.day}])});
   var entry={day:s.day,ticketId:o.a.receipt.id,fixtureId:o.f.id,delta:DELTA,before,after:mood(next)};
   next[KEY]={version:1,runId:s.runId,awards:r.ledger.awards.concat([entry])};
   // Host calls synchronously from one RAF or explicit retry; recheck identity
   // and physical context just before write. Never call generic mood mutator.
   var cur=observation();if(cur.s!==s||!same(cur)||!cur.eligible)return {ok:false,reason:'state-changed'};
   var saved;try{saved=opts.persist(next);}catch(_){saved=null;}
   if(opts.presentSaveStatus)opts.presentSaveStatus(saved||{ok:false,committed:false,recoverable:false,reason:'save-failed'});
   if(!saved||saved.ok!==true||!(saved.committed===true||saved.recoverable===true)){failed=true;return {ok:false,reason:'save-failed'};}
   opts.setState(next);complete=true;failed=false;if(opts.onAward)opts.onAward(entry);return {ok:true,changed:true,receipt:entry};
  }
  function tick(){
   var o=observation(),t=now();
   if(!o.valid){reset();return snapshot();}
   if(!same(o)){reset();active={room:o.c.roomToken,ticket:o.a.receipt.id,fixture:o.f.id,day:o.s.day,run:o.s.runId};}
   if(!o.eligible||!Number.isFinite(t)){pause();return snapshot();}
   // Never consume a caller-specified dt/scoreboard minute. Ignore sleeps,
   // background, stale frames, clock rewind, and cap each measured frame.
   if(lastEligible&&last!==null){var ms=t-last;if(ms>0&&ms<=MAX_GAP_MS)elapsed=Math.min(SECONDS*1000,elapsed+Math.min(ms,MAX_FRAME_MS));}
   last=t;lastEligible=true;
   if(elapsed>=SECONDS*1000&&!complete&&!failed){var result=award(o);if(!result.ok)failed=true;}
   return snapshot();
  }
  function retry(){if(!failed)return {ok:false,reason:'nothing-to-retry'};return award(observation());}
  return Object.freeze({tick,pause,reset,retry,snapshot});
 }
 return Object.freeze({KEY,NAME,DELTA,SECONDS,status,create,mood});
});
