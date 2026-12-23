"""Actual mirror interaction and harmless temporary try-on, explicit simulated purchase and camera restore."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'dist/index.html'))).as_uri();P=Path(os.environ.get('SHOTS','/tmp/yeti-fitting-camera'));P.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in json.loads(os.environ.get('VIEWS','[[1280,800],[390,844]]')):
  mobile=w<h;p=b.new_page(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,reduced_motion='no-preference');errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(URL)
  def tap(l):(l.tap if mobile else l.click)(timeout=30000)
  def wait(x,t=90000):p.wait_for_function(x,timeout=t)
  def dock(name):tap(p.locator('#homeDock button').get_by_text(name,exact=True))
  def shot(name):p.screenshot(path=str(P/f'{w}-{name}.png'))
  tap(p.locator('#playBtn'));wait('playing&&!window.__noWebGL');tap(p.locator('#helpBtn'));tap(p.locator('#modalCard button').filter(has_text='Graphics: high'));tap(p.locator('.settingsClose'))
  # Actual map route with no position fixtures.
  tap(p.locator('#yetiMiniMap'));tap(p.get_by_role('dialog').get_by_role('button',name='Walk to Lifestyle Hub'));wait('activeRoom?.userData.id==="hangout"&&!doorTransitionActive');initial=p.evaluate('({cash:S.wallet,energy:S.energy,outfits:S.outfits.slice(),equipped:S.equipped.slice()})');
  dock('Mirror & outfits');wait('fittingMode&&document.querySelector("#panelScrim").classList.contains("open")&&__camDebug.activityView==="fitting"&&__camDebug.activityBlend>.85');
  q=p.evaluate('''()=>{let v=new THREE.Vector3(yeti.position.x,yeti.position.y+.74,yeti.position.z).project(camera),x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2,c=document.querySelector('#panelCard').getBoundingClientRect(),h=document.querySelector('#hud').getBoundingClientRect();return {x,y,card:{top:c.top,left:c.left},hud:h.bottom,local:roomLocal(yeti.position.x,yeti.position.z),scale:yeti.scale.x,zoom:camera.zoom}}''');assert q['scale']==.227 and q['y']>q['hud'] and (q['y']<q['card']['top'] if mobile else q['x']<q['card']['left']),q;print('PASS visible face and physical mirror approach',w,q,flush=True);shot('mirror')
  tap(p.get_by_role('button',name='Try on Flurry Cap'));assert p.evaluate('yetiParts.outfits.cap.visible&&fittingMode.preview==="cap"&&!S.outfits.includes("cap")&&!S.equipped.includes("cap")');assert p.evaluate('S.wallet')==initial['cash'] and p.evaluate('S.energy')==100;shot('preview-cap')
  tap(p.locator('#panelCard .closeX'));wait('!fittingMode&&!yetiParts.outfits.cap.visible&&!gameModalOpen()&&__camDebug.activityBlend<.1');assert p.evaluate('S.wallet')==initial['cash'];assert p.evaluate('S.energy')==100;shot('restored')
  point=p.evaluate('''()=>{let a=[];activeRoom.traverse(o=>{if(o.userData.directSection==='fitting')a.push(o)});for(let o of a){let c=o.getWorldPosition(new THREE.Vector3()).project(camera),x=(c.x+1)*innerWidth/2,y=(1-c.y)*innerHeight/2;if(document.elementFromPoint(x,y)===renderer.domElement){let ray=new THREE.Raycaster();ray.setFromCamera({x:c.x,y:c.y},camera);let hit=ray.intersectObjects(activeRoom.children,true).find(x=>x.object.userData.directSection);if(hit?.object.userData.directSection==='fitting')return{x,y};}}return null}''');assert point,'Actual mirror mesh is not tappable';(p.touchscreen.tap if mobile else p.mouse.click)(point['x'],point['y']);wait('fittingMode&&document.querySelector("#panelScrim").classList.contains("open")');tap(p.locator('#panelCard .actionBtn').filter(has_text='Flurry Cap'));wait('S.outfits.includes("cap")&&S.equipped.includes("cap")&&yetiParts.outfits.cap.visible');assert p.evaluate('S.wallet')==round(initial['cash']-1.5,2) and p.evaluate('S.energy')==95;shot('bought-cap');tap(p.locator('#panelCard .closeX'));wait('!fittingMode&&__camDebug.activityBlend<.1&&!gameModalOpen()');assert p.evaluate('yetiParts.outfits.cap.visible&&S.energy===95');assert not errors,errors;print('PASS free try-on/cancel, explicit simulated outfit buy once and camera restoration',w,h,flush=True);p.close()
 b.close()
