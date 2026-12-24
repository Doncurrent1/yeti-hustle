/* Living World playtest. Cash is fictional; no chain operation.
   Pure transitions; caller confirms physical station and persists the exact
   candidate via the existing staged guest save store before feedback. */
(function(root,factory){const a=factory();if(typeof module==='object'&&module.exports)module.exports=a;else root.YetiLivelihoods=a;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TERMS=Object.freeze({
 fish:Object.freeze({label:'Catch a fish',energy:10,item:'fish',pay:35}),
 craft:Object.freeze({label:'Make a cedar ornament',energy:15,item:'craft',pay:50}),
 cafe:Object.freeze({label:'Café shift',energy:15,pay:45}),
 rest:Object.freeze({label:'Rest by the fireplace',gain:8,mood:2,price:0}),
 meal:Object.freeze({label:'Warm café meal',gain:12,mood:3,price:15})
});
const kinds=['fish','craft','cafe','recovery'];
const empty=()=>({version:1,days:{},stock:{fish:null,craft:null},receipts:[]});
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
function read(s){
 const v=s?.livelihoods;
 if(v===undefined)return empty();
 if(!plain(v)||v.version!==1||!plain(v.days)||!plain(v.stock)||!Array.isArray(v.receipts)||v.receipts.length>90)return null;
 for(const [d,marks] of Object.entries(v.days))if(!/^(?:[1-9]|[12][0-9]|30)$/.test(d)||!plain(marks)||Object.keys(marks).some(k=>!kinds.includes(k)||marks[k]!==true))return null;
 for(const k of ['fish','craft'])if(v.stock[k]!==null&&(!Number.isInteger(v.stock[k])||v.stock[k]<1||v.stock[k]>30||!v.days[v.stock[k]]?.[k]))return null;
 if(v.receipts.some(r=>!plain(r)||!['fish','craft','cafe'].includes(r.kind)||!Number.isInteger(r.day)||r.day<1||r.day>30||!Number.isInteger(r.origin)||r.origin<1||r.origin>r.day||r.id!=='side:'+r.kind+':'+r.origin||r.cents!==TERMS[r.kind].pay||!v.days[r.origin]?.[r.kind]))return null;
 if(new Set(v.receipts.map(r=>r.id)).size!==v.receipts.length)return null;
 for(const k of ['fish','craft'])if(v.stock[k]!=null&&v.receipts.some(r=>r.id==='side:'+k+':'+v.stock[k]))return null;
 return JSON.parse(JSON.stringify(v));
}
function reason(s,action){
 const l=read(s),d=s?.day;if(!l)return 'Side activity history needs review.';
 if(!Number.isInteger(d)||d<1||d>30||s.over||s.pendingNextDay||s.finalPending||s.sleepingDay===d||s.settlements?.[d])return 'Finish the nightly report first.';
 if(!Number.isInteger(s.energy)||s.energy<0||s.energy>100||!Number.isFinite(s.wallet)||!plain(s.stats)||!Number.isFinite(s.stats.earned))return 'Save needs review.';
 const m=l.days[d]||{};
 if(action==='sell-fish'||action==='sell-craft'){const k=action.slice(5);return l.stock[k]==null?'Nothing to sell.':null;}
 const t=TERMS[action];if(!t)return 'Unavailable.';
 if(t.gain){if(m.recovery)return 'Recovery used today. Sleep at home for a fresh day.';if(s.energy===100)return 'Energy is already full.';if(Math.round(s.wallet*100)<t.price&&t.price>0)return 'Not enough Cash.';return null;}
 if(m[action])return 'Done today. Come back tomorrow.';
 if(t.item&&l.stock[t.item]!=null)return 'Sell your existing item at the Market first.';
 if(s.energy<t.energy)return 'Need '+t.energy+'% energy.';
 return null;
}
function transact(s,action){
 const why=reason(s,action);if(why)return {ok:false,reason:why};
 const n=JSON.parse(JSON.stringify(s)),l=read(s),d=n.day,m=l.days[d]||(l.days[d]={});let cash=0,energy=0,mood=0,receipt=null;
 function pay(k,origin){
   const id='side:'+k+':'+origin;if(l.receipts.some(r=>r.id===id))throw Error('duplicate');
   cash=TERMS[k].pay;receipt={id,kind:k,day:d,origin,cents:cash};l.receipts.push(receipt);
 }
 if(action.startsWith('sell-')){const k=action.slice(5);pay(k,l.stock[k]);l.stock[k]=null;}
 else{
   const t=TERMS[action];
   if(t.gain){m.recovery=true;energy=Math.min(t.gain,100-n.energy);mood=t.mood;cash=-t.price;
    n.moodlets=(n.moodlets||[]).filter(x=>x.name!=='Cozy break');n.moodlets.push({name:'Cozy break',delta:mood,untilDay:d+1});
   }else{m[action]=true;energy=-t.energy;if(t.item)l.stock[t.item]=d;else pay(action,d);}
 }
 n.energy+=energy;n.wallet=Math.round(n.wallet*100+cash)/100;if(cash>0)n.stats.earned=Math.round(n.stats.earned*100+cash)/100;n.livelihoods=l;
 return {ok:true,state:n,cash,energy,mood,receipt};
}
return {TERMS,read,reason,transact};
});
