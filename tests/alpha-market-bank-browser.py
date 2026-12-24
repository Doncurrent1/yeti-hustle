"""Integrated Bank and read-only reference board through actual guest UI.
Synthetic API responses for deterministic behavior; it does not claim real quote verification."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json
ENTRY=Path(os.getenv('ENTRY',str(Path(__file__).resolve().parents[1]/'dist/index.html'))).resolve().as_uri()
BASE='https://deepbook-indexer.mainnet.mystenlabs.com'
def coin(n,s):return f"0x{n:064x}::fixture::{s}"
rows=[]
for i,s in enumerate(['SUI','DEEP','WAL','NS','SEND','TYPUS','BETH','IKA']):
 rows.append({'pool_id':f"0x{i+1:064x}",'pool_name':s+'_USDC','base_asset_id':coin(i+1,s),'quote_asset_id':coin(99,'USDC'),'base_asset_symbol':s,'quote_asset_symbol':'USDC','base_asset_name':'Synthetic '+s,'quote_asset_name':'Synthetic USDC','base_asset_decimals':9,'quote_asset_decimals':6})
ticker={r['pool_name']:{'isFrozen':0,'last_price':.15*(i+1),'base_volume':10,'quote_volume':2} for i,r in enumerate(rows)}
def snap(p):return p.evaluate('JSON.parse(JSON.stringify(S))')
def hit(p,sel):p.locator(sel).click(timeout=25000)
def panel(p,word):p.locator('#panelCard button').filter(has_text=word).first.click(timeout=25000)
def nav(p,dest):
 if p.locator('#panelScrim.open').count():hit(p,'#panelCard .closeX')
 p.locator('#navRow button').filter(has_text=dest).first.click(timeout=25000)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-webgl','--mute-audio'])
 for width,height in [(375,812),(390,844),(1280,800)]:
    p=b.new_page(viewport={'width':width,'height':height},is_mobile=width<800,has_touch=width<800,reduced_motion='reduce')
    errors=[];requests=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('https://**/*',lambda r:r.abort())
    def route(r):
      requests.append((r.request.method,r.request.url))
      r.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps(rows if r.request.url.endswith('/get_pools') else ticker))
    p.route(BASE+'/**',route)
    p.goto(ENTRY);hit(p,'#playBtn');p.wait_for_function('playing')
    if p.locator('#revealDismiss').is_visible():hit(p,'#revealDismiss')
    nav(p,'Bank');summary=p.locator('.bankAccountSummary');assert summary.is_visible() and all(x in summary.inner_text() for x in ['Wallet available','Savings balance','Outstanding loan','Lent to townsfolk'])
    start=snap(p);panel(p,'Save 1.00 Cash');assert snap(p)['savings']==1 and snap(p)['energy']==95 and snap(p)['wallet']==round(start['wallet']-1,2)
    panel(p,'Withdraw all savings');assert snap(p)['savings']==0 and snap(p)['energy']==90
    panel(p,'Take a 3.00 Cash loan');assert snap(p)['loan']==3 and snap(p)['energy']==85
    panel(p,'Repay loan');assert snap(p)['loan']==0 and snap(p)['energy']==80
    nav(p,'Market');before=snap(p)
    assert p.locator('.ymref-board').count()==1 and not p.locator('.ymref-board').evaluate('(el)=>el.open') and not requests
    hit(p,'.ymref-summary');p.wait_for_function("document.querySelectorAll('.ymref-item').length===6")
    assert len(requests)==2 and all(m=='GET' for m,u in requests)
    assert 'No LOFI symbol pair' in p.locator('.ymref-lofi').inner_text()
    assert 'Trade timestamps not provided' in p.locator('.ymref-status').inner_text()
    hit(p,'.ymref-row summary >> nth=0');assert p.locator('.ymref-identities').first.is_visible()
    hit(p,'.ymref-more');assert p.locator('.ymref-item').count()==8
    assert snap(p)==before
    hit(p,'.ymref-button');p.wait_for_function("!document.querySelector('.ymref-button').disabled")
    assert len(requests)==2 and snap(p)==before
    if os.getenv('SHOTS'):
      out=Path(os.environ['SHOTS']);out.mkdir(parents=True,exist_ok=True);p.screenshot(path=str(out/f'{width}-market-reference.png'),timeout=15000)
    hit(p,'#panelCard .closeX');nav(p,'Market');assert p.locator('.ymref-board').count()==1 and not p.locator('.ymref-board').evaluate('(el)=>el.open')
    hit(p,'.ymref-summary');p.wait_for_function("document.querySelectorAll('.ymref-item').length===6");assert len(requests)==2
    assert not errors,errors
    print(f'PASS {width}x{height} actual guest UI: bank deposit/withdraw/borrow/repay each existing 5% charge; synthetic market reference lazy GET, no game mutation, pagination, cache and remount',flush=True)
    p.close()
 b.close()
