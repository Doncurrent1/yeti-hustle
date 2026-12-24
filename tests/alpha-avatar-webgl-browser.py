"""Actual production WebGL render-target avatar preview and applied hero.
Browser viewport emulation, virtual-step renderer (no FPS/physical-device claim).
No audio context, no remote art, no wallet or transactions."""
import os,base64,json
from pathlib import Path
from playwright.sync_api import sync_playwright
ENTRY=Path(os.getenv('ENTRY',str(Path(__file__).resolve().parents[1]/'dist/index.html'))).resolve().as_uri()
OUT=Path(os.getenv('SHOTS','/tmp/yeti-alpha-avatar-webgl-evidence'));OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--mute-audio'])
 for w,h in json.loads(os.getenv('VIEWS','[[375,812],[1280,800]]')):
  p=b.new_page(viewport={'width':w,'height':h},is_mobile=w<800,has_touch=w<800,reduced_motion='reduce')
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort())
  p.add_init_script("""(()=>{window.AudioContext=window.webkitAudioContext=class{constructor(){throw Error('Silent QA')}};try{localStorage.setItem('yeti-display',JSON.stringify({graphics:'lite',motion:true}));}catch(e){} const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>fn.name==='animate'?0:raf(fn);})();""")
  p.goto(ENTRY,timeout=120000);p.wait_for_function("document.querySelector('#title').dataset.startup==='ready'&&!window.__noWebGL",timeout=120000)
  p.locator('#avatarCreateBtn').click(timeout=30000);p.locator('.yavatar-canvas').wait_for(state='visible',timeout=120000)
  def preview(id):
   p.locator('.yavatar-option[data-palette='+id+']').click(timeout=60000)
   assert p.locator('.yavatar-canvas').is_visible() and 'Actual in-game model preview' in p.locator('.yavatar-previewnote').inner_text()
   data=p.evaluate("""()=>{let c=document.querySelector('.yavatar-canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let colors=new Set();for(let i=0;i<d.length;i+=16){colors.add(d.slice(i,i+3).join(','));}return {png:c.toDataURL('image/png'),colors:colors.size};}""")
   assert data['colors']>100,data['colors']
   (OUT/f'{w}-{id}-actual-preview.png').write_bytes(base64.b64decode(data['png'].split(',')[1]))
   return data['png']
  canonical=preview('classic');glacier=preview('glacier');dusk=preview('dusk')
  assert len({canonical,glacier,dusk})==3
  p.locator('.yavatar-name input').fill('Alpine Test');p.locator('.yavatar-primary').click(timeout=60000);p.wait_for_function('playing')
  state=p.evaluate("""()=>{const c=new Set();yeti.traverseVisible(o=>{if(o.isMesh&&o.material?.color)c.add(o.material.color.getHex())});return {colors:[...c],scale:yeti.scale.x,energy:S.energy,cash:S.wallet,profile:activeAvatar,ring:!!playerRing};}""")
  assert state['profile']=={'palette':'dusk','name':'Alpine Test'} and state['scale']==.227 and state['energy']==100 and state['cash'] in [7.5,12.5] and state['ring']
  assert all(c in state['colors'] for c in [0xc6b2e1,0xe1d0f0,0xad98ca,0xd5c0eb,0xe95c21]),state
  assert not errors,errors
  print(f'PASS {w}x{h} actual rig render-target previews distinct (canonical/glacier/dusk); selected world hero colors, orange scarf/ring, canonical scale and 100% energy intact',flush=True);p.close()
 b.close()
