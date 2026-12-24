/* Yeti Hustle stadium admissions (local simulated Cash only).
 * One explicit owner-approved 0.25 Cash admission per deliberate visit.
 * No betting, prizes, energy expenditure, reputation, job receipt, stats,
 * transaction signing, reserve requirement or additional economy changes.
 * Pure transitions: the caller MUST commit using the existing verified
 * SaveStore before allowing entry. Do not assign state on failed commit. */
(function(root,factory){
 var api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.YetiStadiumAdmission=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 var VERSION=1, PRICE_CENTS=25, KEY="stadiumAdmission";
 var DEFAULT_CONFIG=Object.freeze({enabled:false,priceCents:PRICE_CENTS});
 var LABEL="In-game Cash only. No real value.";
 var REMINDER="Rent + food: 0.40 Cash at night. Plan your remaining Cash.";
 function integer(n){return Number.isSafeInteger(n);}
 function cents(n){
  if(typeof n!=="number"||!Number.isFinite(n))return null;
  var c=Math.round(n*100);
  // Production wallet values are already rounded to cents. Reject malformed
  // fractional-cent saves rather than silently charging from rounded-up funds.
  return integer(c)&&Math.abs(n-c/100)<1e-7?c:null;
 }
 function display(c){return (c/100).toFixed(2)+" Cash";}
 function validDay(n){return integer(n)&&n>=1&&n<=30;}
 function idFor(runId,day,sequence){return "stadium:"+encodeURIComponent(runId)+":"+day+":"+sequence;}
 function validState(s){return !!s&&typeof s==="object"&&typeof s.runId==="string"&&s.runId.length>0&&validDay(s.day);}
 function configured(c){return !!c&&c.enabled===true&&c.priceCents===PRICE_CENTS;}
 function blocked(s){return !!(s.over||s.pendingNextDay||s.finalPending||s.sleepingDay===s.day);}
 function empty(s){return {version:VERSION,runId:s.runId,lastSequence:0,activeId:null,tickets:[]};}
 function readLedger(s){
  if(!validState(s))return {ok:false,reason:"invalid-run"};
  // Missing namespace is a legacy save, not a paid admission.
  // Preserve old S.stadium fields verbatim; do not interpret lastBetDay,
  // lastResult or sessions as an admission or as authorization for betting.
  if(s[KEY]===undefined)return {ok:true,legacy:true,ledger:empty(s)};
  var v=s[KEY];
  if(!v||v.version!==VERSION||v.runId!==s.runId||!integer(v.lastSequence)||v.lastSequence<0||!Array.isArray(v.tickets)||v.tickets.length!==v.lastSequence||
     !(v.activeId===null||typeof v.activeId==="string"))return {ok:false,reason:"invalid-admission-record"};
  for(var i=0;i<v.tickets.length;i++){
   var t=v.tickets[i],seq=i+1;
   if(!t||t.sequence!==seq||t.runId!==s.runId||!validDay(t.day)||t.day>s.day||
      t.id!==idFor(s.runId,t.day,seq)||t.priceCents!==PRICE_CENTS||
      !integer(t.walletBeforeCents)||!integer(t.walletAfterCents)||
      t.walletBeforeCents<PRICE_CENTS||t.walletAfterCents!==t.walletBeforeCents-PRICE_CENTS||
      (i>0&&t.day<v.tickets[i-1].day))return {ok:false,reason:"invalid-admission-record"};
  }
  if(v.activeId!==null&&(!v.tickets.length||v.activeId!==v.tickets[v.tickets.length-1].id))
   return {ok:false,reason:"invalid-admission-record"};
  return {ok:true,legacy:false,ledger:v};
 }
 function activeFor(s,v){
  if(v.activeId===null||!v.tickets.length)return null;
  var t=v.tickets[v.tickets.length-1];
  return t.id===v.activeId&&t.day===s.day?t:null;
 }
 function receiptView(t){
  if(!t)return null;
  return Object.freeze({id:t.id,day:t.day,sequence:t.sequence,priceCents:t.priceCents,priceCash:t.priceCents/100,
   paidText:"Paid: "+display(t.priceCents),walletAfterCents:t.walletAfterCents,
   label:"Stadium admission • Day "+t.day,notice:LABEL,
   reentryText:"This visit is paid. Resume without another charge until you deliberately exit the stadium or the day changes."});
 }
 function access(s,c){
  if(!configured(c))return {ok:false,admitted:false,reason:"disabled"};
  var read=readLedger(s);
  if(!read.ok)return {ok:false,admitted:false,reason:read.reason};
  var t=activeFor(s,read.ledger);
  if(blocked(s))return {ok:false,admitted:false,reason:"settlement-pending",receipt:receiptView(t)};
  return {ok:true,admitted:!!t,reason:t?"paid":"ticket-required",receipt:receiptView(t)};
 }
 function quote(s,c){
  var a=access(s,c);
  if(!a.ok)return a;
  if(a.admitted)return {ok:true,kind:"resume",chargeCents:0,receipt:a.receipt,
   id:a.receipt.id,runId:s.runId,day:s.day,sequence:a.receipt.sequence,
   label:"Resume paid visit",notice:LABEL,reminder:REMINDER};
  var read=readLedger(s),wallet=cents(s.wallet),seq=read.ledger.lastSequence+1;
  if(wallet===null)return {ok:false,reason:"invalid-wallet"};
  if(!integer(seq))return {ok:false,reason:"admission-limit"};
  var invoice=Object.freeze({ok:true,kind:"purchase",id:idFor(s.runId,s.day,seq),
   runId:s.runId,day:s.day,sequence:seq,priceCents:PRICE_CENTS,priceCash:PRICE_CENTS/100,
   chargeCents:PRICE_CENTS,walletBeforeCents:wallet,walletAfterCents:wallet-PRICE_CENTS,
   priceText:display(PRICE_CENTS),remainingText:display(wallet-PRICE_CENTS),
   label:"Buy stadium admission",notice:LABEL,reminder:REMINDER,
   description:"One paid visit to Yeti Stadium. Leaving deliberately or a new day ends this admission. No energy cost.",
   lowBalance:wallet-PRICE_CENTS<40});
  // Invoice is still shown when unaffordable; confirm must not mutate state.
  if(wallet<PRICE_CENTS)return {ok:false,reason:"insufficient-cash",invoice:invoice};
  return invoice;
 }
 function signature(s){
  var r=readLedger(s);
  return r.ok?JSON.stringify([s.runId,s.day,cents(s.wallet),s.saveRevision||0,blocked(s),
   r.ledger.lastSequence,r.ledger.activeId]):null;
 }
 function failure(s,reason){return {ok:false,changed:false,state:s,reason:reason};}
 function unchanged(s,reason,t){
  return {ok:true,changed:false,state:s,baseSignature:signature(s),reason:reason,receipt:receiptView(t),admitted:!!t};
 }
 function changed(s,next,reason,t,admitted){
  return {ok:true,changed:true,state:next,base:s,baseSignature:signature(s),
   reason:reason,receipt:receiptView(t),admitted:!!admitted};
 }
 function confirm(s,invoice,c){
  var a=access(s,c);
  if(!a.ok)return failure(s,a.reason);
  if(!invoice||typeof invoice!=="object")return failure(s,"missing-invoice");
  var read=readLedger(s),t=activeFor(s,read.ledger);
  // A double-tap/retry of the exact already-paid invoice never incurs a
  // second charge. A stale invoice cannot enter a different/new visit.
  if(t){
   if(invoice.id===t.id&&invoice.runId===s.runId&&invoice.day===s.day&&invoice.sequence===t.sequence)
    return unchanged(s,"already-paid",t);
   return failure(s,"stale-invoice");
  }
  var q=quote(s,c);
  if(!q.ok)return failure(s,q.reason);
  if(invoice.kind!=="purchase"||invoice.id!==q.id||invoice.runId!==q.runId||invoice.day!==q.day||
     invoice.sequence!==q.sequence||invoice.priceCents!==q.priceCents||invoice.chargeCents!==q.chargeCents)
    return failure(s,"stale-invoice");
  if(invoice.walletBeforeCents!==q.walletBeforeCents||invoice.walletAfterCents!==q.walletAfterCents)
    return failure(s,"cash-changed-review-invoice");
  var paid=Object.freeze({id:q.id,day:q.day,runId:q.runId,sequence:q.sequence,
   priceCents:q.priceCents,walletBeforeCents:q.walletBeforeCents,walletAfterCents:q.walletAfterCents});
  var ledger={version:VERSION,runId:s.runId,lastSequence:q.sequence,activeId:paid.id,
   tickets:read.ledger.tickets.concat([paid])};
  var next=Object.assign({},s);next.wallet=q.walletAfterCents/100;next[KEY]=ledger;
  return changed(s,next,"ticket-purchased",paid,true);
 }
 function exit(s,ticketId,c){
  if(!configured(c))return failure(s,"disabled");
  var read=readLedger(s);if(!read.ok)return failure(s,read.reason);
  var v=read.ledger;
  // Only call on an explicit deliberate world exit, not a screen close,
  // reload, interrupted approach or Leave Room used merely by a camera.
  if(v.activeId===null){
   if(v.tickets.some(function(t){return t.id===ticketId;}))return unchanged(s,"already-exited",null);
   return failure(s,"no-active-admission");
  }
  if(ticketId!==v.activeId)return failure(s,"stale-admission");
  var next=Object.assign({},s);next[KEY]={version:VERSION,runId:s.runId,lastSequence:v.lastSequence,
   activeId:null,tickets:v.tickets.slice()};
  return changed(s,next,"admission-ended",null,false);
 }
 function commit(current,transition,persist){
  if(!transition||transition.ok!==true)return failure(current,transition?.reason||"invalid-transition");
  if(transition.changed!==true){
   if(transition.state!==current||transition.baseSignature!==signature(current))return failure(current,"state-changed");
   return transition;
  }
  if(transition.base!==current||transition.baseSignature!==signature(current))
   return failure(current,"state-changed");
  if(typeof persist!=="function")return failure(current,"save-required");
  var saved;
  try{saved=persist(transition.state);}catch(_){return failure(current,"save-failed");}
  // The caller supplies the verified YetiSaveStore.save status. Stage recovery
  // is a durable copy, but 'ok' without byte-verification evidence isn't.
  if(!saved||saved.ok!==true||!(saved.committed===true||saved.recoverable===true))
   return Object.assign(failure(current,"save-failed"),{saveStatus:saved||null});
  return Object.assign({},transition,{saveStatus:saved,durability:saved.committed?"primary":"verified-recovery"});
 }
 function history(s){
  var r=readLedger(s);
  return r.ok?r.ledger.tickets.map(receiptView):[];
 }
 return Object.freeze({VERSION:VERSION,PRICE_CENTS:PRICE_CENTS,KEY:KEY,DEFAULT_CONFIG:DEFAULT_CONFIG,
  readLedger:readLedger,access:access,quote:quote,confirm:confirm,exit:exit,commit:commit,history:history});
});
