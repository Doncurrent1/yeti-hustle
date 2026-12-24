"""Exact WebGL candidate, paused render RAF, actual controls + production 60fps route steps."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
ROOT=Path(__file__).resolve().parent.parent
P=Path(os.environ.get('SHOTS','/tmp/yeti-alpha-context-evidence')); P.mkdir(exist_ok=True)
ENTRY=Path(os.environ.get('ENTRY',str(ROOT/'dist/index.html'))).resolve().as_uri()
C=os.environ['CHROMIUM']
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=C,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 c=b.new_context(viewport={'width':375,'height':812},has_touch=True,is_mobile=True,device_scale_factor=1,reduced_motion='reduce')
 c.add_init_script("""if(!localStorage.getItem('yeti-display'))localStorage.setItem('yeti-display',JSON.stringify({graphics:'lite',shadows:false,motion:true}));const originalRAF=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=(fn)=>fn.name==='animate'?0:originalRAF(fn);window.qaPad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),mapping:'standard'};Object.defineProperty(navigator,'getGamepads',{value:()=>[qaPad]});""")
 p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort())
 p.goto(ENTRY,wait_until='domcontentloaded',timeout=120000);print('loaded',flush=True)
 def wait(e,t=30000):p.wait_for_function(e,timeout=t)
 def click(l):
  if isinstance(l,str):l=p.locator(l)
  assert l.count()==1 and l.is_visible(),str(l);l.evaluate('(el)=>el.click()')
 def btn(n):return p.get_by_role('button',name=n,exact=True)
 def dock(n):click(p.locator('#homeDock button').get_by_text(n,exact=True))
 def nav():p.evaluate('navigationUI.update(1)')
 def state():return p.evaluate('JSON.stringify([S.wallet,S.energy,S.savings,S.rep,moodScore(),S.stats])')
 def status():return p.evaluate("({room:activeRoom?.userData.id,floor:activeRoom?.userData.floor,local:activeRoom?roomLocal(yeti.position.x,yeti.position.z):null,route:!!walkTarget,modal:modalOpen(),dialogue:worldContext?.isOpen(),toast:$('toast').textContent})")
 def runRoute():
  r=p.evaluate("""()=>{let n=0,bad=0,travel=0;while(walkTarget&&!doorTransitionActive&&n<6000){let m=updateAutoMovement(1/60);if(m){travel+=Math.hypot(m.x,m.z);if(!activeRoom&&outdoorRouter&&!outdoorRouter.free(yeti.position.x,yeti.position.z))bad++;}n++;}return {n,bad,travel}}""")
  assert r['n']<6000 and r['bad']==0,r;wait('!doorTransitionActive');nav();return r
 def go(id):nav();click('#yetiMiniMap');click('[data-destination="'+id+'"]');wait('!doorTransitionActive');return runRoute()
 def render():
  return p.evaluate("""()=>{for(let i=0;i<80;i++)updateCameraRig(1/60);yeti.position.y=activeRoom?indoorSurfaceHeight(yeti.position.x,yeti.position.z):surfaceHeight(yeti.position.x,yeti.position.z);yeti.rotation.y=facing;livingNPCs.update(.1,{day:S.day,phase:phaseForEnergy(S.energy),weather:S.weather,room:activeRoom,player:yeti,reducedMotion:true,playing,camera,frameDt:.016,graphicsLow:true});renderer.render(scene,camera);positionLabels();updateChevrons();navigationUI.update(1);worldContext.updatePrompt(1);}""")
 def prompt():
  p.evaluate('worldContext.updatePrompt(1)');return p.locator('.contextNear')
 def capture(name):
  if os.environ.get('SHOT','0')!='1':return
  try:p.screenshot(path=str(P/f'375-near-{name}.png'),timeout=15000)
  except Exception as e:print('capture unavailable',str(e).splitlines()[0],flush=True)
 click('#playBtn');wait('playing&&!window.__noWebGL&&worldContext');wait('!startRevealActive',16000);nav();initial=state()
 print('bank',go('bank'),status(),flush=True)
 # Approach real counter using existing direct dock control, then leave the
 # panel untouched; test discoverable contextual seller prompt at actual position.
 dock('Bank counter');print('counter approach',runRoute(),status(),flush=True);wait("document.querySelector('#panelScrim').classList.contains('open')");click('#panelCard .closeX');assert state()==initial
 q=prompt();print('near button',q.inner_text() if q.count() else None,status(),flush=True);assert q.count()==1 and 'Bank attendant' in q.inner_text();click(q)
 wait('worldContext.isOpen()');assert p.locator('#modalCard').get_by_text('Bank attendant',exact=True).count() and state()==initial
 print('actual near-counter dialog open',status(),flush=True);render();capture('bank-dialogue')
 click(btn('Ask for advice'));assert 'Savings, lending and loans are different.' in p.locator('#modalCard').inner_text()
 click(btn('Say goodbye'));assert state()==initial;click(prompt());wait('worldContext.isOpen()')
 # Real emulated controller poll: move focus down/up, A opens existing service.
 def pad(i):
  p.evaluate('(i)=>qaPad.buttons[i].pressed=true',i);p.wait_for_timeout(200);p.evaluate('(i)=>qaPad.buttons[i].pressed=false',i);p.wait_for_timeout(180)
 pad(13);assert p.evaluate('document.activeElement.textContent')=='Ask for advice';pad(12);assert p.evaluate('document.activeElement.textContent')=='View bank services';pad(0)
 wait("document.querySelector('#panelScrim').classList.contains('open')");assert state()==initial
 click(p.locator('#panelCard button').filter(has_text='Save 1.00 Cash'));assert p.evaluate('S.energy===95&&S.savings===1');print('PASS actual bank transaction only after explicit choice, controller navigation',flush=True);click('#panelCard .closeX')
 before=state();print('hub',go('hangout'),status(),flush=True);dock('Crew tables');print('crew approach',runRoute(),status(),flush=True);wait("document.querySelector('#panelScrim').classList.contains('open')");click('#panelCard .closeX');assert state()==before
 q=prompt();print('café near button',q.inner_text() if q.count() else None,status(),flush=True);assert 'café attendant' in q.inner_text();click(q);print('café approach',runRoute(),status(),flush=True);wait('worldContext.isOpen()');assert 'Café attendant' in p.locator('#modalCard').inner_text();assert state()==before
 render();capture('cafe-dialogue');click(btn('View café & crew options'));wait("document.querySelector('#panelScrim').classList.contains('open')");assert p.locator('#panelCard button').filter(has_text='Buy the crew a round').count() and state()==before
 click('#panelCard .closeX');assert not errors,errors;print('PASS genuine browser 375 virtual-step actual bank route/counter and café approach, visible bank/café dialogue, free browse/advice/leave, old transaction guards and emulated controller; no JS errors',flush=True);b.close()
