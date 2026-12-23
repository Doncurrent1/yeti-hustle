"""Controlled visual fixture / same-hardware baseline benchmark.
The weather/energy fixture sets only phase/weather in a disposable guest session,
not evidence of economy or progression. Browser screenshots are real 3D rendering.
"""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
P=Path(os.environ.get('SHOTS','/tmp/yeti-living-world-visual'));P.mkdir(exist_ok=True,parents=True)
BASE=Path(os.environ.get('BASE','/tmp/yeti-staging-92cb57/index.html')).as_uri();FINAL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'dist/index.html'))).as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in [(1280,800),(390,844)]:
  for name,url in [('baseline',BASE),('living',FINAL)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=w<700,is_mobile=w<700,reduced_motion='reduce');p.route('https://**/*',lambda r:r.abort());p.goto(url);p.locator('#playBtn').click();p.wait_for_function('playing&&!window.__noWebGL')
   p.locator('#helpBtn').click();p.locator('#modalCard button').filter(has_text='Graphics: high').click();p.locator('.settingsClose').click();p.wait_for_timeout(1200)
   q=p.evaluate('''()=>new Promise(r=>{let frames=0,start=performance.now();function tick(t){frames++;if(t-start>=3000)r({fps:frames*1000/(t-start),triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,npc:typeof livingNPCs==="undefined"?null:livingNPCs.snapshot()});else requestAnimationFrame(tick)}requestAnimationFrame(tick)})''');print('BENCH',name,w,h,json.dumps(q),flush=True);p.close()
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='no-preference', record_video_dir=str(P),record_video_size={'width':390,'height':844});p.route('https://**/*',lambda r:r.abort());errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(FINAL);p.locator('#playBtn').tap();p.wait_for_function('playing&&livingNPCs&&livingWeather')
 p.locator('#helpBtn').tap();p.locator('#modalCard button').filter(has_text='Graphics: high').tap();p.locator('#modalCard button').filter(has_text='Camera: balanced').tap();p.locator('.settingsClose').tap()
 for weather in ['Rain','Snow','Freezing']:
  for energy,phase in [(100,'morning'),(60,'afternoon'),(20,'night')]:
   p.evaluate('([weather,energy])=>{S.weather=weather;S.energy=energy;updateHUD()}',[weather,energy]);p.wait_for_function(f'livingWeather.debugState().weather==="{weather}"&&livingWeather.debugState().phase==="{phase}"')
   p.wait_for_timeout(1400);q=p.evaluate('livingWeather.debugState()');assert q['visible'] and not q['indoors'];print('VISUAL',weather,phase,q,flush=True);p.screenshot(path=str(P/f'{weather}-{phase}.png'))
 # Reload preserves last test fixture weather; no new penalties, same energy.
 p.reload();p.locator('#continueBtn').tap();assert p.evaluate('S.weather==="Freezing"&&S.energy===20')
 assert not errors,errors;v=p.video;p.close();Path(v.path()).rename(P/'weather-tour.webm');b.close()
 print('PASS all nine actual phase/weather renders; visual fixture only; persisted selected state',flush=True)
