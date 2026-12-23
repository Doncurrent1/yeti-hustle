"""Read-only, actual browser regression on root or independently packaged dist.
Touch on portrait; real routes via nav. Seeded corner position isolates marker overlap.
No autoplay override; videos contain Chromium-rendered frames (not device audio).
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys,time,json,itertools
ROOT=Path(__file__).resolve().parent.parent
ENTRY=Path(os.environ.get('ENTRY',str(ROOT/'dist/index.html'))).resolve().as_uri()
SHOTS=Path(os.environ.get('SHOTS','/tmp/yeti-camera-fix-previews'));SHOTS.mkdir(parents=True,exist_ok=True)
W,H=map(int,(sys.argv[1] if len(sys.argv)>1 else '390x844').split('x'));MOBILE=W<H

def run(browser):
    options={'viewport':{'width':W,'height':H},'has_touch':MOBILE,'is_mobile':MOBILE,'reduced_motion':'no-preference'}
    if os.environ.get('VIDEO')=='1':options.update(record_video_dir=str(SHOTS),record_video_size={'width':W,'height':H})
    c=browser.new_context(**options);p=c.new_page();errors=[];console=[]
    p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:console.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
    p.route('https://**/*',lambda r:r.abort());p.add_init_script('''(()=>{window.__nativeLoopStarts=0;let f=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){if(this.loop)__nativeLoopStarts++;return f.apply(this,a)};})()''')
    p.goto(ENTRY);assert p.locator('.yetiArt').evaluate('(el)=>el.complete&&el.naturalWidth>0'), 'entry art missing';p.screenshot(path=str(SHOTS/f'{W}-entry.png'))
    assert p.evaluate('!YetiAudio.isUnlocked()');
    def tap(locator):
        (locator.tap if MOBILE else locator.click)(timeout=20000)
    def snap(name):
        p.wait_for_timeout(500);p.screenshot(path=str(SHOTS/f'{W}-{name}.png'))
    def wait(expr,timeout=90000):p.wait_for_function(expr,timeout=timeout)
    def log(msg,obj=None):print(f'{W}x{H}',msg,json.dumps(obj,default=str) if obj is not None else '',flush=True)
    def visible_bounds():
        return p.evaluate('''()=>{let b=new THREE.Box3();yeti.updateWorldMatrix(true,true);yeti.traverse(o=>{if(!o.isMesh||!o.geometry)return;let a=o,visible=true;while(a&&a!==yeti){if(!a.visible)visible=false;a=a.parent;}if(!visible)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));});let pts=[];for(let x of [b.min.x,b.max.x])for(let y of [b.min.y,b.max.y])for(let z of [b.min.z,b.max.z]){let v=new THREE.Vector3(x,y,z).project(camera);pts.push({x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2});}let box={left:Math.min(...pts.map(v=>v.x)),right:Math.max(...pts.map(v=>v.x)),top:Math.min(...pts.map(v=>v.y)),bottom:Math.max(...pts.map(v=>v.y))};return {scale:yeti.scale.toArray(),height:b.max.y-b.min.y,screenHeight:box.bottom-box.top,screenBox:box,pos:yeti.position.toArray(),room:activeRoom?.userData.id||null};}''')
    tap(p.locator('#playBtn'));wait('playing&&YetiAudio.context()?.state==="running"');wait('!camRig.introActive');p.wait_for_timeout(700);base=visible_bounds();log('start character',base);assert .90<base['height']<1.15,base
    if MOBILE:assert 40<=base['screenHeight']<=80,base
    can=base['scale'];assert YetiAudio_value(p,'unlocks')==1;initial=p.evaluate('YetiAudio.lifecycle()');native=p.evaluate('__nativeLoopStarts');p.evaluate('for(let i=0;i<4;i++)updateHUD()');assert p.evaluate('__nativeLoopStarts')==native;assert p.evaluate('YetiAudio.lifecycle().loopStarts')==initial['loopStarts'];log('first touch + unchanged HUD',initial)
    snap('town');
    # Real settings controls, including sticky visible close and immediate CSS/prefs.
    tap(p.locator('#helpBtn'));assert p.locator('.settingsClose').is_visible();
    for label,v in [('Music',31),('Ambience',27),('SFX',41)]:
        slider=p.locator(f'input[aria-label="{label} volume"]');slider.fill(str(v));assert slider.locator('..').locator('output').inner_text()==f'{v}%'
    tap(p.locator('#modalCard button').filter(has_text='Master mute: off'));assert p.evaluate('S.muted && YetiAudio.isMuted()');tap(p.locator('#modalCard button').filter(has_text='Reduced motion: off'));assert p.evaluate('reducedMotion&&document.body.classList.contains("reduced-motion")');snap('settings');tap(p.locator('.settingsClose'));p.reload();tap(p.locator('#continueBtn'));assert p.evaluate('S.muted&&YetiAudio.isMuted()&&reducedMotion&&YetiAudio.getPrefs().music===31&&YetiAudio.getPrefs().ambience===27&&YetiAudio.getPrefs().sfx===41')
    log('settings persisted, mute');
    p.evaluate("""()=>{window.__doorTimes=[];const el=document.querySelector('#doorFade');let start=null;new MutationObserver(()=>{if(el.classList.contains('show')&&start===null)start=performance.now();if(start!==null&&!el.classList.contains('show')&&el.style.pointerEvents==='none'){__doorTimes.push(Math.round(performance.now()-start));start=null;}}).observe(el,{attributes:true,attributeFilter:['class','style']});}""")
    def check_scale(name):
        q=visible_bounds();assert all(abs(x-y)<1e-8 for x,y in zip(can,q['scale'])),(name,q,can);assert .85<q['height']<1.20,(name,q);log(name,q)
    def enter(name,id,locator=None):
        tap(locator if locator is not None else p.locator('#navRow button').filter(has_text=name));wait(f'!doorTransitionActive && '+('document.querySelector("#panelScrim").classList.contains("open") && activeRoom===null' if id=='gigs' else f'activeRoom?.userData.id==="{id}"'));check_scale(id+'-inside');snap(id if name!='Market' else 'market-inside')
    def leave(id):
        if id=='gigs':tap(p.locator('#panelCard .closeX'))
        else:tap(p.locator('#homeDock button').get_by_text('Exit',exact=True))
        wait('!doorTransitionActive&&activeRoom===null&&!document.querySelector("#panelScrim").classList.contains("open")');check_scale(id+'-outside')
    # Seed corner only for overlap regression. Actual tap via screen pointer.
    if MOBILE:
        p.evaluate('yeti.position.set(18,terrainHeight(18,18),18);walkTarget=null;onArrive=null;camTarget.set(18,.6,18)');p.wait_for_timeout(800)
        markers=p.evaluate('''()=>[...document.querySelectorAll('.destChevron:not([hidden])')].map(el=>{let r=el.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;return {id:el.dataset.loc,left:r.left,right:r.right,top:r.top,bottom:r.bottom,x,y,hit:document.elementFromPoint(x,y)?.closest('.destChevron')===el}})''');assert markers and all(m['hit'] and m['right']-m['left']>=44 and m['bottom']-m['top']>=44 for m in markers),markers
        for a,b in itertools.combinations(markers,2):assert a['right']<=b['left'] or b['right']<=a['left'] or a['bottom']<=b['top'] or b['bottom']<=a['top'],(a,b)
        log('seeded offscreen actual pointer targets',markers);snap('chevrons');m=next((m for m in markers if m['id']=='bank'),markers[0]);id=m['id'];name={'bank':'Bank','home':'Home','gigs':'Gig Board','market':'Market','hangout':'Lifestyle Hub'}[id];enter(name,id,p.locator(f'.destChevron[data-loc="{id}"]:not([hidden])'));leave(id)
    # Walk all locations from actual current location. Hub upper floor and exit.
    for name,id in [('Home','home'),('Gig Board','gigs'),('Market','market'),('Bank','bank'),('Lifestyle Hub','hangout')]:
        enter(name,id)
        if id=='hangout':
            tap(p.locator('#homeDock button').get_by_text('Go upstairs',exact=True));wait('activeRoom?.userData.floor===2');check_scale('hub-upstairs');snap('hub-upstairs');tap(p.locator('#homeDock button').get_by_text('Go downstairs',exact=True));wait('activeRoom?.userData.floor===1');check_scale('hub-downstairs')
        leave(id)
    # Three more Market cycles with seeded near-door starting point (isolates transition lifetime from travel).
    for n in range(3):
        p.evaluate('let l=LOCATIONS.find(x=>x.id==="market");yeti.position.set(l.door[0],terrainHeight(...l.door),l.door[1]);walkTarget=null;onArrive=null');enter('Market','market');leave('market')
    log('observed transition durations ms',p.evaluate('__doorTimes'));assert p.evaluate('YetiCamera.doorTiming(false).total<.6&&YetiCamera.doorTiming(true).total<.6');snap('market-after-repeated-exits');assert p.evaluate('S.energy===100&&S.muted&&YetiAudio.isMuted()');log('all routes free while muted')
    # Actual first phone choice; then immediate next-day settlement cancels pending row cues.
    p.evaluate('S.muted=false;YetiAudio.setMuted(false);S.day=2;S.wallet=12.5;S.eventPending=true;S.usedEvents=[];updateHUD();YetiAudio.log().length=0');tap(p.locator('#phoneBtn'));wait('document.querySelector("#modalCard").dataset.locked==="phone"');assert p.evaluate('YetiAudio.log().filter(x=>x.name==="phoneOpen").length')==1;tap(p.locator('#modalCard button').filter(has_text='REJECT and block'));tap(p.locator('#modalCard button').filter(has_text='Back to town'))
    p.evaluate('startGame(true);S.wallet=12.5;S.eventPending=false;applyReducedMotion(false);YetiAudio.log().length=0;endDay();[...document.querySelectorAll("#modalCard button")].find(b=>b.innerText==="Start day 2").click()');p.wait_for_timeout(1300);cues=p.evaluate('YetiAudio.log().filter(x=>["settleTick","settleGain","settleLoss","wake"].includes(x.name)).map(x=>x.name)');assert cues.count('settleLoss')==1 and 'settleGain' not in cues and cues.index('settleLoss')<cues.index('wake') and not any(x=='settleTick' for x in cues[cues.index('wake')+1:]),cues;log('settlement cue correct',cues)
    assert not errors,errors;assert not console,console;log('PASS all acceptance checks',{'errors':errors,'console':console});video=p.video;c.close();
    if video:Path(video.path()).rename(SHOTS/f'{W}x{H}-playtest.webm')

def YetiAudio_value(p,key):return p.evaluate(f'YetiAudio.lifecycle().{key}')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']);run(b);b.close()
