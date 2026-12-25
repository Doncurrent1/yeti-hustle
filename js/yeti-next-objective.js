/* Optional objective projection. Reads existing state, delegates only explicit
   user clicks to the established guide/map callbacks; no gameplay/save writes. */
(function(root,factory){const a=factory();if(typeof module==='object'&&module.exports)module.exports=a;else root.YetiNextObjective=a;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const KEY='yeti-next-objective-hidden-v1';
function objective(s={}){
 if(!s.playing||s.over||s.noWebGL&&s.room==='stadium')return null;
 const job=s.activeJob&&s.job&&!s.job.done?s.job:null,day=Number(s.day)||1;
 if(job){
  if(job.name==='Create a meme')return {title:s.room==='home'?'Use the Home computer':'Home · Use computer',detail:'Match a meme template and caption, then submit your accepted job.',action:'meme',cta:s.room==='home'?'Use computer':'Route to Home',location:'home',interaction:s.room==='home'?'computer':null};
  if(job.name==='Deliver ice parcels'){
   const n=Math.max(0,Math.min(2,Math.floor(Number(job.parcelStops)||0))),place=['Home porch','Bank steps','Hub entrance'][n];
   return {title:place+' · Parcel '+(n+1)+'/3',detail:'Your next delivery stop is '+place+'. Resume from the Gig Board so the existing delivery route counts the stop.',action:'job',cta:'Resume delivery at Gig Board',location:'gigs',interaction:null};
  }
  return {title:job.name||'Finish your active gig',detail:'Return to the Gig Board and complete your accepted job.',action:'job',cta:'Route to Gig Board',location:'gigs',interaction:null};
 }
 if(day===2&&!s.firstMessageRead&&s.guideStage==='phone')return {title:'Day 2 · Read your phone',detail:'Review the existing simulated message, then choose for yourself.',action:'phone',cta:'Open phone',location:null,interaction:null};
 if(day===1&&!s.firstPaid)return {title:'Gig Board · Choose a job',detail:'Visit the Gig Board. Acceptance and walking are free; you decide which job to take.',action:'gig',cta:'Route to Gig Board',location:'gigs',interaction:null};
 if(day===1&&s.firstPaid&&!s.firstDaySettled)return {title:s.room==='home'?'Home bed · Rest':'Home · Rest and settle',detail:'Sleep when ready. Nightly rent and food cost 0.40 Cash.',action:'rest',cta:s.room==='home'?'Approach bed':'Route to Home',location:'home',interaction:s.room==='home'?'sleep':null};
 return null;
}
function create({doc,host,journal,openMap,runAction,refresh}){
 if(!doc||!host||!journal)return null;
 const win=doc.defaultView,add=(tag,cls,parent,text)=>{const e=doc.createElement(tag);e.className=cls;if(text)e.textContent=text;parent.appendChild(e);return e;};
 const chip=add('aside','ynext-chip',host);chip.hidden=true;chip.setAttribute('aria-label','Optional next objective');
 const button=add('button','ynext-open',chip);button.type='button';button.setAttribute('aria-haspopup','dialog');
 add('span','ynext-kicker',button,'NEXT OBJECTIVE');const label=add('strong','ynext-title',button),hide=add('button','ynext-hide',chip,'×');hide.type='button';hide.setAttribute('aria-label','Hide next objective');
 const row=add('section','ynext-journal',journal);row.hidden=true;row.setAttribute('aria-label','Next objective');
 const head=add('div','ynext-journal-head',row);add('span','ynext-kicker',head,'NEXT OBJECTIVE');const toggle=add('button','ynext-toggle',head,'Hide chip');toggle.type='button';
 const rowTitle=add('strong','ynext-journal-title',row),detail=add('p','ynext-journal-detail',row),route=add('button','ynav-primary ynext-route',row);route.type='button';
 let current=null,currentRun='',hiddenRun='',allowed=false;
 try{hiddenRun=win.localStorage.getItem(KEY)||'';}catch(e){}
 function setHidden(value){if(value)hiddenRun=currentRun;else if(hiddenRun===currentRun)hiddenRun='';try{win.localStorage.setItem(KEY,hiddenRun);}catch(e){}refresh?.();}
 function setText(e,text){if(e.textContent!==text)e.textContent=text;}
 function visible(e){return !!e&&!e.hidden&&e.getClientRects().length>0&&win.getComputedStyle(e).visibility!=='hidden'&&win.getComputedStyle(e).display!=='none';}
 function update(raw,{coachActive=false,blocked=false,pane=false,globalHidden=false}={}){
   currentRun=String(raw.runId||'');current=objective(raw);
   allowed=!!current&&!coachActive&&!globalHidden;
   const hidden=!!currentRun&&hiddenRun===currentRun;
   // No second coaching overlay. Journal remains discoverable even after the
   // user hides the chip, without silently resuming tutorial prompts.
   chip.hidden=!allowed||hidden||blocked||pane;
   row.hidden=!current||coachActive;
   if(!current)return;
   setText(label,current.title);button.setAttribute('aria-label','Next objective: '+current.title+'. Open map and route options.');
   setText(rowTitle,current.title);setText(detail,current.detail);setText(route,current.cta);setText(toggle,hidden?'Show chip':'Hide chip');
   toggle.hidden=globalHidden;toggle.setAttribute('aria-pressed',String(!hidden));
   if(!chip.hidden){const floor=Math.min(win.innerHeight-9,...['yetiJoystick','navRow','placesBtn','endDayBtn','homeDock'].map(id=>doc.getElementById(id)).filter(visible).map(e=>e.getBoundingClientRect().top));
     const val=Math.max(9,Math.round(win.innerHeight-floor+8))+'px';const top=doc.getElementById('hud')?.getBoundingClientRect().bottom||8;chip.style.setProperty('--ynext-top',Math.round(top+7)+'px');if(chip.style.getPropertyValue('--ynext-bottom')!==val)chip.style.setProperty('--ynext-bottom',val);
   }
 }
 for(const key of ['pointerdown','pointerup','click','dblclick','wheel'])chip.addEventListener(key,e=>e.stopPropagation());
 button.onclick=()=>{if(current&&!chip.hidden)openMap?.();};
 hide.onclick=()=>{if(current&&!chip.hidden){setHidden(true);doc.getElementById('yetiMiniMap')?.focus({preventScroll:true});}};
 toggle.onclick=()=>{if(current)setHidden(hiddenRun!==currentRun);};
 route.onclick=()=>{const action=current?.action;if(action&&!row.hidden)runAction?.(action);};
 return {update,hide:()=>{chip.hidden=true;},rect:()=>visible(chip)?chip.getBoundingClientRect():null,target:()=>!chip.hidden&&current?.location?{location:current.location,interaction:current.interaction||null}:null,mapTarget:()=>!row.hidden&&current?.location?current.location:null,destroy(){chip.remove();row.remove();}};
}
return {objective,create};
});
