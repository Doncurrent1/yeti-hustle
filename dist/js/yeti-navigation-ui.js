/* Yeti Hustle navigation UI: reads live world state, never mutates the save or economy. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.YetiNavigationUI=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const NS='http://www.w3.org/2000/svg', GUIDE_KEY='yeti-nav-guide-v1', JOURNEY_KEY='yeti-nav-journey-v1', COACH_KEY='yeti-nav-coach-v2';
  const BOUNDS={minX:-19.5,maxX:19.5,minZ:-19.5,maxZ:19.5};
  const SATELLITE_SIZE=512;
  function mapBounds(value){
    const {minX,maxX,minZ,maxZ}=value||BOUNDS;
    return [minX,maxX,minZ,maxZ].every(Number.isFinite)&&maxX-minX>1&&maxZ-minZ>1?{minX,maxX,minZ,maxZ}:{...BOUNDS};
  }
  function boundsViewBox(b){return [b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ].join(' ');}
  // Release imagery is a local, exact-revision build asset. A stale or absent
  // map is never synthesized by a player device: the vector schematic remains.
  function matchingBakedAerial(descriptor,bounds){
    const a=descriptor?.bakedAerial,revision=String(descriptor?.revision||'');
    if(!descriptor?.bakedMode||!a||!revision||String(a.revision||'')!==revision)return null;
    const url=a.uri||a.url;
    if(typeof url!=='string'||! /^(?:\.\/)?assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.png$/i.test(url)||url.includes('..'))return null;
    if(!a.bounds||!['minX','maxX','minZ','maxZ'].every(k=>Number.isFinite(a.bounds[k])&&a.bounds[k]===bounds[k]))return null;
    return {url,revision,bounds:{...bounds},key:JSON.stringify([url,revision,bounds])};
  }
  function createBakedCache(load,notify){
    const cache=new Map();
    return {request(a){
      if(!a)return null;
      if(cache.has(a.key))return cache.get(a.key);
      const record={status:'loading',url:a.url};cache.set(a.key,record);
      const finish=ok=>{if(record.status!=='loading')return;record.status=ok?'ready':'failed';notify?.();};
      try{load(a.url,()=>finish(true),()=>finish(false));}catch(e){finish(false);}
      return record;
    },invalidate(a){const record=a&&cache.get(a.key);if(record&&record.status!=='failed'){record.status='failed';notify?.();}},size:()=>cache.size};
  }
  function symbolScale(b){return Math.max(b.maxX-b.minX,b.maxZ-b.minZ)/39;}
  // One top-down capture of the actual outdoor scene, using the existing
  // renderer; no second context, no continuous camera and no gameplay edits.
  function captureSatellite(doc,source,bounds){
    if(!source||!source.ready)return null;
    const {THREE:T,renderer:r,scene,town}=source;
    if(!T?.WebGLRenderTarget||!r||!scene||!town||town.visible===false||r.getContext?.().isContextLost?.())return null;
    const w=bounds.maxX-bounds.minX,d=bounds.maxZ-bounds.minZ;
    const scale=SATELLITE_SIZE/Math.max(w,d), width=Math.max(2,Math.round(w*scale)),height=Math.max(2,Math.round(d*scale));
    const camera=new T.OrthographicCamera(-w/2,w/2,d/2,-d/2,.1,250);
    camera.position.set((bounds.minX+bounds.maxX)/2,100,(bounds.minZ+bounds.maxZ)/2);
    camera.up.set(0,0,-1);camera.lookAt(camera.position.x,0,camera.position.z);camera.updateMatrixWorld(true);
    const target=new T.WebGLRenderTarget(width,height,{depthBuffer:true,stencilBuffer:false});
    if(r.outputEncoding!==undefined)target.texture.encoding=r.outputEncoding;
    if(r.outputColorSpace!==undefined)target.texture.colorSpace=r.outputColorSpace;
    const oldTarget=r.getRenderTarget(),viewport=r.getViewport(new T.Vector4()),scissor=r.getScissor(new T.Vector4()),scissorTest=r.getScissorTest();
    const clearColor=r.getClearColor(new T.Color()).clone(),clearAlpha=r.getClearAlpha(),autoClear=r.autoClear;
    const oldShadowUpdate=r.shadowMap?.autoUpdate,oldShadowNeeds=r.shadowMap?.needsUpdate,oldFog=scene.fog;
    const touched=new Map();
    const hide=o=>{if(o&&o!==town&&!touched.has(o)){touched.set(o,o.visible);o.visible=false;}};
    try{
      // Show only the real outdoor world and actual lights, excluding dynamic
      // actors, UI pips, player path, weather particles or indoor geometry.
      for(const child of scene.children||[])if(child!==town&&!child.isLight)hide(child);
      for(const child of source.hideObjects||[])hide(child);
      scene.fog=null;
      if(r.shadowMap)r.shadowMap.autoUpdate=false;
      r.autoClear=true;r.setRenderTarget(target);r.setScissorTest(false);
      r.setClearColor(0x405563,1);r.clear(true,true,true);r.render(scene,camera);
      const pixels=new Uint8Array(width*height*4);
      r.readRenderTargetPixels(target,0,0,width,height,pixels);
      const canvas=doc.createElement('canvas');canvas.width=width;canvas.height=height;
      const c=canvas.getContext('2d');if(!c)return null;
      const data=c.createImageData(width,height),row=width*4;
      for(let y=0;y<height;y++)data.data.set(pixels.subarray(y*row,(y+1)*row),(height-1-y)*row);
      c.putImageData(data,0,0);return canvas.toDataURL('image/png');
    }finally{
      for(const [o,wasVisible] of touched)o.visible=wasVisible;
      scene.fog=oldFog;r.autoClear=autoClear;
      if(r.shadowMap){r.shadowMap.autoUpdate=oldShadowUpdate;r.shadowMap.needsUpdate=oldShadowNeeds;}
      r.setRenderTarget(oldTarget);r.setViewport(viewport);r.setScissor(scissor);r.setScissorTest(scissorTest);r.setClearColor(clearColor,clearAlpha);
      target.dispose();
    }
  }
  // Lightweight, explicitly schematic terrain relief when the real renderer
  // is not available. Samples the supplied geometry, never outside map data.
  function terrainRaster(doc,descriptor,bounds){
    const sample=descriptor?.terrainHeight;if(typeof sample!=='function')return null;
    const n=128,spanX=bounds.maxX-bounds.minX,spanZ=bounds.maxZ-bounds.minZ,heights=new Float32Array(n*n);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const h=Number(sample(bounds.minX+(x+.5)/n*spanX,bounds.minZ+(y+.5)/n*spanZ));if(!finite(h))return null;heights[y*n+x]=h;}
    const canvas=doc.createElement('canvas');canvas.width=n;canvas.height=n;const c=canvas.getContext('2d');if(!c)return null;
    const data=c.createImageData(n,n);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,h=heights[i],dx=heights[y*n+Math.min(n-1,x+1)]-heights[y*n+Math.max(0,x-1)],dz=heights[Math.min(n-1,y+1)*n+x]-heights[Math.max(0,y-1)*n+x],shade=Math.max(-42,Math.min(18,-(dx+dz)*58-h*.8)),t=i*4;
      data.data[t]=Math.max(0,219+shade);data.data[t+1]=Math.max(0,229+shade);data.data[t+2]=Math.max(0,235+shade);data.data[t+3]=255;
    }
    c.putImageData(data,0,0);
    for(const p of descriptor.forestPositions||[]){if(!point(p))continue;const x=(p.x-bounds.minX)/spanX*n,z=(p.z-bounds.minZ)/spanZ*n,r=Math.max(.65,(p.r||.45)/spanX*n);c.beginPath();c.arc(x,z,r,0,Math.PI*2);c.fillStyle='#7d9c95';c.fill();c.beginPath();c.arc(x-.2,z-.25,r*.66,0,Math.PI*2);c.fillStyle='#e0e9e4';c.fill();}
    return canvas.toDataURL('image/png');
  }
  const iconPaths={
    square:'M3 19h18M12 3l-5 7h3l-4 5h5v4h2v-4h5l-4-5h3Z',
    home:'M3 11l9-8 9 8v10h-6v-7H9v7H3Z',
    gigs:'M3 7h18v14H3z M8 7V4h8v3 M3 12h18m-9 0v3',
    bank:'M2 9l10-6 10 6H2Zm4 3v6m6-6v6m6-6v6M3 21h18',
    market:'M3 10l2-6h14l2 6q-2 5-6 1-3 4-6 0-4 4-6-1ZM5 14v7h14v-7',
    hangout:'M5 8h14l2 13H3ZM9 10V6a3 3 0 016 0v4',
    stadium:'M3 8h18v11H3zM7 8V5M17 8V5M3 13h18M12 8v11',
    fishing:'M3 8c4-3 8-3 12 0l5-3v8l-5-3c-4 3-8 3-12 0ZM7 8h.01M3 17q3-2 6 0t6 0t6 0',
    map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16',
    expand:'M8 3H3v5m13-5h5v5m0 8v5h-5M3 16v5h5',
    help:'M9 9a3 3 0 116 0c0 2-3 2-3 4m0 4h.01',
    close:'M6 6l12 12M18 6L6 18'
  };
  const finite=Number.isFinite;
  const point=p=>{
    if(!p)return null;
    const x=Array.isArray(p)?p[0]:p.x,z=Array.isArray(p)?p[1]:p.z;
    return finite(x)&&finite(z)?{x,z}:null;
  };
  const points=arr=>Array.isArray(arr)?arr.map(point).filter(Boolean):[];
  const fmt=v=>Number(v.toFixed(3));
  const pathData=arr=>arr.length?'M'+arr.map(p=>fmt(p.x)+','+fmt(p.z)).join(' L'):'';
  const icon=(name,size=18)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+(iconPaths[name]||iconPaths.map)+'"/></svg>';
  const modeValue=mode=>['hybrid','tap','joystick'].includes(mode)?mode:'hybrid';
  function activeObjective(job){
    if(!job||job.done)return null;
    if(job.name==='Create a meme')return {id:'home',label:'Home computer · Create a meme'};
    if(job.name==='Deliver ice parcels'){
      const n=Math.max(0,Math.min(2,job.parcelStops||0));
      return {id:['home','bank','hangout'][n],label:['Home porch','Bank steps','Hub entrance'][n]+' · Parcel '+(n+1)+' of 3'};
    }
    return {id:'gigs',label:job.name||'Active job'};
  }
  // The journal is a projection of persisted, real game events. No tutorial rewards
  // or counters: accepted/paid/slept/message are never marked by clicking a hint.
  function journey(state={}){
    const day=Number(state.day)||1,paid=!!state.firstPaid,hasJob=!!state.activeJob;
    const firstDaySettled=!!state.firstDaySettled||day>1;
    const messageRead=!!state.firstMessageRead;
    const step=day===1?(paid?2:hasJob?1:0):day===2&&!messageRead?3:4;
    const job=state.job?.name||'your active job';
    const name=['Accept your first gig','Finish your first job','Rest at Home','Day 2: read your phone',paid&&messageRead?'First steps complete':'Your season continues'][step];
    const detail=[
      'Visit the Gig Board and choose a job. Acceptance and walking cost no energy.',
      job==='Create a meme'?'Use the Home computer, match the template and caption, then submit.':('Complete '+job+' at its job location.'),
      'Your first receipt is in the journal. Use the bed or End Day. Rent and food cost 0.40 Cash.',
      'A simulated airdrop offer is waiting. Read the options carefully before choosing.',
      paid?'Keep taking gigs and managing your resources. Survive to Day 30.':'Your season continues. Take gigs and manage your resources to survive to Day 30.'
    ][step];
    return {step,name,detail,action:['gig',job==='Create a meme'?'meme':'job','rest','phone',null][step],
      done:[hasJob||paid,paid,firstDaySettled,messageRead],finished:step===4,paid,
      receipt:state.firstReceipt||null};
  }
  // Optional onboarding state belongs to local display preferences, never the
  // economy/save. A completed task is always derived from the real game state.
  // Optional venue introductions use explicit, verified availability + actual arrival.
  // No future feature is exposed by default, and reading a tip never records a transaction.
  const VENUE_TIPS=Object.freeze({
    stadium:{title:'Welcome to Yeti Stadium',detail:'Enter through the entrance and use the exit to leave. Watch teams and scores from seating. A match ticket costs 0.25 Cash; check the receipt. No betting.'},
    hub:{title:'Welcome to Lifestyle Hub',detail:'Explore the gym, football lounge and games upstairs; visit the outfit shop and café downstairs. Check each actual cost and activity before choosing. Leave whenever you like.'},
    shop:{title:'Outfit shop',detail:'Browse available outfits and use the fitting mirror to preview your look. Read each price before purchasing; browsing is free.'},
    cafe:{title:'Café and crew tables',detail:'Approach the crew tables, sit if a seat is available, and inspect existing hangout choices. Check costs before buying a round; no purchase is required.'},
    fishing:{title:'Try lakeside fishing',detail:'Catch one fish from the marked dry shore, then sell it at the Market. Walking is free; check the energy needed before casting.'},
    square:{title:'Welcome to Alpine Square',detail:'Meet residents and enjoy available social activities. Check each activity before accepting. You can leave whenever you like.'},
    park:{title:'Take a lakeside breather',detail:'Enjoy the scenery and free hangout interactions. Leave or head into town whenever you like.'},
    lakeside:{title:'Take a lakeside breather',detail:'Enjoy the scenery and free hangout interactions. Leave or head into town whenever you like.'},
    post:{title:'Post Office',detail:'Collect your approved parcel at the counter and continue the existing delivery route. Follow the job stops and check the actual delivery receipt.'},
    queue:{title:'Counter etiquette',detail:'Approach the correct counter and wait your turn; use available seating and stand when ready. The displayed service options show actual costs.'}
  });
  function venueTip(state={},progress={}){
    const id=state.tutorialVenue,available=state.enabledTutorialVenues;
    if(!progress.started||progress.hidden||!Array.isArray(available)||!available.includes(id)||!Object.hasOwn(VENUE_TIPS,id)||progress.venueSeen?.[id])return null;
    let tip={...VENUE_TIPS[id]};if(id==='stadium'&&state.tutorialVenueCapabilities?.stadiumWatchMood===true)tip.detail+=' Watch a match through full time for +3 Mood, once a day.';if(id==='stadium'&&state.tutorialVenueCapabilities?.stadiumPractice===true)tip.detail+=' Free practice records personal bests.';if(id==='cafe'&&state.tutorialVenueCapabilities?.livelihoodTrial===true)tip.detail+=' Try a café shift or choose one bounded recovery meal or hearth rest per day.';if(id==='square'&&state.tutorialVenueCapabilities?.squareFestivals===true)tip.detail+=' Check the current festival activities.';return {id:'venue',venue:id,number:0,...tip,action:'venue-read',label:'Got it',target:null};
  }
  // UI-only factual evidence for the owner's eight core actions; never a reward source.
  const CORE_LABELS=['Move','Reach board','Accept','Reach Home','Create meme','Submit & earn','Sleep & bill','Day 2 phone'];
  const ADVANCED_LABELS=['Energy & time','Nightly bill','Mood & Heat','Bank','Market'];
  function matchedDraft(job){const d=job?.memeDraft;return job?.name==='Create a meme'&&Number.isInteger(d?.template)&&d.template>=0&&d.template<3&&d.caption===d.template;}
  function observeCore(state={},prior={},actualPanel='',actualModal=''){
    const current={board:!!prior.board,accepted:!!prior.accepted,home:!!prior.home,created:!!prior.created,bridge:!!prior.bridge,jobKind:prior.jobKind==='meme'||prior.jobKind==='other'?prior.jobKind:''};
    if(actualPanel==='Gig Board')current.board=true;
    if(state.activeJob&&state.job){current.accepted=true;if(!state.firstPaid)current.jobKind=state.job.name==='Create a meme'?'meme':'other';}
    if(state.firstReceipt?.name){current.accepted=true;current.jobKind=state.firstReceipt.name==='Create a meme'?'meme':'other';if(current.jobKind==='meme')current.created=true;}
    // Home is an actual active Room (or accessible no-WebGL Home panel), not destination-click.
    if(current.jobKind==='meme'&&(state.room==='home'||state.noWebGL&&actualPanel==='Home'))current.home=true;
    if(actualModal==='Create a meme'&&matchedDraft(state.job))current.created=true;
    return current;
  }
  function coreMilestones(state={},progress={}){
    const c=progress.core||{},paid=!!state.firstPaid,other=c.jobKind==='other';
    return {done:[!!progress.moved,!!c.board,!!c.accepted||!!state.activeJob||paid,!!c.home,!!c.created,paid,!!state.firstDaySettled,!!state.firstMessageRead],na:[!!state.noWebGL,false,false,other,other,false,false,false]};
  }
  // Optional bridge observation: samples actual continuous position on the same
  // authored deck from one end to the other. Never forces a crossing or marks it from a route click.
  function createBridgeTracker(){let previous=null,run='',bridge=-1,side=0;return {sample(state={}){
    const p=point(state.player),next=state.runId||'';
    if(next!==run){run=next;previous=null;bridge=-1;side=0;}
    if(!state.playing||state.blocked||state.room||state.noWebGL||!p){previous=null;bridge=-1;side=0;return false;}
    let dist=previous?Math.hypot(p.x-previous.x,p.z-previous.z):0;previous=p;
    if(dist>1){bridge=-1;side=0;return false;}if(dist<.005)return false;
    const list=Array.isArray(state.bridges)?state.bridges:[];let hit=-1,a=0;
    for(let i=0;i<list.length;i++){let b=list[i],dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.angle||0),sn=Math.sin(b.angle||0),along=c*dx-sn*dz,cross=sn*dx+c*dz;if(Math.abs(along)<2.05&&Math.abs(cross)<.92){hit=i;a=along;break;}}
    if(hit!==bridge){bridge=hit;side=0;}if(hit<0)return false;
    const end=Math.abs(a)>=1.2?Math.sign(a):0;if(end&&side&&end!==side){side=end;return true;}if(end&&!side)side=end;return false;
  },reset(){previous=null;run='';bridge=-1;side=0;}};}
  function coachPresentation(state={},progress={},lesson={}){
    const c=progress.core||{},core=coreMilestones(state,progress),advanced=['phase','bill','mood','bank','market','complete'];
    if(lesson.id==='learn-offer')return {group:'core',number:8,total:8,done:core.done,na:core.na,labels:CORE_LABELS};
    if(lesson.venue)return {group:'venue',number:0,total:0,done:[],na:[],labels:[]};
    if(advanced.includes(lesson.id)){return {group:'advanced',number:lesson.id==='complete'?5:advanced.indexOf(lesson.id)+1,total:5,done:ADVANCED_LABELS.map((_,i)=>!!progress.observed?.[['phase','bill','mood','bank','market'][i]]),na:[],labels:ADVANCED_LABELS};}
    let number={move:1,accept:c.board?3:2,earn:(state.job?.name==='Create a meme'?(c.home?(matchedDraft(state.job)?6:5):4):4),rest:7,wake:7,phone:8}[lesson.id]||1;
    return {group:'core',number,total:8,done:core.done,na:core.na,labels:CORE_LABELS};
  }
  function coachPrompt(state={},progress={},lesson={},touch=false){
    const c=progress.core||{};
    if(lesson.venue){const v={stadium:state.tutorialVenueCapabilities?.stadiumPractice?'Ticket: 0.25 Cash. Watch full time; practice is free.':'Ticket: 0.25 Cash. Watch from seating; no betting.',square:'Explore the Square. Meet residents and check activity costs.',hub:'Explore the café, gym and lounge. Check activity costs.',shop:'Preview an outfit. Check prices before purchasing.',cafe:state.tutorialVenueCapabilities?.livelihoodTrial?'Try a shift or meal. One recovery per day.':'Find a free seat. Check hangout costs before buying.',fishing:'Catch a fish here. Sell it at the Market.',park:'Relax by the lake. Leave whenever you like.',lakeside:'Relax by the lake. Leave whenever you like.',post:'Collect parcels; follow the existing delivery stops.',queue:'Approach the counter. Check costs before choosing.'};return v[lesson.venue]||'Explore the location. Check the displayed activity costs.';}
    const label={'learn-offer':'Core lessons complete. Explore five optional finance lessons.',move:touch?(state.mode==='tap'?'Tap open ground to walk free.':state.mode==='joystick'?'Drag the joystick to walk free.':'Drag joystick or tap ground to walk free.'):'Use WASD, arrows, click or controller. Walking is free.',accept:c.board?'Accept a free job. Start with a meme.':'Find the Gig Board; use bridges when crossing water.',earn:state.job?.name==='Create a meme'?(c.home?(matchedDraft(state.job)?'Submit your matched meme to earn Cash.':'Open the computer and match a meme caption.'):'Go Home and use your computer.'): 'Follow your active job to its location.',rest:'Sleep at Home; rent and food cost 0.40 Cash.',wake:'Start Day 2 to restore your Energy.',phone:'Read the simulated offer, then choose for yourself.',phase:'Inspect Energy bands and separate visual time.',bill:'Review your first nightly bill. Nothing is charged again.',mood:'Mood shows wellbeing; Heat shows risk. Inspect both.',bank:'Inspect your real balances. No payment is needed.',market:'Inspect simulated token prices. No trade is needed.',complete:'Explore at your pace and survive 30 days.'};return label[lesson.id]||lesson.detail||'';
  }
  function coachProgress(state={},saved={},legacyHiddenRun=''){
    const known=!!saved.started;
    const started=known||state.tutorialFresh===true||(state.tutorialFresh==null&&Number(state.day||1)===1);
    return {started,moved:!!saved.moved,hidden:!!saved.hidden||!!(state.runId&&state.runId===legacyHiddenRun),extended:!!saved.extended||(!known&&state.tutorialFresh===true),replay:!!saved.replay,observed:{phase:!!saved.observed?.phase,bill:!!saved.observed?.bill,mood:!!saved.observed?.mood,bank:!!saved.observed?.bank,market:!!saved.observed?.market},dismissed:!!saved.dismissed,coreSkipped:!!saved.coreSkipped,advancedStarted:!!saved.advancedStarted||Object.values(saved.observed||{}).some(Boolean),core:observeCore(state,saved.core),venueSeen:Object.fromEntries(Object.keys(VENUE_TIPS).map(k=>[k,!!saved.venueSeen?.[k]]))};
  }
  function coachState(state={},progress={},touch=false){
    if(!progress.started||progress.hidden||progress.dismissed)return null;
    const day=Number(state.day)||1,paid=!!state.firstPaid;
    const room=state.room, name=state.job?.name, obj=activeObjective(state.job);
    const mode=modeValue(state.mode);
    const control=touch?(mode==='tap'?'Tap open ground to walk.':mode==='joystick'?'Drag the joystick, then release.':'Drag the joystick or tap open ground.'):'Use WASD / arrow keys, click ground, or move the controller stick.';
    if(!progress.moved&&!state.noWebGL&&((!room&&day===1&&!state.activeJob&&!paid)||progress.replay)){
      return {id:'move',number:1,title:'Welcome! I’m Nori.',detail:control+' Walking is free.',action:progress.replay&&paid?null:'gig',label:'Route assist: Gig Board',target:'map'};
    }
    // Day 2's actual pending choice takes priority over optional gig hints.
    // Never ask for the already expired Day 2 event on a later day.
    if(day===2&&!state.firstMessageRead){
      return {id:'phone',number:5,title:'Read the Burner Phone',detail:'Review the simulated offer and make your own choice.',action:'phone',label:'Open phone',target:'phone'};
    }
    if(!paid){
      if(!state.activeJob){
        return {id:'accept',number:2,title:'Find your first gig',detail:'Visit the Gig Board, then accept a job for free.',action:'gig',label:'Go to Gig Board',target:'map'};
      }
      if(name==='Create a meme'){
        return {id:'earn',number:3,title:room==='home'?'Use your computer':'Finish the meme gig',detail:room==='home'?'Select the computer, choose a template and match its caption.':'Go Home and use the computer to finish your job.',action:'meme',label:room==='home'?'Use computer':'Go Home',target:room==='home'?'computer':'map'};
      }
      if(name==='Deliver ice parcels'){
        // The Gig Board opens the existing validated parcelRoute flow. Walking
        // directly to a map marker would not call its guarded arrival handler.
        return {id:'earn',number:3,title:'Complete your delivery',detail:(obj?.label||'Next parcel stop')+'. Resume the delivery at the Gig Board.',action:'job',label:'Resume delivery',target:'map'};
      }
      return {id:'earn',number:3,title:'Finish your active gig',detail:'Return to the Gig Board and select Complete active job.',action:'job',label:'Go to Gig Board',target:'map'};
    }
    if(day===1&&state.firstDaySettled)return {id:'wake',number:4,title:'Tomorrow awaits',detail:'Start Day 2 when ready. Energy returns to 100%.',action:null,label:'',target:'summary'};
    if(day===1&&!state.firstDaySettled){
      const receipt=state.firstReceipt;
      const earned=receipt&&Number.isFinite(Number(receipt.pay))?'Earned '+Number(receipt.pay).toFixed(2)+' Cash. ':'First payment received. ';
      return {id:'rest',number:4,title:'Great job. Rest at Home',detail:earned+'Sleep to recover. Nightly living costs 0.40 Cash.',action:'rest',label:room==='home'?'Sleep':'Go Home',target:room==='home'?'sleep':'map'};
    }
    if(progress.extended&&day>=2){
      const seen=progress.observed||{};
      if(!seen.phase)return {id:'phase',number:6,title:'Know your day',detail:'Energy bands affect actions; visual time is separate. Inspect actual Energy and daylight before deciding what to do.',action:'phase-help',label:'Inspect Energy & phases',target:'phase'};
      if(!seen.bill)return {id:'bill',number:7,title:'Plan for tonight',detail:state.firstDaySettled?'Review your actual first nightly settlement: rent and food cost 0.40 Cash. No additional charge.':'Review the nightly living cost. This save has no Day 1 settlement record; no payment is made.',action:'bill-help',label:'Review first settlement',target:'bill'};
      if(!seen.mood)return {id:'mood',number:8,title:'Look after yourself',detail:'Mood is wellbeing; Heat is risk. Inspect your current values and what changes them.',action:'mood-help',label:'Inspect Mood & Heat',target:'mood'};
      if(!seen.bank)return {id:'bank',number:9,title:'Plan for tomorrow',detail:'Visit the Bank and inspect your savings, loan and Cash balances. No deposit or loan is required.',action:'bank',label:room==='bank'?'Inspect bank counter':'Route assist: Bank',target:room==='bank'?'bank-counter':'bank'};
      if(!seen.market)return {id:'market',number:10,title:'Understand market risk',detail:'Inspect the simulated $LOFI trading desk. Prices can rise or fall. No trade is required.',action:'market',label:room==='market'?'Inspect trading desk':'Route assist: Market',target:room==='market'?'market-counter':'market'};
      return {id:'complete',number:10,title:'You know the essentials!',detail:'Keep exploring at your own pace. Survive 30 days and keep nightly bills in mind.',action:'finish',label:'Keep exploring',target:null};
    }
    return null;
  }
  function chooseCoach(state,progress,touch,selectedVenue){
    const candidate=progress.coreSkipped?null:coachState(state,progress,touch),venue=venueTip(state,progress);
    const advanced=['phase','bill','mood','bank','market','complete'].includes(candidate?.id);
    const financeOffer=advanced&&!progress.advancedStarted?{id:'learn-offer',title:'First Steps complete',detail:'Explore five optional resource inspections whenever you choose.',action:'start-learn',label:'Explore optional lessons',target:null}:null;
    const field=financeOffer?null:candidate;
    // Never interrupt core actions with an optional venue or finance prompt.
    if(field)return {field,offer:null};
    if(venue&&selectedVenue===venue.venue)return {field:venue,offer:null};
    const venueOffer=venue?{...venue,action:'start-venue',label:'Read location tip'}:null;
    return {field:null,offer:venueOffer||financeOffer};
  }
  // Samples actual player world coordinates only. Camera motion, room changes,
  // inaccessible/fallback worlds, modal time, and implausible discontinuities
  // never satisfy the optional move lesson. Nothing affects gameplay.
  function createMovementTracker(threshold=1){
    let last=null,run='',room=null,total=0;
    return {sample(state={}){
      const p=point(state.player), nextRun=state.runId||'', nextRoom=state.room||null;
      if(nextRun!==run){last=null;total=0;run=nextRun;room=nextRoom;}
      if(!state.playing||state.blocked||state.noWebGL||!p||nextRoom!==room){
        last=null;room=nextRoom;return total>=threshold;
      }
      if(last){const delta=Math.hypot(p.x-last.x,p.z-last.z);if(delta<=2.5)total+=delta;}
      last=p;return total>=threshold;
    },reset(){last=null;run='';room=null;total=0;}};
  }
  function model(state={}){
    const descriptor=state.mapDescriptor||{},bounds=mapBounds(state.worldBounds||descriptor.bounds),locations=(Array.isArray(state.locations)?state.locations:Array.isArray(descriptor.locations)?descriptor.locations:[]).filter(l=>l&&typeof l.id==='string'&&point(l.pos)&&point(l.door)).map(l=>{
      let p=point(l.pos),d=point(l.door),f=l.footprint||{};
      return {id:l.id,name:l.name||l.id,shortName:l.shortName||({hangout:'Hub',gigs:'Gigs'}[l.id])||l.name||l.id,
        pos:p,door:d,w:finite(f.w)?f.w:Math.max(1,(l.r||1)*1.5),d:finite(f.d)?f.d:Math.max(1,(l.r||1)*1.5),yaw:finite(f.yaw)?f.yaw:0,color:l.color||'#88efd1',openArea:!!(f.openArea||l.openArea)};
    });
    const room=typeof state.room==='string'?locations.find(l=>l.id===state.room):null;
    const exact=point(state.player),player=room?room.door:exact;
    const route=points(state.route);
    const endpoint=route.length?route[route.length-1]:null;
    const selected=endpoint&&locations.find(l=>Math.hypot(l.door.x-endpoint.x,l.door.z-endpoint.z)<.8);
    const facing=finite(state.player?.facing)?Math.atan2(Math.sin(state.player.facing),-Math.cos(state.player.facing))*180/Math.PI:0;
    const objective=state.activeJob?activeObjective(state.job):null;
    return {locations,room,player,facing,route:room?[]:(player&&route.length?[player,...route]:route),endpoint:room?null:endpoint,selected,objective,
      bounds,bakedAerial:matchingBakedAerial(descriptor,bounds),revision:String(descriptor.revision||''),river:points(state.riverSamples||descriptor.riverSamples),paths:(Array.isArray(state.paths||descriptor.paths)?state.paths||descriptor.paths:[]).map(points).filter(p=>p.length>1),
      bridges:(Array.isArray(state.bridges||descriptor.bridges)?state.bridges||descriptor.bridges:[]).filter(b=>point(b)).map(b=>({...point(b),angle:finite(b.angle)?b.angle:0})),
      lake:descriptor.lake||{x:12,z:-7,rx:3.7,rz:2.775},dock:descriptor.dock&&finite(descriptor.dock.w)&&finite(descriptor.dock.d)?descriptor.dock:{x:12,z:-5.64,w:1.9,d:2.72},
      areas:Array.isArray(descriptor.areas)?descriptor.areas:[],
      journey:journey(state),runId:state.runId||'',playerName:typeof state.playerName==='string'?state.playerName.slice(0,40):'',day:state.day||1,weather:state.weather||'Weather unknown',energy:finite(state.energy)?state.energy:100,mode:modeValue(state.mode),firstGig:!!state.firstGig,guideStage:state.guideStage||null,newGigs:!!state.newGigs,playing:!!state.playing,blocked:!!state.blocked,noWebGL:!!state.noWebGL};
  }
  // Transform a pointer vector into a bounded normalized circular analog joystick.
  function stickVector(cx,cy,x,y,radius,assist=false){
    const dx=x-cx,dz=y-cy,mag=Math.hypot(dx,dz);
    if(!finite(mag)||mag<2||!(radius>0))return {x:0,z:0,px:0,py:0};
    const limit=Math.min(1,mag/radius),amp=limit<.12?0:(limit-.12)/.88;
    let ux=dx/mag,uz=dz/mag;
    // A narrow cardinal cone helps thumb drift without removing diagonals or
    // changing analog magnitude. The authoritative movement engine still caps speed.
    if(assist){if(Math.abs(uz)<Math.abs(ux)*.2126){ux=Math.sign(ux);uz=0;}else if(Math.abs(ux)<Math.abs(uz)*.2126){uz=Math.sign(uz);ux=0;}}
    return {x:ux*amp,z:uz*amp,px:ux*limit*radius,py:uz*limit*radius};
  }
  function touchPreferences(value={}){value=value&&typeof value==='object'?value:{};return {side:value.side==='right'?'right':'left',size:value.size==='large'?'large':'normal',style:value.style==='dpad'?'dpad':'stick',assist:value.assist!==false};}
  function dpadVector(cx,cy,x,y,radius){const dx=x-cx,dy=y-cy;if(!finite(dx)||!finite(dy)||!(radius>0)||Math.hypot(dx,dy)<radius*.24)return {x:0,z:0};return Math.abs(dx)>Math.abs(dy)?{x:Math.sign(dx),z:0}:{x:0,z:Math.sign(dy)};}
  // Presentation-only target for the current factual coach step. Does not
  // select destinations, create routes, or change movement/camera/game state.
  function coachWorldObjective(coach,room){
    if(!coach?.action||coach.venue)return null;
    const action=coach.action;
    if(action==='gig'||action==='job')return {location:'gigs',interaction:null};
    if(action==='meme')return {location:'home',interaction:room==='home'?'computer':null};
    if(action==='rest')return {location:'home',interaction:room==='home'?'sleep':null};
    if(action==='bank'||action==='market')return {location:action,interaction:room===action?'counter':null};
    return null;
  }
  // Offset only the *displayed* full-map marker when it would cover a pin.
  // The small actual anchor and leader preserve its exact map coordinate.
  function separatePlayerMarker(p,locations,bounds,pxPerUnit){
    if(!p||!(pxPerUnit>0))return p;
    const pins=locations.map(l=>l.pos),near=pins.some(q=>Math.hypot(q.x-p.x,q.z-p.z)*pxPerUnit<24);
    if(!near)return p;
    const gap=30/pxPerUnit,margin=8/pxPerUnit,candidates=[];
    for(let i=0;i<8;i++){let a=i*Math.PI/4,x=p.x+Math.cos(a)*gap,z=p.z+Math.sin(a)*gap;
      if(x<bounds.minX+margin||x>bounds.maxX-margin||z<bounds.minZ+margin||z>bounds.maxZ-margin)continue;
      candidates.push({x,z,score:Math.min(...pins.map(q=>Math.hypot(q.x-x,q.z-z)))});
    }
    return candidates.sort((a,b)=>b.score-a.score)[0]||p;
  }
  function mount(opts={}){
    const doc=opts.document||document,win=doc.defaultView;
    if(typeof opts.getState!=='function')throw new Error('getState is required');
    const host=opts.host||doc.body, byId=id=>doc.getElementById(id);
    doc.body.classList.add('navigation-ready');
    const add=(tag,attrs={},parent)=>{const el=doc.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='text')el.textContent=v;else if(k==='class')el.className=v;else if(k==='html')el.innerHTML=v;else el.setAttribute(k,v);}if(parent)parent.appendChild(el);return el;};
    const svg=(tag,attrs={},parent)=>{const el=doc.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(parent)parent.appendChild(el);return el;};
    const visible=el=>el&&!el.hidden&&el.getClientRects().length>0&&win.getComputedStyle(el).visibility!=='hidden';
    const base=add('div',{id:'yetiNavTools',class:'ynav-tools',hidden:''},host);
    const mini=add('button',{class:'ynav-mini',type:'button','aria-label':'Open Alpine Valley town map','aria-haspopup':'dialog',id:'yetiMiniMap'},base);
    const miniHeader=add('span',{class:'ynav-minihead',html:icon('map',14)+'<span>PLACES</span>'+icon('expand',13)},mini);
    const miniCanvas=add('span',{class:'ynav-mapcanvas'},mini);
    const miniStatus=add('span',{class:'ynav-ministatus',text:'Alpine Valley'},mini);
    const zoom=add('div',{class:'ynav-zoom',role:'group','aria-label':'Camera zoom'},base);
    const zoomIn=add('button',{type:'button',text:'+',title:'Zoom in','aria-label':'Zoom in'},zoom),zoomOut=add('button',{type:'button',text:'−',title:'Zoom out','aria-label':'Zoom out'},zoom);
    zoomIn.onclick=()=>{if(!pane&&!modelNow.blocked){opts.onZoom?.(-1);update(1);}};
    zoomOut.onclick=()=>{if(!pane&&!modelNow.blocked){opts.onZoom?.(1);update(1);}};

    const guide=add('button',{class:'ynav-guide',type:'button','aria-label':'Open first-time player guide',title:'Quick guide',html:icon('help',15)+'<span>Quick guide</span>'},base);
    const coach=add('aside',{class:'ynav-coach',hidden:'','aria-label':'First season guide'},host);
    const coachHead=add('div',{class:'ynav-coach-head'},coach);
    const identity=add('span',{class:'ynav-coach-identity'},coachHead);
    add('span',{class:'ynav-nori-avatar','aria-hidden':'true',html:'<svg viewBox="0 0 32 32" focusable="false"><path d="M5 11 5 5 10 8 13 6 16 2 19 6 22 8 27 5 27 11 30 15 28 17 31 21 27 22 28 25 24 26 21 29 16 28 11 29 8 26 4 25 5 22 1 21 4 17 2 15Z" fill="#f6f3ff"/><path d="M5 11 8 8 10 13 4 17 7 21 4 25 9 22 10 27 16 28 12 25 9 21 11 13Z" fill="#d6daef"/><path d="M27 11 22 9 24 15 28 17 25 19 28 25 23 23 21 29 16 28 20 25 24 21Z" fill="#ececff"/><path d="M8 15 12 12 20 12 24 15 23 20 20 23 16 25 12 23 9 20Z" fill="#8ba3ca"/><path d="M6 24 16 27 26 24 24 29 17 31 8 29Z" fill="#45c9cd"/><path d="M8 27 16 29 24 27 17 31Z" fill="#208a9c"/><path d="M15 29 19 28 20 32 17 32Z" fill="#36b7c3"/><circle cx="12" cy="17" r="1.65" fill="#253653"/><circle cx="20" cy="17" r="1.65" fill="#253653"/><path d="M15 19 17 19 16 20Z" fill="#506789"/><ellipse class="nori-mouth" cx="16" cy="21.5" rx="2.6" ry="1.7" fill="#253653"/></svg>'},identity);
    const coachCount=add('span',{class:'ynav-kicker',text:'FIRST STEPS'},identity);
    const coachHide=add('button',{class:'ynav-coach-skip',type:'button',text:'Skip','aria-label':'Skip first season tutorial tips'},coachHead);
    const coachDots=add('div',{class:'ynav-coach-dots','aria-label':'Tutorial progress'},coach);
    const dotNodes=Array.from({length:8},()=>add('i',{'aria-hidden':'true'},coachDots));
    const coachTitle=add('strong',{class:'ynav-coach-title'},coach);
    const coachBody=add('p',{class:'ynav-coach-text','aria-live':'polite'},coach);
    const firstGig=add('button',{class:'ynav-firstgig',type:'button',text:'First gig →',hidden:'','aria-label':'Walk to Gig Board for your first gig'},coach);
    let currentCoach=null,optionalOffer=null,selectedVenue=null,previousVenue=null,speechTimer=0;const spokenPrompts=new Set();
    function doCoachAction(action){if(action==='start-venue'&&optionalOffer?.venue){selectedVenue=optionalOffer.venue;update(1);return;}if(action==='start-learn'){progress.coreSkipped=false;progress.advancedStarted=true;saveProgress();update(1);return;}if(action==='venue-read'&&currentCoach?.venue){progress.venueSeen[currentCoach.venue]=true;selectedVenue=null;saveProgress();update(1);return;}if(action==='finish'){progress.dismissed=true;saveProgress();update(1);return;}opts.onGuideAction?.(action);}
    firstGig.onclick=()=>{if(currentCoach?.action&&!modelNow.blocked&&!pane)doCoachAction(currentCoach.action);};
    const joystick=add('div',{class:'ynav-stick',hidden:'',role:'group','aria-label':'Movement joystick',id:'yetiJoystick'},host);
    const stickBase=add('div',{class:'ynav-stickbase','aria-hidden':'true'},joystick);
    const directionIcon='<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 3 13 12H3Z"/></svg>';
    for(const dir of ['up','down','left','right'])add('span',{class:'ynav-sticktick '+dir,html:directionIcon},stickBase);
    const stickKnob=add('span',{class:'ynav-knob'},stickBase);
    const pad=add('div',{class:'ynav-dpad','aria-hidden':'true'},joystick);
    for(const dir of ['up','left','right','down'])add('span',{class:'ynav-dpad-dir '+dir,html:directionIcon},pad);
    let touchPrefs=touchPreferences();

    const overlay=add('div',{class:'ynav-overlay',hidden:'',id:'yetiNavigationOverlay'},host);
    const dialog=add('section',{class:'ynav-dialog',role:'dialog','aria-modal':'true','aria-label':'Alpine Valley map'},overlay);
    const heading=add('header',{class:'ynav-dialogheader'},dialog);
    const headingWords=add('div',{},heading);
    const kicker=add('span',{class:'ynav-kicker',text:'ALPINE VALLEY'},headingWords);
    const title=add('h2',{text:'Town map'},headingWords);
    const close=add('button',{class:'ynav-close',type:'button','aria-label':'Close navigation dialog',html:icon('close',21)},heading);
    const mapPane=add('div',{class:'ynav-pane'},dialog);
    const journal=add('section',{class:'ynav-journal','aria-label':'First season objective journal'},mapPane);
    const journalHead=add('div',{class:'ynav-journal-head'},journal);
    add('span',{class:'ynav-kicker',text:'YOUR FIRST STEPS'},journalHead);
    const journalToggle=add('button',{type:'button',class:'ynav-secondary ynav-journal-toggle'},journalHead);
    const journalProgress=add('ol',{class:'ynav-journey-progress','aria-label':'Tutorial milestones'},journal);
    const journalChecks=CORE_LABELS.map(t=>add('li',{text:t},journalProgress));
    const journalTitle=add('h3',{},journal),journalBody=add('p',{},journal),journalReceipt=add('p',{class:'ynav-note',hidden:''},journal),journalWeather=add('p',{class:'ynav-note'},journal);
    const journalAction=add('button',{type:'button',class:'ynav-primary ynav-journey-action'},journal);
    const nextObjective=win.YetiNextObjective?.create({doc,host,journal,openMap:()=>openDialog('map'),runAction:action=>{if(!modelNow.playing||modelNow.blocked)return;closeDialog(false);opts.onGuideAction?.(action);},refresh:()=>update(1)});
    const styleRow=add('div',{class:'ynav-mapstyle'},mapPane);
    const styleStatus=add('span',{class:'ynav-mapstyle-label',text:'Town layout'},styleRow);
    const styleToggle=add('button',{type:'button',class:'ynav-secondary ynav-style-toggle','aria-label':'Change map style','aria-pressed':'false',text:'Satellite'},styleRow);
    const largeCanvas=add('div',{class:'ynav-largecanvas'},mapPane);
    const legend=add('div',{class:'ynav-legend'},mapPane);
    [['player','You'],['route','Your route'],['job','Job stop'],['water','Water'],['bridge','Bridge']].forEach(([c,t])=>{const e=add('span',{class:'ynav-key'},legend);add('i',{class:'ynav-swatch '+c},e);e.append(doc.createTextNode(t));});
    const mapStatus=add('p',{class:'ynav-status','aria-live':'polite'},mapPane);
    const destinations=add('div',{class:'ynav-destinations','aria-label':'Select destination'},mapPane);
    const mapHint=add('p',{class:'ynav-note',text:'Tap a destination or open terrain to walk there. Water crossings use bridges.'},mapPane);
    const mapHelp=add('button',{class:'ynav-secondary ynav-maphelp',type:'button',html:icon('help',15)+' Quick guide'},mapPane);
    const tutorialPane=add('div',{class:'ynav-tutorial',hidden:''},dialog);
    const stepCount=add('div',{class:'ynav-stepcount'},tutorialPane);
    const stepTitle=add('h3',{},tutorialPane),stepBody=add('p',{},tutorialPane);
    const tutorialActions=add('div',{class:'ynav-tutorialchoices'},tutorialPane);
    const stepsDots=add('div',{class:'ynav-dots','aria-hidden':'true'},tutorialPane);
    const navButtons=add('div',{class:'ynav-tutorialnav'},tutorialPane);
    const replay=add('button',{class:'ynav-secondary ynav-replay',type:'button',text:'Replay tutorial'},tutorialPane);
    const skipFirstSteps=add('button',{class:'ynav-secondary ynav-skip-firststeps',type:'button',text:'Skip First Steps'},tutorialPane);
    const skip=add('button',{class:'ynav-secondary',type:'button',text:'Close guide'},navButtons);
    const back=add('button',{class:'ynav-secondary',type:'button',text:'Back'},navButtons);
    const next=add('button',{class:'ynav-primary',type:'button',text:'Next'},navButtons);
    let hiddenRun='',coachRecords={};
    try{
      hiddenRun=win.localStorage.getItem(JOURNEY_KEY)||'';
      const saved=JSON.parse(win.localStorage.getItem(COACH_KEY)||'{}');
      if(saved&&typeof saved==='object'&&!Array.isArray(saved))coachRecords=saved;
    }catch(e){}
    const tracker=createMovementTracker(),bridgeTracker=createBridgeTracker();
    let currentRun='',progress=null;
    function saveProgress(){
      if(!currentRun||!progress)return;
      // Retain at most eight recent runs; no filenames, analytics or game data.
      delete coachRecords[currentRun];coachRecords[currentRun]={started:!!progress.started,moved:!!progress.moved,hidden:!!progress.hidden,extended:!!progress.extended,replay:!!progress.replay,observed:{...(progress.observed||{})},dismissed:!!progress.dismissed,coreSkipped:!!progress.coreSkipped,advancedStarted:!!progress.advancedStarted,core:{...(progress.core||{})},venueSeen:{...(progress.venueSeen||{})}};
      coachRecords=Object.fromEntries(Object.entries(coachRecords).slice(-8));
      try{win.localStorage.setItem(COACH_KEY,JSON.stringify(coachRecords));}catch(e){}
    }
    function skipTutorial(){
      if(!progress||!currentRun)return false;
      progress.hidden=true;selectedVenue=null;hiddenRun=currentRun;try{win.localStorage.setItem(JOURNEY_KEY,hiddenRun);}catch(e){}
      const hidFocused=doc.activeElement===coachHide;saveProgress();update(1);if(hidFocused&&visible(mini))mini.focus({preventScroll:true});return true;
    }
    function toggleCoach(){
      if(!progress||!currentRun)return;
      if(progress.started&&!progress.hidden&&!progress.dismissed&&!progress.coreSkipped){skipTutorial();return;}
      progress.started=true;progress.hidden=false;progress.dismissed=false;progress.coreSkipped=false;if(hiddenRun===currentRun)hiddenRun='';
      try{win.localStorage.setItem(JOURNEY_KEY,hiddenRun);}catch(e){}saveProgress();update(1);
    }
    coachHide.onclick=()=>{
      if(!progress||!currentRun)return;
      if(currentCoach?.venue){progress.venueSeen[currentCoach.venue]=true;selectedVenue=null;}
      else if(['phase','bill','mood','bank','market','complete'].includes(currentCoach?.id)){progress.dismissed=true;selectedVenue=null;}
      else{progress.coreSkipped=true;selectedVenue=null;}
      const focused=doc.activeElement===coachHide;saveProgress();update(1);if(focused&&visible(mini))mini.focus({preventScroll:true});
    };
    function replayTutorial(){if(!modelNow.playing||!currentRun)return false;progress={started:true,moved:false,hidden:false,extended:true,replay:true,observed:{phase:false,bill:false,mood:false,bank:false,market:false},dismissed:false,coreSkipped:false,advancedStarted:false,core:{...(progress?.core||{})},venueSeen:{}};tracker.reset();bridgeTracker.reset();if(hiddenRun===currentRun)hiddenRun='';try{win.localStorage.setItem(JOURNEY_KEY,hiddenRun);}catch(e){}saveProgress();update(1);return true;}
    let inlineLesson=null;function setInlineLesson(card,text){if(!card||!text){inlineLesson?.remove();inlineLesson=null;return;}if(!inlineLesson||!inlineLesson.isConnected||inlineLesson.parentNode!==card){inlineLesson?.remove();inlineLesson=add('p',{class:'ynav-inline-lesson','role':'status','aria-live':'polite'});card.querySelector('h2')?.insertAdjacentElement('afterend',inlineLesson);if(!inlineLesson.isConnected)card.prepend(inlineLesson);}setText(inlineLesson,text);}
    let highlights=[];
    function setHighlights(targets=[]){
      highlights.filter(el=>!targets.includes(el)).forEach(el=>el.classList.remove('ynav-lesson-target'));
      targets.filter(el=>!highlights.includes(el)).forEach(el=>el.classList.add('ynav-lesson-target'));
      highlights=targets;
    }
    function teachHighlights(raw,lesson){
      if(!lesson||lesson.id==='learn-offer'){setInlineLesson();setHighlights();return;}
      const panel=byId('panelScrim'),modal=byId('modalScrim'),dock=byId('homeDock');
      const buttons=el=>el?[...el.querySelectorAll('button:not([disabled])')].filter(visible):[];
      if(modal?.classList.contains('open')){
        const card=byId('modalCard'),title=card?.querySelector('h2')?.textContent||'',b=buttons(card);
        if(lesson.id==='earn'&&title==='Create a meme'){
          const matched=matchedDraft(raw.job);setInlineLesson(card,matched?'Nori · 6/8 · Submit your matched meme to earn Cash.':'Nori · 5/8 · Match an illustration with its caption.');
          const submit=b.find(x=>x.textContent.trim()==='Submit meme');
          if(submit&&matched){setHighlights([submit]);return;}
          const caption=b.filter(x=>x.querySelector('.tx span')?.textContent==='Match your caption to the template.');
          const template=b.filter(x=>x.querySelector('.tx span')?.textContent==='Choose an illustration template.');
          setHighlights(caption.length?caption:template);return;
        }
        setInlineLesson();if(lesson.id==='earn'&&title==='Deliver ice parcels'){setHighlights(b.filter(x=>x.textContent.startsWith('Deliver to ')));return;}
        if(lesson.id==='rest'||lesson.id==='wake'){setHighlights(b.filter(x=>/^Start day 2$/.test(x.textContent.trim())));return;}
        // Never highlight a particular story outcome or force an action.
        setHighlights();return;
      }
      if(panel?.classList.contains('open')){
        const card=byId('panelCard'),title=card?.querySelector('h2')?.textContent||'',b=buttons(card);
        if(title==='Gig Board'&&(lesson.id==='accept'||lesson.id==='move')){
          setInlineLesson(card,'Nori · 3/8 · Accept a free job. Start with a meme.');
          const candidates=b.filter(x=>x.querySelector('.tx b')?.textContent.startsWith('Accept: '));
          const recommended=candidates.find(x=>x.querySelector('.tx b')?.textContent==='Accept: Create a meme')||candidates[0];
          setHighlights(recommended?[recommended]:[]);return;
        }
        if(title==='Gig Board'&&lesson.id==='earn'){
          setInlineLesson(card,'Nori · 4/8 · Follow your accepted job to its location.');
          setHighlights(b.filter(x=>/^(Go to home computer:|Complete active job:)/.test(x.querySelector('.tx b')?.textContent||'')));return;
        }
        setInlineLesson();if(raw.room==='home'||title==='Home'){
          setHighlights(b.filter(x=>lesson.target==='computer'?x.textContent.includes('Use computer'):lesson.target==='sleep'&&x.textContent.includes('Sleep')).slice(0,1));return;
        }
        setHighlights();return;
      }
      setInlineLesson();if(raw.blocked||pane){setHighlights();return;}
      if(lesson.target==='bank-counter'||lesson.target==='market-counter'){const target=buttons(dock).find(x=>lesson.target==='bank-counter'?x.textContent.includes('Bank counter'):x.textContent.includes('Trading desk'));setHighlights(target?[target]:dock?.querySelector('summary')?[dock.querySelector('summary')]:[]);return;}
      if(['phase','bill','mood'].includes(lesson.target)){const ids=lesson.target==='phase'?['statEnergy','statDay']:lesson.target==='bill'?['statWallet']:['statMood','statHeat'];setHighlights(ids.map(byId).filter(visible));return;}
      if(lesson.target==='computer'||lesson.target==='sleep'){
        const target=buttons(dock).find(x=>lesson.target==='computer'?x.textContent.startsWith('Use computer'):x.textContent.trim()==='Sleep');
        setHighlights(target?[target]:dock?.querySelector('summary')?[dock.querySelector('summary')]:[]);return;
      }
      if(lesson.target==='phone'){const phone=byId('phoneBtn');setHighlights(phone&&visible(phone)?[phone]:[]);return;}
      setHighlights(lesson.id==='move'?(visible(joystick)?[joystick]:[]):visible(mini)?[mini]:[]);
    }
    let pane=null,activePointer=null,firstFocus=null,modelNow=model(opts.getState()),lastSignature='',step=0,acc=1,destSignature='',seen=false;
    let mapStyle='satellite',geoKey='',cachedSatellite=null,pendingImage=false,disposed=false;
    try{mapStyle=win.localStorage.getItem('yeti-map-style')==='schematic'?'schematic':'satellite';}catch(e){}
    const bakedCache=createBakedCache((url,loaded,failed)=>{
      const img=new win.Image();img.onload=()=>img.naturalWidth>0&&img.naturalHeight>0&&Math.max(img.naturalWidth,img.naturalHeight)===SATELLITE_SIZE?loaded():failed();img.onerror=failed;img.src=url;
    },()=>{if(!disposed){lastSignature='';update(1);}});
    function renderedStyle(){return mapStyle==='satellite'&&cachedSatellite?'satellite':'schematic';}
    function geometryKey(v){return JSON.stringify([v.bounds,v.revision,v.bakedAerial?.key||'',v.locations,v.river,v.paths,v.bridges,v.lake,v.dock,v.areas]);}
    function updateStyleUI(){
      const style=renderedStyle();
      setText(styleStatus,style==='satellite'?'Actual aerial map · live route':pendingImage?'Loading local aerial…':'Town layout');
      setText(styleToggle,mapStyle==='satellite'?'Schematic':'Satellite');
      styleToggle.setAttribute('aria-pressed',String(mapStyle==='satellite'));
      styleToggle.title=mapStyle==='satellite'?'Switch to schematic map':'Switch to satellite-style map';
    }
    styleToggle.onclick=()=>{mapStyle=mapStyle==='satellite'?'schematic':'satellite';try{win.localStorage.setItem('yeti-map-style',mapStyle);}catch(e){}lastSignature='';update(1);};
    function syncBaked(v){
      // The image is decoded once from the local package. No device WebGL
      // render, terrain rasterization, idle capture or network map service.
      const record=mapStyle==='satellite'&&v.bakedAerial?bakedCache.request(v.bakedAerial):null;
      cachedSatellite=record?.status==='ready'?record.url:null;
      pendingImage=record?.status==='loading';
    }
    const modalInert=new Map();
    function setBackgroundInert(on){
      if(on){for(const el of [base,coach,joystick,...['hud','bottomBar','homeDock','destChevrons','labels','scene'].map(byId)])if(el&&!modalInert.has(el)){modalInert.set(el,el.hasAttribute('inert'));el.setAttribute('inert','');}}
      else{for(const [el,wasInert] of modalInert)if(!wasInert)el.removeAttribute('inert');modalInert.clear();}
    }
    try{seen=win.localStorage.getItem(GUIDE_KEY)==='done';}catch(e){}
    const isTouch=()=>win.matchMedia?.('(pointer: coarse)').matches||win.navigator?.maxTouchPoints>0;
    const saveGuide=()=>{seen=true;guide.classList.remove('ynav-new');try{win.localStorage.setItem(GUIDE_KEY,'done');}catch(e){}};
    const makeMap=(container,large)=>{
      const m=svg('svg',{viewBox:[BOUNDS.minX,BOUNDS.minZ,BOUNDS.maxX-BOUNDS.minX,BOUNDS.maxZ-BOUNDS.minZ].join(' '),preserveAspectRatio:'xMidYMid meet','aria-hidden':'true',class:large?'ynav-svg full':'ynav-svg small'},container);
      const statics=svg('g',{},m),routes=svg('g',{'pointer-events':'none'},m);
      const routeShadow=svg('path',{class:'ynav-route-shadow',fill:'none','stroke-linejoin':'round','stroke-linecap':'round'},routes);
      const routeLine=svg('path',{class:'ynav-route-line',fill:'none','stroke-linejoin':'round','stroke-linecap':'round'},routes);
      const waypoint=svg('g',{class:'ynav-waypoint'},routes);
      svg('circle',{r:1.1,fill:'none',stroke:'#ffce59','stroke-width':.36},waypoint);
      svg('circle',{r:.30,fill:'#ffce59'},waypoint);
      const icons=svg('g',{},m);
      const goal=svg('g',{class:'ynav-goal','pointer-events':'none'},m);
      svg('path',{d:'M0,-1.15 .38,-.38 1.24,-.2 .62,.42 .77,1.25 0,.85 -.77,1.25 -.62,.42 -1.24,-.2 -.38,-.38Z',fill:'#ffd168',stroke:'#103441','stroke-width':.22},goal);
      const heroLeader=svg('path',{class:'ynav-player-leader',fill:'none',stroke:'#ffce59','stroke-width':1.75,'vector-effect':'non-scaling-stroke','pointer-events':'none'},m);
      const heroAnchor=svg('circle',{class:'ynav-player-anchor',r:.34,fill:'#ffce59',stroke:'#103441','stroke-width':.12,'pointer-events':'none'},m);
      const hero=svg('g',{class:'ynav-player','pointer-events':'none'},m);
      svg('circle',{r:2.05,fill:'#f7b341',stroke:'#103441','stroke-width':.4},hero);
      const arrow=svg('path',{d:'M0,-1.6 1.12,1.18 0,.60 -1.12,1.18Z',fill:'#103441',stroke:'#fff9e9','stroke-width':.13},hero);
      const name=svg('text',{x:0,y:3.45,'text-anchor':'middle','font-size':1.3,'font-weight':900,fill:'#fff9e9',stroke:'#103441','stroke-width':.55,'paint-order':'stroke fill'},hero);name.textContent='YOU';
      return {m,statics,routes,routeShadow,routeLine,waypoint,icons,goal,hero,arrow,large,heroLeader,heroAnchor};
    };
    const maps=[makeMap(miniCanvas,false),makeMap(largeCanvas,true)];
    function staticDraw(m,v){
      m.statics.replaceChildren();m.icons.replaceChildren();
      const b=v.bounds,sw=b.maxX-b.minX,sh=b.maxZ-b.minZ,k=symbolScale(b),style=renderedStyle(),aerial=style==='satellite';
      m.k=k;m.m.setAttribute('viewBox',boundsViewBox(b));m.m.dataset.mapStyle=style;
      m.routeShadow.style.strokeWidth=String(.75*k);m.routeLine.style.strokeWidth=String(.42*k);
      m.routeLine.style.strokeDasharray=(1*k)+' '+(.65*k);
      const p=m.statics;
      svg('rect',{x:b.minX,y:b.minZ,width:sw,height:sh,fill:'#c9e0dc'},p);
      const image=aerial?cachedSatellite:null;
      if(image){const img=svg('image',{x:b.minX,y:b.minZ,width:sw,height:sh,preserveAspectRatio:'none',href:image,'pointer-events':'none'},p);img.addEventListener('error',()=>bakedCache.invalidate(v.bakedAerial),{once:true});}
      if(aerial){
        // The real world capture already has terrain, roofs, trees, roads,
        // bridges and water. Do not redraw those as misleading alternatives.
        svg('rect',{x:b.minX,y:b.minZ,width:sw,height:sh,fill:'#153847','fill-opacity':.12,'pointer-events':'none'},p);
      }else{
        for(let x=Math.ceil(b.minX/10)*10;x<b.maxX;x+=10)svg('path',{d:'M'+x+','+b.minZ+'V'+b.maxZ,stroke:'#96b9b7','stroke-opacity':.25,'stroke-width':.1},p);
        for(let z=Math.ceil(b.minZ/10)*10;z<b.maxZ;z+=10)svg('path',{d:'M'+b.minX+','+z+'H'+b.maxX,stroke:'#96b9b7','stroke-opacity':.25,'stroke-width':.1},p);
        if(v.river.length){
          svg('path',{d:pathData(v.river),fill:'none',stroke:'#438caa','stroke-width':2.12,'stroke-linecap':'round','stroke-linejoin':'round'},p);
          svg('path',{d:pathData(v.river),fill:'none',stroke:'#77c7e1','stroke-width':1.68,'stroke-linecap':'round','stroke-linejoin':'round'},p);
        }
        if(v.river.length||v.bridges.length){
          svg('ellipse',{cx:v.lake.x,cy:v.lake.z,rx:v.lake.rx,ry:v.lake.rz,fill:'#77c7e1',stroke:'#438caa','stroke-width':.22},p);
          svg('rect',{x:v.dock.x-v.dock.w/2,y:v.dock.z-v.dock.d/2,width:v.dock.w,height:v.dock.d,rx:.18,fill:'#9c724a',stroke:'#f3d2a0','stroke-width':.14},p);
        }
        for(const road of v.paths){
          svg('path',{d:pathData(road),fill:'none',stroke:'#ab8b75','stroke-opacity':.68,'stroke-width':1.38,'stroke-linejoin':'round','stroke-linecap':'round'},p);
          svg('path',{d:pathData(road),fill:'none',stroke:'#ead2ae','stroke-width':1.12,'stroke-linejoin':'round','stroke-linecap':'round'},p);
        }
        if(v.river.length)svg('path',{d:pathData(v.river),fill:'none',stroke:'#6db9d3','stroke-width':1.52,'stroke-linecap':'round','stroke-linejoin':'round'},p);
        for(const bridge of v.bridges){
          const group=svg('g',{transform:'translate('+bridge.x+' '+bridge.z+') rotate('+(-bridge.angle*180/Math.PI)+')'},p);
          svg('rect',{x:-2.05,y:-.8,width:4.1,height:1.6,rx:.14,fill:'#a17b4a',stroke:'#634a36','stroke-width':.18},group);
          for(let z=-1.55;z<=1.65;z+=.55)svg('path',{d:'M'+z+',-.72v1.44',stroke:'#eac79b','stroke-width':.13},group);
        }
      }
      for(const l of v.locations){
        if(!aerial){
          const box=svg('g',{transform:'translate('+l.pos.x+' '+l.pos.z+') rotate('+(-l.yaw*180/Math.PI)+')'},p);
          svg('rect',{x:-l.w/2,y:-l.d/2,width:l.w,height:l.d,rx:.35,fill:l.openArea?'#ede5cb':l.id==='home'?'#e9b971':'#72a19d',stroke:'#345c62','stroke-width':.23,'stroke-dasharray':l.openArea?'.7 .35':''},box);
          svg('circle',{cx:l.door.x,cy:l.door.z,r:.31,fill:'#fdf0cb',stroke:'#345c62','stroke-width':.13},p);
        }
        const g=svg('g',{transform:'translate('+l.pos.x+' '+l.pos.z+') scale('+k+')','data-location':l.id,class:'ynav-map-location'},m.icons);
        svg('circle',{r:m.large?1.56:1.42,fill:'#103441',stroke:'#eff9e8','stroke-width':.22},g);
        const scale=m.large?.103:.094;
        svg('path',{d:iconPaths[l.id]||iconPaths.map,transform:'scale('+scale+') translate(-12 -12)',fill:'none',stroke:'#c2f8e6','stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'},g);
        if(l.id==='gigs')svg('circle',{class:'ynav-newgig',cx:1.35,cy:-1.35,r:.60,fill:'#ffce59',stroke:'#173841','stroke-width':.19},g);
        if(m.large){const name=svg('text',{x:0,y:2.8,'text-anchor':'middle','font-size':1.1,'font-weight':800,fill:'#f8fff4',stroke:'#163d4b','stroke-width':.48,'paint-order':'stroke fill','pointer-events':'none'},g);name.textContent=l.shortName;svg('circle',{r:2.35,fill:'transparent'},g);}
      }
      if(m.large){
        const n=svg('g',{transform:'translate('+(b.maxX-2.6*k)+' '+(b.minZ+2.6*k)+') scale('+k+')'},p);
        svg('path',{d:'M0,-1 .55,.8 0,.48 -.55,.8Z',fill:'#163d4b',stroke:'#fff9e9','stroke-width':.14},n);
        const label=svg('text',{x:0,y:1.9,'font-size':.95,'text-anchor':'middle',fill:'#fff9e9',stroke:'#163d4b','stroke-width':.35,'paint-order':'stroke fill','font-weight':'800'},n);label.textContent='N';
      }
    }
    function setSvgVisible(el,show){el.style.display=show?'':'none';}
    function dynamicDraw(m,v){
      const d=pathData(v.route);m.routeShadow.setAttribute('d',d);m.routeLine.setAttribute('d',d);
      setSvgVisible(m.waypoint,!!v.endpoint);
      if(v.endpoint)m.waypoint.setAttribute('transform','translate('+v.endpoint.x+' '+v.endpoint.z+') scale('+(m.k||1)+')');
      const loc=v.objective&&v.locations.find(l=>l.id===v.objective.id);
      setSvgVisible(m.goal,!!loc);
      if(loc)m.goal.setAttribute('transform','translate('+(loc.pos.x+1.6*(m.k||1))+' '+(loc.pos.z-1.65*(m.k||1))+') scale('+(m.k||1)+')');
      setSvgVisible(m.hero,!!v.player);
      let offset=false;
      if(v.player){let p=v.player,display=p;
        if(m.large){const r=m.m.getBoundingClientRect(),b=v.bounds;const scale=Math.min(r.width/(b.maxX-b.minX),r.height/(b.maxZ-b.minZ));display=separatePlayerMarker(p,v.locations,b,scale);}
        offset=display.x!==p.x||display.z!==p.z;
        m.hero.setAttribute('transform','translate('+display.x+' '+display.z+') scale('+(m.k||1)+')');m.arrow.setAttribute('transform','rotate('+v.facing+')');
        m.hero.dataset.actualX=String(p.x);m.hero.dataset.actualZ=String(p.z);
        m.heroLeader.setAttribute('d','M'+p.x+' '+p.z+' L'+display.x+' '+display.z);
        m.heroAnchor.setAttribute('cx',p.x);m.heroAnchor.setAttribute('cy',p.z);
      }
      setSvgVisible(m.heroLeader,offset);setSvgVisible(m.heroAnchor,offset);m.offsetActive=offset;
      m.icons.querySelectorAll('[data-location]').forEach(g=>{g.classList.toggle('is-selected',v.selected?.id===g.dataset.location);const want=currentCoach?.target==='bank'?'bank':currentCoach?.target==='market'?'market':currentCoach?.action==='gig'||currentCoach?.action==='job'?'gigs':['meme','rest'].includes(currentCoach?.action)?'home':null;g.classList.toggle('ynav-coach-map-target',g.dataset.location===want);});const badge=m.icons.querySelector('.ynav-newgig');if(badge)setSvgVisible(badge,v.newGigs);
    }
    function setText(el,t){if(el.textContent!==t)el.textContent=t;}
    function releaseStick(){
      if(activePointer===null)return;
      const id=activePointer;activePointer=null;
      try{if(joystick.hasPointerCapture(id))joystick.releasePointerCapture(id);}catch(e){}
      stickKnob.style.setProperty('--sx','0px');stickKnob.style.setProperty('--sy','0px');
      joystick.classList.remove('held');delete joystick.dataset.direction;opts.onJoystick?.(0,0);
    }
    function drive(e){
      const r=joystick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
      if(touchPrefs.style==='dpad'){const v=dpadVector(cx,cy,e.clientX,e.clientY,r.width*.44),direction=v.x<0?'left':v.x>0?'right':v.z<0?'up':v.z>0?'down':'';joystick.dataset.direction=direction;opts.onJoystick?.(v.x,v.z);return;}
      const v=stickVector(cx,cy,e.clientX,e.clientY,r.width*.35,touchPrefs.assist);
      stickKnob.style.setProperty('--sx',v.px+'px');stickKnob.style.setProperty('--sy',v.py+'px');
      opts.onJoystick?.(v.x,v.z);
    }
    joystick.addEventListener('pointerdown',e=>{
      if(e.button!==0&&e.pointerType==='mouse'||activePointer!==null||pane||modelNow.blocked)return;
      e.preventDefault();e.stopPropagation();activePointer=e.pointerId;joystick.classList.add('held');
      try{joystick.setPointerCapture(e.pointerId);}catch(err){}
      drive(e);
    });
    joystick.addEventListener('pointermove',e=>{if(activePointer!==e.pointerId)return;e.preventDefault();e.stopPropagation();drive(e);});
    for(const key of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(key,e=>{if(activePointer!==e.pointerId)return;e.preventDefault();e.stopPropagation();releaseStick();});
    const eventGuard=e=>{e.stopPropagation();};
    for(const el of [base,coach,overlay])for(const key of ['pointerdown','pointerup','click','dblclick','wheel'])el.addEventListener(key,eventGuard);
    function isOpen(){return !!pane;}
    function closeDialog(restore=true){
      if(!pane)return;
      pane=null;overlay.hidden=true;releaseStick();setBackgroundInert(false);
      if(restore&&firstFocus?.isConnected&&visible(firstFocus))firstFocus.focus({preventScroll:true});
      firstFocus=null;update(1);
    }
    function openDialog(which){
      if(!modelNow.playing||modelNow.blocked)return false;
      coach.hidden=true;setHighlights();
      releaseStick();if(!pane)firstFocus=doc.activeElement;
      pane=which;overlay.hidden=false;setBackgroundInert(true);mapPane.hidden=which!=='map';tutorialPane.hidden=which!=='guide';dialog.classList.toggle('ynav-guidepanel',which==='guide');
      dialog.setAttribute('aria-label',which==='map'?'Alpine Valley map':'First-time player guide');
      setText(title,which==='map'?'Town map':'Play your first season');
      setText(kicker,which==='map'?'ALPINE VALLEY':'YETI HUSTLE · FIELD GUIDE');
      if(which==='guide')renderStep();
      else update(1);
      close.focus({preventScroll:true});return true;
    }
    function navigate(id){
      if(!modelNow.locations.some(l=>l.id===id))return;
      closeDialog(false);opts.onDestination?.(id);
    }
    function waypointClick(e){
      if(pane!=='map'||modelNow.room||modelNow.noWebGL||modelNow.blocked)return;
      const m=maps[1].m,matrix=m.getScreenCTM();if(!matrix)return;
      let p=m.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const v=p.matrixTransform(matrix.inverse());
      const bounds=modelNow.bounds;if(v.x<bounds.minX||v.x>bounds.maxX||v.y<bounds.minZ||v.y>bounds.maxZ)return;
      // The engine owns actual validity and user feedback; do not snap or invent a route here.
      closeDialog(false);opts.onWaypoint?.(v.x,v.y);
    }
    maps[1].m.addEventListener('click',e=>{
      const id=e.target.closest?.('[data-location]')?.dataset.location;
      if(id){e.preventDefault();navigate(id);return;}waypointClick(e);
    });
    const STEPS=[
      {title:'Move your Yeti',body:'On touchscreens, drag the joystick or tap open ground. On desktop, click the ground, use WASD or arrow keys. A controller uses the left analogue stick. Press View to open the map, D-pad to choose and A to select. Moving manually cancels an automatic route.',kind:'mode'},
      {title:'Find your way around',body:'Tap the mini-map to see the town destinations. Choose a building or tap a waypoint. Yeti will seek a walkable route and cross rivers by bridge. Tap another destination to change your route.'},
      {title:'Get closer to interact',body:'Walk to an entrance or choose its destination. Inside, approach furniture, counters or gym equipment. Tap an attendant or a prop to access its existing actions. Sit, stand or move on when you’re done.'},
      {title:'Earn money and manage energy',body:'Accept Create a meme at the Gig Board for free. At Home, use the computer, select the image and matching caption, then submit once. Check your Cash and receipt. Each day starts at 100% energy; movement and job acceptance are free. Morning is 100–66%, afternoon 65–31%, night 30–0%.'},
      {title:'Survive thirty days',body:'Sleep at Home or End Day once. Pay 0.40 Cash in nightly expenses. Mood reflects wellbeing; Heat signals shady-job risk. On Day 2, read your first simulated Burner Phone message carefully. Reach Day 30 solvent to win; going broke ends your run. No real funds are spent.'}
    ];
    function renderStep(){
      const item=STEPS[step];
      setText(stepCount,'FIELD GUIDE · '+(step+1)+' / '+STEPS.length);setText(stepTitle,item.title);setText(stepBody,item.body);
      tutorialActions.replaceChildren();stepsDots.replaceChildren();
      if(item.kind==='mode'){
        const hint=add('p',{class:'ynav-note',text:'Try your preferred control mode. You can change it in Settings.'},tutorialActions);
        const choices=[['hybrid','Hybrid'],['tap','Tap / click'],['joystick','Joystick']];
        for(const [value,label] of choices){const b=add('button',{type:'button',class:'ynav-modechoice',text:label,'aria-pressed':String(modelNow.mode===value)},tutorialActions);
          b.onclick=()=>{opts.onMode?.(value);modelNow.mode=value;tutorialActions.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===b)));};}
      }
      for(let i=0;i<STEPS.length;i++)add('i',{class:i===step?'on':''},stepsDots);
      back.disabled=step===0;setText(next,step===STEPS.length-1?'Start exploring':'Next');
    }
    journalToggle.onclick=toggleCoach;
    journalAction.onclick=()=>{const action=currentCoach?.action||optionalOffer?.action||modelNow.journey.action;if(!action)return;closeDialog(false);doCoachAction(action);};
    mini.onclick=()=>openDialog('map');guide.onclick=()=>{step=0;openDialog('guide');};
    if(!seen)guide.classList.add('ynav-new');
    mapHelp.onclick=()=>{step=0;openDialog('guide');};
    next.onclick=()=>{if(step<STEPS.length-1){step++;renderStep();}else{saveGuide();closeDialog();}};
    back.onclick=()=>{if(step>0){step--;renderStep();}};
    skip.onclick=()=>{saveGuide();closeDialog();};
    replay.onclick=()=>{saveGuide();closeDialog(false);replayTutorial();};
    skipFirstSteps.onclick=()=>{saveGuide();closeDialog(false);skipTutorial();};
    close.onclick=()=>{if(pane==='guide')saveGuide();closeDialog();};
    overlay.addEventListener('click',e=>{if(e.target===overlay)close.click();});
    function keyCapture(e){
      if(!pane)return;
      const key=e.key;
      const keys=['Escape','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','w','a','s','d','W','A','S','D','e','E','Enter',' '];
      if(!keys.includes(key))return;
      // Do not let movement, panel shortcuts, or controller synthetic E reach the game while our dialog is active.
      e.stopImmediatePropagation();
      if(key==='Escape'){e.preventDefault();close.click();return;}
      const controls=[...dialog.querySelectorAll('button:not([disabled])')].filter(visible);
      if(!controls.length)return;
      let i=controls.indexOf(doc.activeElement);
      if(key==='Tab'||key.startsWith('Arrow')||/^[wasd]$/i.test(key)){
        e.preventDefault();const delta=key==='Tab'?(e.shiftKey?-1:1):['ArrowLeft','ArrowUp','w','a','W','A'].includes(key)?-1:1;
        controls[(i+delta+controls.length)%controls.length].focus({preventScroll:true});return;
      }
      if(key.toLowerCase()==='e'){e.preventDefault();(controls[Math.max(0,i)]||close).click();}
      // Enter / Space retain native focused-button activation without game's shortcut propagation.
    }
    doc.addEventListener('keydown',keyCapture,true);
    const blur=()=>releaseStick(),visibility=()=>{if(doc.hidden)releaseStick();};
    win.addEventListener('blur',blur);doc.addEventListener('visibilitychange',visibility);
    let previousLayout='';
    function layout(){
      const h=byId('hud'),bottom=byId('bottomBar'),dock=byId('homeDock'),toast=byId('toast');
      const hRect=visible(h)?h.getBoundingClientRect():null;
      const bottomRect=visible(bottom)?bottom.getBoundingClientRect():null;
      const dockRect=visible(dock)?dock.getBoundingClientRect():null;
      const vh=win.innerHeight||640,vw=win.innerWidth||390;
      const top=Math.max(10,(hRect?.bottom||0)+6);
      const toastRect=toast?.classList.contains('show')&&visible(toast)?toast.getBoundingClientRect():null;
      const low=Math.min(bottomRect?.top||vh,dockRect?.top||vh,toastRect&&toastRect.top>vh*.48?toastRect.top:vh);
      const compact=vw<=600&&vw<vh;const side=touchPrefs.side;
      // Portrait left pad may share the Locations row on the opposite side;
      // right pad rises above it. Indoor docks and toast always win.
      const loc=visible(byId('placesBtn'))?byId('placesBtn').getBoundingClientRect():null;const end=visible(byId('endDayBtn'))?byId('endDayBtn').getBoundingClientRect():null;
      const bottomOffset=compact&&!dockRect&&side==='left'&&(!loc||loc.left>=150)&&(!end||end.left>=150)&&!toastRect?Math.max(10,vh-(bottomRect?.bottom||vh)+10):Math.max(9,vh-low+8);
      const available=vh-bottomOffset-top-12;
      const signature=[Math.round(top),Math.round(bottomOffset),vw,vh,touchPrefs.side,touchPrefs.size,touchPrefs.style].join('|');
      if(signature!==previousLayout&&activePointer===null){
        previousLayout=signature;base.style.setProperty('--nav-top',Math.round(top)+'px');
        coach.style.setProperty('--coach-top',Math.round(top)+'px');coach.style.setProperty('--coach-room',Math.max(0,Math.round(vw-(vw<=600?104:178)))+'px');
        joystick.style.setProperty('--nav-bottom',Math.round(bottomOffset)+'px');joystick.style.setProperty('--stick-size',Math.max(84,Math.min(touchPrefs.size==='large'?128:112,available))+'px');joystick.classList.remove('ynav-tight');
      }
      if(!coach.hidden){const stickRect=visible(joystick)?joystick.getBoundingClientRect():null;
        const floor=Math.min(low,stickRect?.top||vh);
        const pad=Math.max(9,Math.round(vh-floor+8)),value=pad+'px';
        if(coach.style.getPropertyValue('--nori-safe-bottom')!==value)coach.style.setProperty('--nori-safe-bottom',value);
      }
    }
    function stopSpeech(){win.clearTimeout(speechTimer);speechTimer=0;delete coach.dataset.speaking;}
    function speakPrompt(){
      if(coach.hidden||!currentCoach){stopSpeech();return;}
      const key=[currentCoach.id,currentCoach.venue||'',coachTitle.textContent,coachBody.textContent].join('|');
      if(spokenPrompts.has(key))return;
      spokenPrompts.add(key);if(spokenPrompts.size>48)spokenPrompts.delete(spokenPrompts.values().next().value);
      stopSpeech();
      if(!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&!doc.body.classList.contains('reduced-motion')){
        void coach.offsetWidth;coach.dataset.speaking='true';speechTimer=win.setTimeout(stopSpeech,1000);
      }
      opts.onCoachPrompt?.();
    }
    function update(dt=.016){
      acc+=Math.max(0,Math.min(.5,finite(dt)?dt:.016));if(acc<.10)return;acc=0;
      const raw=opts.getState()||{}, v=model(raw);modelNow=v;
      const desktopGuide=win.innerWidth>=850&&win.innerWidth>=win.innerHeight,hud=byId('hud');
      if(desktopGuide&&hud&&guide.parentNode!==hud)hud.appendChild(guide);
      else if(!desktopGuide&&guide.parentNode!==base)base.appendChild(guide);
      hud?.classList.toggle('ynav-has-guide',desktopGuide);
      guide.hidden=!v.playing||v.blocked||(win.innerWidth<=600&&win.innerWidth<win.innerHeight);
      if(!v.playing){nextObjective?.hide();stopSpeech();opts.onCoachGuide?.(false);if(pane)closeDialog(false);releaseStick();base.hidden=true;coach.hidden=true;joystick.hidden=true;setHighlights();return;}
      if(currentRun!==v.runId||!progress){
        currentRun=v.runId;spokenPrompts.clear();selectedVenue=null;previousVenue=null;stopSpeech();progress=coachProgress(raw,coachRecords[currentRun],hiddenRun);
        tracker.reset();bridgeTracker.reset();if(progress.started)saveProgress();
      }
      if(progress.started&&!progress.moved&&!progress.hidden){
        if(tracker.sample({...raw,blocked:raw.blocked||!!pane})){progress.moved=true;saveProgress();}
      }else tracker.sample({...raw,blocked:true});
      // Read actual open interfaces; no hint click alone completes a lesson.
      const actualModal=byId('modalScrim')?.classList.contains('open')?byId('modalCard')?.querySelector('h2')?.textContent:'';const actualPanel=byId('panelScrim')?.classList.contains('open')?byId('panelCard')?.querySelector('h2')?.textContent:'';
      if(progress.started&&!progress.hidden){const core=observeCore(raw,progress.core,actualPanel,actualModal);if(bridgeTracker.sample({...raw,blocked:raw.blocked||!!pane}))core.bridge=true;if(JSON.stringify(core)!==JSON.stringify(progress.core)){progress.core=core;saveProgress();}}else bridgeTracker.sample({...raw,blocked:true});
      if(progress.extended&&!progress.hidden&&raw.day>=2){let k=actualModal==='Energy & day phases'?'phase':actualModal==='First nightly settlement'?'bill':actualModal==='Mood & Heat'?'mood':actualPanel==='Frosty Finance Bank'?'bank':actualPanel==='Market'?'market':null;if(k&&!progress.observed[k]){progress.observed[k]=true;saveProgress();}}
      // A genuinely new visited venue may present one tip only when no core
      // or opted-in finance lesson is active. Dismissing a field card doesn't
      // manufacture a fresh arrival or replace it immediately.
      const hereVenue=raw.tutorialVenue||null;
      if(hereVenue!==previousVenue){previousVenue=hereVenue;const preliminary=chooseCoach(raw,progress,isTouch(),null);selectedVenue=!preliminary.field&&venueTip(raw,progress)?hereVenue:null;}
      const lessonPick=chooseCoach(raw,progress,isTouch(),selectedVenue);currentCoach=lessonPick.field;optionalOffer=lessonPick.offer;
      // Existing panels, activities and door transitions take precedence; never
      // put instructional UI on top of them. Existing controls get an outline.
      if(v.blocked&&pane)closeDialog(false);
      const nextPrefs=touchPreferences(raw.touchControls);if(JSON.stringify(nextPrefs)!==JSON.stringify(touchPrefs)){releaseStick();touchPrefs=nextPrefs;previousLayout='';}
      joystick.dataset.side=touchPrefs.side;joystick.dataset.style=touchPrefs.style;joystick.setAttribute('aria-label',touchPrefs.style==='dpad'?'Directional movement pad':'Movement joystick');
      zoom.hidden=!!pane||v.noWebGL;zoomIn.disabled=raw.cameraLevel===.72;zoomOut.disabled=raw.cameraLevel===1.26;
      base.hidden=v.blocked;base.classList.toggle('ynav-stadium-compact',!!v.room);miniHeader.querySelector('span').textContent=v.room?'MAP':'PLACES';joystick.hidden=v.blocked||!!pane||v.noWebGL||!(v.mode==='joystick'||(v.mode==='hybrid'&&isTouch()));
      // The paid stadium gate already gives the first-visit lesson; once admitted,
      // keep marked lesson accessible in Places/journal, not over the pitch.
      coach.hidden=v.blocked||!!pane||!currentCoach||v.room?.id==='stadium';
      firstGig.hidden=!currentCoach?.action;
      if(currentCoach){
        const presentation=coachPresentation(raw,progress,currentCoach),compact=win.innerWidth<=600&&win.innerWidth<win.innerHeight;
        setText(coachCount,presentation.group==='venue'?'NORI · TOWN TIP':currentCoach.id==='learn-offer'?'NORI · CORE DONE':'NORI · '+(presentation.group==='advanced'?'LEARN ':'')+presentation.number+'/'+presentation.total);coachDots.hidden=presentation.group==='venue';
        dotNodes.forEach((dot,i)=>{dot.hidden=i>=presentation.total;dot.classList.toggle('done',!!presentation.done[i]);dot.classList.toggle('na',!!presentation.na[i]);dot.classList.toggle('current',i===presentation.number-1&&currentCoach.id!=='complete'&&currentCoach.id!=='learn-offer');dot.setAttribute('title',(presentation.labels[i]||'')+(presentation.done[i]?' · complete':presentation.na[i]?' · not applicable':''));});
        coachDots.setAttribute('aria-label',presentation.group==='advanced'?'Optional learning step '+presentation.number+' of 5':'Core tutorial step '+presentation.number+' of 8');
        setText(coachTitle,currentCoach.id==='accept'&&!progress.core?.board?'Walk to the Gig Board':currentCoach.id==='earn'&&raw.job?.name==='Create a meme'&&raw.room!=='home'?'Go Home':currentCoach.title);setText(coachBody,coachPrompt(raw,progress,currentCoach,isTouch()));
        // Keep optional compact route assist in the same card; no automatic route.
        firstGig.hidden=!currentCoach.action||(compact&&!!raw.route?.length);
        setText(firstGig,compact&&currentCoach.id==='move'?'Route':currentCoach.label);firstGig.setAttribute('aria-label',currentCoach.label);
        coach.dataset.stage=currentCoach.id;
      }
      opts.onCoachGuide?.(!coach.hidden);speakPrompt();
      if(joystick.hidden)releaseStick();
      teachHighlights(raw,currentCoach);
      if(v.blocked){nextObjective?.hide();return;}
      layout();
      nextObjective?.update(raw,{coachActive:!!currentCoach,blocked:v.blocked,pane:!!pane,globalHidden:!!progress?.hidden});
      const key=geometryKey(v);
      if(key!==geoKey){geoKey=key;cachedSatellite=null;lastSignature='';}
      syncBaked(v);const sig=key+'|'+renderedStyle()+'|'+pendingImage;
      if(sig!==lastSignature){lastSignature=sig;maps.forEach(m=>staticDraw(m,v));updateStyleUI();}
      maps.forEach(m=>{if(!m.large||pane==='map')dynamicDraw(m,v);});
      const j=v.journey,hidden=!progress?.started||!!progress?.hidden||!!progress?.dismissed||!!progress?.coreSkipped;
      const hintLabels={gig:'First gig →',meme:'Finish your meme →',job:'Finish your job →',rest:'Rest at Home →',phone:'Day 2 message →','phase-help':'Inspect Energy & phases →','bill-help':'Review first settlement →','mood-help':'Inspect Mood & Heat →',bank:'Visit Bank →',market:'Visit Market →','venue-read':'Got it','start-venue':'Read location tip','start-learn':'Explore optional lessons',finish:'Keep exploring'};
      // Keep the optional field guide reachable even inside rooms. The coach is
      // a separate nonmodal status panel; the journal remains factual.

      setText(journalToggle,hidden?'Resume hints':'Hide hints');
      journalToggle.setAttribute('aria-pressed',String(hidden));
      const milestones=coreMilestones(raw,progress),jp=coachPresentation(raw,progress,currentCoach||{});journalChecks.forEach((el,i)=>{el.classList.toggle('done',milestones.done[i]);el.classList.toggle('na',milestones.na[i]);el.classList.toggle('current',jp.group==='core'&&!!currentCoach&&i===jp.number-1);el.setAttribute('aria-label',el.textContent+(milestones.done[i]?', complete':milestones.na[i]?', not applicable':', not complete'));});
      const continuedLesson=currentCoach?.action?currentCoach:optionalOffer;
      setText(journalTitle,continuedLesson?.title||j.name);setText(journalBody,continuedLesson?.detail||j.detail);setText(journalWeather,(progress.core?.bridge?'Bridge crossed · ':'')+(v.playerName?v.playerName+' · ':'')+'Day '+v.day+'/30 · '+v.weather+' · '+v.energy+'% energy');
      journalReceipt.hidden=!j.receipt;setText(journalReceipt,j.receipt?'First payment: '+Number(j.receipt.pay).toFixed(2)+' Cash · −'+j.receipt.energyCost+'% energy':'');
      const journalNext=currentCoach?.action||optionalOffer?.action||j.action;journalAction.hidden=!journalNext||!progress?.started||!!progress?.hidden||hidden&&!currentCoach&&!optionalOffer;setText(journalAction,journalNext==='rest'&&v.room?.id==='home'?'Sleep · 0.40 Cash':hintLabels[journalNext]||'Continue');
      const txt=v.noWebGL?'3D fallback · locations':v.room?'You: inside '+v.room.shortName:v.selected?'To '+v.selected.shortName:v.endpoint?'Walking…':'You · Alpine Valley';
      setText(miniStatus,txt);mini.setAttribute('aria-label','Open Alpine Valley town map'+(v.newGigs?' · new gigs available':''));
      setText(mapStatus,v.newGigs&&!v.objective&&!v.room?'New gigs on the board.':v.objective?'Active job: '+v.objective.label:(v.room?'You are inside '+v.room.name+'.':v.endpoint?'Route: '+(v.selected?.name||'selected waypoint'):'You are in Alpine Valley.'));
      setText(mapHint,v.room?'Choose a destination to leave this building and walk there.':v.noWebGL?'3D controls unavailable. Use destination buttons.':'Tap a destination or open terrain to walk there. Water crossings use bridges.');
      const ds=v.locations.map(l=>l.id+l.name).join('|');
      if(ds!==destSignature){destSignature=ds;destinations.replaceChildren();for(const l of v.locations){
        const btn=add('button',{type:'button',class:'ynav-destbutton','aria-label':'Walk to '+l.name,'data-destination':l.id},destinations);
        btn.innerHTML=icon(l.id,17);add('span',{text:l.name},btn);btn.onclick=()=>navigate(l.id);
      }}
      destinations.classList.toggle('ynav-coached-places',!!coachWorldObjective(currentCoach,v.room?.id)&&!hidden);
      destinations.querySelectorAll('[data-destination]').forEach(btn=>{
        const id=btn.dataset.destination,coachTarget=!hidden?coachWorldObjective(currentCoach,v.room?.id)?.location:null;
        const current=(coachTarget||v.objective?.id||nextObjective?.mapTarget())===id;
        btn.classList.toggle('active-job',v.objective?.id===id);btn.classList.toggle('selected',v.selected?.id===id);btn.classList.toggle('ynav-coach-destination',current);
        const name=v.locations.find(l=>l.id===id)?.name||id;
        btn.setAttribute('aria-label','Walk to '+name+(current?' · current objective':''));
        if(current)btn.setAttribute('aria-current','step');else btn.removeAttribute('aria-current');
      });
    }
    function occupiedRects(){
      const arr=[];
      if(visible(base))arr.push(base.getBoundingClientRect());
      if(visible(coach))arr.push(coach.getBoundingClientRect());
      if(visible(joystick))arr.push(joystick.getBoundingClientRect());const nr=nextObjective?.rect();if(nr)arr.push(nr);
      return arr;
    }
    const resize=()=>{acc=1;update(1);};
    win.addEventListener('resize',resize);
    update(1);
    return {update,isOpen,occupiedRects,replayTutorial,skipTutorial,worldObjective:()=>pane||modelNow?.blocked?null:!coach.hidden?coachWorldObjective(currentCoach,modelNow?.room?.id||null):nextObjective?.target()||null,mapDiagnostics:()=>({style:renderedStyle(),source:renderedStyle()==='satellite'?'baked':'schematic',captureCount:0,captureMs:0,pending:pendingImage,bakedCacheEntries:bakedCache.size(),bounds:modelNow.bounds}),openMap:()=>openDialog('map'),openTutorial:()=>{step=0;return openDialog('guide');},close:()=>closeDialog(),
      destroy(){disposed=true;nextObjective?.destroy();stopSpeech();doc.body.classList.remove('navigation-ready');guide.remove();byId('hud')?.classList.remove('ynav-has-guide');opts.onCoachGuide?.(false);closeDialog(false);releaseStick();doc.removeEventListener('keydown',keyCapture,true);doc.removeEventListener('visibilitychange',visibility);win.removeEventListener('blur',blur);win.removeEventListener('resize',resize);setInlineLesson();setHighlights();base.remove();coach.remove();joystick.remove();overlay.remove();}};
  }
  return {mount,create:mount,model,journey,coachProgress,coachState,chooseCoach,venueTip,observeCore,coreMilestones,coachPresentation,coachPrompt,createBridgeTracker,matchedDraft,createMovementTracker,activeObjective,stickVector,touchPreferences,dpadVector,pathData,coachWorldObjective,separatePlayerMarker,BOUNDS,mapBounds,boundsViewBox,symbolScale,captureSatellite,terrainRaster,matchingBakedAerial,createBakedCache};
});
