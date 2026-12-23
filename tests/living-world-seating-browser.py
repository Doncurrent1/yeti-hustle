"""P1/P2 real chair, computer and bed interactions (fixture position only).
No injected reward, energy, weather, job, or settlement state.
"""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'dist/index.html'))).as_uri();P=Path(os.environ.get('SHOTS','/tmp/yeti-living-world-seating'));P.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='no-preference');errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(URL);p.locator('#playBtn').tap()
 def wait(expr,t=90000):p.wait_for_function(expr,timeout=t)
 def tap(l):l.tap(timeout=45000)
 def nav(name):tap(p.locator('#navRow button').filter(has_text=name))
 def dock(name):tap(p.locator('#homeDock button').filter(has_text=name))
 def panel(name):tap(p.locator('#panelCard button').filter(has_text=name))
 def modal(name):tap(p.locator('#modalCard button').filter(has_text=name))
 def shot(name):p.screenshot(path=str(P/f'{name}.png'))
 def at_door(id):p.evaluate("""id=>{let l=LOCATIONS.find(x=>x.id===id);yeti.position.set(l.door[0],surfaceHeight(...l.door),l.door[1]);walkTarget=null;routeQueue=[];onArrive=null}""",id)
 wait('playing&&livingNPCs&&livingWeather')
 tap(p.locator('#helpBtn'));modal('Graphics: high');tap(p.locator('.settingsClose'))
 # Day1 guaranteed meme. Actual Board accept is free.
 at_door('gigs');nav('Gig Board');panel('Accept: Create a meme');assert p.evaluate('S.energy===100&&S.receipts.length===0')
 tap(p.locator('#panelCard .closeX'));at_door('home');nav('Home');wait('activeRoom?.userData.id==="home"&&!doorTransitionActive')
 dock('Use computer');wait('playerSeat&&document.querySelector("#modalScrim").classList.contains("open")');assert p.evaluate('S.energy===100&&playerSeat.local[0]===2.1&&yeti.position.y>.1');shot('home-computer-seated')
 modal('Moon pose');modal('I bought the dip');modal('Submit meme');assert p.evaluate('S.energy===100&&S.receipts.length===0&&!!playerSeat')
 modal('Wen moon?');modal('Submit meme');wait('S.receipts.length===1&&S.energy===80');shot('home-computer-paid')
 dock('Stand up');wait('!playerSeat');assert p.evaluate('S.energy===80')
 # Actual bed cancellation before settlement; then lie down and proceed into existing day summary.
 dock('Sleep');wait('!!sleepActivity');dock('Cancel sleep');assert p.evaluate('!sleepActivity&&S.day===1&&Object.keys(S.settlements).length===0&&S.energy===80')
 dock('Sleep');wait('sleepActivity?.elapsed>1');shot('bed-sleep');assert p.evaluate('S.day===1&&Object.keys(S.settlements).length===0')
 wait('document.querySelector("#modalCard").dataset.locked==="settlement"');assert p.evaluate('Object.keys(S.settlements).length===1&&S.day===1')
 q=p.evaluate('S.wallet');p.reload();tap(p.locator('#continueBtn'));wait('document.querySelector("#modalCard").dataset.locked==="settlement"');assert p.evaluate('S.wallet')==q;modal('Start day 2');wait('S.day===2&&S.energy===100')
 if p.evaluate('S.eventPending'):
  tap(p.locator('#phoneBtn'));tap(p.locator('#modalCard button').filter(has_text='REJECT and block'));modal('Back to town')
 # Free café chair occupancy and physical stand; if initial seat occupied, NPC yields then retry.
 at_door('hangout');nav('Lifestyle Hub');wait('activeRoom?.userData.id==="hangout"&&!doorTransitionActive')
 before=p.evaluate('({energy:S.energy,wallet:S.wallet,day:S.day})')
 dock('Sit at café')
 try:wait('!!playerSeat',12000)
 except Exception:
  dock('Sit at café');wait('!!playerSeat',30000)
 shot('cafe-seated');assert p.evaluate('playerSeat.local[0]===2.1&&playerSeat.local[1]===-.72&&yeti.position.y>.1')
 dock('Stand up');wait('!playerSeat');assert p.evaluate('({energy:S.energy,wallet:S.wallet,day:S.day})')==before
 dock('Exit');wait('!activeRoom&&!doorTransitionActive')
 # Actual bench click, explicit position-only fixture near approved empty Gig Board bench.
 p.evaluate('yeti.position.set(-3,surfaceHeight(-3,7.9),7.9);walkTarget=null;routeQueue=[];onArrive=null')
 p.wait_for_timeout(1600)
 bench=p.evaluate('''()=>{let g=window.__outdoorBenches.find(v=>v.userData.bench.x===-3),s=g.userData.bench,v=new THREE.Vector3(s.x,s.y,s.z).project(camera);return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2}}''')
 assert 0<bench['x']<390 and 136<bench['y']<700,bench
 p.touchscreen.tap(bench['x'],bench['y']);wait('playerSeat?.outdoor',30000);shot('outdoor-bench');assert p.evaluate('({energy:S.energy,wallet:S.wallet,day:S.day})')==before
 nav('Gig Board');wait('!playerSeat&&document.querySelector("#panelScrim").classList.contains("open")');assert p.evaluate('({energy:S.energy,wallet:S.wallet,day:S.day})')==before
 assert not errors,errors
 print('PASS physical home computer seating, correct/wrong meme, free stand, cancel and settle bed once, reload, cafe and outdoor bench free',json.dumps(before),flush=True)
 b.close()
