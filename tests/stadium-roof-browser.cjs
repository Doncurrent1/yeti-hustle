const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),dir=path.resolve(__dirname,'../dist'),out=process.env.SHOTS||'/tmp/yeti-stadium-roof-evidence';
(async()=>{const sp=process.env.YETI_CHROMIUM_MODULE?(await import(process.env.YETI_CHROMIUM_MODULE)).default:null;
 const server=http.createServer((req,res)=>{try{let p=path.resolve(dir,'.'+decodeURIComponent(req.url.split('?')[0]));if(p===dir)p=path.join(dir,'index.html');if(!p.startsWith(dir+path.sep))throw Error('invalid');res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg','.json':'application/json'})[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));}catch(e){res.statusCode=404;res.end('not found');}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let b;
 try{b=await chromium.launch({executablePath:sp?await sp.executablePath():process.env.CHROMIUM_EXECUTABLE,args:[...(sp?sp.args:[]),'--enable-unsafe-swiftshader','--mute-audio'],headless:true});
 const c=await b.newContext({viewport:{width:process.env.DESKTOP?1280:390,height:process.env.DESKTOP?800:844},hasTouch:!process.env.DESKTOP,isMobile:!process.env.DESKTOP,deviceScaleFactor:1,reducedMotion:'no-preference'});await c.addInitScript(()=>{window.AudioContext=window.webkitAudioContext=undefined;localStorage.setItem('yeti-display',JSON.stringify({graphics:'lite',motion:false,shadows:false}));const r=requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>fn.name==='animate'?0:r(fn);});
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));await p.route('https://**/*',r=>r.abort());await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});
 const wait=expr=>p.waitForFunction(expr,{},{timeout:120000});const click=async sel=>{const l=typeof sel==='string'?p.locator(sel):sel;await l.waitFor({state:'visible',timeout:120000});await l.click({timeout:30000});await p.evaluate(()=>navigationUI?.update(1));};
 const btn=(name)=>p.getByRole('button',{name,exact:true});const shot=async name=>{fs.mkdirSync(out,{recursive:true});await p.evaluate(()=>{for(let i=0;i<24;i++){updateCameraRig(.06);updateOcclusion(.06);}renderer.render(scene,camera);});await p.screenshot({path:path.join(out,name+'.png')});};
 const econ=()=>p.evaluate(()=>JSON.stringify({cash:S.wallet,E:S.energy,day:S.day,receipt:S.receipts,side:S.livelihoods?.receipts||[]}));
 const env=()=>({day:S.day,phase:phaseForEnergy(S.energy),weather:S.weather,room:activeRoom,player:yeti,reducedMotion,playing,camera,frameDt:.016,graphicsLow:true});
 async function route(){for(let leg=0;leg<8;leg++){await wait('!doorTransitionActive');await p.evaluate(()=>{livingNPCs?.update(.1,{day:S.day,phase:phaseForEnergy(S.energy),weather:S.weather,room:activeRoom,player:yeti,reducedMotion,playing,camera,frameDt:.016,graphicsLow:true});navigationUI.update(1)});if(!await p.evaluate(()=>!!walkTarget))return;const data=await p.evaluate(()=>{let n=0,bad=0;while(walkTarget&&!doorTransitionActive&&n<6000){updateAutoMovement(1/60);if(!activeRoom&&!outdoorRouter.free(yeti.position.x,yeti.position.z))bad++;if(n%6===0)navigationUI.update(.11);n++;}return {n,bad}});A(data.n<6000&&data.bad===0,JSON.stringify(data));}throw Error('route chain');}
 await click('#playBtn');await wait('playing&&!window.__noWebGL');await wait('!startRevealActive');await p.evaluate(()=>{navigationUI.skipTutorial();navigationUI.update(1)});const base=await econ();

 await click('#yetiMiniMap');await click('[data-destination="stadium"]');await route();await wait('stadiumAtGate() && document.querySelector("#panelScrim").classList.contains("open")');
 const buttonText=await p.locator('#panelCard button').allTextContents();console.log('gate buttons',buttonText);
 await shot('stadium-gate');
 const roof=await p.evaluate(()=>{const g=scene.getObjectByName('alpine-stadium-exterior');return {data:g.userData.stadiumExterior,meshes:g.children.filter(c=>c.name?.startsWith('stadium-vault')).length}});
 A(roof.data.canopy.covered&&roof.data.canopy.width>=12.9&&roof.data.canopy.depth>=14.8);A.equal(roof.meshes,3);
 await p.locator('#panelCard button').filter({hasText:'✕'}).first().click();await wait('!document.querySelector("#panelScrim").classList.contains("open")');await shot('stadium-outside');
 await p.evaluate(()=>goToLocation('stadium'));await wait('document.querySelector("#panelScrim").classList.contains("open")');
 await p.locator('#panelCard button').filter({hasText:/Buy ticket|Pay|Buy.*enter|Purchase|Admission/i}).first().click();
 await wait('activeRoom?.userData.id==="stadium"&&!doorTransitionActive');
 const inside=await p.evaluate(()=>{const a=activeRoom.userData.stadium;return {canopy:a.canopy,actors:a.actors,crowd:a.crowd,receipts:stadiumAccess().receipt,pitch:a.pitch}});A(inside.canopy.covered&&inside.canopy.transparent&&inside.actors>=10&&inside.crowd>=1);A.equal(await p.evaluate(()=>S.wallet),JSON.parse(base).cash-.25);
 await shot('stadium-interior');console.log('interior',JSON.stringify(inside));
 const moving=await p.evaluate(()=>{const a=activeRoom.userData.stadium,initial=a.ball.position.clone();for(let i=0;i<100;i++)a.update(i*.08,false);return initial.distanceTo(a.ball.position)});A(moving>.01,'match ball should move');
 await click('#homeDock summary');await click(btn('Free practice'));await route();await wait('activeRoom.userData.stadium.practice.snapshot().mode==="aim"');await shot('stadium-practice');A.equal(await p.evaluate(()=>S.wallet),JSON.parse(base).cash-.25);A.equal(await p.evaluate(()=>S.energy),JSON.parse(base).E);
 A(!errs.length,errs.join('\n'));console.log('PASS roof coverage, transparent interior, single ticket, moving match ball and real practice');await c.close();
 }finally{if(b)await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
