"""Actual guest 3D UI, real emulated touch/key input and collision/route solver.
Fixed virtual simulation steps on software-render CI; not physical-device FPS.
The test loads the unmodified source index and injects the new stylesheet only.
No seeded game saves, positions, receipts or rewards; no audio generation.
"""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
VIEWS=json.loads(os.environ.get('VIEWS','[[375,812],[390,844],[1280,800]]'))
ENTRY=Path(os.environ.get('ENTRY',str(ROOT/'index.html')))
OUT=Path(os.environ.get('SHOTS','/tmp/yeti-coach-evidence'));OUT.mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--mute-audio'])
 for w,h in VIEWS:
  mobile=w<h
  c=b.new_context(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,device_scale_factor=1,reduced_motion='reduce')
  c.add_init_script("""window.AudioContext=undefined;window.webkitAudioContext=undefined;
    if(!localStorage.getItem('yeti-display'))localStorage.setItem('yeti-display',JSON.stringify({graphics:'lite',shadows:false,motion:true}));
    const originalRAF=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>fn.name==='animate'?0:originalRAF(fn);
    window.qaPad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),mapping:'standard'};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[qaPad]});""")
  p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort())
  p.goto(ENTRY.as_uri(),wait_until='domcontentloaded',timeout=120000)
  p.add_style_tag(path=str(ROOT/'ui/tutorial.css')) if ENTRY==ROOT/'index.html' else None
  def wait(expr,t=30000):p.wait_for_function(expr,timeout=t)
  def nav():p.evaluate('navigationUI.update(1)')
  def click(selector):
   loc=p.locator(selector);assert loc.count()==1 and loc.is_visible(), selector
   loc.click(timeout=15000);nav()
  def button(root, text):
   loc=p.locator(root+' button').filter(has_text=text).first
   assert loc.is_visible(), (root,text);loc.click(timeout=15000);nav()
  def state():return p.evaluate("({cash:S.wallet,energy:S.energy,day:S.day,room:activeRoom?.userData.id||null,pos:[yeti.position.x,yeti.position.z],route:!!walkTarget})")
  def runRoute():
   r=p.evaluate("""()=>{let n=0,bad=0;while(walkTarget&&!doorTransitionActive&&n<6000){updateAutoMovement(1/60);if(!activeRoom&&outdoorRouter&&!outdoorRouter.free(yeti.position.x,yeti.position.z))bad++;if(n%6===0)navigationUI.update(.11);n++;}return {n,bad,remaining:!!walkTarget}}""")
   assert r['bad']==0 and r['n']<6000,r
   wait('!doorTransitionActive');p.evaluate('livingNPCs?.update(.25,{day:S.day,phase:phaseForEnergy(S.energy),weather:S.weather,room:activeRoom,player:yeti,reducedMotion,playing,camera,frameDt:.016,graphicsLow:!renderer.shadowMap.enabled})');nav()
  def shot(name):
   if not os.environ.get('CAPTURE'):return
   p.evaluate("""()=>{for(let i=0;i<60;i++)updateCameraRig(1/60);yeti.position.y=activeRoom?indoorSurfaceHeight(yeti.position.x,yeti.position.z):surfaceHeight(yeti.position.x,yeti.position.z);if(playerRing){playerRing.visible=playing&&!S.over;playerRing.position.set(yeti.position.x,yeti.position.y+.025,yeti.position.z);}renderer.render(scene,camera);positionLabels();updateChevrons();navigationUI.update(1);}""")
   p.screenshot(path=str(OUT/f'{w}x{h}-{name}.png'),timeout=30000)
  def stage():
   nav()
   return p.locator('.ynav-coach').get_attribute('data-stage')
  click('#playBtn');assert p.evaluate('playing&&!window.__noWebGL&&outdoorRouter')
  if p.locator('#revealDismiss').is_visible():click('#revealDismiss')
  wait('!startRevealActive',15000);nav()
  assert p.locator('.ynav-coach').is_visible() and stage()=='move'
  pre=state()
  # Camera-only motion cannot advance.
  p.evaluate('()=>{for(let i=0;i<60;i++){updateCameraRig(1/60);navigationUI.update(.11)}}')
  assert stage()=='move' and state()['pos']==pre['pos']
  coach=p.locator('.ynav-coach').bounding_box();map_box=p.locator('#yetiMiniMap').bounding_box()
  assert coach['x']+coach['width']<=map_box['x']+1
  assert coach['y']>=p.locator('#hud').bounding_box()['y']+p.locator('#hud').bounding_box()['height']-1
  shot('move')
  def simulation(n=35):
   p.evaluate('(n)=>{for(let i=0;i<n;i++){updateManualMovement(1/60);if(i%6===0)navigationUI.update(.11)}navigationUI.update(1)}',n)
  if mobile:
   session=c.new_cdp_session(p);box=p.locator('#yetiJoystick').bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
   for dx,dy in [(35,0),(-35,0),(0,-35),(0,35)]:
    if stage()!='move':break
    session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
    session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+dx,'y':y+dy}]})
    simulation()
    session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});simulation(20)
  else:
   for key in ['ArrowRight','ArrowLeft','ArrowUp','ArrowDown']:
    if stage()!='move':break
    p.keyboard.down(key);simulation();p.keyboard.up(key);simulation(20)
  after=state()
  assert stage()=='accept' and after['pos']!=pre['pos'], (w,after)
  assert after['energy']==pre['energy'] and after['cash']==pre['cash']
  assert p.evaluate('outdoorRouter.free(yeti.position.x,yeti.position.z)&&!manualVector.source')
  print(w,h,'actual emulated input / real collision movement advanced coach',pre['pos'],after['pos'],flush=True)
  shot('accept')
  click('.ynav-coach-skip');assert p.locator('.ynav-coach').is_hidden()
  click('#yetiMiniMap');assert 'Resume hints' in p.locator('.ynav-journal-toggle').inner_text()
  click('.ynav-journal-toggle');click('.ynav-close');assert p.locator('.ynav-coach').is_visible() and stage()=='accept'
  # Reload after actual movement and ensure no repeated movement lesson.
  p.reload(wait_until="domcontentloaded",timeout=120000);p.add_style_tag(path=str(ROOT/'ui/tutorial.css')) if ENTRY==ROOT/'index.html' else None;click('#continueBtn');wait('playing');nav()
  assert stage()=='accept'
  click('.ynav-firstgig');runRoute()
  assert p.locator('#panelScrim.open').count()==1 and p.locator('.ynav-coach').is_hidden()
  assert 'Accept: Create a meme' in p.locator('#panelCard .ynav-lesson-target').inner_text()
  button('#panelCard','Accept: Create a meme')
  assert state()['energy']==100 and p.evaluate('!!S.activeJob')
  assert 'Go to home computer' in p.locator('#panelCard .ynav-lesson-target').inner_text()
  button('#panelCard','Go to home computer');runRoute()
  assert state()['room']=='home' and stage()=='earn' and p.locator('.ynav-coach').is_visible()
  assert 'Use computer' in p.locator('#homeDock .ynav-lesson-target').inner_text()
  shot('computer')
  click('.ynav-firstgig');print('computer input',state(),p.evaluate("({seat:!!seatRequest,modal:gameModalOpen(),toast:document.querySelector('#toast').textContent,seatCount:activeRoom?.userData.seats?.length,local:roomLocal(yeti.position.x,yeti.position.z)})"),flush=True);runRoute()
  print('computer route result',state(),p.evaluate("({seat:!!seatRequest,occupied:!!playerSeat,modal:gameModalOpen(),toast:document.querySelector('#toast').textContent,local:roomLocal(yeti.position.x,yeti.position.z)})"),flush=True)
  assert p.locator('#modalScrim.open').count()==1 and p.locator('.ynav-coach').is_hidden()
  assert p.locator('#modalCard .ynav-lesson-target').count()==3
  button('#modalCard','Moon pose');button('#modalCard','Wen moon?')
  assert 'Submit meme' in p.locator('#modalCard .ynav-lesson-target').inner_text()
  button('#modalCard','Submit meme');nav()
  wait('S.receipts.length===1')
  assert state()['energy']==80 and state()['cash']>pre['cash'] and stage()=='rest'
  assert 'Sleep' in p.locator('#homeDock .ynav-lesson-target').inner_text()
  shot('rest')
  click('.ynav-firstgig');runRoute()
  assert p.evaluate('!!sleepActivity')
  p.evaluate('()=>{for(let i=0;i<140;i++)updateBedSleep(1/60)}')
  wait('!!S.settlements[1]');wait('!doorTransitionActive');p.evaluate('livingNPCs?.update(.25,{day:S.day,phase:phaseForEnergy(S.energy),weather:S.weather,room:activeRoom,player:yeti,reducedMotion,playing,camera,frameDt:.016,graphicsLow:!renderer.shadowMap.enabled})');nav()
  assert p.locator('#modalCard .ynav-lesson-target').filter(has_text='Start day 2').count()==1
  button('#modalCard','Start day 2')
  assert state()['day']==2 and state()['energy']==100 and stage()=='phone'
  assert 'Phone' in p.locator('#phoneBtn').get_attribute('aria-label')
  click('.ynav-firstgig')
  p.wait_for_function("document.querySelector('#modalCard').dataset.locked==='phone'",timeout=15000);nav()
  assert p.locator('.ynav-coach').is_hidden()
  assert p.locator('#modalCard .ynav-lesson-target').count()==0,'no forced story outcome'
  button('#modalCard','REJECT and block');button('#modalCard','Back to town');nav()
  assert p.evaluate('S.usedEvents.includes("lofiTrap")&&S.receipts.length===1')
  assert p.locator('.ynav-coach').is_hidden() and not errors, errors
  print(w,h,'PASS live journal coach skip/resume/reload, free route/accept, real computer/receipt, bed/settlement, Day2 story, no duplicate payment',flush=True)
  c.close()
 b.close()
