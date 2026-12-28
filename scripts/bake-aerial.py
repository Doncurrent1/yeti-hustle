"""Rebuild map imagery from the actual integrated scene, never runtime mobile WebGL."""
import base64, os
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--mute-audio'])
    p=b.new_page(viewport={'width':1280,'height':800})
    p.add_init_script("""(()=>{const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>fn.name==='animate'?0:raf(fn);})()""")
    p.route('https://**/*',lambda r:r.abort())
    p.goto((ROOT/'index.html').as_uri(),wait_until='domcontentloaded',timeout=120000)
    p.wait_for_function('window.__alpineTown && renderer && !window.__noWebGL',timeout=60000)
    for tier,name in [(0,'alpine-aerial-512.png'),(2,'alpine-aerial-lodge-512.png'),(3,'alpine-aerial-retreat-512.png')]:
        data=p.evaluate("""tier=>{S.homeTier=tier;refreshHomeVariant();let hidden=scene.children.filter(o=>o.visible&&o!==window.__alpineTown&&!o.isLight);hidden.forEach(o=>o.visible=false);window.__alpineTown.visible=true;scene.fog=null;let top=new THREE.OrthographicCamera(-31.5,31.5,31.5,-31.5,.1,240);top.position.set(0,100,0);top.up.set(0,0,-1);top.lookAt(0,0,0);renderer.setPixelRatio(1);renderer.setSize(512,512,false);renderer.render(scene,top);const data=renderer.domElement.toDataURL('image/png');hidden.forEach(o=>o.visible=true);return data.split(',')[1];}""",tier)
        (ROOT/'assets/design'/name).write_bytes(base64.b64decode(data))
        print('rebuilt',name,flush=True)
    b.close()
