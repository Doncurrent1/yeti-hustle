"""Original package guest entry, actual room routes and rendered normal/close/overview evidence.
Visual fixtures only set initial exterior door and outfit-independent home tier; no injected rewards."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
P=Path(os.environ.get('SHOTS','/tmp/yeti-composed-rooms'));P.mkdir(exist_ok=True,parents=True)
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'dist/index.html'))).as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in json.loads(os.environ.get('VIEWS','[[1280,800],[390,844]]')):
  mobile=w<h;p=b.new_page(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,reduced_motion='reduce');errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(URL)
  def tap(l):(l.tap if mobile else l.click)(timeout=30000)
  def wait(x,t=90000):p.wait_for_function(x,timeout=t)
  def dock(name):tap(p.locator('#homeDock button').get_by_text(name,exact=True))
  def nav(name):tap(p.locator('#navRow button').filter(has_text=name))
  def close_panel():tap(p.locator('#panelCard .closeX'));wait('!gameModalOpen()')
  def camera_mode(z):p.evaluate('v=>{window.__cameraZoom=v;resize();if(camRig)camRig.introActive=false;for(let i=0;i<28;i++)updateCameraRig(.08)}',z);p.wait_for_timeout(250)
  def shot(name):
   for zoom,label in [(1,'normal'),(.72,'close'),(1.26,'overview')]:
    camera_mode(zoom);p.screenshot(path=str(P/f'{w}-{name}-{label}.png'))
   camera_mode(1)
  def door(id):p.evaluate('id=>{let l=LOCATIONS.find(x=>x.id===id);cancelRoute();clearManual();yeti.position.set(l.door[0],surfaceHeight(...l.door),l.door[1])}',id)
  def exit_room():dock('Exit');wait('!activeRoom&&!doorTransitionActive')
  def enter(id,label):door(id);nav(label);wait(f'activeRoom?.userData.id==="{id}"&&!doorTransitionActive&&activeRoom.userData.roomPropInventory');assert p.evaluate('yeti.scale.x===.227 && S.energy===100')
  tap(p.locator('#playBtn'));wait('playing&&!window.__noWebGL&&YetiRoomHomeCommercial&&YetiRoomLifestyle');tap(p.locator('#helpBtn'));tap(p.locator('#modalCard button').filter(has_text='Graphics: high'));tap(p.locator('.settingsClose'))
  for tier,name in [(0,'starter'),(2,'lodge'),(3,'retreat')]:
   p.evaluate('tier=>{S.homeTier=tier;refreshHomeVariant()}',tier);enter('home','Home');shot(name)
   if tier==3:
    # Actual Sleep route ascends stairs; cancel before settlement; inspect elevation and restore.
    assert p.evaluate('typeof activeRoom.userData.floorHeight==="function"')
    dock('Sleep');wait('sleepActivity!==null');q=p.evaluate('({y:yeti.position.y,bed:activeRoom.userData.bed,local:roomLocal(yeti.position.x,yeti.position.z),energy:S.energy})');assert q['y']>1.1 and q['energy']==100,q
    p.screenshot(path=str(P/f'{w}-retreat-loft-sleep.png'));dock('Cancel sleep');wait('!sleepActivity');assert p.evaluate('S.energy===100&&S.day===1');print('PASS actual loft approach/cancel',w,q,flush=True)
   exit_room()
  for id,label in [('market','Market'),('bank','Bank')]:
   enter(id,label);shot(id);dock('Trading desk' if id=='market' else 'Bank counter');wait('document.querySelector("#panelScrim").classList.contains("open")');assert p.evaluate('S.energy===100');close_panel();exit_room()
  enter('hangout','Lifestyle Hub');shot('hub-ground');dock('Outfit shop');wait('document.querySelector("#panelScrim").classList.contains("open")');close_panel();dock('Go upstairs');wait('activeRoom?.userData.floor===2&&!doorTransitionActive');shot('hub-upstairs');dock('Gym');wait('document.querySelector("#panelScrim").classList.contains("open")');close_panel();dock('Football lounge');wait('document.querySelector("#panelScrim").classList.contains("open")');close_panel();dock('Games area');wait('document.querySelector("#panelScrim").classList.contains("open")');close_panel();exit_room()
  assert p.evaluate('S.day===1&&S.energy===100&&yeti.scale.x===.227') and not errors,errors;print('PASS all seven composed rooms and physical contextual actions',w,h,flush=True);p.close()
 b.close()
