/* Cosmetic day clock. Separate from authoritative energy, daily settlement,
   weather RNG, rewards, receipts, saves and the 30-day season.
   Active foreground interval only. Validated per-run/day cosmetic storage. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiVisualClock=api;})(globalThis,function(){
'use strict';
const PHASES=Object.freeze(['morning','afternoon','evening','night']);
const PHASE_MS=180000,MAX_MS=PHASE_MS*4,OLD_PHASE_MS=300000,IDLE_MS=90000,KEY='yeti-ambient-time-v1';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function identity(runId,day){return typeof runId==='string'&&/^[A-Za-z0-9:_-]{1,128}$/.test(runId)&&Number.isInteger(day)&&day>=1&&day<=30?{runId,day}:null;}
function validRecord(value){return !!(value&&[1,2].includes(value.version)&&identity(value.runId,value.day)&&Number.isFinite(value.elapsedMs)&&value.elapsedMs>=0&&value.elapsedMs<=(value.version===1?OLD_PHASE_MS*4:MAX_MS));}
function migratedElapsed(value){return value.version===1?Math.round(value.elapsedMs*PHASE_MS/OLD_PHASE_MS):value.elapsedMs;}
function snapshot(ms=0){const elapsedMs=clamp(Number.isFinite(ms)?ms:0,0,MAX_MS),index=Math.min(3,Math.floor(elapsedMs/PHASE_MS)),phase=PHASES[index],blend=index===3?0:(elapsedMs-index*PHASE_MS)/PHASE_MS;return {elapsedMs,phase,index,next:PHASES[Math.min(3,index+1)],blend,isEveningOrNight:index>=2,minutes:Math.floor(elapsedMs/60000)};}
function create({storage=null,now=()=>typeof performance!=='undefined'?performance.now():Date.now(),key=KEY}={}){
 let id=null,elapsed=0,last=null,lastActive=false,lastInput=null,persisted=0,lastPhase=0,dirty=false;
 function read(){try{const v=JSON.parse(storage?.getItem(key)||'null');return validRecord(v)?v:null;}catch{return null;}}
 function flush(){if(!id||!dirty)return false;try{if(!storage)return false;storage.setItem(key,JSON.stringify({version:2,...id,elapsedMs:Math.floor(elapsed)}));persisted=elapsed;dirty=false;return true;}catch{return false;}}
 function sync(runId,day,t){const next=identity(runId,day);if(!next)return false;if(id&&id.runId===next.runId&&id.day===next.day)return true;flush();id=next;const prior=read();elapsed=prior?.runId===next.runId&&prior.day===next.day?migratedElapsed(prior):0;persisted=elapsed;lastPhase=snapshot(elapsed).index;last=t;lastActive=false;lastInput=t;dirty=true;return true;}
 function activity(t=now()){if(Number.isFinite(t))lastInput=t;}
 function pause(t=now()){last=Number.isFinite(t)?t:null;lastActive=false;flush();}
 function tick(state={},t=now()){
  if(!Number.isFinite(t))return snapshot(elapsed);
  // Never overwrite a prior run just because a title screen generated its
  // provisional guest state. Attach only to an actual playing run.
  if(!state.playing||!identity(state.runId,state.day)){pause(t);return snapshot(elapsed);}
  sync(state.runId,state.day,t);if(state.engaged)activity(t);
  const active=state.visible===true&&state.focused===true&&!state.blocked&&state.playing===true&&!state.over&&lastInput!==null&&t-lastInput<=IDLE_MS;
  const gap=last===null?0:Math.max(0,t-last),dt=active&&lastActive?Math.min(gap,1000):0;
  if(dt>0&&elapsed<MAX_MS){elapsed=Math.min(MAX_MS,elapsed+dt);dirty=true;}
  last=t;lastActive=active;const s=snapshot(elapsed);
  if(s.index!==lastPhase||elapsed-persisted>=5000||(!active&&dirty)||elapsed===MAX_MS&&dirty){flush();lastPhase=s.index;}
  return s;
 }
 return {tick,activity,pause,flush,snapshot:()=>snapshot(elapsed),identity:()=>id&&({...id})};
}
const SKY=[
 [0x79c6de,0xe5f3fb,0x94c0d5],
 [0x5eaad3,0xcde9f4,0x88bed4],
 [0xd77b77,0xffc793,0x7899b8],
 [0x10233e,0x284a6c,0x285c76]
];
function mixHex(a,b,t){let c=0;for(const n of [16,8,0])c|=Math.round(((a>>n)&255)*(1-t)+((b>>n)&255)*t)<<n;return c;}
function skyColors(state){const s=state||snapshot(),i=clamp(s.index||0,0,3),n=Math.min(3,i+1),f=clamp(Number.isFinite(s.blend)?s.blend:0,0,1);return SKY[i].map((v,j)=>mixHex(v,SKY[n][j],f));}
function createSky({THREE:T,scene,camera,body}){
 if(!T||!scene||!camera)return null;
 const group=new T.Group();group.name='ambient-solar-lunar-sky';group.visible=false;scene.add(group);
 function orb(name,palette){const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position,c=[];for(let i=0;i<p.count;i+=3){const color=new T.Color(palette[Math.floor(i/3)%palette.length]);for(let j=0;j<3&&i+j<p.count;j++)c.push(color.r,color.g,color.b);}g.setAttribute('color',new T.Float32BufferAttribute(c,3));const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,fog:false}));m.name=name;m.frustumCulled=false;m.castShadow=false;m.receiveShadow=false;group.add(m);return m;}
 const sun=orb('alpine-faceted-sun',[0xffd573,0xffe296,0xffc969,0xffe9aa]),moon=orb('alpine-faceted-moon',[0xdcebf9,0xe9f2fe,0xb5c8e0,0xf0f5fb]);
 let colorKey='',isNight=false,center=new T.Vector3();
 function update(s,{playing=false,indoors=false,reducedMotion=false}={}){
  const visible=!!playing&&!indoors;group.visible=visible;
  if(body){if(visible){if(body.dataset.visualClock!=='on')body.dataset.visualClock='on';const colors=skyColors(s),k=colors.join(':');if(k!==colorKey){colors.forEach((v,i)=>body.style.setProperty(['--clock-sky-top','--clock-sky-mid','--clock-sky-base'][i],'#'+v.toString(16).padStart(6,'0')));colorKey=k;}}else if(body.dataset.visualClock)delete body.dataset.visualClock;}
  if(!visible)return;
  const progress=clamp((s.elapsedMs||0)/(PHASE_MS*3),0,1),night=s.phase==='night';
  // Far-plane 3D sky objects are behind terrain; never obscure world or HUD.
  // Isometric camera projects the visible horizon into the upper left/centre.
  const x=night?-.53:-.68+progress*.82,y=night?.61:.53+Math.sin(progress*Math.PI)*.17;
  camera.updateMatrixWorld(true);center.set(x,y,.94).unproject(camera);const size=Math.max(.28,(camera.top-camera.bottom)/Math.max(.1,camera.zoom)*.034);
  sun.visible=!night;moon.visible=night;const obj=night?moon:sun;obj.position.copy(center);obj.scale.setScalar(size);obj.rotation.y=reducedMotion?0:progress*.6;
  isNight=night;
 }
 return {update,group,sun,moon,debug:()=>({visible:group.visible,night:isNight,sun:sun.visible,moon:moon.visible}),dispose:()=>{scene.remove(group);for(const m of [sun,moon]){m.geometry.dispose();m.material.dispose();}}};
}
return {PHASES,PHASE_MS,MAX_MS,IDLE_MS,KEY,snapshot,create,validRecord,skyColors,createSky};
});
