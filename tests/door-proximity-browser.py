"""Actual guest scene; manual arrival and map reselect no detour. Software/emulated views."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
ENTRY=Path(os.getenv('ENTRY',str(Path(__file__).resolve().parents[1]/'index.html'))).resolve().as_uri()
VIEWS=json.loads(os.getenv('VIEWS','[[375,812],[390,844],[1280,800]]'))
SHOTS=Path(os.getenv('SHOTS','/tmp/yeti-door-proximity'));SHOTS.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--mute-audio'])
 for w,h in VIEWS:
  mobile=w<h;c=b.new_context(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=mobile,reduced_motion='reduce')
  c.add_init_script("""(()=>{window.AudioContext=window.webkitAudioContext=class{constructor(){throw Error('Silent QA')}};try{if(!localStorage.getItem('yeti-display'))localStorage.setItem('yeti-display',JSON.stringify({graphics:'lite',motion:true}));}catch(e){}const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>fn.name==='animate'?0:raf(fn);})();""")
  p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(ENTRY,wait_until='domcontentloaded',timeout=120000)
  def wait(e):p.wait_for_function(e,timeout=60000)
  def sync():
   p.evaluate("()=>{navigationUI.update(1);for(let i=0;i<50;i++)updateCameraRig(1/60);positionLabels();renderer.render(scene,camera)}")
  def click(sel):
   l=p.locator(sel) if isinstance(sel,str) else sel;(l.tap if mobile else l.click)(timeout=60000);p.evaluate('navigationUI.update(1)')
  def rect(s):return p.locator(s).bounding_box()
  def apart(a,b):return not a or not b or a['x']+a['width']<=b['x']+1 or b['x']+b['width']<=a['x']+1 or a['y']+a['height']<=b['y']+1 or b['y']+b['height']<=a['y']+1
  wait('document.querySelector("#title").dataset.startup==="ready"');click('#playBtn');wait('playing&&!window.__noWebGL')
  if p.locator('#revealDismiss').is_visible():click('#revealDismiss')
  wait('!startRevealActive');sync()
  if mobile:
   coach=rect('.ynav-coach');assert coach and coach['y']<h*.45
   assert all(apart(coach,rect(x)) for x in ['#hud','#yetiNavTools','#yetiJoystick','#placesBtn'])
  click('.ynav-coach-skip');sync()
  if mobile:
   chip=rect('.ynext-chip');assert chip and chip['y']<h*.45
   assert all(apart(chip,rect(x)) for x in ['#hud','#yetiNavTools','#yetiJoystick','#placesBtn'])
  before=p.evaluate('JSON.stringify({wallet:S.wallet,energy:S.energy,day:S.day,receipts:S.receipts})')
  for loc,action in [('home','prompt'),('bank','map'),('market','prompt')]:
   if p.evaluate('!!activeRoom'):
    p.evaluate('closePanel()');wait('!activeRoom&&!doorTransitionActive')
   # Actual map route, interrupt the movement just outside entrance range.
   click('#yetiMiniMap');click('[data-destination="'+loc+'"]')
   result=p.evaluate("""loc=>{const l=LOCATIONS.find(x=>x.id===loc);let n=0;const dist=()=>Math.hypot(yeti.position.x-l.door[0],yeti.position.z-l.door[1]);while(walkTarget&&dist()>1.65&&n++<5000)updateAutoMovement(1/60);if(!walkTarget)return {error:'route ended early',dist:dist()};cancelRoute();clearManual();const d=dist(),dir=manualWorld(1,0),f=manualWorld(0,1);const dx=(l.door[0]-yeti.position.x)/d,dz=(l.door[1]-yeti.position.z)/d;setManualVector(dx*dir.x+dz*dir.z,dx*f.x+dz*f.z,'keyboard');for(let i=0;i<15;i++)updateManualMovement(1/60);setManualVector(0,0,'keyboard');for(let i=0;i<20;i++)updateManualMovement(1/60);positionLabels();return {d,now:dist(),valid:outdoorRouter.free(yeti.position.x,yeti.position.z)};}""",loc)
   assert 'error' not in result and result['valid'] and result['now']<result['d'] and result['now']<2.1,result
   sync()
   prompt='#labels button[data-loc="'+loc+'"]';assert p.locator(prompt).is_visible(),(result,p.evaluate("({ready:outdoorEntranceReady(),modal:modalOpen(),room:activeRoom?.userData.id,body:document.body.dataset.room,trans:doorTransitionActive,target:walkTarget,manual:manualVector,vel:manualVelocity,label:labelEls.bank.outerHTML,wrap:document.getElementById('labels').style.cssText,coach:navigationUI.isOpen()})"))
   if mobile:assert all(apart(rect(prompt),rect(x)) for x in ['#hud','#yetiNavTools','#yetiJoystick','#placesBtn','.ynext-chip']), [rect(prompt),rect('#yetiJoystick')]
   if action=='prompt':click(prompt)
   else:click('#yetiMiniMap');click('[data-destination="'+loc+'"]')
   route=p.evaluate("""loc=>{const d=LOCATIONS.find(x=>x.id===loc).door,dist=()=>Math.hypot(yeti.position.x-d[0],yeti.position.z-d[1]),start=dist();let max=start,n=0,bad=0;while(walkTarget&&!doorTransitionActive&&n++<2500){updateAutoMovement(1/60);max=Math.max(max,dist());if(!activeRoom&&!outdoorRouter.free(yeti.position.x,yeti.position.z))bad++;}return {start,max,bad,n};}""",loc)
   assert route['max']<=route['start']+.12 and route['bad']==0,route
   wait('activeRoom?.userData.id==="'+loc+'"&&!doorTransitionActive');sync();p.screenshot(path=str(SHOTS/f'{w}-{loc}.png'))
   print(w,loc,action,result,route,flush=True)
  assert p.evaluate('JSON.stringify({wallet:S.wallet,energy:S.energy,day:S.day,receipts:S.receipts})')==before and not errs,errs
  c.close()
 b.close()
