"""Emulated standard gamepad input on real browser (not a physical Xbox controller check)."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'dist/index.html'))).as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':1280,'height':800},reduced_motion='reduce')
 p.add_init_script("""(()=>{window.qaGamepad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),mapping:'standard'};Object.defineProperty(navigator,'getGamepads',{value:()=>[qaGamepad]})})()""")
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(URL);p.locator('#playBtn').click();p.wait_for_function('playing&&!window.__noWebGL')
 p.locator('#helpBtn').click();p.locator('#modalCard button').filter(has_text='Graphics: high').click();p.locator('.settingsClose').click()
 x=p.evaluate('yeti.position.x');p.evaluate('qaGamepad.axes[0]=1');p.wait_for_function(f'yeti.position.x>{x+.25}',timeout=30000);p.evaluate('qaGamepad.axes[0]=0');p.wait_for_function('!walkTarget',timeout=30000);assert p.evaluate('S.energy===100')
 # Door test fixture positions player at Home entrance; actual gamepad A and left stick exercise interior movement.
 p.evaluate("""()=>{let l=LOCATIONS.find(x=>x.id==='home');yeti.position.set(l.door[0],surfaceHeight(...l.door),l.door[1])}""")
 p.evaluate('qaGamepad.buttons[0].pressed=true');p.wait_for_function('activeRoom?.userData.id==="home"&&!doorTransitionActive',timeout=30000);p.evaluate('qaGamepad.buttons[0].pressed=false');p.wait_for_timeout(250)
 z=p.evaluate('roomLocal(yeti.position.x,yeti.position.z).z');p.evaluate('qaGamepad.axes[1]=-1');p.wait_for_function(f'roomLocal(yeti.position.x,yeti.position.z).z<{z-.2}',timeout=30000);p.evaluate('qaGamepad.axes[1]=0');p.wait_for_function('!walkTarget',timeout=30000)
 p.locator('#homeDock button').filter(has_text='Sleep').click();p.wait_for_function('!!sleepActivity',timeout=30000);p.evaluate('qaGamepad.buttons[1].pressed=true');p.wait_for_function('!sleepActivity',timeout=10000);p.evaluate('qaGamepad.buttons[1].pressed=false');assert p.evaluate('S.energy===100&&Object.keys(S.settlements).length===0')
 assert not errors,errors;print('PASS emulated standard controller exterior, A near-door, scaled interior stick, B cancel bedside sleep, no energy/settlement',flush=True);b.close()
