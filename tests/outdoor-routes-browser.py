"""Actual browser river/bridge/large-prop safety; position fixtures only.
Navigation uses real buttons, pointer rejects water; keyboard & analogue drive held input.
"""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'dist/index.html'))).as_uri();P=Path(os.environ.get('SHOTS','/tmp/yeti-water-routes'));P.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in [(1280,800),(390,844)]:
  p=b.new_page(viewport={'width':w,'height':h},has_touch=w<700,is_mobile=w<700,reduced_motion='reduce');errors=[];console_errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:console_errors.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None);p.route('https://**/*',lambda r:r.abort())
  p.add_init_script("""(()=>{window.qaGamepad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),mapping:'standard'};Object.defineProperty(navigator,'getGamepads',{value:()=>[qaGamepad]})})()""")
  p.goto(URL);p.locator('#playBtn').click();p.wait_for_function('playing&&outdoorRouter&&!window.__noWebGL')
  p.locator('#helpBtn').click();p.locator('#modalCard button').filter(has_text='Graphics: high').click();p.locator('.settingsClose').click()
  def fixture(q):
   p.evaluate("""q=>{cancelRoute();clearManual();yeti.position.set(q.x,surfaceHeight(q.x,q.z),q.z);if(camRig)camRig.introActive=false;for(let i=0;i<45;i++)updateCameraRig(.08);renderer.render(scene,camera)}""",q)
  def at_door(id):
   q=p.evaluate('id=>{let l=LOCATIONS.find(x=>x.id===id);return {x:l.door[0],z:l.door[1]}}',id);fixture(q)
  def nav(name):p.locator('#navRow button').filter(has_text=name).click(timeout=30000)
  def trace_until(destination=None):
   return p.evaluate("""id=>new Promise(resolve=>{let seenBridge=false,bad=[],frames=0,start=performance.now();function sample(){frames++;let x=yeti.position.x,z=yeti.position.z;if(!activeRoom){if(outdoorRouter.bridgeAt(x,z))seenBridge=true;if(!outdoorRouter.free(x,z))bad.push([x,z]);}
   if((!walkTarget&&frames>2&&(id==='gigs'?document.querySelector('#panelScrim').classList.contains('open'):activeRoom?.userData.id===id))||performance.now()-start>90000){resolve({seenBridge,bad,frames,x,z,energy:S.energy,moving:!!walkTarget,room:activeRoom?.userData.id||null,panel:document.querySelector('#panelScrim').classList.contains('open')});return;}requestAnimationFrame(sample)}requestAnimationFrame(sample)})""",destination)
  at_door('gigs');nav('Home');forward=trace_until('home');assert forward['room']=='home' and not forward['bad'] and forward['energy']==100,forward
  p.screenshot(path=str(P/f'home-after-dry-route-{w}.png'))
  p.locator('#homeDock button').get_by_text('Exit',exact=True).click();p.wait_for_function('!activeRoom&&!doorTransitionActive')
  nav('Gig Board');back=trace_until('gigs');assert back['panel'] and not back['bad'] and back['energy']==100,back
  assert forward['seenBridge'] or back['seenBridge'],(forward,back)
  p.locator('#panelCard .closeX').click();print('PASS real navigation bridge round trip',w,h,forward,back,flush=True)
  # Pick a safe shoreline location and a river point visible on actual canvas.
  side=p.evaluate("""()=>{for(let i=1;i<riverWaterSamples.length-1;i++){let v=riverWaterSamples[i],a=riverWaterSamples[i-1],c=riverWaterSamples[i+1];if(Math.abs(v.z)>4||outdoorRouter.bridgeAt(v.x,v.z))continue;let dx=c.x-a.x,dz=c.z-a.z,l=Math.hypot(dx,dz);for(let sign of [-1,1]){let q={x:v.x-sign*dz/l*1.35,z:v.z+sign*dx/l*1.35};if(outdoorRouter.free(q.x,q.z)&&!outdoorRouter.waterFree(v.x,v.z))return {q,wet:v};}}return null}""");assert side
  fixture(side['q']);p.wait_for_timeout(400)
  xy=p.evaluate("""q=>{let v=new THREE.Vector3(q.x,terrainHeight(q.x,q.z),q.z).project(camera),x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2;return {x,y,canvas:document.elementFromPoint(x,y)===renderer.domElement}}""",side['wet'])
  assert xy['canvas'],xy
  if w<700:p.touchscreen.tap(xy['x'],xy['y'])
  else:p.mouse.click(xy['x'],xy['y'])
  p.wait_for_timeout(400);assert p.evaluate('!walkTarget&&outdoorRouter.free(yeti.position.x,yeti.position.z)&&S.energy===100')
  # Screen-relative held input toward river, observed frames must remain on land.
  axis=p.evaluate("""q=>{let dx=q.x-yeti.position.x,dz=q.z-yeti.position.z,n=Math.hypot(dx,dz),a=camera.position.x-camTarget.x,b=camera.position.z-camTarget.z,m=Math.hypot(a,b);return {x:(b*dx-a*dz)/(n*m),z:(a*dx+b*dz)/(n*m)}}""",side['wet'])
  key= ('d' if axis['x']>0 else 'a') if abs(axis['x'])>=abs(axis['z']) else ('s' if axis['z']>0 else 'w')
  p.keyboard.down(key);p.wait_for_timeout(650);p.keyboard.up(key);p.wait_for_timeout(350);assert p.evaluate('outdoorRouter.free(yeti.position.x,yeti.position.z)&&S.energy===100')
  fixture(side['q']);p.evaluate('v=>{qaGamepad.axes[0]=v.x;qaGamepad.axes[1]=v.z}',axis);p.wait_for_timeout(800);p.evaluate('qaGamepad.axes[0]=qaGamepad.axes[1]=0');p.wait_for_timeout(350);assert p.evaluate('outdoorRouter.free(yeti.position.x,yeti.position.z)&&S.energy===100')
  # A solid prop's center is a forbidden destination; its nearby approach is safe.
  obstacle=p.evaluate("""()=>{for(let q of window.__outdoorSolids){if(q.kind==='tree trunk'||q.kind==='bench')continue;for(let dx of [-1.8,1.8,-2.4,2.4]){let a={x:q.x+dx,z:q.z};if(outdoorRouter.free(a.x,a.z)&&!outdoorRouter.free(q.x,q.z))return {a,target:{x:q.x,z:q.z},kind:q.kind};}}return null}""");assert obstacle
  fixture(obstacle['a']);assert p.evaluate('q=>walkTo(q.x,q.z,null)===false',obstacle['target']);assert p.evaluate('!walkTarget&&outdoorRouter.free(yeti.position.x,yeti.position.z)&&S.energy===100')
  assert not errors and not console_errors,(errors,console_errors);print('PASS actual water pointer, held keyboard/analogue, solid target blocked',w,h,obstacle['kind'],flush=True);p.close()
 b.close()
