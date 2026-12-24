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
  // Hand-authored original lines. Each role has its own subject, voice and
  // follow-up; all are conversation only, never an activity, purchase or reward.
  const people=freeze({merchant:['Kito','Mara'],banker:['Sable','Ivo'],boutique:['Iris','Lumi'],cafe:['Bram','Mika'],boardClerk:['Pip','Ari'],courier:['Tavi','Ren'],shopper:['Wren','Nim'],customer:['Moss','Dara'],creator:['Juno','Remy'],supporter:['Bo','Nell'],trainer:['Koa','Runa'],gamer:['Pixel','Ember'],fisher:['Finn','Wisp'],nightWatch:['Ash','Edda'],boardReader:['Ski','Otis'],guest:['Juniper','Sol'],restingGuest:['Fern','Niva'],socialGuestA:['Tess','Birch'],socialGuestB:['Hale','Robin']});
  // [Topic, answer, follow-up A, reply A, follow-up B, reply B]
  const stories=freeze({
    merchant:['What do you watch at the desk?','I watch the little price chart, then decide whether the risk fits my Cash. A busy market doesn’t mean I have to trade.','What if prices fall?','Sometimes they do. I leave enough for the nightly bill before I even think about a trade.','Is it free to look?','Of course. Browse the trading desk; nothing is bought until you choose an actual trade.'],
    banker:['How do you plan for tomorrow?','First I look at the wallet balance and what is owed. I like a quiet evening with the rent and food already covered.','Can I look without depositing?','Yes. Open the bank screen to inspect your actual balances and read the costs. You can leave without choosing anything.','What about borrowing?','The lending and loan options have their own rules. Read the displayed terms; a loan is not free Cash.'],
    boutique:['What would suit the snow?','I like a splash of colour against white fur. The fitting mirror is my favourite place to see how an outfit looks.','Can I try a look first?','Yes, preview at the mirror. You can browse without buying.','What if I’m saving Cash?','Keep your current outfit for now. The prices are there if you want to compare later.'],
    cafe:['What makes a cozy evening?','A warm corner and a bit of company. The crew are usually happy to see a familiar face.','Can I just sit?','Look for an available seat. You don’t need to buy a round to say hello.','What does hanging out cost?','The existing crew menu shows the actual activity costs. Take a look before deciding.'],
    boardClerk:['Where should a new Yeti begin?','The board has a few different jobs. The meme job is a friendly first one: choose a picture, match its caption, and submit it at Home.','Does accepting cost Energy?','No, acceptance and walking are free. The listing shows the Energy cost for completing the job.','What if I change my mind?','You can cancel an active job without spending or getting paid for it. Then choose again.'],
    courier:['How is parcel work going?','One stop at a time. I’d rather follow the path and bridge than try to hurry straight across the river.','Where do I check a route?','The town map marks destinations and actual routes. You can choose a different destination if you need to.','What if I cannot finish?','Read the job’s requirements at the board. Only the actual completed job earns its displayed pay.'],
    shopper:['Found anything interesting?','A nice coat caught my eye, but I’m comparing prices before I decide. The window is fun even without a purchase.','What colour do you like?','Something warm against the snow. The mirror is the best place to try a different look.','Are you buying today?','Not necessarily! I’m keeping enough Cash for the evening first.'],
    customer:['What brings you into town?','I came to check the shops and see who is around. Some days a walk is enough for me.','Do you stop at the bank?','Sometimes. I like seeing the actual savings and wallet balances before deciding.','Where do you relax?','The Hub is a nice place to take a breather and inspect the existing activities.'],
    creator:['Any ideas for a meme?','A good caption makes the picture click. I start with the expression, then choose a line that actually fits it.','What if the caption is wrong?','Try another match. A wrong submission is free to retry.','Where can I make one?','Accept the meme gig at the board and use the computer at Home. The real job receipt tells you what you earned.'],
    supporter:['What are you watching today?','I like sitting with the other fans and seeing the score change. It’s the company that makes the match fun.','Do you follow a team?','I cheer for whoever puts in a good shift! I enjoy the teams and scores, not betting.','Where is a good seat?','Look for available seating near the viewing area. Check any existing admission or activity cost before choosing.'],
    trainer:['How do you keep a routine?','A little movement makes a cold morning nicer. But I check how much Energy I have before choosing a workout.','Can I inspect the gym first?','Yes. The gym screen shows actual activities and their requirements. Choose only when you’re ready.','What about a rest day?','There’s no rush. I save enough time for the things I need to do before the nightly bill.'],
    gamer:['What do you play with friends?','I like Friendly Games. A good attempt and a personal best are more satisfying than risking my Cash.','Can I practice?','Look at the existing games or practice options and their actual costs. No wager is needed.','Do you like winning?','Of course, but I’m just as happy to laugh at a silly miss with a friend.'],
    fisher:['Is the lake peaceful?','I like watching the water from the bank. The light changes with the weather; I never get tired of it.','Is the water safe to cross?','Use a bridge when crossing the river. I stay off the water itself.','What do you do at night?','Head toward the lights and somewhere warm. There’s always tomorrow to take another stroll.'],
    nightWatch:['How is the evening going?','I keep an eye on the paths and lanterns. The valley feels different after dark, but the bridges still lead home.','Any advice before bedtime?','Check your Cash, then use the actual bed or sleep option. Rent and food are settled once when the day ends.','What is Heat?','It signals risk. Read the actual choices and remember that risky gigs can have consequences.'],
    boardReader:['Which job are you considering?','I’m reading the pay and Energy requirements. I pick one that fits the time I have left today.','How much is acceptance?','Free. The completion cost is listed on each gig.','What about a meme?','It is a useful first job if available. Head Home to the computer after you accept it.'],
    guest:['What do you love about the valley?','The little things: the lights at night, a walk along the path, a hello from someone I know.','Where should I visit?','The board is useful for work, and the Hub has places to relax. Choose whatever suits your day.','Any tips for settling in?','Take it at your pace. Keep enough Cash for the nightly bill; there is no need to buy every activity.'],
    restingGuest:['Taking a little break?','Yes, it’s nice to stop and watch the snow. I don’t want every moment to be a race.','Can I sit here too?','If there is an available seat, of course. I leave space for others.','What will you do later?','Maybe walk home and get some rest. Tomorrow is another day.'],
    socialGuestA:['What are you up to?','I’m meeting a friend for a quiet chat. A familiar face makes a long day feel a bit shorter.','Who do you see around town?','Couriers, shop visitors and people heading to the board. Everyone has their own little routine.','Where should I head?','Look around the Hub if you feel like company, or take a walk if you prefer quiet.'],
    socialGuestB:['How has your day been?','Not bad! I walked through town and stopped for a moment to take in the view.','Is there a favourite spot?','The outdoor seating is lovely when the weather is gentle. I head indoors when it gets cold.','What are you doing tomorrow?','I’ll see what the day brings. A small plan and enough Cash for the evening keeps me content.']
  });
  const personal=freeze({
    merchant:['I prefer writing a price down before I decide.','I’m patient; there will be another market day.'],banker:['I keep a little list of what needs attention before bed.','I like a budget that leaves room for a quiet walk.'],boutique:['I’m drawn to cool blues and teals.','I love a bright scarf against the winter white.'],cafe:['I’m happiest when the tables are full of friendly faces.','I like the quiet hour before the crowd arrives.'],boardClerk:['I always check that the job details are clear.','It’s satisfying to see someone finish their very first gig.'],courier:['I like delivering a parcel to the right door on the first try.','I remember the landmarks so I rarely lose my way.'],shopper:['I look at the mirror before I make up my mind.','I’m happy to come back another day.'],customer:['I usually stop to say hello even when I’m busy.','A quiet corner is my favourite part of town.'],creator:['I love a clever joke that only needs a few words.','I prefer a funny expression before a complicated caption.'],supporter:['I’m the one who cheers a good pass.','I enjoy hearing everyone compare the teams afterward.'],trainer:['I like to start slowly rather than rush into a workout.','I check the Energy bar before I plan a gym visit.'],gamer:['I’m always trying to improve my own last attempt.','I’m usually the one laughing at the funny mistakes.'],fisher:['I love the still mornings by the lake.','The late afternoon light is my favourite from the bank.'],nightWatch:['I notice when a lantern lights up along the path.','I enjoy seeing the last few people heading home.'],boardReader:['I usually choose the job I can finish comfortably.','I like comparing duties before accepting anything.'],guest:['I remember the small details along my favourite walking route.','I like finding a new corner of town when I have time.'],restingGuest:['I like the sound of a quiet place in winter.','I enjoy watching people pass without rushing anywhere.'],socialGuestA:['I enjoy hearing what someone else has been working on.','I’m always ready for a chat when a friend passes by.'],socialGuestB:['I take the long way when it is a pleasant day.','I like sitting near the lights when the evening gets cold.']
  });
  function signature(ctx){const key=actorKey(ctx)+':'+(Number(ctx.day)||1)+':'+(ctx.phase||'morning')+':'+(ctx.weather||'Snow');let h=2166136261;for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
  function surroundings(ctx){
    const phase=ctx.phase==='night'?'night':ctx.phase==='afternoon'?'afternoon':'morning';const time=phase==='night'?'The lanterns are on now.':phase==='afternoon'?'The afternoon is slipping by.':'It feels like a fresh morning.';
    const weather=ctx.weather==='Rain'?'The rain has made the paths wet.':ctx.weather==='Freezing'?'It’s freezing out there; I’m glad for a warm corner.':'The snow makes everything look a little quieter.';
    const place=ctx.room==='bank'?'I like the calm here at the bank.':ctx.room==='market'?'There is always something to look at in the market.':ctx.room==='hangout'?(Number(ctx.floor)===2?'It’s lively up here near the games and gym.':'I can smell the warmth of the café downstairs.'):'I’m enjoying a little time out in the valley.';
    return {time,weather,place};
  }
  function topic(id,story){return {id,label:story[0],reply:story[1],followups:[{label:story[2],reply:story[3]},{label:story[4],reply:story[5]}]};}
  function model(context){
    const ctx=context||{},service=serviceFor(ctx),role=service?.role||(Object.prototype.hasOwnProperty.call(roles,ctx.role)?ctx.role:'guest');
    const [speaker,greeting,tip]=roles[role],env=surroundings(ctx),seed=signature(ctx),pool=people[role]||people.guest;
    // Stable identity by actor index/location; day/weather changes the line, not their name.
    const identityKey=service?{section:ctx.section,room:ctx.room,floor:ctx.floor}: {role,actorIndex:ctx.actorIndex};const identity=signature({...identityKey,day:1,phase:'morning',weather:'Snow'})%pool.length,name=pool[identity];
    let line=greeting;if(ctx.phase==='night')line='Good evening! '+(service?env.place:env.time);else if(ctx.weather==='Freezing'||ctx.weather==='Rain')line=seed%2?greeting+' '+env.weather:env.weather+' '+greeting;else if(seed%3===0)line=greeting+' '+env.time;
    const local=topic('local',['How’s town today?',env.time+' '+env.weather+' '+env.place,'What do you recommend?',tip,'Thanks for the chat.','Anytime! Take the paths, use the bridges, and enjoy your day.']);
    const story=topic('story',stories[role]||stories.guest);story.reply+=' '+(personal[role]||personal.guest)[identity];return {name,speaker,greeting:line,tip,service,role,topics:[story,local]};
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
    let active=null,origin=null,rootNode=null,turn=null,busy=false,note=null;
    const limiter=createLimiter();
    function alive(){return active&&rootNode&&rootNode.parentNode===opts.card&&opts.scrim.classList.contains('open');}
    function available(ctx){return typeof opts.isAvailable!=='function'||opts.isAvailable(ctx);}
    function element(tag,cls,txt){const node=doc.createElement(tag);if(cls)node.className=cls;if(txt)node.textContent=txt;return node;}
    function focused(){return rootNode&&Array.from(rootNode.querySelectorAll('button:not([disabled])'))||[];}
    function moveFocus(delta){const bs=focused();if(!bs.length)return false;let index=bs.indexOf(doc.activeElement);if(index<0)index=delta>0?-1:0;bs[(index+delta+bs.length)%bs.length].focus();return true;}
    function restoreFocus(){if(origin&&origin.isConnected&&origin.getClientRects?.().length)origin.focus({preventScroll:true});origin=null;}
    function close(restore=true){
      const ours=alive();
      active=null;rootNode=null;busy=false;note=null;turn=null;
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
      const ctx=active,m=model(ctx);rootNode.replaceChildren();rootNode.className='yeti-context-dialogue';
      const title=element('h2','ycd-title',note?note.title:m.name+' · '+m.speaker);title.id='yeti-context-dialogue-title';rootNode.append(title);opts.card.setAttribute('aria-labelledby',title.id);
      if(note){rootNode.append(element('p','lede ycd-line',note.body));button(note.label||'Close book','bigBtn',()=>close());focused()[0]?.focus({preventScroll:true});return;}
      rootNode.append(element('p','ycd-eyebrow',ctx.section?'At the counter':ctx.room==='outdoor'?'Around town':'A neighbour says hello'));
      const conversation=element('div','ycd-conversation');conversation.setAttribute('role','status');conversation.setAttribute('aria-live','polite');
      if(turn?.question)conversation.append(element('p','ycd-you','You: '+turn.question));
      conversation.append(element('p','lede ycd-line',turn?.reply||m.greeting));rootNode.append(conversation);
      const choices=element('div','ycd-choices');rootNode.append(choices);
      if(turn?.topic&&!turn.followup){
        for(const follow of turn.topic.followups)button(follow.label,'bigBtn ghostBtn',()=>reply(follow.label,follow.reply,turn.topic,true),choices);
        button('Ask something else','bigBtn ghostBtn',()=>{if(safe()){turn=null;render();}},choices);
      }else if(turn?.followup){
        button('Keep chatting','bigBtn',()=>{if(safe()){turn=null;opts.playPose?.(ctx,'talk');render();}},choices);
      }else{
        for(const topic of m.topics)button(topic.label,'bigBtn',()=>reply(topic.label,topic.reply,topic,false),choices);
      }
      // Service handoff is always optional and uses the existing authoritative panel.
      if(m.service)button(m.service.label,'bigBtn ycd-service',()=>chooseService(m.service),choices);
      button('Say goodbye','bigBtn ghostBtn',()=>close(),choices);
      rootNode.append(element('p','note ycd-note','Conversation is free. Any activity or purchase has its own cost.'));
      focused()[0]?.focus({preventScroll:true});
      function safe(){if(!alive()||busy)return false;if(!available(ctx)){close();return false;}return true;}
      function reply(question,text,topic,followup){if(!safe())return;turn={question,reply:text,topic,followup};opts.playPose?.(ctx,'talk');render();}
      function button(label,cls,fn,parent=rootNode){const b=element('button',cls,label);b.type='button';b.onclick=fn;parent.append(b);}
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
      if(active&&!alive()){active=null;rootNode=null;busy=false;note=null;turn=null;}
      if(alive()||!context||!available(context)||opts.scrim.classList.contains('open')||opts.card.dataset.locked)return false;
      const m=model(context);
      if(context.section&&!m.service)return false;
      origin=doc.activeElement;active=Object.assign({},context);turn=null;busy=false;note=content||null;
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
  return {model,serviceFor,createLimiter,create,roles,services,stories,actorKey};
});
