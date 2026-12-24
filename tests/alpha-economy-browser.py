"""Independent alpha gameplay acceptance: actual UI via no-WebGL fallback.
No mutations except explicit labelled save fixtures. Playwright Chromium (not physical).
CHROMIUM=... ENTRY=... python tests/alpha-economy-browser.py
"""
from pathlib import Path
import os, re, math, json
from playwright.sync_api import sync_playwright
ENTRY=Path(os.getenv("ENTRY",str(Path(__file__).resolve().parent.parent/"dist/index.html"))).resolve().as_uri()
BINARY=os.environ.get('CHROMIUM')
FAST_UI=False
def activate(locator):
    if not FAST_UI:
        locator.click(timeout=25000);return
    # Accelerated browser action through genuine enabled DOM controls (no hit-testing);
    # first-day and Day2/settings checks always retain real Playwright clicks.
    locator.wait_for(state='visible',timeout=25000)
    locator.evaluate("(el)=>{if(el.disabled||el.getAttribute('aria-disabled')==='true') throw Error('Disabled control');el.click()}")

def snapshot(p):return p.evaluate("JSON.parse(JSON.stringify(S))")
def close_panel(p):
    if p.locator('#panelScrim.open').count():activate(p.locator('#panelCard .closeX'))
def close_outcome(p):
    if p.locator('#modalScrim.open').count():activate(p.locator('#modalCard button').filter(has_text='Back to town'))
def action(p,selector,title):
    activate(p.locator(selector+' button').filter(has_text=title).filter(visible=True).first)
def modal(p,title):
    action(p,'#modalCard',title)
def panel(p,title):
    action(p,'#panelCard',title)
def nav(p,destination):
    close_panel(p);activate(p.locator('#navRow button').filter(has_text=destination))
def guest(browser,width=375,height=812):
    p=browser.new_page(viewport={'width':width,'height':height},is_mobile=width<768,has_touch=width<768,reduced_motion='reduce')
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('https://**/*',lambda r:r.abort())
    p.goto(ENTRY);p.locator('#playBtn').click();p.wait_for_function('playing')
    if p.locator('#revealDismiss').is_visible():p.locator('#revealDismiss').click()
    assert p.evaluate('window.__noWebGL'), 'Expected fallback (no-WebGL)'
    return p,errors
def reload_guest(p):
    p.reload();p.locator('#continueBtn').click();p.wait_for_function('playing')
    if p.locator('#revealDismiss').is_visible():p.locator('#revealDismiss').click()
def pay_meme(p):
    before=snapshot(p);assert before['day']==1 and before['energy']==100 and before['receipts']==[]
    gig=next(g for g in before['gigs'] if g['name']=='Create a meme')
    nav(p,'Gig Board');panel(p,'Accept: Create a meme')
    assert snapshot(p)['energy']==100
    panel(p,'Go to home computer: Create a meme');panel(p,'Use computer: Create a meme')
    modal(p,'Moon pose');modal(p,'Payday at last!');modal(p,'Submit meme')
    if os.getenv('ASSERT_INLINE')=='1':
       inline=p.locator('.memeFeedbackError');assert inline.is_visible() and 'No energy or Cash used' in inline.inner_text()
    wrong=snapshot(p);assert wrong['wallet']==before['wallet'] and wrong['energy']==100 and not wrong['receipts']
    # Close, reload and resume the actual draft. The selected wrong pairing must remain saved.
    p.reload();p.locator('#continueBtn').click()
    nav(p,'Home');panel(p,'Use computer: Create a meme')
    assert 'Selected: Moon pose' in p.locator('#modalCard').inner_text()
    assert 'Selected: Payday at last!' in p.locator('#modalCard').inner_text()
    modal(p,'Wen moon?');modal(p,'Submit meme')
    p.wait_for_function('S.receipts.length===1')
    after=snapshot(p);assert after['energy']==80 and round(after['wallet']-before['wallet'],2)==gig['pay']
    assert len(after['memeGallery'])==1 and after['memeGallery'][0]['jobId']==after['receipts'][0]['id']
    reload_guest(p)
    reloaded=snapshot(p);assert reloaded['receipts']==after['receipts'] and reloaded['memeGallery']==after['memeGallery'] and reloaded['wallet']==after['wallet'] and reloaded['energy']==80
    nav(p,'Gig Board');assert p.locator('#panelCard button').filter(has_text='Accept: Create a meme').is_disabled()
    close_panel(p)
    print('PASS first day wrong free, draft reload, correct paid exactly once, duplicate disabled; '+json.dumps({'start':before['wallet'],'pay':gig['pay'],'energy':after['energy']}),flush=True)
def regular_gig(p):
    # Only existing generated eligible non-delivery/non-meme gig; no seeded work or direct state mutation.
    st=snapshot(p);g=next((g for g in st['gigs'] if not g['done'] and st['rep']>=g['repGate'] and st['energy']>=g['cost'] and g['name'] not in ['Create a meme','Deliver ice parcels'] and not re.search('Audit a meme|After Dark',g['name'])),None)
    if not g:return False
    nav(p,'Gig Board');panel(p,'Accept: '+g['name']);panel(p,'Complete active job: '+g['name'])
    if p.evaluate('!!phoneEventTimer'):p.wait_for_selector('#modalScrim.open',timeout=8000)
    if p.locator('#modalCard[data-locked=phone]').count(): # auto-story on action, safest first choice
        activate(p.locator('#modalCard .actionBtn:enabled').first);close_outcome(p)
    close_panel(p)
    return True
def phone_choice(p,label=None):
    s=snapshot(p)
    activate(p.locator('#phoneBtn'));p.wait_for_selector('#modalCard[data-locked=phone]',timeout=10000)
    # Scripted malicious links are inert text and never trigger a browser navigation.
    assert p.locator('#modalCard a').count()==0
    p.keyboard.press('Escape');assert p.locator('#modalCard[data-locked=phone]').count()
    if label:modal(p,label)
    else:activate(p.locator('#modalCard .actionBtn:enabled').first)
    close_outcome(p)
    r=snapshot(p);assert len(r['usedEvents'])==len(s['usedEvents'])+1
    return r
def settle(p,reload_summary=False):
    close_panel(p)
    st=snapshot(p);day=st['day'];expected=round(st['wallet']-.4,2)
    activate(p.locator('#endDayBtn'))
    p.wait_for_selector('#modalCard[data-locked=settlement]',timeout=10000)
    after=snapshot(p);assert str(day) in after['settlements'];assert after['wallet']==expected, (st,after)
    p.keyboard.press('Escape');assert p.locator('#modalCard[data-locked=settlement]').count()
    if reload_summary:
       reload_guest(p);p.wait_for_selector('#modalCard[data-locked=settlement]',timeout=10000)
       r=snapshot(p);assert r['wallet']==after['wallet'] and r['settlements']==after['settlements']
    if day==30 or p.locator('#modalCard button').filter(has_text='See final results').count():
       modal(p,'See final results');p.wait_for_selector('#modalCard[data-locked=final]')
       return False
    modal(p,'Start day '+str(day+1))
    p.wait_for_function(f'S.day==={day+1}&&S.energy===100')
    return True
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=BINARY,args=['--no-sandbox','--disable-webgl','--mute-audio'])
 p,errors=guest(b,375)
 pay_meme(p);first=snapshot(p)
 assert settle(p,True)
 assert snapshot(p)['day']==2 and snapshot(p)['energy']==100
 pre=snapshot(p);out=phone_choice(p,'REJECT and block')
 assert out['wallet']==pre['wallet'] and out['energy']==100 and out['heat']==0 and out['stats']['scamsBeat']==1
 assert out['badges'].count('scamDodger')==1 and out['usedEvents']==['lofiTrap']
 assert p.locator('#hudMood').inner_text().endswith('68')
 reload_guest(p);assert snapshot(p)['usedEvents']==['lofiTrap'] and p.locator('#hudMood').inner_text().endswith('68')
 p.locator('#phoneBtn').click();p.wait_for_timeout(700);assert not p.locator('#modalCard[data-locked=phone]').count()
 print('PASS Day2 before/after mood 60→68, local badge once, no external link/approval, replay prevented after reload',flush=True)
 # Settings persistence exercise at 375px.
 p.locator('#helpBtn').click();panel_text=p.locator('#modalCard').inner_text();assert all(s in panel_text for s in ['Master mute','Music','Ambience','SFX','Graphics','Reduced motion'])
 p.locator('input[aria-label="Music volume"]').fill('33'); p.locator('input[aria-label="Ambience volume"]').fill('22');p.locator('input[aria-label="SFX volume"]').fill('44')
 modal(p,'Master mute: off');p.locator('.settingsClose').click()
 reload_guest(p);p.locator('#helpBtn').click();assert all(p.locator('input[aria-label="'+label+' volume"]').input_value()==v for label,v in [('Music','33'),('Ambience','22'),('SFX','44')]);assert 'Master mute: on' in p.locator('#modalCard').inner_text();p.locator('.settingsClose').click()
 print('PASS settings persist music=33 ambience=22 SFX=44 and master mute',flush=True)
 # Ensure the unseeded result can win from either start by doing existing jobs in the first 7 days
 FAST_UI=os.getenv('FAST_SEASON')=='1';print('Subsequent season mode:', 'enabled browser DOM button activation; no hit-testing' if FAST_UI else 'hit-tested clicks', flush=True)
 labels={16:'Hold Cash, stay liquid',22:'Skip and cool Heat',29:'Lock in safe win'}
 while not snapshot(p)['over']:
    s=snapshot(p);d=s['day']
    if s['eventPending']:phone_choice(p,labels.get(d))
    if d<=7:regular_gig(p)
    if not settle(p,reload_summary=d in (10,30)):break
    if d%5==0:print('Day '+str(d)+' settled',flush=True)
 end=snapshot(p);assert end['day']==30 and end['over'] and end['finishedSeason'] and end['badges'].count('survivor')==1
 assert len(end['settlements'])==30 and len(end['usedEvents'])==14 and len(set(end['usedEvents']))==14
 reload_guest(p);assert snapshot(p)['finishedSeason'] and snapshot(p)['wallet']==end['wallet'] and snapshot(p)['badges'].count('survivor')==1
 assert not errors,errors
 print('PASS real guest win, 30 settlements only, 14 unique stories, final and reload Survivor once: '+json.dumps({'cash':end['wallet'],'receipts':len(end['receipts']),'day':end['day']}),flush=True)
 p.close()
 FAST_UI=False
 p,errors=guest(b,1280,800)
 assert settle(p);bad=phone_choice(p,'APPROVE unlimited');assert bad['heat']==1 and p.locator('#hudMood').inner_text().endswith('48')
 assert 'scamDodger' not in bad['badges'] and bad['stats']['lostToScams']>0
 FAST_UI=os.getenv('FAST_SEASON')=='1'
 # Intentionally refuse to earn Cash; choose unaffordable risks and rent drains in the existing production rules.
 while not snapshot(p)['over']:
    s=snapshot(p);d=s['day']
    if s['eventPending']:
       phone_choice(p,{4:'Use the sketchy gas faucet',6:'Ape blind'}.get(d))
       if snapshot(p)['over']:break
    if not settle(p,True):break
 end=snapshot(p);assert end['over'] and end['finishedSeason'] is False and 'survivor' not in end['badges'];assert end['day']<=30
 reload_guest(p);assert snapshot(p)['over'] and snapshot(p)['finishedSeason'] is False and snapshot(p)['wallet']==end['wallet'] and 'survivor' not in snapshot(p)['badges']
 assert not errors,errors
 print('PASS unseeded guest failure & continued failure report: '+json.dumps({'day':end['day'],'cash':end['wallet']}),flush=True)
 b.close()
