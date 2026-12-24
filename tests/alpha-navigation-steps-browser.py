"""Deterministic virtual-step WebGL browser acceptance. It intentionally pauses the display
loop on the software-rendering CI host; actual DOM controls and production route solver,
collision and arrival callbacks are exercised, no world position or economic state is seeded.
This is not physical-device FPS or event timing evidence."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json,time
ROOT=Path(__file__).resolve().parent.parent
ENTRY=Path(os.environ.get('ENTRY',str(ROOT/'dist/index.html'))).resolve().as_uri()
OUT=Path(os.environ.get('SHOTS','/tmp/yeti-alpha-step-evidence'));OUT.mkdir(exist_ok=True)
VIEWS=json.loads(os.environ.get('VIEWS','[[375,812],[390,844],[1280,800]]'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in VIEWS:
  mobile=w<h
  c=b.new_context(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,device_scale_factor=2 if mobile else 1,reduced_motion='reduce')
  c.add_init_script("""if(!localStorage.getItem('yeti-display'))localStorage.setItem('yeti-display',JSON.stringify({graphics:'lite',shadows:false,motion:true}));
  const originalRAF=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=(fn)=>fn.name==='animate'?0:originalRAF(fn);
  window.qaPad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),mapping:'standard'};
  Object.defineProperty(navigator,'getGamepads',{value:()=>[qaPad]});""")
  p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort())
  p.goto(ENTRY,wait_until='domcontentloaded',timeout=120000)
  def wait(expr,t=30000):p.wait_for_function(expr,timeout=t)
  def click(selector):
   l=p.locator(selector);assert l.count()==1 and l.is_visible(),selector
   l.evaluate('(el)=>el.click()')
  def key(k):p.evaluate('(k)=>document.dispatchEvent(new KeyboardEvent("keydown",{key:k,bubbles:true,cancelable:true}))',k)
  def keyup(k):p.evaluate('(k)=>document.dispatchEvent(new KeyboardEvent("keyup",{key:k,bubbles:true,cancelable:true}))',k)
  def nav():p.evaluate("navigationUI.update(1)")
  def st():return p.evaluate("({room:activeRoom?.userData.id||null,floor:activeRoom?.userData.floor||null,route:!!walkTarget,pos:[yeti.position.x,yeti.position.z],cash:S.wallet,energy:S.energy,day:S.day,door:doorTransitionActive})")
  def runRoute():
   outcome=p.evaluate("""()=>{let n=0,bad=0,travel=0,last=[yeti.position.x,yeti.position.z];while(walkTarget&&!doorTransitionActive&&n<6000){let r=updateAutoMovement(1/60);if(r){travel+=Math.hypot(r.x,r.z);if(!activeRoom&&outdoorRouter&&!outdoorRouter.free(yeti.position.x,yeti.position.z))bad++;}n++;}return {n,bad,travel,remaining:!!walkTarget,pos:[yeti.position.x,yeti.position.z]}}""")
   assert outcome['bad']==0 and outcome['n']<6000,outcome
   wait('!doorTransitionActive')
   nav()
   return outcome
  def render(name):
   # Draw genuine current scene once at exact viewport framing (no seeded position).
   p.evaluate("""()=>{for(let i=0;i<80;i++)updateCameraRig(1/60);yeti.position.y=activeRoom?indoorSurfaceHeight(yeti.position.x,yeti.position.z):surfaceHeight(yeti.position.x,yeti.position.z);if(playerRing){playerRing.visible=playing&&!S.over;playerRing.position.set(yeti.position.x,yeti.position.y+.025,yeti.position.z);}renderer.render(scene,camera);positionLabels();updateChevrons();navigationUI.update(1);}""")
   if os.environ.get('SHOT','0')=='1':
    try:p.screenshot(path=str(OUT/f'{w}x{h}-{name}.png'),timeout=35000)
    except Exception as e:print('Screenshot unavailable',w,name,str(e).splitlines()[0],flush=True)
  click('#playBtn');assert p.evaluate('playing&&!window.__noWebGL&&outdoorRouter')
  wait('!startRevealActive',15000);nav()
  assert p.locator('.ynav-firstgig').is_visible()
  before=st();print(w,h,'fresh guest hint / initial world',before,flush=True)
  def go(id):
   nav();click('#yetiMiniMap');click('[data-destination="'+id+'"]')
   wait('!doorTransitionActive');return runRoute()
  # Hub floor 2 actual UI action, no seeded teleport.
  print(w,h,'hub path',go('hangout'),flush=True)
  assert st()['room']=='hangout'
  p.locator('#homeDock button').get_by_text('Go upstairs',exact=True).evaluate('(b)=>b.click()')
  print(w,h,'stairs path',runRoute(),flush=True)
  assert st()['floor']==2
  # Desktop number shortcut and portrait map; compare both entry paths.
  if mobile: result=go('bank')
  else:key('3');wait('!doorTransitionActive');result=runRoute()
  after=st();assert after['room']=='bank' and after['cash']==before['cash'] and after['energy']==100,after
  assert p.evaluate("document.body.dataset.room==='bank'&&!gameModalOpen()&&document.querySelector('#homeDock').innerText.includes('Bank counter')")
  print(w,h,'PASS real Hub upstairs → Bank arrival',result,after,flush=True)
  render('bank-arrived')
  # All destinations and actual bridge crossing with real authored coordinates.
  result=go('market');assert st()['room']=='market';print(w,h,'PASS Bank→Market',result,flush=True)
  # Return outdoors, test input cancellation and release coast at current free door approach.
  key('Escape');wait('activeRoom===null&&!doorTransitionActive');nav()
  # Map to Home begins route; manual keyboard cancels it.
  click('#yetiMiniMap');click('[data-destination="home"]');assert p.evaluate('!!walkTarget')
  key('ArrowRight');assert p.evaluate('!walkTarget&&manualVector.source==="keyboard"')
  p.evaluate('()=>{for(let i=0;i<15;i++)updateManualMovement(1/60)}');keyup('ArrowRight')
  coasting=p.evaluate("""()=>{let x=yeti.position.x,z=yeti.position.z;for(let i=0;i<60;i++)updateManualMovement(1/60);return {distance:Math.hypot(yeti.position.x-x,yeti.position.z-z),free:outdoorRouter.free(yeti.position.x,yeti.position.z),source:manualVector.source,energy:S.energy}}""")
  assert coasting['distance']<.16 and coasting['free'] and coasting['source']==None and coasting['energy']==100,coasting
  print(w,h,'PASS keyboard route cancel and virtual 60FPS release coast',coasting,flush=True)
  # Controller rising-edge map, Dpad focus, B closes; actual poll interval.
  def pad(i):
   p.evaluate('(i)=>qaPad.buttons[i].pressed=true',i);p.wait_for_timeout(220);p.evaluate('(i)=>qaPad.buttons[i].pressed=false',i);p.wait_for_timeout(220)
  nav();pad(8);assert p.evaluate('navigationUI.isOpen()');pad(13);assert p.evaluate('!!document.activeElement');pad(1);assert not p.evaluate('navigationUI.isOpen()')
  print(w,h,'PASS controller map/Dpad/B (emulated)',flush=True)
  assert not errors,errors
  c.close()
 b.close()
