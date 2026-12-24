"""Actual guest UI onboarding walkthrough; 375/390 and desktop emulated, no WebGL.
No saves seeded. Playwright genuine click hit tests. CHROMIUM=<binary> python test."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
SHOTS=Path(os.environ['SHOTS']) if os.getenv('SHOTS') else None
if SHOTS:SHOTS.mkdir(parents=True,exist_ok=True)
ENTRY=Path(os.environ.get("ENTRY",str(Path(__file__).resolve().parents[1]/"dist/index.html"))).resolve().as_uri()
def click(p,sel):p.locator(sel).click(timeout=20000)
def panel(p,word):p.locator('#panelCard button').filter(has_text=word).first.click(timeout=20000)
def modal(p,word):p.locator('#modalCard button').filter(has_text=word).first.click(timeout=20000)
def journal(p,title):
    click(p,'#yetiMiniMap')
    p.locator('.ynav-journal h3').filter(has_text=title).wait_for(timeout=10000)
    return p.locator('.ynav-journal').inner_text()
def close(p):click(p,'.ynav-close')
def closepanel(p):
    if p.locator('#panelScrim.open').count():click(p,'#panelCard .closeX')
def snap(p):return p.evaluate('JSON.parse(JSON.stringify(S))')
def reload(p):
    p.reload();click(p,'#continueBtn');p.wait_for_function('playing')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-webgl','--mute-audio'])
 for width,height in [(375,812),(390,844),(1280,800)]:
    p=b.new_page(viewport={'width':width,'height':height},is_mobile=width<800,has_touch=width<800,reduced_motion='reduce')
    p.add_init_script("window.AudioContext=window.webkitAudioContext=class{constructor(){throw Error('Silent QA')}}")
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort())
    p.goto(ENTRY);click(p,'#playBtn');p.wait_for_function('playing')
    if p.locator('#revealDismiss').is_visible():click(p,'#revealDismiss')
    original=snap(p)
    assert p.locator('#navRow [data-loc=gigs]').get_attribute('aria-label').endswith('new gigs available')
    assert 'newGigNotice' in p.locator('#navRow [data-loc=gigs]').get_attribute('class')
    assert 'Accept your first gig' in journal(p,'Accept your first gig')
    assert p.locator('.ynav-journey-progress .done').count()==0
    if SHOTS:p.screenshot(path=str(SHOTS/f'{width}-first-steps.png'),timeout=15000)
    click(p,'.ynav-journal-toggle'); assert p.locator('.ynav-journey-action').is_hidden()
    close(p);reload(p);journal(p,'Accept your first gig');assert 'Resume hints' in p.locator('.ynav-journal-toggle').inner_text()
    click(p,'.ynav-journal-toggle');click(p,'.ynav-journey-action')
    panel(p,'Accept: Create a meme');closepanel(p)
    assert 'newGigNotice' not in p.locator('#navRow [data-loc=gigs]').get_attribute('class')
    assert snap(p)['energy']==100
    journal(p,'Finish your first job');assert p.locator('.ynav-journey-progress .done').count()==1
    click(p,'.ynav-journey-action');panel(p,'Use computer: Create a meme')
    modal(p,'Moon pose');modal(p,'Wen moon?');modal(p,'Submit meme')
    p.wait_for_function('S.receipts.length===1');closepanel(p)
    paid=snap(p);assert paid['energy']==80 and paid['wallet']>original['wallet']
    reload(p);assert 'newGigNotice' not in p.locator('#navRow [data-loc=gigs]').get_attribute('class');text=journal(p,'Rest at Home')
    assert 'First payment:' in text and p.locator('.ynav-journey-progress .done').count()==2
    close(p);click(p,'#endDayBtn')
    p.locator('.nightPreview').wait_for();assert 'Burner Phone: a new story awaits' in p.locator('.nightPreview').inner_text()
    if SHOTS:p.screenshot(path=str(SHOTS/f'{width}-settlement.png'),timeout=15000)
    settled=snap(p);assert settled['wallet']==round(paid['wallet']-.40,2)
    reload(p);assert p.locator('.nightPreview').is_visible();assert snap(p)['settlements']==settled['settlements']
    modal(p,'Start day 2');p.wait_for_function('S.day===2')
    assert 'newGigNotice' in p.locator('#navRow [data-loc=gigs]').get_attribute('class');journal(p,'Day 2: read your phone');assert p.locator('.ynav-journey-progress .done').count()==3
    assert snap(p)['energy']==100;click(p,'.ynav-journey-action')
    modal(p,'REJECT and block');modal(p,'Back to town')
    p.wait_for_function('S.usedEvents.includes("lofiTrap")')
    journal(p,'First steps complete');assert p.locator('.ynav-journey-progress .done').count()==4 and p.locator('.ynav-journey-action').is_hidden()
    if SHOTS:p.screenshot(path=str(SHOTS/f'{width}-journey-complete.png'),timeout=15000)
    assert p.locator('#hudMood').inner_text()=='68/100';assert p.locator('#hudHeat').inner_text()=='0/5';assert not errors,errors
    print(f'PASS {width}x{height}: genuine UI journal hide/resume/reload, free accept, actual receipt, settlement reload, real scheduled Day2 phone, 4/4 milestones, Mood/Heat',flush=True)
    close(p);p.close()
 b.close()
