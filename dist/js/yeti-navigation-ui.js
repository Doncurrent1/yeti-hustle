/* Yeti Hustle navigation UI: reads live world state, never mutates the save or economy. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.YetiNavigationUI=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const NS='http://www.w3.org/2000/svg', GUIDE_KEY='yeti-nav-guide-v1', JOURNEY_KEY='yeti-nav-journey-v1', COACH_KEY='yeti-nav-coach-v2';
  const BOUNDS={minX:-19.5,maxX:19.5,minZ:-19.5,maxZ:19.5};
  const iconPaths={
    home:'M3 11l9-8 9 8v10h-6v-7H9v7H3Z',
    gigs:'M3 7h18v14H3z M8 7V4h8v3 M3 12h18m-9 0v3',
    bank:'M2 9l10-6 10 6H2Zm4 3v6m6-6v6m6-6v6M3 21h18',
    market:'M3 10l2-6h14l2 6q-2 5-6 1-3 4-6 0-4 4-6-1ZM5 14v7h14v-7',
    hangout:'M5 8h14l2 13H3ZM9 10V6a3 3 0 016 0v4',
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
  function coachProgress(state={},saved={},legacyHiddenRun=''){
    const known=!!saved.started;
    const started=known||state.tutorialFresh===true||(state.tutorialFresh==null&&Number(state.day||1)===1);
    return {started,moved:!!saved.moved,hidden:!!saved.hidden||!!(state.runId&&state.runId===legacyHiddenRun)};
  }
  function coachState(state={},progress={},touch=false){
    if(!progress.started||progress.hidden)return null;
    const day=Number(state.day)||1,paid=!!state.firstPaid;
    const room=state.room, name=state.job?.name, obj=activeObjective(state.job);
    const mode=modeValue(state.mode);
    const control=touch?(mode==='tap'?'Tap open ground to walk.':mode==='joystick'?'Drag the joystick, then release.':'Drag the joystick or tap open ground.'):'Use WASD / arrow keys, click ground, or move the controller stick.';
    if(!progress.moved&&!state.noWebGL&&day===1&&!state.activeJob&&!paid&&!room){
      return {id:'move',number:1,title:'Try moving your Yeti',detail:control+' Walking is free.',action:'gig',label:'Route assist: Gig Board',target:'map'};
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
    return null;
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
    const locations=(Array.isArray(state.locations)?state.locations:[]).filter(l=>l&&typeof l.id==='string'&&point(l.pos)&&point(l.door)).map(l=>{
      let p=point(l.pos),d=point(l.door),f=l.footprint||{};
      return {id:l.id,name:l.name||l.id,shortName:l.shortName||({hangout:'Hub',gigs:'Gigs'}[l.id])||l.name||l.id,
        pos:p,door:d,w:finite(f.w)?f.w:Math.max(1,(l.r||1)*1.5),d:finite(f.d)?f.d:Math.max(1,(l.r||1)*1.5),yaw:finite(f.yaw)?f.yaw:0,color:l.color||'#88efd1'};
    });
    const room=typeof state.room==='string'?locations.find(l=>l.id===state.room):null;
    const exact=point(state.player),player=room?room.door:exact;
    const route=points(state.route);
    const endpoint=route.length?route[route.length-1]:null;
    const selected=endpoint&&locations.find(l=>Math.hypot(l.door.x-endpoint.x,l.door.z-endpoint.z)<.8);
    const facing=finite(state.player?.facing)?Math.atan2(Math.sin(state.player.facing),-Math.cos(state.player.facing))*180/Math.PI:0;
    const objective=state.activeJob?activeObjective(state.job):null;
    return {locations,room,player,facing,route:room?[]:(player&&route.length?[player,...route]:route),endpoint:room?null:endpoint,selected,objective,
      river:points(state.riverSamples),paths:(Array.isArray(state.paths)?state.paths:[]).map(points).filter(p=>p.length>1),
      bridges:(Array.isArray(state.bridges)?state.bridges:[]).filter(b=>point(b)).map(b=>({...point(b),angle:finite(b.angle)?b.angle:0})),
      lake:{x:12,z:-7,rx:3.7,rz:2.775},dock:{x:12,z:-5.64,w:1.9,d:2.72},
      journey:journey(state),runId:state.runId||'',playerName:typeof state.playerName==='string'?state.playerName.slice(0,40):'',day:state.day||1,weather:state.weather||'Weather unknown',energy:finite(state.energy)?state.energy:100,mode:modeValue(state.mode),firstGig:!!state.firstGig,guideStage:state.guideStage||null,newGigs:!!state.newGigs,playing:!!state.playing,blocked:!!state.blocked,noWebGL:!!state.noWebGL};
  }
  // Transform a pointer vector into a bounded normalized circular analog joystick.
  function stickVector(cx,cy,x,y,radius){
    const dx=x-cx,dz=y-cy,mag=Math.hypot(dx,dz);
    if(!finite(mag)||mag<2||!(radius>0))return {x:0,z:0,px:0,py:0};
    const limit=Math.min(1,mag/radius),amp=limit<.12?0:(limit-.12)/.88;
    return {x:dx/mag*amp,z:dz/mag*amp,px:dx/mag*limit*radius,py:dz/mag*limit*radius};
  }
  function mount(opts={}){
    const doc=opts.document||document,win=doc.defaultView;
    if(typeof opts.getState!=='function')throw new Error('getState is required');
    const host=opts.host||doc.body, byId=id=>doc.getElementById(id);
    const add=(tag,attrs={},parent)=>{const el=doc.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='text')el.textContent=v;else if(k==='class')el.className=v;else if(k==='html')el.innerHTML=v;else el.setAttribute(k,v);}if(parent)parent.appendChild(el);return el;};
    const svg=(tag,attrs={},parent)=>{const el=doc.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(parent)parent.appendChild(el);return el;};
    const visible=el=>el&&!el.hidden&&el.getClientRects().length>0&&win.getComputedStyle(el).visibility!=='hidden';
    const base=add('div',{id:'yetiNavTools',class:'ynav-tools',hidden:''},host);
    const mini=add('button',{class:'ynav-mini',type:'button','aria-label':'Open Alpine Valley town map','aria-haspopup':'dialog',id:'yetiMiniMap'},base);
    const miniHeader=add('span',{class:'ynav-minihead',html:icon('map',14)+'<span>MAP</span>'+icon('expand',13)},mini);
    const miniCanvas=add('span',{class:'ynav-mapcanvas'},mini);
    const miniStatus=add('span',{class:'ynav-ministatus',text:'Alpine Valley'},mini);
    const guide=add('button',{class:'ynav-guide',type:'button','aria-label':'Open first-time player guide',html:icon('help',15)+'<span>Quick guide</span>'},base);
    const coach=add('aside',{class:'ynav-coach',hidden:'','aria-label':'First season guide'},host);
    const coachHead=add('div',{class:'ynav-coach-head'},coach);
    const coachCount=add('span',{class:'ynav-kicker',text:'FIRST STEPS'},coachHead);
    const coachHide=add('button',{class:'ynav-coach-skip',type:'button',text:'Hide tips','aria-label':'Hide first season tutorial tips'},coachHead);
    const coachTitle=add('strong',{class:'ynav-coach-title'},coach);
    const coachBody=add('p',{class:'ynav-coach-text','aria-live':'polite'},coach);
    const firstGig=add('button',{class:'ynav-firstgig',type:'button',text:'First gig →',hidden:'','aria-label':'Walk to Gig Board for your first gig'},coach);
    let currentCoach=null;
    firstGig.onclick=()=>{if(currentCoach?.action&&!modelNow.blocked&&!pane)opts.onGuideAction?.(currentCoach.action);};
    const joystick=add('div',{class:'ynav-stick',hidden:'',role:'group','aria-label':'Movement joystick',id:'yetiJoystick'},host);
    const stickBase=add('div',{class:'ynav-stickbase','aria-hidden':'true'},joystick);
    add('span',{class:'ynav-sticktick up',text:'▲'},stickBase);add('span',{class:'ynav-sticktick down',text:'▼'},stickBase);
    add('span',{class:'ynav-sticktick left',text:'◀'},stickBase);add('span',{class:'ynav-sticktick right',text:'▶'},stickBase);
    const stickKnob=add('span',{class:'ynav-knob'},stickBase);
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
    const journalChecks=['Accept','Earn','Sleep','Day 2'].map(t=>add('li',{text:t},journalProgress));
    const journalTitle=add('h3',{},journal),journalBody=add('p',{},journal),journalReceipt=add('p',{class:'ynav-note',hidden:''},journal),journalWeather=add('p',{class:'ynav-note'},journal);
    const journalAction=add('button',{type:'button',class:'ynav-primary ynav-journey-action'},journal);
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
    const skip=add('button',{class:'ynav-secondary',type:'button',text:'Close guide'},navButtons);
    const back=add('button',{class:'ynav-secondary',type:'button',text:'Back'},navButtons);
    const next=add('button',{class:'ynav-primary',type:'button',text:'Next'},navButtons);
    let hiddenRun='',coachRecords={};
    try{
      hiddenRun=win.localStorage.getItem(JOURNEY_KEY)||'';
      const saved=JSON.parse(win.localStorage.getItem(COACH_KEY)||'{}');
      if(saved&&typeof saved==='object'&&!Array.isArray(saved))coachRecords=saved;
    }catch(e){}
    const tracker=createMovementTracker();
    let currentRun='',progress=null;
    function saveProgress(){
      if(!currentRun||!progress)return;
      // Retain at most eight recent runs; no filenames, analytics or game data.
      delete coachRecords[currentRun];coachRecords[currentRun]={started:!!progress.started,moved:!!progress.moved,hidden:!!progress.hidden};
      coachRecords=Object.fromEntries(Object.entries(coachRecords).slice(-8));
      try{win.localStorage.setItem(COACH_KEY,JSON.stringify(coachRecords));}catch(e){}
    }
    function toggleCoach(){
      if(!progress||!currentRun)return;
      if(progress.started&&!progress.hidden){progress.hidden=true;hiddenRun=currentRun;}
      else{progress.started=true;progress.hidden=false;if(hiddenRun===currentRun)hiddenRun='';}
      try{win.localStorage.setItem(JOURNEY_KEY,hiddenRun);}catch(e){}
      const hidFocused=progress.hidden&&doc.activeElement===coachHide;saveProgress();update(1);if(hidFocused&&visible(mini))mini.focus({preventScroll:true});
    }
    coachHide.onclick=toggleCoach;
    let highlights=[];
    function setHighlights(targets=[]){
      highlights.filter(el=>!targets.includes(el)).forEach(el=>el.classList.remove('ynav-lesson-target'));
      targets.filter(el=>!highlights.includes(el)).forEach(el=>el.classList.add('ynav-lesson-target'));
      highlights=targets;
    }
    function teachHighlights(raw,lesson){
      if(!lesson){setHighlights();return;}
      const panel=byId('panelScrim'),modal=byId('modalScrim'),dock=byId('homeDock');
      const buttons=el=>el?[...el.querySelectorAll('button:not([disabled])')].filter(visible):[];
      if(modal?.classList.contains('open')){
        const card=byId('modalCard'),title=card?.querySelector('h2')?.textContent||'',b=buttons(card);
        if(lesson.id==='earn'&&title==='Create a meme'){
          const submit=b.find(x=>x.textContent.trim()==='Submit meme');
          if(submit){setHighlights([submit]);return;}
          const caption=b.filter(x=>x.querySelector('.tx span')?.textContent==='Match your caption to the template.');
          const template=b.filter(x=>x.querySelector('.tx span')?.textContent==='Choose an illustration template.');
          setHighlights(caption.length?caption:template);return;
        }
        if(lesson.id==='earn'&&title==='Deliver ice parcels'){setHighlights(b.filter(x=>x.textContent.startsWith('Deliver to ')));return;}
        if(lesson.id==='rest'||lesson.id==='wake'){setHighlights(b.filter(x=>/^Start day 2$/.test(x.textContent.trim())));return;}
        // Never highlight a particular story outcome or force an action.
        setHighlights();return;
      }
      if(panel?.classList.contains('open')){
        const card=byId('panelCard'),title=card?.querySelector('h2')?.textContent||'',b=buttons(card);
        if(title==='Gig Board'&&(lesson.id==='accept'||lesson.id==='move')){
          const candidates=b.filter(x=>x.querySelector('.tx b')?.textContent.startsWith('Accept: '));
          const recommended=candidates.find(x=>x.querySelector('.tx b')?.textContent==='Accept: Create a meme')||candidates[0];
          setHighlights(recommended?[recommended]:[]);return;
        }
        if(title==='Gig Board'&&lesson.id==='earn'){
          setHighlights(b.filter(x=>/^(Go to home computer:|Complete active job:)/.test(x.querySelector('.tx b')?.textContent||'')));return;
        }
        if(raw.room==='home'||title==='Home'){
          setHighlights(b.filter(x=>lesson.target==='computer'?x.textContent.includes('Use computer'):lesson.target==='sleep'&&x.textContent.includes('Sleep')).slice(0,1));return;
        }
        setHighlights();return;
      }
      if(raw.blocked||pane){setHighlights();return;}
      if(lesson.target==='computer'||lesson.target==='sleep'){
        const target=buttons(dock).find(x=>lesson.target==='computer'?x.textContent.startsWith('Use computer'):x.textContent.trim()==='Sleep');
        setHighlights(target?[target]:[]);return;
      }
      if(lesson.target==='phone'){const phone=byId('phoneBtn');setHighlights(phone&&visible(phone)?[phone]:[]);return;}
      setHighlights(lesson.id==='move'?(visible(joystick)?[joystick]:[]):visible(mini)?[mini]:[]);
    }
    let pane=null,activePointer=null,firstFocus=null,modelNow=model(opts.getState()),lastSignature='',step=0,acc=1,destSignature='',seen=false;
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
      const hero=svg('g',{class:'ynav-player','pointer-events':'none'},m);
      svg('circle',{r:2.05,fill:'#f7b341',stroke:'#103441','stroke-width':.4},hero);
      const arrow=svg('path',{d:'M0,-1.6 1.12,1.18 0,.60 -1.12,1.18Z',fill:'#103441',stroke:'#fff9e9','stroke-width':.13},hero);
      const name=svg('text',{x:0,y:3.45,'text-anchor':'middle','font-size':1.3,'font-weight':900,fill:'#fff9e9',stroke:'#103441','stroke-width':.55,'paint-order':'stroke fill'},hero);name.textContent='YOU';
      return {m,statics,routes,routeShadow,routeLine,waypoint,icons,goal,hero,arrow,large};
    };
    const maps=[makeMap(miniCanvas,false),makeMap(largeCanvas,true)];
    function staticDraw(m,v){
      m.statics.replaceChildren();m.icons.replaceChildren();
      const p=m.statics;
      svg('rect',{x:BOUNDS.minX,y:BOUNDS.minZ,width:39,height:39,rx:1.1,fill:'#c9e0dc'},p);
      // Actual rivers, lake, roads and placed bridge decks, all in the runtime x/z coordinate system.
      for(const d of [-10,0,10]){
        svg('path',{d:'M'+d+',-19.5V19.5 M-19.5,'+d+'H19.5',stroke:'#96b9b7','stroke-opacity':.35,'stroke-width':.1},p);
      }
      if(v.river.length){
        svg('path',{d:pathData(v.river),fill:'none',stroke:'#438caa','stroke-width':2.12,'stroke-linecap':'round','stroke-linejoin':'round'},p);
        svg('path',{d:pathData(v.river),fill:'none',stroke:'#77c7e1','stroke-width':1.68,'stroke-linecap':'round','stroke-linejoin':'round'},p);
      }
      // Lake and dock dimensions mirror the existing world geometry in index.html.
      if(v.river.length||v.bridges.length){
        svg('ellipse',{cx:v.lake.x,cy:v.lake.z,rx:v.lake.rx,ry:v.lake.rz,fill:'#77c7e1',stroke:'#438caa','stroke-width':.22},p);
        svg('rect',{x:v.dock.x-v.dock.w/2,y:v.dock.z-v.dock.d/2,width:v.dock.w,height:v.dock.d,rx:.18,fill:'#9c724a',stroke:'#f3d2a0','stroke-width':.14},p);
      }
      for(const road of v.paths){
        svg('path',{d:pathData(road),fill:'none',stroke:'#ab8b75','stroke-opacity':.68,'stroke-width':1.38,'stroke-linejoin':'round','stroke-linecap':'round'},p);
        svg('path',{d:pathData(road),fill:'none',stroke:'#ead2ae','stroke-width':1.12,'stroke-linejoin':'round','stroke-linecap':'round'},p);
      }
      // Keep water visibly nonwalkable even where an authored trail overlaps outside a bridge.
      if(v.river.length)svg('path',{d:pathData(v.river),fill:'none',stroke:'#6db9d3','stroke-width':1.52,'stroke-linecap':'round','stroke-linejoin':'round'},p);
      for(const b of v.bridges){
        const group=svg('g',{transform:'translate('+b.x+' '+b.z+') rotate('+(-b.angle*180/Math.PI)+')'},p);
        svg('rect',{x:-2.05,y:-.8,width:4.1,height:1.6,rx:.14,fill:'#a17b4a',stroke:'#634a36','stroke-width':.18},group);
        for(let z=-1.55;z<=1.65;z+=.55)svg('path',{d:'M'+z+',-.72v1.44',stroke:'#eac79b','stroke-width':.13},group);
      }
      for(const l of v.locations){
        const box=svg('g',{transform:'translate('+l.pos.x+' '+l.pos.z+') rotate('+(-l.yaw*180/Math.PI)+')'},p);
        svg('rect',{x:-l.w/2,y:-l.d/2,width:l.w,height:l.d,rx:.35,fill:l.id==='home'?'#e9b971':'#72a19d',stroke:'#345c62','stroke-width':.23},box);
        svg('circle',{cx:l.door.x,cy:l.door.z,r:.31,fill:'#fdf0cb',stroke:'#345c62','stroke-width':.13},p);
        const g=svg('g',{transform:'translate('+l.pos.x+' '+l.pos.z+')','data-location':l.id,class:'ynav-map-location'},m.icons);
        svg('circle',{r:m.large?1.56:1.42,fill:'#103441',stroke:'#eff9e8','stroke-width':.19},g);
        const scale=m.large?.103:.094;
        svg('path',{d:iconPaths[l.id]||iconPaths.map,transform:'scale('+scale+') translate(-12 -12)',fill:'none',stroke:'#c2f8e6','stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'},g);
        if(l.id==='gigs')svg('circle',{class:'ynav-newgig',cx:1.35,cy:-1.35,r:.60,fill:'#ffce59',stroke:'#173841','stroke-width':.19},g);
        // Label icons on the expanded map; list buttons are equivalent accessible targets.
        if(m.large){const name=svg('text',{x:0,y:2.8,'text-anchor':'middle','font-size':1.1,'font-weight':800,fill:'#163d4b',stroke:'#eaf6f1','stroke-width':.37,'paint-order':'stroke fill','pointer-events':'none'},g);name.textContent=l.shortName;svg('circle',{r:2.35,fill:'transparent'},g);}
      }
      if(m.large){
        const n=svg('g',{transform:'translate(17 -17)'},p);
        svg('path',{d:'M0,-1 .55,.8 0,.48 -.55,.8Z',fill:'#163d4b'},n);
        const label=svg('text',{x:0,y:1.9,'font-size':.95,'text-anchor':'middle',fill:'#163d4b','font-weight':'800'},n);label.textContent='N';
      }
    }
    function setSvgVisible(el,show){el.style.display=show?'':'none';}
    function dynamicDraw(m,v){
      const d=pathData(v.route);m.routeShadow.setAttribute('d',d);m.routeLine.setAttribute('d',d);
      setSvgVisible(m.waypoint,!!v.endpoint);
      if(v.endpoint)m.waypoint.setAttribute('transform','translate('+v.endpoint.x+' '+v.endpoint.z+')');
      const loc=v.objective&&v.locations.find(l=>l.id===v.objective.id);
      setSvgVisible(m.goal,!!loc);
      if(loc)m.goal.setAttribute('transform','translate('+(loc.pos.x+1.6)+' '+(loc.pos.z-1.65)+')');
      setSvgVisible(m.hero,!!v.player);
      if(v.player){m.hero.setAttribute('transform','translate('+v.player.x+' '+v.player.z+')');m.arrow.setAttribute('transform','rotate('+v.facing+')');}
      m.icons.querySelectorAll('[data-location]').forEach(g=>g.classList.toggle('is-selected',v.selected?.id===g.dataset.location));const badge=m.icons.querySelector('.ynav-newgig');if(badge)setSvgVisible(badge,v.newGigs);
    }
    function setText(el,t){if(el.textContent!==t)el.textContent=t;}
    function releaseStick(){
      if(activePointer===null)return;
      const id=activePointer;activePointer=null;
      try{if(joystick.hasPointerCapture(id))joystick.releasePointerCapture(id);}catch(e){}
      stickKnob.style.setProperty('--sx','0px');stickKnob.style.setProperty('--sy','0px');
      joystick.classList.remove('held');opts.onJoystick?.(0,0);
    }
    function drive(e){
      const r=stickBase.getBoundingClientRect(),v=stickVector(r.left+r.width/2,r.top+r.height/2,e.clientX,e.clientY,r.width*.35);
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
      if(v.x<BOUNDS.minX||v.x>BOUNDS.maxX||v.y<BOUNDS.minZ||v.y>BOUNDS.maxZ)return;
      // The engine owns actual validity and user feedback; do not snap or invent a route here.
      closeDialog(false);opts.onWaypoint?.(v.x,v.y);
    }
    maps[1].m.addEventListener('click',e=>{
      const id=e.target.closest?.('[data-location]')?.dataset.location;
      if(id){e.preventDefault();navigate(id);return;}waypointClick(e);
    });
    const STEPS=[
      {title:'Move your Yeti',body:'On touchscreens, drag the joystick or tap open ground. On desktop, click the ground, use WASD or arrow keys. A controller uses the left analogue stick. Press View to open the map, D-pad to choose and A to select. Moving manually cancels an automatic route.',kind:'mode'},
      {title:'Find your way around',body:'Tap the mini-map to see all five destinations. Choose a building or tap a waypoint. Yeti will seek a walkable route and cross rivers by bridge. Tap another destination to change your route.'},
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
    journalAction.onclick=()=>{const action=modelNow.journey.action||currentCoach?.action;if(!action)return;closeDialog(false);opts.onGuideAction?.(action);};
    mini.onclick=()=>openDialog('map');guide.onclick=()=>{step=0;openDialog('guide');};
    if(!seen)guide.classList.add('ynav-new');
    mapHelp.onclick=()=>{step=0;openDialog('guide');};
    next.onclick=()=>{if(step<STEPS.length-1){step++;renderStep();}else{saveGuide();closeDialog();}};
    back.onclick=()=>{if(step>0){step--;renderStep();}};
    skip.onclick=()=>{saveGuide();closeDialog();};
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
      const top=Math.max(10,(hRect?.bottom||0)+8);
      const toastRect=toast?.classList.contains('show')&&visible(toast)?toast.getBoundingClientRect():null;
      const low=Math.min(bottomRect?.top||vh,dockRect?.top||vh,toastRect&&toastRect.top>vh*.48?toastRect.top:vh);
      const bottomOffset=Math.max(9,vh-low+8);
      const signature=[Math.round(top),Math.round(bottomOffset),vw,vh].join('|');
      if(signature!==previousLayout&&activePointer===null){
        previousLayout=signature;base.style.setProperty('--nav-top',Math.round(top)+'px');
        coach.style.setProperty('--coach-top',Math.round(top)+'px');coach.style.setProperty('--coach-room',Math.max(0,Math.round(vw-(vw<=600?128:178)))+'px');
        joystick.style.setProperty('--nav-bottom',Math.round(bottomOffset)+'px');joystick.classList.toggle('ynav-tight',low-top<210);
      }
    }
    function update(dt=.016){
      acc+=Math.max(0,Math.min(.5,finite(dt)?dt:.016));if(acc<.10)return;acc=0;
      const raw=opts.getState()||{}, v=model(raw);modelNow=v;
      if(!v.playing){if(pane)closeDialog(false);releaseStick();base.hidden=true;coach.hidden=true;joystick.hidden=true;setHighlights();return;}
      if(currentRun!==v.runId||!progress){
        currentRun=v.runId;progress=coachProgress(raw,coachRecords[currentRun],hiddenRun);
        tracker.reset();if(progress.started)saveProgress();
      }
      if(progress.started&&!progress.moved&&!progress.hidden){
        if(tracker.sample({...raw,blocked:raw.blocked||!!pane})){progress.moved=true;saveProgress();}
      }else tracker.sample({...raw,blocked:true});
      currentCoach=coachState(raw,progress,isTouch());
      // Existing panels, activities and door transitions take precedence; never
      // put instructional UI on top of them. Existing controls get an outline.
      if(v.blocked&&pane)closeDialog(false);
      base.hidden=v.blocked;joystick.hidden=v.blocked||!!pane||v.noWebGL||!(v.mode==='joystick'||(v.mode==='hybrid'&&isTouch()));
      coach.hidden=v.blocked||!!pane||!currentCoach;
      firstGig.hidden=!currentCoach?.action;
      if(currentCoach){
        setText(coachCount,'FIRST STEPS · '+currentCoach.number+'/5');
        setText(coachTitle,currentCoach.title);setText(coachBody,currentCoach.detail);
        setText(firstGig,currentCoach.label);firstGig.setAttribute('aria-label',currentCoach.label);
        coach.dataset.stage=currentCoach.id;
      }
      if(joystick.hidden)releaseStick();
      teachHighlights(raw,currentCoach);
      if(v.blocked)return;
      layout();
      const sig=JSON.stringify([v.locations,v.river,v.paths,v.bridges]);
      if(sig!==lastSignature){lastSignature=sig;maps.forEach(m=>staticDraw(m,v));}
      maps.forEach(m=>{if(!m.large||pane==='map')dynamicDraw(m,v);});
      const j=v.journey,hidden=!progress?.started||!!progress?.hidden;
      const hintLabels={gig:'First gig →',meme:'Finish your meme →',job:'Finish your job →',rest:'Rest at Home →',phone:'Day 2 message →'};
      // Keep the optional field guide reachable even inside rooms. The coach is
      // a separate nonmodal status panel; the journal remains factual.
      guide.hidden=false;
      setText(journalToggle,hidden?'Resume hints':'Hide hints');
      journalToggle.setAttribute('aria-pressed',String(hidden));
      journalChecks.forEach((el,i)=>{el.classList.toggle('done',j.done[i]);el.classList.toggle('current',i===j.step);el.setAttribute('aria-label',el.textContent+(j.done[i]?', complete':i===j.step?', current':', not complete'));});
      const continuedLesson=!j.action&&currentCoach?.action?currentCoach:null;
      setText(journalTitle,continuedLesson?.title||j.name);setText(journalBody,continuedLesson?.detail||j.detail);setText(journalWeather,(v.playerName?v.playerName+' · ':'')+'Day '+v.day+'/30 · '+v.weather+' · '+v.energy+'% energy');
      journalReceipt.hidden=!j.receipt;setText(journalReceipt,j.receipt?'First payment: '+Number(j.receipt.pay).toFixed(2)+' Cash · −'+j.receipt.energyCost+'% energy':'');
      const journalNext=j.action||currentCoach?.action;journalAction.hidden=!journalNext||hidden;setText(journalAction,journalNext==='rest'&&v.room?.id==='home'?'Sleep · 0.40 Cash':hintLabels[journalNext]||'Continue');
      const txt=v.noWebGL?'3D fallback · locations':v.room?'You: inside '+v.room.shortName:v.selected?'To '+v.selected.shortName:v.endpoint?'Walking…':'You · Alpine Valley';
      setText(miniStatus,txt);mini.setAttribute('aria-label','Open Alpine Valley town map'+(v.newGigs?' · new gigs available':''));
      setText(mapStatus,v.newGigs&&!v.objective&&!v.room?'New gigs on the board.':v.objective?'Active job: '+v.objective.label:(v.room?'You are inside '+v.room.name+'.':v.endpoint?'Route: '+(v.selected?.name||'selected waypoint'):'You are in Alpine Valley.'));
      setText(mapHint,v.room?'Choose a destination to leave this building and walk there.':v.noWebGL?'3D controls unavailable. Use destination buttons.':'Tap a destination or open terrain to walk there. Water crossings use bridges.');
      const ds=v.locations.map(l=>l.id+l.name).join('|');
      if(ds!==destSignature){destSignature=ds;destinations.replaceChildren();for(const l of v.locations){
        const btn=add('button',{type:'button',class:'ynav-destbutton','aria-label':'Walk to '+l.name,'data-destination':l.id},destinations);
        btn.innerHTML=icon(l.id,17);add('span',{text:l.name},btn);btn.onclick=()=>navigate(l.id);
      }}
      destinations.querySelectorAll('[data-destination]').forEach(btn=>{
        const id=btn.dataset.destination;btn.classList.toggle('active-job',v.objective?.id===id);btn.classList.toggle('selected',v.selected?.id===id);
      });
    }
    function occupiedRects(){
      const arr=[];
      if(visible(base))arr.push(base.getBoundingClientRect());
      if(visible(coach))arr.push(coach.getBoundingClientRect());
      if(visible(joystick))arr.push(joystick.getBoundingClientRect());
      return arr;
    }
    const resize=()=>{acc=1;update(1);};
    win.addEventListener('resize',resize);
    update(1);
    return {update,isOpen,occupiedRects,openMap:()=>openDialog('map'),openTutorial:()=>{step=0;return openDialog('guide');},close:()=>closeDialog(),
      destroy(){closeDialog(false);releaseStick();doc.removeEventListener('keydown',keyCapture,true);doc.removeEventListener('visibilitychange',visibility);win.removeEventListener('blur',blur);win.removeEventListener('resize',resize);setHighlights();base.remove();coach.remove();joystick.remove();overlay.remove();}};
  }
  return {mount,create:mount,model,journey,coachProgress,coachState,createMovementTracker,activeObjective,stickVector,pathData,BOUNDS};
});
