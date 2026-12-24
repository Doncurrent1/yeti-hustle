/* Original Nori resident poses: visual-only, actual coach transitions, no geometry,
   physics, save, currency, navigation or audio changes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiMentorPoses=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const DURATION={wave:1.55,nod:.72,point:1.65},clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
 // No nod from a tap/skip/replay alone. Real core events must corroborate their
 // stage transitions; help/venue panel transitions are already actual observations.
 function completed(previous,next,proof={}){
  if(previous==='move'&&next==='accept')return proof.moved===true;
  if(previous==='accept'&&next==='earn')return !!proof.activeJob;
  if(previous==='earn'&&next==='rest')return !!proof.firstPaid;
  if(['rest','wake'].includes(previous)&&next==='phone')return !!proof.settled;
  if(previous==='phone'&&next==='phase')return !!proof.messageRead;
  return ['phase>bill','bill>mood','mood>bank','bank>market','market>complete'].includes(previous+'>'+next)&&proof.observation===true;
 }
 function create({THREE:T,group,parts}){
  if(!T||!group||!parts?.head||!parts?.torso||!parts?.armL||!parts?.armR)throw Error('Mentor poses require existing Nori rig');
  const names=['armL','armR','head','torso'],rest=Object.fromEntries(names.map(n=>[n,{rotation:parts[n].rotation.clone(),quaternion:parts[n].quaternion.clone()}]));
  const down=new T.Vector3(0,-1,0),direction=new T.Vector3(),desired=new T.Quaternion();
  let run='',lastStage='',seen=false,active=false,reduced=false,clip='idle',elapsed=0,idleTime=0,nextPoint=false,target=null,lastPlayer=null,movedDistance=0;
  function restore(){for(const n of names)parts[n].rotation.copy(rest[n].rotation);}
  function begin(name){clip=name;elapsed=0;}
  function hide(){if(!active)return;
   // Entry reveal may hide the coach before the first rendered wave. Do not consume
   // the greeting until its visible lift has actually played.
   if(clip==='wave'&&elapsed<.24)seen=false;active=false;nextPoint=false;begin('idle');restore();lastPlayer=null;}
  function observe(state={}){
   const nextRun=String(state.runId||'');if(nextRun!==run){run=nextRun;lastStage='';seen=false;active=false;target=null;lastPlayer=null;movedDistance=0;idleTime=0;nextPoint=false;begin('idle');restore();}
   if(!state.visible){hide();return;}
   active=true;reduced=!!state.reducedMotion;const stage=String(state.stage||'');target=state.target&&Number.isFinite(state.target.x)&&Number.isFinite(state.target.z)?{x:state.target.x,z:state.target.z}:null;
   // This corroborates the actual existing coach's movement milestone, not a new
   // progression system. Only close-by, same-run sampled positions; abrupt jumps excluded.
   if(stage==='move'||lastStage==='move'){
    const p=state.player;if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z)){
     if(lastPlayer){const delta=Math.hypot(p.x-lastPlayer.x,p.z-lastPlayer.z);if(delta<=2.5)movedDistance+=delta;}
     lastPlayer={x:p.x,z:p.z};
    }
   }
   if(stage==='move'&&lastStage&&lastStage!=='move'){movedDistance=0;lastPlayer=null;}
   if(reduced){seen=true;lastStage=stage;nextPoint=false;begin('idle');restore();return;}
   const pointing=!!target&&['move','accept'].includes(stage);
   if(!seen){seen=true;begin('wave');nextPoint=pointing;}
   else if(stage&&lastStage&&stage!==lastStage&&completed(lastStage,stage,{...state.proof,moved:movedDistance>=.85})){
    begin('nod');nextPoint=pointing;
   }
   else if(stage!==lastStage&&clip==='point'&&!pointing){begin('idle');nextPoint=false;}
   lastStage=stage;
  }
  function update(dt,reduceMotion=false){
   if(!active)return false;
   if(reduceMotion||reduced){if(clip!=='idle'||!reduced){begin('idle');nextPoint=false;restore();}reduced=true;return false;}
   const delta=clamp(Number.isFinite(dt)?dt:0,0,.08);elapsed+=delta;idleTime+=delta;
   if(clip!=='idle'&&elapsed>=DURATION[clip]){if(nextPoint&&target){nextPoint=false;begin('point');}else{nextPoint=false;begin('idle');}}
   restore();
   const sway=Math.sin(idleTime*1.65)*.016;
   parts.torso.rotation.z=rest.torso.rotation.z+sway;parts.torso.rotation.x=rest.torso.rotation.x+Math.sin(idleTime*1.25)*.012;
   parts.head.rotation.z=rest.head.rotation.z+.045+Math.sin(idleTime*1.35)*.025;
   if(clip==='wave'){
    const w=smooth(Math.min(elapsed/.24,(DURATION.wave-elapsed)/.28));
    parts.armR.rotation.z=rest.armR.rotation.z+w*(1.52+.22*Math.sin(elapsed*13));
    parts.armR.rotation.x=rest.armR.rotation.x-w*(.26+.08*Math.cos(elapsed*13));
    parts.head.rotation.z+=w*.035;
   }else if(clip==='nod'){
    const envelope=Math.sin(Math.PI*clamp(elapsed/DURATION.nod,0,1));
    parts.head.rotation.x=rest.head.rotation.x+.25*envelope;
   }else if(clip==='point'&&target){
    const w=smooth(Math.min(elapsed/.24,(DURATION.point-elapsed)/.28));
    // Inverse body yaw converts real destination approach into rig-local space.
    const dx=target.x-group.position.x,dz=target.z-group.position.z,yaw=group.rotation.y;
    const localX=Math.cos(yaw)*dx-Math.sin(yaw)*dz,localZ=Math.sin(yaw)*dx+Math.cos(yaw)*dz;
    const name=localX>=0?'armR':'armL',arm=parts[name];if(Math.hypot(localX,localZ)>.01){
     direction.set(localX/Math.hypot(localX,localZ),.045,localZ/Math.hypot(localX,localZ)).normalize();
     desired.setFromUnitVectors(down,direction);arm.quaternion.copy(rest[name].quaternion).slerp(desired,w);
    }
   }
   return true;
  }
  return {observe,update,hide,snapshot:()=>({active,stage:lastStage,clip,elapsed,seen,reduced,target:target&&{...target},movedDistance})};
 }
 return {create,completed};
});
