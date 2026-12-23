"""Actual gym, recovery, scene views, seated activity and reward/cancel QA via real browser controls."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
P=Path(os.environ.get('SHOTS','/tmp/yeti-gym-action-camera'));P.mkdir(exist_ok=True,parents=True)
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'dist/index.html'))).as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in json.loads(os.environ.get('VIEWS','[[1280,800],[390,844]]')):
  mobile=w<h;p=b.new_page(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,reduced_motion='no-preference');errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(URL)
  def tap(l):(l.tap if mobile else l.click)(timeout=30000)
  def wait(x,t=90000):p.wait_for_function(x,timeout=t)
  def dock(name):tap(p.locator('#homeDock button').get_by_text(name,exact=True))
  def panel(name):tap(p.locator('#panelCard button').filter(has_text=name))
  def close():tap(p.locator('#panelCard .closeX'));wait('!gameModalOpen()')
  def shot(name):p.screenshot(path=str(P/f'{w}-{name}.png'))
  tap(p.locator('#playBtn'));wait('playing&&!window.__noWebGL&&YetiGymPoses');tap(p.locator('#helpBtn'));tap(p.locator('#modalCard button').filter(has_text='Graphics: high'));tap(p.locator('.settingsClose'))
  tap(p.locator('#yetiMiniMap'));tap(p.get_by_role('dialog').get_by_role('button',name='Walk to Lifestyle Hub'));wait('activeRoom?.userData.id==="hangout"&&!doorTransitionActive');p.wait_for_timeout(500);shot('ground');dock('Go upstairs');wait('activeRoom?.userData.floor===2&&!doorTransitionActive');p.wait_for_timeout(500);shot('upper');
  before=p.evaluate('({cash:S.wallet,energy:S.energy,day:S.day,arms:[yetiParts.armL.children.length,yetiParts.armR.children.length]})');dock('Gym');panel('Gym: work out');wait('gymActivity?.phase==="curl"&&gymActivity.elapsed>.7&&window.__camDebug.activityBlend>.75');q=p.evaluate('({props:gymActivity.pose.props.length,arms:gymActivity.pose.rigs.length,energy:S.energy,scale:yeti.scale.x,view:__camDebug.activityView,px:__camDebug.targetPx,screen:new THREE.Vector3(yeti.position.x,yeti.position.y+.5,yeti.position.z).project(camera).toArray()})');assert q['props']==2 and q['arms']==2 and q['energy']==100 and q['scale']==.227 and q['view']=='strength' and q['px']>70 and abs(q['screen'][0])<.85 and abs(q['screen'][1])<.65,q;shot('strength');gear=p.evaluate('''()=>new Promise(resolve=>{let tested=0,bad=[];function frame(){if(gymActivity?.phase!=='curl'){resolve({tested,bad});return;}for(let o of gymActivity.pose.props){let v=o.getWorldPosition(new THREE.Vector3()).project(camera),x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2,h=document.querySelector('#hud').getBoundingClientRect(),d=document.querySelector('#homeDock').getBoundingClientRect();if(x<9||x>innerWidth-9||y<h.bottom+4||y>d.top-4)bad.push([x,y]);}tested++;if(tested>=12)resolve({tested,bad});else requestAnimationFrame(frame);}frame()})''');assert gear['tested']>0 and not gear['bad'],gear;print('PASS strength live rig and both dumbbells visible',w,q,gear,flush=True)
  wait('gymActivity?.phase==="recover"&&gymActivity.pose.bottle.visible');shot('recovery');wait('!gymActivity&&S.gym.sessions===1&&S.energy===85');assert p.evaluate('!yetiParts.armL.getObjectByName("Gym elbow")&&!yetiParts.armR.getObjectByName("Gym elbow")');assert not p.locator('#panelCard button').filter(has_text='Gym: treadmill cardio').is_enabled();close();
  dock('Football lounge');panel('Football lounge: watch the match');wait('S.energy===75&&S.stats.hangouts===1');close();wait('playerSeat&&__camDebug.activityView==="football"&&__camDebug.activityBlend>.80');shot('football');dock('Games area');panel('Games room: board game night');wait('S.energy===65&&S.stats.hangouts===2');close();wait('playerSeat&&__camDebug.activityView==="games"&&__camDebug.activityBlend>.80');shot('games');dock('Stand up');wait('!playerSeat&&__camDebug.activityBlend<.1');assert p.evaluate('S.day===1&&S.gym.sessions===1&&S.energy===65&&yeti.scale.x===.227');assert not errors,errors;print('PASS recovery, cleanup, once-daily gym, seated football/games and camera reset',w,h,flush=True);p.close()
 b.close()
