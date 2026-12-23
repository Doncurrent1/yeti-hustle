"""Both approved starting rolls, real fresh/continue/new-season UI, no re-roll or extra rewards."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'dist/index.html'))).as_uri();P=Path(os.environ.get('SHOTS','/tmp/yeti-season-reveal'));P.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-webgl']);
 for roll,kind,cash in [(.1,'airdrop',12.5),(.9,'rekt',7.5)]:
  p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce');errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(URL);p.wait_for_function('document.querySelector("#playBtn")&&!playing');p.evaluate('v=>{Math.random=()=>v}',roll);p.locator('#playBtn').tap();p.wait_for_function('startRevealActive&&playing');
  q=p.evaluate('({run:S.runId,type:S.startType,cash:S.wallet,energy:S.energy,rep:S.rep,mood:S.moodBase,heat:S.heat,savings:S.savings,debt:S.loan,saved:JSON.parse(localStorage.getItem(SAVE_KEY)),text:document.querySelector("#seasonReveal").innerText,guideBlocked:gameNavigationState().blocked})');assert q['type']==kind and q['cash']==cash and q['energy']==100 and (q['rep'],q['mood'],q['heat'],q['savings'],q['debt'])==(50,60,0,0,0),q;assert q['saved']['runId']==q['run'] and q['saved']['startType']==kind and q['guideBlocked'];assert ('Rekt Baby' if kind=='rekt' else 'Airdrop Baby') in q['text'] and f'{cash:.2f} Cash' in q['text'];assert ('Pro in 2 sessions' in q['text'])==(kind=='rekt');p.screenshot(path=str(P/f'{kind}.png'))
  p.locator('#revealDismiss').tap();p.wait_for_function('!startRevealActive&&!gameNavigationState().blocked');before=p.evaluate('JSON.stringify(S)');assert p.evaluate('S.gym.sessions===0&&S.day===1')
  p.reload();p.locator('#continueBtn').tap();p.wait_for_function('playing&&!startRevealActive');assert p.evaluate('S.runId')==q['run'] and p.evaluate('S.startType')==kind and p.evaluate('S.wallet')==cash
  p.reload();p.locator('#playBtn').tap();assert not p.evaluate('playing');assert p.evaluate('S.runId')==q['run'];p.evaluate('v=>{Math.random=()=>v}',1-roll);p.locator('#playBtn').tap();p.wait_for_function('startRevealActive');assert p.evaluate('S.startType')!=kind and p.evaluate('S.wallet')==(7.5 if kind=='airdrop' else 12.5);assert not errors,errors;print('PASS actual',kind,'saved reveal, guide isolation, dismissal, continue no reroll, confirmed fresh reset',flush=True);p.close()
 b.close()
