"""Fault injection regression: verified newer stage recovers one actual paid receipt.
Actual UI local guest action, synthetic single-key Storage failure; no public data."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-webgl','--mute-audio'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
 p.route('https://**/*',lambda r:r.abort());p.goto(Path(os.environ['ENTRY']).as_uri());p.locator('#playBtn').click()
 if p.locator('#revealDismiss').is_visible():p.locator('#revealDismiss').click()
 def nav(t):p.locator('#navRow button').filter(has_text=t).click()
 def action(sel,t):p.locator(sel+' button').filter(has_text=t).first.click()
 nav('Gig Board');action('#panelCard','Accept: Create a meme');action('#panelCard','Go to home computer: Create a meme');action('#panelCard','Use computer: Create a meme');action('#modalCard','Moon pose');action('#modalCard','Wen moon?')
 p.evaluate("""()=>{window.origSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='yeti-hustle-v2')throw new DOMException('Synthetic write failure','QuotaExceededError');return origSetItem.call(this,k,v)}}""")
 action('#modalCard','Submit meme');p.wait_for_function('S.receipts.length===1')
 assert p.locator('#saveStatus').is_visible() and 'recovery copy' in p.locator('#saveStatusText').inner_text(); assert 'Receipt saved' not in p.locator('#toast').inner_text()
 print('Fault after draft, current:',p.evaluate("({cash:S.wallet,energy:S.energy,receipts:S.receipts.length,saved:JSON.parse(localStorage.getItem('yeti-hustle-v2')).receipts.length,staged:JSON.parse(localStorage.getItem('yeti-hustle-v2.tmp')).receipts.length,toast:document.getElementById('toast').textContent})"),flush=True)
 p.reload();p.locator('#continueBtn').click();p.wait_for_function('playing')
 assert p.evaluate('S.receipts.length===1 && S.memeGallery.length===1 && S.energy===80 && !S.activeJob'); assert p.evaluate("JSON.parse(localStorage.getItem('yeti-hustle-v2')).receipts.length===1 && localStorage.getItem('yeti-hustle-v2.tmp')===null")
 assert not p.locator('#saveStatus').is_visible()
 print('After fresh browser reload, local committed snapshot:',p.evaluate("({cash:S.wallet,energy:S.energy,receipts:S.receipts.length,active:S.activeJob})"),flush=True)
 b.close()
