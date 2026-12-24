"""Actual guest UI browser fault injection on local isolated candidate.
Primary-only failure must recover stage on reload. Both-key failure must
make unsaved state explicit; Retry and Export must work. No public data."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
URL=Path(os.environ['ENTRY']).resolve().as_uri()
KEY='yeti-hustle-v2'
def state(p):return p.evaluate('JSON.parse(JSON.stringify(S))')
def guest(b):
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce',accept_downloads=True)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(URL);p.locator('#playBtn').click()
 if p.locator('#revealDismiss').is_visible():p.locator('#revealDismiss').click()
 return p,errors
def action(p,sel,text):p.locator(sel+' button').filter(has_text=text).first.click(timeout=25000)
def begin(p):
 p.locator('#navRow button').filter(has_text='Gig Board').click();action(p,'#panelCard','Accept: Create a meme');action(p,'#panelCard','Go to home computer: Create a meme');action(p,'#panelCard','Use computer: Create a meme');action(p,'#modalCard','Moon pose');action(p,'#modalCard','Wen moon?')
def inject(p,both):
 p.evaluate("""both=>{window.oldSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='yeti-hustle-v2'||(both&&k==='yeti-hustle-v2.tmp'))throw new DOMException('Synthetic write failure','QuotaExceededError');return oldSetItem.call(this,k,v)}}""",both)
def durable(p,key=KEY):return p.evaluate("k=>JSON.parse(localStorage.getItem(k))",key)
def reload(p):
 p.reload();p.locator('#continueBtn').click();p.wait_for_function('playing')
def check_same(p,paid):
 s=state(p);assert s['wallet']==paid['wallet'] and s['energy']==paid['energy']==80 and s['receipts']==paid['receipts'] and s['memeGallery']==paid['memeGallery']
 p.locator('#navRow button').filter(has_text='Gig Board').click();assert p.locator('#panelCard button').filter(has_text='Accept: Create a meme').is_disabled()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-webgl','--mute-audio'])
 p,errors=guest(b);begin(p);pre=state(p);inject(p,False);action(p,'#modalCard','Submit meme');p.wait_for_function('S.receipts.length===1')
 paid=state(p);assert paid['energy']==80 and len(paid['memeGallery'])==1
 assert len(durable(p)['receipts'])==0 and len(durable(p,KEY+'.tmp')['receipts'])==1
 assert durable(p,KEY+'.tmp')['saveRevision']>durable(p)['saveRevision'];assert p.locator('#saveStatus').is_visible()
 assert 'verified recovery copy' in p.locator('#saveStatusText').inner_text()
 reload(p);check_same(p,paid);assert len(durable(p)['receipts'])==1 and durable(p,KEY+'.tmp') is None
 assert not errors,errors;p.close()
 print('PASS primary-only storage failure: visible recovery notice, staged receipt/energy/wallet/gallery preserved after reload, no second payout',flush=True)
 p,errors=guest(b);begin(p);pre=state(p);inject(p,True);action(p,'#modalCard','Submit meme');p.wait_for_function('S.receipts.length===1');paid=state(p)
 assert paid['energy']==80 and len(paid['memeGallery'])==1 and len(durable(p)['receipts'])==0 and durable(p,KEY+'.tmp') is None
 assert p.locator('#saveStatus').is_visible() and 'Progress may only be in memory' in p.locator('#saveStatusText').inner_text()
 assert 'Receipt saved' not in p.locator('#toast').inner_text()
 # Export reads actual in-memory state, works even when the browser refuses to write.
 with p.expect_download(timeout=15000) as got:p.locator('#saveExportBtn').click()
 exported=json.loads(got.value.path().read_text());assert exported['receipts']==paid['receipts'] and exported['wallet']==paid['wallet'] and exported['energy']==80
 p.evaluate('()=>{Storage.prototype.setItem=window.oldSetItem;}');p.locator('#saveRetryBtn').click()
 p.wait_for_function("document.getElementById('saveStatus').hidden")
 assert durable(p)['receipts']==paid['receipts'] and durable(p,KEY+'.tmp') is None
 reload(p);check_same(p,paid);assert not errors,errors;p.close()
 print('PASS both-key storage failure: persistent unsaved warning/no false receipt-saved toast; exported actual receipt; Retry after restored storage persists exactly once and reload preserves it',flush=True)
 b.close()
