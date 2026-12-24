"""Isolated browser UI test; synthetic rows only for deterministic assertions.
Optional --live also tests actual cross-origin request and captures either
real data or explicit unavailable. Never makes any transaction."""
from pathlib import Path
import json
import os
import sys
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
url=(repo/"tests/market-reference-fixture.html").as_uri()
output=Path(os.environ.get("YETI_MARKET_QA_ARTIFACTS","/tmp/yeti-market-qa"))
output.mkdir(parents=True,exist_ok=True)
base="https://deepbook-indexer.mainnet.mystenlabs.com"
symbols=["SUI","DEEP","WAL","NS","SEND","TYPUS","BETH","IKA"]
def coin(n,s):return f"0x{n:064x}::fixture::{s}"
pools=[{"pool_id":f"0x{i+1:064x}","pool_name":s+"_USDC","base_asset_id":coin(i+1,s),"quote_asset_id":coin(99,"USDC"),"base_asset_symbol":s,"quote_asset_symbol":"USDC","base_asset_name":"Synthetic "+s,"quote_asset_name":"Synthetic USDC","base_asset_decimals":9,"quote_asset_decimals":6} for i,s in enumerate(symbols)]
ticker={p["pool_name"]:{"isFrozen":0,"last_price":0 if i==4 else .15*(i+1),"base_volume":0 if i==4 else 10,"quote_volume":0 if i==4 else 2} for i,p in enumerate(pools)}
with sync_playwright() as pw:
    kwargs={"executable_path":os.environ.get("YETI_CHROMIUM_EXECUTABLE"),"headless":True,"args":["--no-sandbox"]}
    browser=pw.chromium.launch(**kwargs)
    for width,height in [(1280,800),(375,812),(390,844)]:
        page=browser.new_page(viewport={"width":width,"height":height})
        errors=[];requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def route(r):
            requests.append(r.request.url)
            body=pools if r.request.url.endswith("/get_pools") else ticker
            r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=json.dumps(body))
        page.route(base+"/**",route)
        page.goto(url)
        page.wait_for_function("typeof window.fixtureSnapshot==='function'")
        initial=page.evaluate("fixtureSnapshot()")
        assert not requests and not page.locator(".ymref-board").evaluate("(e)=>e.open")
        page.get_by_text("Sui market reference",exact=True).click()
        page.wait_for_function("fixtureSnapshot().market.kind==='live' && document.querySelectorAll('.ymref-item').length===6")
        assert len(requests)==2 and "Trade timestamps not provided" in page.locator(".ymref-status").inner_text()
        assert "No LOFI symbol pair" in page.locator(".ymref-lofi").inner_text()
        assert "Live reference, simulated game trade separate" in page.locator(".ymref-intro").inner_text()
        page.locator(".ymref-row").first.locator("summary").click()
        assert page.get_by_text(coin(1,"SUI"),exact=True).is_visible()
        assert page.locator(".ymref-row").first.get_by_text("Base coin type",exact=True).is_visible()
        page.get_by_role("button",name="Show 2 more (6 of 8)").click()
        assert page.locator(".ymref-item").count()==8
        send_row=page.locator(".ymref-row").filter(has_text="SEND / USDC")
        assert "Unavailable" in send_row.locator("summary").inner_text()
        send_row.locator("summary").click();assert "No reported recent trade" in send_row.inner_text()
        page.get_by_role("button",name="Refresh reference").click()
        page.wait_for_function("!document.querySelector('.ymref-button').disabled")
        assert len(requests)==2
        # Same body mount is idempotent, and replacing its children permits safe remount.
        page.evaluate("fixtureMount()");assert page.locator(".ymref-board").count()==1
        page.evaluate("document.querySelector('#market').innerHTML='<h1>Rerender</h1>'; fixtureMount()")
        assert page.locator(".ymref-board").count()==1
        page.get_by_text("Sui market reference",exact=True).click()
        page.wait_for_function("document.querySelectorAll('.ymref-item').length===6")
        assert len(requests)==2 and page.evaluate("fixtureSnapshot().game")==initial["game"] and page.evaluate("fixtureSnapshot().storageKeys")==initial["storageKeys"]
        assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
        # Verify a keyboard focus target and accessible disclosure/source exist.
        page.locator(".ymref-row").first.locator("summary").focus()
        page.keyboard.press("Enter");assert page.locator(".ymref-row").first.evaluate("(e)=>e.open")
        assert not errors,errors
        print(f"{width}×{height} synthetic UI PASS: lazy GETs, reference/units/type, paging, remount, keyboard, no game/storage writes")
        page.close()
    page=browser.new_page(viewport={"width":375,"height":812})
    page.route(base+"/**",lambda r:r.abort())
    page.goto(url);page.get_by_text("Sui market reference",exact=True).click()
    page.wait_for_function("fixtureSnapshot().market.kind==='unavailable'")
    assert "Simulated gameplay works offline" in page.locator(".ymref-status").inner_text()
    assert page.locator(".ymref-item").count()==0
    print("Offline/no cache UI PASS: explicit unavailable, no fabricated quote")
    browser.close()
    if "--live" in sys.argv or "--live-proxy-test" in sys.argv:
        # External cross-origin QA may be unavailable in a restricted executor.
        # Terminal GET tests independently validate actual public JSON and headers.
        proxy=os.environ.get("HTTPS_PROXY")
        # The isolated cloud QA proxy may use a certificate Chromium does not
        # trust. Only an explicitly requested test-only proxy run tolerates it.
        # This never changes production fetch or browser TLS settings.
        proxy_test="--live-proxy-test" in sys.argv
        if proxy_test and not proxy: raise RuntimeError("Test proxy is not configured")
        live_browser=pw.chromium.launch(**kwargs,**({"proxy":{"server":proxy}} if proxy else {}))
        for width,height in [(1280,800),(375,812)]:
            page=live_browser.new_page(viewport={"width":width,"height":height},ignore_https_errors=proxy_test)
            page.goto(url);page.get_by_text("Sui market reference",exact=True).click()
            page.wait_for_function("['live','partial','unavailable','stale'].includes(fixtureSnapshot().market.kind)",timeout=25000)
            state=page.evaluate("fixtureSnapshot().market")
            assert state["kind"] in ["live","partial","unavailable","stale"]
            if state["kind"]=="live": assert len(state["rows"])>0 and all(r["id"].startswith("0x") for r in state["rows"])
            print(f"Actual browser {width}×{height} (test proxy tolerance={proxy_test}): {state['kind']}; {len(state['rows'])} validated rows")
            page.screenshot(path=str(output/f"market-reference-live-{width}{'-proxy-test' if proxy_test else ''}.png"),full_page=True)
            page.close()
        live_browser.close()
