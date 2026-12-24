const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),dir=path.resolve(__dirname,'../dist'),out=process.env.SHOTS||'/tmp/yeti-cafe-match-evidence';
(async()=>{const sp=process.env.YETI_CHROMIUM_MODULE?(await import(process.env.YETI_CHROMIUM_MODULE)).default:null;
 const server=http.createServer((req,res)=>{try{let p=path.resolve(dir,'.'+decodeURIComponent(req.url.split('?')[0]));if(p===dir)p=path.join(dir,'index.html');if(!p.startsWith(dir+path.sep))throw Error('invalid');res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg','.json':'application/json'})[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));}catch(e){res.statusCode=404;res.end('not found');}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let b;
 try{b=await chromium.launch({executablePath:sp?await sp.executablePath():process.env.CHROMIUM_EXECUTABLE,args:[...(sp?sp.args:[]),'--enable-unsafe-swiftshader','--mute-audio'],headless:true});
 const c=await b.newContext({viewport:{width:process.env.DESKTOP?1280:390,height:process.env.DESKTOP?800:844},hasTouch:!process.env.DESKTOP,isMobile:!process.env.DESKTOP,deviceScaleFactor:1,reducedMotion:'no-preference'});await c.addInitScript(()=>{window.AudioContext=window.webkitAudioContext=undefined;localStorage.setItem('yeti-display',JSON.stringify({graphics:'lite',motion:false,shadows:false}));const r=requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>fn.name==='animate'?0:r(fn);});
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));await p.route('https://**/*',r=>r.abort());await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});
 const wait=expr=>p.waitForFunction(expr,{},{timeout:120000});const click=async sel=>{const l=typeof sel==='string'?p.locator(sel):sel;await l.waitFor({state:'visible',timeout:120000});await l.click({timeout:30000});await p.evaluate(()=>navigationUI?.update(1));};
 const btn=(name)=>p.getByRole('button',{name,exact:true});const shot=async name=>{fs.mkdirSync(out,{recursive:true});await p.evaluate(()=>{for(let i=0;i<24;i++)updateCameraRig(.06);renderer.render(scene,camera);});await p.screenshot({path:path.join(out,name+'.png')});};
 const econ=()=>p.evaluate(()=>JSON.stringify({cash:S.wallet,E:S.energy,day:S.day,receipt:S.receipts,side:S.livelihoods?.receipts||[]}));
 const env=()=>({day:S.day,phase:phaseForEnergy(S.energy),weather:S.weather,room:activeRoom,player:yeti,reducedMotion,playing,camera,frameDt:.016,graphicsLow:true});
 async function route(){for(let leg=0;leg<8;leg++){await wait('!doorTransitionActive');await p.evaluate(()=>{livingNPCs?.update(.1,{day:S.day,phase:phaseForEnergy(S.energy),weather:S.weather,room:activeRoom,player:yeti,reducedMotion,playing,camera,frameDt:.016,graphicsLow:true});navigationUI.update(1)});if(!await p.evaluate(()=>!!walkTarget))return;const data=await p.evaluate(()=>{let n=0,bad=0;while(walkTarget&&!doorTransitionActive&&n<6000){updateAutoMovement(1/60);if(!activeRoom&&!outdoorRouter.free(yeti.position.x,yeti.position.z))bad++;if(n%6===0)navigationUI.update(.11);n++;}return {n,bad}});A(data.n<6000&&data.bad===0,JSON.stringify(data));}throw Error('route chain');}
 await click('#playBtn');await wait('playing&&!window.__noWebGL');await wait('!startRevealActive');await p.evaluate(()=>{navigationUI.skipTutorial();navigationUI.update(1)});const base=await econ();
 await click('#yetiMiniMap');await click('[data-destination="hangout"]');await route();await wait('activeRoom?.userData.id==="hangout"&&activeRoom.userData.floor===1&&!doorTransitionActive');
 await click('#homeDock summary');await click('#homeDock [data-station="cafe-shift"]');await route();await wait('document.querySelector("#modalCard h2")?.textContent==="Café shift"');
 // No visitors yet: barista counter fallback is labelled truthfully, cancel uncharged.
 let initial=await p.evaluate(()=>livingNPCs.customerFlowSnapshot());console.log('initial',initial);
 await click(btn('Take the order'));A(await p.evaluate(()=>sideVisit.cafeOrder&&!sideVisit.cafeOrder.prepared));
 if(await p.evaluate(()=>!sideVisit.cafeOrder.customer))A.match(await p.locator('.sideOrder strong').innerText(),/Barista counter request/);
 await click(btn('Cancel / back'));A.equal(await econ(),base);
 await click('#homeDock summary');await click('#homeDock [data-station="cafe-shift"]');await route();await wait('document.querySelector("#modalCard h2")?.textContent==="Café shift"');
 // Wait for an actual rendered NPC in an order dwell. No synthetic actor or save mutation.
 let ready=await p.evaluate(()=>{for(let i=0;i<1200;i++){livingNPCs.update(.1,{day:S.day,phase:phaseForEnergy(S.energy),weather:S.weather,room:activeRoom,player:yeti,reducedMotion:false,playing,camera,frameDt:.016,graphicsLow:true});let row=livingNPCs.snapshot().active.find(a=>a.flow==='cafe'&&!a.ordered&&a.rendered&&a.stage==='order'&&a.mode==='dwell');if(row)return row;}return null;});A(ready,'real customer did not reach order');console.log('actual waiting customer',ready);
 await click(btn('Take the order'));const ticket=await p.evaluate(()=>sideVisit.cafeOrder.customer);A(ticket?.token);A(await p.evaluate(t=>livingNPCs.cafeOrderValid(t),ticket.token));A.equal(await p.locator('.sideOrder strong').innerText(),await p.evaluate(()=> 'Waiting customer asks for '+sideVisit.cafeOrder.request));
 const matched=await p.evaluate(()=>sideVisit.cafeOrder.request),wrong=await p.evaluate(()=>YetiSideSkill.MENU.find(x=>x!==sideVisit.cafeOrder.request));
 await click(btn(wrong));A(await btn('Prepare the cup').isDisabled());A.match(await p.locator('.sideOrder .note').innerText(),/Try again/);A.equal(await econ(),base);
 await click(btn(matched));A(!(await btn('Prepare the cup').isDisabled()));await shot('390-order-match');await click(btn('Prepare the cup'));
 A.equal(await econ(),base);A(await p.evaluate(t=>livingNPCs.cafeOrderValid(t),ticket.token));
 // The reserved visit survives actual worker frames and is not paid until Serve.
 await p.evaluate(()=>{for(let i=0;i<100;i++)livingNPCs.update(.1,{day:S.day,phase:phaseForEnergy(S.energy),weather:S.weather,room:activeRoom,player:yeti,reducedMotion:false,playing,camera,frameDt:.016,graphicsLow:true})});
 A(await p.evaluate(t=>livingNPCs.cafeOrderValid(t),ticket.token));await shot('390-order-prepared');await click(btn('Serve the customer'));
 const paid=await p.evaluate(()=>({cash:S.wallet,E:S.energy,side:S.livelihoods.receipts,flow:livingNPCs.customerFlowSnapshot(),actors:livingNPCs.snapshot().active}));console.log('served',JSON.stringify(paid));A.equal(paid.E,85);A.equal(paid.cash,JSON.parse(base).cash+.45);A.equal(paid.side.length,1);A.equal(paid.side[0].kind,'cafe');A(await p.evaluate(t=>!livingNPCs.cafeOrderValid(t),ticket.token));
 A(paid.actors.some(a=>a.flow==='cafe'&&a.visit===ticket.visit&&a.ordered&&a.stage==='collect'),'served actor starts collection');
 // Same-day shift blocked; exact receipt remains.
 A.match(await p.evaluate(()=>YetiLivelihoods.reason(S,'cafe')),/Done today/);
 await click('#yetiMiniMap');await click('[data-destination="fishing"]');await route();await wait('document.querySelector("#panelCard").dataset.location==="fishing"&&document.querySelector("#panelScrim").classList.contains("open")');
 await click(p.getByRole('button',{name:/Cast your line/}));await click(btn('Cast the line'));await click(btn('Wait for a bite'));const beforeFish=await econ();
 await click(btn('Time the reel'));A.match(await p.locator('.sideActivityCard [role="status"]').innerText(),/Try again/);A.equal(await econ(),beforeFish);
 await p.evaluate(()=>{for(let i=0;i<8;i++)sideFishingTick(.08)});await shot('390-fishing-timing');await click(btn('Time the reel'));
 A.equal(await p.evaluate(()=>S.energy),75);A.equal(await p.evaluate(()=>S.livelihoods.stock.fish),1);A.equal(await p.evaluate(()=>S.livelihoods.receipts.length),1);A(!errs.length,errs.join('\n'));
 console.log('PASS actual customer reservation, wrong-match retry, prepare, one durable payment, collection, fishing timed miss/retry and one catch. No new reward/price.');await c.close();
 }finally{if(b)await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
