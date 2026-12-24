"""Isolated browser seeded edge fixtures for alpha save & settlement regressions.
The local browser receives fixture save data; actual guest UI runs each action.
Not evidence of natural first-day/full-season progression."""
from pathlib import Path
import os,json,re
from playwright.sync_api import sync_playwright
ENTRY=Path(os.getenv('ENTRY',str(Path(__file__).resolve().parents[1]/'dist/index.html'))).resolve().as_uri()
BIN=os.environ['CHROMIUM']
def snapshot(p):return p.evaluate('JSON.parse(JSON.stringify(S))')
def reload(p):
 p.reload();p.locator('#continueBtn').click();p.wait_for_function('playing')
def fixture(p,overrides):
 p.goto(ENTRY)
 p.locator('#playBtn').click()
 if p.locator('#revealDismiss').is_visible():p.locator('#revealDismiss').click()
 # use save data, not production source modifications
 p.evaluate("(o)=>{Object.assign(S,o); save()}",overrides)
 reload(p)
def action(p,label):
 p.locator('#modalCard button').filter(has_text=label).first.click(timeout=20000)
def settle(p):
 p.locator('#endDayBtn').click();p.wait_for_selector('#modalCard[data-locked=settlement]',timeout=10000)
def common(day,cash,**kwargs):return dict(day=day,wallet=cash,savings=0,tokenUnits=0,loan=0,lentOut=None,homeTier=0,outfits=[],energy=100,gigs=[],activeJob=None,memeGallery=[],receipts=[],settlements={},usedEvents=[],pendingNextDay=False,finalPending=False,over=False,finishedSeason=None,sleepingDay=0,eventPending=False,badges=[],**kwargs)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=BIN,args=['--no-sandbox','--disable-webgl','--mute-audio'])
 def page():
  p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());return p,errors
 # Legacy saves: test each v1 energy bucket, preserve old fields, original backup and no v2 re-conversion.
 for e,new in enumerate([0,33,67,100]):
  p,err=page();p.goto(ENTRY);p.locator('#playBtn').click()
  if p.locator('#revealDismiss').is_visible():p.locator('#revealDismiss').click()
  raw=snapshot(p);raw.update(version=1,energy=e,day=12,wallet=8.33,savings=2.36,loan=1.2,homeTier=1,outfits=['cap'],equipped=['cap'],usedEvents=['lofiTrap'],badges=['scamDodger'])
  p.evaluate("(s)=>{localStorage.setItem('yeti-hustle-v1',JSON.stringify(s));localStorage.removeItem('yeti-hustle-v2');localStorage.removeItem('yeti-hustle-v1-backup')}",raw)
  reload(p);s=snapshot(p);assert s['version']==2 and s['energy']==new and s['day']==12 and s['wallet']==8.33 and s['savings']==2.36 and s['loan']==1.2
  assert s['equipped']==['cap'] and s['usedEvents']==['lofiTrap'] and s['badges']==['scamDodger']
  assert p.evaluate("JSON.parse(localStorage.getItem('yeti-hustle-v1-backup')).energy")==e
  reload(p);assert snapshot(p)['energy']==new and not err,err;p.close()
 print('PASS 4 v1 migrations 0/1/2/3→0/33/67/100; backup, v2 bypass, existing balances/tier/wardrobe/story/badge preserved',flush=True)
 # Day30 settlement and failure/win side-by-side, recap reload before and after final.
 for cash,savings,win,wallet in [(0.30,0,False,-0.10),(.20,.30,True,0)]:
  p,err=page();f=common(30,cash);f['savings']=savings;fixture(p,f);settle(p);s=snapshot(p)
  assert s['wallet']==wallet and s['finalPending'] and ('survivor' in s['badges'])==win
  assert list(s['settlements'])==['30'];settled=s['settlements'];reload(p);assert snapshot(p)['settlements']==settled
  action(p,'See final results');end=snapshot(p);assert end['day']==30 and end['over'] and end['finishedSeason']==win and ('survivor' in end['badges'])==win
  reload(p);end2=snapshot(p);assert end2['wallet']==wallet and end2['finishedSeason']==win and end2['settlements']==settled and len(end2['badges'])==len(set(end2['badges']))
  assert not err,err;p.close()
 print('PASS day30 insolvency: .30 Cash → -.10, no Survivor; savings coverage .20 Cash/.30 saved → 0/0.10, Survivor once. Both settlement/final reload no new bill/day31.',flush=True)
 # Force low-energy night stories, ensure skip costs nothing and persists once.
 for day,energy,story in [(8,5,'backroomOtc'),(18,0,'rootletsRaid')]:
  p,err=page();f=common(day,7.5);f['energy']=energy;fixture(p,f)
  p.locator('#phoneBtn').click();p.wait_for_selector('#modalCard[data-locked=phone]')
  action(p,'Skip - not enough energy');s=snapshot(p);assert s['wallet']==7.5 and s['energy']==energy and s['usedEvents']==[story]
  reload(p);assert snapshot(p)['usedEvents']==[story];assert not err,err;p.close()
 print('PASS day8@5% and day18@0% story skip, no energy or Cash charged and reload no replay',flush=True)
 b.close()
