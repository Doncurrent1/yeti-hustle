/* Small, transient activity inputs: no save, reward, or economy API. */
(function(root,factory){const a=factory();if(typeof module==='object'&&module.exports)module.exports=a;else root.YetiSideSkill=a;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const MENU=Object.freeze(['Warm cocoa','Herbal tea','Espresso']);
function recipe(day,slot,visit){
 const d=Number.isInteger(day)&&day>=1&&day<=30?day:1,s=Number.isInteger(slot)&&slot>=0?slot:0,v=Number.isInteger(visit)&&visit>=0?visit:0;
 return MENU[(d+s+v)%MENU.length];
}
function order(day,customer){
 const live=!!customer&&typeof customer==='object'&&typeof customer.token==='string'&&customer.token.length>0&&Number.isInteger(customer.slot)&&customer.slot>=0&&Number.isInteger(customer.visit)&&customer.visit>=0;
 return {customer:live?customer:null,request:recipe(day,live?customer.slot:0,live?customer.visit:0),choice:null,prepared:false};
}
function choose(o,item){
 if(!o||o.prepared||!MENU.includes(item))return false;o.choice=item;return o.choice===o.request;
}
function prepare(o){
 if(!o||o.prepared||!MENU.includes(o.request)||o.choice!==o.request)return false;
 o.prepared=true;return true;
}
function ready(o){return !!o&&o.prepared===true&&MENU.includes(o.request)&&o.choice===o.request;}
// Optional fishing cue: sweep in both directions; no stake, bonus or penalty.
function timingAt(seconds){const t=Number.isFinite(seconds)?Math.max(0,seconds):0,p=(t%2.4)/1.2;return p<=1?p:2-p;}
function timingHit(position){return Number.isFinite(position)&&position>=.37&&position<=.63;}
return {MENU,recipe,order,choose,prepare,ready,timingAt,timingHit};
});
