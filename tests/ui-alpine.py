"""Run from repo root with Python Playwright and Chromium. All saves are ephemeral."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
from playwright.sync_api import sync_playwright

out = Path(os.environ.get("SHOTS", "/tmp/yeti-shots"))
out.mkdir(exist_ok=True)
with TemporaryDirectory() as tmp, sync_playwright() as pw:
    root = Path(tmp)
    for name in ("ui", "assets", "js"):
        (root/name).symlink_to(Path(name).resolve(), target_is_directory=True)
    entry = root/"index.html"
    html = Path("index.html").read_text()
    if 'src="ui/alpine.js"' not in html:
        html = html.replace("</body>", '<script src="ui/alpine.js"></script></body>')
    entry.write_text(html)
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),
                                args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":1280,"height":800}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://**/*", lambda request: request.abort())
    page.goto(entry.as_uri())
    js = page.evaluate

    def capture(name):
        page.wait_for_timeout(350)
        assert not errors, errors
        overflow = js("""[...document.querySelectorAll('.open .card,.open .actionBtn,#hud,#navRow')]
          .filter(e=>e.scrollWidth > e.clientWidth+2).map(e=>e.className||e.id)""")
        assert not overflow, (name,overflow)
        page.screenshot(path=str(out/(name+".png")))
        print(name,flush=True)

    capture("entry")
    js("document.querySelector('#googleBtn').click()")
    assert js("document.elementFromPoint(innerWidth/2,innerHeight/2).closest('#modalCard')!==null")
    js("closeModal();document.querySelector('#playBtn').click()")
    assert js("playing && S.energy===100")
    for value, phase in [(66,'morning'),(65,'afternoon'),(31,'afternoon'),(30,'night'),(0,'night'),(100,'morning')]:
        js("(v)=>{S.energy=v;updateHUD()}",value)
        assert js("document.querySelector('.phase').textContent").startswith(phase)
        assert js("document.querySelector('#energyBar').ariaValueNow")==str(value)
        assert js("document.querySelector('#energyFill').style.width")==str(value)+'%'
    page.wait_for_timeout(3900)
    capture("desktop")
    for w,h in [(320,568),(844,390),(390,844)]:
        page.set_viewport_size({"width":w,"height":h})
        page.wait_for_timeout(400)
        assert js("""()=>{
          const els=[...document.querySelectorAll('#hud > *,#navRow button,#endDayBtn,.placeLabel')]
            .filter(e=>getComputedStyle(e).visibility!=='hidden'&&e.offsetWidth)
            .map(e=>e.getBoundingClientRect());
          return els.every((a,i)=>a.left>=0&&a.right<=innerWidth+1&&a.top>=0&&a.bottom<=innerHeight+1&&
            els.slice(i+1).every(b=>a.left>=b.right||a.right<=b.left||a.top>=b.bottom||a.bottom<=b.top))
        }"""),w
        capture("town-"+str(w))
    for panel in ("gigs","hangout","home","market","bank","stadium"):
        js("(id)=>openPanel(id, id!=='gigs' && id!=='stadium')",panel)
        page.wait_for_timeout(650)
        capture(panel)
        if panel=="hangout":
            js("document.querySelector('.jump').click()")
            capture("gym")
        if panel=="home":
            js("document.querySelector('.badgeGrid').scrollIntoView()")
            capture("badges")
        js("closePanel()")
        page.wait_for_timeout(650)
    js("""S.eventPending=false; openPanel('gigs');
          document.querySelector('#panelCard .actionBtn').click()""")
    js("closePanel()")
    page.wait_for_timeout(650)
    js("openPanel('home', true)")
    page.wait_for_timeout(650)
    js("document.querySelector('#panelCard .actionBtn').click()")
    page.locator('#modalCard button').filter(has_text='Moon pose').click()
    page.locator('#modalCard button').filter(has_text='Wen moon?').click()
    page.locator('#modalCard button').filter(has_text='Submit meme').click()
    page.wait_for_timeout(400)
    assert js("S.energy===80 && S.receipts.length===1")
    paid = js("S.wallet")
    page.reload()
    js("document.querySelector('#continueBtn').click();openPanel('gigs')")
    assert js("S.energy===80 && S.receipts.length===1 && [...document.querySelectorAll('#panelCard .actionBtn')].some(b=>b.disabled && /Create a meme/.test(b.textContent))")
    assert js("S.wallet")==paid
    js("closePanel();endDay()")
    settled = js("S.wallet")
    assert js("!!S.settlements[1]")
    js("endDay()")
    assert js("S.wallet")==settled
    js("document.querySelector('#modalCard .bigBtn').click()")
    assert js("S.day===2 && S.energy===100")
    js("document.querySelector('#phoneBtn').click()")
    page.wait_for_selector(".open .phoneHead",timeout=7000)
    assert js("!!document.querySelector('.open .phoneHead')")
    capture("phone")
    js("closeModal();gameOver(false)")
    assert js("!!document.querySelector('.scoreHero strong')")
    capture("survival")
    with page.expect_download() as download:
        js("document.querySelector('#modalCard .ghostBtn').click()")
    assert download.value.path().read_bytes().startswith(b'\x89PNG')
    assert not errors,errors
    print("PASS: receipt reload, settlement, day 2 phone, PNG export")
    browser.close()
