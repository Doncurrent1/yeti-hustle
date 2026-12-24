"""Real WebGL QA of isolated module fixture, not integrated gameplay."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parents[1]
artifact = Path(os.environ.get("YETI_PRODUCT_QA_ARTIFACTS", "/tmp/yeti-product-qa"))
artifact.mkdir(parents=True, exist_ok=True)
url = (repo / "tests/product-customization-fixture.html").as_uri()
with sync_playwright() as pw:
    exe = os.environ.get("YETI_CHROMIUM_EXECUTABLE") or None
    browser = pw.chromium.launch(executable_path=exe, headless=True, args=[
        "--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"
    ])
    for width,height in [(1280,800),(375,812)]:
        page=browser.new_page(viewport={"width":width,"height":height})
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(url)
        page.wait_for_function("typeof window.fixtureSnapshot === 'function'")
        snap=lambda:page.evaluate("window.fixtureSnapshot()")
        base=snap()
        assert base["obstacles"]==base["baseObstacleCount"] and base["rendererCalls"]>0
        page.get_by_role("button",name="Place plant and lamp").click()
        result=snap();assert len(result["state"]["placements"])==2 and result["obstacles"]==base["obstacles"]+2
        page.get_by_role("button",name="Rotate plant").click()
        result=snap();assert next(p for p in result["state"]["placements"] if p["id"]=="plant")["turn"]==1
        page.get_by_role("button",name="Toggle garland").click()
        result=snap();assert result["state"]["season"]=="winter-holiday" and result["drawGroups"]==11
        page.get_by_role("button",name="Place festive tree").click()
        result=snap();assert len(result["state"]["placements"])==3 and result["obstacles"]==base["obstacles"]+3 and result["drawGroups"]>11
        page.get_by_role("button",name="Test blocked doorway").click()
        assert "Rejected doorway" in page.get_by_role("status").inner_text() and snap()==result
        page.get_by_role("button",name="JSON round-trip").click()
        assert snap()==result and page.evaluate("localStorage.length")==0
        page.screenshot(path=str(artifact/f"decor-foundation-{width}.png"))
        page.get_by_role("button",name="Remove all").click()
        assert snap()["obstacles"]==base["obstacles"] and snap()["sceneGroups"]==0
        assert not errors, errors
        print(f"{width}×{height} isolated WebGL fixture PASS, {result['drawGroups']} decor draw groups; browser errors: {len(errors)}")
        page.close()
    browser.close()
