const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../dist');
(async()=>{
 const sp=(await import(process.env.YETI_CHROMIUM_MODULE)).default;
 let enabled=true;
 const server=http.createServer((req,res)=>{try{
  let p=path.resolve(root,'.'+decodeURIComponent(req.url.split('?')[0]));if(p===root)p=path.join(root,'index.html');if(!p.startsWith(root+path.sep))throw Error();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(p)]||'application/octet-stream');
  let data=fs.readFileSync(p);if(enabled&&p.endsWith('/js/yeti-analytics.js'))data=data.toString().replace(/const ENDPOINT='[^']*';/,"const ENDPOINT='https://analytics.test/events';");res.end(data);
 }catch{res.statusCode=404;res.end('not found')}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/';let browser;
 const shot=process.env.SHOTS; if(shot)fs.mkdirSync(shot,{recursive:true});
 try{
 for(const [width,height] of [[390,844],[1280,800]]){
  browser=await chromium.launch({executablePath:await sp.executablePath(),args:[...sp.args,'--disable-webgl','--mute-audio']});
  const c=await browser.newContext({viewport:{width,height},isMobile:width<700,hasTouch:width<700,reducedMotion:'reduce'});
  const p=await c.newPage(),events=[],counts=[],errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.route('https://**/*',async r=>{if(!['https://analytics.test/events','https://analytics.test/counts'].includes(r.request().url()))return r.abort();const req=r.request();if(req.method()==='POST'){if(req.url().endsWith('/counts'))counts.push(req.postDataJSON());else events.push(...req.postDataJSON().events);}return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'Content-Type','access-control-allow-methods':'POST, OPTIONS'}})});
  await p.goto(base);await p.locator('#playBtn').waitFor();await p.waitForTimeout(700);A.equal(events.length,0);A.deepEqual(counts,[{type:'visit'}]);
  await p.locator('#analyticsOptIn').check();await p.waitForFunction(()=>yetiAnalytics.enabled());if(shot)await p.screenshot({path:path.join(shot,width+'-consent.png')});
  await p.locator('#playBtn').click();if(await p.locator('#revealDismiss').isVisible())await p.locator('#revealDismiss').click();
  if(await p.locator('.ynav-coach-skip').isVisible())await p.locator('.ynav-coach-skip').click();
  const btn=(sel,label)=>p.locator(sel+' button').filter({hasText:label}).first();
  await p.keyboard.press('2');await btn('#panelCard','Accept: Create a meme').click();
  await btn('#panelCard','Go to home computer: Create a meme').click();await btn('#panelCard','Use computer: Create a meme').click();
  await btn('#modalCard','Moon pose').click();await btn('#modalCard','Wen moon?').click();await btn('#modalCard','Submit meme').click();
  await p.waitForFunction(()=>S.receipts.length===1);await p.evaluate(()=>yetiAnalytics.flush());await p.waitForTimeout(300);
  A.equal(events.filter(e=>e.type==='first_gig').length,1);A.equal(events.filter(e=>e.type==='guest_open').length,1);A.deepEqual(counts,[{type:'visit'},{type:'launch'}]);
  A.ok(events.every(e=>Object.keys(e).sort().join(',')==='browser,device,id,session,type,v'));
  await p.evaluate(()=>{yetiAnalytics.setConsent(false);yetiAnalytics.aggregate.setEnabled(false)});await p.reload();await p.locator('#continueBtn').click();await p.evaluate(()=>yetiAnalytics.flush());A.equal(events.filter(e=>e.type==='first_gig').length,1);A.equal(await p.evaluate(()=>S.receipts.length),1);await p.waitForTimeout(600);A.deepEqual(counts,[{type:'visit'},{type:'launch'}]);A.deepEqual(errors,[]);
  console.log(width+'x'+height+': real gig payout event, consent, reload/receipt and no double event PASS (WebGL-free browser fallback, fixture collector)');
  await browser.close();browser=null;
 }
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
