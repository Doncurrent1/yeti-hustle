"""Final candidate focused interaction test with explicit fixture position only.
All economy actions through actual game UI; normal motion. Record actual audio and video if supported.
"""
import os,json,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
P=Path(os.environ.get('SHOTS','/tmp/yeti-living-world-focused'));P.mkdir(exist_ok=True,parents=True)
URL=Path(os.environ.get('ENTRY',str(Path(__file__).resolve().parent.parent/'dist/index.html'))).as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='no-preference',record_video_dir=str(P),record_video_size={'width':390,'height':844})
 p=c.new_page();p.route('https://**/*',lambda r:r.abort());errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""(()=>{let original=AudioNode.prototype.connect;AudioNode.prototype.connect=function(destination,...rest){let result=original.call(this,destination,...rest);if(this instanceof AnalyserNode&&destination instanceof AudioDestinationNode&&!window.__qaAudioRecorder){let dest=this.context.createMediaStreamDestination();original.call(this,dest);let chunks=[],rec=new MediaRecorder(dest.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});window.__qaAudioRecorder=rec;rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};window.__qaAudioDone=new Promise(resolve=>{rec.onstop=()=>{let reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(chunks,{type:rec.mimeType}));};});rec.onstart=()=>{let mark=document.createElement('div');mark.style.cssText='position:fixed;left:0;top:0;width:40px;height:40px;background:#ff00ff;z-index:2147483647;pointer-events:none';document.body.appendChild(mark);setTimeout(()=>mark.remove(),450)};rec.start(250);}return result;};})()""")
 p.goto(URL);p.locator('#playBtn').tap();p.wait_for_function('playing&&livingNPCs&&livingWeather&&YetiAudio.context()?.state==="running"')
 def wait(expr):p.wait_for_function(expr,timeout=90000)
 def tap(l):l.tap(timeout=45000)
 def nav(name):tap(p.locator('#navRow button').filter(has_text=name))
 def dock(name):tap(p.locator('#homeDock button').get_by_text(name,exact=True))
 def panel(name):tap(p.locator('#panelCard button').filter(has_text=name))
 def shot(name):p.screenshot(path=str(P/f'{name}.png'))
 def at_door(id):
  # Position fixture only, no energy/stat/job manipulation; verified actual world units.
  p.evaluate("""id=>{let l=LOCATIONS.find(x=>x.id===id);yeti.position.set(l.door[0],surfaceHeight(...l.door),l.door[1]);walkTarget=null;routeQueue=[];onArrive=null}""",id)
 p.locator('#helpBtn').tap();p.locator('#modalCard button').filter(has_text='Graphics: high').tap();p.locator('.settingsClose').tap();p.wait_for_timeout(1000);shot('town')
 # Direct attendant click from ray projected actual rendered actors.
 at_door('bank');nav('Bank');wait('activeRoom?.userData.id==="bank"&&!doorTransitionActive&&livingNPCs.snapshot().room==="bank"')
 p.wait_for_timeout(800);point=p.evaluate("""()=>{let groups=livingNPCs.actorGroups();for(let g of groups){for(let dy of [.95,.8,.65,.5,.3]){let v=new THREE.Vector3(g.position.x,g.position.y+dy,g.position.z).project(camera),r=new THREE.Raycaster();r.setFromCamera({x:v.x,y:v.y},camera);let n=livingNPCs.interact(r);if(n?.section==='bank')return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2,role:n.role}}}return null}""")
 assert point, 'no visible teller hit';print('direct teller ray',point,flush=True);p.touchscreen.tap(point['x'],point['y']);wait('document.querySelector("#panelScrim").classList.contains("open")');panel('Save 1.00 Cash');assert p.evaluate('S.energy===95&&S.savings===1');shot('bank-direct');tap(p.locator('#panelCard .closeX'))
 terminal=p.evaluate('''()=>{let a=[];activeRoom.traverse(o=>{if(o.userData.directSection==="bank")a.push(o)});for(let obj of a){let v=obj.getWorldPosition(new THREE.Vector3()).project(camera),r=new THREE.Raycaster();r.setFromCamera({x:v.x,y:v.y},camera);if(!livingNPCs.interact(r)&&r.intersectObjects(activeRoom.children,true).some(h=>h.object.userData.directSection==="bank"))return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2}}return null}''')
 assert terminal,'no visible terminal';p.touchscreen.tap(terminal['x'],terminal['y']);wait('document.querySelector("#panelScrim").classList.contains("open")');assert p.evaluate('S.energy===95&&S.savings===1');tap(p.locator('#panelCard .closeX'));dock('Exit');wait('!activeRoom&&!doorTransitionActive')
 # Physical cardio station, exercise cancellation/reservation, then actual strength remains disabled after completion.
 at_door('hangout');nav('Lifestyle Hub');wait('activeRoom?.userData.id==="hangout"&&!doorTransitionActive');dock('Go upstairs');wait('activeRoom?.userData.floor===2&&livingNPCs.snapshot().room==="hangout"');shot('upstairs')
 dock('Gym');panel('Gym: treadmill cardio');wait('gymActivity?.phase==="run"');assert p.evaluate('S.energy===95&&S.gym.sessions===0&&livingNPCs.snapshot().reserved==="treadmill"');shot('cardio');p.wait_for_timeout(1500);wait('!gymActivity&&S.gym.sessions===1&&S.energy===80')
 assert not p.locator('#panelCard button').filter(has_text='Gym: work out').is_enabled();assert not p.locator('#panelCard button').filter(has_text='Gym: treadmill cardio').is_enabled();shot('workout-receipt')
 tap(p.locator('#panelCard .closeX'));dock('Exit');wait('!activeRoom&&!doorTransitionActive');assert p.evaluate('S.energy===80&&S.savings===1&&S.gym.sessions===1')
 assert not errors,errors
 p.evaluate('__qaAudioRecorder.stop()');data=p.evaluate('__qaAudioDone');(P/'runtime-audio.webm').write_bytes(base64.b64decode(data));v=p.video;c.close();Path(v.path()).rename(P/'runtime-screen.webm');print('PASS final direct teller, live treadmill movement, once daily energy and benefits, actual native audio',flush=True);b.close()
