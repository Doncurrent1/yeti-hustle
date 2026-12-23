/* Approved gym visual pose controller. Actual temporary elbow articulation on
   Concept C original paw/fur meshes; no energy, economy, or gameplay mutation. */
(function(root){'use strict';
function create({THREE:T,parts,kind='strength'}){
 if(!T||!parts?.armL||!parts?.armR)throw Error('Gym poses require actual Yeti rig');
 const arms=[parts.armL,parts.armR],bones=[...arms,parts.legL,parts.legR,parts.torso,parts.head].filter(Boolean),rest=bones.map(v=>({v,r:v.rotation.clone(),p:v.position.clone(),s:v.scale.clone()}));
 let disposed=false,rigs=[],owned=new Set(),materials=new Set(),props=[];
 const mesh=(g,geo,col,x,y,z,rx=0,ry=0,rz=0)=>{let material=new T.MeshStandardMaterial({color:col,flatShading:true,roughness:.72});let m=new T.Mesh(geo,material);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=false;g.add(m);owned.add(geo);materials.add(material);return m;};
 function articulated(arm,side,withWeights){
   const original=arm.children.slice(),records=original.map(v=>({v,p:v.position.clone(),r:v.rotation.clone(),s:v.scale.clone(),visible:v.visible}));
   const joint=new T.Group();joint.name='Gym elbow';joint.position.set(0,-.46,0);arm.add(joint);
   // Main original faceted furry upper arm is shortened only during curls. Its
   // matching lower segment is generated using its own geometry and material.
   const main=original.find(v=>v.isMesh&&Math.abs(v.position.y+.35)<.08&&v.scale.y>.5);
   if(main){const lower=new T.Mesh(main.geometry.clone(),main.material);owned.add(lower.geometry);lower.name='Gym forearm';lower.scale.copy(main.scale);lower.scale.y=.43;lower.scale.x*=.88;lower.scale.z*=.94;lower.position.set(0,-.29,0);lower.castShadow=main.castShadow;lower.receiveShadow=main.receiveShadow;joint.add(lower);main.position.y=-.13;main.scale.y=.57;}
   const paws=[];for(const rec of records){const v=rec.v;if(!v.isMesh||v===main)continue;let isPaw=v.position.y<-.84,distal=isPaw;
     if(!distal&&v.geometry){v.geometry.computeBoundingBox();const b=v.geometry.boundingBox;if(b){let center=b.getCenter(new T.Vector3());center.multiply(v.scale).add(v.position);distal=center.y<-.40;}}
     if(distal){arm.remove(v);joint.add(v);v.position.y+=.46;if(isPaw)paws.push(v);}
   }
   // The shaft centre is embedded in the original blue palm, between main paw
   // and visible thumb. Raised hexagonal plates protrude on both sides of the grip.
   const hand=new T.Group();hand.name='Gym actual palm grip';hand.position.set(0,-.56,.20);joint.add(hand);
   if(withWeights){const dumbbell=new T.Group();dumbbell.name=side<0?'Left held dumbbell':'Right held dumbbell';hand.add(dumbbell);props.push(dumbbell);
   // Shaft spans entire palm; plates are only .14 world units in diameter and
   // never float apart from the grip or substitute for visible original hands.
   mesh(dumbbell,new T.CylinderGeometry(.057,.057,.96,8),0xaab2b9,0,0,0,0,0,Math.PI/2);
   [-1,1].forEach(s=>{mesh(dumbbell,new T.CylinderGeometry(.26,.26,.14,6),0x424852,s*.46,0,0,0,0,Math.PI/2);mesh(dumbbell,new T.CylinderGeometry(.213,.213,.085,6),0x202830,s*.555,0,0,0,0,Math.PI/2);mesh(dumbbell,new T.CylinderGeometry(.093,.093,.035,8),0x87909b,s*.615,0,0,0,0,Math.PI/2);});}
   return {arm,joint,hand,paws,records,main};
 }
 rigs=arms.map((a,i)=>articulated(a,i===0?-1:1,kind==='strength'));
 const bottle=new T.Group();bottle.name='Recovery bottle held in actual right palm';bottle.visible=false;bottle.position.set(0,.03,.04);rigs[1].hand.add(bottle);mesh(bottle,new T.CylinderGeometry(.13,.145,.43,8),0x8257aa,0,.17,0);mesh(bottle,new T.CylinderGeometry(.088,.11,.105,8),0xece4fa,0,.437,0);mesh(bottle,new T.CylinderGeometry(.134,.134,.095,8),0xf1e8fc,0,.16,0);
 function stance(t,reduced){let sway=reduced?0:Math.sin(t*2.2)*.018;
   if(parts.torso){parts.torso.rotation.x=-.035;parts.torso.rotation.z=sway;parts.torso.scale.y=1;}
   if(parts.head){parts.head.rotation.x=.06;parts.head.rotation.z=-sway*.7;}
   if(parts.legL){parts.legL.rotation.x=-.08;parts.legL.rotation.z=-.08;}
   if(parts.legR){parts.legR.rotation.x=-.08;parts.legR.rotation.z=.08;}
 }
 function poseStrength(t,reduced){if(disposed)return;stance(t,reduced);rigs.forEach((r,i)=>{let v=reduced?.67:(.5-.5*Math.cos((t+i*.17)*Math.PI*1.43));r.arm.rotation.x=-.14-v*.18;r.arm.rotation.z=i===0?-.19:.19;r.joint.rotation.x=-.12-v*1.78;r.joint.rotation.y=0;r.joint.rotation.z=0;});}
 function poseTreadmill(t,reduced){if(disposed)return 0;let s=reduced?0:Math.sin(t*Math.PI*3.7),a=s*.69;
   parts.armL.rotation.set(-.22+a,0,-.21);parts.armR.rotation.set(-.22-a,0,.21);rigs.forEach((r,i)=>{r.joint.rotation.x=-.58-(i===0?Math.max(0,-s):Math.max(0,s))*.22;});if(parts.legL)parts.legL.rotation.set(-a*.92,0,-.035);if(parts.legR)parts.legR.rotation.set(a*.92,0,.035);
   if(parts.torso){parts.torso.rotation.x=.12;parts.torso.rotation.z=reduced?0:s*.035;parts.torso.scale.y=1;}if(parts.head){parts.head.rotation.x=-.095;parts.head.rotation.z=0;}return reduced?0:Math.abs(s)*.027;
 }
 function poseRecovery(t,reduced){if(disposed)return;let ease=Math.min(1,Math.max(0,t/.65));stance(t,reduced);arms.forEach((arm,i)=>{arm.rotation.x=-.22*(1-ease)-.04;arm.rotation.z=i===0?-.25:.25;});rigs.forEach(r=>r.joint.rotation.x=-.30*(1-ease)-.07);if(parts.torso)parts.torso.rotation.x=.09*(1-ease);if(parts.head)parts.head.rotation.x=.13*(1-ease);
   // Lower weights visibly before switching to the recovery sip; original palm
   // remains the attachment. Reduced motion uses a static relaxed held-bottle pose.
   var drink=t>.42;if(drink){props.forEach(g=>g.visible=false);bottle.visible=true;var f=reduced?1:Math.min(1,(t-.42)/.30);arms[1].rotation.x=-.24-.48*f;rigs[1].joint.rotation.x=-.20-1.54*f;bottle.rotation.x=.32*f;if(parts.head)parts.head.rotation.x=-.10*f;}else{props.forEach(g=>g.visible=true);bottle.visible=false;}
 }
 function dispose(){if(disposed)return;disposed=true;for(const r of rigs){for(const rec of r.records){r.arm.add(rec.v);rec.v.position.copy(rec.p);rec.v.rotation.copy(rec.r);rec.v.scale.copy(rec.s);rec.v.visible=rec.visible;}r.arm.remove(r.joint);}for(const v of rest){v.v.position.copy(v.p);v.v.rotation.copy(v.r);v.v.scale.copy(v.s);}owned.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());props.length=0;}
 return {poseStrength,poseTreadmill,poseRecovery,dispose,props,rigs,bottle};
}
const api={create};root.YetiGymPoses=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
