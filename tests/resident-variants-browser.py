"""Production WebGL character palette/wardrobe evidence, CSS viewport emulation.
Room/player placement is visual fixture; not path, physical-device or FPS evidence."""
import os,base64,json
from pathlib import Path
from playwright.sync_api import sync_playwright
P=Path(os.environ.get('SHOTS','/tmp/yeti-character-evidence'));P.mkdir(parents=True,exist_ok=True)
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'dist/index.html'))).as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for width,height in json.loads(os.environ.get('VIEWS','[[375,812],[1280,800]]')):
  mobile=width<height;p=b.new_page(viewport={'width':width,'height':height},has_touch=mobile,is_mobile=mobile,reduced_motion='reduce');errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort())
  p.add_init_script("""(() => { try{localStorage.setItem('yeti-display',JSON.stringify({graphics:'lite',motion:true}));}catch(e){} const native=requestAnimationFrame; window.requestAnimationFrame=function(fn){if(fn.name==='animate')return 0;return native(fn)}; })()""")
  p.goto(URL);(p.locator('#playBtn').tap if mobile else p.locator('#playBtn').click)();p.wait_for_function('playing && !window.__noWebGL && !!renderer && !!scene')
  out=p.evaluate("""()=>{enterRoom('bank',1);for(let i=0;i<80;i++)updateCameraRig(.08);
    livingNPCs.update(.016,{playing:true,day:1,phase:'morning',weather:'Snow',room:activeRoom,player:yeti.position,frameDt:.016,reducedMotion:true,camera});
    scene.updateMatrixWorld(true);renderer.render(scene,camera);
    const groups=livingNPCs.actorGroups(),colorSet=g=>{const vals=new Set();g.traverseVisible(m=>{if(m.isMesh&&m.material?.color)vals.add(m.material.color.getHex())});return [...vals]};
    return {image:renderer.domElement.toDataURL('image/png'),actors:groups.map(g=>({...g.userData.npc,scale:g.scale.x,colors:colorSet(g)})),hero:colorSet(yeti),heroScale:yeti.scale.x,energy:S.energy};
  }""")
  assert out['heroScale']==.227 and out['energy']==100 and 0xe95c21 in out['hero']
  assert len(out['actors'])>=2 and len({a['palette'] for a in out['actors']})==len(out['actors'])
  assert all(a['scale']==.227 and 0xe95c21 not in a['colors'] and 0xf6f3fc not in a['colors'] for a in out['actors'])
  (P/f'{width}-bank-variant-canvas.png').write_bytes(base64.b64decode(out.pop('image').split(',')[1]))
  print(width,[(a['role'],a['palette'],a['wardrobe'],a['headwear']) for a in out['actors']],flush=True)
  assert not errors,errors;p.close()
 b.close()
