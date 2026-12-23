from playwright.sync_api import sync_playwright
from pathlib import Path
import os
ENTRY=(Path(__file__).resolve().parent.parent/'index.html').as_uri()
BROWSER=os.environ.get('CHROMIUM')
SHOTS=Path(os.environ.get('SHOTS','/tmp/yeti-final-qa'));SHOTS.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=BROWSER,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in [(1280,800),(390,844),(360,640)]:
  page=b.new_page(viewport={'width':w,'height':h}, reduced_motion='reduce'); errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.route('https://**/*',lambda r:r.abort());page.goto(ENTRY);page.locator('#playBtn').click(timeout=10000);page.wait_for_timeout(1200)
  assert page.evaluate('S.energy')==100 and not errors,errors
  page.screenshot(path=str(SHOTS/f'town-{w}.png'))
  page.locator('#navRow button').filter(has_text='Gig Board').click(timeout=8000)
  page.locator('#panelScrim.open').wait_for(timeout=25000)
  page.locator('#panelCard button').filter(has_text='Accept: Create a meme').click();assert page.evaluate('S.energy')==100
  page.screenshot(path=str(SHOTS/f'gigs-{w}.png'))
  page.locator('#panelCard button').filter(has_text='Go to home computer').click();page.locator('#homeDock button').filter(has_text='Use computer: Create a meme').wait_for(timeout=30000)
  page.wait_for_timeout(1000); page.screenshot(path=str(SHOTS/f'home-{w}.png'));initial=page.evaluate('yeti.position.z');page.keyboard.press('w');page.wait_for_timeout(800);assert page.evaluate('yeti.position.z') < initial and page.evaluate('S.energy') == 100; page.locator('#homeDock button').filter(has_text='Use computer: Create a meme').click()
  page.locator('#modalCard button').filter(has_text='Moon pose').click();page.locator('#modalCard button').filter(has_text='I bought the dip. It dipped again.').click();page.locator('#modalCard button').filter(has_text='Submit meme').click(); assert page.evaluate('S.energy===100&&S.receipts.length===0')
  page.locator('#modalCard button').filter(has_text='Wen moon?').click();page.locator('#modalCard button').filter(has_text='Submit meme').click(); page.wait_for_timeout(600);assert page.evaluate('S.energy===80&&S.receipts.length===1&&S.memeGallery.length===1')
  print('PASS',w,h,'no energy for travel/accept/retry; 20% charge once; one receipt/gallery', 'errors',errors,flush=True)
  page.reload();page.locator('#continueBtn').click(timeout=8000);assert page.evaluate('S.energy===80&&S.receipts.length===1&&S.memeGallery.length===1')
  page.locator('#helpBtn').click();assert page.locator('#modalCard').get_by_text('Settings',exact=True).is_visible();page.screenshot(path=str(SHOTS/f'settings-{w}.png'));print('PASS reload and settings',w,'errors',errors,flush=True);assert not errors;page.close()
 b.close()
