from playwright.sync_api import sync_playwright
from pathlib import Path
import os
ENTRY=(Path(__file__).resolve().parent.parent/'index.html').as_uri()
SHOTS=Path(os.environ.get('SHOTS','/tmp/yeti-room-qa'));SHOTS.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in [(1280,800),(390,844)]:
  page=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e))); page.route('https://**/*',lambda r:r.abort());page.goto(ENTRY);page.locator('#playBtn').click();page.wait_for_timeout(500)
  def route(name,button):
   page.locator('#navRow button').filter(has_text=name).click();page.locator('#homeDock button').get_by_text(button,exact=True).wait_for(timeout=60000)
  def dock(button):page.locator('#homeDock button').get_by_text(button,exact=True).click(timeout=15000)
  def action(button):
   p=page.locator('#panelCard button').filter(has_text=button);p.wait_for(timeout=40000);p.click()
  def back():page.locator('#panelCard .closeX').click();page.locator('#homeDock:not([hidden])').wait_for()
  def exit_room():dock('Exit');page.wait_for_function('activeRoom===null',timeout=35000)
  def shot(name):page.wait_for_timeout(650);page.screenshot(path=str(SHOTS/f'{name}-{w}.png'))
  route('Market','Trading desk');assert page.evaluate('S.energy')==100;shot('market');dock('Trading desk');action('Buy 1.00 Cash of $LOFI');assert page.evaluate('S.energy===90 && S.stats.trades===1 && S.tokenUnits>0');shot('market-trade');action('Sell all $LOFI');assert page.evaluate('S.energy===80 && S.stats.trades===2 && S.tokenUnits===0');back();exit_room();assert page.evaluate('S.energy')==80
  route('Bank','Bank counter');shot('bank');dock('Bank counter');action('Save 1.00 Cash');assert page.evaluate('S.energy===75&&S.savings===1');back();exit_room();assert page.evaluate('S.energy')==75
  route('Lifestyle Hub','Outfit shop');shot('hub-down');dock('Outfit shop');page.locator('#panelScrim.open').wait_for(timeout=35000);assert page.locator('#panelCard .actionBtn').count()>0;back();dock('Go upstairs');page.wait_for_function('activeRoom?.userData.floor===2',timeout=35000);assert page.evaluate('S.energy')==75;shot('hub-up');dock('Gym');action('Gym: work out');page.wait_for_function('S.energy===60&&S.gym.sessions===1',timeout=45000);assert page.evaluate('S.energy===60&&S.gym.sessions===1');back();dock('Football lounge');action('Football lounge: watch the match');page.wait_for_function('S.energy===50&&!!playerSeat',timeout=45000);assert page.evaluate('S.energy===50');back();dock('Games area');action('Games room: board game night');page.wait_for_function('S.energy===40&&!!playerSeat',timeout=45000);assert page.evaluate('S.energy===40');back();dock('Go downstairs');page.wait_for_function('activeRoom?.userData.floor===1',timeout=35000);exit_room();assert page.evaluate('S.energy')==40 and not errors,errors
  page.locator('#helpBtn').click();page.locator('#modalCard button').filter(has_text='Master mute: off').click();assert page.evaluate('S.muted===true');page.reload();page.locator('#continueBtn').click();assert page.evaluate('S.energy===40&&S.stats.trades===2&&S.savings===1&&S.gym.sessions===1&&S.muted===true')
  print('PASS',w,h,'free routes, floors, exits; market buy/sell exactly 10% each, bank save 5%, gym 15%, lounge and games 10% each, persisted after reload; no errors',errors,flush=True);page.close()
 b.close()
