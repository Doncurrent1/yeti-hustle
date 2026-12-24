"""Actual source guest controls. Emulated touch/desktop; software WebGL, not physical devices."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
ENTRY=Path(os.getenv('ENTRY',str(Path(__file__).resolve().parents[1]/'index.html'))).resolve().as_uri()
VIEWS=json.loads(os.getenv('VIEWS','[[375,812],[390,844],[360,640],[1280,800]]'))
SHOTS=Path(os.getenv('SHOTS','/tmp/yeti-mobile-controls-evidence'));SHOTS.mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--mute-audio'])
 for w,h in VIEWS:
  mobile=w<h;c=b.new_context(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=mobile,reduced_motion='reduce')
  c.add_init_script("""(()=>{window.AudioContext=window.webkitAudioContext=class{constructor(){throw Error('Silent QA')}};try{if(!localStorage.getItem('yeti-display'))localStorage.setItem('yeti-display',JSON.stringify({graphics:'lite',motion:true}));}catch(e){}const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>fn.name==='animate'?0:raf(fn);})();""")
  p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(ENTRY,wait_until='domcontentloaded',timeout=120000)
  def wait(e):p.wait_for_function(e,timeout=60000)
  def sync():p.evaluate('navigationUI.update(1)')
  def click(sel):
   l=p.locator(sel) if isinstance(sel,str) else sel;(l.tap if mobile else l.click)(timeout=60000);sync()
  def rect(s):return p.locator(s).bounding_box()
  def apart(a,b):return not a or not b or a['x']+a['width']<=b['x']+1 or b['x']+b['width']<=a['x']+1 or a['y']+a['height']<=b['y']+1 or b['y']+b['height']<=a['y']+1
  def shot(name):p.screenshot(path=str(SHOTS/f'{w}-{name}.png'),timeout=60000)
  wait('document.querySelector("#title").dataset.startup==="ready"');click('#playBtn');wait('playing&&!window.__noWebGL');
  if p.locator('#revealDismiss').is_visible():click('#revealDismiss')
  wait('!startRevealActive');sync();base=p.evaluate('({wallet:S.wallet,energy:S.energy,receipts:S.receipts.length,day:S.day})');
  assert apart(rect('#hud'),rect('#yetiNavTools'));plus=p.get_by_role('button',name='Zoom in');minus=p.get_by_role('button',name='Zoom out');assert plus.bounding_box()['height']>=44 and minus.bounding_box()['width']>=44
  click(plus);assert p.evaluate('window.__cameraZoom===.72') and plus.is_disabled();click(minus);assert p.evaluate('window.__cameraZoom===1');click(minus);assert p.evaluate('window.__cameraZoom===1.26') and minus.is_disabled();click(plus);assert p.evaluate('window.__cameraZoom===1');
  if mobile:
   j=rect('#yetiJoystick');assert j and j['width']>=110 and j['x']<25,j;assert apart(j,rect('#placesBtn')) and apart(j,rect('#hud'))
   click('#helpBtn');assert p.locator('#yetiJoystick').is_hidden() and plus.is_hidden();
   click(p.locator('#modalCard button').filter(has_text='Control position: left'));click(p.locator('#modalCard button').filter(has_text='Control size: normal'));click(p.locator('#modalCard button').filter(has_text='Touch control: joystick'));
   click('.settingsClose');wait('!gameModalOpen()');sync();j=rect('#yetiJoystick');assert j and j['width']>=126 and j['x']+j['width']>w-20,j;assert apart(j,rect('#placesBtn')) and apart(j,rect('#hud')) and apart(j,rect('#yetiNavTools')),(j,rect('#placesBtn'),rect('#yetiNavTools'));
   assert p.evaluate("JSON.parse(localStorage.getItem('yeti-display')).touchControls.style==='dpad'&&touchControls.side==='right'&&touchControls.size==='large'")
   click('#yetiMiniMap');click('[data-destination="bank"]');assert p.evaluate('!!walkTarget');
   j=rect('#yetiJoystick');x=j['x']+j['width']*.82;y=j['y']+j['height']*.50;cdp=c.new_cdp_session(p);cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]});wait("manualVector.source==='joystick'&&!walkTarget&&manualVector.x===1&&manualVector.z===0")
   assert p.evaluate("()=>{let bad=0;for(let i=0;i<50;i++){updateManualMovement(1/60);if(!outdoorRouter.free(yeti.position.x,yeti.position.z))bad++;}return bad===0}");cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});wait('!manualVector.source');
   print(w,h,'right large D-pad actual layout',j,'locations',rect('#placesBtn'),flush=True)
  else:
   assert p.locator('#yetiJoystick').is_hidden();click('#yetiMiniMap');click('[data-destination="bank"]');assert p.evaluate('!!walkTarget');p.keyboard.down('ArrowRight');wait("manualVector.source==='keyboard'&&!walkTarget");p.keyboard.up('ArrowRight');wait('!manualVector.source');
  assert p.evaluate('({wallet:S.wallet,energy:S.energy,receipts:S.receipts.length,day:S.day})')==base and not errs,(base,errs)
  print(w,h,'PASS real guest layout, zoom levels, saved control settings, manual route cancel, collision-safe free movement',flush=True);c.close()
 b.close()
