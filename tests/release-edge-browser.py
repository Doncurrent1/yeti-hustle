"""Actual touch regression for delivery arrival, cancellation/reload, fallback and labels.
The fixture seeds one deterministic approved gig; all settlement actions are real UI taps.
CHROMIUM=/path/to/chromium ENTRY=/path/to/dist/index.html python tests/release-edge-browser.py
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'index.html'))).resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce')
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(URL);p.locator('#playBtn').tap()
 p.evaluate("""()=>{S.wallet=12.5;S.gigs=[{id:'job:d1:deliver-ice-parcels',name:'Deliver ice parcels',desc:'Three stops',pay:.90,cost:15,repGate:0,done:false}];S.activeJob=null;let l=LOCATIONS.find(x=>x.id==='gigs');yeti.position.set(l.door[0],terrainHeight(...l.door),l.door[1]);updateHUD()}""")
 def nav(name):p.locator('#navRow button').filter(has_text=name).tap(timeout=30000)
 def panel(name):p.locator('#panelCard button').filter(has_text=name).tap(timeout=45000)
 def modal(name):p.locator('#modalCard button').filter(has_text=name).tap(timeout=45000)
 def wait(expr):p.wait_for_function(expr,timeout=70000)
 def unpaid(n):assert p.evaluate(f"S.gigs[0].parcelStops==={n}&&S.wallet===12.5&&S.energy===100&&S.receipts.length===0")
 def delivered(n,id):
  wait(f'S.gigs[0].parcelStops==={n}')
  dist=p.evaluate(f"Math.hypot(yeti.position.x-LOCATIONS.find(x=>x.id==='{id}').door[0],yeti.position.z-LOCATIONS.find(x=>x.id==='{id}').door[1])")
  assert dist<.6,dist
 nav('Gig Board');panel('Accept: Deliver ice parcels');panel('Complete active job: Deliver ice parcels')
 modal('Deliver to Home porch');p.wait_for_timeout(500);unpaid(0)
 # Deliberate watchdog fixture: the actual live delivery arrival callback is armed,
 # then a timeout is injected while still distant. No delivery credit or payout.
 p.evaluate('walkTimer=12.1');wait('!walkTarget');unpaid(0)
 nav('Gig Board');wait("document.querySelector('#panelScrim').classList.contains('open')");panel('Complete active job: Deliver ice parcels')
 modal('Deliver to Home porch');p.wait_for_timeout(300);unpaid(0)
 # A new destination replaces the route and its pending arrival callback.
 nav('Gig Board');wait("document.querySelector('#panelScrim').classList.contains('open')");unpaid(0);panel('Complete active job: Deliver ice parcels')
 modal('Deliver to Home porch');delivered(1,'home');unpaid(1)
 # Reload after a completed stop, then resume via Board.
 p.reload();p.locator('#continueBtn').tap();unpaid(1);nav('Gig Board');panel('Complete active job: Deliver ice parcels')
 modal('Deliver to Bank steps');p.wait_for_timeout(500);unpaid(1);delivered(2,'bank');unpaid(2)
 modal('Deliver to Lifestyle Hub door');p.wait_for_timeout(500);unpaid(2);delivered(3,'hangout')
 assert p.evaluate('S.wallet===13.4&&S.energy===85&&S.receipts.length===1&&S.gigs[0].done')
 p.reload();p.locator('#continueBtn').tap();assert p.evaluate('S.wallet===13.4&&S.energy===85&&S.receipts.length===1&&S.gigs[0].done')
 assert p.evaluate("[3,5,6,10].map(memeMilestone).join(',')==='Rare frame,Rare frame,Moon Rider,Meme Lord'")
 assert not errors,errors
 print('PASS route cancellation, reload and actual 3 door arrivals, one 0.90 Cash/15% receipt, exact meme milestones',flush=True)
 b.close()
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-webgl']);p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(URL);p.locator('#playBtn').tap()
 assert p.evaluate('playing&&window.__noWebGL&&document.querySelectorAll("#navRow button").length===5')
 nav('Bank');assert p.locator('#panelCard h2').inner_text()=='Frosty Finance Bank';panel('Save 1.00 Cash');assert p.evaluate('S.energy===95&&S.savings===1')
 p.locator('#panelCard .closeX').tap();nav('Market');assert '$LOFI' in p.locator('#panelCard').inner_text();panel('Buy 1.00 Cash of $LOFI');assert p.evaluate('S.energy===85&&S.tokenUnits>0')
 assert not errors,errors
 print('PASS no-WebGL list, Frosty Finance Bank and $LOFI simulated trade; zero page errors',flush=True);b.close()
