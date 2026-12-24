/* Contextual, optional conversation: UI and text only. All paid actions remain in
 * the existing game panels. No save/economy imports or state writes. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.YetiContextDialogue=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const freeze=Object.freeze;
  const roles=freeze({
    merchant: ['Trader','I just updated the board. Browse before you buy.','Markets move. Only trade what you can afford to lose.'],
    banker: ['Bank attendant','Good to see you! Here to check your savings?','Savings, lending and loans are different. Read the terms before choosing.'],
    boutique: ['Shop assistant','Come in from the snow. Want to see the outfits?','You can browse without buying anything.'],
    cafe: ['Café attendant','Welcome in! The crew is keeping warm by the fire.','The crew menu shows the cost before you make a choice.'],
    boardClerk: ['Gig attendant','Need a little work today? Check the board.','Accepting a gig is free. Completing it costs the energy shown on the listing.'],
    courier: ['Courier','Morning! These parcels are not going to deliver themselves.','I keep an eye on the bridges when the snow gets heavy.'],
    shopper: ['Shopper','Hello! I’m just looking around today.','I compare the prices before I carry anything home.'],
    customer: ['Customer','Good to see another face in town.','I’m taking my time before I make a decision.'],
    creator: ['Meme creator','I’m thinking up my next caption.','A good image and the right caption tell a better story together.'],
    supporter: ['Football fan','The lounge will be lively today!','I come for the match and the company, not the bets.'],
    trainer: ['Gym regular','A little movement warms up the paws.','Save enough energy for the things you need to do today.'],
    gamer: ['Arcade regular','Fancy seeing you here.','A friendly game is more fun than risking your Cash.'],
    fisher: ['Fisher','The lake is peaceful this morning.','Watch your step near the water. The bridge is the safer crossing.'],
    nightWatch: ['Night watch','Stay warm out there.','The lanterns help me find my way around the valley.'],
    boardReader: ['Gig seeker','There are jobs on the board. Have you looked?','Read the requirements before taking a job.'],
    guest: ['Neighbour','Hello, fellow Yeti!','The fire and a good conversation make a cold day feel cozier.'],
    restingGuest: ['Neighbour','I’m taking a little break.','There’s no need to rush every moment of the day.'],
    socialGuestA: ['Neighbour','Hey, friend!','It’s nice to see a familiar face around town.'],
    socialGuestB: ['Neighbour','How’s the day going?','Come say hello when you’re passing through.']
  });
  const services=freeze({
    bank:freeze({room:'bank',section:'bank',role:'banker',label:'View bank services'}),
    market:freeze({room:'market',section:'market',role:'merchant',label:'Browse trading desk'}),
    shop:freeze({room:'hangout',floor:1,section:'shop',role:'boutique',label:'Browse outfits'}),
    crew:freeze({room:'hangout',floor:1,section:'crew',role:'cafe',label:'View café & crew options'}),
    gym:freeze({room:'hangout',floor:2,section:'gym',role:'trainer',label:'View gym activities'}),
    football:freeze({room:'hangout',floor:2,section:'football',role:'supporter',label:'View football lounge'}),
    games:freeze({room:'hangout',floor:2,section:'games',role:'gamer',label:'View friendly games'}),
    gigs:freeze({room:'gigs',section:'gigs',role:'boardClerk',label:'Browse available gigs'})
  });
  function serviceFor(ctx){
    const service=services[ctx.section];
    if(!service||ctx.room!==service.room)return null;
    if(service.floor&&Number(ctx.floor)!==service.floor)return null;
    return service;
  }
  function model(context){
    const ctx=context||{};
    const service=serviceFor(ctx), role=service?.role||(Object.prototype.hasOwnProperty.call(roles,ctx.role)?ctx.role:'guest');
    const [speaker,greeting,tip]=roles[role];
    let line=greeting;
    if(!service&&ctx.weather==='Freezing'&&['courier','guest','restingGuest','nightWatch','customer'].includes(ctx.role))line='Brr, my paws are cold! Find somewhere warm when you can.';
    else if(!service&&ctx.weather==='Rain'&&['courier','guest','restingGuest','nightWatch','customer'].includes(ctx.role))line='The rain came quickly today. Take care on the paths.';
    return {speaker,greeting:line,tip,service,role};
  }
  function actorKey(ctx){
    return [ctx.room||'outdoor',ctx.floor||0,ctx.section||ctx.role||'guest',Number.isInteger(ctx.actorIndex)?ctx.actorIndex:'counter'].join(':');
  }
  // Contextual seller invitations can appear as a non-blocking prompt, never
  // an auto-open modal. They are bounded to once per approach/day.
  function createLimiter(cooldown=12000){
    const seen=new Map();
    return {offer(ctx,now=Date.now()){
      const day=Number(ctx.day)||1;
      const key=actorKey(ctx),last=seen.get(key);
      if(last&&last.day===day&&now-last.at<cooldown)return false;
      seen.set(key,{day,at:now});
      if(seen.size>64)seen.delete(seen.keys().next().value);
      return true;
    },reset(){seen.clear();}};
  }
  function create(opts){
    if(!opts||!opts.card||!opts.scrim||typeof opts.open!=='function'||typeof opts.close!=='function')throw new Error('Existing game modal callbacks required.');
    const doc=opts.card.ownerDocument;
    let active=null,origin=null,rootNode=null,stage='welcome',busy=false,note=null;
    const limiter=createLimiter();
    function alive(){return active&&rootNode&&rootNode.parentNode===opts.card&&opts.scrim.classList.contains('open');}
    function available(ctx){return typeof opts.isAvailable!=='function'||opts.isAvailable(ctx);}
    function element(tag,cls,txt){const node=doc.createElement(tag);if(cls)node.className=cls;if(txt)node.textContent=txt;return node;}
    function focused(){return rootNode&&Array.from(rootNode.querySelectorAll('button:not([disabled])'))||[];}
    function moveFocus(delta){const bs=focused();if(!bs.length)return false;let index=bs.indexOf(doc.activeElement);if(index<0)index=delta>0?-1:0;bs[(index+delta+bs.length)%bs.length].focus();return true;}
    function restoreFocus(){if(origin&&origin.isConnected&&origin.getClientRects?.().length)origin.focus({preventScroll:true});origin=null;}
    function close(restore=true){
      const ours=alive();
      active=null;rootNode=null;busy=false;note=null;
      if(ours){opts.card.removeAttribute('aria-labelledby');opts.close();if(restore)restoreFocus();else origin=null;}
      return !!ours;
    }
    function chooseService(service){
      if(busy||!alive()||!active)return;
      const ctx=active;
      if(!available(ctx)||serviceFor(ctx)!==service){close();return;}
      busy=true;
      close(false);
      // Only hands off to the existing confirmation/payment flow. Never
      // invokes a purchase, spends energy, changes Mood or grants a reward.
      if(available(ctx))opts.openService?.(service,ctx);
    }
    function render(){
      const ctx=active,m=model(ctx);
      rootNode.replaceChildren();rootNode.className='yeti-context-dialogue';
      const title=element('h2','ycd-title',note?note.title:m.speaker);title.id='yeti-context-dialogue-title';
      rootNode.append(title);opts.card.setAttribute('aria-labelledby',title.id);
      const over=element('p','ycd-eyebrow',ctx.section?'At the counter':'A neighbour says hello');
      if(!note)rootNode.append(over);
      if(note){rootNode.append(element('p','lede ycd-line',note.body));button(note.label||'Close book','bigBtn',()=>close());focused()[0]?.focus({preventScroll:true});return;}
      const p=element('p','lede ycd-line',stage==='welcome'?m.greeting:m.tip);
      rootNode.append(p);
      if(stage==='welcome'){
        if(m.service)button(m.service.label,'bigBtn',()=>chooseService(m.service));
        button(m.service?'Ask for advice':'Chat for a moment',m.service?'bigBtn ghostBtn':'bigBtn',()=>{
          if(!alive()||busy)return;stage='tip';opts.playPose?.(ctx,'talk');render();
        });
      } else {
        if(m.service)button(m.service.label,'bigBtn',()=>chooseService(m.service));
        button('Back to greeting','bigBtn ghostBtn',()=>{if(alive()){stage='welcome';render();}});
      }
      button('Say goodbye','bigBtn ghostBtn',()=>close());
      rootNode.append(element('p','note ycd-note','Conversation is free. Any activity or purchase has its own cost.'));
      const buttons=focused();buttons[0]?.focus({preventScroll:true});
      function button(label,cls,fn){const b=element('button',cls,label);b.type='button';b.onclick=fn;rootNode.append(b);}
    }
    function key(ev){
      if(!alive())return;
      let d=0;
      if(['ArrowDown','ArrowRight'].includes(ev.key))d=1;
      if(['ArrowUp','ArrowLeft'].includes(ev.key))d=-1;
      if(ev.key==='Tab')d=ev.shiftKey?-1:1;
      if(d){ev.preventDefault();ev.stopPropagation();moveFocus(d);}
      else if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();close();}
    }
    function show(context,content){
      if(active&&!alive()){active=null;rootNode=null;busy=false;note=null;}
      if(alive()||!context||!available(context)||opts.scrim.classList.contains('open')||opts.card.dataset.locked)return false;
      const m=model(context);
      if(context.section&&!m.service)return false;
      origin=doc.activeElement;active=Object.assign({},context);stage='welcome';busy=false;note=content||null;
      rootNode=element('div','yeti-context-dialogue');
      opts.card.replaceChildren(rootNode);rootNode.addEventListener('keydown',key);
      opts.open(active); // existing modal class / audio / input guard
      if(!alive()){active=null;rootNode=null;return false;}
      opts.playPose?.(active,note?'read':'greet');render();return true;
    }
    function handlePad(i){
      if(!alive())return false;
      if(i===0){const b=focused().includes(doc.activeElement)?doc.activeElement:focused()[0];b?.click();}
      else if(i===1)close();
      else if(i>=12&&i<=15)moveFocus((i===13||i===15)?1:-1);
      return true;
    }
    return {show,showNote:(context,content)=>show(context,content),close,isOpen:()=>!!alive(),handlePad,offer:limiter.offer,reset:limiter.reset};
  }
  return {model,serviceFor,createLimiter,create,roles,services};
});
