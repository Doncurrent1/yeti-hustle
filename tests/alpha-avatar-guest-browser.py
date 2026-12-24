"""Actual guest creator and persistence, fallback UI. Browser viewport emulation.
No audio output. No wallet/NFT. No seeded save, no game-state mutation."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ENTRY=Path(os.getenv('ENTRY',str(Path(__file__).resolve().parents[1]/'dist/index.html'))).resolve().as_uri()
def click(p,sel):p.locator(sel).click(timeout=25000)
def modal(p,word):p.locator('#modalCard button').filter(has_text=word).first.click(timeout=25000)
def avatar(p):return p.evaluate('JSON.parse(JSON.stringify(activeAvatar))')
def profile(p):return p.evaluate('({run:S.runId,cash:S.wallet,energy:S.energy,day:S.day,gigs:S.stats.gigs,receipts:S.receipts})')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-webgl','--mute-audio'])
 for w,h in [(375,812),(390,844),(1280,800)]:
  p=b.new_page(viewport={'width':w,'height':h},is_mobile=w<800,has_touch=w<800,reduced_motion='reduce')
  p.add_init_script("window.AudioContext=window.webkitAudioContext=class{constructor(){throw Error('Silent QA')}}")
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort())
  p.goto(ENTRY);click(p,'#avatarCreateBtn')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.locator('.yavatar-primary').focus();p.keyboard.press('Tab');assert p.evaluate("document.activeElement.dataset.palette==='classic'")
  p.keyboard.press('Shift+Tab');assert p.evaluate("document.activeElement.classList.contains('yavatar-primary')")
  assert p.locator('.yavatar').is_visible() and p.locator('.yavatar-option').count()==5 and p.locator('.yavatar-option[aria-pressed=true]').get_attribute('data-palette')=='classic'
  click(p,'.yavatar-option[data-palette=glacier]');assert '3D preview unavailable' in p.locator('.yavatar-previewnote').inner_text()
  p.locator('.yavatar-name input').fill('  Doncurrent <>\u202e  ')
  if os.getenv('SHOTS'):
   out=Path(os.environ['SHOTS']);out.mkdir(exist_ok=True,parents=True);p.screenshot(path=str(out/f'{w}-creator-fallback.png'),timeout=15000)
  click(p,'.yavatar-primary');p.wait_for_function('playing')
  assert avatar(p)=={'palette':'glacier','name':'Doncurrent'}
  state=profile(p);assert state['energy']==100 and state['cash'] in [7.5,12.5] and state['day']==1 and state['gigs']==0 and state['receipts']==[]
  assert p.evaluate("YetiAvatar.read(localStorage,S.runId).name")=='Doncurrent'
  if p.locator('#revealDismiss').is_visible():click(p,'#revealDismiss')
  click(p,'#yetiMiniMap');assert 'Doncurrent · Day 1/30' in p.locator('.ynav-journal').inner_text();click(p,'.ynav-close')
  click(p,'#helpBtn');assert 'Your Yeti: Doncurrent · Glacier Mist' in p.locator('#modalCard').inner_text();modal(p,'Back to town')
  p.reload();click(p,'#continueBtn');p.wait_for_function('playing')
  assert profile(p)==state and avatar(p)=={'palette':'glacier','name':'Doncurrent'}
  # Existing season setup requires explicit confirmation; cancel preserves old profile and save.
  p.reload();click(p,'#avatarCreateBtn');click(p,'.yavatar-option[data-palette=dusk]');p.locator('.yavatar-name input').fill('Other')
  click(p,'.yavatar-primary');assert 'Confirm new season' in p.locator('.yavatar-primary').inner_text() and not p.evaluate('playing')
  click(p,'.yavatar-secondary');assert not p.locator('.yavatar').count()
  click(p,'#continueBtn');p.wait_for_function('playing')
  assert profile(p)==state and avatar(p)=={'palette':'glacier','name':'Doncurrent'}
  assert not errors,errors
  print(f'PASS {w}x{h}: actual guest original palette/name, sanitized local run profile, resume, destructive new-season confirmation/cancel, unchanged Cash/100% energy, no wallet',flush=True);p.close()
 p=b.new_page(viewport={'width':375,'height':812});p.add_init_script("window.AudioContext=window.webkitAudioContext=class{constructor(){throw Error('Silent QA')}}");p.route('https://**/*',lambda r:r.abort())
 p.goto(ENTRY);click(p,'#playBtn');p.wait_for_function('playing');assert avatar(p)=={'palette':'classic','name':''}
 p.reload();click(p,'#continueBtn');p.wait_for_function('playing');assert avatar(p)=={'palette':'classic','name':''}
 print('PASS default one-click guest and existing save without creator profile remain canonical; no forced setup',flush=True)
 b.close()
