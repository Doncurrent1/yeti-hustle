"""Actual guest phone, settings, story and Radio DOM through inert mock Web Audio
and MediaElement. Dummy File bytes are NOT audio; no media decoded or fetched.
375px/390px/desktop emulation. No seeded gameplay for first-day/Day2 route;
one separate explicit injected event takeover probe."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
ENTRY=Path(os.getenv('ENTRY',str(Path(__file__).resolve().parents[1]/'dist/index.html'))).resolve().as_uri()
MOCK=r"""(()=>{
 const qa=window.qaRadio={play:0,paused:0,created:0,revoked:0,active:0,connected:0,disconnected:0,media:null,failNext:false,requests:[]};
 const param=()=>({value:0,setTargetAtTime(v){this.value=v;},setValueAtTime(v){this.value=v;},exponentialRampToValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},cancelScheduledValues(){}});
 const node=()=>({gain:param(),frequency:param(),Q:param(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param(),pan:param(),playbackRate:param(),connect(){},disconnect(){},start(){},stop(){},getByteTimeDomainData(a){a.fill(128);}});
 class MockAudioContext extends EventTarget{
  constructor(){super();this.state='running';this.currentTime=1;this.sampleRate=8000;this.destination={};this.mediaSeen=new WeakSet();}
  createGain(){return node();}createDynamicsCompressor(){return node();}createAnalyser(){return node();}
  createBiquadFilter(){return node();}createWaveShaper(){return node();}createBuffer(c,n){return {getChannelData:()=>new Float32Array(n)};}
  createBufferSource(){return node();}createOscillator(){return node();}createStereoPanner(){return node();}
  resume(){this.state='running';this.dispatchEvent(new Event('statechange'));return Promise.resolve();}
  suspend(){this.state='suspended';this.dispatchEvent(new Event('statechange'));return Promise.resolve();}
  createMediaElementSource(el){if(this.mediaSeen.has(el))throw Error('duplicate source');this.mediaSeen.add(el);let connected=false;
   return {connect(target){if(connected)throw Error('double connection');if(target!==YetiAudio.graph().musicIn)throw Error('wrong bus');connected=true;qa.connected++;qa.active++;},disconnect(){if(connected){connected=false;qa.disconnected++;qa.active--;}}};}
 }
 class MockMedia extends EventTarget{
  constructor(){super();this.paused=true;this.src='';this.volume=1;this.currentTime=0;this.muted=false;qa.media=this;}
  play(){if(qa.failNext){qa.failNext=false;return Promise.reject(Error('injected decoder failure'));}this.paused=false;qa.play++;return Promise.resolve();}
  pause(){this.paused=true;qa.paused++;this.dispatchEvent(new Event('pause'));}
  removeAttribute(k){if(k==='src')this.src='';}load(){}
 }
 window.AudioContext=window.webkitAudioContext=MockAudioContext;window.Audio=MockMedia;
 // The test creates inert dummy File references only. No real URL or audio bytes.
 const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
 URL.createObjectURL=f=>f instanceof File?(qa.created++,'blob:radio-inert-test-'+qa.created):create(f);
 URL.revokeObjectURL=u=>String(u).startsWith('blob:radio-inert-test-')?qa.revoked++:revoke(u);
})();"""
def click(p,sel):p.locator(sel).click(timeout=25000)
def modal(p,word):p.locator('#modalCard button').filter(has_text=word).first.click(timeout=25000)
def snap(p):return p.evaluate("(()=>{const s=JSON.parse(JSON.stringify(S));delete s.saveRevision;return s})()")
def lifecycle(p):return p.evaluate('YetiAudio.lifecycle()')
def open_radio(p):
 click(p,'#phoneBtn');modal(p,'Open Yeti Radio')
 p.locator('.yeti-radio').wait_for()
def select_files(p):
 p.locator('.yeti-radio-select').select_option('local')
 p.evaluate("""()=>{const d=new DataTransfer();d.items.add(new File([new Uint8Array([1])],'Inert-1.mp3',{type:'audio/mpeg'}));d.items.add(new File([new Uint8Array([2])],'Inert-2.ogg',{type:'audio/ogg'}));const i=document.querySelector('.yeti-radio-file');i.files=d.files;i.dispatchEvent(new Event('change',{bubbles:true}));}""")
def radio_button(p,label):p.get_by_role('region',name='Yeti Radio').get_by_role('button',name=label,exact=True).click(timeout=25000)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-webgl','--mute-audio'])
 for w,h in [(375,812),(390,844),(1280,800)]:
  p=b.new_page(viewport={'width':w,'height':h},is_mobile=w<800,has_touch=w<800,reduced_motion='reduce')
  p.add_init_script(MOCK);errors=[];requests=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:requests.append(r.url));p.route('https://**/*',lambda r:r.abort())
  p.goto(ENTRY);click(p,'#playBtn');p.wait_for_function('playing')
  if p.locator('#revealDismiss').is_visible():click(p,'#revealDismiss')
  # Real existing settings controls. Music slider sets bus, not native radio multiplier.
  click(p,'#helpBtn')
  for label,val in [('Music volume',33),('Ambience volume',22),('SFX volume',44)]:
   p.get_by_label(label,exact=True).fill(str(val))
  modal(p,'Back to town')
  original=snap(p);saved_before=p.evaluate('localStorage.getItem("yeti-display")')
  open_radio(p);assert 'Station tracks not yet available' in p.locator('.yeti-radio-status').inner_text()
  assert p.locator('.yeti-radio-controls button').nth(1).is_disabled()
  select_files(p);assert p.evaluate('qaRadio.created===0&&qaRadio.play===0')
  # Inject one explicit Play rejection, then retry SAME current local selection.
  p.evaluate('qaRadio.failNext=true');radio_button(p,'Play');p.wait_for_function("radioPlayer.engine.getState().status==='error'")
  assert lifecycle(p)['radioMusicHolds']==0 and p.evaluate('qaRadio.active===0')
  radio_button(p,'Play');p.wait_for_function("radioPlayer.engine.getState().status==='playing'")
  assert lifecycle(p)['radioMusicHolds']==1 and not lifecycle(p)['musicScheduled'] and p.evaluate('qaRadio.active===1&&qaRadio.play===1')
  assert p.evaluate("Math.abs(qaRadio.media.volume-.7)<1e-6&&Math.abs(YetiAudio.graph().music.gain.gain.value-YetiAudio.dbToGain(YetiAudio.BUS_DB.music)*YetiAudio.sliderToGain(33))<1e-8")
  assert p.evaluate("YetiAudio.graph().music.duck.gain.value===1&&YetiAudio.graph().ambience.duck.gain.value===YetiAudio.dbToGain(-4)")
  assert p.evaluate("YetiAudio.getPrefs().ambience===22&&YetiAudio.getPrefs().sfx===44")
  p.evaluate("()=>{for(let i=0;i<5;i++)YetiAudio.ensureAudio();}")
  assert not lifecycle(p)['musicScheduled'] and lifecycle(p)['radioMusicHolds']==1
  radio_button(p,'Mute');assert p.evaluate('qaRadio.media.muted');radio_button(p,'Unmute');assert not p.evaluate('qaRadio.media.muted')
  # Direct external master pref change for bus test only; no actual gameplay mutation.
  p.evaluate("()=>{YetiAudio.setMuted(true,false);syncRadioPreferences();}")
  assert p.evaluate('qaRadio.media.muted&&YetiAudio.graph().master.gain.value===0')
  p.evaluate("()=>{YetiAudio.setMuted(false,false);syncRadioPreferences();}")
  assert p.evaluate('!qaRadio.media.muted&&YetiAudio.graph().master.gain.value===1')
  radio_button(p,'Next');p.wait_for_function("radioPlayer.engine.getState().status==='playing'")
  assert p.evaluate('qaRadio.active===1&&qaRadio.play===2')
  radio_button(p,'Pause');assert lifecycle(p)['radioMusicHolds']==0 and lifecycle(p)['musicScheduled']
  assert p.evaluate('qaRadio.media.paused')
  p.evaluate("()=>{YetiAudio.context().suspend();YetiAudio.context().resume();}")
  assert p.evaluate("radioPlayer.engine.getState().status==='paused'&&qaRadio.play===2")
  radio_button(p,'Play');p.wait_for_function("radioPlayer.engine.getState().status==='playing'")
  p.evaluate("()=>{YetiAudio.context().suspend();}")
  p.wait_for_function("radioPlayer.engine.getState().status==='paused'")
  assert lifecycle(p)['radioMusicHolds']==0
  p.evaluate("()=>{YetiAudio.context().resume();}")
  assert p.evaluate("radioPlayer.engine.getState().status==='paused'&&qaRadio.play===3")
  radio_button(p,'Play');p.wait_for_function("radioPlayer.engine.getState().status==='playing'")
  assert snap(p)==original and p.evaluate('localStorage.getItem("yeti-display")')==saved_before
  if os.getenv('SHOTS'):
   out=Path(os.environ['SHOTS']);out.mkdir(parents=True,exist_ok=True);p.screenshot(path=str(out/f'{w}-radio-mock.png'),timeout=15000)
  bounds=p.locator('.yeti-radio').bounding_box();assert bounds['x']>=0 and bounds['x']+bounds['width']<=w+1
  for button in p.locator('.yeti-radio button').all():assert button.bounding_box()['height']>=44
  # Escape closes radio and releases its one source and all dummy object URLs.
  p.keyboard.press('Escape');assert not p.locator('.yeti-radio').count()
  assert p.evaluate('qaRadio.active===0&&qaRadio.created===qaRadio.revoked&&qaRadio.connected===qaRadio.disconnected')
  assert lifecycle(p)['radioMusicHolds']==0 and snap(p)==original
  # Actual existing settlement advances to Day2; bypassing mandatory story with radio is impossible.
  click(p,'#endDayBtn');modal(p,'Start day 2');p.wait_for_function('S.day===2')
  click(p,'#phoneBtn');p.wait_for_selector('#modalCard[data-locked=phone]')
  assert not p.locator('.yeti-radio').count() and not p.get_by_text('Open Yeti Radio',exact=True).count()
  p.keyboard.press('Escape');assert p.locator('#modalCard[data-locked=phone]').count()
  modal(p,'REJECT and block');modal(p,'Back to town');assert p.evaluate('S.usedEvents.includes("lofiTrap")')
  open_radio(p);assert p.evaluate('radioPlayer.engine.getState().count===0')
  radio_button(p,'Close Yeti Radio');assert p.get_by_text('Open Yeti Radio',exact=True).is_visible();modal(p,'Back to town')
  # No media/network requests originated from Radio (remote general UI fonts may be blocked).
  assert not any(u.startswith('blob:radio-inert-test-') or '/assets/radio/' in u for u in requests)
  assert not errors,errors
  print(f'PASS {w}x{h} actual guest phone/settings/Day2 story with inert media: explicit retry, one Music hold/source, separate levels, interruptions, cleanup, no state or file/network writes',flush=True)
  p.close()
 # Inject a due event while radio is active to test takeover edge only.
 p=b.new_page(viewport={'width':375,'height':812},reduced_motion='reduce');p.add_init_script(MOCK);p.route('https://**/*',lambda r:r.abort())
 p.goto(ENTRY);click(p,'#playBtn');p.wait_for_function('playing')
 if p.locator('#revealDismiss').is_visible():click(p,'#revealDismiss')
 open_radio(p);select_files(p);radio_button(p,'Play');p.wait_for_function("radioPlayer.engine.getState().status==='playing'")
 p.evaluate('()=>{S.day=2;S.eventPending=true;showEvent();}')
 assert p.locator('#modalCard[data-locked=phone]').count() and not p.locator('.yeti-radio').count()
 assert p.evaluate('qaRadio.active===0&&qaRadio.created===qaRadio.revoked&&qaRadio.connected===qaRadio.disconnected&&YetiAudio.lifecycle().radioMusicHolds===0')
 print('PASS seeded due-event takeover releases radio before locked choice; no real media',flush=True)
 b.close()
