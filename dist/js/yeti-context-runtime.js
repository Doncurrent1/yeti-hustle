/* Thin integration adapter for the approved living-world systems. The caller
 * injects the existing walk, seat, modal, panel and character callbacks.
 * This is intentionally not a second economy, route engine, UI or save state. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.YetiContextRuntime=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
  'use strict';
  const C=root.YetiContextDialogue||(typeof require==='function'&&require('./yeti-context-dialogue.js'));
  const W=root.YetiWorldInteractions||(typeof require==='function'&&require('./yeti-world-interactions.js'));
  function create(o){
    if(!C||!W||!o)throw Error('Context modules and game callbacks required.');
    let pose=null,poseTTL=0,poseFresh=false,applied=false,promptTimer=0,nearKey='',nearBtn=null,nearAction=null,visitRevision=0;
    const dialogue=C.create({
      card:o.card,scrim:o.scrim,open:ctx=>o.openModal(ctx),
      close:()=>{o.closeModal();if(pose==='read'){pose=null;poseTTL=0;}},
      isAvailable:ctx=>{if(o.unavailable()||o.getRoom()!==ctx.roomRef)return false;if(ctx.section&&Array.isArray(ctx.approach)){const p=o.getLocal();return !!p&&Math.hypot(p.x-ctx.approach[0],p.z-ctx.approach[1])<=1.15;}return true;},
      openService:(service,ctx)=>{if(o.getRoom()===ctx.roomRef&&!o.unavailable())o.openService(service.room,service.section);},
      playPose:(ctx,kind)=>setPose(kind,kind==='read'?Infinity:1.5)
    });
    const props=W.create({
      getRoom:o.getRoom,getTier:o.getTier,getPosition:o.getLocal,isFree:o.isFree,walk:o.walk,
      blocked:o.blocked,toast:o.toast,act:propAction
    });
    function setPose(kind,seconds){pose=kind;poseTTL=seconds;poseFresh=true;}
    function makeContext(person,section){
      const r=o.getRoom();
      return {roomRef:r,room:r?.userData.id||'outdoor',floor:r?.userData.floor||1,
        role:person?.role||'guest',section:section||person?.section||null,actorIndex:person?.actorIndex,weather:o.weather?.(),day:o.day?.(),phase:o.phase?.(),approach:person?.approach};
    }
    function speak(person){
      const ctx=makeContext(person);
      if(o.blocked())return false;
      if(person.section==='gigs'&&!o.getRoom())return false; // existing board entry remains authoritative
      if(person.section){
        const room=o.getRoom(),approach=person.approach;
        if(person.busy&&Array.isArray(person.queue)){o.walk(person.queue[0],person.queue[1],()=>{if(o.getRoom()===room)o.toast('Wait here for the attendant, or try another counter.');});return true;}
        if(!room||!Array.isArray(approach)||!C.serviceFor(ctx))return false;
        const rev=++visitRevision;
        o.walk(approach[0],approach[1],()=>{
          const p=o.getLocal();
          if(rev!==visitRevision||o.getRoom()!==room||o.blocked()||!p)return;
          if(Math.hypot(p.x-approach[0],p.z-approach[1])>.8){o.toast('Approach the counter again.');return;}
          o.face(person.world);dialogue.show(ctx);
        });
        return true;
      }
      if(!o.greet(person)){o.toast('Walk closer to greet.');return true;}
      o.stopMovement();o.face(person.world);dialogue.show(ctx);return true;
    }
    function propAction(t,room,approach){
      const [x,z]=t.box;
      o.face([room.position.x+x*(room.userData.sx||1),room.position.z+z*(room.userData.sz||1)]);
      if(t.action==='stairsUp'||t.action==='stairsDown'){o.changeFloor(t.action==='stairsUp'?2:1);return;}
      if(t.action==='cafe'){dialogue.show(makeContext({role:'cafe'},'crew'));return;}
      if(t.action==='read'){const [title,body]=W.bookFor(o.day?.());dialogue.showNote(makeContext(null),{title,body,label:'Close book'});return;}
      if(t.action==='warm'){setPose('warm',3.5);o.toast('A cozy moment by the fire.');return;}
      if(t.action==='plant'){setPose('plant',2.5);o.toast('A little green in the snow-covered valley.');}
    }
    // Existing NPC pool exposes actual rendered group names/role. Use nearby
    // visible social actors only; section staff use the explicit counter approach.
    function neighbour(){
      const p=o.getWorld?.();if(!p)return null;
      let best=null,dist=1.55;
      for(const g of o.actorGroups?.()||[]){
        if(!g.visible||g.userData.npc?.section)continue;
        const m=/^LivingWorld NPC (\d+)$/.exec(g.name||'');
        if(!m)continue;
        const d=Math.hypot(g.position.x-p.x,g.position.z-p.z);
        if(d>=dist)continue;
        dist=d;best={role:g.userData.npc?.role||'guest',actorIndex:Number(m[1]),world:[g.position.x,g.position.z]};
      }
      return best;
    }
    function counter(){
      const r=o.getRoom(),p=o.getLocal();if(!r||!p)return null;
      const {id,floor}=r.userData;
      const services=o.serviceCounters?.()||[];
      if((id==='bank'||id==='market')&&services.length){
        const best=services.filter(c=>Math.hypot(p.x-c.approach[0],p.z-c.approach[1])<=1.2||c.busy&&Math.hypot(p.x-c.queue[0],p.z-c.queue[1])<=.85).sort((a,b)=>Math.hypot(p.x-a.approach[0],p.z-a.approach[1])-Math.hypot(p.x-b.approach[0],p.z-b.approach[1]))[0];
        if(best){const ctx=makeContext(best);return {key:'counter:'+best.actorIndex+':'+best.busy,label:best.busy?'Join line':'Talk to '+(id==='bank'?'attendant':'merchant'),context:best.busy?null:ctx,fn:()=>speak(best)};}
        return null;
      }
      const list=id==='bank'?[['bank','banker',[0,-.15]]]:id==='market'?[['market','merchant',[0,-.15]]]:id==='hangout'&&floor===1?[['shop','merchant',[-2,0]]]:[];
      const v=list.find(q=>Math.hypot(p.x-q[2][0],p.z-q[2][1])<=1.1);
      if(!v)return null;
      const section=v[0],role=v[1],approach=v[2];
      const ctx=makeContext({role,approach},section),speaker=C.model(ctx).speaker;
      return {key:'counter:'+section,label:speaker+': Talk',context:ctx,fn:()=>dialogue.show(ctx)};
    }
    function nearby(){
      if(o.blocked())return null;
      const v=props.near();
      if(v){const t=v.target;return {key:'prop:'+t.id,label:t.label,fn:()=>props.start(t.id),context:t.action==='cafe'?makeContext({role:'cafe'},'crew'):null};}
      const c=counter();if(c)return c;
      const station=o.stationNear?.();if(station)return station;
      const npc=neighbour();if(npc)return {key:'npc:'+npc.actorIndex,label:'Greet '+C.model(makeContext(npc)).speaker.toLowerCase(),fn:()=>speak(npc)};
      return null;
    }
    function updatePrompt(dt){
      promptTimer+=dt;if(promptTimer<.18)return;
      promptTimer=0;const n=o.traveling?.()?null:nearby(),dock=o.dock;
      nearAction=n;
      // Reuses existing room dock; no persistent button when outside or blocked.
      if(!n||dock.hidden||!o.getRoom()){
        if(nearBtn?.isConnected)nearBtn.remove();nearBtn=null;nearKey='';return;
      }
      if(!nearBtn?.isConnected){
        nearBtn=dock.ownerDocument.createElement('button');nearBtn.type='button';nearBtn.className='contextNear';dock.appendChild(nearBtn);
        nearBtn.onclick=()=>{const current=nearby();if(current)current.fn();};
      }
      if(n.key!==nearKey){
        nearKey=n.key;nearBtn.textContent=n.label;
        // Seller-initiated invitation is visible, bounded and non-blocking;
        // the player still chooses to open the conversation.
        if(n.context&&dialogue.offer(n.context))o.toast(C.model(n.context).speaker+': '+C.model(n.context).greeting,2800);
      }else if(nearBtn.textContent!==n.label)nearBtn.textContent=n.label;
      // One existing control, anchored above the actual avatar only if the
      // host confirms safe projected screen space. Otherwise dock fallback.
      nearBtn.classList.toggle('worldPrompt',!!o.promptAnchor);
      const anchor=o.promptAnchor?.(nearBtn);
      nearBtn.classList.toggle('worldPrompt',!!anchor);
      if(anchor){nearBtn.style.left=anchor.left+'px';nearBtn.style.top=anchor.top+'px';nearBtn.style.width=anchor.width+'px';}
      else {nearBtn.style.removeProperty('left');nearBtn.style.removeProperty('top');nearBtn.style.removeProperty('width');}
    }
    function interactNearby(){const n=nearby();if(!n)return false;n.fn();return true;}
    function propHit(hit){if(o.blocked())return false;const t=props.pick(hit);if(!t)return false;props.start(t.id);return true;}
    function beforePose(parts){if(applied){W.resetPose(parts);W.readingProp(o.THREE||root.THREE,parts,false);applied=false;}}
    function afterPose(parts,dt,t,reduced,moving,activity){
      if(activity||(moving&&!poseFresh)){pose=null;poseTTL=0;poseFresh=false;return;}
      // Fixed-step movement may report the final approach displacement in the
      // same frame as the arrival callback; keep the newly begun pose that frame.
      poseFresh=false;
      if(pose==='read'&&!dialogue.isOpen()){pose=null;poseTTL=0;}
      if(!pose)return;if(Number.isFinite(poseTTL))poseTTL-=dt;
      if(poseTTL<=0){pose=null;return;}
      applied=W.applyPose(parts,pose,t,reduced);if(applied){W.applyExpression(parts,pose);if(pose==='read')W.readingProp(o.THREE||root.THREE,parts,true);}
    }
    function cancel(){visitRevision++;props.cancel();nearKey='';pose=null;poseTTL=0;poseFresh=false;}
    return {speak,propHit,interactNearby,updatePrompt,beforePose,afterPose,cancel,handlePad:dialogue.handlePad,isOpen:dialogue.isOpen,close:dialogue.close,dialogue,props};
  }
  return {create};
});
