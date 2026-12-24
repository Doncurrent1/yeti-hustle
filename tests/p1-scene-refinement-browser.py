"""Rendered room inspection. Uses actual production renderer + scene builders with
fixture-only tier/room selection and virtual camera updates, not player route timing."""
import os,base64,json
from pathlib import Path
from playwright.sync_api import sync_playwright
P=Path(os.environ.get("SHOTS","/tmp/yeti-alpha-p1-world-evidence"));P.mkdir(parents=True,exist_ok=True)
URL=Path(os.environ.get("ENTRY",str(Path(__file__).resolve().parent.parent/"dist/index.html"))).as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 width,height=map(int,os.environ.get('VIEWPORT','390x844').split('x'));mobile=width<height
 p=b.new_page(viewport={'width':width,'height':height},has_touch=mobile,is_mobile=mobile,reduced_motion='reduce')
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://**/*',lambda r:r.abort())
 p.add_init_script("""(() => { localStorage.setItem('yeti-display',JSON.stringify({graphics:'lite',motion:true})); const native=requestAnimationFrame; window.requestAnimationFrame=function(fn){if(fn.name==='animate')return 0;return native(fn)}; })()""")
 p.goto(URL);(p.locator('#playBtn').tap if mobile else p.locator('#playBtn').click)();p.wait_for_function('playing && !window.__noWebGL && !!renderer && !!scene')
 cases=[('home',0,'starter'),('home',2,'lodge'),('home',3,'retreat'),('market',0,'market'),('bank',0,'bank'),('hangout',0,'cafe')]
 cases=[case for case in cases if case[2] in os.environ.get('CASES',','.join(c[2] for c in cases)).split(',')]
 for id,tier,label in cases:
  result=p.evaluate("""([id,tier])=>{ if(activeRoom)leaveRoom();S.homeTier=tier;refreshHomeVariant();enterRoom(id,1);
     for(let i=0;i<80;i++) updateCameraRig(.08);scene.updateMatrixWorld(true);
     if(typeof livingNPCs!=='undefined'&&livingNPCs){livingNPCs.update(.016,{playing:true,day:1,phase:'morning',weather:'Snow',room:activeRoom,player:yeti.position,frameDt:.016,reducedMotion:true,camera});}
     renderer.render(scene,camera);
     const actors=typeof livingNPCs!=='undefined'&&livingNPCs?livingNPCs.actorGroups().map(g=>g.userData.npc):[];
     return {image:renderer.domElement.toDataURL('image/png'),composition:activeRoom.userData.composition||activeRoom.userData.lifestyle,actors,heroScale:yeti.scale.x,energy:S.energy,day:S.day};
    }""",[id,tier])
  assert result['heroScale']==.227 and result['energy']==100 and result['day']==1
  data=result.pop('image');(P/f'{width}-{label}-canvas.png').write_bytes(base64.b64decode(data.split(',')[1]))
  print(label,json.dumps({'batches':result['composition'].get('batches'),'actors':result['actors'],'heroScale':result['heroScale'],'energy':result['energy']}),flush=True)
 assert not errors,errors
 b.close()
