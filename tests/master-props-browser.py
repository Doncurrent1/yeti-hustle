"""Actual rendered prop master evidence. Position and home-tier visual fixtures only.
No economy/transaction/progression claim. Output screenshot filenames + metadata.
"""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'dist/index.html'))).as_uri();P=Path(os.environ.get('SHOTS','/tmp/yeti-master-props-evidence'));P.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':1280,'height':800},reduced_motion='reduce');errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort());p.goto(URL);p.locator('#playBtn').click()
 p.wait_for_function('playing&&!window.__noWebGL&&window.__worldProps&&window.YetiRoomProps')
 def shot(name):p.wait_for_timeout(900);p.screenshot(path=str(P/f'{name}.png'))
 def fixture(x,z):p.evaluate('([x,z])=>{yeti.position.set(x,surfaceHeight(x,z),z);walkTarget=null;onArrive=null;routeQueue=[];if(camRig)camRig.introActive=false;for(let i=0;i<35;i++)updateCameraRig(.08);renderer.render(scene,camera)}',[x,z])
 def door(id):p.evaluate('id=>{let l=LOCATIONS.find(v=>v.id===id);yeti.position.set(l.door[0],surfaceHeight(...l.door),l.door[1]);walkTarget=null;onArrive=null;routeQueue=[]}',id)
 def nav(name):p.locator('#navRow button').filter(has_text=name).click(timeout=30000)
 def wait(x):p.wait_for_function(x,timeout=60000)
 def dock(name):p.locator('#homeDock button').get_by_text(name,exact=True).click(timeout=45000)
 def exit_room():dock('Exit');wait('!activeRoom&&!doorTransitionActive')
 p.locator('#helpBtn').click();p.locator('#modalCard button').filter(has_text='Graphics: high').click();p.locator('#modalCard button').filter(has_text='Camera: balanced').click();p.locator('.settingsClose').click()
 metadata={'outdoor':p.evaluate('window.__worldProps.debugState()'),'rooms':{}}
 print('Outdoor props',json.dumps(metadata['outdoor'])[:1200],flush=True)
 # Each screenshot shows actual outdoor scene around a stable, existing geographic region.
 for name,x,z in [('alpine-overview',3,4),('home-crossing',-9,-1),('bank-terrace',-1,-10),('market-crossing',3,1),('hub-exterior',9.5,3),('lake-shore',11,-3),('gig-plaza',-.2,9.6)]:
  fixture(x,z);shot(name)
 # Actual close-camera prop-family views. These are positioned visual fixtures,
 # not fabricated geometry or progression. Select the first validated placement per family.
 p.evaluate('window.__cameraZoom=.72;resize();if(camRig)camRig.introActive=false')
 families={}
 for placement in metadata['outdoor']['placements']:
  if placement['kind'] not in families:families[placement['kind']]=placement
 if os.environ.get("FAMILIES","1")=="1":
  for kind,placement in families.items():
   x,z=placement['x'],placement['z'];fixture(x-.75,z+.75);shot('prop-'+kind)
 metadata['familyScreenshots']={kind:'prop-'+kind+'.png' for kind in families if (P/('prop-'+kind+'.png')).exists()}
 p.evaluate('window.__cameraZoom=1.26;resize();if(camRig)camRig.introActive=false')
 # Each home variant tested with fixture tier only, same canonical location.
 for tier,name in [(0,'starter'),(2,'lodge'),(3,'retreat')]:
  p.evaluate('tier=>{S.homeTier=tier;refreshHomeVariant()}',tier);door('home');shot(f'{name}-exterior');nav('Home');wait('activeRoom?.userData.id==="home"&&!doorTransitionActive')
  metadata['rooms'][name]=p.evaluate('activeRoom.userData.roomPropInventory');shot(f'{name}-interior');exit_room()
 for id,name,label in [('market','market','Market'),('bank','bank','Bank'),('hangout','hub-ground','Lifestyle Hub')]:
  door(id);nav(label);wait(f'activeRoom?.userData.id==="{id}"&&!doorTransitionActive');assert p.evaluate('!!activeRoom.userData.roomPropInventory')
  metadata['rooms'][name]=p.evaluate('activeRoom.userData.roomPropInventory');shot(name)
  if id=='hangout':dock('Go upstairs');wait('activeRoom?.userData.floor===2');metadata['rooms']['hub-upstairs']=p.evaluate('activeRoom.userData.roomPropInventory');shot('hub-upstairs')
  exit_room()
 assert not errors,errors;(P/'prop-inventory.json').write_text(json.dumps(metadata,indent=2));print('PASS all actual rendered prop regions and all seven room/tier inventory snapshots, no JavaScript errors',flush=True);b.close()
