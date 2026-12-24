/* Visual-only contextual action feedback. No economy, save, audio or camera mutation. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiInteractionFeedback=api;})(globalThis,function(){
'use strict';
const DURATION=1800;
function validReceipt(r){return !!r&&typeof r.id==='string'&&r.id.length>0&&r.id.length<=128&&Number.isFinite(r.pay)&&r.pay>0&&Number.isInteger(r.energyCost)&&r.energyCost>0&&r.energyCost<=100;}
function create({container,getContext,now=()=>performance.now()}){
 const doc=container.ownerDocument, win=doc.defaultView;let active=null,lastProject=-Infinity,run=null,seen=new Set(),timer=null;
 function clear(){if(timer!==null){win.clearTimeout(timer);timer=null;}active?.el.remove();active=null;}
 function make(rows,priority){if(active?.priority&&!priority)return false;clear();const el=doc.createElement('div');el.className='yetiActionFeedback';el.setAttribute('aria-hidden','true');el.dataset.kind=priority?'receipt':'note';
  for(const row of rows){const line=doc.createElement('span');line.textContent=row.text;line.className=row.kind||'note';if(row.color)line.style.color=row.color;el.append(line);}
  container.append(el);active={el,priority,at:now()};lastProject=-Infinity;update(true);timer=win.setTimeout(clear,DURATION);return true;}
 function note(text,color){if(typeof text!=='string'||!text.trim())return false;return make([{text:text.slice(0,100),color}],false);}
 function receipt(r,runId){if(!validReceipt(r)||typeof runId!=='string'||!runId)return false;if(run!==runId){seen.clear();run=runId;}if(seen.has(r.id))return false;seen.add(r.id);if(seen.size>128)seen.delete(seen.values().next().value);
  return make([{text:'+'+r.pay.toFixed(2)+' Cash',kind:'cash'},{text:'−'+r.energyCost+'% Energy',kind:'energy'}],true);}
 function shownRect(id){const e=doc.getElementById(id);if(!e||e.hidden||!e.getClientRects().length)return null;const style=win.getComputedStyle(e);if(style.visibility==='hidden'||style.display==='none')return null;const r=e.getBoundingClientRect();return r.width>0&&r.height>0?r:null;}
 function update(force=false){if(!active)return;const time=now();if(time-active.at>=DURATION){clear();return;}if(!force&&time-lastProject<50)return;lastProject=time;
  const c=getContext?.();if(!c?.THREE||!c.head||!c.camera||!c.canvas||c.disabled||!c.hero?.visible){active.el.hidden=true;return;}
  // Original Concept C head group sits below the crest. Project its real local
  // top point in current world space, including seated/raised-terrain transforms.
  const v=c.head.localToWorld(new c.THREE.Vector3(0,2.12,0));v.y+=.10;v.project(c.camera);
  if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||v.z<-1||v.z>1||Math.abs(v.x)>1.02||Math.abs(v.y)>1.02){active.el.hidden=true;return;}
  const canvas=c.canvas.getBoundingClientRect();if(!canvas.width||!canvas.height){active.el.hidden=true;return;}
  const width=win.innerWidth,height=win.innerHeight;
  let x=canvas.left+(v.x*.5+.5)*canvas.width,y=canvas.top+(-v.y*.5+.5)*canvas.height;
  const side=active.priority?82:72,top0=Math.max(8,canvas.top+8),bottom0=Math.min(height-8,canvas.bottom-8);
  const hud=shownRect('hud'),toast=doc.getElementById('toast')?.classList.contains('show')?shownRect('toast'):null;
  let top=Math.max(top0,hud?hud.bottom+8:0),bottom=bottom0;
  for(const id of ['bottomBar','homeDock']){const r=shownRect(id);if(r&&r.top>height*.50)bottom=Math.min(bottom,r.top-8);}
  if(doc.getElementById('modalScrim')?.classList.contains('open')){active.el.hidden=true;return;} // existing live status remains the fallback
  if(doc.getElementById('panelScrim')?.classList.contains('open')){const card=shownRect('panelCard');if(card&&x>card.left-side&&x<card.right+side)bottom=Math.min(bottom,card.top-8);}
  if(toast&&x>toast.left-side&&x<toast.right+side){
    // Mobile status toast sits at the bottom, so reserve space above it.
    // Desktop toasts at the top still reserve space below. Neither masks
    // the successful receipt while the accessible live status is visible.
    if(toast.top>height*.45)bottom=Math.min(bottom,toast.top-8);else top=Math.max(top,toast.bottom+8);
  }
  if(bottom-top<66||width<2*side){active.el.hidden=true;return;}
  x=Math.max(Math.max(8,canvas.left)+side,Math.min(Math.min(width,canvas.right)-side-8,x));
  y=Math.max(top+58,Math.min(bottom,y));
  active.el.hidden=false;active.el.dataset.reduced=c.reduced?'true':'false';active.el.style.left=x+'px';active.el.style.top=y+'px';
 }
 return {note,receipt,update,dispose:clear,snapshot:()=>active&&{kind:active.priority?'receipt':'note',text:active.el.textContent,hidden:active.el.hidden,left:active.el.style.left,top:active.el.style.top}};
}
return {create,validReceipt,DURATION};
});
