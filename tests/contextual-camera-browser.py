"""Actual packaged contextual camera: default browser audio, real pointer navigation and immutable hero scale."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,sys,json
ROOT=Path(__file__).resolve().parent.parent;ENTRY=Path(os.environ.get('ENTRY',str(ROOT/'dist/index.html'))).resolve().as_uri();P=Path(os.environ.get('SHOTS','/tmp/yeti-context-zoom'));P.mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in [(1280,800),(390,844),(360,640)]:
  options=dict(viewport={'width':w,'height':h},has_touch=w<h,is_mobile=w<h,reduced_motion='no-preference')
  if os.environ.get('VIDEO')=='1':options.update(record_video_dir=str(P),record_video_size={'width':w,'height':h})
  c=b.new_context(**options);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(ENTRY)
  def tap(l):(l.tap if w<h else l.click)(timeout=30000)
  def wait(x,t=90000):p.wait_for_function(x,timeout=t)
  def debug():return p.evaluate('({...__camDebug,scale:yeti.scale.toArray(),energy:S.energy})')
  def snap(name):p.screenshot(path=str(P/f'{w}-{name}.png'))
  assert p.locator('.yetiArt').evaluate('(el)=>el.complete&&el.naturalWidth>0');tap(p.locator('#playBtn'));wait('playing&& !camRig.introActive&&YetiAudio.context()?.state==="running"');p.wait_for_timeout(700);idle=debug();snap('stationary');assert idle['scale']==[.227]*3 and idle['mode']==1
  # Settings graphics lite for software-rendered timing; not a claim of physical-device performance.
  tap(p.locator('#helpBtn'));tap(p.locator('#modalCard button').filter(has_text='Graphics: high'));tap(p.locator('.settingsClose'))
  p.evaluate('''()=>{window.__doorTimes=[];const el=document.querySelector('#doorFade');let start=null;new MutationObserver(()=>{if(el.classList.contains('show')&&start===null)start=performance.now();if(start!==null&&!el.classList.contains('show')&&el.style.pointerEvents==='none'){__doorTimes.push(Math.round(performance.now()-start));start=null;}}).observe(el,{attributes:true,attributeFilter:['class','style']});}''')
  tap(p.locator('#navRow button').filter(has_text='Market'));wait(f'__camDebug.travel && __camDebug.targetPx < {idle["targetPx"]*.95} && __camDebug.zoom < {idle["zoom"]*.97}');move=debug();snap('travelling');assert idle['targetPx']>move['targetPx'] and move['scale']==idle['scale'];wait('activeRoom?.userData.id==="market"&&!doorTransitionActive&&!__camDebug.travel');p.wait_for_timeout(500);inside=debug();snap('market-stationary');assert inside['targetPx']>move['targetPx'] and inside['scale']==idle['scale']
  tap(p.locator('#homeDock button').get_by_text('Trading desk',exact=True));wait(f'__camDebug.travel && __camDebug.targetPx < {inside["targetPx"]*.95}');innerMove=debug();snap('market-moving');wait('document.querySelector("#panelScrim").classList.contains("open")&&!__camDebug.travel');interact=debug();snap('market-interaction');assert innerMove['targetPx']<inside['targetPx'] and interact['targetPx']>=inside['targetPx'];tap(p.locator('#panelCard .closeX'));wait('!document.querySelector("#panelScrim").classList.contains("open")');tap(p.locator('#homeDock button').get_by_text('Exit',exact=True));wait('!doorTransitionActive&&activeRoom===null');p.wait_for_timeout(400);after=debug();snap('market-exit');assert after['scale']==idle['scale'] and after['energy']==100 and after['mode']==1
  # Explicit overview and reduced motion: movement target remains fixed.
  tap(p.locator('#helpBtn'));tap(p.locator('#modalCard button').filter(has_text='Camera: balanced'));tap(p.locator('.settingsClose'));p.wait_for_timeout(300);overview=debug();p.evaluate('walkTo(yeti.position.x+2,yeti.position.z+2,null)');wait('__camDebug.travel');overMove=debug();assert overview['mode']==1.26 and overMove['targetPx']==overview['targetPx'];wait('!walkTarget');tap(p.locator('#helpBtn'));tap(p.locator('#modalCard button').filter(has_text='Camera: overview'));tap(p.locator('#modalCard button').filter(has_text='Reduced motion: off'));tap(p.locator('.settingsClose'));p.wait_for_timeout(300);rm=debug();p.evaluate('walkTo(yeti.position.x+2,yeti.position.z+2,null)');wait('__camDebug.travel');rmMove=debug();assert rm['mode']==.72 and rm['targetPx']==rmMove['targetPx'] and p.evaluate('reducedMotion');wait('!walkTarget');snap('close-reduced-motion');
  # A seeded door approach isolates rapid repeated entry/exit and timer budget.
  p.evaluate('''()=>{let l=LOCATIONS.find(x=>x.id==='market');yeti.position.set(l.door[0],terrainHeight(...l.door),l.door[1]);walkTarget=null;onArrive=null;}''');tap(p.locator('#navRow button').filter(has_text='Market'));wait('activeRoom?.userData.id==="market"&&!doorTransitionActive');tap(p.locator('#homeDock button').get_by_text('Exit',exact=True));wait('activeRoom===null&&!doorTransitionActive');times=p.evaluate('__doorTimes');assert p.evaluate('yeti.scale.toArray().every(x=>x===.227)&&S.energy===100');assert not errors,errors
  print(w,h,'PASS contextual camera',json.dumps({'idle':idle['targetPx'],'moving':move['targetPx'],'inside':inside['targetPx'],'insideMoving':innerMove['targetPx'],'interact':interact['targetPx'],'overviewFixed':overview['targetPx'],'reducedCloseFixed':rm['targetPx'],'doorMs':times,'errors':errors}),flush=True);video=p.video;c.close();
  if video:Path(video.path()).rename(P/f'{w}x{h}-contextual-camera.webm')
 b.close()
