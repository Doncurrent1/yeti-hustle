"""Actual running game navigation UI, not isolated fixture. Browser emulation, not hardware."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent
ENTRY=Path(os.environ.get('ENTRY',str(ROOT/'dist/index.html'))).resolve().as_uri()
SHOTS=Path(os.environ.get('SHOTS','/tmp/yeti-navigation-browser'));SHOTS.mkdir(parents=True,exist_ok=True)
VIEWS=json.loads(os.environ.get('VIEWS','[[1280,800],[390,844],[360,640],[768,1024]]'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in VIEWS:
  mobile=w<h
  c=b.new_context(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,reduced_motion='reduce')
  p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort())
  if os.environ.get('CONTROLLER')=='1':p.add_init_script("window.qaPad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),mapping:'standard'};Object.defineProperty(navigator,'getGamepads',{value:()=>[qaPad]})")
  p.goto(ENTRY)
  def tap(l):(l.tap if mobile else l.click)(timeout=30000)
  def wait(expr,t=90000):p.wait_for_function(expr,timeout=t)
  def shot(label):p.screenshot(path=str(SHOTS/f'{w}x{h}-{label}.png'))
  tap(p.locator('#playBtn'));wait('playing&&navigationUI&&outdoorRouter&&!window.__noWebGL')
  tap(p.locator('#helpBtn'));tap(p.locator('#modalCard button').filter(has_text='Graphics: high'));tap(p.locator('.settingsClose'));wait('!gameModalOpen()')
  wait('!document.querySelector("#yetiNavTools").hidden');shot('mini');a=p.locator('#yetiNavTools').bounding_box();hud=p.locator('#hud').bounding_box()
  assert a['y']>=hud['y']+hud['height']-1,(w,a,hud)
  if mobile:
   j=p.locator('#yetiJoystick').bounding_box();bottom=p.locator('#bottomBar').bounding_box();assert j and j['y']+j['height']<=bottom['y']+1,(w,j,bottom)
  # Real map selects existing destination (no injected route).
  tap(p.locator('#yetiMiniMap'));assert p.locator('#yetiNavigationOverlay').is_visible();shot('expanded')
  assert p.get_by_role('button',name='Walk to Frosty Finance Bank').is_visible()
  tap(p.get_by_role('button',name='Walk to Frosty Finance Bank'));wait('!navigationUI.isOpen() && !!walkTarget')
  wait('document.querySelector(".ynav-route-line").getAttribute("d").length>5')
  shot('route')
  if mobile:
   j=p.locator('#yetiJoystick').bounding_box();x=j['x']+j['width']*.5;y=j['y']+j['height']*.5
   session=c.new_cdp_session(p)
   session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
   session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+j['width']*.43,'y':y}]})
   wait("manualVector.source==='joystick' && !walkTarget")
   shot('joystick')
   session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   wait("!manualVector.source")
  else:
   p.keyboard.down('ArrowRight');wait("manualVector.source==='keyboard' && !walkTarget");p.keyboard.up('ArrowRight');wait('!manualVector.source')
  assert p.evaluate('S.energy===100 && !walkTarget && outdoorRouter.free(yeti.position.x,yeti.position.z)')
  # Tutorial and mode choice are independent of save/economy.
  tap(p.locator('.ynav-guide'));assert p.locator('.ynav-stepcount').inner_text().endswith('1 / 5');shot('tutorial')
  tap(p.get_by_role('button',name='Tap / click'));assert p.evaluate("movementMode==='tap'&&JSON.parse(localStorage.getItem('yeti-display')).movementMode==='tap'")
  tap(p.locator('.ynav-primary'));assert p.locator('.ynav-stepcount').inner_text().endswith('2 / 5')
  tap(p.get_by_role('button',name='Skip guide'));wait("localStorage.getItem('yeti-nav-guide-v1')==='done'&&!navigationUI.isOpen()")
  assert p.locator('#yetiJoystick').is_hidden() and p.evaluate('S.energy===100')
  if os.environ.get('CONTROLLER')=='1':
   def pad(i):
    p.evaluate('(i)=>qaPad.buttons[i].pressed=true',i);p.wait_for_timeout(250);p.evaluate('(i)=>qaPad.buttons[i].pressed=false',i);p.wait_for_timeout(250)
   pad(8);wait('navigationUI.isOpen()');pad(13);assert p.evaluate('document.activeElement.dataset.destination==="home"');pad(13);assert p.evaluate('document.activeElement.dataset.destination==="gigs"');pad(1);wait('!navigationUI.isOpen()')
  if os.environ.get('ROOM')=='1':
   tap(p.locator('#yetiMiniMap'));tap(p.get_by_role('dialog').get_by_role('button',name='Walk to Home'));wait('activeRoom?.userData.id==="home"&&!doorTransitionActive&&!gameModalOpen()')
   wait('!document.querySelector("#yetiNavTools").hidden');tap(p.locator('#yetiMiniMap'));assert p.locator('.ynav-status').inner_text().startswith('You are inside Home')
   shot('inside-map');tap(p.get_by_role('dialog').get_by_role('button',name='Walk to Market'));wait('activeRoom===null&&!!walkTarget');wait('activeRoom?.userData.id==="market"&&!doorTransitionActive&&!gameModalOpen()')
   assert p.evaluate('S.energy===100');shot('market-arrived')
  # Modal collision guard.
  tap(p.locator('#helpBtn'));wait('document.querySelector("#yetiNavTools").hidden');tap(p.locator('.settingsClose'))
  wait('!document.querySelector("#yetiNavTools").hidden')
  assert not errors,errors
  print(w,h,'PASS actual map destination route, manual cancels, tutorial + preference, HUD clearance',flush=True);c.close()
 b.close()
