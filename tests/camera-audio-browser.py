"""Headless camera/audio verification for desktop and portrait viewports."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

ENTRY = (Path(__file__).resolve().parent.parent / "index.html").as_uri()
SHOTS = Path(os.environ.get("SHOTS", "/tmp/yeti-camera-audio"))
SHOTS.mkdir(parents=True, exist_ok=True)
CHROME = os.environ.get("CHROMIUM") or "/usr/local/bin/google-chrome"

def run_viewport(browser, w, h, reduced=False):
    page = browser.new_page(viewport={"width": w, "height": h}, reduced_motion="reduce" if reduced else "no-preference")
    errors, console_errors = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.route("https://**/*", lambda r: r.abort())
    page.goto(ENTRY)
    page.locator("#playBtn").click()
    page.wait_for_timeout(700)
    assert page.evaluate("playing && S.energy===100")
    page.evaluate("walkTo(4, 2, null)")
    page.wait_for_timeout(900)
    page.screenshot(path=str(SHOTS / f"walk-{w}x{h}.png"))
    hud = page.evaluate("""() => {
      const hud = document.getElementById('hud').getBoundingClientRect();
      const bar = document.getElementById('bottomBar').getBoundingClientRect();
      return {hudBottom: hud.bottom, barTop: bar.top, yeti: window.__camDebug || null};
    }""")
    assert hud["barTop"] > hud["hudBottom"], hud
    if w < h:
        visible = page.evaluate("""() => {
          const ids = ['home','gigs','bank','market','hangout'];
          return ids.map(id => {
            const loc = LOCATIONS.find(l => l.id === id);
            const v = new THREE.Vector3(loc.pos[0], loc.labelY, loc.pos[1]).project(camera);
            const x = (v.x*0.5+0.5)*innerWidth, y = (-v.y*0.5+0.5)*innerHeight;
            const on = x>20 && x<innerWidth-20 && y>80 && y<innerHeight-80;
            const chev = document.querySelector('.destChevron[data-loc=\"'+id+'\"]');
            return {id, on, chev: !!(chev && !chev.hidden)};
          });
        }""")
        missing = [d["id"] for d in visible if not d["on"] and not d["chev"]]
        assert not missing, (w, h, visible)
        page.evaluate("""() => {
          const chev = document.querySelector('.destChevron:not([hidden])');
          if (chev) chev.click();
        }""")
        page.wait_for_timeout(200)
    page.evaluate("goToLocation('market')")
    page.wait_for_function("document.body.dataset.room==='market' || activeRoom", timeout=20000)
    page.wait_for_timeout(700)
    page.screenshot(path=str(SHOTS / f"market-{w}x{h}.png"))
    page.evaluate("closePanel()")
    page.wait_for_function("activeRoom===null", timeout=8000)
    page.locator("#helpBtn").click()
    page.wait_for_selector("#modalCard input[aria-label='Music volume']")
    page.locator("#modalCard input[aria-label='Music volume']").fill("40")
    page.screenshot(path=str(SHOTS / f"settings-{w}x{h}.png"))
    page.evaluate("closeModal()")
    page.locator("#soundBtn").click()
    assert page.evaluate("S.muted===true")
    page.locator("#soundBtn").click()
    assert page.evaluate("S.muted===false")
    if reduced:
        lead = page.evaluate("window.__camDebug && Math.hypot(__camDebug.leadX||0, __camDebug.leadZ||0)")
        assert lead == 0 or lead is None
    audio = page.evaluate("""() => ({
      unlocked: !!(window.YetiAudio && YetiAudio.isUnlocked()),
      state: window.YetiAudio && YetiAudio.context() && YetiAudio.context().state,
      log: (window.__audioLog||[]).length
    })""")
    assert not errors, errors
    real_console = [c for c in console_errors if "fonts.googleapis" not in c and "Failed to load" not in c]
    assert not real_console, real_console
    print("PASS", w, h, "reduced" if reduced else "motion", "audio", audio, flush=True)
    page.close()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader", "--autoplay-policy=no-user-gesture-required"])
    run_viewport(browser, 1440, 900, False)
    run_viewport(browser, 390, 844, False)
    run_viewport(browser, 360, 640, True)
    browser.close()
print("camera-audio browser checks passed")
