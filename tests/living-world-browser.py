"""Real WebGL Living World guest play (no injected economy/rewards).
CHROMIUM=/path/to/chromium ENTRY=/path/to/dist/index.html SHOTS=/tmp/living-world python tests/living-world-browser.py
"""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'index.html'))).resolve().as_uri()
P=Path(os.environ.get('SHOTS','/tmp/yeti-living-world-shots'));P.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in [tuple(map(int,x.split('x'))) for x in os.environ.get('VIEWS','1280x800,390x844,360x640,768x1024').split(',')]:
  p=b.new_page(viewport={'width':w,'height':h},has_touch=w<1000,is_mobile=w<1000,reduced_motion='reduce')
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(URL);p.locator('#playBtn').click()
  def wait(x,t=60000):p.wait_for_function(x,timeout=t)
  def nav(name):p.locator('#navRow button').filter(has_text=name).click(timeout=30000)
  def dock(name):p.locator('#homeDock button').get_by_text(name,exact=True).click(timeout=45000)
  def action(name):p.locator('#panelCard button').filter(has_text=name).click(timeout=45000)
  def close():
   p.locator('#panelCard .closeX').click();p.locator('#homeDock:not([hidden])').wait_for(timeout=20000)
  def exit_room():dock('Exit');wait('activeRoom===null&&!doorTransitionActive')
  def shot(name):p.screenshot(path=str(P/f'{name}-{w}.png'))
  def report(label):print(label,w,h,json.dumps(p.evaluate('({energy:S.energy,day:S.day,room:activeRoom?.userData.id||null,scale:yeti.scale.x,npc:livingNPCs?.snapshot(),weather:livingWeather?.debugState()})'),default=str),flush=True)
  wait('playing&&livingNPCs&&livingWeather&&!window.__noWebGL')
  p.locator('#helpBtn').click();p.locator('#modalCard button').filter(has_text='Graphics: high').click();p.locator('.settingsClose').click()
  p.wait_for_timeout(1000);shot('town');report('town')
  perf=p.evaluate('''()=>new Promise(r=>{let frames=0,start=performance.now();function tick(t){frames++;if(t-start>=2000)r({fps:frames*1000/(t-start),triangles:renderer.info.render.triangles,calls:renderer.info.render.calls});else requestAnimationFrame(tick)}requestAnimationFrame(tick)})''');print('PERF',w,h,perf,flush=True)
  nav('Bank');wait('activeRoom?.userData.id==="bank"&&!doorTransitionActive');shot('bank');report('bank');dock('Bank counter');action('Save 1.00 Cash');assert p.evaluate('S.energy===95&&S.savings===1');close();exit_room()
  nav('Market');wait('activeRoom?.userData.id==="market"&&!doorTransitionActive');shot('market');report('market');dock('Trading desk');action('Buy 1.00 Cash of $LOFI');assert p.evaluate('S.energy===85&&S.stats.trades===1');close();exit_room()
  nav('Lifestyle Hub');wait('activeRoom?.userData.id==="hangout"&&!doorTransitionActive');shot('hub-down');report('hub-ground')
  dock('Go upstairs');wait('activeRoom?.userData.floor===2');shot('hub-up');report('hub-upstairs')
  kind='treadmill' if w in (360,768) else 'strength';gym_button='Gym: treadmill cardio' if kind=='treadmill' else 'Gym: work out'
  dock('Gym');action(gym_button);wait('!!gymActivity')
  assert p.evaluate('S.energy===85&&S.gym.sessions===0')
  dock('Cancel workout');assert p.evaluate('!gymActivity&&S.energy===85&&S.gym.sessions===0')
  dock('Gym');action(gym_button);wait('gymActivity?.phase==="run"' if kind=='treadmill' else 'gymActivity?.phase==="curl"');shot('gym-'+kind)
  assert p.evaluate('S.energy===85&&S.gym.sessions===0')
  if kind=='strength':assert p.evaluate('gymActivity.props.length===2')
  else:assert p.evaluate('yeti.position.y>=.5&&livingNPCs.snapshot().reserved')
  wait('!gymActivity&&S.gym.sessions===1&&S.energy===70',90000);assert p.evaluate('S.gym.lastDay===S.day&&S.gym.pumpedUntilDay===S.day+1')
  assert not p.locator('#panelCard button').filter(has_text='Gym: work out').is_enabled() and not p.locator('#panelCard button').filter(has_text='Gym: treadmill cardio').is_enabled();close()
  dock('Football lounge');action('Football lounge: watch the match');wait('S.energy===60&&!!playerSeat');assert p.evaluate('S.energy===60');close()
  dock('Games area');action('Games room: board game night');wait('S.energy===50&&!!playerSeat');assert p.evaluate('S.energy===50');close();exit_room()
  p.reload();p.locator('#continueBtn').click();wait('playing');assert p.evaluate('S.energy===50&&S.gym.sessions===1&&S.savings===1&&S.stats.trades===1&&yeti.scale.x===.227')
  assert not errors,errors;print('PASS',w,h,'actual rooms, cancellation, completed strength exercise once, stable save/scale',flush=True);p.close()
 b.close()
