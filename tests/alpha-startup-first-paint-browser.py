"""Actual cold first-paint audit, using delayed exact dist resources over a
Playwright fixture origin. Desktop/mobile emulation, no WebGL or audio output.
No legacy intro, not a screenshot overlay. Retry after real blocked dependency."""
from pathlib import Path
from playwright.async_api import async_playwright
import asyncio,os,mimetypes
ROOT=Path(os.getenv('DIST',str(Path(__file__).resolve().parents[1]/'dist')))
BASE='https://yeti-game.test/'
OUT=Path(os.getenv('SHOTS','/tmp/yeti-alpha-startup-evidence'))
OUT.mkdir(exist_ok=True,parents=True)
AUDIT="""(()=>{
 window.paintChecks=[];
 const frame=()=>{
  const t=document.getElementById('title'),h=t?.querySelector('h1'),img=t?.querySelector('.yetiArt');
  if(t&&h&&img&&getComputedStyle(t).display!=='none'){
   let c=getComputedStyle(t),hc=getComputedStyle(h),ic=getComputedStyle(img);
   paintChecks.push({state:t.dataset.startup,bg:c.backgroundColor,shadow:hc.textShadow,transform:ic.transform,tag:t.querySelector('.tag')?.textContent,controls:getComputedStyle(document.getElementById('entryControls')).display});
  }
  if(paintChecks.length<1500)requestAnimationFrame(frame);
 };requestAnimationFrame(frame);
 // No audio output in this startup-only QA.
 window.AudioContext=window.webkitAudioContext=class{constructor(){throw Error('Startup QA silent audio fixture');}};
})();"""
async def main():
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-webgl','--mute-audio'])
  for w,h in [(375,812),(390,844),(1280,800)]:
   p=await browser.new_page(viewport={'width':w,'height':h},is_mobile=w<800,has_touch=w<800,reduced_motion='reduce')
   await p.add_init_script(AUDIT);mode={'delay':True,'blockThree':False};requests=[];errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   async def handler(route):
    u=route.request.url
    if not u.startswith(BASE):await route.abort();return
    relative=u.removeprefix(BASE).split('?')[0] or 'index.html'
    requests.append(relative)
    if mode['blockThree'] and relative=='assets/three.min.js':await route.abort();return
    if mode['delay']:
      if relative=='assets/three.min.js':await asyncio.sleep(2.5)
      elif relative=='ui/alpine.js':await asyncio.sleep(3)
      elif relative=='ui/alpine.css':await asyncio.sleep(1.0)
    path=ROOT/relative
    if not path.is_file():await route.abort();return
    await route.fulfill(status=200,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream',body=path.read_bytes())
   await p.route('**/*',handler)
   await p.goto(BASE,wait_until='commit')
   await p.locator('#startupGate').wait_for(state='visible',timeout=5000)
   assert await p.locator('#title').get_attribute('data-startup')=='loading'
   assert await p.locator('#entryControls').is_hidden()
   assert await p.locator('#startupStatus').inner_text()=='Preparing Alpine Valley…'
   assert await p.locator('#title .tag').inner_text()=='30 days. One mountain town. Make it yours.'
   await p.screenshot(path=str(OUT/f'{w}-cold-loading.png'),timeout=15000)
   await p.wait_for_function("document.querySelector('#title').dataset.startup==='ready'",timeout=15000)
   assert await p.locator('#startupGate').is_hidden() and await p.locator('#playBtn').is_visible()
   await p.screenshot(path=str(OUT/f'{w}-ready-entry.png'),timeout=15000)
   frames=await p.evaluate('paintChecks')
   assert any(f['state']=='loading' for f in frames),frames[:3]
   assert all(f['bg'] in ('rgb(9, 44, 60)','rgba(9, 44, 60, 0.88)') or f['bg'].startswith('rgba(9, 44, 60, 0.87') for f in frames),frames[-3:]
   assert all(f['shadow']=='none' and f['transform']=='none' and f['tag']=='30 days. One mountain town. Make it yours.' for f in frames),frames[-2:]
   assert all(f['controls']=='none' for f in frames if f['state']!='ready'),frames[-3:]
   assert requests.count('ui/alpine.css')==1,requests
   assert not errors,errors
   await p.locator('#playBtn').click();await p.wait_for_function('playing')
   original=await p.evaluate('({run:S.runId,cash:S.wallet,day:S.day})')
   assert original['day']==1
   # Fresh reload with a deliberately blocked required Three dependency.
   mode.update(delay=False,blockThree=True);await p.reload(wait_until='domcontentloaded')
   await p.locator('#startupRetry').wait_for(state='visible',timeout=15000)
   assert await p.locator('#entryControls').is_hidden() and await p.locator('#title').get_attribute('data-startup')=='failed'
   assert 'saved season stays' in await p.locator('#startupStatus').inner_text()
   await p.screenshot(path=str(OUT/f'{w}-blocked-retry.png'),timeout=15000)
   mode['blockThree']=False;await p.locator('#startupRetry').click()
   await p.wait_for_function("document.querySelector('#title').dataset.startup==='ready'",timeout=15000)
   await p.locator('#continueBtn').click();await p.wait_for_function('playing')
   assert await p.evaluate('({run:S.runId,cash:S.wallet,day:S.day})')==original
   print(f'PASS {w}x{h}: {len(frames)} actual entry-frame samples; approved teal only, old title style/text absent; delayed theme/Three/alpine.js; blocked dependency retry restores existing guest save',flush=True)
   await p.close()
  await browser.close()
asyncio.run(main())
