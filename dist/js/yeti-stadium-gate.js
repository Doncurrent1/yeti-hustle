/* Local stadium gate controller and contextual entrance panel.
 * Shared index owns navigation, actual rooms, and visuals; this module owns
 * explicit confirmation/verified save/state assignment and receipt display. */
(function(root,factory){
 if(typeof module==="object"&&module.exports)module.exports=factory(require("./yeti-stadium-admission"));
 else root.YetiStadiumGate=factory(root.YetiStadiumAdmission);
})(typeof globalThis!=="undefined"?globalThis:this,function(A){
 "use strict";
 function money(c){return (c/100).toFixed(2)+" Cash";}
 function message(reason){
  return ({disabled:"Stadium admission is not available yet.",
   "insufficient-cash":"Not enough Cash for admission. Visiting the entrance is free.",
   "cash-changed-review-invoice":"Your Cash changed. Review the updated invoice before confirming.",
   "stale-invoice":"This invoice is no longer current. Please review again.",
   "state-changed":"Your visit state changed. Please review again.",
   "invalid-admission-record":"The ticket record could not be verified. No Cash was charged.",
   "settlement-pending":"Finish your daily settlement before entering the stadium.",
   "save-failed":"Ticket not purchased. No Cash charged. Retry when your save is available.",
   "entry-interrupted":"This visit is already paid. Resume it at the stadium entrance.",
   "no-active-admission":"No paid visit yet. Review the admission invoice.",
   "not-at-gate":"Walk to the stadium entrance to review and confirm admission. No Cash was charged.",
   "stale-admission":"This visit has already changed. Review your current paid ticket."})[reason]||"Admission could not be completed. No extra Cash was charged.";
 }
 function create(opts){
  if(!A||!opts||typeof opts.getState!=="function"||typeof opts.setState!=="function"||typeof opts.persist!=="function")
   throw new TypeError("Stadium gate requires state and verified save callbacks");
  var config=opts.config||A.DEFAULT_CONFIG,busy=false;
  function model(){var s=opts.getState();return {access:A.access(s,config),quote:A.quote(s,config)};}
  function canEnter(){
   try{return typeof opts.canEnter!=="function"||opts.canEnter()===true;}
   catch(_){return false;}
  }
  function committed(s,t){
   var result=A.commit(s,t,opts.persist);
   if(result.ok&&result.changed)opts.setState(result.state);
   if(result.saveStatus&&typeof opts.presentSaveStatus==="function")opts.presentSaveStatus(result.saveStatus);
   if(result.ok&&result.changed&&typeof opts.onCommitted==="function")opts.onCommitted(result);
   return result;
  }
  function enterPaid(result){
   var a=A.access(opts.getState(),config);
   if(!a.admitted)return {ok:false,reason:a.reason,entered:false};
   if(typeof opts.checkBroke==="function"&&opts.checkBroke())
    return Object.assign({},result,{entered:false,reason:"existing-bankruptcy"});
   if(!canEnter()||typeof opts.onEnter!=="function")
    return Object.assign({},result,{ok:false,entered:false,reason:"entry-interrupted",receipt:a.receipt});
   try{
    if(opts.onEnter(a.receipt)===false)
     return Object.assign({},result,{ok:false,entered:false,reason:"entry-interrupted",receipt:a.receipt});
    return Object.assign({},result,{ok:true,entered:true,receipt:a.receipt});
   }catch(_){
    // The durable ticket remains paid after a failed scene/transition.
    return Object.assign({},result,{ok:false,entered:false,reason:"entry-interrupted",receipt:a.receipt});
   }
  }
  function buy(invoice){
   if(busy)return {ok:false,reason:"state-changed",entered:false};
   if(!canEnter())return {ok:false,reason:"not-at-gate",entered:false};
   busy=true;
   try{
    var s=opts.getState(),t=A.confirm(s,invoice,config),result=committed(s,t);
    return result.ok?enterPaid(result):result;
   }finally{busy=false;}
  }
  function resume(){
   if(busy)return {ok:false,reason:"state-changed",entered:false};
   if(!canEnter())return {ok:false,reason:"not-at-gate",entered:false};
   var a=A.access(opts.getState(),config);
   if(!a.admitted)return {ok:false,reason:a.ok?"no-active-admission":a.reason,entered:false};
   busy=true;try{return enterPaid({ok:true,changed:false,reason:"already-paid",receipt:a.receipt});}
   finally{busy=false;}
  }
  function leave(expectedId){
   if(busy)return {ok:false,reason:"state-changed"};
   busy=true;
   try{
    var s=opts.getState(),a=A.access(s,config);
    if(!a.admitted){
     // Expired/absent pass never traps a person inside an already open view.
     var noTicket={ok:true,changed:false,reason:"no-active-admission",ticketRemainsPaid:false};
     if(typeof opts.onLeave==="function")opts.onLeave(noTicket);
     return noTicket;
    }
    if(expectedId!==a.receipt.id)return {ok:false,reason:"stale-admission"};
    var result=committed(s,A.exit(s,expectedId,config));
    result=Object.assign({},result,{ticketRemainsPaid:!result.ok});
    // Failed durability never traps the player; paid access remains active,
    // so a later resumption is free rather than silently buying another visit.
    if(typeof opts.onLeave==="function")opts.onLeave(result);
    return result;
   }finally{busy=false;}
  }
  function renderEntrance(body,error){
   if(!body||!body.ownerDocument)throw new TypeError("Entrance panel body required");
   var doc=body.ownerDocument,m=model(),q=m.quote;
   body.replaceChildren();
   function put(tag,text,cls){
    var n=doc.createElement(tag);n.textContent=text;if(cls)n.className=cls;body.appendChild(n);return n;
   }
   put("h2","Yeti Stadium");
   var status=put("p",error||"","note");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
   function button(label,disabled,fn){
    var b=put("button",label,"bigBtn");b.type="button";b.disabled=!!disabled;
    b.addEventListener("click",function(){
     if(b.disabled||!body.isConnected||b.isConnected===false)return;b.disabled=true;
     var result=fn();
     if(!result.ok&&body.isConnected)renderEntrance(body,message(result.reason));
    });
    return b;
   }
   if(m.access.admitted&&q.kind==="resume"){
    put("p",q.receipt.label+" · "+q.receipt.paidText,"lede");
    put("p",q.receipt.reentryText,"note");
    put("p",q.notice+" "+q.reminder,"note");
    button("Resume paid visit · Free",false,resume);
   }else{
    var invoice=q.kind==="purchase"?q:q.invoice;
    if(invoice){
     put("p","Admission: "+invoice.priceText,"lede");
     put("p","Current Cash: "+money(invoice.walletBeforeCents)+(q.ok?" · Remaining: "+invoice.remainingText:""),"note");
     put("p",invoice.description,"note");
     put("p",invoice.notice+" "+invoice.reminder,"note");
     if(!q.ok&&!error)status.textContent=message(q.reason);
     button("Confirm admission · "+invoice.priceText,!q.ok,function(){return buy(invoice);});
    }else{
     put("p","Admission is unavailable in this state.","lede");
     if(!error)status.textContent=message(q.reason);
    }
   }
   return m;
  }
  return {model:model,buy:buy,resume:resume,leave:leave,renderEntrance:renderEntrance};
 }
 return Object.freeze({create:create,message:message});
});
