"""Actual browser DOM QA; inert mock-media only (no audio fetched/generated/played)."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('YETI_CHROMIUM_EXECUTABLE') or None,headless=True,args=['--no-sandbox'])
    for width,height in [(1280,800),(375,812),(390,844)]:
        page=browser.new_page(viewport={'width':width,'height':height})
        errors=[]; requests=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda req:requests.append(req.url))
        page.set_content('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:8px;background:#37505a;font-family:system-ui}#host{max-width:430px;margin:auto}</style></head><body><div id="host"></div></body></html>')
        page.add_style_tag(path=str(repo/'ui/radio.css'))
        page.add_script_tag(path=str(repo/'js/yeti-radio.js'))
        page.evaluate("""()=>{
          window.fixture={played:0,held:0,released:0,created:0,revoked:0,disconnected:0,closed:0,media:null};
          class FakeMedia extends EventTarget{
            constructor(){super();this.paused=true;this.src='';this.volume=1;this.currentTime=0;}
            play(){this.paused=false;fixture.played++;return Promise.resolve();}
            pause(){this.paused=true;this.dispatchEvent(new Event('pause'));}
            removeAttribute(){this.src='';}load(){}
          }
          window.player=YetiRadio.mount(document.getElementById('host'),{
            createMedia:()=>fixture.media=new FakeMedia(),
            createURL:()=>{fixture.created++;return 'blob:inert-fake';},
            revokeURL:()=>{if(fixture.media.src)throw Error('source still attached');fixture.revoked++;},
            acquireMusicHold:()=>{fixture.held++;return()=>fixture.released++;},
            connectMedia:()=>()=>fixture.disconnected++,
            onClose:()=>fixture.closed++
          });
        }""")
        panel=page.get_by_role('region',name='Yeti Radio')
        assert panel.get_by_role('button',name='Play',exact=True).is_disabled()
        assert 'not yet available' in panel.get_by_role('status').inner_text()
        assert page.evaluate('fixture.played')==0
        panel.get_by_label('Station').select_option('hustle')
        assert panel.get_by_role('button',name='Play',exact=True).is_disabled()
        panel.get_by_label('Station').select_option('local')
        assert 'Choose a local audio file' in panel.get_by_role('status').inner_text()
        # In-memory dummy File bytes, inert with our mock audio adapter. Not audio content.
        page.evaluate("""()=>{
           const transfer=new DataTransfer();
           transfer.items.add(new File([new Uint8Array([1])],'Example.mp3',{type:'audio/mpeg'}));
           transfer.items.add(new File([new Uint8Array([1])],'Second.ogg',{type:'audio/ogg'}));
           const input=document.querySelector('.yeti-radio-file');input.files=transfer.files;
           input.dispatchEvent(new Event('change',{bubbles:true}));
        }""")
        assert page.evaluate('fixture.created===0 && fixture.played===0')
        assert 'Example.mp3' in panel.inner_text()
        panel.get_by_role('button',name='Play',exact=True).click()
        panel.get_by_role('button',name='Pause',exact=True).wait_for()
        assert 'Playing' in panel.get_by_role('status').inner_text()
        assert page.evaluate('fixture.held===1 && fixture.played===1')
        panel.get_by_role('button',name='Mute',exact=True).click()
        assert page.evaluate('fixture.media.muted===true')
        panel.get_by_role('button',name='Unmute',exact=True).click()
        assert page.evaluate('fixture.media.muted===false')
        page.evaluate('player.setGlobalAudio({muted:true,music:55})')
        assert 'Game sound muted' in panel.get_by_role('status').inner_text()
        page.evaluate('player.setGlobalAudio({muted:false})')
        panel.get_by_role('button',name='Next',exact=True).click()
        assert 'Second.ogg' in panel.inner_text()
        assert page.evaluate('fixture.revoked===1 && fixture.held===2 && fixture.released===1')
        panel.get_by_role('button',name='Pause',exact=True).click()
        assert 'Paused' in panel.get_by_role('status').inner_text()
        assert page.evaluate('fixture.played===2 && fixture.released===2')
        page.evaluate('''Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));''')
        assert 'Paused' in panel.get_by_role('status').inner_text()
        bounds=panel.bounding_box()
        assert bounds['x']>=0 and bounds['x']+bounds['width']<=width+1
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        for control in panel.get_by_role('button').all():
            b=control.bounding_box()
            assert b and b['height']>=44
        if os.environ.get('YETI_RADIO_ARTIFACTS'):
            dest=Path(os.environ['YETI_RADIO_ARTIFACTS']);dest.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=str(dest/f'radio-{width}.png'))
        panel.get_by_role('button',name='Close Yeti Radio').click()
        assert page.locator('.yeti-radio').count()==0
        assert page.evaluate('fixture.revoked===2 && fixture.closed===1 && fixture.held===fixture.released && fixture.disconnected===2')
        assert not errors,errors
        assert not requests,requests
        print(f'{width}×{height} radio DOM/mock media PASS; no network requests; no page errors')
        page.close()
    browser.close()
