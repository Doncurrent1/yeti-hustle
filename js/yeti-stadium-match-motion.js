/* Fictional watchable alpine match. Visual animation only: scoreboard/fixture
   is authoritative and no result, economy, energy, save or RNG is mutated. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiStadiumMatchMotion=api;})(globalThis,function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t, ease=t=>t*t*(3-2*t);
const safe=(v,d)=>Number.isFinite(v)?v:d;
// A single browser-lifetime visibility epoch also catches tabs which received
// no animation frames while hidden. No room listeners or economic clocks.
let visibilityEpoch=0; if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('visibilitychange',()=>{visibilityEpoch++;},{passive:true});
function validPitch(p){return p&&[p.minX,p.maxX,p.minZ,p.maxZ,p.y].every(Number.isFinite)&&p.maxX-p.minX>=2&&p.maxZ-p.minZ>=1&&p.goalAxis==='x';}
function posePart(part,axis,n){if(part?.rotation)part.rotation[axis]=n;}
function create(o){
 if(!o?.THREE||!validPitch(o.pitch)||!o.ball?.position)throw Error('Match motion needs actual field, ball and rig references');
 const p=o.pitch,centerX=(p.minX+p.maxX)/2,centerZ=(p.minZ+p.maxZ)/2,halfX=(p.maxX-p.minX)/2,halfZ=(p.maxZ-p.minZ)/2;
 const ball=o.ball, actors=(o.actors||[]).filter(a=>a?.group?.position).slice(0,10).map((a,i)=>({a,team:a.team==='away'?'away':'home',role:a.role==='goalie'?'goalie':'field',x:safe(a.x,a.group.position.x),z:safe(a.z,a.group.position.z),y:safe(a.y,a.group.position.y),pace:0,i}));
 const crowd=(o.crowd||[]).filter(c=>c?.group?.position).slice(0,8).map((c,i)=>({c,y:c.group.position.y,team:c.team==='away'?'away':'home',i}));
 let lastT=null,lastVisibility=visibilityEpoch,wasHidden=false,play=0,segment=null,lastScore=null,goal=null,fixtureId=null,flashUntil=0,flashSide=null,debug={phase:'idle',chasing:0,goalSide:null,ball:null};
 const bounds=(x,z)=>({x:clamp(x,p.minX+.12,p.maxX-.12),z:clamp(z,p.minZ+.10,p.maxZ-.10)});
 function basePos(a){return bounds(a.x,a.z);}
 function beatTarget(n){
  const lane=Math.floor(n/6)%2?-1:1;
  const stages=[
   {kind:'dribble',x:-.40,z:-.35},
   {kind:'pass',x:.08,z:.54},
   {kind:'dribble',x:.50,z:.24},
   {kind:'shot',x:.82,z:-.54}, // never crosses the goal without an actual fixture score event
   {kind:'save',x:.38,z:-.13},
   {kind:'pass',x:-.12,z:-.54}
  ];
  const f=stages[(n%6+6)%6];return {kind:f.kind,x:centerX+f.x*halfX*lane,z:centerZ+f.z*halfZ*lane};
 }
 function advanceBall(dt,reduced=false){
  if(!segment)segment={from:{x:ball.position.x,z:ball.position.z},to:beatTarget(0),age:0,len:1.5,n:0};
  segment.age+=dt;while(segment.age>=segment.len){const age=segment.age-segment.len,n=segment.n+1;segment={from:segment.to,to:beatTarget(n),age,len:n%6===2?1.8:1.25,n};}
  const k=clamp(segment.age/segment.len,0,1),s=ease(k),a=segment.from,b=segment.to;
  // Short dribbles remain on the field; shots/passes have a modest physical arc.
  ball.position.set(lerp(a.x,b.x,s),p.y+.06+Math.sin(k*Math.PI)*(reduced?(b.kind==='shot'?.08:b.kind==='pass'?.04:0):(b.kind==='shot'?.21:b.kind==='pass'?.10:.028)),lerp(a.z,b.z,s));return b.kind;
 }
 function settleGoal(t,side){
  const dir=side==='home'?1:-1;
  goal={side,at:t,from:{x:ball.position.x,z:ball.position.z},dir,goalX:centerX+dir*(halfX-.075),flashed:false};
  flashSide=null;flashUntil=0;segment=null;
 }
 function scoreChange(scoreboard,fixture,t){
  if(!scoreboard)return;
  const id=fixture?.id||null,h=scoreboard.homeScore,v=scoreboard.awayScore;
  if(!Number.isFinite(h)||!Number.isFinite(v))return;
  if(!lastScore||id!==fixtureId||h<lastScore.home||v<lastScore.away){lastScore={home:h,away:v,minute:scoreboard.minute};fixtureId=id;goal=null;return;}
  if(h>lastScore.home||v>lastScore.away){
   let side=h>lastScore.home?'home':'away';
   const newer=(fixture?.goals||[]).filter(g=>g.minute>safe(lastScore.minute,-1)&&g.minute<=safe(scoreboard.minute,90)&&['home','away'].includes(g.side));
   if(newer.length)side=newer[newer.length-1].side;
   settleGoal(t,side);
  }
  lastScore={home:h,away:v,minute:scoreboard.minute};
 }
 function goalBall(t,reduced=false){
  const g=goal,age=t-g.at,mid=.75,end=1.18;
  if(age<mid){const f=ease(clamp(age/mid,0,1));ball.position.set(lerp(g.from.x,centerX+g.dir*halfX*.58,f),p.y+.06,lerp(g.from.z,centerZ,f));return 'goal-dribble';}
  if(age<end){const f=ease(clamp((age-mid)/(end-mid),0,1));ball.position.set(lerp(centerX+g.dir*halfX*.58,g.goalX,f),p.y+.06+Math.sin(f*Math.PI)*(reduced?.08:.25),centerZ);return 'goal-shot';}
  if(!g.flashed){g.flashed=true;if(!reduced){flashSide=g.side;flashUntil=t+1.35;o.scoreboardFlash?.(g.side,true);}}
  if(age<1.85){ball.position.set(g.goalX,p.y+.06,centerZ);return 'goal';}
  // Kickoff reset rolls back into midfield, rather than teleporting across arena.
  const f=ease(clamp((age-1.85)/.91,0,1));ball.position.set(lerp(g.goalX,centerX,f),p.y+.06,centerZ);
  if(f>=1){goal=null;segment=null;}return 'kickoff';
 }
 function safeMove(a,target,dt,limit){
  const pos=a.a.group.position,dx=target.x-pos.x,dz=target.z-pos.z,n=Math.hypot(dx,dz);
  let x=pos.x,z=pos.z;
  if(n>.009){const d=Math.min(n,limit*dt);x+=dx/n*d;z+=dz/n*d;const facing=Math.atan2(dx,dz),old=a.a.group.rotation.y||0;let diff=facing-old;while(diff>Math.PI)diff-=2*Math.PI;while(diff< -Math.PI)diff+=2*Math.PI;a.a.group.rotation.y=old+diff*Math.min(1,dt*9);}
  // Deterministic small separation against nearby field actors; no player collision involvement.
  if(a.role!=='goalie')for(const other of actors){if(other===a)continue;const q=other.a.group.position,ox=x-q.x,oz=z-q.z,d=Math.hypot(ox,oz);if(d<.30&&d>.001){const push=Math.min(.06,(.30-d)*.38)*Math.min(1,dt*30);x+=ox/d*push;z+=oz/d*push;}}
  const q=bounds(x,z);pos.x=q.x;pos.z=q.z;pos.y=a.y;
  const dist=Math.hypot(q.x-x,q.z-z)+Math.min(n,limit*dt);a.pace+=dist*13;
  return n>.07;
 }
 function animateActors(dt,t,phase,reduced){
  const nearest=(phase==='full-time'?[]:actors.filter(a=>a.role==='field')).map(a=>({a,d:Math.hypot(a.a.group.position.x-ball.position.x,a.a.group.position.z-ball.position.z)})).sort((a,b)=>a.d-b.d||a.a.i-b.a.i).slice(0,3);
  const chase=new Map(nearest.map((v,i)=>[v.a,i]));let dives=0;
  for(const a of actors){const g=a.a.group,parts=a.a.parts||{},dir=a.team==='home'?1:-1;
   // Reduced motion keeps essential football movement, removes dives and wide gestures.
   let target=basePos(a),speed=.92,diving=false;
   if(a.role==='goalie'){
    const guardX=centerX-dir*(halfX-.26),z=clamp(ball.position.z,centerZ-halfZ*.38,centerZ+halfZ*.38);
    target={x:guardX,z};speed=1.15;
    diving=!reduced&&((phase==='goal-shot'&&goal?.side!==(a.team))||(phase==='shot'&&Math.abs(ball.position.x-guardX)<halfX*.30));
   }else if(chase.has(a)){
    const rank=chase.get(a);target=bounds(ball.position.x-dir*(rank===0?.14:.52),ball.position.z+(rank===0?0:rank===1?.38:-.38));speed=rank===0?1.78:1.42;
   }else{target=bounds(target.x+Math.sin(t*.42+a.i)*.20,target.z+Math.cos(t*.38+a.i)*.16);}
   const moving=safeMove(a,target,dt,speed*(reduced?.83:1)),stride=moving?Math.sin(a.pace)*(reduced?.23:.52):0;
   posePart(parts.legL,'x',stride);posePart(parts.legR,'x',-stride);posePart(parts.armL,'x',-stride*.65);posePart(parts.armR,'x',stride*.65);g.rotation.z=0;
   if(diving){dives++;const f=phase==='goal-shot'&&goal?clamp((t-goal.at-.75)/.43,0,1):clamp((segment?.age||0)/(segment?.len||1),0,1),amount=Math.sin(f*Math.PI),lean=ball.position.z>=g.position.z?1:-1;g.rotation.z=lean*amount*.58;posePart(parts.armL,'z',-.27-amount*.63);posePart(parts.armR,'z',.27+amount*.63);g.position.y=a.y+amount*.12;}
   else {posePart(parts.armL,'z',-.27);posePart(parts.armR,'z',.27);}
   if(!reduced&&chase.get(a)===0&&Math.hypot(g.position.x-ball.position.x,g.position.z-ball.position.z)<.46&&['shot','goal-shot','pass'].includes(phase)){posePart(parts.legR,'x',-.62-Math.sin(t*14)*.29);}
  }
  return {chasing:nearest.length,dives};
 }
 function animateCrowd(t,score,reduced){
  const cheering=flashSide||(['home-cheer','away-cheer'].includes(score?.crowd)?score.crowd.split('-')[0]:null);
  crowd.forEach(({c,y,team,i})=>{const g=c.group,parts=c.parts||{},joy=cheering===team;if(reduced){g.position.y=y;g.rotation.z=0;posePart(parts.armL,'x',0);posePart(parts.armR,'x',0);posePart(parts.armL,'z',-.27);posePart(parts.armR,'z',.27);return;}
   g.position.y=y+(joy?Math.max(0,Math.sin(t*7+i))*.045:0);g.rotation.z=Math.sin(t*(joy?4:1.1)+i)*.045;
   posePart(parts.armL,'x',joy?-1.2+Math.sin(t*8+i)*.24:-.06+Math.sin(t+i)*.08);posePart(parts.armR,'x',joy?-1.22-Math.sin(t*8+i)*.24:.06+Math.cos(t+i)*.08);const clap=joy?.25+.46*Math.abs(Math.sin(t*6+i)):0;posePart(parts.armL,'z',joy?clap:-.27);posePart(parts.armR,'z',joy?-clap:.27);
  });
 }
 function update(t,state={}){
  if(!Number.isFinite(t))return;
  // Use a bounded foreground visual clock, not the economic/fixture clock.
  // Slow foreground devices catch up in modest steps; hidden time never jumps.
  const visibilityChanged=lastVisibility!==visibilityEpoch,delta=lastT===null||visibilityChanged||wasHidden?0:Math.max(0,t-lastT);lastT=t;lastVisibility=visibilityEpoch;
  if(state.visible===false){wasHidden=true;debug={...debug,paused:true};return;}
  wasHidden=false;const reduced=!!state.reducedMotion,dt=Math.min(delta,.35);let phase='idle',crowdFrame={chasing:0,dives:0};
  if(reduced&&flashSide){o.scoreboardFlash?.(flashSide,false);flashSide=null;flashUntil=0;}
  scoreChange(state.scoreboard,state.fixture,play);
  let remaining=dt;
  // 12 small steps maximum, frame-rate independent locomotion and passing.
  do{
   const step=Math.min(remaining,1/30);remaining-=step;play+=step;
   if(flashSide&&play>=flashUntil){o.scoreboardFlash?.(flashSide,false);flashSide=null;}
   if(goal)phase=goalBall(play,reduced);
   else if(state.scoreboard?.status==='full-time'){phase='full-time';const q=ball.position;ball.position.set(lerp(q.x,centerX,step*2),p.y+.06,lerp(q.z,centerZ,step*2));}
   else phase=advanceBall(step,reduced);
   crowdFrame=animateActors(step,play,phase,reduced);
  }while(remaining>1e-6);
  animateCrowd(play,state.scoreboard,reduced);
  debug={phase,chasing:crowdFrame.chasing,keepersDiving:crowdFrame.dives,goalSide:goal?.side||flashSide,ball:{x:ball.position.x,z:ball.position.z},reducedMotion:reduced,paused:false,visualTime:play};
 }
 return {update,snapshot:()=>({...debug,ball:debug.ball&&{...debug.ball}})};
}
function practice(o){
 if(!o?.THREE||!o.puck?.position||!o.target?.position||!o.start||!o.end)throw Error('Practice visuals need existing target/puck/lane');
 const T=o.THREE,puck=o.puck,target=o.target,net=o.net,netScale=net?.scale?.clone(),axis=o.lateralAxis==='z'?'z':'x',miss=Math.max(.03,Math.abs(safe(o.missOffset,.28)));
 const start=o.start,end=o.end;const ring=o.ring||new T.Mesh(new T.RingGeometry(.27,.30,24),new T.MeshBasicMaterial({color:0xffdb83,transparent:true,opacity:.83,side:T.DoubleSide,depthWrite:false}));if(!o.ring){target.parent?.add(ring);ring.position.copy(target.position);ring.position.z+=.025;ring.rotation.copy(target.rotation);}ring.visible=false;
 function reset(){puck.position.set(start.x,start.y,start.z);target.material?.color?.setHex(0xffcc69);ring.visible=false;if(netScale)net.scale.copy(netScale);}
 function update(now,state,reduced=false){if(!state)return;const mode=state.mode;
  if(mode==='idle'){reset();return;}
  if(mode==='aim'){const wave=.5+.5*Math.sin((Math.max(0,now-state.start)/1600)*Math.PI*2-Math.PI/2),hit=Math.abs(wave-.5)<=.12;ring.visible=true;ring.scale.setScalar(reduced?1:1.04+Math.abs(wave-.5)*1.7);ring.material?.color?.setHex(hit?0x73e5af:0xffd083);return;}
  ring.visible=false;
  if(mode==='shot'||mode==='result'){const f=reduced||mode==='result'?1:clamp((now-state.shot)/650,0,1),s=ease(f),sign=state.accuracy<.5?-1:1,offset=state.hit?0:miss*sign;
   const q=f>=1?{x:end.x,y:end.y,z:end.z}:{x:lerp(start.x,end.x,s),y:lerp(start.y,end.y,s)+Math.sin(f*Math.PI)*.12,z:lerp(start.z,end.z,s)};q[axis]+=offset*s;puck.position.set(q.x,q.y,q.z);
   if(f>=1){target.material?.color?.setHex(state.hit?0x4edba7:0xff8467);if(netScale){const bounce=state.hit&&!reduced?Math.max(0,1-(now-state.shot-650)/320)*Math.sin((now-state.shot-650)/85)*.07:0;net.scale.copy(netScale);net.scale.z*=1+Math.max(0,bounce);}}
  }
 }
 return {update,reset,ring};
}
return {create,practice,validPitch};
});
