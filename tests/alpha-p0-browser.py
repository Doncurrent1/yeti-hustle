"""Alpha release-world navigation and first-day QA; actual WebGL/DOM browser, device emulation."""
import os, json, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent
ENTRY=Path(os.environ.get('ENTRY',str(ROOT/'dist/index.html'))).resolve().as_uri()
SHOTS=Path(os.environ.get('SHOTS','/tmp/yeti-alpha-p0-evidence')); SHOTS.mkdir(parents=True,exist_ok=True)
VIEWS=json.loads(os.environ.get('VIEWS','[[1280,800],[375,812],[390,844]]'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in VIEWS:
  touch=w<h
  c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1,reduced_motion='reduce')
  c.add_init_script("window.qaPad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),mapping:'standard'};Object.defineProperty(navigator,'getGamepads',{value:()=>[qaPad]})")
  p=c.new_page(); errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort())
  c.add_init_script("if(!localStorage.getItem('yeti-display'))localStorage.setItem('yeti-display',JSON.stringify({graphics:'lite',shadows:false,motion:true}))")
  p.goto(ENTRY,wait_until='domcontentloaded',timeout=120000)
  def tap(l):(l.tap if touch else l.click)(timeout=40000)
  def wait(expr,t=90000):p.wait_for_function(expr,timeout=t)
  def shot(name):
   if os.environ.get('SHOT','0')=='1':
    try:p.screenshot(path=str(SHOTS/f'{w}x{h}-{name}.png'),timeout=120000)
    except Exception as e:print('Screenshot unavailable:',name,str(e)[:200],flush=True)
  def status():return p.evaluate("({room:activeRoom?.userData.id||null,floor:activeRoom?.userData.floor||null,route:!!walkTarget,pos:[yeti.position.x,yeti.position.z],cash:S.wallet,energy:S.energy,mood:moodScore(),day:S.day,door:doorTransitionActive,errors:[]})")
  def destination(id):
   wait('!gameModalOpen()&&!doorTransitionActive&&!document.querySelector("#yetiNavTools").hidden')
   tap(p.locator('#yetiMiniMap'));tap(p.locator(f'[data-destination="{id}"]'))
   wait(f"activeRoom?.userData.id==='{id}'&&!doorTransitionActive&&!gameModalOpen()" if id!='gigs' else "document.querySelector('#panelScrim').classList.contains('open')&&document.querySelector('#panelCard').innerText.includes('Gig Board')")
  def close():tap(p.locator('#panelCard .closeX'));wait('!gameModalOpen()')
  def dock(name):tap(p.locator('#homeDock button').get_by_text(name,exact=True))
  def act(name):tap(p.locator('#panelCard .actionBtn').filter(has_text=name))
  tap(p.locator('#playBtn'));wait('playing&&!window.__noWebGL&&navigationUI&&!!playerRing')
  # Wait out reveal; this is the reported lost-hint path, not early dismissal.
  wait('!startRevealActive&&!document.querySelector("#yetiNavTools").hidden')
  assert p.locator('.ynav-firstgig').is_visible()
  assert p.evaluate('playerRing.visible&&yeti.scale.x===.227')
  assert p.evaluate('renderer.getPixelRatio()') <= (1.5 if touch else 2)
  initial=status();shot('first-gig-guide');print(w,h,'unaided reveal exit and persistent first-gig action',initial,flush=True)
  # Settings via actual UI, lower render load; check quality selection/ratio.
  tap(p.locator('#helpBtn'));assert p.locator('#modalCard button').filter(has_text='Graphics: lite').is_visible();tap(p.locator('.settingsClose'))
  assert p.evaluate('graphicsMode==="lite"&&!renderer.shadowMap.enabled&&renderer.getPixelRatio()<=1.25')
  # Real route to Hub and physically approach staircase.
  destination('hangout');dock('Go upstairs');wait('activeRoom?.userData.id==="hangout"&&activeRoom.userData.floor===2')
  shot('hub-upstairs');before=status();print(w,h,'entered Hub upstairs',before,flush=True)
  if not touch:
   p.keyboard.press('3')
  else:
   tap(p.locator('#yetiMiniMap'));tap(p.locator('[data-destination="bank"]'))
  wait('activeRoom===null&&!!walkTarget');wait('activeRoom?.userData.id==="bank"&&!doorTransitionActive&&!gameModalOpen()')
  got=status();assert got['energy']==before['energy'] and got['cash']==before['cash']
  assert p.evaluate("document.body.dataset.room==='bank'&&!document.querySelector('#panelScrim').classList.contains('open')&&activeRoom.userData.id==='bank'&&document.querySelector('#homeDock').innerText.includes('Bank counter')")
  shot('bank-actual-arrival');print(w,h,'PASS Bank actual arrival, old Hub gone, unchanged balances',got,flush=True)
  # Real first-gig flow is intentionally independent of any tutorial.
  tap(p.locator('#yetiMiniMap'));tap(p.locator('[data-destination="gigs"]'));wait("activeRoom===null&&document.querySelector('#panelCard').innerText.includes('Gig Board')&&gameModalOpen()")
  act('Accept: Create a meme')
  wait('!!S.activeJob');wait("document.querySelector('#panelCard').innerText.includes('Go to home computer')")
  act('Go to home computer');wait('activeRoom?.userData.id==="home"&&!doorTransitionActive')
  dock('Use computer: Create a meme');wait("document.querySelector('#modalCard').innerText.includes('Create a meme')")
  tap(p.locator('#modalCard button').filter(has_text='Moon pose'));tap(p.locator('#modalCard button').filter(has_text='Payday at last!'))
  pay_before=status();tap(p.get_by_role('button',name='Submit meme',exact=True))
  assert p.locator('.memeFeedbackError').is_visible() and 'No energy or Cash used' in p.locator('.memeFeedbackError').inner_text()
  bad=status();assert (bad['cash'],bad['energy'])==(pay_before['cash'],pay_before['energy']) and p.evaluate('S.receipts.length')==0
  shot('meme-visible-error')
  tap(p.locator('#modalCard button').filter(has_text='Wen moon?'));tap(p.get_by_role('button',name='Submit meme',exact=True))
  wait('S.receipts.length===1&&S.memeGallery.length===1&&!S.activeJob')
  yes=status();assert yes['cash']>bad['cash'] and yes['energy']==80;shot('meme-paid-once')
  p.reload(wait_until='domcontentloaded');wait('!document.querySelector("#continueBtn").hidden')
  tap(p.locator('#continueBtn'));wait('playing&&!window.__noWebGL&&S.receipts.length===1')
  assert p.evaluate('S.energy===80&&S.memeGallery.length===1&&graphicsMode==="lite"')
  print(w,h,'PASS mismatch free, correct payment once, persisted receipt and quality',yes,flush=True)
  # Day 2 story and mood. Real nightly settlement via End Day.
  tap(p.locator('#endDayBtn'));wait('gameModalOpen()');print(w,'nightly dialog',p.locator('#modalCard').inner_text()[:200],flush=True)
  # Inspect button text from approved existing nightly settlement sequence.
  if p.locator('#modalCard').get_by_text('Go to sleep',exact=True).count():tap(p.locator('#modalCard').get_by_text('Go to sleep',exact=True))
  # Print buttons for robust targeted continuation in next test step if required.
  for _ in range(4):
   if p.evaluate('S.day===2&&!gameModalOpen()'):break
   labels=p.locator('#modalCard button').all_text_contents()
   q=[v for v in labels if any(word in v.lower() for word in ['start day','next day','continue','wake','sleep']) and 'new season' not in v.lower()]
   if not q:break
   tap(p.locator('#modalCard button').get_by_text(q[-1],exact=True));p.wait_for_timeout(1200)
  wait('S.day===2&&!gameModalOpen()',30000)
  mood_before=p.evaluate('moodScore()');tap(p.locator('#phoneBtn'));wait('document.querySelector("#modalScrim").classList.contains("open")')
  reject=p.locator('#modalCard button').filter(has_text='Reject');assert reject.count();tap(reject.first)
  wait('!gameModalOpen()');assert p.evaluate('moodScore()')>mood_before;shot('day2-mood-after-reject')
  assert not errors,errors
  print(w,h,'PASS valid Day 2 story and visible Mood increase',status(),'audio',p.evaluate('YetiAudio.context()?.state'),flush=True)
  c.close()
 b.close()
